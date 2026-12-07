import {collectWork,closed,rangeFor,addDays} from './operational-calendar.mjs';
export const PREFERENCE_ID='mission-control-perspectives';
export const PERSPECTIVES=['The Week','The Queue','The Vault'];
export const weekFor=anchor=>rangeFor(anchor,'Week');
export function recordHref(row){return row.kind==='project'?'/?project='+encodeURIComponent(row.id)+'#Projects':row.kind==='assignment'?'#AI%20Team':row.kind==='decision'?'#Decisions%20%26%20Approvals':'#Files%20%26%20Resources';}
export function workHref(item){return item.kind==='assignment'||item.kind==='decision'?recordHref(item.row):'/?work='+encodeURIComponent(item.key)+'#Calendar';}
export function commitments(records,discoveries=[],meetings=[]){
 const result=collectWork(records,discoveries,meetings).map(t=>({...t,href:workHref(t),source:t.kind==='project'?'Project record':t.kind==='discovery'?'Client workspace':'Meeting follow-up',nextAction:t.taskId?t.title:t.row?.body?.nextAction||t.title}));
 for(const row of records.filter(r=>['assignment','decision'].includes(r.kind))){const b=row.body;result.push({key:row.kind+':'+row.id,kind:row.kind,sourceId:row.id,title:b.task||b.name||'Untitled',project:records.find(r=>r.id===b.project)?.body.name||'Unassigned',status:b.status||'Not recorded',owner:b.assistant||b.requester||'',due:b.deadline||'',blocker:b.blockers||'',nextAction:b.nextAction||'',evidence:b.evidence||'',source:b.source||'KARI '+row.kind,href:recordHref(row),row});}
 return [...new Map(result.map(x=>[x.key,x])).values()];
}
export function selectedKeys(preferences,start){return Array.isArray(preferences?.weeks?.[start])?preferences.weeks[start]:[];}
export function selectForWeek(preferences,start,key,selected){const prior=selectedKeys(preferences,start);return {...preferences,name:'Mission Control selections',weeks:{...preferences.weeks,[start]:selected?[...new Set([...prior,key])]:prior.filter(k=>k!==key)}};}
export function readiness(item,today){if(item.blocker||/blocked|waiting|not ready/i.test(item.status))return 'Not Ready';return item.due&&item.due<=today?'Today':'Coming Up';}
export function weekItems(items,preferences,start){const keys=new Set(selectedKeys(preferences,start));return items.filter(t=>keys.has(t.key)&&!closed(t.status));}
export function lifecycle(item){const b=item.row?.body||{};return {planned:b.status||item.status||'Not recorded',built:b.builtAt||b.built||'Not recorded',tested:b.testedAt||b.tested||'Not recorded',deployed:b.deployedAt||b.deployed||'Not recorded',delivered:b.deliveredAt||b.delivered||'Not recorded',accepted:b.stage==='Accepted'?'Recorded':b.acceptedAt||'Not recorded',paid:b.paymentStatus||b.paidAt||'Not verified'};}
export function vaultEntries(records,activity=[],documents=[],work=[]){const entries=[];for(const r of records){const b=r.body||{};if(r.kind==='resource'||r.kind==='decision'||r.kind==='project'&&closed(b.status)){entries.push({key:r.kind+':'+r.id,title:b.name||r.id,category:r.kind==='resource'?'Files & specifications':r.kind==='decision'?'Decisions & rules':'Completed projects',text:[b.note,b.result,b.evidence,b.url,b.latest].filter(Boolean).join(' · '),href:recordHref(r),url:r.kind==='resource'?b.url:'',row:r});}}
 for(const t of work.filter(t=>closed(t.status)&&t.taskId))entries.push({key:t.key,title:t.title,category:'Completed work',text:[t.project,t.status,t.evidence].filter(Boolean).join(' · '),href:workHref(t)});
 for(const d of documents)entries.push({key:'document:'+d.id,title:d.draft?.title||'Engagement document',category:'Proposals & agreements',text:[d.status,d.draft?.clientName].filter(Boolean).join(' · '),href:'/?document='+encodeURIComponent(d.id)+'#Proposals%20%26%20Agreements'});
 for(const a of activity)entries.push({key:'activity:'+a.id,title:a.body?.task||a.body?.whatChanged||'Recorded update',category:'History',text:[a.body?.whatChanged,a.body?.evidence,a.body?.nextAction].filter(Boolean).join(' · '),href:a.project_id?'/?project='+encodeURIComponent(a.project_id)+'#Projects':'#Activity'});
 return entries;
}
export function queryItems(items,query){const q=query.trim().toLocaleLowerCase();return q?items.filter(x=>[x.title,x.project,x.owner,x.text,x.source,x.nextAction].filter(Boolean).join(' ').toLocaleLowerCase().includes(q)):items;}
export const daysFor=start=>Array.from({length:7},(_,i)=>addDays(start,i));
export function activeAppointments(events){return events.filter(e=>e.status!=='cancelled'&&e.responseStatus?.response!=='declined'&&!e.attendees?.some(a=>a.self&&a.responseStatus==='declined'));}
