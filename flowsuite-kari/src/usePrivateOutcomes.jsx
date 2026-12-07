import {useEffect,useRef,useState} from 'react';
import {mergePlan} from './barometer-collaboration.mjs';
export default function usePrivateOutcomes({enabled,initial,request,storageKey}){
 const [drafts,setDrafts]=useState(initial?.drafts||[]),[status,setStatus]=useState(initial?.updated_at?'Private drafts saved to cloud':'Your private cloud workspace is ready'),[conflict,setConflict]=useState(null),[dirty,setDirty]=useState(false),[ready,setReady]=useState(!enabled);
 const ref=useRef({version:initial?.version||0,base:initial?.drafts||[],drafts:initial?.drafts||[],dirty:false,busy:false,conflict:null});
 const change=next=>{ref.current.drafts=next;ref.current.dirty=true;setDrafts(next);setDirty(true);setStatus('Saving private draft…');try{localStorage.setItem(storageKey,JSON.stringify({version:ref.current.version,base:ref.current.base,drafts:next}))}catch{setStatus('Device recovery unavailable; cloud save is still pending.')}};
 async function flush(){
  const r=ref.current;if(!enabled||r.busy||!r.dirty||r.conflict)return false;r.busy=true;const sending=structuredClone(r.drafts);
  try{const saved=await request('private_save',{drafts:sending,expected:r.version});r.version=saved.version;r.base=saved.drafts;
   if(JSON.stringify(r.drafts)===JSON.stringify(sending)){r.dirty=false;setDirty(false);localStorage.removeItem(storageKey);setStatus('Private drafts saved to cloud');}else{try{localStorage.setItem(storageKey,JSON.stringify({version:r.version,base:r.base,drafts:r.drafts}))}catch{}setStatus('Saving newer private changes…');}
   return true;
  }catch(e){if(e.privateConflict){r.conflict=e.shared;setConflict(e.shared);setStatus('Another device changed this draft. Review both versions.');}else setStatus(e.message+' Your draft remains on this device.');return false;}finally{r.busy=false;}
 }
 useEffect(()=>{if(!enabled)return;let active=true;
 request('private_get').then(saved=>{if(!active)return;const r=ref.current;r.version=saved.version;r.base=saved.drafts;r.drafts=saved.drafts;setDrafts(saved.drafts);setStatus(saved.updated_at?'Private drafts saved to cloud':'Your private cloud workspace is ready');
  try{const recovery=JSON.parse(localStorage.getItem(storageKey)||'null');if(recovery){const m=mergePlan(recovery.base||[],recovery.drafts,saved.drafts);if(m.conflicts.length){r.conflict=saved;r.dirty=true;setDirty(true);setConflict(saved);r.drafts=recovery.drafts;setDrafts(recovery.drafts);setStatus('Recover your device draft alongside the cloud version.');}else change(m.value)}}catch{setStatus('Device recovery could not be loaded; cloud drafts are available.');}setReady(true);
 }).catch(e=>{if(active)setStatus('Private drafts could not be loaded: '+e.message)});
 const timer=setInterval(()=>{if(ref.current.dirty)flush()},3000),leave=e=>{if(ref.current.dirty){e.preventDefault();e.returnValue=''}};addEventListener('beforeunload',leave);return()=>{active=false;clearInterval(timer);removeEventListener('beforeunload',leave)};
 },[enabled,storageKey]);

 useEffect(()=>{if(!enabled||!dirty)return;const timer=setTimeout(flush,650);return()=>clearTimeout(timer)},[drafts,enabled,dirty]);
 function keepBoth(){const r=ref.current,cloud=conflict.drafts||[],copies=r.drafts.filter(d=>!cloud.some(c=>JSON.stringify(c)===JSON.stringify(d))).map(d=>({...d,id:crypto.randomUUID(),name:d.name.slice(0,180)+' · device copy'}));r.version=conflict.version;r.base=cloud;r.conflict=null;setConflict(null);change([...cloud,...copies]);}
 async function refresh(){const r=ref.current;if(r.dirty||r.busy){setStatus('Save or resolve this device’s changes before refreshing.');return}try{const saved=await request('private_get');r.version=saved.version;r.base=saved.drafts;r.drafts=saved.drafts;setDrafts(saved.drafts);setStatus('Private cloud drafts refreshed');}catch(e){setStatus(e.message)}}
 return {drafts,change,flush,refresh,status,conflict,keepBoth,dirty,ready};
}
