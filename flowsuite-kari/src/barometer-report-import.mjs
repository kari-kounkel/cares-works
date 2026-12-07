export const PL_FIELDS=[['revenue','Revenue'],['cogs','Cost of goods sold'],['opex','Operating expenses (exclude interest / income tax)'],['reportedOperating','Operating profit'],['reportedNet','Net profit'],['interest','Interest'],['tax','Income tax'],['cashFlow','Operating cash flow'],['labor','Labor already included in costs']];
export const BS_FIELDS=[['cash','Cash'],['receivables','Accounts receivable'],['inventory','Inventory'],['currentAssets','Total current assets'],['currentLiabilities','Current liabilities'],['longTermLiabilities','Long-term liabilities'],['equity','Equity'],['propertyPlantEquipment','Property and equipment'],['openingReceivables','Opening receivables'],['openingInventory','Opening inventory']];
export function parseAmount(value){
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value!=='string'||!value.trim())return null;
 const s=value.trim().replace(/[$,\s]/g,'');if(!/^\(?-?\d+(?:\.\d+)?\)?$/.test(s)||s.includes('%'))return null;
 const n=Number(s.replace(/[()]/g,''));return s.startsWith('(')?-n:n;
}
export function csvGrid(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(!quoted&&(c===','||c==='\t')){row.push(cell);cell=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}else cell+=c;}
 row.push(cell);if(row.some(x=>x.trim()))rows.push(row);if(quoted)throw Error('CSV contains an unfinished quoted field.');return rows;
}
const labels={revenue:/^(total\s+)?(income|revenue|sales)(\s+total)?$/i,cogs:/^(total\s+)?(cost of goods sold|cost of sales|cogs)$/i,opex:/^(total\s+)?operating expenses$/i,reportedOperating:/^(net operating (income|profit)|operating (income|profit))$/i,reportedNet:/^(net (income|profit|earnings)|profit for the (year|period))$/i,interest:/^(total\s+)?interest (expense|paid)$/i,tax:/^(total\s+)?income tax( expense)?$/i,cashFlow:/^(net cash (provided by|from|used in) operating activities|operating cash flow)$/i,labor:/^total (labor|payroll)$/i,cash:/^(total\s+)?(bank accounts|cash( and cash equivalents)?)$/i,receivables:/^(total\s+)?accounts receivable( \(a\/r\))?$/i,inventory:/^(total\s+)?inventory( asset)?$/i,currentAssets:/^total current assets$/i,currentLiabilities:/^total current liabilities$/i,longTermLiabilities:/^total long.term liabilities$/i,equity:/^total equity$/i,propertyPlantEquipment:/^(total fixed assets|net property.*equipment)$/i};
export function suggestReportMapping(rows,kind){return Object.fromEntries((kind==='pl'?PL_FIELDS:BS_FIELDS).map(([k])=>{const matches=rows.map((r,i)=>({i,label:String(r.find(v=>typeof v==='string'&&v.trim()&&parseAmount(v)===null)||'').trim()})).filter(r=>labels[k]?.test(r.label));return[k,matches.length===1?String(matches[0].i):'']}));}
export function mappedFigures(rows,mapping,column,fields){return Object.fromEntries(fields.map(([k])=>[k,mapping[k]===''||mapping[k]===undefined?null:parseAmount(rows[Number(mapping[k])]?.[column])]));}
export function importFinancialReport(model,{kind,year,month,startMonth=month,asOf,division='Company',figures,source,replace=false}){
 if(!source?.fileId||!source?.name||!Number.isInteger(year)||year<2000||year>2100)throw Error('A saved source and valid year are required.');
 const nullable=(fields)=>fields.some(([k])=>figures[k]!==null&&!Number.isFinite(figures[k]));
 if(kind==='pl'){
  if(!Number.isInteger(month)||month<1||month>12||!Number.isInteger(startMonth)||startMonth<1||startMonth>month||nullable(PL_FIELDS)||!Number.isFinite(figures.revenue)||!Number.isFinite(figures.reportedNet))throw Error('Confirm the month, revenue and net profit. Unmapped amounts remain unknown.');
  const duplicates=model.monthly.filter(r=>r.year===year&&r.month>=startMonth&&(r.periodStartMonth||r.month)<=month&&r.division===division);
  if(duplicates.length&&!replace)throw Error('This period already has figures. Choose Replace this period after reviewing them.');
  const row={...figures,year,month,periodStartMonth:startMonth,division,source:source.name,sourceReference:source};
  if(Number.isFinite(figures.reportedOperating)&&['cogs','opex'].every(k=>Number.isFinite(figures[k]))&&Math.abs(figures.revenue-figures.cogs-figures.opex-figures.reportedOperating)>.02)throw Error('Revenue less COGS and operating expenses does not match operating profit. Review the mapping.');
  return {...model,reportingYear:year,financialSource:source.name,monthly:[...model.monthly.filter(r=>!replace||r.year!==year||r.month<startMonth||(r.periodStartMonth||r.month)>month||r.division!==division),row],barometer:{...model.barometer,financialImports:[...(model.barometer.financialImports||[]),{id:crypto.randomUUID(),kind,year,month,source,replaced:duplicates,at:new Date().toISOString()}]}};
 }
 if(kind!=='bs'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||Number(asOf.slice(0,4))!==year||nullable(BS_FIELDS))throw Error('Confirm a valid balance-sheet date and amounts.');
 if(!Object.values(figures).some(Number.isFinite))throw Error('Map at least one balance-sheet figure.');
 const snapshots=model.balanceSnapshots||[],duplicates=snapshots.filter(b=>b.asOf===asOf);
 if(duplicates.length&&!replace)throw Error('This balance-sheet date already exists. Review before replacing.');
 return {...model,balanceSnapshots:[...snapshots.filter(b=>!replace||b.asOf!==asOf),{...figures,year,asOf,source:source.name,sourceReference:source}],barometer:{...model.barometer,financialImports:[...(model.barometer.financialImports||[]),{id:crypto.randomUUID(),kind,asOf,source,replaced:duplicates,at:new Date().toISOString()}]}};
}
