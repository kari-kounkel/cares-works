import {request as httpsRequest} from 'node:https';
import {lookup} from 'node:dns/promises';
import {MAIL_OWNER,digest,parseMessage} from '../../../src/mail-core.mjs';
const ok=(r:any)=>{if(r.error)throw Error(r.error.message);return r.data;};
export function publicIPv4(ip:string){const n=ip.split('.').map(Number);if(n.length!==4||n.some(x=>!Number.isInteger(x)||x<0||x>255))return false;const[a,b]=n;return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===0||b===168))||(a===198&&(b===18||b===19||b===51))||(a===203&&b===0));}
export function unsubscribeTarget(value:string){
 const urls=[...value.matchAll(/<([^<>]+)>/g)].map(m=>m[1]);
 for(const raw of urls){try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&/^[a-z0-9.-]+$/i.test(u.hostname)&&u.hostname.includes('.')&&!/^\d+(\.\d+){3}$/.test(u.hostname)&&!/(^|\.)(localhost|local|internal|test|invalid)$/.test(u.hostname)&&u.href.length<=4000){u.hash='';return u.href;}}catch{}}
 return null;
}
export function analyzeSubscription(message:any,headers:any[],knownClients:string[]=[]){
 const h=(name:string)=>headers.filter(h=>h.name?.toLowerCase()===name).map(h=>h.value||'').join(' ');
 const sender=message.from||h('from'),list=h('list-id').slice(0,200),url=unsubscribeTarget(h('list-unsubscribe'));
 const text=[message.subject,message.text].join(' '),reasons=[];
 if(/\b(orders?|receipts?|invoices?|payments?|billing|refunds?|returns?|shipping|shipments?|delivery|deliveries|delivered|tracking|confirmations?|reservations?|appointments?|statements?|security|passwords?|verification|warrant(y|ies))\b/i.test(text))reasons.push('Possible order, receipt, transactional or account message');
 if(/^\s*(re|fw|fwd):/i.test(message.subject||'')||h('in-reply-to')||h('references'))reasons.push('Conversation or reply');
 if(message.attachments?.length||message.hasAttachments)reasons.push('Contains attachments; keep for review');
 if(knownClients.some(a=>sender.toLowerCase().includes(a.toLowerCase())))reasons.push('Known client correspondence');
 if(!list&&!/\b(bulk|list)\b/i.test(h('precedence')))reasons.push('No reliable mailing-list identification');
 if(!url)reasons.push('No supported HTTPS unsubscribe address');
 const oneClick=/^\s*List-Unsubscribe=One-Click\s*$/i.test(h('list-unsubscribe-post'));
 return {sender,subject:String(message.subject||'').slice(0,500),list:list||'Mailing list',url,host:url?new URL(url).hostname:null,method:oneClick?'One-click request':'Sender website',eligible:reasons.length===0,reasons};
}
// Resolve once, reject private/reserved IPv4s, and pin the TLS connection to the checked IP.
// Never follow redirects or send cookies, authorization headers, or email bodies.
export async function postOneClick(url:string,resolve:any=lookup,request:any=httpsRequest){
 const target=unsubscribeTarget('<'+url+'>');if(target!==url)throw Error('Unsupported unsubscribe destination.');
 const u=new URL(url),resolved=await resolve(u.hostname,{family:4,all:true});
 if(!resolved.length||resolved.some((r:any)=>!publicIPv4(r.address)))throw Error('Unsubscribe destination is not a public internet address.');
 const address=resolved[0].address,body='List-Unsubscribe=One-Click';
 return await new Promise<number>((resolve,reject)=>{
  const req=request({protocol:'https:',hostname:u.hostname,servername:u.hostname,port:443,path:u.pathname+u.search,method:'POST',agent:false,family:4,autoSelectFamily:false,lookup:(_hostname:any,_options:any,callback:any)=>callback(null,address,4),headers:{'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(body.length)},timeout:15000},(res:any)=>{res.resume();const status=res.statusCode||0;if(status>=200&&status<300)resolve(status);else reject(Error(status>=300&&status<400?'Sender redirected the request; no redirect followed.':'Sender did not accept the unsubscribe request ('+status+').'));});
  req.on('error',()=>reject(Error('Unsubscribe response could not be verified. Do not automatically retry.')));req.on('timeout',()=>{req.destroy();reject(Error('Unsubscribe timed out. Outcome unknown; no automatic retry.'))});req.end(body);
 });
}
export function unsubscribeService(db:any,gmail:any,ms:any,random:any,send:any=postOneClick){
 async function inspect(ref:any){
  if(!['gmail','microsoft'].includes(ref.account)||typeof ref.messageId!=='string'||!ref.messageId||ref.messageId.length>2000)throw Error('Invalid source message.');
  const clients=ok(await db.from('kari_mail_clients').select('addresses'));const known=clients.flatMap((c:any)=>c.addresses||[]);
  let message,headers;
  if(ref.account==='gmail'){const m=await gmail('messages/'+encodeURIComponent(ref.messageId)+'?format=full');message=parseMessage(m);headers=m.payload?.headers||[];}
  else{const m=await ms.graph('messages/'+encodeURIComponent(ref.messageId)+'?$select=id,subject,from,body,bodyPreview,hasAttachments,internetMessageHeaders');message=ms.parse(m);headers=m.internetMessageHeaders||[];}
  const result=analyzeSubscription(message,headers,known);
  return {...result,account:ref.account,messageId:ref.messageId,key:ref.account+'|'+ref.messageId};
 }
 return async(input:any)=>{
  if(input.action==='unsubscribe_review'){
   if(!Array.isArray(input.messages)||!input.messages.length||input.messages.length>20)throw Error('Review 1–20 loaded messages at a time.');
   const refs=[...new Map(input.messages.map((r:any)=>[r.account+'|'+r.messageId,r])).values()],entries=[];
   for(const ref of refs){try{entries.push(await inspect(ref));}catch{entries.push({account:(ref as any).account,messageId:(ref as any).messageId,key:(ref as any).account+'|'+(ref as any).messageId,eligible:false,reasons:['Message could not be verified. Nothing will be changed.']});}}
   const nonce=random(),expires=new Date(Date.now()+600000).toISOString();
   const stored=await Promise.all(entries.map(async(e:any)=>({...e,url:undefined,urlHash:e.url?await digest(e.url):null})));
   const row=ok(await db.from('kari_mail_unsubscribe_reviews').insert({user_id:MAIL_OWNER,nonce_hash:await digest(nonce),expires_at:expires,entries:stored,state:'Review'}).select('id').single());
   return {id:row.id,nonce,expiresAt:expires,entries:stored,analysis:'Conservative mailing-list and transaction checks. Suggestions only; nothing unsubscribed.'};
  }
  if(input.action!=='unsubscribe_execute')return undefined;
  if(input.approval!=='Unsubscribe only the selected mailing lists')throw Error('Review and approve the selected mailing lists first.');
  const review=ok(await db.from('kari_mail_unsubscribe_reviews').select('*').eq('id',input.id).eq('user_id',MAIL_OWNER).single());
  if(review.state!=='Review'||review.expires_at<new Date().toISOString()||review.nonce_hash!==await digest(String(input.nonce||'')))throw Error('Review expired or already used. Review again.');
  if(!Array.isArray(input.selected)||!input.selected.length||input.selected.length>20||new Set(input.selected).size!==input.selected.length)throw Error('Select the mailing lists to unsubscribe from.');
  const approved=[];for(const key of input.selected){const original=review.entries.find((e:any)=>e.key===key&&e.eligible);if(!original)throw Error('Selection includes a protected or unreviewed message.');const fresh=await inspect(original);if(!fresh.eligible||await digest(fresh.url)!==original.urlHash||fresh.sender!==original.sender||fresh.method!==original.method)throw Error('A selected source changed. Review the batch again.');approved.push(fresh);}
  const claimed=ok(await db.from('kari_mail_unsubscribe_reviews').update({state:'Executing'}).eq('id',review.id).eq('state','Review').select('id').maybeSingle());if(!claimed)throw Error('This review was already submitted.');
  const results=[],seen=new Set();
  for(const e of approved){const identity=e.account+'|'+e.url;if(seen.has(identity)){results.push({key:e.key,status:'Duplicate list request skipped'});continue;}seen.add(identity);
   if(e.method!=='One-click request'){results.push({key:e.key,status:'Website confirmation required',url:e.url});continue;}
   try{await send(e.url);results.push({key:e.key,status:'Request accepted',detail:'Sender accepted the request. Removal may take several days; delivery is not yet verified.'});}
   catch(err){results.push({key:e.key,status:'Needs attention',detail:err instanceof Error?err.message:'Outcome not verified. No automatic retry.'});}
  }
  ok(await db.from('kari_mail_unsubscribe_reviews').update({state:'Completed',results:results.map(({url,...r}:any)=>r)}).eq('id',review.id));
  return {results,mailUnchanged:true};
 };
}
