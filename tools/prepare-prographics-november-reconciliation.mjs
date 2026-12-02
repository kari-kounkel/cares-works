import fs from 'node:fs';
import path from 'node:path';
import {sourceFiles} from './deployment-guards.mjs';
const base='.prographics-release/guarded-bfea4065-4b94-4b9b-af22-a11ff18dd71c';
const dir='.prographics-release/november-reconciliation-20261202',root=dir+'/source';
fs.mkdirSync(root,{recursive:true});
for(const f of sourceFiles(base)){const target=path.join(root,f.file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,f.bytes);}
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Changed source anchor: '+a.slice(0,80));return s.replace(a,b)};
let file=root+'/src/lib/prographicsReconciliationImports.js',s=fs.readFileSync(file,'utf8');
s=replace(s,'accountId) {','accountId, reviewState={}, closedThrough=null) {');
s=replace(s,'  const possibleBookMatches=new Set(books.map(row=>JSON.stringify([row.direction,Number(row.amount_cents)])));',`  // Only an explicit source association proves a book match. Amount or date alone does not.
  const linked=new Set([...(reviewState.decisions||[]).filter(d=>d.kind==='matched').map(d=>d.bank_id),...(reviewState.visibility?.source_relationships||[]).map(r=>r.source_id)]);
  const removed=new Set((reviewState.providerChanges||[]).filter(e=>e.kind==='removed').map(e=>e.source_hash));
  const dismissed=new Set(reviewState.visibility?.dismissed||[]);`);
s=replace(s,'  const groups=new Map();',`  const vendor=s=>String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\\s+/).filter(w=>w&&!['inc','llc','co','the'].includes(w)).sort().join(' ');
  const categoryFor=row=>{
    if(categories.has(row.id))return categories.get(row.id);
    if(row.category)return row.category;
    const replacements=imports.filter(r=>!removed.has(r.source_hash)&&r.account_id===row.account_id&&r.direction===row.direction&&Number(r.amount_cents)===Number(row.amount_cents)&&vendor(r.description)===vendor(row.description)&&Math.abs(Date.parse(r.entry_date)-Date.parse(row.entry_date))<=7*86400000);
    if(replacements.length!==1)return null;
    const previous=imports.filter(r=>removed.has(r.source_hash)&&r.account_id===row.account_id&&r.direction===row.direction&&Number(r.amount_cents)===Number(row.amount_cents)&&vendor(r.description)===vendor(row.description)&&Math.abs(Date.parse(r.entry_date)-Date.parse(row.entry_date))<=7*86400000);
    const values=[...new Set(previous.map(r=>categories.has(r.id)?categories.get(r.id):r.category).filter(Boolean))];
    return values.length===1?values[0]:null;
  };
  const groups=new Map();`);
s=replace(s,'    if(bookIds.has(row.id)) continue;',`    if(bookIds.has(row.id)||linked.has(row.id)||dismissed.has(row.id)||removed.has(row.source_hash)) continue;
    // A locked period's unresolved feed evidence stays available for review, never silently carried into a later statement.
    if(closedThrough&&row.entry_date<=closedThrough){review.push(row);continue;}`);
s=replace(s,'    const bookMatch=possibleBookMatches.has(JSON.stringify([original.direction,Number(original.amount_cents)]));','    const bookMatch=linked.has(original.id);');
// Saved classifications are optional for bank clearing. A missing GL mapping must not prevent checking a statement line.
s=replace(s,"    if(choice&&!conflict&&!bookMatch&&(rows.length===1||exactCorTrustOverlap)) {\n      ready.push({...choice,statement_feed_category:categories.get(choice.id)});", "    if(!conflict&&!bookMatch&&rows.length===1) {\n      const selected=choice||original;\n      ready.push({...selected,statement_feed_category:categories.get(selected.id)||selected.category||'Category not assigned'});");
s=replace(s,"categories.get(selected.id)||selected.category||'Category not assigned'","categoryFor(selected)||'Category not assigned'");
fs.writeFileSync(file,s);
file=root+'/src/pages/LedgerWorkspace.jsx';s=fs.readFileSync(file,'utf8');
s=replace(s,'          const pendingImports=originalImports.filter',`          const precedingStatement=reconHist.filter(r=>r.account_id===acctId&&(!reconDate||r.statement_ending_date<reconDate)).sort((a,b)=>b.statement_ending_date.localeCompare(a.statement_ending_date))[0]||null;
          const pendingImports=originalImports.filter`);
s=replace(s,'reconciliationImports(pendingImports,books,classifications,acctId)','reconciliationImports(pendingImports,books,classifications,acctId,review,precedingStatement?.statement_ending_date)');
s=replace(s,'          const beginning = opening + reconciledSum;','          const beginning = precedingStatement ? Number(precedingStatement.statement_ending_balance_cents) : opening + reconciledSum;');
s=replace(s,"When the difference hits <b>$0.00</b>, you're reconciled.","When the difference hits <b>$0.00</b>, review the selections and click <b>Reconcile &amp; lock</b> to save. Checking a box alone does not reconcile it.");
const label='<label style={{ ...btnPaper(N.green), cursor: reconStmtBusy ? "default" : "pointer", opacity: reconStmtBusy ? 0.6 : 1 }}>';
s=replace(s,label,'<details style={{maxWidth:480}}><summary style={btnPaper(N.green)}>📎 Upload statement</summary><div style={{padding:12,border:"1px solid "+N.rule,borderRadius:8}}><b>CorTrust statement download</b><ol><li>Log in to CorTrust.</li><li>Click Electronic Statements.</li><li>Click I Agree, then OK on the enrollment confirmation.</li><li>Click Filter, then Download. Keep the default Downloads folder.</li></ol><b>Upload into ProGraphics</b><ol><li>Click Choose statement below.</li><li>Click Downloads on the left of the file window.</li><li>Select the most recent CorTrust statement download and click Open.</li></ol>'+label);
s=replace(s,'{reconStmtBusy ? "Uploading…" : "📎 Upload statement"}','{reconStmtBusy ? "Uploading…" : "Choose statement"}');
s=replace(s,'attachReconStatement(f); }} style={{ display: "none" }} /></label>}','attachReconStatement(f); }} style={{ display: "none" }} /></label></div></details>}');
s=replace(s,'<div key={e.id} onClick={() => toggle(e.id)}','<div key={e.id} data-reconciliation-entry={e.id} onClick={() => toggle(e.id)}');
s=replace(s,'  const buildProgress = pgRehab ? [','  const buildProgress = pgRehab ? [{label:"December 2 reconciliation correction",items:[["Provider-removed imports excluded; existing categories and locked statements preserved","done"],["CorTrust download/upload instructions available beside statement upload","done"],["October $456.37 suspense difference remains under investigation","wip"]]},');
fs.writeFileSync(file,s);
fs.writeFileSync(dir+'/manifest.json',JSON.stringify({base:'dpl_5Neh6s6aBKPoo4EWz8iofgWwcbPa',source:root,changedFiles:['src/lib/prographicsReconciliationImports.js','src/pages/LedgerWorkspace.jsx'],databaseChanges:false,bankConnectionChanges:false},null,2));
console.log('Prepared reconciliation-only overlay; no production changes.');
