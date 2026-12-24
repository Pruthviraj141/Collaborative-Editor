-- Disposable database only. This entire fixture rolls back.
begin;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003'),
 ('00000000-0000-4000-8000-000000000004');
insert into writerflow.documents(id,owner_id,title) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Private');
insert into writerflow.document_members(document_id,user_id,role) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','editor'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','viewer');
insert into writerflow.document_assets(document_id,storage_path,mime_type,byte_length) values
 ('10000000-0000-4000-8000-000000000001','private/example.png','image/png',10);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $$ begin
 if (select count(*) from writerflow.documents) <> 0 then raise exception 'outsider can read document'; end if;
 if (select count(*) from writerflow.document_members) <> 0 then raise exception 'outsider can read membership'; end if;
 if (select count(*) from writerflow.document_assets) <> 0 then raise exception 'outsider can read assets'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from writerflow.documents) <> 1 then raise exception 'viewer cannot read'; end if;
 if (select count(*) from writerflow.document_assets) <> 1 then raise exception 'viewer cannot read assets'; end if;
 update writerflow.documents set title='unauthorized';
 if found then raise exception 'viewer can mutate'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if writerflow_private.document_role('10000000-0000-4000-8000-000000000001') <> 'editor' then raise exception 'editor role failed'; end if;
 update writerflow.documents set title='unauthorized editor mutation';
 if found then raise exception 'editor can directly change metadata'; end if;
 delete from writerflow.document_members;
 if found then raise exception 'editor can remove members'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update writerflow.documents set title='Owner updated';
do $$ begin
 if (select title from writerflow.documents) <> 'Owner updated' then raise exception 'owner update failed'; end if;
end $$;
delete from writerflow.document_members where user_id='00000000-0000-4000-8000-000000000003';
do $$ begin
 if (select permissions_version from writerflow.documents) <> 4 then raise exception 'permission revision not incremented'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from writerflow.documents) <> 0 then raise exception 'revoked viewer retains access'; end if;
 if (select count(*) from writerflow.document_assets) <> 0 then raise exception 'revoked viewer retains assets'; end if;
end $$;
rollback;
