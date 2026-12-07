import React,{useEffect,useState} from 'react';
const widgetUrl='/assets/ask-kari-widget.js';
// Reuse the existing human-support widget; do not implement another conversation client.
export default function NexusSupport({preview=false,site='FlowSuite Nexus'}){
 const [state,setState]=useState('loading');
 useEffect(()=>{
  document.body.classList.add('nexus-support');
  if(preview){document.body.dataset.nexusPreview='true';for(const id of ['ak-bub','ak-pan']){const n=document.getElementById(id);if(n)n.inert=true;}return()=>{delete document.body.dataset.nexusPreview;for(const id of ['ak-bub','ak-pan']){const n=document.getElementById(id);if(n)n.inert=false;}};}
  let active=true;const ready=()=>{if(!active)return;const button=document.getElementById('ak-bub');if(button){button.setAttribute('aria-label','Ask Kari');setState('ready');}else setState('error');};
  if(document.getElementById('ak-bub')){ready();return()=>{active=false;};}
  let script=document.querySelector('script[data-nexus-ask-kari]');
  const failed=()=>{if(active)setState('error');};
  if(!script){window.AskKariConfig={mode:'support',site};script=document.createElement('script');script.src=widgetUrl;script.defer=true;script.dataset.nexusAskKari='true';script.addEventListener('load',ready);script.addEventListener('error',failed);document.body.appendChild(script);}else{script.addEventListener('load',ready);script.addEventListener('error',failed);}
  return()=>{active=false;script.removeEventListener('load',ready);script.removeEventListener('error',failed);};
 },[preview]);
 if(preview)return <small className="nx-support-note">Ask Kari is paused in Preview Mode. Sample steps never send a message.</small>;
 if(state==='error')return <p className="nx-support-note" role="status">Ask Kari could not load. Your Discovery answers remain available.</p>;
 return <small className="nx-support-note">{state==='loading'?'Loading Ask Kari…':'Ask Kari connects you to Kari’s existing support queue.'}</small>;
}
