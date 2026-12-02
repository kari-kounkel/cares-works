import fs from 'node:fs';
const dir='.prographics-release/citi-email-20261202',r=JSON.parse(fs.readFileSync(dir+'/canonical.private.json'));
const values=r.files.map(f=>`('${f.id}'::uuid,'${f.account}'::uuid,'${f.old_sha256}','${f.sha256}')`).join(',\n');
const sql=`lock table public.pg_bank_statements in access exclusive mode;
create temporary table citi_fingerprint_fix(id uuid,account uuid,old_hash text,new_hash text) on commit drop;
insert into citi_fingerprint_fix values ${values};
do $guard$ begin
if (select count(*) from public.pg_bank_statements s join citi_fingerprint_fix f on f.id=s.id and f.account=s.account_id and s.sha256 in(f.old_hash,f.new_hash) where s.org_id='51c83c73-b406-4cfa-9626-b600b3c30236')<>7 then raise exception 'Citi document identity changed'; end if;
if exists(select 1 from citi_fingerprint_fix f where not exists(select 1 from storage.objects o where o.bucket_id='org-docs' and o.name='51c83c73-b406-4cfa-9626-b600b3c30236/statements/bank/'||f.account||'/'||f.new_hash||'.pdf')) then raise exception 'Canonical original missing'; end if;
end $guard$;
create temporary table citi_fingerprint_before on commit drop as select id,to_jsonb(s)-'sha256'-'object_path' protected from public.pg_bank_statements s;
alter table public.pg_bank_statements disable trigger immutable_pg_statements;
update public.pg_bank_statements s set sha256=f.new_hash,object_path='51c83c73-b406-4cfa-9626-b600b3c30236/statements/bank/'||f.account||'/'||f.new_hash||'.pdf' from citi_fingerprint_fix f where s.id=f.id and s.account_id=f.account and s.sha256=f.old_hash;
alter table public.pg_bank_statements enable trigger immutable_pg_statements;
do $guard$ begin
if exists(select 1 from citi_fingerprint_before b full join public.pg_bank_statements s on s.id=b.id where b.id is null or s.id is null or b.protected is distinct from to_jsonb(s)-'sha256'-'object_path') then raise exception 'Unrelated statement evidence changed'; end if;
if exists(select 1 from citi_fingerprint_fix f join public.pg_bank_statements s on s.id=f.id where s.sha256<>f.new_hash) then raise exception 'Fingerprint correction failed'; end if;
end $guard$;`;
fs.writeFileSync(dir+'/correct-original-fingerprints.sql',sql);console.log('Prepared exact seven-document metadata correction; no financial tables or reconciliation updates.');
