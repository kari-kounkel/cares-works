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
end $function$

