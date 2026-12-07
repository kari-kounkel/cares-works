import {MAIL_OWNER} from '../../../src/mail-core.mjs';
const ok=(r:any)=>{if(r.error)throw Error(r.error.message);return r.data;};
const uuid=(v:any)=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v);
export function organization(db:any){
 const folders=async()=>ok(await db.from('kari_mail_folders').select('*').eq('user_id',MAIL_OWNER).order('position').order('name'));
 return async(input:any)=>{
  const action=input.action;
  if(!['folders','save_folder','delete_folder','file_thread','folder_threads'].includes(action))return undefined;
  const all=await folders();
  if(action==='folders')return {folders:all,filing:ok(await db.from('kari_mail_filing').select('account_id,provider_id,folder_id').eq('user_id',MAIL_OWNER))};
  if(action==='save_folder'){
   const name=String(input.name||'').trim(),parent=input.parentId||null;
   if(!name||name.length>80)throw Error('Folder names need 1–80 characters.');
   if(parent&&!all.some((f:any)=>f.id===parent))throw Error('Parent folder not found.');
   if(all.some((f:any)=>f.id!==input.id&&f.parent_id===parent&&f.name.toLowerCase()===name.toLowerCase()))throw Error('A folder with this name already exists here.');
   const row=all.find((f:any)=>f.id===input.id);
   if(input.id&&!row)throw Error('Folder not found.');
   let cursor=parent;const visited=new Set();while(cursor){if(cursor===input.id||visited.has(cursor))throw Error('A folder cannot contain itself.');visited.add(cursor);cursor=all.find((f:any)=>f.id===cursor)?.parent_id;}
   const patch={name,parent_id:parent,position:Number.isSafeInteger(input.position)?input.position:row?.position||0};
   if(row){const changed=ok(await db.from('kari_mail_folders').update({...patch,version:row.version+1}).eq('id',row.id).eq('user_id',MAIL_OWNER).eq('version',input.version).select().maybeSingle());if(!changed)throw Error('Folder changed. Refresh before editing.');return changed;}
   return ok(await db.from('kari_mail_folders').insert({...patch,user_id:MAIL_OWNER}).select().single());
  }
  if(action==='delete_folder'){
   if(!uuid(input.id)||!all.some((f:any)=>f.id===input.id))throw Error('Folder not found.');
   if(all.some((f:any)=>f.parent_id===input.id))throw Error('Remove subfolders first.');
   const refs=ok(await db.from('kari_mail_filing').select('provider_id').eq('folder_id',input.id).limit(1));if(refs.length)throw Error('Only empty folders can be deleted.');
   return ok(await db.from('kari_mail_folders').delete().eq('id',input.id).eq('user_id',MAIL_OWNER).select());
  }
  if(action==='file_thread'){
   const refs=input.threads;if(!Array.isArray(refs)||!refs.length||refs.length>100)throw Error('Select 1–100 conversations.');
   if(input.folderId&&!all.some((f:any)=>f.id===input.folderId))throw Error('Folder not found.');
   const verified=[];
   for(const ref of refs){
    if(!['gmail','microsoft','icloud','freedomforce'].includes(ref.account)||typeof ref.provider_id!=='string'||ref.provider_id.length>2000)throw Error('Invalid conversation reference.');
    const thread=ok(await db.from('kari_mail_threads').select('provider_id').eq('account_id',ref.account).eq('client_key','inbox').eq('provider_id',ref.provider_id).maybeSingle());
    if(!thread)throw Error('Open each conversation before filing it.');
    verified.push({user_id:MAIL_OWNER,account_id:ref.account,provider_id:ref.provider_id,client_key:'inbox',folder_id:input.folderId});
   }
   for(const ref of verified){if(input.folderId)ok(await db.from('kari_mail_filing').upsert(ref,{onConflict:'user_id,account_id,provider_id'}));else ok(await db.from('kari_mail_filing').delete().eq('user_id',MAIL_OWNER).eq('account_id',ref.account_id).eq('provider_id',ref.provider_id));}
   return {filed:verified.length,providerUnchanged:true};
  }
  if(!all.some((f:any)=>f.id===input.folderId))throw Error('Folder not found.');
  const refs=ok(await db.from('kari_mail_filing').select('account_id,provider_id').eq('user_id',MAIL_OWNER).eq('folder_id',input.folderId));
  const threads=[];for(const ref of refs){const t=ok(await db.from('kari_mail_threads').select('*').eq('account_id',ref.account_id).eq('client_key','inbox').eq('provider_id',ref.provider_id).maybeSingle());if(t)threads.push({...t,account:ref.account_id,from:t.messages?.at(-1)?.from||'',count:t.messages?.length||0});}
  return {threads:threads.sort((a,b)=>b.latest_at.localeCompare(a.latest_at))};
 };
}

export async function moveMessage(db:any,gmail:any,ms:any,input:any){
 const isMS=input.accountId==='microsoft',accountId=isMS?'microsoft':'gmail',restore=input.action==='restore_message';
 const messageId=typeof input.messageId==='string'?input.messageId:'';
 if(!messageId||messageId.length>2000)throw Error('Select a message first.');
 const state=ok(await db.from('kari_mail_accounts').select('scopes').eq('id',accountId).single());
 const scopes=String(state.scopes||'').toLowerCase().split(/\s+/),permission=isMS?'mail.readwrite':'https://www.googleapis.com/auth/gmail.modify';
 if(!scopes.some((s:string)=>s===permission||(isMS&&s==='https://graph.microsoft.com/'+permission)))throw Error('Authorize '+(isMS?'Outlook Mail.ReadWrite':'Gmail gmail.modify')+' in Connections first.');
 const prior=ok(await db.from('kari_mail_moves').select('*').eq('user_id',MAIL_OWNER).eq('account_id',accountId).eq('message_id',messageId).order('created_at',{ascending:false}).limit(1));
 if(prior[0]&&['Pending','Uncertain'].includes(prior[0].state))throw Error('The previous move needs verification. Refresh the provider folder before retrying.');
 const id=encodeURIComponent(messageId);
 const current=isMS?await ms.graph('messages/'+id+'?$select=id,parentFolderId'):await gmail('messages/'+id+'?format=minimal');
 const deleted=isMS?await ms.graph('mailFolders/deleteditems?$select=id'):null;
 const inTrash=isMS?current.parentFolderId===deleted.id:current.labelIds?.includes('TRASH');
 if((restore&&!inTrash)||(!restore&&inTrash))return {confirmed:true,messageId:current.id,folder:restore?'Already restored':'Trash',unchanged:true};
 const original=restore?prior.find((p:any)=>p.action==='trash_message'&&p.state==='Confirmed'):null;
 const destination=restore?(original?.original_folder||'inbox'):'deleteditems';
 const expected=isMS?await ms.graph('mailFolders/'+encodeURIComponent(destination)+'?$select=id'):null;
 const row=ok(await db.from('kari_mail_moves').insert({user_id:MAIL_OWNER,account_id:accountId,message_id:messageId,action:input.action,state:'Pending',original_folder:isMS?current.parentFolderId:null,original_inbox:!!current.labelIds?.includes('INBOX')}).select().single());
 try{
  let moved=isMS?await ms.graph('messages/'+id+'/move',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({destinationId:destination})}):await gmail('messages/'+id+'/'+(restore?'untrash':'trash'),{method:'POST'});
  if(!isMS&&restore&&original?.original_inbox&&!moved.labelIds?.includes('INBOX'))moved=await gmail('messages/'+id+'/modify',{method:'POST',body:JSON.stringify({addLabelIds:['INBOX']})});
  if(isMS?(!moved.id||moved.parentFolderId!==expected.id):(moved.id!==messageId||Boolean(moved.labelIds?.includes('TRASH'))!==!restore))throw Error('Provider did not confirm the destination.');
  ok(await db.from('kari_mail_moves').update({state:'Confirmed',provider_message_id:moved.id}).eq('id',row.id));
  return {confirmed:true,messageId:moved.id,folder:restore?(original?'Original folder':'Inbox'):(isMS?'Deleted Items':'Trash')};
 }catch(e){const status=(e as any).providerStatus;ok(await db.from('kari_mail_moves').update({state:[400,401,403,404,429].includes(status)?'Failed':'Uncertain'}).eq('id',row.id));throw e;}
}
