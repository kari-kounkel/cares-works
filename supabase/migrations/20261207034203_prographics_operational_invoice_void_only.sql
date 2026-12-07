-- Operational corrections: no journal, line, bank-feed or reconciliation mutations.
create table prographics_accounting.operational_reviews(
 id uuid primary key default gen_random_uuid(),book_id uuid not null references prographics_accounting.books,
 org_id uuid not null references public.ledger_orgs,source_table text not null,source_id uuid not null,
 event_type text not null,original jsonb not null,accounting_context jsonb not null,
 actor uuid not null references auth.users,created_at timestamptz not null default now(),
 unique(book_id,source_table,source_id,event_type)
);
alter table prographics_accounting.operational_reviews enable row level security;
revoke all on prographics_accounting.operational_reviews from public,anon,authenticated;
create policy controller_read on prographics_accounting.operational_reviews for select to authenticated using(prographics_accounting.allowed(book_id,array['controller']));
grant select on prographics_accounting.operational_reviews to authenticated;
create trigger immutable_review before update or delete on prographics_accounting.operational_reviews for each row execute function prographics_accounting.immutable();

create function public.prographics_invoice_void_preview(book uuid,invoice_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare doc public.invoices;
begin
 perform prographics_accounting.require_role(book,array['poster','controller']);
 select i.* into strict doc from public.invoices i join prographics_accounting.books b on b.org_id=i.org_id where b.id=book and i.id=invoice_id;
 if coalesce(doc.doc_type,'invoice')<>'invoice' then raise exception 'Choose an invoice, not an order or PO';end if;
 return jsonb_build_object('id',doc.id,'invoice_number',doc.invoice_number,'customer_name',doc.customer_name,'total_cents',doc.total_cents,'status',doc.status,'fingerprint',md5(to_jsonb(doc)::text));
end $$;
revoke all on function public.prographics_invoice_void_preview(uuid,uuid) from public,anon;
grant execute on function public.prographics_invoice_void_preview(uuid,uuid) to authenticated;

create function public.prographics_void_invoice(book uuid,invoice_id uuid,fingerprint text,confirmation jsonb) returns jsonb
language plpgsql security definer set search_path='' set lock_timeout='5s' as $$
declare bk prographics_accounting.books;doc public.invoices;context jsonb;review_id uuid;
begin
 perform prographics_accounting.require_role(book,array['poster','controller']);
 select * into strict bk from prographics_accounting.books where id=book for update;
 select * into strict doc from public.invoices where id=invoice_id and org_id=bk.org_id for update;
 if coalesce(doc.doc_type,'invoice')<>'invoice' then raise exception 'Choose an invoice, not an order or PO';end if;
 if doc.status='void' then return jsonb_build_object('id',doc.id,'status','void','already_void',true);end if;
 if fingerprint is distinct from md5(to_jsonb(doc)::text) then raise exception 'Invoice changed. Reopen it and confirm the current invoice before voiding.';end if;
 if confirmation->'first' is distinct from 'true'::jsonb or confirmation->'second' is distinct from 'true'::jsonb or confirmation->>'typed' is distinct from 'VOID '||doc.invoice_number then raise exception 'All three void confirmations are required';end if;
 context=jsonb_build_object(
  'payments',(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from public.ledger_payments p where p.invoice_id=doc.id and p.org_id=bk.org_id),
  'credits',(select coalesce(jsonb_agg(to_jsonb(c)),'[]') from public.ledger_credits c where c.source_invoice_id=doc.id and c.org_id=bk.org_id),
  'entries',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from public.ledger_entries e where e.invoice_id=doc.id and e.org_id=bk.org_id),
  'journals',(select coalesce(jsonb_agg(to_jsonb(j)),'[]') from prographics_accounting.journals j where j.book_id=book and (j.source_id=doc.id or j.id in (select journal_id from prographics_accounting.source_links where book_id=book and source_table='invoices' and source_id=doc.id))),
  'accounting_changed',false,'review_status','pending');
 insert into prographics_accounting.operational_reviews(book_id,org_id,source_table,source_id,event_type,original,accounting_context,actor)
 values(book,bk.org_id,'invoices',doc.id,'invoice_voided',to_jsonb(doc),context,auth.uid()) returning id into review_id;
 insert into prographics_accounting.audit(book_id,action,actor,detail) values(book,'operational_invoice_void',auth.uid(),jsonb_build_object('invoice_id',doc.id,'before',to_jsonb(doc),'review_id',review_id,'confirmation',confirmation,'accounting_unchanged',true));
 perform prographics_accounting.permit('invoices',doc.id);
 update public.invoices set status='void',customer_name='',customer_email=null,ship_address=null,customer_po_number=null,vendor_name=null,notes=null,artwork_urls='[]',line_items='[]',subtotal_cents=0,tax_cents=0,total_cents=0,tax_status='Exempt',due_date=null where id=doc.id;
 perform prographics_accounting.clear_permits();
 insert into public.ledger_doc_events(org_id,invoice_id,event_type,detail) values(bk.org_id,doc.id,'voided','Operational invoice voided after three confirmations. Original and accounting links retained for controller review. No journal reversal or payment deletion.');
 insert into public.ledger_messages(org_id,user_id,author,body) values(bk.org_id,auth.uid(),'ProGraphics Accounting','Kari: Invoice #'||doc.invoice_number||' was voided. Its original details and accounting links are retained in Void history. Accounting review is pending; existing postings and payments were not changed.');
 return jsonb_build_object('id',doc.id,'status','void','review_id',review_id,'accounting_unchanged',true);
end $$;
revoke all on function public.prographics_void_invoice(uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.prographics_void_invoice(uuid,uuid,text,jsonb) to authenticated;

create function public.prographics_invoice_void_history(book uuid,invoice_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform prographics_accounting.require_role(book,array['controller']);
 return (select coalesce(jsonb_agg(to_jsonb(r) order by created_at desc),'[]') from prographics_accounting.operational_reviews r where r.book_id=book and r.source_table='invoices' and (invoice_id is null or r.source_id=invoice_id));
end $$;
revoke all on function public.prographics_invoice_void_history(uuid,uuid) from public,anon;
grant execute on function public.prographics_invoice_void_history(uuid,uuid) to authenticated;

