-- Development storage policy draft; apply after 202612230001_writerflow_v2.sql.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('writerflow-assets','writerflow-assets',false,10485760,
 array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml']),
 ('writerflow-versions','writerflow-versions',false,8388608,array['application/octet-stream'])
on conflict(id) do nothing;
-- Refuse unexpected pre-existing buckets rather than weakening their settings.
do $$ begin
 if exists(select 1 from storage.buckets where (id='writerflow-assets' and (public or file_size_limit is distinct from 10485760)) or (id='writerflow-versions' and (public or file_size_limit is distinct from 8388608)))
 then raise exception 'WriterFlow bucket privacy/size differs; inspect existing bucket before setup'; end if;
end $$;
create policy writerflow_asset_read on storage.objects for select to authenticated
using(bucket_id='writerflow-assets' and exists(
 select 1 from writerflow.document_assets a where a.storage_path=storage.objects.name
 and writerflow_private.document_role(a.document_id) is not null));
-- Upload requires a pre-registered authorized metadata row; no path-only grants.
create policy writerflow_asset_insert on storage.objects for insert to authenticated
with check(bucket_id='writerflow-assets' and exists(
 select 1 from writerflow.document_assets a where a.storage_path=storage.objects.name
 and a.created_by=(select auth.uid())
 and writerflow_private.document_role(a.document_id) in ('owner','editor')
 and exists(select 1 from writerflow.documents d where d.id=a.document_id and d.archived_at is null)));
create policy writerflow_asset_owner_delete on storage.objects for delete to authenticated
using(bucket_id='writerflow-assets' and exists(
 select 1 from writerflow.document_assets a where a.storage_path=storage.objects.name
 and writerflow_private.document_role(a.document_id)='owner'));
create policy writerflow_version_read on storage.objects for select to authenticated
using(bucket_id='writerflow-versions' and exists(
 select 1 from writerflow.document_versions v where v.storage_path=storage.objects.name
 and writerflow_private.document_role(v.document_id) is not null));
-- No authenticated UPDATE or backup INSERT/DELETE policy: immutable objects.
-- Supabase manages storage.objects RLS/grants. Never modify provider table DDL here.
commit;
