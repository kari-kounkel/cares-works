import {useCallback,useEffect,useRef,useState} from 'react';
export default function useBarometerFinance(request,workspaceId){
 const api=useRef(request);api.current=request;
 const [state,setState]=useState({available:false,connected:false,model:null,loading:!!request,error:''}),[source,setSource]=useState('plan');
 const refreshStatus=useCallback(async()=>{if(!api.current)return;try{const s=await api.current('qbo_status');setState({...s,loading:false});return s}catch(e){setState(s=>({...s,loading:false,error:e.message}));return null}},[workspaceId]);
 const run=async action=>{setState(s=>({...s,loading:true,error:''}));try{const result=await api.current(action);if(action==='qbo_connect'){location.assign(result.url);return}const next=await refreshStatus();if(next?.connected)setSource('qbo')}catch(e){setState(s=>({...s,loading:false,error:e.message}))}};
 useEffect(()=>{let alive=true;refreshStatus().then(s=>{if(alive&&s?.connected&&s.model)setSource('qbo')});const timer=setInterval(()=>{if(document.visibilityState==='visible')refreshStatus().then(s=>{if(s?.connected&&(!s.lastSync||Date.now()-Date.parse(s.lastSync)>3600000))run('qbo_refresh')})},900000);return()=>{alive=false;clearInterval(timer)}},[refreshStatus]);
 return {...state,source,setSource,connect:()=>run('qbo_connect'),refresh:()=>run('qbo_refresh'),disconnect:async()=>{if(confirm('Disconnect your QuickBooks company? This removes this connection and its cached reports from the Barometer. Your accounting records are unchanged.')){await run('qbo_disconnect');setSource('plan')}},refreshStatus};
}
