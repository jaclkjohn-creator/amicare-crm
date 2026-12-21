// Half-screen panel and history for leads and customers
const stamp = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
function log(lead, text) { (lead.history ??= []).push({ date: day(0), time: stamp(), text, by: user.name }) }

function historyOf(name) {
  const events = [];
  const add = (date, text, href, time = '', by = '') => events.push({ date, text, href, time, by });
  mine('leads').filter(l => l.name === name).forEach(l => (l.history || []).forEach(h => {
    const it = l.items?.length ? l.items.map(x => `${x.item} × ${x.qty}`).join(', ') : '';
    const txt = /^Stage:\s*Sample (Sent|Approved|Dispatched|Delivered)$/.test(h.text) && it ? `${h.text} - ${it}` : h.text;
    add(h.date, txt, '', h.time, h.by);
  }));
  const from = (key, text, match = o => o.customer === name) => { if (can(key)) mine(key).filter(match).forEach(o => add(o.date, text(o), `#/${key}/${o.id}`)) };
  from('quotes', o => `Quote ${o.number} for ${money(totals(o).total)} (${o.status})`);
  if (typeof ensureOrderNos === 'function') ensureOrderNos();
  if (can('production') || can('quotes')) mine('quotes').filter(o => o.customer === name && o.prod?.orderNo).forEach(o => add(o.prod.approvedDate || o.date, `Order ${o.prod.orderNo} for ${money(totals(o).total)} (${typeof prodStage === 'function' ? prodStage(o) : o.status})`, `#/production/${o.id}`));
  from('samples', o => {
    const it = (o.lines || []).filter(l => l.item).map(l => `${l.item} × ${l.qty}`).join(', ');
    return `Sample ${o.number}${it ? ' (' + it + ')' : ''} for ${money(totals(o).total)} (${o.status}${o.deliveryStatus && o.status === 'Approved' ? ', ' + o.deliveryStatus : ''})`;
  });
  from('challans', o => `Delivery ${o.number}: ${o.status}`);
  from('invoices', o => `Invoice ${o.number} for ${money(totals(o).total)} (${invState(o)})`);
  from('payments', o => `Payment ${o.number} of ${money(o.amount)} by ${o.mode}`);
  from('creditnotes', o => `Credit note ${o.number} of ${money(o.amount)}`);
  // newest first; entries added later on the same day come first
  return events.reverse().sort((a, b) => b.date.localeCompare(a.date));
}
function docsOf(name) {
  const G = [['orders','Orders', o => prodStage(o)], ['samples','Sample Orders', o => o.status], ['payments','Payments', o => o.mode]];
  return G.filter(([k]) => can(k === 'orders' ? 'production' : k)).map(([k, t, st]) => {
    const rows = mine(k === 'orders' ? 'quotes' : k).filter(o => o.customer === name && (k !== 'orders' || o.prod?.orderNo)).slice().reverse();
    const hr = o => k === 'orders' ? '#/orderstatus/' + o.id : '#/' + k + '/' + o.id;
    const add = !['payments', 'orders'].includes(k) && can(k, 'w') ? `<button type="button" class="btn" data-doc="${k}">+ New</button>` : '';
    return `<div style="display:flex;align-items:center;justify-content:space-between;margin:14px 0 6px"><h3 style="margin:0">${t} <span class="mute">(${rows.length})</span></h3>${add}</div>`
      + (rows.length ? `<div class="card scroll"><table><tr><th>Number</th><th>Date</th><th>Status</th><th style="text-align:right">Amount</th></tr>${rows.map(o => `<tr data-href="${hr(o)}" style="cursor:pointer"><td><a href="${hr(o)}">${esc(k === 'orders' ? o.prod.orderNo : o.number)}</a></td><td>${esc(fmt(o.date))}</td><td>${esc(st(o) || '—')}</td><td style="text-align:right">${money(k === 'payments' ? +o.amount : totals(o).total)}</td></tr>`).join('')}</table></div>` : '<div class="custEmpty mute">None yet.</div>');
  }).join('');
}
function timeline(name) {
  const rows = historyOf(name);
  return `<h3>History</h3><div class="card">${rows.length ? `<ul class="timeline">${rows.map(h => `<li><div class="mute">${nice(h.date)}${h.time ? ', ' + h.time : ''}${h.by ? ' · ' + esc(who(h.by)) : ''}</div>
    ${h.href ? `<a href="${h.href}">${esc(h.text)}</a>` : esc(h.text)}</li>`).join('')}</ul>` : '<span class="mute">No history yet.</span>'}</div>`;
}

const DOCS = [['samples','Sample']];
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
    // start from the customer's latest quote
    const src = db.quotes.filter(d => d.customer === name).at(-1);
    if (src) Object.assign(r, { lines: structuredClone(src.lines), discount: src.discount || 0, quote: src.number, reference: src.number });
  }
  openNew(to, r);
}
function convert(lead) {
  after ??= { back: location.hash };
  openNew('customers', { ...blank('customers'), name: lead.name, phone: lead.phone, owner: lead.owner, type: lead.segment === 'B2C' ? 'Individual' : 'Business' });
}
function panelButtons(k, r) {
  const found = k === 'customers' ? r : customerNamed(r.name), customer = found?.prospect ? null : found;
  if (k === 'leads') {
    return upBtn(r) + (customer ? `<a class="btn" href="#/customers/${customer.id}">View customer</a>` : '')
      + (can('quotes', 'w') ? '<button type="button" class="primary" data-doc="quotes">Quotation</button>' : '')
      + (can('samples', 'w') ? '<button type="button" data-doc="samples">Sample</button>' : '')
      + (can(k, 'w') ? `<a class="btn" href="#/${k}/${r.id}/edit">✎ Edit</a>` : '');
  }
  const docs = DOCS.filter(([to]) => to !== 'invoices' && can(to, 'w'));
  return upBtn(r) + (can(k, 'w') ? `<a class="btn" href="#/${k}/${r.id}/edit">✎ Edit</a>` : '')
    + docs.map(([to, label]) => `<button type="button" data-doc="${to}">${label}</button>`).join('');
}

function peek(k, id) {
  const r = mine(k).find(x => x.id === id);
  if (!r) return;
  const addr = a => a ? ['attention', 'street', 'city', 'state', 'pin', 'country', 'phone'].map(x => a[x]).filter(Boolean).join(', ') : '';
  const fuHtml = r.followup
    ? `${esc(nice(r.followup))}${r.followupTime ? ' ' + esc(fmtTime(r.followupTime)) : ''}${r.reminder ? ' · ' + esc(r.reminder) : ''}`
    : '<span class="mute">No reminder</span>';
  const remBtn = can('leads', 'w') && can('reminders') && r.stage !== 'Won'
    ? ` <button type="button" class="btn remBtn ${r.followup && r.followup <= day(0) ? 'bad' : ''}" data-lrem="${r.id}">🔔 ${r.followup ? 'Update Reminder' : 'Add Reminder'}</button>`
    : '';
  let bodyInner = '';
  if (k === 'leads') {
    const rows = [['Phone', phoneHtml(r.phone), 1], ['Source', r.source], ['Segment', r.segment], ['Sales Executive', r.owner || 'Not assigned'], ['Stage', tag(r.stage), 1], ['Details', stageNote(r)], ...(r.items?.length ? [['Sample Items', r.items.map(x => `${x.item} × ${x.qty}`).join(', ')]] : []), ...(r.amount ? [['Quotation Value', money(r.amount)]] : []), ['Follow-up', fuHtml + remBtn, 1], ['Notes', r.notes]];
    const leadSideActs = can('leads', 'w')
      ? `<span class="leadActs"><button type="button" class="la-pot${r.stage === 'Potential' ? ' on' : ''}" data-lpot="${r.id}">Potential</button><button type="button" class="la-rej" data-lrej="${r.id}" ${r.stage === 'Rejected' || r.stage === 'Won' ? 'disabled' : ''}>${r.stage === 'Rejected' ? 'Rejected' : 'Reject'}</button></span>`
      : '';
    bodyInner = `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 0 8px"><h3 style="margin:0;font-size:22px;font-weight:700;line-height:1.2">${esc(r.name)}</h3>${leadSideActs}</div><div class="card details">${rows.map(([a, v, html]) => `<span class="mute">${a}</span><span>${html ? v : esc(v || '—')}</span>`).join('')}</div>`;
  } else {
    const recHtml = cell(k, 'receivable', r);
    const ordCnt = mine('quotes').filter(o => o.customer === r.name && o.prod?.orderNo).length, smpCnt = mine('samples').filter(o => o.customer === r.name).length;
    const acctRows = [['Customer name', r.name], ...(r.company ? [['Company', r.company]] : []), ['Phone', phoneHtml(r.phone || r.mobile || r.work), 1], ...(r.email ? [['Email', r.email]] : []), ['Salesperson', r.owner || 'Not assigned'], ...(r.terms ? [['Payment terms', r.terms]] : []), ...(r.opening ? [['Opening balance', money(+r.opening)]] : []), ['Customer type', r.type]];
    const taxRows = [['Place of supply', r.state], ...(r.gstTreatment ? [['GST treatment', r.gstTreatment]] : []), ...(r.gstin ? [['GSTIN', r.gstin]] : []), ...((r.panCard?.number || r.pan) ? [['PAN', r.panCard?.number || r.pan]] : [])];
    const pairCard = (list, hasHtml) => `<div class="card custPairGrid">${list.map(([a, v, html]) => `<div class="custPair"><span class="mute">${a}</span><div class="custPairVal">${hasHtml && html ? v : esc(v || '—')}</div></div>`).join('')}</div>`;
    bodyInner = `<div class="custSummary">
        <div class="card"><div class="mute">Receivables</div><b>${recHtml}</b></div>
        <div class="card"><div class="mute">Unused Credits</div><b>${money(unused(r))}</b></div>
        <div class="card"><div class="mute">Activity</div><b>${ordCnt} Orders · ${smpCnt} Samples</b></div>
      </div>
      <div class="custSecHead" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><h3 style="margin:0;padding:0">Contact &amp; Account</h3><a class="btn" href="#/customers/${r.id}">Open full page ↗</a></div>
      ${pairCard(acctRows, true)}
      <h3>Tax &amp; Place of Supply</h3>
      ${pairCard(taxRows, false)}
      <h3>Addresses</h3>
      ${custAddrCards(r)}
      ${panBlock(r) + docsOf(r.name)}`;
  }
  const d = document.createElement('dialog');
  d.className = 'drawer';
  d.innerHTML = `<header><b class="${k === 'customers' ? 'custTitle' : ''}">${k === 'leads' ? 'Lead details' : esc(r.name)}</b><div class="tools">${panelButtons(k, r)}<button type="button" data-close aria-label="Close">✕</button></div></header>
    <div class="body">${bodyInner}${timeline(r.name)}</div>
    `;
  document.body.append(d);
  d.onclick = e => {
    const doc = e.target.closest('[data-doc]')?.dataset.doc;
    if (e.target.closest('[data-convert]')) { d.close(); return convert(r) }
    if (doc) {
      d.close();
      if (k === 'leads') delete r.rejected;
      const customer = customerNamed(r.name) || ensureCustomer(r.name, r.owner);
      if (customer) { after = { back: location.hash }; return newDoc(doc, customer.name, r.owner) }
      return;
    }
    if (k === 'customers' && e.target.closest('.body tr[data-href], .body a[href]')) FOCUS = r.name;
    const row = e.target.closest('tr[data-href]'); if (row && !e.target.closest('a')) { d.close(); return location.hash = row.dataset.href }
    if (e.target === d || e.target.closest('[data-close], a:not(.phbtn)')) d.close();
  };
  // the phone's Back button closes the panel instead of leaving the page
  const openHash = location.hash;
  history.pushState({ drawer: 1 }, '');
  let byBack = false;
  const onPop = () => { byBack = true; if (d.open) d.close() };
  addEventListener('popstate', onPop);
  d.onclose = () => {
    d.remove(); removeEventListener('popstate', onPop);
    if (!byBack && history.state?.drawer && location.hash === openHash) history.back();
  };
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
