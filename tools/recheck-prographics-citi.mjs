import fs from 'node:fs';
const source=fs.readFileSync('.prographics-release/reconciliation-reset-20261202/recheck-live.mjs','utf8').replaceAll('reconciliation-reset-20261202','citi-reconciliation-20261202').replaceAll('guarded-fd2fa089-192f-428d-ab72-bef2878daf46','guarded-55ab1c40-bdc4-4198-b01b-7bb5bc750436').replaceAll('dpl_2XkcnsLp2njeJVTvRbPbt5q5T8Mb','dpl_AUn8yy15xoWHecLo6Q4Xqh9ffqpJ');
fs.writeFileSync('.prographics-release/citi-reconciliation-20261202/recheck-live.mjs',source);
console.log('Prepared live receipt-checked read-only Citi verification; no deployment.');
