do $guard$ begin
if md5(pg_get_functiondef('prographics_accounting.bank_visibility(uuid,text,jsonb)'::regprocedure))<>'5f97d527386d2360e814b5f682266d31' then raise exception 'Later function change: recovery refused'; end if;
if md5(pg_get_functiondef('prographics_accounting.bank_review(uuid,text,jsonb)'::regprocedure))<>'b00062eefcc7930a67a435ace5f9bbab' then raise exception 'Later function change: recovery refused'; end if;
end $guard$;
insert into prographics_accounting.audit(book_id,action,actor,detail) select a.book_id,'bank_source_relationship_revoked','7ee067cc-b907-450b-82a2-a6ee64f10a1f',jsonb_build_object('confirmation_id',a.id,'batch_id','source-original-links-20261023-v1','reason','Controlled source-association rollback; original audit evidence and all financial records retained') from prographics_accounting.audit a where a.book_id='5aa43665-08da-4ee3-ae01-5bf298caa66e' and a.action='bank_source_relationship_confirmed' and a.detail->>'batch_id'='source-original-links-20261023-v1' and not exists(select 1 from prographics_accounting.audit rev where rev.book_id=a.book_id and rev.action='bank_source_relationship_revoked' and rev.detail->>'confirmation_id'=a.id::text);
CREATE OR REPLACE FUNCTION prographics_accounting.bank_visibility(b uuid, operation text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare bk prographics_accounting.books; e public.ledger_entries; latest text; event_id bigint;
begin
 perform prographics_accounting.require_role(b,array['poster','controller']);
 select * into strict bk from prographics_accounting.books where id=b for update;
 if operation='list' then
  return jsonb_build_object('dismissed',(select coalesce(jsonb_agg(bank_id),'[]') from (select distinct on (bank_id) bank_id,action from prographics_accounting.bank_visibility_events where book_id=b order by bank_id,id desc) s where action='dismiss'),'history',(select coalesce(jsonb_agg(to_jsonb(v) order by id),'[]') from prographics_accounting.bank_visibility_events v where book_id=b));
 end if;
 if bk.state<>'active' or operation not in ('dismiss','restore') then raise exception 'Unsupported feed action'; end if;
 select * into strict e from public.ledger_entries where id=(p->>'bank_id')::uuid and org_id=bk.org_id for update;
 if nullif(e.source_hash,'') is null then raise exception 'Only imported feed entries can be dismissed'; end if;
 if e.cleared_confirmed is true or e.reconciliation_id is not null or e.match_status is not null or e.payment_id is not null or e.invoice_id is not null
 or exists(select 1 from public.ledger_payments where entry_id=e.id)
 or exists(select 1 from prographics_accounting.source_links where source_table='ledger_entries' and source_id=e.id)
 or exists(select 1 from prographics_accounting.bank_decisions where bank_id=e.id)
 or exists(select 1 from prographics_accounting.bank_match_targets where entry_id=e.id) then raise exception 'Posted, matched, payment-linked or reconciled entries are protected'; end if;
 if nullif(trim(p->>'note'),'') is null then raise exception 'A reason is required'; end if;
 if md5(to_jsonb(e)::text) is distinct from p->>'fingerprint' then raise exception 'Entry changed; refresh before continuing'; end if;
 select action into latest from prographics_accounting.bank_visibility_events where book_id=b and bank_id=e.id order by id desc limit 1;
 if latest=operation then return jsonb_build_object('bank_id',e.id,'action',operation,'retry',true); end if;
 if operation='restore' and latest is distinct from 'dismiss' then raise exception 'Entry is not dismissed'; end if;
 insert into prographics_accounting.bank_visibility_events(book_id,bank_id,action,actor,note,snapshot) values(b,e.id,operation,auth.uid(),trim(p->>'note'),to_jsonb(e)) returning id into event_id;
 insert into prographics_accounting.audit(book_id,action,actor,detail) values(b,'feed_'||operation,auth.uid(),jsonb_build_object('bank_id',e.id,'visibility_event_id',event_id));
 return jsonb_build_object('bank_id',e.id,'action',operation,'event_id',event_id);
end $function$;

CREATE OR REPLACE FUNCTION prographics_accounting.bank_review(b uuid, operation text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare bk prographics_accounting.books; bank public.ledger_entries; target public.ledger_entries; prior prographics_accounting.bank_decisions;
 ids uuid[]; target_id uuid; total bigint:=0; category_id uuid; category_type text; financial uuid; jid uuid; lines jsonb;
begin
 perform prographics_accounting.require_role(b,array['poster','controller']);
 select * into strict bk from prographics_accounting.books where id=b for update;
 if operation='list' then
  return jsonb_build_object(
   'vendor_refunds',true,
   'pending',(select coalesce(jsonb_agg(bank_id),'[]') from prographics_accounting.bank_inbox where book_id=b),
   'decisions',(select coalesce(jsonb_agg(to_jsonb(d)||jsonb_build_object('target_ids',(select coalesce(jsonb_agg(t.entry_id),'[]') from prographics_accounting.bank_match_targets t where t.bank_id=d.bank_id))),'[]') from prographics_accounting.bank_decisions d where d.book_id=b),
   'fingerprints',(select coalesce(jsonb_object_agg(e.id,md5(to_jsonb(e)::text)),'{}') from public.ledger_entries e where e.org_id=bk.org_id),
   'posted',(select coalesce(jsonb_agg(distinct source_id),'[]') from prographics_accounting.source_links where book_id=b and source_table='ledger_entries'),
   'categories',(select coalesce(jsonb_agg(jsonb_build_object('name',substring(m.key from 16),'type',a.type)),'[]') from prographics_accounting.mappings m join prographics_accounting.accounts a on a.id=m.account_id and a.book_id=m.book_id where m.book_id=b and m.key like 'entry_category:%' and a.type in ('income','other_income','expense','cogs','other_expense')));
 end if;
 if bk.state<>'active' then raise exception 'Bank matching is not active'; end if;
 if operation not in ('match','add') then raise exception 'Unsupported bank action'; end if;
 select * into strict bank from public.ledger_entries where id=(p->>'bank_id')::uuid and org_id=bk.org_id for update;
 select * into prior from prographics_accounting.bank_decisions where bank_id=bank.id;
 if found then
  if prior.request is distinct from p or prior.kind<>(case when operation='match' then 'matched' else 'added' end) then raise exception 'Bank item already reviewed. Refresh; no second transaction was created'; end if;
  return jsonb_build_object('kind',prior.kind,'bank_id',bank.id,'retry',true);
 end if;
 if nullif(bank.source_hash,'') is null or bank.amount_cents<=0 then raise exception 'Select a positive imported bank item'; end if;
 if bank.cleared_confirmed is true or bank.reconciliation_id is not null or bank.match_status is not null then raise exception 'Cleared or previously handled bank item requires controller review'; end if;
 if bank.payment_id is not null or bank.invoice_id is not null or exists(select 1 from public.ledger_payments where entry_id=bank.id) or exists(select 1 from prographics_accounting.source_links where source_table='ledger_entries' and source_id=bank.id) then raise exception 'Bank item already has payment/accounting activity; suspected duplicate requires controller review'; end if;
 if md5(to_jsonb(bank)::text) is distinct from p->'fingerprints'->>bank.id::text then raise exception 'Bank item changed. Refresh and review again'; end if;
 if exists(select 1 from public.ledger_entries e where e.org_id=bk.org_id and e.account_id=bank.account_id and e.source_hash=bank.source_hash and e.id<>bank.id) then raise exception 'Duplicate bank-feed identifier. Leave for controller review; nothing changed'; end if;
 if nullif(trim(p->>'note'),'') is null then raise exception 'Review confirmation required'; end if;
 if operation='match' then
  select array_agg(value::uuid order by value::uuid) into ids from jsonb_array_elements_text(p->'target_ids');
  if coalesce(cardinality(ids),0)=0 or cardinality(ids)>100 or cardinality(ids)<>(select count(distinct x) from unnest(ids) x) then raise exception 'Choose distinct recorded entries (1â€“100)'; end if;
  if bank.direction='out' and cardinality(ids)<>1 then raise exception 'Match a check to one recorded check'; end if;
  foreach target_id in array ids loop
   select * into strict target from public.ledger_entries where id=target_id and org_id=bk.org_id for update;
   if target.id=bank.id or target.account_id is distinct from bank.account_id or target.direction is distinct from bank.direction or target.amount_cents<=0 then raise exception 'Match must use the same account and direction'; end if;
   if nullif(target.source_hash,'') is not null or target.match_status='noted' or exists(select 1 from prographics_accounting.bank_match_targets where entry_id=target.id) then raise exception 'Entry is bank evidence, set aside, or already matched'; end if;
   if md5(to_jsonb(target)::text) is distinct from p->'fingerprints'->>target.id::text then raise exception 'Recorded entry changed. Refresh and review again'; end if;
   total:=total+target.amount_cents;
  end loop;
  if total<>bank.amount_cents then raise exception 'Selected entries must total exactly to the bank amount; no invented fee or difference'; end if;
  insert into prographics_accounting.bank_decisions values(bank.id,b,'matched',p,to_jsonb(bank),null,auth.uid(),now());
  insert into prographics_accounting.bank_match_targets select e.id,bank.id,to_jsonb(e) from public.ledger_entries e where e.id=any(ids);
 else
  if p ? 'treatment' and p->>'treatment' not in ('standard','vendor_refund') then raise exception 'Unsupported bank treatment'; end if;
  if p->>'treatment'='vendor_refund' and bank.direction<>'in' then raise exception 'Vendor refund must be incoming'; end if;
  if (p->>'not_previously_recorded') is distinct from 'true' then raise exception 'Confirm this was not already recorded'; end if;
  category_id:=prographics_accounting.account_for(b,'entry_category:'||(p->>'category'));
  financial:=prographics_accounting.account_for(b,'financial_account:'||bank.account_id::text);
  select type into strict category_type from prographics_accounting.accounts where book_id=b and id=category_id;
  if p->>'treatment'='vendor_refund' and category_type not in ('expense','cogs','other_expense') then raise exception 'Vendor refund must credit an expense category'; end if;
  if bank.direction='in' and p->>'treatment'='vendor_refund' and category_type in ('expense','cogs','other_expense') then
   lines:=jsonb_build_array(prographics_accounting.entry(financial,bank.amount_cents,0),prographics_accounting.entry(category_id,0,bank.amount_cents));
  elsif bank.direction='out' and category_type in ('expense','cogs','other_expense') then lines:=jsonb_build_array(prographics_accounting.entry(category_id,bank.amount_cents,0),prographics_accounting.entry(financial,0,bank.amount_cents));
  elsif bank.direction='in' and category_type in ('income','other_income') then lines:=jsonb_build_array(prographics_accounting.entry(financial,bank.amount_cents,0),prographics_accounting.entry(category_id,0,bank.amount_cents));
  else raise exception 'Use the invoice payment, transfer or refund workflow; category treatment unresolved'; end if;
  -- Post the preserved source only after explicit Add new, never on sync/match.
  jid:=prographics_accounting.post(b,jsonb_build_object('type','bank_entry','source_id',bank.id,'key','bank_entry:'||bank.id::text,'date',bank.entry_date,'memo',bank.description,'review',p),lines);
  insert into prographics_accounting.source_links values(b,jid,'ledger_entries',bank.id,md5(to_jsonb(bank)::text));
  insert into prographics_accounting.bank_decisions values(bank.id,b,'added',p,to_jsonb(bank),p->>'category',auth.uid(),now());
 end if;
 insert into prographics_accounting.audit(book_id,action,actor,detail) values(b,'bank_'||operation,auth.uid(),p||jsonb_build_object('journal_id',jid));
 return jsonb_build_object('bank_id',bank.id,'kind',case when operation='match' then 'matched' else 'added' end,'journal_id',jid);
end $function$;
