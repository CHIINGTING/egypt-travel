# Architecture Design — Public Collaborative Travel Planner

> 版本：v3（2026-11-27）— v2 移除所有身分驗證設計，改為公開協作編輯；v3 加入實際行程資料、Seed 機制、多筆價格、預算與衝突檢查。

## 1. 核心原則

1. **公開、免登入**：任何拿到網址的人都能查看、新增、編輯、刪除資料。所有資料皆視為非機敏資訊。
2. **簡單、低維護**：沒有自建 Backend Server。前端是靜態網站，資料直接透過 Supabase Data API 讀寫。
3. **防呆靠「可復原」，不靠「權限」**：不辨識修改者，改用 Soft Delete、Revision History、Optimistic Locking、每日備份，讓任何誤改或惡意修改都能還原。
4. **手機優先**：所有功能都必須能在手機上完成。
5. **不捏造資料**：匯入資料時，不知道的欄位就留 `null` 並標記待確認。

## 2. 系統總覽

```
 旅伴的手機 / 電腦（免登入）
 ┌────────────────────────────────────────────┐
 │ React SPA（GitHub Pages）                   │
 │  ├─ TanStack Query ── IndexedDB（離線快取）  │
 │  ├─ Zod（表單與匯入驗證）                    │
 │  └─ supabase-js（Publishable Key → anon）   │
 └───────┬──────────────────────┬─────────────┘
         │ REST（Data API）       │ WebSocket（Realtime）
 ┌───────▼──────────────────────▼─────────────┐
 │ Supabase                                    │
 │  ├─ PostgreSQL                              │
 │  │   ├─ 資料表（RLS：anon 可 select/insert/update，不可 delete） │
 │  │   ├─ Trigger：version、updated_at、寫入節流、唯讀開關 │
 │  │   ├─ Trigger：寫入 revisions（anon 只能讀） │
 │  │   └─ RPC：restore_revision()             │
 │  └─ Storage：attachments bucket（公開讀、anon 只能上傳） │
 └───────▲─────────────────────────────────────┘
         │ BACKUP_DATABASE_URL（唯讀角色，GitHub Secret）
 ┌───────┴─────────────────────────────────────┐
 │ GitHub                                       │
 │  ├─ Repo：程式碼、Migration、備份 JSON        │
 │  ├─ Actions：CI、Deploy Pages、Migration、每日備份 │
 │  └─ Pages：靜態網站 hosting                   │
 └──────────────────────────────────────────────┘
```

## 3. 技術選型

| 層 | 選擇 | 用途 |
|---|---|---|
| UI | React + TypeScript + Vite | SPA |
| 樣式 | Tailwind CSS + shadcn/ui | 元件；手機用 Drawer、桌機用 Dialog |
| 資料存取 | `@supabase/supabase-js` | Data API CRUD、Realtime、Storage |
| 狀態 / 快取 | TanStack Query + `persistQueryClient`（IndexedDB，`idb-keyval`） | 伺服器狀態、離線快取 |
| 驗證 | Zod | 表單、JSON Import、Claude Code 匯入資料 |
| 拖曳排序 | `@dnd-kit`（含 TouchSensor） | 手機可拖曳 |
| 路由 | React Router `HashRouter` | 避免 GitHub Pages 的 SPA 404 問題 |
| Hosting | GitHub Pages | 靜態檔 |
| CI/CD | GitHub Actions | build、deploy、migration、備份 |
| DB | Supabase PostgreSQL | 共享資料 |
| 檔案 | Supabase Storage | 非機敏 PDF、圖片 |

**不需要**：自建 Backend、Supabase Auth、GitHub OAuth、Edge Functions（除非日後需要 Rate Limiting Proxy，見 §6.3）。

## 4. 前端架構

```
src/
  app/            # 路由、Layout、底部導覽列
  pages/          # 總覽、行程、區域、交通（路線比較）、住宿、景點、活動、餐廳、業者、
                  # 價格比較、旅行必備、商品、清單、來源／文件、紀錄、垃圾桶、設定
  components/
    ui/           # shadcn/ui
    entity/       # 通用 CRUD 元件：EntityList、EntityCard、EntityForm、SortableList、
                  # InlineEdit、PriceField、StatusToggle、SourceBadge、RowActions
  data/
    supabase.ts   # createClient（只用 VITE_SUPABASE_PUBLISHABLE_KEY）
    repo.ts       # 唯一的資料存取層：list / insert / update / softDelete / undelete / duplicate / reorder
    realtime.ts   # 訂閱 postgres_changes → invalidate query
    export.ts     # JSON Export / Import
  schema/         # Zod schemas（每張表一個），型別由此 infer
  lib/
    budget.ts     # 預算計算（DATA_SCHEMA §4），純函式、有單元測試
    checks/       # 行程衝突檢查（REQUIREMENTS FR-15），每條規則一個檔案，只產生警告
    ...           # 幣別格式、時區、sort_order 計算
```

**規則**：所有讀寫都經過 `src/data/repo.ts`，頁面元件不得直接呼叫 `supabase.from()`。這樣 version 檢查、Soft Delete、錯誤處理才會一致。

### 4.1 寫入流程（Optimistic Locking）

1. 使用者編輯 → Zod 驗證。
2. `repo.update(table, id, patch, expectedVersion)` 會送出：
   `update … set patch where id = :id and version = :expectedVersion returning *`
3. DB 的 `BEFORE UPDATE` trigger 自動 `version = old.version + 1`、`updated_at = now()`。
4. 若回傳 0 筆 → 版本衝突：顯示「這筆資料剛被別人修改」，提供「載入最新版本」或「以我的內容覆蓋」（以最新 version 重新送出）。
5. 成功 → 更新 Query Cache；其他裝置透過 Realtime 收到變更。

### 4.2 刪除與復原

- 「刪除」= `update set deleted_at = now()`。畫面立即移除，Toast 提供「復原」。
- 「垃圾桶」頁列出 `deleted_at is not null` 的資料，可一鍵復原。
- anon role **沒有** `DELETE` 權限，任何人都無法從前端永久刪除資料。

### 4.3 拖曳排序

- `sort_order double precision`；移到 A、B 之間時取 `(A + B) / 2`，只更新被移動的那一筆。
- 間距小於 `1e-6` 時，對該清單重新編號（一次批次更新）。

### 4.4 即時同步

- 訂閱所有資料表的 `postgres_changes`，收到事件就 invalidate 對應的 query。
- 斷線時退回「重新整理即可取得最新資料」，不影響正確性。

### 4.5 離線快取

- TanStack Query 的 cache 持久化到 IndexedDB；開啟網站先顯示快取，再背景更新。
- **離線時為唯讀**：顯示「離線中，資料可能不是最新」的提示，並停用編輯按鈕。
  不實作離線寫入佇列，避免同步衝突的複雜度（在國外網路不穩時，查看行程才是主要需求）。
- 附件（PDF、圖片）由瀏覽器 HTTP cache 處理；可在附件頁提供「離線保存」按鈕，存進 Cache Storage（選做）。

### 4.6 手機體驗

- 底部導覽列（行程／交通／住宿／更多）。
- 表單：手機用 shadcn `Drawer`（由下往上滑出），桌機用 `Dialog`。
- 清單在手機用卡片、桌機用表格。
- 拖曳使用把手圖示與長按啟動，避免和捲動衝突。
- 觸控目標至少 44×44 px；常用欄位（備註、價格、狀態）支援 inline 編輯。

## 5. 資料模型摘要

詳見 [DATA_SCHEMA.md](./DATA_SCHEMA.md)。重點：

- 每張可編輯資料表都有共同欄位：`id`、`trip_id`、`code`、`sort_order`、`status`、`notes`、`source_id`、`source_pages`、`version`、`created_at`、`updated_at`、`deleted_at`。
- 依 14 個 `regions` 分組；主行程（`plan_role = primary`）、替代方案與參考路線分開。
- 價格獨立存在 `prices`，同一項目可有多筆（歷史參考、報價、議價、官方、實付），保存原始金額、幣別、單位、人數基準、報價日期與原文。
- 每筆資料可追溯到 `sources`（主辦人行程、PDF、網頁、截圖、WhatsApp 報價…）以及 PDF 頁碼。
- 預算與衝突檢查在前端計算，不寫回資料庫。
- `revisions` 由 trigger 寫入，保存每次變更的前後快照；anon 只能讀。

### 5.1 Seed 資料

- `data/seeds/*.json` 是初始資料與復原基準（主行程 18 天、SRC-001 參考資料、待辦清單）。上線後，**Supabase 才是正式資料來源**。
- `scripts/seed-apply.mjs` 以 UUIDv5（由 `code` 推導）作為主鍵，`insert … on conflict do nothing`：只新增缺少的資料，**絕不覆蓋**旅伴在網站上的修改。可重複執行。
- Seed 只在維護者手動執行時寫入，**部署前端不會觸發 seed**。
- 原始主行程永遠可以從 seed 檔與 `revisions` 找回。

## 6. 安全模型（無驗證下的資料完整性）

### 6.1 威脅與對策

| 風險 | 對策 |
|---|---|
| 誤刪資料 | Soft Delete + 垃圾桶 + Undo Toast |
| 誤改資料 | Revision History + `restore_revision()` |
| 兩人同時編輯互相覆蓋 | `version` Optimistic Locking |
| 格式錯誤 / 亂填 | Zod（前端）+ CHECK constraints（DB） |
| 有人竄改歷史紀錄或備份 | `revisions` 只能由 SECURITY DEFINER trigger 寫入，anon 只有 SELECT；備份在 GitHub repo，anon 無權限 |
| 大量惡意寫入 / 洗版 | DB trigger 全域寫入節流 + 每表筆數上限 + 欄位長度限制；緊急時開啟唯讀開關 |
| 大量惡意刪除 | 皆為 Soft Delete，可批次復原；最壞情況從每日備份還原 |
| 上傳惡意或巨大檔案 | Storage bucket 限制 MIME 類型與檔案大小；anon 不能覆蓋或刪除既有檔案 |
| 高權限憑證外洩 | 前端只放 Publishable Key；Service Role Key 不使用於前端。DB 連線字串只存在 GitHub Actions Secrets |

### 6.2 憑證分佈

| 憑證 | 存放位置 | 用途 |
|---|---|---|
| `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY` | GitHub Actions Variables、本機 `.env.local` | 前端（本來就是公開的） |
| `BACKUP_DATABASE_URL`（`backup_reader` 唯讀角色） | GitHub Actions Secrets | 每日備份 |
| `SUPABASE_ACCESS_TOKEN`、`SUPABASE_DB_PASSWORD` | GitHub Actions Secrets | 執行 Migration |
| `ADMIN_DATABASE_URL` | GitHub Actions Secrets（只給手動觸發的還原 workflow） | 從備份完整還原 |

Service Role Key 不需要使用；若日後需要，只能放在 GitHub Actions Secrets 或維護者本機，不得進入前端 bundle。CI 與部署都會執行 `scripts/check-bundle.mjs` 掃描 `dist/`：`service_role` 字串、`sb_secret_` 後接金鑰字元（supabase-js 自身的 `startsWith("sb_secret_")` 判斷不算）、解碼後 role 為 `service_role` 的 JWT、含密碼的 `postgres://` 連線字串，任一出現即失敗。

### 6.3 Rate Limiting

- **預設（Phase 1）**：DB 層 `BEFORE INSERT/UPDATE` trigger 檢查最近 1 分鐘的 `revisions` 筆數，超過門檻（預設 600）就拒絕匿名寫入。這是全站共用的上限，足以擋下腳本洗版，正常旅伴使用不會碰到。
- **唯讀開關**：`app_settings.read_only = true` 時拒絕所有匿名寫入；維護者在 Supabase SQL Editor 切換，前端顯示「目前暫停編輯」。
- **筆數上限的限制**：上限只計算未刪除的資料，有人可以「新增後立刻刪除」繞過，只剩全站每分鐘寫入節流擋著。發現這種情況就開啟唯讀開關。
- **選做（只在真的遭到濫用時）**：建立 Supabase Edge Function 作為受控寫入 API，依 IP 限流，並收回 anon 對資料表的直接寫入權限。目前不實作。

### 6.3.1 誤填個資的處理

`revisions` 對所有人公開，且保存每次變更的完整舊資料。若有人誤填個人資料（電話、護照號碼…），只修改或刪除那筆資料**不夠**：舊值仍留在 `revisions`，任何人都還能用 `restore_revision()` 把它還原。處理步驟（維護者在 Supabase SQL Editor）：

1. 開啟唯讀開關。
2. 修正該筆資料。
3. 刪除含該個資的 revisions：`delete from public.revisions where table_name = '<表>' and row_id = '<id>' and (old_data::text like '%<個資>%' or new_data::text like '%<個資>%');`
4. 檢查 GitHub 上的每日備份是否也包含該個資；若有，需從 git 歷史移除。
5. 關閉唯讀開關。

### 6.3.2 Supabase Auth

本專案不使用登入。遠端專案應關閉註冊（Authentication → Sign In / Providers → 關閉 Allow new users to sign up），本機 `supabase/config.jsonc` 已設定 `enable_signup = false`。即使有人註冊成功，`authenticated` 角色也沒有任何資料表權限。

### 6.4 公開性提醒

- 網站與資料完全公開，網址等於編輯權限。不要把網址貼到公開場合。
- **不得儲存**：護照號碼、訂位代號（PNR）、電子機票號碼、會員帳號、信用卡資訊。PNR 加上姓氏就能修改或取消訂位，公開網站上不應出現。匯入時 Claude Code 會遮蔽這類欄位，並在確認清單中標示。

## 7. 部署與 CI/CD

| Workflow | 觸發 | 內容 |
|---|---|---|
| `ci.yml` | PR、push | lint、typecheck、unit test、build、掃描 bundle 是否含高權限 key |
| `deploy.yml` | push 到 `main`（排除 `backups/**`、`docs/**`、`data/**`、`documents/**`、`*.md`） | build → 掃描 bundle → 部署 GitHub Pages |
| `migrate.yml` | push 到 `main` 且有 `supabase/migrations/**` 變更；或手動 | 先在本機 Supabase 跑 migration 與 pgTAP 測試，通過後 `supabase db push --remote`。缺少 secrets 時自動跳過 |
| `backup.yml` | 每日排程（UTC 18:00 = 台北 02:00）；或手動 | 匯出所有資料表 JSON + Storage 檔案清單，commit 到 `backups/` |
| `restore.yml` | 只能手動，需輸入 commit SHA 並確認 | 用指定的備份完整還原資料 |

**日常旅遊資料修改直接寫入 Supabase，不會觸發任何 build 或 deploy。** GitHub repo 只存放程式碼、Schema、Migration、非機敏靜態資源與備份。

注意：GitHub Pages 免費方案需要 public repo。由於資料本來就公開，備份 commit 到 public repo 可以接受。

## 8. 備份與還原

- **每日備份**：`scripts/backup.ts` 用 `backup_reader`（只有 SELECT 權限）在單一 `REPEATABLE READ` transaction 中匯出所有資料表（包含已 Soft Delete 的資料與 `revisions`），寫成 `backups/latest/<table>.json`，再 commit。
  每次覆蓋同一組檔案，歷史版本由 git history 保存，diff 也容易看。
- **Storage 備份**：輸出 `backups/latest/storage-manifest.json`（路徑、大小、sha256），並把新檔案增量下載到 `backups/storage/`。若 repo 超過約 500 MB，改為上傳到 GitHub Release asset。
- **完整還原**：`restore.yml` 手動觸發，指定 commit SHA → 在 transaction 內 upsert 全部資料。
- **單筆還原**：前端「紀錄」頁 → `restore_revision()`。
- **Free plan 提醒**：Supabase 免費專案閒置 7 天會被暫停；每日備份連線同時也有保持活躍的效果。出發前與旅途中仍應確認專案狀態。

## 9. 資料匯入流程（Claude Code）

```
documents/references/      # 原始 PDF、截圖（gitignored，不 commit）
data/
  seeds/*.json             # 結構化資料（committed），格式見 DATA_SCHEMA §10
  imports/<SRC-xxx>/
    metadata.json          # 檔名、sha256、頁數、可否再散布
    page-map.json          # 頁碼 → 紀錄代碼（不含原文）
    extracted.json         # 逐頁原文摘錄：只有可再散布的來源才 commit，否則放 private/
    import-report.md       # 該來源的差異、未匯入內容、待確認事項
    private/               # gitignored：不可公開的內容（例如個人聯絡方式）
docs/DATA_IMPORT_REPORT.md # 所有匯入的彙整報告
```

1. **登記來源**：給新來源一個代碼（`SRC-002`…），計算 sha256；若 sha256 已存在則視為重複，不再匯入。
2. **擷取**：Claude Code 逐頁讀取原始資料，寫入 `extracted.json`（原文摘錄＋頁碼；來源不可再散布時放 `private/`，另 commit 不含原文的 `page-map.json`），並把結構化資料加到 `data/seeds/*.json`（新的 `code`）。每筆資料附上 `sources`（來源代碼＋頁碼）、原始幣別、單位、`quoted_at`、`original_text`。
3. **不捏造**：原文沒有的欄位設為 `null`，並加進 `_review` 陣列說明。不換算幣別、不推測時區、不補完地址，不把「推算值」當成原文。
4. **主行程優先**：參考資料的項目一律為 `candidate`，不連結到 `itinerary_items`、不指定日期（主辦人指定的候選日期除外，該紀錄必須同時以 SRC-000 為來源）；與主行程相同的項目（例如同一條路線）連結到既有紀錄，不另建重複紀錄。
5. **價格只新增**：新來源的價格一律新增 `prices` 紀錄，不修改既有價格。
6. **遮蔽**：PNR、票號、護照號碼不寫入；未確認可公開的個人聯絡方式放 `private/`。
7. **驗證**：`npm run seed:validate`（代碼唯一、關聯存在、幣別、日期、單位、頁碼、隱私）。
8. **人工確認**：Claude Code 以表格列出新增的資料與所有 `_review` 項目，**取得使用者明確同意後**才執行下一步。
9. **匯入**：`npm run seed:apply`（Phase 1 完成後提供），使用 Publishable Key 以 insert-only 寫入；可公開的原始檔才上傳到 Storage。

匯入流程不需要任何高權限憑證，走跟一般使用者相同的 API 與 trigger，因此匯入的資料也有完整的 revision history。

## 10. 架構決策紀錄

| # | 決策 | 理由 |
|---|---|---|
| ADR-1 | 不做任何身分驗證 | 旅伴不想註冊；資料非機敏；完整性改由可復原機制保障 |
| ADR-2 | 不自建 Backend，直接使用 Data API | 降低維護成本；RLS + trigger 已足夠 |
| ADR-3 | Soft Delete，anon 無 DELETE 權限 | 任何刪除都可復原 |
| ADR-4 | 歷史紀錄由 DB trigger 寫入 | 前端無法繞過，也無法竄改 |
| ADR-5 | 離線時唯讀 | 避免離線寫入同步的複雜度 |
| ADR-6 | HashRouter | GitHub Pages 不支援 SPA fallback |
| ADR-7 | 備份覆蓋同一組檔案，以 git history 保存版本 | 不會膨脹 repo、方便 diff |
| ADR-8 | 不儲存 PNR / 護照 / 票號 | 公開網站上，這類資訊會讓陌生人能操作真實訂位 |
| ADR-9 | Seed 以 UUIDv5 + insert-only 寫入 | 可重複執行、不覆蓋旅伴的修改 |
| ADR-10 | 價格獨立成 `prices`，多筆並存 | 歷史價格、報價、實付需要並列比較；新資料不能蓋掉舊資料 |
| ADR-11 | 未確認可公開的個人聯絡方式只存本機 | 網站完全公開；第三方 PDF 中的個人電話未經同意不應再散布 |
| ADR-12 | 第三方原始 PDF 不 commit、不上傳 | 未確認可再散布；網站只顯示書目資訊與頁碼 |
| ADR-13 | 預算與衝突檢查在前端計算、只產生警告 | 規則會調整；不應自動修改旅伴的行程 |
