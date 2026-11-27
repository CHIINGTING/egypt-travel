# SRC-001 匯入報告 — 埃及行程 2025年8月（@ks__tw）

- 檔案：`埃及行程＠ks__tw (1).pdf`，4 頁，sha256 `f10000aa77487efcd6162373b6ef4779a99787ace9f96e4217851b2165bd5016`
- 擷取方式：`pdftotext` 逐頁擷取後，與使用者提供的摘要逐項核對（PDF 沒有內嵌圖片，沒有需要 OCR 的內容）
- 擷取日期：2026-11-27
- 狀態：歷史參考資料、未查證；可否再散布未知 → **不 commit、不上傳**

## 1. 頁碼核對

使用者摘要中的頁碼全部與原文一致，沒有頁碼錯誤。

| 頁 | 內容 |
|---|---|
| 1 | 前言（43 天）、住宿／伙食／交通總說明、開羅機場入境（簽證、SIM、計程車）、舊開羅市區（景點、2 間餐廳、Columbia downtown cairo、到吉薩的計程車） |
| 2 | 吉薩（騎駱駝、Hassan Pyraminds Hotel、Super Jet）、亞斯文、河輪三天兩夜、盧克索 |
| 3 | 胡爾加達、錫瓦、沙姆沙伊赫、達哈布 |
| 4 | 行程資訊與聯絡方式（河輪、阿布辛貝包車、風帆船、熱氣球、追海豚、錫瓦包車） |

## 2. 摘要與原文的差異

| # | 項目 | 使用者摘要 | PDF 原文 | 處理方式 |
|---|---|---|---|---|
| 1 | 阿布辛貝出發時間 | depart early in the morning | 「建議**半夜**就出發，可以在車上睡…剛天亮抵達也比較不熱」（p.4） | 依原文寫入 `act-abu-simbel-private-car.notes` |
| 2 | 河輪價格條件 | 50 USD/person/night | 「**雙人房**一人一晚50美金」「河輪是算人頭的，不是算房間的」（p.4） | `conditions` 加上「雙人房」與計價方式 |
| 3 | 計程車單位 | Per ride | 「約220埃鎊(**供參**)」，沒有寫單位（p.1） | `unit = per_ride` 標為推定，`conditions = 約略價格` |
| 4 | 騎駱駝單位 | （未列） | 沒有說明是每人、每匹或每團（p.2） | `unit = unknown` |
| 5 | 住宿價格 | 421 TWD Room/night 等 | 全部是「每晚**平均**」（p.1–3） | `conditions = 每晚平均` |
| 6 | Columbia 名稱 | Columbia Downtown Cairo | `Columbia downtown cairo`（小寫） | `name_original` 保留原文，`name` 用摘要的大小寫 |
| 7 | 盧克索住宿名稱 | Luxor Nile Place、Luxe Nest Guest House | 原文先寫「都是自用住宅，**沒有名稱**」，接著列出這兩個名稱（p.2） | 保留名稱，`_review` 註明可能是 Airbnb 房源標題 |
| 8 | 巴士買票方式 | （未列） | 「開羅-亞斯文、錫瓦沒有GoBus，我們直接在**巴士站買票**」（p.1） | 寫入 Super Jet、West Bus 與 `ess-transport-apps` |
| 9 | 追海豚內容 | snorkeling、lunch… | 另有「免費**沙發船**」（p.4），意義不明 | 寫入 notes，標示意義不明 |
| 10 | 錫瓦晚餐 | desert roasted chicken dinner | 「**銀河下**沙漠烤雞晚餐」（p.3） | 不影響資料，維持 |
| 11 | 馬家麵館 | Asian food | 「亞洲胃的救贖」，沒有直接寫菜系（p.1） | `cuisine = 亞洲料理（依作者描述）` |
| 12 | Monty 服務範圍 | Abu Simbel、Felucca、Cruise | 電話寫在風帆船下方，接著「以上三個在亞斯文訂的行程都可以找Monty」（p.4） | 一致；三項都連到 `vendor-monty` |

## 3. 未匯入的內容

| 原文 | 頁 | 原因 |
|---|---|---|
| 「緊湊一點的話，大概20天就能跑完」 | 1 | 作者的意見，不是資料；保留在 `private/extracted.json` |
| 「市區逛逛」「配眼鏡」 | 1 | 作者的個人行程 |
| 達哈布：每天潛水、買菜、騎腳踏車、散步 | 3 | 生活描述，沒有具體地點或價格 |
| 「搭船去約旦，努韋巴港口出境」 | 3 | 不在行程中、沒有價格 |
| 4 個 WhatsApp 號碼 | 4 | 個人聯絡方式，未確認可公開 → 只存 `private/contacts.local.json`（gitignored） |
| 原始 PDF 檔 | — | 未確認可再散布 |
| 逐頁原文摘錄 | 1–4 | 近乎全文，放 `private/extracted.json`；只有價格的簡短原文保留在 `prices.json` |

## 4. 推算值（非原文，只寫在 notes）

- 阿布辛貝包車整車：15 USD × 7 = 105 USD
- 阿斯旺公寓整間：233 × 7 = NT$1,631／晚；Luxor Nile Place：240 × 7 = NT$1,680／晚；Luxe Nest：258 × 4 = NT$1,032／晚

## 5. 匯入結果

詳見 [docs/DATA_IMPORT_REPORT.md](../../../docs/DATA_IMPORT_REPORT.md)。頁碼與紀錄代碼的對照見 `page-map.json`（committed，不含原文）；逐頁原文摘錄（47 段）在 `private/extracted.json`（gitignored），因為本文件可否再散布未知，不把近乎全文的內容放進公開 repo。
