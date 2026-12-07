import {createClient} from '@supabase/supabase-js';
export const OWNER='7ee067cc-b907-450b-82a2-a6ee64f10a1f';
export const local=import.meta.env.VITE_KARI_LOCAL==='true';
export const sb=local?null:createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY,{auth:{storageKey:'flowsuite-kari-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
async function call(path,data){const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data||{})});const j=await r.json();if(!r.ok||j.error)throw Error(j.error||'Request failed');return j.data}
const check=r=>{if(r.error)throw Error(r.error.message);return r.data};
export const api={
 async session(){if(local)return call('session');const {data:{session}}=await sb.auth.getSession();return session?.user||null},
 async login(email,password){if(local)return call('login',{email,password});const d=check(await sb.auth.signInWithPassword({email,password}));if(d.user.id!==OWNER){await sb.auth.signOut({scope:'local'});throw Error('This workspace is private to Kari.')}return d.user},
 async requestCode(){if(local)throw Error('Email sign-in is available on the private HTTPS preview.');check(await sb.auth.signInWithOtp({email:'kari@karikounkel.com',options:{shouldCreateUser:false}}));},
 async codeLogin(token){const d=check(await sb.auth.verifyOtp({email:'kari@karikounkel.com',token,type:'email'}));if(d.user?.id!==OWNER){await sb.auth.signOut({scope:'local'});throw Error('Kari access only.');}return d.user;},
 async magicLogin(token_hash){const d=check(await sb.auth.verifyOtp({token_hash,type:'magiclink'}));if(d.user?.id!==OWNER){await sb.auth.signOut({scope:'local'});throw Error('Kari access only.');}return d.user;},
 async setPassword(password){if(local)throw Error('Password settings are for the isolated hosted account.');check(await sb.auth.updateUser({password}));},
 async connectVercel(credential,expiresAt){if(local)throw Error('Hosted connection setup is available on the private HTTPS preview.');check(await sb.rpc('kari_connect_vercel',{credential,expires_at:expiresAt||null}));},
 async logout(){if(local)return call('logout');check(await sb.auth.signOut({scope:'local'}))},
 async snapshot(){if(local)return call('snapshot');const results=await Promise.all([sb.from('kari_records').select('*').order('updated_at',{ascending:false}),sb.from('kari_activity').select('*').order('created_at',{ascending:false}).limit(500),sb.from('kari_sync_sources').select('*').order('name')]);return {records:check(results[0]),activity:check(results[1]),syncSources:check(results[2]),board:[],boardError:'The existing Command Board remains separate and linked; no client database is connected.'}},
 async save(row){if(local)return call('save',row);return check(await sb.rpc('kari_save',{record_id:row.id,record_kind:row.kind,record_body:row.body,expected_version:row.version||0}))},
 async intake(project,body,key){if(local)return call('intake',{project,body,key});return check(await sb.from('kari_activity').insert({project_id:project,body:{...body,stage:'Reported'},event_key:key}).select().single())}
};
