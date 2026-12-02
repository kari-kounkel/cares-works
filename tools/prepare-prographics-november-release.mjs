import fs from 'node:fs';
const dir='.prographics-release/november-reconciliation-20261202',old='.prographics-release/restore-invoice-email-20261117';
let s=fs.readFileSync(old+'/release.mjs','utf8').replaceAll('restore-invoice-email-20261117','november-reconciliation-20261202').replaceAll('dpl_HCDdRxwTK64DsXr4ujPuAbzABV59','dpl_6znai5L3pzH2reFyGpb4qunUEfgS');
fs.writeFileSync(dir+'/release.mjs',s);
s=fs.readFileSync(old+'/hosted-gate.mjs','utf8').replaceAll('restore-invoice-email-20261117','november-reconciliation-20261202');
const start=s.indexOf(" await page.getByTitle('Invoices'");
if(start<0)throw Error('Browser test anchor changed');
s=s.slice(0,start)+`
 await page.getByTitle('Notebook',{exact:true}).click();
 await page.getByTitle('Show only one account',{exact:true}).selectOption({label:'CorTrust Checking'});
 await page.getByRole('button',{name:/^Reconcile/}).first().click();
 const dialog=page.getByRole('dialog',{name:'Bank reconciliation'});
 await dialog.locator('input[type=date]').first().fill('2026-11-30');
 const mobile=dialog.locator('[data-reconciliation-entry="05b35577-9d02-47b3-90d6-584fec94d5e6"]');
 await mobile.waitFor();assert.match(await mobile.innerText(),/Phone/);
 assert.equal(await dialog.locator('[data-reconciliation-entry="5674daed-6127-40dc-974a-cd2f3224eed7"]').count(),0);
 assert.equal(await dialog.locator('[data-reconciliation-entry="34a57153-b4ae-4a9d-b7fd-61be80f58949"]').count(),0);
 await dialog.locator('[data-reconciliation-entry="2d9c85f0-df2e-4491-84a6-01c151fac466"]').waitFor();
 await dialog.locator('[data-reconciliation-entry="38d4e3d3-8148-45e4-9890-685f31aebff6"]').waitFor();
 for(const [original,source] of [['42be6fd2-b9d1-4b6e-b276-f78ad73c7459','9f1f739c-8b7d-4be6-b947-1a3b3ed3e489'],['5cc26d6d-95b2-4bfa-902f-ab05f35eaa6f','65ee0049-9e81-4b5d-88f0-b98bfca7c9e6'],['c2cd456e-6668-42ce-ac35-44fc9b4f4bf3','72666930-0a73-4158-ae8f-75d11d745144']]){
  await dialog.locator('[data-reconciliation-entry="'+original+'"]').waitFor();assert.equal(await dialog.locator('[data-reconciliation-entry="'+source+'"]').count(),0);
 }
 await dialog.locator('[data-reconciliation-entry="c64eb5ba-1e51-4c1b-aec8-8644695a9971"]').getByText('Advertising · Notebook',{exact:true}).waitFor();
 const box=mobile.getByRole('checkbox');await box.check();assert(await box.isChecked());await box.uncheck();
 await dialog.locator('summary').filter({hasText:'Upload statement'}).click();
 await dialog.getByText('Click I Agree, then OK on the enrollment confirmation.',{exact:true}).waitFor();
 await dialog.getByText('Select the most recent CorTrust statement download and click Open.',{exact:true}).waitFor();
 await page.screenshot({path:output+'-november.png',fullPage:true});
 await dialog.getByRole('button',{name:'Close',exact:true}).click();
 await page.reload();await page.getByRole('status').filter({hasText:/Data loaded .* invoice\\/order records/}).waitFor({timeout:60000});
 assert.deepEqual(blocked,[]);
 console.log('PASS actual Betty role: November rows selectable once, removed copies excluded, Phone category retained, three book/feed duplicates linked, upload instructions visible, refresh succeeds; zero business writes.');
 }finally{await context.close();await browser.close()}
}
`;
fs.writeFileSync(dir+'/hosted-gate.mjs',s);
console.log('Prepared canonical release wrapper and read-only Betty browser gate.');
