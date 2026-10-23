import {isClearedEntry} from './prographicsEditing.js';
export async function classificationRequest(client,org,operation,payload={}){
 const {data,error}=await client.rpc('prographics_classifications',{org,operation,payload});
 if(error)throw Error(error.message||'The category could not be saved. Your selection is still here.');
 return data;
}
export function classificationMemory(row,rows,records=[],review={}){
 const byId=new Map(records.map(c=>[c.entry_id,c]));const own=byId.get(row.id)?.category||row.category||(review.decisions||[]).find(d=>d.bank_id===row.id)?.category;if(own)return own;
 const normalize=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
 const prior=rows.filter(r=>r.id!==row.id&&r.direction===row.direction&&normalize(r.description)===normalize(row.description)&&(byId.get(r.id)?.category||r.category)).sort((a,b)=>String(b.entry_date).localeCompare(String(a.entry_date)));
 return prior.length?(byId.get(prior[0].id)?.category||prior[0].category):null;
}
export function notebookBuckets(rows,review={},records=[],today){
 // Verified source associations reuse an already-cleared original. Source flags stay intact.
 // Categories, transaction age and suspected overlaps never imply bank clearing.
 const date=today||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date());const month=date.slice(0,7)+'-01';
 const groups=new Map(),duplicateIds=new Set();for(const r of rows){const key=[r.account_id,r.entry_date,r.direction,r.amount_cents,String(r.description||'').trim().toLowerCase()].join('|');const ids=groups.get(key)||[];ids.push(r.id);groups.set(key,ids);}for(const ids of groups.values())if(ids.length>1)ids.forEach(id=>duplicateIds.add(id));
 const dismissed=new Set(review.visibility?.dismissed||[]);
 const linkedSources=new Set((review.visibility?.source_relationships||[]).map(link=>link.source_id));
 const removedSources=new Set((review.providerChanges||[]).filter(event=>event.kind==='removed').map(event=>event.source_hash));
 const result={current:[],historical:[],handled:[],duplicates:[],all:rows.map(r=>r.id)};
 for(const r of rows){if(linkedSources.has(r.id)||dismissed.has(r.id)||removedSources.has(r.source_hash))continue;if(isClearedEntry(r)){result.handled.push(r.id);continue;}result.current.push(r.id);if(String(r.entry_date||'')<month)result.historical.push(r.id);if(duplicateIds.has(r.id))result.duplicates.push(r.id);}
 return result;
}
