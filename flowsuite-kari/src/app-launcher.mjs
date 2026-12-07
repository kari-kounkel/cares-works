import {safeUrl} from './core.mjs';
export function launchUrl(value){
 const valid=safeUrl(value);if(!valid)return null;
 const u=new URL(valid);
 try{if(/(?:\{|\}|\[|\])/.test(decodeURIComponent(u.pathname)))return null;}catch{return null;}
 if([...u.searchParams.keys()].some(k=>/token|secret|password|code|key|vercel_share/i.test(k)))return null;
 if(/(?:Invite|Access|SignIn)=/i.test(u.hash))return null;
 return valid;
}
export function launcherEntries(records){
 const entries=new Map();
 for(const row of records){const b=row.body,m=b?.launcher;if(row.kind!=='resource'||!m?.enabled)continue;
  const href=launchUrl(m.url||b.url),key=href||row.id;
  const entry={row,id:row.id,title:m.title||b.name,description:m.description||'',type:m.type||'Website',group:m.group||'My links',aliases:m.aliases||[],archived:!!m.archived,featured:!!m.featured,order:m.order??100,href,checkedAt:m.checkedAt||null,check:m.check||'Not checked',access:m.access||'Destination controls access',reason:m.reason||(!href?'A valid destination is not available yet.':''),source:m.source||'Existing KARI link'};
  if(!entries.has(key)||entry.order<entries.get(key).order)entries.set(key,entry);
 }
 return [...entries.values()].sort((a,b)=>a.order-b.order||a.title.localeCompare(b.title));
}
export function findApps(entries,query='',section='Main'){
 const q=query.trim().toLowerCase();
 return entries.filter(e=>{
  if(q&&![e.title,e.description,e.group,e.type,...e.aliases].join(' ').toLowerCase().includes(q))return false;
  if(section==='All'||(section==='Main'&&q))return true;
  if(section==='Archived')return e.archived;
  if(e.archived)return false;
  if(section==='Main')return e.type!=='Tool';
  if(section==='Needs attention')return !e.href||/attention|unavailable|failed|not checked/i.test(e.check);
  if(section==='Tools')return e.type==='Tool';
  return e.type===section;
 });
}
