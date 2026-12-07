import React, {useEffect, useState} from 'react';
import CaresInfinity from './CaresInfinity';
import {selectedEngagement} from './engagement-options.mjs';
import {local, sb} from './api';
import {brandV1, clientBrand, marcoDocument, marcoId, newEngagement, stripeLink} from './engagement-content.mjs';
import {clients, sourceFor, sourceBody} from './clients-model.mjs';
import './engagement-documents-v1.css';
import './engagement-documents-print-v1.css';

const emailDraftKey = row => 'kari-proposal-email:' + row.id + ':' + row.revision;
function readEmailDraft(row) {
  try { return JSON.parse(sessionStorage.getItem(emailDraftKey(row))) || {}; }
  catch { return {}; }
}
const publicActions = new Set(['open', 'accept', 'decline']);
const paymentFields = [
  ['total','Engagement price'], ['deposit','Initial payment or deposit'], ['recurring','Recurring fees'],
  ['schedule','Payment schedule and due dates'], ['methods','Accepted payment methods'], ['instructions','Payment instructions'],
];
const sectionsOf = text => String(text || '').split(/\n\s*\n/).filter(Boolean);
const dateLabel = value => value ? new Date(value).toLocaleString('en-US', {timeZone:'America/Chicago'}) : '';
const scrollToSection = event => {
  event.preventDefault();
  document.getElementById(event.currentTarget.hash.slice(1))?.scrollIntoView({block:'start'});
};

async function documentRequest(action, input = {}) {
  const session = !local && !publicActions.has(action) ? (await sb.auth.getSession()).data.session : null;
  const response = await fetch(local ? '/api/engagement-documents' : import.meta.env.VITE_SUPABASE_URL + '/functions/v1/kari-engagement-documents', {
    method:'POST',
    headers:{'Content-Type':'application/json', ...(session ? {Authorization:'Bearer '+session.access_token} : {})},
    body:JSON.stringify({...input, action}),
    referrerPolicy:'no-referrer',
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Document request failed');
  return result.data;
}

function Text({value}) {
  return sectionsOf(value).map((paragraph,index) => <p key={index}>{paragraph}</p>);
}

function DocumentV1({doc, acceptance, revision, experience=false}) {
  const payment = doc.payment || {};
  const clientLogo = clientBrand(doc.clientLogo);
  const selected=selectedEngagement(doc,acceptance);
  const link = stripeLink(selected?.paymentLink||payment.link);
  const phaseLinks=doc.sections.map((section,index)=>({section,index})).filter(({section})=>/^Phase\s+\d+\b/i.test(section.heading));
  return <article className={'cares-document-v1'+(experience?' cares-client-experience':'')+(doc.presentation==='vessel-v1'?' cares-vessel':'')+(doc.engagementOptions?.length?' has-engagement-choices':'')+(doc.sections.some(section=>section.image)?' has-concept':'')} aria-label={doc.type}>
    <header className="cares-doc-masthead">
      <div className="cares-doc-company">
        <span className="cares-doc-emblem">{doc.presentation==='vessel-v1'?<CaresInfinity/>:<img src={brandV1.logo} alt=""/>}</span>
        <div className="cares-doc-identity"><strong>{brandV1.name}</strong>
          <address>Kari Hoglund Kounkel<br/>1696 Ashland Ave #14 · Saint Paul, MN 55104<br/>
          <a href="mailto:kari@caresmn.com">kari@caresmn.com</a> · <a href="tel:+16513341300">651.334.1300</a></address></div>
      </div>
      {doc.client && <div className="cares-doc-recipient">
        <span>Prepared for</span>
        {clientLogo ? <img className="cares-doc-client-logo" src={clientLogo} alt={doc.client} referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true;event.currentTarget.nextElementSibling.hidden=false;}}/> : null}
        <strong hidden={Boolean(clientLogo)}>{doc.client}</strong>
      </div>}
    </header>
    <div className="cares-doc-intro">
      <p className="cares-doc-kicker">{doc.type}</p>
      <h1>{doc.title || 'Untitled document'}</h1>
      <Text value={doc.intro}/>
      {experience&&(payment.total||payment.recurring)&&<div className="cares-doc-price-summary" data-client-only>
        {payment.total&&<a href="#PaymentTerms" onClick={scrollToSection}><span>Engagement price</span><strong>{payment.total}</strong></a>}
        {payment.recurring&&<a href="#PaymentTerms" onClick={scrollToSection}><span>Ongoing investment</span><strong>{payment.recurring}</strong></a>}
      </div>}
    </div>
    {doc.type === 'Service Agreement' && <dl className="cares-doc-terms">
      <div><dt>Parties</dt><dd>{brandV1.name} and {doc.client || '[CLIENT LEGAL NAME]'}</dd></div>
      <div><dt>Effective date</dt><dd>{doc.effective || '[APPROVED EFFECTIVE DATE]'}</dd></div>
    </dl>}
    {experience&&phaseLinks.length>0&&<nav className="cares-doc-timeline" aria-label="Engagement timeline" data-client-only>
      <h2>Engagement timeline</h2>
      <ol>{phaseLinks.map(({section,index})=><li key={index}><a href={'#EngagementSection'+index} onClick={scrollToSection}>
        <strong>{section.heading}</strong><span>{sectionsOf(section.text)[0]}</span></a></li>)}</ol>
    </nav>}
    {doc.sections.map((section,index) => <section className="cares-doc-section" id={'EngagementSection'+index} key={index}>
      <h2>{section.heading}</h2><Text value={section.text}/>
      {Array.isArray(section.table?.columns)&&Array.isArray(section.table?.rows)&&<div className="cares-doc-table-wrap"><table className="cares-doc-table"><thead><tr>{section.table.columns.map((column,i)=><th key={i}>{column}</th>)}</tr></thead><tbody>{section.table.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>}
      {clientBrand(section.image)&&<figure className="cares-doc-concept"><img src={clientBrand(section.image)} alt={section.imageAlt||'Proposed interface concept'} style={{display:'block',width:'100%',height:'auto'}}/><figcaption>{section.caption||'Proposed interface concept — illustrative data.'}</figcaption><button type="button" onClick={()=>window.open(clientBrand(section.image),'_blank','noopener,noreferrer')}>View full-size concept</button></figure>}
    </section>)}
    {/^https:\/\/flowsuite-kari-preview\.vercel\.app\/\?discovery=[a-f0-9-]{36}#DiscoveryInvite=[a-f0-9]{64}$/.test(doc.discoveryUrl||'')&&<section className="cares-doc-section"><h2>Your implementation materials</h2><p>Answer the short questions and upload available workbooks and documents in your private workspace. No passwords or banking credentials.</p><button type="button" onClick={()=>{location.href=doc.discoveryUrl;}}>Open secure Discovery &amp; uploads</button></section>}
    {(paymentFields.some(([key]) => payment[key]) || link) && <section className="cares-doc-section" id="PaymentTerms">
      <h2>Payment arrangements</h2><dl className="cares-doc-terms">
        {paymentFields.filter(([key]) => payment[key]).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{payment[key]}</dd></div>)}
      </dl>
      {link && acceptance && <p><button type="button" onClick={()=>window.open(link,'_blank','noopener,noreferrer')}>Open secure Stripe payment page</button></p>}
    </section>}
    {(doc.signatureRequired || acceptance) && <section className="cares-doc-section">
      <h2>{acceptance ? 'Acceptance record' : 'Electronic signature'}</h2>
      {acceptance ? <dl className="cares-doc-terms">
        {selected&&<div><dt>Selected engagement</dt><dd>{selected.title} · {selected.paymentLabel}</dd></div>}<div><dt>Accepted by</dt><dd>{acceptance.name}, {acceptance.title}</dd></div>
        {acceptance.signature && <div><dt>Signature</dt><dd>{acceptance.signature}</dd></div>}
        <div><dt>Accepted at</dt><dd>{dateLabel(acceptance.acceptedAt)} Central Time</dd></div>
        <div><dt>Document version</dt><dd>{acceptance.revision}</dd></div>
      </dl> : <p>Authorized signer name, title, and electronic signature are recorded at acceptance.</p>}
    </section>}
    {doc.presentation==='vessel-v1'&&/^[a-f0-9-]{36}$/.test(doc.barometerId||'')&&<div className="cares-vessel-return" data-client-only><button onClick={()=>{const token=sessionStorage.getItem('barometer-access:'+doc.barometerId);if(token&&/^[a-f0-9]{64}$/.test(token))location.href='/?barometer=1#DiscoveryInvite='+token;else if(new URLSearchParams(location.search).get('engagement')==='preview')location.href='/?discovery='+doc.barometerId+'&barometer=1&clientView=1#Field%20Discovery';else window.alert('Your Barometer remains available through your private invitation link. Open that link to return securely.');}}>Return to your Strategic Barometer →</button><p>Your complimentary planning workspace is available independently of this proposal.</p></div>}
    <footer className="cares-doc-footer">{revision ? 'Version ' + revision : ''}</footer>
  </article>;
}

function DocumentView({doc,acceptance,revision,experience}) {
  if (doc.template !== 'cares-v1') return <p role="alert">This document version requires a different template.</p>;
  return <DocumentV1 doc={doc} acceptance={acceptance} revision={revision} experience={experience}/>;
}

function Field({label,value,onChange,area=false,type='text'}) {
  return <label className="engagement-field">{label}{area
    ? <textarea rows={4} value={value || ''} onChange={event => onChange(event.target.value)}/>
    : <input type={type} value={value || ''} onChange={event => onChange(event.target.value)}/>}</label>;
}

function Editor({doc,change,roster,projects}) {
  const [logoProblem,setLogoProblem]=useState('');
  const field = (key,label,area,type) => <Field key={key} label={label} value={doc[key]} onChange={value=>change({...doc,[key]:value})} area={area} type={type}/>;
  function choose(id) {
    const client = roster.find(item => item.id === id);
    change({...doc,clientId:id,opportunityId:client?.project || '',client:client?.name || '',
      email:client?.email || '',clientLogo:client?.logo || ''});
  }
  function sectionChange(index,values) {
    change({...doc,sections:doc.sections.map((section,i) => i === index ? {...section,...values} : section)});
  }
  function move(index,offset) {
    const sections = [...doc.sections];
    [sections[index],sections[index+offset]] = [sections[index+offset],sections[index]];
    change({...doc,sections});
  }
  return <div className="engagement-editor">
    <div className="engagement-fields">
      <label className="engagement-field">Client record<select value={doc.clientId} onChange={e=>choose(e.target.value)}>
        <option value="">Choose an existing client</option>
        {roster.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="engagement-field">Related project or opportunity<select value={doc.opportunityId} onChange={e=>change({...doc,opportunityId:e.target.value})}>
        <option value="">Choose a record</option>
        {projects.map(item=><option key={item.id} value={item.id}>{item.body.name}</option>)}
      </select></label>
      {field('client','Client or legal name')}{field('email','Delivery email',false,'email')}
      <label className="engagement-field">Client logo file<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event=>{
        const file=event.target.files[0];setLogoProblem('');
        if(!file)return;
        if(file.size>25000||!['image/png','image/jpeg','image/webp'].includes(file.type)){
          setLogoProblem('Choose a PNG, JPEG, or WebP up to 25 KB.');return;
        }
        const reader=new FileReader();
        reader.addEventListener('load',()=>change({...doc,clientLogo:reader.result}));
        reader.addEventListener('error',()=>setLogoProblem('The logo file could not be opened.'));
        reader.readAsDataURL(file);
      }}/>{logoProblem&&<span role="alert">{logoProblem}</span>}
        {doc.clientLogo&&<button type="button" onClick={()=>change({...doc,clientLogo:''})}>Remove client logo</button>}
      </label>
      {doc.type==='Service Agreement' && field('effective','Effective date',false,'date')}
    </div>
    {field('title','Document title')}{field('intro','Introduction',true)}
    <label className="engagement-flag"><input type="checkbox" checked={doc.signatureRequired} onChange={e=>change({...doc,signatureRequired:e.target.checked})}/> Require a typed electronic signature</label>
    <h2>Sections</h2>
    {doc.sections.map((section,index)=><fieldset key={index}>
      <legend>{section.heading || 'New section'}</legend>
      <Field label={'Section '+(index+1)+' heading'} value={section.heading} onChange={heading=>sectionChange(index,{heading})}/>
      <Field label={'Section '+(index+1)+' content'} value={section.text} area onChange={text=>sectionChange(index,{text})}/>
      <div className="engagement-actions"><button disabled={!index} onClick={()=>move(index,-1)}>Move up</button>
        <button disabled={index===doc.sections.length-1} onClick={()=>move(index,1)}>Move down</button>
        <button onClick={()=>change({...doc,sections:doc.sections.filter((_,i)=>i!==index)})}>Remove section</button></div>
    </fieldset>)}
    <button onClick={()=>change({...doc,sections:[...doc.sections,{heading:'',text:''}]})}>Add section</button>
    <h2>Payment arrangements</h2>
    <div className="engagement-fields">
      {[...paymentFields,['link','Existing Stripe-hosted payment link']].map(([key,label])=><Field key={key} label={label}
        value={doc.payment[key]} onChange={value=>change({...doc,payment:{...doc.payment,[key]:value}})}/>)}
    </div>
  </div>;
}

function printPage() { window.print(); }
const readDocumentToken = () => location.hash.match(/^#DocumentAccess=([0-9a-f]{64})$/)?.[1];
const shownStatus = row => row.expires_at && new Date(row.expires_at) < new Date()
  && ['Ready for Review','Sent','Viewed'].includes(row.status) ? 'Expired' : row.status;

export function EngagementDocuments({records,discoveryRequest}) {
  const [rows,setRows]=useState(null),[record,setRecord]=useState(null),[draft,setDraft]=useState(null);
  const [discoveries,setDiscoveries]=useState([]),[mode,setMode]=useState('Edit');
  const [emailSubject,setEmailSubject]=useState(''),[emailMessage,setEmailMessage]=useState('');
  const [delivery,setDelivery]=useState(false),[recipient,setRecipient]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[evidence,setEvidence]=useState('');
  const projects=records.filter(item=>['project','opportunity'].includes(item.kind));
  const roster=[...clients,...projects.filter(r=>r.body?.contactDirectoryWorkspace&&!clients.some(c=>c.project===r.id)).map(r=>({id:r.id,project:r.id}))]
    .flatMap(client=>{
      const body=sourceBody(client,sourceFor(client,records,discoveries));
      if(!body&&!client.discovery)return [];
      const fallback={'sams-place':"Sam’s Place",ravmotors:'RAV Motors',hoglund:'Hoglund'};
      return [{...client,name:body?.client||body?.name||fallback[client.id],email:body?.clientEmail||body?.email,
        logo:client.id==='marco'?marcoDocument.clientLogo:body?.clientLogo||body?.logoUrl}];
    });
  const refresh=async()=>setRows(await documentRequest('list'));
  async function run(task) {
    setBusy(true);setError('');setNotice('');
    try{await task();}catch(problem){setError(problem.message);}finally{setBusy(false);}
  }
  useEffect(()=>{
    run(async()=>{
      const saved=await documentRequest('list');
      setRows(saved);
      const requested=new URLSearchParams(location.search).get('document');
      const match=saved.find(row=>row.id===requested);
      if(match)select(match,'Preview',new URLSearchParams(location.search).get('compose')==='1');
    });
    if(!local)discoveryRequest('list').then(items=>{
      if(Array.isArray(items))setDiscoveries(items);
    }).catch(()=>{});
  },[]);
  function select(row,view='Edit',openComposer=false) {
    const body=row.finalized||row.draft;
    const copy=readEmailDraft(row);
    const canCompose=row.status==='Ready for Review'&&!row.sent_at&&!row.delivery_draft_id;
    setRecord(row);setDraft(structuredClone(body));setMode(view);
    setDelivery(canCompose&&(openComposer||copy.open===true));
    setRecipient(copy.recipient??body.email??'');
    setEmailSubject(copy.subject??body.title);
    setEmailMessage(copy.message??'');
    setEvidence('');
  }
  function saveEmailCopy(fields) {
    try { sessionStorage.setItem(emailDraftKey(record),JSON.stringify({
      open:delivery,recipient,subject:emailSubject,message:emailMessage,...fields,
    })); } catch { /* The editor remains usable when browser storage is unavailable. */ }
  }
  function create(type,copy) {
    const body=copy?{...structuredClone(copy),title:copy.title+' (copy)',clientId:'',opportunityId:'',client:'',email:'',clientLogo:'',
      payment:{...copy.payment,link:''}}:newEngagement(type);
    select({id:crypto.randomUUID(),revision:0,status:'Draft',draft:body});
  }
  async function action(name,input={}) {
    const saved=await documentRequest(name,{id:record.id,revision:record.revision,...input});
    setRecord(saved);setDraft(structuredClone(saved.finalized||saved.draft));await refresh();
    return saved;
  }
  async function save() {
    if(draft.payment.link&&!stripeLink(draft.payment.link))throw Error('Use a Stripe-hosted checkout, invoice, or payment link.');
    await action('save',{body:draft});setNotice('Draft saved.');
  }
  async function sendDocument(event) {
    event.preventDefault();
    await run(async()=>{
      try{
        const result=await documentRequest('send_document',{id:record.id,revision:record.revision,
          recipient,emailCopy:{subject:emailSubject,message:emailMessage},approval:'I approve this exact document and recipient'});
        setRecord(result.record);
        if(result.mailState==='Sent'){
          try { sessionStorage.removeItem(emailDraftKey(record)); } catch { /* No browser storage. */ }
        }
        setDelivery(false);
        setNotice(result.mailState==='Sent'?'The mail provider accepted the send.':'Delivery is pending verification. Check the delivery status before retrying.');
      }finally{
        const list=await documentRequest('list');
        setRows(list);
        const updated=list.find(row=>row.id===record.id);
        if(updated)setRecord(updated);
      }
    });
  }
  const dirty=record?.status==='Draft'&&JSON.stringify(draft)!==JSON.stringify(record.draft);
  const leave=()=>!dirty||window.confirm('Leave the current unsaved edits?');
  useEffect(()=>{
    const warn=event=>{if(dirty){event.preventDefault();event.returnValue='';}};
    addEventListener('beforeunload',warn);return()=>removeEventListener('beforeunload',warn);
  },[dirty]);
  const editable=record?.status==='Draft';
  return <div className="engagement-workspace">
    <div className="engagement-toolbar">
      <button disabled={busy} onClick={()=>{if(leave())create('Proposal');}}>New proposal</button>
      <button disabled={busy} onClick={()=>{if(leave())create('Service Agreement');}}>New service agreement</button>
      <button disabled={busy} onClick={()=>run(async()=>{const list=await documentRequest('list');setRows(list);
        if(record?.revision&&!dirty){const updated=list.find(row=>row.id===record.id);if(updated)setRecord(updated);}
      })}>Refresh status</button>
    </div>
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <div className="engagement-layout">
      <aside aria-label="Saved documents">
        <h2>Saved documents</h2>
        {rows===null&&!error&&<p>Loading documents…</p>}
        {rows?.map(row=><button key={row.id} aria-pressed={row.id===record?.id} onClick={()=>{if(leave())select(row,row.status==='Draft'?'Edit':'Preview');}}>
          <strong>{row.draft.title||'Untitled '+row.draft.type}</strong><small>{row.draft.client||'Client pending'} · {shownStatus(row)}</small>
        </button>)}
        {rows&&!rows.some(row=>row.id===marcoId)&&<button disabled={busy} onClick={()=>{if(leave())run(async()=>{
          const saved=await documentRequest('save',{id:marcoId,revision:0,body:marcoDocument});
          select(saved,'Preview');await refresh();
        });}}>Open MARCO proposal</button>}
      </aside>
      {record?<section className="engagement-main">
        <div className="engagement-toolbar">
          <strong>{shownStatus(record)}{record.revision?' · Version '+record.revision:''}</strong>
          {editable&&<><button aria-pressed={mode==='Edit'} onClick={()=>setMode('Edit')}>Edit</button>
            <button disabled={busy} onClick={()=>run(save)}>Save draft</button></>}
          <button aria-pressed={mode==='Preview'} onClick={()=>setMode('Preview')}>Preview</button>
          <button onClick={()=>{setMode('Preview');setTimeout(printPage,100);}}>Print / Save as PDF</button>
          {record.payment_state&&<p role="status">Payment: {record.payment_state.status} · {record.payment_state.reference}</p>}{record.revision>0&&!dirty&&<a href={'/?engagement=preview&document='+record.id} target="_blank" rel="noreferrer">Open client preview</a>}
          <button onClick={()=>{if(leave())create(draft.type,draft);}}>Duplicate</button>
          {editable&&mode==='Preview'&&!dirty&&record.revision>0&&<button disabled={busy} onClick={()=>run(()=>action('finalize'))}>Finalize for review</button>}
        </div>
        {!editable&&<div className="engagement-delivery">
          {local&&record.status==='Ready for Review'&&<p>Client delivery is available on the hosted workspace.</p>}
          {!local&&record.status==='Ready for Review'&&!record.sent_at&&!record.delivery_draft_id&&<button disabled={busy} onClick={()=>{
            saveEmailCopy({open:true});setDelivery(true);
          }}>Write email</button>}
          {delivery&&<form onSubmit={sendDocument} className="engagement-send-form">
            <h2>Confirm delivery</h2>
            <p>{draft.title} · Version {record.revision}</p>
            <label className="engagement-field">Recipient email<input type="email" required value={recipient}
              readOnly={Boolean(record.delivery_draft_id)} onChange={event=>{setRecipient(event.target.value);saveEmailCopy({recipient:event.target.value});}}/></label>
            <p>From <strong>{(record.id===marcoId||draft.title==='CARES delivery test - Outlook signature')?'kari@caresmn.com':'kari@karikounkel.com'}</strong>. The email includes a private link for this version.</p>
            <label className="engagement-field">Subject<input required maxLength={500} value={emailSubject} onChange={event=>{setEmailSubject(event.target.value);saveEmailCopy({subject:event.target.value});}}/></label>
            <label className="engagement-field">Your message<textarea required rows={7} maxLength={8000} value={emailMessage} onChange={event=>{setEmailMessage(event.target.value);saveEmailCopy({message:event.target.value});}}/></label>
            <p>KARI adds the private document link and the saved signature for this account.</p>
            <button disabled={busy||!recipient||!emailSubject.trim()||!emailMessage.trim()}>Approve and send email</button>
            <button type="button" onClick={()=>{saveEmailCopy({open:false});setDelivery(false);}} disabled={busy}>Close email editor</button>
          </form>}
          {record.delivery_draft_id&&!record.sent_at&&<button disabled={busy} onClick={()=>run(async()=>{
            const result=await documentRequest('check_delivery',{id:record.id,revision:record.revision});
            setRecord(result.record);await refresh();setNotice('Mail status · '+result.mailState);
          })}>Check delivery status</button>}
          {record.sent_at&&<p>Sent to {record.delivery_email} · {dateLabel(record.sent_at)} Central Time.</p>}
          {record.viewed_at&&<p>First viewed {dateLabel(record.viewed_at)} Central Time.</p>}
          {record.expires_at&&<p>Client link expires {dateLabel(record.expires_at)} Central Time.</p>}
          {['Ready for Review','Sent','Viewed'].includes(record.status)&&<button disabled={busy} onClick={()=>{
            if(window.confirm('Cancel this client document and disable its link?'))run(()=>action('cancel'));
          }}>Cancel document</button>}
          {record.status==='Accepted'&&<button disabled={busy} onClick={()=>run(()=>action('payment_pending'))}>Mark payment pending</button>}
          {['Accepted','Payment Pending'].includes(record.status)&&<>
            <Field label="Payment receipt reference or reason payment is not required" value={evidence} onChange={setEvidence}/>
            <button disabled={busy||evidence.trim().length<3} onClick={()=>run(()=>action('activate',{evidence}))}>Record verification and mark active</button></>}
          {record.payment_evidence&&<p>Activation reference {record.payment_evidence}</p>}
        </div>}
        {editable&&mode==='Edit'?<Editor doc={draft} change={setDraft} roster={roster} projects={projects}/>:<DocumentView doc={draft} acceptance={record.acceptance} revision={record.revision||undefined}/>}
      </section>:<section className="engagement-main"><h2>Create or open a document</h2><p>Choose a proposal or agreement to start, or open the MARCO example.</p></section>}
    </div>
  </div>;
}

export function EngagementClientPage() {
  const [token,setToken]=useState(readDocumentToken);
  useEffect(()=>{
    const update=()=>{const next=readDocumentToken();if(next)setToken(next);};
    addEventListener('hashchange',update);
    return()=>removeEventListener('hashchange',update);
  },[]);
  return <ClientDocumentAccess key={token || ''} token={token}/>;
}

function ClientDocumentAccess({token}) {
  const [result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [name,setName]=useState(''),[title,setTitle]=useState(''),[signature,setSignature]=useState(''),[consent,setConsent]=useState(false),[engagementOptionId,setEngagementOptionId]=useState('');
  async function act(action,input={}) {
    setBusy(true);setError('');
    try{setResult(await documentRequest(action,{token,...input}));}catch(problem){setError(problem.message);}finally{setBusy(false);}
  }
  useEffect(()=>{
    const tag=document.createElement('meta');tag.name='referrer';tag.content='no-referrer';document.head.append(tag);
    return()=>tag.remove();
  },[]);
  return <main className="engagement-client">
    {error&&<p role="alert">{error}</p>}
    {!result&&<section className="engagement-client-gate"><h1>Document from CARES Consulting Inc</h1>
      <button disabled={busy||!token} onClick={()=>act('open')}>Open private document</button></section>}
    {result?.status==='Declined'&&<p role="status">Your decision has been recorded.</p>}
    {result?.body&&<>
      <div className="engagement-toolbar"><button onClick={printPage}>{result.acceptance?'Print / Save accepted copy':'Print / Save as PDF'}</button></div>
      <DocumentView doc={result.body} acceptance={result.acceptance} revision={result.revision} experience/>
      {result.acceptance&&<button type="button" disabled={busy} onClick={()=>act('open')}>Refresh payment status</button>}
      {result.paymentState&&<p role="status">Payment: {result.paymentState.status==='paid'?'Received — thank you':result.paymentState.status==='processing'?'Processing':result.paymentState.status==='failed'?'Not completed — please try again':result.paymentState.status}</p>}{result.acceptance&&<p className="engagement-confirmation" role="status">Your response is recorded. Use Print / Save accepted copy to keep the signed or accepted version.</p>}
      {!result.acceptance&&<form className="engagement-acceptance" onSubmit={event=>{event.preventDefault();act('accept',{name,title,signature,consent,engagementOptionId});}}>
        <h2>Accept {result.body.type.toLowerCase()}</h2>
        {!!result.body.engagementOptions?.length&&<fieldset className="engagement-choice"><legend>Choose your engagement</legend>{result.body.engagementOptions.map(option=><label key={option.id} style={{display:'block',padding:'14px',margin:'10px 0',border:'1px solid #b8dcf4',borderRadius:'10px'}}><input type="radio" name="engagement-option" value={option.id} checked={engagementOptionId===option.id} onChange={()=>setEngagementOptionId(option.id)}/> <strong>{option.title}</strong><p>{option.summary}</p><span>{option.paymentLabel}</span></label>)}</fieldset>}
        <Field label="Your full name" value={name} onChange={setName}/>
        <Field label="Your title" value={title} onChange={setTitle}/>
        {result.body.signatureRequired&&<Field label="Type your full name as your electronic signature" value={signature} onChange={setSignature}/>}
        <label className="engagement-flag"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I accept this document on behalf of the client.</label>
        <button disabled={busy||!consent||!name.trim()||!title.trim()||(result.body.engagementOptions?.length&&!engagementOptionId)||(result.body.signatureRequired&&signature.trim()!==name.trim())}>Accept document</button>
        <button type="button" disabled={busy} onClick={()=>{if(window.confirm('Decline this document?'))act('decline');}}>Decline</button>
      </form>}
    </>}
  </main>;
}

export function EngagementOwnerPreview() {
  const [record,setRecord]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('document');
    documentRequest('list').then(rows=>{
      const row=rows.find(item=>item.id===id);
      if(!row)throw Error('Document unavailable.');
      setRecord(row);
    }).catch(problem=>setError(problem.message));
  },[]);
  return <main className="engagement-client">
    {error?<p role="alert">{error} <a href="/#Proposals%20%26%20Agreements">Open KARI to sign in</a></p>:record?<>
      <div className="engagement-toolbar"><span>Private preview</span><button onClick={printPage}>Print / Save as PDF</button></div>
      <DocumentView doc={record.finalized||record.draft} acceptance={record.acceptance} revision={record.revision} experience/>
    </>:<p role="status">Loading preview…</p>}
  </main>;
}
