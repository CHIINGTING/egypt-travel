-- =============================================================================
-- Storage：attachments bucket 與 policies
-- 規格：docs/DATA_SCHEMA.md §7、§6
--
-- * 公開讀取（public bucket）；anon 只能上傳（INSERT）。
-- * 不建立 update / delete policy：已上傳的檔案無法被覆蓋或刪除。
-- * 前端上傳時使用 upsert: false，路徑一定包含新的 uuid。
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  true,
  20971520,  -- 20 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy attachments_insert on storage.objects
  for insert to anon
  with check (bucket_id = 'attachments');

create policy attachments_select on storage.objects
  for select to public
  using (bucket_id = 'attachments');

-- 不建立 update / delete policy（RLS 預設拒絕）。
