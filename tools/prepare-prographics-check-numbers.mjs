import fs from 'node:fs';import path from 'node:path';import {sourceFiles} from './deployment-guards.mjs';
const base='.prographics-release/guarded-fd2fa089-192f-428d-ab72-bef2878daf46',dir='.prographics-release/check-numbers-20261202',root=dir+'/source';
if(JSON.parse(fs.readFileSync(base+'/release-report.json')).phase!=='production-accepted')throw Error('Unaccepted base');
for(const f of sourceFiles(base)){const dest=path.join(root,f.file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,f.bytes)}
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Changed anchor '+a.slice(0,70));return s.replace(a,b)};
fs.copyFileSync('src/lib/prographicsCheckLabel.js',root+'/src/lib/prographicsCheckLabel.js');
let file=root+'/src/pages/LedgerWorkspace.jsx',s=fs.readFileSync(file,'utf8');
s="import {reconciliationCheckLabel} from '../lib/prographicsCheckLabel';\n"+s;
s=replace(s,"aria-label={'Check statement line: '+e.description}","aria-label={'Check statement line: '+(pgRehab?reconciliationCheckLabel(e):e.description)}");
s=replace(s,'{e.description}{e.statement_feed_category&&','{pgRehab?reconciliationCheckLabel(e):e.description}{e.statement_feed_category&&');
s=replace(s,'const buildProgress = pgRehab ? [','const buildProgress = pgRehab ? [{label:"Check identification",items:[["Reconciliation and leftover review show saved check numbers beside payees","done"]]},');
fs.writeFileSync(file,s);
file=root+'/src/components/ProGraphicsReconciliationCleanup.jsx';s=fs.readFileSync(file,'utf8');s="import {reconciliationCheckLabel} from '../lib/prographicsCheckLabel';\n"+s;s=replace(s,'{r.entry_date} · {r.description}','{r.entry_date} · {reconciliationCheckLabel(r)}');fs.writeFileSync(file,s);
let release=fs.readFileSync('.prographics-release/reconciliation-reset-20261202/release.mjs','utf8').replaceAll('reconciliation-reset-20261202','check-numbers-20261202').replaceAll('dpl_GS9WMC2DSxj2eEXdmYkw3PdtWRFG','dpl_Xq5AwVN1dejeuEnypsKa8eg9FnW2');fs.writeFileSync(dir+'/release.mjs',release);
let gate=fs.readFileSync('.prographics-release/restore-invoice-email-20261117/hosted-gate.mjs','utf8').replaceAll('restore-invoice-email-20261117','check-numbers-20261202').replace("['ledger_next_number','mmp_public_catalog']","['ledger_next_number','mmp_public_catalog','prographics_statement_working_sets']");
const start=gate.indexOf(" await page.getByTitle('Invoices'");if(start<0)throw Error('Gate changed');
gate=gate.slice(0,start)+`
 await page.getByTitle('Notebook',{exact:true}).click();await page.getByTitle('Show only one account',{exact:true}).selectOption({label:'CorTrust Checking'});
 await page.getByRole('button',{name:/^Reconcile/}).first().click();const dialog=page.getByRole('dialog',{name:'Bank reconciliation'});await dialog.locator('input[type=date]').first().fill('2026-12-31');
 const row=dialog.locator('[data-reconciliation-entry="4620a86f-5eec-4e40-bc78-49e54be7941e"]');await row.getByText('Check #12218 · Speed Pro',{exact:true}).waitFor();assert.equal(await row.getByRole('checkbox').isChecked(),false);
 await row.getByRole('checkbox',{name:'Check statement line: Check #12218 · Speed Pro'}).waitFor();await page.screenshot({path:output+'-check-number-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});await row.getByText('Check #12218 · Speed Pro',{exact:true}).waitFor();await page.screenshot({path:output+'-check-number-mobile.png',fullPage:true});
 assert.deepEqual(blocked,[]);console.log('PASS live actual Betty role: outstanding Speed Pro check12218 number and payee visible on desktop/mobile, checkbox remains unchecked; zero business writes.');
 }finally{await context.close();await browser.close()}
}
`;
fs.writeFileSync(dir+'/hosted-gate.mjs',gate);console.log('Prepared check-number display only on accepted source.');
