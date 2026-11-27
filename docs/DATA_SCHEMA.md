# Data Schema

> 版本：v3（2026-11-27）— 依實際行程與 SRC-001 補上區域、多筆價格、業者、餐廳、活動、旅行必備資訊與來源追溯。
> 仍然沒有 users / roles / memberships / invitations 等資料表。
> 正式定義以 `supabase/migrations/` 為準；本文件說明設計，並提供關鍵 SQL。實作與本文件 SQL 範例的差異見 §11。

## 0. v2 → v3 變更摘要

| 變更 | 原因 |
|---|---|
| 新增 `code`（穩定外部代碼）＋ UUIDv5 主鍵推導 | Seed 與匯入必須是 idempotent，可重複執行而不產生重複資料 |
| 新增 `regions`，各表加上 `region_id` | 依旅遊區域篩選與分組 |
| 新增 `prices`，**移除各表的單一價格欄位**與 `quotes`、`attraction_tickets` | 同一項目需要多筆價格（歷史、報價、議價、官方、實付），不可只存一個會被覆蓋的價格 |
| 新增 `vendors`、`activities`、`restaurants`、`essentials` | 業者報價、活動、餐廳、旅行必備資訊 |
| 新增 `source_links`；`source_page` → `source_pages integer[]` | 一筆資料可能來自多個來源、多個頁碼（例如河輪：第 2、4 頁） |
| `sources` 擴充（作者、檔名、雜湊、發布日期、可否再散布…） | 來源管理與頁碼層級追溯 |
| `item_status` 改為 `candidate / tentative / planned / booked / done / cancelled` | 區分「參考候選」「待確認」「主行程」「已預訂」 |
| `itinerary_items` 加上 `plan_role`、`alternative_to_id`、`covered_by_item_id`、`selected_price_id` | 主方案／替代方案，以及避免預算重複計算 |
| `transports` 日期與時間分開存（`depart_date` + `depart_time` + `depart_tz`） | 常常只知道日期、不知道時間；支援跨日夜車 |
| `days` 加上 `day_number`、`location_label`、`plan_text`、`night_plan` | 保留主辦人原文；檢查缺少住宿的夜晚 |

## 1. 慣例

- 所有資料表放在 `public` schema（透過 Data API 公開）；內部 helper function 放在 `app` schema（不公開）。
- **主鍵**：`uuid`。由網站新增的資料用 `gen_random_uuid()`；由 seed 或匯入建立的資料，主鍵為
  `uuidv5(namespace = '35a25370-231c-42f6-93d5-400392e305c1', name = '<table>:<code>')`，
  因此同一份 seed 執行幾次都會得到相同的 id。
- **`code`**：穩定、可讀的外部代碼（例如 `SRC-001`、`D05`、`aswan`、`price-abu-simbel-001`）。網站新增的資料可為 null。每張表 `unique (code) where code is not null`。建立後不應修改。
- **日期**：`date`；只有「當地時刻」意義的欄位用 `time` 加上 IANA 時區欄位。資料來源只給到月份時（例如 `2025-08`），用 text 欄位儲存部分日期，格式 `^\d{4}(-\d{2}(-\d{2})?)?$`。
- **金額**：`numeric(12,2)`，幣別為 ISO 4217 三碼大寫，必須在 `trips.supported_currencies` 中。**不換算、不四捨五入原始金額。**
- **未知值一律為 `null`**，不使用空字串、0 或預設值代替。畫面上顯示「待定」。
- 欄位命名為 snake_case，Zod schema 使用相同名稱。

## 2. 共同欄位

所有可編輯的資料表（下稱「Entity 表」）都包含：

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | uuid PK | 見 §1 |
| `trip_id` | uuid FK → trips | |
| `code` | text，nullable | 穩定外部代碼 |
| `sort_order` | double precision not null default 0 | 拖曳排序 |
| `status` | `item_status` not null default `'planned'` | 見下表 |
| `notes` | text，≤ 5000 字 | 備註；匯入的待確認事項以「待確認：」開頭附在這裡 |
| `source_id` | uuid FK → sources，nullable | 主要來源 |
| `source_pages` | integer[]，每個元素 > 0 | PDF 頁碼 |
| `version` | integer not null default 1 | Optimistic Locking，由 trigger 維護 |
| `created_at` / `updated_at` | timestamptz | 由 trigger 維護 |
| `deleted_at` | timestamptz，nullable | Soft Delete |

`item_status`：

| 值 | 意義 | 畫面 |
|---|---|---|
| `candidate` | 參考資料中的候選項目，尚未納入計畫 | 灰色「候選」 |
| `tentative` | 已列入計畫但待確認、待討論 | 黃色「待確認」 |
| `planned` | 主行程的一部分，尚未預訂 | 藍色「計畫中」 |
| `booked` | 已預訂、已付款或已確認 | 綠色「已預訂」 |
| `done` | 已完成（行程結束、待辦完成） | 勾選 |
| `cancelled` | 取消（保留紀錄） | 刪除線 |

例外：`regions` 用 `visit_status`，`prices` 用 `verification_status`，兩者都沒有 `status`。

## 3. 資料表

### 3.1 `trips`
| 欄位 | 型別 | 說明 |
|---|---|---|
| `title` | text 1–200 | 「埃及旅行 2027」 |
| `destination` | text | |
| `start_date`, `end_date` | date | `end_date >= start_date`；年份 2027 為暫定 |
| `departure_place` | text | 「台北 Taipei」 |
| `departure_local_time` | time | 19:40 |
| `departure_tz` | text | `Asia/Taipei` |
| `timezone` | text default `'Africa/Cairo'` | |
| `base_currency` | char(3) | `TWD` |
| `supported_currencies` | char(3)[] | `{TWD,EGP,USD,EUR}` |
| `travelers_count` | integer > 0，nullable | 旅伴人數；null = 未定 |
| ＋ 共同欄位（`trip_id` 除外） | | |

**調整年份**：上線前修改 `data/seeds/trip.json` 的 `start_date` 後重新 seed（所有日期由 `day_number` 推算）。上線後透過 RPC `shift_trip_dates(p_new_start date)` 平移 trip、days、transports、lodgings、activities 的所有日期（Phase 4 實作，同樣會留下 revision）。

### 3.2 `regions` — 旅遊區域
| 欄位 | 型別 | 說明 |
|---|---|---|
| `code` | text not null unique | `cairo`、`aswan`… |
| `name_zh`, `name_en` | text | |
| `visit_status` | text | `planned` / `optional` / `reference_only` |
| ＋ 共同欄位（`status` 除外） | | |

`reference_only` 區域（沙姆沙伊赫、達哈布）的資料只能是 `candidate`，不進入預算與行程檢查。

### 3.3 `sources` — 資料來源
| 欄位 | 型別 | 說明 |
|---|---|---|
| `code` | text not null unique | `SRC-000`（主辦人行程）、`SRC-001`… |
| `kind` | `source_kind` | `organizer_itinerary` / `pdf` / `web` / `screenshot` / `flight_confirmation` / `hotel_quote` / `timetable` / `whatsapp_quote` / `official_site` / `email` / `manual` / `other` |
| `title` | text 1–300 | |
| `author` | text | |
| `original_filename` | text | |
| `sha256` | text unique | 檔案雜湊，重複匯入判斷用 |
| `published_at` | text（部分日期） | `2025-08` |
| `imported_on` | date | |
| `url` | text，`^https?://` | |
| `page_count` | integer | |
| `description` | text | |
| `verification_status` | `verification_status` | `unverified` / `verified` / `outdated` / `disputed` |
| `redistribution` | text | `permitted` / `not_permitted` / `unknown`。不是 `permitted` 時，原始檔不得上傳到公開 Storage |
| `attachment_id` | uuid FK → attachments，nullable | 可公開的原始檔 |
| `region_ids` | uuid[] | 相關區域 |
| ＋ 共同欄位 | | |

### 3.4 `source_links` — 額外來源
一筆資料的主要來源放在 `source_id` / `source_pages`；其他來源放這裡。「來源」頁用它與各表的 `source_id` 列出某來源的所有相關資料。

| 欄位 | 型別 |
|---|---|
| `source_id` | uuid FK → sources |
| `ref_table` | text（必須在 `app.audited_tables()` 中） |
| `ref_id` | uuid |
| `pages` | integer[] |
| `note` | text |
| ＋ 共同欄位 | |

### 3.5 `attachments` — 檔案
與 v2 相同：`storage_path`（unique）、`original_filename`、`mime_type`、`size_bytes`、`page_count`、`title`、`ref_table`、`ref_id` ＋ 共同欄位。

### 3.6 `days`
| 欄位 | 型別 | 說明 |
|---|---|---|
| `day_number` | smallint ≥ 1 | D01 = 1；同一 trip 中未刪除的資料不可重複 |
| `date` | date | = `trips.start_date + day_number - 1`（由 seed 與 `shift_trip_dates()` 維護） |
| `location_label` | text | 主辦人原文，例如「胡爾加達 → 開羅 → 錫瓦」 |
| `plan_text` | text | 主辦人原文，例如「搭機返回開羅，晚上搭乘 West Bus 前往錫瓦」 |
| `title` | text | 使用者可另外取的標題 |
| `night_plan` | text，nullable | `lodging` / `overnight_transport` / `in_flight` / `tour_included` / `none`；null = 未定 |
| ＋ 共同欄位 | | |

### 3.7 `itinerary_items` — 行程項目
| 欄位 | 型別 | 說明 |
|---|---|---|
| `day_id` | uuid FK → days，nullable | null = 尚未排入某天 |
| `kind` | text | `activity` / `transport` / `stay` / `meal` / `free` / `note` |
| `title` | text 1–200 | 盡量沿用原文 |
| `start_time`, `end_time` | time | 當地時間 |
| `region_id` | uuid FK → regions | |
| `place_name`, `map_url` | text | |
| `transport_id` / `lodging_id` / `attraction_id` / `activity_id` / `restaurant_id` | uuid FK，nullable | 最多只能填一個（`num_nonnulls(...) <= 1`） |
| `plan_role` | text not null default `'primary'` | `primary` / `alternative` |
| `alternative_to_id` | uuid FK → itinerary_items | `plan_role = 'alternative'` 時必填 |
| `covered_by_item_id` | uuid FK → itinerary_items | 被某個套裝行程涵蓋，預算不另計 |
| `selected_price_id` | uuid FK → prices | 預算採用的價格 |
| ＋ 共同欄位 | | |

### 3.8 `transports` — 交通（主行程、替代方案、參考路線）
| 欄位 | 型別 | 說明 |
|---|---|---|
| `mode` | `transport_mode`，nullable | `flight` / `train` / `bus` / `private_car` / `taxi` / `cruise` / `ferry` / `tour_vehicle` / `walk` / `other`；null = 待定 |
| `operator` | text | 航空公司、客運公司 |
| `service_number` | text | 航班號、車次 |
| `from_place`, `to_place` | text | |
| `from_station`, `to_station` | text | 機場代碼或車站 |
| `from_region_id`, `to_region_id` | uuid FK → regions | 路線比較用 |
| `depart_date`, `depart_time`, `depart_tz` | date, time, text | 可以只有日期 |
| `arrive_date`, `arrive_time`, `arrive_tz` | date, time, text | `arrive_date >= depart_date` |
| `duration_minutes` | integer | 預估時間 |
| `duration_text` | text | 原文，例如「三天兩夜」 |
| `is_round_trip` | boolean | |
| `is_overnight` | boolean，nullable | |
| `ticket_class` | text | |
| `luggage_allowance` | text | 原文 |
| `intermediate_stops` | text[] | 停靠點 |
| `booking_url` | text | |
| `vendor_id` | uuid FK → vendors | |
| `plan_role` | text | `primary` / `alternative` / `reference` |
| `alternative_to_id` | uuid FK → transports | 指向被替代的主行程交通 |
| ＋ 共同欄位 | | |

**不提供** PNR、電子機票號碼、護照號碼等欄位。
路線比較頁以 `(from_region_id, to_region_id)` 分組，主行程與其 `alternative_to_id` 選項並列。

### 3.9 `lodgings` — 住宿
| 欄位 | 型別 | 說明 |
|---|---|---|
| `name` | text | 顯示名稱 |
| `name_original` | text | 來源原文（含拼字錯誤） |
| `name_canonical` | text | 查證後的正式名稱 |
| `region_id` | uuid FK | |
| `platform` | text | Agoda、Airbnb、Booking.com… |
| `booking_url`, `address`, `map_url`, `phone` | text | `phone` 只放飯店公開電話 |
| `check_in`, `check_out` | date | `check_out > check_in` |
| `nights` | integer generated always as `(check_out - check_in)` stored | |
| `check_in_time`, `check_out_time` | time | |
| `rooms`, `guests` | integer > 0 | |
| `room_type` | text | |
| `breakfast_included` | boolean，nullable | null = 未知 |
| `cancellation_policy` | text | |
| ＋ 共同欄位 | | |

### 3.10 `attractions` — 景點
`name_zh`、`name_en`、`region_id`、`map_url`、`url`、`opening_hours`（原文）、`duration_minutes`、`booking_url` ＋ 共同欄位。
票種與票價放在 `prices`（`option_label` 例如「外國成人」「外國學生」「攝影」）。

### 3.11 `activities` — 活動、行程團、包車
| 欄位 | 型別 | 說明 |
|---|---|---|
| `title` | text | |
| `kind` | text | `desert_tour` / `camel_ride` / `boat` / `private_car_tour` / `balloon` / `scuba_diving` / `snorkeling` / `other` |
| `region_id` | uuid FK | |
| `vendor_id` | uuid FK → vendors | |
| `duration_minutes`, `duration_text` | integer, text | |
| `candidate_dates` | date[] | 候選日期（由主辦人指定，不會自動排入行程） |
| `included_attraction_ids` | uuid[] | 套裝內容，用於避免重複計價 |
| `includes`, `excludes`, `conditions` | text | |
| ＋ 共同欄位 | | |

### 3.12 `restaurants`
`name_zh`、`name_en`、`name_original`、`region_id`、`cuisine`、`recommended_dishes text[]`、`address`、`map_url`、`opening_hours`、`menu_attachment_ids uuid[]`、`verification_status` ＋ 共同欄位。人均價格放在 `prices`（`unit = per_person`）。

### 3.13 `vendors` — 業者與聯絡人
| 欄位 | 型別 | 說明 |
|---|---|---|
| `name`, `contact_person` | text | |
| `phone`, `whatsapp`, `email`, `website` | text | |
| `contact_publishable` | boolean not null default false | 聯絡方式是否確認可公開 |
| `contact_verification` | `verification_status` | 號碼是否確認仍有效 |
| `service_region_ids` | uuid[] | |
| `services` | text | |
| `negotiation_notes` | text | |
| `last_contacted_on`, `last_verified_on` | date | |
| ＋ 共同欄位（`status` 表示是否採用：`candidate` → `booked`） | | |

約束：`check (contact_publishable or (phone is null and whatsapp is null and email is null))`。
這是防止誤填，不是權限控制（anon 仍可修改 `contact_publishable`，但會留下 revision）。

### 3.14 `prices` — 價格紀錄（多筆）
| 欄位 | 型別 | 說明 |
|---|---|---|
| `transport_id` / `lodging_id` / `activity_id` / `attraction_id` / `restaurant_id` / `essential_id` / `product_id` | uuid FK | **剛好一個**（`num_nonnulls(...) = 1`） |
| `vendor_id` | uuid FK → vendors | |
| `price_type` | `price_type` | `historical_reference` / `estimate` / `latest_quote` / `negotiated` / `official` / `actual_paid` |
| `option_label` | text | 票種、方案（例如「1 小時（3 座金字塔）」） |
| `amount` | numeric(12,2) ≥ 0 not null | 原始金額 |
| `currency` | char(3) not null | 原始幣別 |
| `unit` | `price_unit` not null | `per_person` / `per_person_night` / `per_room_night` / `per_room_stay` / `per_vehicle` / `per_boat` / `per_ride` / `per_group` / `per_item` / `per_hour` / `total` / `unknown` |
| `group_size` | integer > 0 | 報價時的人數基準（例如 7 人平分） |
| `quantity` | numeric > 0 | 報價涵蓋的數量（例如 2 晚） |
| `conditions`, `includes`, `excludes` | text | |
| `original_text` | text | 來源原文 |
| `quoted_at` | text（部分日期） | 報價或查詢日期，`2025-08` |
| `last_verified_on` | date | |
| `valid_from`, `valid_to` | date | |
| `verification_status` | `verification_status` | |
| `equivalent_of_id` | uuid FK → prices | 同一價格的另一幣別寫法（例如 500 EGP = 10 USD），預算只計一筆 |
| `id`, `trip_id`, `code`, `notes`, `source_id`, `source_pages`, `version`, `created_at`, `updated_at`, `deleted_at` | | 共同欄位（無 `status`、`sort_order`） |

規則：
- 同一項目可以有任意多筆價格；**匯入新價格只新增，不覆蓋舊價格**。
- `historical_reference` 必須有 `quoted_at`，且不可為 `verified`。
- `actual_paid` 是唯一會計入「實際支出」的類型。
- 預訂狀態屬於項目本身（`status = booked`），不屬於價格。

使用者提供的範例 JSON 對應方式：`activity_id` ← `activity_id`、`vendor_id` ← `vendor_id`、`amount` / `currency` / `unit` / `group_size` / `price_type` / `quoted_at` / `source_pages`（陣列）/ `verification_status` / `notes` 直接對應；`booking_status` 改由 `activities.status` 表示。

### 3.15 `essentials` — 旅行必備資訊
`topic`（`visa` / `sim` / `currency_exchange` / `airport_transfer` / `insurance` / `transport_apps` / `cash` / `packing`）、`title`、`content`、`verification_status` ＋ 共同欄位。打包清單的實際項目放在 `checklist_items`（`category = 'packing'`）。

### 3.16 `products`、`links`、`exchange_rates`
- `products`：`name`、`category`、`store`、`region_id`、`url` ＋ 共同欄位（價格在 `prices`）。
- `links`：`title`、`url`（必填）、`category`、`region_id` ＋ 共同欄位。
- `exchange_rates`：`currency`、`rate_to_base numeric(18,8) > 0`、`as_of date`、`source_id` ＋ 共同欄位。只用於顯示換算，換算結果一律標示所用匯率的日期。

### 3.17 `checklist_items`
`title`、`category`（`flight` / `transport` / `lodging` / `quote` / `ticket` / `itinerary` / `documents` / `budget` / `safety` / `packing` / `planning`）、`kind`（`missing_info` / `todo` / `packing`）、`related jsonb`（`[{"table": "...", "id": "..."}]`）、`dates date[]`、`owner_name`（自由輸入，不是帳號）、`due_date` ＋ 共同欄位。`status = 'done'` 表示完成。

### 3.18 `revisions`、`app_settings`（anon 只能讀）

`revisions`：`id bigint identity`、`table_name`、`row_id uuid`、`op`（`insert` / `update` / `soft_delete` / `undelete` / `restore` / `hard_delete`）、`row_version`、`old_data jsonb`、`new_data jsonb`、`changed_at`。索引 `(table_name, row_id, id desc)`、`(changed_at)`。

`app_settings`：單列 `id = 1`；`read_only boolean default false`、`write_limit_per_minute integer default 600`、`max_rows_per_table integer default 5000`、`updated_at`。已加入 Realtime，前端可即時得知唯讀開關。

## 4. 預算計算規則

預算在前端計算（`src/lib/budget.ts`），不寫回資料庫。

1. **計入範圍**：`plan_role = 'primary'`、`status` 不是 `candidate` / `cancelled`、區域不是 `reference_only`、`covered_by_item_id is null` 的行程項目。替代方案與參考路線**不計入**。
2. **採用的價格**：`selected_price_id`；沒有指定時不計入，顯示「待定」。不會自動挑歷史價格。
3. **三種金額分開顯示**：
   - 預估預算：計入範圍內所有項目的採用價格。
   - 已確認費用：其中 `status = booked` 的項目。
   - 實際支出：`price_type = 'actual_paid'` 的價格加總。
4. **依單位計算**（`n` = `trips.travelers_count`）：

   | unit | 團體總額 | 每人 |
   |---|---|---|
   | `per_person` | amount × n | amount |
   | `per_person_night` | amount × n × 晚數 | amount × 晚數 |
   | `per_room_night` | amount × rooms × 晚數 | 團體總額 ÷ n |
   | `per_room_stay` | amount × rooms | 團體總額 ÷ n |
   | `per_vehicle` / `per_boat` / `per_group` | amount × quantity（預設 1） | 團體總額 ÷ n |
   | `per_ride` / `per_item` / `per_hour` | amount × quantity | 團體總額 ÷ n |
   | `total` | amount | 團體總額 ÷ n |
   | `unknown` | 待定 | 待定 |

   缺少 `n`、`rooms`、晚數時，相關金額顯示「待定」，**不當作 0**。
5. **等值價格**：有 `equivalent_of_id` 的價格不會被選為採用價格。
6. **歷史價格**的 `group_size` 與我們的人數不同時，標示「人數基準不同」。
7. **換算**：依 `exchange_rates` 中 `as_of` 最新的匯率換算成 `base_currency`，同時顯示原始金額與匯率日期；沒有匯率時只顯示原幣別小計。

## 5. Trigger 與 Function

### 5.1 寫入前：唯讀開關、節流、version

```sql
create or replace function app.before_write() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare s public.app_settings;
begin
  if current_user in ('anon', 'authenticated') then
    select * into s from public.app_settings where id = 1;
    if s.read_only then
      raise exception 'site is read-only' using errcode = 'P0001', hint = 'read_only';
    end if;
    if (select count(*) from public.revisions
         where changed_at > now() - interval '1 minute') >= s.write_limit_per_minute then
      raise exception 'too many writes' using errcode = 'P0001', hint = 'rate_limited';
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
  else
    new.id := old.id;
    new.code := old.code;            -- code 建立後不可修改
    new.created_at := old.created_at;
    new.version := old.version + 1;
  end if;
  new.updated_at := now();
  return new;
end $$;
```

筆數上限以另一個 `BEFORE INSERT` trigger（`app.enforce_row_cap()`）檢查未刪除的資料數是否超過 `max_rows_per_table`。

### 5.2 寫入後：記錄 revision

```sql
create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.revisions (table_name, row_id, op, row_version, old_data, new_data)
  values (
    tg_table_name,
    coalesce(new.id, old.id),
    case
      when tg_op = 'INSERT' then 'insert'
      when tg_op = 'DELETE' then 'hard_delete'
      when current_setting('app.restoring', true) = 'on' then 'restore'
      when old.deleted_at is null and new.deleted_at is not null then 'soft_delete'
      when old.deleted_at is not null and new.deleted_at is null then 'undelete'
      else 'update'
    end,
    case when tg_op = 'DELETE' then old.version else new.version end,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;
```

`app.audit()` 是 SECURITY DEFINER（擁有者為 `postgres`），因此 anon 雖然沒有 `revisions` 的寫入權限，trigger 仍可寫入。

### 5.3 套用到每張 Entity 表

```sql
create or replace function app.attach_standard(p_table text) returns void
language plpgsql as $$
begin
  execute format('create trigger before_write before insert or update on public.%I
                  for each row execute function app.before_write()', p_table);
  execute format('create trigger enforce_row_cap before insert on public.%I
                  for each row execute function app.enforce_row_cap()', p_table);
  execute format('create trigger audit after insert or update or delete on public.%I
                  for each row execute function app.audit()', p_table);
  execute format('create unique index %I on public.%I (code) where code is not null',
                 p_table || '_code_key', p_table);
  execute format('alter table public.%I enable row level security', p_table);
  execute format('create policy public_read on public.%I for select to public using (true)', p_table);
  execute format('create policy public_insert on public.%I for insert to anon with check (true)', p_table);
  execute format('create policy public_update on public.%I for update to anon using (true) with check (true)', p_table);
  execute format('revoke all on public.%I from anon, authenticated', p_table);
  execute format('grant select, insert, update on public.%I to anon', p_table);
  execute format('alter publication supabase_realtime add table public.%I', p_table);
end $$;
```

新增 Entity 表時，Migration 必須呼叫 `select app.attach_standard('<table>');`，並把表名加進 `app.audited_tables()`。

v3 的 Entity 表：`trips`、`regions`、`sources`、`source_links`、`attachments`、`days`、`itinerary_items`、`transports`、`lodgings`、`attractions`、`activities`、`restaurants`、`vendors`、`prices`、`essentials`、`products`、`links`、`exchange_rates`、`checklist_items`。

### 5.4 還原 RPC

```sql
create or replace function public.restore_revision(p_revision_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.revisions;
  snap jsonb;
  cols text;
  excl text;
begin
  select * into r from public.revisions where id = p_revision_id;
  if not found then raise exception 'revision not found'; end if;
  if not (r.table_name = any (app.audited_tables())) then
    raise exception 'table not allowed';
  end if;

  snap := coalesce(r.new_data, r.old_data);   -- 還原成「該次變更之後」的狀態

  select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position),
         string_agg(format('excluded.%I', c.column_name), ', ' order by c.ordinal_position)
    into cols, excl
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = r.table_name
     and c.column_name not in ('id', 'code', 'version', 'created_at', 'updated_at')
     and c.is_generated = 'NEVER';

  perform set_config('app.restoring', 'on', true);
  execute format(
    'insert into public.%1$I select * from jsonb_populate_record(null::public.%1$I, $1)
     on conflict (id) do update set (%2$s) = row(%3$s)',
    r.table_name, cols, excl) using snap;
  perform set_config('app.restoring', 'off', true);

  return snap;
end $$;

revoke all on function public.restore_revision(bigint) from public;
grant execute on function public.restore_revision(bigint) to anon;
```

還原後 `version` 會遞增，並產生一筆 `op = 'restore'` 的 revision，因此還原也能被還原。
`restore_revision()` 以 SECURITY DEFINER 執行，會繞過 `before_write()` 的節流；需要的話可在函式開頭自行檢查 `app_settings`。
（`lodgings.nights` 是 generated column，已排除在還原欄位之外。）

## 6. 權限總表

| 物件 | anon 權限 |
|---|---|
| Entity 表 | SELECT、INSERT、UPDATE（無 DELETE、TRUNCATE） |
| `revisions` | SELECT |
| `app_settings` | SELECT |
| `restore_revision()` | EXECUTE |
| `shift_trip_dates()` | EXECUTE（Phase 4） |
| `app` schema | 無 |
| Storage `attachments` | 公開讀取；INSERT；無 UPDATE、DELETE |
| 角色 `backup_reader` | 只給備份用：`USAGE` on public、`SELECT` on all tables（密碼在 Supabase 手動設定，不寫進 migration） |

Supabase 專案設定為**不自動授權新資料表**（Data access → Grant API access to new tables automatically 關閉）、自動啟用 RLS。因此所有權限都必須由 migration 明確設定：Entity 表由 `app.attach_standard()` 授權；`revisions`、`app_settings` 需另外 `grant select … to anon`；RPC 需 `grant execute`。pgTAP 測試要涵蓋每張表的 anon 權限，避免漏授權。

## 7. Storage

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', true, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']);

create policy attachments_insert on storage.objects
  for insert to anon with check (bucket_id = 'attachments');
create policy attachments_select on storage.objects
  for select to public using (bucket_id = 'attachments');
-- 不建立 update / delete policy：已上傳的檔案無法被覆蓋或刪除
```

前端上傳時使用 `upsert: false`，路徑一定包含新的 uuid，避免碰撞。
`sources.redistribution <> 'permitted'` 的原始檔（例如 SRC-001）**不上傳**。

## 8. Zod 對應

- `src/schema/common.ts`：`commonFields`、`currencyCode`（限 `supported_currencies`）、`partialDate`、`httpUrl`、`ianaTz`、`itemStatus`。
- `src/schema/prices.ts`：`priceType`、`priceUnit`、「剛好一個項目」與「歷史價格必須有 `quoted_at`」的 `superRefine`。
- 每張表一個 schema：`XxxRow`（從 DB 讀出）、`XxxInsert`（前端送出，不含 `version`、`created_at`、`updated_at`）、`XxxPatch`（partial）。
- 長度與數值範圍必須與 DB CHECK constraint 一致；`npm test` 中有一個測試比對 Zod schema 的欄位與 `supabase gen types` 產生的型別。

## 9. 匯出格式

```json
{
  "schema_version": 3,
  "exported_at": "2026-11-27T10:00:00Z",
  "tables": {
    "trips": [ ... ],
    "days": [ ... ],
    "revisions": [ ... ]
  }
}
```

包含已 Soft Delete 的資料。匯入時 `revisions` 不會被寫回（僅供參考）；`restore.yml` 的完整還原才會還原 `revisions`。

## 10. Seed 與匯入檔格式

```
data/
  seeds/                 # 初始資料與復原基準（committed）
    trip.json  regions.json  sources.json  itinerary.json（days + itinerary_items）
    transportation.json  accommodations.json  attractions.json  activities.json
    restaurants.json  vendors.json  prices.json  essentials.json  checklists.json
  imports/<SRC-xxx>/     # 每個來源一個目錄（committed）
    metadata.json        # 檔名、sha256、頁數、可否再散布
    page-map.json        # 頁碼 → 紀錄代碼（不含原文）
    extracted.json       # 逐頁原文摘錄：只有 redistribution = permitted 才 commit，否則放 private/
    import-report.md     # 該來源的差異與待確認事項
    private/             # gitignored：不可公開的內容（例如個人聯絡方式）
documents/references/    # gitignored：原始 PDF、截圖
```

單表檔案：

```json
{ "table": "prices", "description": "…", "records": [ { "code": "…", … } ] }
```

多表檔案（`itinerary.json`）：`{ "tables": { "days": [...], "itinerary_items": [...] } }`。

Seed 紀錄與資料庫欄位的差異：

| Seed 寫法 | 寫入資料庫時 |
|---|---|
| `"region_code": "aswan"`、`"vendor_code"`、`"transport_code"`… | 轉成對應的 `*_id`（UUIDv5） |
| `"day_code": "D05"` | `day_id` |
| `"depart_day": 5`、`"check_in_day"`、`"candidate_days"`、`"day_numbers"` | 依 `trips.start_date` 轉成日期 |
| `"sources": [{"source": "SRC-001", "pages": [2, 4]}, …]` | 第一筆 → `source_id` / `source_pages`；其他 → `source_links` |
| `"related": ["transports:tr-…"]` | `related: [{table, id}]` |
| `"_review": ["…"]` | 附加到 `notes`，前綴「待確認：」 |
| `"included_attraction_codes"`、`"service_region_codes"`、`"region_codes"` | 對應的 uuid 陣列 |
| `"equivalent_of_code"`、`"alternative_to_code"` | 對應的 `*_id` |

**Seed 只新增、不覆蓋**：`scripts/seed-apply.mjs` 以 `insert … on conflict (id) do nothing` 寫入，已存在的資料（包括旅伴在網站上修改過的）完全不會被改動。重新執行是安全的（idempotent）。

## 11. 實作差異（Phase 1，2026-11-28）

`supabase/migrations/` 與本文件 §5 SQL 範例的差異。以 migration 為準。

| # | 差異 | 原因 |
|---|---|---|
| 1 | `restore_revision()` 明確列出非 generated 欄位 | 原範例 `insert … select *` 遇到 `lodgings.nights` 會失敗 |
| 2 | `restore_revision()` 自行檢查唯讀開關與寫入節流（呼叫者為 anon / authenticated 時） | SECURITY DEFINER 執行時 trigger 看到的身分是 postgres，原本會繞過檢查。**唯讀期間旅伴也無法還原** |
| 3 | `restore_revision()` 回傳還原後的整筆資料（含新 version）；找不到時 errcode `P0002` | 前端需要新的 version 才能繼續編輯 |
| 4 | `audit()` 先判斷 `app.restoring`，再判斷 INSERT | 硬刪除後重建也記為 `restore` |
| 5 | `enforce_row_cap()` 只限制 anon / authenticated；錯誤 hint `row_cap` | 與 `before_write()` 一致；維護者匯入不受限 |
| 6 | `attach_standard()` 拒絕不在 `audited_tables()` 中的表名 | 防止漏登錄 |
| 7 | `source_links.ref_table`、`attachments.ref_table` 的 CHECK 使用常數清單 | CHECK 呼叫 `app.*` 會需要 anon 的 EXECUTE 權限；pgTAP 測試確保兩者與 `audited_tables()` 一致。**新增 Entity 表時要一併更新這兩個 CHECK** |
| 8 | 幣別欄位為 `text` + `^[A-Z]{3}$`（不是 `char(3)`）；`prices`、`exchange_rates` 以 trigger `app.check_currency_supported` 檢查是否在 `supported_currencies` 中 | `char` 會補空白 |
| 9 | 文字長度與必填慣例寫在 entities migration 開頭（code 1–100、名稱 1–200、長文字 1–5000、URL ≤ 2000…）；**不允許空字串**，未知一律 null；`historical_reference` 的兩條規則做成 CHECK | Zod schema（Phase 2）必須照這份對齊 |
| 10 | `source_links.source_id` 必填 | 這就是該連結的來源 |
| 11 | `numeric(12,2)` 會把超過兩位小數的金額四捨五入 | 前端 Zod 需擋下超過兩位小數的輸入，以符合「不四捨五入原始金額」 |
| 12 | 預設權限同時撤銷 PUBLIC 對新函式的 EXECUTE | 新增 public 函式時必須明確 grant；01 測試會檢查 |
| 13 | `supabase/config.jsonc`（CLI 3.4.0 格式）：`auto_expose_new_tables = false`、`seed.enabled = false`、`auth.enable_signup = false` | 與遠端設定一致；本專案不使用登入 |

Seed 寫入注意事項（`scripts/seed-apply.mjs`）：
- `trips.source_id → sources` 與 `sources.trip_id → trips` 互相參照：先寫入不含 `source_id` 的 trip，sources 寫完後再更新 trip（trip 的 version 會是 2）。
- `trip.json` 的 `year_is_assumed`、`locale` 沒有對應欄位：寫入 trip 的 `notes`（例如「年份 2027 為暫定」）。
