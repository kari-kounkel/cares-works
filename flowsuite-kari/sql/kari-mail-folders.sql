-- KARI organization references original provider conversations. No mail is copied or moved by this migration.
create table public.kari_mail_folders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id),
 name text not null check(length(trim(name)) between 1 and 80),
 parent_id uuid references public.kari_mail_folders(id) on delete restrict,
 position integer not null default 0,
 version integer not null default 1,
 unique(id,user_id), check(id is distinct from parent_id)
);
create table public.kari_mail_filing (
 user_id uuid not null references auth.users(id),
 account_id text not null references public.kari_mail_accounts(id),
 provider_id text not null,
 folder_id uuid not null,
 primary key(user_id,account_id,provider_id),
 foreign key(folder_id,user_id) references public.kari_mail_folders(id,user_id) on delete restrict,
 foreign key(account_id,client_key,provider_id) references public.kari_mail_threads(account_id,client_key,provider_id) on delete restrict,
 client_key text not null default 'inbox' check(client_key='inbox'),
 created_at timestamptz not null default now()
);
create index kari_mail_filing_folder_idx on public.kari_mail_filing(folder_id);
create table public.kari_mail_moves (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 account_id text not null references public.kari_mail_accounts(id),
 message_id text not null, action text not null check(action in ('trash_message','restore_message')),
 state text not null check(state in ('Pending','Confirmed','Uncertain','Failed')),
 original_folder text, original_inbox boolean not null default false,
 provider_message_id text, created_at timestamptz not null default now()
);
create index kari_mail_moves_lookup_idx on public.kari_mail_moves(user_id,account_id,message_id,created_at desc);
create unique index kari_mail_moves_inflight_idx on public.kari_mail_moves(user_id,account_id,message_id) where state in ('Pending','Uncertain');
alter table public.kari_mail_folders enable row level security;
alter table public.kari_mail_filing enable row level security;
alter table public.kari_mail_moves enable row level security;
create policy owner_select on public.kari_mail_folders for select to authenticated using(user_id=(select auth.uid()) and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f');
create policy owner_select on public.kari_mail_filing for select to authenticated using(user_id=(select auth.uid()) and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f');
create policy owner_select on public.kari_mail_moves for select to authenticated using(user_id=(select auth.uid()) and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f');
revoke all on public.kari_mail_folders,public.kari_mail_filing,public.kari_mail_moves from anon,authenticated;
grant select on public.kari_mail_folders,public.kari_mail_filing,public.kari_mail_moves to authenticated;
grant all on public.kari_mail_folders,public.kari_mail_filing,public.kari_mail_moves to service_role;
insert into public.kari_mail_folders(user_id,name) values ('7ee067cc-b907-450b-82a2-a6ee64f10a1f','Bills to Pay');
