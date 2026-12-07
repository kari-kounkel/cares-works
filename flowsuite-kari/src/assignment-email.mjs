import {addresses,MAIL_ACCOUNT} from './mail-core.mjs';
export const DISCOVERY_HOME='https://flowsuite-kari-preview.vercel.app/';
export function assignmentMessage({email,recipient,client,module,question,entity,token,expires,preview=false}){
 const to=addresses(email);if(to.length!==1)throw Error('Enter one recipient email address.');
 if(!preview&&!/^[a-f0-9]{64}$/.test(token||''))throw Error('A valid scoped assignment link is required.');
 const clean=v=>String(v||'').replace(/[\r\n]/g,' ').slice(0,500);
 const link=preview?'SAMPLE LINK — no invitation exists':DISCOVERY_HOME+'#DiscoveryInvite='+token;
 return {to,cc:[],subject:clean(client)+' — your FlowSuite Fleet Discovery contribution',body:`Hi ${clean(recipient)},\n\nYou’ve been invited to contribute to ${clean(client)}’s FlowSuite Fleet Discovery.\n\nModule: ${clean(module)}\nYour assigned question: ${clean(question)}\nBusiness entity: ${clean(entity)}\n\nOpen your assigned piece:\n${link}\n\nYou can add your response and supporting documents without Kari’s login. This link grants access only to the assigned question and its entity-scoped supporting documents. Anyone holding the link can use that scope; please don’t forward it.\n\n${expires?'Link expires: '+new Date(expires).toISOString().slice(0,10)+'.\n\n':''}Your saved contribution helps connect the people, processes, and information behind the work. This is Discovery, not an active operational Fleet system.\n\nKari\nFlowSuite Fleet`};
}
// Uses the existing owner-authenticated mail service and its claim/digest/nonce protections.
export function assignmentMailer({request,payload,client,preview=false,now=()=>Date.now()}){
 let draft=null,review=null,state='Draft',preparing=null,sending=null,clientKey='inbox';
 return {
  get state(){return state;},
  async prepare(){if(['Sending','Sent','Uncertain'].includes(state))throw Error('Check send status before preparing another email.');if(preparing)return preparing;
   preparing=(async()=>{if(preview){review={snapshot:{account:'SAMPLE sender — no mailbox used',id:'sample-mail',version:1,payload},expiresAt:new Date(now()+600000).toISOString(),digest:'sample',nonce:'sample'};return review;}
    const status=await request('status',{accountId:'gmail'});if(status.account?.status!=='Connected'||status.account?.email!==MAIL_ACCOUNT)throw Error('The existing KARI Gmail connection needs attention. The assignment link remains available; no email was sent.');
    clientKey=status.clients?.find(c=>String(c.name).trim().toLowerCase()===String(client).trim().toLowerCase())?.client_key||'inbox';
    if(!draft){const existing=await request('list',{accountId:'gmail',clientKey});draft=existing.drafts?.find(d=>d.payload?.body===payload.body&&d.payload?.subject===payload.subject&&JSON.stringify(d.payload?.to)===JSON.stringify(payload.to));if(draft&&['Sent','Sending','Uncertain'].includes(draft.state)){state=draft.state;throw Error('An email for this exact link already exists. Check its send status before any retry.');}if(!draft)draft=await request('save_draft',{accountId:'gmail',clientKey,payload});}
    review=await request('review',{accountId:'gmail',clientKey,id:draft.id,version:draft.version});state='Review';return review;
   })();try{return await preparing;}finally{preparing=null;}
  },
  async send(approved){if(state==='Sent')throw Error('This assignment email has already been accepted.');if(sending)return sending;if(state==='Uncertain')throw Error('Send outcome is uncertain. Check send status; do not resend.');if(!review||approved!==review||Date.parse(review.expiresAt)<=now())throw Error('Review this exact email again before sending.');
   if(preview){state='Sent';return {state:'Sent',sample:true};}
   state='Sending';sending=request('send',{accountId:'gmail',clientKey,id:review.snapshot.id,version:review.snapshot.version,digest:review.digest,nonce:review.nonce,approval:'I approve this exact message and recipients'});
   try{const result=await sending;if(result.state!=='Sent')throw Error('Provider acceptance was not verified.');state='Sent';return result;}catch(e){state='Uncertain';throw Error(e.message+' Check send status before any retry.');}finally{sending=null;}
  },
  async check(){if(preview)return {state};if(!draft)throw Error('No saved mail draft to check.');const result=await request('reconcile',{accountId:'gmail',clientKey,id:draft.id});state=result.state;if(['Draft','Review'].includes(state))review=null;return result;}
 };
}
