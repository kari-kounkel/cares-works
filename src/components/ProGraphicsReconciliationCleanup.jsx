import {useState} from 'react';
export default function ProGraphicsReconciliationCleanup({client,book,rows,onClose,onRemoved,colors:N,buttonStyle}){
 const [selected,setSelected]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ids=rows.filter(r=>selected[r.id]).map(r=>r.id);
 async function remove(){
  if(!ids.length||busy||!window.confirm('Delete the selected duplicate leftovers from Notebook and Reconcile? Cleared records and recorded payments are protected.'))return;
  setBusy(true);setError('');try{
   const {data,error:failure}=await client.rpc('prographics_remove_unreconciled',{book,entry_ids:ids});if(failure)throw failure;
   if(data?.removed_ids?.length!==ids.length)throw Error('Removal was not confirmed. Your selection is retained.');
   const verify=await client.rpc('prographics_bank_visibility',{book,operation:'list',payload:{}});if(verify.error)throw verify.error;
   if(!ids.every(id=>verify.data.dismissed.includes(id)))throw Error('Removal could not be verified. Retry the same selection.');
   onRemoved();
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <div role="dialog" aria-label="Review outstanding transactions" style={{position:'fixed',inset:0,zIndex:240,background:'rgba(10,10,20,.5)',display:'flex',alignItems:'center',justifyContent:'center',padding:20}}><section style={{background:N.white,color:N.ink,borderRadius:12,padding:24,maxWidth:680,width:'100%'}}>
  <h2>Reconciliation saved</h2><p>These unchecked items remain outstanding. Keep real outstanding items; select only duplicates you want to delete from the working lists.</p>
  <div style={{maxHeight:'45vh',overflowY:'auto'}}>{rows.map(r=><label key={r.id} style={{display:'flex',gap:10,padding:8,borderBottom:'1px solid '+N.rule}}><input type="checkbox" checked={!!selected[r.id]} onChange={e=>setSelected(s=>({...s,[r.id]:e.target.checked}))}/><span>{r.entry_date} · {r.description}</span><b style={{marginLeft:'auto'}}>{new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(r.amount_cents)/100)}</b></label>)}</div>
  {error&&<p role="alert" style={{color:N.red}}>{error}</p>}
  <div style={{display:'flex',gap:12,marginTop:16}}><button disabled={busy} onClick={onClose} style={buttonStyle(N.blueDark)}>Keep outstanding / Close</button><button disabled={busy||!ids.length} onClick={remove} style={buttonStyle(N.red)}>{busy?'Saving…':'Delete selected duplicates'}</button></div>
 </section></div>;
}
