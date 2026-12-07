import React, {useState} from 'react';
import {safeUrl} from './core.mjs';
import './client-task-checklist.css';

const statuses = ['Not started', 'In progress', 'Waiting', 'Complete'];
const peopleFor = owner => [...new Set((owner || '').split(/\s*\+\s*|;\s*/).map(part => part.split(/[—–]/)[0].trim().toLowerCase()).filter(Boolean))];
function sourceLabel(task) {
  const date = (task.sourceKey || task.id || '').match(/2026(\d{2})(\d{2})/);
  return date ? `${date[1]}/${date[2]}` : 'Source';
}

export default function ClientTaskChecklist({tasks, onChange, scheduleContext}) {
  const [expanded, setExpanded] = useState(null);
  const [filter, setFilter] = useState('Open');
  const [query, setQuery] = useState('');
  const [person, setPerson] = useState('all');
  const [sort, setSort] = useState('earliest');
  const people = [...new Set(tasks.flatMap(task => peopleFor(task.owner)))].sort();
  const change = (id, patch) => onChange(tasks.map(task => task.id === id ? {...task, ...patch} : task));
  function statusChange(task, status) {
    const patch = {status};
    if (status === 'Complete' && task.status !== 'Complete') {
      patch.statusBeforeComplete = task.status;
      patch.completedAt = new Date().toISOString();
      if (!task.evidence?.trim()) patch.evidence = `Marked complete by Kari in KARI on ${patch.completedAt}.`;
    } else if (status !== 'Complete') patch.completedAt = null;
    change(task.id, patch);
  }
  const visible = tasks.filter(task =>
    (filter === 'All' || (filter === 'Complete' ? task.status === 'Complete' : task.status !== 'Complete')) &&
    (person === 'all' || (person === 'unassigned' ? !task.owner?.trim() : peopleFor(task.owner).includes(person === 'mine' ? 'kari' : person))) &&
    [task.text, task.owner, task.evidence, task.sourceKey].join(' ').toLowerCase().includes(query.toLowerCase())
  ).sort((a,b) => sort === 'original' ? 0 : !a.due ? (b.due ? 1 : 0) : !b.due ? -1 : (sort === 'latest' ? -1 : 1) * a.due.localeCompare(b.due));
  return <section className="task-checklist" aria-label="Client task checklist">
    <div className="task-checklist-tools">
      <h3>Tasks <small>{tasks.filter(t => t.status !== 'Complete').length} open</small></h3>
      <input aria-label="Find client task" placeholder="Find a task or person…" value={query} onChange={e => setQuery(e.target.value)}/>
      <select aria-label="Task list view" value={filter} onChange={e => setFilter(e.target.value)}>{['Open', 'All', 'Complete'].map(value => <option key={value}>{value}</option>)}</select>
      <select aria-label="Filter tasks by person" value={person} onChange={e => setPerson(e.target.value)}><option value="all">Everyone</option><option value="mine">My tasks (Kari)</option>{people.map(name => <option key={name} value={name}>{name[0].toUpperCase()+name.slice(1)}</option>)}<option value="unassigned">Unassigned</option></select>
      <select aria-label="Sort tasks" value={sort} onChange={e => setSort(e.target.value)}><option value="earliest">Due: earliest first</option><option value="latest">Due: latest first</option><option value="original">Original order</option></select>
    </div>
    <div className="task-sheet-scroll" role="region" aria-label="Task rows" tabIndex={0}>
      <table className="task-sheet">
        <colgroup><col className="task-col-check"/><col/><col className="task-col-person"/><col className="task-col-date"/><col className="task-col-status"/><col className="task-col-source"/></colgroup>
        <thead><tr><th scope="col"><span className="task-sr-only">Done</span>✓</th><th scope="col">Task</th><th scope="col">Person</th><th scope="col" aria-sort={sort === 'original' ? 'none' : sort === 'earliest' ? 'ascending' : 'descending'}><button className="task-sort-due" aria-label="Reverse due date sort" onClick={() => setSort(sort === 'earliest' ? 'latest' : 'earliest')}>Due {sort === 'earliest' ? '↑' : sort === 'latest' ? '↓' : '↕'}</button></th><th scope="col">Status</th><th scope="col">Ref</th></tr></thead>
        <tbody>{visible.map(task => <React.Fragment key={task.id}>
          <tr className={task.status === 'Complete' ? 'task-is-complete' : ''}>
            <td><input type="checkbox" aria-label={`Complete task: ${task.text || 'Untitled'}`} checked={task.status === 'Complete'} onChange={e => statusChange(task, e.target.checked ? 'Complete' : task.statusBeforeComplete && task.statusBeforeComplete !== 'Complete' ? task.statusBeforeComplete : 'Not started')}/></td>
            <td><input className="task-title-input" aria-label={`Task: ${task.id}`} title={task.text} value={task.text || ''} onChange={e => change(task.id, {text:e.target.value})}/></td>
            <td><input aria-label={`Person: ${task.id}`} title={task.owner} value={task.owner || ''} placeholder="Unassigned" onChange={e => change(task.id, {owner:e.target.value})}/></td>
            <td><div className="task-due"><input type="date" aria-label={`Due: ${task.id}`} value={task.due || ''} title={task.timing || ''} onChange={e => change(task.id, {due:e.target.value, dueBasis:'owner-edited', timing:''})}/>{task.dueBasis === 'suggested-planning-target' && <span title={task.timing}>Target</span>}</div></td>
            <td><select aria-label={`Status: ${task.id}`} value={task.status || 'Not started'} onChange={e => statusChange(task,e.target.value)}>{statuses.map(status => <option key={status}>{status}</option>)}</select></td>
            <td><button className="task-ref" aria-label={`Details and source: ${task.id}`} aria-expanded={expanded === task.id} aria-controls={`task-detail-${task.id}`} onClick={() => setExpanded(expanded === task.id ? null : task.id)}>{sourceLabel(task)}{task.clientUpdates?.length>0?' •':''} <span aria-hidden="true">{expanded === task.id ? '−' : '+'}</span></button></td>
          </tr>
          {expanded === task.id && <tr className="task-detail-row" id={`task-detail-${task.id}`}><td colSpan={6}>
            <div className="task-detail-content">
              {scheduleContext&&<a className="button-link" href={'/?work='+encodeURIComponent(scheduleContext+':'+task.id)+'&schedule=1#Calendar'}>Schedule work</a>}<label>Full task<textarea aria-label={`Full task: ${task.id}`} value={task.text || ''} onChange={e => change(task.id,{text:e.target.value})}/></label>
              <label>Evidence / source<textarea aria-label={`Evidence: ${task.id}`} value={task.evidence || ''} onChange={e => change(task.id,{evidence:e.target.value})}/></label>
              <div>{task.clientUpdates?.length>0&&<section aria-label="Client answers and progress"><h4>Client answers & progress</h4>{task.clientUpdates.map(u=><article key={u.id}><strong>{u.name} · {new Date(u.at).toLocaleString()} · {u.status}</strong><p style={{whiteSpace:'pre-wrap'}}>{u.answer||'Progress updated'}</p></article>)}</section>}{task.timing && <p>{task.timing}</p>}<small>Reference: {task.sourceKey || task.id}</small>{(task.sourceReferences || []).filter(ref => safeUrl(ref.url)).map(ref => <a className="button-link" key={ref.url} href={safeUrl(ref.url)} target="_blank" rel="noreferrer">Open meeting source</a>)}{task.completedAt && <p><small>Completed {new Date(task.completedAt).toLocaleString()}</small></p>}</div>
            </div>
          </td></tr>}
        </React.Fragment>)}{!visible.length && <tr><td colSpan={6} className="task-empty">{tasks.length ? 'No tasks in this view.' : 'No tasks yet.'}</td></tr>}</tbody>
      </table>
    </div>
    <button className="task-add" onClick={() => {setFilter('All');setQuery('');setPerson('all');onChange([...tasks,{id:crypto.randomUUID(),text:'',owner:'',due:'',status:'Not started',evidence:''}]);}}>+ Add task</button>
  </section>;
}
