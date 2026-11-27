-- =============================================================================
-- backup_reader：每日備份用的唯讀角色
-- 規格：docs/DATA_SCHEMA.md §6、docs/ARCHITECTURE.md §8
--
-- * 可登入，但 migration 不設定密碼：密碼由維護者在 Supabase 手動設定
--   （alter role backup_reader with password '…'），再建立 GitHub Secret BACKUP_DATABASE_URL。
-- * 只有 public schema 的 USAGE 與所有資料表的 SELECT；所有 Entity 表、revisions、
--   app_settings 的 RLS select policy 都是 `to public using (true)`，因此讀得到全部資料
--   （包含已 Soft Delete 的資料）。
-- * 預設以唯讀 transaction 執行，避免誤用。
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'backup_reader') then
    create role backup_reader with login nosuperuser nocreatedb nocreaterole noinherit
      nobypassrls noreplication;
  end if;
end $$;

alter role backup_reader set default_transaction_read_only = on;

grant usage on schema public to backup_reader;
grant select on all tables in schema public to backup_reader;

-- 之後由 migration（postgres）建立的資料表也自動可讀
alter default privileges for role postgres in schema public
  grant select on tables to backup_reader;
