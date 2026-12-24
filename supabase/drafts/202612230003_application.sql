begin;
alter table writerflow.document_versions add column label text not null default 'Checkpoint' check (length(label) between 1 and 100);
-- RETURNING on INSERT can evaluate the read policy before a stable SQL lookup
-- sees the new row. The row itself already carries the verified owner.
alter policy document_read on writerflow.documents
using (owner_id = (select auth.uid()) or writerflow_private.document_role(id) is not null);

create function writerflow.accept_document_invite(invite_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
 invitation writerflow.document_invites;
 recipient uuid := auth.uid();
begin
 if recipient is null then return null; end if;
 select i.* into invitation
 from writerflow.document_invites i
 join writerflow.documents d on d.id = i.document_id
 join auth.users u on u.id = recipient
 where i.token_hash = invite_hash and i.accepted_at is null
   and i.expires_at > now() and d.archived_at is null
   and lower(u.email) = i.email and u.email_confirmed_at is not null
   and d.owner_id <> recipient
 for update of i;
 if not found then return null; end if;
 insert into writerflow.document_members(document_id,user_id,role)
 values(invitation.document_id,recipient,invitation.role)
 on conflict(document_id,user_id) do nothing;
 update writerflow.document_invites set accepted_at=now() where id=invitation.id;
 return invitation.document_id;
end;
$$;
revoke all on function writerflow.accept_document_invite(text) from public,anon;
grant execute on function writerflow.accept_document_invite(text) to authenticated;
commit;
