import React,{useEffect,useState} from 'react';
export default function QuickBooksNotifications({request}){
 const [items,setItems]=useState([]),[error,setError]=useState(''),[checked,setChecked]=useState('');
 useEffect(()=>{let alive=true;async function load(){try{const rows=await request('list');if(alive){setItems(rows.filter(r=>r.doc.quickBooksConnection?.notifications?.some(n=>!n.readAt)));setChecked(new Date().toISOString());setError('');}}catch{if(alive)setError('QuickBooks notifications could not refresh; displayed information may be stale.');}}load();const timer=setInterval(load,60000);return()=>{alive=false;clearInterval(timer);};},[request]);
 if(!items.length&&!error)return null;
 return <section className="notice" aria-label="QuickBooks notifications"><h2>QuickBooks invitations</h2>{error&&<p role="alert">{error}</p>}{items.map(r=><p role="alert" key={r.id}>{r.doc.client}: client reports invitation sent. <a href={'/?discovery='+r.id+'#Field%20Discovery'}>Review invitation</a></p>)}<small>In-app notifications · last checked {checked?new Date(checked).toLocaleString():'Not checked'}. Checks every minute while this view is open.</small></section>;
}
