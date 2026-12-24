-- DRAFT: apply only to a disposable development database after review.
-- Existing public schema and legacy migration history are intentionally untouched.
begin;
create schema writerflow;
create schema if not exists writerflow_private;
revoke all on schema writerflow_private from public;
grant usage on schema writerflow to authenticated, service_role;
grant usage on schema writerflow_private to authenticated, service_role;

create table writerflow.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (length(display_name) between 1 and 100),
 avatar_asset_path text,
 created_at timestamptz not null default now()
);
create table writerflow.documents (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 title text not null default 'Untitled document' check (length(title) between 1 and 180),
 archived_at timestamptz,
 permissions_version bigint not null default 1 check (permissions_version > 0),
 content_epoch bigint not null default 1 check (content_epoch > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table writerflow.document_members (
 document_id uuid not null references writerflow.documents(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('editor','viewer')),
 created_at timestamptz not null default now(),
 primary key(document_id,user_id)
);
create index document_members_user on writerflow.document_members(user_id,document_id);
create index documents_owner_recent on writerflow.documents(owner_id,updated_at desc);
create table writerflow.document_invites (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null references writerflow.documents(id) on delete cascade,
 email text not null check (email = lower(email) and length(email) between 3 and 320),
 role text not null check (role in ('editor','viewer')),
 token_hash text not null unique,
 expires_at timestamptz not null,
 accepted_at timestamptz,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 check(expires_at > created_at)
);
create index document_invites_document on writerflow.document_invites(document_id);
create table writerflow.document_versions (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null references writerflow.documents(id) on delete cascade,
 content_epoch bigint not null check(content_epoch > 0),
 durable_sequence bigint not null check(durable_sequence >= 0),
 storage_path text not null unique,
 checksum text not null,
 byte_length bigint not null check(byte_length >= 0),
 schema_version integer not null default 1 check(schema_version > 0),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(document_id,content_epoch,durable_sequence)
);
create index document_versions_recent on writerflow.document_versions(document_id,created_at desc);
create table writerflow.document_assets (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null references writerflow.documents(id) on delete cascade,
 storage_path text not null unique,
 mime_type text not null,
 byte_length bigint not null check(byte_length between 0 and 10485760),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index document_assets_document on writerflow.document_assets(document_id);

-- Owner lives only on documents. Security-definer helpers avoid recursive RLS.
-- Functions accept no arbitrary user id: identity always comes from verified JWT.
create function writerflow_private.document_role(doc uuid) returns text
language sql stable security definer set search_path = '' as $$
 select case when d.owner_id = (select auth.uid()) then 'owner'
 else (select m.role from writerflow.document_members m
       where m.document_id=d.id and m.user_id=(select auth.uid())) end
 from writerflow.documents d where d.id=doc;
$$;
revoke all on function writerflow_private.document_role(uuid) from public;
grant execute on function writerflow_private.document_role(uuid) to authenticated,service_role;

alter table writerflow.profiles enable row level security;
alter table writerflow.documents enable row level security;
alter table writerflow.document_members enable row level security;
alter table writerflow.document_invites enable row level security;
alter table writerflow.document_versions enable row level security;
alter table writerflow.document_assets enable row level security;
create policy profile_self_read on writerflow.profiles for select to authenticated using(id=(select auth.uid()));
create policy profile_self_insert on writerflow.profiles for insert to authenticated with check(id=(select auth.uid()));
create policy profile_self_update on writerflow.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy document_read on writerflow.documents for select to authenticated using(writerflow_private.document_role(id) is not null);
create policy document_create on writerflow.documents for insert to authenticated with check(owner_id=(select auth.uid()));
create policy document_owner_update on writerflow.documents for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy document_owner_delete on writerflow.documents for delete to authenticated using(owner_id=(select auth.uid()));
create policy members_read on writerflow.document_members for select to authenticated using(writerflow_private.document_role(document_id) is not null);
create policy members_owner_insert on writerflow.document_members for insert to authenticated with check(writerflow_private.document_role(document_id)='owner');
create policy members_owner_update on writerflow.document_members for update to authenticated using(writerflow_private.document_role(document_id)='owner') with check(writerflow_private.document_role(document_id)='owner');
create policy members_owner_delete on writerflow.document_members for delete to authenticated using(writerflow_private.document_role(document_id)='owner');
create policy invites_owner_read on writerflow.document_invites for select to authenticated using(writerflow_private.document_role(document_id)='owner');
create policy invites_owner_delete on writerflow.document_invites for delete to authenticated using(writerflow_private.document_role(document_id)='owner');
create policy versions_read on writerflow.document_versions for select to authenticated using(writerflow_private.document_role(document_id) is not null);
create policy assets_read on writerflow.document_assets for select to authenticated using(writerflow_private.document_role(document_id) is not null);

create function writerflow_private.bump_membership_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 update writerflow.documents set permissions_version=permissions_version+1,updated_at=now()
 where id=coalesce(new.document_id,old.document_id);
 return coalesce(new,old);
end;
$$;
revoke all on function writerflow_private.bump_membership_version() from public;
create trigger membership_version after insert or update or delete on writerflow.document_members
 for each row execute function writerflow_private.bump_membership_version();
create function writerflow_private.touch_document() returns trigger
language plpgsql set search_path = '' as $$
begin
 new.updated_at=now();
 if new.archived_at is distinct from old.archived_at then
   new.permissions_version=old.permissions_version+1;
 end if;
 return new;
end;
$$;
revoke all on function writerflow_private.touch_document() from public;
create trigger document_updated before update on writerflow.documents
 for each row execute function writerflow_private.touch_document();

-- Fine-grained metadata updates, invitation acceptance, backups and uploads are
-- Worker-authorized operations. No broad editor UPDATE policy is granted.
grant select,insert,delete on writerflow.profiles,writerflow.documents,writerflow.document_members to authenticated;
grant update(display_name,avatar_asset_path) on writerflow.profiles to authenticated;
grant update(title,archived_at) on writerflow.documents to authenticated;
grant update(role) on writerflow.document_members to authenticated;
grant select,delete on writerflow.document_invites to authenticated;
grant select on writerflow.document_versions,writerflow.document_assets to authenticated;
grant all on all tables in schema writerflow to service_role;
commit;
