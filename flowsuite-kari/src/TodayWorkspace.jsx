import React, {useEffect,useRef,useState} from 'react';
import {sb} from './api';
import {contactsApi} from './contacts-api.mjs';
import {clients,sourceFor,sourceBody} from './clients-model.mjs';
import {mailRequest} from './mail-api.mjs';
import MeetingPreparation from './MeetingPreparation';
import {agreedMeetingTasks} from './meeting-preparation.mjs';
import './today-workspace.css';

const zone = 'America/Chicago';
const clock = new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const dateTitle = new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});
const wall = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,dateStyle:'short',timeStyle:'short'});
const localInput = value => wall.format(new Date(value)).replace(' ','T');
function central(value) {
  const desired = Date.parse(value+'Z');
  let instant = desired;
  for(let i=0;i<3;i++) instant += desired-Date.parse(localInput(instant)+'Z');
  if(localInput(instant)!==value) throw Error('That time does not exist in Central time. Choose a different time.');
  return new Date(instant).toISOString();
}
const dayAfter = (day,n) => new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const dayOf = e => e.start.date || localInput(e.start.dateTime).slice(0,10);
const ends = e => e.end.date || localInput(e.end.dateTime).slice(0,10);
function googleLink(value,host) {
  try { const u=new URL(value); return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password?u.href:null; } catch { return null; }
}
const meet = event => googleLink(event.hangoutLink,'meet.google.com') || event.conferenceData?.entryPoints?.map(p=>googleLink(p.uri,'meet.google.com')).find(Boolean) || googleLink(event.location,'meet.google.com');
function meetingUrl(event){
  if(meet(event))return meet(event);
  try{
    const url=new URL(event.joinUrl);
    return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
  }catch{return null;}
}
export function mergeCalendars(google,outlook){
  const merged=google.map(event=>({...event,source:'google'}));
  const key=value=>Date.parse(value.dateTime||value.date);
  const known=new Set(merged.map(event=>event.id));
  for(const event of outlook){
    if(known.has(event.id))continue;
    known.add(event.id);
    const duplicate=merged.find(googleEvent=>googleEvent.source==='google'&&
      key(googleEvent.start)===key(event.start)&&
      ((event.iCalUID&&googleEvent.iCalUID===event.iCalUID)||
      (meetingUrl(event)&&meetingUrl(googleEvent)===meetingUrl(event)&&key(googleEvent.end)===key(event.end))));
    if(duplicate){
      duplicate.outlookLink=event.htmlLink;
      duplicate.joinUrl=duplicate.joinUrl||event.joinUrl;
      duplicate.location=duplicate.location||event.location;
      if(!duplicate.description){
        duplicate.description=event.description;
        duplicate.descriptionIsText=event.descriptionIsText;
      }
    }else merged.push(event);
  }
  return merged.sort((a,b)=>key(a.start)-key(b.start));
}
const sourceLabel=event=>event.source==='outlook'?'Outlook':event.outlookLink?'Google + Outlook':'Google';
export const editable = e => e.source!=='outlook' && e.organizer?.self && e.eventType==='default' && e.start.dateTime && !e.locked && !e.recurringEventId && !e.recurrence && !e.attendees?.some(a=>!a.self);
function result(r) { if(r.error) throw Error(r.error.message); return r.data; }
export async function calendar(action,fields={}) {
  if(!sb) throw Error('Open the hosted KARI workspace to connect Calendar.');
  const {data:{session}}=await sb.auth.getSession();
  if(!session) throw Error('Sign in to KARI.');
  const response=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/kari-calendar',{method:'POST',
    headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
  const body=await response.json();
  if(!response.ok) throw Error(body.error||'Calendar is unavailable.');
  return body.data;
}

const novemberPlan={id:'daily-plan-2026-11-12',summary:'Earlier unfinished checklist — November 12',kind:'plan',tasks:[]};

export default function TodayWorkspace({priorities=[],onOpenProject,records,discoveryRequest}) {
  const today=localInput(Date.now()).slice(0,10);
  const [outlookStatus,setOutlookStatus]=useState(null);
  const [day,setDay]=useState(()=>{const date=new URLSearchParams(location.search).get('date');return /^\d{4}-\d{2}-\d{2}$/.test(date||'')?date:today;}),[events,setEvents]=useState([]),[connected,setConnected]=useState(null);
  const [selected,setSelected]=useState(null),[form,setForm]=useState(null),[loading,setLoading]=useState(true);
  const [quick,setQuick]=useState(null);
  const openedMeeting=useRef(false);
  const [checklistOpen,setChecklistOpen]=useState(()=>today==='2026-11-12');
  const [contactQueue,setContactQueue]=useState(null);
  const [queueError,setQueueError]=useState('');
  const [completing,setCompleting]=useState(null);
  const [nextClient,setNextClient]=useState(null);
  const queueThrough=dayAfter(today,1)>day?dayAfter(today,1):day;
  const desk=useRef(null);
  const [discoveries,setDiscoveries]=useState([]);
  const [clientError,setClientError]=useState('');
  useEffect(()=>{
    let active=true;
    discoveryRequest('list').then(rows=>{if(active)setDiscoveries(rows);})
      .catch(()=>{if(active)setClientError('Discovery clients could not load.');});
    return ()=>{active=false;};
  },[]);
  const clientOptions=[...clients,...records.filter(r=>r.kind==='project'&&r.body?.contactDirectoryWorkspace&&!clients.some(c=>c.project===r.id)).map(r=>({id:r.id,project:r.id}))]
    .flatMap(client=>{
      const source=sourceBody(client,sourceFor(client,records,discoveries));
      const name=source?.client||source?.name;
      return name?[{id:client.id,name}]:[];
    }).sort((a,b)=>a.name.localeCompare(b.name));
  const [error,setError]=useState(''),[refresh,setRefresh]=useState(0),[tasks,setTasks]=useState([]);
  useEffect(()=>{
    let active=true;
    setLoading(true);setEvents([]);setError('');
    const range={start:central(day+'T00:00'),end:central(dayAfter(day,7)+'T00:00')};
    setOutlookStatus(null);
    Promise.allSettled([calendar('list',range),calendar('outlook_list',range)]).then(([google,outlook])=>{
      if(!active)return;
      setConnected(google.status==='fulfilled'?google.value.connected:null);
      if(google.status==='rejected')setError(google.reason.message);
      setOutlookStatus(outlook.status==='fulfilled'?outlook.value.status:'Outlook unavailable');
      const combined=mergeCalendars(google.value?.events||[],outlook.value?.events||[]);
      setEvents(combined);
      setSelected(prior=>prior?combined.find(event=>event.id===prior.id)||null:null);
      setLoading(false);
    });
    return ()=>{active=false;};
  },[day,refresh]);
  useEffect(()=>{
    if(!sb)return;
    let active=true;
    sb.from('kari_meeting_notes').select('event_id,title,followups').order('updated_at',{ascending:false}).limit(100)
      .then(r=>{if(active&&!r.error)setTasks(r.data.flatMap(row=>row.followups.filter(t=>!t.done).map(t=>({...t,meeting:row.title,eventId:row.event_id}))));});
    return ()=>{active=false;};
  },[refresh]);
  useEffect(()=>{
    if(!sb)return;
    let active=true;
    setContactQueue(null);setQueueError('');
    sb.from('kari_contacts').select('id,display_name,next_action,follow_up_on,version')
      .is('archived_at',null).in('follow_up_status',['Needs follow-up','Scheduled','Waiting','Not started'])
      .lte('follow_up_on',queueThrough).order('follow_up_on').order('display_name').limit(200)
      .then(({data,error})=>{
        if(!active)return;
        if(error)setQueueError('Contact follow-ups could not load.');
        else setContactQueue(data);
      });
    return ()=>{active=false;};
  },[queueThrough,refresh]);
  const meetingTasks=tasks.filter(task=>task.eventId!==novemberPlan.id);
  function showMeeting(event){
    setQuick(null);setForm(null);setSelected(event);
    if(window.matchMedia('(max-width: 800px)').matches)desk.current?.scrollIntoView({block:'start'});
  }
  useEffect(()=>{const id=new URLSearchParams(location.search).get('meeting');const target=events.find(e=>e.id===id);if(target&&!openedMeeting.current){openedMeeting.current=true;showMeeting(target);}},[events]);
  const visible=events.filter(e=>dayOf(e)===day||(dayOf(e)<day&&(e.end.date?ends(e)>day:ends(e)>=day)));
  const now=Date.now();
  const next=events.find(e=>e.start.dateTime&&Date.parse(e.end.dateTime)>now);
  const nextId=next?.id;
  useEffect(()=>{
    setNextClient(null);
    if(!sb||!nextId)return;
    let active=true;
    sb.from('kari_meeting_notes').select('client_key').eq('event_id',nextId).maybeSingle()
      .then(({data})=>{if(active)setNextClient(data?.client_key||null);});
    return ()=>{active=false;};
  },[nextId,refresh]);
  const nextClientName=clientOptions.find(client=>client.id===nextClient)?.name;
  async function completeContact(contact){
    if(completing)return;
    setCompleting(contact.id);setQueueError('');
    try {
      await contactsApi.action(contact,'follow-up','Completed from KARI Today. Outreach is tracked separately.',{
        follow_status:'Complete',next_action:contact.next_action,due_on:contact.follow_up_on
      },crypto.randomUUID());
      setContactQueue(current=>current.filter(item=>item.id!==contact.id));
    }catch(error){setQueueError(error.message);}
    finally{setCompleting(null);}
  }
  function newAppointment(){
    if(connected!==true){window.open('https://calendar.google.com/calendar/u/0/r/eventedit','_blank','noopener,noreferrer');return;}
    setQuick(null);setSelected(null);setForm({title:'',location:'',start:day+'T09:00',end:day+'T09:30',requestId:crypto.randomUUID()});
  }
  function openQuick(kind){
    setSelected(null);setForm(null);
    setQuick({id:'quick-'+crypto.randomUUID(),summary:kind==='task'?'Daily task':'Private note',kind,start:{date:day}});
  }
  function changeDay(value){if(value){setDay(value);setSelected(null);setForm(null);}}
  async function connect(){
    try { const data=await calendar('connect'); window.location.assign(data.url); }
    catch(e){setError(e.message);}
  }
  async function connectOutlook(){
    try{const data=await calendar('outlook_connect');window.location.assign(data.url);}
    catch(error){setError(error.message);}
  }
  return <section className={'daily-work'+(new URLSearchParams(location.search).get('meeting')?' daily-meeting-focus':'')}>
    <p><a className="button-link" href="#Calendar">Open week calendar & commitments</a></p><header className="daily-hero"><div><h1>{Number(localInput(Date.now()).slice(11,13))<12?'Good morning':'Welcome'}, Kari!</h1></div><time dateTime={today}>{dateTitle.format(new Date(today+'T12:00:00Z'))}</time><a href="#Email">Open inbox ↗</a></header>
    {new URLSearchParams(location.search).get('calendar')==='attention'&&connected!==true&&<p className="notice">Google did not finish connecting. Check the account and Calendar permissions, then try again.</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="daily-grid">
      <div className="daily-stack">
        <div className="daily-card daily-glance"><h3>Today at a Glance</h3><div className="daily-counts">
          <span><strong>{day===today&&(connected||outlookStatus==='Connected')&&!loading?visible.length:'—'}</strong>Appointments</span>
          <span><strong>{contactQueue===null?'—':tasks.length+contactQueue.length}</strong>Open follow-ups</span>
          <span><strong>{priorities.length}</strong>Urgent projects</span>
        </div></div>
        <div className="daily-card"><div className="daily-heading"><h3>Schedule</h3><button onClick={()=>setRefresh(n=>n+1)} disabled={loading}>Refresh</button></div>
        <div className="daily-controls"><button onClick={()=>changeDay(dayAfter(day,-1))} aria-label="Previous day">‹</button><input type="date" aria-label="Schedule date" value={day} onChange={e=>changeDay(e.target.value)}/><button onClick={()=>changeDay(dayAfter(day,1))} aria-label="Next day">›</button><button onClick={()=>changeDay(today)}>Today</button></div>
        {loading&&<p role="status">Checking Google Calendar…</p>}
        {!loading&&connected!==true&&<div><p>{error?'Calendar needs attention.':'Connect Google Calendar to see your schedule.'}</p><button className="primary" onClick={connect}>Connect Google Calendar</button><p><a href="https://calendar.google.com/" target="_blank" rel="noreferrer">Open Google Calendar ↗</a></p></div>}
        {!loading&&<p className="daily-source-status">Google: {connected?'Primary calendar':'Not connected'} · Outlook: {outlookStatus==='Approval required'?'Ready to connect':outlookStatus}</p>}
        {!loading&&['Approval required','Authorization needs attention','Disconnected'].includes(outlookStatus)&&<button onClick={connectOutlook}>Connect Outlook</button>}
        {!loading&&(connected||outlookStatus==='Connected')&&<><div className="daily-heading"><span>Central time</span><button className="primary" onClick={newAppointment}>Add appointment</button></div>
          {!visible.length&&<p>No appointments on this day.</p>}
          {visible.map(e=><button className="daily-event" aria-pressed={selected?.id===e.id} key={e.id} onClick={()=>showMeeting(e)}>
            <span>{e.start.date?'All day':clock.format(new Date(e.start.dateTime))}</span><strong>{e.summary||'Untitled appointment'}</strong><small>{sourceLabel(e)}{e.location&&!meetingUrl(e)?' · '+e.location:''}</small>
          </button>)}
        </>}
        </div>
      </div>
      <div className="daily-card daily-desk" ref={desk}>
        {next&&selected?.id!==next.id&&<section className="daily-spotlight" aria-label="Next appointment">
          <span className="daily-next-badge">{Date.parse(next.start.dateTime)<=now?'In progress':'Next Up'}</span>
          <h2>{next.summary||'Untitled appointment'}</h2>
          <p>{dayOf(next)===today?'Today':dateTitle.format(new Date(dayOf(next)+'T12:00:00Z'))} · {clock.format(new Date(next.start.dateTime))} – {clock.format(new Date(next.end.dateTime))}</p>
          <p className="daily-source-status">{sourceLabel(next)}</p>{nextClientName&&<p className="daily-spotlight-client">{nextClientName}</p>}
          <div className="daily-controls">
            <button className="primary" onClick={()=>showMeeting(next)}>Open appointment</button>
            <AppointmentLinks event={next}/>
            {nextClientName&&<a href={'/?client='+encodeURIComponent(nextClient)+'&section=meetings#Clients'}>Client workspace ↗</a>}
          </div>
        </section>}
        {form?<AppointmentForm key={form.requestId||form.id} initial={form} onCancel={()=>setForm(null)} onSaved={()=>{setForm(null);setRefresh(n=>n+1);}}/>:
          quick?.kind==='draft'?<QuickDraft/>:
          quick?<Meeting key={quick.id} event={quick} onSaved={()=>setRefresh(n=>n+1)}/>:
          selected?<Meeting key={selected.id} event={selected} clientOptions={clientOptions} clientError={clientError} onEdit={()=>setForm({id:selected.id,etag:selected.etag,title:selected.summary||'',location:selected.location||'',start:localInput(selected.start.dateTime),end:localInput(selected.end.dateTime)})} onSaved={()=>setRefresh(n=>n+1)}/>:
          <section className="daily-attention">
            <div className="daily-heading"><h3>Needs Attention</h3><a href="#Contacts">Contacts ↗</a></div>
            {queueError&&<p role="alert">{queueError}</p>}
            {!contactQueue&&!queueError&&<p role="status">Loading contact follow-ups…</p>}
            {contactQueue?.length===0&&!meetingTasks.length&&<p>No due contact follow-ups or open meeting tasks.</p>}
            <ul className="daily-list">
              {contactQueue?.map(contact=><li key={contact.id}>
                <div className="daily-contact-row">
                  <input type="checkbox" aria-label={'Complete follow-up for '+contact.display_name} checked={false}
                    disabled={!!completing} onChange={()=>completeContact(contact)}/>
                  <div>
                    <a href={'/?contact='+encodeURIComponent(contact.id)+'#Contacts'}>{contact.display_name}</a>
                    <p>{contact.next_action||'Review follow-up'}</p>
                    <small>{contact.follow_up_on<today?'Overdue':contact.follow_up_on===today?'Due today':contact.follow_up_on===dayAfter(today,1)?'Due tomorrow':'Upcoming'} · {dateTitle.format(new Date(contact.follow_up_on+'T12:00:00Z'))}</small>
                  </div>
                </div>
              </li>)}
              {meetingTasks.map(task=><li key={task.id}>
                <button className="button-link" onClick={()=>setQuick({id:task.eventId,summary:task.meeting,kind:'task',start:{date:day}})}>{task.text}</button>
                <small>{task.meeting}</small>
              </li>)}
            </ul>
          </section>}
      </div>
      <div className="daily-stack">
        <div className="daily-card">
          <div className="daily-heading"><h3>Earlier unfinished checklist</h3>
            <button aria-expanded={checklistOpen} onClick={()=>setChecklistOpen(open=>!open)}>{checklistOpen?'Close checklist':'Open checklist'}</button>
          </div>
          {checklistOpen&&<Meeting event={{...novemberPlan,summary:'Earlier unfinished checklist — November 12'}} onSaved={()=>setRefresh(n=>n+1)} tasksOnly/>}
        </div>
        <div className="daily-card"><h3>Today’s Priorities</h3>{priorities.length?<ul className="daily-list">{priorities.slice(0,5).map(p=><li key={p.id}><button onClick={()=>onOpenProject(p)}>{p.body.name}</button>{p.body.nextAction&&<small>{p.body.nextAction}</small>}</li>)}</ul>:<p>No urgent projects.</p>}</div>

        <div className="daily-card daily-outreach"><h3>Weekly Outreach</h3>
          <p><strong>33</strong> people per week</p><small>Verified outreach totals pending.</small>
        </div>
        <div className="daily-card"><h3>Quick Create</h3><div className="daily-quick">
          <button onClick={newAppointment}>Appointment</button><button onClick={()=>openQuick('task')}>Task</button>
          <button onClick={()=>openQuick('note')}>Note</button><button onClick={()=>{setForm(null);setSelected(null);setQuick({kind:'draft',id:'draft'});}}>Email Draft</button>
        </div></div>
      </div>
    </div>
  </section>;
}

function openTaskPhoto(file){
  if(file.type!=='image/jpeg')return;
  const bytes=Uint8Array.from(atob(file.data),char=>char.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:file.type}));
  const link=document.createElement('a');
  link.href=url;
  link.download=file.name+'.jpg';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function AppointmentLinks({event}){
  const location=event.location?.trim();
  const address=location&&!/^[a-z][a-z0-9+.-]*:\/\//i.test(location)?location:null;
  const meetingLink=meetingUrl(event);
  const googleCalendarLink=event.source==='outlook'?null:googleLink(event.htmlLink,'www.google.com')||googleLink(event.htmlLink,'calendar.google.com');
  const outlookWeb=event.source==='outlook'?event.htmlLink:event.outlookLink;
  const outlookLink=['outlook.office.com','outlook.office365.com','outlook.cloud.microsoft','outlook.live.com'].map(host=>googleLink(outlookWeb,host)).find(Boolean);
  return <>
    {meetingLink&&<a className="daily-action" href={meetingLink} target="_blank" rel="noreferrer">{meet(event)?'Join Google Meet':'Join meeting'} ↗</a>}
    {address&&<a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(address)} target="_blank" rel="noreferrer">Directions ↗</a>}
    {googleCalendarLink&&<a href={googleCalendarLink} target="_blank" rel="noreferrer">Open in Google Calendar ↗</a>}
    {outlookLink&&<a href={outlookLink} target="_blank" rel="noreferrer">Open in Outlook ↗</a>}
  </>;
}

export function AppointmentForm({initial,onCancel,onSaved}) {
  const [form,setForm]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function save(e){
    e.preventDefault();setBusy(true);setError('');
    try { await calendar('save',{...form,start:central(form.start),end:central(form.end)});onSaved(); }
    catch(e){setError(e.message);} finally{setBusy(false);}
  }
  return <form onSubmit={save}><h3>{form.id?'Edit appointment':'New appointment'}</h3><p>Times are Central. Google Calendar applies your calendar’s default reminders.</p>
    {error&&<p role="alert">{error}</p>}
    {['title','location','start','end'].map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<input required={key!=='location'} type={key==='start'||key==='end'?'datetime-local':'text'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
    <div className="daily-controls"><button className="primary" disabled={busy}>Save to Google Calendar</button><button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}

const verifiedTaskContext = {}; // Personal call context excluded.

function TaskDetails({task,busy,onSave,context}) {
  const [text,setText]=useState(task.text);
  const [note,setNote]=useState(task.note||'');
  const [due,setDue]=useState(task.due||'');
  return <details className="daily-task-details">
    <summary>Task details</summary>
    {context&&<section aria-label="Verified call information">
      <strong>{context.contact}</strong>
      <p><a href={'tel:+1'+context.phone.replaceAll('-','')}>Call {context.phone}</a></p>
      <p>{context.purpose}</p>
      <p>{context.unresolved}</p>
      <a href={context.source} target="_blank" rel="noreferrer">Official contact information</a>
      <p><small>Public contact verified November 12, 2026</small></p>
    </section>}
    <form onSubmit={e=>{e.preventDefault();if(text.trim())onSave({text:text.trim(),note,due});}}>
      <label>Task name<input value={text} maxLength={500} onChange={e=>setText(e.target.value)}/></label>
      <label>Task note<textarea value={note} rows={3} maxLength={10000} onChange={e=>setNote(e.target.value)}/></label>
      <label>Follow-up date<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
      <button disabled={busy||!text.trim()}>Save task details</button>
    </form>
  </details>;
}
export function Meeting({event,onEdit,onSaved,clientOptions,clientError,tasksOnly=false}) {
  const noteInput=useRef(null),followUpInput=useRef(null);
  const title=event.summary||'Untitled appointment';
  const [savedClient,setSavedClient]=useState(null);
  const [notes,setNotes]=useState(null),[version,setVersion]=useState(0),[task,setTask]=useState('');
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[thread,setThread]=useState(null),[threads,setThreads]=useState(null);
  const [mailStatus,setMailStatus]=useState(''),[draft,setDraft]=useState('');
  const people=(event.attendees||[]).filter(a=>!a.self&&/^[\w.!#$%&'*+\/=?^{}|~-]+@[\w.-]+\.[a-z]{2,}$/i.test(a.email)).slice(0,10);
  useEffect(()=>{
    let active=true;
    sb.from('kari_meeting_notes').select('note,followups,version,client_key,preparation').eq('event_id',event.id).maybeSingle().then(r=>{
      if(!active)return;
      if(r.error){setStatus(r.error.message);return;}
      setNotes(r.data||{note:'',followups:event.tasks||[]});
      setSavedClient(r.data?.client_key||null);
      setVersion(r.data?.version||0);
    });
    return ()=>{active=false;};
  },[event.id]);
  async function save(next=notes){
    setBusy(true);setStatus('');
    try {
      const row={event_id:event.id,title,note:next.note,followups:next.followups,client_key:next.client_key||null,preparation:next.preparation||null,version:version+1,updated_at:new Date().toISOString()};
      const query=version?sb.from('kari_meeting_notes').update(row).eq('event_id',event.id).eq('version',version):sb.from('kari_meeting_notes').insert(row);
      const data=result(await query.select('version').maybeSingle());
      if(!data)throw Error('Notes changed in another session. Copy your draft before refreshing.');
      setNotes(next);setSavedClient(next.client_key||null);setVersion(data.version);setStatus('Private notes saved.');onSaved?.();return true;
    }catch(e){setStatus(e.message);return false;}finally{setBusy(false);}
  }
  async function searchMail(){
    setMailStatus('Searching Gmail…');
    try{
      const search='{'+people.flatMap(p=>['from:'+p.email,'to:'+p.email]).join(' ')+'}';
      const data=await mailRequest('browse',{clientKey:'inbox',accountId:'gmail',folder:'all',search});
      setThreads(data.threads);setMailStatus('');
    }catch(e){setMailStatus(e.message);}
  }
  async function openThread(id){
    try{setThread(await mailRequest('open_thread',{clientKey:'inbox',accountId:'gmail',threadId:id}));}
    catch(e){setMailStatus(e.message);}
  }
  async function saveDraft(){
    try{
      await mailRequest('save_draft',{clientKey:'inbox',accountId:'gmail',payload:{to:people.map(p=>p.email),cc:[],subject:'Follow-up: '+title.slice(0,480),body:draft}});
      setDraft('');setMailStatus('Draft saved in Email for review.');
    }catch(e){setMailStatus(e.message);}
  }

  return <>{event.kind!=='plan'&&<h3>{title}</h3>}{!event.kind&&<p className="daily-source-status">{sourceLabel(event)}</p>}{event.location&&<p>{event.location}</p>}
    {event.kind!=='plan'&&<div className="daily-controls">
      <AppointmentLinks event={event}/>
      {clientOptions&&savedClient&&<a href={'/?client='+encodeURIComponent(savedClient)+'&section=meetings#Clients'}>Open client meeting notes ↗</a>}
      {editable(event)&&<button onClick={onEdit}>Edit appointment</button>}
    </div>}
    {!event.kind&&<details className="daily-details"><summary>Appointment details</summary>
      <p>{event.start.date?'All day':clock.format(new Date(event.start.dateTime))+' – '+clock.format(new Date(event.end.dateTime))}</p>
      {event.description&&<p className="daily-message">{event.descriptionIsText?event.description:new DOMParser().parseFromString(event.description,'text/html').body.textContent}</p>}
      {people.length>0&&<ul>{people.map(person=><li key={person.email}>{person.displayName||person.email}</li>)}</ul>}
    </details>}
    {!tasksOnly&&notes?.preparation&&<MeetingPreparation eventId={event.id} prep={notes.preparation} busy={busy} onChange={preparation=>setNotes({...notes,preparation})} onSave={preparation=>save({...notes,preparation})} onPromote={preparation=>save({...notes,preparation,followups:agreedMeetingTasks(notes.followups,preparation,event.id)})}/>}
    {!tasksOnly&&<h4>{event.kind?'Private notes':'Private meeting notes'}</h4>}
    {notes&&<>{!tasksOnly&&<>
      {clientOptions&&<label>Client workspace<select value={notes.client_key||''} disabled={busy} onChange={e=>setNotes({...notes,client_key:e.target.value||null})}>
        <option value="">No client linked</option>
        {notes.client_key&&!clientOptions.some(client=>client.id===notes.client_key)&&<option value={notes.client_key}>{notes.client_key}</option>}
        {clientOptions.map(client=><option key={client.id} value={client.id}>{client.name}</option>)}
      </select></label>}
      {clientError&&<p role="status">{clientError}</p>}
      <textarea ref={noteInput} aria-label="Private meeting notes" disabled={busy} rows={5} maxLength={30000} value={notes.note} onChange={e=>setNotes({...notes,note:e.target.value})}/>
      <div className="daily-controls">
        <button disabled={busy} onClick={()=>save()}>Save notes</button>
        <button disabled={busy||!notes.note.trim()} onClick={()=>{
          const input=noteInput.current;
          const selection=notes.note.slice(input.selectionStart,input.selectionEnd).trim();
          setTask((selection||notes.note.split('\n').find(line=>line.trim())||'').trim().slice(0,500));
          followUpInput.current?.focus();
        }}>Use notes for follow-up</button>
      </div></>}
      {event.kind!=='plan'&&<h4>Follow-ups</h4>}
      {notes.followups.map(task=><div key={task.id}>
        <label className="daily-task"><input type="checkbox" checked={task.done} disabled={busy}
          onChange={()=>save({...notes,followups:notes.followups.map(item=>item.id===task.id?{...item,done:!item.done}:item)})}/>{task.text}</label>
        <TaskDetails task={task} busy={busy} context={event.id===novemberPlan.id?verifiedTaskContext[task.id]:undefined}
          onSave={updates=>save({...notes,followups:notes.followups.map(item=>item.id===task.id?{...item,...updates}:item)})}/>
        {task.attachments?.map(file=><button type="button" className="button-link" key={file.name} onClick={()=>openTaskPhoto(file)}>{file.name}</button>)}
        {task.relatedProject&&<a className="daily-action" href={'/?project='+encodeURIComponent(task.relatedProject)+'#Projects'}>Open related work</a>}
      </div>)}
      {event.kind!=='plan'&&<form className="daily-controls" onSubmit={async e=>{e.preventDefault();if(task.trim()&&await save({...notes,followups:[...notes.followups,{id:crypto.randomUUID(),text:task.trim(),done:false}]}))setTask('');}}>
        <input ref={followUpInput} aria-label="New follow-up" placeholder="What needs to happen next?" value={task} maxLength={500} onChange={e=>setTask(e.target.value)}/><button disabled={busy||!task.trim()}>Add follow-up</button>
      </form>}</>}
    {status&&<p role="status">{status}</p>}
    {!event.kind&&<h4>Related email</h4>}
    {event.kind?null:people.length?<><button onClick={searchMail}>Find email with attendees</button>
      {threads&&(!threads.length?<p>No matching conversations.</p>:<ul>{threads.map(t=><li key={t.provider_id}><button onClick={()=>openThread(t.provider_id)}>{t.subject}</button></li>)}</ul>)}
      {thread&&<details open><summary>{thread.subject}</summary>{thread.messages.map(m=><article key={m.id}><strong>{m.from}</strong><p className="daily-message">{m.text}</p></article>)}</details>}
      <label>Follow-up email draft<textarea rows={3} maxLength={100000} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
      <button disabled={!draft.trim()} onClick={saveDraft}>Save draft in Email</button></>:<p>No other attendees listed. <a href="#Email">Open inbox</a></p>}
    {mailStatus&&<p role="status">{mailStatus}</p>}
  </>;
}


function QuickDraft(){
  const [to,setTo]=useState(''),[subject,setSubject]=useState(''),[body,setBody]=useState('');
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false);
  async function save(event){
    event.preventDefault();
    setBusy(true);setStatus('');
    try {
      await mailRequest('save_draft',{clientKey:'inbox',accountId:'gmail',payload:{to:to.split(',').map(value=>value.trim()),cc:[],subject,body}});
      setTo('');setSubject('');setBody('');setStatus('Draft saved in Email.');
    } catch(error){setStatus(error.message);}
    finally{setBusy(false);}
  }
  return <form onSubmit={save}><h3>New email draft</h3>
    <label>To<input type="email" multiple required value={to} onChange={e=>setTo(e.target.value)}/></label>
    <label>Subject<input required maxLength={500} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <label>Message<textarea required rows={6} maxLength={100000} value={body} onChange={e=>setBody(e.target.value)}/></label>
    <button className="primary" disabled={busy}>Save draft in Email</button>{status&&<p role="status">{status}</p>}
  </form>;
}

