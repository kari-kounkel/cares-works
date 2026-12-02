import fs from 'node:fs';
const dir='.prographics-release/reconciliation-reset-20261202',old='.prographics-release/restore-invoice-email-20261117';
let s=fs.readFileSync(old+'/release.mjs','utf8').replaceAll('restore-invoice-email-20261117','reconciliation-reset-20261202').replaceAll('dpl_HCDdRxwTK64DsXr4ujPuAbzABV59','dpl_GS9WMC2DSxj2eEXdmYkw3PdtWRFG');fs.writeFileSync(dir+'/release.mjs',s);
s=fs.readFileSync(old+'/hosted-gate.mjs','utf8').replaceAll('restore-invoice-email-20261117','reconciliation-reset-20261202');
s=s.replace("['ledger_next_number','mmp_public_catalog']","['ledger_next_number','mmp_public_catalog','prographics_statement_working_sets']");
s=s.replace('),blocked=[];',"),blocked=[];let simulated=false,removed=false;");
s=s.replace("if(u.hostname.endsWith('.google-analytics.com'))",`if(u.pathname.endsWith('/rpc/prographics_finish_reconciliation')&&simulated){assert.equal(b.p.entry_ids.length,13);return route.fulfill({status:200,json:{reconciliation_id:b.p.id,entry_count:13,retry:false}});}
if(u.pathname.endsWith('/rpc/prographics_remove_unreconciled')&&simulated){assert.deepEqual(b.entry_ids,['796596d8-9ceb-471b-98fd-71469e9af170']);removed=true;return route.fulfill({status:200,json:{removed_ids:b.entry_ids}});}
if(u.pathname.endsWith('/rpc/prographics_bank_visibility')&&removed&&b?.operation==='list'){const response=await route.fetch(),data=await response.json();data.dismissed=[...data.dismissed,'796596d8-9ceb-471b-98fd-71469e9af170'];return route.fulfill({response,json:data});}
if(u.hostname.endsWith('.google-analytics.com'))`);
const start=s.indexOf(" await page.getByTitle('Invoices'");if(start<0)throw Error('Browser anchor changed');
s=s.slice(0,start)+`
 await page.getByTitle('Notebook',{exact:true}).click();
 const account=page.getByTitle('Show only one account',{exact:true});await account.selectOption({label:'CorTrust Checking'});
 await page.getByRole('button',{name:/^Reconcile/}).first().click();
 let dialog=page.getByRole('dialog',{name:'Bank reconciliation'});await dialog.locator('input[type=date]').first().fill('2026-10-12');
 await dialog.locator('input[inputmode=decimal]').first().fill('10760.70');
 const expected=['1ff5e335-42c9-4cb2-9dae-541dcda59503','e20670a7-63ff-4c59-99aa-61025acc1e07','796596d8-9ceb-471b-98fd-71469e9af170','a3dd3943-24f9-47ef-89a5-42668518448d','e2425668-3cd3-45da-9151-36552d0f2fce','48681b40-df71-4e65-bac4-804f6fa667e1','620b983c-3320-430b-9f92-e7b1b23d9336','0ff11f37-2346-42a2-a914-a4a76c8b89ff','1a0a4ea9-470c-4f09-9855-1133742aafdb','6b4fcf40-d177-4d52-a619-843372fcac5a','c9433ac0-e56b-45f6-bebc-f8b585bd7818','8a81c80d-4cc9-43ea-9e1c-d38208ad8da1','eda0d487-f463-4a7e-b922-19bc176d4e26','4ee0f280-5a59-4a23-a20c-ab07c984c1a1'];
 const displayed=await dialog.locator('[data-reconciliation-entry]').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-reconciliation-entry')));assert.deepEqual(displayed.sort(),expected.sort());
 assert.equal(await dialog.getByText(/Already imported|Overlapping CorTrust|Dismissed duplicates/).count(),0);
 await dialog.getByRole('button',{name:'✓ Check all 14',exact:true}).click();await dialog.getByRole('button',{name:'Reconcile 14 & lock',exact:true}).waitFor();
 await page.screenshot({path:output+'-october12-balanced.png',fullPage:true});
 // Synthetic browser save/removal only. Real source and reconciliation writes are never sent.
 await dialog.locator('[data-reconciliation-entry="796596d8-9ceb-471b-98fd-71469e9af170"]').getByRole('checkbox').uncheck();
 await dialog.locator('input[inputmode=decimal]').first().fill('10768.69');simulated=true;
 await dialog.getByRole('button',{name:'Reconcile 13 & lock',exact:true}).click();
 const cleanup=page.getByRole('dialog',{name:'Review outstanding transactions'});await cleanup.waitFor();
 assert(await cleanup.getByRole('button',{name:'Delete selected duplicates'}).isDisabled());
 await cleanup.locator('label').filter({hasText:'Clv Clipping Magi Clipping'}).getByRole('checkbox').check();
 page.once('dialog',d=>d.accept());await cleanup.getByRole('button',{name:'Delete selected duplicates'}).click();await cleanup.waitFor({state:'hidden'});assert(removed);
 await page.reload();await page.getByRole('status').filter({hasText:/Data loaded .* invoice\\/order records/}).waitFor({timeout:60000});
 await page.getByTitle('Notebook',{exact:true}).click();
 await page.getByRole('button',{name:'Statements & reconciliations',exact:true}).click();
 await page.getByText('Bank reconciliations',{exact:true}).waitFor();assert.equal(await page.getByText('Official bank statements',{exact:true}).count(),0);assert(await page.locator('label').filter({hasText:'Attach PDF'}).count()>0);
 await page.screenshot({path:output+'-statements-restored.png',fullPage:true});
 await page.getByRole('button',{name:'Notebook',exact:true}).last().click();
 const names=await page.getByTitle('Show only one account',{exact:true}).locator('option').allTextContents();
 for(const name of names.filter(n=>/CorTrust|US Bank|Citi Card/.test(n))){
  await page.getByTitle('Show only one account',{exact:true}).selectOption({label:name});await page.getByRole('button',{name:/^Reconcile/}).first().click();
  dialog=page.getByRole('dialog',{name:'Bank reconciliation'});await dialog.locator('input[type=date]').first().fill('2026-10-30');assert.equal(await dialog.getByText(/Already imported|Overlapping CorTrust/).count(),0);await dialog.getByRole('button',{name:'Close',exact:true}).click();
 }
 assert.deepEqual(blocked,[]);console.log('PASS actual Betty role: exact14 October12 rows balance to10760.70; no review clutter; familiar statements/AttachPDF; all bank/card accounts open. Synthetic leftover save/delete only; zero real financial writes.');
 }finally{await context.close();await browser.close()}
}
`;
fs.writeFileSync(dir+'/hosted-gate.mjs',s);console.log('Prepared exact-statement and all-account browser acceptance.');
