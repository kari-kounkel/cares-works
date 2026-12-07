export const MAIL_OWNER='7ee067cc-b907-450b-82a2-a6ee64f10a1f';
export const MAIL_ACCOUNT='kari@karikounkel.com';
export const CLIENT_KEYS=['inbox','sams-place','ravmotors','bambooty','hoglund','marco','frank','dac','prographics','colleen'];
export const MAIL_SCOPES=['https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/gmail.send'];
export function addresses(value){const list=Array.isArray(value)?value:String(value||'').split(',');const normalized=[...new Set(list.map(s=>String(s).trim().toLowerCase()).filter(Boolean))];if(normalized.length>20||normalized.some(s=>! /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(s)||/[\r\n]/.test(s)))throw Error('Enter valid email addresses separated by commas.');return normalized;}
export function validateDraft(input,complete=true){const to=addresses(input.to),cc=addresses(input.cc);const subject=String(input.subject||'').trim(),body=String(input.body||'');if((complete&&(!to.length||!subject||!body.trim()))||subject.length>500||/[\r\n]/.test(subject)||body.length>100000)throw Error('Add recipients, a subject and a message (up to 100,000 characters).');const image=validateSignatureImage(input.signatureImage);const signatureMarkup=typeof input.signatureMarkup==="string"&&input.signatureMarkup.length<=5000&&body.endsWith(input.signatureMarkup)?input.signatureMarkup:null;return {to,cc,subject,body,...(image?{signatureImage:image}:{}),...(signatureMarkup?{signatureMarkup}:{}),threadId:input.threadId||null,replyId:input.replyId||null};}
export function validateSignatureImage(image){
  if(!image)return null;
  const {type,data}=image;
  if(typeof data!=='string'||data.length>136536||data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))
    throw Error('Choose a PNG or JPEG signature image under 100 KB.');
  const bytes=atob(data);
  const png=type==='image/png'&&bytes.startsWith('\x89PNG\r\n\x1a\n');
  const jpeg=type==='image/jpeg'&&bytes.startsWith('\xff\xd8\xff');
  if(bytes.length>102400||(!png&&!jpeg))throw Error('Choose a PNG or JPEG signature image under 100 KB.');
  return {type,data};
}
export const b64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
export const encode64=value=>b64(new TextEncoder().encode(value));
export function decode64(value){const text=atob(value.replace(/-/g,'+').replace(/_/g,'/'));return new TextDecoder().decode(Uint8Array.from(text,c=>c.charCodeAt(0)));}
export function htmlText(value){return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;/g,"'");}
export function parseMessage(m){const h=name=>m.payload?.headers?.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value||'';const plain=[],html=[],attachments=[];function walk(p){if(p.filename&&p.body?.attachmentId)attachments.push({id:p.body.attachmentId,messageId:m.id,name:p.filename,mime:p.mimeType,size:p.body.size||0});else if(p.body?.data){if(p.mimeType==='text/plain')plain.push(decode64(p.body.data));else if(p.mimeType==='text/html')html.push(htmlText(decode64(p.body.data)));}for(const part of p.parts||[])walk(part);}walk(m.payload||{});return {id:m.id,threadId:m.threadId,from:h('from'),to:h('to'),cc:h('cc'),subject:h('subject'),replyTo:h('reply-to'),rfcId:h('message-id'),references:h('references'),date:new Date(Number(m.internalDate)).toISOString(),labels:m.labelIds||[],text:plain.join('\n')||html.join('\n'),attachments};}
export function replyAddresses(message,own=MAIL_ACCOUNT){const extract=raw=>[...String(raw||'').matchAll(/<?([a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,})>?/gi)].map(m=>m[1]);const from=extract(message.from);const raw=from.some(a=>a.toLowerCase()===own.toLowerCase())?message.to:message.replyTo||message.from;return addresses(extract(raw)).filter(a=>a!==own.toLowerCase());}
export function signatureParts(text){
  const pattern=/\[logo\]|\*\*([^*\r\n]+)\*\*|\*([^*\r\n]+)\*|\[([^\]\r\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts=[];
  let offset=0;
  for(const match of text.matchAll(pattern)){
    if(match.index>offset)parts.push({text:text.slice(offset,match.index)});
    if(match[0]==='[logo]')parts.push({text:'',kind:'image'});
    else if(match[1])parts.push({text:match[1],kind:'bold'});
    else if(match[2])parts.push({text:match[2],kind:'italic'});
    else parts.push({text:match[3],kind:'link',href:match[4]});
    offset=match.index+match[0].length;
  }
  if(offset<text.length)parts.push({text:text.slice(offset)});
  return parts;
}
const escapeHtml=text=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
export function splitSignature(payload){
  const markup=payload.signatureMarkup;
  return markup&&payload.body.endsWith(markup)
    ?{message:payload.body.slice(0,-markup.length),parts:signatureParts(markup)}
    :{message:payload.body,parts:[]};
}
export function makeMime(payload,draftId,reply,account=MAIL_ACCOUNT){const clean=s=>String(s||'').replace(/[\r\n]/g,' ').slice(0,1000);const lines=['From: '+account,'To: '+payload.to.join(', '),...(payload.cc.length?['Cc: '+payload.cc.join(', ')]:[]),'Subject: =?UTF-8?B?'+encode64(payload.subject)+'?=','Message-ID: <kari-'+draftId+'@karikounkel.com>','MIME-Version: 1.0'];if(reply?.rfcId){lines.push('In-Reply-To: '+clean(reply.rfcId),'References: '+clean([reply.references,reply.rfcId].filter(Boolean).join(' ')));}const wrap=value=>(value.match(/.{1,76}/g)||[]).join('\r\n');
const image=validateSignatureImage(payload.signatureImage);
const {message,parts}=splitSignature(payload);
const plain=message+parts.map(part=>part.text+(part.href?' ('+part.href+')':'')).join('');
if(!image&&!parts.length){
  lines.push('Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode64(plain)));
}else{
  const alternative='kari-alt-'+draftId,related='kari-inline-'+draftId,cid='signature-'+draftId+'@karikounkel.com';
  const hasPlacement=parts.some(part=>part.kind==='image');
  const width=hasPlacement?200:280;
  const imageHtml=image?'<img src="cid:'+cid+'" alt="Signature logo" width="'+width+'" style="max-width:100%;height:auto">':'';
  const formatted=parts.map(part=>{
    const text=escapeHtml(part.text);
    if(part.kind==='image')return imageHtml;
    if(part.kind==='bold')return '<strong>'+text+'</strong>';
    if(part.kind==='italic')return '<em>'+text+'</em>';
    if(part.href)return '<a href="'+escapeHtml(part.href)+'">'+text+'</a>';
    return text;
  }).join('');
  const html='<div>'+(escapeHtml(message)+formatted).replace(/\r?\n/g,'<br>')+
    (image&&!hasPlacement?'<br>'+imageHtml:'')+'</div>';
  lines.push('Content-Type: multipart/alternative; boundary="'+alternative+'"','',
    '--'+alternative,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode64(plain)),'--'+alternative);
  if(image)lines.push('Content-Type: multipart/related; boundary="'+related+'"','','--'+related);
  lines.push('Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(encode64(html)));
  if(image)lines.push('--'+related,'Content-Type: '+image.type,'Content-Transfer-Encoding: base64','Content-ID: <'+cid+'>',
    'Content-Disposition: inline','',wrap(image.data),'--'+related+'--');
  lines.push('--'+alternative+'--');
}return encode64(lines.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
export async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof value==='string'?value:JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');}
export function reviewSnapshot(draft){return {account:draft.account_id==='microsoft'?'kari@caresmn.com':MAIL_ACCOUNT,accountId:draft.account_id||'gmail',id:draft.id,client: draft.client_key,version:draft.version,payload:draft.payload};}
