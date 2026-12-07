import React,{useRef,useState} from 'react';
import {previewDocument,previewScope,createPreviewRequest} from './nexus-preview.mjs';
export default function NexusPreview({definitions,renderWorkspace,onExit}){
 const [perspective,setPerspective]=useState('leadership'),[sample,setSample]=useState(()=>({doc:previewDocument(definitions),files:[],links:[]})),[busy,setBusy]=useState(false),[error,setError]=useState('');const current=useRef(sample);current.current=sample;
 function commit(next){current.current=next;setSample(next);}
 const request=useRef(null);if(!request.current)request.current=createPreviewRequest(()=>current.current,commit);
 const doc=previewScope(sample.doc,perspective),ids=new Set(doc.sections.flatMap(s=>s.questions.map(q=>q.id))),files=sample.files.filter(f=>ids.has(f.question_id));
 function update(next){const all=current.current;commit({...all,doc:perspective==='leadership'?next:{...all.doc,answers:{...all.doc.answers,...next.answers}}});}
 async function action(fn){setBusy(true);setError('');try{return await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 const props={initial:{id:'sample-preview',doc,version:1,updated_at:'2026-11-03T12:00:00Z',access_mode:perspective==='leadership'?'owner':'piece',assignment:perspective==='leadership'?undefined:{recipient:'SAMPLE Assigned Staff',department:'SAMPLE Shop'}},doc,files,links:perspective==='leadership'?sample.links:[],setFiles:updater=>{const all=current.current;commit({...all,files:typeof updater==='function'?updater(all.files):updater});},setLinks:updater=>{const all=current.current;commit({...all,links:typeof updater==='function'?updater(all.links):updater});},update,request:request.current,status:'Preview Mode · samples stay in this session only',error,busy,action,flush:async()=>true,conflict:false,recovery:null,token:perspective==='leadership'?'':'SAMPLE-STAFF',onRestore:()=>{},onUseCloud:()=>{},onExport:()=>setError('Preview Mode: no production export is created.'),onBack:onExit,previewContext:{perspective,onPerspective:setPerspective,onExit}};
 return renderWorkspace({...props,key:'preview-'+perspective});
}
