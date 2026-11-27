-- 結構與權限：每張表的 anon / authenticated 權限、RLS、policy、trigger、function 權限、
-- backup_reader。逐表檢查，避免漏授權（遠端專案不會自動授權新資料表）。
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(111);

-- ---------------------------------------------------------------------------
-- 資料表
-- ---------------------------------------------------------------------------
select tables_are(
  'public',
  array[
    'app_settings', 'revisions',
    'trips', 'regions', 'sources', 'source_links', 'attachments', 'days',
    'itinerary_items', 'transports', 'lodgings', 'attractions', 'activities',
    'restaurants', 'vendors', 'prices', 'essentials', 'products', 'links',
    'exchange_rates', 'checklist_items'
  ],
  'public schema 只有規格中的資料表'
);

select set_eq(
  $$ select unnest(app.audited_tables()) $$,
  $$ select c.relname::text from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and c.relname not in ('app_settings', 'revisions') $$,
  'app.audited_tables() 與 public 的 Entity 表一致'
);

select enum_has_labels('public', 'item_status',
  array['candidate', 'tentative', 'planned', 'booked', 'done', 'cancelled'], 'item_status 值域');
select enum_has_labels('public', 'transport_mode',
  array['flight', 'train', 'bus', 'private_car', 'taxi', 'cruise', 'ferry', 'tour_vehicle', 'walk', 'other'],
  'transport_mode 值域');
select enum_has_labels('public', 'verification_status',
  array['unverified', 'verified', 'outdated', 'disputed'], 'verification_status 值域');
select enum_has_labels('public', 'price_type',
  array['historical_reference', 'estimate', 'latest_quote', 'negotiated', 'official', 'actual_paid'],
  'price_type 值域');

-- ---------------------------------------------------------------------------
-- 逐表權限：Entity 表 anon = SELECT/INSERT/UPDATE；authenticated 無權限（19 × 2）
-- ---------------------------------------------------------------------------
select table_privs_are('public', t, 'anon', array['SELECT', 'INSERT', 'UPDATE'],
                       format('anon 對 %s 只有 SELECT/INSERT/UPDATE', t))
  from unnest(app.audited_tables()) as t;

select table_privs_are('public', t, 'authenticated', array[]::text[],
                       format('authenticated 對 %s 沒有權限', t))
  from unnest(app.audited_tables()) as t;

select table_privs_are('public', 'revisions', 'anon', array['SELECT'], 'anon 對 revisions 只有 SELECT');
select table_privs_are('public', 'app_settings', 'anon', array['SELECT'], 'anon 對 app_settings 只有 SELECT');
select table_privs_are('public', 'revisions', 'authenticated', array[]::text[], 'authenticated 對 revisions 沒有權限');
select table_privs_are('public', 'app_settings', 'authenticated', array[]::text[], 'authenticated 對 app_settings 沒有權限');

-- ---------------------------------------------------------------------------
-- 逐表 policy：public_read / public_insert / public_update（19）
-- ---------------------------------------------------------------------------
select policies_are('public', t, array['public_read', 'public_insert', 'public_update'],
                    format('%s 只有 public_read / public_insert / public_update policy', t))
  from unnest(app.audited_tables()) as t;

select policies_are('public', 'revisions', array['public_read'], 'revisions 只有 public_read policy');
select policies_are('public', 'app_settings', array['public_read'], 'app_settings 只有 public_read policy');

select is_empty(
  $$ select tablename from pg_policies
      where schemaname = 'public' and cmd in ('DELETE', 'ALL') $$,
  'public schema 沒有任何 DELETE / ALL policy'
);

select is_empty(
  $$ select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity $$,
  'public schema 所有資料表都啟用 RLS'
);

select is_empty(
  $$ select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and (has_table_privilege('anon', c.oid, 'DELETE')
             or has_table_privilege('anon', c.oid, 'TRUNCATE')
             or has_table_privilege('authenticated', c.oid, 'DELETE')
             or has_table_privilege('authenticated', c.oid, 'TRUNCATE')) $$,
  'anon / authenticated 對任何 public 資料表都沒有 DELETE / TRUNCATE'
);

select is_empty(
  $$ select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
        and (has_sequence_privilege('anon', c.oid, 'USAGE')
             or has_sequence_privilege('anon', c.oid, 'UPDATE')) $$,
  'anon 對 public 的 sequence 沒有權限'
);

-- ---------------------------------------------------------------------------
-- 逐表 trigger（19）與 Realtime publication
-- ---------------------------------------------------------------------------
select triggers_are('public', t,
                    case when t in ('prices', 'exchange_rates')
                         then array['before_write', 'enforce_row_cap', 'audit', 'check_currency_supported']
                         else array['before_write', 'enforce_row_cap', 'audit'] end,
                    format('%s 有標準 trigger', t))
  from unnest(app.audited_tables()) as t;

select set_eq(
  $$ select tablename::text from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' $$,
  $$ select unnest(app.audited_tables() || array['app_settings']) $$,
  'Entity 表與 app_settings 都在 supabase_realtime publication'
);

-- 每張 Entity 表都有 code 的 partial unique index
select is_empty(
  $$ select t from unnest(app.audited_tables()) t
      where not exists (select 1 from pg_indexes i
                         where i.schemaname = 'public' and i.tablename = t
                           and i.indexname = t || '_code_key') $$,
  '每張 Entity 表都有 <table>_code_key'
);

-- ref_table CHECK 的值域必須與 app.audited_tables() 相同
select set_eq(
  $$ select m[1] from pg_constraint c,
            regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''::text', 'g') as m
      where c.conname = 'source_links_ref_table_check' $$,
  $$ select unnest(app.audited_tables()) $$,
  'source_links.ref_table 值域 = app.audited_tables()'
);
select set_eq(
  $$ select m[1] from pg_constraint c,
            regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''::text', 'g') as m
      where c.conname = 'attachments_ref_table_check' $$,
  $$ select unnest(app.audited_tables()) $$,
  'attachments.ref_table 值域 = app.audited_tables()'
);

-- ---------------------------------------------------------------------------
-- Function 權限
-- ---------------------------------------------------------------------------
select ok(not has_schema_privilege('anon', 'app', 'USAGE'), 'anon 沒有 app schema 的 USAGE');
select ok(not has_schema_privilege('authenticated', 'app', 'USAGE'),
          'authenticated 沒有 app schema 的 USAGE');

select is_empty(
  $$ select p.proname from pg_proc p
      where p.pronamespace = 'app'::regnamespace
        and (has_function_privilege('anon', p.oid, 'EXECUTE')
             or has_function_privilege('authenticated', p.oid, 'EXECUTE')) $$,
  'anon / authenticated 不能執行任何 app.* function'
);

select set_eq(
  $$ select p.proname::text from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and has_function_privilege('anon', p.oid, 'EXECUTE') $$,
  array['restore_revision'],
  'anon 在 public 只能執行 restore_revision'
);

select ok(not has_function_privilege('authenticated', 'public.restore_revision(bigint)', 'EXECUTE'),
          'authenticated 不能執行 restore_revision');

select is_empty(
  $$ select p.oid::regprocedure from pg_proc p
      where p.prosecdef
        and p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
        and not coalesce(p.proconfig @> array['search_path=""'], false) $$,
  '所有 SECURITY DEFINER function 都 set search_path = '''''
);

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
    where p.prosecdef and p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)),
  array['audit', 'restore_revision'],
  '只有 app.audit 與 restore_revision 是 SECURITY DEFINER'
);

-- ---------------------------------------------------------------------------
-- backup_reader
-- ---------------------------------------------------------------------------
select has_role('backup_reader', 'backup_reader 角色存在');
select ok((select rolcanlogin and not rolsuper and not rolbypassrls and not rolcreaterole
             and not rolcreatedb
             from pg_roles where rolname = 'backup_reader'),
          'backup_reader 可登入，但沒有其他特權');
select ok(has_schema_privilege('backup_reader', 'public', 'USAGE'), 'backup_reader 有 public 的 USAGE');
select is_empty(
  $$ select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and not has_table_privilege('backup_reader', c.oid, 'SELECT') $$,
  'backup_reader 可 SELECT 所有 public 資料表'
);
select is_empty(
  $$ select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and (has_table_privilege('backup_reader', c.oid, 'INSERT')
             or has_table_privilege('backup_reader', c.oid, 'UPDATE')
             or has_table_privilege('backup_reader', c.oid, 'DELETE')
             or has_table_privilege('backup_reader', c.oid, 'TRUNCATE')) $$,
  'backup_reader 沒有寫入權限'
);
select ok(
  exists (select 1 from pg_db_role_setting s
           where s.setrole = 'backup_reader'::regrole
             and s.setconfig @> array['default_transaction_read_only=on']),
  'backup_reader 預設為唯讀 transaction'
);
select ok(
  exists (select 1 from pg_default_acl d
           where d.defaclrole = 'postgres'::regrole
             and d.defaclnamespace = 'public'::regnamespace
             and d.defaclobjtype = 'r'
             and d.defaclacl::text like '%backup_reader=r/%'),
  '之後建立的資料表預設授權 SELECT 給 backup_reader'
);

-- 預設權限：postgres 之後在 public 建立的資料表不會自動授權給 anon / authenticated
select ok(
  not exists (select 1 from pg_default_acl d, aclexplode(d.defaclacl) a
               where d.defaclrole = 'postgres'::regrole
                 and d.defaclnamespace = 'public'::regnamespace
                 and a.grantee in ('anon'::regrole, 'authenticated'::regrole)),
  'public 的預設權限不會自動授權給 anon / authenticated'
);

select * from finish();
rollback;
