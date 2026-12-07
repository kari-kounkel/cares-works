export const ZONE='America/Chicago';
export const wall=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:ZONE,dateStyle:'short',timeStyle:'short'}).format(new Date(value)).replace(' ','T');
export const day=value=>wall(value).slice(0,10);
export const addDays=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*86400000).toISOString().slice(0,10);
export function instant(value){const wanted=Date.parse(value+'Z');let t=wanted;for(let i=0;i<4;i++)t+=wanted-Date.parse(wall(t)+'Z');if(wall(t)!==value)throw Error('This Central time does not exist.');return new Date(t).toISOString();}
export function rangeFor(anchor,view){let start=anchor,days=1;if(view==='Week'){const weekday=new Date(anchor+'T12:00Z').getUTCDay();start=addDays(anchor,-((weekday+6)%7));days=7;}if(view==='Month'){start=anchor.slice(0,7)+'-01';start=addDays(start,-((new Date(start+'T12:00Z').getUTCDay()+6)%7));days=42;}if(view==='Agenda')days=30;return {start,end:addDays(start,days),days};}
export function eventOn(e,d){const start=e.start.date||day(e.start.dateTime),end=e.end.date||day(e.end.dateTime);return start<=d&&(e.end.date?end>d:end>=d);}
export const closed=status=>['Complete','Completed','Closed','Verified Complete','Canceled','Cancelled','Archived'].includes(status);
export function collectWork(records,discoveries=[],meetings=[]){const work=[];for(const row of records.filter(r=>r.kind==='project')){const b=row.body;if(closed(b.status)||b.inactive)continue;work.push({key:'project:'+row.id,kind:'project',sourceId:row.id,taskId:'',title:b.nextAction||'Next action not recorded',project:b.name,status:b.status,owner:b.assignee||'',due:b.deadline||'',blocker:b.blockers||'',row,unverified:b.statusUnverified});for(const t of b.clientWorkspace?.tasks||[])work.push({...t,key:'project:'+row.id+':'+t.id,kind:'project',sourceId:row.id,taskId:t.id,title:t.text||'Untitled task',project:b.name,row});}
 for(const row of discoveries.filter(r=>!r.doc.demoData&&r.doc.client!=='Northstar Specialty Manufacturing')){for(const t of row.doc.clientWorkspace?.tasks||[])work.push({...t,key:'discovery:'+row.id+':'+t.id,kind:'discovery',sourceId:row.id,taskId:t.id,title:t.text||'Untitled task',project:row.doc.client,row});}
 for(const row of meetings)for(const t of row.followups||[])work.push({...t,key:'meeting:'+row.event_id+':'+t.id,kind:'meeting',sourceId:row.event_id,taskId:t.id,title:t.text,project:row.title,owner:t.owner||'Kari',status:t.done?'Complete':'Not started',row});
 return work;}
export const workRef=e=>e.extendedProperties?.private?.kariWork||'';
export function available(events,d,start='09:00',end='17:00'){const a=Date.parse(instant(d+'T'+start)),b=Date.parse(instant(d+'T'+end));if(b<=a)return {minutes:0,slots:[]};const busy=events.filter(e=>e.transparency!=='transparent'&&e.status!=='cancelled'&&eventOn(e,d)).map(e=>e.start.date?[a,b]:[Math.max(a,Date.parse(e.start.dateTime)),Math.min(b,Date.parse(e.end.dateTime))]).filter(([x,y])=>y>x).sort((x,y)=>x[0]-y[0]);let cursor=a;const slots=[];for(const [x,y]of busy){if(x>cursor)slots.push([cursor,x]);cursor=Math.max(cursor,y);}if(cursor<b)slots.push([cursor,b]);return {minutes:slots.reduce((s,[x,y])=>s+(y-x)/60000,0),slots};}
export function duplicateWork(work){const groups=new Map();for(const t of work.filter(t=>!closed(t.status))){const key=t.project.toLowerCase()+'|'+t.title.toLowerCase().replace(/[^a-z0-9]/g,'');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t.key);}return [...groups.values()].filter(g=>g.length>1);}

// Google Calendar event colors are an allowlist, never arbitrary CSS from an event.
const GOOGLE_EVENT_COLORS = Object.freeze({
  '1':'#a4bdfc','2':'#7ae7bf','3':'#dbadff','4':'#ff887c','5':'#fbd75b','6':'#ffb878',
  '7':'#46d6db','8':'#e1e1e1','9':'#5484ed','10':'#51b749','11':'#dc2127'
});
export function googleEventColor(event) {
  const id = String(event.colorId ?? '');
  return event.source === 'google' && Object.hasOwn(GOOGLE_EVENT_COLORS,id) ? GOOGLE_EVENT_COLORS[id] : null;
}
export const GOOGLE_COLOR_GUIDE = [
  ['10','Business Development'],['6','Consulting'],['4','Family / Personal'],
  ['5','Appointments / Therapy'],['9','Piano'],['3','Courses'],['11','Important']
].map(([id,label])=>({label,color:GOOGLE_EVENT_COLORS[id]}));
