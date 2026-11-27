# 埃及旅行 2027（egypt-travel）

公開、免登入的協作式旅遊規劃網站。旅伴不需要帳號、不需要 GitHub，打開網址就能查看與編輯行程、交通、住宿、景點、活動、價格與待辦清單。

- 旅程：2027-04-01（四）台北 19:40 起飛 → 2027-04-18（日）返程，共 18 天（年份暫定，可調整）
- 路線：開羅 → 黑白沙漠 → 阿斯旺 → 阿布辛貝 → 盧克索 → 胡爾加達 → 錫瓦 → 開羅
- 主幣別 TWD，支援 TWD、EGP、USD、EUR；旅伴人數待定

完整行程見 [docs/TRIP_OVERVIEW.md](docs/TRIP_OVERVIEW.md)。目前狀態、待辦與重灌後的還原步驟見 [docs/HANDOFF.md](docs/HANDOFF.md)。

## 目前進度

| 階段                                                     | 狀態                                                 |
| -------------------------------------------------------- | ---------------------------------------------------- |
| 設計文件                                                 | ✅ 完成                                              |
| 實際行程資料（18 天主行程＋參考資料 SRC-001，共 212 筆） | ✅ 已寫入雲端資料庫                                  |
| Phase 0：前端專案架構、CI、部署設定                      | ✅ 已上線 https://chiingting.github.io/egypt-travel/ |
| Phase 1：資料庫（Supabase）與資料寫入                    | ✅ 完成                                              |
| Phase 2 之後：網站功能                                   | 🚧 Phase 2 進行中                                    |

詳見 [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)。

## 給旅伴

> 網站上線後適用。

- **不需要登入。** 任何拿到網址的人都能查看與編輯，所以請不要把網址貼到公開場合。
- **改錯了沒關係。** 刪除的資料會進「垃圾桶」，任何修改都能從「歷史紀錄」還原。
- **兩個人同時改同一筆**時，後儲存的人會看到提示，可以選擇保留哪個版本，不會互相覆蓋。
- **手機可以完整操作**；離線時可以查看最後載入的資料，但不能編輯。
- **狀態標示**：候選（參考資料）→ 待確認 → 計畫中 → 已預訂 → 完成。
- **價格**：標示「歷史參考（2025-08）」的是別人過去的經驗價，不是今年的價格，也不會算進實際支出。
- **請勿填寫**：護照號碼、訂位代號（PNR）、電子機票號碼、信用卡等資訊。網站是公開的，這些資訊可能被拿來修改或取消你的訂位。

## 給維護者

### 技術架構

React + TypeScript + Vite · Tailwind CSS + shadcn/ui · Supabase（PostgreSQL、Data API、Realtime、Storage）· GitHub Pages · GitHub Actions。沒有自建後端，也沒有任何身分驗證。

資料完整性靠「可以復原」而不是「權限」：Soft Delete、資料庫觸發器記錄每次修改、版本號避免互相覆蓋、寫入節流、緊急唯讀開關、每日備份。詳見 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

### 本機開發

需要 Node.js 22.12 以上。

```bash
npm install
cp .env.example .env.local   # 填入 Supabase URL 與 Publishable Key（不填也能啟動，只是沒有資料）
npm run dev
```

| 指令                                              | 用途                                                           |
| ------------------------------------------------- | -------------------------------------------------------------- |
| `npm run dev`                                     | 本機開發伺服器                                                 |
| `npm run build`                                   | 建置到 `dist/`                                                 |
| `npm run lint` / `npm run typecheck` / `npm test` | 檢查與測試                                                     |
| `npm run check:bundle`                            | 掃描 `dist/` 是否含高權限金鑰或資料庫連線字串                  |
| `npm run seed:validate`                           | 驗證 `data/seeds/`（代碼、關聯、幣別、日期、單位、頁碼、隱私） |

### 初次設定（尚未完成）

1. Commit 並 push 到 GitHub（repo 需為 public，GitHub Pages 免費方案的限制）。
2. GitHub → Settings → Pages → Source 選「GitHub Actions」。
3. 建立 Supabase 專案，本機安裝 Supabase CLI，執行 `supabase init`、`supabase link`。
4. GitHub → Settings → Secrets and variables → Actions：
   - Variables：`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`
   - Secrets：`SUPABASE_ACCESS_TOKEN`、`SUPABASE_DB_PASSWORD`、`SUPABASE_PROJECT_REF`
     （之後的備份與還原另需 `BACKUP_DATABASE_URL`、`ADMIN_DATABASE_URL`）

**前端只能使用 Publishable Key。** Service Role Key、Secret Key、資料庫連線字串絕不能放進前端或 commit；CI 會掃描 bundle 擋下。

### 部署

- push 到 `main` → 自動建置並部署到 GitHub Pages（只改文件或資料時不會觸發）。
- 旅伴在網站上的修改直接寫入 Supabase，不需要 commit 或重新部署。
- 部署前端**不會**重新寫入 seed，也不會覆蓋線上資料。

### 目錄

```
src/                     前端程式
scripts/                 驗證、bundle 掃描（之後：seed 寫入、備份、還原）
data/seeds/              初始資料與復原基準（上線後以 Supabase 為準）
data/imports/<SRC-xxx>/  每個參考來源的 metadata、頁碼對照、匯入報告
                         （private/ 不 commit）
documents/references/    原始 PDF、截圖（不 commit）
docs/                    設計文件
.github/workflows/       CI 與部署
```

### 新增參考資料

把 PDF、截圖、報價交給 Claude Code，流程在 [CLAUDE.md](CLAUDE.md) 與 [docs/ARCHITECTURE.md §9](docs/ARCHITECTURE.md)：

1. 原始檔放 `documents/references/`，登記來源代碼 `SRC-00N`。
2. 擷取成結構化資料：保留原文、原幣別、計價單位、報價日期、PDF 頁碼；不知道的欄位留空，不捏造。
3. 參考資料一律是「候選」，不會自動排入主行程；新價格只新增、不覆蓋舊價格。
4. `npm run seed:validate` 通過，並經你確認後才寫入資料庫。

目前的匯入結果見 [docs/DATA_IMPORT_REPORT.md](docs/DATA_IMPORT_REPORT.md)。

### 參考資料的使用限制

SRC-001（@ks__tw《埃及行程 2025年8月》）是第三方文件，尚未確認可以再散布。原始 PDF、逐頁原文與其中的個人 WhatsApp 聯絡方式只存在本機與私人 repo `CHIINGTING/egypt-travel-private`，不會出現在公開 repo 或網站上。若取得作者同意，再另外處理。

### 緊急處理

網站遭到大量惡意修改時：

1. 在 Supabase SQL Editor 執行
   `update app_settings set read_only = true where id = 1;`
   網站會暫停編輯。
2. 用「垃圾桶」「歷史紀錄」復原個別資料；大範圍損壞時從每日備份還原（GitHub Actions 手動執行 `restore.yml`）。
3. 處理完後把 `read_only` 改回 `false`。

（資料庫、備份與還原在 Phase 1、Phase 7 實作後才可用。）

## 文件

| 文件                                                       | 內容                                      |
| ---------------------------------------------------------- | ----------------------------------------- |
| [docs/TRIP_OVERVIEW.md](docs/TRIP_OVERVIEW.md)             | 18 天行程、區域、交通、候選活動、規劃風險 |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)               | 功能與非功能需求、驗收標準                |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)               | 系統架構、安全模型、部署、備份、匯入流程  |
| [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md)                 | 資料表、預算計算規則、Seed 格式           |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | 實作階段與進度                            |
| [docs/DATA_IMPORT_REPORT.md](docs/DATA_IMPORT_REPORT.md)   | 已匯入資料、待確認事項、剩餘工作          |
| [CLAUDE.md](CLAUDE.md)                                     | Claude Code 的開發與匯入規則              |
