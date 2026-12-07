import React, { useEffect, useState } from 'react';
import { money } from './rav-model.mjs';
import './rav-sales.css';

const types = ['Regular', 'Wholesale', 'Regular / No Commission'];
const payment = () => ({ method: '', amount: '', lender: '', fee: '0', notes: '' });
const emptyTrade = () => ({ vin: '', description: '', amount: '', hasPayoff: false, lender: '', payoff: '', notes: '' });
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

function SaleForm({ stock, draft, setDraft, save, busy }) {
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
  return <form className="rv-panel rv-sales-form" onSubmit={event => { event.preventDefault(); save(); }}>
    <h2>{draft.baseRevisionId ? 'Propose a correction' : 'Record a sale'}</h2>
    <fieldset><legend>Vehicle and sale</legend>
      <Field label="Find vehicle by stock number or last six of VIN" value={lookup} set={setLookup}/>
      {query && <div className="rv-sale-matches">{matches.slice(0, 30).map(vehicle => <button key={vehicle.stock} type="button"
        onClick={() => { edit('stock', vehicle.stock); setLookup(''); }}>{vehicle.stock} · {vehicle.description} · {vehicle.vin?.slice(-6) || vehicle.suffix || 'VIN unavailable'}</button>)}
        <span>{matches.length ? matches.length + ' vehicles found' : 'No matching stock found'}</span></div>}
      <p>{selected ? selected.stock + ' · ' + selected.description : 'Choose a stock record to continue.'}</p>
      <div className="rv-sale-fields">
        {field('date', 'Sale date', 'date', true)}
        <label>Sale type<select value={data.type} onChange={event => edit('type', event.target.value)}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
      </div>
    </fieldset>
    <fieldset><legend>Payments and trade-in</legend>
      <datalist id="rav-payment-methods">{['Financed','Cash','Check','Card','Wire','ACH'].map(value => <option key={value}>{value}</option>)}</datalist>
      <datalist id="rav-lenders">{['Royal Credit Union','Capital One','Westlake'].map(value => <option key={value}>{value}</option>)}</datalist>
      {data.payments.map((line, index) => <div className="rv-sale-fields rv-payment-line" key={index}>
        <Field label="Payment method" list="rav-payment-methods" value={line.method} set={value => updatePayment(index,'method',value)} required/>
        <Field label={line.method === 'Financed' ? 'Amount financed' : 'Amount'} type="number" value={line.amount} set={value => updatePayment(index,'amount',value)} required/>
        {line.method === 'Financed' && <>
          <Field label="Lender" list="rav-lenders" value={line.lender} set={value => updatePayment(index,'lender',value)} required/>
          <Field label="Vendor fee" type="number" value={line.fee} set={value => updatePayment(index,'fee',value)} required/>
        </>}
        <Field label="Payment notes" value={line.notes} set={value => updatePayment(index,'notes',value)}/>
        {data.payments.length > 1 && <button type="button" onClick={() => edit('payments', data.payments.filter((_, i) => i !== index))}>Remove payment</button>}
      </div>)}
      {data.payments.length < 12 && <button type="button" onClick={() => edit('payments',[...data.payments,payment()])}>Add payment</button>}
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
    <fieldset><legend>Customer, products, and notes</legend>
      <div className="rv-sale-fields">{field('customer','Customer name','text',true)}{field('phone','Customer phone','tel',true)}
        {field('warranty','Warranty amount, if sold','number')}{field('gap','GAP amount, if sold','number')}</div>
      <label>Sale notes<textarea maxLength={1800} value={data.notes} onChange={event => edit('notes',event.target.value)}/></label>
    </fieldset>
    <button disabled={busy || !selected}>Submit to accounting</button>
    <button type="button" disabled={busy} onClick={() => setDraft(null)}>Close form</button>
  </form>;
}

function SaleDetails({ detail }) {
  return <dl className="rv-sale-detail">
    <dt>Sale</dt><dd>{detail.date} · {detail.stock} · {detail.type}</dd>
    {detail.customer && <><dt>Customer</dt><dd>{detail.customer} · {detail.phone}</dd></>}
    {detail.payments && <><dt>Payments</dt><dd>{detail.payments.map((line,i) => <div key={i}>{line.method} {money(Number(line.amount))}{line.method === 'Financed' && ' · ' + line.lender + ' · fee ' + money(Number(line.fee))}{line.notes && ' · ' + line.notes}</div>)}</dd></>}
    {detail.trade && <><dt>Trade-in</dt><dd>{detail.trade.description} · {detail.trade.vin} · {money(Number(detail.trade.amount))}
      {detail.trade.hasPayoff && <div>Payoff to {detail.trade.lender} · {money(Number(detail.trade.payoff))}</div>}{detail.trade.notes}</dd></>}
    {detail.warranty && <><dt>Warranty</dt><dd>{money(Number(detail.warranty))}</dd></>}
    {detail.gap && <><dt>GAP</dt><dd>{money(Number(detail.gap))}</dd></>}
    {detail.notes && <><dt>Notes</dt><dd>{detail.notes}</dd></>}
  </dl>;
}

export default function RavSales({ request, owner = false, stockOnly = false }) {
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [month,setMonth] = useState(() => today().slice(0,7));
  const [draft,setDraft] = useState(null);
  const [opened,setOpened] = useState(null);
  const [tradeStock,setTradeStock] = useState('');
  const [staffEmail,setStaffEmail] = useState('');
  const [staffRole,setStaffRole] = useState('sales');
  const refresh = async () => setData(await request('sales_list'));
  const run = async task => {
    setBusy(true);
    setError('');
    try { await task(); } catch (problem) { setError(problem.message); } finally { setBusy(false); }
  };
  useEffect(() => { run(refresh); }, []);
  if (!data) return <section className="rv-panel">{error ? <><p role="alert">{error}</p><button onClick={() => run(refresh)}>Try again</button></> : <p>Loading RAV sales…</p>}</section>;
  const canReview = data.role === 'reviewer';
  const sales = data.sales.map(sale => ({ ...sale, ...entries(sale) }));
  const trades = data.trades;
  const stock = [...data.stock, ...trades];
  const selected = sales.find(sale => sale.id === opened);
  const startDraft = sale => setDraft(sale ? {
    saleId: sale.id, revisionId: crypto.randomUUID(), baseRevisionId: sale.approved.id, detail: sale.approved.detail,
  } : {
    saleId: crypto.randomUUID(), revisionId: crypto.randomUUID(), detail: { date: today(), stock: '', type: types[0],
      payments: [payment()], trade: null, customer: '', phone: '', warranty: '', gap: '', notes: '' },
  });
  const stockTable = trades.length > 0 && <section className="rv-panel"><h2>Trade-ins added to RAV stock</h2>
    <div className="rv-trades">{trades.map(trade => <article key={trade.stock}>
      <b>{trade.stock} · {trade.description}</b><div>VIN {trade.vin} · Acquired {trade.date} · Sale #{trade.sale}</div>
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
  function renderDay(date) {
    const records = sales.filter(sale => sale.approved?.detail.date === date || sale.pending?.detail.date === date);
    const reviewed = data.reviewed[date];
    const changed = reviewed && sales.some(sale => sale.revisions.some((revision,index) => {
      const previous = sale.revisions[index - 1];
      return [revision.detail.date,previous?.detail.date].includes(date)
        && (revision.submitted_at > reviewed || revision.approved_at > reviewed);
    }));
    return <article key={date} className={date.startsWith(month) ? '' : 'rv-sale-outside'}>
      <b>{date.slice(-2)}</b>{changed && <div className="rv-sale-flag">● Changed since review</div>}
      {reviewed && !changed && <small>Reviewed</small>}
      {records.map(sale => {
        const pending = sale.pending?.detail.date === date;
        const approved = sale.approved?.detail.date === date;
        const revision = pending ? sale.pending : sale.approved;
        return <button key={sale.id} className={pending ? 'rv-sale-pending' : ''} onClick={() => {setOpened(sale.id);setTradeStock(sale.approved?.trade_stock || '');}}>
          #{sale.number} · {revision.detail.stock}<small>{pending ? (approved ? 'Approved · correction pending' : 'Pending') : 'Approved'} · {revision.detail.type}</small></button>;
      })}
      {canReview && date.startsWith(month) && <button disabled={busy} className="rv-review-day" onClick={() => run(async () => {
        await request('sales_review_day',{date});await refresh();
      })}>Mark day reviewed</button>}
    </article>;
  }
  return <div className="rv-sales">
    {error && <p role="alert" className="rv-error">{error}</p>}
    <section className="rv-panel"><header><div><h2>Sales Calendar</h2><p>Central time · Weekly and monthly totals include approved sales.</p></div>
      <button disabled={busy || Boolean(draft)} onClick={() => startDraft()}>New sale</button>
      <button disabled={busy} onClick={() => run(refresh)}>Refresh</button></header>
      <label>Month<input type="month" value={month} onChange={event => { if (event.target.value) setMonth(event.target.value); }}/></label>
      <p><b>Month total</b> · {tally(approvedOn(weeks.flat().filter(date => date.startsWith(month))))}</p>
    </section>
    {draft && <SaleForm stock={stock} draft={draft} setDraft={setDraft} busy={busy} save={() => run(async () => {
      const detail = { ...draft.detail, payments: draft.detail.payments.map(line => ({ ...line,
        method: line.method.trim().toLowerCase() === 'financed' ? 'Financed' : line.method.trim() })) };
      await request('sales_submit',{ ...draft, detail }); setMonth(detail.date.slice(0,7)); setOpened(draft.saleId);
      setDraft(null); await refresh();
    })}/>}
    {selected && <section className="rv-panel"><header><h2>Sale #{selected.number}</h2><button onClick={() => setOpened(null)}>Close sale</button></header>
      <div className="rv-sale-comparison"><div><h3>Original</h3><SaleDetails detail={selected.original.detail}/></div>
        {selected.approved && selected.approved.id !== selected.original.id && <div><h3>Current approved sale</h3><SaleDetails detail={selected.approved.detail}/></div>}
        {selected.pending && selected.pending.id !== selected.original.id && <div><h3>Proposed change</h3><SaleDetails detail={selected.pending.detail}/></div>}
      </div>
      {selected.pending ? <><p role="status">Awaiting accounting approval{selected.pending.detail.trade ? ' · Trade-in awaiting stock intake' : ''}</p>
        {canReview && <form onSubmit={event => {event.preventDefault();run(async () => {
          await request('sales_approve',{revisionId:selected.pending.id,tradeStock});await refresh();
        });}}>
          {selected.pending.detail.trade && <Field label="Assign trade-in stock number" value={tradeStock} set={setTradeStock} required/>}
          <button disabled={busy}>{selected.approved ? 'Approve change' : 'Approve sale'}</button>
        </form>}</> : (selected.mine || canReview) && <button disabled={busy || Boolean(draft)} onClick={() => startDraft(selected)}>Propose a correction</button>}
    </section>}
    <section className="rv-panel rv-calendar" aria-label="Sales by day">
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
