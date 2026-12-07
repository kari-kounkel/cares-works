export const monthlyOperating=r=>Number.isFinite(r.reportedOperating)?r.reportedOperating:['revenue','cogs','opex'].every(k=>Number.isFinite(r[k]))?r.revenue-r.cogs-r.opex:null;
export const monthlyNet=r=>Number.isFinite(r.reportedNet)?r.reportedNet:monthlyOperating(r)!==null&&Number.isFinite(r.interest)&&Number.isFinite(r.tax)?monthlyOperating(r)-r.interest-r.tax:null;
export function financialSummary(rows,year,division='All'){
 const filtered=rows.filter(r=>r.year===year&&(division==='All'||r.division===division)),months=filtered.length?Math.max(...filtered.map(r=>r.month)):0;
 const completePeriod=months>0&&Array.from({length:months},(_,i)=>i+1).every(m=>filtered.some(r=>(r.periodStartMonth||r.month)<=m&&r.month>=m));
 const sum=(a,fn)=>a.length&&a.every(r=>Number.isFinite(fn(r)))?a.reduce((n,r)=>n+fn(r),0):null;
 const revenue=sum(filtered,r=>r.revenue),cogs=sum(filtered,r=>r.cogs),operating=sum(filtered,monthlyOperating),net=sum(filtered,monthlyNet),labor=sum(filtered,r=>r.labor),prior=rows.filter(r=>r.year===year-1&&r.month<=months&&(division==='All'||r.division===division));
 return {months,completePeriod,revenue,cogs,operating,net,grossMargin:revenue&&cogs!==null?(revenue-cogs)/revenue:null,netMargin:revenue&&net!==null?net/revenue:null,cashFlow:sum(filtered,r=>r.cashFlow),laborPercent:revenue&&labor!==null?labor/revenue:null,priorRevenue:sum(prior,r=>r.revenue)};
}
