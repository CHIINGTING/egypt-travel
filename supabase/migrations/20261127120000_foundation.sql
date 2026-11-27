-- =============================================================================
-- Foundation：app schema、enums、app_settings、revisions、共用 trigger / function
-- 規格：docs/DATA_SCHEMA.md §1、§2、§5、§6
--
-- 權限原則（與遠端專案設定一致：不自動授權新資料表、自動啟用 RLS）：
--   * 所有權限都在 migration 中明確設定，不依賴 Supabase 的預設授權。
--   * anon 永遠不能 DELETE / TRUNCATE；revisions、app_settings 對 anon 只能讀。
--   * app schema 不對 anon / authenticated 公開。
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. 預設權限：讓本機行為與遠端一致（新物件不自動授權給 Data API 角色）
-- -----------------------------------------------------------------------------
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- 1. app schema（內部 helper，不透過 Data API 公開）
-- -----------------------------------------------------------------------------
create schema if not exists app;
revoke all on schema app from public;
revoke all on schema app from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Enums
-- -----------------------------------------------------------------------------
create type public.item_status as enum (
  'candidate', 'tentative', 'planned', 'booked', 'done', 'cancelled'
);

create type public.transport_mode as enum (
  'flight', 'train', 'bus', 'private_car', 'taxi', 'cruise', 'ferry', 'tour_vehicle', 'walk', 'other'
);

create type public.source_kind as enum (
  'organizer_itinerary', 'pdf', 'web', 'screenshot', 'flight_confirmation', 'hotel_quote',
  'timetable', 'whatsapp_quote', 'official_site', 'email', 'manual', 'other'
);

create type public.price_type as enum (
  'historical_reference', 'estimate', 'latest_quote', 'negotiated', 'official', 'actual_paid'
);

create type public.price_unit as enum (
  'per_person', 'per_person_night', 'per_room_night', 'per_room_stay', 'per_vehicle',
  'per_boat', 'per_ride', 'per_group', 'per_item', 'per_hour', 'total', 'unknown'
);

create type public.verification_status as enum (
  'unverified', 'verified', 'outdated', 'disputed'
);

-- -----------------------------------------------------------------------------
-- 3. app_settings（單列，id = 1）
-- -----------------------------------------------------------------------------
create table public.app_settings (
  id smallint primary key default 1 constraint app_settings_single_row check (id = 1),
  read_only boolean not null default false,
  write_limit_per_minute integer not null default 600
    constraint app_settings_write_limit_positive check (write_limit_per_minute > 0),
  max_rows_per_table integer not null default 5000
    constraint app_settings_max_rows_positive check (max_rows_per_table > 0),
  updated_at timestamptz not null default now()
);

comment on table public.app_settings is
  '全站設定（單列 id = 1）。anon 只能讀；維護者在 SQL Editor 修改。';
comment on column public.app_settings.read_only is
  'true 時拒絕所有匿名寫入（緊急處理洗版用）。';
comment on column public.app_settings.write_limit_per_minute is
  '全站最近 1 分鐘的 revisions 筆數上限，超過即拒絕匿名寫入。';
comment on column public.app_settings.max_rows_per_table is
  '每張 Entity 表未刪除資料的筆數上限（匿名新增時檢查）。';

insert into public.app_settings (id) values (1);

alter table public.app_settings enable row level security;
create policy public_read on public.app_settings for select to public using (true);
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon;

-- 前端可透過 Realtime 得知唯讀開關的變化
alter publication supabase_realtime add table public.app_settings;

-- -----------------------------------------------------------------------------
-- 4. revisions（只能由 SECURITY DEFINER trigger / function 寫入）
-- -----------------------------------------------------------------------------
create table public.revisions (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid not null,
  op text not null constraint revisions_op_check check (
    op in ('insert', 'update', 'soft_delete', 'undelete', 'restore', 'hard_delete')
  ),
  row_version integer,
  old_data jsonb,
  new_data jsonb,
  changed_at timestamptz not null default now()
);

comment on table public.revisions is
  '每次變更的前後快照。由 app.audit() trigger 寫入；anon 只能讀。';

create index revisions_row_idx on public.revisions (table_name, row_id, id desc);
create index revisions_changed_at_idx on public.revisions (changed_at);

alter table public.revisions enable row level security;
create policy public_read on public.revisions for select to public using (true);
revoke all on public.revisions from anon, authenticated;
grant select on public.revisions to anon;

-- -----------------------------------------------------------------------------
-- 5. app.audited_tables()：所有 Entity 表（新增 Entity 表時要加在這裡）
-- -----------------------------------------------------------------------------
create or replace function app.audited_tables() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'trips', 'regions', 'sources', 'source_links', 'attachments', 'days',
    'itinerary_items', 'transports', 'lodgings', 'attractions', 'activities',
    'restaurants', 'vendors', 'prices', 'essentials', 'products', 'links',
    'exchange_rates', 'checklist_items'
  ]::text[]
$$;

-- -----------------------------------------------------------------------------
-- 6. app.before_write()：唯讀開關、寫入節流、version / timestamps
--    SECURITY INVOKER：以呼叫者（anon）身分讀 app_settings / revisions。
-- -----------------------------------------------------------------------------
create or replace function app.before_write() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  s public.app_settings;
begin
  if current_user in ('anon', 'authenticated') then
    select * into s from public.app_settings where id = 1;
    if coalesce(s.read_only, false) then
      raise exception 'site is read-only' using errcode = 'P0001', hint = 'read_only';
    end if;
    if (select count(*) from public.revisions
         where changed_at > now() - interval '1 minute')
       >= coalesce(s.write_limit_per_minute, 600) then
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

-- -----------------------------------------------------------------------------
-- 7. app.enforce_row_cap()：每表未刪除資料的筆數上限（只限匿名寫入）
-- -----------------------------------------------------------------------------
create or replace function app.enforce_row_cap() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  cap integer;
  n bigint;
begin
  if current_user in ('anon', 'authenticated') then
    select max_rows_per_table into cap from public.app_settings where id = 1;
    execute format('select count(*) from %I.%I where deleted_at is null',
                   tg_table_schema, tg_table_name)
      into n;
    if n >= coalesce(cap, 5000) then
      raise exception 'row limit reached for %', tg_table_name
        using errcode = 'P0001', hint = 'row_cap';
    end if;
  end if;
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 8. app.audit()：寫入 revisions（SECURITY DEFINER，擁有者 postgres）
-- -----------------------------------------------------------------------------
create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.revisions (table_name, row_id, op, row_version, old_data, new_data)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    case
      when tg_op = 'DELETE' then 'hard_delete'
      when current_setting('app.restoring', true) = 'on' then 'restore'
      when tg_op = 'INSERT' then 'insert'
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

-- -----------------------------------------------------------------------------
-- 9. app.attach_standard()：套用到每張 Entity 表
-- -----------------------------------------------------------------------------
create or replace function app.attach_standard(p_table text) returns void
language plpgsql set search_path = '' as $$
begin
  if not (p_table = any (app.audited_tables())) then
    raise exception 'table % is not listed in app.audited_tables()', p_table;
  end if;

  execute format('create trigger before_write before insert or update on public.%I
                  for each row execute function app.before_write()', p_table);
  execute format('create trigger enforce_row_cap before insert on public.%I
                  for each row execute function app.enforce_row_cap()', p_table);
  execute format('create trigger audit after insert or update or delete on public.%I
                  for each row execute function app.audit()', p_table);
  execute format('create unique index %I on public.%I (code) where code is not null',
                 p_table || '_code_key', p_table);
  execute format('alter table public.%I enable row level security', p_table);
  execute format('create policy public_read on public.%I for select to public using (true)',
                 p_table);
  execute format('create policy public_insert on public.%I for insert to anon with check (true)',
                 p_table);
  execute format('create policy public_update on public.%I for update to anon
                  using (true) with check (true)', p_table);
  execute format('revoke all on public.%I from anon, authenticated', p_table);
  execute format('grant select, insert, update on public.%I to anon', p_table);
  execute format('alter publication supabase_realtime add table public.%I', p_table);
end $$;

-- -----------------------------------------------------------------------------
-- 10. public.restore_revision()：把某筆資料還原成某個 revision 之後的狀態
-- -----------------------------------------------------------------------------
create or replace function public.restore_revision(p_revision_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.revisions;
  s public.app_settings;
  snap jsonb;
  ins_cols text;
  upd_cols text;
  upd_vals text;
  result jsonb;
begin
  -- SECURITY DEFINER 執行時 current_user 是 postgres，trigger 內的唯讀／節流檢查不會生效，
  -- 因此以 SET ROLE 的值（PostgREST 會 set role anon）判斷呼叫者並在這裡檢查。
  if current_setting('role', true) in ('anon', 'authenticated') then
    select * into s from public.app_settings where id = 1;
    if coalesce(s.read_only, false) then
      raise exception 'site is read-only' using errcode = 'P0001', hint = 'read_only';
    end if;
    if (select count(*) from public.revisions
         where changed_at > now() - interval '1 minute')
       >= coalesce(s.write_limit_per_minute, 600) then
      raise exception 'too many writes' using errcode = 'P0001', hint = 'rate_limited';
    end if;
  end if;

  select * into r from public.revisions where id = p_revision_id;
  if not found then
    raise exception 'revision not found' using errcode = 'P0002';
  end if;
  if not (r.table_name = any (app.audited_tables())) then
    raise exception 'table not allowed' using errcode = '42501';
  end if;

  snap := coalesce(r.new_data, r.old_data);   -- 還原成「該次變更之後」的狀態

  -- insert 用：所有非 generated 欄位（generated column 不可寫入，例如 lodgings.nights）
  select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position)
    into ins_cols
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = r.table_name
     and c.is_generated = 'NEVER';

  -- update 用：再排除由 trigger 維護或不可修改的欄位
  select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position),
         string_agg(format('excluded.%I', c.column_name), ', ' order by c.ordinal_position)
    into upd_cols, upd_vals
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = r.table_name
     and c.column_name not in ('id', 'code', 'version', 'created_at', 'updated_at')
     and c.is_generated = 'NEVER';

  perform set_config('app.restoring', 'on', true);
  execute format(
    'insert into public.%1$I as t (%2$s)
       select %2$s from jsonb_populate_record(null::public.%1$I, $1)
     on conflict (id) do update set (%3$s) = row(%4$s)
     returning to_jsonb(t.*)',
    r.table_name, ins_cols, upd_cols, upd_vals)
    into result
    using snap;
  perform set_config('app.restoring', 'off', true);

  return result;
end $$;

comment on function public.restore_revision(bigint) is
  '把資料還原成指定 revision 之後的狀態；version 遞增並產生 op = restore 的 revision。';

-- -----------------------------------------------------------------------------
-- 11. Function 權限：app.* 不給 anon / authenticated；restore_revision 只給 anon
-- -----------------------------------------------------------------------------
revoke all on function app.audited_tables() from public, anon, authenticated;
revoke all on function app.before_write() from public, anon, authenticated;
revoke all on function app.enforce_row_cap() from public, anon, authenticated;
revoke all on function app.audit() from public, anon, authenticated;
revoke all on function app.attach_standard(text) from public, anon, authenticated;

revoke all on function public.restore_revision(bigint) from public, anon, authenticated;
grant execute on function public.restore_revision(bigint) to anon;
