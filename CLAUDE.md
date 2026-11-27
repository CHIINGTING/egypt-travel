# CLAUDE.md

公開、免登入的協作式旅遊規劃網站（埃及旅行）。任何拿到網址的人都能查看與編輯所有資料。

設計文件：
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)
- [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md)
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- [docs/HANDOFF.md](docs/HANDOFF.md) — **先讀這份**：目前狀態、待辦、待決定事項、私人檔案（private repo）還原方式
- [docs/TRIP_OVERVIEW.md](docs/TRIP_OVERVIEW.md) — 實際行程（2027-04-01～04-18，18 天）
- [docs/DATA_IMPORT_REPORT.md](docs/DATA_IMPORT_REPORT.md) — 已匯入的資料與待確認事項

## Stack

React + TypeScript + Vite · Tailwind + shadcn/ui · TanStack Query（IndexedDB 持久化） · Zod · @dnd-kit · Supabase（PostgreSQL、Data API、Realtime、Storage） · GitHub Pages · GitHub Actions。沒有自建 Backend。

## Commands

```bash
npm run dev               # 本機開發（需要 .env.local）
npm run lint && npm run typecheck && npm test
npm run build
npm run db:start          # 本機 Supabase（Docker；CLI 為專案套件，用 npx supabase）
npm run db:reset          # 重新套用 migrations
npm run db:test           # pgTAP 測試
npm run db:types          # 產生 src/data/database.types.ts
npm run seed:validate     # 驗證 data/seeds/（代碼、關聯、幣別、日期、單位、頁碼、隱私）
npm run seed:plan -- --target local|remote    # 預演（只讀），列出將新增的筆數
npm run seed:apply -- --target local|remote   # insert-only；remote 必須先取得使用者確認
npm run check:bundle      # build 後掃描 bundle 是否含高權限 key
```

## 目錄

```
data/seeds/*.json          # 初始資料與復原基準（上線後 Supabase 才是正式資料來源）
data/imports/<SRC-xxx>/    # 每個來源：metadata.json、page-map.json、import-report.md、extracted.json（不可再散布時放 private/）、private/（gitignored）
documents/references/      # 原始 PDF、截圖（gitignored，不可 commit）
scripts/                   # validate-seeds、check-bundle、（之後）seed-apply、backup、restore
supabase/migrations/       # Schema
```

## 絕對規則

1. **不實作任何身分驗證**：不做 GitHub OAuth、Supabase Auth、登入／註冊、使用者管理、RBAC、角色、邀請系統，也不記錄修改者身分。若有任務看起來需要這些功能，先停下來詢問。
2. **前端只能使用 Publishable Key**（`VITE_SUPABASE_PUBLISHABLE_KEY`）。Service Role Key、`sb_secret_*`、DB 連線字串絕不能進入 `src/`、`.env` 範例檔或前端 bundle。
3. **anon 永遠不能 DELETE**：刪除一律是 `update set deleted_at = now()`。不要新增 delete policy，也不要 grant DELETE。
4. **`revisions`、`app_settings` 對 anon 只能讀**，只能由 SECURITY DEFINER trigger／function 寫入。
5. **所有資料存取都經過 `src/data/repo.ts`**。頁面與元件不得直接呼叫 `supabase.from()`。所有 update 都必須帶 `expectedVersion`。
6. **不要手動設定** `version`、`created_at`、`updated_at`，這些由 trigger 維護。
7. **Schema 只透過 migration 修改**：`supabase/migrations/<timestamp>_<name>.sql`，不要修改已經套用過的 migration。新的 Entity 表必須包含共同欄位，並呼叫 `app.attach_standard('<table>')`、加進 `app.audited_tables()`，同時新增 Zod schema 與 pgTAP 測試。
8. **Zod 與 DB constraint 必須一致**（長度、範圍、必填、價格三欄位規則）。
9. **手機優先**：每個功能都要能在 360 px 寬度上操作；表單在手機用 Drawer；觸控目標 ≥ 44 px。
10. 介面文字使用繁體中文。

## 資料匯入規則（使用者提供 PDF、截圖、網址等）

流程見 ARCHITECTURE §9，格式見 DATA_SCHEMA §10。

1. 新來源給代碼 `SRC-00N`，建立 `data/imports/SRC-00N/`（metadata.json 含 sha256；sha256 已存在就不要重複匯入）。原始檔放 `documents/references/`，**不 commit**；未確認可再散布的檔案不上傳 Storage。
2. 逐頁擷取原文到 `extracted.json`（來源不可再散布時放 `private/`，只 commit 不含原文的 `page-map.json`），結構化資料加到 `data/seeds/*.json`，使用新的 `code`。
3. **主辦人主行程（SRC-000）優先**：參考資料一律是 `candidate`，不得自動排入行程、不得指定日期（主辦人指定的候選日期除外，且紀錄必須加上 SRC-000 來源）、不得修改主行程的日期或目的地。
4. **不得捏造**：原文沒有的資訊一律為 `null`，並在 `_review` 說明。不推測時區、不換算幣別、不補完地址或時間、不從記憶中補資料。推算值（例如 15 USD × 7 人）只能寫在 notes 並註明「非原文」。
5. **保留來源**：每筆資料都要有 `sources`（代碼＋PDF 頁碼）、原始幣別、計價單位、`quoted_at`、`original_text`。單位不明時用 `unknown`。
6. **價格只新增**：新報價一律新增 `prices` 紀錄（`price_type` 正確標示），不修改、不刪除舊價格。歷史價格不可標示為 `verified`，也不可當成今年的價格。
7. **遮蔽**：不寫入護照號碼、PNR、電子機票號碼、會員號碼、付款資訊。個人電話／WhatsApp 未確認可公開前放 `data/imports/<SRC>/private/`。
8. 與既有紀錄相同的項目（同路線、同名稱）要連結既有紀錄，不新增重複紀錄。
9. 執行 `npm run seed:validate`，用表格向使用者列出：新增的資料、所有 `_review` 項目、可能重複的資料。
10. **取得使用者明確同意後**，才執行 `seed:apply`（insert-only，不覆蓋旅伴的修改）。
11. 更新 `docs/DATA_IMPORT_REPORT.md`。

## 不可自動做的事

- 不可預訂、付款或代替使用者聯絡業者。
- 不可把 seed 套用到 Supabase，除非使用者明確要求。
- 部署前端不得重新套用 seed 或覆蓋線上資料。

## 部署

- 日常資料修改直接寫入 Supabase，不需要 commit、build 或 deploy。
- 程式碼 push 到 `main` → `deploy.yml` 部署 GitHub Pages；migration 變更 → `migrate.yml`。
- `backup.yml` 每日把資料匯出到 `backups/latest/`。不要手動編輯 `backups/`。
- Secrets 只存放在 GitHub Actions Secrets：`BACKUP_DATABASE_URL`、`ADMIN_DATABASE_URL`、`SUPABASE_ACCESS_TOKEN`、`SUPABASE_DB_PASSWORD`、`SUPABASE_PROJECT_REF`。

## 緊急處理

- 遭到洗版：在 Supabase SQL Editor 執行 `update app_settings set read_only = true where id = 1;`，再用垃圾桶、歷史紀錄或 `restore.yml` 復原。
