import React,{useState} from 'react';
import CaresInfinity from './CaresInfinity';
import {SignatureFooter} from './SignatureFooter';
export default function BambootyDocumentUpload({row,busy,error,notice,onUpload,onDownload,onRefresh}){
 const [file,setFile]=useState(null),[localError,setLocalError]=useState('');
 const docs=row.model?.documents||[],requests=row.model?.requests||[];
 return <main className="barometer-design cb-app" style={{maxWidth:960,margin:'0 auto',padding:'20px'}}>
 <header className="bd-header"><div className="bd-brand"><CaresInfinity/><strong>CARES<br/>Consulting</strong></div><div className="bd-client"><strong>Bambooty</strong><span>YOUR DOCUMENTS</span></div><small>{row.person.name}</small></header>
 <section className="cb-heading"><h1>Documents for Kari</h1><p>Upload the documents you have now. You can come back and add more later.</p></section>
 {(error||localError)&&<p className="cb-error" role="alert">{localError||error}</p>}{notice&&<p className="cb-notice" role="status">{notice}</p>}
 <section className="bd-panel"><h2>Add a document</h2><p>PDFs, photos, Word or Excel files. Up to 10 MB per file.</p><label>Choose document<input aria-label="Choose document to upload" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.xls,.xlsx,.docx" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]||null);setLocalError('');}}/></label>{file&&<p>{file.name}</p>}
 <button className="bd-glow" disabled={busy||!file} onClick={async()=>{if(!file)return;if(file.size>10485760){setLocalError('Choose a file up to 10 MB.');return;}setLocalError('');if(await onUpload(file))setFile(null);}}>{busy?'Uploading…':'Upload document'}</button></section>
 {!!requests.length&&<section className="bd-panel"><h2>Requested documents</h2>{requests.map(r=><p key={r.id}><strong>{r.name}</strong>{r.status&&<span> · {r.status}</span>}</p>)}</section>}
 <section className="bd-panel"><div className="bd-toolbar"><h2>Your uploaded documents</h2><button disabled={busy} onClick={onRefresh}>Refresh documents</button></div>{docs.length?<ul>{docs.map(d=><li key={d.id} style={{margin:'14px 0'}}><button onClick={()=>onDownload(d.id)}>{d.name}</button><small style={{display:'block',marginTop:4}}>{d.at?.slice(0,10)} · {d.by}</small></li>)}</ul>:<p>No documents uploaded yet.</p>}</section>
 <SignatureFooter product="Bambooty document workspace"/></main>;
}
