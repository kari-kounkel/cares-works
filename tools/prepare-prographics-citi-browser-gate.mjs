import fs from 'node:fs';
const root='.prographics-release/citi-reconciliation-20261202';let s=fs.readFileSync('.prographics-release/check-numbers-20261202/hosted-gate.mjs','utf8').replaceAll('check-numbers-20261202','citi-reconciliation-20261202');
const start=s.indexOf(" await page.getByTitle('Notebook'");if(start<0)throw Error('Browser gate changed');
s=s.slice(0,start)+`
 await page.getByTitle('Notebook',{exact:true}).click();
 for(const name of ['Citi Card 0058 (formerly 8983)','Citi Card 0382','Citi Card 4360']){
  await page.getByTitle('Show only one account',{exact:true}).selectOption({label:name});await page.getByRole('button',{name:/^Reconcile/}).first().click();
  const dialog=page.getByRole('dialog',{name:'Bank reconciliation'});await dialog.locator('input[type=date]').first().fill('2026-11-30');
  const ids=await dialog.locator('[data-reconciliation-entry]').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-reconciliation-entry')));assert.equal(new Set(ids).size,ids.length);assert(ids.length>0);
  if(name.includes('0058')){
   const original=dialog.locator('[data-reconciliation-entry="3c2139d8-7436-4bce-a589-77fb1880de39"]');await original.getByText('Phone · Notebook',{exact:true}).waitFor();assert.equal(await dialog.locator('[data-reconciliation-entry="90a248ee-c1e0-4cea-8830-ca131b343e95"]').count(),0);
   for(const id of ['7b74639e-33f5-43a7-ab32-6e358cf937a9','a1a2f6ea-01bc-43aa-a129-45ee559289f8'])await dialog.locator('[data-reconciliation-entry="'+id+'"]').waitFor();
  }
  if(name==='Citi Card 0382')await dialog.locator('[data-reconciliation-entry="4045396e-9d7f-41a8-bd9e-32682fc946e9"]').getByText('Accounting · Notebook',{exact:true}).waitFor();
  await dialog.locator('summary').filter({hasText:'Upload statement'}).click();const help=dialog.locator('[data-bank-pdf-instructions]');
  const steps=await help.locator('li').allTextContents();assert(steps.findIndex(t=>t.includes('card/account'))<steps.findIndex(t=>t==='Click View Statements.'));assert(steps.some(t=>t.includes('View All Statements')));assert(steps.some(t=>t.includes('Downloads')));
  assert(await help.getByText('Citi statement download',{exact:true}).isVisible());await page.screenshot({path:output+'-'+name.split(' ').at(-1)+'-instructions.png',fullPage:true});
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
 }
 await page.getByRole('button',{name:'Statements & reconciliations',exact:true}).click();
 const saved=page.getByRole('region',{name:'Uploaded Citi statements'});await saved.first().waitFor();assert.equal(await saved.getByRole('button',{name:'Open PDF',exact:true}).count(),7);
 const popupPromise=page.waitForEvent('popup');await saved.getByRole('button',{name:'Open PDF',exact:true}).first().click();const pdf=await popupPromise;await pdf.waitForURL(/storage\\/v1\\/object\\/sign/);const original=await context.request.get(pdf.url());assert(original.ok());assert.equal((await original.body()).subarray(0,5).toString(),'%PDF-');await pdf.close();
 const header=page.getByRole('button',{name:'PDF instructions',exact:true}).locator('..').locator('..').filter({hasText:'Citi Card 0058'});await header.getByRole('button',{name:'PDF instructions',exact:true}).click();
 const helpDialog=page.getByRole('dialog',{name:'Statement download instructions'});await helpDialog.getByText('Citi statement download',{exact:true}).waitFor();await helpDialog.getByText('Close these instructions and use Attach PDF beside the saved statement date.',{exact:true}).waitFor();await helpDialog.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Notebook',exact:true}).last().click();await page.getByTitle('Show only one account',{exact:true}).selectOption({label:'CorTrust Checking'});await page.getByRole('button',{name:/^Reconcile/}).first().click();
 const cortrust=page.getByRole('dialog',{name:'Bank reconciliation'});await cortrust.locator('summary').filter({hasText:'Upload statement'}).click();const corSteps=await cortrust.locator('[data-bank-pdf-instructions] li').allTextContents();assert(corSteps.findIndex(t=>t.includes('bank account'))<corSteps.findIndex(t=>t==='Click Electronic Statements.'));assert.deepEqual(blocked,[]);
 console.log('PASS actual Betty: all3 Citi checklists show unique source IDs/saved categories; original Nova Phone once, copy excluded, dispute charge/credit distinct; Citi/CorTrust account-before-statements instructions and past-PDF help; zero business writes. Statement-to-PDF acceptance awaits missing originals.');
 }finally{await context.close();await browser.close()}
}
`;
fs.writeFileSync(root+'/hosted-gate.mjs',s);console.log('Prepared Citi read-only browser gate.');
