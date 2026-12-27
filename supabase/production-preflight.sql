-- Read-only. Run in the SQL Editor for the production project you verified.
select
  to_regnamespace('writerflow') is not null as app_schema,
  to_regnamespace('writerflow_private') is not null as private_schema,
  exists (
    select 1 from information_schema.columns where table_schema = 'writerflow'
      and table_name = 'document_versions' and column_name = 'label'
  ) as version_labels,
  exists (
    select 1 from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'writerflow' and p.proname = 'accept_document_invite'
      and pg_catalog.oidvectortypes(p.proargtypes) = 'text'
  ) as invite_rpc;

select c.relname as table_name, c.relrowsecurity as row_level_security
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on c.relnamespace = n.oid
where n.nspname = 'writerflow' and c.relkind = 'r'
order by c.relname;

select id, public, file_size_limit from storage.buckets
where id in ('writerflow-assets', 'writerflow-versions')
order by id;

select qual from pg_catalog.pg_policies
where schemaname = 'writerflow' and tablename = 'documents' and policyname = 'document_read';
