import {useEffect,useState} from 'react';

export default function ProGraphicsCitiStatementFiles({client,org,account}) {
 const [files,setFiles]=useState([]),[error,setError]=useState('');
 useEffect(()=>{let active=true;client.from('pg_bank_statements').select('id,period_start,period_end,original_name,object_path').eq('org_id',org).eq('account_id',account).order('period_end',{ascending:false}).then(({data,error})=>{if(active){if(error)setError('Statement PDFs could not load: '+error.message);else setFiles(data||[]);}});return()=>{active=false;};},[client,org,account]);
 async function open(file){const {data,error}=await client.storage.from('org-docs').createSignedUrl(file.object_path,300);if(error||!data?.signedUrl){setError('Statement could not open. '+(error?.message||'Please retry.'));return;}window.open(data.signedUrl,'_blank','noopener,noreferrer');}
 if(!files.length&&!error)return null;
 return <section aria-label="Uploaded Citi statements" style={{padding:'10px 16px',borderBottom:'1px solid #dce5ef'}}>{error&&<p role="alert">{error}</p>}{files.map(f=><div key={f.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'6px 0'}}><span>Statement {f.period_start} – {f.period_end}</span><button type="button" onClick={()=>open(f)} title={f.original_name}>Open PDF</button></div>)}</section>;
}
