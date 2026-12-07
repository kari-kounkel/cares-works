import React,{useCallback,useEffect,useRef,useState} from 'react';

import {api,sb} from './api';

import {mailRequest} from './mail-api.mjs';

import {MAIL_ACCOUNT,replyAddresses,validateSignatureImage,signatureParts,splitSignature} from './mail-core.mjs';

import './email.css';

import MailFolders from './MailFolders.jsx';
import MailUnsubscribe from './MailUnsubscribe.jsx';

const senderKey=thread=>replyAddresses({replyTo:thread.from},'')[0]||thread.from?.trim().toLowerCase()||'Unknown sender';

const threadKey=thread=>thread.account+'-'+thread.provider_id;

function protectedThread(thread){

 const text=[thread.subject,thread.preview].join(' ');

 return thread.count>1||/^\s*(re|fw|fwd):/i.test(thread.subject)||/\b(order|receipt|invoice|payment|billing|refund|return|shipping|shipment|delivery|delivered|tracking|confirmation|reservation|appointment|statement|security|password|verification)\b/i.test(text);

}

function marketingCandidate(thread){

 return !protectedThread(thread)&&/\bunsubscribe\b/i.test(thread.preview||'')&&/\b(sale|discount|offer|newsletter|promotion|shop now|percent off)\b/i.test([thread.subject,thread.preview].join(' '));

}

const stamp=value=>value?new Date(value).toLocaleString():'Not yet';

const signedBody=(body,signature)=>signature.trim()?[body.trimEnd(),signature.trim()].filter(Boolean).join('\n\n'):body;

const imageSource=image=>image?'data:'+image.type+';base64,'+image.data:null;

const placedImage=parts=>parts.some(part=>part.kind==='image');

function FormattedText({parts,image,alt="Signature image"}){

 return parts.map((part,index)=>{

   if(part.kind==='image')return image?<img key={index} className="email-placed-logo" src={imageSource(image)} alt={alt}/>:null;

   if(part.kind==='bold')return <strong key={index}>{part.text}</strong>;

   if(part.kind==='italic')return <em key={index}>{part.text}</em>;

   if(part.href)return <a key={index} href={part.href} target="_blank" rel="noreferrer">{part.text}</a>;

   return <React.Fragment key={index}>{part.text}</React.Fragment>;

 });

}

function ApprovedBody({payload}){

 const {message,parts}=splitSignature(payload);

 return <><pre>{message}<FormattedText parts={parts} image={payload.signatureImage} alt="Signature image included in this email"/></pre>

   {payload.signatureImage&&!placedImage(parts)&&<img className="email-approved-image" src={imageSource(payload.signatureImage)} alt="Signature image included in this email"/>}</>;

}

function signatureMarkup(node){

 if(node.nodeType===Node.TEXT_NODE)return node.textContent;

 if(node.nodeType!==Node.ELEMENT_NODE)return '';

 if(node.tagName==='BR')return '\n';

 if(node.tagName==='IMG'&&node.dataset.logo)return '[logo]';

 const text=Array.from(node.childNodes,signatureMarkup).join('');

 if(!text.trim())return text;

 if(node.matches('b,strong'))return '**'+text+'**';

 if(node.matches('i,em'))return '*'+text+'*';

 if(node.tagName==='A'&&/^https?:\/\//i.test(node.href))return '['+node.textContent+']('+node.href+')';

 if(node.matches('div,p')&&node.previousSibling)return '\n'+text;

 return text;

}

const blank=()=>({to:'',cc:'',subject:'',body:'',threadId:null,replyId:null});

function contactRecipient(){try{const v=sessionStorage.getItem('kari-compose-contact')||'';return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:'';}catch{return '';}}

export default function EmailWorkspace({clientKey:initialClient='inbox',clientLocked=false,request:baseRequest=mailRequest}){

 const [filingRefs,setFilingRefs]=useState([]),[opening,setOpening]=useState(''),[openError,setOpenError]=useState(''),[lastMove,setLastMove]=useState(null);

 const updateFiling=useCallback(refs=>setFilingRefs(refs),[]);

 const [allAccounts,setAllAccounts]=useState(false);

 const [combined,setCombined]=useState(null);

 const [combinedError,setCombinedError]=useState('');

 const [senderSort,setSenderSort]=useState(false);

 const [marked,setMarked]=useState(new Set());

 const [selectionNotice,setSelectionNotice]=useState('');

 const [trashReview,setTrashReview]=useState(null);

 const [trashBusy,setTrashBusy]=useState(false);

 async function moveReviewedMail(){

   if(!trashReview?.length||trashBusy)return;

   setTrashBusy(true);

   const moved=new Set(),failures=[];

   try{

     for(const message of trashReview){

       try{

         const result=await baseRequest('trash_message',{accountId:message.account,clientKey:'inbox',messageId:message.messageId});

         if(result.confirmed!==true)throw Error('Provider did not confirm the move.');

         moved.add(threadKey(message));

       }catch(error){failures.push(message.subject+' · '+error.message);}

     }

     setCombined(previous=>previous?.filter(message=>!moved.has(threadKey(message))));

     setMarked(previous=>new Set([...previous].filter(key=>!moved.has(key))));

     setSelectionNotice([moved.size+' confirmed moved to Gmail Trash or Outlook Deleted Items.',...failures].join('\n'));

     setTrashReview(null);

   }finally{setTrashBusy(false);}

 }

 const senderGroups=new Map();

 for(const thread of (combined||[]).filter(t=>!filingRefs.some(r=>r.account_id===t.account&&r.provider_id===t.provider_id))){

   const key=senderSort?senderKey(thread):'';

   if(!senderGroups.has(key))senderGroups.set(key,[]);

   senderGroups.get(key).push(thread);

 }

 function markCampaigns(threads){

   const eligible=threads.filter(marketingCandidate);

   setMarked(previous=>new Set([...previous,...eligible.filter(thread=>thread.messageId).map(threadKey)]));

   setSelectionNotice(eligible.length?eligible.length+' likely marketing conversations selected for review.':'No likely marketing conversations matched.');

 }

 const pendingThread=useRef(null);

 const [connections,setConnections]=useState(false),[editorOpen,setEditorOpen]=useState(false);

 const [accountId,setAccountId]=useState(()=>!clientLocked&&new URLSearchParams(location.search).get('mailbox')==='microsoft'?'microsoft':'gmail'),[folder,setFolder]=useState('inbox'),[search,setSearch]=useState(''),[query,setQuery]=useState('');

 const request=useCallback((action,data={})=>baseRequest(action,{...data,accountId}),[baseRequest,accountId]);

 const provider=accountId==='microsoft'?'Microsoft 365':'Gmail',mailAccount=accountId==='microsoft'?'kari@caresmn.com':MAIL_ACCOUNT;

 const [connection,setConnection]=useState(null),[clientKey,setClientKey]=useState(initialClient),[loaded,setLoaded]=useState(null),[threadId,setThreadId]=useState(''),[draft,setDraft]=useState(null),[form,setForm]=useState(blank),[dirty,setDirty]=useState(false),[review,setReview]=useState(null),[approved,setApproved]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[contacts,setContacts]=useState(''),[since,setSince]=useState(''),[clientId,setClientId]=useState(''),[clientSecret,setClientSecret]=useState('');const alive=useRef(true),dirtyRef=useRef(false);dirtyRef.current=dirty;const activeClient=useRef(clientKey);activeClient.current=clientKey;const scope=accountId+'|'+clientKey+'|'+folder+'|'+query,activeScope=useRef(scope);activeScope.current=scope;

 const draftSignature=form.signatureMarkup&&form.body.endsWith(form.signatureMarkup)?form.signatureMarkup:'';

 const draftMessage=draftSignature?form.body.slice(0,-draftSignature.length).trimEnd():form.body;

 const inbox=clientKey==='inbox';

 useEffect(()=>{

   if(!allAccounts)return;

   let active=true;

   setCombined(null);setCombinedError('');setMarked(new Set());setSelectionNotice('');

   Promise.allSettled(['gmail','microsoft'].map(async account=>{

     const state=await baseRequest('status',{accountId:account});

     if(state.account.status!=='Connected')throw Error('Connection unavailable');

     const page=await baseRequest('browse',{accountId:account,clientKey:'inbox',folder:'inbox'});

     return page.threads.map(thread=>({...thread,account}));

   })).then(results=>{

     if(!active)return;

     setCombined(results.flatMap(result=>result.status==='fulfilled'?result.value:[]).sort((a,b)=>b.latest_at.localeCompare(a.latest_at)));

     const failed=results.flatMap((result,index)=>result.status==='rejected'?[index===0?'Gmail':'Microsoft 365']:[]);

     setCombinedError(failed.length?failed.join(' and ')+' could not load.':'');

   });

   return()=>{active=false;};

 },[allAccounts,baseRequest]);

 useEffect(()=>{

   const pending=pendingThread.current;

   if(!pending||pending.account!==accountId||!loaded||connection?.selectedAccount!==accountId)return;

   pendingThread.current=null;

   openThread(pending);

 },[loaded,connection,accountId]);

 function selectCombinedThread(thread){

   if(dirty&&!window.confirm('Switch conversations? Unsaved edits remain in device recovery.'))return;

   setAllAccounts(false);

   if(thread.account===accountId&&inbox&&loaded&&loaded.threads.some(row=>row.provider_id===thread.provider_id)){

     openThread(thread);return;

   }

   pendingThread.current=thread;

   setAccountId(thread.account);setClientKey('inbox');setFolder('inbox');setQuery('');setSearch('');

   if(thread.account===accountId&&inbox&&loaded){pendingThread.current=null;openThread(thread);}

 }

 const signatureId='email-signature-'+accountId;

 const [signatureRecord,setSignatureRecord]=useState(null);

 const [signatureReady,setSignatureReady]=useState(false);

 const [signaturePanel,setSignaturePanel]=useState(false);

 const [signatureInput,setSignatureInput]=useState('');

 const [signatureImageInput,setSignatureImageInput]=useState(null);

 const [signatureError,setSignatureError]=useState('');

 const [signatureSaving,setSignatureSaving]=useState(false);

 const composer=useRef(null),reader=useRef(null),signatureField=useRef(null);

 const signatureImage=signatureRecord?.id===signatureId?signatureRecord.body.image||null:null;

 const signature=signatureRecord?.id===signatureId?signatureRecord.body.text||'':'';

 useEffect(()=>{

   let active=true;

   setSignatureReady(false);setSignatureRecord(null);setSignatureInput('');setSignatureImageInput(null);setSignatureError('');

   if(!sb){setSignatureReady(true);return;}

   sb.from('kari_records').select('id,kind,body,version').eq('id',signatureId).maybeSingle().then(({data,error})=>{

     if(!active)return;

     if(error)setSignatureError(error.message);

     else{setSignatureRecord(data);setSignatureInput(data?.body.text||'');setSignatureImageInput(data?.body.image||null);}

     setSignatureReady(true);

   });

   return ()=>{active=false;};

 },[signatureId]);

 useEffect(()=>{

   if(editorOpen&&window.matchMedia('(max-width: 850px)').matches)composer.current?.scrollIntoView({block:'start'});

 },[editorOpen]);

 async function useSignatureImage(file){

   if(!file)return;

   setSignatureError('');

   try{

     if(file.size>102400)throw Error('Choose a PNG or JPEG under 100 KB.');

     const data=await new Promise((resolve,reject)=>{

       const reader=new FileReader();

       reader.onload=()=>resolve(String(reader.result).split(',')[1]);

       reader.onerror=()=>reject(Error('The image could not be read.'));

       reader.readAsDataURL(file);

     });

     setSignatureImageInput(validateSignatureImage({type:file.type,data}));

   }catch(error){setSignatureError(error.message);}

 }

 function chooseSignatureImage(event){

   const file=event.target.files?.[0];

   event.target.value='';

   void useSignatureImage(file);

 }

 function pasteSignature(event){

   const clipboard=event.clipboardData;

   const file=Array.from(clipboard.files).find(item=>item.type.startsWith('image/'));

   event.preventDefault();

   const plain=clipboard.getData('text/plain');

   if(plain)document.execCommand('insertText',false,plain);

   if(file){

     void useSignatureImage(file);

   }else if(/<img\b/i.test(clipboard.getData('text/html'))){

     setSignatureError('This copy contains an image link. Copy the picture itself or upload the image file.');

   }

 }

 useEffect(()=>{

   const editor=signatureField.current;

   if(!signaturePanel||!editor)return;

   editor.replaceChildren(...signatureParts(signatureInput).map(part=>{

     if(!part.kind)return document.createTextNode(part.text);

     const element=document.createElement({bold:'strong',italic:'em',link:'a',image:'img'}[part.kind]);

     if(part.kind==='image'){

       element.dataset.logo='true';element.alt='Signature image';element.contentEditable='false';

     }else{

       element.textContent=part.text;

       if(part.href)element.href=part.href;

     }

     return element;

   }));

 },[signaturePanel,signatureInput]);

 useEffect(()=>{

   const logo=signatureField.current?.querySelector('img[data-logo]');

   if(logo){

     const source=imageSource(signatureImageInput);

     if(source)logo.src=source;else logo.removeAttribute('src');

     logo.hidden=!source;

   }

 },[signaturePanel,signatureInput,signatureImageInput]);

 function formatSignature(kind){

   const editor=signatureField.current;

   if(!editor?.contains(window.getSelection()?.anchorNode))editor?.focus();

   if(kind==='link'){

     const address=window.prompt('Link address');

     if(address&&/^https?:\/\//i.test(address))document.execCommand('createLink',false,address);

     return;

   }

   document.execCommand(kind);

 }

 async function saveSignature(event){

   event.preventDefault();

   setSignatureSaving(true);setSignatureError('');

   try {

     const saved=await api.save({id:signatureId,kind:'settings',version:signatureRecord?.version||0,

       body:{name:provider+' email signature',text:signatureMarkup(signatureField.current).trim(),image:validateSignatureImage(signatureImageInput)}});

     setSignatureRecord(saved);setSignatureInput(saved.body.text);setNotice('Signature saved for '+mailAccount+'.');

   }catch(error){setSignatureError(error.message);}

   finally{setSignatureSaving(false);}

 }

 const localKey='kari-email-draft-'+accountId+'-'+clientKey;

 async function status(){const result=await request('status');if(activeScope.current===scope)setConnection({...result,selectedAccount:accountId});return result;}

 async function load(key=clientKey,live=false,pageToken=null){const data=await request(key==='inbox'&&live?'browse':'list',{clientKey:key,folder,search:query,pageToken});if(alive.current&&activeClient.current===key&&activeScope.current===scope){setLoaded(previous=>({...data,threads:data.threads.map(row=>{const cached=previous?.threads.find(t=>t.provider_id===row.provider_id&&t.messages?.length);return cached?{...row,messages:cached.messages,synced_at:cached.synced_at}:row})}));setContacts(data.client.addresses.join(', '));setSince(data.client.since_date);if(live)await status();}return data;}

 async function openThread(t){

  const requestedScope=scope;setThreadId(t.provider_id);setOpenError('');setOpening(t.provider_id);

  if(window.matchMedia('(max-width: 850px)').matches)requestAnimationFrame(()=>reader.current?.scrollIntoView({block:'start'}));

  try{if(inbox){const full=await request('open_thread',{clientKey,threadId:t.provider_id});if(activeScope.current!==requestedScope)return;setLoaded(previous=>({...previous,threads:[full,...(previous?.threads||[]).filter(row=>row.provider_id!==t.provider_id)]}));}}

  catch(e){if(activeScope.current===requestedScope)setOpenError(e.message);}

  finally{if(activeScope.current===requestedScope)setOpening('');}

 }

 async function moveMessage(message,restore=false){

  if(!restore&&!window.confirm('Move this message to '+(accountId==='microsoft'?'Outlook Deleted Items':'Gmail Trash')+'? It stays recoverable.'))return;

  await run(async()=>{const result=await request(restore?'restore_message':'trash_message',{clientKey:'inbox',messageId:message.id});if(result.confirmed!==true)throw Error('Provider has not confirmed this move.');setNotice('Provider confirmed: '+result.folder+'.');setLastMove(restore?null:{account:accountId,id:result.messageId});setThreadId('');await load('inbox',true);});

 }

 useEffect(()=>{alive.current=true;setConnection(null);setLoaded(null);setDraft(null);const recipient=!clientLocked?contactRecipient():'';setEditorOpen(!!recipient);setForm({...blank(),to:recipient});if(recipient)sessionStorage.removeItem('kari-compose-contact');setDirty(false);setReview(null);setThreadId('');setError('');(async()=>{const current=await status();await load(clientKey,current.account.status==='Connected');})().catch(e=>setError(e.message));return()=>{alive.current=false;};},[clientKey,accountId]);

 useEffect(()=>{if(inbox&&connection?.selectedAccount===accountId&&connection?.account.status==='Connected'){setLoaded(null);setThreadId('');run(()=>load(clientKey,true));}},[folder,query]);

 useEffect(()=>{const timer=setInterval(async()=>{if(document.hidden||busy)return;try{const current=await request('status');if(!alive.current)return;setConnection({...current,selectedAccount:accountId});if(current.account.status==='Connected'&&(inbox||loaded?.client.addresses.length)){if(!inbox)await request('sync',{clientKey});await load(clientKey,inbox);}}catch(e){if(alive.current)setError('Email refresh failed: '+e.message);}},300000);return()=>clearInterval(timer);},[request,clientKey,busy,loaded?.client.addresses.length,inbox,folder,query]);

 useEffect(()=>{const warn=e=>{if(dirtyRef.current){e.preventDefault();e.returnValue='';}};addEventListener('beforeunload',warn);return()=>removeEventListener('beforeunload',warn);},[]);

 async function run(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}

 function edit(patch){const next={...form,...patch};setForm(next);setDirty(true);setReview(null);setApproved(false);try{localStorage.setItem(localKey,JSON.stringify({form:next,draftId:draft?.id,version:draft?.version,savedAt:new Date().toISOString()}));}catch{setError('Device recovery is unavailable. Save the draft before leaving.');}}

 async function save(){const saved=await request('save_draft',{clientKey,id:draft?.id,version:draft?.version,payload:form});setDraft(saved);setDirty(false);setReview(null);localStorage.removeItem(localKey);await load();setNotice('Draft saved in KARI. Nothing sent.');return saved;}

 function openDraft(d){if(dirty&&!window.confirm('Leave these unsaved edits? A device recovery copy is retained.'))return;setEditorOpen(true);setDraft(d);setForm({...d.payload,to:d.payload.to.join(', '),cc:d.payload.cc.join(', ')});setDirty(false);setReview(null);setApproved(false);setNotice('Opened '+d.state+' record.');}

 function compose(message,replyAll=false){if(!signatureReady)return;if(dirty&&!window.confirm('Start another draft? Your edits remain in the device recovery copy.'))return;setEditorOpen(true);const recipients=message?(replyAddresses(message,mailAccount).length?replyAddresses(message,mailAccount):loaded.client.addresses):loaded.client.addresses;const cc=replyAll&&message?replyAddresses({replyTo:[message.to,message.cc].filter(Boolean).join(', ')},mailAccount).filter(address=>!recipients.includes(address)):[];

 setDraft(null);setForm({to:recipients.join(', '),cc:cc.join(', '),subject:message?(/^re:/i.test(message.subject)?message.subject:'Re: '+message.subject):'',body:(message?'\n\nOn '+stamp(message.date)+', '+message.from+' wrote:\n'+String(message.text||'').split('\n').map(line=>'> '+line).join('\n'):'')+(signature?'\n\n'+signature:''),signatureImage,signatureMarkup:signature||null,threadId:message?.threadId||null,replyId:message?.id||null});setDirty(false);setReview(null);setApproved(false);setNotice('New draft — not sent.');}

 const selected=loaded?.threads.find(t=>t.provider_id===threadId),connected=connection?.selectedAccount===accountId&&connection?.account.status==='Connected',locked=draft&&['Sending','Sent','Uncertain'].includes(draft.state);

 let recovery=null;try{recovery=JSON.parse(localStorage.getItem(localKey)||'null');}catch{}

 return <section className={'email-workspace'+(clientLocked?'':' email-mission')}><header className="email-header"><div>{clientLocked?<h2>Client email</h2>:<h1>Email</h1>}<p>{mailAccount} <span className={connected?'email-connected':'email-disconnected'}>{connection?.account.status||'Checking…'}</span></p></div><div className="email-actions"><button className="primary" disabled={busy||!loaded||!signatureReady||signatureSaving} onClick={()=>compose()}>Compose</button><button disabled={busy||!connected||(!inbox&&!loaded?.client.addresses.length)} onClick={()=>run(async()=>{const result=inbox?await load(clientKey,true):await request('sync',{clientKey});if(!inbox)await load();await status();setNotice(result.more?'Page saved. Continue sync for more.':'Email refreshed. No messages sent.');})}>Check new mail</button>{sb&&<button disabled={signatureSaving} aria-expanded={signaturePanel} onClick={()=>setSignaturePanel(open=>!open)}>Signatures</button>}<button aria-expanded={connections} onClick={()=>setConnections(!connections)}>Connections</button>{recovery&&!editorOpen&&<button onClick={()=>setEditorOpen(true)}>Recover draft</button>}</div></header><p className="email-approval-note">Every send requires your review and approval. <span>Last checked: {stamp(connection?.account.last_checked)}</span></p>{busy&&<p role="status" className="muted">Loading email…</p>}{error&&<p className="error" role="alert">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}

 {signaturePanel&&<form className="card email-signatures" onSubmit={saveSignature}>

   <h3>{provider} signature</h3>

   <p>{mailAccount}</p>

   <div className="row" role="group" aria-label="Signature formatting">

     <button type="button" disabled={!signatureReady||signatureSaving} onMouseDown={e=>e.preventDefault()} onClick={()=>formatSignature('bold')}><strong>Bold</strong></button>

     <button type="button" disabled={!signatureReady||signatureSaving} onMouseDown={e=>e.preventDefault()} onClick={()=>formatSignature('italic')}><em>Italic</em></button>

     <button type="button" disabled={!signatureReady||signatureSaving} onMouseDown={e=>e.preventDefault()} onClick={()=>formatSignature('link')}>Link</button>

   </div>

   <div ref={signatureField} className="email-signature-editor" role="textbox" aria-label="Signature editor"

     aria-multiline="true" contentEditable={signatureReady&&!signatureSaving} onPaste={pasteSignature}

     onClick={event=>{if(event.target.closest('a'))event.preventDefault();}}/>

   <label>Signature image <input type="file" accept="image/png,image/jpeg" onChange={chooseSignatureImage} disabled={!signatureReady||signatureSaving}/></label>

   {signatureImageInput&&<div className="email-signature-image">{!placedImage(signatureParts(signatureInput))&&<img src={imageSource(signatureImageInput)} alt="Signature image preview"/>}<button type="button" onClick={()=>setSignatureImageInput(null)}>Remove image from signature</button></div>}

   <p>Copy the picture itself and paste it into the signature editor, or choose a PNG or JPEG under 100 KB. New messages and replies include your signature when you compose.</p>

   <button className="primary" disabled={!signatureReady||signatureSaving||busy}>Save signature</button>

   {signatureError&&<p role="alert">{signatureError}</p>}

 </form>}

 <section className="card email-connections" hidden={!connections}>{connected&&<button disabled={busy} onClick={()=>run(async()=>{const result=await request('authorize_filing');location.assign(result.url);})}>Authorize {provider} filing</button>}<div className="row between"><b>{provider}: {connection?.account.status||'Checking connection…'}</b>{connected?<button disabled={busy} onClick={()=>run(async()=>{if(window.confirm('Disconnect '+provider+'? Saved conversations and drafts remain private in KARI.')){await request('disconnect');await status();}})}>Disconnect {provider}</button>:<button disabled={busy||!connection?.configured} onClick={()=>run(async()=>{const result=await request('connect');location.assign(result.url);})}>Connect {provider} securely</button>}</div>{connection?.account.error&&<p role="alert">{connection.account.error}</p>}<p className="muted">Last mailbox check: {stamp(connection?.account.last_checked)} · Last successful retrieval: {stamp(connection?.account.last_success)}. Saved conversations may be older than your mailbox. Refresh when connected; checks run every five minutes while this view is open.</p>

 {!connection?.configured&&<p className="notice">One-time {provider} application setup is still required. The mailbox is not connected. You can prepare KARI drafts now; reading live mail and sending remain unavailable until setup and provider consent are complete.</p>}

 <details><summary>Secure {provider} application setup</summary><p>This is an owner-only setup for KARI’s own {provider} OAuth application. Do not paste a Gmail password or ChatGPT connector token.</p><p>{provider} OAuth redirect URI: <code className="email-wrap">{connection?.callback||'Loading…'}</code></p><p>Configure {provider} delegated mailbox read and send access. Microsoft uses User.Read, Mail.Read, Mail.Send and offline_access, with a Web redirect URI. Drafts stay in KARI. Any unexpected paid requirement needs approval first.</p><label>{provider} application Client ID<input aria-label={provider+" application Client ID"} value={clientId} onChange={e=>setClientId(e.target.value)} autoComplete="off"/></label><label>{provider} application Client Secret<input aria-label={provider+" application Client Secret"} type="password" value={clientSecret} onChange={e=>setClientSecret(e.target.value)} autoComplete="new-password"/></label><button disabled={busy||!clientId.trim()||!clientSecret.trim()||connected} onClick={()=>run(async()=>{await request('configure',{clientId,clientSecret});setClientSecret('');setClientId('');await status();setNotice('Application configuration stored securely. Connect '+provider+' to approve mailbox access.');})}>Save encrypted application setup</button></details></section>

 {!clientLocked&&<div className="row">

   <button aria-pressed={allAccounts} onClick={()=>setAllAccounts(value=>!value)}>All Accounts</button>

   {allAccounts&&<button onClick={()=>setAllAccounts(false)}>Back to mailbox</button>}

 </div>}

 {allAccounts&&<section className="card" aria-label="All Accounts inbox">

   <h2>All Accounts inbox</h2><p className="muted">Recent inbox conversations. Open a conversation to read and reply from its own account.</p>

   {combinedError&&<p role="alert">{combinedError}</p>}

   <div className="row">

     <button aria-pressed={senderSort} onClick={()=>setSenderSort(value=>!value)}>Group by sender</button>

     <button disabled={!combined?.length} onClick={()=>markCampaigns(combined)}>Select likely marketing</button>

     <button disabled={!marked.size} onClick={()=>{setMarked(new Set());setSelectionNotice('Selection cleared.');}}>Clear selection</button>

     <span>{marked.size} selected</span>

     <button disabled={!marked.size||trashBusy} onClick={()=>setTrashReview(combined.filter(thread=>marked.has(threadKey(thread))&&thread.messageId&&!protectedThread(thread)))}>Review move to Trash</button>

   </div>

   {selectionNotice&&<p role="status" style={{whiteSpace:'pre-wrap'}}>{selectionNotice}</p>}

   {trashReview?.length>0&&<section className="card" aria-label="Review selected mail">

     <h3>Review {trashReview.length} messages</h3>

     <ul>{trashReview.map(message=><li key={threadKey(message)}>{message.subject} · {message.account==='microsoft'?'Outlook Deleted Items':'Gmail Trash'}</li>)}</ul>

     <button disabled={trashBusy} onClick={moveReviewedMail}>{trashBusy?'Waiting for providers…':'Move reviewed messages to Trash'}</button>

     <button disabled={trashBusy} onClick={()=>setTrashReview(null)}>Cancel</button>

   </section>}

   {!combined?<p role="status">Loading both inboxes…</p>:combined.length===0?<p>No inbox conversations available.</p>:

     [...senderGroups].sort(([a],[b])=>a.localeCompare(b)).map(([sender,threads])=><section key={sender}>

       {sender&&<div className="row between"><h3>{sender}</h3>

         <button disabled={!threads.some(marketingCandidate)} onClick={()=>markCampaigns(threads)}>Select likely marketing from this sender</button></div>}

       {threads.map(thread=><div className="row" key={threadKey(thread)}>

         <label><input type="checkbox" aria-label={'Select '+thread.subject} checked={marked.has(threadKey(thread))}

           disabled={!thread.messageId||protectedThread(thread)||trashBusy}

           onChange={event=>{const checked=event.target.checked;setMarked(previous=>{const next=new Set(previous);if(checked)next.add(threadKey(thread));else next.delete(threadKey(thread));return next;});}}/></label>

         <button className="email-thread" style={{flex:1,minWidth:0}} onClick={()=>selectCombinedThread(thread)}>

           <b>{thread.subject}</b><small>{thread.account==='microsoft'?'kari@caresmn.com':MAIL_ACCOUNT} · {stamp(thread.latest_at)}{thread.from?' · '+thread.from:''}{protectedThread(thread)?' · Keep for review':''}</small>

         </button>

       </div>)}

     </section>)}

 </section>}

 <div className="email-client-bar" hidden={allAccounts}>{!clientLocked&&<label>Mailbox<select aria-label="Mailbox" value={accountId} disabled={busy||signatureSaving} onChange={e=>{if(!dirty||window.confirm("Switch mailboxes? Unsaved edits remain in device recovery.")){setAccountId(e.target.value);setClientKey("inbox");setClientId('');setClientSecret('');setFolder("inbox");setQuery("");setSearch("");}}}><option value="gmail">kari@karikounkel.com · Gmail</option><option value="microsoft">kari@caresmn.com · Microsoft 365</option></select></label>}<label>View<select aria-label="Email client" disabled={busy||clientLocked} value={clientKey} onChange={e=>{if(!dirty||window.confirm('Switch clients? Unsaved edits remain in device recovery.'))setClientKey(e.target.value);}}>{(connection?.clients||[{client_key:clientKey,name:clientKey}]).filter(c=>accountId!=="microsoft"||c.client_key==="inbox").map(c=><option key={c.client_key} value={c.client_key}>{c.name}</option>)}</select></label></div>

 {!clientLocked&&<MailUnsubscribe request={baseRequest} current={selected?.messages?.length?{account:accountId,messageId:selected.messages.at(-1).id}:null} messages={(allAccounts?combined||[]:loaded?.threads||[]).map(t=>({account:t.account||accountId,messageId:t.messageId||t.messages?.at(-1)?.id})).filter(t=>t.messageId)}/>}
 {!clientLocked&&<MailFolders request={baseRequest} current={selected?{account:accountId,provider_id:selected.provider_id}:null} onOpen={selectCombinedThread} onFiling={updateFiling}/>}

 {lastMove&&lastMove.account===accountId&&<button disabled={busy} onClick={()=>moveMessage({id:lastMove.id},true)}>Undo last move to Trash</button>}

 {inbox&&!allAccounts&&<div className="email-folder-bar"><div className="row"><label>Folder<select aria-label="Mail folder" value={folder} disabled={busy} onChange={e=>setFolder(e.target.value)}><option value="inbox">Inbox</option><option value={accountId==="microsoft"?"sentitems":"sent"}>Sent</option><option value="all">All mail</option><option value={accountId==='microsoft'?'deleteditems':'trash'}>Trash / Deleted Items</option></select></label><label>Search mail<input aria-label="Search mail" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")setQuery(search);}}/></label><button disabled={busy||!connected} onClick={()=>setQuery(search)}>Search</button></div>{loaded?.nextPage&&<button disabled={busy} onClick={()=>run(()=>load(clientKey,true,loaded.nextPage))}>Older mail</button>}</div>}

 {connections&&!clientLocked&&<p className="muted">Additional accounts awaiting connection: kari@freedomforce.org (DreamHost setup pending) · kari_kounkel@me.com (iCloud setup pending).</p>}

 {!inbox&&loaded&&connections&&<details className="card"><summary>Client email addresses and history scope</summary><p>Only matching conversations are copied into this client’s private history. Add confirmed client email addresses, not entire domains. Existing saved history is retained when addresses change.</p><label>Client email addresses<input aria-label="Client email addresses" value={contacts} onChange={e=>setContacts(e.target.value)}/></label><label>Initial history begins<input aria-label="Initial email history date" type="date" max={new Date().toISOString().slice(0,10)} value={since} onChange={e=>setSince(e.target.value)}/></label><button disabled={busy} onClick={()=>run(async()=>{await request('contacts',{clientKey,addresses:contacts,since});await load();setNotice('Client matching saved. Refresh to retrieve matching messages.');})}>Save client matching</button><p className="muted">Last complete client sync: {stamp(loaded.client.last_success)} · Last checked: {stamp(loaded.client.last_checked)}. Historical retrieval begins {loaded.client.since_date}; deleted/provider-unavailable messages cannot be recovered.</p>{loaded.client.error&&<p role="alert">{loaded.client.error}</p>}</details>}

 <div className="email-columns" hidden={allAccounts}><aside className="card"><h3>Conversations</h3>{loaded?.threads.length===0&&<p>No conversations to show.</p>}{loaded?.threads.filter(t=>folder!=='inbox'||!filingRefs.some(r=>r.account_id===accountId&&r.provider_id===t.provider_id)).map(t=><button className="email-thread" disabled={busy} aria-pressed={t.provider_id===threadId} key={t.provider_id} onClick={()=>openThread(t)}><b>{t.subject}</b><small>{stamp(t.latest_at)} · {t.count||t.messages.length} messages{t.from?" · "+t.from:""}</small></button>)}{!!loaded?.drafts.length&&<h3>Drafts & sent records</h3>}{loaded?.drafts.map(d=><button className="email-thread" key={d.id} onClick={()=>openDraft(d)}><b>{d.payload.subject||'(Untitled draft)'}</b><small>{d.state} · {stamp(d.updated_at)}</small></button>)}</aside>

 <div className="email-reading-pane" ref={reader}>{!selected&&!editorOpen&&<section className="card email-empty"><div aria-hidden="true">✉</div><h3>Choose a conversation</h3><p>Open a message on the left, or Compose to start a new one.</p></section>}{opening&&<p role="status">Opening message…</p>}{openError&&<p role="alert" className="error">{openError} <button onClick={()=>openThread({provider_id:threadId})}>Retry message</button></p>}{selected&&<section className="card"><h3>{selected.subject}</h3>{inbox&&!!selected.messages?.length&&<div className="row email-message-actions"><button disabled={busy||!!opening||!connected} onClick={()=>moveMessage(selected.messages.at(-1),folder==='trash'||folder==='deleteditems')}>{folder==='trash'||folder==='deleteditems'?'Restore latest message':'Move latest message to Trash'}</button><button onClick={()=>{const panel=reader.current?.closest('.email-workspace')?.querySelector('.email-universal-folders');if(panel){panel.open=true;panel.querySelector('[aria-label="Move to KARI folder"]')?.focus();panel.scrollIntoView({block:'center',behavior:'smooth'});}}}>Move to folder</button></div>}{selected.more&&<p role="status">This long conversation continues in the provider mailbox; only the first 100 messages are shown here.</p>}<small className="email-source">Retrieved {stamp(selected.synced_at)} · {provider}</small>{selected.messages.map(m=><article className="email-message" key={m.id}><b>{m.from}</b><p>To: {m.to}{m.cc?' · Cc: '+m.cc:''}</p><small>{stamp(m.date)}</small><pre>{m.text||'(No text body)'}</pre>{m.attachments?.map(a=><button key={a.id} disabled={busy||!connected} onClick={()=>run(async()=>{const file=await request('attachment',{clientKey,threadId:selected.provider_id,messageId:m.id,attachmentId:a.id});const bytes=Uint8Array.from(atob(file.data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));const link=document.createElement('a');link.href=url;link.download=file.name.replace(/[\/\\]/g,'_');link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);})}>Download {a.name} ({Math.ceil(a.size/1024)} KB)</button>)}{inbox&&<button disabled={busy||!connected||!!opening} onClick={()=>moveMessage(m,folder==='trash'||folder==='deleteditems'||m.labels?.includes('TRASH'))}>{folder==='trash'||folder==='deleteditems'||m.labels?.includes('TRASH')?'Restore to original folder':'Move to Trash'}</button>}<button disabled={busy||!!opening} onClick={()=>compose(m)}>Reply to this message</button><button disabled={busy} onClick={()=>compose(m,true)}>Reply all</button></article>)}</section>}

 <section className="card email-compose" ref={composer} hidden={!editorOpen}><div className="row between"><h3>{form.threadId?'Reply draft':'New message draft'}</h3><button onClick={()=>{if(!dirty||window.confirm('Close this editor? Unsaved edits remain in device recovery.'))setEditorOpen(false);}}>Close draft</button></div><p>From: <b>{mailAccount}</b> · Saved privately in KARI.</p>{recovery&&!dirty&&<button disabled={busy} onClick={()=>{setDraft(recovery.draftId?{id:recovery.draftId,version:recovery.version,state:'Draft'}:null);setForm(recovery.form);setDirty(true);setReview(null);setNotice('Device draft restored; save before review.');}}>Restore device draft</button>}<fieldset disabled={busy||!!locked}>{[['to','To (comma-separated emails)'],['cc','Cc (optional)'],['subject','Email subject']].map(([key,label])=><label key={key}>{label}<input aria-label={label} value={form[key]} maxLength={key==='subject'?500:2000} onChange={e=>edit({[key]:e.target.value})}/></label>)}<label>Message<textarea aria-label="Email message" rows={12} maxLength={100000} value={draftMessage} onChange={e=>edit({body:draftSignature?signedBody(e.target.value,draftSignature):e.target.value})}/></label>{signature&&!form.body.trimEnd().endsWith(signature.trim())&&<button onClick={()=>edit({body:signedBody(form.body,signature),signatureMarkup:signature})}>Insert {provider} signature</button>}{form.signatureMarkup&&form.body.endsWith(form.signatureMarkup)&&<div className="email-formatted-signature" aria-label="Formatted signature preview"><FormattedText parts={signatureParts(form.signatureMarkup)} image={form.signatureImage}/></div>}{form.signatureImage?<div className="email-signature-image">

   {!placedImage(splitSignature(form).parts)&&<img src={imageSource(form.signatureImage)} alt="Signature image"/>}

   <button type="button" onClick={()=>edit({signatureImage:null})}>Remove image from draft</button>

 </div>:signatureImage&&<button type="button" onClick={()=>edit({signatureImage})}>Insert signature image</button>}<p className="muted">Incoming attachments can be downloaded above.</p><div className="row"><button onClick={()=>run(save)}>Save draft</button><button disabled={!connected} onClick={()=>run(async()=>{const saved=dirty||!draft?await save():draft;setReview(await request('review',{clientKey,id:saved.id,version:saved.version}));setApproved(false);})}>Review before sending</button></div></fieldset>

 {draft&&<p>Saved state: <b>{draft.state}</b>{draft.provider_message_id?' · Gmail message '+draft.provider_message_id:''}{dirty?' · unsaved edits retained on this device':''}</p>}{draft?.error&&<p role="alert">{draft.error}</p>}{draft&&['Sending','Uncertain'].includes(draft.state)&&<button disabled={busy||!connected} onClick={()=>run(async()=>{const result=await request('reconcile',{clientKey,id:draft.id});setNotice(result.message||'Gmail sent evidence verified.');const data=await load();setDraft(data.drafts.find(d=>d.id===draft.id));})}>Check send status — no resend</button>}

 {review&&<section className="email-review" aria-label="Approve exact email"><h3>Review this exact message</h3><p><b>From:</b> {review.snapshot.account}<br/><b>To:</b> {review.snapshot.payload.to.join(', ')}<br/><b>Cc:</b> {review.snapshot.payload.cc.join(', ')||'None'}<br/><b>Subject:</b> {review.snapshot.payload.subject}</p><ApprovedBody payload={review.snapshot.payload}/><label><input type="checkbox" aria-label="I approve this exact message and recipients" checked={approved} onChange={e=>setApproved(e.target.checked)}/>I approve this exact message and recipients</label><button className="primary" disabled={busy||!approved||!connected} onClick={()=>run(async()=>{const result=await request('send',{clientKey,id:review.snapshot.id,version:review.snapshot.version,digest:review.digest,nonce:review.nonce,approval:'I approve this exact message and recipients'});setReview(null);setApproved(false);setDirty(false);setNotice('Your mail provider accepted your approved message. Delivery to the recipient is not yet verified.');const data=await load();setDraft(data.drafts.find(d=>d.id===review.snapshot.id));})}>Approve and send this email</button><button disabled={busy} onClick={()=>{setReview(null);setApproved(false);}}>Keep as draft</button></section>}

 </section></div></div></section>;

}

