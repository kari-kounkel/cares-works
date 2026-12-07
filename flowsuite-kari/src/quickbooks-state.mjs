export const QUICKBOOKS_FIRM_ID='1231 4655 5201 224';
export function newQuickBooksConnection(){return {enabled:false,status:'Not Started',reports:[],notifications:[],verification:null};}
export function publicQuickBooksConnection(state){if(!state?.enabled)return undefined;return {enabled:true,status:state.status,report:state.reports?.at(-1)?{name:state.reports.at(-1).name,reportedAt:state.reports.at(-1).reportedAt,identityType:state.reports.at(-1).identityType}:null,verifiedAt:state.verification?.verifiedAt||null};}
export function changeQuickBooks(current,action,input,identity,now=new Date().toISOString(),eventId=crypto.randomUUID()){
 const state=structuredClone(current||newQuickBooksConnection());
 if(action!=='qbo_report'&&!identity.owner)throw Error('Kari owner authentication required.');
 if(action==='qbo_configure'){if(typeof input.enabled!=='boolean')throw Error('Choose enabled or disabled.');state.enabled=input.enabled;}
 else if(action==='qbo_report'){
  if(!state.enabled||identity.piece)throw Error('QuickBooks invitations are not enabled for this engagement access.');
  if(state.status!=='Not Started')return state;
  const name=String(input.name||'').trim(),companies=String(input.companies||'').trim();
  if(!name||name.length>200||!companies||companies.length>3000)throw Error('Enter your name and the company/legal entity invited.');
  const report={id:eventId,name,companies,reportedAt:now,identityType:identity.owner?'Authenticated owner':'Name supplied by client; shared invitation',authenticatedAccount:identity.owner?identity.account:null,invitationId:identity.owner?null:identity.invitationId};
  state.reports.push(report);state.status='Client Reports Sent';state.notifications.push({id:eventId,type:'QuickBooks invitation reported',createdAt:now,readAt:null});
 }else if(action==='qbo_verify'){
  if(!state.enabled||state.status!=='Client Reports Sent')throw Error('A client report is required before recording acceptance.');
  const evidence=String(input.evidence||'').trim(),company=String(input.company||'').trim(),legalEntity=String(input.legalEntity||'').trim();
  if(evidence.length<10||evidence.length>3000||!company||company.length>300||!legalEntity||legalEntity.length>300||!['Accepted','Connected'].includes(input.result))throw Error('Record the verified company, legal entity, result and supporting evidence.');
  state.status='Accepted/Connected';state.verification={evidence,company,legalEntity,result:input.result,verifiedAt:now,verifiedBy:identity.account};
  state.notifications=state.notifications.map(n=>({...n,readAt:n.readAt||now}));
 }else if(action==='qbo_ack'){state.notifications=state.notifications.map(n=>({...n,readAt:n.readAt||now}));}
 else throw Error('Unknown QuickBooks action.');
 state.updatedAt=now;return state;
}
