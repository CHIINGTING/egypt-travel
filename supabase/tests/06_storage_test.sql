-- Storage：attachments bucket 設定與 policies
-- anon 可以上傳到 attachments；公開讀取；不能 update / delete 既有檔案。
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(16);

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

-- ---------------------------------------------------------------------------
-- bucket 設定
-- ---------------------------------------------------------------------------
select is((select public from storage.buckets where id = 'attachments'), true,
          'attachments bucket 是 public');
select is((select file_size_limit from storage.buckets where id = 'attachments'), 20971520::bigint,
          'attachments bucket 上限 20 MB');
select set_eq(
  $$ select unnest(allowed_mime_types) from storage.buckets where id = 'attachments' $$,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  'attachments bucket 只允許 PDF / JPEG / PNG / WebP / HEIC'
);

-- ---------------------------------------------------------------------------
-- policies
-- ---------------------------------------------------------------------------
select ok(
  exists (select 1 from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and policyname = 'attachments_insert' and cmd = 'INSERT' and roles = '{anon}'),
  'attachments_insert：anon 可 insert'
);
select ok(
  exists (select 1 from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and policyname = 'attachments_select' and cmd = 'SELECT' and roles = '{public}'),
  'attachments_select：公開讀取'
);
select is_empty(
  $$ select policyname from pg_policies
      where schemaname = 'storage' and tablename = 'objects'
        and cmd in ('UPDATE', 'DELETE', 'ALL')
        and (roles && array['anon', 'public']::name[]) $$,
  'storage.objects 沒有給 anon / public 的 update / delete policy'
);

-- ---------------------------------------------------------------------------
-- anon 實際操作
-- ---------------------------------------------------------------------------
set local role anon;

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, metadata)
     values ('attachments', 'test/11111111-1111-1111-1111-111111111111.pdf',
             '{"mimetype": "application/pdf", "size": 1024}') $$,
  'anon 可以上傳到 attachments'
);
select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'attachments' and name = 'test/11111111-1111-1111-1111-111111111111.pdf'),
  1, 'anon 可以讀取 attachments 的檔案'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('other-bucket', 'test/x.pdf') $$,
  '42501', null, 'anon 不能上傳到其他 bucket'
);
select throws_ok(
  $$ insert into storage.buckets (id, name, public) values ('anon-bucket', 'anon-bucket', true) $$,
  '42501', null, 'anon 不能建立 bucket'
);
select is(
  tests.affected($$ update storage.objects set name = 'test/overwritten.pdf'
                     where bucket_id = 'attachments'
                       and name = 'test/11111111-1111-1111-1111-111111111111.pdf' $$),
  0, 'anon 不能 update（覆蓋）既有檔案'
);
select is(
  tests.affected($$ update storage.objects set metadata = '{"size": 1}'
                     where bucket_id = 'attachments' $$),
  0, 'anon 不能 update 既有檔案的 metadata'
);

-- 直接 delete 會被 storage 的 protect_delete trigger 擋下；
-- 即使模擬 Storage API 的設定，RLS 也沒有 delete policy，影響 0 筆
select throws_ok(
  $$ delete from storage.objects where bucket_id = 'attachments' $$,
  '42501', null, 'anon 不能直接 delete 檔案'
);
select is(
  tests.affected($$ select set_config('storage.allow_delete_query', 'true', true);
                    delete from storage.objects where bucket_id = 'attachments' $$),
  0, '模擬 Storage API 刪除時，RLS 仍讓 anon 刪除 0 筆'
);
select set_config('storage.allow_delete_query', 'false', true);

reset role;

select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'attachments' and name = 'test/11111111-1111-1111-1111-111111111111.pdf'),
  1, '檔案仍然存在且名稱未被修改'
);
select is(
  (select metadata ->> 'size' from storage.objects
    where bucket_id = 'attachments' and name = 'test/11111111-1111-1111-1111-111111111111.pdf'),
  '1024', '檔案 metadata 未被修改'
);

select * from finish();
rollback;
