import React,{useMemo,useState} from 'react';
import {launcherEntries,findApps} from './app-launcher.mjs';
import './apps-launcher.css';
export default function AppsLauncher({records,search='',onEdit,onAdd,compact=false}){
 const [section,setSection]=useState('Main');const entries=useMemo(()=>launcherEntries(records),[records]);
 const visible=compact?entries.filter(e=>e.featured&&!e.archived).slice(0,6):findApps(entries,search,section);
 const checked=value=>value?new Date(value).toLocaleDateString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric'}):'Not checked';
 return <section className={'apps-launcher'+(compact?' apps-compact':'')} aria-label="Websites and apps">
  <div className="row between"><div>{compact?<h2>Open your websites & apps</h2>:<p>One place to open your software, websites and client workspaces. These links use the existing inventory. Each destination keeps its own sign-in and permissions.</p>}</div>{compact?<a className="apps-all" href="#Websites%20%26%20Apps">All websites & apps →</a>:<button onClick={onAdd}>+ Add website or app</button>}</div>
  {!compact&&<><nav className="apps-filters" aria-label="Website and app filters">{['Main','App','Website','Client workspace','Tools','Needs attention','Archived','All'].map(s=><button key={s} aria-pressed={section===s} onClick={()=>setSection(s)}>{s==='Main'?'Your websites & apps':s==='App'?'Apps':s==='Website'?'Websites':s==='Client workspace'?'Client workspaces':s}</button>)}</nav><p className="muted">{visible.length} shown · {entries.length} saved destinations · Search above by name, client or what it does. Checks are dated observations, not a live monitor.</p></>}
  <div className="apps-grid">{visible.map(e=><article className={'app-card'+(e.archived?' app-archived':'')} key={e.id} data-app={e.id}>
   <div className="row between"><span className="eyebrow">{e.group}</span><span className="tag">{e.archived?'Older / archived':e.type}</span></div>
   <h3>{e.title}</h3><p className="app-description">{e.description||'Your existing saved destination.'}</p>
   {e.href?<a className="app-open primary" href={e.href} target="_blank" rel="noopener noreferrer">Open {e.title} ↗</a>:<p className="app-unavailable">{e.reason}</p>}
   {!compact&&<><p className="app-access">{e.access}</p><p className="muted">{e.check} · {checked(e.checkedAt)}</p>{e.reason&&e.href&&<p className="muted">{e.reason}</p>}<details><summary>Link details</summary><p className="muted">{e.href||'No opening link'}<br/>Source: {e.source}</p><button className="button-link" onClick={()=>onEdit({...e.row,body:{...e.row.body,name:e.title,url:e.href||e.row.body.url,launcher:{...e.row.body.launcher,title:undefined,url:undefined}}})}>Edit saved link</button></details></>}
  </article>)}</div>
  {!visible.length&&<p className="empty">No matching destination. Try another name or the All filter. Existing documents stay in Files & Resources.</p>}
 </section>;
}
