-- CHECK constraints、FK、unique、generated column（以 anon 身分執行，與前端相同）
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(65);

insert into public.trips (id, code, title, base_currency, supported_currencies)
values ('d0000000-0000-0000-0000-000000000001', 'test-trip', '測試旅程', 'TWD', '{TWD,EGP,USD}');
insert into public.transports (id, trip_id, mode)
values ('d0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'bus');
insert into public.activities (id, trip_id, title)
values ('d0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', '活動');
insert into public.days (id, trip_id, day_number)
values ('d0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000001', 1);
insert into public.sources (id, trip_id, code, kind, title)
values ('d0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000001',
        'SRC-T01', 'pdf', '來源');

set local role anon;

-- ---------------------------------------------------------------------------
-- prices：剛好連結一個項目
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.prices (trip_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'estimate', 10, 'EGP', 'per_person') $$,
  '23514', null, 'prices 沒有連結任何項目時失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, transport_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002',
             'd0000000-0000-0000-0000-000000000003', 'estimate', 10, 'EGP', 'per_person') $$,
  '23514', null, 'prices 連結兩個項目時失敗'
);
select lives_ok(
  $$ insert into public.prices (id, trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000001',
             'd0000000-0000-0000-0000-000000000003', 'estimate', 10, 'EGP', 'per_person') $$,
  'prices 剛好連結一個項目時成功'
);
select throws_ok(
  $$ update public.prices set transport_id = 'd0000000-0000-0000-0000-000000000002'
      where id = 'd0000000-0000-0000-0000-000000000010' $$,
  '23514', null, 'update 成兩個項目時失敗'
);

-- 金額與幣別
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', -1, 'EGP', 'per_person') $$,
  '23514', null, 'amount < 0 失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', 10, 'egp', 'per_person') $$,
  '23514', null, '幣別小寫失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', 10, 'US', 'per_person') $$,
  '23514', null, '幣別不是三碼失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', 10, 'JPY', 'per_person') $$,
  '23514', 'currency JPY is not in trips.supported_currencies',
  '幣別不在 trips.supported_currencies 中失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', 10, 'EGP', 'per_kg') $$,
  '22P02', null, 'unit 不在 price_unit 中失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit, group_size)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'estimate', 10, 'EGP', 'per_group', 0) $$,
  '23514', null, 'group_size = 0 失敗'
);

-- 歷史價格
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'historical_reference', 10, 'EGP', 'per_person') $$,
  '23514', null, 'historical_reference 沒有 quoted_at 時失敗'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit, quoted_at,
                                verification_status)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'historical_reference', 10, 'EGP', 'per_person', '2025-08', 'verified') $$,
  '23514', null, 'historical_reference 不可為 verified'
);
select lives_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit, quoted_at,
                                source_pages)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'historical_reference', 10, 'EGP', 'per_person', '2025-08', '{2,4}') $$,
  'historical_reference 有 quoted_at（部分日期）時成功'
);
select throws_ok(
  $$ insert into public.prices (trip_id, activity_id, price_type, amount, currency, unit, quoted_at)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003',
             'latest_quote', 10, 'EGP', 'per_person', '2025-8') $$,
  '23514', null, '部分日期格式錯誤時失敗（2025-8）'
);
select throws_ok(
  $$ update public.prices set equivalent_of_id = id where id = 'd0000000-0000-0000-0000-000000000010' $$,
  '23514', null, 'equivalent_of_id 不可指向自己'
);

-- ---------------------------------------------------------------------------
-- vendors：未確認可公開前不可填電話 / WhatsApp / email
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.vendors (trip_id, name, phone)
     values ('d0000000-0000-0000-0000-000000000001', '業者', '+20 100 000 0000') $$,
  '23514', null, 'contact_publishable = false 時不可填 phone'
);
select throws_ok(
  $$ insert into public.vendors (trip_id, name, whatsapp)
     values ('d0000000-0000-0000-0000-000000000001', '業者', '+20 100 000 0000') $$,
  '23514', null, 'contact_publishable = false 時不可填 whatsapp'
);
select throws_ok(
  $$ insert into public.vendors (trip_id, name, email)
     values ('d0000000-0000-0000-0000-000000000001', '業者', 'vendor@example.com') $$,
  '23514', null, 'contact_publishable = false 時不可填 email'
);
select lives_ok(
  $$ insert into public.vendors (id, trip_id, name, contact_publishable, phone, whatsapp, email)
     values ('d0000000-0000-0000-0000-000000000020', 'd0000000-0000-0000-0000-000000000001', '業者',
             true, '+20 100 000 0000', '+20 100 000 0000', 'vendor@example.com') $$,
  'contact_publishable = true 時可以填聯絡方式'
);
select throws_ok(
  $$ update public.vendors set contact_publishable = false
      where id = 'd0000000-0000-0000-0000-000000000020' $$,
  '23514', null, '有聯絡方式時不可把 contact_publishable 改回 false'
);
select lives_ok(
  $$ insert into public.vendors (trip_id, name, website)
     values ('d0000000-0000-0000-0000-000000000001', '業者', 'https://example.com') $$,
  '未確認可公開時仍可填 website'
);
select throws_ok(
  $$ insert into public.vendors (trip_id, name, contact_publishable, email)
     values ('d0000000-0000-0000-0000-000000000001', '業者', true, 'not-an-email') $$,
  '23514', null, 'email 格式錯誤失敗'
);

-- ---------------------------------------------------------------------------
-- trips：幣別、日期
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies)
     values ('t', 'JPY', '{TWD,EGP}') $$,
  '23514', null, 'base_currency 必須在 supported_currencies 中'
);
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies)
     values ('t', 'TWD', '{TWD,egp}') $$,
  '23514', null, 'supported_currencies 每個元素都必須是三碼大寫'
);
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies, start_date, end_date)
     values ('t', 'TWD', '{TWD}', '2027-04-18', '2027-04-01') $$,
  '23514', null, 'end_date < start_date 失敗'
);
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies, travelers_count)
     values ('t', 'TWD', '{TWD}', 0) $$,
  '23514', null, 'travelers_count = 0 失敗'
);
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies)
     values ('', 'TWD', '{TWD}') $$,
  '23514', null, 'title 不可為空字串'
);
select throws_ok(
  $$ insert into public.trips (title, base_currency, supported_currencies)
     values (repeat('長', 201), 'TWD', '{TWD}') $$,
  '23514', null, 'title 超過 200 字失敗'
);

-- ---------------------------------------------------------------------------
-- transports：arrive_date >= depart_date
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.transports (trip_id, depart_date, arrive_date)
     values ('d0000000-0000-0000-0000-000000000001', '2027-04-02', '2027-04-01') $$,
  '23514', null, 'arrive_date < depart_date 失敗'
);
select lives_ok(
  $$ insert into public.transports (trip_id, depart_date, arrive_date)
     values ('d0000000-0000-0000-0000-000000000001', '2027-04-01', '2027-04-01') $$,
  'arrive_date = depart_date 成功'
);
select lives_ok(
  $$ insert into public.transports (trip_id, depart_date, depart_time, arrive_date, is_overnight)
     values ('d0000000-0000-0000-0000-000000000001', '2027-04-14', '21:00', '2027-04-15', true) $$,
  '跨日夜車（arrive_date > depart_date）成功'
);
select lives_ok(
  $$ insert into public.transports (trip_id, depart_date)
     values ('d0000000-0000-0000-0000-000000000001', '2027-04-01') $$,
  '只知道出發日期也可以'
);
select throws_ok(
  $$ insert into public.transports (trip_id, plan_role)
     values ('d0000000-0000-0000-0000-000000000001', 'backup') $$,
  '23514', null, 'transports.plan_role 值域'
);
select throws_ok(
  $$ insert into public.transports (trip_id, booking_url)
     values ('d0000000-0000-0000-0000-000000000001', 'ftp://example.com') $$,
  '23514', null, 'URL 必須是 http(s)'
);
select throws_ok(
  $$ insert into public.transports (trip_id, depart_tz)
     values ('d0000000-0000-0000-0000-000000000001', 'Africa/Cairo; drop table x') $$,
  '23514', null, '時區格式錯誤失敗'
);

-- ---------------------------------------------------------------------------
-- lodgings：check_out > check_in、nights generated column
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.lodgings (trip_id, name, check_in, check_out)
     values ('d0000000-0000-0000-0000-000000000001', '住宿', '2027-04-03', '2027-04-03') $$,
  '23514', null, 'check_out = check_in 失敗'
);
select lives_ok(
  $$ insert into public.lodgings (id, trip_id, name, check_in, check_out)
     values ('d0000000-0000-0000-0000-000000000030', 'd0000000-0000-0000-0000-000000000001',
             '住宿', '2027-04-02', '2027-04-05') $$,
  'check_out > check_in 成功'
);
select is((select nights from public.lodgings where id = 'd0000000-0000-0000-0000-000000000030'), 3,
          'nights = check_out - check_in');
update public.lodgings set check_out = '2027-04-06' where id = 'd0000000-0000-0000-0000-000000000030';
select is((select nights from public.lodgings where id = 'd0000000-0000-0000-0000-000000000030'), 4,
          '修改 check_out 後 nights 自動更新');
select throws_ok(
  $$ update public.lodgings set nights = 10 where id = 'd0000000-0000-0000-0000-000000000030' $$,
  '428C9', null, 'nights 不能直接寫入'
);
select lives_ok(
  $$ insert into public.lodgings (id, trip_id, name)
     values ('d0000000-0000-0000-0000-000000000031', 'd0000000-0000-0000-0000-000000000001', '日期未定') $$,
  '入住日期未定也可以新增'
);
select ok((select nights is null from public.lodgings where id = 'd0000000-0000-0000-0000-000000000031'),
          '日期未定時 nights 為 null（不是 0）');
select throws_ok(
  $$ insert into public.lodgings (trip_id, name, rooms)
     values ('d0000000-0000-0000-0000-000000000001', '住宿', 0) $$,
  '23514', null, 'rooms = 0 失敗'
);

-- ---------------------------------------------------------------------------
-- source_pages：每個元素 > 0
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.attractions (trip_id, name_zh, source_pages)
     values ('d0000000-0000-0000-0000-000000000001', '景點', '{0}') $$,
  '23514', null, 'source_pages 有 0 時失敗'
);
select throws_ok(
  $$ insert into public.attractions (trip_id, name_zh, source_pages)
     values ('d0000000-0000-0000-0000-000000000001', '景點', '{1,NULL}') $$,
  '23514', null, 'source_pages 有 null 時失敗'
);
select lives_ok(
  $$ insert into public.attractions (trip_id, name_zh, source_pages)
     values ('d0000000-0000-0000-0000-000000000001', '景點', '{2,4}') $$,
  'source_pages = {2,4} 成功'
);
select throws_ok(
  $$ insert into public.attractions (trip_id, source_pages)
     values ('d0000000-0000-0000-0000-000000000001', '{1}') $$,
  '23514', null, 'attractions 至少要有一個名稱'
);

-- ---------------------------------------------------------------------------
-- itinerary_items：最多連結一個項目、替代方案必須指定對象
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title, transport_id, activity_id)
     values ('d0000000-0000-0000-0000-000000000001', 'activity', '項目',
             'd0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003') $$,
  '23514', null, 'itinerary_items 連結兩個項目時失敗'
);
select lives_ok(
  $$ insert into public.itinerary_items (id, trip_id, day_id, kind, title, transport_id)
     values ('d0000000-0000-0000-0000-000000000040', 'd0000000-0000-0000-0000-000000000001',
             'd0000000-0000-0000-0000-000000000004', 'transport', '主方案',
             'd0000000-0000-0000-0000-000000000002') $$,
  'itinerary_items 連結一個項目時成功'
);
select lives_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title)
     values ('d0000000-0000-0000-0000-000000000001', 'note', '沒有連結') $$,
  'itinerary_items 沒有連結也可以'
);
select throws_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title, plan_role)
     values ('d0000000-0000-0000-0000-000000000001', 'transport', '替代', 'alternative') $$,
  '23514', null, 'plan_role = alternative 時 alternative_to_id 必填'
);
select lives_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title, plan_role, alternative_to_id)
     values ('d0000000-0000-0000-0000-000000000001', 'transport', '替代', 'alternative',
             'd0000000-0000-0000-0000-000000000040') $$,
  'plan_role = alternative 且有 alternative_to_id 時成功'
);
select throws_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title)
     values ('d0000000-0000-0000-0000-000000000001', 'party', '項目') $$,
  '23514', null, 'itinerary_items.kind 值域'
);
select throws_ok(
  $$ insert into public.itinerary_items (trip_id, kind, title, day_id)
     values ('d0000000-0000-0000-0000-000000000001', 'note', '項目', gen_random_uuid()) $$,
  '23503', null, 'day_id 必須存在（FK）'
);

-- ---------------------------------------------------------------------------
-- regions、days、unique
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.regions (trip_id, code, visit_status)
     values ('d0000000-0000-0000-0000-000000000001', 'test-region', 'maybe') $$,
  '23514', null, 'regions.visit_status 值域'
);
select throws_ok(
  $$ insert into public.regions (trip_id, name_zh) values ('d0000000-0000-0000-0000-000000000001', '區域') $$,
  '23502', null, 'regions.code 必填'
);
select throws_ok(
  $$ insert into public.days (trip_id, day_number) values ('d0000000-0000-0000-0000-000000000001', 1) $$,
  '23505', null, '同一 trip 的 day_number 不可重複'
);
update public.days set deleted_at = now() where id = 'd0000000-0000-0000-0000-000000000004';
select lives_ok(
  $$ insert into public.days (trip_id, day_number) values ('d0000000-0000-0000-0000-000000000001', 1) $$,
  '已刪除的 day 不佔用 day_number'
);
select throws_ok(
  $$ insert into public.days (trip_id, day_number) values ('d0000000-0000-0000-0000-000000000001', 0) $$,
  '23514', null, 'day_number >= 1'
);
select throws_ok(
  $$ insert into public.links (trip_id, code, title, url)
     values ('d0000000-0000-0000-0000-000000000001', 'dup-link', 'a', 'https://example.com'),
            ('d0000000-0000-0000-0000-000000000001', 'dup-link', 'b', 'https://example.com') $$,
  '23505', null, 'code 不可重複'
);
select throws_ok(
  $$ insert into public.source_links (trip_id, ref_table, ref_id)
     values ('d0000000-0000-0000-0000-000000000001', 'trips', gen_random_uuid()) $$,
  '23502', null, 'source_links.source_id 必填'
);
select throws_ok(
  $$ insert into public.source_links (trip_id, source_id, ref_table, ref_id)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000005',
             'users', gen_random_uuid()) $$,
  '23514', null, 'source_links.ref_table 必須是 Entity 表'
);
select lives_ok(
  $$ insert into public.source_links (trip_id, source_id, ref_table, ref_id, pages)
     values ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000005',
             'transports', 'd0000000-0000-0000-0000-000000000002', '{2,4}') $$,
  'source_links 指向 Entity 表時成功'
);
select throws_ok(
  $$ insert into public.checklist_items (trip_id, title, related)
     values ('d0000000-0000-0000-0000-000000000001', '待辦', '{"table": "trips"}') $$,
  '23514', null, 'checklist_items.related 必須是陣列'
);
select throws_ok(
  $$ insert into public.exchange_rates (trip_id, currency, rate_to_base, as_of)
     values ('d0000000-0000-0000-0000-000000000001', 'EGP', 0, '2026-11-27') $$,
  '23514', null, 'rate_to_base 必須 > 0'
);

reset role;
select * from finish();
rollback;
