import { createClient } from 'npm:@supabase/supabase-js@2.102.1';

const url = Deno.env.get('SUPABASE_URL')!;
const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const owner = '7ee067cc-b907-450b-82a2-a6ee64f10a1f';
const email = 'kari@karikounkel.com';
const app = 'https://flowsuite-kari-preview.vercel.app';
const callback = url + '/functions/v1/kari-calendar';
const scope = 'https://www.googleapis.com/auth/calendar.events.owned';
const calendar = 'https://www.googleapis.com/calendar/v3/calendars/primary';
const ok = ({data,error}: any) => { if (error) throw new Error('Calendar storage request failed.'); return data; };
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
const digest = async (s:string) => new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const hash = async (s:string) => Array.from(await digest(s), x => x.toString(16).padStart(2,'0')).join('');
const credentials = async () => ({
  client_id: ok(await db.rpc('kari_mail_secret',{key:'gmail_client_id'})),
  client_secret: ok(await db.rpc('kari_mail_secret',{key:'gmail_client_secret'}))
});
async function exchange(fields: Record<string,string>) {
  const response = await fetch('https://oauth2.googleapis.com/token',{
    method:'POST', body:new URLSearchParams({...await credentials(), ...fields}), signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Google authorization needs attention. Connect Calendar again.');
  return await response.json();
}

const microsoftAuth = 'https://login.microsoftonline.com/caresmn.com/oauth2/v2.0/';
const microsoftCallback = url+'/functions/v1/kari-mail?action=microsoft_callback';
const microsoftSecret = async (key:string) => ok(await db.rpc('kari_mail_secret',{key}));
const outlookScope = 'https://graph.microsoft.com/Calendars.Read';
const outlookEndpoint = 'https://graph.microsoft.com/v1.0/me/calendarView';

async function outlookEvents(start:number,end:number) {
  const [client_id,client_secret,refresh_token] = await Promise.all([
    microsoftSecret('microsoft_client_id'),microsoftSecret('microsoft_client_secret'),microsoftSecret('microsoft_refresh_token')
  ]);
  if(!client_id||!client_secret||!refresh_token)return {status:'Disconnected',events:[]};
  const response=await fetch(microsoftAuth+'token',{
    method:'POST',body:new URLSearchParams({client_id,client_secret,refresh_token,grant_type:'refresh_token',scope:outlookScope}),
    signal:AbortSignal.timeout(12000)
  });
  const token=await response.json();
  if(!response.ok||!token.access_token){
    const missing=['consent_required','interaction_required','invalid_scope'].includes(token.error)
      ||(token.error_codes||[]).includes(65001);
    return {status:missing?'Approval required':'Authorization needs attention',events:[]};
  }
  if(!String(token.scope||'').split(' ').some(value=>/(^|\/)Calendars\.Read$/i.test(value)))
    return {status:'Approval required',events:[]};
  const query=new URLSearchParams({startDateTime:new Date(start).toISOString(),endDateTime:new Date(end).toISOString(),
    '$select':'id,iCalUId,subject,body,start,end,isAllDay,isCancelled,location,webLink,onlineMeeting,attendees,responseStatus',
    '$top':'100'});
  let next=outlookEndpoint+'?'+query;
  const events=[];
  for(let page=0;next&&page<8;page++){
    const target=new URL(next);
    if(target.origin!=='https://graph.microsoft.com'||target.pathname!=='/v1.0/me/calendarView')
      throw Error('Unexpected Outlook calendar page.');
    const result=await fetch(target,{headers:{Authorization:'Bearer '+token.access_token,
      Prefer:'outlook.timezone="UTC", outlook.body-content-type="text", IdType="ImmutableId"'},signal:AbortSignal.timeout(12000)});
    if(result.status===403)return {status:'Approval required',events:[]};
    if(!result.ok)throw Error('Outlook calendar request failed.');
    const data=await result.json();
    const normalize=(value:any,allDay:boolean)=>allDay?{date:value.dateTime.slice(0,10)}:
      {dateTime:value.dateTime.replace(/(Z|[+-]\d\d:\d\d)$/,'')+'Z'};
    for(const event of data.value||[]){
      if(event.isCancelled||event.responseStatus?.response==='declined'||!event.id||!event.start?.dateTime||!event.end?.dateTime)continue;
      events.push({id:'outlook:'+event.id,source:'outlook',iCalUID:event.iCalUId,summary:event.subject,
        start:normalize(event.start,event.isAllDay),end:normalize(event.end,event.isAllDay),
        description:event.body?.content,descriptionIsText:event.body?.contentType==='text',
        location:event.location?.displayName,htmlLink:event.webLink,joinUrl:event.onlineMeeting?.joinUrl,
        attendees:(event.attendees||[]).map((attendee:any)=>({email:attendee.emailAddress?.address,displayName:attendee.emailAddress?.name,self:attendee.emailAddress?.address?.toLowerCase()==='kari@caresmn.com'}))});
    }
    next=data['@odata.nextLink']||'';
  }
  if(next)throw Error('Too many Outlook appointments in this range.');
  return {status:'Connected',events};
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const allowed = origin === app;
  const headers = {'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',
    ...(allowed ? {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type'} : {})};
  const reply = (data:unknown, status=200) => new Response(JSON.stringify(data),{status,headers});
  if (req.method === 'OPTIONS') return new Response(null,{status:allowed?204:403,headers});
  if (req.method === 'GET') {
    const query=new URL(req.url).searchParams;
    const outlookState=query.get('state')||'';
    if(outlookState.startsWith('outlook-')){
      let outcome='attention';
      try{
        const pending=ok(await db.from('kari_mail_oauth_states').delete().eq('state_hash',await hash(outlookState))
          .eq('account_id','outlook-calendar').eq('user_id',owner).gt('expires_at',new Date().toISOString()).select('verifier').maybeSingle());
        const code=query.get('code');
        if(!pending||!code)throw Error('Outlook authorization was not completed.');
        const [client_id,client_secret]=await Promise.all([microsoftSecret('microsoft_client_id'),microsoftSecret('microsoft_client_secret')]);
        const result=await fetch(microsoftAuth+'token',{method:'POST',body:new URLSearchParams({
          client_id,client_secret,code,grant_type:'authorization_code',redirect_uri:microsoftCallback,code_verifier:pending.verifier
        }),signal:AbortSignal.timeout(12000)});
        if(!result.ok)throw Error('Outlook calendar permission could not be verified.');
        const {access_token}=await result.json();
        if(!access_token)throw Error('Outlook calendar permission could not be verified.');
        const probe=await outlookEvents(Date.now(),Date.now()+86400000);
        if(probe.status==='Connected')outcome='connected';
      }catch{/* Keep OAuth details private. */}
      return new Response(null,{status:303,headers:{Location:app+'/?outlookCalendar='+outcome+'#Today','Cache-Control':'no-store'}});
    }
    let result = 'attention';
    try {
      const query = new URL(req.url).searchParams;
      const code = query.get('code'), state = query.get('state');
      if (!code || !state || !/^[a-f0-9]{64}$/.test(state)) throw new Error('Invalid callback');
      const pending = ok(await db.from('kari_mail_oauth_states').delete().eq('state_hash',await hash(state))
        .eq('account_id','calendar').eq('user_id',owner).gt('expires_at',new Date().toISOString()).select('verifier').maybeSingle());
      if (!pending) throw new Error('Expired callback');
      const token = await exchange({code, code_verifier:pending.verifier,redirect_uri:callback,grant_type:'authorization_code'});
      if (!token.refresh_token || !String(token.scope).split(' ').includes(scope)) throw new Error('Calendar permission missing');
      const identity = await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
        headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(10000)
      });
      const profile = await identity.json();
      if (!identity.ok || profile.email !== email || profile.email_verified !== true) throw new Error('Wrong Google account');
      ok(await db.rpc('kari_calendar_token',{value:token.refresh_token}));
      result = 'connected';
    } catch { /* OAuth credentials and provider responses stay out of logs. */ }
    return new Response(null,{status:303,headers:{Location:app+'/?calendar='+result+'#Today','Cache-Control':'no-store'}});
  }
  if (req.method !== 'POST' || (origin && !allowed)) return reply({error:'Not allowed.'},403);
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return reply({error:'Sign in to KARI.'},401);
  const {data:{user}} = await db.auth.getUser(auth.slice(7));
  if (user?.id !== owner) return reply({error:'Kari owner access required.'},403);
  try {
    const input = await req.json();
    if (input.action === 'connect') {
      const {client_id,client_secret} = await credentials();
      if (!client_id || !client_secret) throw new Error('Google application setup is required.');
      const state = random(), verifier = random();
      ok(await db.from('kari_mail_oauth_states').delete().eq('account_id','calendar').lt('expires_at',new Date().toISOString()));
      ok(await db.from('kari_mail_oauth_states').insert({state_hash:await hash(state),verifier,user_id:owner,account_id:'calendar',expires_at:new Date(Date.now()+600000).toISOString()}));
      const challenge = btoa(String.fromCharCode(...await digest(verifier))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const params = new URLSearchParams({client_id,redirect_uri:callback,response_type:'code',scope:'openid email '+scope,
        access_type:'offline',prompt:'consent',state,code_challenge:challenge,code_challenge_method:'S256',login_hint:email});
      return reply({data:{url:'https://accounts.google.com/o/oauth2/v2/auth?'+params}});
    }
    if(input.action==='outlook_connect'){
      const client_id=await microsoftSecret('microsoft_client_id');
      if(!client_id)throw Error('Connect Microsoft 365 in Email first.');
      const state='outlook-'+random(),verifier=random();
      ok(await db.from('kari_mail_oauth_states').delete().eq('account_id','outlook-calendar').lt('expires_at',new Date().toISOString()));
      ok(await db.from('kari_mail_oauth_states').insert({state_hash:await hash(state),verifier,user_id:owner,
        account_id:'outlook-calendar',expires_at:new Date(Date.now()+600000).toISOString()}));
      const challenge=btoa(String.fromCharCode(...await digest(verifier))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const params=new URLSearchParams({client_id,response_type:'code',redirect_uri:microsoftCallback,
        response_mode:'query',scope:outlookScope,state,code_challenge:challenge,code_challenge_method:'S256',
        login_hint:'kari@caresmn.com',prompt:'consent'});
      return reply({data:{url:microsoftAuth+'authorize?'+params}});
    }
    if(input.action==='outlook_list'){
      const start=Date.parse(input.start),end=Date.parse(input.end);
      if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>8*86400000)throw Error('Choose a valid week.');
      return reply({data:await outlookEvents(start,end)});
    }
    const refresh = ok(await db.rpc('kari_calendar_token'));
    if (!refresh) return reply({data:{connected:false,events:[]}});
    const token = await exchange({refresh_token:refresh,grant_type:'refresh_token'});
    async function google(path:string, init:RequestInit={}) {
      const r = await fetch(calendar+path,{...init,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json',...init.headers},signal:AbortSignal.timeout(15000)});
      if (r.status===412) throw new Error('This appointment changed in Google Calendar. Refresh before editing.');
      if (!r.ok) throw new Error('Google Calendar request failed ('+r.status+'). Check Calendar API access and reconnect if needed.');
      return await r.json();
    }
    if (input.action === 'list') {
      const start = Date.parse(input.start), end = Date.parse(input.end);
      if (!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>8*86400000) throw new Error('Choose a valid week.');
      const params = new URLSearchParams({timeMin:new Date(start).toISOString(),timeMax:new Date(end).toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'250',
        fields:'nextPageToken,items(id,iCalUID,etag,summary,description,start,end,location,colorId,htmlLink,hangoutLink,conferenceData,attendees(email,self,displayName,responseStatus),organizer(self),eventType,recurringEventId,recurrence,locked)'});
      const events=[];
      for(let page=0;page<8;page++){
        const result=await google('/events?'+params);
        events.push(...(result.items||[]).filter((event:any)=>!event.attendees?.some((attendee:any)=>attendee.self && attendee.responseStatus==='declined')));
        if(!result.nextPageToken)return reply({data:{connected:true,events}});
        params.set('pageToken',result.nextPageToken);
      }
      throw new Error('Too many appointments in this range.');
    }
    if (input.action === 'save') {
      const summary=String(input.title||'').trim(), location=String(input.location||'').trim();
      const start=Date.parse(input.start),end=Date.parse(input.end);
      if(!summary||summary.length>500||location.length>1000||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new Error('Enter a title and valid start and end times.');
      const body={summary,location,start:{dateTime:new Date(start).toISOString(),timeZone:'America/Chicago'},end:{dateTime:new Date(end).toISOString(),timeZone:'America/Chicago'}};
      if(input.id){
        if(String(input.id).startsWith('outlook:'))throw Error('Open this appointment in Outlook to edit it.');
        const id='/events/'+encodeURIComponent(String(input.id));
        const event=await google(id);
        if(event.etag!==input.etag)throw new Error('This appointment changed in Google Calendar. Refresh before editing.');
        if(!event.organizer?.self||event.locked||event.eventType!=='default'||event.attendees?.some((a:any)=>!a.self)||event.recurringEventId||event.recurrence||!event.start?.dateTime)throw new Error('Open this appointment in Google Calendar to make changes.');
        return reply({data:await google(id+'?sendUpdates=none',{method:'PATCH',headers:{'If-Match':event.etag},body:JSON.stringify(body)})});
      }
      const id=String(input.requestId||'').replace(/-/g,'');
      if(!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid appointment request.');
      return reply({data:await google('/events?sendUpdates=none',{method:'POST',body:JSON.stringify({...body,id})})});
    }
    return reply({error:'Unknown calendar action.'},400);
  } catch(e) {
    return reply({error:e instanceof Error?e.message:'Calendar request failed.'},400);
  }
});
