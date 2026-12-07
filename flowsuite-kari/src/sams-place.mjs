import {quickBooksQuestions} from './sams-quickbooks.mjs';
const area=(id,name,items)=>({id,name,questions:[...items.map(([label,priority],i)=>({id:id+'-'+i,label,priority:!!priority})),...(id==='financial'?structuredClone(quickBooksQuestions):[])]});
export const samsPlaceSections=[
 area('financial','Financial & Organizational Structure',[
 ['Nonprofit financial statements and current budget',true],['LLC financial statements and property-related records',true],['Existing loans, mortgages and liabilities',true],['Existing records showing ownership and financial relationships between the nonprofit, LLC and individuals',true],['Operating revenue and expense records already available',false],['Current financial reporting and accounting systems',false]]),
 area('governance','Board Governance & Development',[
 ['Articles of incorporation and bylaws',true],['Current Board roster and officer assignments',true],['Committee structure and responsibilities',false],['Recent Board meeting minutes',true],['Existing policies and governance documents',false],['Current Board recruitment and succession practices',false]]),
 area('leadership','Leadership & Staffing',[
 ['Current organizational chart, if available',false],['Existing descriptions of the three principal operators’ responsibilities',true],['Employee positions and existing job descriptions',false],['Existing staffing schedules and summarized payroll reports',false],['Existing management and medication-related duties — process descriptions only',false],['Training and supervision procedures',false],['Executive director expectations and leadership transition objectives',true]]),
 area('licensing','Licensing, Programs & Revenue',[
 ['Current licenses and approvals',true],['Board-and-lodge and supplemental-services documentation',true],['Existing program descriptions and services provided',false],['Current reimbursement and funding sources',true],['Grant history and pending applications',false],['Existing occupancy, capacity and service utilization summaries',false],['Revenue or program opportunities already considered',false]]),
 area('strategy','Strategic Planning',[
 ['Existing business or strategic plans, if any',true],['Current organizational priorities',true],['Known financial and operational challenges',false],['Board expansion goals',false],['Leadership succession goals',false],['Growth and revenue objectives',false],['Desired outcomes over the next one to three years',false]])
];
export function newSamsPlace(){return {client:"Example client",template:"sams-place",templateName:"Client discovery",templateVersion:1,sections:structuredClone(samsPlaceSections),answers:{},notes:"",followups:"",status:"Draft",requests:{},clientNotes:"",meeting:{date:"",observations:"",questions:"",agenda:"",decisions:"",actions:[],notes:"",followup:""},engagement:{fee:0,currency:"USD",structure:"",scope:"",agreement:"Pending",agreementEvidence:"",payment:"Not confirmed",paymentEvidence:"",paymentInstructions:"",contactName:"",contactEmail:"",startDate:"",boardParticipation:"",followupSupport:"",completionTerms:"",roleLimits:"",optionalServices:""}};}
export function documentStatus(doc,files,id){return files.some(f=>f.question_id===id)?'Received':doc.requests?.[id]==='Missing'?'Missing':'Requested';}
export function welcomeEmail(doc,link="[Secure workspace link]"){return `Review your workspace: ${link}`;}
