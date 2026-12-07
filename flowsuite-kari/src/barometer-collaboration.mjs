const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
// Merge independent edits; never silently choose between different edits to the same field.
export function mergePlan(base,local,remote,path='plan'){
 if(same(local,base))return {value:clone(remote),conflicts:[]};
 if(same(remote,base)||same(local,remote))return {value:clone(local),conflicts:[]};
 if(Array.isArray(base)&&Array.isArray(local)&&Array.isArray(remote)&&[...base,...local,...remote].every(v=>v&&typeof v.id==='string')){
  const value=[],conflicts=[];for(const id of new Set([...remote,...local].map(v=>v.id))){const m=mergePlan(base.find(v=>v.id===id),local.find(v=>v.id===id),remote.find(v=>v.id===id),path+' / '+id);if(m.value!==undefined)value.push(m.value);conflicts.push(...m.conflicts)}return {value,conflicts};
 }
 if(base&&local&&remote&&[base,local,remote].every(v=>typeof v==='object'&&!Array.isArray(v))){const value={},conflicts=[];for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){const m=mergePlan(base[k],local[k],remote[k],path+' / '+k);if(m.value!==undefined)value[k]=m.value;conflicts.push(...m.conflicts)}return {value,conflicts}}
 return {value:clone(local),conflicts:[{path,base:clone(base),yours:clone(local),saved:clone(remote)}]};
}
export function sharedPlan(model){
 const keys=['reportingYear','monthly','financialSource','balanceSnapshots','objectives','projects','barometer'];
 const value=Object.fromEntries(keys.filter(k=>model?.[k]!==undefined).map(k=>[k,clone(model[k])]));
 value.employees=(model?.employees||[]).map(p=>Object.fromEntries(['id','name','role','training','reviewDate'].filter(k=>p[k]!==undefined).map(k=>[k,p[k]])));
 return value;
}
export function validatePlan(m){
 function safe(v,depth=0){if(depth>35)throw Error('Plan structure is too deep.');if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid plan field.');safe(x,depth+1)}else if(typeof v==='string'&&v.length>30000)throw Error('A plan entry is too long.');}
 safe(m);
 if(!m||!m.barometer||m.barometer.version!==1||!Array.isArray(m.objectives)||!Array.isArray(m.projects)||!Array.isArray(m.monthly)||!Array.isArray(m.employees)||JSON.stringify(m).length>500000)throw Error('Invalid or oversized strategic plan.');
 if(Object.keys(m).some(k=>!['reportingYear','monthly','financialSource','balanceSnapshots','objectives','projects','barometer','employees'].includes(k)))throw Error('Only shared strategic plan fields may be changed.');
 for(const list of [m.objectives,m.projects,m.employees,m.barometer.opportunities,m.barometer.scenarios,m.barometer.reviews,m.barometer.succession]){if(!Array.isArray(list)||list.length>300||list.some(v=>!v||typeof v.id!=='string'||v.id.length>100)||new Set(list.map(v=>v.id)).size!==list.length)throw Error('Plan items need unique identifiers.');}
 if(m.objectives.some(o=>!o.name?.trim()||!o.owner?.trim()||!Number.isFinite(o.target)||!Number.isFinite(o.longTarget??o.target)))throw Error('Each objective needs a name, owner and valid targets.');
 if(m.projects.some(p=>!p.name?.trim()||!p.owner?.trim()||!m.objectives.some(o=>o.id===p.objectiveId)||(p.status==='Complete'&&!p.evidence?.trim())))throw Error('Initiatives need an objective, owner and completion evidence when complete.');
 if(m.monthly.length>1200||m.monthly.some(r=>!Number.isInteger(r.year)||!Number.isInteger(r.month)||r.month<1||r.month>12||['revenue','cogs','opex','interest','tax','cashFlow','labor','reportedNet','reportedOperating'].some(k=>r[k]!==null&&r[k]!==undefined&&!Number.isFinite(r[k]))))throw Error('Financial rows need valid periods and numbers.');
 return m;
}
