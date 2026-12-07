const numeric=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
export function productContribution(p){
 const required=['supplier','freight','materials','routineHours','routineRate','creativeHours','creativeRate','paidHelp','packaging','feePct','fixedFee','itemsPerOrder','shippingCollected','shippingActual','retail'];
 const missing=required.filter(k=>!numeric(p[k]));if(numeric(p.itemsPerOrder)&&Number(p.itemsPerOrder)<=0)missing.push('positive items per order');
 if(missing.length)return {ready:false,missing};
 const v=Object.fromEntries(required.map(k=>[k,Number(p[k])])),ownerLabor=v.routineHours*v.routineRate+v.creativeHours*v.creativeRate,cashCost=v.supplier+v.freight+v.materials+v.paidHelp+v.packaging,fees=v.retail*v.feePct/100+v.fixedFee/v.itemsPerOrder,shippingNet=(v.shippingCollected-v.shippingActual)/v.itemsPerOrder,cashContribution=v.retail+shippingNet-cashCost-fees,contribution=cashContribution-ownerLabor;
 return {ready:true,missing:[],cashCost,ownerLabor,fees,shippingNet,cashContribution,contribution,margin:v.retail>0?contribution/v.retail:null,verified:p.basis==='Measured current inputs'&&!!p.evidence?.trim()&&!p.historicalUsed&&!p.freightEstimate};
}
