begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','owner@example.invalid',now()),
 ('00000000-0000-4000-8000-000000000002','editor@example.invalid',now()),
 ('00000000-0000-4000-8000-000000000003','outsider@example.invalid',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into writerflow.documents(id,owner_id,title)
 values('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Owner insert')
 returning id;
reset role;
insert into writerflow.document_invites(document_id,email,role,token_hash,expires_at,created_by)
 values('10000000-0000-4000-8000-000000000001','editor@example.invalid','editor','test-invite',now()+interval '1 hour','00000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if writerflow.accept_document_invite('test-invite') is not null then raise exception 'Wrong account redeemed invite'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if writerflow.accept_document_invite('test-invite') is null then raise exception 'Intended account could not redeem invite'; end if;
 if not exists(select from writerflow.documents) then raise exception 'Recipient did not receive access'; end if;
 if writerflow.accept_document_invite('test-invite') is not null then raise exception 'Invite replay succeeded'; end if;
end $$;
rollback;
