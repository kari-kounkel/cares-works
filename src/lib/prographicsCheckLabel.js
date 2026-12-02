export function reconciliationCheckLabel(row){
 const description=String(row.description||'').trim(),reference=String(row.reference||'').trim();
 const marked=reference.match(/^(?:check|cheque)\s*#?\s*([\w-]+)$/i);
 const number=marked?.[1]||(/^check$/i.test(String(row.payment_method||''))&&/^[\w-]+$/.test(reference)?reference:null);
 if(!number||new RegExp('\\b(?:check|cheque)\\s*#?\\s*'+number.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(description))return description;
 return `Check #${number}${description?' · '+description:''}`;
}
