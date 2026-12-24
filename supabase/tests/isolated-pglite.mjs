// Optional isolated check: pass an installed PGlite module file as argv[2].
const { PGlite } = await import(process.argv[2] ?? '@electric-sql/pglite');
import { readFileSync } from 'node:fs';
const db=new PGlite();
await db.exec(`create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
const root = new URL('../../', import.meta.url);
await db.exec(readFileSync(new URL('supabase/drafts/202612230001_writerflow_v2.sql', root),'utf8'));
await db.exec(readFileSync(new URL('supabase/tests/authorization.sql', root),'utf8'));
console.log('PASS isolated PostgreSQL migration and owner/editor/viewer/outsider RLS assertions; fixture rolled back');
await db.close();
