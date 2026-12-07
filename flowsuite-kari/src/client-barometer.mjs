import {productContribution} from './bambooty-costing.mjs';
import {clientProgress} from './client-progress.mjs';
export const barometerClients={bambooty:{name:'Bambooty / Persephone’s Parlor',orgId:'f616e818-546a-4375-9bf2-71759dfe876d',modules:['Business Health','Product Profitability','Production Capacity','Sales Channels','Financial Recovery','Growth Strategy','What If?','Our Working Plan'],entities:[{id:'bambooty',name:'Bambooty'},{id:'persephone',name:'Persephone’s Parlor'}]}};
export const productFields=['id','sku','name','entity','basis','supplier','freight','tariffs','materials','routineHours','routineRate','creativeHours','creativeRate','paidHelp','packaging','feePct','fixedFee','itemsPerOrder','shippingCollected','shippingActual','retail','historicalPrice','historicalUsed','freightEstimate','disputed'];
export const numeric=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>v?.[k]!==undefined).map(k=>[k,copy(v[k])]));
export function prepMeeting(workspace){return workspace.meetings?.find(m=>m.id===workspace.meetingPrepId);}
export function clientBarometerView(workspace,principal){
 const plan=clientProgress(workspace),prep=prepMeeting(workspace)?.preparation||{},model=workspace.clientBarometer?.model||{};
 return {title:plan.title,introduction:plan.introduction,modules:barometerClients.bambooty.modules,entities:barometerClients.bambooty.entities,person:{name:principal.name,email:principal.email,owner:principal.owner},
 tasks:plan.tasks.map(t=>{const original=workspace.tasks.find(v=>v.id===t.id);return {...t,canUpdate:principal.owner||/\bandrea\b/i.test(original.owner||''),updates:(original.clientUpdates||[]).map(u=>pick(u,['id','name','at','answer','status']))};}),
 products:(prep.products||[]).map(p=>pick(p,productFields)),goals:(prep.goals||[]).map(g=>pick(g,['id','name','target','due','owner','progress','milestones'])),
 model:{...pick(model,['health','capacity','channels','obligations','scenarios','notes','decisions','requests']),documents:(model.documents||[]).map(f=>pick(f,['id','name','at','by']))},
 activity:(workspace.clientActivity||[]).map(a=>pick(a,['id','name','at','type','taskId','summary']))};
}
export function finishedCost(p){
 if(!numeric(p.tariffs))return {ready:false,missing:['tariffs']};
 if(!numeric(p.freight))return {ready:false,missing:['freight']};
 const result=productContribution({...p,freight:Number(p.freight)+Number(p.tariffs)});
 return result.ready?{...result,finishedUnitCost:result.cashCost+result.ownerLabor,contributionPercent:result.margin===null?null:result.margin*100}:result;
}
export function productionCapacity(p){
 const fields=['batchSize','routineHours','creativeHours','routineWeekly','creativeWeekly','outsourcedRoutine'];
 if(fields.some(k=>!numeric(p[k]))||Number(p.batchSize)<=0)return {ready:false};
 const routine=Math.max(0,Number(p.routineHours)-Number(p.outsourcedRoutine)),creative=Number(p.creativeHours);
 if(routine===0&&creative===0)return {ready:false};
 const batches=Math.floor(Math.min(routine?Number(p.routineWeekly)/routine:Infinity,creative?Number(p.creativeWeekly)/creative:Infinity));
 return {ready:true,batches,units:batches*Number(p.batchSize),routineHours:batches*routine,creativeHours:batches*creative};
}
export function channelContribution(c){
 const fields=['units','price','unitCost','feePct','commissionPct','fixedFees','eventFee','travel','labor','shipping'];
 if(fields.some(k=>!numeric(c[k]))||Number(c.units)<=0)return {ready:false};
 const n=Object.fromEntries(fields.map(k=>[k,Number(c[k])])),revenue=n.units*n.price,cost=n.units*n.unitCost+revenue*(n.feePct+n.commissionPct)/100+n.fixedFees+n.eventFee+n.travel+n.labor+n.shipping,contribution=revenue-cost;
 return {ready:true,revenue,cost,contribution,perUnit:contribution/n.units,margin:revenue?contribution/revenue*100:null};
}
export function repayment(o){
 if(!['balance','apr','payment'].every(k=>numeric(o[k]))||Number(o.payment)<=0)return {ready:false};
 const balance=Number(o.balance),r=Number(o.apr)/1200,pay=Number(o.payment);
 if(balance===0)return {ready:true,months:0,total:0};
 if(r&&pay<=balance*r)return {ready:true,months:null,total:null};
 const months=Math.ceil(r?-Math.log(1-balance*r/pay)/Math.log(1+r):balance/pay);
 let b=balance,total=0;for(let i=0;i<months&&i<1200;i++){const payment=Math.min(pay,b*(1+r));b=b*(1+r)-payment;total+=payment;}
 return {ready:true,months,total:months<=1200?total:null};
}
export const scenarioTypes=['Retail price adjustments','Additional online sales','Hiring production assistance','Festival profitability','Wholesale pricing','Inventory purchases','Debt repayment','Owner compensation','Monthly revenue targets'];
export function whatIf(s){
 const fields=['units','price','unitCost','additionalCost','baselineContribution'];
 if(fields.some(k=>!numeric(s[k])))return {ready:false};
 const revenue=Number(s.units)*Number(s.price),cost=Number(s.units)*Number(s.unitCost)+Number(s.additionalCost),contribution=revenue-cost;
 return {ready:true,revenue,cost,contribution,change:contribution-Number(s.baselineContribution)};
}
// Restrict an external update to the existing shared task; never accept a client-supplied workspace.
export function applyTaskUpdate(workspace,input,principal,at){
 const item=workspace.clientReviewDraft?.items?.find(i=>i.taskId===input.taskId&&i.included!==false&&i.title?.trim());
 const task=workspace.tasks?.find(t=>t.id===input.taskId);
 if(!item||!task)throw Error('Task is not shared in this workspace.');
 if(!principal.owner&&!/\bandrea\b/i.test(task.owner||''))throw Error('You can update only your own or shared assignments.');
 if(!['Not started','In progress','Waiting','Complete'].includes(input.status))throw Error('Choose a valid progress status.');
 if(typeof input.answer!=='string'||input.answer.length>10000||typeof input.updateId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.updateId))throw Error('Enter an answer up to 10,000 characters.');
 if((task.clientUpdates||[]).some(u=>u.id===input.updateId))return workspace;
 const update={id:input.updateId,name:principal.name,actor:principal.id,at,answer:input.answer,status:input.status};
 return {...workspace,tasks:workspace.tasks.map(t=>t.id===task.id?{...t,status:input.status,clientUpdates:[...(t.clientUpdates||[]),update],...(input.status==='Complete'&&!t.evidence?.trim()?{evidence:`${principal.name} marked complete in the shared plan on ${at}.`}:{})}:t),clientActivity:[...(workspace.clientActivity||[]),{id:input.updateId,name:principal.name,actor:principal.id,at,type:'task',taskId:task.id,summary:`${item.title} — ${input.status}`} ]};
}
