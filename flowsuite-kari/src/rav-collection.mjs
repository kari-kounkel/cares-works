const group=(id,name,labels)=>({id,name,questions:labels.map((label,i)=>({id:'rav-'+id+'-'+i,label}))});
export const ravSections=[
 group('spreadsheets','Spreadsheets & Financial Information',[
 'All existing Excel tracking spreadsheets (approximately 10; confirm count)',
 'Accounts receivable and customer payment tracking',
 'Bank deposits, checks, and transaction tracking',
 'Credit card reconciliation spreadsheets',
 'Available profit-and-loss statements and balance sheets',
 'Existing chart of accounts, if available']),
 group('frazer','Frazer — Dealership & Inventory',[
 'Exact Frazer product/version and subscription',
 'Vehicle inventory export: VIN, stock number, purchase cost, acquisition date, and status',
 'Sales, payment, and vehicle-cost reports',
 'Sample purchase, sales, and disclosure documents',
 'CSV/Excel export and import capabilities']),
 group('mitchell','Mitchell 1 — Service & Repairs',[
 'Exact Mitchell 1 product/version and subscription',
 'Sample repair orders',
 'Parts purchases and vendor reports',
 'Labor and repair cost reports',
 'VIN and stock-number references',
 'Available exports, imports, APIs, or integration documentation']),
 group('banking','Banking, Credit Cards & Plaid',[
 'Names of financial institutions',
 'List of accounts, using only account names and last four digits',
 'Transaction exports or appropriately redacted statements',
 'Check and deposit workflows',
 'Accounts selected for Plaid connection',
 'Authorized person available for secure account linking']),
 group('floorplans','Floor Plans & Financing',[
 'Floor-plan lender and agreement',
 'Latest statement and vehicle-level balances',
 'Interest rates, fees, credit limits, and payment terms',
 'Vehicle payoff amounts',
 'Existing payoff tracking spreadsheets',
 'Other business loans']),
 group('quickbooks','QuickBooks & Payroll',[
 'Exact QuickBooks Online and Payroll subscriptions',
 'Clarify the reference to 2011',
 'Confirm whether QuickBooks is payroll-only',
 'Payroll accounting exports or posting methods',
 'Frazer accounting reports and chart of accounts']),
 group('lifecycle','Vehicle Lifecycle — Purchase Through Sale',[
 'One vehicle: initial purchase and entry in Frazer',
 'Same vehicle: VIN/stock-number entry in Mitchell 1',
 'Same vehicle: parts and labor expenses',
 'Same vehicle: transfer or re-entry of costs',
 'Same vehicle: sale, customer payments, and receivables',
 'Same vehicle: floor-plan payoff',
 'Same vehicle: final vehicle profitability']),
 group('dashboard','Dashboard & Integration Roadmap',[
 'Management’s most important daily reports',
 'Desired dashboard information',
 'Duplicate-entry problems',
 'First spreadsheets to import',
 'First accounts to connect through Plaid',
 'Priorities for Monday’s working dashboard',
 'Future Frazer/Mitchell 1 integration opportunities'])
];
export function upgradeRav(doc){
 if(doc.collection?.version===1)return doc;
 return {...doc,sections:structuredClone(ravSections),answers:{},templateName:'RAVMOTORS — Collection & Discovery',collection:{version:1,source:'Kari’s complete RAVMOTORS collection specification, October 23, 2026. All 48 requested collection items retained.',statuses:{},observations:{},known:[
 'Frazer handles dealership inventory, sales, and accounting.',
 'Mitchell 1 handles repairs, parts, and labor.',
 'QuickBooks is used for payroll.',
 'Banking and credit card activity is entered manually.',
 'Multiple Excel spreadsheets bridge information gaps.',
 'Vehicle acquisition and repair costs need to be combined by VIN or stock number.',
 'Floor-plan balances, interest, and payoffs need visibility.'
 ],knownSource:'Confirmed information supplied by Kari; connections, software editions and export capabilities are not yet verified.',originalSections:structuredClone(doc.sections),priorAnswers:structuredClone(doc.answers)}};
}
export const collectionStatus=(doc,files,q)=>doc.collection.statuses[q.id]||(files.some(f=>f.question_id===q.id||f.item_ids?.includes(q.id))?'Received':'Requested');
