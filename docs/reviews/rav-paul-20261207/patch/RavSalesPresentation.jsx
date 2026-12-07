import React from 'react';
import {money} from './rav-model.mjs';
import {saleInk} from './rav-sales-experience.mjs';

export function SaleCard({stock,label,pending,fullPrice,kind}) {
  return <><span className="rv-sale-card-main">{pending&&<i className="rv-pending-dot" aria-label="Pending"/>}<strong>{stock&&<span className="rv-tile-stock">{stock} · </span>}{label}</strong>{kind==='Wholesale'&&<em>W</em>}{kind==='Regular / No Commission'&&<em>NC</em>}</span>{fullPrice&&<b className="rv-fp">FP</b>}</>;
}
export function SaleOverview({detail,vehicle,tradeStock,color='#e6ebef',onClose}) {
  const title=vehicle?.model?[vehicle.make,vehicle.model].filter(Boolean).join(' '):vehicle?.description||'Vehicle';
  const amount=value=>value==null||value===''?'—':money(Number(value));
  return <div className="rv-sale-overview">
    <header><div className="rv-sale-identity" style={{background:color,color:saleInk(color)}}><span>{vehicle?.year||''}</span><h2>{title}</h2></div>{detail.fullPrice&&<b className="rv-fp rv-fp-large">FP</b>}<button className="rv-detail-close" aria-label="Close sale" onClick={onClose}>×</button></header>
    <div className="rv-sale-overview-meta"><strong>{detail.stock}</strong><span>{detail.date} · {detail.type}</span></div>
    <div className="rv-detail-table-wrap"><table className="rv-detail-table"><caption>Payments</caption><thead><tr><th>Method / lender</th><th>Amount</th><th>Markup</th><th>Vendor fee</th></tr></thead><tbody>{(detail.payments||[]).map((line,i)=><tr key={i}><th scope="row">{line.lender||line.method}{line.notes&&<small>{line.notes}</small>}</th><td>{amount(line.amount)}</td><td>{line.lender?amount(line.markup||0):'—'}</td><td>{line.lender?amount(line.fee||0):'—'}</td></tr>)}{detail.trade&&<tr><th scope="row">Trade-in {tradeStock&&<small>{tradeStock}</small>}<small>{detail.trade.description} · {detail.trade.vin}</small></th><td>{amount(detail.trade.amount)}</td><td>—</td><td>{detail.trade.hasPayoff?<>{amount(detail.trade.payoff)}<small>Payoff · {detail.trade.lender}</small></>:'—'}</td></tr>}</tbody></table></div>
    {(detail.warrantyProduct||detail.gapProduct||detail.warranty||detail.gap)&&<section><h3>Warranty and GAP</h3><div className="rv-detail-table-wrap"><table className="rv-detail-table"><thead><tr><th>Product / company</th><th>Cost</th><th>Markup</th><th>Customer price</th></tr></thead><tbody>{['warranty','gap'].map(key=>{const p=detail[key+'Product'];return p?<tr key={key}><th scope="row">{key==='gap'?'GAP':'Warranty'}<small>{p.company}</small></th><td>{amount(p.cost)}</td><td>{amount(p.markup)}</td><td>{amount(Number(p.cost)+Number(p.markup))}</td></tr>:detail[key]?<tr key={key}><th>{key==='gap'?'GAP':'Warranty'}</th><td colSpan={3}>{amount(detail[key])} · Previously recorded amount</td></tr>:null})}</tbody></table></div></section>}
    <section><h3>Customer info and notes</h3><div className="rv-customer-line"><strong>{detail.customer||'Customer not recorded'}</strong>{detail.phone&&<a className="rv-phone-button" href={'tel:'+detail.phone.replace(/[^+\d]/g,'')}>{detail.phone}</a>}</div><p className="rv-customer-notes">{detail.notes||'No notes recorded.'}</p>{detail.trade?.notes&&<p className="rv-customer-notes">Trade-in: {detail.trade.notes}</p>}</section>
    <button type="button" className="rv-detail-done" onClick={onClose}>Done</button>
  </div>;
}
