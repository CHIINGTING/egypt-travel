# Data Import Report

> 匯入日期：2026-11-27 · 來源：SRC-000（主辦人主行程）、SRC-001（埃及行程 2025年8月，@ks__tw）
> 狀態：**已在本機準備並驗證，尚未寫入 Supabase**（資料庫尚未建立，見 §10）。

## 1. 匯入筆數

| 資料表 | Seed 檔 | 筆數 | 只來自 SRC-000 | 只來自 SRC-001 | 兩者 |
|---|---|---:|---:|---:|---:|
| trips | trip.json | 1 | 1 | – | – |
| regions | regions.json | 14 | 12 | 2 | – |
| sources | sources.json | 2 | – | – | – |
| days | itinerary.json | 18 | 18 | – | – |
| itinerary_items | itinerary.json | 31 | 31 | – | – |
| transports | transportation.json | 21 | 11 | 9 | 1 |
| lodgings | accommodations.json | 9 | – | 9 | – |
| attractions | attractions.json | 20 | 5 | 12 | 3 |
| activities | activities.json | 9 | 2 | 2 | 5 |
| restaurants | restaurants.json | 7 | – | 7 | – |
| vendors | vendors.json | 4 | – | 4 | – |
| prices | prices.json | 32 | – | 32 | – |
| essentials | essentials.json | 8 | 2 | – | 6 |
| checklist_items | checklists.json | 36 | 36 | – | – |
| **合計** | 13 個檔案 | **212** | | | |

交通 21 筆的組成：主行程 11 段、替代方案 6 段（馬特魯 1 段＋SRC-001 5 段，各自指向被替代的主行程交通）、參考路線 4 段（開羅市區與機場計程車 2 段、沙姆沙伊赫與達哈布 2 段）。

「兩者」欄的活動：主辦人在需求中指定了候選日期（04/06 阿布辛貝包車、04/08 熱氣球、04/11 追海豚、04/13–15 錫瓦包車），內容與價格來自 SRC-001。旅行必備的 8 個主題由主辦人指定，其中 6 個的內容來自 SRC-001。
價格 32 筆：TWD 17、EGP 8、USD 7；全部是 `historical_reference`、`unverified`、報價年月 2025-08。

使用者提供的目錄建議中有 `flights.json`；航班與其他交通共用 `transports` 資料表（`mode = flight`），因此放在 `transportation.json`，沒有另外建立 `flights.json`。

## 2. 偵測到的重複並已合併

| SRC-001 項目 | 既有紀錄 | 處理 |
|---|---|---|
| West Bus 開羅 → 錫瓦 NT$294/人 | 主行程 04/12 夜車 `tr-d12-cairo-siwa-west-bus` | 不另建交通紀錄；價格直接連到主行程那一段 |
| 風帆船 USD 20/船 | 主行程 04/05「尼羅河帆船看夕陽」 | 同一筆活動 `act-aswan-felucca`，兩個來源；業者 Monty 只連結在歷史價格上，活動本身尚未選定業者 |
| Temple of Kom Ombo、Temple of Edfu | 主行程 04/07 康孟波、埃德富 | 同一筆景點，兩個來源 |
| 阿布辛貝神殿一日來回 | 主行程 04/06 | 同一筆景點 `attr-abu-simbel-temples` |
| 吉薩騎駱駝的 USD 價格（10／20／30） | 同一列的 EGP 價格 | 建立為等值價格（`equivalent_of_code`），預算只計一筆 |

`seed:validate` 的自動重複檢查（同名、同路線）：**0 筆**。

## 3. 缺少的欄位

所有未知值都是 `null`（畫面上顯示「待定」）。少數欄位是依常理推定後填入的，全部都標示在 `_review` 並列在 §10：D01 當晚在機上（`night_plan = in_flight`、國際線 `is_overnight = true`）、D04 當晚回開羅住宿、計程車單位 `per_ride`、落地簽單位 `per_person`。其他欄位都沒有推測。主要缺口：

| 類別 | 缺少的內容 |
|---|---|
| 旅程 | 旅伴人數 |
| 航班（4 段） | 航空公司、航班號、起降時間、行李額度、轉機點；國際線抵達日期 |
| 其他主行程交通（7 段） | 交通方式（4 段為 null）、業者、時間、車站、票價 |
| 住宿 | 主行程每一晚都還沒有住宿；9 筆候選住宿都沒有入住日期、房數、人數、取消政策、地址、地圖連結 |
| 景點 | 20 筆都沒有開放時間、門票價格、停留時間、地圖連結 |
| 活動 | 黑白沙漠、水肺潛水沒有業者與報價；錫瓦包車涵蓋天數未知 |
| 餐廳 | 7 筆都沒有地址、地圖、營業時間、人均價格 |
| 業者 | 4 筆都沒有可公開的聯絡方式 |
| 旅行必備 | 換匯、保險沒有內容 |

另有 36 個欄位層級的待確認事項（`_review`），套用 seed 時會加到各紀錄的備註，前面加上「待確認：」。

## 4. 需要查證的歷史價格（32 筆，全部 2025-08）

| 類別 | 項目 | 原始價格 | 單位 | 頁 |
|---|---|---|---|---|
| 交通 | 開羅機場 → 舊開羅市區 計程車 | 約 220 EGP | 每趟（推定） | 1 |
| 交通 | 舊開羅市區 → 吉薩 計程車 | 約 220 EGP | 每趟（推定） | 1 |
| 交通 | Super Jet 開羅 → 阿斯旺 | 405 TWD | 每人 | 2 |
| 交通 | 尼羅河河輪 阿斯旺 → 盧克索（三天兩夜） | 50 USD | 每人每晚（雙人房） | 2, 4 |
| 交通 | GoBus 盧克索 → 胡爾加達 | 246 TWD | 每人 | 2 |
| 交通 | GoBus 胡爾加達 → 開羅 | 262 TWD | 每人 | 3 |
| 交通 | West Bus 開羅 → 錫瓦 | 294 TWD | 每人 | 3 |
| 交通 | West Bus 錫瓦 → 開羅 | 294 TWD | 每人 | 3 |
| 交通 | GoBus 開羅 → 沙姆沙伊赫 | 346 TWD | 每人 | 3 |
| 交通 | GoBus 沙姆沙伊赫 → 達哈布 | 145 TWD | 每人 | 3 |
| 住宿 | Columbia downtown cairo（含早餐） | 421 TWD | 每間每晚（平均） | 1 |
| 住宿 | Hassan Pyraminds Hotel（含早餐） | 333 TWD | 每間每晚（平均） | 2 |
| 住宿 | 阿斯旺 Airbnb 公寓 | 233 TWD | 每人每晚（7 人平分） | 2 |
| 住宿 | Luxor Nile Place | 240 TWD | 每人每晚（7 人平分） | 2 |
| 住宿 | Luxe Nest Guest House | 258 TWD | 每人每晚（4 人平分） | 2 |
| 住宿 | Bayt Hassan A12 | 700 TWD | 每間每晚（平均） | 3 |
| 住宿 | Dar Ismail Siwa | 404 TWD | 每間每晚（平均） | 3 |
| 住宿 | SHARM EL MAYAH | 740 TWD | 每間每晚（平均） | 3 |
| 住宿 | 達哈布 Airbnb | 448 TWD | 每間每晚（平均） | 3 |
| 活動 | 騎駱駝 1／2／3 小時 | 500／1,000／1,500 EGP（＝10／20／30 USD） | **未說明** | 2 |
| 活動 | 阿布辛貝包車 | 15 USD | 每人（7 人包車） | 4 |
| 活動 | 風帆船 2 小時 | 20 USD | 每船 | 4 |
| 活動 | 熱氣球（含接送） | 1,250 EGP | 每人 | 4 |
| 活動 | Dolphin House 浮潛 | 1,000 EGP | 每人 | 4 |
| 活動 | 錫瓦鹽湖＋撒哈拉包車 | 1,000 EGP | 每車（2 人） | 4 |
| 必備 | 落地簽 | 25 USD | 每人（推定） | 1 |
| 必備 | Vodafone SIM 21GB／30 天 | 296 TWD | 每張 | 1 |

另外需要查證的說法：
- 騎駱駝是「政府規定的均一價」——作者說法，未經查證，不可當作現行官方價格。
- Uber／InDrive 在錫瓦、沙姆沙伊赫、達哈布無法使用——2025 年經驗。
- 追海豚「會游泳且不穿救生衣才可下水」——該業者 2025 年的條件，不是安全建議。
- 落地簽資格與費用——必須依我們的護照另外查證。

## 5. 尚未確認的行程項目

| 項目 | 狀態 | 說明 |
|---|---|---|
| D04 黑白沙漠 → 開羅 | 待確認 | 依隔天由開羅搭機推定 |
| D11 海上行程 | 待確認 | 主辦人原文「待討論」 |
| D15 錫瓦 → 馬特魯 | 待確認（替代路線） | 視情況決定 |
| D03、D15、D17 過夜方式 | 未定 | 沙漠過夜方式、是否夜車、回程航班時間 |
| D01 當晚在機上 | 推定 | 依 19:40 起飛推定 |
| 其餘 28 個行程項目 | 計畫中 | **沒有任何一項已預訂** |
| SRC-001 的住宿、餐廳、活動、景點 | 候選 | 不排入行程、不指定日期；候選活動只記錄主辦人指定的候選日期 |

## 6. 因隱私或公開性而排除的內容

| 內容 | 處理 |
|---|---|
| SRC-001 原始 PDF | 未確認可再散布：移到 `documents/references/`（gitignored），不 commit、不上傳 Storage；網站只顯示書目資訊與頁碼 |
| 4 個 WhatsApp 號碼（Monty、熱氣球、追海豚、Ali） | 個人聯絡方式，未確認可公開：只存在 `data/imports/SRC-001/private/contacts.local.json`（gitignored）；seed 中的業者電話為 null，`contact_publishable = false`；本機原文摘錄中的號碼也已移除 |
| SRC-001 逐頁原文摘錄（47 段，近乎全文） | 可否再散布未知：放 `data/imports/SRC-001/private/extracted.json`（gitignored）；repo 只 commit 不含原文的 `page-map.json`。若作者同意公開，可移回 |
| PNR、電子機票號碼、護照號碼 | 本次資料中沒有；schema 不提供這些欄位 |

`seed:validate` 會掃描所有會被 git 追蹤的 `data/`、`docs/`、`CLAUDE.md`（`private/` 除外）是否含國際或本地格式的電話號碼，目前 0 筆。

## 7. Schema 變更

DATA_SCHEMA v2 → v3，完整說明見 [DATA_SCHEMA.md §0](./DATA_SCHEMA.md#0-v2--v3-變更摘要)：

- 新增 `code` 外部代碼與 UUIDv5 主鍵推導（idempotent seed）
- 新增 `regions`、`prices`、`vendors`、`activities`、`restaurants`、`essentials`、`source_links`
- 移除各表的單一價格欄位，以及 `quotes`、`attraction_tickets`（併入 `prices`）
- `sources` 擴充；`source_page` → `source_pages integer[]`
- `item_status` 改為 `candidate / tentative / planned / booked / done / cancelled`
- `days`、`itinerary_items`、`transports`、`lodgings`、`checklist_items` 新增欄位
- 新增預算計算規則（DATA_SCHEMA §4）與衝突檢查（REQUIREMENTS FR-15）

身分驗證相關設計沒有任何變動：仍然沒有登入、沒有使用者資料表、沒有角色。

## 8. 驗證結果

`npm run seed:validate`（`scripts/validate-seeds.mjs`）：

```
Seed 驗證：13 個檔案，共 212 筆
待確認項目（_review）：36
✓ 全部通過
```

檢查項目：代碼唯一且格式正確；所有關聯（區域、天、交通、景點、活動、業者、來源、等值價格、替代方案、待辦清單的相關紀錄）都存在；18 天齊全且 D01–D18 對應正確；日期在旅程範圍內、抵達日不早於出發日、跨日交通有標示跨夜；幣別都在支援清單中；計價單位、價格類型、查證狀態合法；每筆價格剛好連結一個項目；歷史價格有報價日期且未標示為已查證；PDF 來源都有頁碼且在 1–4 頁範圍內；reference_only 區域（含交通的出發／抵達區域）的資料都是候選；**主行程優先**：沒有 SRC-000 來源的紀錄只能是候選、不可指定任何日期、不可是主行程、不可被行程項目連結；替代方案都指向主方案；沒有任何項目標示為已預訂；會被 git 追蹤的 data／docs 檔案中沒有國際或本地格式的電話號碼。

負向測試（在暫存目錄中故意放入錯誤資料）都正確被擋下：不支援的幣別、價格連結兩個項目、刪掉 D18、業者填入電話；參考資料的活動被指定日期並改為計畫中、參考路線改為計畫中、行程項目連結只來自參考資料的景點、docs 中出現本地格式電話。

另外 `scripts/check-bundle.mjs` 新增「含密碼的 postgres:// 連線字串」規則與 2 個測試。
`private/extracted.json` 的 47 段摘錄與 `page-map.json` 所引用的紀錄代碼全部存在。

## 9. 剩餘的規劃工作

`data/seeds/checklists.json`（36 項，皆為待處理）：

| 類別 | 項目 |
|---|---|
| 航班 | 國際去程航班（航空公司、航班號、抵達時間）· 回程航班 · 開羅 → 阿斯旺國內線 · 胡爾加達 → 開羅國內線 |
| 規劃 | 確認旅伴人數 |
| 報價 | 黑白沙漠兩天一夜 · 努比亞村交通與活動 · 風帆船夕陽 · 阿布辛貝包車 · 阿斯旺 → 盧克索包車（停三座神廟） · 盧克索熱氣球 · 胡爾加達水肺潛水兩支 · 錫瓦住宿與交通 |
| 門票 | 菲萊神廟 · 康孟波神廟 · 埃德富神廟 · 伊斯納神廟 |
| 交通 | 黑白沙漠回程時間 · 盧克索 → 胡爾加達 · 開羅機場 → West Bus 車站 · West Bus 夜車時刻與票價 · 錫瓦 → 開羅 · 評估馬特魯路線 |
| 行程 | 盧克索西岸 · 盧克索東岸 · 04/11 海上行程 · 錫瓦三天 · 開羅 04/02、04/16、04/17 |
| 住宿 | 每晚住宿 |
| 文件 | 簽證與入境規定 · 旅遊保險（含潛水） · SIM／eSIM · SRC-001 可否再散布 · SRC-001 聯絡方式可否公開 |
| 預算 | 目前匯率 |
| 安全 | 緊急聯絡資訊 |

## 10. 假設與決策

| # | 內容 | 可否推翻 |
|---|---|---|
| 1 | 年份 2027 為暫定；seed 以 `day_number` 表示日期，修改 `trip.json` 的 `start_date` 即可整體平移 | 是 |
| 2 | D01 當晚在機上、D04 回開羅住宿為推定，並已標示 | 是 |
| 3 | 計程車 `per_ride`、落地簽 `per_person` 為依性質推定的單位，已標示 | 是 |
| 4 | 新增 `sharm-el-sheikh`、`dahab` 兩個 `reference_only` 區域以收錄 SRC-001 資料 | 是 |
| 5 | 尼羅河河輪建模為「交通」的替代選項（同時含住宿），價格只記一次 | 是 |
| 6 | 阿布辛貝包車建模為「活動」，作為 04/06 來回交通的候選方案；是否含門票未知 | 是 |
| 7 | 主辦人行程記為來源 `SRC-000` | 是 |
| 8 | 中文譯名「祖韋拉門」與 Abeer 的英文拼字修正只放在顯示名稱，原文保留在 `name_original` | 是 |
| 9 | 衝突檢查的門檻（轉乘 3 小時、潛水後 12／18 小時）是可調整的預設值，不是醫療或安全建議 | 是 |

## 11. 已寫入 Supabase（2026-11-28）

使用者確認後執行 `npm run seed:apply -- --target remote --apply --yes`：

- 新增 227 筆（212 筆資料 ＋ 15 筆 `source_links`），略過 0 筆；revisions 228 筆（含設定 `trips.source_id` 的 1 筆 update）。
- 之後再跑 `npm run seed:plan -- --target remote`：將新增 0、已存在 227。
- 抽查：D01 = 2027-04-01、D18 = 2027-04-18；4 個 vendors 的 phone 都是 null。
- 從現在起 Supabase 是正式資料來源；`data/seeds/` 只是初始資料與復原基準。重跑 seed 只會補回不存在的列，不會覆蓋旅伴的修改（但會補回被硬刪的 seed 列，要永久移除須同時修改 seed 檔）。
