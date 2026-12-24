// Isolated PostgreSQL-compatible verification; does not contact Supabase.
import { readFileSync } from "node:fs";
const { PGlite } = await import(process.argv[2] ?? "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,unique(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,update,delete on storage.objects to authenticated;
`);
const root = new URL("../../", import.meta.url);
const setup = readFileSync(new URL("supabase/setup-development.sql", root), "utf8");
await db.exec(setup);
await db.exec(setup);
await db.exec(readFileSync(new URL("supabase/tests/authorization.sql", root), "utf8"));
await db.exec(readFileSync(new URL("supabase/tests/invitations.sql", root), "utf8"));
await db.exec(`begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003'),('00000000-0000-4000-8000-000000000004');
insert into writerflow.documents(id,owner_id) values('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001');
insert into writerflow.document_members values('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','editor',now()),('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','viewer',now());
insert into writerflow.document_assets(document_id,storage_path,mime_type,byte_length,created_by) values('10000000-0000-4000-8000-000000000001','test/asset.png','image/png',10,'00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
insert into storage.objects(bucket_id,name) values('writerflow-assets','test/asset.png');
do $$ begin if (select count(*) from storage.objects)<>1 then raise exception 'editor asset read failed';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from storage.objects)<>1 then raise exception 'viewer asset read failed';end if;
 begin insert into storage.objects(bucket_id,name) values('writerflow-assets','test/viewer.png');raise exception 'viewer uploaded'; exception when insufficient_privilege then null;end;
 update storage.objects set name='forbidden';if found then raise exception 'viewer changed asset';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $$ begin if (select count(*) from storage.objects)<>0 then raise exception 'outsider asset access';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
delete from storage.objects where name='test/asset.png';
do $$ begin if exists(select 1 from storage.objects) then raise exception 'owner delete failed';end if;end $$;
rollback;`);
console.log(
  "PASS generated setup syntax, repeat application, database roles/isolation, private storage policies and unauthorized mutation rejection in isolated PostgreSQL-compatible fixture"
);
await db.close();
