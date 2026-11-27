# Handoff — 目前狀態與重灌後還原步驟

> 最後更新：2026-11-27。電腦重灌前，把只存在本機與對話中的資訊整理在這裡。
> 下次開新的 Claude Code session 時，先讀 `CLAUDE.md` 與本文件。

## 1. 目前狀態

| 項目 | 狀態 |
|---|---|
| 設計文件（ARCHITECTURE、REQUIREMENTS、DATA_SCHEMA v3、IMPLEMENTATION_PLAN、TRIP_OVERVIEW、DATA_IMPORT_REPORT） | ✅ 完成 |
| 行程資料 `data/seeds/`（212 筆，`npm run seed:validate` 通過） | ✅ 2026-11-28 已寫入雲端（227 筆，含 15 筆 source_links） |
| Phase 0 前端架構（Vite、React、Tailwind、shadcn、ESLint、Vitest） | ✅ 完成，本機可執行 `npm run dev` |
| GitHub repo `CHIINGTING/egypt-travel`（public，預設分支 `main`） | ✅ 已 push；舊的 `master` 已刪除 |
| CI workflow | ✅ 通過 |
| GitHub Pages | ✅ 2026-11-28 已啟用：https://chiingting.github.io/egypt-travel/ （目前是 Phase 0 首頁） |
| Supabase 專案 | ✅ 已建立（ref `zpggpofzmvlcxhhmskia`）；Secrets 已設定 |
| Phase 1 migration（4 個）＋ pgTAP（396 tests） | ✅ 已審查；2026-11-28 已套用到雲端 |
| Phase 2 前端基礎（repo 層、Zod、離線快取、Realtime、唯讀、手機導覽） | ✅ 2026-11-28 完成；網站可瀏覽 18 天、區域，尚不能編輯（Phase 3） |
| 地圖首頁＋Phase 3 編輯（每天、行程項目的新增／編輯／複製／刪除＋復原／排序、衝突對話框） | ✅ 2026-11-28 完成 |
| 私人檔案（SRC-001 PDF、原文摘錄、WhatsApp 聯絡方式） | ✅ 備份在 private repo `CHIINGTING/egypt-travel-private` |

## 2. 重灌後還原步驟

1. 安裝 Node.js 22.12 以上、Git、GitHub CLI（`gh`），執行 `gh auth login`。
2. 取回程式碼與私人檔案：
   ```bash
   git clone https://github.com/CHIINGTING/egypt-travel.git
   git clone https://github.com/CHIINGTING/egypt-travel-private.git
   cp -R egypt-travel-private/documents egypt-travel-private/data egypt-travel/
   cd egypt-travel
   git status            # 不應出現任何新檔案（私人檔案都被 .gitignore 排除）
   npm ci
   npm run seed:validate # 應顯示「全部通過」
   ```
3. 設定 git 身分（`git config user.name` / `user.email`），commit 時使用 GitHub 帳號 `CHIINGTING`。
4. 建立 `.env.local`：`cp .env.example .env.local`，有 Supabase 之後再填（見 §3）。
5. 啟動：`npm run dev`，開 **http://localhost:5173/egypt-travel/**（結尾的 `/egypt-travel/` 不可省略）。
   - 若出現「Found another Vite dev process」，代表已經有一個在跑，直接開網址即可，或先 `Ctrl + C` 停掉舊的。

## 2.1 Supabase 連線資訊（公開值，可安心記錄）

```
VITE_SUPABASE_URL=https://zpggpofzmvlcxhhmskia.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_O3XlDUyiFxNn_KMLPq-3kw_l-Zl9JIB
```

這兩個值本來就會打包進公開網頁。重灌後直接貼進 `.env.local`。GitHub Actions Variables 已設定這兩個值，Secret `SUPABASE_PROJECT_REF` 也已設定。
Database Password、Secret key、service_role **不記錄在這裡**，由維護者自行保管。

## 3. 待辦（需要維護者手動處理）

1. ~~啟用 GitHub Pages~~：✅ 已完成（Source 為 GitHub Actions）。
2. **建立 Supabase 專案**（免費方案）：
   - https://supabase.com → New project，名稱 `egypt-travel`，Region 選 Tokyo 或 Singapore。
   - Data access 設定：✅ Enable Data API、❌ **不勾** Grant API access to new tables automatically、✅ Enable RLS on new tables automatically（原因見 DATA_SCHEMA §6）。
   - **Database Password 自己保管**（密碼管理器），不要貼到對話或 commit。
   - Project Settings → API Keys：取得 **Project URL** 與 **Publishable key**（`sb_publishable_…`）。**不要**使用 Secret key／service_role。
   - 填入 `.env.local` 的 `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`，重新啟動 `npm run dev`，首頁會顯示「已設定」。
3. **GitHub Actions 設定**（Settings → Secrets and variables → Actions）：
   - Variables：`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`
   - Secrets：`SUPABASE_ACCESS_TOKEN`、`SUPABASE_DB_PASSWORD`、`SUPABASE_PROJECT_REF`
4. **Secrets 設定方式**（在自己的終端機執行，值不要貼到對話）：
   - Database Password：Project Settings → Database → Reset database password → Generate，先存到密碼管理器。
   - Access token：https://supabase.com/dashboard/account/tokens → Generate new token（`sbp_…`）。
   - `gh secret set SUPABASE_DB_PASSWORD -R CHIINGTING/egypt-travel`、`gh secret set SUPABASE_ACCESS_TOKEN -R CHIINGTING/egypt-travel`
   - 設好後，push 含 migration 變更的 commit（或手動執行 Migrate Supabase workflow）就會先測試、再套用到雲端。
5. **關閉 Supabase Auth 註冊**：Authentication → Sign In / Providers → 關閉 Allow new users to sign up（本專案不使用登入）。
6. 本機資料庫：Supabase CLI 已是專案套件（`npx supabase`），不需另外安裝；需要 Docker Desktop。`npm run db:start` 啟動、`npm run db:test` 測試、`npm run db:stop` 停止。

## 4. 待決定事項

| 事項 | 目前做法 |
|---|---|
| SRC-001 作者 @ks__tw 是否同意公開 PDF 與聯絡方式 | 未取得同意前：PDF、原文摘錄、4 個 WhatsApp 號碼都只放 private repo，網站只顯示書目、頁碼與價格短引文 |
| 旅伴人數 | 未定；預算的團體金額會顯示「待定」 |
| 年份 2027 | 暫定；上線前改 `data/seeds/trip.json` 的 `start_date` 即可整體平移 |
| `.claude/agents/`（implementer、reviewer）已公開在 repo | 內容無機密；若不想公開，可加入 `.gitignore` 並從 repo 移除 |

## 5. 下一步：Phase 1（資料庫與資料寫入）

有了 Supabase 專案後，請 Claude Code 依 `docs/IMPLEMENTATION_PLAN.md` Phase 1 進行：
migrations（資料表、RLS、trigger、`restore_revision()`、Storage）→ pgTAP 測試 → `scripts/seed-apply.mjs` → **使用者確認後**才寫入 212 筆資料。

前一次 reviewer 留下的注意事項：
- `seed-apply` 要實測分批寫入（每批 ≤ 100 筆）不會被寫入節流擋下。
- 要驗證 idempotent：執行兩次筆數不變；網站上修改過的資料不會被覆蓋。
- 4 筆活動的候選日期（04/06 阿布辛貝包車、04/08 熱氣球、04/11 追海豚、04/13–15 錫瓦包車）出自主辦人需求，因此同時標示 SRC-000 與 SRC-001 為來源。

## 6. 這次對話中確定的重要決定

- **完全不做登入**：沒有 OAuth、Supabase Auth、使用者管理、角色、邀請；資料完整性靠 Soft Delete、revision history、version、節流、唯讀開關、每日備份。
- **主辦人主行程（SRC-000）優先**：參考資料一律是「候選」，不自動排入行程、不改日期或目的地。
- **價格多筆並存**：歷史參考、估價、最新報價、議價、官方、實付分開記錄；新價格只新增不覆蓋；歷史價不計入實際支出。
- **不捏造**：未知為 null／待定；推定值都標示「待確認」。
- **不儲存** PNR、電子機票號碼、護照號碼、付款資訊。
- **Seed 只新增、不覆蓋**（UUIDv5 + `on conflict do nothing`），部署前端不會重新寫入資料。
- 摘要與 PDF 原文的差異已記錄在 `data/imports/SRC-001/import-report.md`（例如阿布辛貝建議「半夜」出發、河輪為雙人房計價、騎駱駝單位未說明）。
