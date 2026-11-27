-- version / updated_at / revisions / 不可修改欄位 / Optimistic Locking / soft delete /
-- restore_revision()
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(48);

-- 測試用 helper：回傳 SQL 影響的筆數（transaction 結束後 rollback）
create schema tests;
grant usage on schema tests to anon;
create function tests.affected(p_sql text) returns integer
language plpgsql security invoker as $$
declare
  n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function tests.affected(text) to anon;

create function tests.last_revision(p_row uuid) returns public.revisions
language sql stable as $$
  select * from public.revisions where row_id = p_row order by id desc limit 1
$$;
grant execute on function tests.last_revision(uuid) to anon;

-- 測試資料（postgres 建立）
insert into public.trips (id, code, title, base_currency, supported_currencies)
values ('b0000000-0000-0000-0000-000000000001', 'test-trip', '測試旅程', 'TWD', '{TWD,EGP,USD}');

set local role anon;

-- ---------------------------------------------------------------------------
-- insert：version = 1、created_at / updated_at 由 trigger 設定、產生 insert revision
-- ---------------------------------------------------------------------------
insert into public.vendors (id, trip_id, code, name, version, created_at, updated_at)
values ('b0000000-0000-0000-0000-000000000010', 'b0000000-0000-0000-0000-000000000001',
        'vendor-test', '業者 v1', 99, '2000-01-01', '2000-01-01');

select is((select version from public.vendors where code = 'vendor-test'), 1,
          'insert 時忽略前端送的 version，固定為 1');
select is((select created_at from public.vendors where code = 'vendor-test'), now(),
          'insert 時 created_at = now()（忽略前端送的值）');
select is((select updated_at from public.vendors where code = 'vendor-test'), now(),
          'insert 時 updated_at = now()');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'insert',
          'insert 產生 op = insert 的 revision');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).row_version, 1,
          'insert revision 的 row_version = 1');
select ok((tests.last_revision('b0000000-0000-0000-0000-000000000010')).old_data is null,
          'insert revision 沒有 old_data');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).new_data ->> 'name', '業者 v1',
          'insert revision 的 new_data 是新內容');

-- ---------------------------------------------------------------------------
-- update：version + 1、updated_at 更新、產生 update revision
-- ---------------------------------------------------------------------------
-- 先把 updated_at 調到過去（暫時停用 before_write trigger，只在這個 transaction 內）
reset role;
alter table public.vendors disable trigger before_write;
update public.vendors set updated_at = '2001-01-01' where code = 'vendor-test';
alter table public.vendors enable trigger before_write;
set local role anon;

select is(tests.affected($$ update public.vendors set name = '業者 v2'
                             where id = 'b0000000-0000-0000-0000-000000000010' and version = 1 $$),
          1, '以目前 version 為條件的 update 影響 1 筆');
select is((select version from public.vendors where code = 'vendor-test'), 2, 'update 後 version + 1');
select is((select updated_at from public.vendors where code = 'vendor-test'), now(),
          'update 後 updated_at = now()');
select ok((select updated_at > '2001-01-01'::timestamptz from public.vendors where code = 'vendor-test'),
          'updated_at 已更新');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'update',
          'update 產生 op = update 的 revision');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).row_version, 2,
          'update revision 的 row_version = 新的 version');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).old_data ->> 'name', '業者 v1',
          'update revision 的 old_data 是舊內容');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).new_data ->> 'name', '業者 v2',
          'update revision 的 new_data 是新內容');

-- ---------------------------------------------------------------------------
-- Optimistic Locking：以舊 version 為條件的 update 影響 0 筆
-- ---------------------------------------------------------------------------
select is(tests.affected($$ update public.vendors set name = '過期的修改'
                             where id = 'b0000000-0000-0000-0000-000000000010' and version = 1 $$),
          0, '以舊 version 為條件的 update 影響 0 筆');
select is((select name from public.vendors where code = 'vendor-test'), '業者 v2',
          '舊 version 的修改沒有寫入');
select is((select version from public.vendors where code = 'vendor-test'), 2,
          '舊 version 的修改不會讓 version 增加');

-- ---------------------------------------------------------------------------
-- 不可修改的欄位：code、id、created_at；version 不能被前端指定
-- ---------------------------------------------------------------------------
update public.vendors set code = 'changed-code' where id = 'b0000000-0000-0000-0000-000000000010';
select is((select code from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'),
          'vendor-test', 'code 無法被 update 修改');

update public.vendors set id = 'b0000000-0000-0000-0000-0000000000ff'
 where id = 'b0000000-0000-0000-0000-000000000010';
select is((select count(*)::int from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), 1,
          'id 無法被 update 修改');
select is((select count(*)::int from public.vendors where id = 'b0000000-0000-0000-0000-0000000000ff'), 0,
          '不會出現新的 id');

update public.vendors set created_at = '2000-01-01' where id = 'b0000000-0000-0000-0000-000000000010';
select is((select created_at from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), now(),
          'created_at 無法被 update 修改');

update public.vendors set version = 100 where id = 'b0000000-0000-0000-0000-000000000010';
select is((select version from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), 6,
          'version 無法被前端指定（仍為 old.version + 1）');

-- ---------------------------------------------------------------------------
-- soft delete / undelete
-- ---------------------------------------------------------------------------
update public.vendors set deleted_at = now() where id = 'b0000000-0000-0000-0000-000000000010';
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'soft_delete',
          'soft delete 產生 op = soft_delete 的 revision');
select is((select version from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), 7,
          'soft delete 也會讓 version + 1');

update public.vendors set notes = '已刪除時修改' where id = 'b0000000-0000-0000-0000-000000000010';
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'update',
          '已刪除的資料再修改是 op = update');

update public.vendors set deleted_at = null where id = 'b0000000-0000-0000-0000-000000000010';
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'undelete',
          'undelete 產生 op = undelete 的 revision');
select ok((select deleted_at is null from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'),
          'undelete 後 deleted_at 為 null');

-- ---------------------------------------------------------------------------
-- restore_revision()：還原成「該次變更之後」的狀態
-- ---------------------------------------------------------------------------
-- 找出把 name 改成「業者 v2」的那筆 revision，然後再改成 v3
update public.vendors set name = '業者 v3', notes = null
 where id = 'b0000000-0000-0000-0000-000000000010';
select is((select name from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), '業者 v3',
          '還原前 name = 業者 v3');

select is(
  (public.restore_revision(
     (select id from public.revisions
       where row_id = 'b0000000-0000-0000-0000-000000000010' and op = 'update'
         and new_data ->> 'name' = '業者 v2' and old_data ->> 'name' = '業者 v1')
  )) ->> 'name',
  '業者 v2',
  'restore_revision() 回傳還原後的資料'
);
select is((select name from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), '業者 v2',
          'restore_revision() 還原內容');
select is((select version from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), 11,
          'restore 後 version 遞增');
select is((select code from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), 'vendor-test',
          'restore 不會修改 code');
select is((select created_at from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'), now(),
          'restore 不會修改 created_at');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'restore',
          'restore 產生 op = restore 的 revision');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).row_version, 11,
          'restore revision 的 row_version = 新的 version');
select is(current_setting('app.restoring', true), 'off', 'restore 結束後 app.restoring = off');

-- 之後的一般修改仍是 op = update（restore 旗標不會殘留）
update public.vendors set notes = 'restore 之後' where id = 'b0000000-0000-0000-0000-000000000010';
select is((tests.last_revision('b0000000-0000-0000-0000-000000000010')).op, 'update',
          'restore 之後的一般修改是 op = update');

-- restore 也能被還原：還原到 soft_delete 之後的狀態
select lives_ok(
  $$ select public.restore_revision(
       (select id from public.revisions
         where row_id = 'b0000000-0000-0000-0000-000000000010' and op = 'soft_delete')) $$,
  '可以還原到 soft delete 之後的狀態'
);
select ok((select deleted_at is not null from public.vendors where id = 'b0000000-0000-0000-0000-000000000010'),
          '還原到 soft delete 狀態後 deleted_at 不是 null');

-- generated column（lodgings.nights）不影響還原
insert into public.lodgings (id, trip_id, name, check_in, check_out)
values ('b0000000-0000-0000-0000-000000000020', 'b0000000-0000-0000-0000-000000000001',
        '住宿', '2027-04-01', '2027-04-03');
update public.lodgings set check_out = '2027-04-05' where id = 'b0000000-0000-0000-0000-000000000020';
select lives_ok(
  $$ select public.restore_revision(
       (select id from public.revisions
         where row_id = 'b0000000-0000-0000-0000-000000000020' and op = 'insert')) $$,
  '可以還原有 generated column 的資料表'
);
select is((select nights from public.lodgings where id = 'b0000000-0000-0000-0000-000000000020'), 2,
          '還原後 lodgings.nights 重新計算');

select throws_ok($$ select public.restore_revision(-1) $$, 'P0002', 'revision not found',
                 '不存在的 revision 會失敗');

-- 被硬刪除的資料（只有維護者能做）可以從 revision 重新建立
reset role;
delete from public.lodgings where id = 'b0000000-0000-0000-0000-000000000020';
set local role anon;
select is((tests.last_revision('b0000000-0000-0000-0000-000000000020')).op, 'hard_delete',
          '維護者硬刪除產生 op = hard_delete 的 revision');
select lives_ok(
  $$ select public.restore_revision(
       (tests.last_revision('b0000000-0000-0000-0000-000000000020')).id) $$,
  '可以從 hard_delete revision 重新建立資料'
);
select is((select name from public.lodgings where id = 'b0000000-0000-0000-0000-000000000020'), '住宿',
          '重新建立的資料內容正確');
select is((tests.last_revision('b0000000-0000-0000-0000-000000000020')).op, 'restore',
          '重新建立也是 op = restore');

-- revisions 不能被 anon 修改（由 trigger 寫入）
select throws_ok($$ update public.revisions set new_data = '{}' $$, '42501', null,
                 'anon 不能竄改 revisions');

reset role;
select * from finish();
rollback;
