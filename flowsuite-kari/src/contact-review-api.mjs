import {sb,local} from './api';
const fields='id,display_name,company,email,phone,reasons,match_count,existing_match_count,review_status,review_note,version,last_reviewed_at,updated_at';
const ok=r=>{if(r.error)throw Error(r.error.message);return r.data;};
export const contactReviewApi={
 async stats(){if(local)throw Error('The review queue uses private hosted storage.');return ok(await sb.rpc('kari_contact_review_stats'));},
 async list({search='',reason='',status='',match='',page=0}){let q=sb.from('kari_contact_reviews').select(fields,{count:'exact'}).order('display_name').order('id').range(page*50,page*50+49);if(search)q=q.ilike('search_text','%'+search.toLowerCase().replace(/[\\%_]/g,'\\$&')+'%');if(reason)q=q.contains('reasons',[reason]);if(status)q=q.eq('review_status',status);if(match==='directory')q=q.gt('existing_match_count',0);if(match==='any')q=q.gt('match_count',0);if(match==='none')q=q.eq('match_count',0);const r=await q;ok(r);return {rows:r.data,count:r.count};},
 async get(id){return ok(await sb.from('kari_contact_reviews').select('*').eq('id',id).single());},
 async matches(ids){return ids.length?ok(await sb.from('kari_contact_reviews').select(fields).in('id',ids)):[];},
 async history(id){return ok(await sb.from('kari_contact_review_events').select('*').eq('review_id',id).order('created_at',{ascending:false}).limit(100));},
 async save(row,status,note,operation){return ok(await sb.rpc('kari_contact_review_save',{review:row.id,expected:row.version,status,note,operation}));}
};
