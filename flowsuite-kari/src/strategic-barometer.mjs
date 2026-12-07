import {financialSummary} from './strategic-financials.mjs';
export function financialContext(data,year=data.reportingYear||2026){
 const p=financialSummary(data.monthly||[],year),b=[...(data.balanceSnapshots||[])].filter(b=>b.year===year).sort((a,b)=>(b.asOf||'').localeCompare(a.asOf||''))[0],days=(Date.UTC(year,p.months,1)-Date.UTC(year,0,1))/86400000;
 const total=(...values)=>values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;
 const currentAssets=b?(Number.isFinite(b.currentAssets)?b.currentAssets:b.completeCurrentAssets===true?total(b.cash,b.receivables,b.inventory):null):null;
 const divide=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?a/b:null;
 return {...p,year,period:p.months?(p.months===12?'Calendar year '+year:'January–'+['January','February','March','April','May','June','July','August','September','October','November','December'][p.months-1]+' '+year)+(p.completePeriod?'':' · incomplete monthly coverage'):'No reporting period supplied',source:data.financialSource||((data.monthly||[]).length?'Uploaded or manually supplied financial data':'No financial source connected'),balance:b||null,ratios:[
  {name:'Net profit margin',value:p.netMargin,kind:'percent',formula:'Net profit ÷ revenue'},
  {name:'Operating margin',value:divide(p.operating,p.revenue),kind:'percent',formula:'Operating profit ÷ revenue'},
  {name:'Current ratio',value:b?divide(currentAssets,b.currentLiabilities):null,kind:'ratio',formula:'Current assets ÷ current liabilities'},
  {name:'Quick ratio',value:b?divide(total(b.cash,b.receivables),b.currentLiabilities):null,kind:'ratio',formula:'Cash and receivables ÷ current liabilities'},
  {name:'Working capital',value:b?(Number.isFinite(currentAssets)&&Number.isFinite(b.currentLiabilities)?currentAssets-b.currentLiabilities:null):null,kind:'money',formula:'Current assets − current liabilities'},
  {name:'Receivable collection days',value:b&&p.revenue>0?(Number.isFinite(b.receivables)&&Number.isFinite(b.openingReceivables)?divide((b.receivables+b.openingReceivables)/2,p.revenue)*days:null):null,kind:'days',formula:'Average receivables ÷ period revenue × period days'},
  {name:'Inventory turns · period',value:b?divide(p.cogs,(total(b.inventory,b.openingInventory)===null?null:total(b.inventory,b.openingInventory)/2)):null,kind:'ratio',formula:'Period COGS ÷ average inventory; not annualized'},
  {name:'Liabilities / equity',value:b?divide(total(b.currentLiabilities,b.longTermLiabilities),b.equity):null,kind:'ratio',formula:'Total liabilities ÷ equity'}],...(!(data.monthly||[]).some(r=>r.year===year)?{revenue:null,cogs:null,operating:null,net:null,cashFlow:null}: {})};
}
export function newStrategicManagementModel({vision='',horizon='',transitionYear='',reportingYear,employees=[],monthly=[]}={}){return {reportingYear,employees,monthly,objectives:[],projects:[],barometer:{version:1,vision,horizon,transitionYear,opportunities:[],scenarios:[],reviews:[],succession:[]}};}
export function objectiveActual(objective,financial){return objective.source==='financial.netMargin'?financial.netMargin===null?null:financial.netMargin*100:Number.isFinite(objective.actual)?objective.actual:null;}
export function objectiveStatus(o,financial,asOf=new Date().toISOString().slice(0,10)){
 const actual=objectiveActual(o,financial);if(actual===null)return 'Insufficient information';const lower=o.direction==='lower'||o.unit==='decisions',met=lower?actual<=o.target:actual>=o.target;
 if(met)return 'On track';if(o.due&&o.due<asOf)return 'Corrective action required';return 'Needs attention';
}
export function scenarioResult(financial,s){
 const fields=['volumePct','pricePct','cogsPct','annualSpend','replacementCost','upfront'];if(fields.some(k=>!Number.isFinite(s[k])))throw Error('Complete all scenario assumptions with valid numbers.');
 if(s.volumePct<-90||s.volumePct>100||s.pricePct<-50||s.pricePct>100||s.cogsPct<-50||s.cogsPct>100||s.annualSpend<0||s.replacementCost<0||s.upfront<0)throw Error('Scenario assumptions are outside the supported range.');
 if(!financial.months||!financial.revenue||financial.completePeriod===false||!Number.isFinite(financial.cogs)||!Number.isFinite(financial.operating))return null;
 const factor=12/financial.months,revenue=financial.revenue*factor,cogs=financial.cogs*factor,operating=financial.operating*factor,opex=revenue-cogs-operating;
 const projectedRevenue=revenue*(1+s.volumePct/100)*(1+s.pricePct/100),projectedCogs=cogs*(1+s.volumePct/100)*(1+s.cogsPct/100),projectedOperating=projectedRevenue-projectedCogs-opex-s.annualSpend-s.replacementCost,improvement=projectedOperating-operating;
 const belowOperating=Number.isFinite(financial.net)?(financial.operating-financial.net)*factor:null,projectedNet=belowOperating===null?null:projectedOperating-belowOperating;
 return {baselineRevenue:revenue,baselineOperating:operating,baselineNet:financial.net===null?null:financial.net*factor,projectedRevenue,projectedOperating,projectedNet,projectedNetMargin:projectedNet===null||!projectedRevenue?null:projectedNet/projectedRevenue,improvement,firstYearBenefit:improvement-s.upfront,paybackMonths:improvement>0?s.upfront/(improvement/12):null};
}
export const emptyScenario=()=>({name:'New decision scenario',opportunityId:null,objectiveId:'profit',volumePct:0,pricePct:0,cogsPct:0,annualSpend:0,replacementCost:0,upfront:0});
// Explicitly fictional initialization. The reusable component itself never fabricates client data.
export function initializeNorthstarBarometer(source){
 const data=structuredClone(source);data.financialSource=data.financialSource||'Fictional monthly ledger and balance-sheet snapshot';if(data.barometer?.version===1)return data;
 const financial=financialContext(data);data.objectives=(data.objectives||[]).map(o=>({...o,direction:o.unit==='decisions'?'lower':'higher',longTarget:o.unit==='decisions'?5:28,source:'Manual fictional measure',why:o.unit==='decisions'?'Transfer repeatable decisions away from the owners.':'Grow profitable online sales after fulfillment and advertising costs.'}));
 data.objectives.push({id:'profit',name:'Sustain net profitability as owners step back',unit:'%',baseline:financial.netMargin*100,target:16,longTarget:18,source:'financial.netMargin',direction:'higher',owner:'Morgan Lane',due:'2027-03-31',why:'Growth must leave enough profit to fund leadership replacement and the owners’ transition.',action:'Validate product mix, fulfillment and replacement costs before expanding.'});
 data.projects=(data.projects||[]).map((p,i)=>({...p,id:'existing-'+i,objectiveId:i===2?'owners':'margin',milestone:i===2?'Successor demonstrates the quoting and escalation process':'Review pilot evidence and decide whether to expand',due:i===0?'2026-12-31':i===1?'2027-02-28':'2027-05-31',evidence:''}));
 data.balanceSnapshots=[...(data.balanceSnapshots||[]),{year:2026,asOf:'2026-10-31',currentAssets:580000,cash:120000,receivables:180000,openingReceivables:165000,inventory:280000,openingInventory:240000,currentLiabilities:260000,longTermLiabilities:300000,equity:400000,propertyPlantEquipment:380000,source:'Explicitly fictional balanced example: assets $960,000 = liabilities $560,000 + equity $400,000'}];
 data.barometer={version:1,vision:'By 2030, Northstar runs a profitable, measured commercial and online business with documented management responsibilities. Owners can choose their future involvement rather than being required for daily decisions.',horizon:2030,transitionYear:2032,
  opportunities:[{id:'fulfillment',name:'Test fulfillment savings before growing online volume',objectiveId:'profit',why:'Rising sales do not guarantee rising profit. Validate unit shipping and handling cost.',evidence:'Fictional hypothesis — validate actual carrier and handling costs',suggested:{cogsPct:-2,upfront:5000}},{id:'quotes',name:'Develop a measured government and commercial quote pipeline',objectiveId:'profit',why:'Evaluate profitable demand against production capacity and bid effort.',evidence:'Fictional opportunity; no award or conversion rate guaranteed',suggested:{volumePct:5,annualSpend:15000,upfront:4000}},{id:'delegation',name:'Train a successor to own repeatable sales decisions',objectiveId:'owners',why:'Reduce owner-dependent quoting and establish an accountable handoff.',evidence:'Fictional responsibilities and training records; verify the real role before scoping',suggested:{replacementCost:60000,volumePct:8,upfront:8000}}],scenarios:[],reviews:[],
  succession:[{id:'responsibilities',label:'Responsibilities and decision limits documented',done:false,evidence:''},{id:'pipeline',label:'Pipeline, customer and government obligations have named owners',done:false,evidence:''},{id:'reporting',label:'Monthly reporting can be produced without either owner',done:false,evidence:''},{id:'training',label:'Successor access, onboarding and training verified',done:false,evidence:''},{id:'handoff',label:'Independent operation and handoff demonstrated',done:false,evidence:''}]};return data;
}
export function addInitiative(data,{id,name,objectiveId,scenarioId=null,opportunityId=null,owner,due,milestone,budget,dependency}){
 if(!name.trim()||!owner||!due||!milestone.trim()||!data.objectives.some(o=>o.id===objectiveId))throw Error('Add an initiative, linked objective, owner, milestone and due date.');
 if(scenarioId&&data.projects.some(p=>p.scenarioId===scenarioId))throw Error('This decision already has an initiative. Open it in Execution.');
 return {...data,projects:[...data.projects,{id,name:name.trim(),objectiveId,scenarioId,opportunityId,owner,due,milestone:milestone.trim(),budget:budget||'Not approved',dependency:dependency||'',period:'Next milestone '+due,status:'Not started',evidence:''}]};
}
export function recordReview(data,{id,date,reviewer,notes,nextReview},financial){
 if(!date||!reviewer.trim()||!notes.trim()||!nextReview||nextReview<=date)throw Error('Add the review date, reviewer, decisions and a later next-review date.');
 const snapshot={id,date,reviewer:reviewer.trim(),notes:notes.trim(),nextReview,recordedAt:new Date().toISOString(),vision:data.barometer.vision,horizon:data.barometer.horizon,objectives:data.objectives.map(o=>({...o,actual:objectiveActual(o,financial),status:objectiveStatus(o,financial,date)})),initiatives:structuredClone(data.projects),financial:{period:financial.period,revenue:financial.revenue,net:financial.net,netMargin:financial.netMargin},scenarioIds:data.barometer.scenarios.map(s=>s.id)};
 return {...data,barometer:{...data.barometer,reviews:[...data.barometer.reviews,snapshot]}};
}
