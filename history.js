// Half-screen panel and history for leads and customers
const stamp = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
function log(lead, text) { (lead.history ??= []).push({ date: day(0), time: stamp(), text, by: user.name }) }

function historyOf(name) {
  const events = [];
  const add = (date, text, href, time = '', by = '') => events.push({ date, text, href, time, by });
  mine('leads').filter(l => l.name === name).forEach(l => (l.history || []).forEach(h => add(h.date, h.text, '', h.time, h.by)));
  const from = (key, text, match = o => o.customer === name) => { if (can(key)) mine(key).filter(match).forEach(o => add(o.date, text(o), `#/${key}/${o.id}`)) };
  from('quotes', o => `Quote ${o.number} for ${money(totals(o).total)} (${o.status})`);
  from('salesorders', o => `Sales order ${o.number} for ${money(totals(o).total)} (${o.status})`);
  if (typeof ensureOrderNos === 'function') ensureOrderNos();
  if (can('production') || can('salesorders')) mine('salesorders').filter(o => o.customer === name && o.prod?.orderNo).forEach(o => add(o.prod.approvedDate || o.date, `Order ${o.prod.orderNo} for ${money(totals(o).total)} (${typeof prodStage === 'function' ? prodStage(o) : o.status})`, `#/production/${o.id}`));
  from('samples', o => `Sample ${o.number} for ${money(totals(o).total)} (${o.status}${o.deliveryStatus && o.status === 'Approved' ? ', ' + o.deliveryStatus : ''})`);
  from('challans', o => `Delivery ${o.number}: ${o.status}`);
  from('invoices', o => `Invoice ${o.number} for ${money(totals(o).total)} (${invState(o)})`);
  from('payments', o => `Payment ${o.number} of ${money(o.amount)} by ${o.mode}`);
  from('creditnotes', o => `Credit note ${o.number} of ${money(o.amount)}`);
  // newest first; entries added later on the same day come first
  return events.reverse().sort((a, b) => b.date.localeCompare(a.date));
}
function docsOf(name) {
  const G = [['quotes','Quotations', o => o.status], ['salesorders','Sales Orders', o => o.status], ['orders','Orders', o => prodStage(o)], ['samples','Sample Orders', o => o.status], ['invoices','Invoices', o => invState(o)], ['challans','Delivery Challans', o => o.status], ['payments','Payments', o => o.mode]];
  return G.filter(([k]) => can(k === 'orders' ? 'salesorders' : k)).map(([k, t, st]) => { const rows = mine(k === 'orders' ? 'salesorders' : k).filter(o => o.customer === name && (k !== 'orders' || o.prod?.orderNo)).slice().reverse(), hr = o => k === 'orders' ? '#/production/' + o.id : '#/' + k + '/' + o.id;
    const add = k !== 'payments' && k !== 'orders' && can(k, 'w') ? `<button type="button" class="btn" data-doc="${k}">+ New</button>` : '';
    return `<div style="display:flex;align-items:center;justify-content:space-between;margin:18px 0 8px"><h3 style="margin:0">${t} <span class="mute">(${rows.length})</span></h3>${add}</div>` + (rows.length ? `<div class="card scroll"><table><tr><th>Number</th><th>Date</th><th>Status</th><th style="text-align:right">Amount</th></tr>${rows.map(o => `<tr data-href="${hr(o)}" style="cursor:pointer"><td><a href="${hr(o)}">${esc(k === 'orders' ? o.prod.orderNo : o.number)}</a></td><td>${esc(fmt(o.date))}</td><td>${esc(st(o) || '—')}</td><td style="text-align:right">${money(k === 'payments' ? +o.amount : totals(o).total)}</td></tr>`).join('')}</table></div>` : '<div class="card"><span class="mute">None yet.</span></div>') }).join('');
}
function timeline(name) {
  const rows = historyOf(name);
  return `<h3>History</h3><div class="card">${rows.length ? `<ul class="timeline">${rows.map(h => `<li><div class="mute">${nice(h.date)}${h.time ? ', ' + h.time : ''}${h.by ? ' · ' + esc(who(h.by)) : ''}</div>
    ${h.href ? `<a href="${h.href}">${esc(h.text)}</a>` : esc(h.text)}</li>`).join('')}</ul>` : '<span class="mute">No history yet.</span>'}</div>`;
}

const DOCS = [['quotes','Quotation'], ['salesorders','Sales Order'], ['invoices','Invoice']];
let after = null; // document to open once a lead has been saved as a customer
const customerNamed = name => db.customers.find(c => c.name.toLowerCase() === name.toLowerCase());
function openNew(k, r) {
  pending = { k, r };
  location.hash = `#/${k}/new`;
}
function newDoc(to, name, owner) {
  const r = blank(to);
  Object.assign(r, { customer: name, owner });
  if (to === 'invoices') {
    Object.assign(r, { status: 'Draft', due: day(TERMS[customerNamed(name)?.terms] || 0) });
    // start from the customer's latest sales order, or quote
    const so = db.salesorders.filter(d => d.customer === name).at(-1), src = so || db.quotes.filter(d => d.customer === name).at(-1);
    if (src) Object.assign(r, { lines: structuredClone(src.lines), discount: src.discount || 0 }, so ? { salesorder: so.number } : {});
  }
  openNew(to, r);
}
function convert(lead) {
  after ??= { back: location.hash };
  openNew('customers', { ...blank('customers'), name: lead.name, phone: lead.phone, owner: lead.owner, type: lead.segment === 'B2C' ? 'Individual' : 'Business' });
}
function panelButtons(k, r) {
  const found = k === 'customers' ? r : customerNamed(r.name), customer = found?.prospect ? null : found;
  const docs = DOCS.filter(([to]) => can(to, 'w'));
  return (k !== 'leads' ? '' : customer ? `<a class="btn" href="#/customers/${customer.id}">View customer</a>` : can('quotes', 'w') ? '<button type="button" data-doc="quotes">Make Quote</button>' : '')
    + (can(k, 'w') ? `<a class="btn" href="#/${k}/${r.id}/edit">✎ Edit</a>` : '')
    + docs.filter(([to]) => !(k === 'leads' && !customer && to === 'quotes')).map(([to, label]) => `<button type="button" data-doc="${to}">${label}</button>`).join('');
}

function peek(k, id) {
  const r = mine(k).find(x => x.id === id);
  if (!r) return;
  const addr = a => a ? ['attention', 'street', 'city', 'state', 'pin', 'country', 'phone'].map(x => a[x]).filter(Boolean).join(', ') : '';
  const rows = k === 'leads'
    ? [['Phone', phoneHtml(r.phone), 1], ['Source', r.source], ['Segment', r.segment], ['Sales Executive', r.owner || 'Not assigned'], ['Stage', can('leads', 'w') ? `<select class="stage" data-pstage style="--dot:${(COLOR[r.stage] || [])[0] || 'transparent'}">${[...new Set([r.stage, ...STAGES])].map(o => `<option ${o === r.stage ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : tag(r.stage), 1], ['Details', stageNote(r)], ...(r.items?.length ? [[r.stage === 'Sample Sent' ? 'Sample' : r.stage === 'Won' ? 'Order' : 'Items', r.items.map(x => `${x.item} × ${x.qty}`).join(', ')]] : []), ...(r.amount ? [['Quotation Value', money(r.amount)]] : []), ['Next follow-up', r.followup && nice(r.followup)], ...(r.reminder ? [['Reminder Note', r.reminder]] : []), ['Notes', r.notes]]
    : [['Customer type', r.type], ['Company', r.company], ['Phone', phoneHtml(r.phone), 1], ['Email', r.email], ['Place of supply', r.state], ['Billing address', addr(r.billing) || r.address], ['Shipping address', addr(r.shipping)], ['GSTIN', r.gstin], ['GST treatment', r.gstTreatment], ['PAN', r.panCard?.number || r.pan], ['Payment terms', r.terms], ['Salesperson', r.owner],
       ['Opening balance', r.opening ? money(+r.opening) : ''], ['Receivables', cell(k, 'receivable', r), 1], ['Unused credits', money(unused(r))]];
  const d = document.createElement('dialog');
  d.className = 'drawer';
  d.innerHTML = `<header><b>${esc(r.name)}</b><div class="tools">${panelButtons(k, r)}<button type="button" data-close aria-label="Close">✕</button></div></header>
    <div class="body"><h3>${k === 'leads' ? 'Lead' : 'Customer'} details</h3><div class="card details">${rows.map(([a, v, html]) => `<span class="mute">${a}</span><span>${html ? v : esc(v || '—')}</span>`).join('')}</div>${k === 'customers' ? panBlock(r) + docsOf(r.name) : ''}${timeline(r.name)}</div>
    `;
  document.body.append(d);
  d.onclick = e => {
    const doc = e.target.closest('[data-doc]')?.dataset.doc;
    if (e.target.closest('[data-convert]')) { d.close(); return convert(r) }
    if (doc) {
      d.close();
      const customer = customerNamed(r.name) || ensureCustomer(r.name, r.owner);
      if (customer) return newDoc(doc, customer.name, r.owner);
      return;
    }
    if (k === 'customers' && e.target.closest('.body tr[data-href], .body a[href]')) FOCUS = r.name;
    const row = e.target.closest('tr[data-href]'); if (row && !e.target.closest('a')) { d.close(); return location.hash = row.dataset.href }
    if (e.target === d || e.target.closest('[data-close], a:not(.phbtn)')) d.close();
  };
  d.onchange = e => { if (e.target.matches('[data-pstage]')) { const to = e.target.value; d.close(); changeStage(r, to, () => { route(); if (!['Quotation Sent', 'Won', 'Sample Sent'].includes(to)) peek(k, id) }) } };
  d.onclose = () => d.remove();
  d.showModal();
  d.querySelector('.body').scrollTop = 0;
}
// on the Leads and Customers lists, a row click opens the panel instead of leaving the page
document.addEventListener('click', e => {
  if (!/^#\/(leads|customers)$/.test(location.hash) || e.target.closest('a:not([href^="#/"]), button, select, input, textarea, label, dialog') || String(getSelection())) return;
  const link = e.target.closest('#main tr')?.querySelector('a[href^="#/"]');
  if (!link) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  peek(...link.getAttribute('href').slice(2).split('/'));
}, true);
