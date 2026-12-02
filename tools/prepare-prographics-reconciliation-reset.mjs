import fs from 'node:fs';import path from 'node:path';import {sourceFiles} from './deployment-guards.mjs';
const base='.prographics-release/guarded-dd5a1d6b-6199-4b1b-8978-c86c95bd5d69',dir='.prographics-release/reconciliation-reset-20261202',root=dir+'/source';
if(JSON.parse(fs.readFileSync(base+'/release-report.json')).phase!=='production-accepted')throw Error('Unaccepted baseline');
for(const f of sourceFiles(base)){const out=path.join(root,f.file);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,f.bytes)}
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Changed anchor '+a.slice(0,70));return s.replace(a,b)};
fs.copyFileSync('src/components/ProGraphicsReconciliationCleanup.jsx',root+'/src/components/ProGraphicsReconciliationCleanup.jsx');
let bankFile=root+'/src/lib/prographicsBankMatching.js',bankSource=fs.readFileSync(bankFile,'utf8');
bankSource=replace(bankSource,"if(!data)throw new Error('Save was not confirmed');return data;}","if(!data)throw new Error('Save was not confirmed');if(operation==='list'){const plan=await client.rpc('prographics_statement_working_sets',{book});if(plan.error)throw plan.error;return {...data,statement_working_sets:plan.data||[]};}return data;}");
fs.writeFileSync(bankFile,bankSource);
let file=root+'/src/lib/prographicsReconciliationImports.js',s=fs.readFileSync(file,'utf8');
const start=s.indexOf('    const coded=rows.filter('),end=s.indexOf('\n  }\n  return',start);
if(start<0||end<0)throw Error('Import helper anchor changed');
s=s.slice(0,start)+`    // Distinct active bank identifiers remain individually checkable. Only recorded
    // provider removals, dismissals and explicit source associations suppress a row.
    for(const selected of rows.filter(row=>!isClearedEntry(row)))ready.push({...selected,statement_feed_category:categoryFor(selected)||'Category not assigned'});`+s.slice(end);
s=replace(s,'    if (rows.some(isClearedEntry)) continue;','');fs.writeFileSync(file,s);
file=root+'/src/pages/LedgerWorkspace.jsx';s=fs.readFileSync(file,'utf8');
s="import ProGraphicsReconciliationCleanup from '../components/ProGraphicsReconciliationCleanup';\n"+s;
s=replace(s,"  const [bankTab,setBankTab]=useState('activity');","  const [bankTab,setBankTab]=useState('activity');\n  const [reconCleanup,setReconCleanup]=useState(null);");
s=replace(s,"      setReconOpen(false);setReconChecked({});setReconAdd(blankReconAdd);", "      if(rec.leftovers?.length)setReconCleanup(rec.leftovers);\n      setReconOpen(false);setReconChecked({});setReconAdd(blankReconAdd);");
s=replace(s,"const feedChecklist = pgRehab && (acctId==='46091f16-b1f8-431a-8175-c730970a315c' || /^US Bank Card 1344$/i.test(rawA?.name||''));","const feedChecklist = pgRehab;");
s=replace(s,'          const all=[...books,...accepted,...importView.ready];',`          const statementPlan=(review.visibility?.statement_working_sets||[]).find(p=>p.account_id===acctId&&p.statement_date===reconDate);
          const all=statementPlan ? statementPlan.rows.map(p=>{const r=(entity.bankSourceEntries||[]).find(row=>row.id===p.id);return r?{...r,statement_feed_category:classifications.find(c=>c.entry_id===r.id)?.category||r.category||'Category not assigned'}:null;}).filter(Boolean) : [...books,...accepted,...importView.ready];`);
const begin=s.indexOf('                {ok && (() => {\n                  const leftovers ='),finish=s.indexOf('                {(() => {\n                  const presets =',begin);
if(begin<0||finish<0)throw Error('Reconciliation review block changed');
s=s.slice(0,begin)+s.slice(finish);
s=replace(s,'{ acctId, statementDate: reconDate, beginningCents: beginning }, diff, targetSigned)','{ acctId, statementDate: reconDate, beginningCents: beginning, leftovers: [...new Map([...books,...accepted,...importView.ready].filter(row=>!isClearedEntry(row)&&(!reconDate||row.entry_date<=reconDate)&&!reconChecked[row.id]).map(row=>[row.id,row])).values()] }, diff, targetSigned)');
s=replace(s,'{body}</main>',`{body}{reconCleanup&&<ProGraphicsReconciliationCleanup client={nativeClient} book={nativeBookId} rows={reconCleanup} colors={N} buttonStyle={btnPaper} onClose={()=>setReconCleanup(null)} onRemoved={()=>{setReconCleanup(null);setReloadTick(t=>t+1)}}/>}</main>`);
const old="{pgRehab&&bankTab==='statements'?<>{!testMode&&liveOrgId?<ProGraphicsStatements client={nativeClient} org={liveOrgId} accounts={entity.rawAccounts||[]} reconciliations={reconHist} documents={entity.documents||[]} onOpenDocument={downloadDoc}/>:<p>Exit Test mode to review official bank statements. Test mode does not access or upload bank PDFs.</p>}{Reconciliations()}</>";
const revised="{pgRehab&&bankTab==='statements'?<>{Reconciliations()}{canViewSourceHistory&&!testMode&&liveOrgId&&<details style={{marginTop:20}}><summary>Additional original statement archive</summary><ProGraphicsStatements client={nativeClient} org={liveOrgId} accounts={entity.rawAccounts||[]} reconciliations={reconHist} documents={entity.documents||[]} onOpenDocument={downloadDoc}/></details>}</>";
s=replace(s,old,revised);
s=replace(s,"Every reconciliation you've locked, newest first — with the statement it tied out to. Attach a PDF/CSV where one's missing.","Saved reconciliations and their statements, grouped by account. Use Attach PDF beside a past statement date to upload its document.");
s=replace(s,'const buildProgress = pgRehab ? [','const buildProgress = pgRehab ? [{label:"Reconciliation workspace",items:[["All-account statement checklist and familiar account/document page restored","done"],["Optional duplicate cleanup after saving; cleared records protected","done"]]},');
fs.writeFileSync(file,s);console.log('Prepared scoped all-account reconciliation cleanup on accepted source.');
