create schema if not exists kari_internal;
revoke all on schema kari_internal from public,anon,authenticated;
create table public.kari_records (
 id text primary key, kind text not null check(kind in ('project','assignment','decision','resource','settings','integration')),
 body jsonb not null check(jsonb_typeof(body)='object'),
 version integer not null default 1, updated_at timestamptz not null default now(),
 user_id uuid not null default auth.uid() references auth.users(id),
 check(user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f')
);
create table public.kari_activity(
 id uuid primary key default gen_random_uuid(), project_id text, record_id text,
 event_key text unique, body jsonb not null, created_at timestamptz not null default now(),
 user_id uuid not null default auth.uid() references auth.users(id),
 check(user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f')
);
alter table public.kari_records enable row level security;
alter table public.kari_activity enable row level security;
revoke all on public.kari_records,public.kari_activity from anon,authenticated;
grant select,insert,update on public.kari_records to authenticated;
grant select,insert on public.kari_activity to authenticated;
create policy kari_read on public.kari_records for select to authenticated using((select auth.uid())=user_id);
create policy kari_insert on public.kari_records for insert to authenticated with check((select auth.uid())=user_id and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f');
create policy kari_update on public.kari_records for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy kari_history_read on public.kari_activity for select to authenticated using((select auth.uid())=user_id);
create policy kari_history_insert on public.kari_activity for insert to authenticated with check((select auth.uid())=user_id and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f' and coalesce(body->>'stage','Reported')='Reported');
create index kari_activity_project on public.kari_activity(project_id,created_at desc);
create index kari_records_owner on public.kari_records(user_id);
create index kari_activity_owner on public.kari_activity(user_id);
create function kari_internal.audit_record() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='project' then
   if coalesce(new.body->>'status','') not in ('Not Started','In Progress','Awaiting Review','Blocked','Verified Complete','Closed') then raise exception 'Invalid project status'; end if;
   if new.body->>'status' in ('Verified Complete','Closed') and (coalesce(new.body->>'evidence','')='' or coalesce(new.body->>'acceptance','')='' or new.body->>'stage' is distinct from 'Accepted') then raise exception 'Completion requires evidence, acceptance criteria and Kari acceptance'; end if;
 end if;
 if TG_OP='UPDATE' then
   if new.id<>old.id or new.kind<>old.kind or new.user_id<>old.user_id then raise exception 'Identity is immutable'; end if;
   new.version=old.version+1;
 end if;
 new.updated_at=now();
 insert into public.kari_activity(project_id,record_id,user_id,body)
 values(case when new.kind='project' then new.id else new.body->>'project' end,new.id,new.user_id,
 jsonb_build_object('task',case when TG_OP='INSERT' then 'Created ' else 'Updated ' end||new.kind,'source','KARI record edit','reporter',case when auth.uid() is null then 'Initial baseline' else 'Kari' end,'stage',coalesce(new.body->>'stage','Reported'),'before',case when TG_OP='UPDATE' then old.body else null end,'after',new.body,'whatChanged',coalesce(new.body->>'name',new.body->>'task',new.kind),'evidence',new.body->>'evidence'));
 return new;
end $$;
revoke all on function kari_internal.audit_record() from public,anon,authenticated;
create trigger kari_record_audit before insert or update on public.kari_records for each row execute function kari_internal.audit_record();
create function public.kari_save(record_id text,record_kind text,record_body jsonb,expected_version integer) returns public.kari_records language plpgsql security invoker set search_path='' as $$
declare result public.kari_records;
begin
 if auth.uid() is distinct from '7ee067cc-b907-450b-82a2-a6ee64f10a1f'::uuid then raise exception 'Kari access only'; end if;
 if expected_version=0 then
 insert into public.kari_records(id,kind,body) values(record_id,record_kind,record_body) returning * into result;
 else
 update public.kari_records set body=record_body where id=record_id and kind=record_kind and version=expected_version returning * into result;
 if result.id is null then raise exception 'This record changed. Refresh before saving.'; end if;
 end if;
 return result;
end $$;
revoke all on function public.kari_save(text,text,jsonb,integer) from public,anon;
grant execute on function public.kari_save(text,text,jsonb,integer) to authenticated;
create unique index kari_project_name_unique on public.kari_records(lower(trim(body->>'name'))) where kind='project';
