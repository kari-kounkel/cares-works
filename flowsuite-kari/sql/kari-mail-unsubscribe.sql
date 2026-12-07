create table public.kari_mail_unsubscribe_reviews (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 nonce_hash text not null, expires_at timestamptz not null,
 entries jsonb not null, results jsonb,
 state text not null check(state in ('Review','Executing','Completed')),
 created_at timestamptz not null default now()
);
alter table public.kari_mail_unsubscribe_reviews enable row level security;
create policy owner_select on public.kari_mail_unsubscribe_reviews for select to authenticated using(user_id=(select auth.uid()) and user_id='7ee067cc-b907-450b-82a2-a6ee64f10a1f');
revoke all on public.kari_mail_unsubscribe_reviews from anon,authenticated;
grant select on public.kari_mail_unsubscribe_reviews to authenticated;
grant all on public.kari_mail_unsubscribe_reviews to service_role;
