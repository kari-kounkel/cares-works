import fs from 'node:fs';
const source=fs.readFileSync('.prographics-release/reconciliation-reset-20261202/recheck-live.mjs','utf8')
 .replaceAll('reconciliation-reset-20261202','check-numbers-20261202')
 .replaceAll('guarded-fd2fa089-192f-428d-ab72-bef2878daf46','guarded-3ef0be8a-39e3-40c4-8b99-1148911dadcf')
 .replaceAll('dpl_2XkcnsLp2njeJVTvRbPbt5q5T8Mb','dpl_AL5wjMEPSRgHrEy3Fgck173RxHeu');
fs.writeFileSync('.prographics-release/check-numbers-20261202/recheck-live.mjs',source);
console.log('Prepared receipt-checked verification only; no publication.');
