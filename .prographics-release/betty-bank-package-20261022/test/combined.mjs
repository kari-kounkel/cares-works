import {run as preserved} from './invoice-status-20261022/preserved-role-gate.mjs';
import {run as bank} from './betty-bank-gate-20261022.mjs';
export async function run(base,options){await preserved(base,options);await bank(base,options);}
