export function syncHealth(source,now=Date.now()){
 if(!source.enabled)return {status:'Disconnected',message:source.detail};
 const expiry=Date.parse(source.checkpoint?.credentialExpiresAt||'');
 if(Number.isFinite(expiry)&&expiry<=now+900000)return {status:'Requires attention',message:expiry<=now?'Vercel credential expired. Previous observations and checkpoints are retained.':'Vercel credential expires within fifteen minutes. Secure renewal is available below.'};
 const stale=!source.last_checked||now-Date.parse(source.last_checked)>source.stale_after_seconds*1000;
 if(stale)return {status:source.mode==='local'?'Disconnected':'Requires attention',message:source.mode==='local'?'Local monitor paused or computer offline. Previous observations are retained.':'Hosted monitor has missed its check window. Previous observations are stale.'};
 if(source.errors?.length||!source.last_success||now-Date.parse(source.last_success)>source.stale_after_seconds*1000)return {status:'Requires attention',message:source.detail};
 return {status:source.last_success?'Connected':'Requires attention',message:source.detail};
}
