import fs from 'node:fs';
let s=fs.readFileSync('tools/probe-prographics-reconciliation.mjs','utf8').replaceAll('reconciliation-reset-20261202','citi-reconciliation-20261202');
s=s.replace('console.log(JSON.stringify(result.map(','console.log(JSON.stringify(result.filter(r=>r.account.startsWith("Citi")).map(');
fs.writeFileSync('tools/probe-prographics-citi.mjs',s);
console.log('Prepared Citi-only read-only inventory.');
