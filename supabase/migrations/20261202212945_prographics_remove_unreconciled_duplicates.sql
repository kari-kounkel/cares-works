create or replace function public.prographics_remove_unreconciled(book uuid, entry_ids uuid[])
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare bk prographics_accounting.books; e public.ledger_entries; ids uuid[]; accts integer; n integer; removed jsonb:='[]';
begin
 perform prographics_accounting.require_role(book,array['poster','controller']);
 select * into strict bk from prographics_accounting.books where id=book;
 select array_agg(distinct id order by id) into ids from unnest(entry_ids) id;
 if coalesce(cardinality(ids),0)=0 or cardinality(ids)>500 or cardinality(ids)<>cardinality(entry_ids) then raise exception 'Select distinct leftover transactions (up to 500).';end if;
 perform 1 from public.ledger_entries where id=any(ids) order by id for update;
 select count(*),count(distinct account_id) into n,accts from public.ledger_entries where id=any(ids) and org_id=bk.org_id;
 if n<>cardinality(ids) or accts<>1 then raise exception 'The selected leftovers must belong to one account in this organization.';end if;
 for e in select * from public.ledger_entries where id=any(ids) order by id loop
  if e.cleared_confirmed or e.reconciliation_id is not null or e.match_status='reconciled' then raise exception 'An item was already cleared or reconciled. Nothing was removed; refresh the list.';end if;
  if e.payment_id is not null or e.invoice_id is not null
   or exists(select 1 from public.ledger_payments where entry_id=e.id)
   or exists(select 1 from prographics_accounting.source_links where source_id=e.id)
   or exists(select 1 from prographics_accounting.journals where source_id=e.id)
   or exists(select 1 from prographics_accounting.bank_decisions where bank_id=e.id)
   or exists(select 1 from prographics_accounting.bank_match_targets where entry_id=e.id)
  then raise exception 'A selected item is a recorded payment or posted transaction. It was kept; no other items were removed.';end if;
  if coalesce((select action from prographics_accounting.bank_visibility_events where book_id=book and bank_id=e.id order by id desc limit 1),'')<>'dismiss' then
   insert into prographics_accounting.bank_visibility_events(book_id,bank_id,action,actor,note,snapshot)
   values(book,e.id,'dismiss',auth.uid(),'Staff selected this unchecked leftover as a duplicate during statement reconciliation. Removed from working lists; source retained.',to_jsonb(e));
  end if;
  removed:=removed||to_jsonb(e.id);
 end loop;
 insert into prographics_accounting.audit(book_id,action,actor,detail) values(book,'reconciliation_leftovers_removed',auth.uid(),jsonb_build_object('entry_ids',removed,'source_records_changed',false));
 return jsonb_build_object('removed_ids',removed);
end $fn$;
revoke all on function public.prographics_remove_unreconciled(uuid,uuid[]) from public,anon;
grant execute on function public.prographics_remove_unreconciled(uuid,uuid[]) to authenticated;
