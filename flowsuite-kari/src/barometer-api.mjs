import {sb} from './api';
export async function barometerRequest(action,data={},token='',file){
 const session=token?null:(await sb.auth.getSession()).data.session,headers=session?{Authorization:'Bearer '+session.access_token}:{},input={...data,action,...(token?{token}:{})};
 let body;if(file){body=new FormData();body.set('request',JSON.stringify(input));body.set('file',file)}else{headers['Content-Type']='application/json';body=JSON.stringify(input)}
 const response=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/'+(action.startsWith('qbo_')?'barometer-qbo':'strategic-barometer'),{method:'POST',headers,body}),result=await response.json();
 if(!response.ok){const e=Error(result.error||'Barometer request failed');e.privateConflict=result.privateConflict;e.conflict=result.conflict;e.shared=result.data;e.conflicts=result.conflicts;throw e;}return result.data;
}
