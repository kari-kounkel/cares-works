export const firmId='1231 4655 5201 224';
export const confirmationId='financial-qbo-firm-invitation';
export const companiesId='financial-qbo-company-entities';
export const quickBooksQuestions=[
 {id:confirmationId,label:'QuickBooks Firm ID invitation — client-reported confirmation',priority:false,kind:'quickbooks-confirmation'},
 {id:companiesId,label:'QuickBooks company names and corresponding legal entities',priority:false,kind:'quickbooks-confirmation'}
];
export function withQuickBooksQuestions(doc){const section=doc.sections.find(s=>s.id==='financial');if(!section)throw Error('Financial section missing');for(const q of quickBooksQuestions)if(!section.questions.some(x=>x.id===q.id))section.questions.push(structuredClone(q));return doc;}
