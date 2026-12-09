const KEY = 'amicare-crm-v2';
const cloud = window.CLOUD;
let db = cloud ? cloud.db : JSON.parse(localStorage.getItem(KEY) || 'null') || structuredClone(SEED);
if (cloud && !db.settings.length) db.settings = structuredClone(SEED.settings);
cloud?.ready(db);
const signedIn = () => db.users.find(u => u.id === (cloud ? cloud.userId : localStorage.getItem(KEY + '-session')) && u.status === 'Active');
let user = signedIn() || db.users[0];
let query = '', pending = null;
db.leads.forEach(l => { if (l.stage === 'Requirement' && !l.reason && l.id.startsWith('more')) l.reason = SEED.leads.find(x => x.id === l.id)?.reason || '' });
if (!db.demoCredits) { db.creditnotes.push(...SEED.creditnotes.filter(c => c.id.startsWith('cr') && db.invoices.some(i => i.number === c.invoice && i.customer === c.customer) && !db.creditnotes.some(x => x.id === c.id || x.number === c.number))); db.demoCredits = [] }
// add the extra demo leads once to data already saved in this browser
if (!db.moreLeads) { db.leads.unshift(...SEED.leads.filter(l => l.id.startsWith('more') && !db.leads.some(x => x.id === l.id))); db.moreLeads = [] }
db.leads.forEach(l => { delete l.value; if (l.stage === 'Won' && l.id.startsWith('lead')) l.followup = '' });
const save = () => cloud ? cloud.sync() : localStorage.setItem(KEY, JSON.stringify(db));
const MOVED = { 'Contacted': 'Interested', 'Negotiation': 'Quotation Sent', 'Lost': 'No Requirement' };
db.leads.forEach((l, i) => {
  l.stage = MOVED[l.stage] || l.stage;
  if (l.stage === 'Quotation Sent' && !l.amount && /^(more|lead|ld)/.test(l.id)) Object.assign(l, { items: [], amount: 5000 + (i % 7) * 2500 });
  if (['Sample Sent','Won'].includes(l.stage) && !l.items && /^(more|lead|ld)/.test(l.id))
    l.items = [{ item: SEED.items[i % 7].name, qty: l.stage === 'Sample Sent' ? 2 : 100 }];
});
db.leads.forEach((l, i) => {
  if (l.history || !/^(more|lead|l\d)/.test(l.id)) return;
  l.history = [{ date: day(-80 + (i % 10)), text: `Lead added from ${l.source}`, by: l.owner }];
  if (l.stage !== 'New') l.history.push({ date: day(-1 - (i % 6)), text: `Stage: ${l.stage}${l.reason ? ' - ' + l.reason : ''}`, by: l.owner });
});
db.items.forEach((it, i) => { if (it.stock == null && /^i[0-9]$/.test(it.id)) it.stock = [800, 600, 1500, 1200, 5000, 2500, 450][i] });
save();
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// dates are stored as yyyy-mm-dd and always shown as dd/mm/yyyy
const isoDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const fmt = v => isoDate(v) ? v.split('-').reverse().join('/') : v;
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round = n => Math.round(n * 100) / 100;
const org = () => db.settings[0];
const names = k => db[k].map(r => r.name);
const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Lakshadweep','Other'];
const MODES = ['Bank Transfer','Cash','UPI','Cheque'];
const staff = () => db.users.filter(u => /Sales|Admin/.test(u.role)).map(u => u.name);

const STAGES = ['New','Not Connected','Interested','Requirement','Sample Sent','Quotation Sent','Won','In Future','No Requirement','WDS'];
// what the salesperson must give for each stage: 1 = required, 0 = optional
const ASK = { 'Not Connected': { followup: 1 }, 'Interested': { reason: 1, followup: 0 }, 'Requirement': { reason: 1, followup: 0 },
  'Sample Sent': { items: 1, followup: 0 }, 'Quotation Sent': { amount: 1, followup: 0 }, 'Won': { items: 1 },
  'In Future': { followup: 1 }, 'No Requirement': { reason: 1 }, 'WDS': { reason: 1 } };
const ITEM_LABEL = { 'Sample Sent': 'Which sample was sent?', 'Won': 'Which items did they order?' };
const COLOR = { 'New': ['#1d4ed8','#dbeafe'], 'Not Connected': ['#4b5563','#e5e7eb'], 'Interested': ['#0f766e','#ccfbf1'], 'Requirement': ['#6d28d9','#ede9fe'],
  'Sample Sent': ['#6b4226','#ead9c9'], 'Quotation Sent': ['#a16207','#fef9c3'], 'Won': ['#15803d','#dcfce7'], 'In Future': ['#0369a1','#cffafe'], 'No Requirement': ['#b91c1c','#fee2e2'], 'WDS': ['#9a3412','#fed7aa'] };
const paint = x => `style="--dot:${COLOR[x]?.[0]}"`;
const itemText = l => l.amount ? 'Quote value: ₹' + Number(l.amount).toLocaleString('en-IN') : (l.items || []).map(x => `${x.item} × ${x.qty}`).join(', ');
const CLOSED = ['Won','No Requirement','WDS'];

// field: key, label, type, options, required
const f = (k, l, t = 'text', o, r) => ({ k, l, t, o, r });
const docFields = (...extra) => [f('number','Number','text',0,1), f('date','Date','date',0,1), f('customer','Customer','select',() => mine('customers').map(c => c.name),1), ...extra, f('owner','Salesperson','select',staff)];
const invoiceNos = () => db.invoices.map(i => i.number);
const M = {
  leads: { title: 'Leads', one: 'Lead', cols: ['name','phone','source','segment','owner','stage','followup'], fields: [f('name','Name','text',0,1), f('phone','Phone'), f('source','Source','select',['Website','IndiaMART','Instagram','Facebook','Phone','Free Sample','Referral']), f('segment','Segment','select',['B2C','Bulk / B2B','NGO / Govt']), f('stage','Stage','select',STAGES), f('reason','Stage reason'), f('followup','Next follow-up','date'), f('owner','Assigned to','select',staff), f('notes','Notes','area')] },
  items: { title: 'Items', one: 'Item', cols: ['name','unit','hsn','rate','cost','tax','onhand'], fields: [f('name','Name','text',0,1), f('type','Type','select',['Goods','Service']), f('unit','Unit'), f('hsn','HSN code'), f('rate','Selling price','number',0,1), f('cost','Cost price','number'), f('tax','GST %','select',['0','5','12','18','28']), f('stock','Opening stock','number'), f('description','Description','area')] },
  customers: { title: 'Customers', one: 'Customer', cols: ['name','type','phone','state','owner','receivable','unused'], fields: [f('name','Display name','text',0,1), f('type','Customer type','select',['Business','Individual']), f('phone','Phone'), f('email','Email','email'), f('state','Place of supply','select',STATES,1), f('gstin','GSTIN'), f('owner','Salesperson','select',staff), f('address','Address','area'), f('company','Company name'), f('gstTreatment','GST treatment'), f('pan','PAN'), f('terms','Payment terms'), f('opening','Opening balance')] },
  quotes: { title: 'Quotes', one: 'Quote', doc: 'EST', cols: ['date','number','customer','status','total','owner'], fields: docFields(f('status','Status','select',['Draft','Sent','Accepted','Declined']), f('reference','Reference#'), f('expiry','Expiry date','date'), f('subject','Subject')) },
  salesorders: { title: 'Sales Orders', one: 'Sales Order', doc: 'SO', cols: ['date','number','customer','status','total','paystate','received','credited','owner'], fields: docFields(f('status','Status','select',['Draft','Confirmed','Closed','Cancelled']), f('reference','Reference#'), f('shipment','Expected shipment','date'), f('delivery','Delivery method'), f('subject','Subject')) },
  invoices: { title: 'Invoices', one: 'Invoice', doc: 'INV', cols: ['date','number','customer','invstate','due','total','received','credited','balance'], fields: docFields(f('due','Due date','date',0,1), f('status','Status','select',['Draft','Sent']), f('reference','Order number'), f('subject','Subject')) },
  challans: { title: 'Delivery Challans', one: 'Delivery Challan', doc: 'DC', cols: ['date','number','customer','status','courier','tracking'], fields: docFields(f('status','Status','select',['To Pack','Packed','Shipped','Delivered','Returned']), f('courier','Courier'), f('tracking','Tracking number')) },
  payments: { title: 'Payments Received', one: 'Payment', doc: 'PAY', cols: ['date','number','customer','invoice','mode','reference','amount'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('invoice','Invoice','select',invoiceNos,1), f('amount','Amount','number',0,1), f('mode','Mode','select',MODES), f('reference','Reference')] },
  creditnotes: { title: 'Credit Notes', one: 'Credit Note', doc: 'CN', cols: ['date','number','customer','invoice','amount','reason'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('invoice','Invoice','select',invoiceNos,1), f('amount','Amount','number',0,1), f('reason','Reason','area')] },
  vendors: { title: 'Vendors', one: 'Vendor', cols: ['name','phone','email','gstin'], fields: [f('name','Name','text',0,1), f('phone','Phone'), f('email','Email','email'), f('gstin','GSTIN'), f('address','Address','area')] },
  bills: { title: 'Bills', one: 'Bill', doc: 'BILL', cols: ['date','number','vendor','due','amount','status'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('vendor','Vendor','select',() => names('vendors'),1), f('due','Due date','date'), f('amount','Amount','number',0,1), f('status','Status','select',['Unpaid','Paid'])] },
  expenses: { title: 'Expenses', one: 'Expense', cols: ['date','category','vendor','mode','amount','notes'], fields: [f('date','Date','date',0,1), f('category','Category','select',['Raw Material','Packaging','Transport','Marketing','Salary','Rent','Other']), f('vendor','Vendor','select',() => ['', ...names('vendors')]), f('amount','Amount','number',0,1), f('mode','Paid through','select',MODES), f('notes','Notes','area')] },
  users: { title: 'Users & Roles', one: 'User', cols: ['name','role','status'], fields: [f('name','Name','text',0,1), f('role','Role','select',['Super Admin','Admin','Sales Manager','Sales Executive','Marketing','Order Dispatch','Accounts']), f('status','Status','select',['Active','Inactive'])] },
  settings: { title: 'Settings', one: 'Company', cols: [], fields: [f('company','Company name','text',0,1), f('gstin','GSTIN'), f('state','Home state','select',STATES), f('discountLimit','Sales Executive discount limit %','number'), f('address','Address','area')] }
};
const LINED = ['quotes','salesorders','invoices','challans'];
const NAV = [['', ['home','leads','items']], ['Sales', ['customers','quotes','salesorders','invoices','challans']], ['Purchases', ['vendors','bills','expenses']], ['Insights', ['reports']], ['Admin', ['users','settings']]];

// sidebar icons (24px outline paths)
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', leads: 'M3 4h18l-7 8v7l-4-2v-5z', items: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  customers: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15c2.5.7 4 2.7 4 6', quotes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  salesorders: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01', invoices: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  challans: 'M2 6h11v10H2zM13 9h5l3 4v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z', vendors: 'M4 10v11h16V10M3 10l2-6h14l2 6zM10 21v-6h4v6',
  bills: 'M3 6h18v12H3zM3 10h18M7 15h3', expenses: 'M4 7h15v13H4zM4 7l11-4v4M15 13.5h.01', reports: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  users: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k] || ''}"/></svg>`;

// permissions: w = create/edit, r = view
const everything = Object.fromEntries([...Object.keys(M), 'home', 'reports'].map(k => [k, 'w']));
const grant = (w, r) => Object.fromEntries([...r.split(' ').map(k => [k, 'r']), ...w.split(' ').map(k => [k, 'w'])]);
const PERM = {
  'Super Admin': everything,
  'Admin': everything,
  'Sales Manager': grant('leads customers quotes salesorders', 'home items invoices challans payments reports'),
  'Sales Executive': grant('leads customers quotes salesorders', 'home items invoices challans payments'),
  'Marketing': grant('leads', 'home items customers reports'),
  'Order Dispatch': grant('challans', 'home items customers salesorders'),
  'Accounts': grant('invoices payments creditnotes vendors bills expenses', 'home items customers quotes salesorders challans reports')
};
const can = (k, mode = 'r') => { if (cloud && k === 'users' && mode === 'w') return false; const p = PERM[user.role][k]; return mode === 'r' ? !!p : p === 'w' };
const isExec = () => user.role === 'Sales Executive';
function mine(k) {
  if (!isExec()) return db[k];
  if (['leads','customers',...LINED].includes(k)) return db[k].filter(r => r.owner === user.name);
  if (k === 'payments') { const n = mine('invoices').map(i => i.number); return db[k].filter(p => n.includes(p.invoice)) }
  return db[k];
}

function totals(d) {
  const sub = (d.lines || []).reduce((s, l) => s + l.qty * l.rate, 0);
  const factor = 1 - (+d.discount || 0) / 100;
  const tax = (d.lines || []).reduce((s, l) => s + l.qty * l.rate * factor * l.tax / 100, 0);
  const withheld = round(sub * factor * (+d.taxRate || 0) / 100);
  return { sub, disc: sub - sub * factor, tax, withheld, total: round(sub * factor + tax + (d.taxType === 'TCS' ? withheld : -withheld) + (+d.adjustment || 0)) };
}
const extraRows = (d, t) => [...(t.withheld ? [[d.taxType, d.taxType === 'TCS' ? t.withheld : -t.withheld]] : []), ...(+d.adjustment ? [[d.adjustmentLabel || 'Adjustment', +d.adjustment]] : [])];
const stockOf = i => (+i.stock || 0) - db.challans.filter(c => ['Shipped','Delivered'].includes(c.status)).flatMap(c => c.lines).filter(l => l.item === i.name).reduce((s, l) => s + +l.qty, 0);
const sum = (a, fn) => a.reduce((s, r) => s + (+fn(r) || 0), 0);
const settled = i => sum([...db.payments, ...db.creditnotes].filter(p => p.invoice === i.number), p => p.amount);
const balance = i => Math.max(0, round(totals(i).total - settled(i)));
const received = i => sum(db.payments.filter(p => p.invoice === i.number), p => p.amount);
const credited = i => sum(db.creditnotes.filter(c => c.invoice === i.number), c => c.amount);
// an invoice belongs to a sales order when it was converted from it, or quotes its number
const invoicesOf = o => db.invoices.filter(i => i.customer === o.customer && (i.salesorder === o.number || i.reference === o.number));
function payState(o) {
  const a = invoicesOf(o).filter(i => i.status !== 'Draft');
  if (!a.length) return 'Not invoiced';
  if (a.every(i => balance(i) <= 0)) return 'Paid';
  return a.some(i => received(i) > 0) ? 'Partly paid' : 'Unpaid';
}
const unused = c => round(sum(db.invoices.filter(i => i.customer === c.name && i.status !== 'Draft'), i => Math.max(0, settled(i) - totals(i).total)));
function invState(i) {
  if (i.status === 'Draft') return 'Draft';
  if (balance(i) <= 0) return 'Paid';
  const late = Math.round((new Date(day(0)) - new Date(i.due)) / 864e5);
  return late > 0 ? `Overdue by ${late} day${late > 1 ? 's' : ''}` : received(i) > 0 ? 'Partly paid' : 'Sent';
}
const tag = s => COLOR[s] ? `<span class="tag pill" ${paint(s)}>${esc(s)}</span>` : `<span class="tag ${/^(Paid|Won|Accepted|Delivered|Active|Confirmed)$/.test(s) ? 'good' : /Overdue|Lost|No Requirement|WDS|Not Connected|Unpaid|Declined|Returned|Inactive|Cancelled/.test(s) ? 'bad' : 'mid'}">${esc(s)}</span>`;
const LABEL = { total: 'Amount', balance: 'Balance', invstate: 'Status', receivable: 'Receivables', unused: 'Unused Credits', received: 'Received', paystate: 'Payment', credited: 'Credits', onhand: 'Stock on hand' };
const isNum = c => ['amount','value','rate','cost','total','balance','received','credited','receivable','unused'].includes(c);
function cell(k, c, r) {
  if (c === 'total') return money(totals(r).total);
  if (c === 'balance') return money(balance(r));
  if (c === 'received') return money(k === 'salesorders' ? sum(invoicesOf(r), received) : received(r));
  if (c === 'paystate') return tag(payState(r));
  if (c === 'credited') return money(k === 'salesorders' ? sum(invoicesOf(r), credited) : credited(r));
  if (c === 'invstate') return tag(invState(r));
  if (c === 'receivable') return money((+r.opening || 0) + sum(db.invoices.filter(i => i.customer === r.name && i.status !== 'Draft'), balance));
  if (c === 'unused') return money(unused(r));
  if (c === 'onhand') return `${stockOf(r)} ${esc(r.unit)}`;
  if (isNum(c)) return money(r[c]);
  if (c === 'status' || c === 'stage') return tag(r[c]);
  if (c === M[k].cols[0] || c === 'number') return `<a href="#/${k}/${r.id}">${esc(fmt(r[c]) || '—')}</a>`;
  return esc(fmt(r[c]));
}

let custFilters = {};
const leadOf = c => db.leads.find(l => l.name.toLowerCase() === c.name.toLowerCase());
const custValue = (c, key) => key === 'owner' ? c.owner : leadOf(c)?.[key];
const custMatch = c => FILTERS.every(([key]) => !custFilters[key] || custValue(c, key) === custFilters[key]);
const custBar = () => `<div class="filters" id="fl">${FILTERS.map(([key, label]) => {
  const options = key === 'stage' ? STAGES : [...new Set(mine('customers').map(c => custValue(c, key)).filter(Boolean))].sort();
  return `<select data-f="${key}"><option value="">${label}: All</option>${options.map(o => `<option ${custFilters[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
}).join('')}<button id="clear">Clear</button></div>`;
function list(k) {
  if (k === 'leads') return leadList();
  const m = M[k];
  $('#main').innerHTML = `<div class="head"><h1>${m.title}</h1><input id="q" placeholder="Search ${m.title.toLowerCase()}" value="${esc(query)}">
    ${can(k,'w') ? `<a class="btn primary" href="#/${k}/new">+ New</a>` : ''}</div>${k === 'customers' ? custBar() : ''}<div class="card scroll" id="tbl"></div>`;
  const draw = () => {
    const rows = mine(k).filter(r => (k !== 'customers' || custMatch(r)) && JSON.stringify(r).toLowerCase().includes(query.toLowerCase())).slice().reverse();
    $('#tbl').innerHTML = rows.length ? `<table><tr>${m.cols.map(c => `<th class="${isNum(c) ? 'num' : ''}">${LABEL[c] || esc(m.fields.find(x => x.k === c)?.l || c)}</th>`).join('')}</tr>
      ${rows.map(r => `<tr>${m.cols.map(c => `<td class="${isNum(c) ? 'num' : ''}">${cell(k, c, r)}</td>`).join('')}</tr>`).join('')}</table>` : '<p style="padding:0 16px" class="mute">No records found.</p>';
  };
  $('#q').oninput = e => { query = e.target.value; draw() };
  if (k === 'customers') {
    $('#fl').onchange = e => { custFilters[e.target.dataset.f] = e.target.value; draw() };
    $('#clear').onclick = () => { custFilters = {}; $('#fl').querySelectorAll('select').forEach(x => x.value = ''); draw() };
  }
  draw();
}

let filters = {}, sort = { c: '', dir: 1 };
const FILTERS = [['owner','Salesperson'], ['stage','Stage'], ['source','Source'], ['segment','Segment']];
const nice = fmt;
function leadList() {
  const edit = can('leads','w');
  const cols = [['name','Name'], ['phone','Phone'], ['source','Source'], ['segment','Segment'], ['owner','Salesperson'], ['stage','Stage'], ['followup','Follow-up']];
  const options = k => k === 'stage' ? STAGES : [...new Set(mine('leads').map(l => l[k]).filter(Boolean))].sort();
  $('#main').innerHTML = `<div class="head"><h1>Leads</h1><input id="q" placeholder="Search leads" value="${esc(query)}">
    ${edit ? '<a class="btn primary" href="#/leads/new">+ New</a>' : ''}</div>
    <div class="filters" id="fl">${FILTERS.map(([k, l]) => `<select data-f="${k}"><option value="">${l}: All</option>${options(k).map(o => `<option ${filters[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`).join('')}<button id="clear">Clear</button></div>
    <div class="card scroll" id="tbl"></div>`;
  const draw = () => {
    const rows = mine('leads').filter(l => FILTERS.every(([k]) => !filters[k] || l[k] === filters[k]) && [l.name, l.phone, l.notes, l.reason, itemText(l)].join(' ').toLowerCase().includes(query.toLowerCase())).reverse();
    // empty values always go to the bottom
    if (sort.c) rows.sort((a, b) => !a[sort.c] - !b[sort.c] || String(a[sort.c]).localeCompare(String(b[sort.c])) * sort.dir);
    const bell = l => {
      const late = l.followup && l.followup <= day(0);
      const text = `🔔${l.followup ? ' ' + nice(l.followup) : ''}`;
      return edit ? `<button class="bell ${late ? 'bad' : l.followup ? '' : 'empty'}" data-bell="${l.id}" title="${l.followup ? esc(l.reminder || 'Change reminder') : 'Add reminder'}">${text}</button>` : l.followup ? text : '—';
    };
    const stage = l => (edit ? `<select class="stage" data-stage="${l.id}" ${paint(l.stage)}>${STAGES.map(x => `<option ${paint(x)} ${x === l.stage ? 'selected' : ''}>${x}</option>`).join('')}</select>` : tag(l.stage))
      + (l.reason || l.items?.length || l.amount ? `<div class="mute why">${esc(l.reason || itemText(l))}</div>` : '');
    $('#tbl').innerHTML = `<table><tr>${cols.map(([c, t]) => `<th class="sortable" data-sort="${c}">${t}${sort.c === c ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>
      ${rows.map(l => `<tr><td><a href="#/leads/${l.id}">${esc(l.name)}</a></td><td>${esc(l.phone)}</td><td>${esc(l.source)}</td><td>${esc(l.segment)}</td><td>${esc(l.owner)}</td><td>${stage(l)}</td><td>${bell(l)}</td></tr>`).join('') || '<tr><td colspan="7" class="mute">No leads found.</td></tr>'}</table>`;
  };
  $('#q').oninput = e => { query = e.target.value; draw() };
  $('#fl').onchange = e => { filters[e.target.dataset.f] = e.target.value; draw() };
  $('#clear').onclick = () => { filters = {}; $('#fl').querySelectorAll('select').forEach(x => x.value = ''); draw() };
  $('#tbl').onclick = e => {
    const th = e.target.closest('[data-sort]'), b = e.target.closest('[data-bell]');
    if (th) { sort = { c: th.dataset.sort, dir: sort.c === th.dataset.sort ? -sort.dir : 1 }; draw() }
    if (b) {
      const l = db.leads.find(x => x.id === b.dataset.bell);
      popup('Reminder: ' + l.name, [['followup','Follow-up date','date',1, l.followup || day(1)], ['reminder','Note','text',0, l.reminder]],
        v => { Object.assign(l, v); log(l, `Reminder set for ${nice(l.followup)}${l.reminder ? ' - ' + l.reminder : ''}`); save(); draw() }, l.followup ? () => { l.followup = l.reminder = ''; log(l, 'Reminder removed'); save(); draw() } : null);
    }
  };
  $('#tbl').onchange = e => {
    const l = db.leads.find(x => x.id === e.target.dataset.stage), to = e.target.value, ask = ASK[to];
    const apply = v => {
      Object.assign(l, { stage: to, reason: '', items: [], amount: '' }, v);
      if (CLOSED.includes(to)) l.followup = l.reminder = '';
      const detail = l.reason || itemText(l);
      log(l, `Stage: ${to}${detail ? ' - ' + detail : ''}${l.followup ? ' (follow-up ' + nice(l.followup) + ')' : ''}`);
      save(); draw();
    };
    if (!ask) return apply({});
    const fields = [];
    if ('reason' in ask) fields.push(to === 'Requirement' ? ['reason','Requirement note','area',ask.reason, ''] : ['reason','Reason','text',ask.reason, '']);
    if ('amount' in ask) fields.push(['amount','Quotation value (₹)','number',1, '']);
    if ('items' in ask) fields.push(['items', ITEM_LABEL[to], 'items', 1]);
    if ('followup' in ask) fields.push(['followup','Reminder date','date',ask.followup, '']);
    popup(`${to}: ${l.name}`, fields, v => { if (!v.followup) delete v.followup; apply(v) }, null, draw);
  };
  draw();
}
const itemPicker = label => `<div class="picker"><label>${label} *<input type="search" placeholder="Search items"></label>
  <div class="picklist">${db.items.map(i => `<div class="pick"><label><input type="checkbox" value="${esc(i.name)}"> ${esc(i.name)}</label><input type="number" min="1" step="1" value="1" aria-label="Quantity" disabled></div>`).join('')}<div class="mute none" hidden>No items found.</div></div></div>`;
// small popup; fields are [key, label, type, required, value]
function popup(title, fields, onSave, onRemove, onCancel) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form><b>${esc(title)}</b>${fields.map(([k, l, t, r, v]) => t === 'items' ? itemPicker(l) : `<label>${l}${r ? ' *' : ' (optional)'}${t === 'area'
    ? `<textarea name="${k}" rows="3" ${r ? 'required' : ''}>${esc(v)}</textarea>`
    : `<input name="${k}" type="${t}" value="${esc(v)}" ${t === 'date' ? `min="${day(0)}"` : t === 'number' ? 'min="1" step="any"' : ''} ${r ? 'required pattern=".*\\S.*"' : ''}>`}</label>`).join('')}
    <div class="actions"><button class="primary">Save</button><button type="button" data-x="cancel">Cancel</button>${onRemove ? '<button type="button" data-x="remove">Remove reminder</button>' : ''}</div></form>`;
  document.body.append(d);
  const picker = d.querySelector('.picker');
  if (picker) {
    picker.querySelector('[type=search]').oninput = e => {
      const q = e.target.value.toLowerCase(), rows = [...picker.querySelectorAll('.pick')];
      rows.forEach(r => r.hidden = !r.textContent.toLowerCase().includes(q));
      picker.querySelector('.none').hidden = rows.some(r => !r.hidden);
    };
    picker.onchange = e => { if (e.target.type === 'checkbox') e.target.closest('.pick').querySelector('[type=number]').disabled = !e.target.checked };
  }
  let done = false;
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const values = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
    if (picker) {
      values.items = [...picker.querySelectorAll('.pick :checked')].map(c => ({ item: c.value, qty: +c.closest('.pick').querySelector('[type=number]').value }));
      if (!values.items.length) return alert('Select at least one item.');
    }
    if (fields.some(([k, , t, r]) => r && t !== 'items' && !values[k])) return alert('Fill in the required fields.');
    done = true; d.close(); onSave(values);
  };
  d.onclick = e => {
    if (e.target.dataset.x === 'remove') { done = true; d.close(); onRemove() }
    if (e.target.dataset.x === 'cancel') d.close();
  };
  d.onclose = () => { d.remove(); if (!done) onCancel?.() };
  d.showModal();
}

function input(x, v, off) {
  const a = `name="${x.k}" ${x.r ? 'required' : ''} ${off ? 'disabled' : ''}`;
  if (x.t === 'select') {
    const o = typeof x.o === 'function' ? x.o() : x.o;
    const all = v !== undefined && v !== '' && !o.includes(String(v)) ? [String(v), ...o] : o;
    return `<select ${a}>${x.r ? '<option value="">Select…</option>' : ''}${all.map(n => `<option ${String(n) === String(v ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  }
  if (x.t === 'area') return `<textarea rows="2" ${a}>${esc(v)}</textarea>`;
  return `<input type="${x.t}" ${x.t === 'number' ? 'min="0" step="any"' : ''} value="${esc(v)}" ${a}>`;
}
const nextNo = k => `${M[k].doc}-${String(Math.max(0, ...db[k].map(r => +r.number.split('-').pop() || 0)) + 1).padStart(4, '0')}`;
function blank(k) {
  const r = {};
  M[k].fields.forEach(x => { if (x.t === 'date') r[x.k] = day(0) });
  if (M[k].doc) r.number = nextNo(k);
  if (k === 'quotes') r.expiry = '';
  if (k === 'salesorders') r.shipment = '';
  if (k === 'leads') Object.assign(r, { followup: '', stage: 'New' });
  if (M[k].fields.some(x => x.k === 'owner')) r.owner = user.name;
  if (LINED.includes(k)) Object.assign(r, { lines: [{ item: '', qty: 1, rate: 0, tax: 0 }], discount: 0 });
  return r;
}

const FLOW = { leads: [['customers','Convert to Customer']], quotes: [['salesorders','Convert to Sales Order']], salesorders: [['invoices','Convert to Invoice'],['challans','Create Delivery Challan']], invoices: [['payments','Record Payment'], ['creditnotes','Add Credit Note']] };
function actions(k, r) {
  return (FLOW[k] || []).filter(([to]) => can(to,'w') && !(['payments','creditnotes'].includes(to) && (r.status === 'Draft' || balance(r) <= 0)))
    .map(([to, l]) => `<button data-to="${to}" data-from="${k}" data-id="${r.id}">${l}</button>`).join('')
    + (k === 'salesorders' && can('payments','w') ? invoicesOf(r).filter(i => i.status !== 'Draft' && balance(i) > 0).map(i => `<button data-to="payments" data-from="invoices" data-id="${i.id}">Record Payment (${esc(i.number)})</button>`).join('') : '')
    + (LINED.includes(k) ? '<button onclick="window.print()">Print / PDF</button>' : '');
}

// read-only page for one record, with everything linked to it
function view(k, id) {
  const m = M[k], r = mine(k).find(x => x.id === id);
  if (!r) return $('#main').innerHTML = '<p>Record not found.</p>';
  const lined = LINED.includes(k);
  const show = x => ['rate','cost','value','amount'].includes(x.k) ? money(r[x.k]) : x.k === 'status' || x.k === 'stage' ? tag(k === 'invoices' ? invState(r) : r[x.k]) : esc(fmt(r[x.k]) || '—');
  const info = m.fields.map(x => `<div><div class="mute">${x.l}</div><div>${show(x)}</div></div>`).join('')
    + (k === 'leads' && (r.items?.length || r.amount) ? `<div><div class="mute">${r.amount ? 'Quotation' : 'Items'}</div><div>${esc(itemText(r))}</div></div>` : '')
    + (k === 'customers' ? [['Receivables', cell(k, 'receivable', r)], ...(can('creditnotes') ? [['Credit amount', money(sum(db.creditnotes.filter(c => c.customer === r.name), c => c.amount))]] : []), ['Unused credits', money(unused(r))]].map(([a, v]) => `<div><div class="mute">${a}</div><div><b>${v}</b></div></div>`).join('') : '');
  const table = (title, key, rows, cols) => !can(key) ? '' : `<h3>${title}</h3><div class="card scroll">${rows.length ? `<table><tr>${cols.map(c => `<th class="${isNum(c) ? 'num' : ''}">${LABEL[c] || esc(M[key].fields.find(x => x.k === c)?.l || c)}</th>`).join('')}</tr>${rows.map(o => `<tr>${cols.map(c => `<td class="${isNum(c) ? 'num' : ''}">${cell(key, c, o)}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="mute" style="padding:0 16px">None yet.</p>'}</div>`;
  const rel = (key, fn) => table(M[key].title, key, mine(key).filter(fn), M[key].cols.filter(c => !['customer','owner','vendor'].includes(c)));
  let extra = '';
  if (lined) {
    const t = totals(r), c = db.customers.find(x => x.name === r.customer) || {};
    const split = c.state && c.state !== org().state ? [['IGST', t.tax]] : [['CGST', t.tax / 2], ['SGST', t.tax / 2]];
    extra = `<div class="card"><div class="docTop"><div><img src="logo.webp" alt=""><b>${esc(org().company)}</b><div class="mute">${esc(org().address)}<br>GSTIN ${esc(org().gstin)}</div></div>
      <div class="num"><div class="big">${esc(m.one)}</div>${esc(r.number)}<br>Date: ${esc(fmt(r.date))}</div></div>
      <p><span class="mute">Bill to</span><br><b>${esc(r.customer)}</b><br>${esc(c.address)} ${esc(c.state)}<br>${esc(c.phone)}</p>
      <div class="scroll"><table><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST %</th><th class="num">Amount</th></tr>
      ${r.lines.map(l => l.header !== undefined ? `<tr class="headRow"><td colspan="5"><b>${esc(l.header)}</b></td></tr>` : `<tr><td>${esc(l.item)}</td><td class="num">${l.qty}</td><td class="num">${money(l.rate)}</td><td class="num">${l.tax}</td><td class="num">${money(l.qty * l.rate)}</td></tr>`).join('')}</table></div>
      <div class="totals">${[['Sub total', t.sub], ['Discount', t.disc], ...split, ...extraRows(r, t), ['Total', t.total], ...(k === 'invoices' ? [['Balance due', balance(r)]] : [])].map(([a, b]) => `<div class="row"><span>${a}</span><b>${money(b)}</b></div>`).join('')}</div>${r.notes ? `<p><span class="mute">Notes</span><br>${esc(r.notes)}</p>` : ''}${r.terms ? `<p><span class="mute">Terms &amp; Conditions</span><br>${esc(r.terms)}</p>` : ''}</div>`;
  }
  if (k === 'customers') extra = ['quotes','salesorders','invoices','challans','payments','creditnotes'].map(key => rel(key, o => o.customer === r.name)).join('')
    + (can('creditnotes','w') ? '<div class="actions" style="margin:0 0 16px"><a class="btn" href="#/creditnotes/new">+ New Credit Note</a></div>' : '');
  if (k === 'items') extra = ['quotes','salesorders','invoices'].map(key => table(M[key].title + ' with this item', key, mine(key).filter(o => o.lines.some(l => l.item === r.name)), ['date','number','customer','total'])).join('');
  
  if (k === 'vendors') extra = rel('bills', b => b.vendor === r.name) + rel('expenses', b => b.vendor === r.name);
  $('#main').innerHTML = `<div class="head"><h1>${esc(r.number || r.name || r.category || m.one)}</h1>${actions(k, r)}
    ${can(k,'w') ? `<a class="btn primary" href="#/${k}/${r.id}/edit">Edit</a>` : ''}<a class="btn" href="#/${k}">Back</a></div>
    ${k === 'customers' && /Admin/.test(user.role) ? '<div class="actions" style="margin:0 0 12px"><button id="delc">Delete customer</button></div>' : ''}
    ${lined ? extra : ''}<div class="card form info">${info}</div>${lined ? (k === 'invoices' ? rel('payments', p => p.invoice === r.number) + rel('creditnotes', p => p.invoice === r.number) : k === 'salesorders' ? rel('invoices', i => invoicesOf(r).includes(i)) + rel('payments', p => invoicesOf(r).some(i => i.number === p.invoice)) : '') : extra}${k === 'leads' || k === 'customers' ? timeline(r.name) : ''}`;
  if ($('#delc')) $('#delc').onclick = () => {
    if (LINED.some(t => db[t].some(d => d.customer === r.name))) return alert('This customer has transactions, so it cannot be deleted.');
    if (confirm('Delete this customer?')) { db.customers = db.customers.filter(x => x.id !== id); save(); location.hash = '#/customers' }
  };
}

const editable = k => M[k].fields.filter(x => k !== 'leads' || !['stage','reason'].includes(x.k));
// short forms are grouped under headings; [heading, field keys]
const SECTIONS = {
  leads: [['Contact', ['name','phone']], ['Lead details', ['source','segment','owner']], ['Follow-up', ['followup','notes']]],
  items: [['Product', ['name','type','unit','hsn','description']], ['Pricing and tax', ['rate','cost','tax','stock']]],
  vendors: [['Vendor', ['name','gstin']], ['Contact', ['phone','email','address']]],
  settings: [['Company', ['company','gstin','state','address']], ['Sales rules', ['discountLimit']]]
};
const HINT = { name: 'Business or person name', phone: '10-digit mobile number', notes: 'What did they ask about?' };
function formBody(k, r, off) {
  const fields = editable(k);
  const field = x => {
    let html = input(x, r[x.k], off);
    if (k === 'leads' && HINT[x.k]) html = html.replace(' name=', ` placeholder="${HINT[x.k]}" name=`);
    return `<label class="${x.t === 'area' ? 'wide' : ''}">${x.l}${x.r ? ' <b class="req">*</b>' : ''}${html}</label>`;
  };
  const groups = SECTIONS[k] || [['', fields.map(x => x.k)]];
  return groups.map(([title, keys]) => `${title ? `<h3 class="section">${title}</h3>` : ''}<div class="form">${keys.map(key => field(fields.find(x => x.k === key))).join('')}</div>`).join('');
}
function form(k, id, preset) {
  const m = M[k];
  const old = id === 'new' ? null : mine(k).find(r => r.id === id);
  if (id !== 'new' && !old) return $('#main').innerHTML = '<p>Record not found.</p>';
  if (!old && !can(k,'w')) return location.hash = '#/' + k;
  if (k === 'customers' && can(k,'w')) return customerForm(old, preset);
  if (['quotes','salesorders','invoices'].includes(k) && can(k,'w')) return docForm(k, old, preset);
  const r = structuredClone(old || preset || blank(k));
  const off = !can(k,'w');
  const lined = LINED.includes(k);
  $('#main').innerHTML = `<div class="head ${lined ? '' : 'neat'}"><h1>${k === 'settings' ? 'Settings' : old ? esc(old.number || old.name || m.one) : 'New ' + m.one}</h1>
    </div>
    <form class="card ${lined ? '' : 'neat'}" id="f">${formBody(k, r, off)}
    ${lined ? `<div class="scroll"><table class="lines" style="margin-top:16px;min-width:640px"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST %</th><th class="num">Amount</th><th></th></tr></thead><tbody id="lines"></tbody></table></div>
      ${off ? '' : '<div class="actions"><button type="button" id="add">+ Add row</button></div>'}<div class="totals"><label>Discount %<input type="number" min="0" max="100" step="any" id="disc" value="${r.discount || 0}" ${off ? 'disabled' : ''}></label><div id="sum"></div></div>` : ''}
    <div class="actions">${off ? '' : '<button class="primary">Save</button>'}${k === 'settings' ? '' : `<a class="btn" href="#/${k}">Back</a>`}
    ${old && !off && /Admin/.test(user.role) && k !== 'settings' ? '<button type="button" id="del">Delete</button>' : ''}</div></form>`;

  if (lined) {
    const refresh = () => {
      const t = totals(r), state = db.customers.find(c => c.name === $('.form [name=customer]').value)?.state;
      const split = state && state !== org().state ? [['IGST', t.tax]] : [['CGST', t.tax / 2], ['SGST', t.tax / 2]];
      $('#sum').innerHTML = [['Sub total', t.sub], ['Discount', t.disc], ...split, ...extraRows(r, t), ['Total', t.total]].map(([a, b]) => `<div class="row"><span>${a}</span><b>${money(b)}</b></div>`).join('');
      r.lines.forEach((l, i) => $('#amt' + i).textContent = money(l.qty * l.rate));
    };
    const rows = () => {
      $('#lines').innerHTML = r.lines.map((l, i) => `<tr data-i="${i}"><td style="min-width:240px">${input({ k: 'item', t: 'select', r: 1, o: names('items') }, l.item, off)}</td>
        ${['qty','rate','tax'].map(n => `<td style="width:100px"><input type="number" min="${n === 'qty' ? 1 : 0}" step="any" name="${n}" value="${l[n]}" required ${off ? 'disabled' : ''}></td>`).join('')}
        <td class="num" id="amt${i}"></td><td>${off || r.lines.length < 2 ? '' : '<button type="button" class="rm">✕</button>'}</td></tr>`).join('');
      refresh();
    };
    $('#lines').oninput = e => {
      const i = e.target.closest('tr').dataset.i, n = e.target.name;
      r.lines[i][n] = n === 'item' ? e.target.value : +e.target.value;
      if (n !== 'item') return refresh();
      const it = db.items.find(x => x.name === e.target.value);
      Object.assign(r.lines[i], { rate: +it?.rate || 0, tax: +it?.tax || 0 });
      rows();
    };
    $('#lines').onclick = e => { if (e.target.classList.contains('rm')) { r.lines.splice(e.target.closest('tr').dataset.i, 1); rows() } };
    if ($('#add')) $('#add').onclick = () => { r.lines.push({ item: '', qty: 1, rate: 0, tax: 0 }); rows() };
    $('#disc').oninput = e => { r.discount = +e.target.value; refresh() };
    $('.form [name=customer]').onchange = e => {
      const c = db.customers.find(x => x.name === e.target.value), due = $('.form [name=due]');
      if (due && c) due.value = day(TERMS[c.terms] || 0);
      refresh();
    };
    rows();
  }

  $('#f').onsubmit = e => {
    e.preventDefault();
    if (off) return;
    // read header fields from the header grid only: line inputs reuse names such as rate and tax
    editable(k).forEach(x => r[x.k] = e.target.querySelector(`.form [name="${x.k}"]`).value.trim());
    const others = db[k].filter(x => x.id !== r.id);
    if (lined && db.customers.find(c => c.name === r.customer)?.taxPref === 'Tax Exempt') r.lines.forEach(l => l.tax = 0);
    if (lined && isExec() && r.discount > org().discountLimit) return alert(`A discount above ${org().discountLimit}% must be saved by a Sales Manager or Admin.`);
    if (['items','customers','vendors','users'].includes(k) && others.some(x => x.name.toLowerCase() === r.name.toLowerCase())) return alert('That name already exists.');
    if (m.doc && others.some(x => x.number === r.number)) return alert('That number is already used.');
    if (k === 'payments' || k === 'creditnotes') {
      const inv = db.invoices.find(i => i.number === r.invoice);
      if (inv.status === 'Draft') return alert('Mark the invoice as Sent first.');
      const open = round(balance(inv) + (old && old.invoice === r.invoice ? +old.amount : 0));
      if (+r.amount <= 0) return alert('Enter an amount above zero.');
      if (+r.amount > open && !confirm(`${money(+r.amount - open)} is more than the balance. Keep it as unused credit for this customer?`)) return;
      r.customer = inv.customer;
    }
    if (k === 'users' && old?.id === user.id && (r.role !== old.role || r.status !== 'Active')) return alert('You cannot change your own role or status.');
    if (k === 'users' && user.role !== 'Super Admin' && (r.role === 'Super Admin' || old?.role === 'Super Admin')) return alert('Only a Super Admin can manage Super Admins.');
    if (old && ['customers','vendors','items','users'].includes(k) && old.name !== r.name) rename(k, old.name, r.name);
    if (k === 'leads') log(r, old ? 'Lead details updated' : `Lead added from ${r.source}`);
    if (old) Object.assign(db[k].find(x => x.id === id), r); else db[k].push({ ...r, id: k[0] + Date.now() });
    save();
    if (k === 'settings') { alert('Saved.'); return route() }
    location.hash = k === 'payments' || k === 'creditnotes' ? '#/invoices/' + db.invoices.find(i => i.number === r.invoice).id : '#/' + k;
  };
  if ($('#del')) $('#del').onclick = () => {
    if (k === 'users' && (old.id === user.id || old.role === 'Super Admin')) return alert('This user cannot be deleted.');
    const used = (k === 'customers' && LINED.some(t => db[t].some(d => d.customer === old.name))) || (k === 'invoices' && [...db.payments, ...db.creditnotes].some(p => p.invoice === old.number));
    if (used) return alert('This record is used in other transactions, so it cannot be deleted.');
    if (confirm('Delete this record?')) { db[k] = db[k].filter(x => x.id !== id); save(); location.hash = '#/' + ({ payments: 'invoices', creditnotes: 'customers' }[k] || k) }
  };
}
function rename(k, from, to) {
  const key = { customers: 'customer', vendors: 'vendor', items: 'item', users: 'owner' }[k];
  Object.values(db).flat().forEach(r => {
    if (k === 'items') r.lines?.forEach(l => { if (l.item === from) l.item = to });
    else if (r[key] === from) r[key] = to;
  });
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-to]'); if (!b) return;
  const { to, from, id } = b.dataset, src = db[from].find(r => r.id === id), r = blank(to);
  if (from === 'leads') Object.assign(r, { name: src.name, phone: src.phone, owner: src.owner });
  else if (to === 'payments' || to === 'creditnotes') Object.assign(r, { invoice: src.number, amount: balance(src) });
  else {
    Object.assign(r, { customer: src.customer, owner: src.owner, discount: src.discount, lines: structuredClone(src.lines) });
    if (to === 'challans') r.lines = r.lines.filter(l => l.header === undefined);
    ['reference','subject','notes','terms','taxType','taxRate','adjustment','adjustmentLabel'].forEach(n => { if (src[n] !== undefined) r[n] = src[n] });
  }
  if (to === 'invoices') r.status = 'Draft';
  if (to === 'invoices' && from === 'salesorders') r.salesorder = src.number;
  pending = { k: to, r };
  if (from === 'leads') after = { back: location.hash };
  location.hash = `#/${to}/new`;
});

const receivables = () => mine('invoices').filter(i => i.status !== 'Draft');
const openLead = l => !CLOSED.includes(l.stage);
const card = (t, v, s = '') => `<div class="card"><div class="mute">${t}</div><div class="big">${v}</div><div class="mute">${s}</div></div>`;
const columns = (title, pairs) => { const max = Math.max(1, ...pairs.map(p => p[1])); return `<div class="card"><b>${title}</b><div class="cols">${pairs.map(([a, v]) => `<div title="${money(v)}"><small>${v ? '₹' + Number(v).toLocaleString('en-IN', { notation: 'compact', maximumFractionDigits: 1 }) : ''}</small><i style="height:${Math.max(0, v / max * 110)}px"></i><span>${esc(a)}</span></div>`).join('')}</div></div>` };
const months = () => [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return [d.toLocaleDateString('en-CA').slice(0, 7), d.toLocaleString('en', { month: 'short', year: '2-digit' })] });
function home() {
  const open = receivables().filter(i => balance(i) > 0), over = open.filter(i => i.due < day(0));
  const leads = mine('leads').filter(openLead);
  const cards = [];
  const monthly = (a, val) => months().map(([m, l]) => [l, sum(a.filter(r => r.date.startsWith(m)), val)]);
  if (can('invoices')) cards.push(card('Total sales', money(sum(receivables(), i => totals(i).total))));
  if (can('invoices')) cards.push(card('Total receivables', money(sum(open, balance) + sum(mine('customers'), c => c.opening)), 'Overdue: ' + money(sum(over, balance))));
  if (can('bills')) cards.push(card('Total payables', money(sum(db.bills.filter(b => b.status === 'Unpaid'), b => b.amount))));
  if (can('leads')) cards.push(card('Open leads', leads.length, leads.filter(l => l.followup <= day(0)).length + ' follow-up(s) due'));
  if (can('salesorders')) cards.push(card('Orders to fulfil', mine('salesorders').filter(s => s.status === 'Confirmed').length));
  if (can('challans')) cards.push(card('Pending deliveries', mine('challans').filter(c => !/Delivered|Returned/.test(c.status)).length));
  $('#main').innerHTML = `<div class="head"><h1>Hello, ${esc(user.name)}</h1></div><div class="grid stats">${cards.join('')}</div><div class="charts">` +
    (can('invoices') ? columns('Sales, last 6 months', monthly(receivables(), i => totals(i).total)) : '') +
    (can('payments') ? columns('Payments received, last 6 months', monthly(mine('payments'), p => p.amount)) : '') + '</div>';
}
function reports() {
  const inv = receivables();
  const by = (a, key, val) => Object.entries(a.reduce((o, r) => (o[r[key]] = (o[r[key]] || 0) + val(r), o), {})).sort((x, y) => y[1] - x[1]);
  // one compact box per report: share bar behind each name, total at the bottom
  const box = (title, rows, show = money, head = 'Amount') => {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="card rep"><table><tr><th>${title}</th><th class="num">${head}</th></tr>${rows.map(([a, v]) => `<tr><td><span>${esc(a)}</span><i style="width:${Math.max(0, v / max * 100)}%"></i></td><td class="num">${show(v)}</td></tr>`).join('') || '<tr><td class="mute">No data</td><td></td></tr>'}${rows.length ? `<tr class="sum"><td>Total</td><td class="num">${show(sum(rows, r => r[1]))}</td></tr>` : ''}</table></div>`;
  };
  const counts = (title, key) => box(title, by(db.leads, key, () => 1), String, 'Leads');
  $('#main').innerHTML = `<div class="head"><h1>Reports</h1></div><div class="reports">` + (user.role === 'Marketing'
    ? counts('Leads by source', 'source') + counts('Leads by segment', 'segment') + counts('Leads by stage', 'stage')
    : box('Sales by customer', by(inv, 'customer', i => totals(i).total))
      + box('Sales by item (before discount and tax)', by(inv.flatMap(i => i.lines).filter(l => l.item), 'item', l => l.qty * l.rate))
      + box('Receivables by customer', by(inv.filter(i => balance(i) > 0), 'customer', balance))
      + (can('expenses') ? box('Expenses by category', by(db.expenses, 'category', e => +e.amount)) : '')) + '</div>';
}

// Items: list on the left, the chosen item on the right
let itemTab = 'Overview';
function itemsPage(id) {
  const all = db.items.slice().sort((a, b) => a.name.localeCompare(b.name));
  const it = db.items.find(x => x.id === id) || all[0];
  const rows = q => all.filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
  const listHtml = q => rows(q).map(x => `<a class="irow ${x.id === it?.id ? 'on' : ''}" href="#/items/${x.id}"><span>${esc(x.name)}</span><b>${x.rate ? money(x.rate) : ''}</b></a>`).join('') || '<p class="mute" style="padding:16px">No items found.</p>';
  const docs = it ? ['quotes','salesorders','invoices'].filter(k => can(k)).flatMap(k => mine(k).filter(o => (o.lines || []).some(l => l.item === it.name)).map(o => ({ k, o, l: o.lines.filter(l => l.item === it.name) }))) : [];
  const qty = d => sum(d.l, l => l.qty);
  const pair = (a, b) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`;
  const tax = +it?.tax || 0;
  const body = !it ? '<p class="mute" style="padding:24px">No items yet.</p>' : {
    Overview: `<div class="sec">${pair('Item type', esc(it.type || 'Goods'))}${pair('HSN code', esc(it.hsn || '—'))}${pair('Unit', esc(it.unit || '—'))}${pair('Tax preference', tax ? 'Taxable' : 'Non-taxable')}
      ${tax ? pair('Intra state tax rate', `GST${tax} (${tax} %)`) + pair('Inter state tax rate', `IGST${tax} (${tax} %)`) : ''}</div>
      <h3>Sales information</h3><div class="sec">${pair('Selling price', money(it.rate))}${pair('Cost price', it.cost ? money(it.cost) : '—')}${pair('Stock on hand', stockOf(it) + ' ' + esc(it.unit || ''))}${pair('Description', esc(it.description || '—'))}</div>`,
    Transactions: ['quotes','salesorders','invoices'].filter(k => can(k)).map(k => { const r = docs.filter(d => d.k === k); return `<h3>${M[k].title}</h3><div class="card scroll">${r.length ? `<table><tr><th>Date</th><th>Number</th><th>Customer</th><th class="num">Qty</th><th class="num">Amount</th></tr>${r.map(d => `<tr><td>${esc(fmt(d.o.date))}</td><td><a href="#/${k}/${d.o.id}">${esc(d.o.number)}</a></td><td>${esc(d.o.customer)}</td><td class="num">${qty(d)}</td><td class="num">${money(totals(d.o).total)}</td></tr>`).join('')}</table>` : '<p class="mute" style="padding:0 16px">None yet.</p>'}</div>`; }).join(''),
    History: docs.length ? `<ul class="timeline">${docs.sort((a, b) => b.o.date.localeCompare(a.o.date)).map(d => `<li><div class="mute">${esc(fmt(d.o.date))}</div><a href="#/${d.k}/${d.o.id}">${M[d.k].one} ${esc(d.o.number)}</a> · ${qty(d)} ${esc(it.unit || '')} for ${esc(d.o.customer)}</li>`).join('')}</ul>` : '<p class="mute">No history yet.</p>'
  }[itemTab];
  $('#main').innerHTML = `<div class="split"><aside class="ilist"><div class="ihead"><b>Active Items</b>${can('items','w') ? '<a class="btn primary" href="#/items/new" aria-label="New item">+</a>' : ''}</div>
    <input id="iq" placeholder="Search items" value="${esc(query)}"><div id="irows">${listHtml(query)}</div></aside>
    <section class="idetail">${it ? `<div class="dhead"><h2>${esc(it.name)}</h2>${can('items','w') ? `<a class="btn" href="#/items/${it.id}/edit" aria-label="Edit item">✎ Edit</a>` : ''}</div>
      <div class="tabs">${['Overview','Transactions','History'].map(t => `<button type="button" class="${t === itemTab ? 'on' : ''}" data-itab="${t}">${t}</button>`).join('')}</div>` : ''}<div class="dbody">${body}</div></section></div>`;
  $('#iq').oninput = e => { query = e.target.value; $('#irows').innerHTML = listHtml(query) };
  $('.idetail').onclick = e => { const t = e.target.closest('[data-itab]'); if (t) { itemTab = t.dataset.itab; itemsPage(id) } };
}

function route() {
  const [, k = 'home', id, sub] = location.hash.split('/');
  const page = can(k) ? k : 'home';
  const title = p => p === 'home' ? 'Dashboard' : p === 'reports' ? 'Reports' : M[p].title;
  $('#side').innerHTML = `<div class="brand"><img src="logo.webp" alt="Ami Care Products">Ami Care CRM</div><button type="button" id="menu" aria-label="Menu" aria-expanded="false">⋮</button><nav>` + NAV.map(([h, ks]) => {
    const a = ks.filter(x => can(x));
    return a.length ? (h ? `<h4>${h}</h4>` : '') + a.map(x => `<a class="${x === ({ payments: 'invoices', creditnotes: 'customers' }[page] || page) ? 'on' : ''}" href="#/${x}">${icon(x)}${title(x)}</a>`).join('') : '';
  }).join('') + '</nav>';
  $('#side').classList.remove('open');
  $('#top').innerHTML = `<span class="co">${esc(org().company)}</span><span class="mute">${cloud ? '' : '<b class="demotag">DEMO: not saved to database</b> '}${esc(user.name)} (${esc(user.role)})</span><button class="btn" id="logout">Log out</button>`;
  $('#logout').onclick = () => { if (cloud) return cloud.logout(); localStorage.removeItem('amicare-demo'); localStorage.removeItem(KEY + '-session'); location.hash = ''; location.reload() };
  if (!(page === 'customers' && id === 'new')) after = null;
  const preset = pending?.k === page && id === 'new' ? pending.r : null;
  pending = null;
  if (page === 'home') home();
  else if (page === 'reports') reports();
  else if (page === 'settings') form('settings', 'org');
  else if (id === 'new' || sub === 'edit') form(page, id, preset);
  else if (page === 'items') itemsPage(id);
  else if (id) view(page, id);
  else list(page);
}
refreshDemo();
let last = '';
addEventListener('hashchange', () => { const p = location.hash.split('/')[1]; if (p !== last) query = ''; last = p; route() });
route();

// clicking anywhere on a row opens that record (buttons and dropdowns keep their own job)
document.addEventListener('click', e => {
  if (e.target.closest('a, button, select, input, textarea, label, dialog') || String(getSelection())) return;
  e.target.closest('#main tr')?.querySelector('a[href^="#/"]')?.click();
});

// Back and Cancel return to the page you came from, not always the module's list
let moves = 0;
addEventListener('hashchange', () => moves++);
document.addEventListener('click', e => {
  const link = e.target.closest('#main a.btn');
  if (!link || !moves || !['Back','Cancel'].includes(link.textContent.trim())) return;
  e.preventDefault();
  history.back();
});

// narrow screens: the menu opens from the three-dots button and closes on any other click
document.addEventListener('click', e => {
  const button = e.target.closest('#menu'), open = !!button && !$('#side').classList.contains('open');
  $('#side').classList.toggle('open', open);
  $('#menu')?.setAttribute('aria-expanded', open);
});
