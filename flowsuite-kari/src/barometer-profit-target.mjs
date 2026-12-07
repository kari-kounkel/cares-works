export function profitTargetContext(financial,marginPercent){
 const revenue=Number.isFinite(financial.revenue)?financial.revenue:null,net=Number.isFinite(financial.net)?financial.net:null;
 const targetNet=revenue!==null&&Number.isFinite(marginPercent)?revenue*marginPercent/100:null;
 return {revenue,net,targetNet,gap:targetNet!==null&&net!==null?targetNet-net:null,progress:targetNet>0&&net!==null?net/targetNet*100:null};
}
