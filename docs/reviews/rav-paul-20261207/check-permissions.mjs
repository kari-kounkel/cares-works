import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
let input='';for await(const c of process.stdin)input+=c;const keys=JSON.parse(input);input='';const secret=keys.find(k=>k.name==='service_role').api_key,anon=keys.find(k=>k.name==='anon').api_key,base='https://mqnvaiijuwqmkonnhlnw.supabase.co';
const root=new URL('.',import.meta.url),report={checks:[],realRavWrites:0},users=[];let org;
async function api(route,method='GET',body,token=secret){const r=await fetch(base+route,{method,headers:{apikey:token===secret?secret:anon,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json().catch(()=>null)}}
const ok=r=>{assert.ok(r.status<300,JSON.stringify(r.body));return r.body};
const hash=rows=>crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const tables=['mvi_sales','mvi_sale_revisions','mvi_calendar_events','mvi_sales_reviewed_days','mvi_invoices','mvi_snapshots'];
async function realSnapshot(){const result={};for(const table of tables)result[table]=hash(ok(await api('/rest/v1/'+table+'?org_id=eq.484b54f3-8bbb-495f-ada1-f03db712aa69&select=*&order=id.asc')).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));return result}
// Some tenant tables have composite keys; stable sort happens in memory.
async function snapshot(){const result={};for(const table of tables)result[table]=hash(ok(await api('/rest/v1/'+table+'?org_id=eq.484b54f3-8bbb-495f-ada1-f03db712aa69&select=*')).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));return result}
const before=await snapshot();
try {
org=ok(await api('/rest/v1/orgs','POST',{slug:'rav-feedback-qa-'+crypto.randomUUID().slice(0,8),legal_name:'SYNTHETIC PERMISSION QA',display_name:'SYNTHETIC PERMISSION QA',is_active:true}))[0].id;
ok(await api('/rest/v1/org_module_entitlements','POST',{org_id:org,module_key:'mvi',enabled:true}));
async function account(role){const password=crypto.randomBytes(30).toString('hex'),email='rav-feedback-'+crypto.randomUUID()+'@example.invalid',u=ok(await api('/auth/v1/admin/users','POST',{email,password,email_confirm:true}));users.push(u.id);ok(await api('/rest/v1/user_roles','POST',{org_id:org,user_id:u.id,role,is_active:true}));return ok(await api('/auth/v1/token?grant_type=password','POST',{email,password},anon)).access_token}
const staff=await account('sales'),reviewer=await account('accountant');
const call=(token,action,data={})=>api('/functions/v1/flowsuite-mvi','POST',{orgId:org,action,...data},token);
assert.equal(ok(await call(staff,'sales_list')).data.role,'sales');assert.equal(ok(await call(reviewer,'sales_list')).data.role,'reviewer');report.checks.push('Actual authenticated sales and accounting identities resolve to correct roles');
for(const [action,data] of [['sales_review_day',{date:'2026-12-07'}],['sales_reopen_day',{date:'2026-12-07',expected:'2026-12-07T00:00:00Z'}],['sales_settings_save',{settings:{},expected:0}],['calendar_history_edit',{eventId:crypto.randomUUID(),expected:1,entry:{}}],['sales_approve',{revisionId:crypto.randomUUID(),tradeStock:''}]])assert.equal((await call(staff,action,data)).status,403,action+' must deny staff');report.checks.push('Live backend denies staff approval, lock, reopen, history edit and settings');
assert.equal((await call(staff,'sales_list',{orgId:'484b54f3-8bbb-495f-ada1-f03db712aa69'})).status,403);assert.equal((await call(reviewer,'sales_list',{orgId:'484b54f3-8bbb-495f-ada1-f03db712aa69'})).status,403);report.checks.push('Both QA identities denied access to actual RAV tenant');
ok(await call(reviewer,'sales_review_day',{date:'2026-12-07'}));const list=ok(await call(reviewer,'sales_list')).data;assert.ok(list.reviewed['2026-12-07']);ok(await call(reviewer,'sales_reopen_day',{date:'2026-12-07',expected:list.reviewed['2026-12-07']}));assert.equal(ok(await call(reviewer,'sales_list')).data.reviewed['2026-12-07'],undefined);assert.deepEqual(ok(await call(reviewer,'sales_list')).data.sales,[]);report.checks.push('Reviewer lock and reopen persist in disposable QA organization; zero synthetic sales created in database');
report.pass=true;
}finally {
if(org){for(const table of ['mvi_sales_day_history','mvi_sales_reviewed_days','org_module_entitlements','user_roles'])ok(await api('/rest/v1/'+table+'?org_id=eq.'+org,'DELETE'));for(const user of users)ok(await api('/auth/v1/admin/users/'+user,'DELETE'));ok(await api('/rest/v1/orgs?id=eq.'+org,'DELETE'));report.testFixturesRemoved=true}
assert.deepEqual(await snapshot(),before,'Actual RAV records changed during tests');report.ravDataHashesUnchanged=true;fs.writeFileSync(new URL('permission-results.json',root),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
