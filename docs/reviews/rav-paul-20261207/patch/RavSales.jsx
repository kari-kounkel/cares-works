import {calendarDayChanged} from './rav-calendar-edits.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { money } from './rav-model.mjs';
import {SaleCard,SaleOverview} from './RavSalesPresentation';
import './rav-sales.css';
import {LockIcon,SaleWindow,SalePopover,SaleChoice,SalesSettings} from './RavSalesWindows';
import {DEFAULT_SALES_SETTINGS,compactVehicle,saleInk,shiftMonth,historySaleKind} from './rav-sales-experience.mjs';

const types = ['Regular', 'Wholesale', 'Regular / No Commission'];
const payment = () => ({ method: '', amount: '', lender: '', markup: '0', fee: '0', notes: '' });
const emptyTrade = () => ({ vin: '', description: '', amount: '', hasPayoff: false, lender: '', payoff: '', notes: '' });
const emptyProduct = () => ({cost:'',markup:'0',company:''});
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const dayKey = date => date.toISOString().slice(0, 10);
const entries = sale => ({
  original: sale.revisions[0],
  approved: sale.revisions.filter(revision => revision.approved_at).at(-1),
  pending: sale.revisions.find(revision => !revision.approved_at),
});
const tally = sales => types.map(type => type + ' ' + sales.filter(sale => sale.approved?.detail.type === type).length).join(' · ');

function Field({ label, value, set, type = 'text', required = false, list }) {
  return <label>{label}<input type={type} value={value ?? ''} list={list}
    {...(type === 'number' ? { min: 0, step: '.01' } : {})}
    maxLength={250} required={required} onChange={event => set(event.target.value)}/></label>;
}

function SaleForm({ stock, draft, setDraft, save, busy, settings }) {
  const [step,setStep]=useState(0),formRef=useRef(null);
  const steps=["Vehicle","Payments","Trade-in","Warranty & GAP","Customer","Summary"];
  const advance=()=>{const fields=[...formRef.current.querySelectorAll(`fieldset[data-step="${step}"] input,fieldset[data-step="${step}"] select,fieldset[data-step="${step}"] textarea`)];const invalid=fields.find(x=>!x.checkValidity());if(invalid){invalid.reportValidity();return}if(step===0&&!selected)return;setStep(step+1)};
  const [lookup, setLookup] = useState('');
  const data = draft.detail;
  const edit = (field, value) => setDraft({ ...draft, detail: { ...data, [field]: value } });
  const selected = stock.find(vehicle => vehicle.stock === data.stock);
  const query = lookup.trim().toUpperCase();
  const matches = query ? stock.filter(vehicle => vehicle.stock.includes(query)
    || (query.length === 6 && (vehicle.vin || vehicle.suffix || '').toUpperCase().endsWith(query))) : [];
  const field = (key, label, type, required) => <Field key={key} label={label} value={data[key]} set={value => edit(key, value)} type={type} required={required}/>;
  const tradeField = (key, label, type, required) => <Field key={key} label={label} value={data.trade[key]}
    set={value => edit('trade', { ...data.trade, [key]: key === 'vin' ? value.toUpperCase().trim() : value })} type={type} required={required}/>;
  const updatePayment = (index, key, value) => edit('payments', data.payments.map((line, i) => i === index ? { ...line, [key]: value } : line));
  const submit=()=>{const invalid=[...formRef.current.querySelectorAll('input,select,textarea')].find(x=>!x.checkValidity());if(invalid){setStep(Number(invalid.closest('fieldset')?.dataset.step||0));return}save()};
  return <form ref={formRef} noValidate className="rv-panel rv-sales-form" onSubmit={event=>event.preventDefault()}>

    <header className="rv-sale-form-heading"><div><span className="rv-eyebrow">RAV SALES ENTRY</span><h2>{draft.baseRevisionId ? 'Propose a correction' : 'Record a sale'}</h2></div><span className="rv-pending-pill">Pending until approved</span></header>
    <nav className="rv-sale-section-nav" aria-label="Sale steps">{steps.map((label,i)=><span key={label} aria-current={step===i?"step":undefined}>{i+1}. {label}</span>)}</nav>
    <fieldset id="rv-sale-vehicle" data-step="0" hidden={step!==0}><legend>Vehicle & sale</legend>
      <Field label="Find vehicle by stock number or last six of VIN" value={lookup} set={setLookup}/>
      {query && <div className="rv-sale-matches">{matches.slice(0, 30).map(vehicle => <button key={vehicle.stock} type="button"
        onClick={() => { edit('stock', vehicle.stock); setLookup(''); }}>{vehicle.stock} · {vehicle.description} · {vehicle.vin?.slice(-6) || vehicle.suffix || 'VIN unavailable'}</button>)}
        <span>{matches.length ? matches.length + ' vehicles found' : 'No matching stock found'}</span></div>}
      <p>{selected ? selected.stock + ' · ' + selected.description : 'Choose a stock record to continue.'}</p>
      <div className="rv-sale-fields">
        {field('date', 'Sale date', 'date', true)}
        <label>Sale type<select value={data.type} onChange={event => edit('type', event.target.value)}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
      </div>
      <label className="rv-sale-check"><input type="checkbox" checked={Boolean(data.fullPrice)} onChange={e=>edit("fullPrice",e.target.checked)}/> FP · Full price sale</label>
    </fieldset>
    <fieldset id="rv-sale-payments" data-step="1" hidden={step!==1}><legend>Payments</legend>
      {data.payments.map((line, index) => <div className="rv-sale-fields rv-payment-line" key={index}>
        <SaleChoice options={settings.paymentMethods} label="Payment method" value={line.method} set={value => updatePayment(index,'method',value)} required/>
        <Field label={line.method.trim().toLowerCase() === 'financed' ? 'Amount financed' : 'Amount'} type="number" value={line.amount} set={value => updatePayment(index,'amount',value)} required/>
        {line.method.trim().toLowerCase() === 'financed' && <>
          <SaleChoice options={settings.lenders} label="Lender" value={line.lender} set={value => updatePayment(index,'lender',value)} required/>
          <Field label="Vendor markup" type="number" value={line.markup ?? '0'} set={value => updatePayment(index,'markup',value)} required/>
          <Field label="Vendor fee" type="number" value={line.fee} set={value => updatePayment(index,'fee',value)} required/>
        </>}
        <Field label="Payment notes" value={line.notes} set={value => updatePayment(index,'notes',value)}/>
        {data.payments.length > 1 && <button className="rv-remove-payment" type="button" aria-label={'Remove payment '+(index+1)} title="Remove payment" onClick={() => edit('payments', data.payments.filter((_, i) => i !== index))}>×</button>}
      </div>)}
      {data.payments.length < 12 && <button type="button" onClick={() => edit('payments',[...data.payments,payment()])}>Add payment</button>}
    </fieldset>
    <fieldset id="rv-sale-trade" data-step="2" hidden={step!==2}><legend>Trade-in</legend>
      <label className="rv-sale-check"><input type="checkbox" checked={Boolean(data.trade)}
        onChange={event => edit('trade',event.target.checked ? emptyTrade() : null)}/> Includes a trade-in</label>
      {data.trade && <>
        <p>Accounting assigns the official stock number when it approves the trade-in.</p>
        <div className="rv-sale-fields">
          {tradeField('vin','Trade-in VIN','text',true)}
          {tradeField('description','Trade-in year, make, and model','text',true)}
          {tradeField('amount','Trade-in value','number',true)}
          {tradeField('notes','Title, condition, or intake notes','text',false)}
        </div>
        <label className="rv-sale-check"><input type="checkbox" checked={data.trade.hasPayoff}
          onChange={event => edit('trade',{ ...data.trade, hasPayoff: event.target.checked, lender: '', payoff: '' })}/> Trade-in has a payoff</label>
        {data.trade.hasPayoff && <div className="rv-sale-fields">
          {tradeField('lender','Payoff lender','text',true)}
          {tradeField('payoff','Payoff amount','number',true)}
        </div>}
      </>}
    </fieldset>
    <fieldset id="rv-sale-products" data-step="3" hidden={step!==3}><legend>Warranty & GAP</legend>
      {['warranty','gap'].map(key=>{const label=key==='gap'?'GAP':'Warranty',product=data[key+'Product'],legacy=data[key],enabled=Boolean(product||legacy);return <section className="rv-sale-product" key={key}><label className="rv-sale-check"><input type="checkbox" checked={enabled} onChange={event=>setDraft({...draft,detail:{...data,[key+'Product']:event.target.checked?emptyProduct():null,[key]:''}})}/>{label} sold</label>
      {enabled&&<><div className="rv-sale-fields">{[['cost',label+' cost','number'],['markup',label+' markup','number'],['company',label+' company','text']].map(([field,title,type])=><Field key={field} label={title} type={type} value={product?.[field]??(field==='markup'?'0':'')} required={Boolean(product)} set={value=>edit(key+'Product',{...(product||emptyProduct()),[field]:value})}/>)}</div>
      {!product&&legacy&&<small>Previously recorded {label.toLowerCase()} amount: {money(Number(legacy))}. Cost, markup and company were not recorded.</small>}
      {product&&product.cost!==''&&Number.isFinite(Number(product.cost))&&Number.isFinite(Number(product.markup))&&<p className="rv-product-price">Customer price <strong>{money(Number(product.cost)+Number(product.markup))}</strong></p>}</>}</section>})}
    </fieldset>
    <fieldset id="rv-sale-customer" data-step="4" hidden={step!==4}><legend>Customer & notes</legend>
      <div className="rv-sale-fields">{field('customer','Customer name','text',true)}{field('phone','Customer phone','tel',true)}</div>
      <label>Sale notes<textarea maxLength={1800} value={data.notes} onChange={event=>edit('notes',event.target.value)}/></label>
    </fieldset>
    {step===5&&<section className="rv-sale-summary"><h3>Review sale</h3><p>{selected?.description}</p><SaleDetails detail={data}/></section>}
    <footer className="rv-sale-submit-bar"><span>Step {step+1} of {steps.length}</span>
    {step>0&&<button type="button" className="rv-step-back" disabled={busy} onClick={()=>setStep(step-1)}>Back</button>}
    {step<5?<button key="next" className="rv-step-next" aria-label="Next" type="button" disabled={busy||(step===0&&!selected)} onClick={advance}>Next</button>:<button key="submit" className="rv-step-next" type="button" onClick={submit} disabled={busy||!selected}>Submit to accounting</button>}</footer>
  </form>;
}

function SaleDetails({ detail }) {
  return <dl className="rv-sale-detail">
    <dt>Sale</dt><dd>{detail.date} · {detail.stock} · {detail.type}{detail.fullPrice&&" · FP (full price)"}</dd>
    {detail.customer && <><dt>Customer</dt><dd>{detail.customer} · {detail.phone}</dd></>}
    {detail.payments && <><dt>Payments</dt><dd>{detail.payments.map((line,i) => <div key={i}>{line.method} {money(Number(line.amount))}{line.method.trim().toLowerCase() === 'financed' && ' · ' + line.lender + ' · markup ' + money(Number(line.markup||0)) + ' · fee ' + money(Number(line.fee))}{line.notes && ' · ' + line.notes}</div>)}</dd></>}
    {detail.trade && <><dt>Trade-in</dt><dd>{detail.trade.description} · {detail.trade.vin} · {money(Number(detail.trade.amount))}
      {detail.trade.hasPayoff && <div>Payoff to {detail.trade.lender} · {money(Number(detail.trade.payoff))}</div>}{detail.trade.notes}</dd></>}
    {detail.warrantyProduct?<><dt>Warranty</dt><dd>{detail.warrantyProduct.company} · Cost {money(Number(detail.warrantyProduct.cost))} · Markup {money(Number(detail.warrantyProduct.markup))} · Customer price {money(Number(detail.warrantyProduct.cost)+Number(detail.warrantyProduct.markup))}</dd></>:detail.warranty&&<><dt>Warranty</dt><dd>{money(Number(detail.warranty))}</dd></>}
    {detail.gapProduct?<><dt>GAP</dt><dd>{detail.gapProduct.company} · Cost {money(Number(detail.gapProduct.cost))} · Markup {money(Number(detail.gapProduct.markup))} · Customer price {money(Number(detail.gapProduct.cost)+Number(detail.gapProduct.markup))}</dd></>:detail.gap&&<><dt>GAP</dt><dd>{money(Number(detail.gap))}</dd></>}
    {detail.notes && <><dt>Notes</dt><dd>{detail.notes}</dd></>}
  </dl>;
}

export default function RavSales({ request, owner = false, stockOnly = false, onDirty }) {
  const [data,setData] = useState(null);
  const [draft,setDraft] = useState(null);
  const [preferences,setPreferences]=useState({settings:DEFAULT_SALES_SETTINGS,version:0}),[showSettings,setShowSettings]=useState(false),[anchor,setAnchor]=useState(null);
  const [history,setHistory]=useState({events:[],sources:[]});
  const [openedHistory,setOpenedHistory]=useState(null);const [historyDraft,setHistoryDraft]=useState(null);
  
  useEffect(()=>{const warn=e=>{if(historyDraft||draft){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[historyDraft,draft]);
  const leaveHistory=()=>!historyDraft||window.confirm('Discard unsaved calendar entry changes?');

  const [sourceLink,setSourceLink]=useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [month,setMonth] = useState(() => today().slice(0,7));
  const monthRef=useRef(month);monthRef.current=month;
  useEffect(()=>{onDirty?.(Boolean(historyDraft||draft));},[Boolean(historyDraft||draft)]);
  const [opened,setOpened] = useState(null);
  const [summaryDay,setSummaryDay]=useState(null);
  const [tradeStock,setTradeStock] = useState('');
  const [staffEmail,setStaffEmail] = useState('');
  const [staffRole,setStaffRole] = useState('sales');
  const refresh = async () => {const [sales,imported,prefs]=await Promise.all([request('sales_list'),request('calendar_history',{month}),request('sales_settings')]);setData(sales);setPreferences(prefs);if(imported.month===monthRef.current)setHistory(imported);};
  const run = async task => {
    setBusy(true);
    setError('');
    try { await task(); } catch (problem) { setError(problem.message); } finally { setBusy(false); }
  };
  useEffect(() => { run(refresh); }, []);
  useEffect(()=>{if(!data)return;let active=true;request('calendar_history',{month}).then(imported=>{if(active&&imported.month===monthRef.current)setHistory(imported)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[month]);
  if (!data) return <section className="rv-panel">{error ? <><p role="alert">{error}</p><button onClick={() => run(refresh)}>Try again</button></> : <p>Loading RAV sales…</p>}</section>;
  const canReview = data.role === 'reviewer';
  const sales = data.sales.map(sale => ({ ...sale, ...entries(sale) }));
  const trades = data.trades;
  const stock = [...data.stock, ...trades];
  const selected = sales.find(sale => sale.id === opened);
  const startDraft = sale => setDraft(sale ? {
    saleId: sale.id, revisionId: window.crypto.randomUUID(), baseRevisionId: sale.approved.id, detail: sale.approved.detail,
  } : {
    saleId: window.crypto.randomUUID(), revisionId: window.crypto.randomUUID(), detail: { date: today(), stock: '', type: types[0],
      fullPrice:false, payments: [payment()], trade: null, customer: '', phone: '', warranty: '', gap: '', notes: '' },
  });
  const stockTable = trades.length > 0 && <section className="rv-panel"><h2>Trade-ins added to RAV stock</h2>
    <div className="rv-trades">{trades.map(trade => <article key={trade.stock}>
      <b>{trade.stock} · {trade.description}</b><div>VIN {trade.vin} · Acquired {trade.date}</div>
      {canReview && <div>Trade value {money(Number(trade.amount))}{trade.hasPayoff && ' · Payoff ' + money(Number(trade.payoff)) + ' to ' + trade.lender}</div>}
    </article>)}</div></section>;
  if (stockOnly) return stockTable || null;
  const monthStart = new Date(month + '-01T00:00:00Z');
  const firstSunday = new Date(monthStart);
  firstSunday.setUTCDate(1 - firstSunday.getUTCDay());
  const weeks = [];
  for (let date = firstSunday; date < monthStart || dayKey(date).startsWith(month);) {
    const week = [];
    for (let day = 0; day < 7; day++, date = new Date(Number(date) + 86400000)) week.push(dayKey(date));
    weeks.push(week);
  }
  const approvedOn = dates => sales.filter(sale => dates.includes(sale.approved?.detail.date));
  function dayEntries(date) {
    return [...sales.filter(sale=>sale.approved?.detail.date===date||sale.pending?.detail.date===date).map(sale=>({sale})),...(history.month===month?history.events:[]).filter(entry=>entry.start_date===date).map(entry=>({entry}))];
  }
  function renderEntry(item,date) {
    const sale=item.sale,entry=item.entry,pending=sale?.pending?.detail.date===date;
    const revision=sale&&(pending?sale.pending:sale.approved),detail=revision?.detail;
    const vehicle=stock.find(v=>sale?v.stock===detail.stock:entry.stock_candidates?.includes(v.stock));
    const type=detail?.type||historySaleKind(entry?.title),color=preferences.settings.colors[type]||'#e6ebef';
    const label=vehicle?compactVehicle(vehicle):entry?.title||detail?.stock||'Calendar entry';
    return <button key={sale?.id||'history-'+entry.id} className={'rv-sale-tile '+(pending?'rv-sale-pending':'')+(entry?' rv-sale-history':'')} style={{'--sale-color':color,'--sale-ink':saleInk(color)}}
      title={[detail?.stock||vehicle?.stock,label,pending?'Pending':sale?'Approved':'',type].filter(Boolean).join(' · ')}
      onClick={e=>{if(!leaveHistory())return;setHistoryDraft(null);setAnchor(summaryDay?document.querySelector('article[data-date="'+date+'"]'):e.currentTarget);setSummaryDay(null);if(sale){setOpenedHistory(null);setOpened(sale.id);setTradeStock(sale.approved?.trade_stock||'')}else{setOpened(null);setSourceLink(null);setOpenedHistory(entry)}}}>
      <SaleCard stock={detail?.stock||vehicle?.stock} label={label} pending={pending} fullPrice={detail?.fullPrice||/\bFP\b/.test(entry?.title||'')} kind={type}/>
    </button>;
  }
  function renderDay(date) {
    const items=dayEntries(date),reviewed=data.reviewed[date],changed=calendarDayChanged(reviewed,date,sales,history.changes||[]);
    const lock=canReview&&date.startsWith(month)&&<button className="rv-day-lock" disabled={busy||Boolean(draft)||Boolean(historyDraft)} aria-label={(reviewed?'Unlock ':'Lock ')+date+(reviewed?' for editing':' as reviewed')} title={reviewed?'Unlock day for editing':'Mark day reviewed'} onClick={()=>run(async()=>{await request(reviewed?'sales_reopen_day':'sales_review_day',reviewed?{date,expected:reviewed}:{date});await refresh()})}><LockIcon locked={Boolean(reviewed)}/></button>;
    return <article key={date} data-date={date} className={date.startsWith(month)?'':'rv-sale-outside'}>
      <div className="rv-day-heading"><b>{date.slice(-2)}</b>{changed&&<small className="rv-sale-flag">Changed since review</small>}{lock}</div>
      <div className="rv-day-entries">{items.slice(0,5).map(item=>renderEntry(item,date))}</div>
      {items.length>5&&<button className="rv-day-more" aria-label={'Show all '+items.length+' sales for '+date} onClick={e=>{if(!leaveHistory())return;setHistoryDraft(null);setOpened(null);setOpenedHistory(null);setAnchor(e.currentTarget);setSummaryDay(date)}}>{items.length-5} more</button>}
    </article>;
  }

  return <div className="rv-sales">
    {summaryDay&&<SalePopover anchor={anchor} label="Day summary" width={360} onClose={()=>setSummaryDay(null)}><section className="rv-day-summary"><header><div><small>{new Date(summaryDay+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'})}</small><h2>{new Date(summaryDay+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})}</h2></div><button aria-label="Close day summary" onClick={()=>setSummaryDay(null)}>×</button></header><div className="rv-day-summary-list">{dayEntries(summaryDay).map(item=>renderEntry(item,summaryDay))}</div></section></SalePopover>}
    {error && <p role="alert" className="rv-error">{error}</p>}
    <section className="rv-panel rv-calendar-toolbar">
      <header><div><h2>Sales Calendar</h2><small>{canReview?'Accounting & administration':'Staff view'}</small></div><div className="rv-calendar-actions"><button disabled={busy || Boolean(draft) || Boolean(historyDraft)} onClick={() => startDraft()}>New sale</button><button disabled={busy} onClick={() => run(refresh)}>Refresh</button>{canReview&&<button disabled={busy||Boolean(draft)||Boolean(historyDraft)} onClick={()=>setShowSettings(true)}>Calendar options</button>}</div></header>
      <div className="rv-calendar-month-row"><button aria-label="Previous month" onClick={()=>{if(leaveHistory()){setHistoryDraft(null);setOpenedHistory(null);setMonth(shiftMonth(month,-1))}}}>‹</button><button aria-label="Next month" onClick={()=>{if(leaveHistory()){setHistoryDraft(null);setOpenedHistory(null);setMonth(shiftMonth(month,1))}}}>›</button><label>Month<input type="month" value={month} onChange={event => { if (event.target.value&&leaveHistory()){setHistoryDraft(null);setMonth(event.target.value);setOpenedHistory(null);} }}/></label><div className="rv-calendar-totals"><strong>Month total</strong><span>{tally(approvedOn(weeks.flat().filter(date => date.startsWith(month))))}</span><small>Approved sales · Central time</small></div></div>
    </section>
    {showSettings&&<SaleWindow title="Calendar options" onClose={()=>{if(!busy)setShowSettings(false)}}><SalesSettings value={preferences.settings} busy={busy} onSave={settings=>run(async()=>{const saved=await request("sales_settings_save",{settings,expected:preferences.version});setPreferences(saved);setShowSettings(false)})}/>{error&&<p role="alert">{error}</p>}</SaleWindow>}
    {draft && <SaleWindow title="Sale entry" onClose={()=>{if(!busy&&window.confirm("Discard this unsaved sale?"))setDraft(null)}}><SaleForm settings={preferences.settings} stock={stock} draft={draft} setDraft={setDraft} busy={busy} save={() => run(async () => {
      const detail = { ...draft.detail, payments: draft.detail.payments.map(line => ({ ...line,
        method: line.method.trim().toLowerCase() === 'financed' ? 'Financed' : line.method.trim() })) };
      await request('sales_submit',{ ...draft, detail }); setMonth(detail.date.slice(0,7)); setOpened(draft.saleId);
      setDraft(null); await refresh();
    })}/>{error&&<p role="alert">{error}</p>}</SaleWindow>}
    {openedHistory&&<SalePopover anchor={anchor} label="Calendar entry details" onClose={()=>{if(leaveHistory()){setHistoryDraft(null);setOpenedHistory(null)}}}><section className="rv-panel rv-history-detail"><header><div><p className="rv-eyebrow">CALENDAR ENTRY</p><h2>{openedHistory.title||'Calendar entry'}</h2></div><div>{canReview&&!historyDraft&&<button disabled={busy} onClick={()=>setHistoryDraft({title:openedHistory.title,start_date:openedHistory.start_date,description:openedHistory.description||'',location:openedHistory.location||''})}>Edit calendar entry</button>}<button onClick={()=>{if(leaveHistory()){setHistoryDraft(null);setOpenedHistory(null)}}}>Close entry</button></div></header><p>{openedHistory.start_date}{openedHistory.start_at?' · '+new Date(openedHistory.start_at).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit'})+' Central':''} · {history.sources.find(s=>s.id===openedHistory.source_id)?.display_name}</p>
      {historyDraft&&<form className="rv-calendar-entry-edit" onSubmit={event=>{event.preventDefault();run(async()=>{const saved=await request('calendar_history_edit',{eventId:openedHistory.id,expected:openedHistory.edit_version||1,entry:historyDraft});setOpenedHistory(saved);setHistoryDraft(null);setMonth(saved.start_date.slice(0,7));await refresh();})}}><div className="rv-sale-fields"><Field label="Calendar entry title" required value={historyDraft.title} set={title=>setHistoryDraft({...historyDraft,title})}/><Field label="Calendar entry date" type="date" required value={historyDraft.start_date} set={start_date=>setHistoryDraft({...historyDraft,start_date})}/><Field label="Calendar entry location" value={historyDraft.location} set={location=>setHistoryDraft({...historyDraft,location})}/></div><label>Entry notes<textarea aria-label="Calendar entry notes" rows={8} maxLength={20000} value={historyDraft.description} onChange={e=>setHistoryDraft({...historyDraft,description:e.target.value})}/></label><div><button disabled={busy}>Save calendar changes</button><button disabled={busy} type="button" onClick={()=>{if(leaveHistory())setHistoryDraft(null)}}>Cancel changes</button></div></form>}
      {openedHistory.description&&<div className="rv-history-notes">{openedHistory.description}</div>}{openedHistory.location&&<p>{openedHistory.location}</p>}
      {openedHistory.stock_candidates?.length>0&&<div className="rv-history-stocks"><strong>Stock references in the original entry</strong>{openedHistory.stock_candidates.map(stock=>{const url=new URL(window.location.href);url.searchParams.set('ravView','Vehicle Costs');url.searchParams.set('vehicle',stock);return <a className="button-link" target="_blank" rel="noreferrer" key={stock} href={url.pathname+url.search}>Open stock {stock}</a>})}</div>}
      
      <details><summary>Original source</summary><p>{history.sources.find(s=>s.id===openedHistory.source_id)?.filename}</p>{canReview&&<button onClick={()=>run(async()=>setSourceLink(await request('calendar_history_source',{sourceId:openedHistory.source_id})))}>Get original calendar export</button>}{sourceLink&&<a className="button-link" href={sourceLink.signedUrl}>Download original export</a>}</details>
    </section></SalePopover>}
    {selected && !draft && <SalePopover anchor={anchor} label="Sale details" width={640} onClose={()=>setOpened(null)}><section className="rv-panel"><SaleOverview detail={selected.pending?.detail||selected.approved?.detail||selected.original.detail} vehicle={stock.find(v=>v.stock===(selected.pending?.detail.stock||selected.approved?.detail.stock||selected.original.detail.stock))} tradeStock={selected.approved?.trade_stock} color={preferences.settings.colors[(selected.pending?.detail||selected.approved?.detail||selected.original.detail).type]} onClose={()=>setOpened(null)}/>
      <details className="rv-sale-revisions" open={Boolean(selected.pending && selected.pending.id!==selected.original.id)}><summary>Original & changes</summary><div className="rv-sale-comparison"><div><h3>Original</h3><SaleDetails detail={selected.original.detail}/></div>
        {selected.approved && selected.approved.id !== selected.original.id && <div><h3>Current approved sale</h3><SaleDetails detail={selected.approved.detail}/></div>}
        {selected.pending && selected.pending.id !== selected.original.id && <div><h3>Proposed change</h3><SaleDetails detail={selected.pending.detail}/></div>}
      </div></details>
      {selected.pending ? <><p role="status">Awaiting accounting approval{selected.pending.detail.trade ? ' · Trade-in awaiting stock intake' : ''}</p>
        {canReview && <form onSubmit={event => {event.preventDefault();run(async () => {
          await request('sales_approve',{revisionId:selected.pending.id,tradeStock});await refresh();
        });}}>
          {selected.pending.detail.trade && <Field label="Assign trade-in stock number" value={tradeStock} set={setTradeStock} required/>}
          <button disabled={busy}>{selected.approved ? 'Approve change' : 'Approve sale'}</button>
        </form>}</> : (selected.mine || canReview) && <button disabled={busy || Boolean(draft)} onClick={() => startDraft(selected)}>Propose a correction</button>}
    </section></SalePopover>}
    {history.limited&&<p role="status">This month has more than 1,500 historical entries. Source records remain preserved.</p>}
    <section className="rv-panel rv-calendar" aria-label="Sales by day"><div className="rv-weekday-row">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(x=><b key={x}>{x}</b>)}</div>
      {weeks.map(week => <section key={week[0]}><div className="rv-sale-week">{week.map(renderDay)}</div>
        <p><b>Week total</b> · {tally(approvedOn(week))}</p></section>)}
    </section>
    {stockTable}
    {owner && <section className="rv-panel"><h2>RAV staff access</h2>
      <form className="rv-sale-fields" onSubmit={event => {event.preventDefault();run(async () => {
        await request('sales_staff',{email:staffEmail.trim(),role:staffRole});setStaffEmail('');await refresh();
      });}}>
        <Field label="Staff email" type="email" value={staffEmail} set={setStaffEmail} required/>
        <label>Access<select value={staffRole} onChange={event => setStaffRole(event.target.value)}><option value="sales">Salesperson</option><option value="reviewer">Accounting reviewer</option></select></label>
        <button disabled={busy}>Save access</button>
      </form>
      {data.staff.map(member => <p key={member.email}>{member.email} · {member.role} <button disabled={busy} onClick={() => run(async () => {
        await request('sales_staff',{email:member.email,role:'remove'});await refresh();
      })}>Remove access</button></p>)}
    </section>}
  </div>;
}



