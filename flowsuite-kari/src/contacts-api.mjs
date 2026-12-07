import {sb,local} from './api';
const ok=r=>{if(r.error)throw Error(r.error.message);return r.data;};
async function all(table){const rows=[];for(let offset=0;;offset+=1000){const page=ok(await sb.from(table).select('*').order('id').range(offset,offset+999));rows.push(...page);if(page.length<1000)return rows;}}
export const contactsApi={
 async load(){if(local)throw Error('Contacts use the private hosted database.');const [contacts,relationships,workspaces]=await Promise.all(['kari_contacts','kari_contact_relationships','kari_contact_workspaces'].map(all));return {contacts,relationships,workspaces};},
 async history(id){return ok(await sb.from('kari_contact_events').select('*').eq('contact_id',id).order('created_at',{ascending:false}).limit(200));},
 async save(contact,document,relationships,operation){return ok(await sb.rpc('kari_contact_save',{contact:contact.id,document,expected:contact.version||0,relationships,operation}));},
 async action(contact,action,note,values,operation){return ok(await sb.rpc('kari_contact_action',{contact:contact.id,expected:contact.version,operation,action,note,...values}));},
 async workspace(contact,values,operation){return ok(await sb.rpc('kari_contact_start_workspace',{contact:contact.id,operation,...values}));},
 async import(rows,source_name,venture_name,source_file,operation){return ok(await sb.rpc('kari_contact_import',{rows,source_name,venture_name,source_file,operation}));}
};
