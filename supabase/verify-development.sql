-- Read-only catalog inspection; run in the confirmed development SQL Editor.
-- No user documents, credentials, or Auth records are returned.
begin read only;
select c.relname as table_name,c.relrowsecurity as rls_enabled,
 (select count(*) from pg_policies p where p.schemaname='writerflow' and p.tablename=c.relname) as policy_count
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='writerflow' and c.relkind='r' order by c.relname;
select tablename,indexname,indexdef from pg_indexes where schemaname='writerflow' order by tablename,indexname;
select tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='writerflow' or (schemaname='storage' and tablename='objects')
order by schemaname,tablename,policyname;
select table_name,constraint_name,constraint_type from information_schema.table_constraints
where table_schema='writerflow' order by table_name,constraint_name;
select id,public,file_size_limit,allowed_mime_types from storage.buckets
where id in ('writerflow-assets','writerflow-versions');
select name,sha256 from writerflow_private.development_migrations order by name;
rollback;
