-- 唯讀開關、寫入節流、筆數上限
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(22);

insert into public.trips (id, code, title, base_currency, supported_currencies)
values ('c0000000-0000-0000-0000-000000000001', 'test-trip', '測試旅程', 'TWD', '{TWD,EGP,USD}');
insert into public.links (id, trip_id, title, url)
values ('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001',
        '連結', 'https://example.com');

-- ---------------------------------------------------------------------------
-- 唯讀開關
-- ---------------------------------------------------------------------------
update public.app_settings set read_only = true where id = 1;

set local role anon;
select throws_ok(
  $$ insert into public.links (trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000001', '新連結', 'https://example.com/new') $$,
  'P0001', 'site is read-only', '唯讀時 anon insert 失敗'
);
select throws_ok(
  $$ update public.links set title = '修改' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  'P0001', 'site is read-only', '唯讀時 anon update 失敗'
);
select throws_ok(
  $$ update public.links set deleted_at = now() where id = 'c0000000-0000-0000-0000-000000000002' $$,
  'P0001', 'site is read-only', '唯讀時 anon soft delete 失敗'
);
select throws_ok(
  $$ select public.restore_revision((select max(id) from public.revisions)) $$,
  'P0001', 'site is read-only', '唯讀時 anon restore_revision 失敗'
);
select is((select title from public.links where id = 'c0000000-0000-0000-0000-000000000002'), '連結',
          '唯讀時 anon 仍可讀取');
reset role;

select lives_ok(
  $$ update public.links set title = '維護者修改' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  '唯讀時維護者（postgres）仍可修改'
);

update public.app_settings set read_only = false where id = 1;

set local role anon;
select lives_ok(
  $$ update public.links set title = '恢復後修改' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  '關閉唯讀後 anon 可以修改'
);
reset role;

-- ---------------------------------------------------------------------------
-- 寫入節流：最近 1 分鐘的 revisions 筆數 >= write_limit_per_minute 時拒絕
-- （同一 transaction 內 now() 固定，因此先算出目前的筆數再設定門檻）
-- ---------------------------------------------------------------------------
update public.app_settings
   set write_limit_per_minute =
         (select count(*) from public.revisions where changed_at > now() - interval '1 minute') + 1
 where id = 1;

set local role anon;
select lives_ok(
  $$ update public.links set title = '門檻內' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  '未達門檻時可以寫入'
);
select throws_ok(
  $$ update public.links set title = '超過門檻' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  'P0001', 'too many writes', '超過門檻時 anon update 失敗'
);
select throws_ok(
  $$ insert into public.links (trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000001', '新連結', 'https://example.com/new') $$,
  'P0001', 'too many writes', '超過門檻時 anon insert 失敗'
);
select throws_ok(
  $$ select public.restore_revision((select max(id) from public.revisions)) $$,
  'P0001', 'too many writes', '超過門檻時 anon restore_revision 失敗'
);
select is((select title from public.links where id = 'c0000000-0000-0000-0000-000000000002'), '門檻內',
          '被節流的寫入沒有生效');

reset role;

select lives_ok(
  $$ update public.links set title = '維護者不受節流' where id = 'c0000000-0000-0000-0000-000000000002' $$,
  '維護者（postgres）不受節流限制'
);

update public.app_settings set write_limit_per_minute = 600 where id = 1;

-- 錯誤的 hint（前端依此對應 read_only / rate_limited）
create schema tests;
grant usage on schema tests to anon;
create function tests.hint_of(p_sql text) returns text language plpgsql as $$
declare
  h text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return h;
end $$;
grant execute on function tests.hint_of(text) to anon;

update public.app_settings set read_only = true where id = 1;
set local role anon;
select is(
  tests.hint_of($$ update public.links set title = 'x' where id = 'c0000000-0000-0000-0000-000000000002' $$),
  'read_only', '唯讀錯誤的 hint = read_only'
);
reset role;
update public.app_settings set read_only = false,
  write_limit_per_minute =
    (select count(*) from public.revisions where changed_at > now() - interval '1 minute')
 where id = 1;
set local role anon;
select is(
  tests.hint_of($$ update public.links set title = 'x' where id = 'c0000000-0000-0000-0000-000000000002' $$),
  'rate_limited', '節流錯誤的 hint = rate_limited'
);
reset role;
update public.app_settings set write_limit_per_minute = 600 where id = 1;

-- ---------------------------------------------------------------------------
-- 筆數上限：未刪除的資料數 >= max_rows_per_table 時拒絕 anon insert
-- ---------------------------------------------------------------------------
update public.app_settings
   set max_rows_per_table = (select count(*) from public.links where deleted_at is null) + 1
 where id = 1;

set local role anon;
select lives_ok(
  $$ insert into public.links (id, trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001',
             '第二個連結', 'https://example.com/2') $$,
  '未達筆數上限時可以新增'
);
select throws_ok(
  $$ insert into public.links (trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000001', '第三個連結', 'https://example.com/3') $$,
  'P0001', 'row limit reached for links', '達到筆數上限時 anon insert 失敗'
);
select is(
  tests.hint_of($$ insert into public.links (trip_id, title, url)
                     values ('c0000000-0000-0000-0000-000000000001', 'x', 'https://example.com/x') $$),
  'row_cap', '筆數上限錯誤的 hint = row_cap'
);
select lives_ok(
  $$ update public.links set title = '上限時仍可修改' where id = 'c0000000-0000-0000-0000-000000000003' $$,
  '達到筆數上限時仍可修改既有資料'
);

-- 已刪除的資料不計入上限
select lives_ok(
  $$ update public.links set deleted_at = now() where id = 'c0000000-0000-0000-0000-000000000003' $$,
  'soft delete 一筆'
);
select lives_ok(
  $$ insert into public.links (trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000001', '刪除後新增', 'https://example.com/4') $$,
  'soft delete 後低於上限，可以再新增'
);
reset role;

select lives_ok(
  $$ insert into public.links (trip_id, title, url)
     values ('c0000000-0000-0000-0000-000000000001', '維護者新增', 'https://example.com/5') $$,
  '維護者（postgres）不受筆數上限限制'
);

select * from finish();
rollback;
