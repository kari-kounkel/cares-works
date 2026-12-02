create or replace function public.prographics_statement_working_sets(book uuid)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare result jsonb;
begin
 perform prographics_accounting.require_role(book,array['poster','controller']);
 select coalesce(jsonb_agg(x.detail),'[]'::jsonb) into result from (
  select distinct on (detail->>'account_id',detail->>'statement_date') detail
  from prographics_accounting.audit a
  where a.book_id=book and a.action='statement_working_set_confirmed'
  and not exists(select 1 from prographics_accounting.audit rev where rev.book_id=book and rev.action='statement_working_set_revoked' and rev.detail->>'confirmation_id'=a.id::text)
  order by detail->>'account_id',detail->>'statement_date',created_at desc,id desc
 ) x;
 return result;
end $fn$;
revoke all on function public.prographics_statement_working_sets(uuid) from public,anon;
grant execute on function public.prographics_statement_working_sets(uuid) to authenticated;
