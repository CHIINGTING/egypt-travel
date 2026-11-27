-- =============================================================================
-- Entities：DATA_SCHEMA v3 的所有 Entity 表
-- 規格：docs/DATA_SCHEMA.md §1–§3、§5.3
--
-- 共同欄位（§2）：id、trip_id、code、sort_order、status、notes、source_id、source_pages、
--   version、created_at、updated_at、deleted_at。例外：trips 沒有 trip_id；regions 沒有 status
--   （用 visit_status）；prices 沒有 status、sort_order。
--
-- 文字長度慣例（Zod schema 必須一致）：
--   code 1–100；名稱／標題 1–200（sources.title 1–300）；短文字 1–200；
--   中長文字 1–500（地址、地點原文…）；長文字 1–5000（notes、說明、原文）；
--   URL 1–2000 且符合 ^https?://；電話 1–50；email 3–254 且包含 @；
--   IANA 時區 1–64；不允許空字串（未知值一律為 null）。
-- 陣列：source_pages / pages 每個元素 > 0、不可含 null、最多 100 個。
--
-- 建表順序：trips → sources → regions → attachments（解開 sources ↔ attachments、
--   trips ↔ sources 的循環 FK）→ vendors → … → prices → itinerary_items。
-- =============================================================================

-- -----------------------------------------------------------------------------
-- trips（共同欄位，trip_id 除外）
-- -----------------------------------------------------------------------------
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  code text constraint trips_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint trips_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid,  -- FK 在 sources 建立後加上
  source_pages integer[] constraint trips_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  title text not null constraint trips_title_len check (char_length(title) between 1 and 200),
  destination text constraint trips_destination_len check (char_length(destination) between 1 and 200),
  start_date date,
  end_date date,
  departure_place text
    constraint trips_departure_place_len check (char_length(departure_place) between 1 and 200),
  departure_local_time time,
  departure_tz text constraint trips_departure_tz_check check (
    char_length(departure_tz) between 1 and 64 and departure_tz ~ '^[A-Za-z0-9_+/-]+$'
  ),
  timezone text not null default 'Africa/Cairo' constraint trips_timezone_check check (
    char_length(timezone) between 1 and 64 and timezone ~ '^[A-Za-z0-9_+/-]+$'
  ),
  base_currency text not null
    constraint trips_base_currency_format check (base_currency ~ '^[A-Z]{3}$'),
  supported_currencies text[] not null constraint trips_supported_currencies_check check (
    cardinality(supported_currencies) between 1 and 20
    and array_to_string(supported_currencies, ',', '?') ~ '^[A-Z]{3}(,[A-Z]{3})*$'
  ),
  travelers_count integer constraint trips_travelers_count_positive check (travelers_count > 0),

  constraint trips_dates_order check (end_date >= start_date),
  constraint trips_base_currency_supported check (base_currency = any (supported_currencies))
);

-- -----------------------------------------------------------------------------
-- sources（資料來源）
-- -----------------------------------------------------------------------------
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text not null constraint sources_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint sources_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint sources_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  kind public.source_kind not null,
  title text not null constraint sources_title_len check (char_length(title) between 1 and 300),
  author text constraint sources_author_len check (char_length(author) between 1 and 200),
  original_filename text
    constraint sources_original_filename_len check (char_length(original_filename) between 1 and 300),
  sha256 text constraint sources_sha256_key unique
    constraint sources_sha256_format check (sha256 ~ '^[0-9a-f]{64}$'),
  published_at text
    constraint sources_published_at_format check (published_at ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  imported_on date,
  url text constraint sources_url_check check (
    char_length(url) between 1 and 2000 and url ~ '^https?://'
  ),
  page_count integer constraint sources_page_count_positive check (page_count > 0),
  description text
    constraint sources_description_len check (char_length(description) between 1 and 5000),
  verification_status public.verification_status not null default 'unverified',
  redistribution text not null default 'unknown' constraint sources_redistribution_check check (
    redistribution in ('permitted', 'not_permitted', 'unknown')
  ),
  attachment_id uuid,  -- FK 在 attachments 建立後加上
  region_ids uuid[] constraint sources_region_ids_check check (
    cardinality(region_ids) <= 100 and array_position(region_ids, null) is null
  )
);

alter table public.trips
  add constraint trips_source_id_fkey foreign key (source_id) references public.sources (id);

-- -----------------------------------------------------------------------------
-- regions（旅遊區域；沒有 status，用 visit_status）
-- -----------------------------------------------------------------------------
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text not null constraint regions_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  notes text constraint regions_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint regions_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name_zh text constraint regions_name_zh_len check (char_length(name_zh) between 1 and 200),
  name_en text constraint regions_name_en_len check (char_length(name_en) between 1 and 200),
  visit_status text constraint regions_visit_status_check check (
    visit_status in ('planned', 'optional', 'reference_only')
  )
);

-- -----------------------------------------------------------------------------
-- attachments（檔案）
-- -----------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint attachments_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint attachments_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint attachments_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  storage_path text not null constraint attachments_storage_path_key unique
    constraint attachments_storage_path_len check (char_length(storage_path) between 1 and 500),
  original_filename text
    constraint attachments_original_filename_len check (char_length(original_filename) between 1 and 300),
  mime_type text constraint attachments_mime_type_check check (
    mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic')
  ),
  size_bytes bigint constraint attachments_size_bytes_check check (
    size_bytes >= 0 and size_bytes <= 20971520
  ),
  page_count integer constraint attachments_page_count_positive check (page_count > 0),
  title text constraint attachments_title_len check (char_length(title) between 1 and 300),
  -- 值域與 app.audited_tables() 相同（anon 無法執行 app.*，因此在此寫成常數；有 pgTAP 測試比對）
  ref_table text constraint attachments_ref_table_check check (
    ref_table in (
      'trips', 'regions', 'sources', 'source_links', 'attachments', 'days',
      'itinerary_items', 'transports', 'lodgings', 'attractions', 'activities',
      'restaurants', 'vendors', 'prices', 'essentials', 'products', 'links',
      'exchange_rates', 'checklist_items'
    )
  ),
  ref_id uuid,

  constraint attachments_ref_pair check ((ref_table is null) = (ref_id is null))
);

alter table public.sources
  add constraint sources_attachment_id_fkey
  foreign key (attachment_id) references public.attachments (id);

-- -----------------------------------------------------------------------------
-- source_links（額外來源）
-- -----------------------------------------------------------------------------
create table public.source_links (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint source_links_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint source_links_notes_len check (char_length(notes) between 1 and 5000),
  -- 共同欄位的 source_id 在這張表就是「被連結的來源」，因此必填
  source_id uuid not null references public.sources (id),
  source_pages integer[] constraint source_links_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  ref_table text not null constraint source_links_ref_table_check check (
    ref_table in (
      'trips', 'regions', 'sources', 'source_links', 'attachments', 'days',
      'itinerary_items', 'transports', 'lodgings', 'attractions', 'activities',
      'restaurants', 'vendors', 'prices', 'essentials', 'products', 'links',
      'exchange_rates', 'checklist_items'
    )
  ),
  ref_id uuid not null,
  pages integer[] constraint source_links_pages_check check (
    cardinality(pages) <= 100 and array_position(pages, null) is null and 0 < all (pages)
  ),
  note text constraint source_links_note_len check (char_length(note) between 1 and 1000)
);

-- -----------------------------------------------------------------------------
-- days
-- -----------------------------------------------------------------------------
create table public.days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint days_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint days_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint days_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  day_number smallint not null constraint days_day_number_check check (day_number between 1 and 366),
  date date,
  location_label text
    constraint days_location_label_len check (char_length(location_label) between 1 and 500),
  plan_text text constraint days_plan_text_len check (char_length(plan_text) between 1 and 5000),
  title text constraint days_title_len check (char_length(title) between 1 and 200),
  night_plan text constraint days_night_plan_check check (
    night_plan in ('lodging', 'overnight_transport', 'in_flight', 'tour_included', 'none')
  )
);

create unique index days_trip_day_number_key on public.days (trip_id, day_number)
  where deleted_at is null;
create index days_trip_date_idx on public.days (trip_id, date);

-- -----------------------------------------------------------------------------
-- vendors（業者與聯絡人）
-- -----------------------------------------------------------------------------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint vendors_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint vendors_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint vendors_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name text not null constraint vendors_name_len check (char_length(name) between 1 and 200),
  contact_person text
    constraint vendors_contact_person_len check (char_length(contact_person) between 1 and 200),
  phone text constraint vendors_phone_len check (char_length(phone) between 1 and 50),
  whatsapp text constraint vendors_whatsapp_len check (char_length(whatsapp) between 1 and 50),
  email text constraint vendors_email_check check (
    char_length(email) between 3 and 254 and email like '%_@_%'
  ),
  website text constraint vendors_website_check check (
    char_length(website) between 1 and 2000 and website ~ '^https?://'
  ),
  contact_publishable boolean not null default false,
  contact_verification public.verification_status not null default 'unverified',
  service_region_ids uuid[] constraint vendors_service_region_ids_check check (
    cardinality(service_region_ids) <= 100 and array_position(service_region_ids, null) is null
  ),
  services text constraint vendors_services_len check (char_length(services) between 1 and 2000),
  negotiation_notes text
    constraint vendors_negotiation_notes_len check (char_length(negotiation_notes) between 1 and 5000),
  last_contacted_on date,
  last_verified_on date,

  -- 防止誤填（不是權限控制）：未確認可公開前不可填電話、WhatsApp、email
  constraint vendors_contact_publishable_check check (
    contact_publishable or (phone is null and whatsapp is null and email is null)
  )
);

-- -----------------------------------------------------------------------------
-- transports（交通）
-- -----------------------------------------------------------------------------
create table public.transports (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint transports_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint transports_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint transports_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  mode public.transport_mode,
  operator text constraint transports_operator_len check (char_length(operator) between 1 and 200),
  service_number text
    constraint transports_service_number_len check (char_length(service_number) between 1 and 50),
  from_place text constraint transports_from_place_len check (char_length(from_place) between 1 and 200),
  to_place text constraint transports_to_place_len check (char_length(to_place) between 1 and 200),
  from_station text
    constraint transports_from_station_len check (char_length(from_station) between 1 and 200),
  to_station text constraint transports_to_station_len check (char_length(to_station) between 1 and 200),
  from_region_id uuid references public.regions (id),
  to_region_id uuid references public.regions (id),
  depart_date date,
  depart_time time,
  depart_tz text constraint transports_depart_tz_check check (
    char_length(depart_tz) between 1 and 64 and depart_tz ~ '^[A-Za-z0-9_+/-]+$'
  ),
  arrive_date date,
  arrive_time time,
  arrive_tz text constraint transports_arrive_tz_check check (
    char_length(arrive_tz) between 1 and 64 and arrive_tz ~ '^[A-Za-z0-9_+/-]+$'
  ),
  duration_minutes integer
    constraint transports_duration_minutes_positive check (duration_minutes > 0),
  duration_text text
    constraint transports_duration_text_len check (char_length(duration_text) between 1 and 200),
  is_round_trip boolean,
  is_overnight boolean,
  ticket_class text
    constraint transports_ticket_class_len check (char_length(ticket_class) between 1 and 200),
  luggage_allowance text
    constraint transports_luggage_allowance_len check (char_length(luggage_allowance) between 1 and 500),
  intermediate_stops text[] constraint transports_intermediate_stops_check check (
    cardinality(intermediate_stops) <= 50 and array_position(intermediate_stops, null) is null
  ),
  booking_url text constraint transports_booking_url_check check (
    char_length(booking_url) between 1 and 2000 and booking_url ~ '^https?://'
  ),
  vendor_id uuid references public.vendors (id),
  plan_role text not null default 'primary' constraint transports_plan_role_check check (
    plan_role in ('primary', 'alternative', 'reference')
  ),
  alternative_to_id uuid references public.transports (id),

  constraint transports_arrive_after_depart check (arrive_date >= depart_date),
  constraint transports_alternative_not_self check (alternative_to_id <> id)
);

create index transports_trip_depart_idx on public.transports (trip_id, depart_date);
create index transports_route_idx on public.transports (from_region_id, to_region_id);
create index transports_alternative_to_idx on public.transports (alternative_to_id);

-- -----------------------------------------------------------------------------
-- lodgings（住宿）
-- -----------------------------------------------------------------------------
create table public.lodgings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint lodgings_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint lodgings_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint lodgings_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name text not null constraint lodgings_name_len check (char_length(name) between 1 and 200),
  name_original text
    constraint lodgings_name_original_len check (char_length(name_original) between 1 and 200),
  name_canonical text
    constraint lodgings_name_canonical_len check (char_length(name_canonical) between 1 and 200),
  region_id uuid references public.regions (id),
  platform text constraint lodgings_platform_len check (char_length(platform) between 1 and 100),
  booking_url text constraint lodgings_booking_url_check check (
    char_length(booking_url) between 1 and 2000 and booking_url ~ '^https?://'
  ),
  address text constraint lodgings_address_len check (char_length(address) between 1 and 500),
  map_url text constraint lodgings_map_url_check check (
    char_length(map_url) between 1 and 2000 and map_url ~ '^https?://'
  ),
  phone text constraint lodgings_phone_len check (char_length(phone) between 1 and 50),
  check_in date,
  check_out date,
  nights integer generated always as (check_out - check_in) stored,
  check_in_time time,
  check_out_time time,
  rooms integer constraint lodgings_rooms_positive check (rooms > 0),
  guests integer constraint lodgings_guests_positive check (guests > 0),
  room_type text constraint lodgings_room_type_len check (char_length(room_type) between 1 and 200),
  breakfast_included boolean,
  cancellation_policy text
    constraint lodgings_cancellation_policy_len check (char_length(cancellation_policy) between 1 and 2000),

  constraint lodgings_check_out_after_check_in check (check_out > check_in)
);

create index lodgings_trip_check_in_idx on public.lodgings (trip_id, check_in);
create index lodgings_region_idx on public.lodgings (region_id);

-- -----------------------------------------------------------------------------
-- attractions（景點）
-- -----------------------------------------------------------------------------
create table public.attractions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint attractions_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint attractions_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint attractions_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name_zh text constraint attractions_name_zh_len check (char_length(name_zh) between 1 and 200),
  name_en text constraint attractions_name_en_len check (char_length(name_en) between 1 and 200),
  region_id uuid references public.regions (id),
  map_url text constraint attractions_map_url_check check (
    char_length(map_url) between 1 and 2000 and map_url ~ '^https?://'
  ),
  url text constraint attractions_url_check check (char_length(url) between 1 and 2000 and url ~ '^https?://'),
  opening_hours text
    constraint attractions_opening_hours_len check (char_length(opening_hours) between 1 and 1000),
  duration_minutes integer
    constraint attractions_duration_minutes_positive check (duration_minutes > 0),
  booking_url text constraint attractions_booking_url_check check (
    char_length(booking_url) between 1 and 2000 and booking_url ~ '^https?://'
  ),

  constraint attractions_name_required check (num_nonnulls(name_zh, name_en) >= 1)
);

create index attractions_region_idx on public.attractions (region_id);

-- -----------------------------------------------------------------------------
-- activities（活動、行程團、包車）
-- -----------------------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint activities_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint activities_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint activities_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  title text not null constraint activities_title_len check (char_length(title) between 1 and 200),
  kind text constraint activities_kind_check check (
    kind in ('desert_tour', 'camel_ride', 'boat', 'private_car_tour', 'balloon',
             'scuba_diving', 'snorkeling', 'other')
  ),
  region_id uuid references public.regions (id),
  vendor_id uuid references public.vendors (id),
  duration_minutes integer
    constraint activities_duration_minutes_positive check (duration_minutes > 0),
  duration_text text
    constraint activities_duration_text_len check (char_length(duration_text) between 1 and 200),
  candidate_dates date[] constraint activities_candidate_dates_check check (
    cardinality(candidate_dates) <= 100 and array_position(candidate_dates, null) is null
  ),
  included_attraction_ids uuid[] constraint activities_included_attraction_ids_check check (
    cardinality(included_attraction_ids) <= 100
    and array_position(included_attraction_ids, null) is null
  ),
  includes text constraint activities_includes_len check (char_length(includes) between 1 and 5000),
  excludes text constraint activities_excludes_len check (char_length(excludes) between 1 and 5000),
  conditions text
    constraint activities_conditions_len check (char_length(conditions) between 1 and 5000)
);

create index activities_region_idx on public.activities (region_id);
create index activities_vendor_idx on public.activities (vendor_id);

-- -----------------------------------------------------------------------------
-- restaurants
-- -----------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint restaurants_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint restaurants_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint restaurants_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name_zh text constraint restaurants_name_zh_len check (char_length(name_zh) between 1 and 200),
  name_en text constraint restaurants_name_en_len check (char_length(name_en) between 1 and 200),
  name_original text
    constraint restaurants_name_original_len check (char_length(name_original) between 1 and 200),
  region_id uuid references public.regions (id),
  cuisine text constraint restaurants_cuisine_len check (char_length(cuisine) between 1 and 200),
  recommended_dishes text[] constraint restaurants_recommended_dishes_check check (
    cardinality(recommended_dishes) <= 50 and array_position(recommended_dishes, null) is null
  ),
  address text constraint restaurants_address_len check (char_length(address) between 1 and 500),
  map_url text constraint restaurants_map_url_check check (
    char_length(map_url) between 1 and 2000 and map_url ~ '^https?://'
  ),
  opening_hours text
    constraint restaurants_opening_hours_len check (char_length(opening_hours) between 1 and 1000),
  menu_attachment_ids uuid[] constraint restaurants_menu_attachment_ids_check check (
    cardinality(menu_attachment_ids) <= 50 and array_position(menu_attachment_ids, null) is null
  ),
  verification_status public.verification_status not null default 'unverified',

  constraint restaurants_name_required check (num_nonnulls(name_zh, name_en, name_original) >= 1)
);

create index restaurants_region_idx on public.restaurants (region_id);

-- -----------------------------------------------------------------------------
-- essentials（旅行必備資訊）
-- -----------------------------------------------------------------------------
create table public.essentials (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint essentials_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint essentials_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint essentials_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  topic text constraint essentials_topic_check check (
    topic in ('visa', 'sim', 'currency_exchange', 'airport_transfer', 'insurance',
              'transport_apps', 'cash', 'packing')
  ),
  title text not null constraint essentials_title_len check (char_length(title) between 1 and 200),
  content text constraint essentials_content_len check (char_length(content) between 1 and 10000),
  verification_status public.verification_status not null default 'unverified'
);

-- -----------------------------------------------------------------------------
-- products（商品）
-- -----------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint products_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint products_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint products_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name text not null constraint products_name_len check (char_length(name) between 1 and 200),
  category text constraint products_category_len check (char_length(category) between 1 and 100),
  store text constraint products_store_len check (char_length(store) between 1 and 200),
  region_id uuid references public.regions (id),
  url text constraint products_url_check check (char_length(url) between 1 and 2000 and url ~ '^https?://')
);

-- -----------------------------------------------------------------------------
-- links
-- -----------------------------------------------------------------------------
create table public.links (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint links_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint links_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint links_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  title text not null constraint links_title_len check (char_length(title) between 1 and 200),
  url text not null
    constraint links_url_check check (char_length(url) between 1 and 2000 and url ~ '^https?://'),
  category text constraint links_category_len check (char_length(category) between 1 and 100),
  region_id uuid references public.regions (id)
);

-- -----------------------------------------------------------------------------
-- exchange_rates（匯率，只用於顯示換算）
-- -----------------------------------------------------------------------------
create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint exchange_rates_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint exchange_rates_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint exchange_rates_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  currency text not null constraint exchange_rates_currency_format check (currency ~ '^[A-Z]{3}$'),
  rate_to_base numeric(18, 8) not null
    constraint exchange_rates_rate_positive check (rate_to_base > 0),
  as_of date not null
);

create index exchange_rates_currency_as_of_idx on public.exchange_rates (trip_id, currency, as_of desc);

-- -----------------------------------------------------------------------------
-- checklist_items
-- -----------------------------------------------------------------------------
create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint checklist_items_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint checklist_items_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint checklist_items_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  title text not null constraint checklist_items_title_len check (char_length(title) between 1 and 300),
  category text constraint checklist_items_category_check check (
    category in ('flight', 'transport', 'lodging', 'quote', 'ticket', 'itinerary', 'documents',
                 'budget', 'safety', 'packing', 'planning')
  ),
  kind text not null default 'todo' constraint checklist_items_kind_check check (
    kind in ('missing_info', 'todo', 'packing')
  ),
  related jsonb constraint checklist_items_related_check check (jsonb_typeof(related) = 'array'),
  dates date[] constraint checklist_items_dates_check check (
    cardinality(dates) <= 100 and array_position(dates, null) is null
  ),
  owner_name text constraint checklist_items_owner_name_len check (char_length(owner_name) between 1 and 100),
  due_date date
);

-- -----------------------------------------------------------------------------
-- prices（價格紀錄；沒有 status、sort_order）
-- -----------------------------------------------------------------------------
create table public.prices (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint prices_code_len check (char_length(code) between 1 and 100),
  notes text constraint prices_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint prices_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  transport_id uuid references public.transports (id),
  lodging_id uuid references public.lodgings (id),
  activity_id uuid references public.activities (id),
  attraction_id uuid references public.attractions (id),
  restaurant_id uuid references public.restaurants (id),
  essential_id uuid references public.essentials (id),
  product_id uuid references public.products (id),
  vendor_id uuid references public.vendors (id),
  price_type public.price_type not null,
  option_label text constraint prices_option_label_len check (char_length(option_label) between 1 and 200),
  amount numeric(12, 2) not null constraint prices_amount_nonnegative check (amount >= 0),
  currency text not null constraint prices_currency_format check (currency ~ '^[A-Z]{3}$'),
  unit public.price_unit not null,
  group_size integer constraint prices_group_size_positive check (group_size > 0),
  quantity numeric(12, 2) constraint prices_quantity_positive check (quantity > 0),
  conditions text constraint prices_conditions_len check (char_length(conditions) between 1 and 2000),
  includes text constraint prices_includes_len check (char_length(includes) between 1 and 2000),
  excludes text constraint prices_excludes_len check (char_length(excludes) between 1 and 2000),
  original_text text
    constraint prices_original_text_len check (char_length(original_text) between 1 and 5000),
  quoted_at text constraint prices_quoted_at_format check (quoted_at ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  last_verified_on date,
  valid_from date,
  valid_to date,
  verification_status public.verification_status not null default 'unverified',
  equivalent_of_id uuid references public.prices (id),

  -- 剛好連結一個項目
  constraint prices_exactly_one_subject check (
    num_nonnulls(transport_id, lodging_id, activity_id, attraction_id, restaurant_id,
                 essential_id, product_id) = 1
  ),
  -- 歷史價格必須有 quoted_at，且不可標示為 verified
  constraint prices_historical_reference_check check (
    price_type <> 'historical_reference'
    or (quoted_at is not null and verification_status <> 'verified')
  ),
  constraint prices_valid_range check (valid_to >= valid_from),
  constraint prices_equivalent_not_self check (equivalent_of_id <> id)
);

create index prices_transport_idx on public.prices (transport_id) where transport_id is not null;
create index prices_lodging_idx on public.prices (lodging_id) where lodging_id is not null;
create index prices_activity_idx on public.prices (activity_id) where activity_id is not null;
create index prices_attraction_idx on public.prices (attraction_id) where attraction_id is not null;
create index prices_restaurant_idx on public.prices (restaurant_id) where restaurant_id is not null;
create index prices_essential_idx on public.prices (essential_id) where essential_id is not null;
create index prices_product_idx on public.prices (product_id) where product_id is not null;
create index prices_vendor_idx on public.prices (vendor_id);

-- -----------------------------------------------------------------------------
-- itinerary_items（行程項目）
-- -----------------------------------------------------------------------------
create table public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text constraint itinerary_items_code_len check (char_length(code) between 1 and 100),
  sort_order double precision not null default 0,
  status public.item_status not null default 'planned',
  notes text constraint itinerary_items_notes_len check (char_length(notes) between 1 and 5000),
  source_id uuid references public.sources (id),
  source_pages integer[] constraint itinerary_items_source_pages_check check (
    cardinality(source_pages) <= 100 and array_position(source_pages, null) is null
    and 0 < all (source_pages)
  ),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  day_id uuid references public.days (id),
  kind text not null constraint itinerary_items_kind_check check (
    kind in ('activity', 'transport', 'stay', 'meal', 'free', 'note')
  ),
  title text not null constraint itinerary_items_title_len check (char_length(title) between 1 and 200),
  start_time time,
  end_time time,
  region_id uuid references public.regions (id),
  place_name text
    constraint itinerary_items_place_name_len check (char_length(place_name) between 1 and 200),
  map_url text constraint itinerary_items_map_url_check check (
    char_length(map_url) between 1 and 2000 and map_url ~ '^https?://'
  ),
  transport_id uuid references public.transports (id),
  lodging_id uuid references public.lodgings (id),
  attraction_id uuid references public.attractions (id),
  activity_id uuid references public.activities (id),
  restaurant_id uuid references public.restaurants (id),
  plan_role text not null default 'primary' constraint itinerary_items_plan_role_check check (
    plan_role in ('primary', 'alternative')
  ),
  alternative_to_id uuid references public.itinerary_items (id),
  covered_by_item_id uuid references public.itinerary_items (id),
  selected_price_id uuid references public.prices (id),

  -- 最多只能連結一個項目
  constraint itinerary_items_at_most_one_link check (
    num_nonnulls(transport_id, lodging_id, attraction_id, activity_id, restaurant_id) <= 1
  ),
  constraint itinerary_items_alternative_requires_target check (
    plan_role <> 'alternative' or alternative_to_id is not null
  ),
  constraint itinerary_items_alternative_not_self check (alternative_to_id <> id),
  constraint itinerary_items_covered_by_not_self check (covered_by_item_id <> id)
);

create index itinerary_items_day_idx on public.itinerary_items (day_id, sort_order);
create index itinerary_items_trip_idx on public.itinerary_items (trip_id);
create index itinerary_items_transport_idx on public.itinerary_items (transport_id)
  where transport_id is not null;
create index itinerary_items_lodging_idx on public.itinerary_items (lodging_id)
  where lodging_id is not null;
create index itinerary_items_attraction_idx on public.itinerary_items (attraction_id)
  where attraction_id is not null;
create index itinerary_items_activity_idx on public.itinerary_items (activity_id)
  where activity_id is not null;
create index itinerary_items_restaurant_idx on public.itinerary_items (restaurant_id)
  where restaurant_id is not null;

-- -----------------------------------------------------------------------------
-- 來源追溯用 index
-- -----------------------------------------------------------------------------
create index source_links_ref_idx on public.source_links (ref_table, ref_id);
create index source_links_source_idx on public.source_links (source_id);
create index attachments_ref_idx on public.attachments (ref_table, ref_id) where ref_table is not null;

do $$
declare
  t text;
begin
  foreach t in array app.audited_tables() loop
    if t <> 'source_links' then  -- source_links 已有 source_links_source_idx
      execute format('create index %I on public.%I (source_id) where source_id is not null',
                     t || '_source_id_idx', t);
    end if;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 幣別必須在 trips.supported_currencies 中（DATA_SCHEMA §1）
-- 跨表規則無法用 CHECK 表達，以 trigger 檢查；SECURITY INVOKER（anon 可讀 trips）。
-- -----------------------------------------------------------------------------
create or replace function app.check_currency_supported() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.currency is not distinct from old.currency
     and new.trip_id is not distinct from old.trip_id then
    return new;
  end if;
  if not exists (
    select 1 from public.trips t
     where t.id = new.trip_id and new.currency = any (t.supported_currencies)
  ) then
    raise exception 'currency % is not in trips.supported_currencies', new.currency
      using errcode = '23514', hint = 'currency_not_supported';
  end if;
  return new;
end $$;

revoke all on function app.check_currency_supported() from public, anon, authenticated;

create trigger check_currency_supported before insert or update on public.prices
  for each row execute function app.check_currency_supported();
create trigger check_currency_supported before insert or update on public.exchange_rates
  for each row execute function app.check_currency_supported();

-- -----------------------------------------------------------------------------
-- 套用標準 trigger、RLS、權限、Realtime（§5.3）
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array app.audited_tables() loop
    perform app.attach_standard(t);
  end loop;
end $$;
