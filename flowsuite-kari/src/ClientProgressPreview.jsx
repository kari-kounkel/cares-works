import React,{useState} from 'react';
import {clientProgress} from './client-progress.mjs';
import './client-progress-preview.css';

export default function ClientProgressPreview({workspace,onChange}){
  const [open,setOpen]=useState(false);
  const draft=workspace.clientReviewDraft;
  if(!draft)return null;
  const progress=clientProgress(workspace);
  const edit=patch=>onChange({...draft,...patch});
  const date=s=>s?new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'To confirm';
  return <section className="client-progress-preview" aria-label="Client progress preview">
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close Andrea preview':'Preview Andrea’s workspace'}</button>
    {open&&<>
      <p className="progress-private" role="status">{workspace.clientBarometer?.accessEnabled?"Client access enabled · selected shared information only":"Private preview for Kari · Not shared with Andrea"}</p><a className="button-link" href="/?barometerClient=bambooty&ownerPreview=1">Open Bambooty Barometer</a>
      <article className="progress-client-page" aria-label="Andrea preview content">
        <small>BAMBOOTY · OUR WORK TOGETHER</small>
        <h2>{progress.title}</h2><p>{progress.introduction}</p>
        <div className="progress-table-scroll"><table><thead><tr><th>Next step</th><th>Who</th><th>When</th><th>Progress</th></tr></thead><tbody>{progress.tasks.map(task=><tr key={task.id}><td>{task.title}</td><td>{task.owner}</td><td>{date(task.due)}{task.suggested&&<small>Suggested target</small>}</td><td>{task.status}</td></tr>)}</tbody></table></div>
      </article>
      <details className="progress-editor"><summary>Edit what Andrea will see</summary>
        <label>Page title<input aria-label="Client progress title" value={draft.title||''} onChange={e=>edit({title:e.target.value})}/></label>
        <label>Welcome<textarea aria-label="Client progress introduction" value={draft.introduction||''} onChange={e=>edit({introduction:e.target.value})}/></label>
        {(draft.items||[]).map((item,index)=><div className="progress-edit-item" key={item.taskId}><input type="checkbox" aria-label={'Include client task: '+item.taskId} checked={item.included!==false} onChange={e=>edit({items:draft.items.map((v,i)=>i===index?{...v,included:e.target.checked}:v)})}/><input aria-label={'Client task wording: '+item.taskId} value={item.title||''} onChange={e=>edit({items:draft.items.map((v,i)=>i===index?{...v,title:e.target.value}:v)})}/></div>)}
        <p>Owners, dates and progress come from the existing task list. This draft saves privately in KARI. Client access and replies are not enabled by this preview.</p>
      </details>
    </>}
  </section>;
}
