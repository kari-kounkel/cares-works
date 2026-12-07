export const outcomeChoices=[
 {id:'profit',name:'Improve profitability',unit:'% net margin',steps:['Confirm costs and the current margin','Test one pricing or cost improvement','Review results and expand what works']},
 {id:'growth',name:'Grow profitable sales',unit:'monthly revenue',steps:['Choose a customer segment and measure its margin','Run a small sales experiment','Review conversion and delivery capacity']},
 {id:'cash',name:'Strengthen cash flow',unit:'cash reserve',steps:['Confirm receivables, obligations and available cash','Test a collections or payment-timing improvement','Review cash weekly and adjust']},
 {id:'freedom',name:'Reduce owner dependency',unit:'owner-free days per week',steps:['List decisions that currently require an owner','Document and delegate one repeatable decision','Test an owner-free day and review interruptions']},
 {id:'team',name:'Build an accountable team',unit:'responsibilities with trained cover (%)',steps:['Map critical responsibilities and gaps','Assign a responsible person and training milestone','Test independent delivery and review evidence']},
 {id:'succession',name:'Prepare for ownership transition',unit:'transition readiness (%)',steps:['Define the desired owner role and transition criteria','Document key relationships, processes and financial requirements','Test leadership handoff and address remaining gaps']},
 {id:'custom',name:'Choose my own outcome',unit:'',steps:['Establish the starting position','Test the first practical improvement','Review evidence and decide the next step']}
];
export function blankOutcome(kind='profit',author=''){
 const t=outcomeChoices.find(t=>t.id===kind)||outcomeChoices.at(-1);
 return {id:crypto.randomUUID(),kind,author,name:t.name,why:'',unit:t.unit,baseline:'',target:'',due:'',owner:author,priority:'High',direction:'higher',tradeoffs:'',milestones:[],steps:[]};
}
export function suggestBackwards(d,asOf=new Date().toISOString().slice(0,10)){
 if(!d.due)throw Error('Choose the outcome date first.');
 const end=new Date(d.due+'T12:00:00Z'),start=new Date(asOf+'T12:00:00Z');
 if(!Number.isFinite(+end)||end<start)throw Error('Choose an outcome date today or later.');
 const span=Math.round((end-start)/86400000),near=Math.min(90,Math.floor(span/3)),middle=Math.floor(span*2/3);
 const date=n=>new Date(+start+n*86400000).toISOString().slice(0,10);
 const t=outcomeChoices.find(t=>t.id===d.kind)||outcomeChoices.at(-1);
 return {...d,milestones:[{id:crypto.randomUUID(),name:'Success demonstrated: '+d.name,due:d.due},{id:crypto.randomUUID(),name:'Pilot reviewed and remaining gaps addressed',due:date(middle)},{id:crypto.randomUUID(),name:'First improvement tested',due:date(near)}],steps:t.steps.map((name,i)=>({id:crypto.randomUUID(),name,owner:d.owner,due:date([Math.min(7,near),Math.min(30,near),near][i]),milestoneIndex:[2,2,1][i]}))};
}
export function validateOutcome(d){
 if(!d.name?.trim()||!d.author?.trim()||!d.owner?.trim()||!d.why?.trim()||!d.unit?.trim()||!d.due||d.target===''||!Number.isFinite(Number(d.target)))throw Error('Add your name, outcome, reason, measure, numeric target, date and responsible person.');
 if(d.baseline!==''&&!Number.isFinite(Number(d.baseline)))throw Error('The starting position must be a number or left unknown.');
 if(!d.milestones?.length||!d.steps?.length)throw Error('Add milestones and at least one practical step.');
 if([...d.milestones,...d.steps].some(v=>!v.name?.trim()||!v.due||v.due>d.due)||d.steps.some(v=>!v.owner?.trim()))throw Error('Every milestone and step needs a description and date no later than the outcome; steps also need an owner.');
 if(d.steps.some(s=>!Number.isInteger(s.milestoneIndex)||!d.milestones[s.milestoneIndex]))throw Error('Link every step to a milestone.');
 if(d.steps.some(s=>s.due>d.milestones[s.milestoneIndex].due))throw Error('A step must be due on or before the milestone it supports.');
 if(d.measureSource==='financial.netMargin'&&d.unit!=='%')throw Error('Use % for a net margin measure, or choose an owner-updated measure.');
 return d;
}
export function adoptOutcome(model,d,{confirmed=false,sourceIds=[]}={}){
 validateOutcome(d);if(!confirmed)throw Error('Confirm that the people involved reviewed this shared plan.');
 if((model.barometer.outcomeDecisions||[]).some(v=>v.draftId===d.id))throw Error('This plan has already been adopted.');
 const objectiveId=crypto.randomUUID(),decisionId=crypto.randomUUID();
 const objective={id:objectiveId,name:d.name,why:d.why,unit:d.unit,baseline:d.baseline===''?null:Number(d.baseline),actual:null,target:Number(d.target),longTarget:Number(d.target),due:d.due,owner:d.owner,direction:d.direction||'higher',source:d.measureSource==='financial.netMargin'?'financial.netMargin':'Owner-defined outcome',action:d.steps[0].name};
 const milestones=d.milestones.map(m=>({...m,objectiveId}));
 const projects=d.steps.map(s=>({id:crypto.randomUUID(),name:s.name,owner:s.owner,due:s.due,objectiveId,milestone:d.milestones[s.milestoneIndex].name,milestoneId:d.milestones[s.milestoneIndex].id,period:'Next milestone '+s.due,status:'Not started',evidence:'',budget:'Not approved',dependency:'',outcomeDecisionId:decisionId}));
 return {...model,objectives:[...model.objectives,objective],projects:[...model.projects,...projects],barometer:{...model.barometer,outcomeMilestones:[...(model.barometer.outcomeMilestones||[]),...milestones],outcomeDecisions:[...(model.barometer.outcomeDecisions||[]),{id:decisionId,draftId:d.id,sourceIds,objectiveId,at:new Date().toISOString(),recordedBy:d.author,tradeoffs:d.tradeoffs,plan:structuredClone(d),reviewConfirmed:true}]}};
}
