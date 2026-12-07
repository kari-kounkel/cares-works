export const FOLLOW_UP=['Not started','Needs follow-up','Scheduled','Waiting','Complete','No follow-up'];
export const IMPORT_SOURCES=['Founders Founding','Ladybug / ROOTED','Chasing Chickens','CARES Works','Substack','Minuteman customer databases','Other'];
export const emailKey=v=>String(v||'').trim().toLowerCase();
export const phoneKey=v=>{return String(v||'').replace(/\D/g,'');};
export function contactMatches(person,contacts){const email=emailKey(person.email),phone=phoneKey(person.phone);return contacts.filter(c=>email&&emailKey(c.email)===email||phone&&phoneKey(c.phone)===phone);}
export function directoryRows(contacts,relationships,{search='',venture='',role='',source='',follow='',archive='active',sort='display_name',direction='asc'}={}){
 const q=search.toLowerCase().trim(),digits=phoneKey(search),needsRelationships=!!(venture||role||source),byContact=new Map(),compare=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}).compare;
 if(needsRelationships)for(const r of relationships){const group=byContact.get(r.contact_id)||[];group.push(r);byContact.set(r.contact_id,group);}
 return contacts.filter(c=>{
  if(archive==='active'&&c.archived_at||archive==='archived'&&!c.archived_at)return false;
  if(q&&![c.display_name,c.company,c.email,c.phone].join(' ').toLowerCase().includes(q)&&!(digits.length>2&&phoneKey(c.phone).includes(digits)))return false;
  if(needsRelationships&&!(byContact.get(c.id)||[]).some(r=>(!venture||r.venture===venture)&&(!role||r.role===role)&&(!source||r.source===source)))return false;
  return !follow||c.follow_up_status===follow;
 }).sort((a,b)=>compare(String(a[sort]||''),String(b[sort]||''))*(direction==='asc'?1:-1));
}
export function parseContactsCsv(text){
 if(text.length>1000000)throw Error('Use a CSV smaller than 1 MB.');text=text.replace(/^\uFEFF/,'');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"'){quoted=false;closed=true;}else cell+=ch;}else if(ch==='"'){if(cell.trim())throw Error('Unexpected quote in CSV.');quoted=true;}else if(ch===','||ch==='\n'||ch==='\r'){row.push(cell);cell='';closed=false;if(ch!==','){if(ch==='\r'&&text[i+1]==='\n')i++;if(row.some(x=>x.trim()))rows.push(row);row=[];}}else{if(closed&&!/\s/.test(ch))throw Error('Unexpected text after a quoted value.');cell+=ch;}}
 if(quoted)throw Error('A quoted value is unfinished.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
 if(rows.length<2)throw Error('Include headers and at least one data row.');const headers=rows.shift().map(x=>x.trim());if(new Set(headers).size!==headers.length)throw Error('CSV column headings must be unique.');if(rows.length>500)throw Error('Review at most 500 rows per import.');if(rows.some(r=>r.length>headers.length))throw Error('Some rows have more values than headers.');
 return {headers,rows};
}
const columnAliases={display_name:['name','full name','display name','contact name'],first_name:['first name','firstname'],last_name:['last name','lastname'],company:['company','organization','business'],email:['email','email address','e-mail'],phone:['phone','phone number','mobile','telephone'],notes:['notes','comments'],venture:['venture','brand'],role:['role','relationship','relationship type'],referred_by:['referred by','referral'],source_ref:['source reference','source_ref']};
export function guessContactMapping(headers){return Object.fromEntries(Object.entries(columnAliases).map(([key,names])=>[key,headers.find(h=>names.includes(h.toLowerCase().trim()))||'']));}
export function planContactImport(csv,mapping,contacts,uuid=()=>crypto.randomUUID()){
 const pending=new Map();return csv.rows.map((cells,i)=>{
  const get=key=>mapping[key]?String(cells[csv.headers.indexOf(mapping[key])]||'').trim():'';
  const email=get('email'),name=get('display_name')||[get('first_name'),get('last_name')].filter(Boolean).join(' ')||email;
  const document={display_name:name,email,company:get('company'),phone:get('phone'),notes:get('notes')};
  const result={row:i+2,id:uuid(),action:'new',document,venture:get('venture'),role:get('role')||'contact',referred_by:get('referred_by'),source_ref:get('source_ref'),reason:'New person'};
  if(!name||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){return {...result,action:'review',reason:'Missing name/email or invalid email — correct the source or skip'};}
  const sameEmail=email?contacts.filter(c=>emailKey(c.email)===emailKey(email)):[];
  const samePhone=contactMatches(document,contacts).filter(c=>phoneKey(document.phone)&&phoneKey(c.phone)===phoneKey(document.phone));
  if(sameEmail.length===1){result.id=sameEmail[0].id;result.action='match';result.reason='Existing email — add relationship; keep current profile';}
  else if(sameEmail.length>1){result.action='review';result.reason='More than one existing email match';}
  else if(samePhone.length===1&&samePhone[0].display_name.trim().toLowerCase()===name.toLowerCase()){result.id=samePhone[0].id;result.action='match';result.reason='Matching name and phone — review relationship';}
  else if(samePhone.length){result.action='review';result.reason='Phone belongs to an existing contact — review before importing';}
  else if(email&&pending.has(emailKey(email))){result.id=pending.get(emailKey(email));result.action='match';result.reason='Same person as an earlier CSV row — add relationship';}
  if(result.action==='new'&&email)pending.set(emailKey(email),result.id);
  return result;
 });
}
export function workspaceHref(link,records=[]){if(link.discovery_id)return '/?discovery='+encodeURIComponent(link.discovery_id)+'#Field%20Discovery';const p=records.find(r=>r.id===link.project_id);return p?.body?.contactDirectoryWorkspace||['bambooty','marco','frank','dac','prographics','colleen'].includes(link.project_id)?'/?client='+encodeURIComponent(link.project_id)+'#Clients':'/?project='+encodeURIComponent(link.project_id)+'#Projects';}
