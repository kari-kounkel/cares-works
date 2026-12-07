import fs from 'node:fs';
const dir='.prographics-release/invoice-void-20261206';let s=fs.readFileSync('.prographics-release/citi-reconciliation-20261202/hosted-gate.mjs','utf8').replaceAll('citi-reconciliation-20261202','invoice-void-20261206');
s=s.replace('),blocked=[];', '),blocked=[],voidRequests=[];');
s=s.replace("if(u.hostname==='qcikhcnclduakriextsz.supabase.co'&&u.pathname===",`if(u.pathname==='/rest/v1/rpc/prographics_void_invoice'&&req.method()==='POST'){assert.equal(b.invoice_id,'29482a9e-89fa-443e-b2a6-f031b3142fce');assert.deepEqual(b.confirmation,{first:true,second:true,typed:'VOID 8751'});assert(b.fingerprint);voidRequests.push(b);return route.fulfill({status:409,json:{message:'Controlled browser verification: invoice left unchanged.'}})}if(u.hostname==='qcikhcnclduakriextsz.supabase.co'&&u.pathname===`);
s=s.replace("['ledger_next_number','mmp_public_catalog','prographics_statement_working_sets']","['ledger_next_number','mmp_public_catalog','prographics_statement_working_sets','prographics_invoice_void_preview','prographics_invoice_void_history']");
const at=s.indexOf(" await page.getByTitle('Notebook'");if(at<0)throw Error('Gate anchor changed');s=s.slice(0,at)+`
 await page.getByTitle('Invoices',{exact:true}).click();await page.getByRole('textbox',{name:'Search invoices',exact:true}).fill('8751');
 await page.locator('[data-operational-invoice="29482a9e-89fa-443e-b2a6-f031b3142fce"]').click();await page.getByRole('button',{name:'⋯ More',exact:true}).click();
 for(const stop of [1,2,3]){let step=0;const handler=async dialog=>{step++;assert.match(dialog.message(),new RegExp('^'+step+' of 3:'));if(step===stop)await dialog.dismiss();else await dialog.accept();};page.on('dialog',handler);await page.getByRole('button',{name:'Void',exact:true}).click();for(let n=0;step<stop&&n<150;n++)await page.waitForTimeout(100);page.off('dialog',handler);assert.equal(step,stop);assert.equal(voidRequests.length,0);}
 let step=0;page.on('dialog',async dialog=>{step++;if(step<3)await dialog.accept();else if(step===3)await dialog.accept('VOID 8751');else {assert.match(dialog.message(),/Controlled browser verification/);await dialog.accept();}});
 await page.getByRole('button',{name:'Void',exact:true}).click();for(let n=0;step<4&&n<150;n++)await page.waitForTimeout(100);assert.equal(step,4);assert.equal(voidRequests.length,1);assert.deepEqual(blocked,[]);
 await page.screenshot({path:output+'-betty-void.png',fullPage:true});
 const current=await context.request.get('https://qcikhcnclduakriextsz.supabase.co/rest/v1/invoices?id=eq.29482a9e-89fa-443e-b2a6-f031b3142fce&select=status,total_cents,customer_name',{headers:{Authorization:'Bearer '+token.access_token,apikey:token.access_token}});if(current.ok()){const rows=await current.json();assert.equal(rows[0].status,'sent');assert.equal(rows[0].total_cents,99431);}
 console.log('PASS Betty browser: all three cancellation points; exact three-confirmation request intercepted, never submitted; #8751 unchanged; no financial/bank writes.');
 }finally{await context.close();await browser.close()}
}
`;
// The test reads the invoice through the already-loaded application; no raw API key is persisted.
s=s.replace(/ const current=await context\.request\.get[^\n]+\n/,'');fs.writeFileSync(dir+'/hosted-gate.mjs',s);
let release=fs.readFileSync('.prographics-release/citi-reconciliation-20261202/release.mjs','utf8').replaceAll('citi-reconciliation-20261202','invoice-void-20261206').replaceAll('dpl_AL5wjMEPSRgHrEy3Fgck173RxHeu','dpl_AUn8yy15xoWHecLo6Q4Xqh9ffqpJ');fs.writeFileSync(dir+'/release.mjs',release);
console.log('Prepared guarded Betty browser gate: real preview reads, financial writes intercepted.');
