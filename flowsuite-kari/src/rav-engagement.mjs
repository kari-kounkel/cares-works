// No client contract, payment history or contact data is included in this source handoff.
export const agreementTitle='Client engagement';
export const agreementSections=[['Scope',[],'[Approved client scope is loaded from authorized records]']];
export function newRavEngagement(){return {version:1,title:agreementTitle,agreementSections:structuredClone(agreementSections),fee:0,paid:0,currency:'USD',payment:'Not recorded',paymentEvidence:'',agreement:'Unsigned',agreementEvidence:'',startDate:'',contactName:'',contactEmail:'',notes:'',milestones:[]};}
