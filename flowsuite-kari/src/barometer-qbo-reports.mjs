// Reports API only. This module never constructs an accounting write.
export function qboReportRows(report){
 const result=[];function visit(rows){for(const row of rows?.Row||[]){if(row.type==='Section'&&row.Summary?.ColData)result.push({group:row.group||'',label:row.Summary.ColData[0]?.value||'',values:row.Summary.ColData});if(row.type==='Data')result.push({group:row.group||'',label:row.ColData?.[0]?.value||'',values:row.ColData||[]});visit(row.Rows)}}visit(report.Rows);return result;
}
const amount=v=>{if(v===undefined||v===null||v==='')return null;const n=Number(String(v).replace(/,/g,''));return Number.isFinite(n)?n:null};
export function qboProfitMonths(report,realm,company){
 const rows=qboReportRows(report),groups={revenue:'Income',cogs:'COGS',opex:'Expenses',reportedOperating:'NetOperatingIncome',reportedNet:'NetIncome'},out=[];
 for(const [index,col]of (report.Columns?.Column||[]).entries()){
  const meta=Object.fromEntries((col.MetaData||[]).map(v=>[v.Name,v.Value]));const start=meta.StartDate,end=meta.EndDate;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!end||start.slice(0,7)!==end.slice(0,7)||col.ColType!=='Money')continue;
  const r={year:Number(start.slice(0,4)),month:Number(start.slice(5,7)),division:'Company',source:'QuickBooks · '+company,sourceReference:{provider:'QuickBooks',realm,report:'ProfitAndLoss',startDate:start,endDate:end,basis:report.Header?.ReportBasis||'Not specified'},interest:null,tax:null,cashFlow:null,labor:null};
  for(const [field,group]of Object.entries(groups)){const matches=rows.filter(r=>r.group===group);r[field]=matches.length===1?amount(matches[0].values[index]?.value):null}
  if(r.revenue!==null||r.reportedNet!==null)out.push(r);
 }if(!out.length)throw Error('QuickBooks did not return monthly P&L columns.');return out;
}
export function qboBalanceSnapshot(report,realm,company){
 const rows=qboReportRows(report),groups={cash:'BankAccounts',receivables:'AR',inventory:'Inventory',currentAssets:'CurrentAssets',currentLiabilities:'CurrentLiabilities',longTermLiabilities:'LongTermLiabilities',equity:'Equity',propertyPlantEquipment:'FixedAssets'};
 const asOf=report.Header?.EndPeriod;if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))throw Error('QuickBooks did not identify the balance-sheet date.');
 const result={year:Number(asOf.slice(0,4)),asOf,source:'QuickBooks · '+company,sourceReference:{provider:'QuickBooks',realm,report:'BalanceSheet',asOf},openingReceivables:null,openingInventory:null};
 for(const [field,group]of Object.entries(groups)){const matches=rows.filter(r=>r.group===group);result[field]=matches.length===1?amount(matches[0].values.at(-1)?.value):null}return result;
}
