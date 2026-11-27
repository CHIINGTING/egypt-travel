# Implementation Plan

> 版本：v3（2026-11-27）。v2 已移除所有 Auth、RBAC、邀請系統相關工作；v3 加入實際行程資料（18 天主行程、SRC-001）、Seed 機制、價格比較、預算與衝突檢查。

每個 Phase 完成後都可以部署、可以使用。Phase 0–3 完成後，旅伴就能開始協作。
出發日 2027-04-01；建議在 2027-02 底前完成 Phase 0–7，留一個月給旅伴實際使用與補資料。

## Phase D — 實際行程資料準備（✅ 2026-11-27 完成）

- [x] 18 天主行程（31 個行程項目）、14 個區域、交通 21 筆（主辦人規劃 12 段，其中馬特魯為替代路線；SRC-001 參考 9 段）。
- [x] SRC-001 逐頁擷取：住宿 9、餐廳 7、景點 20、活動 9、業者 4、價格 32、旅行必備 8。
- [x] 待補資訊清單 36 項。
- [x] `scripts/validate-seeds.mjs`（`npm run seed:validate`）：全部通過。
- [x] `docs/TRIP_OVERVIEW.md`、`docs/DATA_IMPORT_REPORT.md`、`data/imports/SRC-001/`。

## Phase 0 — 專案與服務設定

本機部分已完成（2026-11-27）：
- [x] Vite + React + TypeScript、Tailwind v4、shadcn/ui、ESLint、Prettier、Vitest。
- [x] HashRouter 佔位首頁、`src/data/supabase.ts`（只讀 Publishable Key）、`.env.example`。
- [x] `ci.yml`（lint、typecheck、test、build、bundle 高權限 key 掃描、seed 驗證）。
- [x] `deploy.yml`（`base` = `/egypt-travel/`）。

需要維護者手動完成：
- [ ] 第一次 commit 並 push 到 `github.com/CHIINGTING/egypt-travel`（repo 需為 public）。
- [ ] GitHub → Settings → Pages → Source 選「GitHub Actions」。
- [ ] 建立 Supabase 專案；本機安裝 Supabase CLI，`supabase init`、`supabase link`。
- [ ] 設定 GitHub Actions Variables：`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。
- [ ] 設定 GitHub Actions Secrets：`SUPABASE_ACCESS_TOKEN`、`SUPABASE_DB_PASSWORD`、`SUPABASE_PROJECT_REF`。

**完成條件**：push 到 main 後，GitHub Pages 顯示首頁。

## Phase 1 — Database ＋ Seed

本機部分已完成（2026-11-28）：4 個 migration、6 個 pgTAP 測試檔（396 tests 全過）、`migrate.yml`、CI 的 `db` job、`src/data/database.types.ts`。實作差異見 DATA_SCHEMA §11。2026-11-28 已套用到遠端，並寫入 seed（227 筆）。

- [x] Migration `0001_foundation`：`app` schema、enums（`item_status`、`transport_mode`、`source_kind`、`price_type`、`price_unit`、`verification_status`）、`app_settings`、`revisions`、`app.before_write()`、`app.enforce_row_cap()`、`app.audit()`、`app.attach_standard()`、`app.audited_tables()`、`restore_revision()`。
- [x] Migration `0002_entities`：DATA_SCHEMA v3 的所有 Entity 表、constraints、indexes、`attach_standard()`。
- [x] Migration `0003_storage`：`attachments` bucket 與 policies。
- [x] Migration `0004_backup_role`：`backup_reader` 角色（不含密碼）。
- [x] `scripts/seed-apply.mjs`：讀 `data/seeds/`，代碼 → UUIDv5、`day_number` → 日期、`sources[]` → `source_id` / `source_pages` / `source_links`、`_review` → notes；`insert … on conflict do nothing`；支援 `--dry-run`；使用 Publishable Key。每批 ≤ 100 筆、批次間暫停，確保低於 `app_settings.write_limit_per_minute`（預設 600／分鐘，212 筆不會觸發；日後資料量大時分批即可，不需調高上限）。
- [ ] `supabase/seed.sql` 只用於本機開發：由 `seed-apply --emit-sql` 產生，與 `data/seeds/` 一致。
- [x] pgTAP 測試（`supabase test db`，`npm run db:test`）：
  - anon 可 select / insert / update；anon `delete` 失敗
  - anon 寫入 `revisions`、`app_settings` 失敗
  - update 後 version +1，並產生 revision；`code` 無法修改
  - 使用舊 version 的條件式 update 影響 0 筆
  - `restore_revision()` 還原內容並產生 `restore` revision
  - 唯讀開關、節流、筆數上限、CHECK constraints 生效
  - `prices` 剛好連結一個項目；`vendors` 未確認可公開時不能填電話
- [x] Seed 測試：執行兩次 `seed-apply`，筆數不變；修改一筆後再執行，修改仍保留。
- [x] `migrate.yml`：main 上有 migration 變更時，先跑 pgTAP，通過後 `supabase db push --remote`。
- [x] 套用到遠端（2026-11-28，Migrate Supabase workflow）。
- [x] 遠端寫入 seed（2026-11-28：227 筆，`npm run seed:apply -- --target remote`）。
- [ ] 遠端關閉 Supabase Auth 註冊。
- [x] `npm run db:types` → `src/data/database.types.ts`（CI 會檢查是否最新）。

**完成條件**：`supabase test db` 全數通過；遠端資料庫已套用 migration 與 seed（212 筆）。

## Phase 2 — 前端基礎（✅ 2026-11-28 完成）

- [x] TanStack Query + IndexedDB persister；online / offline 偵測與提示列。
- [x] App Layout、手機底部導覽列（總覽／行程／區域／更多）、桌機側邊欄。
- [x] `src/schema/`：每張表的 Zod schema；Zod 與 DB 型別一致性測試。`seed:validate` 改為同時使用 Zod 驗證欄位。
- [x] `src/data/repo.ts`：`list`、`insert`、`update`（帶 version）、`softDelete`、`undelete`、`duplicate`、`reorder`；統一錯誤對應（`version_conflict`、`read_only`、`rate_limited`、驗證錯誤）。
- [x] `src/data/realtime.ts`：訂閱並 invalidate。
- [x] 讀取 `app_settings`，唯讀時全站停用編輯。

**完成條件**：repo 層單元測試通過；離線時可以顯示快取資料。

## Phase 3 — 通用 CRUD 元件與行程頁（✅ 2026-11-28 完成；歷史紀錄入口待 Phase 6）

- [x] `EntityForm`：Zod + react-hook-form；手機用 Drawer、桌機用 Dialog。
- [x] `InlineEdit`（備註）、`StatusBadge` / `StatusToggle`（六種狀態的顏色與文字）、`PlanRoleBadge`（主方案／替代／參考）。
- [x] `RowActions`：編輯、複製、刪除（Undo Toast）、歷史紀錄。
- [x] `SortableList`：@dnd-kit，把手 + 長按，fractional `sort_order`，必要時重新編號。
- [x] `ConflictDialog`：比較你的內容與最新內容。
- [x] `SourceBadge`：來源代碼、頁碼、「未查證」標示；點擊顯示原文摘錄。
- [x] 行程頁：18 天時間軸（日期＋星期、地點原文、交通、活動、住宿、預估費用、文件、替代方案、備註）；跨夜交通同時顯示在兩天；候選活動依 `candidate_dates` 以淡色「候選」列在當天下方，不算入行程。

**完成條件**：在手機上完成驗收標準 1–4、11（見 REQUIREMENTS §6）。
- [x] 地圖首頁（使用者追加需求）：Leaflet ＋ OpenStreetMap（lazy load）；區域標記與天數範圍、主行程路線（依交通方式區分線型）、選擇性／僅供參考區域淡色；點某天 ↔ 地圖聯動。每天所在區域由 `src/lib/trip-geography.ts` 從交通、住宿、景點等資料推導，不寫死；區域座標是前端常數 `src/lib/region-geo.ts`（近似值，只用於地圖顯示）。
  - 推導規則：一天的起點是當天第一段交通的出發地；當天只有一段陸路交通時，其他項目的區域視為沿途停靠點（當天往返的側遊可能畫錯）。D01、D18 的國際航班不畫（台灣不是 region）。

## Phase 4 — 各資料模組

- [ ] 區域頁（14 區域，選擇性／僅供參考標示，分頁顯示各類資料）
- [ ] 交通：路線比較（主行程與 `alternative_to` 選項並列，顯示時間、價格、單位）
- [ ] 住宿（入住期間、晚數、房數、人數、早餐、取消政策、歷史與最新報價）
- [ ] 景點（票種價格、開放時間、停留時間）
- [ ] 活動（候選日期、套裝內容、業者）
- [ ] 餐廳、業者（聯絡方式顯示受 `contact_publishable` 控制）
- [ ] 旅行必備、商品價格、待辦清單（依分類分組、一鍵完成）
- [ ] 來源／文件頁：來源清單、相關資料、逐頁摘錄；附件上傳與 PDF 預覽（只限可公開的檔案）
- [ ] 匯率表；`shift_trip_dates()` RPC 與設定頁的「調整出發日」

**完成條件**：所有模組都能在手機上新增、編輯、複製、排序、刪除與復原。

## Phase 5 — 價格比較、預算、衝突檢查、總覽

- [ ] `src/lib/budget.ts`：依 DATA_SCHEMA §4；單元測試涵蓋每種單位、人數未定、等值價格、替代方案不計入、套裝不重複計算。
- [ ] 價格比較頁：依區域、類型、業者、幣別、查證狀態篩選。
- [ ] `src/lib/checks/`：FR-15 的 8 條規則，各有單元測試（以 seed 資料為 fixture，例如 D12 航班 → 夜車轉乘、D10 潛水 → D12 航班）。
- [ ] 總覽頁（FR-12）。

**完成條件**：以 seed 資料執行，缺少住宿與轉乘緩衝會出現警告；歷史價格不會出現在「實際支出」。

## Phase 6 — 歷史紀錄、垃圾桶

- [ ] 單筆歷史紀錄 Drawer：版本列表、欄位 diff、「還原成這個版本」。
- [ ] 「紀錄」頁：全站最近變更，依資料表篩選，分頁載入。
- [ ] 「垃圾桶」頁：已刪除資料，個別或批次復原。

**完成條件**：驗收標準 4、5 通過。

## Phase 7 — 匯出、匯入、備份與還原

- [ ] 匯出完整 JSON（`schema_version: 3`）；匯入預覽與 insert / 覆蓋差異；round-trip 測試。
- [ ] 在 Supabase 設定 `backup_reader` 密碼；建立 Secret `BACKUP_DATABASE_URL`。
- [ ] `scripts/backup.ts` + `backup.yml`：每日排程，有變更才 commit。
- [ ] `scripts/restore.ts` + `restore.yml`（手動觸發，需輸入 commit SHA 與確認字串；使用 `ADMIN_DATABASE_URL`）。
- [ ] 演練：在暫時建立的 Supabase 專案上從備份完整還原。

**完成條件**：驗收標準 7、8 通過。

## Phase 8 — 持續匯入資料

流程見 ARCHITECTURE §9。SRC-001 已完成擷取（Phase D），待 Phase 1 完成後以 `seed:apply` 寫入。之後每份新資料（機票確認、飯店報價、時刻表、WhatsApp 報價…）：

- [ ] 新增 `data/imports/SRC-00N/`（metadata、extracted、import-report）。
- [ ] 新紀錄加到 `data/seeds/*.json`；同一項目的新價格新增 `prices`，不修改舊價格。
- [ ] `seed:validate` → 使用者確認 → `seed:apply`。
- [ ] 更新 `docs/DATA_IMPORT_REPORT.md`。

## Phase 9 — 強化與上線前檢查

- [ ] 手機實機測試（iOS Safari、Android Chrome）：360 px 寬、拖曳、Drawer、軟鍵盤遮擋。
- [ ] Lighthouse：Performance ≥ 90、Accessibility ≥ 95；Supabase client 拆 chunk。
- [ ] 調整節流門檻；演練開啟／關閉唯讀開關。
- [ ] 確認 Supabase 專案不會在旅途中被暫停（免費方案閒置 7 天會暫停）。
- [ ] 撰寫 README：給旅伴的使用說明（不需要帳號）、給維護者的緊急處理步驟。

## 選做（只在需要時實作）

- Edge Function Rate Limiting Proxy（依 IP 限流），並收回 anon 直接寫入權限。
- 附件「離線保存」（Cache Storage）。
- PWA（加到主畫面）。

## 已移除的工作項目

v1 → v2：
- GitHub OAuth、Supabase Auth、登入／註冊頁
- 使用者管理、RBAC、Owner / Editor / Viewer
- 邀請連結與邀請系統
- 透過 GitHub repo 寫入資料（PR-based data editing）
- 以使用者身分為基礎的 RLS policies
- 記錄修改者身分

v2 → v3：
- `quotes`、`attraction_tickets` 資料表（併入 `prices`）
- 獨立的「時刻表」頁（併入交通的參考路線）
- `data-import/inbox|staging|applied` 目錄（改為 `documents/references/` ＋ `data/seeds/` ＋ `data/imports/<SRC>/`）
