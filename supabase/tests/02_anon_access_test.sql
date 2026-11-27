-- anon 對每張 Entity 表逐表測試：select / insert / update 成功；delete / truncate 失敗。
-- revisions、app_settings 對 anon 只能讀。app.* 不能被 anon 呼叫。
-- （本測試以 anon 身分建立所有測試資料，同時驗證 FK 順序與 RLS insert policy。）
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(134);

set local role anon;

-- trips
select lives_ok($$ insert into public.trips (id, code, title, base_currency, supported_currencies) values ('a0000000-0000-0000-0000-000000000001', 'test-trip', '測試旅程', 'TWD', '{TWD,EGP,USD}') $$, 'anon 可 insert trips');
select is((select count(*)::int from public.trips where id = 'a0000000-0000-0000-0000-000000000001'), 1, 'anon 可 select trips');
select lives_ok($$ update public.trips set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000001' $$, 'anon 可 update trips');
select is((select version from public.trips where id = 'a0000000-0000-0000-0000-000000000001'), 2, 'anon update trips 後 version = 2');
select throws_ok($$ delete from public.trips where id = 'a0000000-0000-0000-0000-000000000001' $$, '42501', null, 'anon 不能 delete trips');
select throws_ok($$ truncate public.trips cascade $$, '42501', null, 'anon 不能 truncate trips');

-- sources
select lives_ok($$ insert into public.sources (id, trip_id, code, kind, title) values ('a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'SRC-T01', 'pdf', '測試來源') $$, 'anon 可 insert sources');
select is((select count(*)::int from public.sources where id = 'a0000000-0000-0000-0000-000000000002'), 1, 'anon 可 select sources');
select lives_ok($$ update public.sources set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000002' $$, 'anon 可 update sources');
select is((select version from public.sources where id = 'a0000000-0000-0000-0000-000000000002'), 2, 'anon update sources 後 version = 2');
select throws_ok($$ delete from public.sources where id = 'a0000000-0000-0000-0000-000000000002' $$, '42501', null, 'anon 不能 delete sources');
select throws_ok($$ truncate public.sources cascade $$, '42501', null, 'anon 不能 truncate sources');

-- regions
select lives_ok($$ insert into public.regions (id, trip_id, code, name_zh, visit_status) values ('a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'test-region', '測試區域', 'planned') $$, 'anon 可 insert regions');
select is((select count(*)::int from public.regions where id = 'a0000000-0000-0000-0000-000000000003'), 1, 'anon 可 select regions');
select lives_ok($$ update public.regions set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000003' $$, 'anon 可 update regions');
select is((select version from public.regions where id = 'a0000000-0000-0000-0000-000000000003'), 2, 'anon update regions 後 version = 2');
select throws_ok($$ delete from public.regions where id = 'a0000000-0000-0000-0000-000000000003' $$, '42501', null, 'anon 不能 delete regions');
select throws_ok($$ truncate public.regions cascade $$, '42501', null, 'anon 不能 truncate regions');

-- attachments
select lives_ok($$ insert into public.attachments (id, trip_id, storage_path, mime_type) values ('a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'test/a.pdf', 'application/pdf') $$, 'anon 可 insert attachments');
select is((select count(*)::int from public.attachments where id = 'a0000000-0000-0000-0000-000000000004'), 1, 'anon 可 select attachments');
select lives_ok($$ update public.attachments set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000004' $$, 'anon 可 update attachments');
select is((select version from public.attachments where id = 'a0000000-0000-0000-0000-000000000004'), 2, 'anon update attachments 後 version = 2');
select throws_ok($$ delete from public.attachments where id = 'a0000000-0000-0000-0000-000000000004' $$, '42501', null, 'anon 不能 delete attachments');
select throws_ok($$ truncate public.attachments cascade $$, '42501', null, 'anon 不能 truncate attachments');

-- source_links
select lives_ok($$ insert into public.source_links (id, trip_id, source_id, ref_table, ref_id, pages) values ('a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'regions', 'a0000000-0000-0000-0000-000000000003', '{1,2}') $$, 'anon 可 insert source_links');
select is((select count(*)::int from public.source_links where id = 'a0000000-0000-0000-0000-000000000005'), 1, 'anon 可 select source_links');
select lives_ok($$ update public.source_links set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000005' $$, 'anon 可 update source_links');
select is((select version from public.source_links where id = 'a0000000-0000-0000-0000-000000000005'), 2, 'anon update source_links 後 version = 2');
select throws_ok($$ delete from public.source_links where id = 'a0000000-0000-0000-0000-000000000005' $$, '42501', null, 'anon 不能 delete source_links');
select throws_ok($$ truncate public.source_links cascade $$, '42501', null, 'anon 不能 truncate source_links');

-- days
select lives_ok($$ insert into public.days (id, trip_id, day_number, date) values ('a0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 1, '2027-04-01') $$, 'anon 可 insert days');
select is((select count(*)::int from public.days where id = 'a0000000-0000-0000-0000-000000000006'), 1, 'anon 可 select days');
select lives_ok($$ update public.days set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000006' $$, 'anon 可 update days');
select is((select version from public.days where id = 'a0000000-0000-0000-0000-000000000006'), 2, 'anon update days 後 version = 2');
select throws_ok($$ delete from public.days where id = 'a0000000-0000-0000-0000-000000000006' $$, '42501', null, 'anon 不能 delete days');
select throws_ok($$ truncate public.days cascade $$, '42501', null, 'anon 不能 truncate days');

-- vendors
select lives_ok($$ insert into public.vendors (id, trip_id, name) values ('a0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', '測試業者') $$, 'anon 可 insert vendors');
select is((select count(*)::int from public.vendors where id = 'a0000000-0000-0000-0000-000000000007'), 1, 'anon 可 select vendors');
select lives_ok($$ update public.vendors set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000007' $$, 'anon 可 update vendors');
select is((select version from public.vendors where id = 'a0000000-0000-0000-0000-000000000007'), 2, 'anon update vendors 後 version = 2');
select throws_ok($$ delete from public.vendors where id = 'a0000000-0000-0000-0000-000000000007' $$, '42501', null, 'anon 不能 delete vendors');
select throws_ok($$ truncate public.vendors cascade $$, '42501', null, 'anon 不能 truncate vendors');

-- transports
select lives_ok($$ insert into public.transports (id, trip_id, mode, depart_date, arrive_date) values ('a0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000001', 'flight', '2027-04-01', '2027-04-02') $$, 'anon 可 insert transports');
select is((select count(*)::int from public.transports where id = 'a0000000-0000-0000-0000-000000000008'), 1, 'anon 可 select transports');
select lives_ok($$ update public.transports set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000008' $$, 'anon 可 update transports');
select is((select version from public.transports where id = 'a0000000-0000-0000-0000-000000000008'), 2, 'anon update transports 後 version = 2');
select throws_ok($$ delete from public.transports where id = 'a0000000-0000-0000-0000-000000000008' $$, '42501', null, 'anon 不能 delete transports');
select throws_ok($$ truncate public.transports cascade $$, '42501', null, 'anon 不能 truncate transports');

-- lodgings
select lives_ok($$ insert into public.lodgings (id, trip_id, name, check_in, check_out) values ('a0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000001', '測試住宿', '2027-04-02', '2027-04-04') $$, 'anon 可 insert lodgings');
select is((select count(*)::int from public.lodgings where id = 'a0000000-0000-0000-0000-000000000009'), 1, 'anon 可 select lodgings');
select lives_ok($$ update public.lodgings set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000009' $$, 'anon 可 update lodgings');
select is((select version from public.lodgings where id = 'a0000000-0000-0000-0000-000000000009'), 2, 'anon update lodgings 後 version = 2');
select throws_ok($$ delete from public.lodgings where id = 'a0000000-0000-0000-0000-000000000009' $$, '42501', null, 'anon 不能 delete lodgings');
select throws_ok($$ truncate public.lodgings cascade $$, '42501', null, 'anon 不能 truncate lodgings');

-- attractions
select lives_ok($$ insert into public.attractions (id, trip_id, name_zh) values ('a0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000001', '測試景點') $$, 'anon 可 insert attractions');
select is((select count(*)::int from public.attractions where id = 'a0000000-0000-0000-0000-000000000010'), 1, 'anon 可 select attractions');
select lives_ok($$ update public.attractions set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000010' $$, 'anon 可 update attractions');
select is((select version from public.attractions where id = 'a0000000-0000-0000-0000-000000000010'), 2, 'anon update attractions 後 version = 2');
select throws_ok($$ delete from public.attractions where id = 'a0000000-0000-0000-0000-000000000010' $$, '42501', null, 'anon 不能 delete attractions');
select throws_ok($$ truncate public.attractions cascade $$, '42501', null, 'anon 不能 truncate attractions');

-- activities
select lives_ok($$ insert into public.activities (id, trip_id, title, kind) values ('a0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000001', '測試活動', 'other') $$, 'anon 可 insert activities');
select is((select count(*)::int from public.activities where id = 'a0000000-0000-0000-0000-000000000011'), 1, 'anon 可 select activities');
select lives_ok($$ update public.activities set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000011' $$, 'anon 可 update activities');
select is((select version from public.activities where id = 'a0000000-0000-0000-0000-000000000011'), 2, 'anon update activities 後 version = 2');
select throws_ok($$ delete from public.activities where id = 'a0000000-0000-0000-0000-000000000011' $$, '42501', null, 'anon 不能 delete activities');
select throws_ok($$ truncate public.activities cascade $$, '42501', null, 'anon 不能 truncate activities');

-- restaurants
select lives_ok($$ insert into public.restaurants (id, trip_id, name_zh) values ('a0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000001', '測試餐廳') $$, 'anon 可 insert restaurants');
select is((select count(*)::int from public.restaurants where id = 'a0000000-0000-0000-0000-000000000012'), 1, 'anon 可 select restaurants');
select lives_ok($$ update public.restaurants set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000012' $$, 'anon 可 update restaurants');
select is((select version from public.restaurants where id = 'a0000000-0000-0000-0000-000000000012'), 2, 'anon update restaurants 後 version = 2');
select throws_ok($$ delete from public.restaurants where id = 'a0000000-0000-0000-0000-000000000012' $$, '42501', null, 'anon 不能 delete restaurants');
select throws_ok($$ truncate public.restaurants cascade $$, '42501', null, 'anon 不能 truncate restaurants');

-- essentials
select lives_ok($$ insert into public.essentials (id, trip_id, topic, title) values ('a0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000001', 'visa', '簽證') $$, 'anon 可 insert essentials');
select is((select count(*)::int from public.essentials where id = 'a0000000-0000-0000-0000-000000000013'), 1, 'anon 可 select essentials');
select lives_ok($$ update public.essentials set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000013' $$, 'anon 可 update essentials');
select is((select version from public.essentials where id = 'a0000000-0000-0000-0000-000000000013'), 2, 'anon update essentials 後 version = 2');
select throws_ok($$ delete from public.essentials where id = 'a0000000-0000-0000-0000-000000000013' $$, '42501', null, 'anon 不能 delete essentials');
select throws_ok($$ truncate public.essentials cascade $$, '42501', null, 'anon 不能 truncate essentials');

-- products
select lives_ok($$ insert into public.products (id, trip_id, name) values ('a0000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000001', '測試商品') $$, 'anon 可 insert products');
select is((select count(*)::int from public.products where id = 'a0000000-0000-0000-0000-000000000014'), 1, 'anon 可 select products');
select lives_ok($$ update public.products set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000014' $$, 'anon 可 update products');
select is((select version from public.products where id = 'a0000000-0000-0000-0000-000000000014'), 2, 'anon update products 後 version = 2');
select throws_ok($$ delete from public.products where id = 'a0000000-0000-0000-0000-000000000014' $$, '42501', null, 'anon 不能 delete products');
select throws_ok($$ truncate public.products cascade $$, '42501', null, 'anon 不能 truncate products');

-- links
select lives_ok($$ insert into public.links (id, trip_id, title, url) values ('a0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000001', '測試連結', 'https://example.com') $$, 'anon 可 insert links');
select is((select count(*)::int from public.links where id = 'a0000000-0000-0000-0000-000000000015'), 1, 'anon 可 select links');
select lives_ok($$ update public.links set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000015' $$, 'anon 可 update links');
select is((select version from public.links where id = 'a0000000-0000-0000-0000-000000000015'), 2, 'anon update links 後 version = 2');
select throws_ok($$ delete from public.links where id = 'a0000000-0000-0000-0000-000000000015' $$, '42501', null, 'anon 不能 delete links');
select throws_ok($$ truncate public.links cascade $$, '42501', null, 'anon 不能 truncate links');

-- exchange_rates
select lives_ok($$ insert into public.exchange_rates (id, trip_id, currency, rate_to_base, as_of) values ('a0000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000001', 'EGP', 0.65, '2026-11-27') $$, 'anon 可 insert exchange_rates');
select is((select count(*)::int from public.exchange_rates where id = 'a0000000-0000-0000-0000-000000000016'), 1, 'anon 可 select exchange_rates');
select lives_ok($$ update public.exchange_rates set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000016' $$, 'anon 可 update exchange_rates');
select is((select version from public.exchange_rates where id = 'a0000000-0000-0000-0000-000000000016'), 2, 'anon update exchange_rates 後 version = 2');
select throws_ok($$ delete from public.exchange_rates where id = 'a0000000-0000-0000-0000-000000000016' $$, '42501', null, 'anon 不能 delete exchange_rates');
select throws_ok($$ truncate public.exchange_rates cascade $$, '42501', null, 'anon 不能 truncate exchange_rates');

-- checklist_items
select lives_ok($$ insert into public.checklist_items (id, trip_id, title, kind, related) values ('a0000000-0000-0000-0000-000000000017', 'a0000000-0000-0000-0000-000000000001', '測試待辦', 'todo', '[]') $$, 'anon 可 insert checklist_items');
select is((select count(*)::int from public.checklist_items where id = 'a0000000-0000-0000-0000-000000000017'), 1, 'anon 可 select checklist_items');
select lives_ok($$ update public.checklist_items set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000017' $$, 'anon 可 update checklist_items');
select is((select version from public.checklist_items where id = 'a0000000-0000-0000-0000-000000000017'), 2, 'anon update checklist_items 後 version = 2');
select throws_ok($$ delete from public.checklist_items where id = 'a0000000-0000-0000-0000-000000000017' $$, '42501', null, 'anon 不能 delete checklist_items');
select throws_ok($$ truncate public.checklist_items cascade $$, '42501', null, 'anon 不能 truncate checklist_items');

-- prices
select lives_ok($$ insert into public.prices (id, trip_id, transport_id, price_type, amount, currency, unit) values ('a0000000-0000-0000-0000-000000000018', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000008', 'estimate', 100, 'EGP', 'per_person') $$, 'anon 可 insert prices');
select is((select count(*)::int from public.prices where id = 'a0000000-0000-0000-0000-000000000018'), 1, 'anon 可 select prices');
select lives_ok($$ update public.prices set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000018' $$, 'anon 可 update prices');
select is((select version from public.prices where id = 'a0000000-0000-0000-0000-000000000018'), 2, 'anon update prices 後 version = 2');
select throws_ok($$ delete from public.prices where id = 'a0000000-0000-0000-0000-000000000018' $$, '42501', null, 'anon 不能 delete prices');
select throws_ok($$ truncate public.prices cascade $$, '42501', null, 'anon 不能 truncate prices');

-- itinerary_items
select lives_ok($$ insert into public.itinerary_items (id, trip_id, day_id, kind, title, transport_id) values ('a0000000-0000-0000-0000-000000000019', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', 'transport', '測試行程', 'a0000000-0000-0000-0000-000000000008') $$, 'anon 可 insert itinerary_items');
select is((select count(*)::int from public.itinerary_items where id = 'a0000000-0000-0000-0000-000000000019'), 1, 'anon 可 select itinerary_items');
select lives_ok($$ update public.itinerary_items set notes = 'anon 修改' where id = 'a0000000-0000-0000-0000-000000000019' $$, 'anon 可 update itinerary_items');
select is((select version from public.itinerary_items where id = 'a0000000-0000-0000-0000-000000000019'), 2, 'anon update itinerary_items 後 version = 2');
select throws_ok($$ delete from public.itinerary_items where id = 'a0000000-0000-0000-0000-000000000019' $$, '42501', null, 'anon 不能 delete itinerary_items');
select throws_ok($$ truncate public.itinerary_items cascade $$, '42501', null, 'anon 不能 truncate itinerary_items');

-- soft delete 是 update，anon 可以做
select lives_ok($$ update public.products set deleted_at = now() where id = 'a0000000-0000-0000-0000-000000000014' $$,
                'anon 可 soft delete（update deleted_at）');
select is((select count(*)::int from public.products where id = 'a0000000-0000-0000-0000-000000000014'), 1,
          'soft delete 後資料仍在（anon 仍讀得到）');

-- revisions：只能讀
select isnt_empty($$ select 1 from public.revisions $$, 'anon 可 select revisions');
select throws_ok($$ insert into public.revisions (table_name, row_id, op) values ('trips', gen_random_uuid(), 'update') $$,
                 '42501', null, 'anon 不能 insert revisions');
select throws_ok($$ update public.revisions set op = 'update' $$, '42501', null, 'anon 不能 update revisions');
select throws_ok($$ delete from public.revisions $$, '42501', null, 'anon 不能 delete revisions');
select throws_ok($$ truncate public.revisions $$, '42501', null, 'anon 不能 truncate revisions');

-- app_settings：只能讀
select is((select read_only from public.app_settings where id = 1), false, 'anon 可 select app_settings');
select throws_ok($$ insert into public.app_settings (id) values (1) $$, '42501', null, 'anon 不能 insert app_settings');
select throws_ok($$ update public.app_settings set read_only = false $$, '42501', null, 'anon 不能 update app_settings');
select throws_ok($$ delete from public.app_settings $$, '42501', null, 'anon 不能 delete app_settings');
select throws_ok($$ truncate public.app_settings $$, '42501', null, 'anon 不能 truncate app_settings');

-- app schema 不能被 anon 直接呼叫
select throws_ok($$ select app.audited_tables() $$, '42501', null, 'anon 不能呼叫 app.audited_tables()');
select throws_ok($$ select app.attach_standard('trips') $$, '42501', null, 'anon 不能呼叫 app.attach_standard()');

reset role;

-- authenticated（本專案不使用）沒有任何資料表權限
set local role authenticated;
select throws_ok($$ select 1 from public.trips $$, '42501', null, 'authenticated 不能 select trips');
select throws_ok($$ select public.restore_revision(1) $$, '42501', null, 'authenticated 不能呼叫 restore_revision');
reset role;

-- backup_reader 讀得到所有資料（包含已 soft delete 的資料與 revisions），但不能寫入
-- （測試用：讓 postgres 可切換成 backup_reader，並讓 backup_reader 呼叫 pgTAP；transaction 結束後 rollback）
grant backup_reader to postgres;
grant usage on schema extensions to backup_reader;
set local role backup_reader;
select is((select count(*)::int from public.products where deleted_at is not null), 1,
          'backup_reader 讀得到已 soft delete 的資料');
select isnt_empty($$ select 1 from public.revisions $$, 'backup_reader 可讀 revisions');
select isnt_empty($$ select 1 from public.app_settings $$, 'backup_reader 可讀 app_settings');
select throws_ok($$ update public.trips set notes = 'x' $$, '42501', null, 'backup_reader 不能 update');
reset role;

select * from finish();
rollback;
