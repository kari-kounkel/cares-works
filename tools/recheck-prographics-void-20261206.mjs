import fs from 'node:fs';
const source=fs.readFileSync('.prographics-release/reconciliation-reset-20261202/recheck-live.mjs','utf8').replaceAll('reconciliation-reset-20261202','invoice-void-20261206').replaceAll('guarded-fd2fa089-192f-428d-ab72-bef2878daf46','guarded-d5c7f346-5598-4a63-baa1-8fa1cdef256f').replaceAll('dpl_2XkcnsLp2njeJVTvRbPbt5q5T8Mb','dpl_DSfE7gFsSVkgGUKcfTsShcUV2EQV');
fs.writeFileSync('.prographics-release/invoice-void-20261206/recheck-live.mjs',source);console.log('Prepared source-receipt-checked full live recheck; no publication.');
