const KEY = 'amicare-crm-v2';
const cloud = window.CLOUD;
let db = cloud ? cloud.db : JSON.parse(localStorage.getItem(KEY) || 'null') || structuredClone(SEED);
// dispatch locations are just Bhiwandi, Mahim and Sion (older records had a letter after the name)
[...(db.quotes || []), ...(db.samples || [])].forEach(r => { if (r.team) r.team = String(r.team).replace(/\s*\((?:C|R|Acp)\)$/i, '') });
if (cloud && !db.settings.length) db.settings = structuredClone(SEED.settings);
cloud?.ready(db);
const signedIn = () => db.users.find(u => u.id === (cloud ? cloud.userId : localStorage.getItem(KEY + '-session')) && u.status === 'Active');
if (!cloud && !db.users.some(u => u.role === 'Operations')) db.users.push({ id: 'u' + db.users.length, name: 'Omar Khan', role: 'Operations', status: 'Active' });
// ids are fixed so the demo log-in buttons match, including data saved before these roles
if (!cloud) { db.users = db.users.filter(u => !['Sample Team', 'Marketing', 'Order Dispatch', 'Accounts'].includes(u.role)); [['u9', 'Harsh Desai', 'Sample Head'], ['u10', 'Sameer Pawar', 'Sion Dispatch'], ['u11', 'Kiran Patil', 'Bhiwandi Dispatch'], ['u12', 'Nitin Shinde', 'Mahim Dispatch']].forEach(([id, name, role]) => { if (!db.users.some(u => u.role === role)) db.users = [...db.users.filter(u => u.id !== id), { id, name, role, status: 'Active' }] }) }
// demo accounts were renamed to ordinary names: carry saved data over
if (!cloud) { const RN = {"Owner":"Rakesh Shah","Asha Admin":"Asha Patel","Sunil Manager":"Sunil Mehta","Priya Exec":"Priya Sharma","Ravi Exec":"Ravi Verma","Meera Marketing":"Meera Nair","Dev Dispatch":"Dev Joshi","Anil Accounts":"Anil Gupta","Omar Ops":"Omar Khan","Harsh Head":"Harsh Desai","Sion Team":"Sameer Pawar","Bhiwandi Team":"Kiran Patil"}; let js = JSON.stringify(db), ch = false; for (const [a, b] of Object.entries(RN)) { const q = '"' + a + '"'; if (js.includes(q)) { js = js.split(q).join('"' + b + '"'); ch = true } } if (ch) { Object.assign(db, JSON.parse(js)); localStorage.setItem(KEY, JSON.stringify(db)) } }
let user = signedIn() || db.users[0];
// the main roles stay on top of every list of people: Super Admin, then Sales, then Operations
const roleRank = u => u.role === 'Super Admin' ? 0 : /^Sales/.test(u.role) ? 1 : u.role === 'Operations' ? 2 : 3;
const sortPeople = () => db.users.sort((a, b) => roleRank(a) - roleRank(b));
sortPeople();
let query = '', pending = null;
if (!db.demoCredits) { db.creditnotes.push(...SEED.creditnotes.filter(c => c.id.startsWith('cr') && db.invoices.some(i => i.number === c.invoice && i.customer === c.customer) && !db.creditnotes.some(x => x.id === c.id || x.number === c.number))); db.demoCredits = [] }
if (!db.samples) db.samples = structuredClone(SEED.samples || []);
if (db.sampledeliveries?.length) {
  db.sampledeliveries.forEach(d => {
    const s = db.samples.find(x => x.number === d.sample);
    if (s && !s.deliveryStatus) Object.assign(s, { deliveryStatus: d.status || 'Not Dispatched', courier: d.courier || '', tracking: d.tracking || '', followup: d.followup || '', callReason: d.callReason || '', deliveryChecked: !!d.deliveryChecked });
  });
  delete db.sampledeliveries;
}
if (!db.reminders) db.reminders = [];
if (!db.reminderLog) db.reminderLog = [];
if (!db.issues) db.issues = [];
if (!db.sampleinvoices) db.sampleinvoices = [];
// demo browsers swap the old sample products for the company price list, once
if (!cloud && !db.acpItems2) { db.items = SEED.items.map(x => ({ ...x })); db.acpItems2 = [] }
// saved demo documents move from the old sample products to the price list, once
if (!cloud && !db.acpDocs) {
  const NEW = { 'Anion Chip Panty Liner 180mm (20 pads)': 'A7777', 'Bamboo Cotton Napkin Big Box (40 pcs)': 'A888', 'Bamboo Cotton Napkin XL 290mm (10 pads)': 'A88', 'Bamboo Cotton Napkin XXL 320mm (10 pads)': 'A99', 'Cotton Napkin XL 280mm (6 pads)': 'A55', 'Cotton Napkin XXL 320mm (6 pads)': 'A44', 'Anion Chip Napkin Trifold (40 pads)': 'A111' };
  const gross = r => (r.lines || []).reduce((s, l) => s + l.qty * l.rate, 0), before = new Map((db.invoices || []).map(v => [v.number, gross(v)]));
  const swap = l => { const it = SEED.items.find(x => x.name === NEW[l.item]); if (it) { l.item = it.name; if (l.rate != null) l.rate = it.rate } };
  ['quotes', 'invoices', 'challans', 'samples', 'sampleinvoices'].forEach(k => (db[k] || []).forEach(r => (r.lines || []).forEach(swap)));
  (db.leads || []).forEach(l => (l.items || []).forEach(swap));
  // payments keep the same share of their invoice
  (db.payments || []).forEach(p => { const v = (db.invoices || []).find(x => x.number === p.invoice), old = before.get(p.invoice); if (v && old) p.amount = Math.round(p.amount * gross(v) / old * 100) / 100 });
  db.acpDocs = [];
}
if (!db.quotesDraftV1) { db.quotes.forEach(q => { if (q.status === 'Sent') q.status = 'Draft' }); db.quotesDraftV1 = [] }
// add the extra demo leads once to data already saved in this browser
if (!db.moreLeads) { db.leads.unshift(...SEED.leads.filter(l => l.id.startsWith('more') && !db.leads.some(x => x.id === l.id))); db.moreLeads = [] }
db.leads.forEach(l => { delete l.value; if (l.stage === 'Won' && l.id.startsWith('lead')) l.followup = '' });
const NOTIF_KEY = KEY + '-notifs';
let notifReady = false, notifSnap = new Map(), syncReady = false, syncingLeads = false;
db.stockMoves ||= [];
db.purchases ||= [];
db.attendance ||= [];
db.payslips ||= [];
db.faces ||= [];
db.attRequests ||= [];
if (!cloud) seedAttendance();
// set up here because the first page is drawn before the end of this file is reached
var invQuery = '', invTab = 'Stock', invShow = 'All';
var PO_FIELDS = [['number', 'PO number'], ['date', 'PO date', 'date'], ['reference', 'Reference'], ['shipment', 'Shipment preference'], ['vendor', 'Vendor name'], ['vendorAddress', 'Vendor address', 'area'], ['vendorContact', 'Vendor contact'], ['vendorGstin', 'Vendor GSTIN'], ['deliverAddress', 'Delivery address', 'area'], ['deliverContact', 'Delivery contact'], ['deliverGstin', 'Delivery GSTIN']];
// each order step keeps the time it happened: a date that is new or changed at save time gets the clock time
const STEP_DATES = ['sentDate', 'approvedDate', 'accountsDate', 'dispatchedDate', 'deliveredDate'];
const stepsSeen = new Map([...(db.quotes || []), ...(db.invoices || [])].flatMap(q => [[q.id, q.date], ...STEP_DATES.map(f => [q.id + f, q.prod?.[f]])]));
shippedSeen = new Set([...(db.quotes || []), ...(db.samples || [])].filter(isShipped).map(r => r.id));
const stampSteps = () => [...(db.quotes || []), ...(db.invoices || [])].forEach(q => {
  const time = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), today = day(0);
  if (!stepsSeen.has(q.id)) { if (q.date === today) q.createdTime ||= time(); stepsSeen.set(q.id, q.date) }
  STEP_DATES.forEach(f => {
    const v = q.prod?.[f], t = f.replace('Date', 'Time');
    if (v === stepsSeen.get(q.id + f)) return;
    if (v === today) q.prod[t] = time(); else if (q.prod) delete q.prod[t];
    stepsSeen.set(q.id + f, v);
  });
});
const save = () => { stampSteps(); stockSync(); if (typeof syncLeadStages === 'function') syncLeadStages(true); if (cloud) cloud.sync(); else localStorage.setItem(KEY, JSON.stringify(db)); captureNotifs() };
const STAGES = ['New', 'Potential', 'Requirement', 'Sample Sent', 'Sample Approved', 'Sample Dispatched', 'Sample Delivered', 'Quotation Sent', 'Sent for Approval', 'Order Approved', 'Dispatched', 'Delivered', 'Won', 'Rejected'];
const DOC_STAGES = new Set(['Sample Sent', 'Sample Approved', 'Sample Dispatched', 'Sample Delivered', 'Quotation Sent', 'Sent for Approval', 'Order Approved', 'Dispatched', 'Delivered', 'Won']);
const COLOR = {
  'New': ['#1d4ed8','#dbeafe'], 'Potential': ['#0369a1','#cffafe'], 'Requirement': ['#9d174d','#fce7f3'],
  'Sample Sent': ['#6b4226','#ead9c9'], 'Sample Approved': ['#0f766e','#ccfbf1'], 'Sample Dispatched': ['#6d28d9','#ede9fe'], 'Sample Delivered': ['#059669','#d1fae5'],
  'Quotation Sent': ['#a16207','#fef9c3'], 'Sent for Approval': ['#c2410c','#ffedd5'], 'Order Approved': ['#2563eb','#dbeafe'], 'Dispatched': ['#7c3aed','#ede9fe'], 'Delivered': ['#0d9488','#ccfbf1'],
  'Won': ['#15803d','#dcfce7'], 'Rejected': ['#b91c1c','#fee2e2']
};
const CLOSED = ['Won', 'Rejected'];
const MOVED = { 'Contacted': 'Potential', 'Interested': 'Potential', 'Not Connected': 'New', 'In Future': 'Potential', 'Negotiation': 'Quotation Sent', 'Lost': 'Rejected', 'No Requirement': 'Rejected', 'WDS': 'Rejected' };
db.leads.forEach((l, i) => {
  const prev = l.stage;
  l.stage = MOVED[l.stage] || (STAGES.includes(l.stage) ? l.stage : 'New');
  if (l.stage === 'Rejected') {
    l.followup = l.followupTime = l.reminder = '';
    l.rejected ||= { reason: l.reason || 'Closed', by: l.owner || 'Sales', date: l.stageDate || day(-1) };
  }
  if (l.stage === 'Potential' && prev !== 'Potential' && !l.followup) {
    l.followup = day((i % 7) + 1);
    l.reminder ||= l.reason || 'Potential follow-up';
  }
  if (l.stage === 'Quotation Sent' && !l.amount && /^(more|lead|ld)/.test(l.id)) Object.assign(l, { items: [], amount: 5000 + (i % 7) * 2500 });
  if (['Sample Sent','Won'].includes(l.stage) && !l.items && /^(more|lead|ld)/.test(l.id))
    l.items = [{ item: SEED.items[i % 7].name, qty: l.stage === 'Sample Sent' ? 2 : 100 }];
});
db.leads.forEach((l, i) => {
  if (!l.history && /^(more|lead|l\d)/.test(l.id)) {
    l.history = [{ date: day(-80 + (i % 10)), text: `Lead added from ${l.source}`, by: l.owner }];
    const det = l.reason || (l.amount ? 'Quote value: ₹' + Number(l.amount).toLocaleString('en-IN') : (l.items || []).map(x => `${x.item} × ${x.qty}`).join(', '));
    if (l.stage !== 'New') l.history.push({ date: day(-1 - (i % 6)), text: `Stage: ${l.stage}${det ? ' - ' + det : ''}`, by: l.owner });
  } else if (l.history && l.items?.length) {
    const it = l.items.map(x => `${x.item} × ${x.qty}`).join(', ');
    l.history.forEach(h => { if (/^Stage:\s*Sample (Sent|Approved|Dispatched|Delivered)$/.test(h.text)) h.text += ` - ${it}` });
  }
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
const DEFAULT_BANK = 'AMI CARE PRODUCTS\nA/C No - 032005004863\nIFSC - ICIC0000320\nUPI - amicareproducts.ibz@icici\nAccount Type - Current A/c\nBranch - Mahim, Mumbai - 400016';
const org = () => ({ phone: '8779818208 / 7718086678', bank: DEFAULT_BANK, ...db.settings[0] });
const names = k => db[k].map(r => r.name);
const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Lakshadweep','Other'];
const MODES = ['Bank Transfer','Cash','UPI','Cheque'];
const COURIERS = ['Anjani', 'Professional', 'Indian Post', 'Trakon', 'VRL', 'DTDC', 'Maruthi', 'Self Pickup', 'NO LR', 'Porter', 'Acpl', 'Tirupati', 'ST Courier', 'COD'];
const DELIVERY_METHODS = ['Courier','Transport (TOPAY)','Hand Delivery','Customer Pickup', ...COURIERS];
const deliveryList = () => [...new Set([...DELIVERY_METHODS, ...(db.settings[0]?.extraDelivery || []), ...(db.quotes || []).map(x => x.delivery), ...(db.samples || []).map(x => x.delivery)].filter(Boolean))];
const staff = () => db.users.filter(u => /Sales/.test(u.role)).map(u => u.name);

const paint = x => `style="--dot:${COLOR[x]?.[0]}"`;
const itemText = l => l.amount ? 'Quote value: ₹' + Number(l.amount).toLocaleString('en-IN') : (l.items || []).map(x => `${x.item} × ${x.qty}`).join(', ');
const stageDate = l => l.stageDate || (l.history || []).filter(h => /^Stage:/.test(h.text)).at(-1)?.date || '';
const itemsValue = l => sum(l.items || [], x => x.qty * (+db.items.find(i => i.name === x.item)?.rate || 0));
const QUOTE_LEAD_STAGES = new Set(['Quotation Sent', 'Sent for Approval', 'Order Approved', 'Dispatched', 'Delivered', 'Won']);
const stageNote = l => {
  const d = stageDate(l);
  if (QUOTE_LEAD_STAGES.has(l.stage)) { const v = l.stageValue || l.amount || itemsValue(l); return [d && fmt(d), l.stageDoc, v && money(v)].filter(Boolean).join(' · ') }
  if (l.stage === 'Potential' && l.followup) return ['Follow-up ' + fmt(l.followup), l.reason].filter(Boolean).join(' · ');
  const t = l.reason || itemText(l);
  return (t || l.stageDoc) ? [d && fmt(d), l.stageDoc, t].filter(Boolean).join(' · ') : '';
};
function computeLeadAutoStage(lead) {
  const key = String(lead.name || '').trim().toLowerCase();
  if (!key) return null;
  const match = r => String(r.customer || '').trim().toLowerCase() === key;
  const invs = (db.invoices || []).filter(i => match(i) && i.status !== 'Draft' && !i.rejected);
  const pays = (db.payments || []).filter(match);
  const quotes = (db.quotes || []).filter(q => match(q) && !['Declined', 'Cancelled'].includes(q.status));
  const samples = (db.samples || []).filter(s => match(s) && s.status !== 'Cancelled');
  const challans = (db.challans || []).filter(match);
  if (!invs.length && !pays.length && !quotes.length && !samples.length) return null;

  // 1. Won: payment received on an invoice / payment record, or closed quote
  const paidInvs = invs.filter(i => received(i) > 0);
  const closedQuotes = quotes.filter(q => q.status === 'Closed');
  if (paidInvs.length || pays.length || closedQuotes.length) {
    const val = paidInvs.length ? sum(paidInvs, received) : pays.length ? sum(pays, p => +p.amount || 0) : sum(closedQuotes, q => totals(q).total);
    const date = [...paidInvs.map(i => i.date), ...pays.map(p => p.date), ...closedQuotes.map(q => q.prod?.deliveredDate || q.date)].filter(Boolean).sort().at(-1) || day(0);
    return { stage: 'Won', value: val, date, items: [] };
  }

  // 2. Quotation / Order stages (Delivered > Dispatched > Order Approved > Sent for Approval > Quotation Sent)
  const activeQuotes = quotes.filter(q => q.status !== 'Rejected');
  if (activeQuotes.length) {
    const qRank = q => {
      const st = prodStage(q);
      if (st === 'Delivered' || challans.some(c => c.status === 'Delivered')) return 5;
      if (st === 'Dispatched' || challans.some(c => c.status === 'Shipped')) return 4;
      if (st === 'Approved') return 3;
      if (['Sent for Approval', 'With Accounts', 'On Hold'].includes(st)) return 2;
      return 1;
    };
    const best = activeQuotes.slice().sort((a, b) => qRank(b) - qRank(a) || String(b.date || '').localeCompare(String(a.date || '')))[0];
    const rank = qRank(best), pr = best.prod || {};
    const stage = ['Quotation Sent', 'Sent for Approval', 'Order Approved', 'Dispatched', 'Delivered'][rank - 1];
    const date = rank === 5 ? (pr.deliveredDate || best.date) : rank === 4 ? (pr.dispatchedDate || pr.lr?.dispatch || best.date) : rank === 3 ? (pr.approvedDate || best.date) : rank === 2 ? (pr.sentDate || best.date) : best.date;
    return { stage, value: totals(best).total, date: date || day(0), items: [] };
  }

  // 3. Sample stages (Sample Delivered > Sample Dispatched > Sample Approved > Sample Sent)
  if (samples.length) {
    const activeSamples = samples.filter(s => s.status !== 'Rejected'), list = activeSamples.length ? activeSamples : samples;
    const sRank = s => s.status === 'Approved' ? (s.deliveryStatus === 'Delivered' ? 4 : ['Shipped', 'Dispatched'].includes(s.deliveryStatus) ? 3 : 2) : 1;
    const best = list.slice().sort((a, b) => sRank(b) - sRank(a) || String(b.date || '').localeCompare(String(a.date || '')))[0];
    const rank = sRank(best);
    const stage = ['Sample Sent', 'Sample Approved', 'Sample Dispatched', 'Sample Delivered'][rank - 1];
    const date = rank === 4 ? (best.deliveryDate || best.date) : rank === 3 ? (best.dispatchDate || best.date) : rank === 2 ? (best.approved?.date || best.prod?.approvedDate || best.date) : best.date;
    const items = (best.lines || []).filter(l => l.item).map(l => ({ item: l.item, qty: l.qty }));
    return { stage, value: '', date: date || day(0), items, docNo: best.number };
  }
  return null;
}
function syncLeadStages(withLog = true) {
  if (!syncReady || syncingLeads) return;
  syncingLeads = true;
  try {
    (db.leads || []).forEach(l => {
      if (l.rejected && l.stage === 'Rejected') return;
      const next = computeLeadAutoStage(l);
      if (!next) return;
      // a newer requirement stays until something is uploaded after it
      if (l.stage === 'Requirement' && next.date < l.stageDate) return;
      const changed = l.stage !== next.stage;
      Object.assign(l, { stage: next.stage, reason: '', items: next.items || [], amount: '', stageDate: next.date, stageValue: next.value, stageDoc: next.docNo || '' });
      if (CLOSED.includes(next.stage)) l.followup = l.followupTime = l.reminder = '';
      if (changed && withLog && typeof log === 'function') log(l, `Stage: ${next.stage}${stageNote(l) ? ' - ' + stageNote(l) : ''}`);
    });
  } finally { syncingLeads = false }
}
// Quotations, samples, orders, and payments automatically update the lead stage
function leadStage(customer, stage, value, date, items) {
  const l = db.leads.find(x => x.name.toLowerCase() === String(customer).toLowerCase());
  if (!l || ((stage === 'Quotation Sent' || stage === 'Sample Sent') && l.stage === 'Won')) return;
  delete l.rejected;
  Object.assign(l, { stage, reason: '', items: items || [], amount: '', stageDate: date || day(0), stageValue: value });
  if (CLOSED.includes(stage)) l.followup = l.followupTime = l.reminder = '';
  log(l, `Stage: ${stage} - ${stageNote(l)}`);
}
// a lead can get quotes and orders without being a customer: keep its address on a hidden record
function ensureCustomer(name, owner) {
  let c = db.customers.find(x => x.name.toLowerCase() === String(name).toLowerCase());
  if (c) return c;
  const l = db.leads.find(x => x.name.toLowerCase() === String(name).toLowerCase());
  if (!l) return null;
  c = { id: 'c' + Date.now(), created: day(0), prospect: true, name: l.name, phone: l.phone, mobile: l.phone, owner: owner || l.owner, source: l.source, type: l.segment === 'B2C' ? 'Individual' : 'Business', billing: {}, shipping: {}, state: '' };
  db.customers.push(c); save();
  return c;
}
function startStage(lead, to) {
  const doc = to === 'Won' ? 'invoices' : to === 'Sample Sent' ? 'samples' : 'quotes', c = customerNamed(lead.name) || (can(doc, 'w') ? ensureCustomer(lead.name, lead.owner) : null);
  if (!can(doc, 'w')) return alert(to === 'Sample Sent' ? 'You cannot create sample orders.' : to === 'Won' ? 'An invoice is made by Accounts or an Admin. The lead becomes Won once a payment is recorded on it.' : 'You cannot create quotes.');
  if (doc === 'samples') return uploadSampleDialog('', { name: lead.name, phone: lead.phone, owner: lead.owner });
  const mine = db[doc].filter(d => d.customer === c.name);
  const open = doc === 'quotes' ? mine.at(-1) : mine.filter(i => i.status === 'Draft' || balance(i) > 0).at(-1);
  if (open) return location.hash = doc === 'quotes' ? `#/quotes/${open.id}/edit` : `#/invoices/${open.id}`;
  newDoc(doc, c.name, lead.owner);
}

// field: key, label, type, options, required
// demo list of couriers / transport options
const f = (k, l, t = 'text', o, r) => ({ k, l, t, o, r });
const docFields = (...extra) => [f('number','Number','text',0,1), f('date','Date','date',0,1), f('customer','Customer','select',() => mine('customers').map(c => c.name),1), ...extra, f('owner','Salesperson','select',staff)];
const invoiceNos = () => db.invoices.map(i => i.number);
const M = {
  leads: { title: 'Leads', one: 'Lead', cols: ['name','phone','source','segment','owner','stage','notes','actions'], fields: [f('name','Name','text',0,1), f('phone','Phone','text',0,1), f('source','Source','select',['Website','IndiaMART','Instagram','Facebook','Phone','Free Sample','Referral'],1), f('segment','Segment','select',['B2C','Bulk / B2B','NGO / Govt'],1), f('stage','Stage','select',STAGES), f('reason','Stage reason'), f('owner','Assigned to','select',staff,1), f('notes','Notes','area')] },
  items: { title: 'Items', one: 'Item', cols: ['name','unit','hsn','rate','cost','tax','onhand'], fields: [f('name','Name','text',0,1), f('type','Type','select',['Goods','Service']), f('unit','Unit'), f('hsn','HSN code'), f('rate','Selling price','number',0,1), f('cost','Cost price','number'), f('tax','GST %','select',['0','5','12','18','28']), f('stock','Opening stock','number'), f('description','Description','area')] },
  customers: { title: 'Customers', one: 'Customer', cols: ['name','activity','phone','state','owner','receivable','unused'], fields: [f('name','Display name','text',0,1), f('type','Customer type','select',['Business','Individual']), f('phone','Phone'), f('email','Email','email'), f('state','Place of supply','select',STATES,1), f('gstin','GSTIN'), f('owner','Salesperson','select',staff), f('address','Address','area'), f('company','Company name'), f('gstTreatment','GST treatment'), f('pan','PAN'), f('terms','Payment terms'), f('opening','Opening balance')] },
  quotes: { title: 'Quotes', one: 'Quote', doc: 'EST', cols: ['date','number','customer','status','paycheck','total','paystate','received','credited','owner'], fields: docFields(f('status','Status','select',['Draft','Sent','Sent for Approval','With Accounts','On Hold','Approved','Rejected','Dispatched','Delivered','Closed','Accepted','Declined']), f('reference','Reference#'), f('shipment','Expected shipment','date'), f('delivery','Delivery method','select',() => ['', ...deliveryList()]), f('subject','Subject')) },
  invoices: { title: 'Invoices', one: 'Invoice', doc: 'INV', cols: ['date','number','customer','invstate','total','received','credited','balance'], fields: docFields(f('due','Due date','date',0,1), f('status','Status','select',['Draft','Sent']), f('reference','Order number'), f('subject','Subject')) },
  challans: { title: 'Delivery Challans', one: 'Delivery Challan', doc: 'DC', cols: ['date','number','customer','status','courier','tracking'], fields: docFields(f('status','Status','select',['To Pack','Packed','Shipped','Delivered','Returned']), f('courier','Courier','select',() => ['', ...COURIERS]), f('tracking','Tracking number')) },
  samples: { title: 'Sample Orders', one: 'Sample Order', doc: 'SMP', cols: ['date','number','customer','status','team','deliveryStatus','sdone','total','spay','owner'], fields: docFields(f('status','Status','select',['Draft','Pending Approval','With Sample Head','Approved','Rejected','Closed','Cancelled']), f('deliveryStatus','Delivery status','select',['Not Dispatched','To Pack','Packed','Shipped','Delivered','Returned']), f('courier','Courier'), f('tracking','Tracking#'), f('followup','Call reminder date','date'), f('callReason','Reason to call'), f('reference','Reference#'), f('shipment','Expected shipment','date'), f('delivery','Delivery method','select',() => ['', ...deliveryList()]), f('subject','Subject')) },
  reminders: { title: 'Reminders', one: 'Reminder', cols: [], fields: [] },
  approvals: { title: 'Approvals', one: 'Approval', cols: [], fields: [] },
  orderstatus: { title: 'All Orders', one: 'Order', cols: [], fields: [] },
  attendance: { title: 'Clock In & Out', one: 'Record', cols: [], fields: [] },
  production: { title: 'Sales Order', one: 'Order', cols: [], fields: [] },
  issues: { title: 'Issues Raised', one: 'Issue', cols: [], fields: [] },
  payments: { title: 'Payments Received', one: 'Payment', doc: 'PAY', cols: ['date','number','customer','invoice','mode','reference','amount'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('time','Time','time'), f('invoice','Invoice','select',invoiceNos,1), f('amount','Amount','number',0,1), f('mode','Mode','select',MODES), f('reference','Reference'), f('notes','Payment Notes','area')] },
  creditnotes: { title: 'Credit Notes', one: 'Credit Note', doc: 'CN', cols: ['date','number','customer','invoice','amount','reason'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('invoice','Invoice','select',invoiceNos,1), f('amount','Amount','number',0,1), f('reason','Reason','area')] },
  vendors: { title: 'Vendors', one: 'Vendor', cols: ['name','phone','email','gstin'], fields: [f('name','Name','text',0,1), f('phone','Phone'), f('email','Email','email'), f('gstin','GSTIN'), f('address','Address','area')] },
  bills: { title: 'Payment Orders', one: 'Payment Order', doc: 'PO', cols: ['date','number','vendor','due','amount','status'], fields: [f('number','Number','text',0,1), f('date','Date','date',0,1), f('vendor','Vendor / Payee','text',0,1), f('due','Due date','date'), f('amount','Amount','number',0,1), f('status','Status','select',['Unpaid','Paid'])] },
  expenses: { title: 'Expenses', one: 'Expense', cols: ['date','category','vendor','mode','amount','notes'], fields: [f('date','Date','date',0,1), f('category','Category','select',['Raw Material','Packaging','Transport','Marketing','Salary','Rent','Other']), f('vendor','Vendor','select',() => ['', ...names('vendors')]), f('amount','Amount','number',0,1), f('mode','Paid through','select',MODES), f('notes','Notes','area')] },
  users: { title: 'Users & Roles', one: 'User', cols: ['name','role','status'], fields: [f('name','Name','text',0,1), f('role','Role','select',['Super Admin','Sales Executive','Sales Manager','Operations','Admin','Sample Head','Sion Dispatch','Bhiwandi Dispatch','Mahim Dispatch']), f('status','Status','select',['Active','Inactive'])] },
  settings: { title: 'Settings', one: 'Company', cols: [], fields: [f('company','Company name','text',0,1), f('gstin','GSTIN'), f('state','Home state','select',STATES), f('phone','Phone'), f('discountLimit','Sales Executive discount limit %','number'), f('address','Address','area'), f('bank','Bank & UPI details','area')] }
};
const LINED = ['quotes','invoices','challans','samples'];
const DISABLED_MODS = new Set(['quotes','invoices','challans','sampleinvoices','vendors','expenses']);
const NAV = [['', ['home','items','inventory']], ['Sales', ['leads','reminders','customers']], ['Sample', ['samples']], ['Order Status', ['orderstatus','approvals','production','issues']], ['Insights', ['reports']], ['Admin', ['users','settings']], ['', ['attendance']]];

// sales people find Approvals in their Sales section
const navList = () => /^Sales/.test(user.role) ? NAV.map(([h, ks]) => [h, h === 'Sales' ? [...ks, 'approvals'] : ks.filter(k => k !== 'approvals')]) : NAV;

// sidebar icons (24px outline paths)
const ICONS = {
  attendance: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2', 'sec-Team': 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 15c2 .5 4 2 4 5',
  // sidebar headings: a bag, a gift, a parcel list, a rising line, a gear
  'sec-Sales': 'M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2', 'sec-Sample': 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-4 0-5-4-2.5-4S12 7 12 7zm0 0c4 0 5-4 2.5-4S12 7 12 7z',
  'sec-Order Status': 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', 'sec-Insights': 'M4 20h16M5 16l5-6 4 3 6-8M15 5h5v5',
  'sec-Admin': 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  inventory: 'M3 21V8l9-5 9 5v13M7 21v-9h10v9M7 16h10',
  home: 'M3 11l9-8 9 8M5 10v10h14V10', reminders: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  leads: 'M3 4h18l-7 8v7l-4-2v-5z', items: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  customers: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15c2.5.7 4 2.7 4 6', quotes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  salesorders: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01', invoices: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  challans: 'M2 6h11v10H2zM13 9h5l3 4v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z',
  samples: 'M9 3h6M10 3v5l-4.5 9A2 2 0 007.3 20h9.4a2 2 0 001.8-3L14 8V3',
  vendors: 'M4 10v11h16V10M3 10l2-6h14l2 6zM10 21v-6h4v6',
  bills: 'M3 6h18v12H3zM3 10h18M7 15h3', expenses: 'M4 7h15v13H4zM4 7l11-4v4M15 13.5h.01', reports: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  sampleinvoices: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', approvals: 'M9 12l2 2 4-4M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z', orderstatus: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 14l2 2 4-4', production: 'M3 21V9l6 4V9l6 4V5h6v16z', dispatches: 'M2 6h11v10H2zM13 9h5l3 4v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z', completed: 'M4 4h16v16H4zM8 12l3 3 5-6', issues: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  users: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k] || ''}"/></svg>`;

// permissions: w = create/edit, r = view
const everything = Object.fromEntries([...Object.keys(M).filter(k => !DISABLED_MODS.has(k)), 'home', 'reports', 'inventory'].map(k => [k, 'w']));
const grant = (w, r) => Object.fromEntries([...r.split(' ').map(k => [k, 'r']), ...w.split(' ').map(k => [k, 'w'])].filter(([k]) => !DISABLED_MODS.has(k)));
const PERM = {
  'Super Admin': everything,
  'Admin': everything,
  'Sales Manager': grant('leads customers samples reminders', 'home items payments reports production orderstatus'),
  'Sales Executive': grant('leads customers samples reminders', 'home items payments production orderstatus'),
  'Sample Head': grant('issues', 'home items customers samples'),
  'Sion Dispatch': grant('issues production', 'home items customers samples'),
  'Mahim Dispatch': grant('issues production', 'home items customers samples'),
  'Bhiwandi Dispatch': grant('issues production', 'home items customers samples'),
  'Operations': grant('approvals production samples', 'home items customers orderstatus')
};
Object.values(PERM).forEach(p => { if (p.items) p.inventory ||= 'r'; p.issues ||= 'w'; p.attendance ||= 'w'; if (p.production) { p.dispatches = p.completed = p.production; p.approvals ||= p.production } });
const can = (k, mode = 'r') => { if (DISABLED_MODS.has(k)) return false; if (cloud && k === 'users' && mode === 'w') return false; const p = PERM[user.role]?.[k]; return mode === 'r' ? !!p : p === 'w' };
const isExec = () => user.role === 'Sales Executive';
const isOps = () => ['Super Admin','Admin','Operations'].includes(user.role);
const canFixRejected = r => !!r && r.status === 'Rejected' && !r.uploaded && !!r.prod?.rejected && (r.owner === user.name || isAdminRole() || /^Sales/.test(user.role));
const canEditQuote = r => r ? canFixRejected(r) || !r.uploaded && (user.role === 'Operations' ? r.status === 'Sent for Approval' && !r.prod?.approvedBy && !r.prod?.orderNo : can('quotes', 'w') && ['Draft', 'Sent', 'Rejected'].includes(r.status) && !r.prod?.orderNo) : can('quotes', 'w');
const canEditOrder = r => !!r?.prod?.orderNo && !r.uploaded && ['Operations', 'Super Admin', 'Admin'].includes(user.role);
// an uploaded order that is already a sales order: only the office can correct it
const canEditSalesOrder = r => !!r?.uploaded && !!r.prod?.orderNo && ['Operations', 'Super Admin', 'Admin'].includes(user.role);
// sales can change a sample only until it is sent for approval (or if it was sent back)
const salesLocked = r => /^Sales/.test(user.role) && !!r?.status && !['Draft', 'Rejected'].includes(r.status);
const canEditSample = r => r ? (['Sample Head', 'Operations'].includes(user.role) ? r.status === 'With Sample Head' && !r.approved : can('samples', 'w') && !salesLocked(r) && !r.uploaded) : can('samples', 'w');
const hideOwner = () => isExec();
// paid samples are released by Accounts once the money is in
const canApproveSample = () => ['Super Admin', 'Admin'].includes(user.role);
const SAMPLE_TEAMS = ['Sion', 'Bhiwandi', 'Mahim'];
const ORDER_LOCATIONS = ['Bhiwandi', 'Mahim', 'Sion'];
const canShareLR = () => /^Sales/.test(user.role) || ['Super Admin', 'Admin'].includes(user.role);
// a person's name with their role, e.g. Omar Khan (Operations)
const who = n => { const u = (db.users || []).find(x => x.name === n); return u && !String(n).includes('(') ? n + ' (' + u.role + ')' : n };
const myTeam = () => SAMPLE_TEAMS.find(t => user.role === t + ' Dispatch') || '';
const isSampleHead = () => ['Sample Head', 'Operations', 'Super Admin', 'Admin'].includes(user.role);
const canPackSample = () => !!myTeam() || ['Operations', 'Super Admin', 'Admin'].includes(user.role);
const acctSort = (k, arr) => k === 'quotes' && user.role === 'Accounts' ? arr.map((r, i) => [r, i]).sort((a, b) => (payState(a[0]) === 'Not invoiced' ? 0 : 1) - (payState(b[0]) === 'Not invoiced' ? 0 : 1) || a[1] - b[1]).map(x => x[0]) : arr;
function mine(k) {
  if (k === 'customers') return (db.customers || []).filter(r => !r.prospect && (!isExec() || r.owner === user.name));
  if (k === 'quotes' && (user.role === 'Operations' || myTeam())) return (db[k] || []).filter(prodVisible);
  if (k === 'samples' && myTeam()) return (db[k] || []).filter(s => s.status === 'Approved' && (!s.team || s.team === myTeam()));
  if (k === 'samples' && user.role === 'Sample Head') return (db[k] || []).filter(s => s.status !== 'Draft');
  if (!isExec()) return db[k] || [];
  if (['leads','customers','reminders',...LINED].includes(k)) return (db[k] || []).filter(r => r.owner === user.name);
  if (k === 'payments') { const n = mine('invoices').map(i => i.number); return db[k].filter(p => n.includes(p.invoice)) }
  return db[k] || [];
}

function totals(d) {
  if (d.uploaded) return { sub: +d.extAmount || 0, disc: 0, tax: 0, withheld: 0, total: +d.extAmount || 0 };
  const sub = (d.lines || []).reduce((s, l) => s + l.qty * l.rate, 0);
  const factor = d.discountType === 'amt' ? (sub > 0 ? 1 - Math.min(+d.discount || 0, sub) / sub : 1) : 1 - (+d.discount || 0) / 100;
  const tax = (d.lines || []).reduce((s, l) => s + l.qty * l.rate * factor * l.tax / 100, 0);
  const withheld = round(sub * factor * (+d.taxRate || 0) / 100);
  return { sub, disc: sub - sub * factor, tax, withheld, total: round(sub * factor + tax + (d.taxType === 'TCS' ? withheld : -withheld) + (+d.adjustment || 0)) };
}
const extraRows = (d, t) => [...(t.withheld ? [[d.taxType, d.taxType === 'TCS' ? t.withheld : -t.withheld]] : []), ...(+d.adjustment ? [[d.adjustmentLabel || 'Adjustment', +d.adjustment]] : [])];
const stockOf = i => (db.stockMoves || []).some(m => m.item === i.name) ? sum(db.stockMoves.filter(m => m.item === i.name), m => m.qty) : (+i.stock || 0) - db.challans.filter(c => ['Shipped','Delivered'].includes(c.status)).flatMap(c => c.lines).filter(l => l.item === i.name).reduce((s, l) => s + +l.qty, 0);
const sum = (a, fn) => a.reduce((s, r) => s + (+fn(r) || 0), 0);
const settled = i => sum([...db.payments, ...db.creditnotes].filter(p => p.invoice === i.number), p => p.amount);
const balance = i => Math.max(0, round(totals(i).total - settled(i)));
const received = i => sum(db.payments.filter(p => p.invoice === i.number), p => p.amount);
const credited = i => sum(db.creditnotes.filter(c => c.invoice === i.number), c => c.amount);
// an invoice belongs to a quote or sample when it was converted from it, or quotes its number
const invoicesOf = o => db.invoices.filter(i => i.customer === o.customer && (i.quote === o.number || i.salesorder === o.number || i.sample === o.number || i.reference === o.number));
function payState(o) {
  const si = /^SMP/.test(o.number || '') && sampleInvoiceOf(o);
  if (si) return si.payStatus || 'Invoiced';
  const all = invoicesOf(o), a = all.filter(i => i.status !== 'Draft');
  if (!a.length) return all.length ? 'Invoice drafted' : 'Not invoiced';
  if (a.every(i => balance(i) <= 0)) return a.some(i => i.payStatus === 'Overpaid' || settled(i) - totals(i).total > 0.005) ? 'Overpaid' : 'Paid';
  if (a.some(i => i.rejected && balance(i) > 0)) return 'Rejected';
  if (a.some(i => balance(i) > 0 && i.due && day(0) > i.due)) return 'Overdue';
  return a.some(i => received(i) > 0) ? 'Partly paid' : 'Invoiced, unpaid';
}
// money a customer paid beyond what they owed: on invoices, and on orders and samples that have no invoice
const unused = c => round(sum(db.invoices.filter(i => i.customer === c.name && i.status !== 'Draft'), i => Math.max(0, settled(i) - totals(i).total))
  + sum([...(db.quotes || []), ...(db.samples || [])].filter(r => r.customer === c.name && !['Draft', 'Declined', 'Rejected', 'Cancelled'].includes(r.status || 'Draft') && r.sampleType !== 'Free' && !invoicesOf(r).some(i => i.status !== 'Draft')), r => Math.max(0, (+r.prod?.orderInfo?.amount || 0) - totals(r).total)));
const PAYSTATUS = ['Paid', 'Overpaid', 'Unpaid', 'Partial', 'Outstanding'];
function invState(i) {
  if (i.status === 'Draft') return 'Draft';
  if (i.payStatus) return i.payStatus;
  if (settled(i) - totals(i).total > 0.005) return 'Overpaid';
  if (balance(i) <= 0) return 'Paid';
  if (i.rejected) return 'Rejected';
  const late = Math.round((new Date(day(0)) - new Date(i.due)) / 864e5);
  return late > 0 ? `Overdue by ${late} day${late > 1 ? 's' : ''}` : received(i) > 0 ? 'Partly paid' : 'Sent';
}
const tagCls = s => `${/^(Unpaid|Rejected)$/.test(s) ? 'red' : s === 'Overpaid' ? 'over' : /^(Paid|Won|Accepted|Delivered|Active|Confirmed|Approved)$/.test(s) ? 'good' : /Overdue|Unpaid|Declined|Returned|Inactive|Cancelled/.test(s) ? 'bad' : 'mid'}`;
const redTag = s => `<span class="tag" style="background:#c62828;color:#fff">${esc(s)}</span>`;
const isActorRed = s => (s === 'With Sample Head' && ['Sample Head', 'Operations'].includes(user.role)) || ((s === 'With Accounts' || s === 'Pending Approval') && user.role === 'Accounts');
const tag = s => COLOR[s] ? `<span class="tag pill" ${paint(s)}>${esc(s)}</span>` : isActorRed(s) ? redTag(s) : `<span class="tag ${/^Pending|Hold/i.test(s) ? 'wait' : s === 'Shipped' ? 'good' : tagCls(s)}">${esc(s)}</span>`;
const rejNote = i => i?.rejected ? `<div class="mute why">${esc(i.rejected.reason)} · ${esc(who(i.rejected.by))}, ${esc(fmt(i.rejected.date))}</div>` : '';
const LABEL = { paycheck: 'Payment', team: 'Dispatch team', total: 'Amount', balance: 'Balance', invstate: 'Status', deliveryStatus: 'Delivery', receivable: 'Receivables', unused: 'Unused Credits', received: 'Received', paystate: 'Invoice', spay: 'Payment', sdone: 'Sample Delivered', credited: 'Credits', onhand: 'Stock on hand' };
const isNum = c => ['amount','value','rate','cost','total','balance','received','credited','receivable','unused'].includes(c);
function phoneHtml(raw) {
  const txt = String(raw ?? '').trim();
  if (!txt) return '—';
  const tel = txt.replace(/[^\d+]/g, '');
  const d = txt.replace(/\D/g, '');
  const wa = d.length === 10 ? '91' + d : d.length === 11 && d.startsWith('0') ? '91' + d.slice(1) : d;
  if (!tel) return esc(txt);
  const callIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>';
  const waIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="wa-bg" d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2z"/><path class="wa-fg" d="M16.6 14.2c-.3-.1-1.6-.8-1.8-.9s-.4-.1-.6.1-.7.9-.8 1-.3.2-.6.1a7.4 7.4 0 01-2.2-1.4 8.3 8.3 0 01-1.5-1.9c-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.3 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3z"/></svg>';
  return `<span class="phwrap"><span class="phnum">${esc(txt)}</span><a class="phbtn ph-call" href="tel:${esc(tel)}" title="Call ${esc(txt)}" aria-label="Call ${esc(txt)}">${callIcon}</a>${wa ? `<a class="phbtn ph-wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer" title="WhatsApp ${esc(txt)}" aria-label="WhatsApp ${esc(txt)}">${waIcon}</a>` : ''}</span>`;
}
function cell(k, c, r) {
  if (c === 'activity') { const a = custActivity(r); return `<span class="tag ${a.inactive ? 'red' : 'good'}">${a.inactive ? 'Inactive' : 'Active'}</span><div class="mute">${a.last ? 'Last: ' + esc(fmt(a.last)) : 'No transaction yet'}</div>` }
  if (c === 'total') return money(totals(r).total);
  if (c === 'balance') return money(balance(r));
  if (c === 'team' && r.status === 'With Sample Head' && r.prod?.noQty?.length) return r.prod.noQty.map(n => (['Sample Head', 'Operations'].includes(user.role) || myTeam() ? redTag : tag)('Not with ' + locName(n.team))).join(' ');
  if (c === 'team') return r.team ? tag(locName(r.team)) : r.status === 'With Sample Head' ? tag('With Sample Head') : '<span class="mute">—</span>';
  if (c === 'received') return money(k === 'quotes' || k === 'samples' ? sum(invoicesOf(r), received) : received(r));
  if (c === 'paystate' && k === 'quotes' && ['Draft', 'Sent', 'Declined'].includes(r.status)) return '';
  if (c === 'paystate') { const st = payState(r), inv = invoicesOf(r), due = sum(inv.filter(i => i.status !== 'Draft'), balance);
    const nums = inv.map(i => `<a href="#/invoices/${i.id}" style="text-decoration:underline">${esc(i.number)}</a>`).join(', '), dueTxt = due > 0 && st !== 'Invoice drafted' ? ' · ' + esc(money(due)) + ' due' : '';
    const sub = !inv.length ? '' : st === 'Rejected' ? 'Payment pending · ' + nums : st === 'Paid' ? nums : nums + dueTxt;
    return (inv.length ? `<a href="#/invoices/${inv[0].id}">${payStat(st)}</a>` : payStat(st)) + (sub ? `<div class="mute why">${sub}</div>` : '') }
  if (c === 'credited') return money(k === 'quotes' || k === 'samples' ? sum(invoicesOf(r), credited) : credited(r));
  if (c === 'spay') {
    if (r.sampleType === 'Free') return '<span class="mute">Free sample</span>';
    const p = livePay(r), waiting = (r.prod?.payReqs || []).some(q => q.status === 'pending');
    return `<span class="payline">${payDot(p)} ${esc(p)}</span>${waiting ? '<div><span class="tag wait">Waiting for approval</span></div>' : canRecordPay(r) ? `<div><button type="button" class="rowBtn" data-addpay="${r.id}">+ Add payment</button></div>` : ''}`;
  }
  if (c === 'deliveryStatus') return tag(r.deliveryStatus || 'Not Dispatched');
  if (c === 'sdone') {
    if (r.deliveryStatus === 'Delivered') return `<span class="tag good">✓ Delivered</span>${r.deliveryDate ? `<div class="mute">${esc(fmt(r.deliveryDate))}</div>` : ''}`;
    return r.deliveryStatus === 'Shipped' && (isSampleHead() || r.owner === user.name) ? `<button type="button" class="rowBtn" data-sdelivered="${r.id}">Mark as delivered</button>` : '<span class="mute">—</span>';
  }
  if (c === 'invstate') {
    if (r.status !== 'Draft' && can('invoices', 'w')) {
      const auto = invState({ ...r, payStatus: '' });
      const opts = PAYSTATUS.filter(x => x !== auto);
      return `<span class="payline"><span class="paydot ${PAYCLS(invState(r))}"></span><select class="tag paystat plain" data-paystat="${r.id}"><option value="">${esc(auto)}</option>${opts.map(x => `<option ${r.payStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select></span>` + (invState(r) === 'Rejected' ? rejNote(r) : '');
    }
    return payStat(invState(r)) + (invState(r) === 'Rejected' ? rejNote(r) : '');
  }
  if (c === 'receivable') return money((+r.opening || 0) + sum(db.invoices.filter(i => i.customer === r.name && i.status !== 'Draft'), balance));
  if (c === 'unused') return money(unused(r));
  if (c === 'onhand') return `${stockOf(r)} ${esc(r.unit)}`;
  if (c === 'phone') return phoneHtml(r.phone || r.mobile || r.work);
  if (k === 'payments' && c === 'date') return `<a href="#/payments/${r.id}">${esc(fmt(r.date))}${r.time ? ` <span class="mute">${esc(fmtTime(r.time))}</span>` : ''}</a>`;
  if (k === 'payments' && c === 'reference') return `${esc(r.reference || '—')}${r.notes ? `<div class="mute why">${esc(r.notes)}</div>` : ''}${payShots(r.shot).map(s => ` <img src="${esc(s)}" data-full="1" alt="Payment screenshot" style="height:20px;vertical-align:middle;border-radius:4px;margin-left:4px;cursor:zoom-in">`).join('')}`;
  if (isNum(c)) return money(r[c]);
  if (c === 'paycheck') return quotePay(r);
  if (c === 'status' && k === 'quotes') return quoteStage(r);
  if (c === 'status' || c === 'stage') return tag(r[c]);
  if (c === M[k].cols[0] || c === 'number') return `<a href="#/${k}/${r.id}">${c === 'number' ? rejDot(k, r) : ''}${esc(fmt(r[c]) || '—')}</a>`;
  return esc(fmt(r[c]));
}

let custFilters = {};
const leadOf = c => db.leads.find(l => l.name.toLowerCase() === c.name.toLowerCase());
const custValue = (c, key) => key === 'owner' ? c.owner : leadOf(c)?.[key];
const custMatch = c => FILTERS.every(([key]) => !custFilters[key] || custValue(c, key) === custFilters[key]);
const custBar = () => `<div class="filters" id="fl">${FILTERS.filter(([k]) => !(hideOwner() && k === 'owner')).map(([key, label]) => {
  const options = key === 'stage' ? STAGES : [...new Set(mine('customers').map(c => custValue(c, key)).filter(Boolean))].sort();
  return `<select data-f="${key}"><option value="">${label}: All</option>${options.map(o => `<option ${custFilters[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
}).join('')}<button id="clear">Clear</button><span id="count" class="mute"></span></div><div class="chips" id="chips"></div>`;
const tabFilters = {}, tabRedraw = {};
let openTabFlt = '';
function tabFilterSpecs(k) {
  const hasOpenIss = r => (db.issues || []).some(i => i.soId === r.id && i.status !== 'Completed') ? 'Open issues' : 'No open issues';
  const own = hideOwner() ? [] : [['owner', 'Salesperson', r => r.owner]];
  const det = ['details', 'Details', r => needsDetails(r) ? 'Details pending' : 'Details complete'];
  const pht = ['photos', 'Photos', r => { const ph = r.prod?.photos || {}; return ph.lr?.length ? 'LR added' : ph.transport?.length ? 'At Transport' : ph.bundle?.length ? 'Bundle added' : ph.ready?.length ? 'Ready Qty only' : 'No photos yet' }];
  return ({
    approvals: [['status', 'Status', r => r.status === 'With Accounts' && !opsApproved(r) ? 'Pending Review' : r.status === 'Sent for Approval' ? 'Pending Review' : r.status === 'Confirmed' ? 'Approved' : (r.status || 'Sent for Approval')], ['pay', 'Payment', r => livePay(r)], ['location', 'Dispatch Location', r => locName(r.team) || 'Unassigned'], ...own, ['customer', 'Customer', r => r.customer]],
    orderstatus: [['status', 'Status', r => prodStage(r)], ['pay', 'Payment', r => livePay(r)], ['location', 'Dispatch Location', r => locName(r.team)], ['courier', 'Courier', r => r.prod?.lr?.courier || 'Not entered'], ...own, ['customer', 'Customer', r => r.customer]],
    production: [['pay', 'Payment', r => livePay(r)], ['status', 'Status', r => prodStage(r)], ['location', 'Dispatch Location', r => locName(r.team)], det, ['issues', 'Issues', hasOpenIss], ...own, ['customer', 'Customer', r => r.customer]],
    dispatches: [['courier', 'Courier', r => r.prod?.lr?.courier || 'Not entered'], ['dispatchedBy', 'Dispatched by', r => r.prod?.dispatchedBy], ['pay', 'Payment', r => livePay(r)], det, ['issues', 'Issues', hasOpenIss], ['customer', 'Customer', r => r.customer]],
    completed: [['status', 'Status', r => prodStage(r)], ['pay', 'Payment', r => livePay(r)], ['courier', 'Courier', r => r.prod?.lr?.courier], ['location', 'Dispatch Location', r => locName(r.team)], ['issues', 'Issues', hasOpenIss], ...own],
    quotes: [['status', 'Status', r => r.status || 'Draft'], ['pay', 'Payment', r => livePay(r)], ['invoice', 'Invoice', r => payState(r)], ['delivery', 'Delivery Method', r => r.delivery], ['location', 'Dispatch Location', r => locName(r.team)], ...own, ['customer', 'Customer', r => r.customer]],
    samples: [['status', 'Status', r => r.status || 'Draft'], ['sampleType', 'Sample Type', r => r.sampleType || 'Paid'], ['pay', 'Payment', r => r.sampleType === 'Free' ? 'Free sample' : (r.prod?.orderInfo?.pay || 'Not paid')], ['team', 'Dispatch Team', r => locName(r.team) || (r.status === 'With Sample Head' ? 'With Sample Head' : 'Unassigned')], ['deliveryStatus', 'Delivery', r => r.deliveryStatus || 'Not Dispatched'], ['delivery', 'Delivery Method', r => r.delivery], ...own],
    invoices: [['invstate', 'Payment Status', r => invState(r)], ['status', 'Draft / Sent', r => r.status || 'Draft'], ['payTerms', 'Payment Terms', r => r.payTerms], ...own, ['customer', 'Customer', r => r.customer]],
    challans: [['status', 'Status', r => r.status || 'To Pack'], ['courier', 'Courier', r => r.courier], ...own, ['customer', 'Customer', r => r.customer]],
    sampleinvoices: [['pay', 'Payment', r => r.payStatus || 'Not paid'], ['customer', 'Customer', r => r.customer], ...own],
    leads: [['stage', 'Stage', l => l.stage], ['source', 'Source', l => l.source], ['segment', 'Segment', l => l.segment], ...own],
    customers: [['type', 'Customer Type', c => c.type], ['state', 'State', c => c.state], ['stage', 'Lead Stage', c => custValue(c, 'stage')], ['source', 'Source', c => custValue(c, 'source')], ['segment', 'Segment', c => custValue(c, 'segment')], ...own],
    items: [['type', 'Type', x => x.type || 'Goods'], ['stock', 'Stock', x => stockOf(x) <= 0 ? 'Out of stock' : stockOf(x) <= 10 ? 'Low stock' : 'In stock']],
    vendors: [['state', 'State', x => x.state]],
    bills: [['status', 'Status', x => x.status === 'Paid' ? 'Paid' : x.due && day(0) > x.due ? 'Overdue' : 'Unpaid'], ['vendor', 'Vendor', x => x.vendor]],
    expenses: [['category', 'Category', x => x.category], ['mode', 'Mode', x => x.mode], ['vendor', 'Vendor', x => x.vendor]],
    issues: [['status', 'Status', i => i.status === 'Completed' ? 'Completed' : 'Ongoing'], ['area', 'Area', i => issueMeta(i).area || 'Unknown'], ['courier', 'Courier', i => issueMeta(i).courier || 'Unknown'], ['by', 'Raised by', i => who(i.by)]],
    reminders: [['cat', 'Category', r => r.cat], ['when', 'Date', r => r.date < day(0) ? 'Overdue' : r.date === day(0) ? 'Today' : 'Upcoming'], ['customer', 'Customer', r => r.title]]
  })[k] || [];
}
const tabFltStore = k => k === 'leads' ? filters : k === 'customers' ? custFilters : (tabFilters[k] ||= {});
const applyTabFilter = (k, rows) => {
  const st = tabFltStore(k), specs = tabFilterSpecs(k);
  return rows.filter(r => specs.every(([fk, , fn]) => !st[fk] || String(fn(r) || '') === st[fk]));
};
function filterBtnInner(k, rows) {
  const st = tabFltStore(k), specs = tabFilterSpecs(k), cnt = specs.filter(([fk]) => st[fk]).length;
  const fields = specs.map(([fk, label, fn]) => {
    const opts = [...new Set([...(fk === 'location' ? ORDER_LOCATIONS.map(locName) : []), ...rows.map(fn), st[fk]].filter(v => v !== undefined && v !== null && v !== '').map(String))].sort();
    return opts.length ? `<select data-tfsel="${esc(fk)}" aria-label="${esc(label)}" class="${st[fk] ? 'active' : ''}"><option value="">${esc(label)}: All</option>${opts.map(o => `<option ${st[fk] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : '';
  }).filter(Boolean).join('');
  return fields ? fields + `<button type="button" data-fltclr="${esc(k)}">Clear</button>` : '';
}
// leads and customers already have their own bar
const filterBtnHtml = (k, rows, compact) => ['leads', 'customers'].includes(k) ? '' : `<div class="tabFlt fltBar${compact ? ' compact' : ''}" data-tflt="${esc(k)}">${filterBtnInner(k, rows)}</div>`;
function filterChipsHtml() { return '' }
function syncTabFltUi(k, rows, compact) {
  const d = document.querySelector(`.tabFlt[data-tflt="${k}"]`), chips = document.querySelector(`[data-tchips="${k}"]`);
  if (d) d.innerHTML = filterBtnInner(k, rows);
  if (chips) chips.innerHTML = filterChipsHtml(k);
}
document.addEventListener('click', e => {
  document.querySelectorAll('.tabFlt[open]').forEach(d => { if (!d.contains(e.target)) { d.open = false; if (openTabFlt === d.dataset.tflt) openTabFlt = '' } });
  const x = e.target.closest('[data-fltx]');
  if (x) { const d = x.closest('.tabFlt'); if (d) { d.open = false; openTabFlt = '' } return }
  const clr = e.target.closest('[data-fltclr]');
  if (clr) {
    const k = clr.dataset.fltclr, st = tabFltStore(k);
    Object.keys(st).forEach(fk => delete st[fk]);
    openTabFlt = clr.closest('.tabFlt')?.open ? k : '';
    tabRedraw[k]?.(); return;
  }
  const un = e.target.closest('[data-fltun]');
  if (un) { const [k, fk] = un.dataset.fltun.split(':'); delete tabFltStore(k)[fk]; openTabFlt = ''; tabRedraw[k]?.(); return }
}, true);
document.addEventListener('change', e => {
  const sel = e.target.closest('[data-tfsel]'); if (!sel) return;
  const d = sel.closest('.tabFlt'), k = d?.dataset.tflt; if (!k) return;
  const st = tabFltStore(k);
  if (sel.value) st[sel.dataset.tfsel] = sel.value; else delete st[sel.dataset.tfsel];
  openTabFlt = k;
  tabRedraw[k]?.();
});
const colPick = {}; // per table: column -> chosen values for the header dropdowns
const HEAD_FILTER = ['paycheck', 'status', 'invstate', 'paystate', 'deliveryStatus'];
const cellText = (k, c, r) => { if (c === 'paystate') return String(payState(r) || '').replace(/^Overdue.*/, 'Overdue'); const t = document.createElement('div'); t.innerHTML = cell(k, c, r); const sel = t.querySelector('select'); return (sel ? sel.selectedOptions[0]?.text : (t.querySelector('.tag')?.textContent ?? t.textContent)).replace(/\s+/g, ' ').trim().replace(/^Overdue.*/, 'Overdue') };
function headMenu(k, c, btn, label, draw) {
  document.querySelector('.thMenu')?.remove();
  const all = [...new Set(mine(k).map(r => cellText(k, c, r)).filter(Boolean))].sort(), pick = (colPick[k] ||= {})[c] ||= new Set();
  const d = document.createElement('div'); d.className = 'thMenu';
  const cnt = v => mine(k).filter(r => cellText(k, c, r) === v).length;
  d.innerHTML = '<div class="thHead"><span>Filter by ' + esc(label.toLowerCase()) + '</span><button type="button" class="thClear">Clear</button></div><div class="thList">' + all.map(v => '<label><input type="checkbox" value="' + esc(v) + '" ' + (pick.has(v) ? 'checked' : '') + '><span class="thName">' + esc(v) + '</span><span class="thCount">' + cnt(v) + '</span></label>').join('') + '</div>';
  const b = btn.getBoundingClientRect(); d.style.top = (b.bottom + window.scrollY + 4) + 'px'; d.style.left = Math.max(8, Math.min(b.left + window.scrollX, window.innerWidth - 220)) + 'px';
  d.onchange = e => { e.target.checked ? pick.add(e.target.value) : pick.delete(e.target.value); draw() };
  d.querySelector('.thClear').onclick = () => { pick.clear(); d.querySelectorAll('input').forEach(i => i.checked = false); draw() };
  document.body.append(d);
  setTimeout(() => document.addEventListener('click', function off(ev) { if (!d.contains(ev.target)) { d.remove(); document.removeEventListener('click', off) } }), 0);
}
var smpPick = '';
// report cards above Sample Orders; press one to see only those
function smpGroups() {
  return {
    'TOTAL': [() => true, '#64748b', 'inherit'],
    'PENDING APPROVAL': [r => r.status === 'Pending Approval', '#d97706', '#d97706'],
    'WITH SAMPLE HEAD': [r => r.status === 'With Sample Head', '#7c3aed', '#7c3aed'],
    'APPROVED': [r => r.status === 'Approved' && !['Shipped', 'Delivered'].includes(r.deliveryStatus), '#16a34a', '#16a34a'],
    'SHIPPED': [r => r.deliveryStatus === 'Shipped', '#2563eb', '#2563eb'],
    'DELIVERED': [r => r.deliveryStatus === 'Delivered', '#0f766e', '#0f766e'],
    'REJECTED': [r => r.status === 'Rejected', '#dc2626', '#dc2626']
  };
}
function list(k) {
  document.querySelector('.thMenu')?.remove();
  if (k === 'leads') return leadList();
  const m = M[k], store = 'amicare-cols-' + k;
  const C = {};
  [...m.cols, ...m.fields.filter(x => x.t !== 'area' && x.k !== 'lines').map(x => x.k), ...(k === 'customers' ? ['email', 'receivable', 'unused'] : [])].forEach(c => { if (!C[c]) C[c] = { label: (k === 'invoices' && c === 'status') ? 'Draft / Sent' : LABEL[c] || m.fields.find(x => x.k === c)?.l || c, num: isNum(c), locked: c === m.cols[0] } });
  if (hideOwner()) delete C.owner;
  if (k === 'quotes') C.paycheck.locked = true;
  if (k === 'samples') C.spay.locked = C.sdone.locked = true;
  if (k === 'customers') { C.activity = { label: 'Activity', locked: true } }
  const shown = () => colKeys(store, m.cols.filter(c => C[c]), C);
  $('#main').innerHTML = `<div class="head"><div class="headTitle"><h1>${m.title}</h1>${filterBtnHtml(k, mine(k))}</div>${m.cols.length ? colsButton() : ''}<input id="q" placeholder="Search ${m.title.toLowerCase()}" value="${esc(query)}">
    ${k === 'samples' ? (canUploadQuote() ? '<button type="button" class="btn primary" data-ups="">↑ Upload Sample</button>' : '') : can(k,'w') && k !== 'users' ? `<a class="btn primary" href="#/${k}/new">+ New</a>` : ''}${k === 'users' && isAdminRole() ? '<button type="button" class="btn primary" data-adduser>+ Add employee</button>' : ''}</div><div class="fltChips" data-tchips="${k}">${filterChipsHtml(k)}</div>${k === 'customers' ? activityTabs() + custBar() : ''}${k === 'quotes' ? '<div class="qSum" id="qSum"></div>' : ''}${k === 'samples' ? sampleDraftsHtml() + '<div class="qSum apvSum" id="smpSum"></div>' : ''}<div class="card scroll" id="tbl"></div>`;
  const draw = () => {
    const baseRows = mine(k);
    const hp = Object.entries(colPick[k] || {}).filter(([c, v]) => v.size && shown().includes(c));
    let rows = applyTabFilter(k, baseRows).filter(r => (k !== 'customers' || custMatch(r) && (!actPick || custActivity(r).inactive === (actPick === 'Inactive'))) && JSON.stringify(r).toLowerCase().includes(query.toLowerCase()) && hp.every(([c, v]) => v.has(cellText(k, c, r)))).slice().reverse();
    rows.splice(0, rows.length, ...acctSort(k, rows));
    if (k === 'users') rows.sort((a, b) => roleRank(a) - roleRank(b));
    syncTabFltUi(k, baseRows);
    if (k === 'samples') {
      const bar = document.querySelector('.tabFlt[data-tflt="samples"]');
      if (bar && $('#smpSum').nextElementSibling !== bar) $('#smpSum').after(bar);
      $('#smpSum').innerHTML = Object.entries(smpGroups()).map(([label, [fn, c, nc]]) => `<button type="button" class="qCard aCard${(smpPick || 'TOTAL') === label ? ' on' : ''}" style="--c:${c};--ac:${nc}" data-spick="${label}"><span>${label}</span><b>${rows.filter(fn).length}</b></button>`).join('');
      $('#smpSum').onclick = e => { const b = e.target.closest('[data-spick]'); if (!b) return; smpPick = b.dataset.spick === smpPick || b.dataset.spick === 'TOTAL' ? '' : b.dataset.spick; draw() };
      if (smpPick) rows = rows.filter(smpGroups()[smpPick][0]);
    }
    if (k === 'quotes') { $('#qSum').innerHTML = quoteSummary(rows); if (qPick) rows = rows.filter(r => qGroups()[qPick][0](r.status || 'Draft')) }
    if (k === 'customers') syncFilters(custFilters, rows.length, baseRows.length, 'customers'); else footer(rows.length, baseRows.length, m.title.toLowerCase());
    $('#tbl').innerHTML = rows.length ? `<table><tr>${shown().map(c => `<th class="${isNum(c) ? 'num' : ''}">${esc(C[c].label)}${HEAD_FILTER.includes(c) ? ` <button type="button" class="thf ${colPick[k]?.[c]?.size ? 'on' : ''}" data-thf="${c}" aria-label="Filter ${esc(C[c].label)}">▾</button>` : ''}</th>`).join('')}</tr>
      ${rows.map(r => `<tr>${shown().map((c, ci) => `<td class="${isNum(c) ? 'num' : ''}">${ci === 0 && rowWaitsForMe(k, r) ? '<span class="newDot" title="Waiting for you"></span>' : ''}${cell(k, c, r)}</td>`).join('')}</tr>`).join('')}</table>` : '<p style="padding:0 16px" class="mute">No records found.</p>';
  };
  tabRedraw[k] = draw;
  if (k === 'quotes') $('#qSum').onclick = e => { const b = e.target.closest('[data-qpick]'); if (!b) return; qPick = b.dataset.qpick === qPick || b.dataset.qpick === 'Total quotes' ? '' : b.dataset.qpick; draw() };
  $('#tbl').onclick = e => { const b = e.target.closest('[data-thf]'); if (b) { e.stopPropagation(); headMenu(k, b.dataset.thf, b, C[b.dataset.thf].label, draw) } };
  $('#q').oninput = e => { query = e.target.value; draw() };
  if ($('#colsbtn')) $('#colsbtn').onclick = () => columnsDialog(store, C, m.cols.filter(c => C[c]), draw);
  if (k === 'customers') {
    wireFilters(custFilters, draw);
    $('#actTabs').onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; actPick = b.dataset.act; $('#actTabs').innerHTML = activityTabsInner(); draw() };
  }
  draw();
}

let filters = {}, sort = { c: '', dir: 1 };
const FILTERS = [['owner','Salesperson'], ['stage','Stage'], ['source','Source'], ['segment','Segment']];
const nice = fmt;
// removable chips for the filters that are switched on, plus a count and highlighted dropdowns
const chipsHtml = obj => {
  const on = FILTERS.filter(([k]) => obj[k]);
  return on.length ? `<span class="mute">Filtered by</span>${on.map(([k, l]) => `<span class="chip">${l}: <b>${esc(obj[k])}</b><button type="button" data-unfilter="${k}" aria-label="Remove ${l} filter">×</button></span>`).join('')}<button type="button" class="link" data-clearall>Clear all</button>` : '';
};
function footer(shown, total, noun) {
  let f = $('#foot'); if (!f) { f = document.createElement('div'); f.id = 'foot'; $('#tbl').after(f) }
  f.textContent = shown === total ? `Showing all ${total} ${noun}` : `Showing ${shown} of ${total} ${noun}`;
}
function syncFilters(obj, shown, total, noun) {
  $('#fl').querySelectorAll('select').forEach(s => { s.value = obj[s.dataset.f] || ''; s.classList.toggle('active', !!obj[s.dataset.f]) });
  $('#chips').innerHTML = chipsHtml(obj);
  footer(shown, total, noun);
  $('#count').textContent = FILTERS.some(([k]) => obj[k]) || query ? `${shown} of ${total} ${noun}` : `${total} ${noun}`;
}
const wireFilters = (obj, draw) => {
  $('#fl').onchange = e => { if (e.target.dataset.f) { obj[e.target.dataset.f] = e.target.value; draw() } };
  $('#clear').onclick = () => { Object.keys(obj).forEach(k => delete obj[k]); draw() };
  $('#chips').onclick = e => {
    const one = e.target.closest('[data-unfilter]');
    if (one) { delete obj[one.dataset.unfilter]; draw() }
    if (e.target.closest('[data-clearall]')) { Object.keys(obj).forEach(k => delete obj[k]); draw() }
  };
};
const LEAD_DEFAULT = ['added','name','phone','source','owner','stage','notes','actions'];
// which columns a table shows is saved per table in this browser
const colKeys = (store, defaults, C) => { const saved = JSON.parse(localStorage.getItem(store) || 'null') || defaults; const keys = saved.filter(k => C[k]); Object.keys(C).filter(k => C[k].locked && !keys.includes(k)).forEach(k => keys.unshift(k)); return keys };
const leadCols = () => colKeys('amicare-cols-leads-v3', LEAD_DEFAULT, { name: { locked: 1 }, ...Object.fromEntries(LEAD_DEFAULT.slice(1).map(k => [k, 1])) });
function columnsDialog(store, C, defaults, onSave) {
  const cur = colKeys(store, defaults, C), order = [...cur, ...Object.keys(C).filter(k => !cur.includes(k))];
  const d = document.createElement('dialog');
  d.className = 'colsdlg';
  d.innerHTML = `<header><b>Customize columns</b><span class="mute" id="cnt"></span><button type="button" data-x aria-label="Close">✕</button></header>
    <div class="body"><input id="cq" placeholder="Search columns"><ul id="cl">${order.map(k => `<li data-k="${k}" ${C[k].locked ? 'data-locked="1"' : ''} draggable="${!C[k].locked}"><span class="grip" aria-hidden="true">⋮⋮</span>${C[k].locked ? '<span class="mute lock">Always shown</span>' : `<input type="checkbox" ${cur.includes(k) ? 'checked' : ''}>`}<span class="lbl">${esc(C[k].label)}</span></li>`).join('')}</ul></div>
    <footer><button type="button" class="primary" data-save>Save</button><button type="button" data-x>Cancel</button><button type="button" class="link" data-reset>Reset to default</button></footer>`;
  document.body.append(d);
  const ul = d.querySelector('#cl'), count = () => { d.querySelector('#cnt').textContent = `${ul.querySelectorAll('[data-locked],input:checked').length} of ${order.length} selected` };
  let drag = null;
  ul.ondragstart = e => { drag = e.target.closest('li'); drag?.classList.add('drag'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', '') } };
  ul.ondragend = () => { drag?.classList.remove('drag'); drag = null };
  ul.ondragover = e => {
    e.preventDefault();
    const over = e.target.closest('li');
    if (!drag || !over || over === drag) return;
    const r = over.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
    ul.insertBefore(drag, after ? over.nextSibling : over);
  };
  ul.onchange = count;
  d.querySelector('#cq').oninput = e => ul.querySelectorAll('li').forEach(li => li.hidden = !li.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
  d.onclick = e => {
    if (e.target.closest('[data-x]') || e.target === d) d.close();
    if (e.target.closest('[data-reset]')) {
      const back = [...defaults, ...order.filter(k => !defaults.includes(k))].filter(k => C[k]);
      back.forEach(k => ul.append(ul.querySelector(`[data-k="${k}"]`)));
      ul.querySelectorAll('li').forEach(li => { const i = li.querySelector('input'); if (i) i.checked = defaults.includes(li.dataset.k) }); count();
    }
    if (e.target.closest('[data-save]')) {
      const keys = [...ul.children].filter(li => li.dataset.locked || li.querySelector('input').checked).map(li => li.dataset.k);
      localStorage.setItem(store, JSON.stringify(keys)); d.close(); onSave();
    }
  };
  d.onclose = () => d.remove();
  count(); d.showModal();
}
const colsButton = () => `<button type="button" class="btn" id="colsbtn" title="Customize columns"><svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4"/></svg> Columns</button>`;
const addMonths = (n, base = day(0)) => { const d = new Date(base + 'T00:00:00'); d.setMonth(d.getMonth() + n); return d.toLocaleDateString('en-CA') };
function leadActionHtml(l) {
  if (!can('leads', 'w')) return '';
  const canConv = true;
  return `<span class="leadActs">${canConv ? `<button type="button" class="la-conv" data-lconv="${l.id}">Convert</button>` : ''}<button type="button" class="la-pot${l.stage === 'Potential' ? ' on' : ''}" data-lpot="${l.id}">Potential</button><button type="button" class="la-rej" data-lrej="${l.id}" ${l.stage === 'Rejected' || l.stage === 'Won' ? 'disabled' : ''}>${l.stage === 'Rejected' ? 'Rejected' : 'Reject'}</button></span>`;
}
// Convert: a rough requirement (order or sample) noted on the lead; the real one is made in Zoho and uploaded later
function convertLeadDialog(l) {
  const up = canUploadQuote(), opt = (k, title, note) => `<button type="button" class="convBtn" data-mk="${k}"><b>${title}</b><small class="mute">${note}</small></button>`;
  const d = document.createElement('dialog'); d.className = 'readyDlg leadDlg';
  d.innerHTML = `<form method="dialog"><b>Convert Lead · ${esc(l.name)}</b>
    <div class="mute">Choose what to do.</div>
    <div class="convOpts">${opt('req', 'Requirement Form', 'Note a rough order or sample, to be made in Zoho later')}${up ? opt('sample', 'Sample Form', 'Upload the sample PDF from Zoho') + opt('order', 'Order Form', 'Upload the order PDF from Zoho') : ''}</div>
    <div class="actions"><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.onclick = e => {
    const mk = e.target.closest('[data-mk]')?.dataset.mk;
    if (!mk) { if (e.target === d || e.target.closest('[data-x]')) d.close(); return }
    d.close(); document.querySelector('dialog.drawer')?.close();
    const pre = { name: l.name, phone: l.phone, owner: l.owner };
    if (mk === 'req') requirementDialog(l); else if (mk === 'sample') uploadSampleDialog('', pre); else uploadQuoteDialog('', pre);
  };
}
function requirementDialog(l) {
  const d = document.createElement('dialog'); d.className = 'readyDlg upDlg reqDlg';
  d.innerHTML = `<form novalidate>
    <header class="upHead"><b>Requirement form · ${esc(l.name)}</b><button type="button" class="upClose" data-x aria-label="Close">✕</button></header>
    <div class="upBody"><section class="upSec"><div class="upGrid">
      <label class="wide">Requirement *<textarea name="requirement" rows="4" placeholder="What the customer asked for"></textarea></label>
      <label class="wide">Notes<textarea name="notes" rows="3"></textarea></label>
    </div></section></div>
    <footer class="upFoot"><span class="upMsg bad" role="alert"></span><button type="button" data-x>Cancel</button><button class="primary">Save requirement</button></footer></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelectorAll('[data-x]').forEach(el => el.onclick = () => d.close());
  const form = d.querySelector('form'), f = form.elements;
  form.onsubmit = e => {
    e.preventDefault();
    const requirement = f.requirement.value.trim(), notes = f.notes.value.trim();
    if (!requirement) return d.querySelector('.upMsg').textContent = 'Please fill: Requirement';
    const cust = customerNamed(l.name) || ensureCustomer(l.name, l.owner);
    if (cust) delete cust.prospect;
    (l.requirements ||= []).push({ requirement, notes, date: day(0), by: user.name });
    delete l.rejected;
    Object.assign(l, { stage: 'Requirement', stageDate: day(0), stageValue: '', stageDoc: '', reason: requirement, items: [], amount: '' });
    log(l, `Stage: Requirement - ${requirement}${notes ? '. ' + notes : ''}`);
    save(); d.close(); document.querySelector('dialog.drawer')?.close(); route();
  };
}
function potentialLeadDialog(l, afterDone, onCancel) {
  const d = document.createElement('dialog');
  d.className = 'readyDlg leadDlg';
  d.innerHTML = `<form method="dialog"><b>Potential Lead · ${esc(l.name)}</b>
    <div class="mute">Pick a quick reminder or choose a custom date:</div>
    <div class="potPicks">
      <button type="button" class="potBtn" data-dur="day"><b>1 Day</b><small class="mute">${esc(fmt(day(1)))}</small></button>
      <button type="button" class="potBtn" data-dur="week"><b>1 Week</b><small class="mute">${esc(fmt(day(7)))}</small></button>
      <button type="button" class="potBtn" data-dur="month"><b>1 Month</b><small class="mute">${esc(fmt(addMonths(1)))}</small></button>
    </div>
    <div class="two">
      <label>Custom date<input type="date" name="date" min="${day(0)}" value="${esc(l.followup && l.followup >= day(0) ? l.followup : day(1))}"></label>
      <label>Time (optional)<input type="time" name="time" value="${esc(l.followupTime || defRemTime())}"></label>
    </div>
    <label>Note (optional)<input type="text" name="note" value="" placeholder="${l.reminder ? 'Current: ' + esc(l.reminder) : 'Why follow up?'}"></label>
    <div class="actions"><button type="submit" class="primary">Save date</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d);
  let saved = false;
  const savePot = (date, label) => {
    const f = d.querySelector('form').elements, time = f.time.value, note = f.note.value.trim();
    if (!date) return alert('Choose a reminder date.');
    if (time && clashAlert(date, time, 'leads:' + l.id)) return;
    delete l.rejected;
    const remText = note || `Potential follow-up (${label || fmt(date)})`;
    Object.assign(l, { followup: date, followupTime: time, reminder: remText });
    if (!DOC_STAGES.has(l.stage)) Object.assign(l, { stage: 'Potential', reason: remText, stageDate: day(0), items: [], amount: '', stageValue: '' });
    log(l, `Marked Potential · reminder set for ${nice(date)}${time ? ' ' + fmtTime(time) : ''}${note ? ' - ' + note : ''}`);
    saved = true; save(); d.close(); afterDone?.();
  };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); savePot(e.target.elements.date.value) };
  d.onclick = e => {
    const dur = e.target.closest('[data-dur]')?.dataset.dur;
    if (dur) return savePot(dur === 'day' ? day(1) : dur === 'week' ? day(7) : addMonths(1), dur === 'day' ? '1 Day' : dur === 'week' ? '1 Week' : '1 Month');
    if (e.target === d || e.target.closest('[data-x]')) d.close();
  };
  d.onclose = () => { d.remove(); if (!saved) onCancel?.() };
  d.showModal();
}
function rejectLeadDialog(l, afterDone, onCancel) {
  popup('Reject Lead · ' + l.name, [['reason', 'Reason (short)', 'text', 1, l.rejected?.reason || '']], v => {
    const reason = v.reason.trim();
    Object.assign(l, { stage: 'Rejected', reason, items: [], amount: '', stageDate: day(0), stageValue: '', followup: '', followupTime: '', reminder: '', rejected: { reason, by: user.name, date: day(0) } });
    log(l, `Stage: Rejected - ${reason}`);
    save(); afterDone?.();
  }, null, onCancel);
}
function leadCsvDialog(afterDone) {
  if (!isAdminRole()) return alert('Only admins can import leads.');
  const SOURCES = ['Website', 'IndiaMART', 'Instagram', 'Facebook', 'Phone', 'Free Sample', 'Referral'];
  const SEGMENTS = ['B2C', 'Bulk / B2B', 'NGO / Govt'];
  const normSrc = v => SOURCES.find(x => x.toLowerCase() === v.toLowerCase()) || v || 'Website';
  const normSeg = v => /^b2b$/i.test(v) ? 'Bulk / B2B' : /^(ngo|govt)/i.test(v) ? 'NGO / Govt' : SEGMENTS.find(x => x.toLowerCase() === v.toLowerCase()) || v || 'Bulk / B2B';
  const normOwner = v => db.users.find(u => u.name.toLowerCase() === v.toLowerCase())?.name || v || '';
  const sampleRows = () => [
    ['Name', 'Phone', 'Source', 'Segment', 'Salesperson', 'Notes'],
    ['Aarav Healthcare', '9876543210', 'IndiaMART', 'Bulk / B2B', staff()[0] || 'Priya Sharma', 'Interested in XL 280mm pads, approx 500 packets'],
    ['Shree Pharmacy', '9822001122', 'Website', 'B2C', staff()[1] || staff()[0] || 'Ravi Verma', 'Asked for sample pricing and product catalog']
  ];
  let ready = [], skipped = 0;
  const d = document.createElement('dialog');
  d.className = 'readyDlg csvDlg';
  d.innerHTML = `<form method="dialog">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>Import Leads from Excel</b><button type="button" data-x aria-label="Close">✕</button></div>
    <div class="csvStep">
      <b>1. Download sample Excel template</b>
      <div class="mute">Use these columns: <code>Name *</code>, <code>Phone</code>, <code>Source</code>, <code>Segment</code>, <code>Salesperson</code>, <code>Notes</code></div>
      <div class="mute">Sources: Website, IndiaMART, Instagram, Facebook, Phone, Free Sample, Referral · Segments: Bulk / B2B, B2C, NGO / Govt</div>
      <div><button type="button" class="btn" data-dlcsv>⬇ Download Sample Excel</button></div>
    </div>
    <div class="csvStep">
      <b>2. Upload the filled Excel file</b>
      <input type="file" accept=".xlsx,.xls" name="csvfile">
    </div>
    <div id="csvPrev" hidden></div>
    <div class="actions"><button type="submit" class="primary" id="csvImp" disabled>Import Leads</button><button type="button" data-x>Cancel</button></div>
  </form>`;
  document.body.append(d);
  const prev = d.querySelector('#csvPrev'), impBtn = d.querySelector('#csvImp');
  d.querySelector('[data-dlcsv]').onclick = () => saveSheet('amicare-leads-sample.xlsx', 'Leads', sampleRows());
  d.querySelector('[name=csvfile]').onchange = async e => {
    const file = e.target.files?.[0];
    ready = []; skipped = 0; prev.hidden = true; impBtn.disabled = true; impBtn.textContent = 'Import Leads';
    if (!file) return;
    const rows = await readSheet(file);
    if (!rows) return;
    if (rows.length < 2) { prev.hidden = false; prev.innerHTML = '<div class="rejbar">No data rows found in this Excel file.</div>'; return }
    const hdr = rows[0].map(h => h.replace(/\*/g, '').trim().toLowerCase());
    const col = pat => hdr.findIndex(h => pat.test(h));
    const idx = {
      name: col(/^(name|lead ?name|customer|company|business)$/),
      phone: col(/^(phone|mobile|contact|tel|number)$/),
      source: col(/^(source|lead ?source|channel)$/),
      segment: col(/^(segment|category|type)$/),
      owner: col(/^(salesperson|owner|assigned ?to|sales ?exec)$/),
      notes: col(/^(notes?|remarks?|comment|description|details)$/)
    };
    if (idx.name < 0) { prev.hidden = false; prev.innerHTML = '<div class="rejbar">Missing required <b>Name</b> column. Download the sample Excel template and match its headers.</div>'; return }
    const seenNames = new Set(db.leads.map(x => String(x.name || '').trim().toLowerCase()));
    const seenPhones = new Set(db.leads.map(x => String(x.phone || '').replace(/\D/g, '')).filter(p => p.length >= 7));
    rows.slice(1).forEach(r => {
      const name = (r[idx.name] || '').trim(), phone = idx.phone >= 0 ? (r[idx.phone] || '').trim() : '', dig = phone.replace(/\D/g, '');
      if (!name || seenNames.has(name.toLowerCase()) || (dig.length >= 7 && seenPhones.has(dig))) { skipped++; return }
      seenNames.add(name.toLowerCase());
      if (dig.length >= 7) seenPhones.add(dig);
      ready.push({
        name,
        phone,
        source: normSrc(idx.source >= 0 ? r[idx.source] || '' : ''),
        segment: normSeg(idx.segment >= 0 ? r[idx.segment] || '' : ''),
        owner: normOwner(idx.owner >= 0 ? r[idx.owner] || '' : ''),
        notes: idx.notes >= 0 ? (r[idx.notes] || '').trim() : ''
      });
    });
    prev.hidden = false;
    if (!ready.length) {
      prev.innerHTML = `<div class="rejbar">No new leads to import${skipped ? ` (${skipped} duplicate or empty rows skipped)` : ''}.</div>`;
      return;
    }
    impBtn.disabled = false;
    impBtn.textContent = `Import ${ready.length} Lead${ready.length === 1 ? '' : 's'}`;
    prev.innerHTML = `<div class="appbar" style="margin:0 0 8px"><b>${ready.length}</b> lead${ready.length === 1 ? '' : 's'} ready to import${skipped ? ` · <span class="mute">${skipped} skipped (duplicate/empty)</span>` : ''}</div>
      <div class="card scroll" style="max-height:220px"><table><tr><th>Name</th><th>Phone</th><th>Source</th><th>Segment</th><th>Salesperson</th><th>Notes</th></tr>
      ${ready.slice(0, 6).map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.phone || '—')}</td><td>${esc(x.source)}</td><td>${esc(x.segment)}</td><td>${esc(x.owner || '—')}</td><td class="leadNotes">${esc(x.notes || '—')}</td></tr>`).join('')}</table></div>
      ${ready.length > 6 ? `<div class="mute" style="margin-top:6px">Showing first 6 of ${ready.length} leads.</div>` : ''}`;
  };
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    if (!ready.length) return;
    const ts = Date.now();
    ready.forEach((x, i) => db.leads.push({
      id: `lead${ts}_${i}`, name: x.name, phone: x.phone, source: x.source, segment: x.segment,
      stage: 'New', followup: '', owner: x.owner, notes: x.notes,
      history: [{ date: day(0), time: typeof stamp === 'function' ? stamp() : '', text: 'Lead imported from Excel', by: user.name }]
    }));
    save(); d.close(); afterDone?.();
    alert(`Imported ${ready.length} lead${ready.length === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped)` : ''}.`);
  };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-x]')) d.close() };
  d.onclose = () => d.remove();
  d.showModal();
}
var lPick = '';
function lGroups() {
  const pct = (n, tot) => tot ? Math.round(n * 100 / tot) + '% of leads' : '0%';
  const val = l => +(l.stageValue || l.amount || (l.items?.length ? itemsValue(l) : 0)) || 0;
  return {
    'Total leads': [() => true, '#1c9a5b', (l, all) => `${all.filter(x => x.stage === 'Won').length} won · ${pct(all.filter(x => x.stage === 'Won').length, all.length)}`],
    'New': [s => s === 'New', '#2f6fed', (l, all) => pct(l.length, all.length)],
    'Potential': [s => s === 'Potential', '#0284c7', l => { const due = l.filter(x => x.followup).length; return `${due} follow-up${due === 1 ? '' : 's'}` }],
    'Sample stage': [s => /^Sample /.test(s), '#7b4bd1', l => `${l.filter(x => x.stage === 'Sample Delivered').length} delivered`],
    'Quotes & orders': [s => ['Quotation Sent', 'Sent for Approval', 'Order Approved', 'Dispatched', 'Delivered'].includes(s), '#d99100', l => money(sum(l, val))],
    'Won': [s => s === 'Won', '#15803d', l => money(sum(l, val))],
    'Rejected': [s => s === 'Rejected', '#d64545', (l, all) => pct(l.length, all.length)]
  };
}
function leadSummary(rows) {
  return Object.entries(lGroups()).map(([t, [ok, c, sub]]) => {
    const l = rows.filter(r => ok(r.stage));
    return `<button type="button" class="qCard${(lPick || 'Total leads') === t ? ' on' : ''}" style="--c:${c}" data-lpick="${t}"><span>${t}</span><b>${l.length}</b><small>${esc(sub(l, rows))}</small></button>`;
  }).join('');
}
function leadList() {
  const edit = can('leads','w');
  const options = k => k === 'stage' ? [...new Set([...STAGES, ...mine('leads').map(l => l.stage).filter(Boolean)])] : [...new Set(mine('leads').map(l => l[k]).filter(Boolean))].sort();
  const stage = l => tag(l.stage) + (stageNote(l) ? `<div class="mute why">${esc(stageNote(l))}</div>` : '');
  const text = (label, get) => ({ label, val: get, html: l => esc(get(l)) || '—' });
  const C = {
    name: { label: 'Name', locked: true, val: l => l.name, html: l => `<a href="#/leads/${l.id}">${esc(l.name)}</a>` },
    phone: { label: 'Phone', val: l => l.phone, html: l => phoneHtml(l.phone) }, source: text('Source', l => l.source), segment: text('Segment', l => l.segment), owner: text('Salesperson', l => l.owner),
    stage: { label: 'Stage', val: l => l.stage, html: stage },
    reason: text('Stage reason', l => l.reason), notes: { label: 'Notes', val: l => l.notes, html: l => l.notes ? `<div class="leadNotes">${esc(l.notes)}</div>` : '—' },
    value: { label: 'Quote or won value', val: l => +(l.stageValue || l.amount) || 0, html: l => (+(l.stageValue || l.amount) ? money(l.stageValue || l.amount) : '—') },
    added: { label: 'Added on', val: l => (l.history || [])[0]?.date || '', html: l => esc(fmt((l.history || [])[0]?.date) || '—') },
    updated: { label: 'Last activity', val: l => (l.history || []).at(-1)?.date || '', html: l => esc(fmt((l.history || []).at(-1)?.date) || '—') },
    actions: { label: 'Action', val: () => '', html: l => leadActionHtml(l) || '—' }
  };
  if (hideOwner()) delete C.owner;
  if (!edit) delete C.actions;
  const LD = LEAD_DEFAULT.filter(k => C[k]);
  $('#main').innerHTML = `<div class="head"><div class="headTitle"><h1>Leads</h1>${filterBtnHtml('leads', mine('leads'))}</div>${colsButton()}<input id="q" placeholder="Search leads" value="${esc(query)}">
    ${edit && isAdminRole() ? '<button type="button" class="btn" id="csvbtn">↑ Import Excel</button>' : ''}${edit && isAdminRole() ? '<button type="button" class="btn" data-imart>IndiaMART</button>' : ''}${edit ? '<a class="btn primary" href="#/leads/new">+ New</a>' : ''}</div>
    <div class="filters" id="fl">${FILTERS.filter(([k]) => !(hideOwner() && k === 'owner')).map(([k, l]) => `<select data-f="${k}" aria-label="${l}"><option value="">${l}: All</option>${options(k).map(o => `<option ${filters[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`).join('')}<button id="clear">Clear</button><span id="count" class="mute"></span></div>
    <div class="chips" id="chips"></div>
    <div class="qSum lSum" id="lSum"></div>
    <div class="card scroll" id="tbl"></div>`;
  const draw = () => {
    const cols = colKeys('amicare-cols-leads-v3', LD, C);
    if (sort.c && (!cols.includes(sort.c) || sort.c === 'actions')) sort.c = '';
    const baseRows = mine('leads');
    const pre = applyTabFilter('leads', baseRows).filter(l => [l.name, l.phone, l.notes, l.reason, itemText(l)].join(' ').toLowerCase().includes(query.toLowerCase())).reverse();
    $('#lSum').innerHTML = leadSummary(pre);
    const g = lPick && lGroups()[lPick];
    const rows = g ? pre.filter(l => g[0](l.stage)) : pre;
    // empty values always go to the bottom
    if (sort.c) { const v = C[sort.c].val; rows.sort((a, b) => !v(a) - !v(b) || String(v(a)).localeCompare(String(v(b)), undefined, { numeric: true }) * sort.dir) }
    syncTabFltUi('leads', baseRows);
    syncFilters(filters, rows.length, baseRows.length, 'leads');
    $('#tbl').innerHTML = `<table><tr>${cols.map(k => k === 'actions' ? `<th>${esc(C[k].label)}</th>` : `<th class="sortable" data-sort="${k}">${esc(C[k].label)}${sort.c === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>
      ${rows.map(l => `<tr>${cols.map(k => `<td>${C[k].html(l)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="mute">No leads found.</td></tr>`}</table>`;
  };
  tabRedraw.leads = draw;
  $('#lSum').onclick = e => { const b = e.target.closest('[data-lpick]'); if (!b) return; lPick = b.dataset.lpick === lPick || b.dataset.lpick === 'Total leads' ? '' : b.dataset.lpick; draw() };
  $('#q').oninput = e => { query = e.target.value; draw() };
  wireFilters(filters, draw);
  $('#clear').addEventListener('click', () => { lPick = ''; draw() });
  $('#colsbtn').onclick = () => columnsDialog('amicare-cols-leads-v3', C, LD, draw);
  if ($('#csvbtn')) $('#csvbtn').onclick = () => leadCsvDialog(draw);
  $('#tbl').onclick = e => {
    const th = e.target.closest('[data-sort]');
    if (th) { sort = { c: th.dataset.sort, dir: sort.c === th.dataset.sort ? -sort.dir : 1 }; draw() }
  };
  draw();
}
function leadReminderDialog(l, afterDone) {
  popup('Reminder: ' + l.name, [['followup', 'Follow-up date', 'date', 1, l.followup && l.followup >= day(0) ? l.followup : day(1)], ['followupTime', 'Time', 'time', 0, l.followupTime || defRemTime()], ['reminder', 'Note', 'text', 0, l.reminder || '']],
    v => {
      if (l.stage === 'Rejected' || l.stage === 'New') { delete l.rejected; l.stage = 'Potential'; l.stageDate = day(0) }
      Object.assign(l, v);
      if (l.stage === 'Potential') l.reason = l.reminder || ('Follow-up ' + fmt(l.followup));
      log(l, `Reminder set for ${nice(l.followup)}${l.followupTime ? ' ' + fmtTime(l.followupTime) : ''}${l.reminder ? ' - ' + l.reminder : ''}`);
      save(); afterDone?.();
    },
    l.followup ? () => {
      l.followup = l.followupTime = l.reminder = '';
      if (l.stage === 'Potential') l.reason = '';
      log(l, 'Reminder removed');
      save(); afterDone?.();
    } : null, () => afterDone?.(), 'leads:' + l.id);
}
document.addEventListener('click', e => {
  const conv = e.target.closest('[data-lconv]'), pot = e.target.closest('[data-lpot]'), rej = e.target.closest('[data-lrej]'), rem = e.target.closest('[data-lrem]');
  if (!conv && !pot && !rej && !rem) return;
  const btn = conv || pot || rej || rem;
  const id = btn.dataset[conv ? 'lconv' : pot ? 'lpot' : rej ? 'lrej' : 'lrem'];
  const l = db.leads.find(x => x.id === id);
  if (!l || !can('leads', 'w')) return;
  const inDrawer = !!btn.closest('dialog.drawer');
  document.querySelector('dialog.drawer')?.close();
  const done = () => { if (tabRedraw.leads && /^#\/leads$/.test(location.hash)) tabRedraw.leads(); else route() };
  const afterDrawer = () => { done(); if (inDrawer) peek('leads', l.id) };
  const cancelDrawer = () => { if (inDrawer) peek('leads', l.id) };
  if (rem) return leadReminderDialog(l, afterDrawer);
  if (conv) return convertLeadDialog(l);
  if (pot) return potentialLeadDialog(l, afterDrawer, cancelDrawer);
  if (rej) return rejectLeadDialog(l, afterDrawer, cancelDrawer);
});
// the same person cannot plan two reminders at the same date and time
function clashWith(date, time, skip) {
  if (!date || !time) return null;
  const mineOwn = x => x.owner === user.name;
  const all = [
    ...db.leads.filter(l => mineOwn(l) && !CLOSED.includes(l.stage)).map(l => ({ key: 'leads:' + l.id, date: l.followup, time: l.followupTime, title: l.name })),
    ...(db.samples || []).filter(x => mineOwn(x) && !x.deliveryChecked).map(x => ({ key: 'samples:' + x.id, date: x.followup, time: x.followupTime, title: x.customer })),
    ...db.reminders.filter(x => mineOwn(x) && !x.done).map(x => ({ key: 'reminders:' + x.id, date: x.date, time: x.time, title: x.title }))
  ];
  return all.find(x => x.key !== skip && x.date === date && x.time === time);
}
function clashAlert(date, time, skip) {
  const c = clashWith(date, time, skip);
  if (c) alert(`Another plan is already scheduled at ${fmtTime(time)} on ${fmt(date)} (${c.title}). Choose a different time.`);
  return !!c;
}
const itemPicker = label => `<div class="picker"><label>${label} *<input type="search" placeholder="Search items"></label>
  <div class="picklist">${[...db.items].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map(i => `<div class="pick"><label><input type="checkbox" value="${esc(i.name)}"> ${esc(i.name)}</label><input type="number" min="1" step="1" value="1" aria-label="Quantity" disabled></div>`).join('')}<div class="mute none" hidden>No items found.</div></div></div>`;
// small popup; fields are [key, label, type, required, value]
function popup(title, fields, onSave, onRemove, onCancel, skipKey) {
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
    const dk = 'followup' in values ? 'followup' : 'date' in values && 'time' in values ? 'date' : '';
    if (dk && values[dk]) {
      const tk = dk === 'date' ? 'time' : 'followupTime';
      const tf = fields.find(x => x[0] === tk);
      if (tf?.[3] && !values[tk]) return alert('Choose a time for the reminder.');
      if (values[tk] && clashAlert(values[dk], values[tk], skipKey)) return;
    }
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
    const all = x.k !== 'owner' && v !== undefined && v !== '' && !o.includes(String(v)) ? [String(v), ...o] : o;
    return `<select ${a}>${x.r || x.k === 'owner' ? '<option value="">' + (x.k === 'owner' ? 'Select Salesperson' : 'Select…') + '</option>' : ''}${all.map(n => `<option ${String(n) === String(v ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  }
  if (x.t === 'area') return `<textarea rows="2" ${a}>${esc(v)}</textarea>`;
  return `<input type="${x.t}" ${x.t === 'number' ? 'min="0" step="any"' : ''} value="${esc(v)}" ${a}>`;
}
const nextNo = k => `${M[k].doc}-${String(Math.max(0, ...db[k].map(r => +r.number.split('-').pop() || 0)) + 1).padStart(4, '0')}`;
function blank(k) {
  const r = {};
  M[k].fields.forEach(x => { if (x.t === 'date') r[x.k] = day(0) });
  if (M[k].doc) r.number = nextNo(k);
  if (k === 'quotes') Object.assign(r, { expiry: '', shipment: '' });
  if (k === 'samples') Object.assign(r, { shipment: '', status: 'Pending Approval', deliveryStatus: 'Not Dispatched' });
  if (k === 'leads') Object.assign(r, { followup: '', stage: 'New' });
  if (M[k].fields.some(x => x.k === 'owner')) r.owner = user.name;
  if (LINED.includes(k)) Object.assign(r, { lines: [{ item: '', qty: 1, rate: 0, tax: 0 }], discount: 0 });
  return r;
}

const FLOW = {
  leads: [],
  quotes: [],
  samples: [],
  invoices: [['payments','Record Payment'], ['creditnotes','Add Credit Note']]
};
const waLink = (raw, text) => {
  const d = String(raw || '').replace(/\D/g, '');
  const wa = d.length === 10 ? '91' + d : d.length === 11 && d.startsWith('0') ? '91' + d.slice(1) : d;
  return wa ? `https://wa.me/${wa}${text ? '?text=' + encodeURIComponent(text) : ''}` : '';
};
// documents made from a quote
const fromQuote = (d, q) => d.customer === q.customer && (d.fromQuote === q.number || d.reference === q.number);
const linkedSample = q => (db.samples || []).find(d => fromQuote(d, q));
const quoteOf = r => {
  const qs = mine('quotes'), num = r.quote || r.salesorder || r.reference;
  return (num && qs.find(q => q.number === num || (q.prod?.orderNo && q.prod.orderNo === num)))
    || (/^SO-/i.test(num || '') && qs.find(q => q.customer === r.customer))
    || null;
};
function actions(k, r, noPrint) {
  const c = db.customers.find(x => x.name === r.customer);
  const flowBtns = (FLOW[k] || []).filter(([to]) => {
    if (!can(to, 'w')) return false;
    if (k === 'quotes' && to === 'invoices' && (r.status === 'Declined' || r.status === 'Draft')) return false;
    if (k === 'quotes' && to === 'challans' && !['Approved','Dispatched','Delivered','Closed'].includes(r.status)) return false;
    if (['payments','creditnotes'].includes(to) && (r.status === 'Draft' || balance(r) <= 0 || r.rejected)) return false;
    if (k === 'samples' && (r.status !== 'Approved' || r.sampleType === 'Free')) return false;
    return true;
  }).map(([to, l]) => `<button data-to="${to}" data-from="${k}" data-id="${r.id}">${l}</button>`).join('');
  const sampleOps = k === 'samples' && (canApproveSample() || isSampleHead()) && r.status === 'Pending Approval'
    ? `<button class="primary" data-sapprove="${r.id}">Approve</button><button data-sreject="${r.id}">Reject</button>` : '';
  const sampleSend = k !== 'samples' || r.status !== 'Draft' || !can('samples', 'w') ? '' : r.uploaded ? `<button class="primary" data-ups="${r.id}">✎ Edit and send</button>` : `<button class="primary" data-ssend="${r.id}">Send for Approval</button>`;
  const sampleHead = k === 'samples' && isSampleHead() && r.status === 'With Sample Head'
    ? `<button type="button" class="primary" data-sapprovehead="${r.id}">Approve</button><button type="button" data-sreject="${r.id}">Reject</button>` : '';
  const sampleResubmit = k === 'samples' && r.status === 'Rejected' && can('samples', 'w')
    ? '' : '';
  const sampleDeliveryBtns = k === 'samples' && r.status === 'Approved' && can('reminders') && r.deliveryStatus === 'Delivered' ? (
    `<button data-sdrem="${r.id}">${r.followup ? 'Update Delivery Call' : 'Set Delivery Call'}</button>`
    + (r.followup && !r.deliveryChecked ? `<button data-sdcheck="${r.id}">Mark Delivery Checked</button>` : '')
  ) : '';
  const smp = k === 'quotes' && linkedSample(r);
  const viewBtns = (k === 'quotes' && !PV && r.prod?.orderNo && can('production') && prodVisible(r) ? `<a class="btn primary" href="#/production/${r.id}">View Order (${esc(r.prod.orderNo)})</a>` : '')
    + (smp && can('samples') ? `<a class="btn primary" href="#/samples/${smp.id}">View Sample</a>` : '');
  return (k === 'leads' ? leadActionHtml(r) : '') + viewBtns + sampleSend + sampleHead + sampleOps + sampleResubmit + flowBtns + sampleDeliveryBtns
    + ((k === 'quotes' || (k === 'samples' && r.status === 'Approved')) && can('payments','w') ? invoicesOf(r).filter(i => i.status !== 'Draft' && balance(i) > 0 && !i.rejected).map(i => `<button data-to="payments" data-from="invoices" data-id="${i.id}">Record Payment (${esc(i.number)})</button>`).join('') : '')
    + (k === 'invoices' && r.status !== 'Draft' && (can('invoices', 'w') || can('payments', 'w') || can('challans', 'w')) ? (r.rejected ? `<button data-unreject="${r.id}">Undo reject</button>` : balance(r) > 0 ? `<button data-reject="${r.id}">Reject</button>` : '') : '')
    + (!noPrint && LINED.includes(k) ? '<button type="button" data-pdf>Download PDF</button>' : '')
    + (!noPrint && k === 'invoices' && r.rejected ? `<div class="rejbar"><span class="tag red">Rejected</span> ${esc(r.rejected.reason)} <span class="mute">· ${esc(who(r.rejected.by))}, ${esc(fmt(r.rejected.date))}</span></div>` : '');
}

const STATE_CODES = { 'Jammu and Kashmir':'01','Himachal Pradesh':'02','Punjab':'03','Chandigarh':'04','Uttarakhand':'05','Haryana':'06','Delhi':'07','Rajasthan':'08','Uttar Pradesh':'09','Bihar':'10','Sikkim':'11','Arunachal Pradesh':'12','Nagaland':'13','Manipur':'14','Mizoram':'15','Tripura':'16','Meghalaya':'17','Assam':'18','West Bengal':'19','Jharkhand':'20','Odisha':'21','Chhattisgarh':'22','Madhya Pradesh':'23','Gujarat':'24','Dadra and Nagar Haveli and Daman and Diu':'26','Maharashtra':'27','Andhra Pradesh':'37','Karnataka':'29','Goa':'30','Lakshadweep':'31','Kerala':'32','Tamil Nadu':'33','Puducherry':'34','Andaman and Nicobar Islands':'35','Telangana':'36','Ladakh':'38' };
const placeOfSupply = s => s ? `${s}${STATE_CODES[s] ? ` (${STATE_CODES[s]})` : ''}` : '—';
const num2 = n => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function rupeesInWords(n) {
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const two = v => v < 20 ? ones[v] : tens[Math.floor(v / 10)] + (v % 10 ? ' ' + ones[v % 10] : '');
  const three = v => (v >= 100 ? ones[Math.floor(v / 100)] + ' Hundred' + (v % 100 ? ' ' : '') : '') + two(v % 100);
  const big = v => {
    if (!v) return 'Zero';
    const parts = [];
    const cr = Math.floor(v / 10000000), lk = Math.floor((v % 10000000) / 100000), th = Math.floor((v % 100000) / 1000), rem = v % 1000;
    if (cr) parts.push(big(cr) + ' Crore');
    if (lk) parts.push(two(lk) + ' Lakh');
    if (th) parts.push(two(th) + ' Thousand');
    if (rem) parts.push(three(rem));
    return parts.join(' ');
  };
  const tp = Math.round(Math.abs(+n || 0) * 100), rs = Math.floor(tp / 100), ps = tp % 100;
  return `Indian Rupee ${big(rs)}${ps ? ' and ' + two(ps) + ' Paise' : ''} Only`;
}
// an address changed on one document (billTo / shipTo) applies to that document only
const addrOf = (c, r) => (r.shipTo || r.billTo) ? { ...c, ...(r.shipTo && { shipping: r.shipTo }), ...(r.billTo && { billing: r.billTo }) } : c;
function custAddr(c, kind, includeGstin) {
  if (!c) return '';
  const a = c[kind] && Object.values(c[kind]).some(Boolean) ? c[kind] : (c.billing && Object.values(c.billing).some(Boolean) ? c.billing : null);
  const ph = a?.phone || c.mobile || c.phone || c.work || '';
  const lines = [];
  if (ph) lines.push(`Contact No. - ${esc(ph)}`);
  if (a) {
    if (a.attention) lines.push(esc(a.attention));
    if (a.street) lines.push(esc(a.street));
    const loc = [a.city, a.state].filter(Boolean).join(', ') + (a.pin ? ' - ' + a.pin : '');
    if (loc) lines.push(esc(loc));
    if (a.country && a.country !== 'India') lines.push(esc(a.country));
  } else {
    const loc = [c.address, c.state].filter(Boolean).join(', ');
    if (loc) lines.push(esc(loc));
  }
  if (includeGstin && c.gstin) lines.push(`GSTIN ${esc(c.gstin)}`);
  return lines.join('<br>');
}
let PV = false; // true while showing an order inside Production
const ordNo = r => PV && r.prod?.orderNo ? r.prod.orderNo : r.number;
const docStatus = (k, r) => k === 'invoices' ? invState(r) : PV && k === 'quotes' ? prodStage(r) : r.status || 'Draft';
const docRibbonText = s => /^Overdue/i.test(s) ? 'Overdue' : /^Pending/i.test(s) ? 'Pending' : s;
const docRibbonCls = s => /^(Paid|Overpaid|Confirmed|Accepted|Delivered|Approved)$/i.test(s) ? 'rib-good' : /^(Draft|To Pack)$/i.test(s) ? 'rib-draft' : /Overdue|Rejected|Declined|Cancelled|Returned|Unpaid/i.test(s) ? 'rib-bad' : /Partly|Partial|Pending|Hold/i.test(s) ? 'rib-warn' : 'rib-sent';
let pdfView = true;
let sampleView = ''; // the sample whose estimate is showing instead of its sample order
const sampleSwitch = r => r.uploaded && r.status === 'Approved' && !myTeam()
  ? `<div class="sampleSwitch" role="group" aria-label="Show"><button type="button" class="${sampleView === r.id ? '' : 'on'}" data-sview="">Sample Order</button><button type="button" class="${sampleView === r.id ? 'on' : ''}" data-sview="${esc(r.id)}">${esc(r.extNo || 'Estimate')}</button></div>` : '';
// the same switch for an approved order: the sales order, or the estimate it came from (never for a dispatch team)
const isOrdered = r => !!r.prod?.orderNo && ['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(prodStage(r));
const orderSwitch = r => isOrdered(r) && !myTeam()
  ? `<div class="sampleSwitch" role="group" aria-label="Show"><button type="button" class="${sampleView === r.id ? '' : 'on'}" data-sview="">Sales Order</button><button type="button" class="${sampleView === r.id ? 'on' : ''}" data-sview="${esc(r.id)}">${esc(r.extNo || r.number)}</button></div>` : '';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sview]'); if (!b) return;
  const id = b.dataset.sview || location.hash.split('/')[2], quote = db.quotes.find(x => x.id === id), rec = quote || db.samples.find(x => x.id === id); if (!rec) return;
  sampleView = b.dataset.sview;
  b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  const paper = document.querySelector('#docView .paper, #main .docstage .paper');
  if (paper) { const ribbon = paper.querySelector('.ribbon'); paper.innerHTML = docSheet(quote ? 'quotes' : 'samples', rec); if (ribbon) paper.prepend(ribbon); if (quote) paper.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
});

let asSalesOrder = false; // true while the Download Sales Order button draws its copy
const soButton = r => `<button type="button" class="btn primary soGet" data-ordl="${r.id}">↓ Download Sales Order</button>`;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ordl]'); if (!b || b.disabled) return;
  const rec = db.quotes.find(x => x.id === b.dataset.ordl); if (!rec) return;
  const paper = document.createElement('div'); paper.className = 'paper';
  try { asSalesOrder = true; paper.innerHTML = docSheet('quotes', rec) } finally { asSalesOrder = false }
  busy(b, 'Making PDF…');
  try {
    const make = await loadPdf();
    await make().set({ filename: String(rec.prod?.orderNo || rec.number).replace(/[^\w.-]+/g, '-') + '-sales-order.pdf', margin: 8, image: { type: 'jpeg', quality: .95 }, html2canvas: { scale: 2, useCORS: true, windowWidth: 800, scrollX: 0, scrollY: 0 }, jsPDF: { unit: 'mm', format: 'a4' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' } }).from(pdfCopy(paper)).save();
  } catch { alert('Could not make the PDF. Check your internet connection and try again.') }
  busy(b);
});
// shown the moment an order is approved, so the download is right there
function orderReady(r) {
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<b>${esc(r.prod.orderNo)} approved</b><p class="mute">${esc(r.customer)}</p><div class="actions">${soButton(r)}<button type="button" data-x>Close</button></div>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelector('[data-x]').onclick = () => d.close();
}
function docSheet(k, r) {
  const showEst = k === 'quotes' && sampleView === r.id && !myTeam(); // switched to the estimate
  const inProd = asSalesOrder || (k === 'quotes' && !showEst && (isOrdered(r) || (PV && /^#\/(production|dispatches|completed)\//.test(location.hash))));
  // an approved sample is a sample order (no prices) as well as the estimate; a dispatch team only gets the order
  if (k === 'samples' && r.uploaded && r.status === 'Approved') return myTeam() || sampleView !== r.id ? sampleSlip(r) : uploadedSheet(r);
  if (r.uploaded && !inProd) return uploadedSheet(r);
  const o = org(), c = db.customers.find(x => x.name === r.customer) || {};
  const t = totals(r), state = c.state;
  const split = state && state !== o.state ? [['IGST', t.tax]] : [['CGST', t.tax / 2], ['SGST', t.tax / 2]];
  const itemByName = n => db.items.find(x => x.name === n);
  const custLink = c.id ? `<a class="docCust" href="#/customers/${c.id}">${esc(r.customer)}</a>` : `<b>${esc(r.customer)}</b>`;
  const rowsHtml = (withPrice) => {
    let idx = 0;
    return (r.lines || []).filter(l => l.header === undefined).map(l => {
      idx++;
      const it = itemByName(l.item);
      const text = l.description ?? l.desc ?? it?.description;
      const desc = text ? `<div class="docDesc">${esc(text).replace(/\n/g, '<br>')}</div>` : '';
      const unit = it?.unit ? `<div class="docUnit">${esc(it.unit)}</div>` : '';
      if (!withPrice) return `<tr><td class="c">${idx}</td><td><b>${esc(l.item)}</b>${desc}</td><td class="num">${num2(l.qty)}${unit}</td></tr>`;
      return `<tr><td class="c">${idx}</td><td><b>${esc(l.item)}</b>${desc}</td><td class="c">${esc(it?.hsn || '')}</td><td class="num">${num2(l.qty)}${unit}</td><td class="num">${num2(l.rate)}</td><td class="num">${num2(l.qty * l.rate)}</td></tr>`;
    }).join('');
  };
  const taxRows = [...(t.disc > 0 ? [[`Discount${r.discount ? (r.discountType === 'amt' ? ` (₹${r.discount})` : ` (${r.discount}%)`) : ''}`, -t.disc]] : []), ...(t.tax > 0 ? split : []), ...extraRows(r, t)];
  const paid = k === 'invoices' ? settled(r) : 0;

  if (k === 'quotes' && inProd) {
    const x = r.ext || {}, seller = x.doneBy || r.owner;
    const meta = [['Order Date', fmt(orderDate(r))], ...(seller ? [['Sales person', seller]] : []), ['Q.No', r.extNo || r.number], ...(r.delivery ? [['Delivery Method', r.delivery]] : []), ...(x.dispatchBy ? [['Dispatch By', fmt(x.dispatchBy)]] : []), ...(x.type ? [['Order Type', x.type]] : []), ...(x.cats?.length ? [['Category', x.cats.join(', ')]] : [])];
    const ship = r.uploaded ? [x.phone && `Contact No. - ${esc([x.phone, x.altPhone].filter(Boolean).join(', '))}`, esc(String(r.address || '').split(/,?\s*Subject\s*:/i)[0]).replace(/\n/g, '<br>')].filter(Boolean).join('<br>') : custAddr(addrOf(c, r), 'shipping', 0);
    return `<div class="sodoc">
      <div class="soHead"><img class="soLogo" src="logo.webp" alt=""><div class="soTitle">Sales Order<span><i title="${esc(livePay(r))}">${payDot(livePay(r))}</i>Order No. ${esc(r.prod?.orderNo || r.number)} / ${esc(r.extNo || r.number)}</span></div></div>
      <div class="soOrg"><b>${esc(o.company).toUpperCase()}</b><br>${esc(o.address)}${o.phone ? ` PHONE NO ${esc(o.phone)}` : ''}<br>India${o.gstin ? `<br>GSTIN ${esc(o.gstin)}` : ''}</div>
      <div class="soMid">
        <div class="soShip">Ship To<br><b>${esc(r.customer)}</b><br>${ship}</div>
        <div class="soMeta">${meta.map(([a, b]) => `<div><span>${esc(a)} :</span><b>${esc(b)}</b></div>`).join('')}</div>
      </div>
      ${r.uploaded && !c.state ? '' : `<div class="soPos">Place Of Supply: ${esc(placeOfSupply(c.state || o.state))}</div>`}
      <table class="soTbl"><thead><tr><th class="c">#</th><th>Item &amp; Description</th><th class="num">Qty</th></tr></thead><tbody>${rowsHtml(false)}</tbody></table>
      ${x.remarks ? `<div class="soTerms"><span>Remarks</span><div>${esc(x.remarks).replace(/\n/g, '<br>')}</div></div>` : ''}
      ${r.terms ? `<div class="soTerms"><span>Terms &amp; Conditions</span><div>${esc(r.terms).replace(/\n/g, '<br>')}</div></div>` : ''}
      <div class="soSig"><span>Authorized Signature</span><i></i><div>${esc(o.company)}</div></div>
    </div>`;
  }

  if (k === 'invoices' || k === 'quotes') {
    const isQ = k === 'quotes';
    const qNo = r.quote || r.salesorder || r.reference || '', ord = db.quotes.find(q => q.number === qNo)?.prod?.orderNo || '';
    const metaL = isQ ? [['Quote No.', r.number], ['Quote Date', fmt(r.date)], ...(r.reference ? [['Reference', r.reference]] : []), ...(r.prod?.orderNo ? [['Order No.', r.prod.orderNo]] : [])] : [['Date', fmt(r.date)], ['Inv. No', r.number], ...(qNo ? [['Q. No', qNo]] : []), ...(ord ? [['Ord. No', ord]] : [])];
    const _unused = [['Invoice Number', r.number], ['Invoice Date', fmt(r.date)], ['Terms', r.payTerms || c.terms || 'Due on Receipt'], ['Due Date', fmt(r.due)], ...((r.salesorder || r.reference) ? [['Sales Order No.', r.salesorder || r.reference]] : [])];
    const metaR = [['Place Of Supply', placeOfSupply(c.state || o.state)], ...(r.owner ? [['Sales person', r.owner]] : [])];
    const kv = arr => arr.map(([a, b]) => `<div><span>${esc(a)}</span><b>: ${esc(b || '—')}</b></div>`).join('');
    return `<div class="invdoc">
      <div class="invTop">
        <div class="invOrg"><img src="logo.webp" alt=""><div><b>${esc(o.company).toUpperCase()}</b><div>${esc(o.address)}${o.phone ? `<br>PHONE NO ${esc(o.phone)}` : ''}<br>India${o.gstin ? `<br>GSTIN ${esc(o.gstin)}` : ''}</div></div></div>
        <div class="invTitle">${isQ ? 'QUOTATION' : r.sample ? 'SAMPLE INVOICE' : 'TAX INVOICE'}</div>
      </div>
      <div class="invMeta"><div>${kv(metaL)}</div><div>${kv(metaR)}</div></div>
      <div class="invParty">
        <div><div class="invBar">Bill To</div><div class="invAddr">${custLink}<br>${custAddr(addrOf(c, r), 'billing', 1)}</div></div>
        <div><div class="invBar">Ship To</div><div class="invAddr">${custAddr(addrOf(c, r), 'shipping', 0) || esc(r.customer)}</div></div>
      </div>
      ${r.subject ? `<div class="invSubj"><span>Subject :</span><div>${esc(r.subject).replace(/\n/g, '<br>')}</div></div>` : ''}
      <div class="docTblWrap"><table class="invTbl"><thead><tr><th class="c">Sr.<br>No</th><th>Item &amp; Description</th><th class="c">HSN/SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
        <tbody>${rowsHtml(true)}</tbody></table></div>
      <div class="invFoot">
        <div class="invLeft">
          <div class="invBlk"><span>Total In Words</span><div class="words">${esc(rupeesInWords(t.total))}</div></div>
          ${(r.notes || o.bank) ? `<div class="invBlk"><span>Notes</span>${r.notes ? `<div>${esc(r.notes).replace(/\n/g, '<br>')}</div>` : ''}${o.bank ? `<div class="invBank">${esc(o.bank).replace(/\n/g, '<br>')}</div>` : ''}</div>` : ''}
          ${r.terms ? `<div class="invBlk"><span>Terms &amp; Conditions</span><div>${esc(r.terms).replace(/\n/g, '<br>')}</div></div>` : ''}
        </div>
        <div class="invRight">
          <div class="invSums">
            <div><span>Sub Total</span><b>${num2(t.sub)}</b></div>
            ${taxRows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${num2(b)}</b></div>`).join('')}
            <div class="grand"><span>Total</span><b>${money(t.total)}</b></div>
            ${isQ ? '' : r.sample && r.payStatus ? `<div class="grand"><span>Payment</span><b>${esc(r.payStatus)}</b></div>` : `${paid > 0 ? `<div><span>Payment / Credits</span><b>(-) ${money(paid)}</b></div>` : ''}
            <div class="grand"><span>Balance Due</span><b>${money(balance(r))}</b></div>`}
          </div>
          <div class="invSig"><span>${esc(o.company)}</span><b>Authorized Signature</b></div>
        </div>
      </div>
    </div>`;
  }

  const label = k === 'quotes' ? 'Quote' : k === 'samples' ? 'Sample Order' : M[k].one;
  const noPrefix = k === 'quotes' ? 'Quote#' : k === 'samples' ? 'Sample Order No.' : 'Challan No.';
  const meta = k === 'quotes'
    ? [['Quote Date', fmt(r.date)], ...(r.owner ? [['Sales person', r.owner]] : []), ...(r.reference ? [['Reference#', r.reference]] : []), ...(r.project ? [['Project', r.project]] : [])]
    : k === 'samples'
    ? [['Sample Date', fmt(r.date)], ...(r.shipment ? [['Shipment Date', fmt(r.shipment)]] : []), ...(r.owner ? [['Sales person', r.owner]] : []), ...(r.delivery ? [['Delivery Method', r.delivery]] : []), ...(r.payTerms ? [['Payment Terms', r.payTerms]] : []), ...(r.reference ? [['Reference#', r.reference]] : []), ...(r.deliveryStatus ? [['Delivery Status', r.deliveryStatus]] : []), ...(r.courier ? [['Courier', r.courier]] : []), ...(r.tracking ? [['Tracking#', r.tracking]] : []), ...(r.dispatchDate ? [['Dispatch Date', fmt(r.dispatchDate)]] : []), ...(r.deliveryDate ? [['Delivery Date', fmt(r.deliveryDate)]] : []), ...(r.deliveryType ? [['Delivery Type', r.deliveryType]] : [])]
    : [['Challan Date', fmt(r.date)], ...(r.courier ? [['Courier', r.courier]] : []), ...(r.tracking ? [['Tracking#', r.tracking]] : []), ...(r.owner ? [['Sales person', r.owner]] : [])];
  const partyTitle = k === 'samples' ? 'Ship To' : 'Bill To';
  const partyAddr = custAddr(addrOf(c, r), partyTitle === 'Ship To' ? 'shipping' : 'billing', partyTitle !== 'Ship To');

  return `<div class="zdoc">
    <div class="zTop">
      <div class="zOrg"><img src="logo.webp" alt=""><b>${esc(o.company).toUpperCase()}</b><div>${esc(o.address)}${o.phone ? `<br>PHONE NO ${esc(o.phone)}` : ''}<br>India${o.gstin ? `<br>GSTIN ${esc(o.gstin)}` : ''}</div></div>
      <div class="zHead"><div class="zTitle">${esc(label)}</div><b class="zNo">${k === 'samples' && r.sampleType !== 'Free' ? `<i title="${esc(livePay(r))}">${payDot(livePay(r))}</i>` : ''}${esc(noPrefix)} ${esc(r.number)}</b></div>
    </div>
    <div class="zMid">
      <div class="zParty"><div class="zCap">${partyTitle}</div>${custLink}<br>${partyAddr}<div class="zPos">Place Of Supply: ${esc(placeOfSupply(c.state || o.state))}</div></div>
      <div class="zMeta">${meta.map(([a, b]) => `<div><span>${esc(a)} :</span><b>${esc(b || '—')}</b></div>`).join('')}</div>
    </div>
    ${r.subject ? `<div class="zSubj"><b>Subject :</b> ${esc(r.subject).replace(/\n/g, '<br>')}</div>` : ''}
    <div class="docTblWrap"><table class="zTbl"><thead><tr><th class="c">#</th><th>Item &amp; Description</th><th class="c">HSN/SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
      <tbody>${rowsHtml(true)}</tbody></table></div>
    <div class="zSumRow">
      <div class="zWords"><b>Total In Words</b><div class="words">${esc(rupeesInWords(t.total))}</div></div>
      <div class="zSums">
        <div><span>Sub Total</span><b>${num2(t.sub)}</b></div>
        ${taxRows.map(([a, b]) => `<div><span>${esc(a)}</span><b>${num2(b)}</b></div>`).join('')}
        <div class="grand"><span>Total</span><b>${money(t.total)}</b></div>
      </div>
    </div>
    ${r.notes ? `<div class="zBlk"><b>Notes</b><div>${esc(r.notes).replace(/\n/g, '<br>')}</div></div>` : ''}
    ${r.terms ? `<div class="zBlk"><b>Terms &amp; Conditions</b><div>${esc(r.terms).replace(/\n/g, '<br>')}</div></div>` : ''}
    <div class="zSig"><span>Authorized Signature</span><div><b>${esc(o.company)}</b></div></div>
  </div>`;
}

const docScroll = {};
let FOCUS = null; // customer whose documents are being browsed from their panel
function docSplit(k, r, pm) {
  PV = !!pm;
  const m = M[k], all = (pm ? mine(k).filter(x => x.id === r.id || (['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(prodStage(x)) && (prodTab === 'All' || (prodTab === 'Completed' ? ['Delivered', 'Closed'].includes(prodStage(x)) : prodStage(x) === prodTab)))) : mine(k)).slice().reverse(), base = pm ? (/^#\/(dispatches|completed)\//.exec(location.hash)?.[1] || 'production') : k;
  all.splice(0, all.length, ...acctSort(k, all));
  const c = db.customers.find(x => x.name === r.customer) || {};
  const GRP = [['quotes', 'Quotations'], ['orders', 'Orders'], ['samples', 'Sample Orders'], ['invoices', 'Invoices']].filter(([g]) => can(g === 'orders' ? 'production' : g));
  const focusHtml = q => GRP.map(([g, t]) => { const rows = mine(g === 'orders' ? 'quotes' : g).filter(x => x.customer === FOCUS && (g !== 'orders' || x.prod?.orderNo) && JSON.stringify(x).toLowerCase().includes(q.toLowerCase())).slice().reverse(); if (!rows.length) return '';
    return '<div class="mute" style="padding:10px 16px 4px;font-weight:700">' + t + ' (' + rows.length + ')</div>' + rows.map(x => { const st2 = g === 'orders' ? prodStage(x) : docStatus(g, x); return '<a class="drow ' + ((pm ? g === 'orders' : g === k) && x.id === r.id ? 'on' : '') + '" href="#/' + (g === 'orders' ? 'production' : g) + '/' + x.id + '"><div class="drow1"><b>' + esc(g === 'orders' ? x.prod.orderNo : x.number) + '</b><span>' + (myTeam() ? '' : money(totals(x).total)) + '</span></div><div class="drow2">' + esc(fmt(x.date)) + '</div><div class="drow3"><span class="dstat ' + docRibbonCls(st2) + '">' + esc(st2) + '</span></div></a>' }).join('') }).join('') || '<p class="mute" style="padding:16px">No records found.</p>';
  const listHtml = q => FOCUS ? focusHtml(q) : all.filter(x => JSON.stringify(x).toLowerCase().includes(q.toLowerCase())).map(x => {
    const st = docStatus(k, x);
    return `<a class="drow ${x.id === r.id ? 'on' : ''}" href="#/${base}/${x.id}">
      <div class="drow1"><b>${rowWaitsForMe(k, x) ? '<span class="newDot" title="Waiting for you"></span>' : ''}${esc(x.customer)}</b><span>${pm && myTeam() ? '' : money(totals(x).total)}</span></div>
      <div class="drow2">${rejDot(k, x)}${esc(ordNo(x))} · ${esc(fmt(x.date))}${x.reference ? ' · ' + esc(x.reference) : ''}</div>
      <div class="drow3"><span class="dstat ${docRibbonCls(st)}">${esc(st)}</span>${k === 'samples' ? sampleTeamMark(x) : ''}</div>
    </a>`;
  }).join('') || '<p class="mute" style="padding:16px">No records found.</p>';

  const st = docStatus(k, r), ribCls = docRibbonCls(st);
  const show = x => ['rate','cost','value','amount'].includes(x.k) ? money(r[x.k]) : x.k === 'status' || x.k === 'stage' ? tag(st) : esc(fmt(r[x.k]) || '—');
  const info = m.fields.filter(x => !(hideOwner() && x.k === 'owner')).map(x => `<div><div class="mute">${x.l}</div><div>${show(x)}</div></div>`).join('')
    + (c.state ? `<div><div class="mute">Place of supply</div><div>${esc(placeOfSupply(c.state))}</div></div>` : '');
  const table = (title, key, rows, cols) => !can(key) ? '' : `<h3>${title}</h3><div class="card scroll">${rows.length ? `<table><tr>${cols.map(c => `<th class="${isNum(c) ? 'num' : ''}">${LABEL[c] || esc(M[key].fields.find(x => x.k === c)?.l || c)}</th>`).join('')}</tr>${rows.map(o => `<tr>${cols.map(c => `<td class="${isNum(c) ? 'num' : ''}">${cell(key, c, o)}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="mute" style="padding:0 16px">None yet.</p>'}</div>`;
  const rel = (key, fn) => table(M[key].title, key, mine(key).filter(fn), M[key].cols.filter(c => !['customer','owner','vendor'].includes(c)));
  const lrS = r.prod?.lr || {}, shipCard = k === 'samples' && r.status === 'Approved' ? `<div class="card shipCard">
    <div class="shipHead"><div><b>Courier Details</b> ${tag(r.deliveryStatus || 'Not Dispatched')}</div>
      </div>
    <div class="shipGrid">
      <div><div class="mute">Courier</div><div>${esc(lrS.courier || r.courier || '—')}</div></div>
      <div><div class="mute">Tracking / LR Number</div><div>${esc(lrS.tracking || r.tracking || '—')}</div></div>
      <div><div class="mute">Freight</div><div>${lrS.freight ? money(+lrS.freight) : '—'}</div></div>
      <div><div class="mute">Delivery Type</div><div>${esc(r.deliveryType || r.delivery || '—')}</div></div>
      <div><div class="mute">Dispatch Date</div><div>${esc(fmt(lrS.dispatch || r.dispatchDate || r.prod?.dispatchedDate) || '—')}</div></div>
      <div><div class="mute">Actual Delivery Date</div><div>${esc(fmt(r.deliveryDate) || '—')}</div></div>
      <div><div class="mute">Expected Shipment</div><div>${esc(fmt(r.shipment) || '—')}</div></div>
      <div><div class="mute">Call Reminder Date</div><div>${r.followup ? `${esc(fmt(r.followup))}${r.deliveryChecked ? ' <span class="tag good">Checked</span>' : ''}` : '—'}</div></div>
      <div class="shipWide"><div class="mute">Reason to Call</div><div>${esc(r.callReason || '—')}</div></div>
      <div class="shipWide"><div class="mute">Shipping Address</div><div><b>${esc(r.customer)}</b>${custPhone(r.customer) ? ` · ${phoneHtml(custPhone(r.customer))}` : ''}<div class="shipAddr">${custAddr(c, 'shipping', 0) || '—'}<br>Place Of Supply: ${esc(placeOfSupply(c.state || org().state))}</div></div></div>
    </div>
  </div>` : '';
  const linked = k === 'invoices' ? rel('payments', p => p.invoice === r.number) + rel('creditnotes', p => p.invoice === r.number)
    : (k === 'quotes' || k === 'samples') ? rel('invoices', i => invoicesOf(r).includes(i)) + rel('payments', p => invoicesOf(r).some(i => i.number === p.invoice)) : '';

  if (k === 'samples' && r.status === 'Approved' && r.approved && r.owner === user.name && !r.approved.seen) {
    r.approved.seen = true; r.approved.popupShown = true; save();
    if (!myApprovedSamples().length) document.querySelector('#top .notif-pill')?.remove();
    const b = document.querySelector('#side .sq-badge'), n = allReminders().filter(x => x.date <= day(0)).length;
    if (b) { if (n) b.textContent = n; else b.remove() }
  }

  const bodyHtml = () => pdfView
    ? `<div class="docstage"><div class="paper ${k === 'invoices' ? 'paper-inv' : 'paper-z'}"><div class="ribbon ${ribCls}">${esc(docRibbonText(st))}</div>${docSheet(k, r)}</div></div>`
    : `<div class="dbody"><div class="card form info">${info}</div></div>`;

  $('#main').innerHTML = `<div class="split docsplit">
    <aside class="ilist"><div class="ihead"><b>${FOCUS ? esc(FOCUS) : 'All ' + (pm ? 'Sales Orders' : m.title)}</b>${k === 'samples' && canUploadQuote() ? '<button type="button" class="btn primary" data-ups="">↑ Upload</button>' : ''}</div>
      <input id="dq" placeholder="Search ${pm ? 'orders' : m.title.toLowerCase()}" value="${esc(query)}"><div id="drows">${listHtml(query)}</div></aside>
    <section class="idetail">
      <div class="dhead"><div style="display:flex;align-items:center;gap:12px"><h2>${rejDot(k, r)}${esc(ordNo(r))}</h2>${k === 'samples' ? sampleSwitch(r) : ''}</div><a class="btn" href="#/${base}">← All ${pm ? { dispatches: 'Dispatches', completed: 'Completed Orders', production: 'Sales Orders' }[base] : m.title}</a></div>
      <div class="docbar">
        ${pm ? (canEditOrder(r) ? `<a class="btn" href="#/production/${r.id}/edit">✎ Edit</a>` : canEditSalesOrder(r) ? `<button type="button" class="btn" data-soedit="${r.id}">✎ Edit</button>` : '') : ((k === 'quotes' ? (canEditQuote(r) || canEditOrder(r)) : k === 'samples' ? canEditSample(r) : can(k,'w')) ? `<a class="btn" href="#/${k}/${r.id}/edit">✎ Edit</a>` : '')}
        ${k === 'samples' ? samplePayBtns(r) : ''}
        ${DOCNAME[k] ? '' : '<button type="button" data-pdf>Download PDF</button>'}
        ${actions(k, r, 1)}
        ${kebabHtml(k, r)}
      </div>
      ${(k === 'invoices' || k === 'samples') && r.status === 'Rejected' && r.rejected ? `<div class="rejbar" style="margin:8px 0 0"><span class="tag red">Rejected</span> ${esc(r.rejected.reason)} <span class="mute">· ${esc(who(r.rejected.by))}, ${esc(fmt(r.rejected.date))}</span></div>` : ''}
      ${k === 'samples' ? samplePayCard(r) : ''}
      ${k === 'invoices' ? collectPanel(r) : ''}
      ${(k === 'quotes' && r.status !== 'Declined') || (k === 'samples' && r.status === 'Approved') ? prodPanel(r) : ''}
      ${k === 'samples' && r.status === 'Approved' && r.approved ? `<div class="appbar" style="margin:8px 0 0"><span class="tag good">Approved</span> Approved by ${esc(who(r.approved.by))} on ${esc(fmt(r.approved.date))} ${['Shipped', 'Delivered'].includes(r.deliveryStatus) ? '' : '— with the ' + esc(locName(r.team) || 'sample') + ' team'}. Ready to send PDF, and invoice.${r.deliveryStatus && r.deliveryStatus !== 'Not Dispatched' ? ` · Delivery: <b>${esc(r.deliveryStatus)}</b>${r.courier ? ` (${esc(r.courier)}${r.tracking ? ' · ' + esc(r.tracking) : ''})` : ''}` : ''}</div>` : ''}
      <div id="docView">${bodyHtml()}</div>
      ${(shipCard || linked) ? `<div class="docrel">${shipCard}${linked}</div>` : ''}
    </section></div>`;
  { const dr = $('#drows'); dr.scrollTop = docScroll[k] || 0; dr.onscroll = () => { docScroll[k] = dr.scrollTop }; dr.querySelector('.on, .sel, .active')?.scrollIntoView?.({ block: 'nearest' }) }
  $('#dq').oninput = e => { query = e.target.value; $('#drows').innerHTML = listHtml(query) };
  kebabWire(k, r);
}

// read-only page for one record, with everything linked to it
function view(k, id) {
  const m = M[k], r = mine(k).find(x => x.id === id);
  if (!r) return $('#main').innerHTML = '<p>Record not found.</p>';
  if (['quotes','invoices','samples'].includes(k)) return docSplit(k, r);
  const lined = LINED.includes(k);
  const show = x => ['rate','cost','value','amount'].includes(x.k) ? money(r[x.k]) : x.k === 'phone' ? phoneHtml(r[x.k]) : x.k === 'status' || x.k === 'stage' ? tag(k === 'invoices' ? invState(r) : r[x.k]) : esc(fmt(r[x.k]) || '—');
  const info = m.fields.filter(x => !(hideOwner() && x.k === 'owner')).map(x => `<div><div class="mute">${x.l}</div><div>${show(x)}</div></div>`).join('')
    + (k === 'leads' && (r.items?.length || r.amount) ? `<div><div class="mute">${r.amount ? 'Quotation' : 'Items'}</div><div>${esc(itemText(r))}</div></div>` : '')
    + (k === 'customers' ? [['Receivables', cell(k, 'receivable', r)], ...(can('creditnotes') ? [['Credit amount', money(sum(db.creditnotes.filter(c => c.customer === r.name), c => c.amount))]] : []), ['Unused credits', money(unused(r))]].map(([a, v]) => `<div><div class="mute">${a}</div><div><b>${v}</b></div></div>`).join('') : '');
  const info2 = info + (k === 'customers' && r.panCard ? [['PAN name on card', r.panCard.name], ['PAN date of birth / incorporation', r.panCard.dob ? fmt(r.panCard.dob) : ''], ["PAN father's name", r.panCard.father], ['PAN uploaded by', r.panCard.by + ', ' + fmt(r.panCard.date)]].filter(x => x[1]).map(([a, v]) => `<div><div class="mute">${a}</div><div>${esc(v)}</div></div>`).join('') : '');
  const table = (title, key, rows, cols) => !can(key) ? '' : `<h3>${title}</h3><div class="card scroll">${rows.length ? `<table><tr>${cols.map(c => `<th class="${isNum(c) ? 'num' : ''}">${LABEL[c] || esc(M[key].fields.find(x => x.k === c)?.l || c)}</th>`).join('')}</tr>${rows.map(o => `<tr>${cols.map(c => `<td class="${isNum(c) ? 'num' : ''}">${cell(key, c, o)}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="mute" style="padding:0 16px">None yet.</p>'}</div>`;
  const rel = (key, fn) => table(M[key].title, key, mine(key).filter(fn), M[key].cols.filter(c => !['customer','owner','vendor'].includes(c)));
  let extra = '';
  if (k === 'customers') {
    const addrTxt = a => { const s = a ? ['attention', 'street', 'city', 'state', 'pin', 'country', 'phone'].map(x => a[x]).filter(Boolean).join(', ') : ''; return s };
    const recAmt = (r.opening ? +r.opening : 0) + sum(db.invoices.filter(i => i.customer === r.name && i.status !== 'Draft'), balance);
    const crAmt = sum(db.creditnotes.filter(c => c.customer === r.name), c => c.amount);
    const ordCnt = mine('quotes').filter(o => o.customer === r.name && o.prod?.orderNo).length, smpCnt = mine('samples').filter(o => o.customer === r.name).length;
    const summary = `<div class="custSummary">
      <div class="card"><div class="mute">Receivables</div><b>${money(recAmt)}</b></div>
      <div class="card"><div class="mute">Unused Credits</div><b>${money(unused(r))}</b></div>
      ${can('creditnotes') ? `<div class="card"><div class="mute">Credit Notes</div><b>${money(crAmt)}</b></div>` : ''}
      <div class="card"><div class="mute">Activity</div><b>${ordCnt} Orders · ${smpCnt} Samples</b></div>
    </div>`;
    const acctPairs = [['Customer name', r.name], ['Company', r.company], ['Phone', phoneHtml(r.phone || r.mobile || r.work), 1], ['Email', r.email], hideOwner() ? null : ['Salesperson', r.owner], ['Place of supply', r.state], ['Payment terms', r.terms], ['GST treatment', r.gstTreatment], ['GSTIN', r.gstin], ['PAN', r.panCard?.number || r.pan], r.opening ? ['Opening balance', money(+r.opening)] : null, ['Customer type', r.type]].filter(Boolean);
    const acctCard = `<div class="card custPairGrid">${acctPairs.map(([a, v, html]) => `<div class="custPair"><span class="mute">${a}</span><div class="custPairVal">${html ? v : esc(v || '—')}</div></div>`).join('')}</div>`;
    const addrCard = custAddrCards(r);
    extra = ['samples','payments','creditnotes'].map(key => rel(key, o => o.customer === r.name)).join('')
      + (can('creditnotes','w') ? '<div class="actions" style="margin:12px 0 16px"><a class="btn" href="#/creditnotes/new">+ New Credit Note</a></div>' : '');
    $('#main').innerHTML = `<div class="head"><h1>${esc(r.name)}</h1>${k === 'leads' || k === 'customers' ? upBtn(r) + upSampleBtn(r) : ''}${actions(k, r)}
      ${can(k,'w') ? `<a class="btn primary" href="#/${k}/${r.id}/edit">✎ Edit</a>` : ''}${k === 'users' && canManageUser(r) ? `<button type="button" class="btn primary" data-muser="${esc(r.id)}">✎ Manage</button>` : ''}<a class="btn" href="#/${k}">Back</a></div>
      ${(can(k, 'w') || user.role === 'Accounts') ? `<div class="actions" style="margin:0 0 12px"><div class="kebab" style="margin-left:0;position:relative"><button type="button" id="kbtn" aria-label="More actions">⋮</button><div class="kmenu" id="kmenu" hidden style="left:0;right:auto">${r.panCard?.src ? '<button type="button" data-cact="panview">View PAN card</button>' : ''}<button type="button" data-cact="pan">${r.panCard ? 'Update PAN card' : 'Upload PAN card'}</button>${/Admin/.test(user.role) ? '<hr><button type="button" id="delc">Delete customer</button>' : ''}</div></div></div>` : ''}
      ${summary}${acctCard}${addrCard}${panBlock(r)}${r.gstCert?.src ? `<h3>GST Certificate</h3><div class="card" style="padding:12px 16px">${kycPreview(r.gstCert.src, 'GST certificate')}</div>` : ''}${requirementsHtml(r.name)}${extra}${timeline(r.name)}`;
  } else {
  if (lined) extra = `<div class="docstage"><div class="paper paper-z"><div class="ribbon ${docRibbonCls(docStatus(k, r))}">${esc(docRibbonText(docStatus(k, r)))}</div>${docSheet(k, r)}</div></div>`;
  if (k === 'items') extra = ['quotes','invoices'].map(key => table(M[key].title + ' with this item', key, mine(key).filter(o => o.lines.some(l => l.item === r.name)), ['date','number','customer','total'])).join('');
  if (k === 'vendors') extra = rel('bills', b => b.vendor === r.name) + rel('expenses', b => b.vendor === r.name);
  $('#main').innerHTML = `<div class="head"><h1>${esc(r.number || r.name || r.category || m.one)}</h1>${k === 'leads' ? upBtn(r) + upSampleBtn(r) : ''}${actions(k, r)}
    ${can(k,'w') ? `<a class="btn primary" href="#/${k}/${r.id}/edit">✎ Edit</a>` : ''}${k === 'users' && canManageUser(r) ? `<button type="button" class="btn primary" data-muser="${esc(r.id)}">✎ Manage</button>` : ''}<a class="btn" href="#/${k}">Back</a></div>
    ${lined ? extra : ''}<div class="card form info">${info2}</div>${k === 'payments' && payShots(r.shot).length ? `<div class="card" style="padding:12px 16px;margin-top:12px"><b>Payment screenshot${payShots(r.shot).length > 1 ? 's' : ''}</b>${renderShotsHtml(r.shot)}</div>` : ''}${lined ? (k === 'invoices' ? rel('payments', p => p.invoice === r.number) + rel('creditnotes', p => p.invoice === r.number) : '') : extra}${k === 'leads' ? requirementsHtml(r.name) + docsOf(r.name) + timeline(r.name) : ''}`;
  }
  if (k === 'customers' && $('#kbtn')) {
    $('#kbtn').onclick = e => { e.stopPropagation(); $('#kmenu').hidden = !$('#kmenu').hidden };
    document.addEventListener('click', ev => { if (!ev.target.closest('.kebab') && $('#kmenu')) $('#kmenu').hidden = true });
    $('#kmenu').querySelector('[data-cact=pan]').onclick = () => panDialog(r);
    const pv = $('#kmenu').querySelector('[data-cact=panview]'); if (pv) pv.onclick = () => panView(r);
  }
  if ($('#delc')) $('#delc').onclick = async () => {
    if (LINED.some(t => db[t].some(d => d.customer === r.name))) return alert('This customer has transactions, so it cannot be deleted.');
    if (await ask('Delete this customer?')) { db.customers = db.customers.filter(x => x.id !== id); save(); location.hash = '#/customers' }
  };
}

const editable = k => M[k].fields.filter(x => k !== 'leads' || !['stage','reason'].includes(x.k));
// short forms are grouped under headings; [heading, field keys]
const SECTIONS = {
  leads: [['Contact', ['name','phone']], ['Lead details', ['source','segment','owner']], ['Notes', ['notes']]],
  items: [['Product', ['name','type','unit','hsn','description']], ['Pricing and tax', ['rate','cost','tax','stock']]],
  vendors: [['Vendor', ['name','gstin']], ['Contact', ['phone','email','address']]],
  settings: [['Company', ['company','gstin','state','phone','address']], ['Bank & UPI (shown on invoices)', ['bank']], ['Sales rules', ['discountLimit']]]
};
const HINT = { name: 'Business or person name', phone: '10-digit mobile number', notes: 'What did they ask about?' };
function formBody(k, r, off) {
  const fields = editable(k).filter(x => !(hideOwner() && x.k === 'owner'));
  const field = x => {
    let html = input(x, r[x.k], off);
    if (k === 'leads' && HINT[x.k]) html = html.replace(' name=', ` placeholder="${HINT[x.k]}" name=`);
    return `<label class="${x.t === 'area' ? 'wide' : ''}">${x.l}${x.r ? ' <b class="req">*</b>' : ''}${html}</label>`;
  };
  const groups = SECTIONS[k] || [['', fields.map(x => x.k)]];
  return groups.map(([title, keys]) => `${title ? `<h3 class="section">${title}</h3>` : ''}<div class="form">${keys.filter(key => fields.some(x => x.k === key)).map(key => field(fields.find(x => x.k === key))).join('')}</div>`).join('');
}
function form(k, id, preset) {
  const m = M[k];
  const old = id === 'new' ? null : mine(k).find(r => r.id === id);
  if (id !== 'new' && !old) return $('#main').innerHTML = '<p>Record not found.</p>';
  if (!old && !can(k,'w')) return location.hash = '#/' + k;
  if (k === 'customers' && can(k,'w')) return customerForm(old, preset);
  if (k === 'quotes') {
    if (old && !canEditQuote(old) && !canEditOrder(old)) return location.hash = '#/quotes/' + old.id;
    return docForm(k, old, preset);
  }
  if (k === 'payments' && can('payments', 'w')) return paymentForm(old, preset);
  if (k === 'samples') {
    if (old && !canEditSample(old)) return location.hash = '#/samples/' + old.id;
    return docForm(k, old, preset);
  }
  if (k === 'invoices' && can(k,'w')) return docForm(k, old, preset);
  const r = structuredClone(old || preset || blank(k));
  const off = !can(k,'w');
  const lined = LINED.includes(k);
  $('#main').innerHTML = `<div class="head ${lined ? '' : 'neat'}"><h1>${k === 'settings' ? 'Settings' : old ? esc(old.number || old.name || m.one) : 'New ' + m.one}</h1>
    </div>
    <form class="card ${lined ? '' : 'neat'}" id="f">${formBody(k, r, off)}${k === 'payments' && !old ? `<div class="rform" style="margin-top:12px"><label>Payment check *<select name="verify"><option value="full">Received in full</option><option value="partial">Received partially</option><option value="reject">Not received (reject)</option></select></label><label>Accounts note (required if rejecting)<input name="vnote" placeholder="e.g. credited on 11/12, UTR matches"></label></div>` : ''}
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

  $('#f').onsubmit = async e => {
    e.preventDefault();
    if (off) return;
    // read header fields from the header grid only: line inputs reuse names such as rate and tax
    editable(k).forEach(x => { const el = e.target.querySelector(`.form [name="${x.k}"]`); if (el) r[x.k] = el.value.trim() });
    if (hideOwner() && !r.owner && 'owner' in r === false) r.owner = user.name;
    if (k === 'payments' && !old && e.target.elements.verify) {
      const vf = e.target.elements.verify.value, note = e.target.elements.vnote.value.trim(), inv0 = db.invoices.find(i => i.number === r.invoice);
      if (vf === 'reject') { if (!note) return alert('Add the reason for rejecting the payment.'); inv0.rejected = { reason: note, by: user.name, role: user.role, date: day(0) }; save(); location.hash = '#/invoices/' + inv0.id; return }
      r.verified = { by: user.name, date: day(0), status: vf, note };
    }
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
      if (+r.amount > open && !await ask(`${money(+r.amount - open)} is more than the balance. Keep it as unused credit for this customer?`)) return;
      r.customer = inv.customer;
    }
    if (k === 'users' && old?.id === user.id && (r.role !== old.role || r.status !== 'Active')) return alert('You cannot change your own role or status.');
    if (k === 'users' && user.role !== 'Super Admin' && (r.role === 'Super Admin' || old?.role === 'Super Admin')) return alert('Only a Super Admin can manage Super Admins.');
    if (old && ['customers','vendors','items','users'].includes(k) && old.name !== r.name) rename(k, old.name, r.name);
    if (k === 'leads') log(r, old ? 'Lead details updated' : `Lead added from ${r.source}`);
    if (old) Object.assign(db[k].find(x => x.id === id), r); else db[k].push({ ...r, id: k[0] + Date.now() });
    if (k === 'payments') syncOrderPay();
    if (k === 'payments') { const pc = db.customers.find(x => x.name === r.customer); if (pc) delete pc.prospect }
    if (k === 'payments') leadStage(r.customer, 'Won', received(db.invoices.find(i => i.number === r.invoice)), r.date);
    save();
    if (k === 'settings') { alert('Saved.'); return route() }
    location.hash = k === 'payments' || k === 'creditnotes' ? '#/invoices/' + db.invoices.find(i => i.number === r.invoice).id : '#/' + k;
  };
  if ($('#del')) $('#del').onclick = async () => {
    if (k === 'users' && (old.id === user.id || old.role === 'Super Admin')) return alert('This user cannot be deleted.');
    const used = (k === 'customers' && LINED.some(t => db[t].some(d => d.customer === old.name))) || (k === 'invoices' && [...db.payments, ...db.creditnotes].some(p => p.invoice === old.number));
    if (used) return alert('This record is used in other transactions, so it cannot be deleted.');
    if (await ask('Delete this record?')) { db[k] = db[k].filter(x => x.id !== id); save(); location.hash = '#/' + ({ payments: 'invoices', creditnotes: 'customers' }[k] || k) }
  };
}
function rename(k, from, to) {
  // clock ins and pay slips are filed under the employee's name
  if (k === 'users') [...(db.attendance || []), ...(db.payslips || []), ...(db.faces || []), ...(db.attRequests || [])].forEach(r => { if (r.name === from) r.name = to });
  const key = { customers: 'customer', vendors: 'vendor', items: 'item', users: 'owner' }[k];
  Object.values(db).flat().forEach(r => {
    if (k === 'items') r.lines?.forEach(l => { if (l.item === from) l.item = to });
    else if (r[key] === from) r[key] = to;
  });
}

document.addEventListener('change', e => {
  const p = e.target.closest('[data-paystat]'); if (!p) return;
  const inv = db.invoices.find(i => i.id === p.dataset.paystat); if (!inv) return;
  if (p.value) inv.payStatus = p.value; else delete inv.payStatus;
  save(); route();
});
const DISP_STATUS = ['Pending Dispatch', 'Not Dispatched', 'To Pack', 'Packed', 'Shipped', 'Delivered', 'Returned'];
const DISP_TYPES = ['Door Delivery', 'Godown / Pickup', 'Transport (TOPAY)', 'Hand Delivery', 'Courier'];
function openDispatchApprove(s, editOnly) {
  const prev = [...db.samples, ...db.challans].filter(x => x.customer === s.customer && x.courier).map(x => x.courier);
  const recs = [...new Set([...prev.filter(c => COURIERS.includes(c)), 'Anjani'])];
  const defCourier = s.courier || recs[0];
  const defStatus = s.deliveryStatus && s.deliveryStatus !== 'Not Dispatched' ? s.deliveryStatus : 'Pending Dispatch';
  const opts = (list, val) => [...new Set(val && !list.includes(val) ? [val, ...list] : list)].map(x => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const d = document.createElement('dialog');
  d.className = 'dispDlg';
  d.innerHTML = `<form class="dispForm">
    <div class="dispHead"><b>Dispatch Details</b><button type="button" data-close aria-label="Close">✕</button></div>
    <div class="dispBody">
      <div class="dispRec"><div class="dispRecLbl">RECOMMENDED — CONFIRMED FOR THIS ADDRESS</div>
        <div class="dispRecRow">${recs.map(c => `<button type="button" class="recPill ${c === defCourier ? 'on' : ''}" data-pickc="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
      <div class="dispGrid">
        <label>Status<select name="deliveryStatus" autofocus>${opts(DISP_STATUS, defStatus)}</select></label>
        <label>Courier<select name="courier">${opts(COURIERS, defCourier)}</select></label>
        <label>Tracking No<input name="tracking" value="${esc(s.tracking || '')}" placeholder="Enter tracking no"></label>
        <label>Dispatch Date<input type="date" name="dispatchDate" value="${esc(s.dispatchDate || day(0))}"></label>
        <label>Actual Delivery Date<input type="date" name="deliveryDate" value="${esc(s.deliveryDate || '')}"></label>
        <label>Delivery Type<select name="deliveryType">${opts(DISP_TYPES, s.deliveryType || 'Door Delivery')}</select></label>
      </div>
    </div>
    <div class="dispFoot"><button type="submit" class="dispSave primary">${editOnly ? 'Save Shipping Details' : 'Save Dispatch Status'}</button></div>
  </form>`;
  document.body.append(d);
  d.onclick = e => {
    const p = e.target.closest('[data-pickc]');
    if (p) {
      d.querySelector('[name=courier]').value = p.dataset.pickc;
      d.querySelectorAll('[data-pickc]').forEach(x => x.classList.toggle('on', x === p));
    }
    if (e.target === d || e.target.closest('[data-close]')) d.close();
  };
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([k, val]) => [k, val.trim()]));
    Object.assign(s, v);
    if (!editOnly) {
      s.status = 'Approved'; delete s.rejected;
      s.approved = { by: user.name, role: user.role, date: day(0), seen: false, popupShown: false };
    }
    s.followup ||= s.deliveryDate || s.dispatchDate || day(1);
    s.callReason ||= 'Check if sample was delivered to ' + s.customer;
    s.deliveryChecked = false;
    save(); d.close(); route();
  };
  d.onclose = () => d.remove();
  d.showModal();
}
document.addEventListener('click', async e => {
  const se = e.target.closest('[data-seditship]');
  if (se) { const s = db.samples.find(x => x.id === se.dataset.seditship); if (s) return openDispatchApprove(s, true) }
  const sa = e.target.closest('[data-sapprove]'), sr = e.target.closest('[data-sreject]');
  if (sa || sr) {
    const s = db.samples.find(x => x.id === (sa || sr).dataset[sa ? 'sapprove' : 'sreject']); if (!s) return;
    if (sa) return accountsDialog(s);
    return popup('Reject ' + s.number, [['reason', 'Reason for rejection', 'text', 1, '']], v => {
      s.status = 'Rejected'; delete s.approved;
      s.rejected = { reason: v.reason.trim(), by: user.name, role: user.role, date: day(0) };
      save(); route();
    });
  }
  const sdm = e.target.closest('[data-sdmark]'), sdr = e.target.closest('[data-sdrem]'), sdc = e.target.closest('[data-sdcheck]');
  if (sdm || sdr || sdc) {
    const s = db.samples.find(x => x.id === (sdm || sdr || sdc).dataset[sdm ? 'sdmark' : sdr ? 'sdrem' : 'sdcheck']); if (!s) return;
    if (sdm) { s.deliveryStatus = 'Delivered'; s.followup ||= day(1); s.callReason ||= 'Confirm sample delivery & collect feedback'; s.deliveryChecked = false; save(); return route() }
    if (sdc) { s.deliveryChecked = true; save(); return route() }
    return popup('Sample Delivery Call Reminder', [['followup', 'Call date', 'date', 1, s.followup || day(1)], ['followupTime', 'Time', 'time', 0, s.followupTime || defRemTime()], ['callReason', 'Reason to call', 'text', 1, s.callReason || 'Check if sample was delivered to customer']], v => {
      Object.assign(s, v); s.deliveryChecked = false; save(); route();
    });
  }
  const rj = e.target.closest('[data-reject]'), un = e.target.closest('[data-unreject]');
  if (rj || un) {
    const inv = db.invoices.find(i => i.id === (rj || un).dataset[rj ? 'reject' : 'unreject']); if (!inv) return;
    if (un) { delete inv.rejected; save(); return route() }
    return popup('Reject ' + inv.number, [['reason', 'Reason (short)', 'text', 1, '']], v => { inv.rejected = { reason: v.reason.trim(), by: user.name, role: user.role, date: day(0) }; save(); route() });
  }
  const b = e.target.closest('[data-to]'); if (!b) return;
  const { to, from, id } = b.dataset, src = db[from].find(r => r.id === id);
  if (from === 'leads') return startStage(src, 'Quotation Sent');
  if (to === 'invoices' && from === 'quotes') { const ex = invoicesOf(src); if (ex.length && !await ask(src.number + ' already has ' + (ex.length > 1 ? ex.length + ' invoices' : 'invoice ' + ex[0].number) + '. Create another invoice for the same quotation?')) return }
  const r = blank(to);
  if (from === 'leads') Object.assign(r, { name: src.name, phone: src.phone, owner: src.owner });
  else if (to === 'payments' || to === 'creditnotes') { Object.assign(r, { invoice: src.number, amount: balance(src) }) }
  else {
    Object.assign(r, { customer: src.customer, owner: src.owner, discount: src.discount, lines: structuredClone(src.lines) });
    if (src.shipTo) r.shipTo = { ...src.shipTo }; if (src.billTo) r.billTo = { ...src.billTo };
    if (to === 'challans') r.lines = r.lines.filter(l => l.header === undefined);
    ['reference','subject','notes','terms','taxType','taxRate','adjustment','adjustmentLabel'].forEach(n => { if (src[n] !== undefined) r[n] = src[n] });
  }
  if (from === 'quotes' && to === 'samples') r.reference = r.fromQuote = src.number;
  if (to === 'invoices') r.status = 'Draft';
  if (to === 'invoices' && from === 'quotes') { r.quote = src.number; r.reference = src.number }
  if (to === 'invoices' && from === 'samples') { r.sample = src.number; r.reference = src.number }
  pending = { k: to, r };
  if (from === 'leads') after = { back: location.hash };
  location.hash = `#/${to}/new`;
});

const receivables = () => mine('invoices').filter(i => i.status !== 'Draft');
const openLead = l => !CLOSED.includes(l.stage);
const card = (t, v, s = '') => `<div class="card"><div class="mute">${t}</div><div class="big">${v}</div><div class="mute">${s}</div></div>`;
const columns = (title, pairs) => { const max = Math.max(1, ...pairs.map(p => p[1])); return `<div class="card"><b>${title}</b><div class="cols">${pairs.map(([a, v]) => `<div title="${money(v)}"><small>${v ? '₹' + Number(v).toLocaleString('en-IN', { notation: 'compact', maximumFractionDigits: 1 }) : ''}</small><i style="height:${Math.max(0, v / max * 110)}px"></i><span>${esc(a)}</span></div>`).join('')}</div></div>` };
const drillChart = (html, kind) => html.replace('class="card"', `class="card" data-chart="${kind}"`);
const months = () => [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return [d.toLocaleDateString('en-CA').slice(0, 7), d.toLocaleString('en', { month: 'short', year: '2-digit' })] });
const custPhone = name => { const c = db.customers.find(x => x.name === name); return c ? (c.mobile || c.phone || c.work || '') : '' };
const myApprovedSamples = () => (db.samples || []).filter(s => s.status === 'Approved' && s.approved && s.owner === user.name && !s.approved.seen);
const pendingApprovals = () => canApproveSample() ? (db.samples || []).filter(s => s.status === 'Pending Approval') : [];
const fmtTime = t => { if (!t) return ''; if (/[ap]\.?m/i.test(t)) return String(t).toUpperCase(); const [h, m] = t.split(':'); return `${(+h) % 12 || 12}:${m} ${+h < 12 ? 'AM' : 'PM'}` };
const CALLABLE = ['Lead Follow-up', 'Sample Delivered', 'Invoice Due', 'Custom', 'Quick'];
const recOf = (kind, id) => (kind === 'leads' ? db.leads : kind === 'samples' ? db.samples : kind === 'invoices' ? db.invoices : db.reminders).find(x => x.id === id);
function updatesHtml(kind, id) {
  const rows = (db.reminderLog || []).filter(x => x.kind === kind && x.recId === id).reverse();
  return `<h3>Reminder updates</h3>` + (rows.length ? `<ul class="timeline">${rows.map(x => `<li><div class="mute">${esc(fmt(x.date))} ${esc(x.time || '')} · ${esc(who(x.by))}</div>${x.status ? `<div>Status: ${esc(x.status)}</div>` : ''}<div>${esc(x.note)}</div>${x.next ? `<div class="mute">Postponed to ${esc(fmt(x.next.date))}${x.next.time ? ' ' + esc(fmtTime(x.next.time)) : ''}: ${esc(x.next.reason)}</div>` : ''}</li>`).join('')}</ul>` : '<p class="mute">No updates yet.</p>');
}
// "Call done": change status, say what happened, then either finish or postpone with a new reminder
function callDone(kind, id, after) {
  const rec = recOf(kind, id); if (!rec) return;
  const title = kind === 'leads' ? rec.name : kind === 'reminders' ? rec.title : `${rec.number} · ${rec.customer}`;
  const opts = kind === 'samples' ? DISP_STATUS : kind === 'invoices' ? PAYSTATUS : null;
  const cur = kind === 'leads' ? rec.stage : kind === 'samples' ? (rec.deliveryStatus || 'Not Dispatched') : kind === 'invoices' ? (rec.payStatus || '') : '';
  const prevReason = kind === 'leads' ? (rec.reminder || rec.reason || '') : kind === 'samples' ? rec.callReason || '' : kind === 'invoices' ? rec.remindReason || '' : rec.reason || '';
  const d = document.createElement('dialog');
  d.className = 'callDlg';
  let note = '', status = cur, finished = false;
  const step1 = () => `<form id="c1"><header><b>Call completed</b><span class="mute">${esc(title)}</span></header><div class="cbody">
    ${opts ? `<label>Change status<select name="status">${kind === 'invoices' ? '<option value="">No change (auto)</option>' : ''}${opts.map(o => `<option ${o === status ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>` : ''}
    <label>Description <textarea name="note" rows="3" required placeholder="What was discussed?">${esc(note)}</textarea></label></div>
    <footer><button class="primary">Save</button><button type="button" data-post>Postpone</button><button type="button" data-cancel>Cancel</button></footer></form>`;
  const step2 = () => `<form id="c2"><header><b>New reminder</b><span class="mute">${esc(title)}</span></header><div class="cbody">
    <div class="two"><label>Date <input type="date" name="date" min="${day(0)}" value="${day(1)}" required></label><label>Time * <input type="time" name="time" value="${defRemTime()}" required></label></div>
    <label>Reason to call (optional) <input name="reason" value="${esc(prevReason)}"></label></div>
    <footer><button class="primary">Save reminder</button><button type="button" data-back>Back</button></footer></form>`;
  const finish = next => {
    const changed = !!opts && status !== cur, when = next ? `${fmt(next.date)}${next.time ? ' ' + fmtTime(next.time) : ''}` : '';
    const text = `Call done${changed ? ` · status ${cur || 'auto'} → ${status || 'auto'}` : ''} · ${note}${next ? ` · postponed to ${when}` : ''}`;
    let go = null;
    if (kind === 'leads') {
      if (changed) {
        if (status === 'Quotation Sent' || status === 'Won' || status === 'Sample Sent') go = () => startStage(rec, status);
        else { Object.assign(rec, { stage: status, reason: note, items: [], amount: '', stageDate: '', stageValue: '' }); if (CLOSED.includes(status)) rec.followup = rec.reminder = '' }
      }
      if (next && !CLOSED.includes(rec.stage)) Object.assign(rec, { followup: next.date, followupTime: next.time, reminder: next.reason });
      else rec.followup = rec.followupTime = rec.reminder = '';
      log(rec, text);
    } else if (kind === 'samples') {
      if (changed) rec.deliveryStatus = status;
      if (next) Object.assign(rec, { followup: next.date, followupTime: next.time, callReason: next.reason, deliveryChecked: false }); else rec.deliveryChecked = true;
    } else if (kind === 'invoices') {
      if (changed) { if (status) rec.payStatus = status; else delete rec.payStatus }
      if (next) Object.assign(rec, { remindOn: next.date, remindTime: next.time, remindReason: next.reason, remindDone: false }); else rec.remindDone = true;
    } else {
      if (next) Object.assign(rec, { date: next.date, time: next.time, reason: next.reason }); else rec.done = true;
    }
    (db.reminderLog ||= []).push({ id: 'rl' + Date.now(), kind, recId: id, date: day(0), time: stamp(), by: user.name, status: changed ? `${cur || 'auto'} → ${status || 'auto'}` : '', note, next: next || null });
    save(); finished = true; d.close();
    go ? go() : after?.();
  };
  d.innerHTML = step1();
  d.onclick = e => {
    if (e.target.closest('[data-cancel]') || e.target === d) d.close();
    if (e.target.closest('[data-back]')) d.innerHTML = step1();
    if (e.target.closest('[data-post]')) {
      const f = d.querySelector('#c1'); if (!f.reportValidity()) return;
      note = f.note.value.trim(); if (f.status) status = f.status.value;
      d.innerHTML = step2();
    }
  };
  d.onsubmit = e => {
    e.preventDefault();
    if (e.target.id === 'c1') { note = e.target.note.value.trim(); if (e.target.status) status = e.target.status.value; if (!note) return; finish(null) }
    else { if (clashAlert(e.target.date.value, e.target.time.value, kind + ':' + id)) return; finish({ date: e.target.date.value, time: e.target.time.value, reason: e.target.reason.value.trim() }) }
  };
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
// ---------- Production: approval, dispatch photos, delivery and issues ----------
const PSTEPS = ['Draft', 'Sent for Approval', 'Approved', 'Dispatched', 'Delivered'];
const PSTEP_LABEL = { 'Sent for Approval': 'With Operations', 'With Accounts': 'With Accounts', Approved: 'Order approved · to dispatch' };
const lrName = r => isSample(r) ? 'Courier details' : 'Delivery receipt';
const PHOTO_SLOTS = [['ready', 'Ready Qty'], ['bundle', 'Bundle (after package)'], ['transport', 'At Transport (bundle dispatched)'], ['lr', 'Delivery receipt']];
const isSample = r => /^SMP/.test(r?.number || '');
const findProd = id => (db.quotes || []).find(x => x.id === id) || (db.samples || []).find(x => x.id === id);
const prodStage = r => isSample(r) ? (r.status !== 'Approved' ? (r.status || 'Draft') : r.deliveryStatus === 'Delivered' ? 'Delivered' : ['Shipped', 'Dispatched'].includes(r.deliveryStatus) ? 'Dispatched' : 'Approved') : r.status === 'Confirmed' ? 'Approved' : (r.status || 'Draft');
function setStage(r, to) {
  if (!isSample(r)) { r.status = to; return }
  r.deliveryStatus = to === 'Delivered' ? 'Delivered' : 'Shipped';
  if (to === 'Delivered') { r.deliveryDate = day(0); r.followup = day(2); r.callReason ||= 'Confirm sample delivery & collect feedback'; r.deliveryChecked = false } else r.dispatchDate = day(0);
}
const isAdminRole = () => ['Super Admin', 'Admin'].includes(user.role);
const canApproveSO = () => ['Operations', 'Super Admin', 'Admin'].includes(user.role);
const canAccountsSO = () => ['Super Admin', 'Admin'].includes(user.role);
// parallel approval: once sent, BOTH Operations (order/dispatch) and Accounts (payment) review at the same time
const opsApproved = o => !!o.prod?.approvedBy || ['With Accounts', 'Approved', 'Confirmed', 'Dispatched', 'Delivered', 'Closed'].includes(o.status);
const acctApproved = o => !!o.prod?.accountsBy || !o.prod?.acctPending && ['Approved', 'Confirmed', 'Dispatched', 'Delivered', 'Closed'].includes(o.status);
const needsOpsOnQuote = o => canApproveSO() && ['Sent for Approval', 'On Hold'].includes(o.status) && !opsApproved(o);
const needsAcctOnQuote = () => false;   // Operations checks the payment while approving
const waitsForMe = o => needsOpsOnQuote(o) || needsAcctOnQuote(o);
const samplePendingRow = s => canApproveSample() && s.status === 'Pending Approval';
const sampleWorkRow = s => user.role === 'Sample Head' ? (s.status === 'With Sample Head' || needsDetails(s)) : user.role === 'Operations' ? (s.status === 'With Sample Head' || needsDetails(s) || (s.status === 'Approved' && s.deliveryStatus !== 'Delivered')) : myTeam() ? s.status === 'Approved' && s.deliveryStatus !== 'Delivered' && !s.prod?.submitted : false;
const rowWaitsForMe = (k, r) => (k === 'quotes' && waitsForMe(r)) || (k === 'samples' && (samplePendingRow(r) || sampleWorkRow(r))) || (k === 'invoices' && canAccountsSO() && r.collect?.status === 'submitted');
const awaitingApproval = () => (db.quotes || []).filter(waitsForMe).length;
const toInvoice = () => 0;
const isOpsTeam = () => ['Operations', 'Super Admin', 'Admin'].includes(user.role);
const canPhoto = r => ['Operations', 'Super Admin', 'Admin'].includes(user.role) || (!!myTeam() && (!r || !r.team || String(r.team).startsWith(myTeam())));
const canDetails = r => r && isSample(r)
  ? ['Sample Head', 'Operations', 'Super Admin', 'Admin'].includes(user.role)
  : ['Operations', 'Super Admin', 'Admin'].includes(user.role);
const isDispatchTeam = () => ['Operations', 'Super Admin', 'Admin'].includes(user.role);
function prodVisible(r) {
  const st = r.status === 'Confirmed' ? 'Approved' : (r.status || 'Draft');
  if (myTeam()) return ['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(st) && String(r.team || '').startsWith(myTeam());
  if (user.role === 'Operations') return !['Draft', 'Sent', 'Declined', 'Rejected'].includes(st);
  return true;
}
const shrink = file => new Promise((res, rej) => {
  const fr = new FileReader(); fr.onerror = rej;
  fr.onload = () => {
    const img = new Image(); img.onerror = rej;
    img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', 0.6)) };
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
});
const ptime = (d, t) => { const m = /(\d{1,2}):(\d{2})\s*([ap]m)?/i.exec(t || ''); let h = m ? +m[1] : 0; if (m && m[3]) h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0); return new Date(d + 'T00:00:00').getTime() + (h * 60 + (m ? +m[2] : 0)) * 60000 };
const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); if (h < 24) return h + ' h ' + (m % 60) + ' min'; return Math.floor(h / 24) + ' day' + (h >= 48 ? 's' : '') + ' ' + (h % 24) + ' h' };
const issueRes = i => { if (i.status !== 'Completed') return null; const lg = [...(i.log || [])].reverse().find(l => /^Resolved/.test(l.action)) || {}; const r = i.resolution || {}; return { by: r.by || lg.by || '—', role: r.role || '', date: r.date || lg.date, time: r.time || lg.time, note: r.note || lg.note || '' } };
function resolveIssue(i, after) {
  popup('Resolve issue · ' + i.so, [['note', 'What was done to resolve it', 'area', 1, '']], v => { i.status = 'Completed'; i.resolution = { by: user.name, role: user.role, date: day(0), time: stamp(), note: v.note.trim() }; (i.log ||= []).push({ by: user.name, date: day(0), time: stamp(), action: 'Resolved', note: v.note.trim() }); save(); after() }, null, after);
}
function reopenIssue(i, after) { i.status = 'Ongoing'; delete i.resolution; (i.log ||= []).push({ by: user.name, date: day(0), time: stamp(), action: 'Reopened' }); save(); after() }
function issueDetail(id) {
  const i = (db.issues || []).find(x => x.id === id); if (!i) return; const m = issueMeta(i), rs = issueRes(i);
  const row = (l, v) => `<div class="idRow"><span class="mute">${l}</span><b>${v}</b></div>`;
  const took = rs && rs.date ? dur(ptime(rs.date, rs.time) - ptime(i.date, i.time)) : '';
  document.querySelector('dialog.issueDlg')?.remove(); const d = document.createElement('dialog'); d.className = 'readyDlg issueDlg';
  d.innerHTML = `<div class="rdHead"><b>Issue · ${esc((findProd(i.soId)||{}).prod?.orderNo || i.so)}</b><button type="button" class="btn" data-rclose>Close</button></div>
    <div class="idGrid">${row('Status', i.status === 'Completed' ? '<span class="tag good">Resolved</span>' : '<span class="tag red">Ongoing</span>')}${row('Customer', esc(i.customer))}${row('Area', esc(m.area || '—'))}${row('Courier', esc(m.courier || '—'))}${row('LR No.', esc(((findProd(i.soId)||{}).prod?.lr||{}).tracking || '—'))}${row('Raised by', esc(who(i.by)) + (i.role ? ' (' + esc(i.role) + ')' : ''))}${row('Raised on', esc(fmt(i.date)) + ' ' + esc(i.time || ''))}</div>
    <div class="idBlock"><span class="mute">What was the issue</span><div>${esc(i.text)}</div></div>
    ${i.assignee ? `<div class="idBlock"><span class="mute">Assigned to</span><div>${esc(who(i.assignee))}</div></div>` : ''}${i.note ? `<div class="idBlock"><span class="mute">Notes</span><div>${esc(i.note)}</div></div>` : ''}${i.media?.length ? `<div class="issueMedia">${i.media.map(mediaTag).join('')}</div>` : ''}
    ${rs ? `<div class="idBlock good"><span class="mute">What was done to resolve it</span><div>${rs.note ? esc(rs.note) : '<span class="mute">No note was recorded</span>'}</div></div>
    <div class="idGrid">${row('Resolved by', esc(rs.by) + (rs.role ? ' (' + esc(rs.role) + ')' : ''))}${row('Resolved on', esc(fmt(rs.date)) + ' ' + esc(rs.time || ''))}${row('Time taken', esc(took || '—'))}</div>` : '<div class="mute" style="margin-top:8px">Not resolved yet.</div>'}
    ${(i.log || []).length ? `<div class="idBlock"><span class="mute">Activity</span>${i.log.map(l => `<div>${esc(l.action)} · ${esc(who(l.by))}, ${esc(fmt(l.date))} ${esc(l.time || '')}${l.note ? ' — ' + esc(l.note) : ''}</div>`).join('')}</div>` : ''}
    <div class="pdAct"><a class="btn" href="#/${findProd(i.soId)?.prod?.orderNo ? 'production' : 'quotes'}/${i.soId}" data-rclose>View order</a><button type="button" class="btn" data-rclose>Close</button></div>`;
  d.onclick = ev => { if (ev.target === d || ev.target.closest('[data-rclose]')) d.close() }; d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
const openIssues = () => (db.issues || []).filter(i => i.status !== 'Completed');
// Ready Qty form: tick the products that are ready, fill the packing details; a different quantity alerts Accounts and the salesperson
const readyRows = r => { const rd = r.prod?.ready?.lines || []; return (r.lines || []).filter(l => l.item).map(l => { const s = rd.find(x => x.item === l.item) || {}; return { item: l.item, ordered: +l.qty || 0, checked: !!s.checked, code: s.code || '', total: s.total ?? (+l.qty || 0), perBag: s.perBag || '', perBundle: s.perBundle || '', weight: s.weight || '' } }) };
const readyDiff = rows => rows.filter(x => !x.checked || +x.total !== +x.ordered).map(x => !x.checked ? `${x.item}: not ready (ordered ${x.ordered})` : `${x.item}: ordered ${x.ordered}, ready ${x.total}`);
const bundlesOf = x => +x.perBag > 0 && +x.perBundle > 0 ? Math.ceil((+x.total || 0) / (+x.perBag * +x.perBundle)) : '';
let readyFlash = '';
const needsDetails = r => { const ph = r.prod?.photos || {}; return ['Approved', 'Dispatched', 'Delivered'].includes(prodStage(r)) && ((ph.ready || []).length && !r.prod.ready && !isSample(r) || (ph.lr || []).length && !r.prod.lr) };
const dispatchTodo = () => myTeam() ? (db.quotes || []).filter(o => prodVisible(o) !== false && prodStage(o) === 'Approved').length : 0;
const fillCount = x => detailOrders().filter(o => !isSample(o) && (x === 'dispatches' ? prodStage(o) === 'Dispatched' : prodStage(o) === 'Approved')).length;
const detailOrders = () => [...(db.quotes || []), ...(db.samples || [])].filter(r => canDetails(r) && prodVisible(r) !== false && needsDetails(r));
const mismatchOrders = () => (db.quotes || []).filter(o => o.prod?.ready?.mismatch && !o.prod.ready.resolved && ['Approved', 'Confirmed', 'Dispatched'].includes(o.status) && (['Accounts', 'Super Admin', 'Admin'].includes(user.role) || o.owner === user.name));
const photoShareText = (r, slot) => {
  const lab = { ready: 'Ready Qty', bundle: 'Bundle', transport: 'At Transport', lr: lrName(r) }[slot], v = r.prod?.lr || {}, rd = r.prod?.ready;
  let t = r.customer + ' · Order ' + (r.prod?.orderNo || r.number) + '\n' + lab;
  if (slot === 'lr' && (v.tracking || v.courier)) t += '\n' + LRF.filter(([k]) => v[k] !== undefined && v[k] !== '').map(([k, l, ty]) => l + ': ' + (ty === 'date' ? fmt(v[k]) : v[k])).join('\n');
  if (slot === 'ready' && rd) t += '\n' + rd.lines.filter(x => x.checked).map(x => x.item + ': ' + x.total + ' pcs' + (x.weight ? ', ' + x.weight + ' kg' : '')).join('\n');
  return t;
};
async function sharePhoto(r, slot, p, how) {
  const text = photoShareText(r, slot);
  if (how === 'copy') return navigator.clipboard?.writeText(text).then(() => alert('Details copied.'), () => alert(text));
  if (how === 'wa') { let ph = custPhone(r.customer).replace(/\D/g, ''); if (ph.length === 10) ph = '91' + ph; return window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(text), '_blank', 'noopener') }
  try { const blob = await (await fetch(p.src)).blob(), file = new File([blob], r.number + '-' + slot + '.jpg', { type: blob.type || 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text, title: r.number });
    return navigator.share({ text, title: r.number }) } catch (e) { /* cancelled */ }
}
// photos added just before the form opened are dropped if the form is cancelled
function dropUnsaved(id, slot, srcs) {
  const r = findProd(id); if (!r || !srcs?.length || (slot === 'ready' ? r.prod?.ready : r.prod?.lr)) return;
  const list = r.prod?.photos?.[slot]; if (!list) return;
  r.prod.photos[slot] = list.filter(p => !srcs.includes(p.src)); unsendSample(r, slot); save(); route();
}
function openReadyDialog(id, fresh) {
  const r = findProd(id); if (!r) return;
  const st = prodStage(r), edit = canDetails(r) && ['Approved', 'Dispatched', 'Delivered'].includes(st), rd = r.prod?.ready;
  document.querySelector('dialog.readyDlg')?.remove();
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = '<div class="rdHead"><b>Ready Qty details · ' + esc(r.number) + '</b><button type="button" class="btn" data-rclose>Close</button></div>' + (r.prod?.photos?.ready?.length ? '<div style="margin:10px 0;text-align:center"><img src="' + r.prod.photos.ready.at(-1).src + '" alt="Ready Qty photo" style="max-width:100%;max-height:260px;border-radius:8px"></div>' : '') + (edit || rd ? readyFormInner(r, edit) : '<p class="mute">No ready quantity details yet.</p>');
  d.onclick = ev => { if (ev.target === d || ev.target.closest('[data-rclose]')) d.close() };
  d.onclose = () => { d.remove(); dropUnsaved(id, 'ready', fresh) }; document.body.append(d); d.showModal();
}
document.addEventListener('click', e => { const fb = e.target.closest('[data-fill]'); if (fb) { e.preventDefault(); e.stopPropagation(); const r = findProd(fb.dataset.fill); if (r) { const ph = r.prod?.photos || {}; return (ph.ready || []).length && !r.prod.ready && !isSample(r) ? openReadyDialog(r.id) : openLrDialog(r.id) } } const b = e.target.closest('[data-pdots]'); if (b) { e.stopPropagation(); openReadyDialog(b.dataset.pdots) } });
// Delivery receipt details: only the important fields from the courier bill
const LRF = [['courier', 'Courier', 'select'], ['tracking', 'LR No.', 'text'], ['freight', 'Total freight (₹)', 'number'], ['dispatch', 'Dispatch date', 'date']];
const lrCan = r => canDetails(r) && ['Approved', 'Dispatched', 'Delivered'].includes(prodStage(r));
function lrFormInner(r, edit) {
  const v = r.prod?.lr || {}, def = { dispatch: day(0) };
  if (!edit) return v.tracking || v.courier ? `<div class="lrGrid ro">${LRF.filter(([k]) => v[k] !== undefined && v[k] !== '').map(([k, l, t]) => `<div><span>${l}</span><b>${esc(t === 'date' ? fmt(v[k]) : v[k])}</b></div>`).join('')}</div><div class="mute">Saved by ${esc(v.by || '')}, ${esc(fmt(v.date || ''))}</div>` : '<p class="mute">No courier details yet.</p>';
  return `<div class="lrForm" data-lrform="${r.id}"><div class="lrGrid">${LRF.map(([k, l, t]) => `<label>${l} *${t === 'select' ? `<select data-lf="${k}" required><option value="">Select</option>${COURIERS.map(c => `<option ${v[k] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : `<input type="${t}" ${t === 'number' ? 'min="0" step="any"' : ''} data-lf="${k}" required value="${esc(v[k] ?? def[k] ?? '')}">`}</label>`).join('')}</div><button type="button" class="primary" data-lrsave="${r.id}">Save ${isSample(r) ? 'courier' : 'receipt'} details</button>${v.by ? `<div class="mute">Last saved by ${esc(who(v.by))}, ${esc(fmt(v.date))}</div>` : ''}</div>`;
}
function openLrDialog(id, fresh) {
  const r = findProd(id); if (!r) return;
  document.querySelector('dialog.readyDlg')?.remove();
  const d = document.createElement('dialog'); d.className = 'readyDlg lrDlg';
  d.innerHTML = '<div class="rdHead"><b>' + lrName(r) + ' · ' + esc(r.number) + '</b><button type="button" class="btn" data-rclose>Close</button></div>' + (r.prod?.photos?.lr?.length ? `<div style="margin:10px 0;text-align:center"><img src="${r.prod.photos.lr.at(-1).src}" alt="${lrName(r)}" style="max-width:100%;max-height:260px;border-radius:8px;border:1px solid var(--line);cursor:zoom-in" onclick="window.open(this.src)"></div>` : '') + lrFormInner(r, lrCan(r));
  d.onclick = ev => { if (ev.target === d || ev.target.closest('[data-rclose]')) d.close() };
  d.onclose = () => { d.remove(); dropUnsaved(id, 'lr', fresh) }; document.body.append(d); d.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ldots]'); if (b) { e.stopPropagation(); return openLrDialog(b.dataset.ldots) }
  const sv = e.target.closest('[data-lrsave]'); if (!sv) return;
  const r = findProd(sv.dataset.lrsave), box = sv.closest('[data-lrform]'); if (!r) return;
  const v = {}; box.querySelectorAll('[data-lf]').forEach(i => { v[i.dataset.lf] = i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value.trim() });
  const missing = LRF.filter(([k]) => v[k] === '' || v[k] === undefined).map(x => x[1]);
  if (missing.length) return alert('Please fill: ' + missing.join(', '));
  const pr = r.prod ||= {}; pr.lr = { ...v, by: user.name, date: day(0) };
  (pr.details ||= {}).lr = `${v.courier || ''} LR ${v.tracking}${v.freight ? ', freight ₹' + v.freight : ''}`;
  save(); document.querySelector('dialog.readyDlg')?.close(); route(); alert(lrName(r) + ' saved.');
});
const readyOpen = new Set();
document.addEventListener('toggle', e => { const id = e.target.dataset?.rdet; if (id) e.target.open ? readyOpen.add(id) : readyOpen.delete(id) }, true);
function readyForm(r, edit) {
  const has = (r.prod?.photos?.ready || []).length > 0, rd = r.prod?.ready;
  if (!has) return `<div class="mute">Upload the Ready Qty photo to add the details.</div>`;
  if (!edit && !rd) return '<div class="mute">No ready quantity details yet.</div>';
  return `<details class="rdet" data-rdet="${r.id}" ${readyOpen.has(r.id) ? 'open' : ''}><summary class="btn">${edit ? (rd ? 'Update details' : 'Add details') : 'View details'}</summary>${readyFormInner(r, edit)}</details>`;
}
function readyFormInner(r, edit) {
  const rd = r.prod?.ready, rows = readyRows(r);
  if (!edit) return rd ? `<div class="rform ro"><div class="mute">${esc(r.number)} · ${esc(r.customer)} · ${esc(fmt(rd.date))} · by ${esc(who(rd.by))}</div><table><tr><th>Product</th><th>Ready</th><th>Code</th><th>Total pcs</th><th>Pcs/bag</th><th>Bags/bundle</th><th>Bundles</th><th>Weight (kg)</th></tr>${rows.map(x => `<tr class="${!x.checked || +x.total !== +x.ordered ? 'diff' : ''}"><td>${esc(x.item)}<div class="mute">ordered ${x.ordered}</div></td><td>${x.checked ? '✔' : '✘'}</td><td>${esc(x.code) || '—'}</td><td>${x.checked ? x.total : '—'}</td><td>${x.perBag || '—'}</td><td>${x.perBundle || '—'}</td><td>${bundlesOf(x) || '—'}</td><td>${x.weight || '—'}</td></tr>`).join('')}</table></div>` : '<div class="mute">No ready quantity details yet.</div>';
  return `<div class="rform" data-rform="${r.id}"><div class="rhead"><label>Date<input type="date" data-rdate value="${esc(rd?.date || day(0))}"></label><label>Order<input value="${esc(r.number + ' · ' + r.customer)}" readonly></label></div>
    <table><tr><th></th><th>Product</th><th>Code</th><th>Total pcs</th><th>Pcs / bag</th><th>Bags / bundle</th><th>Bundles</th><th>Bundle weight (kg)</th></tr>
    ${rows.map((x, i) => `<tr data-ri="${i}" data-ordered="${x.ordered}"><td><input type="checkbox" data-rf="chk" ${x.checked ? 'checked' : ''} aria-label="Ready"></td><td>${esc(x.item)}<div class="mute">ordered ${x.ordered}</div></td>
      <td data-l="Code"><input data-rf="code" value="${esc(x.code)}" placeholder="Code"></td><td data-l="Total pcs"><input type="number" min="0" data-rf="total" value="${x.total}"></td><td data-l="Pcs / bag"><input type="number" min="0" data-rf="perBag" value="${x.perBag}"></td><td data-l="Bags / bundle"><input type="number" min="0" data-rf="perBundle" value="${x.perBundle}"></td><td data-l="Bundles" data-rb>${bundlesOf(x) || '—'}</td><td data-l="Bundle weight (kg)"><input type="number" min="0" step="0.1" data-rf="weight" value="${x.weight}"></td></tr>`).join('')}</table>
    <div class="rwarn" hidden></div>${readyFlash === r.id ? '<div class="rok">✔ Ready quantity saved</div>' : ''}<button type="button" class="primary" data-rsave="${r.id}">${rd ? 'Update ready quantity' : 'Save ready quantity'}</button>${rd ? `<div class="mute">Last saved by ${esc(who(rd.by))}, ${esc(fmt(rd.date))} ${esc(rd.at || '')}</div>` : ''}</div>`;
}
function readyLive(box) {
  const diffs = [];
  box.querySelectorAll('tr[data-ri]').forEach(tr => {
    const g = n => tr.querySelector(`[data-rf=${n}]`), chk = g('chk').checked, tot = +g('total').value, ord = +tr.dataset.ordered, bag = +g('perBag').value, bun = +g('perBundle').value;
    tr.classList.toggle('diff', !chk || tot !== ord); tr.querySelector('[data-rb]').textContent = bag > 0 && bun > 0 ? Math.ceil(tot / (bag * bun)) : '—';
    if (!chk) diffs.push(tr.children[1].firstChild.textContent + ' is not ready'); else if (tot !== ord) diffs.push(tr.children[1].firstChild.textContent + ': ordered ' + ord + ', ready ' + tot);
  });
  const w = box.querySelector('.rwarn'); w.hidden = !diffs.length; w.innerHTML = diffs.length ? '⚠ Different from the order. Accounts and the salesperson will be alerted:<br>' + diffs.map(esc).join('<br>') : '';
}
document.addEventListener('input', e => { const b = e.target.closest?.('[data-rform]'); if (b) readyLive(b) });
document.addEventListener('change', e => { const b = e.target.closest?.('[data-rform]'); if (b) readyLive(b) });
document.addEventListener('click', e => {
  const sv = e.target.closest('[data-rsave]'); if (!sv) return;
  const r = findProd(sv.dataset.rsave), box = sv.closest('[data-rform]'); if (!r) return;
  const rows = [...box.querySelectorAll('tr[data-ri]')].map(tr => { const g = n => tr.querySelector(`[data-rf=${n}]`); return { item: tr.children[1].firstChild.textContent, ordered: +tr.dataset.ordered, checked: g('chk').checked, code: g('code').value.trim(), total: +g('total').value || 0, perBag: +g('perBag').value || '', perBundle: +g('perBundle').value || '', weight: +g('weight').value || '' } });
  if (!rows.some(x => x.checked)) return alert('Tick at least one product that is ready.');
  const diff = readyDiff(rows), pr = r.prod ||= {};
  pr.ready = { date: box.querySelector('[data-rdate]').value || day(0), by: user.name, at: stamp(), lines: rows, mismatch: diff.length > 0, diff, resolved: null };
  (pr.details ||= {}).ready = rows.filter(x => x.checked).map(x => `${x.item}: ${x.total} pcs${x.code ? ' (' + x.code + ')' : ''}${x.perBag ? ', ' + x.perBag + ' pcs/bag' : ''}${x.perBundle ? ', ' + x.perBundle + ' bags/bundle' : ''}${x.weight ? ', ' + x.weight + ' kg' : ''}`).join('\n');
  save(); document.querySelector('dialog.readyDlg')?.close(); route(); alert('Ready quantity saved.');
});
const canResolveQty = () => isDispatchTeam() || canApproveSO() || user.role === 'Accounts';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-qres]'); if (!b) return;
  const r = findProd(b.dataset.qres); if (!r?.prod?.ready) return;
  popup('Resolve quantity difference · ' + r.number, [['note', 'Note, e.g. customer agreed to the lower quantity', 'text', 0, '']], v => { r.prod.ready.resolved = { by: user.name, date: day(0), time: stamp(), note: v.note || '' }; (db.issues || []).filter(i => i.soId === r.id && i.status !== 'Completed').forEach(i => { i.status = 'Completed'; (i.log ||= []).push({ by: user.name, date: day(0), time: stamp(), action: 'Resolved', note: 'Quantity difference resolved' + (v.note ? ': ' + v.note : '') }); i.resolution = { by: user.name, role: user.role, date: day(0), time: stamp(), note: 'Quantity difference resolved' + (v.note ? ': ' + v.note : '') } }); save(); route() });
});
document.addEventListener('click', e => { const dt = e.target.closest('[data-idet2]'); if (dt) { e.preventDefault(); return issueDetail(dt.dataset.idet2) } const b = e.target.closest('[data-ires]'); if (!b || !isOpsTeam()) return; const i = (db.issues || []).find(x => x.id === b.dataset.ires); if (!i) return; if (i.status !== 'Completed') resolveIssue(i, route); else reopenIssue(i, route) });
document.addEventListener('click', e => { const b = e.target.closest('[data-oedit]'); if (b) { const r = findProd(b.dataset.oedit); if (r) approveDialog(r) } });
const prodOpen = new Set();
document.addEventListener('toggle', e => { const id = e.target.dataset?.pdrop; if (id) e.target.open ? prodOpen.add(id) : prodOpen.delete(id) }, true);
function dispatchInfo(r, st) {
  if (!['Dispatched', 'Delivered'].includes(st)) return '';
  const pr = r.prod || {}, lr = pr.lr || {};
  return ((pr.photos?.lr || []).length ? '<div class="pthumbs" style="margin:0 0 8px">' + pr.photos.lr.map((p, n) => '<div><img src="' + p.src + '" alt="LR receipt" data-pview="' + r.id + ':lr:' + n + '" style="width:auto;height:auto;max-width:100%;max-height:130px;cursor:pointer;display:block;border-radius:8px">' + (!canShareLR() ? '' : '<button type="button" class="btn primary" data-lrshare="' + r.id + ':' + n + '" style="margin-top:8px">Share with customer</button>') + '</div>').join('') + '</div>' : '<div class="mute" style="margin:0 0 8px">No LR photo yet</div>') + '<div class="card details" style="margin:8px 0">' + [['Dispatch date', lr.dispatch || pr.dispatchedDate ? fmt(lr.dispatch || pr.dispatchedDate) : ''], ['Courier', lr.courier], ['LR No.', lr.tracking], ['Freight', lr.freight ? money(+lr.freight) : ''], ['Dispatched by', pr.dispatchedBy], ...(st === 'Delivered' ? [['Delivered date', pr.deliveredDate ? fmt(pr.deliveredDate) : '']] : [])].map(([a, v]) => '<span class="mute">' + a + '</span><span>' + esc(v || '—') + '</span>').join('') + '<span></span><span><button type="button" class="btn" data-dcopy="' + r.id + '">Copy</button></span></div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dcopy]'); if (!b) return;
  const r = findProd(b.dataset.dcopy); if (!r) return;
  const pr = r.prod || {}, lr = pr.lr || {}, when = lr.dispatch || pr.dispatchedDate;
  const text = [['Order', pr.orderNo || r.number], ['Customer', r.customer], ['Dispatch date', when ? fmt(when) : ''], ['Courier', lr.courier], ['LR No.', lr.tracking], ['Freight', lr.freight ? money(+lr.freight) : '']].filter(x => x[1]).map(([a, v]) => a + ': ' + v).join('\n');
  navigator.clipboard?.writeText(text).then(() => { b.textContent = 'Copied' }, () => alert(text));
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lrshare]'); if (!b || !canShareLR()) return;
  const [id, n] = b.dataset.lrshare.split(':'), r = findProd(id), p = r?.prod?.photos?.lr?.[+n]; if (!p) return;
  // the share sheet can carry the photo; a WhatsApp link can only carry text
  sharePhoto(r, 'lr', p, navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }) ? 'sys' : 'wa');
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ssend]'); if (!b) return;
  const s = db.samples.find(x => x.id === b.dataset.ssend); if (!s) return;
  // paid or free not chosen yet (e.g. converted from a quote): pick it on the form
  if (!s.sampleType) { alert('Choose Paid or Free sample, then click Save.'); location.hash = '#/samples/' + s.id + '/edit'; return }
  const sent = () => {
    delete s.rejected;
    if (s.sampleType === 'Free') { s.status = 'With Sample Head'; (s.prod ||= {}).orderInfo = { pay: 'Free sample' } } else s.status = 'Pending Approval';
    leadStage(s.customer, 'Sample Sent', '', '', (s.lines || []).filter(l => l.item).map(l => ({ item: l.item, qty: l.qty })));
    save(); route();
  };
  const again = s.status === 'Rejected';
  if (s.sampleType === 'Free') sent(); else askPayment(s, sent, again ? 'Check the payment details, then resubmit for approval.' : undefined, again ? 'Resubmit' : undefined);
});
// the PDF library is fetched only when someone first asks for a download
// a fixed page width, however narrow the screen is
const pdfCopy = paper => { const c = paper.cloneNode(true); c.style.cssText = 'width:718px;max-width:718px;margin:0;border:0;box-shadow:none;background:#fff'; c.querySelector('.ribbon')?.remove(); return c };
let pdfLib;
const loadPdf = () => pdfLib ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  s.onload = () => ok(window.html2pdf); s.onerror = () => { pdfLib = null; s.remove(); no() };
  document.head.append(s);
});
async function downloadPdf(b) {
  const paper = document.querySelector('.paper'); if (!paper || b?.disabled) return;
  const rec = [...(db.samples || []), ...(db.quotes || []), ...(db.invoices || []), ...(db.challans || [])].find(x => x.id === location.hash.split('/')[2]);
  const name = String(rec?.prod?.orderNo || rec?.number || document.querySelector('#main h1')?.textContent || 'document').trim().replace(/[^\w.-]+/g, '-');
  // an uploaded document is saved as the file that was uploaded, never re-drawn from the screen (that cut off its edge)
  if (rec?.uploaded && rec.extFile && !(db.quotes.includes(rec) && paper.querySelector('.sodoc'))) {
    const a = document.createElement('a'); a.href = rec.extFile; a.download = rec.extFileName || name + '.pdf'; document.body.append(a); a.click(); a.remove(); return;
  }
  if (b) b.disabled = true;
  try {
    const make = await loadPdf();
    await make().set({ filename: name + '.pdf', margin: 8, image: { type: 'jpeg', quality: .95 },
      html2canvas: { scale: 2, useCORS: true, windowWidth: 800, scrollX: 0, scrollY: 0, ignoreElements: x => x.classList?.contains('ribbon') },
      jsPDF: { unit: 'mm', format: 'a4' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' } }).from(pdfCopy(paper)).save();
  } catch (err) { alert('Could not make the PDF. Check your internet connection and try again.') }
  if (b) b.disabled = false;
}
document.addEventListener('click', e => { const b = e.target.closest('#kpdf, [data-pdf]'); if (b) downloadPdf(b) });
const sampleInvoiceOf = s => (db.sampleinvoices || []).find(x => x.sample === s.number);
const canBillSample = s => can('invoices', 'w') && ['With Sample Head', 'Approved'].includes(s.status) && s.sampleType !== 'Free' && !sampleInvoiceOf(s);
function createSampleInvoice(s) {
  const existing = sampleInvoiceOf(s); if (existing) return existing;
  const next = Math.max(0, ...db.sampleinvoices.map(x => +x.number.split('-').pop() || 0)) + 1;
  const inv = { id: 'sinv' + Date.now(), number: 'SINV-' + String(next).padStart(4, '0'), date: day(0), sample: s.number, customer: s.customer, owner: s.owner, discount: s.discount || 0,
    lines: structuredClone(s.lines || []), subject: 'Sample order ' + s.number, notes: s.notes || '', terms: s.terms || '', payStatus: s.prod?.orderInfo?.pay || 'Not paid', by: user.name };
  ['taxType', 'taxRate', 'adjustment', 'adjustmentLabel'].forEach(n => { if (s[n] !== undefined) inv[n] = s[n] });
  db.sampleinvoices.push(inv);
  return inv;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sinv]'); if (!b) return;
  const s = db.samples.find(x => x.id === b.dataset.sinv); if (!s || !canBillSample(s)) return;
  const inv = createSampleInvoice(s); save();
  location.hash = '#/sampleinvoices/' + inv.id;
});
function sampleInvoicesPage(id) {
  const mineOnly = x => !isExec() || x.owner === user.name, made = db.sampleinvoices.filter(mineOnly), one = id && made.find(x => x.id === id);
  if (one) {
    $('#main').innerHTML = `<div class="head"><h1>${esc(one.number)}</h1><a class="btn" href="#/sampleinvoices">← All Sample Invoices</a></div>
      <div class="actions" style="margin:0 0 12px"><button type="button" id="kpdf" class="btn primary">Download PDF</button></div>
      <div class="docstage"><div class="paper">${docSheet('invoices', one)}</div></div>`;
    return;
  }
  const waiting = (db.samples || []).filter(canBillSample), shown = applyTabFilter('sampleinvoices', made);
  tabRedraw.sampleinvoices = () => sampleInvoicesPage();
  const table = (head, rows, none) => `<div class="card scroll">${rows.length ? `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>` : `<p class="mute" style="padding:16px">${none}</p>`}</div>`;
  $('#main').innerHTML = `<div class="head"><div class="headTitle"><h1>Sample Invoices</h1>${filterBtnHtml('sampleinvoices', made)}</div></div><div class="fltChips" data-tchips="sampleinvoices">${filterChipsHtml('sampleinvoices')}</div>`
    + (can('invoices', 'w') ? `<h3>Waiting for invoice</h3>` + table(['Sample', 'Date', 'Customer', 'Amount', ''], waiting.map(s => `<tr><td><a href="#/samples/${s.id}">${esc(s.number)}</a></td><td>${esc(fmt(s.date))}</td><td>${esc(s.customer)}</td><td>${money(totals(s).total)}</td><td><button class="primary" data-sinv="${s.id}">Make Sample Invoice</button></td></tr>`), 'No paid samples are waiting for an invoice.') : '')
    + `<h3>Sample invoices</h3>` + table(['Invoice', 'Date', 'Sample', 'Customer', 'Amount', 'Payment'], shown.map(x => `<tr><td><a href="#/sampleinvoices/${x.id}">${esc(x.number)}</a></td><td>${esc(fmt(x.date))}</td><td>${esc(x.sample)}</td><td>${esc(x.customer)}</td><td>${money(totals(x).total)}</td><td>${payDot(x.payStatus)}${esc(x.payStatus || '')}</td></tr>`), 'No sample invoices yet.');
}
// approved samples still waiting for this person to do something
const sampleTodo = () => (user.role === 'Sample Head' ? (db.samples || []) : user.role === 'Operations' || myTeam() ? mine('samples') : []).filter(sampleWorkRow);
// marks a sample approved and hands it to the chosen dispatch team
function finishSampleApprove(s, team, note) {
  Object.assign(s, { status: 'Approved', team, deliveryStatus: 'Not Dispatched', approved: { by: user.name, role: user.role, date: day(0), seen: false, popupShown: false } });
  Object.assign(s.prod ||= {}, { approvedBy: user.name, approvedDate: day(0) });
  const oi = s.prod.orderInfo ||= {};
  if (note) { oi.headNote = note; oi.headNoteBy = user.name } else { delete oi.headNote; delete oi.headNoteBy }
  delete s.prod.stock; delete s.rejected;
  if (s.prod.noQty?.length) s.prod.verified = { by: user.name, date: day(0), auto: true }; else delete s.prod.verified;
  leadStage(s.customer, 'Sample Approved');
}
function openSampleHeadApprove(s) {
  const noQty = s.prod?.noQty || [];
  const avail = SAMPLE_TEAMS.filter(t => !noQty.some(n => n.team === t));
  const curTeam = s.team && avail.includes(s.team) ? s.team : avail.length === 1 ? avail[0] : '';
  const itemsTxt = itemNames((s.lines || []).filter(l => l.item).map(l => `${l.item} × ${l.qty}`).join(', '));
  const d = document.createElement('dialog'); d.className = 'readyDlg approveDlg';
  d.innerHTML = `<form method="dialog"><b>Approve Sample · ${esc(s.number)}</b>
    <div class="mute">${esc(s.customer)}${itemsTxt ? ' · ' + esc(itemsTxt) : ''}</div>
    <div class="payopts"><span>Dispatch team *</span><div class="locOpts">${SAMPLE_TEAMS.map(t => {
      const no = noQty.some(n => n.team === t);
      return `<label class="payopt"${no ? ' style="opacity:.55;cursor:not-allowed"' : ''}><input type="radio" name="team" value="${esc(t)}" ${no ? 'disabled' : (curTeam === t ? 'checked' : '')} required>${esc(t)}${no ? ' <small class="mute">(Qty not with us)</small>' : ''}</label>`;
    }).join('')}</div></div>
    <label>Note to production team<textarea name="note" rows="3" placeholder="Optional instructions for the production / dispatch team">${esc(s.prod?.orderInfo?.headNote || '')}</textarea></label>
    <div class="actions"><button type="submit" class="primary" ${avail.length ? '' : 'disabled'}>Approve</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal();
  d.querySelector('[data-x]').onclick = () => d.close();
  d.onclose = () => d.remove();
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements, team = f.team?.value;
    if (!team) return;
    const note = f.note.value.trim();
    Object.assign(s, { status: 'Approved', team, deliveryStatus: 'Not Dispatched', approved: { by: user.name, role: user.role, date: day(0), seen: false, popupShown: false } });
    Object.assign(s.prod ||= {}, { approvedBy: user.name, approvedDate: day(0) });
    const oi = s.prod.orderInfo ||= {};
    if (note) { oi.headNote = note; oi.headNoteBy = user.name } else { delete oi.headNote; delete oi.headNoteBy }
    delete s.prod.stock;
    if (s.prod.noQty?.length) s.prod.verified = { by: user.name, date: day(0), auto: true }; else delete s.prod.verified;
    leadStage(s.customer, 'Sample Approved');
    save(); d.close(); route();
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sapprovehead]'); if (!b || !isSampleHead()) return;
  const s = db.samples.find(x => x.id === b.dataset.sapprovehead); if (!s || s.status !== 'With Sample Head') return;
  openSampleHeadApprove(s);
});
document.addEventListener('change', async e => {
  const up = e.target.closest('[data-spayup]'); if (!up) return;
  const s = db.samples.find(x => x.id === up.dataset.spayup); if (!s) return;
  const files = [...(up.files || [])].filter(f => f.type.startsWith('image/')); if (!files.length) return;
  try {
    const list = payShots(s.payShot);
    for (const f of files) list.push(await shrink(f));
    s.payShot = packShots(list);
    save(); route();
  } catch { alert('Could not save screenshot. Try a smaller image.') }
});
document.addEventListener('click', e => {
  const pd = e.target.closest('[data-spaydet]'); if (!pd) return;
  const s = db.samples.find(x => x.id === pd.dataset.spaydet); if (!s) return;
  askPayment(s, () => { save(); route() }, 'Fill in the payment details and attach the screenshot.', 'Save');
});
document.addEventListener('click', e => {
  const rm = e.target.closest('[data-spayrm]'); if (!rm) return;
  const [id, idx] = rm.dataset.spayrm.split(':'), s = db.samples.find(x => x.id === id); if (!s) return;
  const list = payShots(s.payShot); list.splice(+idx, 1);
  if (list.length) s.payShot = packShots(list); else delete s.payShot;
  save(); route();
});
// which dispatch team has the sample, or which one could not supply it
const sampleTeamMark = x => {
  const red = t => (['Sample Head', 'Operations'].includes(user.role) || myTeam() ? '<span class="tag" style="background:#c62828;color:#fff;margin-left:6px">' : '<span class="tag mid" style="margin-left:6px">') + esc(t) + '</span>';
  if (x.team) return ' <span class="tag" style="margin-left:6px">' + esc(locName(x.team)) + '</span>';
  return x.status === 'With Sample Head' ? (x.prod?.noQty || []).map(n => red('Not with ' + locName(n.team))).join('') : '';
};
function samplePayBtns(r) {
  const fix = r.uploaded && r.status === 'Rejected' && canUploadQuote() ? `<button type="button" class="btn primary" data-ups="${r.id}">✎ Edit Sample</button>` : '';
  if (fix && r.sampleType === 'Free') return fix;
  if (r.uploaded && r.status === 'Draft') return ''; // a draft is finished on its form
  if (!r.sampleType || r.sampleType === 'Free' || !(can('samples', 'w') && !salesLocked(r) || canApproveSample())) return '';
  const oi = r.prod?.orderInfo || {}, has = oi.amount > 0 || payShots(r.payShot).length;
  return fix + (r.status === 'Rejected' ? `<button type="button" class="btn primary" data-ssend="${r.id}">↻ Resubmit</button>` : '') + `<button type="button" class="btn" data-spaydet="${r.id}">${has ? '✎ Edit Payment Details' : '+ Add Payment Details'}</button>`;
}
function samplePayCard(r) {
  if (!r.sampleType) return '';
  const oi = r.prod?.orderInfo || {}, shots = payShots(r.payShot), canShot = r.sampleType !== 'Free' && (can('samples', 'w') && !salesLocked(r) || canApproveSample());
  const shotsHtml = shots.length
    ? `<div class="payThumbs">${shots.map((s, i) => `<span class="payShotPrev"><img src="${esc(s)}" alt="Payment screenshot" data-full="1" title="Click to see full image"></span>`).join('')}</div>`
    : '<div class="mute">No payment screenshot attached.</div>';
  return `<div class="card paycard" style="margin:8px 0"><b>${r.sampleType === 'Free' ? 'Free sample' : 'Paid sample'}</b>`
    + (r.sampleType !== 'Free' && oi.pay ? '<div>' + payDot(oi.pay) + esc(oi.pay) + (oi.amount > 0 ? ' · ' + money(oi.amount) : '') + '</div>' : '')
    + (oi.note ? '<div class="mute">Sales note' + (oi.noteBy ? ' (' + esc(who(oi.noteBy)) + ')' : '') + ': ' + esc(oi.note) + '</div>' : '')
    + (oi.acctNote ? '<div class="mute">Accounts note: ' + esc(oi.acctNote) + '</div>' : '')
    + (r.status === 'With Sample Head' && r.prod?.noQty || []).map(n => '<div class="rejbar" style="margin:8px 0;padding:8px 10px;border-radius:8px;background:#fde2e2;color:#8e1b1b"><span class="tag red">Qty not with ' + esc(locName(n.team)) + '</span> <span class="mute">' + esc(who(n.by)) + ', ' + esc(fmt(n.date)) + (n.note ? ': ' + esc(n.note) : '') + '</span></div>').join('')
    + (r.team ? '<div class="mute">Dispatch team: ' + esc(locName(r.team)) + '</div>' : '')
    + (oi.headNote ? '<div><span class="mute">Note to production team' + (oi.headNoteBy ? ' (' + esc(who(oi.headNoteBy)) + ')' : '') + ':</span> <b>' + esc(oi.headNote) + '</b></div>' : '')
    + (r.sampleType === 'Free' ? '' : payReqLines(r) + shotsHtml)
    + '</div>';
}
const payShots = v => {
  if (!v) return [];
  if (Array.isArray(v)) return v.filter(Boolean);
  if (typeof v === 'string' && v.startsWith('[')) { try { const a = JSON.parse(v); if (Array.isArray(a)) return a.filter(Boolean) } catch {} }
  return [v];
};
const packShots = list => !list?.length ? '' : list.length === 1 ? list[0] : JSON.stringify(list);
const renderShotsHtml = v => {
  const list = payShots(v);
  return list.length ? `<div class="payThumbs">${list.map(s => `<img src="${esc(s)}" alt="Payment screenshot" data-full="1" title="Click to see full image">`).join('')}</div>` : '';
};
// for those who cannot fill in details, the three dots open the photo with its options
document.addEventListener('click', e => {
  const b = e.target.closest('.pthumb .pdots'); if (!b || canDetails()) return;
  e.stopPropagation(); b.parentElement.querySelector('img').click();
}, true);
// any picture marked data-full, or inside a popup, opens at full size
document.addEventListener('click', e => {
  const img = e.target.closest('img[data-full], .readyDlg img, .photoDlg img'); if (!img || !img.src) return;
  const d = document.createElement('dialog'); d.className = 'fullDlg';
  d.innerHTML = '<button type="button" class="btn">Close</button><img alt="Full image">';
  d.querySelector('img').src = img.src;
  d.onclick = () => d.close(); d.onclose = () => d.remove();
  document.body.append(d); d.showModal();
});
// everything about the money, for whoever is approving
function approvalPay(r) {
  const oi = r.prod?.orderInfo || {}, total = totals(r).total, billed = !isSample(r) && invoicesOf(r).filter(i => i.status !== 'Draft'), adv = billed?.length ? sum(billed, i => settled(i)) : (+oi.amount || 0);
  const shots = payShots(r.payShot), parts = shots.length > 1 && oi.parts?.length ? oi.parts : shots.length ? [oi] : [];
  const rows = (p) => [['Amount', p.amount ? money(+p.amount) : ''], ['Date', p.date ? fmt(p.date) : ''], ['Mode', p.mode]].map(([k, v]) => `<div><span>${k}</span><b>${esc(v || '—')}</b></div>`).join('');
  return `<div class="apPay">
    <div class="apSum"><div><span>Order total</span><b>${money(total)}</b></div><div><span>Advance paid</span><b>${money(adv)}</b></div><div><span>${adv > total ? 'Extra paid' : 'Balance'}</span><b>${money(Math.abs(round(total - adv)))}</b></div><div><span>Status</span><b>${esc(billed?.length ? livePay(r) : (oi.pay || 'Not paid'))}</b></div></div>
    ${parts.length ? parts.map((p, i) => `<div class="apOne"><img src="${esc(shots[i] || '')}" alt="Payment screenshot ${i + 1}" title="Click to open"><div class="apRows">${rows(p)}</div></div>`).join('') : `<div class="apRows">${rows(oi)}</div><div class="mute">No payment screenshot attached.</div>`}
    ${oi.note ? `<div class="mute">Payment note: ${esc(oi.note)}</div>` : ''}</div>`;
}
function opsPayHtml(r) {
  const oi = r.prod?.orderInfo || {}, t = totals(r).total, amt = +oi.amount || 0;
  return `<div class="opsPay">${paySummaryHtml({ label: 'Quote ' + r.number, customer: r.customer, total: t, paid: 0, history: [] })}
    ${oi.note ? `<div class="roNote"><span>Payment note (${esc(oi.noteBy || r.owner || 'Sales')})</span><div>${esc(oi.note)}</div></div>` : ''}
    ${payRadiosHtml(amt <= 0 ? 'Not paid' : payStateFromAmt(t, 0, amt))}
    ${payFieldsHtml({ amount: amt, date: oi.date || day(0), time: oi.time || nowTime24(), mode: oi.mode || MODES[0], reference: oi.reference || '', notes: oi.acctNote || '', shot: r.payShot || '', reqAmt: false })}</div>`;
}
// money that comes in later: Sales uploads the screenshot, Operations or Admin approves it
const canRecordPay = r => !r.sample && r.sampleType !== 'Free' && !['Draft', 'Sent', 'Declined', 'Rejected', 'Cancelled'].includes(r.status || 'Draft') && ['Partially paid', 'Not paid'].includes(r.prod?.orderInfo?.pay || 'Not paid')
  && !invoicesOf(r).some(i => i.status !== 'Draft') && (r.owner === user.name || canApproveSO());
const findPayDoc = id => [...(db.quotes || []), ...(db.samples || [])].find(x => x.id === id);
function payReqLines(r) {
  const list = r.prod?.payReqs || [];
  return list.map((q, i) => `<div class="payReq ${q.status}">${renderShotsHtml(q.shot)}<div><b>${money(q.amount)}</b> · ${esc(q.mode || '')} · ${esc(fmt(q.date))}${q.note ? `<br>${esc(q.note)}` : ''}<br><span class="mute">Recorded by ${esc(who(q.by))}${q.doneBy ? ` · ${q.status === 'approved' ? 'Approved' : 'Rejected'} by ${esc(who(q.doneBy))}` : ''}</span></div>
    ${q.status === 'pending' ? (canApproveSO() ? `<span class="payReqBtns"><button type="button" class="primary" data-payok="${r.id}:${i}">Approve</button><button type="button" data-payno="${r.id}:${i}">Reject</button></span>` : '<span class="tag wait">Waiting for approval</span>') : `<span class="tag ${q.status === 'approved' ? 'good' : 'red'}">${q.status === 'approved' ? 'Approved' : 'Rejected'}</span>`}</div>`).join('')
    + (canRecordPay(r) && !list.some(q => q.status === 'pending') ? `<div><button type="button" class="primary" data-addpay="${r.id}">+ Record payment</button></div>` : '');
}
function payReqsHtml() {
  const rows = [...(db.quotes || []), ...(db.samples || [])].filter(r => (r.prod?.payReqs || []).some(q => q.status === 'pending') && (canApproveSO() || r.owner === user.name));
  return rows.length ? `<div class="card upDrafts"><b>Payments waiting for approval (${rows.length})</b>${rows.map(r => `<div class="payReqRow"><a href="#/${isSample(r) ? 'samples' : 'approvals'}/${r.id}">${esc(r.customer)} · ${esc(r.prod?.orderNo || r.number)}</a>${payReqLines(r)}</div>`).join('')}</div>` : '';
}
function recordPayDialog(r) {
  const total = totals(r).total, paid = +r.prod?.orderInfo?.amount || 0;
  const d = document.createElement('dialog'); d.className = 'readyDlg payDlg recDlg';
  d.innerHTML = `<form><b>Record payment · ${esc(r.prod?.orderNo || r.number)}</b><div class="mute" style="margin-bottom:8px">${esc(r.customer)} · Total ${money(total)} · Paid ${money(paid)} · Balance ${money(Math.max(0, round(total - paid)))}</div>
    ${payFieldsHtml({ amount: '', date: day(0), time: nowTime24(), mode: MODES[0], notesLabel: 'Note', shot: '', reqShot: true })}
    <div class="actions"><button type="submit" class="primary">Send for approval</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.appendChild(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const pf = wirePayFields(d, { total, paid, shot: '' });
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements, shot = pf.getShot(), amount = +f.amount.value || 0;
    if (!shot) return alert('Attach the payment screenshot.');
    if (amount <= 0) return alert('Enter the amount received.');
    ((r.prod ||= {}).payReqs ||= []).push({ amount, date: f.date.value, time: f.time.value, mode: f.mode.value, reference: f.reference.value, note: f.notes.value.trim(), shot, by: user.name, on: day(0), status: 'pending' });
    try { save() } catch { r.prod.payReqs.pop(); return alert('This screenshot is too large to save. Try a smaller one.') }
    d.close(); route(); alert('Payment sent for approval.');
  };
}
function decidePay(r, i, ok) {
  const q = r.prod?.payReqs?.[i]; if (!q || q.status !== 'pending' || !canApproveSO()) return;
  if (ok) {
    const oi = r.prod.orderInfo ||= {}, shots = payShots(r.payShot), add = payShots(q.shot), total = totals(r).total;
    const parts = oi.parts?.length > 1 ? [...oi.parts] : shots.length ? [{ amount: oi.amount, date: oi.date, time: oi.time, mode: oi.mode }] : [];
    add.forEach((_, n) => parts.push(n ? {} : { amount: q.amount, date: q.date, time: q.time, mode: q.mode }));
    const all = [...shots, ...add], amount = round((+oi.amount || 0) + q.amount);
    r.payShot = all.length > 1 ? JSON.stringify(all) : all[0];
    Object.assign(oi, { amount, parts, date: q.date, time: q.time, mode: q.mode, pay: payStateFromAmt(total, 0, amount) });
  }
  Object.assign(q, { status: ok ? 'approved' : 'rejected', doneBy: user.name, doneOn: day(0) });
  save(); route();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-addpay], [data-payok], [data-payno]'); if (!b) return;
  const [id, i] = (b.dataset.addpay || b.dataset.payok || b.dataset.payno).split(':'), r = findPayDoc(id); if (!r) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.addpay) return recordPayDialog(r);
  if (b.dataset.payno && !confirmTwice(b, 'Yes, reject')) return;
  decidePay(r, +i, !!b.dataset.payok);
});
// second press confirms; browser pop-ups are hidden in some browsers
function confirmTwice(b, label) { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = label; return false }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sdelivered]'); if (!b) return;
  const s = db.samples.find(x => x.id === b.dataset.sdelivered); if (!s) return;
  e.preventDefault(); e.stopPropagation();
  if (!confirmTwice(b, 'Yes, delivered')) return;
  setStage(s, 'Delivered'); Object.assign(s.prod ||= {}, { deliveredBy: user.name, deliveredDate: day(0) });
  save(); route();
}, true);
// customer's billing and shipping address: the same unless someone says otherwise
function addrLine(c, kind) {
  const full = a => a && a.street ? ['attention', 'street', 'city', 'state', 'pin'].map(x => a[x]).filter(Boolean).join(', ') : '';
  const other = kind === 'billing' ? 'shipping' : 'billing';
  return (full(c[kind]) || full(c[other]) || String(c.address || '')).split(/,?\s*Subject\s*:/i)[0].trim();
}
function custAddrCards(c) {
  const card = (kind, title) => `<div class="card"><div class="addrTop"><b>${title}</b>${can('customers', 'w') ? `<button type="button" class="rowBtn" data-caddr="${c.id}">✎ Edit</button>` : ''}</div><div class="mute">${esc(addrLine(c, kind) || '—')}</div></div>`;
  return `<div class="custAddrGrid" data-addrs="${c.id}">${card('billing', 'Billing Address')}${card('shipping', 'Shipping Address')}</div>`;
}
function addrDialog(c) {
  const bill = addrLine(c, 'billing'), ship = addrLine(c, 'shipping'), same = bill === ship;
  const d = document.createElement('dialog'); d.className = 'readyDlg addrDlg';
  d.innerHTML = `<form><b>Address · ${esc(c.name)}</b>
    <label>Billing address<textarea name="bill" rows="3" required>${esc(bill)}</textarea></label>
    <label class="payopt"><input type="checkbox" name="same" ${same ? 'checked' : ''}> Shipping address is the same</label>
    <label data-ship ${same ? 'hidden' : ''}>Shipping address<textarea name="ship" rows="3">${esc(ship)}</textarea></label>
    <div class="actions"><button type="submit" class="primary">Save</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.appendChild(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const f = d.querySelector('form').elements;
  f.same.onchange = () => d.querySelector('[data-ship]').hidden = f.same.checked;
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    // the state and pin code are picked out of what was typed
    const parse = (text, old) => {
      let street = text.trim(), state = '', pin = (/(?<!\d)\d{6}(?!\d)(?=\D*$)/.exec(street) || [''])[0];
      const st = STATES.find(x => new RegExp('(^|[,\\s])' + x + '\\s*(?=$|[,\\-\\d])', 'i').test(street));
      if (st) { state = st; street = street.replace(new RegExp(',?\\s*' + st + '(?![\\s\\S]*' + st + ')', 'i'), '') }
      if (pin && new RegExp(pin + '\\s*$').test(street)) street = street.replace(new RegExp('[,\\s-]*' + pin + '\\s*$'), ''); else pin = '';
      return { country: 'India', ...(old?.phone ? { phone: old.phone } : {}), street: street.replace(/^[,\s]+|[,\s]+$/g, ''), state, pin };
    };
    if (!f.bill.value.trim()) return alert('Enter the address.');
    c.billing = parse(f.bill.value, c.billing);
    c.shipping = f.same.checked || !f.ship.value.trim() ? { ...c.billing } : parse(f.ship.value, c.shipping);
    c.state = c.shipping.state || c.state || '';
    c.address = addrLine(c, 'shipping');
    save(); d.close();
    document.querySelectorAll('[data-addrs="' + c.id + '"]').forEach(x => x.outerHTML = custAddrCards(c));
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-caddr]'); if (!b) return;
  const c = db.customers.find(x => x.id === b.dataset.caddr); if (c) addrDialog(c);
});
// the four production stages as a small icon track on each row
function stageTrack(r) {
  const st = prodStage(r), pr = r.prod || {}, ph = pr.photos || {};
  if (!['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(st)) return tag(st);
  // one dot per photo step, filled once that photo is uploaded; samples have two photos
  const slots = PHOTO_SLOTS.filter(([k]) => !isSample(r) || k === 'ready' || k === 'lr');
  const done = slots.filter(([k]) => ph[k]?.length).length, label = (k, l) => k === 'lr' ? (isSample(r) ? 'LR' : lrName(r)) : isSample(r) ? 'Sample Parcel' : l;
  const name = st === 'Approved' ? 'In Production' : st;
  return `<div class="stDots ${st === 'Delivered' || st === 'Closed' ? 'end' : ''}" role="img" aria-label="${name}, ${done} of ${slots.length} photos">${slots.map(([k, l]) => `<i class="${ph[k]?.length ? 'on' : ''}" title="${esc(label(k, l))}: ${ph[k]?.length ? 'photo added' : 'no photo yet'}"></i>`).join('')}</div>`;
}
function payBlock(r) {
  const oi = r.prod?.orderInfo || {}, total = totals(r).total, paid = invoicesOf(r).reduce((n, i) => n + received(i), 0);
  const hasShot = payShots(r.payShot).length > 0;
  const meta = !hasShot ? 'No payment screenshot added' : [oi.amount > 0 ? money(oi.amount) : '', oi.mode, oi.date ? fmt(oi.date) : ''].filter(Boolean).join(' · ');
  return `<div class="payInfo"><b>Payment details</b><div>Status: <b>${esc(oi.pay || 'Not paid')}</b> · Order total ${money(total)}${paid ? ` · Received ${money(paid)}` : ''}${meta ? `<br>${esc(meta)}` : ''}${oi.note ? `<br>Sales note (${esc(oi.noteBy || r.owner || 'Sales')}): ${esc(oi.note)}` : ''}${oi.acctNote ? `<br>Accounts note: ${esc(oi.acctNote)}` : ''}</div>${oi.parts?.length > 1 ? `<div class="payParts">${oi.parts.map((p, i) => `<div class="payPart"><img src="${esc(payShots(r.payShot)[i] || '')}" alt="Screenshot ${i + 1}" data-full="1" title="Click to open"><span><b>Screenshot ${i + 1}</b> ${[p.amount && money(p.amount), p.date && fmt(p.date), p.mode].filter(Boolean).map(v => esc(v)).join(' · ') || 'amount not entered'}</span></div>`).join('')}</div>` : ''}${oi.parts?.length > 1 ? '' : renderShotsHtml(r.payShot)}${payReqLines(r)}</div>`;
}
function prodPanel(r, allowOps) {
  const st = prodStage(r), pr = r.prod || {}, ph = pr.photos || {}, det = pr.details || {}, idx = PSTEPS.indexOf(st === 'Sent' ? 'Draft' : st === 'With Accounts' ? 'Sent for Approval' : st);
  const smp = isSample(r), noCheck = smp && r.team === 'Bhiwandi', canUpload = smp ? canPackSample() && ['Approved', 'Dispatched'].includes(st) && !pr.verifiedBy && (noCheck || !!pr.verified) && (!pr.submitted || !(ph.ready || []).length || !(ph.lr || []).length) : canPhoto(r) && ['Approved', 'Dispatched'].includes(st), canNote = isOpsTeam() && ['Approved', 'Dispatched', 'Delivered'].includes(st);
  const info = [pr.stock && `Fully available, confirmed by <b>${esc(who(pr.stock.by))}</b>, ${esc(fmt(pr.stock.date))}`, pr.verified && !pr.verified.auto && `Order checked by <b>${esc(who(pr.verified.by))}</b>, ${esc(fmt(pr.verified.date))}`, pr.submitted && `Dispatched and sent for verification by <b>${esc(who(pr.submitted.by))}</b>, ${esc(fmt(pr.submitted.date))}`,
    pr.sentBack && !pr.submitted && `Sent back by <b>${esc(who(pr.sentBack.by))}</b>: ${esc(pr.sentBack.reason)}`, pr.verifiedBy && `Verified by <b>${esc(who(pr.verifiedBy))}</b>, ${esc(fmt(pr.verifiedDate))}`, r.team && !smp && `Dispatch from <b>${esc(locName(r.team))}</b>`, pr.accountsBy && `Payment checked${invoicesOf(r).length ? ' and invoiced' : ''} by <b>${esc(who(pr.accountsBy))}</b>, ${esc(fmt(pr.accountsDate))}`, pr.sentBy && `Sent for approval by <b>${esc(who(pr.sentBy))}</b>, ${esc(fmt(pr.sentDate))}`, pr.approvedBy && `Approved by <b>${esc(who(pr.approvedBy))}</b>, ${esc(fmt(pr.approvedDate))}`,
    st === 'Rejected' && pr.rejected && `Rejected by <b>${esc(who(pr.rejected.by))}</b>, ${esc(fmt(pr.rejected.date))}: ${esc(pr.rejected.reason)}`,
    st === 'On Hold' && pr.held && `On hold by <b>${esc(who(pr.held.by))}</b>, ${esc(fmt(pr.held.date))}${pr.held.reason ? ': ' + esc(pr.held.reason) : ''}`,
    !smp && !myTeam() && (r.payShot || r.prod?.orderInfo?.pay) && payBlock(r), smp && r.prod?.orderInfo?.headNote && `Note to production team${r.prod.orderInfo.headNoteBy ? ' (' + esc(who(r.prod.orderInfo.headNoteBy)) + ')' : ''}: <b>${esc(r.prod.orderInfo.headNote)}</b>`, !smp && r.prod?.orderInfo?.opsNote && `Operations note${r.prod.orderInfo.opsNoteBy ? ' (' + esc(r.prod.orderInfo.opsNoteBy) + ')' : ''}: <b>${esc(r.prod.orderInfo.opsNote)}</b>`, pr.dispatchedBy && `Dispatched by <b>${esc(who(pr.dispatchedBy))}</b>, ${esc(fmt(pr.dispatchedDate))}`, pr.deliveredBy && `Delivered, marked by <b>${esc(who(pr.deliveredBy))}</b>, ${esc(fmt(pr.deliveredDate))}`].filter(Boolean);
  const acts = [], inApprovals = allowOps || /^#\/approvals/.test(location.hash);
  if (!smp && !r.uploaded && ['Draft', 'Sent', 'Rejected'].includes(st) && can('quotes', 'w') && user.role !== 'Operations') acts.push(`<button type="button" class="primary" data-pact="send:${r.id}">Send for Approval</button>`);
  if ((smp ? st === 'Sent for Approval' : ['Sent for Approval', 'On Hold'].includes(st) && !opsApproved(r)) && canApproveSO()) {
    if (smp || inApprovals) acts.push(`<button type="button" class="primary" data-pact="approve:${r.id}">Approve</button>${!smp && st !== 'On Hold' ? `<button type="button" data-pact="hold:${r.id}">Hold</button>` : ''}<button type="button" data-pact="reject:${r.id}">Reject</button>`);
    else acts.push(`<a class="btn" href="#/approvals/${r.id}">Review in Approvals →</a>`);
  }
  if (!smp && !r.uploaded && st === 'With Accounts' && !acctApproved(r) && canAccountsSO()) acts.push(`<button type="button" class="primary" data-pact="acct:${r.id}">Payment Received</button><button type="button" data-pact="notrec:${r.id}">Not Received</button>${st === 'On Hold' ? '' : `<button type="button" data-pact="hold:${r.id}">Hold</button>`}`);

  if (smp && st === 'Approved') {
    if (!noCheck && !pr.verified && canPackSample()) acts.push(`<button type="button" class="primary" data-pact="check:${r.id}">Order Checked</button><button type="button" data-pact="noqty:${r.id}" style="background:#c62828;border-color:#c62828;color:#fff">Qty not with us</button>`);
  }
  if (!smp && st === 'Approved' && canPhoto(r) && (ph.transport || []).length) acts.push(`<button type="button" class="primary" data-pact="dispatch:${r.id}" ${(ph.transport || []).length ? '' : 'disabled title="Add an At Transport photo first"'}>Mark as Dispatched</button>`);
  if (smp && st === 'Dispatched' && pr.submitted && !pr.verifiedBy && isOpsTeam()) acts.push(`<button type="button" class="primary" data-pact="verify:${r.id}">Verify</button><button type="button" data-pact="sendback:${r.id}">Send Back</button>`);
  if (st === 'Dispatched' && isOpsTeam() && (!smp || !pr.submitted || pr.verifiedBy)) acts.push(`<button type="button" class="primary" data-pact="deliver:${r.id}">Mark as Delivered</button>`);
  { const nb = nextPhotoBtn(r, true); if (nb) acts.push(nb) }
  // on the same line as the next step, at the right
  if (!smp && can('issues', 'w')) acts.push(`<button type="button" class="primary raiseBtn" data-newissue="${r.id}">⚠ Raise issue</button>`);
  const slots = ['Approved', 'Dispatched', 'Delivered'].includes(st) ? `<div class="pslots">${PHOTO_SLOTS.filter(([key]) => !smp || key === 'ready' || key === 'lr').map(([key, label0]) => { const label = key === 'lr' ? (smp ? 'LR' : lrName(r)) : smp ? 'Sample Parcel' : label0;
    const list = ph[key] || [], hasDet = false, readyDone = (ph.ready || []).length, locked = canUpload && key !== 'ready' && !readyDone, cu = canUpload && !locked;
    return `<div class="pslot" ${cu ? `data-pdz="${r.id}:${key}"` : ''}><b>${label}</b><div class="pthumbs">${list.map((p, i) => `<span class="pthumb"><img src="${p.src}" alt="${esc(label)}" data-pview="${r.id}:${key}:${i}">${key === 'ready' && !smp ? `<button type="button" class="pdots" data-pdots="${r.id}" aria-label="View details">⋮</button>` : key === 'lr' ? `<button type="button" class="pdots" data-ldots="${r.id}" aria-label="View details">⋮</button>` : ''}</span>`).join('') || '<span class="mute">No photo yet</span>'}</div>
      ${(key === 'lr' || (key === 'ready' && !smp)) && list.length && !(key === 'ready' ? pr.ready : pr.lr) && ['Approved', 'Dispatched', 'Delivered'].includes(st) ? (canDetails(r) ? `<button type="button" class="pupload" ${key === 'ready' ? 'data-pdots' : 'data-ldots'}="${r.id}">Fill ${key === 'ready' ? 'Ready Qty' : (isSample(r) ? 'courier' : 'receipt')} details</button>` : `<div class="mute pdrophint">Waiting for ${smp ? 'Sample Head / Operations' : 'Operations'} to fill in the details</div>`) : ''}
      ${locked ? `<div class="mute pdrophint">🔒 Add the ${smp ? 'Sample Parcel' : 'Ready Qty'} photo first</div>` : ''}
      ${cu ? `<div class="pbtns"><label class="pupload">+ Add photo<input type="file" accept="image/*" multiple hidden data-pup="${r.id}:${key}"></label><label class="pupload pcam">📷 Camera<input type="file" accept="image/*" capture="environment" hidden data-pup="${r.id}:${key}"></label></div><div class="mute pdrophint">or drag and drop photos here</div>` : ''}
      ${key === 'ready' ? '' : hasDet ? (canNote ? `<textarea rows="2" data-pdet="${key}" placeholder="Details from the photo">${esc(det[key] || '')}</textarea><button type="button" data-psave="${r.id}:${key}">Save details</button>` : (det[key] ? `<div class="pdet">${esc(det[key])}</div>` : '')) : ''}
      ${list.filter(p => p.note).map(p => `<div class="pnote">${esc(p.note)}</div>`).join('')}
      ${list.length ? `<div class="mute pby">${esc(list.at(-1).by)}, ${esc(fmt(list.at(-1).date))}</div>` : ''}</div>`;
  }).join('')}</div>` : '';
  const issues = (db.issues || []).filter(i => i.soId === r.id), open = issues.filter(i => i.status !== 'Completed').length;
  const stepLbl = s => s === 'Approved' ? (smp ? 'Approved' : invoicesOf(r).length ? 'Invoiced · to dispatch' : 'In Production') : (PSTEP_LABEL[s] || s);
  const stepCls = (s, i) => smp ? (i < idx ? 'done' : i === idx ? 'now' : '')
    : s === 'Sent for Approval' ? (opsApproved(r) ? 'done' : ['Sent for Approval', 'With Accounts', 'On Hold'].includes(st) ? 'now' : '')
    : s === 'With Accounts' ? (acctApproved(r) ? 'done' : ['Sent for Approval', 'With Accounts', 'On Hold'].includes(st) ? 'now' : '')
    : (i < idx ? 'done' : i === idx ? 'now' : '');
  return `<div class="prodpanel"><div class="prodhead"><b>${smp ? 'Sample Order' : 'Sales Order'}</b>${idx >= 0 ? `<ol class="psteps">${PSTEPS.map((s, i) => `<li class="${stepCls(s, i)}">${stepLbl(s)}</li>`).join('')}</ol>` : `<span class="tag ${st === 'Rejected' ? 'red' : st === 'On Hold' ? 'wait' : 'mid'}">${esc(st)}</span>`}
    ${issues.length ? `<span class="tag ${open ? 'red' : 'good'}">${open ? open + ' open issue' + (open > 1 ? 's' : '') : 'Issues resolved'}</span>` : ''}</div>
    ${issues.length ? `<div class="issuebar">${issues.slice().sort((x, y) => (x.status === 'Completed') - (y.status === 'Completed') || (y.id > x.id ? 1 : -1)).map(i => `<div class="issueRow ${i.status === 'Completed' ? 'done' : ''}"><span class="tag ${i.status === 'Completed' ? 'good' : 'red'}">${i.status === 'Completed' ? 'Issue resolved' : 'Issue'}</span> <b>${esc(i.text)}</b> <span class="mute">· ${esc(who(i.by))}, ${esc(fmt(i.date))} ${esc(i.time || '')}</span> <button type="button" class="btn" data-idet2="${i.id}" style="margin-left:8px">Details</button>${isOpsTeam() ? `<button type="button" class="btn" data-ires="${i.id}" style="margin-left:8px">${i.status === 'Completed' ? 'Reopen' : 'Mark resolved'}</button>` : ''}</div>`).join('')}</div>` : ''}
    ${orderInfoBar(r)}
    ${pr.ready?.mismatch && !pr.ready.resolved ? `<div class="rejbar" style="margin-top:10px"><span class="tag red">Quantity differs</span> ${pr.ready.diff.map(esc).join('; ')} <span class="mute">· Accounts and ${esc(r.owner || 'the salesperson')} alerted</span>${canResolveQty() ? ` <button type="button" class="btn" data-qres="${r.id}">Mark resolved</button>` : ''}</div>` : pr.ready?.mismatch ? `<div class="appbar" style="margin-top:10px"><span class="tag good">Quantity difference resolved</span> ${pr.ready.diff.map(esc).join('; ')} <span class="mute">· by ${esc(who(pr.ready.resolved.by))}, ${esc(fmt(pr.ready.resolved.date))}${pr.ready.resolved.note ? ': ' + esc(pr.ready.resolved.note) : ''}</span></div>` : ''}${info.length ? `<div class="pinfo">${info.map(x => `<div>${x}</div>`).join('')}</div>` : ''}${dispatchInfo(r, st)}${acts.length ? `<div class="pacts">${acts.join('')}</div>` : ''}${slots ? `<details class="pdrop" data-pdrop="${r.id}" ${prodOpen.has(r.id) || (smp && st === 'Approved' && pr.verified) ? 'open' : ''}><summary>Photos</summary>${slots}</details>` : ''}</div>`;
}
const PAYCLS = st => st === 'Overpaid' ? 'over' : /^(Paid|Fully paid)$/.test(st) ? 'full' : /^Part(ly|ially) paid|^Partial$/.test(st) ? 'half' : st === 'Rejected' ? 'red' : /^(Draft|Invoice drafted)$/.test(st) ? 'grey' : 'none';
const payStat = st => `<span class="payline"><span class="paydot ${PAYCLS(st)}"></span>${esc(st)}</span>`;
const isRejDoc = (k, r) => k === 'quotes' ? r.status === 'Rejected' : k === 'invoices' ? !!r.rejected || !!(db.quotes || []).find(o => o.number === (r.quote || r.salesorder || r.reference) && o.customer === r.customer && o.status === 'Rejected') : false;
const rejDot = (k, r) => isRejDoc(k, r) ? '<span class="paydot red" title="Rejected"></span>' : '';
const PAYOPTS = [['Fully paid', 'full'], ['Partially paid', 'half'], ['Overpaid', 'over'], ['Not paid', 'none']];
const payDot = st => `<span class="paydot ${(PAYOPTS.find(x => x[0] === st) || [0, 'none'])[1]}"></span>`;
// item names and quantities only, without their descriptions
function itemNames(text) {
  let t = String(text || ''), was;
  do { was = t; t = t.replace(/\([^()]*\)/g, ' ') } while (t !== was);
  return t.replace(/(× *[\d?]+)(?:\s*× *[\d?]+)+/g, '$1').replace(/(× *[\d?]+)(?![\d?])\s*(?=[^\s,])/g, '$1, ').replace(/\s+/g, ' ').trim();
}
const nextOrderNo = () => 'ORD-' + String(Math.max(0, ...(db.quotes || []).map(o => +(/(\d+)$/.exec(o.prod?.orderNo || '') || [0, 0])[1])) + 1).padStart(4, '0');
// quotations are approved by Operations with this popup
function approveDialog(r) {
  const edit = !!r.prod?.orderNo && !['Sent', 'Sent for Approval', 'On Hold'].includes(r.status);
  const next = nextOrderNo();
  const a = r.prod?.orderInfo || {}, d = document.createElement('dialog'); d.className = 'readyDlg approveDlg';
  d.innerHTML = `<form method="dialog"><b>${edit ? 'Edit order ' + esc(r.prod.orderNo || r.number) : 'Approve ' + esc(r.number)}</b>
    <label>Order no. *<input name="no" required value="${esc(r.prod?.orderNo || next)}"></label>
    <div class="payopts"><span>Dispatch location *</span><div class="locOpts">${ORDER_LOCATIONS.map(t => `<label class="payopt"><input type="radio" name="loc" value="${esc(t)}" ${(r.team || ORDER_LOCATIONS.find(x => /bhiwandi/i.test(x))) === t ? 'checked' : ''} required>${esc(locName(t))}</label>`).join('')}</div></div>
    ${edit ? approvalPay(r) : opsPayHtml(r)}
    ${!edit ? `<label class="verifyChk"><input type="checkbox" required> <span>I checked this order and its payment<b>${money(totals(r).total)}</b></span></label>` : ''}
    ${a.note ? `<div class="roNote"><span>Sales notes (${esc(a.noteBy || r.owner || 'Sales')})</span><div>${esc(a.note)}</div></div>` : ''}
    <label>Note for Production (optional)<textarea name="note" rows="2" placeholder="Anything Production should know">${esc(a.opsNote || '')}</textarea></label>
    <div class="actions apFoot"><button type="button" id="apx">Cancel</button><button class="primary" value="ok">${edit ? 'Save' : '✓ Approve order'}</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  // same payment check Accounts had: summary, status, screenshot and editable fields
  const oi0 = r.prod?.orderInfo || {}, pf = !edit ? wirePayFields(d.querySelector('.opsPay'), { total: totals(r).total, paid: 0, shot: r.payShot || '', parts: payShots(r.payShot).length > 1 ? (oi0.parts || [{}]) : undefined, reread: !(+oi0.amount > 0) }) : null;
  d.querySelector('#apx').onclick = () => { d.close(); d.remove() };
  // the check says what is really being approved, following the amount received
  const chk = d.querySelector('.verifyChk');
  if (chk) {
    const total = totals(r).total, amount = d.querySelector('.opsPay input[name=amount]');
    const word = () => {
      const paid = +amount?.value || 0, left = round(total - paid), state = paid <= 0 ? 'unpaid' : left > 0.005 ? 'part' : '';
      chk.classList.remove('unpaid', 'part'); if (state) chk.classList.add(state);
      chk.querySelector('span').firstChild.textContent = state === 'unpaid' ? 'No payment received. Approve on credit' : state === 'part' ? `I checked this order. ${money(left)} is still to be paid` : 'I checked this order and its payment';
    };
    // screenshots fill the amount without typing, so the summary's changes are watched too
    d.addEventListener('input', word); d.addEventListener('change', word);
    const after = d.querySelector('.opsPay [data-payafter]'); if (after) new MutationObserver(word).observe(after, { childList: true, subtree: true });
    word();
  }
  d.querySelector('form').onsubmit = e => {
    e.preventDefault(); const f = e.target.elements;
    const no = f.no.value.trim(); if (!no) return;
    if ((db.quotes || []).some(o => o.id !== r.id && o.prod?.orderNo && o.prod.orderNo.toLowerCase() === no.toLowerCase())) return alert('That order number is already used.');
    const pr = r.prod ||= {}; r.team = f.loc.value;
    if (pf) {
      const amt = Math.max(0, +f.amount.value || 0), t = totals(r).total, shot = pf.getShot();
      if (shot) r.payShot = shot; else delete r.payShot;
      pr.orderInfo = { ...(pr.orderInfo || {}), pay: amt <= 0 ? 'Not paid' : payStateFromAmt(t, 0, amt), amount: amt, date: f.date.value, time: f.time.value, mode: f.mode.value, reference: f.reference.value.trim(), parts: pf.getParts(), ...(f.notes.value.trim() ? { acctNote: f.notes.value.trim() } : {}) };
    }
    if (!edit) {
      Object.assign(pr, { approvedBy: user.name, approvedDate: day(0) });
      Object.assign(pr, { accountsBy: user.name, accountsDate: day(0) }); delete pr.acctPending;   // Operations checked the payment
      r.status = 'Approved'; delete pr.held; delete pr.rejected;
    }
    Object.assign(pr, { orderNo: no, orderInfo: { ...(pr.orderInfo || {}), pay: pr.orderInfo?.pay || 'Not paid', opsNote: f.note.value.trim(), ...(f.note.value.trim() ? { opsNoteBy: user.name } : {}) } });
    save(); d.close(); d.remove();
    if (!edit && r.status === 'Approved' && can('production') && !/^#\/approvals/.test(location.hash)) location.hash = '#/production/' + r.id;
    else { route(); if (!edit && r.status === 'With Accounts') alert(`${no} approved by Operations; waiting for Accounts payment check.`) }
    if (!edit && r.status === 'Approved' && db.quotes.includes(r)) setTimeout(() => orderReady(r), 250); // after the page has changed
  };
}
const nowTime24 = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
const defRemTime = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
const addMins24 = m => {
  const d = new Date(Date.now() + m * 60000);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
const payOutcome = (total, alreadyPaid, amt) => {
  const after = Math.max(0, round(alreadyPaid + (+amt || 0)));
  if (after <= 0) return ['Unpaid', 'none', 'red'];
  if (total > 0 && after - total > 0.005) return ['Overpaid', 'over', 'over'];
  if (after + 0.005 >= total) return ['Paid', 'full', 'good'];
  return ['Partly paid', 'half', 'mid'];
};
function paySummaryHtml({ label, customer, total, paid, history = [] }) {
  const bal = Math.max(0, round(total - paid)), over = Math.max(0, round(paid - total));
  const hist = history.length
    ? history.map(p => `${esc(p.number || 'PAY')} · ${money(p.amount)} · ${esc(fmt(p.date))}${p.time ? ' ' + esc(fmtTime(p.time)) : ''}${p.mode ? ' · ' + esc(p.mode) : ''}${p.reference ? ' · ' + esc(p.reference) : ''}`).join('<br>')
    : 'No payments recorded yet.';
  return `<div class="paySum">
    <div class="paySumTop"><span>${esc(label)}</span><span>${esc(customer || '—')}</span></div>
    <div class="paySumRow"><span>Grand Total</span><b>${money(total)}</b></div>
    <div class="paySumRow"><span>Already Paid</span><b style="color:${paid > 0 ? '#15803d' : 'inherit'}">${money(paid)}</b></div>
    <div class="paySumBal"><span>Balance Due</span><b>${money(bal)}</b></div>
    ${over > 0.005 ? `<div class="paySumRow"><span>Overpaid / Credit</span><b style="color:#6d28d9">+${money(over)}</b></div>` : ''}
    <div class="paySumHist">${hist}</div>
  </div>`;
}
const payRadiosHtml = val => `<div class="payopts"><span>Payment status *</span>${PAYOPTS.map(([l, c]) => `<label class="payopt"><input type="radio" name="pay" value="${l}" required ${val === l ? 'checked' : ''}><span class="paydot ${c}"></span>${l}</label>`).join('')}</div>`;
const payStateFromAmt = (total, paid, amt) => { const lbl = payOutcome(total, paid, amt)[0]; return lbl === 'Overpaid' ? 'Overpaid' : lbl === 'Paid' ? 'Fully paid' : lbl === 'Partly paid' ? 'Partially paid' : 'Not paid' };
function payFieldsHtml({ amount = '', date = day(0), time = nowTime24(), mode = MODES[0], reference = '', notes = '', shot = '', notesLabel = 'Payment Notes', notesPh = 'Any notes about this payment...', reqAmt = true, reqShot = false }) {
  const shots = payShots(shot);
  return `
    <div class="payShotWrap" data-payshot>
      <label>Payment Screenshot${reqShot ? ' *' : ''} <span class="mute" style="font-weight:400">(auto-fills amount, date &amp; mode)</span></label>
      <div class="payShotBar"><input type="file" name="shot" accept="image/*" multiple><span class="mute" data-shotcnt>${shots.length ? `${shots.length} photo${shots.length > 1 ? 's' : ''} attached` : ''}</span></div>
      <div class="payShotList" ${shots.length ? '' : 'hidden'}>${shots.map((s, i) => `<span class="payShotPrev"><img alt="Payment screenshot" src="${esc(s)}" data-full="1"><button type="button" data-rmshot="${i}" aria-label="Remove screenshot" title="Remove screenshot">✕</button></span>`).join('')}</div>
      <div class="payScanStatus" data-payscan hidden></div>
    </div>
    <div class="payGrid">
      <label>Amount Received (₹)${reqAmt ? ' *' : ''}<input name="amount" type="number" min="0" step="any" value="${esc(amount)}" ${reqAmt ? 'required' : ''}></label>
      <label>Date${+amount > 0 || date ? ' *' : ''}<input name="date" type="date" value="${esc(date)}" ${+amount > 0 || date ? 'required' : ''}></label>
      <input type="hidden" name="time" value="${esc(time)}">
      <label>Payment Mode<select name="mode">${mode ? '' : '<option value="">Choose</option>'}${MODES.map(m => `<option ${m === mode ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      <input type="hidden" name="reference" value="${esc(reference)}">
      <label class="payWide">${esc(notesLabel)}<textarea name="notes" rows="2" placeholder="${esc(notesPh)}">${esc(notes)}</textarea></label>
    </div>
    <div class="payAfter"><span>Status after this payment</span><span data-payafter></span></div>`;
}
let ocrLib;
const loadOcr = () => ocrLib ||= new Promise((ok, no) => {
  if (window.Tesseract) return ok(window.Tesseract);
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
  s.onload = () => window.Tesseract ? ok(window.Tesseract) : no(new Error('OCR unavailable'));
  s.onerror = () => { ocrLib = null; s.remove(); no(new Error('OCR unavailable')) };
  document.head.append(s);
});
function wordsToNumber(str) {
  const U = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const S = { thousand: 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7 };
  let total = 0, cur = 0;
  for (const w of String(str).toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(x => x && x !== 'and')) {
    if (w in U) cur += U[w];
    else if (w === 'hundred') cur = (cur || 1) * 100;
    else if (w in S) { total += (cur || 1) * S[w]; cur = 0 }
    else return 0;
  }
  return total + cur;
}
function parsePaymentText(raw, state = {}) {
  const out = {}, text = String(raw || '').replace(/\r/g, '\n');
  if (!text.trim()) return out;
  // 1. Mode detection
  if (/\b(upi|gpay|google\s*pay|phonepe|paytm|bhim|vpa)\b|@[a-z]{2,}/i.test(text)) out.mode = 'UPI';
  else if (/\b(cheque|chq|dd)\b/i.test(text)) out.mode = 'Cheque';
  else if (/\bcash\b/i.test(text)) out.mode = 'Cash';
  else if (/\b(neft|rtgs|imps|bank\s*transfer|ifsc|a\/c)\b/i.test(text)) out.mode = 'Bank Transfer';
  // 2. Reference / UTR / Txn ID
  const refRx = /(?:UTR(?:\s*No\.?)?|UPI\s*(?:transaction\s*)?(?:ID|Ref(?:erence)?\.?\s*No\.?)|Transaction\s*ID|Txn\s*(?:ID|Ref|No)|Ref(?:erence)?\s*(?:No\.?|ID|#)|RRN|Cheque\s*No\.?)\s*[:#-]?\s*([A-Z0-9]{6,28})/i;
  const rm = refRx.exec(text) || /\b(\d{12})\b/.exec(text);
  if (rm) out.reference = rm[1].toUpperCase();
  // 3. Time (12h or 24h)
  const tm12 = /\b(1[0-2]|0?[1-9]):([0-5]\d)(?::[0-5]\d)?\s*(am|pm)\b/i.exec(text);
  const tm24 = !tm12 && /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(text);
  if (tm12) {
    let h = +tm12[1]; const ap = tm12[3].toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; else if (ap === 'am' && h === 12) h = 0;
    out.time = String(h).padStart(2, '0') + ':' + tm12[2];
  } else if (tm24) out.time = tm24[1].padStart(2, '0') + ':' + tm24[2];
  // 4. Date (dd/mm/yyyy, dd MMM yyyy, MMM dd yyyy, yyyy-mm-dd)
  const MON = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12 };
  const pad2 = n => String(n).padStart(2, '0');
  const mkIso = (y, m, d) => {
    const yy = +y < 100 ? 2000 + +y : +y, mm = +m, dd = +d;
    if (yy < 2020 || yy > 2035 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return '';
    const dt = new Date(yy, mm - 1, dd);
    return dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd ? `${yy}-${pad2(mm)}-${pad2(dd)}` : '';
  };
  let dm;
  // a receipt often has no year ("10 Aug, 10:15 PM"): take this year, or last year if that would be in the future
  const withYear = (yr, m, d) => { if (yr) return mkIso(yr, m, d); const t = new Date(), iso = mkIso(t.getFullYear(), m, d); return iso && iso > day(1) ? mkIso(t.getFullYear() - 1, m, d) : iso };
  const MONS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
  if ((dm = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(' + MONS + ')[a-z]*\\.?,?(?:\\s*(?:[\'\u2019\u2018]\\s*(\\d{2})|(20\\d{2})))?(?![\\d:])', 'i').exec(text))) out.date = withYear(dm[3] || dm[4], MON[dm[2].toLowerCase().slice(0, 3)], dm[1]);
  else if ((dm = new RegExp('\\b(' + MONS + ')[a-z]*\\.?\\s+(\\d{1,2})(?![\\d:])(?:,?\\s*(?:[\'\u2019\u2018]\\s*(\\d{2})|(20\\d{2})))?', 'i').exec(text))) out.date = withYear(dm[3] || dm[4], MON[dm[1].toLowerCase().slice(0, 3)], dm[2]);
  else if ((dm = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/.exec(text))) out.date = mkIso(dm[3], dm[2], dm[1]);
  else if ((dm = /\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/.exec(text))) out.date = mkIso(dm[1], dm[2], dm[3]);
  if (!out.date) delete out.date;
  // 5. Amount (₹ / Rs / INR / Paid / Amount / Receipt total)
  const cands = [];
  const addCand = (s, w) => { const n = +String(s).replace(/,/g, ''); if (Number.isFinite(n) && n > 0 && n < 1e7 && n !== +(out.reference || 0)) cands.push([n, w]) };
  for (const m of text.matchAll(/(?:₹|Rs\.?|INR|Amount|Paid|Total|Received|Transferred|Credited)\s*[:=\-]?\s*(\d[\d,]*(?:\.\d{1,2})?)/gi)) addCand(m[1], 10);
  for (const m of text.matchAll(/(?:^|\s)(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{2})(?=\s|$)/gm)) addCand(m[1], 5);
  const wm = /rupees?\s+([a-z][a-z\s-]*?)\s+only/i.exec(text), words = wm ? wordsToNumber(wm[1]) : 0;
  if (words) cands.push([words, 14]);
  if (cands.length) {
    const due = Math.max(0, round((state.total || 0) - (state.paid || 0)));
    cands.sort((a, b) => {
      const aMatch = due > 0 && Math.abs(a[0] - due) < 1 ? 4 : 0;
      const bMatch = due > 0 && Math.abs(b[0] - due) < 1 ? 4 : 0;
      return (b[1] + bMatch) - (a[1] + aMatch);
    });
    out.amount = round(cands[0][0]);
  }
  return out;
}
// the amount is the biggest line on a receipt and its currency sign is what gets misread, so read that line again, digits only
// the reader takes ₹ for a 2 ("₹10,000" becomes 210,000), so its shape is checked: two full bars near the top and a thin foot
function looksRupee(cv, b) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0; if (w < 8 || h < 16) return false;
  const d = cv.getContext('2d').getImageData(b.x0, b.y0, w, h).data, grey = [];
  for (let p = 0; p < d.length; p += 4) grey.push((d[p] + d[p + 1] + d[p + 2]) / 3);
  // ink is whatever differs from the background, so it works on dark and light receipts
  const lo = Math.min(...grey), hi = Math.max(...grey), mid = (lo + hi) / 2, dark = grey.filter(v => v < mid).length > grey.length / 2;
  const cover = (from, to) => { let best = 0; for (let y = Math.floor(h * from); y < Math.ceil(h * to) && y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if ((grey[y * w + x] < mid) !== dark) n++; best = Math.max(best, n / w) } return best };
  return cover(0, .1) > .75 && cover(.2, .4) > .7 && cover(.9, 1) < .6;
}
async function readBigAmount(T, res, cv) {
  const lines = (res?.data?.lines || []).filter(l => l.text && !/[A-Za-z]{3,}/.test(l.text) && l.bbox.y0 < cv.height * 0.7);
  const big = lines.sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0))[0];
  if (!big || big.bbox.y1 - big.bbox.y0 < 28) return 0;
  const syms = (big.words || []).flatMap(w => w.symbols || []);
  const tries = [];
  if (syms.length > 2 && (!/[0-9]/.test(syms[0].text) || looksRupee(cv, syms[0].bbox))) tries.push(syms[1].bbox.x0 - 4);   // leave the currency sign out
  tries.push(big.bbox.x0 - 4);
  const worker = await T.createWorker('eng');
  try {
    await worker.setParameters({ tessedit_char_whitelist: '0123456789,.', tessedit_pageseg_mode: '7' });
    for (const x0 of tries) {
      const pad = 14, w = Math.max(10, big.bbox.x1 - x0 + 6), h = big.bbox.y1 - big.bbox.y0 + 8, k = 110 / h;
      const c2 = Object.assign(document.createElement('canvas'), { width: Math.round(w * k) + pad * 2, height: 110 + pad * 2 }), g = c2.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height);
      g.drawImage(cv, Math.max(0, x0), Math.max(0, big.bbox.y0 - 4), w, h, pad, pad, Math.round(w * k), 110);
      const im = g.getImageData(0, 0, c2.width, c2.height), d = im.data; let sum = 0;
      for (let p = 0; p < d.length; p += 4) { d[p] = d[p + 1] = d[p + 2] = (d[p] + d[p + 1] + d[p + 2]) / 3; sum += d[p] }
      const dark = sum / (d.length / 4) < 120;
      for (let p = 0; p < d.length; p += 4) { const v = dark ? 255 - d[p] : d[p], t = v > 150 ? 255 : v < 90 ? 0 : v; d[p] = d[p + 1] = d[p + 2] = t }
      g.putImageData(im, 0, 0);
      const r2 = await worker.recognize(c2), n = +String(r2.data.text).replace(/[^0-9.]/g, '').replace(/^\.+|\.+$/g, '');
      if (Number.isFinite(n) && n > 0 && n < 1e7) return n;
    }
  } finally { worker.terminate() }
  return 0;
}
// a bank balance check shows an amount but nothing was paid, so it is not proof of a payment
const isBalanceCheck = text => /balance\s+(?:fetched|enquiry|inquiry)|(?:available|account|a\/c)\s+balance/i.test(text)
  && !/paid\s+to|sent\s+to|payment\s+success|transaction\s+success|transaction\s+id|\bUTR\b|debited|credited|money\s+sent|transferred/i.test(text);
async function extractPaymentFromFile(file, dataUrl, state) {
  try {
    const T = await loadOcr();
    const img = new Image(); img.src = dataUrl; await new Promise((ok, no) => { img.onload = ok; img.onerror = no });
    const sc = Math.max(1, Math.min(2, 1100 / Math.max(1, img.width)));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * sc), height: Math.round(img.height * sc) });
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    // the first run downloads the reader (about 10 MB), so give it time
    const res = await Promise.race([
      T.recognize(cv, 'eng', {}, { text: true, blocks: true }),
      new Promise((_, no) => setTimeout(() => no(new Error('OCR timeout')), 90000))
    ]);
    const text = res?.data?.text || '';
    if (isBalanceCheck(text)) return { notPayment: true };
    const out = parsePaymentText(text, state);
    const inWords = /rupees?\s+[a-z][a-z\s-]*?\s+only/i.test(text);
    if (!inWords && !/(?:₹|Rs\.?|INR)\s*\d/i.test(text)) { try { const big = await readBigAmount(T, res, cv); if (big) out.amount = round(big) } catch {} }
    return out;
  } catch {
    return {};
  }
}
function wirePayFields(root, state) {
  let shots = payShots(state.shot), scanSeq = 0;
  const listEl = root.querySelector('.payShotList'), cntEl = root.querySelector('[data-shotcnt]'), scanEl = root.querySelector('[data-payscan]'), fileIn = root.querySelector('input[name=shot]');
  const amtIn = root.querySelector('input[name=amount]'), dateIn = root.querySelector('input[name=date]'), timeIn = root.querySelector('input[name=time]'), modeIn = root.querySelector('select[name=mode]'), refIn = root.querySelector('input[name=reference]');
  const afterEl = root.querySelector('[data-payafter]'), radios = [...root.querySelectorAll('input[name=pay]')];
  const bal = () => Math.max(0, round(state.total - state.paid));
  const renderShots = () => {
    if (listEl) {
      listEl.innerHTML = shots.map((s, i) => `<span class="payShotPrev"><img alt="Payment screenshot" src="${esc(s)}" data-full="1"><button type="button" data-rmshot="${i}" aria-label="Remove screenshot" title="Remove screenshot">✕</button></span>`).join('');
      listEl.hidden = !shots.length;
    }
    if (cntEl) cntEl.textContent = shots.length ? `${shots.length} photo${shots.length > 1 ? 's' : ''} attached` : '';
  };
  // what the customer has to pay, unless the form already shows a payment summary
  const dueEl = document.createElement('div'); dueEl.className = 'payDue';
  if (!root.querySelector('.paySumRow')) root.querySelector('.payGrid')?.before(dueEl);
  const syncDue = amt => {
    const total = +state.total || 0, paid = +state.paid || 0, left = round(total - paid - amt);
    const row = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
    dueEl.innerHTML = row('Total amount', total ? money(total) : 'Not filled in yet') + (paid ? row('Already paid', money(paid)) : '') + row('Paying now', money(amt)) +
      (total ? row(left < 0 ? 'Extra paid' : 'Balance left to pay', money(Math.abs(left))) : '');
  };
  const syncAfter = force => {
    const amt = +(force !== undefined ? force : amtIn?.value) || 0;
    syncDue(amt);
    needDate();
    const [lbl, dotCls, tagCls2] = payOutcome(state.total, state.paid, amt);
    const extra = lbl === 'Overpaid' ? ` (+${money(round(state.paid + amt - state.total))} extra)` : '';
    if (afterEl) afterEl.innerHTML = `<span class="tag ${tagCls2}"><span class="paydot ${dotCls}" style="margin-right:6px"></span>${esc(lbl + extra)}</span>`;
  };
  const setRadio = v => radios.forEach(x => { x.checked = x.value === v });
  // with nothing paid there is no payment to date: date and mode appear once an amount is entered
  function needDate() {
    const on = (+amtIn?.value || 0) > 0;
    for (const input of [dateIn, modeIn]) if (input) input.closest('label').hidden = !on;
    if (!dateIn) return;
    dateIn.required = on;
    const l = dateIn.closest('label').firstChild; if (l?.nodeType === 3) l.textContent = 'Date' + (on ? ' *' : '');
  }
  amtIn?.addEventListener('input', needDate);
  // what was read from each screenshot, so several payments add up
  const info = new Map(shots.map((x, i) => [x, state.parts?.[i] || {}]));
  const partsEl = document.createElement('div'); partsEl.className = 'payParts'; listEl?.after(partsEl);
  // with two or more screenshots each gets its own fields, and the payment is their total
  const grid = root.querySelector('.payGrid');
  const sumParts = () => {
    const seen = new Set(), counted = [];
    const rows = shots.map(x => info.get(x) || {});
    rows.forEach((p, i) => {
      const dup = !!p.reference && seen.has(p.reference); if (p.reference) seen.add(p.reference);
      if (!dup && +p.amount > 0) counted.push(p);
      const note = partsEl.querySelector(`[data-pnote="${i}"]`);
      if (note) note.textContent = dup ? 'Same reference as above, counted once' : +p.amount > 0 ? '' : 'Amount not read, type it here';
    });
    const total = round(counted.reduce((n, p) => n + +p.amount, 0));
    const sumEl = partsEl.querySelector('[data-psum]'); if (sumEl) sumEl.textContent = 'Total of all screenshots: ' + money(total);
    if (amtIn && (counted.length || touched)) {
      amtIn.value = total; syncAfter();
      if (radios.length && (!state.hideWhenUnpaid || total > 0)) { const next = payStateFromAmt(state.total, state.paid, total); setRadio(next); state.onPayChange?.(next) }
    }
    const last = counted.slice().sort((a, b) => ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || ''))).at(-1);
    if (last?.date && dateIn) dateIn.value = last.date;
    if (last?.time && timeIn) timeIn.value = last.time;
    if (last?.mode && modeIn && MODES.includes(last.mode)) modeIn.value = last.mode;
    if (refIn) refIn.value = [...new Set(rows.map(p => p.reference).filter(Boolean))].join(', ');
  };
  const applyParts = () => {
    const multi = shots.length > 1, wasMulti = !!grid?.classList.contains('multi');
    grid?.classList.toggle('multi', multi);
    if (!multi) {
      partsEl.innerHTML = '';
      const p = info.get(shots[0]); if (!p) return;
      // back to one screenshot: drop what belonged to the removed ones
      if (wasMulti && refIn) refIn.value = p.reference || '';
      if (p.amount && amtIn) {
        amtIn.value = p.amount; syncAfter();
        if (radios.length && (!state.hideWhenUnpaid || p.amount > 0)) { const next = payStateFromAmt(state.total, state.paid, p.amount); setRadio(next); state.onPayChange?.(next) }
      }
      if (p.date && dateIn) dateIn.value = p.date;
      if (p.time && timeIn) timeIn.value = p.time;
      if (p.mode && modeIn && MODES.includes(p.mode)) modeIn.value = p.mode;
      if (p.reference && refIn) refIn.value = p.reference;
      return;
    }
    partsEl.innerHTML = shots.map((x, i) => { const p = info.get(x) || {}; return `<fieldset class="payCard" data-pcard="${i}">
      <div class="payCardHead"><img src="${esc(x)}" alt="Screenshot ${i + 1}" data-full="1" title="Click to open"><b>Screenshot ${i + 1}</b><span class="bad" data-pnote="${i}"></span></div>
      <div class="payCardGrid">
        <label>Amount (₹)<input type="number" min="0" step="any" data-pk="amount" value="${esc(p.amount ?? '')}"></label>
        <label>Date<input type="date" data-pk="date" value="${esc(p.date || '')}"></label>
        <input type="hidden" data-pk="time" value="${esc(p.time || '')}">
        <label>Payment Mode<select data-pk="mode"><option value="">Choose</option>${MODES.map(m => `<option ${p.mode === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <input type="hidden" data-pk="reference" value="${esc(p.reference || '')}">
      </div></fieldset>` }).join('') + '<div class="payPartsSum"><b data-psum></b></div>';
    sumParts();
  };
  let touched = false;
  const onPartEdit = e => {
    const k = e.target.dataset?.pk, card = e.target.closest('[data-pcard]'); if (!k || !card) return;
    const src = shots[+card.dataset.pcard];
    if (k === 'amount') touched = true;
    info.set(src, { ...info.get(src), [k]: k === 'amount' ? +e.target.value || 0 : e.target.value.trim() });
    sumParts();
  };
  partsEl.addEventListener('input', onPartEdit); partsEl.addEventListener('change', onPartEdit);
  // a single screenshot is edited in the normal fields: remember that for when a second one is added
  [['amount', amtIn], ['date', dateIn], ['time', timeIn], ['mode', modeIn], ['reference', refIn]].forEach(([k, el]) => el?.addEventListener('change', () => {
    if (shots.length === 1) info.set(shots[0], { ...info.get(shots[0]), [k]: k === 'amount' ? +el.value || 0 : el.value.trim() });
  }));
  const setShot = src => { shots = payShots(src); if (!shots.length && fileIn) fileIn.value = ''; renderShots(); applyParts() };
  if (fileIn) fileIn.onchange = async e => {
    const files = [...(e.target.files || [])]; if (!files.length) return;
    const added = [];
    let repeats = 0;
    for (const f of files) { const x = await shrink(f); if (shots.includes(x)) { repeats++; continue } shots.push(x); added.push([f, x]); }
    fileIn.value = ''; renderShots();
    const refuse = () => alert('This payment screenshot is already added. The same payment cannot be counted twice.');
    if (!added.length) return refuse();
    scanSeq++;
    if (scanEl) { scanEl.className = 'payScanStatus'; scanEl.hidden = false; scanEl.textContent = 'Reading screenshot to auto-fill payment details…' }
    let balanceShots = 0;
    for (const [f, x] of added) {
      const found = await extractPaymentFromFile(f, x, state);
      if (!found.notPayment) { info.set(x, found); continue }
      // taken back off the form, so it can neither fill an amount nor be saved as proof
      if (shots.includes(x)) shots.splice(shots.indexOf(x), 1); balanceShots++;
    }
    for (let i = added.length - 1; i >= 0; i--) if (!shots.includes(added[i][1])) added.splice(i, 1);
    if (balanceShots) { renderShots(); alert('This is a bank balance screen, not a payment. Upload the screenshot of the payment made.') }
    // another picture of a payment already here: same reference, or the same amount, date and time
    for (const [, x] of added) {
      const b = info.get(x) || {}, at = shots.indexOf(x);
      const same = a => a.reference && b.reference ? a.reference === b.reference : +a.amount > 0 && +a.amount === +b.amount && !!a.date && a.date === b.date && !!a.time && a.time === b.time;
      if (at > 0 && shots.slice(0, at).some(o => same(info.get(o) || {}))) { shots.splice(at, 1); info.delete(x); repeats++ }
    }
    if (repeats) { renderShots(); refuse() }
    if (--scanSeq) return;
    if (!shots.length) { if (scanEl) scanEl.hidden = true; return }
    applyParts();
    if (scanEl) {
      const read = shots.filter(x => info.get(x)?.amount).length;
      scanEl.className = 'payScanStatus ' + (read === shots.length ? 'good' : 'warn');
      scanEl.textContent = read === shots.length ? `Read ${read} screenshot${read > 1 ? 's' : ''} and added up the amounts. Please check.` : `Read the amount from ${read} of ${shots.length} screenshots. Correct the total by hand.`;
    }
  };
  listEl?.addEventListener('click', e => {
    const rm = e.target.closest('[data-rmshot]'); if (!rm) return;
    const idx = +rm.dataset.rmshot, w = document.createElement('dialog'); w.className = 'readyDlg';
    w.innerHTML = '<form method="dialog"><b>Remove this screenshot?</b><p class="mute">Its payment details will be removed too. This cannot be undone once you save.</p><div class="actions"><button type="button" class="primary" data-yes>Yes, remove</button><button type="button" data-no>Keep it</button></div></form>';
    document.body.append(w); w.showModal(); w.onclose = () => w.remove(); w.querySelector('[data-no]').onclick = () => w.close();
    w.querySelector('[data-yes]').onclick = () => { w.close(); shots.splice(idx, 1); touched = true; renderShots(); applyParts();
    if (!shots.length) { for (const el of [amtIn, dateIn, timeIn, modeIn, refIn]) if (el) el.value = ''; radios.forEach(x => { x.checked = false }); syncAfter() }
    if (!shots.length && scanEl) scanEl.hidden = true };
  });
  radios.forEach(r => r.addEventListener('change', () => {
    if (!r.checked) return;
    if (amtIn) {
      if (r.value === 'Fully paid') amtIn.value = bal();
      else if (r.value === 'Partially paid') amtIn.value = round(bal() / 2);
      else if (r.value === 'Overpaid') { if (!(+amtIn.value > bal())) amtIn.value = bal() || ''; setTimeout(() => amtIn.focus(), 0) }
      else amtIn.value = 0;
    }
    syncAfter();
    state.onPayChange?.(r.value);
  }));
  amtIn?.addEventListener('input', () => {
    syncAfter();
    if (amtIn.value !== '' && radios.length && (!state.hideWhenUnpaid || +amtIn.value > 0)) {
      setRadio(payStateFromAmt(state.total, state.paid, amtIn.value));
    }
  });
  renderShots();
  if (state.parts?.length) applyParts();
  syncAfter();
  if (state.reread && shots.length) (async () => {
    if (scanEl) { scanEl.className = 'payScanStatus'; scanEl.hidden = false; scanEl.textContent = 'Reading the screenshots…' }
    for (const x of [...shots]) {
      if (info.get(x)?.amount) continue;
      try { info.set(x, await extractPaymentFromFile(new File([await (await fetch(x)).blob()], 'payment.jpg', { type: 'image/jpeg' }), x, state)) } catch {}
    }
    if (!root.isConnected) return;
    applyParts();
    const read = shots.filter(x => info.get(x)?.amount).length;
    if (scanEl) { scanEl.className = 'payScanStatus ' + (read === shots.length ? 'good' : 'warn'); scanEl.textContent = read === shots.length ? 'Screenshots read. Please check.' : `Could not read the amount on ${shots.length - read} of ${shots.length} screenshots. Type it in.` }
  })();
  syncDue(+amtIn?.value || 0);
  needDate();
  return { getParts: () => shots.map(x => info.get(x) || {}), getShot: () => packShots(shots), getShots: () => [...shots], setShot, syncAfter, setRadio, updateTotals(total, paid) { state.total = total; state.paid = paid; syncAfter() } };
}
function paymentForm(old, preset) {
  const r = structuredClone(old || preset || blank('payments'));
  const invs = db.invoices.filter(i => i.status !== 'Draft');
  r.invoice ||= invs[0]?.number || '';
  r.date ||= day(0);
  r.time ||= nowTime24();
  r.mode ||= MODES[0];
  const invOf = num => db.invoices.find(i => i.number === num);
  const stats = inv => {
    if (!inv) return { label: 'Invoice', customer: '—', total: 0, paid: 0, history: [] };
    const total = totals(inv).total, allPay = db.payments.filter(p => p.invoice === inv.number && (!old || p.id !== old.id));
    const paid = round(sum(allPay, p => p.amount) + sum(db.creditnotes.filter(c => c.invoice === inv.number), c => c.amount));
    return { label: 'Invoice ' + inv.number, customer: inv.customer, total, paid, history: allPay };
  };
  const initInv = invOf(r.invoice), st0 = stats(initInv);
  if (r.amount === undefined || r.amount === '') r.amount = Math.max(0, round(st0.total - st0.paid));
  const initPay = payStateFromAmt(st0.total, st0.paid, r.amount);
  const backUrl = initInv ? `#/invoices/${initInv.id}` : '#/payments';
  $('#main').innerHTML = `<div class="head neat"><h1>${old ? 'Edit ' + esc(old.number) : 'Record Payment'}</h1></div>
    <form class="card neat" id="f">
      <div class="form">
        <label>Payment# <b class="req">*</b><input name="number" value="${esc(r.number)}" required></label>
        <label>Invoice <b class="req">*</b><select name="invoice" required>${invs.map(i => `<option value="${esc(i.number)}" ${i.number === r.invoice ? 'selected' : ''}>${esc(i.number)} · ${esc(i.customer)}</option>`).join('')}</select></label>
      </div>
      <div id="paySumBox">${paySummaryHtml(st0)}</div>
      <div id="payFields">${payRadiosHtml(initPay)}${payFieldsHtml({ amount: r.amount, date: r.date, time: r.time, mode: r.mode, reference: r.reference || '', notes: r.notes || '', shot: r.shot || '' })}</div>
      ${old ? '' : `<div class="payGrid" style="margin-top:6px"><label>Payment check<select name="verify"><option value="ok">Received</option><option value="reject">Not received (reject invoice)</option></select></label><label>Rejection reason (if rejecting)<input name="vnote" placeholder="e.g. payment not credited"></label></div>`}
      <div class="actions"><button class="primary">${old ? 'Save' : 'Record Payment'}</button><a class="btn" href="${backUrl}">Cancel</a>
        ${old && /Admin/.test(user.role) ? '<button type="button" id="del">Delete</button>' : ''}</div>
    </form>`;
  const form = $('#f'), pfState = { total: st0.total, paid: st0.paid, shot: r.shot || '' };
  const pf = wirePayFields($('#payFields'), pfState);
  form.elements.invoice.onchange = e => {
    const st = stats(invOf(e.target.value)), bal = Math.max(0, round(st.total - st.paid));
    $('#paySumBox').innerHTML = paySummaryHtml(st);
    form.elements.amount.value = bal;
    pf.setRadio(payStateFromAmt(st.total, st.paid, bal));
    pf.updateTotals(st.total, st.paid);
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const f = form.elements, inv = invOf(f.invoice.value);
    if (!inv) return alert('Select a sent invoice first.');
    if (!old && f.verify?.value === 'reject') {
      const note = f.vnote.value.trim();
      if (!note) return alert('Add the reason for rejecting the payment.');
      inv.rejected = { reason: note, by: user.name, role: user.role, date: day(0) };
      save(); location.hash = '#/invoices/' + inv.id; return;
    }
    const number = f.number.value.trim(), amt = +f.amount.value;
    if (db.payments.some(x => x.id !== r.id && x.number === number)) return alert('That number is already used.');
    const open = round(balance(inv) + (old && old.invoice === inv.number ? +old.amount : 0));
    if (!(amt > 0)) return alert('Enter an amount above zero.');
    if (amt > open && !await ask(`${money(amt - open)} is more than the balance. Keep it as unused credit for this customer?`)) return;
    Object.assign(r, { number, invoice: inv.number, customer: inv.customer, amount: amt, date: f.date.value, time: f.time.value, mode: f.mode.value, reference: f.reference.value.trim(), notes: f.notes.value.trim(), shot: pf.getShot() });
    if (!old) r.verified = { by: user.name, date: day(0), status: amt >= open ? 'full' : 'partial', note: f.vnote?.value.trim() || '' };
    if (old) Object.assign(db.payments.find(x => x.id === old.id), r); else db.payments.push({ ...r, id: 'p' + Date.now() });
    syncOrderPay();
    const pc = db.customers.find(x => x.name === r.customer); if (pc) delete pc.prospect;
    leadStage(r.customer, 'Won', received(inv), r.date);
    save();
    location.hash = '#/invoices/' + inv.id;
  };
  if ($('#del')) $('#del').onclick = async () => {
    if (await ask('Delete this payment?')) { db.payments = db.payments.filter(x => x.id !== old.id); syncOrderPay(); save(); location.hash = backUrl }
  };
}
// Accounts check payment and either mark paid or create invoice for orders & paid samples
function accountsDialog(r) {
  const smp = isSample(r), canInv = !smp && can('invoices', 'w'), t = totals(r).total, paid = smp ? 0 : invoicesOf(r).reduce((n, i) => n + received(i), 0), oi = r.prod?.orderInfo || {};
  const initAmt = oi.amount !== undefined ? oi.amount : (oi.pay === 'Not paid' ? 0 : Math.max(0, round(t - paid)));
  const initPay = oi.pay || payStateFromAmt(t, paid, initAmt);
  const d = document.createElement('dialog'); d.className = 'readyDlg payDlg';
  d.innerHTML = `<form method="dialog"><b>${smp ? 'Approve Sample' : 'Payment check'} · ${esc(smp ? r.number : (r.prod?.orderNo || r.number))}</b><div class="mute" style="margin-bottom:6px">${smp ? 'Check the payment, pick the dispatch team, then approve.' : `Confirm payment to send to ${esc(locName(r.team) || 'dispatch')}.`}</div>
    ${paySummaryHtml({ label: smp ? 'Sample ' + r.number : (r.prod?.orderNo ? 'Order ' + r.prod.orderNo : 'Quote ' + r.number), customer: r.customer, total: t, paid, history: smp ? [] : invoicesOf(r).flatMap(i => db.payments.filter(p => p.invoice === i.number)) })}
    ${oi.note ? `<div class="roNote" style="margin-bottom:8px"><span>Sales notes (${esc(oi.noteBy || r.owner || 'Sales')})</span><div>${esc(oi.note)}</div></div>` : ''}
    ${payRadiosHtml(initPay)}
    ${payFieldsHtml({ amount: initAmt, date: oi.date || day(0), time: oi.time || nowTime24(), mode: oi.mode || MODES[0], reference: oi.reference || '', notes: '', shot: r.payShot || '', reqAmt: false })}
    ${smp ? `<div class="payopts" style="margin-top:10px"><span>Dispatch team *</span><div class="locOpts">${SAMPLE_TEAMS.map(t => `<label class="payopt"><input type="radio" name="team" value="${esc(t)}" ${r.team === t ? 'checked' : ''} required>${esc(locName(t))}</label>`).join('')}</div></div><label>Note to production team<textarea name="note" rows="2" placeholder="Optional instructions for the production / dispatch team">${esc(oi.headNote || '')}</textarea></label>` : ''}
    <div class="actions"><button type="submit" class="primary" data-act="mark">${smp ? 'Approve' : 'Mark as paid'}</button>${smp ? '<button type="submit" formnovalidate data-act="nopay">Approve without payment</button>' : ''}${canInv ? '<button type="submit" data-act="invoice">Create invoice</button>' : ''}<button type="button" data-x>Cancel</button></div></form>`;
  document.body.appendChild(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const pf = wirePayFields(d, { total: t, paid, shot: r.payShot || '' });
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const act = e.submitter?.dataset.act || 'mark', f = e.target.elements;
    if (act === 'nopay') {
      const pr = r.prod ||= {};
      pr.orderInfo = { ...(pr.orderInfo || {}), pay: 'Not paid', amount: 0 };
      pr.noPayApproval = { by: user.name, date: day(0) }; delete pr.acctPending;
      if (!f.team?.value) return alert('Choose the dispatch team.');
      finishSampleApprove(r, f.team.value, f.note.value.trim());
      save(); d.close(); route(); return void alert(`${r.number} approved without payment and sent to ${locName(f.team.value)}.`);
    }
    const amt = Math.max(0, +f.amount.value || 0);
    const pay = payStateFromAmt(t, paid, amt);
    const shot = pf.getShot(); if (shot) r.payShot = shot; else delete r.payShot;
    const pNotes = f.notes.value.trim(), pRef = f.reference.value.trim();
    const pr = r.prod ||= {}; pr.orderInfo = { ...(pr.orderInfo || {}), pay, amount: amt, date: f.date.value || day(0), time: f.time.value || '', mode: f.mode.value, reference: pRef, ...(pNotes ? { acctNote: pNotes } : {}) };
    delete pr.acctPending;
    Object.assign(pr, { accountsBy: user.name, accountsDate: day(0), ...(smp ? { paidBy: user.name } : {}) });
    if (smp) {
      if (!f.team?.value) return alert('Choose the dispatch team.');
      finishSampleApprove(r, f.team.value, f.note.value.trim());
      save(); d.close(); route(); return void alert(`${r.number} approved and sent to ${locName(f.team.value)}.`);
    }
    delete pr.held; delete pr.rejected;
    const readyForProd = opsApproved(r);
    if (!['Dispatched', 'Delivered', 'Closed'].includes(r.status)) r.status = readyForProd ? 'Approved' : 'Sent for Approval';
    if (act === 'mark') {
      save(); d.close();
      if (readyForProd && can('production')) location.hash = '#/production/' + r.id;
      else { route(); alert(readyForProd ? `${r.prod?.orderNo || r.number} marked as paid and sent to Production.` : `${r.number} payment checked; waiting for Operations approval.`) }
      return;
    }
    const inv = blank('invoices');
    Object.assign(inv, { id: 'i' + Date.now(), customer: r.customer, owner: r.owner, discount: r.discount, lines: structuredClone(r.lines), status: 'Sent', quote: r.number, reference: r.number, payTerms: 'Due on Receipt', due: day(0) });
    if (r.shipTo) inv.shipTo = { ...r.shipTo }; if (r.billTo) inv.billTo = { ...r.billTo };
    ['subject', 'notes', 'terms', 'taxType', 'taxRate', 'adjustment', 'adjustmentLabel'].forEach(n => { if (r[n] !== undefined) inv[n] = r[n] });
    db.invoices.push(inv);
    if (amt > 0) db.payments.push({ id: 'pay' + Date.now(), number: nextNo('payments'), date: f.date.value || day(0), time: f.time.value || '', invoice: inv.number, customer: r.customer, mode: f.mode.value, amount: amt, reference: pRef || (r.prod?.orderNo || r.number), notes: pNotes, shot });
    save(); d.close(); location.hash = '#/invoices/' + inv.id;
  };
}
// payment status shown in Production follows the invoices once they exist; before that it is what the approver chose
const livePay = r => {
  const inv = invoicesOf(r).filter(i => i.status !== 'Draft');
  if (!inv.length) return r.prod?.orderInfo?.pay || 'Not paid';
  if (inv.every(i => balance(i) <= 0)) return inv.some(i => i.payStatus === 'Overpaid' || settled(i) - totals(i).total > 0.005) ? 'Overpaid' : 'Fully paid';
  return inv.some(i => received(i) > 0) ? 'Partially paid' : 'Not paid';
};
// once invoices exist, their payment status replaces what the approver chose
const syncOrderPay = () => { let ch = 0; (db.quotes || []).forEach(o => { const oi = o.prod?.orderInfo; if (oi && invoicesOf(o).some(i => i.status !== 'Draft')) { const p = livePay(o); if (oi.pay !== p) { oi.payApprover ??= oi.pay; oi.pay = p; ch++ } } }); return ch };
const orderInfoBar = r => { const pr = r.prod || {}, invs = isSample(r) ? [] : invoicesOf(r).filter(i => can('invoices'));
  const invHtml = invs.map(i => `<a class="pill" href="#/invoices/${i.id}">${esc(i.number)}</a> ${tag(invState(i))}`).join(' ');
  if (!pr.orderNo) return invHtml ? `<div class="orderbar"><b>Invoice</b> ${invHtml}</div>` : ''; const oi = pr.orderInfo || {};
  return `<div class="orderbar"><b>Order ${esc(pr.orderNo)}</b><span class="payline">${payDot(livePay(r))} ${esc(livePay(r))}</span>${db.quotes.includes(r) ? orderSwitch(r) + soButton(r) : ''}${typeof canEditOrder === 'function' && canEditOrder(r) && db.quotes.includes(r) ? `<button type="button" class="btn" data-oedit="${r.id}">✎ Edit</button>` : ''}${db.quotes.includes(r) && can('production') && prodVisible(r) && (!isExec() || r.owner === user.name) && !location.hash.startsWith('#/production/') ? `<a class="btn soOpen" href="#/production/${r.id}">Open Sales Order →</a>` : ''}${canRecordPay(r) && !(pr.payReqs || []).some(q => q.status === 'pending') ? `<button type="button" class="btn primary" data-addpay="${r.id}">+ Add Payment</button>` : (pr.payReqs || []).some(q => q.status === 'pending') ? '<span class="tag wait">Payment waiting for approval</span>' : ''}${oi.note ? `<span class="mute">· Sales (${esc(oi.noteBy || r.owner || 'Sales')}): ${esc(oi.note)}</span>` : ''}${oi.opsNote ? `<span class="mute">· Ops${oi.opsNoteBy ? ` (${esc(oi.opsNoteBy)})` : ''}: ${esc(oi.opsNote)}</span>` : ''}${invHtml ? `<span class="mute">·</span> <b>Invoice</b> ${invHtml}` : ''}</div>`; };
function raiseProblem(r) {
  const no = r.prod?.orderNo || r.number, media = [];
  const d = document.createElement('dialog'); d.className = 'readyDlg newIssueDlg';
  d.innerHTML = `<form><div class="rdHead"><b>Raise issue · ${esc(no)}</b><button type="button" class="btn" data-x>Close</button></div>
    <label>Issue faced *<textarea name="text" rows="3" required></textarea></label>
    <label>Notes<textarea name="note" rows="2"></textarea></label>
    <label>Photos or videos<input type="file" name="media" accept="image/*,video/*" multiple></label>
    <div class="issueMedia" data-list></div>
    <label>Assign to sales person<select name="assignee"><option value="">Not assigned</option>${staff().map(n => `<option value="${esc(n)}" ${n === r.owner ? 'selected' : ''}>${esc(who(n))}</option>`).join('')}</select></label>
    <div class="actions"><button type="submit" class="primary">Raise issue</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  const form = d.querySelector('form'), f = form.elements, list = d.querySelector('[data-list]');
  let reading = false;
  const show = () => { list.innerHTML = media.map((m, i) => `<span>${mediaTag(m)}<button type="button" data-rm="${i}" aria-label="Remove">✕</button></span>`).join('') };
  list.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { media.splice(+b.dataset.rm, 1); show() } };
  f.media.onchange = async () => {
    const files = [...f.media.files]; f.media.value = ''; reading = true;
    for (const file of files) {
      const video = file.type.startsWith('video/');
      if (video && file.size > 3000000) { alert(file.name + ' is larger than 3 MB. Upload a shorter video.'); continue }
      media.push({ type: video ? 'video' : 'image', name: file.name, src: video ? await readDataUrl(file) : await shrink(file) });
    }
    reading = false; show();
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (reading) return alert('Still attaching the files, one moment.');
    const text = f.text.value.trim(); if (!text) return alert('Describe the issue.');
    (db.issues ||= []).push({ id: 'iss' + Date.now(), soId: r.id, so: r.number, customer: r.customer, text, note: f.note.value.trim(), media, assignee: f.assignee.value, by: user.name, role: user.role, date: day(0), time: stamp(), status: 'Ongoing', log: [] });
    try { save() } catch { db.issues.pop(); return alert('Not enough browser storage for these files. Remove the video or some photos.') }
    d.close(); route();
  };
}
const mediaTag = m => m.type === 'video' ? `<video src="${esc(m.src)}" controls preload="metadata"></video>` : `<img src="${esc(m.src)}" alt="${esc(m.name || 'Photo')}" data-full="1">`;
document.addEventListener('click', e => { const b = e.target.closest('[data-newissue]'); if (b) { const o = findProd(b.dataset.newissue); if (o) raiseProblem(o) } });
let prodTab = 'All', prodDrafts = false;
const stackTable = html => {
  const heads = [...html.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
  return html.replace(/<table>/, '<table class="stackm">').replace(/<tr(?: [^>]*)?>(?:(?!<\/tr>)[\s\S])*?<\/tr>/g, row => { if (row.includes('<th')) return row; let i = 0; return row.replace(/<td(?=[ >])/g, () => '<td data-l="' + (heads[i++] || '') + '"') });
};
const issueMeta = i => {
  const o = findProd(i.soId) || {}, lr = o.prod?.lr || {}, c = db.customers.find(x => x.name === (o.customer || i.customer)) || {};
  const area = (lr.to || c.shipping?.city || c.billing?.city || c.state || '').trim();
  return { courier: (lr.courier || '').trim(), area: area.replace(/\b\w/g, ch => ch.toUpperCase()) };
};
function dispatchTable(rows) {
  if (!rows.length) return '<div class="card"><p class="mute" style="padding:16px">No dispatched orders yet.</p></div>';
  return stackTable(`<div class="card scroll"><table><tr><th>Dispatch date</th><th>Ord no.</th><th>Customer</th><th>Courier</th><th>LR no.</th><th>Total freight</th><th>Dispatched by</th><th>Issues</th><th></th></tr>${rows.map(r => { const p = r.prod || {}, lr = p.lr || {}, oi = (db.issues || []).filter(i => i.soId === r.id && i.status !== 'Completed').length;
    return `<tr><td><b>${esc(lr.dispatch || p.dispatchedDate ? fmt(lr.dispatch || p.dispatchedDate) : '—')}</b></td><td><a href="#/dispatches/${r.id}">${esc(r.prod?.orderNo || '—')}</a>${canDetails(r) && needsDetails(r) ? ' <button type="button" class="pill warn" data-fill="' + r.id + '" title="Photos added, details not filled" style="cursor:pointer">📝 Fill details</button>' : ''}${nextPhotoBtn(r)}</td><td>${esc(r.customer)}</td><td>${esc(lr.courier || '—')}</td><td>${esc(lr.tracking || '—')}</td><td>${lr.freight ? money(+lr.freight) : '—'}</td><td>${esc(p.dispatchedBy || '—')}</td><td>${oi ? `<a class="tag red" href="#/issues" data-idet2="${(db.issues||[]).filter(i => i.soId === r.id && i.status !== 'Completed').slice(-1)[0].id}">${oi} open</a>` : '<span class="mute">—</span>'}</td><td>${prodStage(r) === 'Dispatched' && isOpsTeam() ? `<button type="button" class="primary" data-pact="deliver:${r.id}">Mark as Delivered</button> ` : ''}<button type="button" data-rissue="${r.id}">Raise issue</button></td></tr>`; }).join('')}</table></div>`);
}
function ensureOrderNos() { let ch = 0; (db.quotes || []).filter(o => ['Approved', 'Confirmed', 'Dispatched', 'Delivered', 'Closed'].includes(o.status) && !o.prod?.orderNo).sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(o => { (o.prod ||= {}).orderNo = nextOrderNo(); ch++ }); if (ch) save() }
// the next photo step, right on the list row so the order need not be opened
function nextPhotoBtn(r, big) {
  const st = prodStage(r), pr = r.prod || {}, ph = pr.photos || {}, smp = isSample(r);
  if (!['Approved', 'Dispatched'].includes(st)) return '';
  if (smp ? !(canPackSample() && !pr.verifiedBy && (r.team === 'Bhiwandi' || pr.verified)) : !canPhoto(r)) return '';
  const slot = PHOTO_SLOTS.filter(([k]) => !smp || k === 'ready' || k === 'lr').find(([k]) => !(ph[k] || []).length);
  if (!slot) return '';
  const [key, lbl] = slot, name = key === 'lr' ? (smp ? 'LR' : lrName(r)) : smp ? 'Sample Parcel' : lbl.replace(/ \(.*/, '');
  return ` <label class="${big ? 'btn primary' : 'pill warn'}" style="cursor:pointer;display:inline-block">+ Add ${esc(name)} photo<input type="file" accept="image/*" multiple hidden data-pup="${r.id}:${key}"></label>`;
}
function productionPage() {
  if (syncOrderPay()) save();
  const base = (db.quotes || []).filter(o => (!isExec() || o.owner === user.name) && prodVisible(o));
  ensureOrderNos();
  const adm = isAdminRole(), pri = adm ? ['Approved', 'Sent for Approval', 'Dispatched', 'Delivered', 'Draft', 'Rejected'] : ['Sent for Approval', 'Approved', 'Dispatched', 'Delivered', 'Rejected'];
  const vis = base.filter(r => ['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(prodStage(r)));
  const rank = r => { const i = pri.indexOf(prodStage(r)); return i < 0 ? 99 : i };
  if (prodTab === 'Delivered') prodTab = 'Completed';
  const fk = prodTab === 'Dispatched' ? 'dispatches' : prodTab === 'Completed' ? 'completed' : 'production';
  const inTab = (r, t) => t === 'All' || (t === 'Completed' ? ['Delivered', 'Closed'].includes(prodStage(r)) : prodStage(r) === t);
  const tabRows = vis.filter(r => inTab(r, prodTab)).sort((a, b) => rank(a) - rank(b) || orderDate(b).localeCompare(orderDate(a)));
  const shown = applyTabFilter(fk, tabRows);
  tabRedraw[fk] = () => productionPage();
  $('#main').innerHTML = `<div class="remPage"><div class="head"><div class="headTitle"><h1>Sales Order</h1>${filterBtnHtml(fk, tabRows)}</div></div><div class="fltChips" data-tchips="${fk}">${filterChipsHtml(fk)}</div>
    <div class="sq-cats">${['Approved', 'Dispatched', 'Completed', 'All'].map(t => `<button type="button" class="sq-tab ${prodTab === t ? 'on' : ''}" data-ptab="${t}"><span>${t}</span><b>${vis.filter(r => inTab(r, t)).length}</b></button>`).join('')}</div>
    ${prodTab === 'Dispatched' ? dispatchTable(shown) : shown.length ? stackTable(`<div class="card scroll"><table><tr><th>Date</th><th>Ord no.</th><th>Customer</th><th>Items</th><th>Payment</th><th>Status</th><th>Dispatch date</th><th>Delivered date</th><th>Issues</th></tr>${shown.map(r => { const n = Object.values(r.prod?.photos || {}).flat().length, oi = (db.issues || []).filter(i => i.soId === r.id && i.status !== 'Completed').length;
      const to = prodTab === 'Completed' ? 'completed' : 'production';
      return `<tr><td><a href="#/${to}/${r.id}">${esc(fmt(orderDate(r)))}</a></td><td><a href="#/${to}/${r.id}">${esc(r.prod?.orderNo || '—')}</a>${canDetails(r) && needsDetails(r) ? ' <button type="button" class="pill warn" data-fill="' + r.id + '" title="Photos added, details not filled" style="cursor:pointer">📝 Fill details</button>' : ''}${nextPhotoBtn(r)}</td><td>${esc(r.customer)}</td><td class="issueText">${esc(itemNames((r.lines || []).filter(l => l.item).map(l => l.item + ' × ' + l.qty).join(', ')) || '—')}</td><td>${`<span class="payline">${payDot(livePay(r))} ${esc(livePay(r))}</span>${r.prod?.orderInfo?.note ? `<div class="mute why">Sales (${esc(r.prod.orderInfo.noteBy || r.owner || 'Sales')}): ${esc(r.prod.orderInfo.note)}</div>` : ''}${r.prod?.orderInfo?.opsNote ? `<div class="mute why">Ops${r.prod.orderInfo.opsNoteBy ? ` (${esc(r.prod.orderInfo.opsNoteBy)})` : ''}: ${esc(r.prod.orderInfo.opsNote)}</div>` : ''}`}</td><td>${stageTrack(r)}</td><td>${esc(r.prod?.dispatchedDate ? fmt(r.prod.dispatchedDate) : '—')}</td><td>${esc(r.prod?.deliveredDate ? fmt(r.prod.deliveredDate) : '—')}</td><td>${oi ? `<span class="tag red" style="cursor:pointer" data-idet2="${(db.issues||[]).filter(i => i.soId === r.id && i.status !== 'Completed').slice(-1)[0].id}">${oi} open</span>` : '—'}</td></tr>` }).join('')}</table></div>`) : '<div class="sq-empty">No orders here yet.</div>'}</div>`;
  $('#main').onclick = e => { const t = e.target.closest('[data-ptab]'); if (t) { prodTab = t.dataset.ptab; const page = prodTab === 'Dispatched' ? '#/dispatches' : prodTab === 'Completed' ? '#/completed' : '#/production'; if (location.hash === page) productionPage(); else location.hash = page } const ri = e.target.closest('[data-rissue]'); if (ri) { const o = findProd(ri.dataset.rissue); if (o) raiseProblem(o) } };
}
let osTab = 'All';
const APPROVAL_EXCL = new Set(['Draft', 'Sent', 'Accepted', 'Declined', 'Cancelled']);
function orderStatusPage(id) {
  if (syncOrderPay()) save();
  ensureOrderNos();
  const base = mine('quotes').filter(q => !APPROVAL_EXCL.has(q.status || 'Draft'));
  if (id) {
    const q = base.find(x => x.id === id) || mine('quotes').find(x => x.id === id && !APPROVAL_EXCL.has(x.status || 'Draft'));
    if (!q) return $('#main').innerHTML = '<div class="head"><h1>Order not found</h1><a class="btn" href="#/orderstatus">← All Orders</a></div>';
    const c = db.customers.find(x => x.name === q.customer) || {}, pr = q.prod || {}, lr = pr.lr || {}, oi = pr.orderInfo || {}, ph = pr.photos || {};
    const invs = invoicesOf(q), invNos = new Set(invs.map(i => i.number));
    const pays = (db.payments || []).filter(p => invNos.has(p.invoice)), cns = (db.creditnotes || []).filter(cn => invNos.has(cn.invoice));
    const dcs = (db.challans || []).filter(dc => dc.customer === q.customer && [q.number, pr.orderNo].filter(Boolean).some(n => dc.reference === n || dc.quote === n));
    const issues = (db.issues || []).filter(i => i.soId === q.id);
    const t = totals(q), invTotal = sum(invs.filter(i => i.status !== 'Draft'), i => totals(i).total), paidTotal = sum(invs, received), bal = Math.max(0, round(t.total - paidTotal));
    const st = prodStage(q), sentIdx = ['Draft', 'Sent', 'Accepted'].includes(q.status || 'Draft') ? 0 : ['Sent for Approval', 'With Accounts', 'On Hold'].includes(st) ? 1 : st === 'Approved' ? 2 : st === 'Dispatched' ? 3 : ['Delivered', 'Closed'].includes(st) ? 4 : 0;
    const quoteItems = (q.lines || []).filter(l => l.item), orderedTotal = sum(quoteItems, l => +l.qty || 0);
    const doneTotal = pr.ready?.lines?.length ? sum(pr.ready.lines, l => l.checked ? (+l.total || 0) : 0) : ['Dispatched', 'Delivered', 'Closed'].includes(st) ? orderedTotal : 0;
    const donePct = orderedTotal ? Math.min(100, Math.round(doneTotal * 100 / orderedTotal)) : 0;
    const itemProg = quoteItems.map(l => {
      const rl = (pr.ready?.lines || []).find(x => x.item === l.item);
      const ord = +l.qty || 0, got = rl ? (rl.checked ? (+rl.total || 0) : 0) : (['Dispatched', 'Delivered', 'Closed'].includes(st) ? ord : 0);
      const pct = ord ? Math.min(100, Math.round(got * 100 / ord)) : 0, extra = Math.max(0, got - ord), left = Math.max(0, ord - got);
      return `<div class="osItemProg"><div class="osIpTop"><b>${esc(l.item)}</b><span>Ordered ${ord}${extra ? ` <b class="osExtra">+ Extra ${extra}</b>` : ''}</span></div>
        <div class="mute">Location: ${esc(locName(q.team) || 'Unassigned')} · Ready ${got} / Required ${ord} · ${left ? `${left} left` : '<span class="osGood">Nothing left</span>'}</div>
        <div class="osBar"><i style="width:${pct}%"></i></div></div>`;
    }).join('');
    const bannerTxt = st === 'Delivered' || st === 'Closed' ? ['good', `✅ Delivered${pr.deliveredDate ? ' · ' + fmt(pr.deliveredDate) : ''}`]
      : st === 'Dispatched' ? ['good', `🚚 Dispatched${lr.courier ? ' via ' + lr.courier : ''}${lr.tracking ? ' · LR ' + lr.tracking : ''}`]
      : st === 'Rejected' ? ['bad', `✕ Rejected${pr.rejected?.reason ? ' — ' + pr.rejected.reason : ''}`]
      : st === 'On Hold' ? ['wait', `⏸ On Hold${pr.held?.reason ? ' — ' + pr.held.reason : ''}`]
      : st === 'Approved' ? ['good', ph.lr?.length || ph.transport?.length ? '📍 At Dispatch — ready to go' : pr.ready ? '📦 Packed — Ready Qty confirmed' : `🏭 Order Approved${q.team ? ' · ' + locName(q.team) : ''}`]
      : ['Sent for Approval', 'With Accounts'].includes(st) ? ['wait', opsApproved(q) && !acctApproved(q) ? '⏳ Ops Approved — waiting for Accounts' : !opsApproved(q) && acctApproved(q) ? '⏳ Accounts Checked — waiting for Operations' : '⏳ Awaiting Operations & Accounts approval']
      : ['mid', `📄 Quotation (${q.status || 'Draft'})`];
    const docTile = (iconChar, title0, sub0, href, kind) => href
      ? `<a href="${href}" class="osDocTile"><span class="osTileIc">${iconChar}</span><span><b>${esc(title0)}</b><small>${esc(sub0)}</small></span></a>`
      : `<button type="button" class="osDocTile" data-ostile="${kind}"><span class="osTileIc">${iconChar}</span><span><b>${esc(title0)}</b><small>${esc(sub0)}</small></span></button>`;
    // date with the time, where it was recorded
    // the demo's made-up records have no clock times, so it shows sample ones; live data shows only real times
    let sample = 9 * 60 + 45;
    const clock = t => t || (cloud ? '' : (sample += 35, String(Math.floor(sample / 60) % 24).padStart(2, '0') + ':' + String(sample % 60).padStart(2, '0')));
    const at = (d, time) => { const t = clock(time); return fmt(d) + (t ? ' · ' + fmtTime(t) : '') }, photoAt = list => at(list.at(-1).date, list.at(-1).time);
    const journey = [
      ['SALES', [
        ['📝', 'Quotation Created', q.owner || 'Sales', `${q.number} · ${c.shipping?.city || c.state || q.customer}`, at(q.date, q.createdTime), 'done'],
        ['📤', 'Sent for Approval', pr.sentBy || '—', pr.sentBy ? (oi.note || 'Sent to Ops & Accounts') : sentIdx >= 1 ? 'Sent' : 'Not sent yet', pr.sentDate ? at(pr.sentDate, pr.sentTime) : sentIdx >= 1 ? fmt(q.date) : 'Upcoming', pr.sentBy || sentIdx >= 1 ? 'done' : 'wait']
      ]],
      ['APPROVALS', [
        ['☑', 'Ops Approval', pr.approvedBy || '—', pr.approvedBy ? `Approved${pr.orderNo ? ' · ' + pr.orderNo : ''}${q.team ? ' · ' + locName(q.team) : ''}${oi.opsNote ? ' · ' + oi.opsNote : ''}` : st === 'Rejected' && pr.rejected ? `Rejected: ${pr.rejected.reason}` : 'Pending Operations', pr.approvedDate ? at(pr.approvedDate, pr.approvedTime) : 'Pending', pr.approvedBy ? 'done' : st === 'Rejected' ? 'bad' : 'wait'],
        ['💳', 'Accounts Check', pr.accountsBy || '—', pr.accountsBy ? `${livePay(q)}${oi.acctNote ? ' · ' + oi.acctNote : ''}` : pr.acctPending ? 'Pending Accounts' : 'Waiting', pr.accountsDate ? at(pr.accountsDate, pr.accountsTime) : 'Pending', pr.accountsBy ? 'done' : 'wait']
      ]],
      ['PRODUCTION & PACKING', [
        ['📦', 'Ready Qty', pr.ready?.by || ph.ready?.[0]?.by || '—', pr.ready ? `${doneTotal} / ${orderedTotal} ready${pr.ready.mismatch ? ' (mismatch)' : ''}` : ph.ready?.length ? `${ph.ready.length} photo(s) uploaded` : 'Waiting for production', pr.ready?.date ? at(pr.ready.date, pr.ready.at) : ph.ready?.length ? photoAt(ph.ready) : 'Upcoming', pr.ready || ph.ready?.length ? 'done' : sentIdx >= 2 ? 'now' : 'fut'],
        ['🎁', 'Bundle & Transport', ph.transport?.[0]?.by || ph.bundle?.[0]?.by || '—', (ph.bundle?.length || ph.transport?.length) ? `${ph.bundle?.length || 0} bundle · ${ph.transport?.length || 0} transport photo(s)` : 'Once packed & sent to transport', ph.transport?.length ? photoAt(ph.transport) : ph.bundle?.length ? photoAt(ph.bundle) : 'Upcoming', ph.transport?.length ? 'done' : ph.bundle?.length ? 'now' : 'fut']
      ]],
      ['DISPATCH, DELIVERY & BILLING', [
        ['🚚', 'Dispatched', pr.dispatchedBy || '—', [lr.courier, lr.tracking && ('LR: ' + lr.tracking), lr.freight && money(+lr.freight)].filter(Boolean).join(' · ') || (sentIdx >= 3 ? 'Dispatched' : 'Once it leaves the warehouse'), (lr.dispatch || pr.dispatchedDate) ? at(lr.dispatch || pr.dispatchedDate, !lr.dispatch || lr.dispatch === pr.dispatchedDate ? pr.dispatchedTime : '') : 'Upcoming', sentIdx >= 3 ? 'done' : 'fut'],
        ['🧾', 'Delivery Challan / LR', ph.lr?.[0]?.by || dcs[0]?.owner || '—', ph.lr?.length ? `${ph.lr.length} receipt photo(s)${lr.tracking ? ' · ' + lr.tracking : ''}` : dcs.length ? `${dcs[0].number} · ${dcs[0].status}` : 'Not Done', ph.lr?.length ? photoAt(ph.lr) : dcs[0]?.date ? at(dcs[0].date) : 'Pending', (ph.lr?.length || dcs.length) ? 'done' : 'fut'],
        ['🏁', 'Delivered', pr.deliveredBy || '—', sentIdx >= 4 ? `Delivered to ${c.shipping?.city || c.state || q.customer}` : 'Once it reaches the customer', pr.deliveredDate ? at(pr.deliveredDate, pr.deliveredTime) : 'Upcoming', sentIdx >= 4 ? 'done' : 'fut'],
        ['📄', 'Tax Invoice', invs[0]?.owner || pr.accountsBy || '—', invs.length ? `${invs.map(i => i.number).join(', ')} · ${money(invTotal)}` : 'Not Done', invs[0]?.date ? at(invs[0].date, invs[0].createdTime) : 'Pending', invs.length ? 'done' : 'bad'],
        ['💰', 'Payment Received', pays[0] ? (invs[0]?.owner || 'Accounts') : '—', pays.length ? `${pays.map(p => `${p.number} (${p.mode})`).join(', ')} · ${money(paidTotal)}` : bal > 0 ? `${money(bal)} balance due` : 'Pending', pays.length ? at(pays.at(-1).date, pays.at(-1).time) : 'Pending', bal <= 0 && invs.length ? 'done' : pays.length ? 'now' : 'wait']
      ]]
    ];
    const itemsRows = (q.lines || []).filter(l => l.item && l.header === undefined).map((l, idx) =>
      `<tr><td>${idx + 1}</td><td><b>${esc(l.item)}</b>${l.description ? `<div class="mute">${esc(l.description)}</div>` : ''}</td><td class="num">${l.qty}</td><td class="num">${money(l.rate)}</td><td class="num">${l.tax || 0}%</td><td class="num">${money(l.qty * l.rate)}</td></tr>`).join('');
    const photoSec = PHOTO_SLOTS.map(([slot, lbl0]) => {
      const lbl = slot === 'lr' ? lrName(q) : lbl0, imgs = ph[slot] || [];
      return `<div class="pslot"><b>${esc(lbl)}</b>${imgs.length ? `<div class="pthumbs">${imgs.map((p, n) => `<span class="pthumb"><img src="${p.src}" alt="${esc(lbl)}" data-pview="${q.id}:${slot}:${n}"></span>`).join('')}</div><div class="mute pby">${esc(who(imgs.at(-1).by))}, ${esc(fmt(imgs.at(-1).date))}</div>` : '<span class="mute">No photo yet</span>'}</div>`;
    }).join('');
    $('#main').innerHTML = `<div class="remPage osPage">
      <div class="head"><div class="headTitle"><h1>${esc(pr.orderNo || q.number)} · ${esc(q.customer)}</h1>${quoteStage(q)}</div>
        ${can('quotes') ? `<a class="btn" href="#/quotes/${q.id}">View Quotation</a>` : ''}
        ${pr.orderNo && can('production') && prodVisible(q) ? `<a class="btn" href="#/production/${q.id}">View in Sales Order</a>` : ''}
        ${c.id && can('customers') ? `<a class="btn" href="#/customers/${c.id}">View Customer</a>` : ''}
        <a class="btn" href="#/orderstatus">← All Orders</a>
      </div>
      <div class="osBanner ${bannerTxt[0]}">${esc(bannerTxt[1])}</div>

      <div class="card osDocsWrap">
        <div class="osSecLbl">DOCUMENTS &amp; TRANSPORT</div>
        <div class="osDocTiles">
          ${docTile('📄', 'Quotation', `${q.number} · ${fmt(q.date)}`, can('quotes') ? '#/quotes/' + q.id : '', 'quote')}
          ${docTile('🏭', 'Order / Production', pr.orderNo ? `${pr.orderNo}${q.team ? ' · ' + locName(q.team) : ''}` : st, pr.orderNo && can('production') && prodVisible(q) ? '#/production/' + q.id : '', 'order')}
          ${docTile('📦', 'Packing / Ready Qty', pr.ready ? `${doneTotal} / ${orderedTotal} · ${fmt(pr.ready.date)}` : ph.ready?.length ? `${ph.ready.length} photo(s)` : 'Pending', '', 'ready')}
          ${can('challans') || dcs.length ? docTile('🚚', 'Delivery Challan / LR', dcs.length ? `${dcs[0].number} · ${dcs[0].status}` : (lr.courier || lr.tracking) ? [lr.courier, lr.tracking].filter(Boolean).join(' · ') : 'Pending dispatch', dcs.length && can('challans') ? '#/challans/' + dcs[0].id : '', 'dispatch') : docTile('🚚', 'LR / Dispatch', (lr.courier || lr.tracking) ? [lr.courier, lr.tracking].filter(Boolean).join(' · ') : 'Pending dispatch', '', 'dispatch')}
          ${can('invoices') ? docTile('🧾', 'Tax Invoice', invs.length ? `${invs.map(i => i.number).join(', ')} · ${money(invTotal)}` : 'Not invoiced', invs.length ? '#/invoices/' + invs[0].id : '', 'invoice') : ''}
          ${docTile('💳', 'Payment Received', pays.length ? `${pays.map(p => p.number).join(', ')} · ${money(paidTotal)}` : livePay(q), pays.length && can('payments') ? '#/payments/' + pays[0].id : '', 'payment')}
        </div>
      </div>

      <div class="card osProgWrap">
        <div class="osIpTop"><b>Overall — Ready ${doneTotal} / Req ${orderedTotal}</b><b>${donePct}%</b></div>
        <div class="osBar big"><i style="width:${donePct}%"></i></div>
        ${itemProg}
      </div>

      <div class="card scroll osJourneyCard">
        <div class="osCardHead"><span>FULL ORDER JOURNEY — QUOTATION TO DELIVERED</span><b>${esc(pr.orderNo || q.number)}</b></div>
        <table class="osJourneyTbl">
          <tr><th>STEP</th><th>BY</th><th>DETAIL</th><th>WHEN</th></tr>
          ${journey.map(([grp, rows]) => `<tr class="osGrpRow"><td colspan="4">${grp}</td></tr>`
            + rows.map(([ic, step, by, det, when, cls]) => `<tr class="osJRow ${cls}"><td><span class="osStepCell"><i>${ic}</i><b>${esc(step)}</b></span></td><td>${esc(by)}</td><td>${cls === 'bad' && det === 'Not Done' ? '<span class="osBadPill">✕ Not Done</span>' : esc(det)}</td><td class="${cls === 'fut' ? 'mute' : ''}">${esc(when)}</td></tr>`).join('')).join('')}
        </table>
      </div>

      <div class="osStats">
        <div class="card"><div class="mute">Order / Quote Total</div><b>${money(t.total)}</b></div>
        <div class="card"><div class="mute">Invoiced</div><b>${invs.length ? money(invTotal) : 'Not invoiced'}</b></div>
        <div class="card"><div class="mute">Paid</div><b style="color:${paidTotal > 0 ? '#15803d' : 'inherit'}">${money(paidTotal)}</b></div>
        <div class="card"><div class="mute">Balance Due</div><b style="color:${bal > 0 ? '#b45309' : '#15803d'}">${money(bal)}</b></div>
      </div>

      <div class="osGrid">
        <div class="card"><h3>Quotation &amp; Customer</h3><div class="form info osInfo">
          <div><div class="mute">Quote / Ref No.</div><div>${esc(q.number)}</div></div>
          <div><div class="mute">Quote Date</div><div>${esc(fmt(q.date))}</div></div>
          <div><div class="mute">Order No.</div><div><b>${esc(pr.orderNo || 'Not assigned')}</b></div></div>
          <div><div class="mute">Salesperson</div><div>${esc(q.owner || '—')}</div></div>
          <div><div class="mute">Customer Phone</div><div>${phoneHtml(c.mobile || c.phone || c.work)}</div></div>
          <div><div class="mute">Delivery Method</div><div>${esc(q.delivery || '—')}</div></div>
          <div><div class="mute">Expected Shipment</div><div>${esc(fmt(q.shipment) || '—')}</div></div>
          <div><div class="mute">Reference#</div><div>${esc(q.reference || '—')}</div></div>
          ${q.subject ? `<div style="grid-column:1/-1"><div class="mute">Subject</div><div>${esc(q.subject)}</div></div>` : ''}
          <div><div class="mute">Bill To</div><div>${custAddr(addrOf(c, q), 'billing', 1) || '—'}</div></div>
          <div><div class="mute">Ship To</div><div>${custAddr(addrOf(c, q), 'shipping', 0) || '—'}</div></div>
          ${q.notes ? `<div style="grid-column:1/-1"><div class="mute">Quotation Notes</div><div>${esc(q.notes)}</div></div>` : ''}
        </div></div>

        <div class="card"><h3>Approval, Dispatch &amp; Delivery</h3><div class="form info osInfo">
          <div><div class="mute">Dispatch Location</div><div>${q.team ? tag(locName(q.team)) : '—'}</div></div>
          <div><div class="mute">Sent for Approval</div><div>${pr.sentBy ? `${esc(who(pr.sentBy))}, ${esc(fmt(pr.sentDate))}` : '—'}</div></div>
          <div><div class="mute">Operations Approval</div><div>${pr.approvedBy ? `${esc(who(pr.approvedBy))}, ${esc(fmt(pr.approvedDate))}` : 'Pending'}</div></div>
          <div><div class="mute">Accounts Check</div><div>${pr.accountsBy ? `${esc(who(pr.accountsBy))}, ${esc(fmt(pr.accountsDate))}` : pr.acctPending ? 'Pending Accounts' : '—'}</div></div>
          <div><div class="mute">Courier</div><div>${esc(lr.courier || '—')}</div></div>
          <div><div class="mute">LR / Tracking No.</div><div><b>${esc(lr.tracking || '—')}</b></div></div>
          <div><div class="mute">Freight</div><div>${lr.freight ? money(+lr.freight) : '—'}</div></div>
          <div><div class="mute">Dispatch Date</div><div>${esc(lr.dispatch || pr.dispatchedDate ? fmt(lr.dispatch || pr.dispatchedDate) + (pr.dispatchedBy ? ` · ${who(pr.dispatchedBy)}` : '') : '—')}</div></div>
          <div><div class="mute">Delivered Date</div><div>${esc(pr.deliveredDate ? fmt(pr.deliveredDate) + (pr.deliveredBy ? ` · ${who(pr.deliveredBy)}` : '') : '—')}</div></div>
          <div><div class="mute">Payment State</div><div>${quotePay(q)}</div></div>
          ${oi.note ? `<div style="grid-column:1/-1"><div class="mute">Sales Notes (${esc(oi.noteBy || q.owner || 'Sales')})</div><div>${esc(oi.note)}</div></div>` : ''}
          ${oi.opsNote ? `<div style="grid-column:1/-1"><div class="mute">Operations Notes${oi.opsNoteBy ? ' (' + esc(oi.opsNoteBy) + ')' : ''}</div><div>${esc(oi.opsNote)}</div></div>` : ''}
          ${oi.acctNote ? `<div style="grid-column:1/-1"><div class="mute">Accounts Notes</div><div>${esc(oi.acctNote)}</div></div>` : ''}
          ${st === 'Rejected' && pr.rejected ? `<div style="grid-column:1/-1"><div class="rejbar"><span class="tag red">Rejected</span> ${esc(pr.rejected.reason)} · ${esc(who(pr.rejected.by))}, ${esc(fmt(pr.rejected.date))}</div></div>` : ''}
          ${st === 'On Hold' && pr.held ? `<div style="grid-column:1/-1"><div class="rejbar" style="background:#fff4ed;border-color:#fed7aa;color:#9a3412"><span class="tag wait">On Hold</span> ${esc(pr.held.reason || 'Held')} · ${esc(who(pr.held.by))}, ${esc(fmt(pr.held.date))}</div></div>` : ''}
        </div></div>
      </div>

      <div class="card scroll"><div class="osCardHead"><span>Items (${(q.lines || []).filter(l => l.item).length})</span></div>
        <table><tr><th>#</th><th>Item &amp; Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Tax</th><th class="num">Amount</th></tr>${itemsRows}</table>
        <div class="osTotalRow"><span>Subtotal: <b>${money(t.sub)}</b></span>${t.disc > 0 ? `<span>Discount: <b>-${money(t.disc)}</b></span>` : ''}${t.tax > 0 ? `<span>Tax: <b>${money(t.tax)}</b></span>` : ''}<span>Total: <b>${money(t.total)}</b></span></div>
      </div>

      ${(pr.ready || Object.values(ph).some(a => a?.length)) ? `<div class="card"><h3>Production Packing, Ready Quantity &amp; Dispatch Photos</h3>${pr.ready ? readyFormInner(q, false) : ''}<div class="pslots">${photoSec}</div></div>` : ''}

      ${can('invoices') ? `<div class="card scroll"><div class="osCardHead"><span>Invoices (${invs.length})</span></div>
        ${invs.length ? `<table><tr><th>Invoice</th><th>Date</th><th>Due Date</th><th class="num">Total</th><th class="num">Received</th><th class="num">Balance</th><th>Status</th></tr>
          ${invs.map(i => `<tr><td><a href="#/invoices/${i.id}">${esc(i.number)}</a></td><td>${esc(fmt(i.date))}</td><td>${esc(fmt(i.due) || '—')}</td><td class="num">${money(totals(i).total)}</td><td class="num">${money(received(i))}</td><td class="num">${money(balance(i))}</td><td>${payStat(invState(i))}</td></tr>`).join('')}</table>` : '<p class="mute osEmptyP">No invoice created for this order yet.</p>'}
      </div>` : ''}

      <div class="card scroll"><div class="osCardHead"><span>Payments Received (${pays.length})</span></div>
        ${pays.length ? `<table><tr><th>Payment</th><th>Date</th><th>Invoice</th><th>Mode</th><th>Reference</th><th class="num">Amount</th><th>Notes</th></tr>
          ${pays.map(p => `<tr><td><a href="#/payments/${p.id}">${esc(p.number)}</a></td><td>${esc(fmt(p.date))}${p.time ? ' ' + esc(fmtTime(p.time)) : ''}</td><td>${esc(p.invoice)}</td><td>${esc(p.mode)}</td><td>${esc(p.reference || '—')}</td><td class="num">${money(p.amount)}</td><td>${esc(p.notes || '—')}${payShots(p.shot).map(s => ` <img src="${esc(s)}" data-full="1" alt="Receipt" style="height:22px;vertical-align:middle;border-radius:4px;cursor:zoom-in">`).join('')}</td></tr>`).join('')}</table>` : '<p class="mute osEmptyP">No payments recorded yet.</p>'}
      </div>

      ${cns.length ? `<div class="card scroll"><div class="osCardHead"><span>Credit Notes (${cns.length})</span></div><table><tr><th>Number</th><th>Date</th><th>Invoice</th><th class="num">Amount</th><th>Reason</th></tr>${cns.map(cn => `<tr><td>${esc(cn.number)}</td><td>${esc(fmt(cn.date))}</td><td>${esc(cn.invoice)}</td><td class="num">${money(cn.amount)}</td><td>${esc(cn.reason || '—')}</td></tr>`).join('')}</table></div>` : ''}
      ${can('challans') && dcs.length ? `<div class="card scroll"><div class="osCardHead"><span>Delivery Challans (${dcs.length})</span></div><table><tr><th>Challan</th><th>Date</th><th>Status</th><th>Courier</th><th>Tracking</th></tr>${dcs.map(dc => `<tr><td><a href="#/challans/${dc.id}">${esc(dc.number)}</a></td><td>${esc(fmt(dc.date))}</td><td>${tag(dc.status)}</td><td>${esc(dc.courier || '—')}</td><td>${esc(dc.tracking || '—')}</td></tr>`).join('')}</table></div>` : ''}
      ${issues.length ? `<div class="card scroll"><div class="osCardHead"><span>Issues Raised (${issues.length})</span></div><table><tr><th>Date</th><th>Issue</th><th>Raised By</th><th>Status</th><th>Details</th></tr>${issues.map(i => `<tr><td>${esc(fmt(i.date))}</td><td>${esc(i.text)}</td><td>${esc(who(i.by))}</td><td>${tag(i.status === 'Completed' ? 'Delivered' : 'Rejected')}</td><td><button type="button" class="btn" data-idet2="${i.id}">Details</button></td></tr>`).join('')}</table></div>` : ''}
    </div>`;
    $('#main').onclick = e => {
      const tile = e.target.closest('[data-ostile]'); if (!tile) return;
      const kind = tile.dataset.ostile;
      const imgs = slots => slots.flatMap(s => (ph[s] || []).map(p => `<img src="${p.src}" alt="${esc(s)}" data-full="1" style="width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid var(--line-strong);cursor:zoom-in">`)).join('');
      const kvGrid = rows => `<div class="idGrid">${rows.map(([k0, v0]) => `<div class="idRow"><span class="mute">${esc(k0)}</span><b>${v0 || '—'}</b></div>`).join('')}</div>`;
      let ttl = '', body = '', act = '';
      if (kind === 'quote') {
        ttl = `Quotation · ${q.number}`;
        body = kvGrid([['Quote No.', esc(q.number)], ['Date', esc(fmt(q.date))], ['Status', esc(q.status || 'Draft')], ['Amount', money(t.total)], ['Salesperson', esc(q.owner || '—')], ['Subject', esc(q.subject || '—')]]);
      } else if (kind === 'order') {
        ttl = `Order / Production · ${pr.orderNo || q.number}`;
        body = kvGrid([['Order No.', esc(pr.orderNo || 'Pending')], ['Stage', esc(st)], ['Dispatch Location', esc(locName(q.team) || 'Unassigned')], ['Sent for Approval', pr.sentBy ? `${esc(who(pr.sentBy))}, ${esc(fmt(pr.sentDate))}` : '—'], ['Operations Approval', pr.approvedBy ? `${esc(who(pr.approvedBy))}, ${esc(fmt(pr.approvedDate))}` : 'Pending'], ['Accounts Check', pr.accountsBy ? `${esc(who(pr.accountsBy))}, ${esc(fmt(pr.accountsDate))}` : 'Pending']])
          + (oi.note ? `<div class="idBlock"><span class="mute">Sales Notes</span><div>${esc(oi.note)}</div></div>` : '')
          + (oi.opsNote ? `<div class="idBlock"><span class="mute">Operations Notes</span><div>${esc(oi.opsNote)}</div></div>` : '');
        if (can('quotes')) act = `<a class="btn" href="#/quotes/${q.id}" data-rclose>Open Quotation</a>`;
      } else if (kind === 'ready') {
        ttl = `Packing / Ready Qty · ${pr.orderNo || q.number}`;
        const pHtml = imgs(['ready', 'bundle']);
        body = `${pr.ready ? readyFormInner(q, false) : '<div class="mute">No ready quantity details recorded yet.</div>'}`
          + (pHtml ? `<div style="margin-top:12px"><div class="mute" style="margin-bottom:6px">Packing Photos</div><div style="display:flex;gap:8px;flex-wrap:wrap">${pHtml}</div></div>` : '');
      } else if (kind === 'dispatch') {
        ttl = `Dispatch & LR · ${pr.orderNo || q.number}`;
        const pHtml = imgs(['transport', 'lr']);
        body = kvGrid([['Courier', esc(lr.courier || 'Pending')], ['Tracking / LR No.', esc(lr.tracking || 'Pending')], ['Freight', lr.freight ? money(+lr.freight) : '—'], ['Dispatch Date', esc(fmt(lr.dispatch || pr.dispatchedDate) || 'Pending')], ['Dispatched By', esc(who(pr.dispatchedBy) || '—')], ['Delivered Date', esc(fmt(pr.deliveredDate) || 'Pending')]])
          + (pHtml ? `<div style="margin-top:10px"><div class="mute" style="margin-bottom:6px">Transport &amp; LR Photos</div><div style="display:flex;gap:8px;flex-wrap:wrap">${pHtml}</div></div>` : '');
        if (pr.orderNo && can('production') && prodVisible(q)) act = `<a class="btn" href="#/production/${q.id}" data-rclose>Open in Sales Order</a>`;
      } else if (kind === 'invoice') {
        ttl = `Tax Invoice · ${pr.orderNo || q.number}`;
        body = invs.length
          ? `<div class="mute">Invoices created: ${invs.map(i => `<a href="#/invoices/${i.id}" data-rclose>${esc(i.number)}</a>`).join(', ')}</div>`
          : kvGrid([['Status', 'Not invoiced yet'], ['Order Total', money(t.total)], ['Accounts Check', pr.accountsBy ? `${esc(who(pr.accountsBy))}, ${esc(fmt(pr.accountsDate))}` : pr.acctPending ? 'Pending Accounts' : 'Waiting']]);
        if (!invs.length && can('invoices', 'w') && !['Draft', 'Declined'].includes(q.status)) act = `<button type="button" class="primary" data-osmk="inv">Create Invoice</button>`;
      } else if (kind === 'payment') {
        ttl = `Payment Received · ${pr.orderNo || q.number}`;
        body = paySummaryHtml({ label: pr.orderNo ? 'Order ' + pr.orderNo : 'Quote ' + q.number, customer: q.customer, total: t.total, paid: paidTotal, history: pays })
          + kvGrid([['Payment Status', esc(livePay(q))], ['Last Check Date', esc(fmt(oi.date || pr.accountsDate) || '—')], ['Mode', esc(oi.mode || '—')], ['Reference', esc(oi.reference || '—')]])
          + (payShots(q.payShot).length ? `<div style="margin-top:8px"><div class="mute">Payment Screenshots</div>${renderShotsHtml(q.payShot)}</div>` : '');
        if (can('payments', 'w') && invs.some(i => i.status !== 'Draft' && balance(i) > 0 && !i.rejected)) act = `<button type="button" class="primary" data-osmk="pay">Record Payment</button>`;
      }
      document.querySelector('dialog.osTileDlg')?.remove();
      const d = document.createElement('dialog');
      d.className = 'readyDlg osTileDlg';
      d.innerHTML = `<div class="rdHead"><b>${esc(ttl)}</b><button type="button" class="btn" data-rclose>✕</button></div><div>${body}</div><div class="pdAct" style="margin-top:12px">${act}<button type="button" class="btn" data-rclose>Close</button></div>`;
      d.onclick = ev => {
        const mk = ev.target.closest('[data-osmk]')?.dataset.osmk;
        if (mk === 'inv') { d.close(); return accountsDialog(q) }
        if (mk === 'pay') {
          const openInv = invs.find(i => i.status !== 'Draft' && balance(i) > 0 && !i.rejected);
          d.close();
          if (openInv) { pending = { k: 'payments', r: { ...blank('payments'), invoice: openInv.number, customer: openInv.customer, amount: balance(openInv) } }; return location.hash = '#/payments/new' }
          return;
        }
        if (ev.target === d || ev.target.closest('[data-rclose]')) d.close();
      };
      d.onclose = () => d.remove();
      document.body.append(d);
      d.showModal();
    };
    return;
  }

  const tabs = [
    ['All', () => true],
    ['In Production', r => prodStage(r) === 'Approved'],
    ['Dispatched', r => prodStage(r) === 'Dispatched'],
    ['Delivered', r => ['Delivered', 'Closed'].includes(prodStage(r))],
    ['Rejected', r => prodStage(r) === 'Rejected']
  ];
  if (!tabs.some(t => t[0] === osTab)) osTab = 'All';
  const rowsAll = base.slice().reverse();
  const tabFn = (tabs.find(t => t[0] === osTab) || tabs[0])[1];
  const filtered = applyTabFilter('orderstatus', rowsAll.filter(tabFn));
  tabRedraw.orderstatus = () => orderStatusPage();
  const draw = () => {
    const qStr = query.toLowerCase();
    const shown = filtered.filter(r => {
      if (!qStr) return true;
      const invNums = invoicesOf(r).map(i => i.number).join(' ');
      return [r.number, r.prod?.orderNo, r.customer, r.owner, r.team, r.prod?.lr?.courier, r.prod?.lr?.tracking, invNums, ...(r.lines || []).map(l => l.item)].join(' ').toLowerCase().includes(qStr);
    });
    $('#osTbl').innerHTML = shown.length ? stackTable(`<div class="card scroll"><table>
      <tr><th>Quote / Order</th><th>Customer</th><th>Items</th><th class="num">Total</th><th>Order Stage</th><th>Invoice &amp; Payment</th><th>Dispatch &amp; Delivery</th></tr>
      ${shown.map(r => {
        const pr = r.prod || {}, lr = pr.lr || {}, invs = invoicesOf(r), oi = (db.issues || []).filter(i => i.soId === r.id && i.status !== 'Completed').length;
        const itemsTxt = itemNames((r.lines || []).filter(l => l.item).map(l => `${l.item} × ${l.qty}`).join(', '));
        const invLinks = invs.map(i => `<a href="#/invoices/${i.id}">${esc(i.number)}</a>`).join(', ');
        const dispTxt = [lr.courier, lr.tracking && ('LR: ' + lr.tracking), pr.deliveredDate ? 'Del: ' + fmt(pr.deliveredDate) : (lr.dispatch || pr.dispatchedDate) ? 'Disp: ' + fmt(lr.dispatch || pr.dispatchedDate) : ''].filter(Boolean).join(' · ');
        return `<tr style="cursor:pointer" data-oshref="#/orderstatus/${r.id}">
          <td>${waitsForMe(r) ? '<span class="newDot" title="Waiting for you"></span>' : ''}<a href="#/orderstatus/${r.id}">${esc(r.number)}</a>${pr.orderNo ? `<div class="mute"><b>${esc(pr.orderNo)}</b>${r.team ? ' · ' + esc(locName(r.team)) : ''}</div>` : ''}<div class="mute">${esc(fmt(orderDate(r)))}</div></td>
          <td><b>${esc(r.customer)}</b>${!hideOwner() && r.owner ? `<div class="mute">${esc(r.owner)}</div>` : ''}</td>
          <td class="issueText">${esc(itemNames(itemsTxt || r.ext?.description) || '—')}</td>
          <td class="num"><b>${money(totals(r).total)}</b></td>
          <td>${quoteStage(r)}</td>
          <td>${invLinks ? `<div>${invLinks}</div>` : ''}${quotePay(r)}</td>
          <td>${dispTxt ? esc(dispTxt) : '<span class="mute">—</span>'}${oi ? `<div><span class="tag red" data-idet2="${(db.issues || []).filter(i => i.soId === r.id && i.status !== 'Completed').slice(-1)[0].id}">${oi} open issue</span></div>` : ''}</td>
        </tr>`;
      }).join('')}</table></div>`) : '<div class="sq-empty">No orders found.</div>';
  };
  $('#main').innerHTML = `<div class="remPage">
    <div class="head"><div class="headTitle"><h1>All Orders</h1>${filterBtnHtml('orderstatus', rowsAll)}</div><input id="osq" placeholder="Search quote, order#, customer, LR#..." value="${esc(query)}"></div>
    <div class="fltChips" data-tchips="orderstatus">${filterChipsHtml('orderstatus')}</div>
    <div class="sq-cats">${tabs.map(([name, fn]) => `<button type="button" class="sq-tab ${osTab === name ? 'on' : ''}" data-ostab="${name}"><span>${name}</span><b>${rowsAll.filter(fn).length}</b></button>`).join('')}</div>
    <div id="osTbl"></div>
  </div>`;
  $('#osq').oninput = e => { query = e.target.value; draw() };
  $('#main').onclick = e => {
    const t = e.target.closest('[data-ostab]'); if (t) { osTab = t.dataset.ostab; return orderStatusPage() }
    if (!e.target.closest('a,button,input,select')) {
      const tr = e.target.closest('[data-oshref]'); if (tr) location.hash = tr.dataset.oshref;
    }
  };
  draw();
}
var aPick = '';
function approvalGroups() {
  return {
    'TOTAL': [() => true, '#64748b', 'var(--ink)'],
    'PENDING REVIEW': [q => ['Sent for Approval', 'With Accounts'].includes(q.status || '') && !opsApproved(q), '#d97706', '#d97706'],
    'APPROVED': [q => opsApproved(q) && !['Rejected', 'On Hold'].includes(q.status || ''), '#16a34a', '#16a34a'],
    'ON HOLD': [q => q.status === 'On Hold', '#7c3aed', '#7c3aed'],
    'REJECTED': [q => q.status === 'Rejected', '#dc2626', '#dc2626'],
    'IN PRODUCTION': [q => prodStage(q) === 'Approved', '#2563eb', '#2563eb']
  };
}
function approvalsPage(id) {
  if (syncOrderPay()) save();
  ensureOrderNos();
  const base = (db.quotes || []).filter(q => (!isExec() || q.owner === user.name) && !APPROVAL_EXCL.has(q.status || 'Draft'));
  if (id) {
    const q = base.find(x => x.id === id);
    if (!q) return $('#main').innerHTML = '<div class="head"><h1>Quotation not found</h1><a class="btn" href="#/approvals">← All Approvals</a></div>';
    const pr = q.prod || {}, st = q.status || 'Sent for Approval';
    $('#main').innerHTML = `<div class="head">
      <div class="headTitle"><h1>${esc(q.number)}</h1>${pr.orderNo ? `<span class="tag good">${esc(pr.orderNo)}</span>` : ''}${quoteStage(q)}</div>
      <div class="actions">${canEditQuote(q) || canEditOrder(q) ? `<a class="btn" href="#/approvals/${q.id}/edit">✎ Edit</a>` : ''}${canFixRejected(q) ? `<button type="button" class="btn primary" data-pact="send:${q.id}">↻ Resend for Approval</button>` : ''}${q.uploaded && canUploadQuote() && editableUploads().some(x => x.id === q.id) ? `<button type="button" class="btn primary" data-upq="${q.id}">✎ Edit &amp; Resend</button>` : ''}<button type="button" data-pdf>Download PDF</button><a class="btn" href="#/approvals">← All Approvals</a></div>
    </div>
    ${prodPanel(q, true)}
    <div class="docstage" style="margin-top:12px"><div class="paper paper-z"><div class="ribbon ${docRibbonCls(docStatus('quotes', q))}">${esc(docRibbonText(docStatus('quotes', q)))}</div>${docSheet('quotes', q)}</div></div>`;
    return;
  }
  const rowsAll = base.slice().reverse();
  const filtered = applyTabFilter('approvals', rowsAll);
  tabRedraw.approvals = () => approvalsPage();
  const groups = approvalGroups();
  const draw = () => {
    const qStr = query.toLowerCase();
    const grp = groups[aPick || 'TOTAL'] || groups.TOTAL;
    const searchRows = filtered.filter(r => !qStr || [r.number, r.prod?.orderNo, r.customer, r.owner, r.team, ...(r.lines || []).map(l => l.item)].join(' ').toLowerCase().includes(qStr));
    $('#apvSum').innerHTML = Object.entries(groups).map(([label, [fn, c, nc]]) => {
      const cnt = searchRows.filter(fn).length;
      return `<button type="button" class="qCard aCard${(aPick || 'TOTAL') === label ? ' on' : ''}" style="--c:${c};--ac:${nc}" data-apick="${label}"><span>${label}</span><b>${cnt}</b></button>`;
    }).join('');
    const shown = searchRows.filter(grp[0]).slice().sort((a, b) => (waitsForMe(b) ? 1 : 0) - (waitsForMe(a) ? 1 : 0));
    const canClear = aPick || query || Object.values(tabFltStore('approvals')).some(Boolean);
    const clr = $('#apvClr'); if (clr) clr.hidden = !canClear;
    $('#apvTbl').innerHTML = shown.length ? stackTable(`<div class="card scroll"><table>
      <tr><th>Quote / Order</th><th>Customer</th>${hideOwner() ? '' : '<th>Salesperson</th>'}<th>Date</th><th>Items</th><th class="num">Total</th><th>Status</th><th>Payment</th><th>Actions</th></tr>
      ${shown.map(r => {
        const pr = r.prod || {}, st = r.status || 'Sent for Approval';
        const itemsTxt = itemNames((r.lines || []).filter(l => l.item).map(l => `${l.item} × ${l.qty}`).join(', '));
        const canAct = canApproveSO() && ['Sent for Approval', 'On Hold'].includes(st) && !opsApproved(r);
        return `<tr style="cursor:pointer" data-apvhref="#/approvals/${r.id}">
          <td>${waitsForMe(r) ? '<span class="newDot" title="Waiting for you"></span>' : ''}<a href="#/approvals/${r.id}">${esc(r.number)}</a>${pr.orderNo ? `<div class="mute"><b>${esc(pr.orderNo)}</b>${r.team ? ' · ' + esc(locName(r.team)) : ''}</div>` : ''}</td>
          <td><b>${esc(r.customer)}</b>${pr.orderInfo?.note ? `<div class="mute why">${esc(pr.orderInfo.note)}</div>` : ''}</td>
          ${hideOwner() ? '' : `<td>${esc(r.owner || '—')}</td>`}
          <td>${esc(fmt(pr.sentDate || r.date))}</td>
          <td class="issueText">${esc(itemNames(itemsTxt || r.ext?.description) || '—')}</td>
          <td class="num"><b>${money(totals(r).total)}</b></td>
          <td>${quoteStage(r)}${st === 'Rejected' && pr.rejected?.reason ? `<div class="mute why">${esc(pr.rejected.reason)}</div>` : st === 'On Hold' && pr.held?.reason ? `<div class="mute why">${esc(pr.held.reason)}</div>` : ''}</td>
          <td>${quotePay(r)}</td>
          <td><div class="leadActs">${canAct ? `<button type="button" class="primary" data-pact="approve:${r.id}">Approve</button>${st !== 'On Hold' ? `<button type="button" data-pact="hold:${r.id}">Hold</button>` : ''}<button type="button" data-pact="reject:${r.id}">Reject</button>` : `<a class="btn" href="#/approvals/${r.id}">Review</a>`}</div></td>
        </tr>`;
      }).join('')}</table></div>`) : '<div class="sq-empty">No quotations match this filter.</div>';
  };
  $('#main').innerHTML = `<div class="remPage">
    <div class="head"><div class="headTitle"><h1>Approvals</h1></div>${canUploadQuote() ? '<button type="button" class="btn primary" data-upq>↑ Upload Quotation</button>' : ''}</div>
    ${uploadDraftsHtml()}${payReqsHtml()}
    <div class="qSum apvSum" id="apvSum"></div>
    <div class="apvBar">
      <input id="aq" placeholder="Search quote, order#, customer..." value="${esc(query)}">
      ${filterBtnHtml('approvals', rowsAll, true)}
      <button type="button" id="apvClr" hidden>Clear All</button>
    </div>
    <div class="fltChips" data-tchips="approvals">${filterChipsHtml('approvals')}</div>
    <div id="apvTbl"></div>
  </div>`;
  $('#aq').oninput = e => { query = e.target.value; draw() };
  $('#apvClr').onclick = () => { aPick = ''; query = ''; Object.keys(tabFltStore('approvals')).forEach(k => delete tabFltStore('approvals')[k]); approvalsPage() };
  $('#apvSum').onclick = e => { const b = e.target.closest('[data-apick]'); if (!b) return; aPick = b.dataset.apick === aPick || b.dataset.apick === 'TOTAL' ? '' : b.dataset.apick; draw() };
  $('#main').onclick = e => {
    if (!e.target.closest('a,button,input,select')) {
      const tr = e.target.closest('[data-apvhref]'); if (tr) location.hash = tr.dataset.apvhref;
    }
  };
  draw();
}
let issueTab = 'All', issueArea = '', issueCourier = '';
function issuesPage() {
  const all = (db.issues || []).slice().reverse(), canFix = isOpsTeam();
  const meta = new Map(all.map(i => [i.id, issueMeta(i)])), areas = [...new Set(all.map(i => meta.get(i.id).area).filter(Boolean))].sort(), couriers = [...new Set(all.map(i => meta.get(i.id).courier).filter(Boolean))].sort();
  const pass = i => (!issueArea || meta.get(i.id).area === issueArea) && (!issueCourier || meta.get(i.id).courier === issueCourier);
  const tally = f => Object.entries(all.filter(pass).reduce((m, i) => { const k = f(meta.get(i.id)) || 'Unknown'; m[k] = (m[k] || 0) + 1; return m }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const bars = (title, list, kind) => `<div class="card" style="padding:10px 14px;flex:1;min-width:220px"><b>${title}</b>${list.length ? list.map(([k, n]) => `<div class="ibar"><span>${esc(k)}</span><div><i style="width:${Math.round(n / list[0][1] * 100)}%"></i></div><b>${n}</b></div>`).join('') : '<div class="mute">No issues</div>'}</div>`;
  const shown = applyTabFilter('issues', all.filter(i => pass(i) && (issueTab === 'All' || (issueTab === 'Ongoing') === (i.status !== 'Completed'))));
  tabRedraw.issues = () => issuesPage();
  const cnt = t => all.filter(i => pass(i) && (t === 'All' || (t === 'Ongoing') === (i.status !== 'Completed'))).length;
  $('#main').innerHTML = `<div class="remPage"><div class="head"><div class="headTitle"><h1>Issues Raised</h1>${filterBtnHtml('issues', all)}</div></div><div class="fltChips" data-tchips="issues">${filterChipsHtml('issues')}</div>
    <div class="filters" style="display:flex;gap:10px;flex-wrap:wrap;margin:8px 0"><select data-ifa aria-label="Area"><option value="">Area: All</option>${areas.map(a => `<option ${a === issueArea ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select><select data-ifc aria-label="Courier"><option value="">Courier: All</option>${couriers.map(a => `<option ${a === issueCourier ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>${issueArea || issueCourier ? '<button type="button" data-ifclear>Clear</button>' : ''}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px">${bars('Most problems by area', tally(m => m.area))}${bars('Most problems by courier', tally(m => m.courier))}</div>
    <div class="sq-cats">${['All', 'Ongoing', 'Completed'].map(t => `<button type="button" class="sq-tab ${issueTab === t ? 'on' : ''}" data-itab2="${t}"><span>${t}</span><b>${cnt(t)}</b></button>`).join('')}</div>
    <div class="card scroll">${shown.length ? stackTable(`<table><tr><th>Raised</th><th>Order</th><th>Customer</th><th>Area</th><th>Courier</th><th>Issue</th><th>Raised by</th><th>Status</th><th>Resolved by</th><th>Resolved</th></tr>
      ${shown.map(i => { const by = [...new Set((i.log || []).filter(l => l.action === 'Resolved').map(l => l.by))], last = (i.log || []).filter(l => l.action === 'Resolved').at(-1);
        return `<tr data-idet="${i.id}" style="cursor:pointer" title="Open issue details"><td>${esc(fmt(i.date))}<div class="mute">${esc(i.time || '')}</div></td><td><b>${esc(i.so)}</b></td><td>${esc(i.customer)}</td><td>${esc(meta.get(i.id).area || '—')}</td><td>${esc(meta.get(i.id).courier || '—')}</td><td class="issueText">${esc(i.text)}${i.media?.length ? ` <span class="mute">📎 ${i.media.length}</span>` : ''}${i.assignee ? `<div class="mute">Assigned to ${esc(who(i.assignee))}</div>` : ''}</td><td>${esc(who(i.by))}</td>
          <td><span class="tag ${i.status === 'Completed' ? 'good' : 'red'}">${i.status === 'Completed' ? 'Completed' : 'Ongoing'}</span></td>
          <td>${i.status === 'Completed' && by.length ? esc(by.map(who).join(', ')) + `<div class="mute">${esc(fmt(last.date))}</div>` : '—'}</td>
          <td>${canFix ? `<input type="checkbox" data-iresolve="${i.id}" ${i.status === 'Completed' ? 'checked' : ''} aria-label="Mark resolved">` : '<span class="mute">—</span>'}</td></tr>` }).join('')}</table>`) : '<p class="mute" style="padding:16px">No issues here.</p>'}</div></div>`;
  $('#main').onclick = e => { if (!e.target.closest('a,input,button,select')) { const tr = e.target.closest('[data-idet]'); if (tr) return issueDetail(tr.dataset.idet) } const t = e.target.closest('[data-itab2]'); if (t) { issueTab = t.dataset.itab2; issuesPage() } if (e.target.closest('[data-ifclear]')) { issueArea = issueCourier = ''; issuesPage() } };
  $('#main').onchange = e => {
    if (e.target.matches('[data-ifa]')) { issueArea = e.target.value; return issuesPage() }
    if (e.target.matches('[data-ifc]')) { issueCourier = e.target.value; return issuesPage() }
    const c = e.target.closest('[data-iresolve]'); if (!c || !canFix) return;
    const i = db.issues.find(x => x.id === c.dataset.iresolve); if (!i) return;
    if (c.checked) resolveIssue(i, issuesPage); else reopenIssue(i, issuesPage);
  };
}
document.addEventListener('click', async e => {
  const act = e.target.closest('[data-pact]'), pv = e.target.closest('[data-pview]'), rm = e.target.closest('[data-prm]'), sv = e.target.closest('[data-psave]');
  const soOf = id => findProd(id);
  if (act) {
    const [what, id] = act.dataset.pact.split(':'), r = soOf(id); if (!r) return;
    const pr = r.prod ||= {}, me = user.name, today = day(0);
    if (what === 'send') {
      const go = () => { r.status = 'Sent for Approval'; Object.assign(pr, { sentBy: me, sentDate: today, rejected: null }); delete pr.approvedBy; delete pr.approvedDate; delete pr.accountsBy; delete pr.accountsDate; delete pr.acctPending; delete pr.held; save(); route() };
      if (isSample(r)) { r.status = 'Sent for Approval'; Object.assign(pr, { sentBy: me, sentDate: today, rejected: null }) } else return askPayment(r, go, 'Goes to both Operations and Accounts for approval at the same time.');
    }
    else if (what === 'acct') return accountsDialog(r);
    else if (what === 'approve') return approveDialog(r);
    else if (what === 'dispatch') { setStage(r, 'Dispatched'); Object.assign(pr, { dispatchedBy: me, dispatchedDate: today }) }
    else if (what === 'deliver') { setStage(r, 'Delivered'); Object.assign(pr, { deliveredBy: me, deliveredDate: today }) }
    else if (what === 'noqty') return popup('Qty not with us · ' + r.number, [['note', 'Note for the Sample Head', 'text', 0, '']], v => {
      pr.noQty = [...(pr.noQty || []), { team: r.team || myTeam() || 'Dispatch', by: me, date: today, note: (v.note || '').trim() }];
      r.status = 'With Sample Head'; delete r.team; delete r.approved; save(); location.hash = '#/samples'; route();
    });
    else if (what === 'check') pr.verified = { by: me, date: today };
    else if (what === 'submit') { setStage(r, 'Dispatched'); Object.assign(pr, { submitted: { by: me, date: today }, dispatchedBy: me, dispatchedDate: today }); delete pr.sentBack }
    else if (what === 'verify') Object.assign(pr, { verifiedBy: me, verifiedDate: today })
    else if (what === 'sendback') return popup('Send back ' + r.number, [['reason', 'What needs fixing', 'text', 1, '']], v => { delete pr.submitted; delete pr.dispatchedBy; delete pr.dispatchedDate; r.deliveryStatus = 'Not Dispatched'; r.dispatchDate = ''; pr.sentBack = { by: me, reason: v.reason }; save(); route() });
    else if (what === 'reject' || what === 'notrec') return popup((what === 'notrec' ? 'Payment not received · ' : 'Reject ') + (r.prod?.orderNo || r.number), [['reason', 'Reason (short)', 'text', 1, '']], v => { r.status = 'Rejected'; pr.rejected = { by: me, date: today, reason: v.reason }; delete pr.held; save(); route() });
    else if (what === 'hold') return popup('Hold · ' + (r.prod?.orderNo || r.number), [['reason', 'Reason / note for hold', 'text', 0, '']], v => { r.status = 'On Hold'; pr.held = { by: me, date: today, reason: (v.reason || '').trim() }; delete pr.rejected; save(); route() });
    save(); return route();
  }
  if (pv) {
    const [id, slot, i] = pv.dataset.pview.split(':'), so0 = soOf(id), p = so0?.prod?.photos?.[slot]?.[+i]; if (!p) return;
    const d = document.createElement('dialog'); d.className = 'photoDlg';
    d.innerHTML = `<img src="${p.src}" alt=""><div class="mute">${esc(who(p.by))}, ${esc(fmt(p.date))} ${esc(p.time || '')}</div>${slot === 'ready' ? (so0.prod.ready ? readyFormInner(so0, false) : '<div class="mute">No ready quantity details yet.</div>') : (slot === 'lr' ? lrFormInner(so0, false) : '')}<div class="pdAct">${myTeam() ? '' : '<button type="button" class="btn" data-psh="wa">WhatsApp</button>'}${navigator.share && !myTeam() ? '<button type="button" class="btn" data-psh="sys">Share…</button>' : ''}<button type="button" class="btn" data-psh="copy">Copy details</button>${['ready', 'lr'].includes(slot) && canDetails(so0) && ['Approved', 'Dispatched', 'Delivered'].includes(prodStage(so0)) ? `<button type="button" class="btn primary" data-pedit="${slot}:${id}">${(slot === 'ready' ? so0.prod.ready : so0.prod.lr) ? 'Update details' : 'Add details'}</button>` : ''}${(canPhoto() || (isSample(so0) && canPackSample() && !so0.prod.submitted)) && ['Approved', 'Dispatched', 'Delivered'].includes(prodStage(so0)) ? '<button type="button" class="btn" data-pdel style="color:#b91c1c">Delete photo</button>' : ''}<button type="button" class="btn">Close</button></div>`;
    d.onclick = ev => { const sh = ev.target.closest('[data-psh]'); if (sh) return sharePhoto(so0, slot, p, sh.dataset.psh); if (ev.target.closest('[data-pdel]')) { const del = ev.target.closest('[data-pdel]'); if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Click again to delete'; return } { so0.prod.photos[slot].splice(+i, 1); save(); d.close(); route() } return } const ed = ev.target.closest('[data-pedit]'); if (ev.target === d || ev.target.closest('button')) { d.close(); if (ed) { const [es, eid] = ed.dataset.pedit.split(':'); (es === 'lr' ? openLrDialog : openReadyDialog)(eid) } } }; d.onclose = () => d.remove();
    document.body.append(d); d.showModal(); return;
  }
  if (rm) { const [id, slot, i] = rm.dataset.prm.split(':'), r = soOf(id); if (r?.prod?.photos?.[slot] && await ask('Remove this photo?')) {
      r.prod.photos[slot].splice(+i, 1);
      unsendSample(r, slot);
      save(); route() } return }
  if (sv) {
    const [id, slot] = sv.dataset.psave.split(':'), r = soOf(id); if (!r) return;
    const box = sv.parentElement.querySelector('[data-pdet]'); const pr = r.prod ||= {};
    (pr.details ||= {})[slot] = box.value.trim(); save(); sv.textContent = 'Saved ✓'; setTimeout(() => { sv.textContent = 'Save details' }, 1200);
  }
});
// a sample that left automatically goes back to packing, so photos can be added again
function unsendSample(r, slot) {
  if (isSample(r) && r.deliveryStatus === 'Shipped' && !r.prod?.verifiedBy && ['ready', 'lr'].includes(slot)) { r.deliveryStatus = 'Not Dispatched'; delete r.dispatchDate; ['submitted', 'dispatchedBy', 'dispatchedDate'].forEach(n => delete r.prod[n]) }
}
// a sample leaves as soon as the team has added the LR copy (and answered on the quantity)
function autoDispatch(r) {
  const pr = r.prod || {}, ph = pr.photos || {};
  if (!isSample(r) || r.status !== 'Approved' || pr.submitted || r.deliveryStatus !== 'Not Dispatched' || !(ph.ready || []).length || !(ph.lr || []).length || !(r.team === 'Bhiwandi' || pr.verified)) return;
  setStage(r, 'Dispatched');
  Object.assign(pr, { submitted: { by: user.name, date: day(0) }, dispatchedBy: user.name, dispatchedDate: day(0) });
  delete pr.sentBack;
}
// sample photos are shown first with a note box; they are added only when confirmed
function addPhotos(id, slot, files) {
  const r = findProd(id); files = [...files].filter(f => f.type.startsWith('image/'));
  if (!r || !isSample(r) || !files.length) return addPhotosNow(id, slot, files);
  if (slot !== 'ready' && !(r.prod?.photos?.ready || []).length) return alert('Add the Sample Parcel photo first.');
  const urls = files.map(f => URL.createObjectURL(f)), d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<form method="dialog"><b>${slot === 'lr' ? 'LR' : 'Sample Parcel'} · ${esc(r.number)}</b><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0">${urls.map(u => `<img src="${u}" alt="Photo" style="max-width:100%;max-height:240px;border-radius:8px">`).join('')}</div><label>Note<textarea name="note" rows="2" placeholder="Optional note about this photo"></textarea></label><div class="actions"><button type="submit" class="primary">Add photo</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal();
  d.onclose = () => { urls.forEach(u => URL.revokeObjectURL(u)); d.remove() };
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const note = e.target.elements.note.value.trim(); d.close(); addPhotosNow(id, slot, files, note) };
}
async function addPhotosNow(id, slot, files, note) {
  var added = [];
  const r = findProd(id); if (r && slot !== 'ready' && !(r.prod?.photos?.ready || []).length) return alert(`Add the ${isSample(r) ? 'Sample Parcel' : 'Ready Qty'} photo first.`); files = [...files].filter(f => f.type.startsWith('image/')); if (!r || !files.length) return;
  try {
    const list = ((r.prod ||= {}).photos ||= {})[slot] ||= [];
    for (const f of files) { const p = { src: await shrink(f), by: user.name, date: day(0), time: stamp(), ...(note ? { note } : {}) }; list.push(p); added.push(p.src) }
    if (slot === 'transport' && prodStage(r) === 'Approved') { setStage(r, 'Dispatched'); Object.assign(r.prod, { dispatchedBy: user.name, dispatchedDate: day(0) }) }
    autoDispatch(r);
    save();
  } catch (err) { alert('Could not save the photo (storage may be full). Try a smaller photo.'); return }
  route();
  if (slot === 'ready' && !isSample(r) && !r.prod.ready && canDetails(r)) openReadyDialog(id, added);
  if (slot === 'lr' && !r.prod.lr && canDetails(r)) openLrDialog(id, added);
}
document.addEventListener('change', e => { const up = e.target.closest('[data-pup]'); if (!up) return; const [id, slot] = up.dataset.pup.split(':'); addPhotos(id, slot, up.files); up.value = '' });
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-pdz]'); if (z) { e.preventDefault(); z.classList.add('drag') } });
document.addEventListener('dragleave', e => e.target.closest?.('[data-pdz]')?.classList.remove('drag'));
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-pdz]'); if (!z) return; e.preventDefault(); z.classList.remove('drag'); const [id, slot] = z.dataset.pdz.split(':'); addPhotos(id, slot, e.dataTransfer.files) });
// three-dots menu on quotes and invoices: shared actions plus the ones that belong to each
const DOCNAME = { quotes: 'Quotation', invoices: 'Invoice', samples: 'Sample Order' };
const kebabHtml = (k, r) => {
  // the dispatch sheet sits with the share icons; the dispatch team gets only this one
  const slip = k === 'samples' && !['Draft', 'Rejected'].includes(prodStage(r)) ? `<button type="button" data-sodl="${r.id}" title="Sample order for the dispatch team, without prices" style="width:auto;padding:0 10px;white-space:nowrap;font-weight:600;font-size:12.5px">↓ Sample Order</button>` : '';
  if (k === 'samples' && myTeam()) return slip && `<div class="kebab">${slip}</div>`;
  if (!DOCNAME[k]) return '';
  const w = k === 'quotes' ? (canEditQuote(r) || canEditOrder(r)) : can(k, 'w'), b = (act, label) => `<button type="button" data-kact="${act}">${label}</button>`;
  const own = k === 'samples' ? '' : k === 'quotes' ? ((canEditQuote(r) && r.status !== 'Declined' ? b('decline', 'Mark as declined') : '') + (isOpsTeam() && !['Cancelled', 'Dispatched', 'Delivered', 'Closed'].includes(r.status) ? b('cancel', 'Mark as cancelled') : '') + (r.prod?.orderNo || ['Sent for Approval','With Accounts','Approved','Dispatched','Delivered'].includes(r.status) ? b('problem', 'Raise problem') : ''))
    : (r.status !== 'Draft' && (can('invoices', 'w') || can('payments', 'w') || can('challans', 'w')) ? (r.rejected ? `<button type="button" data-unreject="${r.id}">Undo reject</button>` : balance(r) > 0 ? `<button type="button" data-reject="${r.id}">Reject (payment pending)</button>` : '') : '');
  // sample orders get share and WhatsApp icons in place of the three dots
  const smp = k === 'samples', svg = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const shareIc = svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>');
  const waIc = svg('<path d="M3 21l1.7-5A8.5 8.5 0 1112 20.5a8.6 8.6 0 01-4-1L3 21z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2.2-1-1 1c-1.3-.5-2.3-1.5-2.8-2.8l1-1-1-2.2z"/>');
  return `<div class="kebab" ${smp ? 'style="display:flex;gap:8px;position:relative"' : ''}>${slip}${smp ? `<button type="button" id="kwa" aria-label="Send on WhatsApp" title="Send on WhatsApp" style="color:#1fa855">${waIc}</button><button type="button" id="kpdf" aria-label="Download PDF" title="Download PDF" style="font-weight:700;font-size:12px">PDF</button>` : ''}<button type="button" id="kbtn" aria-label="${smp ? 'Share' : 'More actions'}" title="${smp ? 'Share' : 'More actions'}" aria-haspopup="true">${smp ? shareIc : '⋮'}</button><div class="kmenu" id="kmenu" hidden>
    <div class="kgroup">Share</div><button type="button" data-kshare="wa">WhatsApp</button><button type="button" data-kshare="mail">Email</button><button type="button" data-kshare="copy">Copy link</button>${navigator.share ? '<button type="button" data-kshare="sys">More apps…</button>' : ''}
    <hr>${b('print', 'Download PDF')}${can(k, 'w') && k !== 'samples' ? b('clone', 'Clone') : ''}${own ? '<hr>' + own : ''}${/Admin/.test(user.role) ? '<hr>' + b('delete', 'Delete') : ''}</div></div>`;
};
function kebabWire(k, r) {
  const km = $('#kmenu'); if (!km) return;
  const c = db.customers.find(x => x.name === r.customer) || {};
  if ($('#kwa')) $('#kwa').onclick = () => km.querySelector('[data-kshare="wa"]').click();
  $('#kbtn').onclick = e => { e.stopPropagation(); km.hidden = !km.hidden };
  if (window._kclose) document.removeEventListener('click', window._kclose);
  window._kclose = ev => { if (!ev.target.closest('.kebab')) km.hidden = true };
  document.addEventListener('click', window._kclose);
  km.onclick = async e => {
    const sh = e.target.closest('[data-kshare]'), ac = e.target.closest('[data-kact]'); km.hidden = true;
    const name = DOCNAME[k];
    if (sh) {
      const text = `${name} ${r.number} for ${r.customer}\nAmount: ${money(totals(r).total)}\n${location.href}`, how = sh.dataset.kshare;
      if (how === 'wa') { let ph = custPhone(r.customer).replace(/\D/g, ''); if (ph.length === 10) ph = '91' + ph; window.open(`https://wa.me/${ph}?text=${encodeURIComponent(text)}`, '_blank', 'noopener') }
      else if (how === 'mail') location.href = `mailto:${c.email || ''}?subject=${encodeURIComponent(name + ' ' + r.number)}&body=${encodeURIComponent(text)}`;
      else if (how === 'copy') navigator.clipboard?.writeText(text).then(() => alert('Copied.'), () => alert(text));
      else navigator.share?.({ title: name + ' ' + r.number, text, url: location.href }).catch(() => {});
      // sharing it outside the app means it has been sent
      if (how !== 'copy' && r.status === 'Draft' && ['quotes', 'invoices'].includes(k)) { r.status = 'Sent'; if (k === 'quotes') leadStage(r.customer, 'Quotation Sent', totals(r).total); save(); route() }
    }
    if (!ac) return;
    const act = ac.dataset.kact;
    if (act === 'problem') return raiseProblem(r);
    if (act === 'print') return downloadPdf();
    if (act === 'decline') { if (!await ask('Mark quote ' + r.number + ' as declined?')) return; r.status = 'Declined'; save(); return route() }
    if (act === 'delete') { if (!await ask('Delete ' + name.toLowerCase() + ' ' + r.number + '? This cannot be undone.')) return; db[k] = db[k].filter(x => x.id !== r.id); save(); location.hash = '#/' + k; return }
    if (act === 'cancel') { if (!await ask('Cancel order ' + (r.prod?.orderNo || r.number) + '?')) return; r.status = 'Cancelled'; save(); return route() }
    if (act === 'clone') {
      const n = blank(k), low = [];
      const lines = structuredClone(r.lines || []).filter(l => l.header === undefined).map(l => { const it = db.items.find(x => x.name === l.item); if (it) { if (+it.rate) l.rate = +it.rate; if (stockOf(it) < +l.qty) low.push(`${it.name} (in stock: ${stockOf(it)})`) } return l });
      Object.assign(n, { customer: r.customer, owner: r.owner, discount: r.discount, lines, status: 'Draft', date: day(0) });
      ['subject', 'notes', 'terms', 'taxType', 'taxRate', 'adjustment', 'adjustmentLabel', ...(k === 'invoices' ? ['payTerms'] : ['reference'])].forEach(f => { if (r[f] !== undefined) n[f] = r[f] });
      const span = (a, b) => Math.max(1, Math.round((new Date(b) - new Date(a)) / 864e5)), later = n2 => { const d = new Date(day(0)); d.setDate(d.getDate() + n2); return d.toLocaleDateString('en-CA') };
      if (k === 'invoices' && r.due) n.due = later(span(r.date, r.due));
      pending = { k, r: n };
      if (low.length) alert('New draft from ' + r.number + ' with today\'s date and current prices.\nLow stock: ' + low.join(', '));
      location.hash = `#/${k}/new`;
    }
  };
}
const panBlock = r => {
  const p = r.panCard, canPan = can('customers', 'w') || user.role === 'Accounts';
  const panNum = p?.number || r.pan || '';
  const ico = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11.5" r="2"/><path d="M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4M14 13.5h4"/></svg>';
  const thumb = p?.src
    ? `<button type="button" class="panThumb" ${canPan ? `data-cpan="${r.id}" title="Click to update PAN card"` : `data-cpanview="${r.id}" title="View PAN card"`}>${p.src.startsWith('data:application') ? '<b>PDF</b>' : `<img src="${esc(p.src)}" alt="PAN card">`}<span>${canPan ? 'Update' : 'View'}</span></button>`
    : canPan
      ? `<button type="button" class="panThumb panEmpty" data-cpan="${r.id}" title="Add PAN card">${ico}<small>${panNum ? 'Update PAN' : '+ Add PAN'}</small></button>`
      : `<div class="panThumb panEmpty" style="cursor:default">${ico}<small>No photo</small></div>`;
  const details = [
    ['PAN number', panNum || 'Not added yet'],
    ['Name on card', p?.name],
    ['Date of birth / inc.', p?.dob ? fmt(p.dob) : ''],
    ["Father's name", p?.father],
    ['Uploaded by', p?.by ? `${p.by}, ${fmt(p.date)}` : '']
  ].filter(x => x[1]).map(([a, v]) => `<div class="custPair"><span class="mute">${a}</span><div class="custPairVal">${esc(v)}</div></div>`).join('');
  return `<h3>PAN Card</h3><div class="card panCardBox"><div class="panRow">${thumb}<div class="panMeta"><div class="custPairGrid" style="padding:0">${details}</div>
    <div class="panBtns">${p?.src ? `<button type="button" data-cpanview="${r.id}">View PAN</button>` : ''}${canPan ? `<button type="button" class="primary" data-cpan="${r.id}">${p || panNum ? 'Update PAN' : '+ Add PAN'}</button>` : ''}</div>
  </div></div></div>`;
};
function panView(r) {
  const d = document.createElement('dialog'); d.className = 'photoDlg';
  d.innerHTML = `${r.panCard.src.startsWith('data:application') ? `<iframe src="${r.panCard.src}" title="PAN card" style="width:80vw;height:70vh;border:0"></iframe>` : `<img src="${r.panCard.src}" alt="PAN card" style="max-width:100%;border-radius:8px">`}<div class="pdAct"><button type="button" class="btn">Close</button></div>`;
  document.body.appendChild(d); d.showModal(); const x = () => { d.close(); d.remove() };
  d.querySelector('button').onclick = x; d.onclick = e => { if (e.target === d) x() };
}
function panDialog(r, onSaved) {
  const p = r.panCard || {}, d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<form method="dialog"><b>PAN card · ${esc(r.name)}</b>
    <label>PAN number *<input name="number" required maxlength="10" pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Format: ABCDE1234F" value="${esc(p.number || r.pan || '')}" style="text-transform:uppercase"></label>
    <label>Name on card<input name="name" value="${esc(p.name || '')}"></label>
    <label>Date of birth / incorporation<input type="date" name="dob" value="${esc(p.dob || '')}"></label>
    <label>Father's name (individuals)<input name="father" value="${esc(p.father || '')}"></label>
    <label>PAN card photo<input type="file" name="img" accept="image/*"></label>
    <div id="panPrev">${p.src ? `<img src="${p.src}" style="max-width:100%;max-height:150px;border-radius:8px">` : ''}</div>
    <div class="actions"><button class="primary" value="ok">Save</button><button type="button" id="pcx">Cancel</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  let src = p.src || '';
  d.querySelector('[name=img]').onchange = async e => { const f = e.target.files[0]; if (!f) return; src = await shrink(f); d.querySelector('#panPrev').innerHTML = `<img src="${src}" style="max-width:100%;max-height:150px;border-radius:8px">` };
  d.querySelector('#pcx').onclick = () => { d.close(); d.remove() };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target.elements;
    r.panCard = { number: f.number.value.trim().toUpperCase(), name: f.name.value.trim(), dob: f.dob.value, father: f.father.value.trim(), src, by: user.name, date: day(0) };
    r.pan = r.panCard.number; save(); d.close(); d.remove(); onSaved ? onSaved() : route() };
}
document.addEventListener('click', e => {
  const ed = e.target.closest('[data-cpan]'), vw = e.target.closest('[data-cpanview]');
  if (vw) { const r = db.customers.find(c => c.id === vw.dataset.cpanview); if (r?.panCard?.src) panView(r); return }
  if (ed) {
    const r = db.customers.find(c => c.id === ed.dataset.cpan); if (!r) return;
    const inDrawer = !!ed.closest('dialog.drawer');
    panDialog(r, () => {
      if (inDrawer) { document.querySelector('dialog.drawer')?.close(); route(); peek('customers', r.id) }
      else route();
    });
  }
});
function allReminders() {
  const items = [];
  if (can('leads')) mine('leads').filter(l => l.followup && !CLOSED.includes(l.stage)).forEach(l => items.push({
    id: 'lead-' + l.id, kind: 'leads', recId: l.id, cat: 'Lead Follow-up', date: l.followup, time: l.followupTime, title: l.name, sub: l.stage,
    reason: l.reminder || l.reason || l.notes || 'Lead follow-up call', phone: l.phone, owner: l.owner, href: '#/leads/' + l.id
  }));
  if (can('samples')) {
    mine('samples').filter(s => !s.deliveryChecked && s.followup).forEach(s => items.push({
      id: 'sd-' + s.id, kind: 'samples', recId: s.id, cat: 'Sample Delivered', date: s.followup || s.date, time: s.followupTime, title: `${s.number} · ${s.customer}`,
      sub: s.deliveryStatus || s.status, reason: s.callReason || (s.deliveryStatus === 'Delivered' ? 'Confirm sample delivery & collect feedback' : 'Check if sample delivery reached customer'),
      phone: custPhone(s.customer), owner: s.owner, href: '#/samples/' + s.id
    }));
  }
  if (can('invoices')) mine('invoices').filter(i => i.status !== 'Draft' && balance(i) > 0 && i.collect?.status !== 'submitted' && (i.collect?.status === 'open' || !i.rejected && !i.remindDone)).forEach(i => { const c = i.collect?.status === 'open' ? i.collect : null; items.push({
    id: 'col-' + i.id, kind: 'collect', recId: i.id, cat: 'Payment Due', date: c?.on || i.remindOn || i.due, time: c ? '' : i.remindTime, title: `${i.number} · ${i.customer}`,
    sub: money(balance(i)) + ' due', reason: c?.reason || (c ? 'Accounts asked you to call for this payment' : i.due < day(0) ? `Overdue since ${fmt(i.due)}, call for the payment` : `Payment due on ${fmt(i.due)}`),
    phone: custPhone(i.customer), owner: i.owner, href: '#/invoices/' + i.id
  }) });
  if (can('customers')) mine('customers').forEach(c => { const a = custActivity(c); if (!a.inactive || c.nudgeOn > day(0)) return; items.push({
    id: 'in-' + c.id, kind: 'inactive', recId: c.id, cat: 'Inactive Customer', date: c.nudgeOn || a.since, time: '', title: c.name, sub: 'Inactive',
    reason: a.last ? `No transaction since ${fmt(a.last)}, call the customer` : 'No transaction yet, call the customer', phone: c.phone, owner: c.owner, href: '#/customers/' + c.id
  }) });
  mine('reminders').filter(x => !x.done).forEach(x => items.push({
    id: 'rem-' + x.id, kind: 'reminders', recId: x.id, cat: x.cat || 'Custom', date: x.date, time: x.time, title: x.title,
    sub: x.customer || 'Reminder', reason: x.reason || 'Scheduled reminder', phone: x.phone || custPhone(x.customer), owner: x.owner, href: ''
  }));
  return items.sort((a, b) => ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || '')));
}
// the new reminder form changes with its category: who it is picked from, and what is asked
function newReminderDialog() {
  const custs = () => mine('customers').map(c => ({ name: c.name, phone: c.phone || c.mobile || '' }));
  const kinds = [
    can('customers') && { cat: 'Payment Due', who: 'Customer', list: custs(), amount: 1, reason: 'Note', hint: 'Call for the payment' },
    can('leads') && { cat: 'Lead Follow-up', who: 'Lead', list: mine('leads').filter(l => !CLOSED.includes(l.stage)).map(l => ({ name: l.name, phone: l.phone })), reason: 'What to follow up', hint: 'Lead follow-up call' },
    can('samples') && { cat: 'Sample Delivered', who: 'Sample', list: mine('samples').map(x => ({ name: x.customer + ' · ' + x.number, customer: x.customer, phone: custPhone(x.customer) })), reason: 'Note', hint: 'Confirm sample delivery and collect feedback' },
    can('customers') && { cat: 'Inactive Customer', who: 'Customer', list: custs(), reason: 'Reason to call', hint: 'No recent order, call the customer' },
    { cat: 'Custom', reason: 'Reason to call', hint: '' },
    { cat: 'Quick' }
  ].filter(Boolean);
  const d = document.createElement('dialog'); d.className = 'remNew';
  d.innerHTML = `<form><b>New Reminder</b><div class="remKinds">${kinds.map(k => `<button type="button" data-kind="${k.cat}">${k.cat}</button>`).join('')}</div>
    <div data-fields></div><div class="actions"><button class="primary">Save</button><button type="button" data-x>Cancel</button></div></form>`;
  const form = d.querySelector('form'), box = d.querySelector('[data-fields]');
  let kind;
  const show = cat => {
    // the date, time and note already typed stay when the category is switched
    const kept = Object.fromEntries(new FormData(form));
    kind = kinds.find(k => k.cat === cat);
    d.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === cat));
    // a quick one is only a reason and a time: today, or tomorrow when that time has passed
    if (cat === 'Quick') return void (box.innerHTML = `<label>Reason *<input name="reason" value="${esc(kept.reason || '')}" required></label>
      <label>Time *<input name="time" type="time" value="${esc(kept.time || defRemTime())}" required></label>`);
    box.innerHTML = (kind.who
      ? `<label>${kind.who} *<input name="title" list="remWho" autocomplete="off" required placeholder="Type to search"><datalist id="remWho">${kind.list.map(x => `<option value="${esc(x.name)}"></option>`).join('')}</datalist></label>`
      : '<label>Title / Client *<input name="title" required></label>')
      + (kind.amount ? '<label>Amount to collect (₹) *<input name="amount" type="number" min="1" step="any" required></label>' : '')
      + `<label>Reminder date *<input name="date" type="date" min="${day(0)}" value="${esc(kept.date || day(0))}" required></label>
      <label>Time *<input name="time" type="time" value="${esc(kept.time || defRemTime())}" required></label>
      <label>${kind.reason} (optional)<input name="reason" value="${esc(kept.reason || '')}" placeholder="${esc(kind.hint)}"></label>
      <label>Phone (optional)<input name="phone" type="tel" value=""></label>`;
    const t = form.elements.title;
    t.oninput = () => { const x = kind.list?.find(x => sameName(x.name, t.value)); if (x) form.elements.phone.value = x.phone || '' };
  };
  d.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => show(b.dataset.kind));
  form.onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, x.trim()]));
    if (kind.cat === 'Quick') Object.assign(v, { title: v.reason, date: v.time > new Date().toTimeString().slice(0, 5) ? day(0) : day(1), phone: '' });
    const picked = kind.list?.find(x => sameName(x.name, v.title));
    if (!v.title) return alert('Fill in the required fields.');
    if (kind.who && !picked) return alert(`Pick the ${kind.who.toLowerCase()} from the list.`);
    if (clashAlert(v.date, v.time)) return;
    const reason = [v.amount ? money(+v.amount) + ' to collect' : '', kind.cat === 'Quick' ? 'Quick reminder' : v.reason || kind.hint].filter(Boolean).join(' · ');
    db.reminders.push({ id: 'rem' + Date.now(), owner: user.name, done: false, cat: kind.cat, title: v.title, date: v.date, time: v.time, reason, phone: v.phone, customer: picked ? picked.customer || picked.name : '' });
    save(); d.close(); remindersPage();
  };
  d.querySelector('[data-x]').onclick = () => d.close();
  d.onclose = () => d.remove();
  document.body.append(d);
  show(kinds.find(k => k.cat === remCat)?.cat || kinds[0].cat);
  d.showModal();
}
function openReminderDetail(kind, id) {
  if (kind === 'collect') return location.hash = '#/invoices/' + id;
  if (kind === 'leads') return peek('leads', id);
  const d = document.createElement('dialog');
  d.className = 'drawer';
  let title = 'Reminder', body = '', foot = '<button type="button" class="btn" data-close>Close</button>', dirty = false;
  const lineTbl = (heading, rec) => {
    const items = (rec.lines || []).filter(l => l.item);
    return `<h3>${heading}</h3><div class="card scroll">${items.length ? `<table><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr>${items.map(l => {
      const it = db.items.find(x => x.name === l.item);
      return `<tr><td><b>${esc(l.item)}</b>${it?.description ? `<div class="mute">${esc(it.description)}</div>` : ''}</td><td class="num">${l.qty}${it?.unit ? ' ' + esc(it.unit) : ''}</td><td class="num">${money(l.rate)}</td><td class="num">${money(l.qty * l.rate)}</td></tr>`;
    }).join('')}<tr><td colspan="3"><b>Total</b></td><td class="num"><b>${money(totals(rec).total)}</b></td></tr></table>` : '<p class="mute" style="padding:12px 16px">No items.</p>'}</div>`;
  };
  const kv = rows => `<div class="card details">${rows.map(([a, v, html]) => `<span class="mute">${a}</span><span>${html ? v : esc(v || '—')}</span>`).join('')}</div>`;

  if (kind === 'samples') {
    const s = db.samples.find(x => x.id === id); if (!s) return;
    if (s.status === 'Approved' && s.approved && s.owner === user.name && !s.approved.seen) {
      s.approved.seen = true; s.approved.popupShown = true; save(); dirty = true;
      if (!myApprovedSamples().length) document.querySelector('#top .notif-pill')?.remove();
    }
    const c = db.customers.find(x => x.name === s.customer) || {}, ph = custPhone(s.customer);
    title = `${s.number} · ${s.customer}`;
    body = `<h3>Sample Order Details</h3>${kv([
      ['Customer', s.customer], ['Phone', ph ? phoneHtml(ph) : '—', !!ph], ['Order Status', tag(s.status), 1],
      ['Delivery Status', tag(s.deliveryStatus || 'Not Dispatched'), 1], ['Courier', s.courier], ['Tracking No', s.tracking],
      ['Dispatch Date', fmt(s.dispatchDate)], ['Actual Delivery Date', fmt(s.deliveryDate)], ['Delivery Type', s.deliveryType || s.delivery],
      ['Call Reminder', fmt(s.followup)], ['Reason to Call', s.callReason], ['Salesperson', s.owner], ['Subject', s.subject], ['Notes', s.notes],
      ['Shipping Address', custAddr(c, 'shipping', 0) || '—', 1]
    ])}${lineTbl('Items Sent to Customer', s)}`;
    foot = `<a class="btn primary" href="#/samples/${s.id}" data-go>Open Full Screen</a>${!s.deliveryChecked && (s.followup || ['Shipped','Delivered'].includes(s.deliveryStatus)) ? `<button type="button" class="btn" data-dcheck="${s.id}">Mark Delivery Checked</button>` : ''}${foot}`;
  } else if (kind === 'invoices') {
    const inv = db.invoices.find(x => x.id === id); if (!inv) return;
    const ph = custPhone(inv.customer);
    title = `${inv.number} · ${inv.customer}`;
    body = `<h3>Invoice Details</h3>${kv([
      ['Customer', inv.customer], ['Phone', ph ? phoneHtml(ph) : '—', !!ph], ['Invoice Date', fmt(inv.date)],
      ['Due Date', fmt(inv.due)], ['Status', tag(invState(inv)), 1], ['Total', money(totals(inv).total)],
      ['Paid / Credited', money(settled(inv))], ['Balance Due', money(balance(inv))], ['Salesperson', inv.owner], ['Subject', inv.subject]
    ])}${lineTbl('Billed Items', inv)}`;
    foot = `<a class="btn primary" href="#/invoices/${inv.id}" data-go>Open Full Screen</a>${foot}`;
  } else if (kind === 'reminders') {
    const r = db.reminders.find(x => x.id === id); if (!r) return;
    const ph = r.phone || custPhone(r.customer);
    title = r.title;
    body = `<h3>Reminder Details</h3>${kv([['Title', r.title], ['Date', fmt(r.date)], ['Customer', r.customer], ['Phone', ph ? phoneHtml(ph) : '—', !!ph], ['Reason to Call', r.reason]])}`;
    foot = `<button type="button" class="btn primary" data-ddone="${r.id}">Mark Done</button>${foot}`;
  } else return;

  body += updatesHtml(kind, id);
  if (kind !== 'samples' || (db.samples.find(x => x.id === id)?.status !== 'Pending Approval')) foot = `<button type="button" class="btn" data-rcall="${esc(kind)}:${esc(id)}">Call done</button>${foot}`;
  d.innerHTML = `<header><b>${esc(title)}</b><div class="tools"><button type="button" data-close aria-label="Close">✕</button></div></header>
    <div class="body">${body}</div><footer>${foot}</footer>`;
  document.body.append(d);
  d.onclick = e => {
    const rc = e.target.closest('[data-rcall]');
    if (rc) { const [k2, i2] = rc.dataset.rcall.split(':'); dirty = false; d.close(); return callDone(k2, i2, () => location.hash === '#/reminders' ? remindersPage() : route()) }
    const dc = e.target.closest('[data-dcheck]');
    if (dc) { const s = db.samples.find(x => x.id === dc.dataset.dcheck); if (s) { s.deliveryChecked = true; save(); dirty = true; d.close() } return }
    const dd = e.target.closest('[data-ddone]');
    if (dd) { const r = db.reminders.find(x => x.id === dd.dataset.ddone); if (r) { r.done = true; save(); dirty = true; d.close() } return }
    if (e.target === d || e.target.closest('[data-close], [data-go]')) d.close();
  };
  d.onclose = () => { d.remove(); if (dirty && location.hash === '#/reminders') route() };
  d.showModal();
  d.querySelector('.body').scrollTop = 0;
}

const remCardHtml = x => `<div class="sq-card" data-ropen="${esc(x.kind)}:${esc(x.recId)}" tabindex="0" role="button">
  <div class="sq-top"><span class="sq-cat">${esc(x.cat)}</span>${x.sub ? `<span class="sq-sub">${esc(x.sub)}</span>` : ''}</div>
  ${x.time ? `<div class="sq-time">🕒 ${esc(fmtTime(x.time))}</div>` : ''}
  <div class="sq-title"><b>${esc(x.title)}</b></div>
  <div class="sq-reason">${esc(x.reason)}</div>
  ${x.phone ? `<div class="sq-phone">${phoneHtml(x.phone)}</div>` : ''}
  <div class="sq-actions">
    ${CALLABLE.includes(x.cat) && x.kind !== 'samples' || x.cat === 'Sample Delivered' ? `<button type="button" class="sq-btn primary" data-rcall="${esc(x.kind)}:${esc(x.recId)}">Call done</button>` : ''}
    ${x.kind === 'inactive' ? `<button type="button" class="sq-btn primary" data-rdone="inactive:${x.recId}">Contacted</button>` : ''}
    ${x.kind === 'collect' ? collectBtns(x.recId) : ''}
    ${x.href ? `<a class="sq-btn" href="${x.href}">Open</a>` : ''}
    ${x.cat === 'Sample Delivered' ? `<button type="button" class="sq-btn" data-rdone="samples:${x.recId}">Mark Checked</button>` : ''}
    ${x.kind === 'reminders' ? `<button type="button" class="sq-btn" data-rdone="${x.kind}:${x.recId}">Mark Done</button>` : ''}
  </div>
</div>`;
let remCat = 'All', remDate = 'all', remAllOpen = false, remAllTap = 0;
function remindersPage() {
  const all = allReminders();
  const cats = ['All', 'Payment Due', 'Lead Follow-up', 'Sample Delivered', 'Inactive Customer', 'Custom', 'Quick'];
  const today = day(0);
  const dateOk = x => remDate === 'today' ? x.date === today : remDate === 'upcoming' ? x.date > today : true;
  const base = all.filter(dateOk);
  const shown = base.filter(x => remCat === 'All' || x.cat === remCat);
  const groups = new Map();
  shown.forEach(x => { const k = x.date || today; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x) });
  const dateTag = d => d < today ? 'Overdue' : d === today ? 'Today' : 'Upcoming';
  const dateCls = d => d < today ? 'sq-bad' : d === today ? 'sq-today' : 'sq-up';
  const hasDrop = remView !== 'cal';
  const allLbl = hasDrop && remDate === 'today' ? 'Today' : hasDrop && remDate === 'upcoming' ? 'Upcoming' : 'All';

  $('#main').innerHTML = `<div class="remPage">
    <div class="head"><div class="headTitle"><h1>Reminders</h1></div>
      <button type="button" class="sq-btn primary" id="addRem">+ Add Reminder</button>
    </div>
    <div class="remBar">
      <div class="sq-cats" style="margin:0">${cats.map(c => {
        if (c === 'All') {
          if (!hasDrop) return `<button type="button" class="sq-tab ${remCat === 'All' ? 'on' : ''}" data-rall><span>All</span><b>${all.length}</b></button>`;
          return `<div class="remAllWrap">
            <button type="button" class="sq-tab ${remCat === 'All' ? 'on' : ''}" data-rall title="Click for Today / Upcoming, double-tap for All"><span>${allLbl}</span><b>${base.length}</b><span class="remCaret" aria-hidden="true">▾</span></button>
            <div class="remAllMenu" ${remAllOpen ? '' : 'hidden'}>
              <button type="button" class="${remDate === 'today' ? 'on' : ''}" data-rdate="today"><span>Today</span><b>${all.filter(x => x.date === today).length}</b></button>
              <button type="button" class="${remDate === 'upcoming' ? 'on' : ''}" data-rdate="upcoming"><span>Upcoming</span><b>${all.filter(x => x.date > today).length}</b></button>
            </div>
          </div>`;
        }
        const n = base.filter(x => x.cat === c).length;
        return `<button type="button" class="sq-tab ${remCat === c ? 'on' : ''}" data-rcat="${c}"><span>${c}</span><b>${n}</b></button>`;
      }).join('')}</div>
      <div class="sq-dates remViewBtns">${[['list','List'],['cal','Calendar']].map(([v, l]) => `<button type="button" class="sq-btn ${remView === v ? 'on' : ''}" data-rview="${v}">${l}</button>`).join('')}</div>
    </div>
    ${remView === 'cal' ? calendarHtml(shown) : shown.length ? [...groups].map(([d, list]) => `<section class="sq-group">
      <div class="sq-datehead ${dateCls(d)}"><b>${dateTag(d)} · ${esc(fmt(d))}</b><span>${list.length} reminder${list.length > 1 ? 's' : ''}</span></div>
      <div class="sq-grid">${list.map(remCardHtml).join('')}</div>
    </section>`).join('') : '<div class="sq-empty">No reminders in this category.</div>'}
  </div>`;

  $('#main').ondblclick = e => {
    if (e.target.closest('[data-rall]')) { remCat = 'All'; remDate = 'all'; remAllOpen = false; remAllTap = 0; remindersPage() }
  };
  $('#main').onclick = e => {
    const dt = e.target.closest('[data-rdate]'); if (dt) { remDate = dt.dataset.rdate; remCat = 'All'; remAllOpen = false; return remindersPage() }
    const al = e.target.closest('[data-rall]');
    if (al) {
      if (!hasDrop) { remCat = 'All'; remDate = 'all'; remAllOpen = false; return remindersPage() }
      const now = Date.now(), isDbl = now - remAllTap < 360;
      remAllTap = isDbl ? 0 : now;
      if (isDbl) { remCat = 'All'; remDate = 'all'; remAllOpen = false; return remindersPage() }
      remCat = 'All'; remAllOpen = !remAllOpen; return remindersPage();
    }
    if (remAllOpen && !e.target.closest('.remAllWrap')) { remAllOpen = false; document.querySelector('.remAllMenu')?.setAttribute('hidden', '') }
    const c = e.target.closest('[data-rcat]'); if (c) { remCat = c.dataset.rcat; remAllOpen = false; return remindersPage() }
    const vw = e.target.closest('[data-rview]'); if (vw) { remView = vw.dataset.rview; if (remView === 'cal') { calOpen = true; remDate = 'all'; remAllOpen = false } return remindersPage() }
    const cm = e.target.closest('[data-calmove]'); if (cm) { calMonth = addMonths(+cm.dataset.calmove, calMonth.slice(0, 7) + '-01'); calOpen = true; return remindersPage() }
    const dm = e.target.closest('[data-daymove]');
    if (dm) {
      const dt2 = new Date((calDay || day(0)) + 'T00:00');
      dt2.setDate(dt2.getDate() + +dm.dataset.daymove);
      calDay = dt2.toLocaleDateString('en-CA'); calMonth = calDay;
      return remindersPage();
    }
    if (e.target.closest('[data-calfull]')) { calOpen = true; return remindersPage() }
    const cd = e.target.closest('[data-calday]'); if (cd) { calDay = cd.dataset.calday; calMonth = calDay; calOpen = false; return remindersPage() }
    const rc = e.target.closest('[data-rcall]'); if (rc) { const [k2, i2] = rc.dataset.rcall.split(':'); return callDone(k2, i2, remindersPage) }
    const dn = e.target.closest('[data-rdone]');
    if (dn) {
      const [kind, id] = dn.dataset.rdone.split(':');
      if (kind === 'inactive') { const c = db.customers.find(x => x.id === id); if (c) { c.nudgeOn = day(7); c.contactedBy = user.name } }
      if (kind === 'samples') { const r = db.samples.find(x => x.id === id); if (r) r.deliveryChecked = true }
      if (kind === 'reminders') { const r = db.reminders.find(x => x.id === id); if (r) r.done = true }
      save(); return remindersPage();
    }
    if (e.target.closest('#addRem')) {
      newReminderDialog();
      return;
    }
    if (e.target.closest('a, button, input, select')) return;
    const box = e.target.closest('[data-ropen]');
    if (box) { const [kind, id] = box.dataset.ropen.split(':'); openReminderDetail(kind, id) }
  };
  $('#main').onkeydown = e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-ropen]')) {
      e.preventDefault();
      const [kind, id] = e.target.dataset.ropen.split(':');
      openReminderDetail(kind, id);
    }
  };
}

function drillList(title, kind, list) {
  const d = document.createElement('dialog'); d.className = 'drill';
  const right = r => kind === 'leads' ? r.stage : kind === 'bills' || kind === 'payments' ? money(r.amount) : kind === 'invoices' ? money(/^(Total sales|Sales)/.test(title) ? totals(r).total : balance(r)) : kind === 'production' ? prodStage(r) : r.status;
  d.innerHTML = `<header><b>${esc(title)}</b><button type="button" class="btn" data-x>Close</button></header>` + (list.length ? list.map(r => `<a href="#/${kind}/${r.id}"><span><b>${esc(kind === 'production' ? (r.prod?.orderNo || r.number) : (r.number || r.name || r.vendor || ''))}</b><small class="mute">${esc([r.number ? r.customer || r.vendor : r.phone, r.date ? fmt(r.date) : ''].filter(Boolean).join(' · '))}</small></span><span>${esc(right(r) || '')}</span></a>`).join('') : '<p class="mute">Nothing here yet.</p>') + `<a class="all" href="#/${kind}">Open all ${esc(kind === 'samples' ? 'sample orders' : kind === 'challans' ? 'delivery challans' : kind)}</a>`;
  d.onclick = e => { if (e.target === d || e.target.closest('a, [data-x]')) d.close() };
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
const ACCENT = { 'Total sales': ['green', 'invoices'], 'Reminder: overdue 30+ days': ['red', 'reminders'], 'Total receivables': ['amber', 'invoices'], 'Total payables': ['purple', 'bills'], 'Pending deliveries': ['blue', 'challans'], 'Order sales': ['blue', 'production'], 'Amount received': ['green', 'production'], 'To collect': ['amber', 'production'] };
const SALES_PERIODS = {
  all: ['All', () => true],
  year: ['This year', d => d.startsWith(day(0).slice(0, 4))],
  month: ['This month', d => d.startsWith(day(0).slice(0, 7))],
  week: ['This week', d => d >= day(-((new Date().getDay() + 6) % 7)) && d <= day(0)],
  today: ['Today', d => d === day(0)]
};
let salesPeriod = 'all', dashFuTab = 'due', dashPulseTab = 'All';
// actionable reminders & calls hub right on the dashboard
function followupPanel() {
  if (!(['Sales Executive', 'Sales Manager', 'Marketing', 'Accounts'].includes(user.role) || isAdminRole())) return '';
  const all = allReminders().filter(x => x.date), today = day(0), soon = day(3);
  const overdue = all.filter(x => x.date < today), due = all.filter(x => x.date <= today), upcoming = all.filter(x => x.date > today && x.date <= soon);
  const picked0 = dashFuTab === 'overdue' ? overdue : dashFuTab === 'upcoming' ? upcoming : dashFuTab === 'all' ? all : due;
  const picked = picked0.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99'));
  const boss = isAdminRole() || user.role === 'Sales Manager';
  const tabs = [
    ['due', `Due & Overdue (${due.length})`, overdue.length > 0],
    ['overdue', `Overdue (${overdue.length})`, overdue.length > 0],
    ['upcoming', `Next 3 days (${upcoming.length})`, false],
    ['all', `All (${all.length})`, false]
  ];
  return `<div class="card dash" id="fuBox">
    <div class="dashHead"><b>Reminders &amp; Call Follow-ups</b><div class="fuHeadActs"><button type="button" class="sq-btn primary" id="dashAddRem">+ Add Reminder</button><a href="#/reminders">All reminders →</a></div></div>
    <div class="fuPills" style="margin-bottom:8px">${tabs.map(([k, lbl, bad]) => `<button type="button" class="fuPill${dashFuTab === k ? ' on' : ''}${bad ? ' bad' : ''}" data-futab="${k}">${lbl}</button>`).join('')}</div>
    <div class="fuList">${picked.slice(0, 12).map(x => {
      const ov = x.date < today, isTod = x.date === today;
      const whenTxt = ov ? `Overdue · ${esc(fmt(x.date))}` : isTod ? `Today${x.time ? ' · ' + esc(fmtTime(x.time)) : ''}` : `${esc(fmt(x.date))}${x.time ? ' · ' + esc(fmtTime(x.time)) : ''}`;
      return `<div class="fuRow">
        <div class="fuRowMain" data-ropen="${esc(x.kind)}:${esc(x.recId)}" tabindex="0" role="button">
          <div class="fuRowTop"><span class="sq-cat">${esc(x.cat)}</span><span class="tag ${ov ? 'red' : isTod ? 'wait' : 'mid'}">${whenTxt}</span>${boss && x.owner ? `<span class="mute">${esc(x.owner)}</span>` : ''}</div>
          <div><b>${esc(x.title)}</b>${x.reason ? ` <span class="mute">· ${esc(x.reason)}</span>` : ''}</div>
        </div>
        <div class="fuRowBtns">
          ${x.phone ? phoneHtml(x.phone) : ''}
          ${(CALLABLE.includes(x.cat) && x.kind !== 'samples') || x.cat === 'Sample Delivered' ? `<button type="button" class="sq-btn primary" data-rcall="${esc(x.kind)}:${esc(x.recId)}">Call done</button>` : ''}
          ${x.kind === 'inactive' ? `<button type="button" class="sq-btn primary" data-rdone="inactive:${esc(x.recId)}">Contacted</button>` : ''}
          ${x.kind === 'collect' ? collectBtns(x.recId) : ''}
          ${x.cat === 'Sample Delivered' ? `<button type="button" class="sq-btn" data-rdone="samples:${esc(x.recId)}">Mark Checked</button>` : ''}
          ${x.kind === 'reminders' ? `<button type="button" class="sq-btn" data-rdone="reminders:${esc(x.recId)}">Mark Done</button>` : ''}
          ${x.href ? `<a class="sq-btn" href="${x.href}">Open</a>` : ''}
        </div>
      </div>`;
    }).join('') || '<p class="mute" style="padding:8px 0">Nothing in this bucket right now.</p>'}</div>
  </div>`;
}
function companyActivityList() {
  const evs = [], add = (date, time, cat, title, detail, by, href) => { if (date) evs.push({ date, time: time || '', cat, title, detail: detail || '', by: by || '', href: href || '#/home' }) };
  mine('quotes').forEach(q => {
    const pr = q.prod || {}, no = pr.orderNo || q.number, st = q.status || 'Draft';
    const qHref = !APPROVAL_EXCL.has(st) && ['Sent for Approval', 'With Accounts', 'On Hold', 'Rejected'].includes(st) ? '#/approvals/' + q.id : pr.orderNo ? '#/orderstatus/' + q.id : '#/approvals/' + q.id;
    if (pr.deliveredDate) add(pr.deliveredDate, '', 'Orders', `${no} delivered`, q.customer, pr.deliveredBy, '#/orderstatus/' + q.id);
    if (pr.dispatchedDate || pr.lr?.dispatch) add(pr.dispatchedDate || pr.lr?.dispatch, '', 'Orders', `${no} dispatched`, [q.customer, pr.lr?.courier].filter(Boolean).join(' · '), pr.dispatchedBy, '#/orderstatus/' + q.id);
    if (pr.approvedDate) add(pr.approvedDate, '', 'Orders', `${no} approved for ${locName(q.team) || 'dispatch'}`, q.customer, pr.approvedBy, '#/orderstatus/' + q.id);
    if (pr.accountsDate) add(pr.accountsDate, '', 'Money', `${no} payment checked (${livePay(q)})`, q.customer, pr.accountsBy, qHref);
    if (pr.sentDate) add(pr.sentDate, '', 'Orders', `${q.number} sent for approval`, q.customer, pr.sentBy, '#/approvals/' + q.id);
    if (st === 'Rejected' && pr.rejected?.date) add(pr.rejected.date, '', 'Orders', `${no} rejected`, `${q.customer}${pr.rejected.reason ? ' · ' + pr.rejected.reason : ''}`, pr.rejected.by, qHref);
    if (st === 'On Hold' && pr.held?.date) add(pr.held.date, '', 'Orders', `${no} on hold`, `${q.customer}${pr.held.reason ? ' · ' + pr.held.reason : ''}`, pr.held.by, qHref);
  });
  mine('payments').forEach(p => add(p.date, p.time, 'Money', `${p.number} · ${money(p.amount)}`, `${p.customer} (${p.mode}${p.invoice ? ' · ' + p.invoice : ''})`, '', '#/payments/' + p.id));
  mine('invoices').filter(i => i.status !== 'Draft').forEach(i => add(i.date, '', 'Money', `${i.number} billed · ${money(totals(i).total)}`, `${i.customer} · ${invState(i)}`, i.owner, '#/invoices/' + i.id));
  mine('samples').forEach(s => {
    if (s.deliveryDate) add(s.deliveryDate, '', 'Samples & Issues', `Sample ${s.number} delivered`, s.customer, '', '#/samples/' + s.id);
    else if (s.dispatchDate) add(s.dispatchDate, '', 'Samples & Issues', `Sample ${s.number} shipped`, `${s.customer}${s.courier ? ' · ' + s.courier : ''}`, '', '#/samples/' + s.id);
    else if (s.approved?.date) add(s.approved.date, '', 'Samples & Issues', `Sample ${s.number} approved`, s.customer, s.approved.by, '#/samples/' + s.id);
    else if (s.status && s.status !== 'Draft') add(s.date, '', 'Samples & Issues', `Sample ${s.number} · ${s.status}`, s.customer, s.owner, '#/samples/' + s.id);
  });
  (db.issues || []).forEach(i => add(i.date, i.time, 'Samples & Issues', `Issue ${i.status === 'Completed' ? 'resolved' : 'raised'} · ${i.so}`, `${i.customer} · ${i.text}`, i.by, '#/issues'));
  (db.reminderLog || []).filter(l => !isExec() || l.by === user.name).forEach(l => {
    const rec = recOf(l.kind, l.recId), name = rec?.name || rec?.number || rec?.title || 'Follow-up';
    add(l.date, l.time, 'Sales', `Call logged · ${name}`, [l.status, l.note].filter(Boolean).join(' · '), l.by, `#/${l.kind === 'invoices' ? 'invoices' : l.kind === 'samples' ? 'samples' : 'leads'}/${l.recId}`);
  });
  mine('leads').forEach(l => {
    const last = l.history?.at(-1);
    add(last?.date || l.stageDate || '', last?.time, 'Sales', `${l.name} (${l.stage})`, last?.text || l.notes || '', last?.by || l.owner, '#/leads/' + l.id);
  });
  return evs.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
}
function companyPulsePanel(drills) {
  const today = day(0), exec = isExec();
  const qScope = (db.quotes || []).filter(q => !exec || q.owner === user.name);
  const opsWait = qScope.filter(q => ['Sent for Approval', 'On Hold'].includes(q.status || '') && !opsApproved(q));
  const acctWait = qScope.filter(q => q.status === 'With Accounts');
  const smpWait = (db.samples || []).filter(s => (!exec || s.owner === user.name) && ['Pending Approval', 'With Sample Head'].includes(s.status));
  const inProd = qScope.filter(q => prodStage(q) === 'Approved');
  const openIss = (db.issues || []).filter(i => i.status !== 'Completed');
  const lateInv = mine('invoices').filter(i => i.status !== 'Draft' && balance(i) > 0 && i.due && i.due < today);
  const queues = [
    can('approvals') && ['Awaiting Ops Approval', opsWait.length, 'Ready to review', '#/approvals', '#d97706'],
    (canAccountsSO() || isAdminRole()) && ['Operations Payment Check', acctWait.length + smpWait.length, `${acctWait.length} orders · ${smpWait.length} samples`, '#/approvals', '#7c3aed'],
    can('production') && ['Ready / Dispatch Queue', inProd.length, 'Approved orders in factory', '#/production', '#2563eb'],
    can('samples') && ['Samples Awaiting Action', smpWait.length, 'Pending approval or assignment', '#/samples', '#db2777'],
    can('issues') && ['Open Issues', openIss.length, 'Delivery or quantity alerts', '#/issues', '#dc2626'],
    can('invoices') && ['Overdue Invoices', lateInv.length, money(sum(lateInv, balance)) + ' pending', '#/invoices', '#b45309']
  ].filter(Boolean);

  const callsToday = (db.reminderLog || []).filter(l => l.date === today && (!exec || l.by === user.name)).length;
  const sentToday = qScope.filter(q => q.prod?.sentDate === today).length;
  const apvToday = qScope.filter(q => q.prod?.approvedDate === today).length;
  const dispToday = qScope.filter(q => (q.prod?.dispatchedDate || q.prod?.lr?.dispatch) === today).length;
  const payToday = mine('payments').filter(p => p.date === today);

  const allEv = companyActivityList();
  const cats = ['All', 'Orders', 'Money', 'Sales', 'Samples & Issues'];
  const shownEv = (dashPulseTab === 'All' ? allEv : allEv.filter(e => e.cat === dashPulseTab)).slice(0, 15);
  drills.push(['Overdue Invoices', 'invoices', lateInv]);
  const lateIdx = drills.length - 1;
  return `<h2 class="dashSec">Live Company Pulse</h2><div class="dashGrid">
    <div class="card dash">
      <div class="dashHead"><b>What needs attention right now</b><span class="mute">${esc(fmt(today))}</span></div>
      <div class="queueGrid">${queues.map(([lbl, n, sub, href, col]) => lbl === 'Overdue Invoices' && lateInv.length
        ? `<button type="button" class="queueTile" style="--qc:${col}" data-drill="${lateIdx}"><span>${lbl}</span><b>${n}</b><small>${esc(sub)}</small></button>`
        : `<a class="queueTile" style="--qc:${col}" href="${href}"><span>${lbl}</span><b>${n}</b><small>${esc(sub)}</small></a>`).join('')}</div>
      <div class="insChips" style="margin-top:12px">
        <div class="chip ch-blue"><b>${callsToday}</b><span>calls today</span></div>
        <div class="chip ch-amber"><b>${sentToday} / ${apvToday}</b><span>sent / approved today</span></div>
        <div class="chip ch-purple"><b>${dispToday}</b><span>dispatched today</span></div>
        ${can('payments') ? `<div class="chip ch-green"><b>${money(sum(payToday, p => +p.amount))}</b><span>collected today (${payToday.length})</span></div>` : ''}
      </div>
    </div>
    <div class="card dash">
      <div class="dashHead"><b>Recent activity across company</b><div class="fuPills">${cats.map(c => `<button type="button" class="fuPill${dashPulseTab === c ? ' on' : ''}" data-acttab="${esc(c)}">${c}</button>`).join('')}</div></div>
      <div class="pulseFeed">${shownEv.map(e => `<a class="pulseRow" href="${e.href}">
        <div class="pulseLeft"><div class="pulseMeta"><span class="sq-cat">${esc(e.cat)}</span>${e.by ? `<span>${esc(who(e.by))}</span>` : ''}</div><b>${esc(e.title)}</b>${e.detail ? `<small class="mute">${esc(e.detail)}</small>` : ''}</div>
        <div class="pulseRight">${e.date === today ? 'Today' : esc(fmt(e.date))}${e.time ? '<br>' + esc(fmtTime(e.time)) : ''}</div>
      </a>`).join('') || '<p class="mute">No recent updates in this category.</p>'}</div>
    </div>
  </div>`;
}
// where the orders are; each box opens its orders
function statusPanel(inP, drills) {
  if (!can('orderstatus') && !can('production')) return '';
  const orders = inP(mine('quotes'));
  const boxes = [['Sent for Approval', ['Sent for Approval']], ['Approved', ['Approved']], ['Dispatched', ['Dispatched']], ['Delivered', ['Delivered', 'Closed']]].map(([name, stages]) => {
    const list = orders.filter(o => stages.includes(prodStage(o)));
    drills.push(['Orders: ' + name, name === 'Sent for Approval' ? 'approvals' : !can('production') ? 'orderstatus' : 'production', list]);
    return `<button type="button" class="stat st-${name.split(' ')[0].toLowerCase()}" data-drill="${drills.length - 1}"><b>${list.length}</b><span>${name}</span></button>`;
  });
  return `<div class="card dash"><div class="dashHead"><b>Order status</b></div><div class="statRow">${boxes.join('')}${can('issues') ? `<a class="stat" href="#/issues"><b>${openIssues().length}</b><span>Open issues</span></a>` : ''}</div></div>`;
}
function pipelinePanel(inP, drills) {
  if (!can('leads')) return '';
  const leads = inP(mine('leads')), groups = STAGES.map(s => [s, leads.filter(l => l.stage === s)]), max = Math.max(1, ...groups.map(g => g[1].length));
  const rows = groups.map(([name, list]) => {
    drills.push(['Leads: ' + name, 'leads', list]);
    return `<button type="button" class="pipe" data-drill="${drills.length - 1}"><span>${esc(name)}</span><i><em style="width:${list.length / max * 100}%"></em></i><b>${list.length}</b></button>`;
  });
  return `<div class="card dash"><div class="dashHead"><b>Lead pipeline</b><span class="mute">${leads.length} leads</span></div>${rows.join('')}</div>`;
}
// a sales executive sees their own line, managers and admins see everyone
function teamPanel(inP) {
  const boss = isAdminRole() || user.role === 'Sales Manager';
  if (!boss && user.role !== 'Sales Executive') return '';
  const people = boss ? db.users.filter(u => ['Sales Executive', 'Sales Manager'].includes(u.role) && u.status !== 'Inactive').map(u => u.name) : [user.name];
  const leads = inP(db.leads), invoices = inP(db.invoices.filter(i => i.status !== 'Draft')), payments = inP(db.payments);
  const rows = people.map(name => {
    const own = leads.filter(l => l.owner === name), theirs = new Set(db.invoices.filter(i => i.owner === name).map(i => i.number));
    return { name, leads: own.length, won: own.filter(l => l.stage === 'Won').length, sales: sum(invoices.filter(i => i.owner === name), i => totals(i).total), got: sum(payments.filter(p => theirs.has(p.invoice)), p => +p.amount), due: sum(invoices.filter(i => i.owner === name && balance(i) > 0), balance) };
  }).sort((a, b) => b.sales - a.sales);
  return `<div class="card dash wide"><div class="dashHead"><b>${boss ? 'Salesperson performance' : 'Your performance'}</b></div><div class="scroll"><table><thead><tr><th>Salesperson</th><th class="num">Leads</th><th class="num">Won</th><th class="num">Sales</th><th class="num">Collected</th><th class="num">Receivable</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td class="num">${r.leads}</td><td class="num">${r.won}</td><td class="num">${money(r.sales)}</td><td class="num">${money(r.got)}</td><td class="num">${money(r.due)}</td></tr>`).join('')}</tbody></table></div></div>`;
}
// a ranked list with bars; a row with records opens them
function barPanel(title, rows, drills, note = '') {
  return `<div class="card dash"><div class="dashHead"><b>${title}</b><span class="mute">${note}</span></div>${barRows(title, rows, drills)}</div>`;
}
function barRows(title, rows, drills, ranked) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return `${rows.map((r, n) => {
    if (r.list) drills.push([title + ': ' + (r.title || r.name), r.kind, r.list]);
    return `<button type="button" class="pipe" ${r.list ? `data-drill="${drills.length - 1}"` : 'disabled'}><span title="${esc(r.name)}">${ranked ? `<u class="rk rk${n + 1}">${n + 1}</u>` : ''}${esc(r.name)}</span><i><em style="width:${Math.max(0, r.n) / max * 100}%"></em></i><b>${r.text ?? r.n}</b></button>`;
  }).join('') || `<p class="mute">${title === 'Low stock' ? (db.items.some(i => i.stock !== '' && i.stock != null) ? 'No low stock.' : 'Enter stock quantities on your items to see this.') : 'Nothing to show.'}</p>`}`;
}
const groupBy = (list, key) => list.reduce((m, x) => { const k = key(x); if (k) m.set(k, [...(m.get(k) || []), x]); return m }, new Map());
let salesPerson = '';
function salesInsight(inP, drills) {
  const showC = can('invoices'), showL = can('leads');
  if (!showC && !showL) return '';
  const boss = isAdminRole() || user.role === 'Sales Manager', people = db.users.filter(u => ['Sales Executive', 'Sales Manager'].includes(u.role) && u.status !== 'Inactive').map(u => u.name);
  const who = boss ? salesPerson : '', byWho = r => !who || r.owner === who;
  const invoices = inP(receivables()).filter(byWho), leads = inP(mine('leads')).filter(byWho);
  const lines = invoices.flatMap(i => (i.lines || []).filter(l => l.item).map(l => ({ l, i })));
  // orders stand in for invoices while the invoice pages are off
  const showO = !showC && canSeeMoney(), orders = showO ? inP(dashOrders()).filter(byWho) : [];
  const custTitle = name => { const c = db.customers.find(x => x.name === name) || {}; return [name, c.mobile || c.phone || c.work, c.owner].filter(Boolean).join(' · ') };
  const columns = [
    showO && ['Top customers', [...groupBy(orders, q => q.customer)].map(([name, list]) => ({ name, n: sum(list, q => totals(q).total), title: custTitle(name), kind: 'production', list })).sort((x, y) => y.n - x.n).map(r => ({ ...r, text: `${money(r.n)} <span class="wonPill">${r.list.length} ${r.list.length > 1 ? 'orders' : 'order'}</span>` }))],
    showO && ['Top-selling items', [...groupBy(orders.flatMap(q => (q.lines || []).filter(l => l.item && !l.item.includes('×')).map(l => ({ l, q }))), x => itemNames(x.l.item))].map(([name, xs]) => ({ name, n: sum(xs, x => +x.l.qty), kind: 'production', list: [...new Set(xs.map(x => x.q))] })).sort((x, y) => y.n - x.n).slice(0, 5).map(r => ({ ...r, text: r.n.toLocaleString('en-IN') }))],
    showC && ['Top customers', [...groupBy(invoices, i => i.customer)].map(([name, list]) => ({ name, n: sum(list, i => totals(i).total), kind: 'invoices', list })).sort((x, y) => y.n - x.n).slice(0, 5).map(r => ({ ...r, text: money(r.n) }))],
    showC && ['Top-selling items', [...groupBy(lines, x => x.l.item)].map(([name, xs]) => ({ name, n: sum(xs, x => +x.l.qty), kind: 'invoices', list: [...new Set(xs.map(x => x.i))] })).sort((x, y) => y.n - x.n).slice(0, 5)],
    showL && ['Leads by source', [...groupBy(leads, l => l.source || 'Not set')].map(([name, list]) => ({ name, n: list.length, text: `${list.length} <span class="wonPill">${list.filter(l => l.stage === 'Won').length} won</span>`, kind: 'leads', list })).sort((x, y) => y.n - x.n)]
  ].filter(Boolean);
  const total = sum(invoices, i => totals(i).total), won = leads.filter(l => l.stage === 'Won').length;
  const chips = [showO && ['green', money(sum(orders, q => totals(q).total)), 'order sales'], showO && ['blue', new Set(orders.map(q => q.customer)).size, 'customers'], showC && ['green', money(total), 'invoiced'], showC && ['blue', new Set(invoices.map(i => i.customer)).size, 'customers'], showL && ['purple', leads.length, 'leads'], showL && ['amber', leads.length ? Math.round(won / leads.length * 100) + '%' : '0%', 'lead win rate']].filter(Boolean);
  return `<div class="card dash wide insCard"><div class="dashHead"><b>Sales insights</b>${boss ? `<label class="mute filterRight">Salesperson <select id="salesPerson"><option value="">All salespeople</option>${people.map(p => `<option ${p === salesPerson ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>` : ''}</div>
    <div class="insChips">${chips.map(([c, v, l]) => `<div class="chip ch-${c}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <div class="insCols">${columns.map(([name, rows], k) => `<div class="insCol col${name === 'Top customers' ? 0 : name === 'Leads by source' ? 2 : 1}"><h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name === 'Top customers' ? 'customers' : name === 'Leads by source' ? 'leads' : 'items']}"/></svg>${name}</h3>${barRows(name, rows, drills, name !== 'Leads by source')}</div>`).join('')}</div></div>`;
}
function insightPanels(inP, drills) {
  const out = [], invoices = inP(receivables());
  const sales = salesInsight(inP, drills); if (sales) out.push(sales);
  if (can('samples')) {
    const s = inP(mine('samples')), live = s.filter(x => x.status === 'Approved'), packing = live.filter(x => !x.prod?.submitted && !['Shipped', 'Dispatched', 'Delivered'].includes(x.deliveryStatus));
    const steps = [['With Accounts', s.filter(x => x.status === 'Pending Approval')], ['With Sample Head', s.filter(x => x.status === 'With Sample Head')], ['With S', packing.filter(x => x.team === 'Sion')], ['With C', packing.filter(x => x.team === 'Bhiwandi')], ['With R', packing.filter(x => x.team === 'Mahim')], ['Dispatched', live.filter(x => ['Shipped', 'Dispatched'].includes(x.deliveryStatus))], ['Delivered', live.filter(x => x.deliveryStatus === 'Delivered')]];
    const sampled = [...groupBy(s.filter(x => x.status !== 'Draft'), x => x.customer)];
    const ordered = sampled.filter(([name, list]) => db.quotes.some(o => o.customer === name && o.prod?.orderNo && o.date >= list.map(x => x.date).sort()[0])).length;
    out.push(barPanel('Samples by step', steps.map(([name, list]) => ({ name, n: list.length, kind: 'samples', list })), drills, `${ordered} of ${sampled.length} sample customers ordered`));
  }
  if (can('invoices')) {
    const late = receivables().filter(i => balance(i) > 0 && i.due < day(0)), age = i => (new Date(day(0)) - new Date(i.due)) / 864e5;
    out.push(barPanel('Overdue by age', [['0–30 days', 0, 30], ['31–60 days', 30, 60], ['Over 60 days', 60, Infinity]].map(([name, from, to]) => { const list = late.filter(i => age(i) > from && age(i) <= to), n = sum(list, balance); return { name, n, text: money(n), kind: 'invoices', list } }), drills, 'as of today'));
  }
  if (can('expenses')) {
    const spent = inP(db.expenses);
    out.push(barPanel('Expenses by category', [...groupBy(spent, e => e.category || 'Other')].map(([name, list]) => { const n = sum(list, e => +e.amount); return { name, n, text: money(n) } }).sort((x, y) => y.n - x.n), drills));
    if (can('payments')) out.push(barPanel('Money in and out', [['Received', sum(inP(db.payments), p => +p.amount)], ['Spent', sum(spent, e => +e.amount) + sum(inP(db.bills.filter(b => b.status === 'Paid')), b => +b.amount)]].map(([name, n]) => ({ name, n, text: money(n) })), drills, 'expenses and paid bills'));
  }
  if (can('items')) {
    const goods = db.items.filter(i => i.type !== 'Service'), counted = goods.filter(i => i.stock !== '' && i.stock != null);
    const low = counted.map(i => ({ name: i.name, n: stockOf(i), unit: i.unit })).filter(i => i.n <= 100).sort((x, y) => x.n - y.n);
    out.push(barPanel('Low stock', low.slice(0, 6).map(r => ({ ...r, text: `${r.n} ${esc(r.unit || '')}` })), drills, counted.length < goods.length ? `${goods.length - counted.length} items have no stock entered` : '100 or fewer'));
  }
  return out;
}
const SECTION_OF = { 'Sales insights': 'Sales', 'Salesperson performance': 'Sales', 'Your performance': 'Sales', 'Top customers': 'Sales', 'Top-selling items': 'Sales', 'Leads by source': 'Sales', 'Quotations waiting': 'Sales', 'Order status': 'Orders and samples', 'Samples by step': 'Orders and samples', 'Overdue by age': 'Money', 'Expenses by category': 'Money', 'Money in and out': 'Money', 'Low stock': 'Stock' };
function dashSections(inP, drills) {
  const panels = [statusPanel(inP, drills), teamPanel(inP), ...insightPanels(inP, drills)].filter(Boolean);
  const groups = {};
  panels.forEach(h => { const s = SECTION_OF[h.match(/<b>(.*?)<\/b>/)?.[1]] || 'More'; (groups[s] ||= []).push(h) });
  return ['Sales', 'Orders and samples', 'Money', 'Stock', 'More'].filter(s => groups[s]).map(s => `<h2 class="dashSec">${s}</h2><div class="dashGrid">${groups[s].join('')}</div>`).join('');
}
// money, follow-up and order panels on the dashboard
const canSeeMoney = () => isAdminRole() || ['Accounts', 'Sales Manager', 'Sales Executive', 'Operations'].includes(user.role);
const dashOrders = () => mine('quotes').filter(q => q.prod?.orderNo);
function orderPaid(q) {
  const inv = invoicesOf(q).filter(i => i.status !== 'Draft');
  return inv.length ? sum(inv, received) : +q.prod?.orderInfo?.amount || 0;
}
const orderDue = q => Math.max(0, round(totals(q).total - orderPaid(q)));
const orderDay = q => q.prod?.approvedDate || q.date || '';
const daysAgo = d => d ? Math.max(0, Math.round((new Date(day(0)) - new Date(d)) / 864e5)) : 0;
// admin hands a matter to someone: it becomes their reminder and notification straight away
const openTask = ref => (db.reminders || []).find(x => x.ref === ref && !x.done);
function dashRow(card, href, name, sub, v, bad, owner) {
  const ref = card + '|' + name, task = isAdminRole() ? openTask(ref) : null;
  const link = `<a class="dxRow" href="${esc(href)}"><u aria-hidden="true">${esc(initials(name))}</u><span><b>${esc(name)}</b><small>${esc(sub)}</small>${task ? `<small class="dxWho">→ ${esc(task.owner)}${task.date < day(0) ? ' · not done' : ''}</small>` : ''}</span><em class="${bad ? 'bad' : ''}">${esc(v)}</em></a>`;
  if (!isAdminRole()) return link;
  return `<div class="dxLine">${link}<button type="button" class="dxAssign" data-assign="${esc(ref)}" data-owner="${esc(owner || '')}" data-cust="${esc(name)}" data-note="${esc(card + ': ' + name + ' · ' + sub + ' · ' + v)}">${task ? 'Reassign' : 'Assign'}</button></div>`;
}
function assignDialog(btn) {
  const { assign: ref, owner, cust, note } = btn.dataset, task = openTask(ref);
  // first the salesperson who made this customer's first quote; anyone else only when reassigning
  const active = db.users.filter(u => u.status !== 'Inactive'), sales = active.filter(u => ['Sales Executive', 'Sales Manager'].includes(u.role));
  const isSales = n => sales.some(u => u.name === n);
  const customer = ref.startsWith('Pending orders') ? '' : cust.replace(/^SMP-\d+ · /, '');
  const first = (db.quotes || []).filter(q => q.customer === customer && isSales(q.owner)).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0]?.owner;
  const auto = first || [(db.customers || []).find(c => c.name === customer)?.owner, owner].find(isSales) || '';
  const people = task ? active.filter(u => u.name !== user.name) : sales;
  const picked = task?.owner || auto;
  const hint = task ? `Now with ${task.owner}. If the job is not done, choose another person.` : first ? `${first} made the first quote for this customer.` : auto ? `${auto} is this customer's salesperson.` : 'No salesperson is linked to this customer yet, so choose one.';
  const d = document.createElement('dialog'); d.className = 'readyDlg asgDlg';
  d.innerHTML = `<form method="dialog"><h3>Assign to take action</h3><p class="mute">${esc(note)}</p>
    <label>Person in charge<select name="owner" required><option value="">Choose a person</option>${people.map(u => `<option value="${esc(u.name)}" ${u.name === picked ? 'selected' : ''}>${esc(u.name)} (${esc(u.role)})</option>`).join('')}</select></label><p class="mute asgHint">${esc(hint)}</p>
    <label>What to do<textarea name="what" rows="3" required>${esc(task?.reason || 'Please take action today.')}</textarea></label>
    <label>Do it by<input type="date" name="date" min="${day(0)}" value="${day(0)}" required></label>
    <div class="dlgActs"><button type="submit" class="sq-btn primary">Assign now</button><button type="button" class="sq-btn" data-x>Cancel</button></div></form>`;
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements, v = { owner: f.owner.value, reason: f.what.value.trim(), date: f.date.value };
    if (!v.owner || !v.reason) return;
    if (task && task.owner !== v.owner) v.reason += ` (reassigned from ${task.owner})`;
    const data = { ...v, ref, title: cust, customer: cust, time: '', done: false, assignedBy: user.name, note };
    if (task) Object.assign(task, data); else (db.reminders ||= []).push({ id: 'rem' + Date.now(), ...data });
    save(); d.close(); home();
  };
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
function dashExtras() { if (!isAdminRole() && !['Sales Executive', 'Sales Manager'].includes(user.role)) return '';
  const orders = dashOrders(), money$ = canSeeMoney();
  // the same line drawings as the menu: text symbols turn into coloured emoji on some devices
  const LOOK = { 'Payments to collect': ['amber', ICONS.invoices], 'Payments awaiting approval': ['purple', ICONS.approvals], 'Orders running late': ['red', ICONS.attendance], "Today's follow-ups": ['blue', 'M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A15 15 0 013 5a2 2 0 012-2z'], 'Inactive customers': ['grey', ICONS.customers], 'Pending orders by location': ['green', 'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z'] };
  const panel = (title, rows, empty, total = rows.length) => { const [tone, icon] = LOOK[title] || ['blue', ICONS.reports]; return `<div class="card dxCard tone-${tone}"><div class="dxHead"><i class="dxIco" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${icon}"/></svg></i><b>${title}</b><span class="dxCount">${total}</span></div>${rows.slice(0, 4).map(([href, a, sub, v, bad, owner]) => dashRow(title, href, a, sub, v, bad, owner)).join('') || `<p class="dxEmpty">✓ ${empty}</p>`}${total > 4 ? `<p class="dxMore">+ ${total - 4} more</p>` : ''}</div>` };
  const group = (list, key, val) => Object.entries(list.reduce((o, r) => (o[key(r)] = (o[key(r)] || 0) + val(r), o), {})).sort((a, b) => b[1] - a[1]);
  const orderHref = q => '#/production/' + q.id;
  const out = [];
  if (money$) {
    const owing = group(orders.filter(q => orderDue(q) > 0), q => q.customer, orderDue);
    out.push(panel('Payments to collect', owing.map(([name, v]) => { const list = orders.filter(q => q.customer === name && orderDue(q) > 0); const last = list.map(orderDay).sort().at(-1); return [orderHref(list[0]), name, list.length + (list.length > 1 ? ' orders · last ' : ' order · ') + 'ordered ' + fmt(last), money(v), false, list[0].owner] }), 'Nothing to collect.'));
    const reqs = [...(db.quotes || []), ...(db.samples || [])].filter(r => canApproveSO() || r.owner === user.name).flatMap(r => (r.prod?.payReqs || []).filter(x => x.status === 'pending').map(x => [(isSample(r) ? '#/samples/' : '#/approvals/') + r.id, r.customer, r.prod?.orderNo || r.number, money(x.amount), false, r.owner]));
    out.push(panel('Payments awaiting approval', reqs, 'No payments waiting.'));
  }
  const late = orders.filter(q => prodStage(q) === 'Approved' && daysAgo(orderDay(q)) >= 3).sort((a, b) => orderDay(a).localeCompare(orderDay(b)));
  out.push(panel('Orders running late', late.map(q => [orderHref(q), q.customer, q.prod.orderNo + ' · approved ' + fmt(orderDay(q)), daysAgo(orderDay(q)) + ' days', true, q.owner]), 'No late orders.'));
  const calls = allReminders().filter(x => x.date && x.date <= day(0) && x.kind !== 'inactive').sort((a, b) => a.date.localeCompare(b.date));
  out.push(panel("Today's follow-ups", calls.map(x => [x.href || '#/reminders', x.title, x.cat, x.date < day(0) ? 'Overdue' : x.time ? fmtTime(x.time) : 'Today', x.date < day(0), x.owner]), 'No calls due today.'));
  if (can('customers')) {
    const off = mine('customers').map(c => [c, custActivity(c)]).filter(x => x[1].inactive);
    out.push(panel('Inactive customers', off.map(([c, a]) => ['#/customers/' + c.id, c.name, c.owner || 'No salesperson', a.last ? daysAgo(a.last) + ' days' : 'No order yet', false, c.owner]), 'All customers are active.'));
  }
  const open = orders.filter(q => prodStage(q) !== 'Delivered');
  out.push(panel('Pending orders by location', group(open, q => locName(q.team) || 'Unassigned', () => 1).map(([name, n]) => ['#/production', name, 'Not yet delivered', n + (n > 1 ? ' orders' : ' order')]), 'No pending orders.'));
  if (money$) {
    const rows = months().map(([key, label]) => [label, sum(orders.filter(q => orderDay(q).startsWith(key)), q => totals(q).total), sum(orders.filter(q => (q.prod.orderInfo?.date || orderDay(q)).startsWith(key)), orderPaid)]);
    const max = Math.max(1, ...rows.flatMap(r => [r[1], r[2]]));
    out.push(`<div class="card dxCard dxWide"><div class="dxHead"><b>Sales and collections, last 6 months</b><span class="dxKey"><i></i>Sales <i class="got"></i>Collected</span></div><div class="dxChart">${rows.map(([label, a, b]) => `<div><div class="dxBars"><i style="height:${a / max * 100}%" title="Sales ${money(a)}"></i><i class="got" style="height:${b / max * 100}%" title="Collected ${money(b)}"></i></div><small>${label}</small></div>`).join('')}</div></div>`);
  }
  return `<h2 class="dashSec">Follow up</h2><div class="dxGrid">${out.join('')}</div>`;
}
// a new employee's setup, on their own dashboard: date of birth and face for attendance
function setupCard() {
  if (isAdminRole() || cloud?.noAttendance || faceOf(user.name)) return '';
  return `<form class="card setupCard" id="setupCard"><div><b>Finish your setup</b><p class="mute">Your date of birth and face, used for attendance.</p></div>
    <label>Date of birth<input type="date" name="dob" required min="1940-01-01" max="${day(0)}"></label><button class="btn primary">Register my face</button></form>`;
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'setupCard') return;
  e.preventDefault();
  const dob = e.target.elements.dob.value;
  if (await checkFace(undefined, seen => saveFace(seen, dob))) { home(); alert('Setup done.') }
});

// the login to pass on to a new employee. The password is only known while the admin is typing it.
function loginDialog(name, username, password) {
  const link = location.origin + location.pathname;
  const text = `Hi ${name}, your Ami Care CRM login\nLink: ${link}\nUsername: ${username}\nPassword: ${password}`;
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<b>Send ${esc(name)} their login</b><textarea readonly rows="5" aria-label="Login message">${esc(text)}</textarea>
    <p class="mute">Copy or send it now: the password cannot be shown again.</p>
    <div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="mailto:?subject=${encodeURIComponent('Your Ami Care CRM login')}&body=${encodeURIComponent(text)}">Email</a><button type="button" data-copy>Copy</button><button type="button" data-x>Close</button></div>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-copy]').onclick = async e => {
    const btn = e.target, box = d.querySelector('textarea');
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true }
    // some browsers block that: copy the selected text the older way
    catch { box.focus(); box.select(); ok = document.execCommand('copy') }
    btn.textContent = ok ? 'Copied ✓' : 'Press and hold the message to copy';
  };
}
function home() {
  const [periodName, inIt] = SALES_PERIODS[salesPeriod], inP = list => salesPeriod === 'all' ? list : list.filter(r => inIt(r.date || r.history?.[0]?.date || r.stageDate || ''));
  const sales = inP(receivables()), bills = inP(db.bills.filter(b => b.status === 'Unpaid'));
  const open = sales.filter(i => balance(i) > 0), over = open.filter(i => i.due < day(0));
  const leads = inP(mine('leads').filter(openLead));
  const cards = [], drills = [];
  const tile = (kind, list, t, v, s) => { drills.push([t, kind, list]); return card(t, v, s).replace('class="card"', `class="card drillCard acc-${ACCENT[t] ? ACCENT[t][0] : 'blue'}" role="button" tabindex="0" data-drill="${drills.length - 1}"`).replace('<div class="mute">', `<div class="cardIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[ACCENT[t]?.[1]] || ICONS.invoices}"/></svg></div><div class="mute">`) };
  if (can('invoices')) cards.push(tile('invoices', sales, 'Total sales', money(sum(sales, x => totals(x).total)), sales.length + (sales.length === 1 ? ' invoice' : ' invoices')));
  const late30 = open.filter(i => i.status !== 'Draft' && (new Date(day(0)) - new Date(i.due)) / 864e5 >= 30);
  if (can('invoices') && late30.length) cards.push(tile('invoices', late30, 'Reminder: overdue 30+ days', late30.length + (late30.length > 1 ? ' invoices' : ' invoice'), money(sum(late30, balance)) + ' to collect: ' + late30.map(i => i.number).join(', ')));
  if (can('invoices')) cards.push(tile('invoices', open, 'Total receivables', money(sum(open, balance) + (salesPeriod === 'all' ? sum(mine('customers'), c => c.opening) : 0)), 'Overdue: ' + money(sum(over, balance))));
  if (canSeeMoney()) {
    const list = inP(dashOrders()), owing = list.filter(q => orderDue(q) > 0);
    cards.push(tile('production', list, 'Order sales', money(sum(list, q => totals(q).total)), list.length + (list.length === 1 ? ' order' : ' orders')));
    cards.push(tile('production', list.filter(q => orderPaid(q) > 0), 'Amount received', money(sum(list, orderPaid)), 'From these orders'));
    cards.push(tile('production', owing, 'To collect', money(sum(owing, orderDue)), owing.length + (owing.length === 1 ? ' order' : ' orders') + ' unpaid'));
  }
  if (can('bills')) cards.push(tile('bills', bills, 'Total payables', money(sum(bills, b => b.amount))));
  if (can('challans')) cards.push(tile('challans', inP(mine('challans')).filter(c => !/Delivered|Returned/.test(c.status)), 'Pending deliveries', inP(mine('challans')).filter(c => !/Delivered|Returned/.test(c.status)).length));

  $('#main').innerHTML = setupCard() + `<div class="head dashTitle"><div><h1>Hello, ${esc(user.name)}</h1><p class="mute dashSub">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Showing ${esc(periodName.toLowerCase())}</p></div><label class="periodPick">Show <select id="salesPeriod">${Object.entries(SALES_PERIODS).map(([k, [name]]) => `<option value="${k}" ${k === salesPeriod ? 'selected' : ''}>${name}</option>`).join('')}</select></label></div>${dashClock()}<div class="grid stats">${cards.join('')}</div>${companyPulsePanel(drills)}` + dashExtras() + dashSections(inP, drills);

  $('#main').onclick = e => {
    const pt = e.target.closest('[data-acttab]'); if (pt) { dashPulseTab = pt.dataset.acttab; return home() }
  };

  $('#main').querySelectorAll('[data-assign]').forEach(el => el.onclick = () => assignDialog(el));
  $('#main').querySelectorAll('[data-drill]').forEach(el => {
    el.onclick = () => drillList(...drills[el.dataset.drill]);
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click() } };
  });

  const sp = $('#salesPerson'); if (sp) sp.onchange = () => { salesPerson = sp.value; home(); $('#salesPerson').focus() };
  const period = $('#salesPeriod');
  if (period) {
    period.onchange = () => { salesPeriod = period.value; home(); $('#salesPeriod').focus() };
  }

  const unshown = myApprovedSamples().filter(s => !s.approved.popupShown);
  if (unshown.length) {
    // a small corner notice that leaves the page usable and goes away by itself
    document.querySelector('.toast')?.remove();
    const d = document.createElement('div');
    d.className = 'toast card'; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:50;width:300px;max-width:calc(100vw - 32px);padding:12px 14px;box-shadow:0 8px 24px rgba(0,0,0,.18)';
    d.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><b>Sample Order Approved</b><button type="button" data-close aria-label="Close" style="border:0;background:none;padding:0;cursor:pointer">✕</button></div>
      ${unshown.map(s => `<div class="mute"><a href="#/samples/${s.id}" data-go><b>${esc(s.number)}</b></a> · ${esc(s.customer)}, by ${esc(who(s.approved.by))}</div>`).join('')}`;
    document.body.append(d);
    unshown.forEach(s => s.approved.popupShown = true); save();
    d.onclick = e => { if (e.target.closest('[data-close], [data-go]')) d.remove() };
    setTimeout(() => d.remove(), 30000);
  }
}
// Reports: every area of the CRM as summary tables plus full record lists, on screen and as a PDF
var repTab = 'All', repFrom = '', repTo = '', repPeriod = '', repF = {};
// date ranges for the quick period choices; the financial year starts in April
function repRange(p) {
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate(), at = (a, b, c) => iso(new Date(a, b, c));
  const fy = m >= 3 ? y : y - 1, q = m - m % 3;
  return { today: [at(y, m, d), at(y, m, d)], yesterday: [at(y, m, d - 1), at(y, m, d - 1)], week: [at(y, m, d - (n.getDay() + 6) % 7), at(y, m, d)],
    month: [at(y, m, 1), at(y, m, d)], lastMonth: [at(y, m - 1, 1), at(y, m, 0)], quarter: [at(y, q, 1), at(y, m, d)], year: [at(fy, 3, 1), at(y, m, d)], lastYear: [at(fy - 1, 3, 1), at(fy, 2, 31)] }[p] || ['', ''];
}
const REP_PERIODS = [['', 'All dates'], ['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['lastMonth', 'Last month'], ['quarter', 'This quarter'], ['year', 'This financial year'], ['lastYear', 'Last financial year'], ['custom', 'Custom dates']];
const REP_LABELS = { owner: 'Sales person', customer: 'Customer', item: 'Item', location: 'Location', status: 'Order / sample status', pay: 'Payment', source: 'Lead source', stage: 'Lead stage' };
function repOptions() {
  const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y)));
  const docs = [...mine('quotes'), ...mine('samples')], leads = mine('leads');
  return {
    owner: uniq([...docs, ...leads, ...mine('customers')].map(x => x.owner)),
    customer: uniq([...docs.map(x => x.customer), ...mine('customers').map(x => x.name)]),
    item: uniq([...db.items.map(x => x.name), ...docs.flatMap(x => (x.lines || []).map(l => l.item))]),
    location: uniq([...ORDER_LOCATIONS, ...docs.map(x => x.team)]),
    status: uniq(docs.map(prodStage)),
    pay: ['Not paid', 'Partially paid', 'Fully paid', 'Overpaid'],
    source: uniq(leads.map(l => l.source)),
    stage: uniq(leads.map(l => l.stage))
  };
}
function reportData() {
  const inRange = d => (!repFrom || (d || '') >= repFrom) && (!repTo || (d || '') <= repTo);
  const by = (rows, key, val = () => 1) => [...rows.reduce((m, r) => { const k = key(r) || 'Not set'; return m.set(k, (m.get(k) || 0) + val(r)) }, new Map())].sort((a, b) => b[1] - a[1]);
  const tally = (title, rows, amount) => { const t = { title, head: [title.split(' by ')[1] || 'Name', amount ? 'Amount' : 'Count'], rows: rows.map(([a, v]) => [a, amount ? money(v) : String(v)]), bars: rows.map(r => r[1]), num: [1] }; if (rows.length) t.foot = ['Total', amount ? money(sum(rows, r => r[1])) : String(sum(rows, r => r[1]))]; return t };
  const list = (title, head, rows, num = [], foot) => ({ title, head, rows, num, foot, wide: true });
  const date = d => d ? fmt(d) : '—';
  const sections = [], tiles = [];
  const add = (name, tables) => sections.push({ name, tables });

  // every filter narrows every section: records without that detail are matched through the customer's name
  const is = (k, v) => !repF[k] || repF[k] === v;
  const norm = n => String(n || '').trim().toLowerCase();
  const hasItem = x => !repF.item || (x.lines || []).some(l => l.item === repF.item);
  const byLead = repF.source || repF.stage, byDoc = repF.item || repF.location || repF.status || repF.pay;
  const leadNames = new Set(mine('leads').filter(l => is('source', l.source) && is('stage', l.stage)).map(l => norm(l.name)));
  const docOk = x => is('owner', x.owner) && (!repF.customer || sameName(x.customer, repF.customer)) && is('location', x.team) && is('status', prodStage(x)) && (!repF.pay || livePay(x) === repF.pay) && hasItem(x) && (!byLead || leadNames.has(norm(x.customer)));
  const matched = [...mine('quotes').filter(q => inRange(orderDate(q)) && docOk(q)), ...mine('samples').filter(x => inRange(x.date) && docOk(x))];
  const docNames = new Set(matched.map(x => norm(x.customer))), docItems = new Set(matched.flatMap(x => (x.lines || []).map(l => l.item)));
  const dated = !!(repFrom || repTo), filtered = dated || Object.values(repF).some(Boolean);
  const orders = mine('quotes').filter(q => inRange(orderDate(q)) && docOk(q));
  const sold = orders.filter(q => ['Approved', 'Dispatched', 'Delivered', 'Closed'].includes(prodStage(q)));
  const total = q => totals(q).total;
  const paid = q => { const inv = invoicesOf(q).filter(i => i.status !== 'Draft'); return inv.length ? sum(inv, received) : +q.prod?.orderInfo?.amount || 0 };
  const due = q => Math.max(0, round(total(q) - paid(q)));
  const lines = rows => rows.flatMap(r => r.lines || []).filter(l => l.item && l.header === undefined);
  const itemText = r => lines([r]).map(l => `${l.item} × ${l.qty}`).join(', ');

  if (can('orderstatus')) {
    tiles.push(['Sales', money(sum(sold, total))], ['Approved orders', sold.length], ['Received', money(sum(sold, paid))], ['Balance due', money(sum(sold, due))]);
    add('Sales', [
      tally('Sales by customer', by(sold, q => q.customer, total), true),
      tally('Sales by item', by(lines(sold).filter(l => is('item', l.item)), l => l.item, l => l.qty * l.rate), true),
      tally('Sales by salesperson', by(sold, q => q.owner, total), true),
      tally('Sales by month', by(sold, q => orderDate(q).slice(0, 7).split('-').reverse().join('/'), total), true)
    ]);
    add('Orders', [
      tally('Orders by status', by(orders, prodStage)),
      list('All orders', ['Date', 'Order no.', 'Customer', 'Items', 'Sales person', 'Status', 'Location', 'Amount'],
        orders.map(q => [date(orderDate(q)), q.prod?.orderNo || q.number, q.customer, itemText(q), q.owner || '—', prodStage(q), locName(q.team) || '—', money(total(q))]), [7], ['Total', '', '', '', '', '', '', money(sum(orders, total))])
    ]);
    add('Payments', [
      tally('Balance due by customer', by(sold.filter(q => due(q) > 0), q => q.customer, due), true),
      list('Order payments', ['Order no.', 'Customer', 'Payment', 'Order amount', 'Received', 'Balance'],
        sold.map(q => [q.prod?.orderNo || q.number, q.customer, livePay(q), money(total(q)), money(paid(q)), money(due(q))]), [3, 4, 5], ['Total', '', '', money(sum(sold, total)), money(sum(sold, paid)), money(sum(sold, due))])
    ]);
    const sent = orders.filter(q => ['Dispatched', 'Delivered', 'Closed'].includes(prodStage(q)));
    add('Dispatch', [
      tally('Dispatches by courier', by(sent, q => q.prod?.lr?.courier)),
      tally('Dispatches by location', by(sent, q => locName(q.team))),
      list('Dispatched orders', ['Order no.', 'Customer', 'Courier', 'LR / tracking', 'Freight', 'Dispatched', 'Delivered'],
        sent.map(q => { const lr = q.prod?.lr || {}; return [q.prod?.orderNo || q.number, q.customer, lr.courier || '—', lr.tracking || '—', lr.freight ? money(+lr.freight) : '—', date(lr.dispatch || q.prod?.dispatchedDate), date(q.prod?.deliveredDate)] }), [4])
    ]);
  }
  if (can('samples')) {
    const smp = mine('samples').filter(s => inRange(s.date) && docOk(s));
    tiles.push(['Sample orders', smp.length]);
    add('Samples', [
      tally('Samples by status', by(smp, prodStage)),
      tally('Samples by type', by(smp, s => s.sampleType || 'Paid')),
      tally('Samples by salesperson', by(smp, s => s.owner)),
      list('All sample orders', ['Date', 'Sample no.', 'Customer', 'Items', 'Type', 'Sales person', 'Status', 'Courier', 'Amount'],
        smp.map(s => [date(s.date), s.number, s.customer, itemText(s), s.sampleType || 'Paid', s.owner || '—', prodStage(s), s.prod?.lr?.courier || s.courier || '—', s.sampleType === 'Free' ? 'Free' : money(total(s))]), [8])
    ]);
  }
  if (can('leads')) {
    const leads = mine('leads').filter(l => inRange(l.date || l.history?.[0]?.date) && is('owner', l.owner) && is('source', l.source) && is('stage', l.stage) && (!repF.customer || sameName(l.name, repF.customer)) && (!byDoc || docNames.has(norm(l.name))));
    tiles.push(['Leads', leads.length], ['Leads won', leads.filter(l => l.stage === 'Won').length]);
    add('Leads', [
      tally('Leads by stage', by(leads, l => l.stage)),
      tally('Leads by source', by(leads, l => l.source)),
      tally('Leads by segment', by(leads, l => l.segment)),
      tally('Leads by salesperson', by(leads, l => l.owner)),
      list('All leads', ['Name', 'Phone', 'Source', 'Segment', 'Sales person', 'Stage'],
        leads.map(l => [l.name, l.phone || '—', l.source || '—', l.segment || '—', l.owner || '—', l.stage || '—']))
    ]);
  }
  if (can('customers')) {
    const cust = mine('customers').filter(c => is('owner', c.owner) && (!repF.customer || sameName(c.name, repF.customer)) && (!(byDoc || dated) || docNames.has(norm(c.name))) && (!byLead || leadNames.has(norm(c.name))));
    tiles.push(['Customers', cust.length]);
    add('Customers', [list('Customers', ['Name', 'Phone', 'State', 'Sales person', 'Orders', 'Sales'],
      cust.map(c => { const own = sold.filter(q => sameName(q.customer, c.name)); return { c, own, v: sum(own, total) } }).sort((a, b) => b.v - a.v)
        .map(({ c, own, v }) => [c.name, c.phone || c.mobile || '—', c.state || '—', c.owner || '—', String(own.length), money(v)]), [4, 5])]);
  }
  if (can('items')) {
    const qty = by(lines(sold), l => l.item, l => +l.qty || 0), ordered = new Map(qty);
    const goods = db.items.filter(i => is('item', i.name) && (!filtered || repF.item || docItems.has(i.name))).sort((a, b) => a.name.localeCompare(b.name));
    const counted = i => i.type !== 'Service' && (stockRows(i.name).length > 0 || i.stock !== '' && i.stock != null);
    const low = goods.filter(i => counted(i) && stockOf(i) <= 100);
    tiles.push(['Items', goods.length], ['Low stock items', low.length]);
    add('Inventory', [
      list('Low stock (100 or less)', ['Item', 'Stock on hand'], low.sort((a, b) => stockOf(a) - stockOf(b)).map(i => [i.name, `${stockOf(i)} ${i.unit || ''}`]), [1]),
      list('Inventory', ['Item', 'Unit', 'HSN', 'Selling price', 'GST', 'Ordered qty', ...whList().map(locName), 'Total stock'],
        goods.map(i => [i.name, i.unit || '—', i.hsn || '—', i.rate ? money(i.rate) : '—', i.tax ? i.tax + '%' : '—', String(ordered.get(i.name) || 0), ...whList().map(w => stockRows(i.name, w).length ? String(whStock(i.name, w)) : '—'), counted(i) ? String(stockOf(i)) : '—']), [3, 4, 5, 6, 7, 8, 9])
    ]);
  }
  if (can('issues')) {
    const iss = (db.issues || []).filter(i => inRange(i.date) && (!repF.customer || sameName(i.customer, repF.customer)) && (!(repF.owner || byDoc || byLead) || matched.some(o => o.id === i.soId)));
    add('Issues', [tally('Issues by status', by(iss, i => i.status)),
      list('Issues raised', ['Date', 'Order', 'Customer', 'Issue', 'Raised by', 'Status'], iss.map(i => [date(i.date), i.so || '—', i.customer || '—', i.text || '', i.by || '—', i.status || '—']))]);
  }
  return { sections, tiles };
}
function reports() {
  const { sections, tiles } = reportData();
  if (repTab !== 'All' && !sections.some(s => s.name === repTab)) repTab = 'All';
  const shown = sections.filter(s => repTab === 'All' || s.name === repTab);
  const cls = (t, i) => t.num.includes(i) ? ' class="num"' : '';
  const table = t => {
    const max = Math.max(1, ...(t.bars || []));
    return `<div class="card rep${t.wide ? ' repWide' : ''}"><div class="repTitle">${esc(t.title)}</div><div class="scroll"><table><tr>${t.head.map((h, i) => `<th${cls(t, i)}>${esc(h)}</th>`).join('')}</tr>${
      t.rows.map((r, n) => `<tr>${r.map((v, i) => `<td${cls(t, i)}>${t.bars && !i ? `<span>${esc(v)}</span><i style="width:${Math.max(0, t.bars[n] / max * 100)}%"></i>` : esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td class="mute" colspan="${t.head.length}">No data</td></tr>`
    }${t.foot && t.rows.length ? `<tr class="sum">${t.foot.map((v, i) => `<td${cls(t, i)}>${esc(v)}</td>`).join('')}</tr>` : ''}</table></div></div>`;
  };
  $('#main').innerHTML = `<div class="head"><h1>Reports</h1><button type="button" class="btn primary" id="repPdf">↓ Download PDF</button></div>
    <div class="card repBar">
      <label>Period<select id="repPeriod">${REP_PERIODS.map(([v, t]) => `<option value="${v}"${v === repPeriod ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>From<input type="date" id="repFrom" value="${repFrom}"></label><label>To<input type="date" id="repTo" value="${repTo}"></label>
      ${Object.entries(repOptions()).map(([k, list]) => `<label>${REP_LABELS[k]}<select data-rf="${k}"><option value="">All</option>${list.map(v => `<option value="${esc(v)}"${repF[k] === v ? ' selected' : ''}>${esc(k === 'location' ? locName(v) : v)}</option>`).join('')}</select></label>`).join('')}
      <button type="button" class="btn" id="repClear"${repPeriod || Object.values(repF).some(Boolean) ? '' : ' disabled'}>Clear filters</button></div>
    <div class="repTabs">${['All', ...sections.map(s => s.name)].map(n => `<button type="button" class="btn${n === repTab ? ' primary' : ''}" data-rtab="${n}">${n}</button>`).join('')}</div>
    ${repTab === 'All' ? `<div class="repTiles">${tiles.map(([a, v]) => `<div class="card"><span class="mute">${a}</span><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
    ${shown.map(s => `<h2 class="repHead">${s.name}</h2><div class="reports">${s.tables.map(table).join('')}</div>`).join('')}`;
  $('#repPeriod').onchange = e => { repPeriod = e.target.value; if (repPeriod !== 'custom') [repFrom, repTo] = repRange(repPeriod); reports() };
  $('#repFrom').onchange = e => { repFrom = e.target.value; repPeriod = repFrom || repTo ? 'custom' : ''; reports() };
  $('#repTo').onchange = e => { repTo = e.target.value; repPeriod = repFrom || repTo ? 'custom' : ''; reports() };
  $('#repClear').onclick = () => { repFrom = repTo = repPeriod = ''; repF = {}; reports() };
  $('#main').querySelectorAll('[data-rf]').forEach(el => el.onchange = () => { repF[el.dataset.rf] = el.value; reports() });
  $('#main').querySelectorAll('[data-rtab]').forEach(b => b.onclick = () => { repTab = b.dataset.rtab; reports() });
  $('#repPdf').onclick = e => reportPdf(e.target);
}
var repLib;
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no() }; document.head.append(s) });
async function reportPdf(b) {
  b.disabled = true;
  try {
    repLib ||= loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(() => loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(e => { repLib = null; throw e });
    await repLib;
    const { sections, tiles } = reportData(), doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    // the PDF's built-in font has no rupee or multiplication sign
    const txt = v => String(v ?? '').replace(/₹/g, 'Rs. ').replace(/×/g, 'x').replace(/—/g, '-');
    let y = 14;
    doc.setFontSize(15); doc.text(txt(org().company + ' - Report'), 10, y);
    doc.setFontSize(9); doc.text(txt(`${repFrom || repTo ? `${repFrom ? fmt(repFrom) : 'Start'} to ${repTo ? fmt(repTo) : 'today'}` : 'All dates'} · Made ${fmt(day(0))} by ${user.name}`), 10, y += 6);
    const picked = Object.entries(repF).filter(([, v]) => v).map(([k, v]) => `${REP_LABELS[k]}: ${k === 'location' ? locName(v) : v}`).join(' · ');
    if (picked) doc.text(txt('Filters - ' + picked), 10, y += 5);
    const table = (title, head, rows, num, foot) => {
      if (y > 175) { doc.addPage(); y = 14 }
      doc.setFontSize(10); doc.text(txt(title), 10, y + 6);
      doc.autoTable({ startY: y + 8, margin: { left: 10, right: 10 }, head: [head.map(txt)], body: rows.length ? rows.map(r => r.map(txt)) : [[{ content: 'No data', colSpan: head.length }]], foot: foot && rows.length ? [foot.map(txt)] : undefined, showFoot: 'lastPage', styles: { fontSize: 8, cellPadding: 1.6 }, headStyles: { fillColor: [157, 23, 77] }, footStyles: { fillColor: [252, 231, 243], textColor: 20 },
        didParseCell: d => { if (num.includes(d.column.index)) d.cell.styles.halign = 'right' } });
      y = doc.lastAutoTable.finalY + 3;
    };
    if (repTab === 'All') table('Summary', ['Measure', 'Value'], tiles.map(([a, v]) => [a, v]), [1]);
    sections.filter(s => repTab === 'All' || s.name === repTab).forEach(s => s.tables.forEach(t => table(t.title, t.head, t.rows, t.num, t.foot)));
    doc.save(`amicare-report-${repTab.toLowerCase()}-${day(0)}.pdf`);
  } catch (err) { console.error(err); alert('Could not make the PDF. Check your internet connection and try again.') }
  b.disabled = false;
}

// Items: list on the left, the chosen item on the right
let itemTab = 'Overview';
function itemsPage(id) {
  const all = db.items.slice().sort((a, b) => a.name.localeCompare(b.name));
  const it = db.items.find(x => x.id === id) || all[0];
  const rows = q => applyTabFilter('items', all).filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
  tabRedraw.items = () => itemsPage(id);
  const IC = { name: { label: 'Name', locked: true }, rate: { label: 'Selling price' }, cost: { label: 'Cost price' }, unit: { label: 'Unit' }, hsn: { label: 'HSN code' }, tax: { label: 'GST %' }, type: { label: 'Type' }, onhand: { label: 'Stock on hand' }, description: { label: 'Description' } };
  const iv = (x, c) => c === 'rate' || c === 'cost' ? (x[c] ? money(x[c]) : '') : c === 'onhand' ? stockOf(x) + ' ' + (x.unit || '') : c === 'tax' ? (x.tax ? x.tax + '%' : '') : x[c] || '';
  const ICOLS = () => colKeys('amicare-cols-items', ['name', 'rate'], IC).filter(c => c !== 'name');
  const listHtml = q => rows(q).map(x => { const [first, ...rest] = ICOLS(), sub = rest.map(c => iv(x, c)).filter(Boolean).join(' · '); return `<a class="irow ${x.id === it?.id ? 'on' : ''}" href="#/items/${x.id}"><span>${esc(x.name)}${sub ? `<small class="mute">${esc(sub)}</small>` : ''}</span><b>${first ? esc(iv(x, first)) : ''}</b></a>` }).join('') || '<p class="mute" style="padding:16px">No items found.</p>';
  const docs = it ? ['quotes','invoices'].filter(k => can(k)).flatMap(k => mine(k).filter(o => (o.lines || []).some(l => l.item === it.name)).map(o => ({ k, o, l: o.lines.filter(l => l.item === it.name) }))) : [];
  const qty = d => sum(d.l, l => l.qty);
  const pair = (a, b) => `<div class="kv"><span>${a}</span><span>${b}</span></div>`;
  const tax = +it?.tax || 0;
  const body = !it ? '<p class="mute" style="padding:24px">No items yet.</p>' : {
    Overview: `<div class="sec">${pair('Item type', esc(it.type || 'Goods'))}${pair('HSN code', esc(it.hsn || '—'))}${pair('Unit', esc(it.unit || '—'))}${pair('Tax preference', tax ? 'Taxable' : 'Non-taxable')}
      ${tax ? pair('Intra state tax rate', `GST${tax} (${tax} %)`) + pair('Inter state tax rate', `IGST${tax} (${tax} %)`) : ''}</div>
      <h3>Sales information</h3><div class="sec">${pair('Selling price', money(it.rate))}${pair('Cost price', it.cost ? money(it.cost) : '—')}${pair('Stock on hand', stockOf(it) + ' ' + esc(it.unit || ''))}${pair('Description', esc(it.description || '—'))}</div>`,
    Transactions: ['quotes','invoices'].filter(k => can(k)).map(k => { const r = docs.filter(d => d.k === k); return `<h3>${M[k].title}</h3><div class="card scroll">${r.length ? `<table><tr><th>Date</th><th>Number</th><th>Customer</th><th class="num">Qty</th><th class="num">Amount</th></tr>${r.map(d => `<tr><td>${esc(fmt(d.o.date))}</td><td><a href="#/${k}/${d.o.id}">${esc(d.o.number)}</a></td><td>${esc(d.o.customer)}</td><td class="num">${qty(d)}</td><td class="num">${money(totals(d.o).total)}</td></tr>`).join('')}</table>` : '<p class="mute" style="padding:0 16px">None yet.</p>'}</div>`; }).join(''),
    History: docs.length ? `<ul class="timeline">${docs.sort((a, b) => b.o.date.localeCompare(a.o.date)).map(d => `<li><div class="mute">${esc(fmt(d.o.date))}</div><a href="#/${d.k}/${d.o.id}">${M[d.k].one} ${esc(d.o.number)}</a> · ${qty(d)} ${esc(it.unit || '')} for ${esc(d.o.customer)}</li>`).join('')}</ul>` : '<p class="mute">No history yet.</p>'
  }[itemTab];
  $('#main').innerHTML = `<div class="split"><aside class="ilist"><div class="ihead"><b>Active Items</b>${filterBtnHtml('items', all, true)}<button type="button" class="btn" id="colsbtn" title="Customize columns" aria-label="Customize columns">⚙</button></div>
    <input id="iq" placeholder="Search items" value="${esc(query)}"><div class="fltChips" data-tchips="items">${filterChipsHtml('items')}</div><div id="irows">${listHtml(query)}</div></aside>
    <section class="idetail">${it ? `<div class="dhead"><h2>${esc(it.name)}</h2>${can('items','w') ? `<a class="btn" href="#/items/${it.id}/edit" aria-label="Edit item">✎ Edit</a>` : ''}</div>
      <div class="tabs">${['Overview','Transactions','History'].map(t => `<button type="button" class="${t === itemTab ? 'on' : ''}" data-itab="${t}">${t}</button>`).join('')}</div>` : ''}<div class="dbody">${body}</div></section></div>`;
  $('#colsbtn').onclick = () => columnsDialog('amicare-cols-items', IC, ['name', 'rate'], () => itemsPage(id));
  $('#iq').oninput = e => { query = e.target.value; $('#irows').innerHTML = listHtml(query) };
  $('.idetail').onclick = e => { const t = e.target.closest('[data-itab]'); if (t) { itemTab = t.dataset.itab; itemsPage(id) } };
}

// Profile: your details and how the app looks for you
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
function profilePage() {
  const key = 'amicare-profile-' + user.id, me = JSON.parse(localStorage.getItem(key) || '{}'), p = prefs();
  const seg = (name, opts) => `<div class="seg" data-pref="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${p[name] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $('#main').innerHTML = `<div class="head"><h1>Profile</h1><button type="button" class="btn" id="logout">Log out</button></div><div class="profile">
    <form class="card" id="pf"><div class="pfhead"><span class="avatar">${esc(initials(user.name))}</span><div><b>${esc(user.name)}</b><div class="mute">${esc(user.role)}</div></div></div>
      <div class="form">
        <label class="wide">Full name <input name="name" value="${esc(user.name)}" required ${cloud ? 'readonly title="Managed by your administrator"' : ''}></label>
        <label>Date of birth <input type="date" name="dob" value="${esc(me.dob || '')}" max="${day(0)}"></label>
        <label>Designation <input name="designation" value="${esc(me.designation || '')}" placeholder="Sales lead"></label>
        <label>Phone <input name="phone" type="tel" value="${esc(me.phone || '')}" placeholder="9876543210"></label>
        <label>Email <input name="email" type="email" value="${esc(me.email || '')}" placeholder="name@company.com"></label>
        <label class="wide">Role <input value="${esc(user.role)}" readonly></label>
      </div>
      <div class="actions"><button class="primary">Save profile</button><span class="saved" id="ok"></span></div></form>
    <div class="card"><h3>Appearance</h3>
      <div class="setrow"><span>Colour theme</span><div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="theme ${p.theme === k ? 'on' : ''}" data-pref="theme" data-v="${k}"><i><u style="background:${t.light.accent}"></u><u style="background:${t.light.soft}"></u><u style="background:${t.dim.surface}"></u></i><span>${t.name}</span></button>`).join('')}</div></div>
      <div class="setrow"><span>Mode</span>${seg('mode', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Match my device']])}</div>
      <div class="setrow"><span>Text size</span>${seg('size', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']])}</div>
      <div class="setrow"><span>Spacing</span>${seg('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']])}</div>
      <p class="mute">Appearance is saved in this browser.</p></div></div>`;
  $('.profile').onclick = e => {
    const b = e.target.closest('[data-pref] [data-v], button[data-pref]'); if (!b) return;
    const name = b.dataset.pref || b.closest('[data-pref]').dataset.pref;
    savePrefs({ [name]: b.dataset.v });
    document.querySelectorAll(`[data-pref="${name}"] [data-v], button[data-pref="${name}"]`).forEach(x => x.classList.toggle('on', x === b));
  };
  $('#pf').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), name = (v.name || '').trim();
    if (!name) return alert('Enter your name.');
    if (!cloud && name !== user.name) {
      if (db.users.some(u => u.id !== user.id && u.name.toLowerCase() === name.toLowerCase())) return alert('That name already exists.');
      rename('users', user.name, name); user.name = name; save();
    }
    localStorage.setItem(key, JSON.stringify({ dob: v.dob, designation: v.designation.trim(), phone: v.phone.trim(), email: v.email.trim() }));
    route(); $('#ok').textContent = 'Saved';
  };
}

// one warning button beside the profile: red with a count, or a green smiley when all is clear
function alertList() {
  const list = [], add = (sector, text, href, issue = '') => list.push({ sector, text, href, issue });
  const no = o => o.prod?.orderNo || o.number;
  detailOrders().filter(o => !isSample(o) || ['Sample Head', 'Operations'].includes(user.role)).forEach(o => add(isSample(o) ? 'Samples' : 'Dispatch', `${no(o)} · ${o.customer}: details not filled`, `#/${isSample(o) ? 'samples' : 'production'}/${o.id}`));
  mismatchOrders().filter(o => !isSample(o)).forEach(o => add('Production', `${no(o)} · ${o.customer}: quantity mismatch`, `#/${can('production') ? 'production' : 'quotes'}/${o.id}`));
  if (can('issues')) openIssues().forEach(i => add('Issues', `${findProd(i.soId)?.prod?.orderNo || i.so} · ${i.text}`, '#/issues', i.id));
  return list;
}
function alertBox() {
  const list = alertList();
  if (!list.length) return '<span class="alertOk" title="No warnings" role="img" aria-label="No warnings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14c1 1.500 2.500 2.200 4 2.200s3-.700 4-2.200M9 9.500h.01M15 9.500h.01"/></svg></span>';
  const tri = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2zM12 10v5M12 18h.01"/></svg>';
  return `<details class="alerts"><summary title="Warnings">${tri}<b>${list.length}</b></summary><div class="alertPop">${list.map(x => `<a href="${x.href}" ${x.issue ? `data-idet2="${x.issue}"` : ''}>${tri}<span><b>${x.sector}</b><small>${esc(x.text)}</small></span></a>`).join('')}</div></details>`;
}
function accountsPendingBox() {
  const samples = pendingApprovals(), orders = (db.quotes || []).filter(needsAcctOnQuote);
  const items = [
    ...orders.map(o => ({ kind: 'Order', text: `${o.prod?.orderNo || o.number} · ${o.customer}`, href: `#/approvals/${o.id}` })),
    ...samples.map(s => ({ kind: 'Sample', text: `${s.number} · ${s.customer}`, href: `#/samples/${s.id}` }))
  ];
  if (!items.length) return '';
  return `<details class="alerts acctPend"><summary class="notif-pill warn" title="Pending Accounts approval"><b>${items.length}</b> Pending Approval</summary><div class="alertPop">${items.map(x => `<a href="${x.href}"><span><b>${x.kind} · Payment Check</b><small>${esc(x.text)}</small></span></a>`).join('')}</div></details>`;
}
const readNotifLog = () => { try { return JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]') } catch { return [] } };
const writeNotifLog = list => localStorage.setItem(NOTIF_KEY, JSON.stringify(list.slice(0, 100)));
const readSetKey = () => KEY + '-notif-read-' + (user?.id || 'anon');
const getReadNotifs = () => { try { return new Set(JSON.parse(localStorage.getItem(readSetKey()) || '[]')) } catch { return new Set() } };
const markReadNotifs = ids => {
  const s = getReadNotifs(); ids.forEach(id => id && s.add(id));
  localStorage.setItem(readSetKey(), JSON.stringify([...s].slice(-300)));
};
function pushNotif(n) {
  if (!n?.title) return;
  const entry = { id: n.id || ('n' + Date.now() + Math.random().toString(36).slice(2, 6)), date: n.date || day(0), time: n.time || fmtTime(nowTime24()), sector: n.sector || 'Notice', title: n.title, text: n.text || '', href: n.href || '#/home', issue: n.issue || '', roles: n.roles || [], owner: n.owner || '' };
  const list = readNotifLog().filter(x => x.id !== entry.id);
  list.unshift(entry);
  writeNotifLog(list);
  refreshNotifBox();
}
function snapshotNotifs() {
  notifSnap.clear();
  (db.quotes || []).forEach(q => notifSnap.set('q:' + q.id, `${q.status || 'Draft'}|${q.prod?.approvedBy ? 1 : 0}|${q.prod?.accountsBy ? 1 : 0}`));
  (db.samples || []).forEach(s => notifSnap.set('s:' + s.id, `${s.status || 'Draft'}|${s.deliveryStatus || ''}`));
  (db.issues || []).forEach(i => notifSnap.set('i:' + i.id, i.status || 'Ongoing'));
  (db.invoices || []).forEach(i => notifSnap.set('v:' + i.id, i.status || 'Draft'));
}
function captureNotifs() {
  if (!notifReady) return;
  (db.quotes || []).forEach(q => {
    const k = 'q:' + q.id, prev = notifSnap.get(k), st = q.status || 'Draft', ops = q.prod?.approvedBy ? 1 : 0, acct = q.prod?.accountsBy ? 1 : 0, cur = `${st}|${ops}|${acct}`;
    if (prev !== cur) {
      notifSnap.set(k, cur);
      const [pst, pops, pacct] = (prev || '||0|0').split('|');
      if (prev === undefined && st === 'Draft') return;
      const no = q.prod?.orderNo || q.number, href = ['Approved', 'Dispatched', 'Delivered'].includes(st) && q.prod?.orderNo ? '#/production/' + q.id : !APPROVAL_EXCL.has(st) ? '#/approvals/' + q.id : '#/orderstatus';
      if (pst !== st) {
        const map = {
          'Sent for Approval': ['Approval', 'Quote sent · ' + no, q.customer + ' waiting for Operations & Accounts', ['Operations', 'Super Admin', 'Admin']],
          'With Accounts': ['Payment', 'Approved by Ops · ' + no, q.customer + ' waiting for Accounts', ['Super Admin', 'Admin']],
          'On Hold': ['Hold', 'Order on hold · ' + no, q.customer + (q.prod?.held?.reason ? ' · ' + q.prod.held.reason : ''), ['Operations', 'Super Admin', 'Admin']],
          'Approved': ['Dispatch', 'Ready to dispatch · ' + no, q.customer + (q.team ? ' · ' + locName(q.team) : ''), ['Operations', 'Super Admin', 'Admin', ...(q.team ? [q.team.split(' ')[0] + ' Dispatch'] : [])]],
          'Rejected': ['Rejected', 'Order rejected · ' + no, q.customer + (q.prod?.rejected?.reason ? ' · ' + q.prod.rejected.reason : ''), ['Operations', 'Super Admin', 'Admin']],
          'Dispatched': ['Dispatch', 'Dispatched · ' + no, q.customer, ['Operations', 'Super Admin', 'Admin']],
          'Delivered': ['Dispatch', 'Delivered · ' + no, q.customer, ['Operations', 'Super Admin', 'Admin']]
        };
        if (map[st]) { const [sector, title, text, roles] = map[st]; pushNotif({ id: `${k}-${st}-${Date.now()}`, sector, title, text, href, roles, owner: q.owner }) }
      } else if (+pacct !== acct && acct && st === 'Sent for Approval') {
        pushNotif({ id: `${k}-acct-${Date.now()}`, sector: 'Payment', title: 'Payment checked · ' + no, text: q.customer + ' waiting for Operations approval', href, roles: ['Operations', 'Super Admin', 'Admin'], owner: q.owner });
      }
    }
  });
  (db.samples || []).forEach(s => {
    const k = 's:' + s.id, prev = notifSnap.get(k), cur = `${s.status || 'Draft'}|${s.deliveryStatus || ''}`;
    if (prev !== cur) {
      notifSnap.set(k, cur);
      const [pst, pdel] = (prev || '|').split('|'), st = s.status || 'Draft', del = s.deliveryStatus || '';
      if (prev === undefined && st === 'Draft') return;
      if (pst !== st) {
        const map = {
          'Pending Approval': ['Payment', 'Paid sample · ' + s.number, s.customer + ' waiting for payment check', ['Super Admin', 'Admin']],
          'With Sample Head': ['Sample', 'Assign dispatch · ' + s.number, s.customer, ['Sample Head', 'Operations', 'Super Admin', 'Admin']],
          'Approved': ['Sample', 'Sample approved · ' + s.number, s.customer + (s.team ? ' · ' + locName(s.team) : ''), ['Operations', 'Sample Head', 'Super Admin', 'Admin', ...(s.team ? [s.team + ' Dispatch'] : [])]],
          'Rejected': ['Rejected', 'Sample rejected · ' + s.number, s.customer + (s.rejected?.reason ? ' · ' + s.rejected.reason : ''), ['Super Admin', 'Admin']]
        };
        if (map[st]) { const [sector, title, text, roles] = map[st]; pushNotif({ id: `${k}-${st}-${Date.now()}`, sector, title, text, href: '#/samples/' + s.id, roles, owner: s.owner }) }
      } else if (pdel !== del && ['Shipped', 'Dispatched', 'Delivered'].includes(del)) {
        pushNotif({ id: `${k}-del-${del}-${Date.now()}`, sector: 'Sample', title: `Sample ${del.toLowerCase()} · ${s.number}`, text: s.customer, href: '#/samples/' + s.id, roles: ['Operations', 'Sample Head', 'Super Admin', 'Admin'], owner: s.owner });
      }
    }
  });
  (db.issues || []).forEach(i => {
    const k = 'i:' + i.id, prev = notifSnap.get(k), st = i.status || 'Ongoing';
    if (prev !== st) {
      notifSnap.set(k, st);
      pushNotif({ id: `${k}-${st}-${Date.now()}`, sector: 'Issue', title: (st === 'Completed' ? 'Issue resolved · ' : 'Issue raised · ') + i.so, text: i.customer + ' · ' + i.text, href: '#/issues', issue: i.id, roles: ['Operations', 'Super Admin', 'Admin'], owner: i.assignee || findProd(i.soId)?.owner || '' });
    }
  });
  if (can('invoices')) (db.invoices || []).forEach(i => {
    const k = 'v:' + i.id;
    if (!notifSnap.has(k)) {
      notifSnap.set(k, i.status || 'Draft');
      pushNotif({ id: `${k}-new-${Date.now()}`, sector: 'Invoice', title: 'Invoice created · ' + i.number, text: i.customer, href: '#/invoices/' + i.id, roles: ['Accounts', 'Super Admin', 'Admin'], owner: i.owner || '' });
    }
  });
}
const canSeeNotif = n => isAdminRole() || !n.roles?.length || n.roles.includes(user.role) || (n.owner && n.owner === user.name);
function liveNotifs() {
  const out = [], add = (id, sector, title, text, href, date = day(0), issue = '') => out.push({ id, sector, title, text, href, date, time: '', issue, live: true });
  (db.quotes || []).filter(waitsForMe).forEach(q => add('lq-' + q.id + '-' + q.status + (opsApproved(q) ? '-o' : '') + (acctApproved(q) ? '-a' : ''), needsAcctOnQuote(q) ? 'Payment' : 'Approval', `${q.status} · ${q.prod?.orderNo || q.number}`, q.customer, '#/approvals/' + q.id, q.date));
  // an issue handed to me stays in my notifications until it is resolved, on any device
  openIssues().filter(i => i.assignee === user.name).forEach(i => add('lis-' + i.id, 'Issue', 'Issue assigned to you · ' + (findProd(i.soId)?.prod?.orderNo || i.so), i.customer + ' · ' + i.text, '#/issues', i.date, i.id));
  // an incentive or deduction added to my pay shows in my notifications for that month
  (db.payslips || []).filter(p => p.month === day(0).slice(0, 7) && sameName(p.name, user.name)).forEach(p => (p.adjust || []).forEach(x => add('lpay-' + x.id, 'Pay', `${x.kind === 'incentive' ? 'Incentive added' : 'Deduction added'} · ${money(x.amount)}`, x.reason, '#/attendance', x.date)));
  openRequests().forEach(q => add('lreq-' + q.id, 'Attendance', `${reqType(q)} to approve · ${q.name}`, q.reason, '#/attendance', q.sent));
  (db.attRequests || []).filter(q => q.name === user.name && q.status !== 'Pending' && q.decidedOn?.startsWith(day(0).slice(0, 7))).forEach(q => add('lreqd-' + q.id, 'Attendance', `${reqType(q)} ${q.status.toLowerCase()} · ${fmt(q.date)}`, q.answer || q.reason, '#/attendance', q.decidedOn));
  pendingApprovals().forEach(s => add('ls-' + s.id + '-pa', 'Payment', 'Pending Approval · ' + s.number, s.customer, '#/samples/' + s.id, s.date));
  sampleTodo().forEach(s => add('lst-' + s.id + '-' + s.status + (needsDetails(s) ? '-d' : ''), 'Sample', `${s.status === 'With Sample Head' ? 'Assign team' : needsDetails(s) ? 'Fill details' : 'Update sample'} · ${s.number}`, s.customer, '#/samples/' + s.id, s.date));
  if (isAdminRole()) (db.samples || []).filter(s => s.status === 'Approved' && s.prod?.submitted && !s.prod?.verifiedBy).forEach(s => add('lsv-' + s.id, 'Sample', 'Verify sample · ' + s.number, s.customer, '#/samples/' + s.id, s.date));
  if (/^Sales|Marketing/.test(user.role) || isAdminRole()) {
    myApprovedSamples().forEach(s => add('lsa-' + s.id, 'Sample', 'Sample approved · ' + s.number, s.customer, '#/samples/' + s.id, s.approved?.date || s.date));
    (db.samples || []).filter(s => s.status === 'Rejected' && s.owner === user.name && !s.rejected?.ignored).forEach(s => add('lsr-' + s.id, 'Rejected', 'Sample rejected · ' + s.number, s.customer + (s.rejected?.reason ? ' · ' + s.rejected.reason : ''), '#/samples/' + s.id, s.rejected?.date || s.date));
    (db.quotes || []).filter(q => q.status === 'Rejected' && q.owner === user.name).forEach(q => add('lqr-' + q.id, 'Rejected', 'Quote rejected · ' + (q.prod?.orderNo || q.number), q.customer + (q.prod?.rejected?.reason ? ' · ' + q.prod.rejected.reason : ''), '#/approvals/' + q.id, q.prod?.rejected?.date || q.date));
  }
  if (can('customers')) (db.customers || []).filter(c => !c.prospect && (c.owner === user.name || isAdminRole())).forEach(c => { const a = custActivity(c); if (a.inactive) add('lin-' + c.id + '-' + a.since, 'Inactive', 'Inactive customer · ' + c.name, a.last ? 'No transaction since ' + fmt(a.last) : 'No transaction yet', '#/customers/' + c.id, a.since) });
  (db.reminders || []).filter(t => t.assignedBy && !t.done && t.owner === user.name).forEach(t => add('las-' + t.id + '-' + t.date + '-' + t.owner, 'Task', `Assigned by ${t.assignedBy} · ${t.title}`, `${t.reason} (${t.note})`, '#/reminders'));
  allReminders().filter(x => x.date <= day(0) && x.kind !== 'inactive' && !(x.kind === 'reminders' && (db.reminders || []).some(t => t.id === x.recId && t.assignedBy))).forEach(r => add('lrem-' + r.id + '-' + r.date, 'Call', `${r.date < day(0) ? 'Overdue call' : 'Call today'} · ${r.title}`, (r.time ? fmtTime(r.time) + ' · ' : '') + (r.reason || ''), `#/${r.kind === 'invoices' ? 'invoices' : r.kind === 'samples' ? 'samples' : 'leads'}/${r.recId}`, r.date));
  alertList().forEach((a, idx) => add('la-' + a.sector + '-' + (a.issue || idx) + '-' + a.href, a.sector, a.sector + ' warning', a.text, a.href, day(0), a.issue || ''));
  return out;
}
function allNotifs() {
  const stored = readNotifLog().filter(canSeeNotif);
  const live = liveNotifs();
  const seen = new Set(), merged = [];
  for (const x of [...stored, ...live]) {
    if (seen.has(x.id)) continue;
    seen.add(x.id); merged.push(x);
  }
  return merged;
}
function notifInnerHtml() {
  const items = allNotifs(), read = getReadNotifs(), unread = items.filter(x => !read.has(x.id)).length;
  const hasStored = readNotifLog().some(canSeeNotif);
  const bell = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>';
  return `<summary class="notifBtn" title="Notifications" aria-label="Notifications">${bell}${unread ? `<b class="notifBadge${items.some(x => String(x.id).startsWith('la-') && !read.has(x.id)) ? ' warn' : ''}">${unread > 99 ? '99+' : unread}</b>` : ''}</summary>
    <div class="alertPop notifPop">
      <div class="notifHead"><b>Notifications${unread ? ` (${unread})` : ''}</b><span class="notifActs">${unread ? '<button type="button" data-nread>Mark all read</button>' : ''}${hasStored ? '<button type="button" data-nclear>Clear history</button>' : ''}</span></div>
      <div class="notifList">${items.length ? items.map(x => `<a href="${x.href}" class="notifItem${read.has(x.id) ? '' : ' unread'}${String(x.id).startsWith('la-') ? ' warnItem' : ''}" data-nid="${esc(x.id)}" ${x.issue ? `data-idet2="${esc(x.issue)}"` : ''}>
        <span class="notifBody"><span class="notifMeta"><span class="tag ${String(x.id).startsWith('la-') || x.sector === 'Rejected' || x.sector === 'Issue' ? 'red' : x.sector === 'Payment' || x.sector === 'Approval' || x.sector === 'Hold' ? 'wait' : 'mid'}">${esc(x.sector)}</span>${x.date || x.time ? `<small>${esc(x.date === day(0) ? 'Today' : fmt(x.date))}${x.time ? ' · ' + esc(x.time) : ''}</small>` : ''}</span><b>${read.has(x.id) ? '' : '<i class="newDot"></i>'}${esc(x.title)}</b><small>${esc(x.text)}</small></span>
      </a>`).join('') : '<div class="mute notifEmpty">No notifications right now.</div>'}</div>
    </div>`;
}
const notifBox = () => `<details class="alerts notifBell">${notifInnerHtml()}</details>`;
function refreshNotifBox(keepOpen) {
  const el = document.querySelector('#top details.notifBell'); if (!el) return;
  const wasOpen = el.open;
  el.innerHTML = notifInnerHtml();
  if (keepOpen || wasOpen) el.open = true;
}
document.addEventListener('click', e => {
  const nLink = e.target.closest('.notifBell a[data-nid]');
  if (nLink) { markReadNotifs([nLink.dataset.nid]); refreshNotifBox() }
  if (e.target.closest('[data-nread]')) { e.preventDefault(); markReadNotifs(allNotifs().map(x => x.id)); refreshNotifBox(true) }
  if (e.target.closest('[data-nclear]')) { e.preventDefault(); writeNotifLog(readNotifLog().filter(n => !canSeeNotif(n))); refreshNotifBox(true) }
});
document.addEventListener('click', e => { document.querySelectorAll('#top details.alerts[open]').forEach(box => { if (!box.contains(e.target) || e.target.closest('a')) box.open = false }) }, true);
function route() {
  const [, k = 'home', id, sub] = location.hash.split('/');
  // the invoice pages are switched off: a link to an invoice opens the order it belongs to
  if (k === 'invoices' && id && !can('invoices') && can('orderstatus')) {
    const order = mine('quotes').find(q => invoicesOf(q).some(i => i.id === id));
    if (order) return void location.replace('#/orderstatus/' + order.id);
  }
  const page = k === 'profile' ? 'profile' : can(k) ? k : 'home';
  const title = p => p === 'inventory' ? 'Inventory' : p === 'home' ? 'Dashboard' : p === 'reports' ? 'Reports' : p === 'production' ? 'Sales Order' : p === 'dispatches' ? 'Dispatches' : p === 'completed' ? 'Completed Orders' : M[p].title;
  const remDue = allReminders().filter(x => x.date <= day(0)).length, pendSmp = pendingApprovals().length;
  $('#side').innerHTML = `<button type="button" id="menu" aria-label="Menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div class="brand"><img src="logo.webp" alt="Ami Care Products">Ami Care CRM</div><nav><div class="navhead"><span class="brand"><img src="logo.webp" alt="">Ami Care CRM</span><button type="button" id="navclose" aria-label="Close menu">✕</button></div>` + navList().map(([h, ks]) => {
    const a = ks.filter(x => can(x));
    if (!a.length) return '';
    const links = a.map(x => `<a class="${x === ({ payments: 'invoices', creditnotes: 'customers', dispatches: 'production', completed: 'production' }[page] || page) ? 'on' : ''}${x === 'reminders' ? ' nav-square' : ''}" href="#/${x}">${icon(x)}${title(x)}${x === 'samples' && pendSmp ? `<span class="sq-badge" title="Samples pending payment approval">${pendSmp}</span>` : x === 'samples' && sampleTodo().length ? `<span class="sq-badge" title="Samples to update">✎ ${sampleTodo().length}</span>` : ''}${x === 'production' && dispatchTodo() ? `<span class="sq-badge" title="Orders to dispatch">${dispatchTodo()}</span>` : ''}${x === 'production' && fillCount('production') + fillCount('dispatches') ? `<span class="sq-badge" title="Details to fill">${fillCount('production') + fillCount('dispatches')}</span>` : ''}${x === 'reminders' && remDue ? `<span class="sq-badge">${remDue}</span>` : ''}${x === 'approvals' && awaitingApproval() ? `<span class="sq-badge" title="Quotations waiting for approval">${awaitingApproval()}</span>` : ''}${x === 'issues' && openIssues().length ? `<span class="sq-badge">${openIssues().length}</span>` : ''}</a>`).join('');
    if (!h) return links;
    // each segment is a dropdown: it stays as you left it, and the one you are in is always open
    const open = links.includes('class="on') || navOpen().includes(h);
    return `<details class="navsec" data-sec="${h}" ${open ? 'open' : ''}><summary><h4>${icon('sec-' + h)}${h}</h4></summary>${links}</details>`;
  }).join('') + `<a class="sideUser${page === 'profile' ? ' on' : ''}" href="#/profile" title="Profile and appearance"><span class="avatar">${esc(initials(user.name))}</span><span class="sideUserTxt"><b>${esc(user.name)}</b><small>${esc(user.role)}</small></span></a></nav>`;
  $('#side').classList.remove('open');
  $('#top').innerHTML = `<span class="co">${esc(org().company)}</span>${cloud ? '' : '<b class="demotag">DEMO: not saved to database</b>'}${accountsPendingBox()}${notifBox()}`;
  if (!(page === 'customers' && id === 'new')) after = null;
  if (!id || !['quotes', 'invoices', 'samples', 'production'].includes(page)) FOCUS = null;
  const preset = pending?.k === page && id === 'new' ? pending.r : null;
  pending = null;
  if (page === 'profile') profilePage();
  else if (page === 'home') home();
  else if (page === 'reminders') remindersPage();
  else if (page === 'approvals') { const o = id && db.quotes.find(x => x.id === id); if (o && sub === 'edit') return (canEditQuote(o) || canEditOrder(o)) ? docForm('quotes', o, null, true) : (location.hash = '#/approvals/' + o.id); approvalsPage(id) }
  else if (page === 'orderstatus') orderStatusPage(id);
  else if (page === 'production') { const o = id && db.quotes.find(x => x.id === id && prodVisible(x) && (!isExec() || x.owner === user.name)); if (o && sub === 'edit') return canEditOrder(o) ? docForm('quotes', o, null, true) : (location.hash = '#/production/' + o.id); o ? docSplit('quotes', o, true) : (['All', 'Approved'].includes(prodTab) || (prodTab = 'Approved'), productionPage()) }
  else if (page === 'dispatches' || page === 'completed') { prodTab = page === 'dispatches' ? 'Dispatched' : 'Completed'; const o = id && db.quotes.find(x => x.id === id && prodVisible(x) && (!isExec() || x.owner === user.name)); o ? docSplit('quotes', o, true) : productionPage() }
  else if (page === 'attendance') attendancePage();
  else if (page === 'issues') issuesPage();
  else if (page === 'reports') reports();
  else if (page === 'inventory') inventoryPage();
  else if (page === 'settings') form('settings', 'org');
  else if (id === 'new' && page === 'samples') location.replace('#/samples'); // samples come only from Zoho uploads
  // a new person needs a login, so only the Add employee box creates one
  else if (id === 'new' && page === 'users') { location.replace('#/users'); if (isAdminRole()) addEmployeeDialog() }
  else if (id === 'new' || sub === 'edit') form(page, id, preset);
  else if (page === 'items' && id) itemsPage(id);
  else if (id) view(page, id);
  else list(page);
}
refreshDemo();
if (!cloud) {
  refreshDemoV4(); refreshDemoV5(); refreshDemoV6(); refreshDemoV7(); refreshDemoV8();
  if (!db.demoQ2O) {
    // carry existing browser-demo production data over from removed salesorders onto quotes
    if ((db.salesorders || []).length) {
      db.salesorders.filter(o => o.prod && Object.keys(o.prod).length).forEach(o => {
        const q = db.quotes.find(x => x.customer === o.customer && (x.number === o.reference || x.number === o.fromQuote)) || db.quotes.find(x => x.customer === o.customer);
        if (q && !q.prod?.orderNo) {
          Object.assign(q, { status: o.status, prod: o.prod, ...(o.team ? { team: o.team } : {}), ...(o.delivery ? { delivery: o.delivery } : {}) });
          (db.issues || []).forEach(i => { if (i.soId === o.id) i.soId = q.id });
        }
      });
      delete db.salesorders;
    }
    if (!db.quotes.some(q => q.prod?.orderNo)) {
      delete db.demoV4; delete db.demoV5; delete db.demoV6;
      db.issues = [];
      refreshDemoV4(); refreshDemoV5(); refreshDemoV6();
    }
    db.demoQ2O = []; save();
  }
}
let last = '';
addEventListener('hashchange', () => { const p = location.hash.split('/')[1]; if (p !== last) { query = ''; openTabFlt = '' } last = p; route() });
syncReady = true; syncLeadStages(false); if (!cloud) localStorage.setItem(KEY, JSON.stringify(db));
snapshotNotifs(); notifReady = true;
route();

// clicking anywhere on a row opens that record (buttons and dropdowns keep their own job)
document.addEventListener('click', e => {
  if (e.target.closest('a, button, select, input, textarea, label, dialog') || String(getSelection())) return;
  e.target.closest('#main tr')?.querySelector('a[href^="#/"]')?.click();
});

// Back and Cancel return to the page you came from, not always the module's list
let moves = 0, trail = [location.hash];
addEventListener('hashchange', () => { moves++; if (trail.at(-1) !== location.hash) trail.push(location.hash) });
document.addEventListener('click', e => {
  const link = e.target.closest('#main a.btn');
  if (!link || !['Back','Cancel'].includes(link.textContent.trim())) return;
  e.preventDefault();
  // go to the latest earlier page that is not this one or an edit/new form of it
  const base = h => h.replace(/\/(edit|new)$/, ''), cur = base(location.hash);
  let steps = 0, k = trail.length - 1;
  const fromNew = /\/new$/.test(location.hash);
  while (--k >= 0) { steps++; if ((fromNew || base(trail[k]) !== cur) && !/\/(edit|new)$/.test(trail[k])) break }
  if (k < 0) { location.hash = link.getAttribute('href'); return }
  trail.length = k + 1; moves -= steps;
  history.go(-steps);
});

function navOpen() { try { return JSON.parse(localStorage.getItem('amicare-nav-open')) || [] } catch { return [] } }
document.addEventListener('click', e => {
  const sum = e.target.closest('#side .navsec > summary'); if (!sum) return;
  const d = sum.parentElement, rest = navOpen().filter(x => x !== d.dataset.sec);
  localStorage.setItem('amicare-nav-open', JSON.stringify(d.open ? rest : [...rest, d.dataset.sec])); // d.open is still the old state here
});
// narrow screens: the menu opens from the top-left lines button as a full-height drawer
document.addEventListener('click', e => {
  if ($('#side').classList.contains('open') && e.target.closest('#side nav') && !e.target.closest('#side nav a, #navclose')) return;
  const button = e.target.closest('#menu'), open = !!button && !$('#side').classList.contains('open');
  $('#side').classList.toggle('open', open);
  $('#menu')?.setAttribute('aria-expanded', open);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#side').classList.contains('open')) {
    $('#side').classList.remove('open');
    $('#menu')?.setAttribute('aria-expanded', 'false');
  }
});

// date boxes: type or pick as dd/mm/yyyy; the real date input stays hidden underneath and keeps yyyy-mm-dd
const dateBoxes = root => root.querySelectorAll?.('input[type=date]:not([data-dd])').forEach(real => {
  real.dataset.dd = 1;
  const wrap = document.createElement('span'), box = document.createElement('input'), pick = document.createElement('button');
  wrap.className = 'dwrap';
  Object.assign(box, { type: 'text', placeholder: 'dd/mm/yyyy', maxLength: 10, inputMode: 'numeric', autocomplete: 'off', className: 'dbox' });
  box.disabled = real.disabled; box.setAttribute('aria-label', real.getAttribute('aria-label') || real.name || 'Date');
  Object.assign(pick, { type: 'button', className: 'dpick', title: 'Pick a date' });
  pick.setAttribute('aria-label', 'Pick a date');
  pick.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/></svg>';
  real.before(wrap); wrap.append(real, box, pick);
  real.tabIndex = -1; real.classList.add('dreal');
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const show = () => { box.value = fmt(proto.get.call(real)) };
  Object.defineProperty(real, 'value', { get: () => proto.get.call(real), set: v => { proto.set.call(real, v); show() } });
  const tell = () => { real.dispatchEvent(new Event('input', { bubbles: true })); real.dispatchEvent(new Event('change', { bubbles: true })) };
  box.oninput = () => {
    const d = box.value.replace(/\D/g, '').slice(0, 8);
    box.value = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
    if (!d) { proto.set.call(real, ''); return tell() }
    if (d.length < 8) return;
    const iso = `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`, back = new Date(iso + 'T00:00');
    if (isNaN(back) || back.toLocaleDateString('en-CA') !== iso) return box.setCustomValidity('Enter a real date as dd/mm/yyyy');
    proto.set.call(real, iso); box.setCustomValidity(''); tell();
  };
  box.onblur = () => { if (box.value.length < 10) { box.setCustomValidity(''); show() } };
  box.required = real.required; real.required = false;
  pick.onclick = () => real.showPicker?.();
  box.onclick = () => { if (!box.disabled && !box.readOnly) try { real.showPicker() } catch {} };
  real.addEventListener('change', show);
  show();
});
new MutationObserver(m => m.forEach(x => x.addedNodes.forEach(n => { dateBoxes(n); timeBoxes(n) }))).observe(document.body, { childList: true, subtree: true });
function timeBoxes(root) {
  root.querySelectorAll?.('dialog input[type=time]:not([data-tm])').forEach(real => {
    if (real.closest('table')) return;
    real.dataset.tm = 1;
    if (!real.value && !real.closest('.payDlg')) real.value = defRemTime();
  });
}
dateBoxes(document.body);
timeBoxes(document.body);

// sales: alert 15 minutes before a planned call
const alerted = new Set();
function callAlerts() {
  if (!user || !can('reminders') || document.querySelector('dialog[open]')) return;
  const now = new Date();
  const due = allReminders().find(x => {
    if (x.date !== day(0) || !x.time || x.kind === 'invoices') return false;
    const rec = recOf(x.kind, x.recId);
    if (!rec || rec.owner !== user.name || alerted.has(x.id + x.date + x.time)) return false;
    const [h, m] = x.time.split(':'), mins = (+h * 60 + +m) - (now.getHours() * 60 + now.getMinutes());
    return mins >= 0 && mins <= 15;
  });
  if (!due) return;
  alerted.add(due.id + due.date + due.time);
  pushNotif({ id: `call-${due.id}-${due.date}-${due.time}`, sector: 'Call', title: 'Call reminder · ' + due.title, text: 'At ' + fmtTime(due.time) + (due.reason ? ' · ' + due.reason : ''), href: `#/${due.kind === 'invoices' ? 'invoices' : due.kind === 'samples' ? 'samples' : 'leads'}/${due.recId}`, roles: [], owner: user.name });
  const d = document.createElement('div');
  document.querySelector('.callToast')?.remove();
  d.className = 'toast card callToast'; d.setAttribute('role', 'status');
  d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:60;width:320px;max-width:calc(100vw - 32px);padding:12px 14px;box-shadow:0 8px 24px rgba(0,0,0,.18)';
  d.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><b>📞 Call reminder: ${esc(due.title)}</b><button type="button" data-close aria-label="Close" style="border:0;background:none;padding:0;cursor:pointer;line-height:1">✕</button></div>
    <p style="margin:6px 0">At ${esc(fmtTime(due.time))} · ${esc(due.reason)}</p>${due.phone ? `<p style="margin:6px 0">${phoneHtml(due.phone)}</p>` : ''}
    <div class="actions" style="margin:8px 0 0"><button type="button" class="primary" data-called>Already called</button><button type="button" data-close>OK</button></div>`;
  d.onclick = e => {
    if (e.target.closest('[data-called]')) { d.remove(); callDone(due.kind, due.recId, () => route()) }
    else if (e.target.closest('[data-close]')) d.remove();
  };
  document.body.append(d);
  setTimeout(() => d.remove(), 30000);
}
setInterval(callAlerts, 30000);

// messages shown inside the page (the browser's own pop-up is hidden in some viewers)
window.alert = msg => {
  document.querySelector('.msgBox')?.remove();
  const b = document.createElement('div'); b.className = 'msgBox'; b.setAttribute('role', 'alert');
  b.innerHTML = '<span></span><button type="button" aria-label="Close">OK</button>'; b.firstChild.textContent = String(msg);
  b.querySelector('button').onclick = () => b.remove();
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(b); setTimeout(() => b.remove(), 9000);
};

// ---------- quotes: payment column, step-by-step status, summary cards ----------
function quoteStage(r) {
  const ph = r.prod?.photos || {}, st = r.status || 'Draft';
  let step = { Draft: 'Draft', Sent: 'Quote sent', 'Sent for Approval': 'With Operations', 'With Accounts': 'With Accounts', 'On Hold': 'On hold', Rejected: 'Rejected', Declined: 'Declined', Accepted: 'Customer accepted', Dispatched: 'Dispatched', Delivered: 'Delivered', Closed: 'Delivered' }[st] || st;
  if (['Approved', 'Confirmed'].includes(st)) step = ph.lr?.length ? 'LR added' : ph.transport?.length ? 'At transport' : ph.bundle?.length ? 'Packed' : ph.ready?.length ? 'Qty ready' : 'Order approved';
  const n = { Draft: 1, 'Quote sent': 2, 'Customer accepted': 2, 'With Operations': 3, 'With Accounts': 3, 'On hold': 3, 'Order approved': 4, 'Qty ready': 5, Packed: 5, 'At transport': 5, 'LR added': 5, Dispatched: 6, Delivered: 7 }[step];
  const cls = /Rejected|Declined/.test(step) ? 'red' : step === 'Delivered' ? 'good' : 'mid';
  return `<span class="tag ${cls}">${esc(step)}</span>${n ? `<div class="qSteps" title="Step ${n} of 7">${[1,2,3,4,5,6,7].map(x => `<i class="${x <= n ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
}
function quotePay(r) {
  if (['Draft', 'Sent', 'Declined', 'Accepted', 'Rejected'].includes(r.status || 'Draft')) return '<span class="mute">—</span>';
  const p = livePay(r);
  if (p === 'Not paid' && r.status === 'With Accounts') return '<span class="tag wait">With Accounts</span>';
  return `<span class="payline">${payDot(p)} ${esc(p === 'Fully paid' ? 'Paid' : p)}</span>`;
}
var qPick;
function qGroups() { return {
  'Total quotes': [() => true, '#1c9a5b'],
  'Waiting for approval': [x => ['Sent for Approval', 'With Accounts', 'On Hold'].includes(x), '#d99100'],
  'Orders to dispatch': [x => ['Approved', 'Confirmed'].includes(x), '#7b4bd1'],
  Dispatched: [x => x === 'Dispatched', '#2f6fed'],
  Delivered: [x => ['Delivered', 'Closed'].includes(x), '#d64545']
} }
function quoteSummary(rows) {
  return Object.entries(qGroups()).map(([t, [ok, c]]) => { const l = rows.filter(r => ok(r.status || 'Draft')); return `<button type="button" class="qCard${(qPick || 'Total quotes') === t ? ' on' : ''}" style="--c:${c}" data-qpick="${t}"><span>${t}</span><b>${l.length}</b><small>${money(sum(l, r => totals(r).total))}</small></button>` }).join('');
}

// ---------- reminders: calendar view ----------
var remView = 'list', calMonth = day(0), calDay = '', calOpen = true;
function calendarHtml(items) {
  const [y, m] = calMonth.split('-').map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const key = d => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  let cells = '<div class="calCell off"></div>'.repeat(pad);
  for (let d = 1; d <= n; d++) {
    const list = items.filter(x => x.date === key(d));
    cells += `<button type="button" class="calCell${key(d) === day(0) ? ' today' : ''}${key(d) === calDay ? ' sel' : ''}" data-calday="${key(d)}"><b>${d}</b>${list.slice(0, 3).map(x => `<span title="${esc(x.cat + ': ' + x.title)}">${esc(x.title)}</span>`).join('')}${list.length > 3 ? `<em>+${list.length - 3} more</em>` : ''}${list.length ? `<i>${list.length}</i>` : ''}</button>`;
  }
  const picked = items.filter(x => x.date === calDay);
  const monthLabel = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const shortMonth = first.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  const calIc = '<svg class="calIc" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/></svg>';
  const pickedHtml = calDay ? `<div class="sq-grid">${picked.map(remCardHtml).join('') || '<div class="sq-empty">No reminders on this day.</div>'}</div>` : '';
  if (!calOpen && calDay) {
    return `<div class="card calBarWrap">
        <button type="button" class="sq-btn calNav" data-daymove="-1" aria-label="Previous day">‹ Prev</button>
        <button type="button" class="calMid" data-calfull>${calIc}<span class="calMidTxt"><b class="calMonFull">${esc(monthLabel)}</b><b class="calMonShort">${esc(shortMonth)}</b> · ${esc(fmt(calDay))} (${picked.length})</span><span class="calCaret">▾</span></button>
        <button type="button" class="sq-btn calNav" data-daymove="1" aria-label="Next day">Next ›</button>
      </div>${pickedHtml}`;
  }
  return `<div class="card cal"><div class="calHead"><button type="button" class="sq-btn" data-calmove="-1" aria-label="Previous month">‹</button><b>${esc(monthLabel)}</b><button type="button" class="sq-btn" data-calmove="1" aria-label="Next month">›</button></div>
    <div class="calGrid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x => `<div class="calDow">${x}</div>`).join('')}${cells}</div></div>${pickedHtml}`;
}
// ---------- overdue payments: Accounts asks Sales to call, Sales answers, Accounts checks ----------
function collectBtns(id) {
  return `<button type="button" class="sq-btn primary" data-collect="pay:${id}">Paid</button><button type="button" class="sq-btn" data-collect="post:${id}">Next followup</button><button type="button" class="sq-btn" data-collect="nopick:${id}">Not picked</button>`;
}
function collectPanel(i) {
  const c = i.collect, due = balance(i), acct = canAccountsSO(), salesSide = i.owner === user.name || isAdminRole();
  const overdue = i.status !== 'Draft' && due > 0 && i.due && day(0) > i.due;
  if (!c && !(overdue && (acct || salesSide))) return '';
  const ask = acct && due > 0 && (!c || c.status === 'done') ? `<button type="button" class="primary" data-collect="ask:${i.id}">Remind salesperson to call</button>` : '';
  if (!c) return `<div class="card colBox"><b>Payment overdue · ${money(due)}</b><div class="actions">${ask}${salesSide ? collectBtns(i.id) : ''}</div></div>`;
  const cl = c.claim;
  let body = '';
  if (c.status === 'open') body = `<div>Waiting for <b>${esc(who(i.owner))}</b> to call the customer · reminder on <b>${esc(fmt(c.on))}</b></div>${c.reason ? `<div class="mute">${esc(c.reason)}</div>` : ''}${salesSide ? `<div class="actions">${collectBtns(i.id)}</div>` : ''}`;
  else if (c.status === 'submitted' && cl) body = `<div><b>Payment sent by ${esc(who(cl.by))}</b> · waiting for Accounts</div>
    <div class="colGrid"><span>Amount</span><b>${money(cl.amount)}</b><span>Date</span><b>${esc(fmt(cl.date))}${cl.time ? ' ' + esc(fmtTime(cl.time)) : ''}</b><span>Mode</span><b>${esc(cl.mode)}</b><span>Reference</span><b>${esc(cl.reference || '—')}</b>${cl.notes ? `<span>Notes</span><b>${esc(cl.notes)}</b>` : ''}</div>
    <div class="colShots">${payShots(cl.shot).map(x => `<img src="${esc(x)}" data-full="1" alt="Payment screenshot">`).join('')}</div>
    ${acct ? `<div class="actions"><button type="button" class="primary" data-collect="ok:${i.id}">Accept payment</button><button type="button" data-collect="no:${i.id}">Reject</button></div>` : ''}`;
  else body = `<div>Payment accepted by Accounts.</div>${due > 0 ? `<div class="actions">${ask}</div>` : ''}`;
  return `<div class="card colBox"><b>Payment follow-up${due > 0 ? ' · ' + money(due) + ' due' : ''}</b>${body}${(c.log || []).length ? `<ul class="colLog">${c.log.slice().reverse().map(l => `<li><span class="mute">${esc(fmt(l.date))} · ${esc(who(l.by))}</span> ${esc(l.text)}</li>`).join('')}</ul>` : ''}</div>`;
}
function collectAct(what, id) {
  const i = db.invoices.find(x => x.id === id); if (!i) return;
  const acct = canAccountsSO(), salesSide = i.owner === user.name || isAdminRole();
  // the salesperson can answer a due invoice even before Accounts has asked
  if (['pay', 'post', 'nopick'].includes(what) && salesSide && i.status !== 'Draft' && balance(i) > 0 && (!i.collect || i.collect.status === 'done')) i.collect = { status: 'open', on: i.due || day(0), log: i.collect?.log || [] };
  const c = i.collect;
  const note = text => (i.collect.log ||= []).push({ by: user.name, date: day(0), text });
  const done = msg => { save(); route(); if (msg) alert(msg) };
  if (what === 'ask') {
    if (!acct) return;
    return popup('Remind ' + i.owner + ' to call · ' + i.number, [['note', 'Note for the salesperson (optional)', 'text', 0, '']], v => {
      i.collect = { status: 'open', on: day(0), reason: (v.note || '').trim(), log: c?.log || [] };
      note('Asked to call the customer' + (v.note ? ': ' + v.note : '')); done('Reminder sent to ' + i.owner + '.');
    });
  }
  if (!c) return;
  if (['pay', 'post', 'nopick'].includes(what) && !(salesSide && c.status === 'open')) return;
  if (what === 'nopick') { c.on = day(1); c.reason = 'Customer did not pick up, call again'; note('Customer did not pick up'); return done('Reminder set for tomorrow.') }
  if (what === 'post') return popup('Next followup · ' + i.number, [['date', 'Next followup date', 'date', 1, day(1)], ['time', 'Time', 'time', 0, i.remindTime || defRemTime()], ['reason', 'Reason', 'text', 1, '']], v => {
    if (v.date < day(0)) return alert('Pick today or a later date.');
    c.on = v.date; i.remindTime = v.time || ''; c.reason = v.reason.trim(); note('Next followup on ' + fmt(v.date) + (v.time ? ' ' + fmtTime(v.time) : '') + ': ' + v.reason); done();
  });
  if (what === 'pay') {
    const t = totals(i).total, due = balance(i), d = document.createElement('dialog'); d.className = 'readyDlg payDlg';
    d.innerHTML = `<form><b>Paid · ${esc(i.number)}</b><div class="mute" style="margin-bottom:6px">${esc(i.customer)} · ${money(due)} due. Attach the payment screenshot; it goes to Accounts to check.</div>
      ${payFieldsHtml({ amount: due, reqShot: true })}
      <div class="actions"><button class="primary">Send to Accounts</button><button type="button" data-x>Cancel</button></div></form>`;
    document.body.appendChild(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
    const pf = wirePayFields(d, { total: t, paid: t - due, shot: '' });
    d.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const f = e.target.elements, shot = pf.getShot(), amount = +f.amount.value || 0;
      if (!payShots(shot).length) return void (d.querySelector('.payShotWrap label').style.color = '#c62828', d.querySelector('[data-shotcnt]').textContent = 'Attach the payment screenshot first.');
      if (amount <= 0) return void (f.amount.setCustomValidity('Enter an amount above zero'), f.amount.reportValidity(), f.amount.setCustomValidity(''));
      c.status = 'submitted'; c.claim = { by: user.name, amount, shot, date: f.date.value, time: f.time.value, mode: f.mode.value, reference: f.reference.value.trim(), notes: f.notes.value.trim() };
      note('Sent payment of ' + money(amount) + ' to Accounts'); d.close(); done('Payment details sent to Accounts.');
    };
    return;
  }
  if (!acct || c.status !== 'submitted') return;
  if (what === 'ok') {
    const cl = c.claim;
    db.payments.push({ id: 'pay' + Date.now(), number: nextNo('payments'), date: cl.date, time: cl.time, invoice: i.number, customer: i.customer, mode: cl.mode, amount: cl.amount, reference: cl.reference, notes: cl.notes, shot: cl.shot });
    delete i.payStatus; note('Accepted payment of ' + money(cl.amount));
    delete c.claim; c.status = 'done'; return done('Payment recorded.');
  }
  if (what === 'no') return popup('Reject payment · ' + i.number, [['reason', 'Reason', 'text', 1, '']], v => {
    note('Rejected the payment: ' + v.reason); delete c.claim;
    Object.assign(c, { status: 'open', on: day(1), reason: 'Accounts rejected the payment: ' + v.reason.trim() });
    done('Sent back. ' + i.owner + ' gets a reminder tomorrow.');
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-collect]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  collectAct(...b.dataset.collect.split(':'));
}, true);

function doLogout() { if (cloud) return cloud.logout(); localStorage.removeItem('amicare-demo'); localStorage.removeItem(KEY + '-session'); location.hash = ''; location.reload() }
document.addEventListener('click', e => { if (e.target.closest('#logout')) doLogout() });

// ---------- active / inactive customers: no order, invoice or payment for 30 days ----------
var actPick = '';
function addDays(iso, n) { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
function custActivity(c) {
  const dates = [
    ...(db.quotes || []).filter(q => q.customer === c.name && q.prod?.orderNo).map(q => q.prod.approvedDate || q.date),
    ...(db.invoices || []).filter(i => i.customer === c.name && i.status !== 'Draft').map(i => i.date),
    ...(db.payments || []).filter(p => p.customer === c.name || (db.invoices || []).some(i => i.number === p.invoice && i.customer === c.name)).map(p => p.date)
  ].filter(d => d && d <= day(0)).sort();
  const last = dates.at(-1) || '', from = last || c.created || '';
  const since = from ? addDays(from, 30) : day(0);
  return { last, since, inactive: since <= day(0) };
}
function activityTabsInner() {
  const rows = mine('customers'), off = rows.filter(c => custActivity(c).inactive).length;
  return [['', 'All', rows.length], ['Active', 'Active', rows.length - off], ['Inactive', 'Inactive', off]].map(([v, l, n]) => `<button type="button" class="sq-tab ${actPick === v ? 'on' : ''}" data-act="${v}"><span>${l}</span><b>${n}</b></button>`).join('');
}
function activityTabs() { return `<div class="actTabs" id="actTabs">${activityTabsInner()}</div>` }

// ---------- quotation made in another CRM: Sales uploads it with the order details and payment, Operations verifies ----------
var ORDER_TYPES = ['New', 'Repeat', 'Old', 'Replacement'];
var ORDER_CATS = ['Sanitary Napkin', 'Others'];
var ORDER_SOURCES = ['ACP- IndiAMart', 'IM-Buylead', 'Justdial', 'EI- Buyleads', 'TI-BuyLeads', 'Old Data', 'ExportIndia', 'TradeIndia', 'Youtube', 'Instagram', 'Facebook', 'Whatsapp', 'Refferals', 'Emails', 'Meta Ads', 'Others'];
function readDataUrl(file) { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file) }) }
function canUploadQuote() { return /^Sales|Marketing/.test(user.role) || isAdminRole() }
function sameName(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase() }
function samplesSent(name) { return name ? (db.samples || []).filter(s => sameName(s.customer, name) && !['Draft', 'Rejected', 'Pending Approval'].includes(s.status || 'Draft')).length : 0 }
var pdfJsLib;
function loadPdfJs() {
  return pdfJsLib ||= new Promise((ok, no) => {
    const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
    const done = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; ok(window.pdfjsLib) };
    if (window.pdfjsLib) return done();
    const s = document.createElement('script'); s.src = base + 'pdf.min.js';
    s.onload = done; s.onerror = () => { pdfJsLib = null; s.remove(); no(new Error('PDF reader unavailable')) };
    document.head.append(s);
  });
}
// pages become pictures (so the quotation shows as it is) and the text fills the form
async function readQuotePdf(file) {
  const lib = await loadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = []; let items = [], width = 600;
  for (let n = 1; n <= Math.min(pdf.numPages, 4); n++) {
    const page = await pdf.getPage(n), vp = page.getViewport({ scale: 1 }), big = page.getViewport({ scale: 1000 / vp.width });
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(big.width), height: Math.round(big.height) }), g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: g, viewport: big }).promise;
    pages.push(cv.toDataURL('image/jpeg', 0.72));
    if (n === 1) width = vp.width;
    const tc = await page.getTextContent();
    items = items.concat(tc.items.filter(i => i.str.trim()).map(i => ({ s: i.str, w: i.width || 0, x: i.transform[4], y: (pdf.numPages - n) * 2000 + i.transform[5] })));
  }
  return { pages, data: parseQuoteItems(items, width) };
}
function textRows(items) {
  const rows = [];
  for (const it of items.slice().sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find(r => Math.abs(r.y - it.y) < 3);
    row ? row.items.push(it) : rows.push({ y: it.y, items: [it] });
  }
  return rows.map(r => ({ y: r.y, items: r.items.sort((a, b) => a.x - b.x), text: r.items.map(i => i.s).join(' ').replace(/\s+/g, ' ').trim() }));
}
function parseQuoteItems(items, width) {
  const rows = textRows(items), all = rows.map(r => r.text).join('\n'), out = {};
  out.extNo = (/\b(?:EST|QT|QUO|PI)\s*-\s*\d+/i.exec(all) || [''])[0].replace(/\s/g, '');
  const totalRow = rows.map(r => r.text).filter(t => /(^|\s)Total\b/i.test(t) && !/sub\s*total|in words/i.test(t) && /\d\.\d\d/.test(t)).pop();
  if (totalRow) out.total = +totalRow.match(/[\d,]+\.\d\d/g).pop().replace(/,/g, '');
  const head = rows.find(r => /^Bill To/i.test(r.text)), table = rows.find(r => /Item\s*&?\s*Description/i.test(r.text));
  if (head && table) {
    const subj = rows.find(r => /^Subject\b/i.test(r.text) && r.y < head.y && r.y > table.y), low = subj ? subj.y + 2 : table.y + 2;
    if (subj) out.subject = textRows(items.filter(i => i.y <= low && i.y > table.y + 2)).map(r => r.text).join(' ').replace(/^\s*Subject\s*:?\s*/i, '').trim();
    const left = textRows(items.filter(i => i.y < head.y - 2 && i.y > low && i.x < width / 2)).map(r => r.text);
    out.customer = left[0] || '';
    const ltxt = left.join(' ');
    const lab = /(?:mob(?:ile)?|ph(?:one)?|contact(?:\s*(?:no|number))?)\.?\s*(?:no\.?)?\s*[-:]?\s*(?:\+?91[-\s]?)?((?:\d[\s-]?){10})/i.exec(ltxt);
    out.phone = (lab ? lab[1].replace(/\D/g, '') : '') || (ltxt.match(/(?:\+?91[-\s]?)?([6-9]\d{9})/) || [])[1] || '';
    const tidy = a => a.filter(t => !/contact\s*no/i.test(t)).join(', ').replace(/\s+([.,])/g, '$1').replace(/[.,]\s*,/g, ',');
    out.billing = tidy(left.slice(1));
    // the Ship To block is the right-hand half
    const right = textRows(items.filter(i => i.y < head.y - 2 && i.y > low && i.x >= width / 2)).map(r => r.text);
    out.address = tidy(right) || out.billing;
  }
  if (table) {
    const end = rows.find(r => r.y < table.y && /sub\s*total|total in words/i.test(r.text));
    const col = items.find(i => /HSN/i.test(i.s))?.x || width * 0.55, qtyX = items.find(i => /^Qty/i.test(i.s.trim()))?.x || width * 0.7;
    const body = items.filter(i => i.y < table.y - 2 && (!end || i.y > end.y + 2)), list = [];
    for (const r of textRows(body)) {
      const no = r.items[0]?.x < width * 0.12 && /^\d{1,3}$/.test(r.items[0].s.trim());
      const name = r.items.filter(i => i.x < col - 5 && !(no && i === r.items[0])).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim();
      const qty = r.items.find(i => i.x > qtyX - 25 && i.x < qtyX + 30 && /^[\d,.]+/.test(i.s.trim()));
      const cols = { qty: 'Qty', rate: 'Rate', tax: '(?:I|C|S)?GST', amt: 'Amount' }, ends = {};
      for (const [k, pat] of Object.entries(cols)) { const h = items.find(i => new RegExp('^' + pat + '\\b', 'i').test(i.s.trim()) && Math.abs(i.y - table.y) < 3); if (h) ends[k] = h.x + h.w }
      const got = {};
      if (no) for (const i of r.items.filter(i => i.x > col - 5 && /^[\d,.]+\s*%?$/.test(i.s.trim()))) {
        const e = i.x + i.w, near = Object.entries(ends).sort((a, b) => Math.abs(a[1] - e) - Math.abs(b[1] - e))[0];
        if (near && Math.abs(near[1] - e) < 40) got[near[0]] = parseFloat(i.s.replace(/[,%]/g, ''));
      }
      if (no) list.push({ name, more: [], qty: qty ? parseFloat(qty.s.replace(/,/g, '')) : '', rate: got.rate ?? '', tax: got.tax ?? '', amount: got.amt ?? '' }); else if (list.length && name) list.at(-1).more.push(name);
    }
    out.items = list.filter(l => !/courier|freight|transport|shipping|delivery charge/i.test(l.name)).map(l => ({ name: l.name, qty: l.qty, rate: l.rate, tax: l.tax, amount: l.amount, desc: l.more.join(' ') }));
    out.description = list.map(l => l.name + (l.qty ? ' × ' + l.qty : '') + (l.more.length ? ' (' + l.more.join(' ') + ')' : '')).join('\n');
  }
  const ref = (/Reference\s*#?\s*:\s*([A-Za-z][A-Za-z -]*?)(?=\s+Sales|\s+Place|\n|$)/i.exec(all) || [])[1]?.toLowerCase().replace(/[^a-z]/g, '') || '';
  out.reference = (/Reference\s*#?\s*:\s*(.+?)(?=\s+Sales\s*person|\s+Place\s+Of|\n|$)/i.exec(all) || [])[1]?.trim() || '';
  out.source = [['indiamart', 'ACP- IndiAMart'], ['justd', 'Justdial'], ['youtube', 'Youtube'], ['insta', 'Instagram'], ['facebook', 'Facebook'], ['whatsapp', 'Whatsapp'], ['refer', 'Refferals'], ['reffer', 'Refferals'], ['mail', 'Emails'], ['meta', 'Meta Ads'], ['tradeindia', 'TradeIndia'], ['exportindia', 'ExportIndia'], ['olddata', 'Old Data']].find(([k]) => ref.includes(k))?.[1] || '';
  const dt = /Estimate\s*Date\s*:?\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/i.exec(all);
  if (dt) out.date = `${dt[3]}-${dt[2].padStart(2, '0')}-${dt[1].padStart(2, '0')}`;
  out.salesperson = (/Sales\s*person\s*:?\s*([A-Za-z][A-Za-z .]*?)\s*(?:-\s*\d|\n|$)/i.exec(all) || [])[1]?.trim() || '';
  out.supply = (/Place\s*Of\s*Supply\s*:?\s*([A-Za-z][A-Za-z ]*?)\s*(?:\(\d+\))?\s*(?:Sales|\n|$)/i.exec(all) || [])[1]?.trim() || '';
  out.remarks = /\(?\bTO\s*PAY\b\)?/i.test(all) ? 'TOPAY: transport to be paid by the buyer' : '';
  return out;
}
function orderDetailRows(r) {
  const x = r.ext || {}, oi = r.prod?.orderInfo || {}, total = totals(r).total, adv = +oi.amount || 0;
  return [['Date', fmt(r.date)], ['Done by', x.doneBy || r.owner], ['Customer name', x.quoteName || r.customer], ['Phone number', x.phone], ['Order type', x.type], ['Product category', (x.cats || []).join(', ')], ['Description', x.description], ['Committed dispatch date', x.dispatchBy ? fmt(x.dispatchBy) : ''], ['Delivery method', r.delivery], ['Order source', (x.sources || []).join(', ')], ['Estimate number', r.extNo], ['Total payment', money(total)], ['Advance payment', money(adv)], ['Balance', money(Math.max(0, round(total - adv)))], ['No. of samples sent', String(samplesSent(r.customer))], ['Remarks (transport)', x.remarks], ['Subject', r.subject], ...(r.sampleType ? [['Sample type', r.sampleType]] : []), ['Billing address', r.billAddress], ['Delivery (shipping) address', r.address], ['Place of supply', x.supply]];
}
function uploadedSheet(r) {
  const pages = r.extPages?.length ? r.extPages : String(r.extFile || '').startsWith('data:image') ? [r.extFile] : [];
  // the quotation is what matters; what Sales filled in is one click away (shown if there is no quotation picture)
  return `<div class="upSheet">
    ${pages.map(p => `<img src="${esc(p)}" alt="Quotation page" data-full="1">`).join('')}
    ${r.extFile ? `<p><a class="btn" href="${esc(r.extFile)}" download="${esc(r.extFileName || 'quotation')}">↓ Download quotation file</a></p>` : ''}
    <details class="upMore"${pages.length ? '' : ' open'}><summary>Order details</summary>
    <table class="upTable">${orderDetailRows(r).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v || '—')}</td></tr>`).join('')}</table></details></div>`;
}
// drafts and rejected uploads stay editable; once sent they are locked
function editableUploads() { return (db.quotes || []).filter(q => q.uploaded && ['Draft', 'Rejected'].includes(q.status) && (q.owner === user.name || isAdminRole())) }
// sample forms saved and not sent yet, listed above the samples
function sampleDraftsHtml() {
  const list = canUploadQuote() ? (db.samples || []).filter(q => q.uploaded && q.status === 'Draft' && (q.owner === user.name || isAdminRole())).reverse() : [];
  return list.length ? `<div class="card upDrafts"><b>Not sent yet (${list.length})</b>${list.map(q => `<div class="upRow"><span><b>${esc(q.customer || 'No customer')}</b> <span class="mute">${esc(q.extNo || q.number)} · ${money(totals(q).total)}</span> <span class="tag mid">Draft</span></span><button type="button" class="btn" data-ups="${q.id}">✎ Edit and send</button></div>`).join('')}</div>` : '';
}
function uploadDraftsHtml() {
  const list = canUploadQuote() ? editableUploads().slice().reverse() : [];
  return list.length ? `<div class="card upDrafts"><b>Not sent yet (${list.length})</b>${list.map(q => `<div class="upRow"><span><b>${esc(q.customer || 'No customer')}</b> <span class="mute">${esc(q.extNo || q.number)} · ${money(totals(q).total)}</span> <span class="tag ${q.status === 'Rejected' ? 'red' : 'mid'}">${esc(q.status)}</span>${q.status === 'Rejected' && q.prod?.rejected?.reason ? ` <span class="mute">${esc(q.prod.rejected.reason)}</span>` : ''}</span><button type="button" class="btn" data-upq="${q.id}">✎ Edit and send</button></div>`).join('')}</div>` : '';
}
// the upload button on a lead or customer: the form opens with their details
const upBtn = r => canUploadQuote() ? `<button type="button" class="btn primary" data-upq="" data-upname="${esc(r.name)}" data-upphone="${esc(r.phone || r.mobile || r.work || '')}" data-upowner="${esc(r.owner || '')}">↑ Upload Order</button>` : '';
function uploadQuoteDialog(id, pre, smp) {
  const old = id ? (smp ? (db.samples || []).find(q => q.id === id && q.uploaded && ['Draft', 'Rejected'].includes(q.status)) : editableUploads().find(q => q.id === id) || (db.quotes || []).find(q => q.id === id && canEditSalesOrder(q))) : null;
  // correcting a sales order: its number, approval, dispatch and payments stay as they are
  const soEdit = !smp && canEditSalesOrder(old);
  const DKEY = (smp ? 'amicare-sample-draft-' : 'amicare-upload-draft-') + user.name, DFIELDS = [...(smp ? ['stype'] : []), 'lead', 'customer', 'phone', 'altPhone', 'subject', 'billing', 'address', 'extNo', 'total', 'odate', 'dispatchBy', 'type', 'source', 'doneBy', 'supply', 'delivery', 'remarks', 'amount', 'date', 'time', 'mode', 'notes'];
  if (id && !old) return alert('This order has already been sent and cannot be edited.');
  const x = old?.ext || {}, oi = old?.prod?.orderInfo || {}, owner = old?.owner || pre?.owner || user.name;
  const custs = mine('customers').slice().sort((a, b) => a.name.localeCompare(b.name));
  const checks = (name, list, on) => `<div class="upChecks">${list.map(v => `<label class="payopt"><input type="checkbox" name="${name}" value="${esc(v)}" ${(on || []).includes(v) ? 'checked' : ''}>${esc(v)}</label>`).join('')}</div>`;
  const d = document.createElement('dialog'); d.className = 'readyDlg upDlg';
  const sec = (title, body, hint = '') => `<section class="upSec"><h3>${title}${hint ? `<small>${hint}</small>` : ''}</h3><div class="upGrid">${body}</div></section>`;
  d.innerHTML = `<form method="dialog" novalidate>
    <header class="upHead"><b>${old ? (smp ? 'Edit sample ' : 'Edit order ') + esc(old.number) : smp ? 'Sample form' : 'Order form'}</b><button type="button" class="upClose" id="upx" aria-label="Close">✕</button></header>
    <div class="upBody">
    <label class="upDrop"><input type="file" name="doc" accept="image/*,.pdf" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/></svg>
      <b data-upname>${old?.extFileName ? esc(old.extFileName) : 'Drop the quotation PDF here'}</b>
      <span data-upstat>${old?.extFileName ? 'Click to replace the file' : 'or click to choose it (optional). The details below fill in by themselves.'}</span></label>
    <div class="upThumbs" data-upthumbs></div>
    ${sec('Lead', `
      <label class="wide">Lead<input name="lead" list="upLeads" autocomplete="off" placeholder="Search by name or phone"><datalist id="upLeads"><option value="+ New lead">${mine('leads').map(l => `<option value="${esc(leadLabel(l))}">`).join('')}</datalist></label>
      <div class="wide upLead" data-leadinfo></div>`, 'Everything uploaded here is filed under this lead')}
    ${sec('Customer', `
      <label>Customer name *<input name="customer" list="upCusts" value="${esc(old?.customer || '')}" required autocomplete="off" placeholder="Type or pick a customer"><datalist id="upCusts">${custs.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist></label>
      <label>Phone number *<input name="phone" type="tel" value="${esc(x.phone || '')}" required></label>
      <label>Additional phone number<input name="altPhone" type="tel" value="${esc(x.altPhone || '')}"></label>
      <label class="wide">Billing address *<textarea name="billing" rows="2" required placeholder="Bill To on the quotation">${esc(old?.billAddress || '')}</textarea></label>
      <label class="wide">Delivery (shipping) address *<textarea name="address" rows="2" required placeholder="Ship To on the quotation">${esc(old?.address || '')}</textarea></label>
      <label class="wide">Subject<input name="subject" value="${esc(old?.subject || '')}" placeholder="Subject line on the quotation"></label>`)}
    ${sec('PAN card / GST certificate', ['pan', 'gst'].map(k => `<div class="kycBox"><label>${KYC[k]}<input type="file" name="${k}File" accept="image/*,.pdf"></label><div data-kyc="${k}"></div></div>`).join(''), 'At least one is required. Photo or PDF')}
    ${sec(smp ? 'Sample' : 'Order', `
      ${smp ? `<label>Sample type *<select name="stype" required><option value="">Choose</option>${['Paid', 'Free'].map(v => `<option ${old?.sampleType === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
      <label>Estimate number *<input name="extNo" value="${esc(old?.extNo || '')}" required></label>
      <label>Total payment (₹) *<input name="total" type="number" min="${smp ? 0 : 1}" step="any" value="${esc(old?.extAmount || '')}" required></label>
      <label>Date *<input type="date" name="odate" value="${esc(old?.date || day(0))}" required></label>
      <label>Committed dispatch date *<input type="date" name="dispatchBy" value="${esc(x.dispatchBy || '')}" required></label>
      ${smp ? '' : `<label>Order type *<select name="type" required><option value="">Choose</option>${ORDER_TYPES.map(v => `<option ${x.type === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`}
      <label>Order source (reference) *<input name="source" list="upSources" required value="${esc((x.sources || []).join(', '))}"><datalist id="upSources">${ORDER_SOURCES.map(v => `<option value="${v}">`).join('')}</datalist></label>
      <label>Place of supply<input name="supply" value="${esc(x.supply || '')}" placeholder="e.g. Tamil Nadu"></label>
      <label>Done by *<input name="doneBy" required value="${esc(x.doneBy || owner)}"></label>
      <label>Delivery method *<select name="delivery" required><option value="">Choose</option>${deliveryList().map(v => `<option ${old?.delivery === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <fieldset class="wide"><legend>Product category *</legend>${checks('cats', ORDER_CATS, old ? x.cats : ['Sanitary Napkin'])}</fieldset>
      <div class="wide upItems"><b>Items *</b><datalist id="upItemList">${db.items.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist><div data-upitems></div><button type="button" data-additem>+ Add item</button></div>
      <label class="wide">Remarks (transport)<textarea name="remarks" rows="2" placeholder="Typed by sales">${esc(x.remarks || '')}</textarea></label>
      <label>No. of samples sent<input name="samples" value="${samplesSent(old?.customer)}" readonly></label>`)}
    ${sec('Advance payment', `<div class="upPay wide">${payFieldsHtml({ amount: oi.amount ?? 0, date: oi.date || '', time: oi.time || '', mode: oi.mode || '', reference: oi.reference || '', notes: oi.note || '', shot: old?.payShot || '' })}</div>`, 'Attach the screenshot and it fills in')}
    </div>
    <footer class="upFoot"><button type="button" id="upDraft">Save draft</button><button class="primary" value="send">Send for Approval</button></footer></form>`;
  document.body.appendChild(d); d.showModal();
  const form = d.querySelector('form'), f = form.elements, stat = d.querySelector('[data-upstat]'), drop = d.querySelector('.upDrop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over') };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) { f.doc.files = e.dataTransfer.files; f.doc.onchange() } };
  form.addEventListener('input', e => e.target.closest('label, fieldset')?.classList.remove('filled'));
  const st = { total: +old?.extAmount || 0, paid: 0, shot: old?.payShot || '', parts: oi.parts };
  const pay = wirePayFields(d, st);
  const amtLabel = f.amount.parentElement.firstChild; amtLabel.textContent = smp ? 'Advance payment (₹)' : 'Advance payment (₹) *';
  let pages = old?.extPages || [], extFile = old?.extFile || '', extFileName = old?.extFileName || '', reading = false;
  // the fields show what the quotation says; the upload is still filed under the chosen lead
  const byName = () => db.customers.find(c => sameName(c.name, lead?.name || f.customer.value));
  let pdfPhone = '';
  const tel = v => String(v || '').replace(/\D/g, '').slice(-10);
  const numWarn = document.createElement('small'); numWarn.className = 'bad numWarn'; numWarn.setAttribute('role', 'alert');
  f.phone.closest('label').append(numWarn);
  const checkNumber = () => {
    const c = byName(), saved = lead?.phone || c?.phone || c?.mobile || '', now = f.phone.value;
    numWarn.textContent = tel(saved) && tel(now) && tel(saved) !== tel(now) ? `⚠ Customer number is different: ${lead ? 'the lead' : 'the saved customer'} has ${saved}.` : '';
  };
  f.phone.addEventListener('input', checkNumber);
  // PAN / GST: what this customer already gave is filled in; a file picked here replaces it
  const kyc = { ...old?.kyc }, mineKyc = new Set(Object.keys(kyc));
  const kycShow = () => ['pan', 'gst'].forEach(k => { d.querySelector(`[data-kyc=${k}]`).innerHTML = kyc[k] ? `<div class="kycItem">${kyc[k].startsWith('data:application') ? `<span class="kycPdf">PDF</span>` : `<img class="kycImg" src="${esc(kyc[k])}" alt="${KYC[k]}">`}<div class="kycBtns"><button type="button" data-kycsee="${k}">Preview</button><button type="button" data-kycdel="${k}">Remove</button></div></div>` + (mineKyc.has(k) ? '' : '<div class="mute">Already on file for this customer</div>') : '' });
  const kycFill = () => { const c = byName(), had = { pan: c?.panCard?.src, gst: c?.gstCert?.src }; for (const k in had) if (!mineKyc.has(k)) { had[k] ? kyc[k] = had[k] : delete kyc[k] } kycShow() };
  d.addEventListener('click', e => {
    const see = e.target.closest('[data-kycsee]'), del = e.target.closest('[data-kycdel]');
    if (see) kycOpen(kyc[see.dataset.kycsee], KYC[see.dataset.kycsee]);
    else if (e.target.matches('.kycImg')) kycOpen(e.target.src, e.target.alt);
    else if (del) { const k = del.dataset.kycdel; delete kyc[k]; mineKyc.add(k); f[k + 'File'].value = ''; kycShow() }
  });
  ['pan', 'gst'].forEach(k => { const input = f[k + 'File']; input.onchange = async () => {
    const file = input.files[0]; if (!file) return;
    const isImg = file.type.startsWith('image/');
    if (!isImg && file.size > 1500000) { input.value = ''; return alert('The file is larger than 1.5 MB. Upload a smaller one or a photo.') }
    reading = true; kyc[k] = isImg ? await shrink(file) : await readDataUrl(file); reading = false; mineKyc.add(k); input.closest('.upBad')?.classList.remove('upBad'); d.querySelector('[data-kyc=pan]').closest('section').classList.remove('upBad'); kycShow();
  } });
  const onCustomer = () => {
    const c = byName(); f.samples.value = samplesSent(f.customer.value.trim()); kycFill();
    if (c) { f.phone.value ||= c.phone || c.mobile || ''; f.altPhone.value ||= c.work || ''; f.address.value ||= c.address || Object.values(c.shipping || {}).filter(Boolean).join(', ') }
  };
  f.customer.onchange = onCustomer;
  // the chosen lead owns the upload: its name is used, whatever the PDF calls the company
  let lead = null, pdfName = '';
  // a plain upload (not opened from a lead) has no Lead box; the same name or phone still matches
  const fromLead = !!(pre?.name || old);
  d.querySelector('[data-leadinfo]').closest('section').hidden = !fromLead;
  const info = d.querySelector('[data-leadinfo]');
  const useLead = () => {
    lead = mine('leads').find(l => leadLabel(l) === f.lead.value) || null;
    f.customer.readOnly = !!lead;
    if (!lead) { info.innerHTML = f.lead.value === '+ New lead' ? '<span class="mute">A new lead will be made from the customer details below.</span>' : ''; return }
    f.customer.value = lead.name; f.phone.value = pdfPhone || lead.phone || f.phone.value; if (pdfName) f.customer.value = pdfName; if (lead.source) f.source.value ||= lead.source; onCustomer(); checkNumber();
    const n = [...db.quotes, ...db.samples].filter(x => x.uploaded && sameName(x.customer, lead.name)).length;
    info.innerHTML = [['Lead', lead.name], ['Phone', lead.phone], ['Source', lead.source], ['Stage', lead.stage], ['Salesperson', lead.owner], ['Uploads so far', n]].map(([k, v]) => `<div><span>${k}</span><b>${esc(v || v === 0 ? v : '—')}</b></div>`).join('');
  };
  const findLead = (name, phone) => { const n = knownName(name, phone); return mine('leads').find(l => sameName(l.name, n) || (l.billNames || []).some(b => sameName(b, name))) };
  const pickLead = l => { if (l && fromLead) { f.lead.value = leadLabel(l); useLead() } };
  f.lead.oninput = f.lead.onchange = useLead;
  if (pre?.name) { f.customer.value = pre.name; f.phone.value = pre.phone || ''; onCustomer(); pickLead(findLead(pre.name, pre.phone)) }
  if (old) { pickLead(db.leads.find(l => l.id === old.leadId) || findLead(old.customer, old.ext?.phone)); f.customer.value = old.ext?.quoteName || old.customer; f.phone.value = old.ext?.phone || f.phone.value }
  checkNumber();
  kycFill();
  f.total.oninput = () => { st.total = +f.total.value || 0; pay.syncAfter() };
  f.doc.onchange = async () => {
    const file = f.doc.files[0]; if (!file) return;
    const isImg = file.type.startsWith('image/');
    if (!isImg && file.size > 1500000) { f.doc.value = ''; return alert('The PDF is larger than 1.5 MB. Upload a smaller file or a photo of the quotation.') }
    reading = true; stat.textContent = 'Reading the quotation…'; d.querySelector('[data-upname]').textContent = file.name; d.querySelectorAll('.filled').forEach(el => el.classList.remove('filled'));
    pages = []; extFileName = file.name;
    extFile = isImg ? await shrink(file) : await readDataUrl(file);
    if (isImg) pages = [extFile];
    thumbs();
    if (isImg) stat.textContent = 'Photo attached. Fill in the details below.';
    else try {
      const r = await readQuotePdf(file), q = r.data; pages = r.pages; thumbs();
      const put = (name, v) => { if (v) { f[name].value = v; f[name].closest('label').classList.add('filled') } };
      put('customer', q.customer); put('phone', q.phone); put('subject', q.subject); put('billing', q.billing); put('address', q.address); put('extNo', q.extNo); put('total', q.total); put('odate', q.date); put('doneBy', q.salesperson); put('supply', q.supply); put('source', q.source || q.reference);
      if (q.items?.length) setItems(q.items);
      if (/sanitary|napkin|pad/i.test((q.items || []).map(i => i.name + ' ' + i.desc).join(' '))) d.querySelector('input[name=cats][value="Sanitary Napkin"]').checked = true;
      st.total = +f.total.value || 0; pay.syncAfter(); onCustomer(); pdfName = q.customer || ''; pdfPhone = q.phone || '';
      if (lead) useLead(); else pickLead(findLead(q.customer, q.phone));
      checkNumber();
      stat.textContent = q.total || q.customer ? 'Filled from the PDF (highlighted). Check them, then add the dispatch date and payment.' : 'PDF attached, but its text could not be read. Fill in the details.';
    } catch { stat.textContent = 'PDF attached. It could not be read here, so fill in the details.' }
    reading = false;
  };
  const itemsEl = d.querySelector('[data-upitems]');
  const addItem = (it = {}) => {
    const row = document.createElement('div'); row.className = 'upItem';
    row.innerHTML = `<label class="upF" data-f="name"><span>Item</span><input data-i="name" list="upItemList" autocomplete="off" aria-label="Item" placeholder="Type or pick an item" value="${esc(it.name || '')}"></label><label class="upF" data-f="qty"><span>Qty</span><input data-i="qty" aria-label="Quantity" placeholder="Qty" type="number" min="0" step="any" value="${esc(it.qty ?? '')}"></label><label class="upF" data-f="rate"><span>Rate (₹)</span><input data-i="rate" aria-label="Rate" placeholder="Rate" type="number" min="0" step="any" value="${esc(it.rate ?? '')}"></label><label class="upF" data-f="tax"><span>IGST %</span><input data-i="tax" aria-label="IGST %" placeholder="IGST %" type="number" min="0" step="any" value="${esc(it.tax ?? '')}"></label><label class="upF" data-f="amount"><span>Amount (₹)</span><input data-i="amount" aria-label="Amount" placeholder="Amount" type="number" min="0" step="any" value="${esc(it.amount ?? '')}"></label><label class="upF" data-f="desc"><span>Description</span><textarea data-i="desc" rows="2" aria-label="Description" placeholder="Size, type, colour, packing">${esc(it.desc || '')}</textarea></label><button type="button" aria-label="Remove item">✕</button>`;
    const g = k => row.querySelector('[data-i=' + k + ']'), am = g('amount');
    g('name').onchange = () => { const c = db.items.find(x => sameName(x.name, g('name').value)); if (!c) return; g('desc').value ||= c.description || ''; g('rate').value ||= c.rate || ''; calc() };
    am.oninput = () => { am.dataset.hand = '1' };
    const calc = () => { if (am.dataset.hand && am.value !== '') return; const v = round((+g('qty').value || 0) * (+g('rate').value || 0) * (1 + (+g('tax').value || 0) / 100)); am.value = v || '' };
    ['qty', 'rate', 'tax'].forEach(k => g(k).addEventListener('input', calc));
    if (it.amount !== undefined && it.amount !== '') am.dataset.hand = '1';
    row.querySelector('button').onclick = () => { row.remove(); if (!itemsEl.children.length) addItem() };
    itemsEl.append(row);
  };
  const setItems = list => { itemsEl.innerHTML = ''; (list?.length ? list : [{}]).forEach(addItem) };
  setItems(x.items || (x.description ? [{ name: x.description }] : []));
  d.querySelector('[data-additem]').onclick = () => addItem();
  const getItems = () => [...itemsEl.children].map(row => Object.fromEntries([...row.querySelectorAll('input')].map(i => [i.dataset.i, i.value.trim()]))).filter(it => it.name);
  const thumbs = () => { d.querySelector('[data-upthumbs]').innerHTML = pages.map((p, i) => `<img src="${esc(p)}" alt="Quotation page ${i + 1}" data-full="1" title="Click to open">`).join('') };
  thumbs();
  const picked = name => [...d.querySelectorAll(`input[name=${name}]:checked`)].map(i => i.value);
  const msgEl = document.createElement('span'); msgEl.className = 'upMsg'; msgEl.setAttribute('role', 'alert');
  d.querySelector('.upFoot').prepend(msgEl);
  const unsure = () => { msgEl.textContent = '' };
  form.addEventListener('input', e => { e.target.closest('.upBad')?.classList.remove('upBad'); unsure() });
  // every missing detail at once, marked in red
  const checkForm = () => {
    d.querySelectorAll('.upBad').forEach(el => el.classList.remove('upBad'));
    const missing = [], bad = (label, el) => { missing.push(label); el?.classList.add('upBad') };
    if (f.lead.value && !lead && f.lead.value !== '+ New lead') bad('Lead (pick one from the list)', f.lead.closest('label'));
    [['customer', 'Customer name'], ['phone', 'Phone number'], ['billing', 'Billing address'], ['doneBy', 'Done by'], ['address', 'Delivery (shipping) address'], ['extNo', 'Estimate number'], ['total', 'Total payment'], ['odate', 'Date'], ['dispatchBy', 'Committed dispatch date'], ['type', 'Order type'], ['source', 'Reference'], ['delivery', 'Delivery method']]
      .forEach(([n, label]) => { if (f[n] && !String(f[n].value).trim()) bad(label, f[n].closest('label')) });
    if (!kyc.pan && !kyc.gst) bad('PAN card or GST certificate', d.querySelector('[data-kyc=pan]').closest('section'));
    if (!picked('cats').length) bad('Product category', d.querySelector('input[name=cats]').closest('fieldset'));
    if (!getItems().length || getItems().some(it => !(+it.qty > 0))) bad('Item with quantity', d.querySelector('.upItems'));
    if (smp) {
      if (!f.stype.value) bad('Sample type', f.stype.closest('label'));
            if (f.stype.value === 'Paid' && +f.amount.value > 0 && !d.querySelector('.payShotPrev img')) bad('Payment screenshot', f.shot.closest('label'));
    }
    if (!smp && f.amount.value === '') bad('Advance payment (0 if none)', f.amount.closest('label'));
    if (!missing.length) return true;
    unsure(); msgEl.className = 'upMsg bad'; msgEl.textContent = 'Please fill: ' + missing.join(', ');
    d.querySelector('.upBad')?.scrollIntoView({ block: 'center' });
    return false;
  };
  const askSend = () => {
    const a = document.createElement('dialog'); a.className = 'readyDlg sureDlg';
    // nothing received yet (a free sample has nothing to receive): say so before it goes
    const unpaid = !(+f.amount.value > 0) && !(smp && f.stype.value === 'Free');
    a.innerHTML = `<b>${unpaid ? 'Payment is not done' : 'Are you sure?'}</b><p>${unpaid ? 'No payment has been received. Do you want to send this for approval?<br><br>' : ''}Send ${esc(f.extNo.value.trim())} for ${esc(f.customer.value.trim())}, ${money(+f.total.value || 0)}, for approval. You cannot edit it after sending.</p>
      <div class="actions"><button type="button" class="primary" data-yes>Yes, send</button><button type="button" data-no>No, go back</button></div>`;
    document.body.append(a); a.showModal(); a.onclose = () => a.remove();
    a.querySelector('[data-no]').onclick = () => a.close();
    a.querySelector('[data-yes]').onclick = () => { a.close(); submit(true, true) };
  };
  const saveOrder = () => {
    const missing = [];
    if (!f.extNo.value.trim()) missing.push('Estimate number');
    if (!(+f.total.value > 0)) missing.push('Total payment');
    if (!getItems().length || getItems().some(it => !(+it.qty > 0))) missing.push('Item with quantity');
    if (missing.length) { msgEl.className = 'upMsg bad'; msgEl.textContent = 'Please fill: ' + missing.join(', '); return }
    const items = getItems(), was = { ...old };
    Object.assign(old, {
      subject: f.subject.value.trim(), billAddress: f.billing.value.trim(), address: f.address.value.trim(), extNo: f.extNo.value.trim(), reference: f.extNo.value.trim(), delivery: f.delivery.value, extAmount: +f.total.value, extFile, extFileName, extPages: pages,
      lines: items.map(it => ({ item: it.name, desc: it.desc, qty: +it.qty || 0, rate: 0, tax: 0, prate: +it.rate || 0, ptax: +it.tax || 0, pamt: +it.amount || 0 })),
      ext: { ...old.ext, supply: f.supply.value.trim(), doneBy: f.doneBy.value.trim(), phone: f.phone.value.trim(), altPhone: f.altPhone.value.trim(), type: f.type?.value || '', cats: picked('cats'), items, description: items.map(it => it.name + ' × ' + it.qty + (it.desc ? ' (' + it.desc + ')' : '')).join('\n'), dispatchBy: f.dispatchBy.value, sources: f.source?.value.trim() ? [f.source.value.trim()] : old.ext?.sources || [], remarks: f.remarks.value.trim() }
    });
    try { save() } catch { Object.assign(old, was); return alert('Not enough browser storage for this file. Upload a smaller one.') }
    d.close(); d.remove(); route(); alert('Order ' + old.prod.orderNo + ' saved.');
  };
  const submit = (send, sure) => {
    if (reading) return alert('Still reading the quotation, one moment.');
    if (soEdit) return saveOrder();
    const shots = [...d.querySelectorAll('.payShotPrev img')].map(i => i.getAttribute('src')), adv = +f.amount.value || 0, total = +f.total.value || 0, name = lead ? lead.name : knownName(f.customer.value, f.phone.value);
    if (send) {
      if (!checkForm()) return;
      // our own pop-up: some browsers hide the built-in one
      if (!sure) return askSend();
    } else if (!name) return alert('Enter the customer name to save a draft.');
    const rec = {
      id: old?.id || (smp ? 's' : 'q') + Date.now(), number: old?.number || nextNo(smp ? 'samples' : 'quotes'), customer: name, owner: lead?.owner || owner, leadId: lead?.id || '', date: f.odate.value || day(0), status: send ? 'Sent for Approval' : 'Draft', uploaded: true,
      subject: f.subject.value.trim(), billAddress: f.billing.value.split(/,?\s*Subject\s*:/i)[0].trim(), address: f.address.value.split(/,?\s*Subject\s*:/i)[0].trim(), extNo: f.extNo.value.trim(), reference: f.extNo.value.trim(), delivery: f.delivery.value, extAmount: total, extFile, extFileName, extPages: pages, lines: getItems().map(it => ({ item: it.name, desc: it.desc, qty: +it.qty || 0, rate: 0, tax: 0, prate: +it.rate || 0, ptax: +it.tax || 0, pamt: +it.amount || 0 })), payShot: packShots(shots),
      ext: { quoteName: f.customer.value.trim(), supply: f.supply.value.trim(), doneBy: f.doneBy.value.trim(), phone: f.phone.value.trim(), altPhone: f.altPhone.value.trim(), type: f.type?.value || '', cats: picked('cats'), items: getItems(), description: getItems().map(it => it.name + ' × ' + (it.qty || '?') + (+it.rate ? ' @ ₹' + it.rate : '') + (+it.tax ? ' + ' + it.tax + '% IGST' : '') + (+it.amount ? ' = ₹' + it.amount : '') + (it.desc ? ' (' + it.desc + ')' : '')).join('\n'), dispatchBy: f.dispatchBy.value, sources: f.source.value.trim() ? [f.source.value.trim()] : [], remarks: f.remarks.value.trim() },
      prod: { ...(send ? { sentBy: user.name, sentDate: day(0) } : {}), orderInfo: { pay: adv <= 0 ? 'Not paid' : adv > total ? 'Overpaid' : adv === total ? 'Fully paid' : 'Partially paid', amount: adv, date: f.date.value, time: f.time.value, mode: f.mode.value, reference: f.reference.value.trim(), note: f.notes.value.trim(), noteBy: user.name, parts: pay.getParts() } }
    };
    const key = smp ? 'samples' : 'quotes';
    let made = null;
    if (send && !lead && fromLead && f.lead.value === '+ New lead') {
      made = mine('leads').find(l => sameName(l.name, name));
      if (!made) db.leads.push(made = { id: 'l' + Date.now(), name, phone: f.phone.value.trim(), source: f.source.value.trim(), stage: 'New', followup: '', owner, notes: '', history: [] });
      rec.leadId = made.id;
    }
    // remember the company name on the PDF, so the next upload finds the same lead
    if (lead && pdfName && !sameName(pdfName, lead.name) && !(lead.billNames || []).includes(pdfName)) (lead.billNames ||= []).push(pdfName);
    if (smp) {
      const free = f.stype.value === 'Free';
      Object.assign(rec, { sampleType: f.stype.value, status: !send ? 'Draft' : free ? 'With Sample Head' : 'Pending Approval', deliveryStatus: 'Not Dispatched', shipment: '', notes: rec.ext.remarks });
      if (free) { rec.prod.orderInfo = { pay: 'Free sample' }; rec.payShot = '' }
    }
    const before = db[key].slice(), addCust = send && !byName();
    if (addCust) db.customers.push({ id: 'c' + Date.now(), created: day(0), name, phone: rec.ext.phone, mobile: rec.ext.phone, owner, type: 'Individual', address: rec.address, billing: {}, shipping: {}, state: '' });
    // drafts keep the files on the record; once sent they belong to the customer
    if (!send) rec.kyc = Object.fromEntries([...mineKyc].map(k => [k, kyc[k]]));
    const cust = send && byName() || (addCust ? db.customers.at(-1) : null), was = cust && { work: cust.work, panCard: cust.panCard, gstCert: cust.gstCert };
    if (cust) {
      if (rec.ext.altPhone) cust.work = rec.ext.altPhone;
      if (mineKyc.has('pan') && !kyc.pan && cust.panCard) cust.panCard = { ...cust.panCard, src: '' };
      if (mineKyc.has('gst') && !kyc.gst) delete cust.gstCert;
      if (kyc.pan && kyc.pan !== cust.panCard?.src) cust.panCard = { ...cust.panCard, src: kyc.pan, by: user.name, date: day(0) };
      if (kyc.gst && kyc.gst !== cust.gstCert?.src) cust.gstCert = { src: kyc.gst, by: user.name, date: day(0) };
    }
    const i = db[key].findIndex(q => q.id === rec.id); i < 0 ? db[key].push(rec) : db[key][i] = rec;
    try { save() } catch { if (made?.history && !made.history.length) db.leads = db.leads.filter(l => l !== made); db[key] = before; if (cust) Object.assign(cust, was); if (addCust) db.customers.pop(); return alert('Not enough browser storage for this file. Upload a smaller one.') }
    clearTimeout(dt); if (!old) localStorage.removeItem(DKEY); d.close(); d.remove(); route(); alert(send ? rec.number + ' sent for approval.' : 'Draft saved. It can be edited until you send it.');
  };
  // the unfinished form is kept on this device and comes back next time
  const snap = () => ({ v: Object.fromEntries(DFIELDS.map(n => [n, f[n]?.value ?? ''])), cats: picked('cats'), items: getItems() });
  const files = () => ({ extFile, extFileName, pages, kyc: Object.fromEntries([...mineKyc].map(k => [k, kyc[k]])) });
  let dt;
  const keep = () => { clearTimeout(dt); dt = setTimeout(() => { const x = snap(); try { if (!(x.v.customer || x.v.extNo || x.v.total || x.items.length || extFile)) localStorage.removeItem(DKEY);
    // files too large for the device's storage are left out, and the typed details are still kept
    else try { localStorage.setItem(DKEY, JSON.stringify({ ...x, ...files() })) } catch { localStorage.setItem(DKEY, JSON.stringify(x)) } } catch {} }, 400) };
  if (smp && old?.status === 'Rejected') d.querySelector('#upDraft').remove(); // a rejected sample is corrected and sent again
  if (soEdit) {
    d.querySelector('.upPay').closest('section').hidden = true; d.querySelector('#upDraft').remove();
    d.querySelector('.upHead b').textContent = 'Edit order ' + old.prod.orderNo; d.querySelector('.upFoot .primary').textContent = 'Save changes';
    d.querySelector('[data-leadinfo]').closest('section').hidden = true; f.customer.readOnly = true;
  }
  if (!old && !pre?.name) try {
    const x = JSON.parse(localStorage.getItem(DKEY) || 'null');
    if (x) {
      DFIELDS.forEach(n => { if (f[n] && !['lead', 'amount', 'date', 'time', 'mode'].includes(n) && x.v[n] !== undefined && x.v[n] !== '') f[n].value = x.v[n] });
      d.querySelectorAll('input[name=cats]').forEach(i => { i.checked = (x.cats || []).includes(i.value) });
      if (x.items?.length) setItems(x.items);
      st.total = +f.total.value || 0; pay.syncAfter(); f.samples.value = samplesSent(f.customer.value.trim()); useLead();
      for (const k in x.kyc || {}) { mineKyc.add(k); x.kyc[k] ? kyc[k] = x.kyc[k] : delete kyc[k] }
      kycShow();
      if (x.extFile) { extFile = x.extFile; extFileName = x.extFileName; pages = x.pages || []; thumbs(); d.querySelector('[data-upname]').textContent = extFileName }
      stat.textContent = x.extFile ? 'Your last unfinished form was restored, with its PDF.' : 'Your last unfinished form was restored. Attach the PDF again if you need it.';
    }
  } catch {}
  if (!old) { form.addEventListener('input', keep); form.addEventListener('change', keep) }
  if (!old) for (const input of [f.doc, f.panFile, f.gstFile]) { const read = input.onchange; input.onchange = async e => { await read.call(input, e); keep() } }
  form.onsubmit = e => { e.preventDefault(); submit(true) };
  if (!soEdit && old?.status !== 'Rejected') d.querySelector('#upDraft').onclick = () => submit(false);
  d.querySelector('#upx').onclick = () => { d.close(); d.remove() };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-soedit]'); if (b) uploadQuoteDialog(b.dataset.soedit) });
document.addEventListener('click', e => { const b = e.target.closest('[data-upq]'); if (!b) return; b.closest('dialog.drawer')?.close(); uploadQuoteDialog(b.dataset.upq, { name: b.dataset.upname, phone: b.dataset.upphone, owner: b.dataset.upowner }) });

// ---------- Admin adds a staff login without opening Supabase ----------
// the browser-only demo keeps the login on this device
function addDemoUser({ name, username, password, role }) {
  const login = username.trim().toLowerCase();
  if (db.users.some(u => (u.username || u.name.split(' ')[0].toLowerCase()) === login)) throw new Error('That username is already used.');
  return { id: 'u' + Date.now(), name: name.trim(), username: login, password, role, status: 'Active' };
}
// a button that is waiting on the server: it spins and cannot be pressed twice. No label puts it back.
function busy(btn, label) {
  if (label) { btn.dataset.label ||= btn.textContent; btn.textContent = label }
  else if (btn.dataset.label) btn.textContent = btn.dataset.label;
  btn.disabled = !!label; btn.classList.toggle('busy', !!label);
}
function addEmployeeDialog() {
  const roles = M.users.fields.find(x => x.k === 'role').o || [];
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<form><b>Add employee</b>
    <label>Name<input name="name" required maxlength="60" autocomplete="off"></label>
    <label>Username (used to log in)<input name="username" required maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <label>Password (at least 8 characters)<input name="password" type="text" required minlength="8" autocomplete="off"></label>
    <label>Role<select name="role" required><option value="">Choose</option>${roles.filter(r => r !== 'Super Admin' || user.role === 'Super Admin').map(r => `<option>${esc(r)}</option>`).join('')}</select></label>
    <label>Monthly pay (₹)<input name="monthly" type="number" min="0" step="any"></label>
    <p class="bad" role="alert"></p>
    <div class="actions"><button type="submit" class="primary">Add employee</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const form = d.querySelector('form'), msg = d.querySelector('[role=alert]'), btn = form.querySelector('[type=submit]');
  d.querySelector('[data-x]').onclick = () => d.close();
  form.onsubmit = async e => {
    e.preventDefault(); msg.textContent = ''; busy(btn, 'Adding…');
    try {
      const details = Object.fromEntries(new FormData(form)), monthly = +details.monthly || 0;
      // pay is kept with the pay slips, which only admins and the person can read, never on the login
      delete details.monthly;
      const added = cloud ? await cloud.addUser(details) : addDemoUser(details);
      db.users.push(added); sortPeople();
      const paid = monthly > 0;
      if (paid) addPay(added.name, day(0).slice(0, 7), { basic: monthly, allowance: 0, incentive: 0, overtime: 0, deductions: 0, net: monthly });
      if (!cloud || paid) save(); d.close(); route();
      loginDialog(added.name, details.username.trim().toLowerCase(), details.password);
    } catch (err) { msg.textContent = err.message; busy(btn) }
  };
}
document.addEventListener('click', e => { if (e.target.closest('[data-adduser]')) addEmployeeDialog() });

// a function, not a const: a user's page is drawn on load, before this line has run
function canManageUser(r) { return !!cloud && isAdminRole() && (r.role !== 'Super Admin' || user.role === 'Super Admin') }
function manageEmployeeDialog(id) {
  const u = db.users.find(x => x.id === id); if (!u || !canManageUser(u)) return;
  const self = u.id === user.id, roles = M.users.fields.find(x => x.k === 'role').o.filter(r => r !== 'Super Admin' || user.role === 'Super Admin');
  const pick = (name, list, on) => `<select name="${name}" ${self ? 'disabled' : ''}>${list.map(v => `<option ${v === on ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  const born = (db.faces || []).find(f => sameName(f.name, u.name))?.dob;
  d.innerHTML = `<form><b>Manage ${esc(u.name)}</b>
    <p class="mute">Date of birth: ${born ? esc(fmt(born)) : 'not added yet'} · Face ${faceOf(u.name) ? 'registered' : 'not registered'}</p>
    <label>Role${pick('role', roles, u.role)}</label>
    <label>Status (Inactive stops them logging in)${pick('status', ['Active', 'Inactive'], u.status)}</label>
    <label>Username (used to log in)<input name="username" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Loading…" disabled></label>
    <label>New password (leave empty to keep the old one)<input name="password" type="text" minlength="8" autocomplete="off"></label>
    <p class="bad" role="alert"></p>
    <div class="actions"><button type="submit" class="primary">Save</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const form = d.querySelector('form'), msg = d.querySelector('[role=alert]'), btn = form.querySelector('[type=submit]');
  d.querySelector('[data-x]').onclick = () => d.close();
  // the username is kept with the login, so it is asked for when the box opens
  const box = form.elements.username;
  let was = '';
  busy(btn, 'Loading…');
  cloud.addUser({ id, peek: true }).then(found => { was = box.value = found.username || ''; box.placeholder = ''; box.disabled = !was })
    .catch(() => { box.placeholder = 'Could not load' })
    .finally(() => busy(btn));
  form.onsubmit = async e => {
    e.preventDefault(); msg.textContent = ''; busy(btn, 'Saving…');
    try {
      const changes = Object.fromEntries(new FormData(form));
      Object.assign(u, await cloud.addUser({ id, ...changes }));
      d.close(); route();
      // a new password comes with a message to send
      const renamed = changes.username && changes.username.trim().toLowerCase() !== was.toLowerCase();
      changes.password ? loginDialog(u.name, u.username || was, changes.password) : alert(renamed ? 'Saved. ' + u.name + ' now logs in with the username ' + u.username + '.' : 'Saved.');
    } catch (err) { msg.textContent = err.message; busy(btn) }
  };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-muser]'); if (b) manageEmployeeDialog(b.dataset.muser) });

// an order is dated from its approval; before that, from the quotation
function orderDate(r) { return r?.prod?.approvedDate || r?.date || '' }

// the same person keeps one lead and customer: match by name, then by phone number
function knownName(name, phone) {
  const n = String(name || '').trim(), p = String(phone || '').replace(/\D/g, '').slice(-10), all = [...db.leads, ...db.customers];
  const hit = all.find(x => sameName(x.name, n)) || (p.length === 10 && all.find(x => String(x.phone || x.mobile || '').replace(/\D/g, '').slice(-10) === p));
  return hit ? hit.name : n;
}
function requirementsHtml(name) {
  const rows = db.leads.filter(l => sameName(l.name, name)).flatMap(l => l.requirements || []).reverse();
  // forms saved earlier listed items instead of one requirement
  const text = r => r.requirement || (r.items || [r]).filter(it => it.item).map(it => it.item + ' × ' + it.qty + (it.note ? ' (' + it.note + ')' : '')).join(', ');
  return rows.length ? `<h3>Requirement form <span class="mute">(${rows.length})</span></h3><div class="card scroll"><table><tr><th>Date</th><th>Requirement</th><th>Notes</th><th>By</th></tr>${rows.map(r => `<tr><td>${esc(fmt(r.date))}</td><td>${esc(text(r)) || '—'}</td><td>${esc(r.notes) || '—'}</td><td>${esc(who(r.by))}</td></tr>`).join('')}</table></div>` : '';
}
const upSampleBtn = (r, label = '↑ Upload Sample') => canUploadQuote() ? `<button type="button" class="btn" data-ups="" data-upname="${esc(r.name)}" data-upphone="${esc(r.phone || r.mobile || r.work || '')}" data-upowner="${esc(r.owner || '')}">${label}</button>` : '';

// a sample made in Zoho uses the same form as an order, plus Paid or Free
function uploadSampleDialog(id, pre) { uploadQuoteDialog(id, pre, true) }
document.addEventListener('click', e => { const b = e.target.closest('[data-ups]'); if (!b) return; b.closest('dialog.drawer')?.close(); uploadSampleDialog(b.dataset.ups, { name: b.dataset.upname, phone: b.dataset.upphone, owner: b.dataset.upowner }) });

// clicking anywhere in a date box opens the calendar, not only its icon
document.addEventListener('click', e => { const d = e.target.closest?.('input[type=date], input[type=time], input[type=month], input[type=datetime-local]'); if (!d || d.disabled || d.readOnly) return; try { d.showPicker() } catch {} });

// delivery method and courier lists also take typing: pick from the list or write a new one
let typedLists = 0;
function typeable(root) {
  root.querySelectorAll('select[name=delivery], select[name=courier], select[data-lf=courier]').forEach(sel => {
    const input = document.createElement('input'), list = document.createElement('datalist');
    list.id = 'typed' + ++typedLists;
    [...sel.options].filter(o => o.value && o.value !== '__add__').forEach(o => list.append(new Option(o.value)));
    Object.assign(input, { name: sel.name || '', required: sel.required, disabled: sel.disabled, autocomplete: 'off', placeholder: 'Type or pick', value: sel.value === '__add__' ? '' : sel.value });
    input.className = sel.className; if (sel.id) input.id = sel.id;
    for (const k in sel.dataset) input.dataset[k] = sel.dataset[k];
    input.setAttribute('list', list.id);
    sel.replaceWith(input); input.after(list);
  });
}
// every type-to-search dropdown lists A to Z; a "+ New …" choice stays on top
function sortLists(root) {
  root.querySelectorAll('datalist').forEach(list => {
    const now = [...list.children], key = o => o.getAttribute('value') || o.textContent;
    const sorted = [...now].sort((a, b) => key(b).startsWith('+') - key(a).startsWith('+') || key(a).localeCompare(key(b), undefined, { numeric: true, sensitivity: 'base' }));
    if (sorted.some((o, i) => o !== now[i])) list.append(...sorted); // only when out of order, so the observer settles
  });
}
// plain dropdowns of names and places list A to Z too; steps, statuses, months and amounts keep their own order
const NAME_SELECTS = ['owner', 'assignee', 'warehouse', 'source', 'item', 'invoice'].map(n => `select[name=${n}]`).join()
  + ',select[name=state],select[name$=_state],#salesPerson,select[data-person-pick],select[data-ifa],select[data-ifc],select[data-f],select[data-tfsel],select[data-rf]';
function sortSelects(root) {
  root.querySelectorAll(NAME_SELECTS).forEach(sel => {
    const now = [...sel.children].filter(o => o.tagName === 'OPTION');
    // "Choose" and "All" stay first, "Other" and "+ Add" stay last
    const rank = o => !o.value || /^all\b/i.test(o.text) ? 0 : /^(other|\+)/i.test(o.text) || o.value === '__add__' ? 2 : 1;
    const sorted = [...now].sort((a, b) => rank(a) - rank(b) || a.text.localeCompare(b.text, undefined, { numeric: true, sensitivity: 'base' }));
    if (!sorted.some((o, i) => o !== now[i])) return;
    const picked = sel.value;
    sel.append(...sorted); sel.value = picked;
  });
}
// The browser's own suggestion list does not open everywhere, so the CRM draws it under the box.
let dropFor = null, dropPicking = false;
const closeDrop = () => { document.querySelector('.dropList')?.remove(); dropFor = null };
function openDrop(input, all) {
  if (input.disabled || input.readOnly) return;
  const data = document.getElementById(input.dataset.list); if (!data) return;
  const names = [...data.children].map(o => o.getAttribute('value') || o.textContent), q = input.value.trim().toLowerCase();
  // a box already holding one of the names shows the whole list again, so it can be changed
  const full = all || !q || names.some(n => n.toLowerCase() === q);
  // names starting with what was typed come first, then names that only contain it; each group stays A to Z
  const show = full ? names : [...names.filter(n => n.toLowerCase().startsWith(q)), ...names.filter(n => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q))];
  let box = dropFor === input && input.nextElementSibling?.classList.contains('dropList') ? input.nextElementSibling : null;
  if (!box) { closeDrop(); box = document.createElement('div'); box.className = 'dropList'; box.setAttribute('role', 'listbox'); input.after(box); dropFor = input }
  box.innerHTML = show.length ? show.map(n => `<div role="option" data-drop-pick="${esc(n)}">${esc(n)}</div>`).join('') : '<div class="mute">No match in the list</div>';
}
function pickDrop(value) {
  const input = dropFor; if (!input) return;
  closeDrop(); input.value = value; dropPicking = true;
  input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  dropPicking = false;
}
document.addEventListener('focusin', e => { if (e.target.matches?.('input[data-list]')) openDrop(e.target) });
document.addEventListener('input', e => { if (!dropPicking && e.target.matches?.('input[data-list]')) openDrop(e.target) });
document.addEventListener('focusout', e => { if (e.target === dropFor) closeDrop() });
document.addEventListener('mousedown', e => { if (e.target.closest?.('.dropList')) e.preventDefault() }); // keeps the box focused while scrolling the list
document.addEventListener('click', e => {
  if (e.target.closest?.('.dropList')) { e.preventDefault(); e.stopPropagation(); const o = e.target.closest('[data-drop-pick]'); if (o) pickDrop(o.dataset.dropPick); return }
  if (e.target.matches?.('input[data-list]')) openDrop(e.target);
}, true);
document.addEventListener('keydown', e => {
  if (e.target !== dropFor || !dropFor) return;
  const rows = [...document.querySelectorAll('.dropList [data-drop-pick]')], at = rows.findIndex(x => x.classList.contains('on'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!rows.length) return;
    const next = rows[(at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + rows.length) % rows.length];
    rows[at]?.classList.remove('on'); next.classList.add('on'); next.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pickDrop(rows[at].dataset.dropPick) }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDrop() }
}, true);
function ownDrop(root) {
  root.querySelectorAll('input[list]').forEach(i => { i.dataset.list = i.getAttribute('list'); i.removeAttribute('list'); i.autocomplete = 'off' });
}
const tidyLists = () => { typeable(document.body); sortLists(document.body); ownDrop(document.body); sortSelects(document.body) };
new MutationObserver(tidyLists).observe(document.body, { childList: true, subtree: true });
tidyLists();

function leadLabel(l) { return l.name + (l.phone ? ' · ' + l.phone : '') }

// the sheet the dispatch team packs from: who, where, what and how to send it, with no prices
function sampleSlip(r) {
  const o = org(), c = db.customers.find(x => sameName(x.name, r.customer)) || {}, x = r.ext || {}, pr = r.prod || {}, lr = pr.lr || {};
  const addr = r.address ? esc(String(r.address).split(/,?\s*Subject\s*:/i)[0]).replace(/\n/g, '<br>') : custAddr(addrOf(c, r), 'shipping', 0);
  const phone = [x.phone || c.phone || c.mobile, x.altPhone].filter(Boolean).join(', ');
  const meta = [['Order Date', fmt(orderDate(r))], ['Sales person', x.doneBy || r.owner], ['Estimate No.', r.extNo], ['Sample type', r.sampleType || 'Paid'], ['Delivery Method', r.delivery], ['Dispatch By', x.dispatchBy || r.shipment ? fmt(x.dispatchBy || r.shipment) : ''], ['Dispatch From', locName(r.team)]].filter(m => m[1]);
  const rows = (r.lines || []).filter(l => l.header === undefined).map((l, i) => `<tr><td class="c">${i + 1}</td><td><b>${esc(l.item)}</b>${l.desc || l.description ? `<div class="docDesc">${esc(l.desc || l.description)}</div>` : ''}</td><td class="num">${esc(l.qty)}</td></tr>`).join('');
  const notes = [['Remarks', x.remarks || r.notes], ['Note to production team', pr.orderInfo?.headNote]].filter(n => n[1]);
  const fill = [['Courier', lr.courier || r.courier], ['LR / Tracking No.', lr.tracking || r.tracking], ['Dispatch date', r.dispatchDate ? fmt(r.dispatchDate) : ''], ['No. of parcels', ''], ['Packed by', ''], ['Checked by', ''], ['Dispatched by', '']];
  return `<div class="sodoc">
    <div class="soHead"><img class="soLogo" src="logo.webp" alt=""><div class="soTitle">Sample Order<span>No. ${esc(r.number)}</span></div></div>
    <div class="soOrg"><b>${esc(o.company).toUpperCase()}</b><br>${esc(o.address)}${o.phone ? ` PHONE NO ${esc(o.phone)}` : ''}</div>
    <div class="soMid"><div class="soShip">Ship To<br><b>${esc(r.customer)}</b><br>${phone ? `Contact No. - ${esc(phone)}<br>` : ''}${addr}</div>
      <div class="soMeta">${meta.map(([a, b]) => `<div><span>${esc(a)} :</span><b>${esc(b)}</b></div>`).join('')}</div></div>
    <table class="soTbl"><thead><tr><th class="c">#</th><th>Item &amp; Description</th><th class="num">Qty</th></tr></thead><tbody>${rows}</tbody></table>
    ${notes.map(([a, b]) => `<p><b>${a}:</b> ${esc(b)}</p>`).join('')}
    <p style="margin:16px 0 4px"><b>Dispatch details</b></p>
    <table class="soTbl"><tbody>${fill.map(([a, b]) => `<tr><td style="width:40%">${a}</td><td style="height:22px">${esc(b || '')}</td></tr>`).join('')}</tbody></table></div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-sodl]'); if (!b || b.disabled) return;
  const rec = db.samples.find(x => x.id === b.dataset.sodl); if (!rec) return;
  const paper = document.createElement('div'); paper.className = 'paper'; paper.innerHTML = sampleSlip(rec);
  b.disabled = true;
  try {
    const make = await loadPdf();
    await make().set({ filename: rec.number + '-sample-order.pdf', margin: 8, image: { type: 'jpeg', quality: .95 }, html2canvas: { scale: 2, useCORS: true, windowWidth: 800, scrollX: 0, scrollY: 0 }, jsPDF: { unit: 'mm', format: 'a4' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' } }).from(pdfCopy(paper)).save();
  } catch { alert('Could not make the PDF. Check your internet connection and try again.') }
  b.disabled = false;
});

var KYC = { pan: 'PAN card', gst: 'GST certificate' };
function kycPreview(src, label) {
  return src.startsWith('data:application') ? `<a class="btn" href="${esc(src)}" download="${esc(label)}.pdf">↓ ${esc(label)} (PDF)</a>` : `<img class="kycImg" src="${esc(src)}" alt="${esc(label)}" data-full="1">`;
}

function kycOpen(src, label) {
  if (!src) return;
  const d = document.createElement('dialog'); d.className = 'photoDlg';
  d.innerHTML = (src.startsWith('data:application') ? `<iframe src="${esc(src)}" title="${esc(label)}" style="width:80vw;height:75vh;border:0;background:#fff"></iframe>` : `<img src="${esc(src)}" alt="${esc(label)}" style="max-width:100%;max-height:80vh;border-radius:8px">`) + '<div class="pdAct"><button type="button" class="btn">Close</button></div>';
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  d.onclick = e => { if (e.target === d || e.target.closest('.pdAct button')) d.close() };
}

// ---------- IndiaMART: the key is saved and the leads imported from inside the CRM ----------
function addIndiaMartLeads(list) {
  const tel = v => String(v || '').replace(/\D/g, '').slice(-10);
  let added = 0, repeat = 0;
  for (const q of list) {
    const qid = String(q.UNIQUE_QUERY_ID || ''), phone = tel(q.SENDER_MOBILE), email = q.SENDER_EMAIL || '';
    if (!qid || db.leads.some(l => (l.imIds || []).includes(qid))) continue;
    const about = [q.QUERY_PRODUCT_NAME || q.SUBJECT, q.QUERY_MESSAGE, q.SENDER_COMPANY, q.SENDER_CITY, email].filter(Boolean).join(' · ').replace(/<[^>]*>/g, ' ');
    const old = phone.length === 10 && db.leads.find(l => tel(l.phone) === phone);
    if (old) { (old.imIds ||= []).push(qid); log(old, 'New IndiaMART enquiry: ' + about); repeat++; continue }
    const lead = { id: 'im' + qid, imIds: [qid], name: q.SENDER_NAME || 'IndiaMART Buyer', phone, source: 'IndiaMART', stage: 'New', followup: '', owner: user.name, notes: about, history: [] };
    db.leads.push(lead); log(lead, 'Lead imported from IndiaMART'); added++;
  }
  return { added, repeat };
}
function indiaMartDialog() {
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  d.innerHTML = `<form><b>IndiaMART leads</b><p class="mute" data-imstat></p>
    <label>Pull API key<input name="key" type="password" autocomplete="off" placeholder="Paste the key from IndiaMART"></label>
    <div class="actions"><button type="submit">Save key</button><button type="button" class="primary" data-imget>Import leads now</button><button type="button" data-x>Close</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const form = d.querySelector('form'), stat = d.querySelector('[data-imstat]'), get = d.querySelector('[data-imget]'), save_ = form.querySelector('[type=submit]');
  d.querySelector('[data-x]').onclick = () => d.close();
  const busy = v => { get.disabled = save_.disabled = v };
  const run = async (body, then) => { busy(true); try { then(await cloud.indiamart(body)) } catch (err) { stat.textContent = err.message } busy(false) };
  if (!cloud) { busy(true); form.elements.key.disabled = true; stat.textContent = 'This works on the live site, not in the demo.'; return }
  run({ action: 'status' }, r => { stat.textContent = r.saved ? 'A key is saved. Paste a new one only to replace it.' : 'No key saved yet.' });
  form.onsubmit = e => { e.preventDefault(); run({ action: 'save', key: form.elements.key.value }, () => { form.elements.key.value = ''; stat.textContent = 'Key saved. You can import now.' }) };
  get.onclick = () => { stat.textContent = 'Fetching from IndiaMART…'; run({ action: 'import' }, r => {
    const n = addIndiaMartLeads(r.leads); save(); route();
    stat.textContent = n.added || n.repeat ? `${n.added} new lead(s) added, ${n.repeat} added to existing leads.` : 'No new enquiries in the last 7 days.';
  }) };
}
document.addEventListener('click', e => { if (e.target.closest('[data-imart]')) indiaMartDialog() });

function locCode(t) { return { Sion: 'S', Mahim: 'R', Bhiwandi: 'C' }[t] || t || '' }
// every place a location is shown: the letter with its name
function locName(t) { const l = locCode(t); return l && l !== t ? l + ' (' + t + ')' : l }

// Inventory: stock is kept per warehouse as a list of movements (db.stockMoves). A count is their sum, so
// every change has a history and two people saving at once cannot overwrite each other.
function whList() { return ['Sion', 'Mahim', 'Bhiwandi'] }
function myWhs() { const own = whList().find(w => user.role === w + ' Dispatch'); return own ? [own] : whList() }
function seesPo() { return !['Sales Executive', 'Sales Manager', 'Sample Head'].includes(user.role) }
function canStock() { return ['Super Admin', 'Admin', 'Operations'].includes(user.role) }
function stockRows(name, wh) { return (db.stockMoves || []).filter(m => m.item === name && (!wh || m.warehouse === wh)) }
function whStock(name, wh) { return round(sum(stockRows(name, wh), m => m.qty)) }
function addMove(m) { (db.stockMoves ||= []).push({ id: 'st' + Date.now() + Math.random().toString(36).slice(2, 7), date: day(0), time: stamp(), by: user.name, note: '', ref: '', ...m }) }

// goods leave the warehouse when an order or sample is marked dispatched, and come back if that is undone
var shippedSeen;
function isShipped(r) { return ['Dispatched', 'Delivered', 'Closed'].includes(r.status) || ['Shipped', 'Dispatched', 'Delivered'].includes(r.deliveryStatus) }
function stockSync() {
  const docs = [...(db.quotes || []), ...(db.samples || [])];
  if (!shippedSeen) return;
  docs.forEach(r => {
    const now = isShipped(r), was = shippedSeen.has(r.id);
    if (now === was) return;
    now ? shippedSeen.add(r.id) : shippedSeen.delete(r.id);
    if (window.CLOUD?.noStock) return;
    if (!now) { db.stockMoves = (db.stockMoves || []).filter(m => !(m.kind === 'Out' && m.ref === r.id)); return }
    if (!whList().includes(r.team)) return;
    (r.lines || []).forEach((l, n) => {
      // only items whose stock has been entered are counted
      if (!l.item || l.header !== undefined || !stockRows(l.item).length || (db.stockMoves || []).some(m => m.id === `out-${r.id}-${n}`)) return;
      addMove({ id: `out-${r.id}-${n}`, kind: 'Out', item: l.item, warehouse: r.team, qty: -(+l.qty || 0), ref: r.id, note: 'Dispatched ' + (r.prod?.orderNo || r.number) });
    });
  });
}

function inventoryPage() {
  if (!seesPo()) invTab = 'Stock';
  const whs = myWhs(), items = db.items.filter(i => i.type !== 'Service').sort((a, b) => a.name.localeCompare(b.name));
  const num = n => Number(n).toLocaleString('en-IN');
  const has = (i, w) => stockRows(i.name, w).length > 0;
  const cell = (i, w) => !has(i, w) ? '<span class="invNone">–</span>' : whStock(i.name, w) <= 0 ? `<span class="invOut">${num(whStock(i.name, w))}</span>` : num(whStock(i.name, w));
  const sumOf = i => round(sum(whs, w => whStock(i.name, w)));
  const total = i => whs.some(w => has(i, w)) ? `<span class="invQty${sumOf(i) <= 0 ? ' invOut' : ''}">${num(sumOf(i))}</span>` : '<span class="invNone">–</span>';
  const inStock = items.filter(i => sumOf(i) > 0).length;
  const card = (label, value, note) => `<div class="card"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const cards = whs.map(w => { const held = items.filter(i => whStock(i.name, w) > 0); return card('Warehouse ' + locName(w), num(round(sum(items, i => whStock(i.name, w)))), `${held.length} item${held.length === 1 ? '' : 's'} in stock`) }).join('')
    + (whs.length > 1 ? card('All warehouses', num(round(sum(items, sumOf))), `${inStock} of ${items.length} items in stock`) : '');
  const moves = list => list.map(m => `<tr><td>${esc(fmt(m.date))} ${esc(fmtTime(m.time))}</td><td>${esc(m.item)}</td><td>${esc(locName(m.warehouse))}</td><td>${esc(m.kind)}</td><td class="num">${m.qty > 0 ? '+' : ''}${m.qty}</td><td>${esc(who(m.by))}</td><td>${esc(m.note)}</td></tr>`).join('');
  const history = list => `<div class="scroll"><table><tr><th>When</th><th>Item</th><th>Warehouse</th><th>Type</th><th class="num">Qty</th><th>By</th><th>Note</th></tr>${moves(list) || '<tr><td class="mute" colspan="7">No stock entries yet.</td></tr>'}</table></div>`;
  const newest = list => list.filter(m => whs.includes(m.warehouse)).reverse().sort((a, b) => b.date.localeCompare(a.date));
  // pack size: what was chosen for the item, else what its description says
  const piecesOf = i => i.pieces ?? (/packing\s*-\s*(\d+)\s*pcs/i.test(i.description) ? RegExp.$1 + 'pcs' : /loose\s*pieces/i.test(i.description) ? '1pc' : '');
  const piecesCell = i => { const v = piecesOf(i); return isAdminRole() ? `<select class="invPcs" data-pcs="${esc(i.name)}" aria-label="Pieces in ${esc(i.name)}">${[...new Set(['', '1pc', '6pcs', '40pcs', v])].map(o => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o || '–')}</option>`).join('')}</select>` : esc(v) || '<span class="invNone">–</span>' };
  const lastMove = i => newest(stockRows(i.name))[0];
  // the stock table's columns: the Columns button picks which show and in what order
  const none = '<span class="invNone">–</span>';
  const about = i => String(i.description || '').replace(/\s*\n\s*/g, ' · ');
  const C = {
    item: { label: 'Item', locked: true, cell: i => `<button type="button" class="invName" data-item="${esc(i.name)}"><b>${esc(i.name)}</b>${about(i) ? `<small>${esc(about(i))}</small>` : ''}</button>` },
    unit: { label: 'Unit', cell: i => esc(i.unit) || none },
    pieces: { label: 'Pieces', cell: piecesCell },
    ...Object.fromEntries(whs.map(w => ['wh' + w, { label: locName(w), head: `${locCode(w)}<small class="whName">${w}</small>`, cls: 'num', cell: i => cell(i, w) }])),
    ...(whs.length > 1 ? { total: { label: 'Total', cls: 'num', cell: total } } : {}),
    date: { label: 'Qty update date', cell: i => lastMove(i) ? esc(fmt(lastMove(i).date)) : none },
    by: { label: 'Updated by', cls: 'invBy', cell: i => lastMove(i) ? esc(who(lastMove(i).by)) : none },
    last: { label: 'Last change', cell: i => { const m = lastMove(i); return m ? `${m.qty > 0 ? '+' : ''}${num(m.qty)} · ${esc(m.kind)}` : none } },
    hsn: { label: 'HSN code', cell: i => esc(i.hsn) || none },
    rate: { label: 'Selling price', cell: i => +i.rate ? money(i.rate) : none },
    ...(isAdminRole() ? { cost: { label: 'Cost price', cell: i => +i.cost ? money(i.cost) : none } } : {}),
    tax: { label: 'GST %', cell: i => +i.tax ? esc(i.tax) + '%' : none },
    value: { label: 'Stock value', cell: i => sumOf(i) > 0 && +i.rate ? money(sumOf(i) * i.rate) : none }
  };
  const colStore = 'amicare-cols-stock', colDefault = ['item', 'unit', 'pieces', ...whs.map(w => 'wh' + w), 'total', 'date', 'by'].filter(k => C[k]);
  const cols = colKeys(colStore, colDefault, C);
  $('#main').innerHTML = `<div class="head"><h1>Inventory</h1>${canStock() ? '<div class="invBtns"><label class="btn primary">↑ Upload PO<input type="file" id="stPo" accept="application/pdf,.pdf" hidden></label><button type="button" class="btn" id="stIn">+ Stock In</button><button type="button" class="btn" id="stDown">↓ Download Excel</button><label class="btn">↑ Upload Excel<input type="file" id="stUp" accept=".xlsx,.xls" hidden></label></div>' : ''}</div>
    ${window.CLOUD?.noStock ? '<p class="bad">Stock cannot be saved yet: run inventory.sql once in Supabase, then reload.</p>' : ''}
    <div class="tabs"${seesPo() ? '' : ' hidden'}>${['Stock', 'Purchase Orders'].map(t => `<button type="button" class="${t === invTab ? 'on' : ''}" data-itab="${t}">${t}${t === 'Purchase Orders' ? ` (${(db.purchases || []).filter(p => myWhs().includes(p.warehouse)).length})` : ''}</button>`).join('')}</div>
    <div data-ipane="Purchase Orders"${invTab === 'Stock' ? ' hidden' : ''}>${seesPo() ? poListHtml() : ''}</div>
    <div data-ipane="Stock"${invTab === 'Stock' ? '' : ' hidden'}>
    <div class="invCards">${cards}</div>
    <div class="invTools"><input type="search" id="invQ" placeholder="Search item or description" value="${esc(invQuery)}">
      ${colsButton()}<div class="invChips">${[['All', items.length], ['In stock', inStock], ['No stock', items.length - inStock]].map(([t, n]) => `<button type="button" class="${t === invShow ? 'on' : ''}" data-show="${t}">${t} <span>${n}</span></button>`).join('')}</div></div>
    <div class="card scroll invBox"><table class="invTbl"><thead><tr>${cols.map(k => `<th class="${C[k].cls || ''}">${C[k].head || C[k].label}</th>`).join('')}</tr></thead><tbody>${
      items.map(i => `<tr data-n="${esc((i.name + ' ' + about(i)).toLowerCase())}" data-in="${sumOf(i) > 0 ? 1 : 0}">${cols.map(k => `<td class="${C[k].cls || ''}">${C[k].cell(i)}</td>`).join('')}</tr>`).join('')
    }</tbody></table><p class="mute invEmpty" hidden>No items match.</p></div>
    <h2 class="repHead">Recent stock entries</h2><div class="card">${history(newest(db.stockMoves || []).slice(0, 30))}</div></div>`;
  $('#main').querySelectorAll('[data-itab]').forEach(b => b.onclick = () => { invTab = b.dataset.itab; inventoryPage() });
  const filter = () => {
    const q = invQuery.trim().toLowerCase(); let shown = 0;
    $('#main').querySelectorAll('.invTbl [data-n]').forEach(tr => { tr.hidden = !tr.dataset.n.includes(q) || invShow !== 'All' && (tr.dataset.in === '1') !== (invShow === 'In stock'); if (!tr.hidden) shown++ });
    $('#main').querySelector('.invEmpty').hidden = shown > 0;
  };
  $('#main').querySelectorAll('[data-show]').forEach(b => b.onclick = () => { invShow = b.dataset.show; $('#main').querySelectorAll('[data-show]').forEach(x => x.classList.toggle('on', x === b)); filter() });
  $('#invQ').oninput = e => { invQuery = e.target.value; filter() };
  $('#colsbtn').onclick = () => columnsDialog(colStore, C, colDefault, inventoryPage);
  filter();
  $('#main').querySelectorAll('[data-item]').forEach(b => b.onclick = () => {
    const d = document.createElement('dialog'); d.className = 'readyDlg invDlg';
    d.innerHTML = `<form method="dialog"><b>${esc(b.dataset.item)}</b>${history(newest(stockRows(b.dataset.item)))}<div class="actions"><button>Close</button></div></form>`;
    document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  });
  $('#main').querySelectorAll('[data-pcs]').forEach(sel => sel.onchange = () => { db.items.find(i => i.name === sel.dataset.pcs).pieces = sel.value; save() });
  $('#main').querySelectorAll('[data-po]').forEach(b => b.onclick = () => poView(b.dataset.po));
  if (!canStock()) return;
  $('#stPo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) uploadPo(f) };
  $('#stIn').onclick = () => stockInDialog();
  $('#stDown').onclick = () => {
    saveSheet(`stock-${day(0)}.xlsx`, 'Stock', [['Item', ...whList().map(locName)], ...items.map(i => [i.name, ...whList().map(w => stockRows(i.name, w).length ? whStock(i.name, w) : '')])]);
  };
  $('#stUp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; const rows = f && await readSheet(f); if (rows) uploadStock(rows) };
}
// a filled cell is the count now in that warehouse; a blank cell changes nothing
async function uploadStock(rows) {
  if (window.CLOUD?.noStock) return alert('Run inventory.sql once in Supabase first.');
  const head = (rows.shift() || []).map(h => String(h).trim().toLowerCase());
  const cols = whList().map(w => [w, head.findIndex((h, n) => n && [locCode(w), locName(w), w].some(x => h === x.toLowerCase()))]).filter(c => c[1] > 0);
  if (!cols.length) return alert('This is not the stock sheet. Use Download Excel and fill in the S, R and C columns.');
  const changes = [], unknown = [], invalid = [];
  rows.forEach(r => {
    const name = String(r[0] || '').trim(); if (!name) return;
    const item = db.items.find(i => sameName(i.name, name)); if (!item) return unknown.push(name);
    cols.forEach(([w, n]) => {
      const v = String(r[n] ?? '').trim(); if (v === '') return;
      if (!(+v >= 0)) return invalid.push(`${name} (${locName(w)}): ${v}`);
      const diff = round(+v - whStock(item.name, w));
      if (diff || !stockRows(item.name, w).length) changes.push({ kind: 'Count', item: item.name, warehouse: w, qty: diff, note: 'Sheet upload' });
    });
  });
  const skipped = (unknown.length ? `\nNot found in Items, skipped: ${unknown.join(', ')}` : '') + (invalid.length ? `\nNot a valid quantity, skipped: ${invalid.join(', ')}` : '');
  if (!changes.length) return alert('No stock to change.' + skipped);
  if (!await ask(`Update ${changes.length} stock figure(s) from this sheet?` + skipped)) return;
  changes.forEach(addMove); save(); inventoryPage();
}
function stockInDialog() {
  if (window.CLOUD?.noStock) return alert('Run inventory.sql once in Supabase first.');
  const d = document.createElement('dialog'); d.className = 'readyDlg';
  const row = () => `<div class="stRow"><input name="item" type="search" placeholder="Search item" autocomplete="off"><input name="qty" type="number" step="any" placeholder="Qty"><div class="stList" hidden></div><small class="mute stDesc"></small></div>`;
  d.innerHTML = `<form><b>Stock entry</b>
    <label>Warehouse<select name="warehouse" required><option value="">Choose</option>${whList().map(w => `<option value="${w}">${locName(w)}</option>`).join('')}</select></label>
    <label>Type<select name="kind"><option value="In">Stock In</option><option value="Adjustment">Adjustment (damage or miscount, use minus to reduce)</option></select></label>
    <div data-rows>${row()}</div><button type="button" data-more>+ Add item</button>
    <label>Challan no. / note<input name="note" maxlength="120" autocomplete="off"></label>
    <p class="bad" role="alert"></p>
    <div class="actions"><button type="submit" class="primary">Save stock</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const form = d.querySelector('form'), msg = d.querySelector('[role=alert]');
  // typing searches item names and descriptions; picking one fills the box and shows its description
  const goods = db.items.filter(i => i.type !== 'Service').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const parts = el => { const row = el.closest('.stRow'); return { row, box: row.querySelector('[name=item]'), list: row.querySelector('.stList'), desc: row.querySelector('.stDesc') } };
  const describe = el => { const p = parts(el); p.desc.textContent = db.items.find(i => sameName(i.name, p.box.value))?.description || '' };
  const search = el => {
    const p = parts(el), q = p.box.value.trim().toLowerCase(), starts = i => i.name.toLowerCase().startsWith(q) ? 0 : 1;
    const found = goods.filter(i => (i.name + ' ' + (i.description || '')).toLowerCase().includes(q)).sort((a, b) => starts(a) - starts(b));
    p.list.innerHTML = found.map(i => `<button type="button" data-pick="${esc(i.name)}"><b>${esc(i.name)}</b><small class="mute">${esc(i.description || '')}</small></button>`).join('') || '<p class="mute">No item found</p>';
    p.list.hidden = false;
  };
  const pick = b => { const p = parts(b); p.box.value = b.dataset.pick; p.list.hidden = true; describe(p.box); p.row.querySelector('[name=qty]').focus() };
  form.addEventListener('input', e => { if (e.target.name === 'item') { search(e.target); describe(e.target) } });
  form.addEventListener('focusin', e => { if (e.target.name === 'item') search(e.target) });
  form.addEventListener('focusout', e => { const row = e.target.closest('.stRow'); if (row && !row.contains(e.relatedTarget)) row.querySelector('.stList').hidden = true });
  // keeps the box focused while the list is scrolled or clicked
  form.addEventListener('mousedown', e => { if (e.target.closest('.stList')) e.preventDefault() });
  form.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) pick(b) });
  form.addEventListener('keydown', e => {
    if (e.target.name !== 'item') return;
    const p = parts(e.target); if (p.list.hidden) return;
    if (e.key === 'Enter') { e.preventDefault(); const b = p.list.querySelector('[data-pick]'); if (b) pick(b) }
    else if (e.key === 'Escape') { e.preventDefault(); p.list.hidden = true }
  });
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-more]').onclick = () => d.querySelector('[data-rows]').insertAdjacentHTML('beforeend', row());
  form.onsubmit = e => {
    e.preventDefault(); msg.textContent = '';
    const kind = form.elements.kind.value, note = form.elements.note.value.trim(), list = [];
    for (const el of d.querySelectorAll('.stRow')) {
      const [name, qty] = [...el.querySelectorAll('input')].map(x => x.value.trim());
      if (!name && !qty) continue;
      const item = db.items.find(i => sameName(i.name, name));
      if (!item) return msg.textContent = `"${name}" is not in Items. Pick it from the list.`;
      if (!+qty || (kind === 'In' && +qty < 0)) return msg.textContent = 'Enter a quantity for ' + item.name + '.';
      list.push({ kind, item: item.name, warehouse: form.elements.warehouse.value, qty: +qty, note });
    }
    if (!list.length) return msg.textContent = 'Add at least one item.';
    if (kind === 'Adjustment' && !note) return msg.textContent = 'Write the reason for the adjustment.';
    list.forEach(addMove); save(); d.close(); inventoryPage();
  };
}

// Purchase orders: the Zoho PDF is read, checked beside its picture, saved in full, and its items added to stock
async function readPoPdf(file) {
  const lib = await loadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = []; let items = [], width = 600;
  for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) {
    const page = await pdf.getPage(n), vp = page.getViewport({ scale: 1 }), big = page.getViewport({ scale: 1000 / vp.width });
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(big.width), height: Math.round(big.height) }), g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: g, viewport: big }).promise;
    pages.push(cv.toDataURL('image/jpeg', 0.75));
    if (n === 1) width = vp.width;
    const tc = await page.getTextContent();
    items = items.concat(tc.items.filter(i => i.str.trim()).map(i => ({ s: i.str, w: i.width || 0, x: i.transform[4], y: (pdf.numPages - n) * 2000 + i.transform[5] })));
  }
  return { pages, data: parsePo(items, width) };
}
function parsePo(items, width) {
  const rows = textRows(items), all = rows.map(r => r.text).join('\n'), num = s => +String(s || '').replace(/[,₹\s]/g, '') || 0;
  const side = (r, right) => r.items.filter(i => right ? i.x >= width * .55 : i.x < width * .55).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim();
  const at = re => rows.findIndex(r => re.test(r.text));
  const vi = at(/Vendor Address/i), di = at(/Deliver To/i), hi = rows.findIndex(r => /Item/i.test(r.text) && /Qty/i.test(r.text));
  const block = (a, b) => a < 0 || b < 0 ? [] : rows.slice(a + 1, b).map(r => side(r)).filter(Boolean);
  const vendor = block(vi, di), deliver = block(di, hi);
  const pick = (list, re) => (list.join('\n').match(re) || [])[1]?.trim() || '';
  const field = label => { for (const r of rows) { const m = side(r, true).match(new RegExp('^' + label + '\\s*:?\\s*(.+)$', 'i')); if (m) return m[1].trim() } return '' };
  const d = field('Date').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  const out = {
    number: (all.match(/\bPO[-\s]?\d+/i) || [''])[0].toUpperCase().replace(/\s/g, ''),
    date: d ? `${d[3]}-${d[2]}-${d[1]}` : '', reference: field('Reference'), shipment: field('Shipment preference'),
    vendor: vendor[0] || '', vendorAddress: vendor.slice(1).filter(l => !/^(Contact|GSTIN|M\s*-)/i.test(l)).join('\n'),
    vendorContact: pick(vendor, /^(?:Contact|M)\s*[-:]\s*(.+)$/im), vendorGstin: pick(vendor, /GSTIN\s*:?\s*([0-9A-Z]{15})/i),
    deliverAddress: deliver.filter(l => !/^(GSTIN|M\s*-)/i.test(l)).join('\n'),
    deliverContact: pick(deliver, /^M\s*[-:]\s*(.+)$/im), deliverGstin: pick(deliver, /GSTIN\s*:?\s*([0-9A-Z]{15})/i),
    subTotal: num((all.match(/Sub\s*Total\D*([\d,]+\.\d+)/i) || [])[1]),
    total: num((all.match(/^(?!.*Sub)(?:.*\s)?Total\D*([\d,]+\.\d+)\s*$/im) || [])[1]),
    lines: []
  };
  if (hi >= 0) {
    const descX = rows[hi].items.find(i => /Item/i.test(i.s))?.x ?? 40;
    let line, edge = width * .5;
    for (const r of rows.slice(hi + 1)) {
      if (/Sub\s*Total|Authorized/i.test(r.text)) break;
      const figures = r.items.filter(i => i.x > descX + 60 && /^[\d,]+(\.\d+)?$/.test(i.s.trim()));
      const decimals = figures.filter(i => /\.\d+$/.test(i.s.trim()));
      if (r.items[0].x < descX - 4 && /^\d+\b/.test(r.items[0].s.trim()) && decimals.length >= 3) {
        edge = figures[0].x - 4;
        line = { item: r.items.filter(i => i.x >= descX - 4 && i.x < edge).map(i => i.s).join(' ').trim(), description: '', hsn: (figures.find(i => /^\d{4,8}$/.test(i.s.trim())) || {}).s?.trim() || '',
          qty: num(decimals[0].s), rate: num(decimals[1].s), amount: num(decimals.at(-1).s), unit: '' };
        out.lines.push(line);
      } else if (line) {
        const text = r.items.filter(i => i.x >= descX - 4 && i.x < edge).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim();
        if (text) line.description += (line.description ? '\n' : '') + text;
        const unit = r.items.find(i => i.x >= edge && /^[a-z.]+$/i.test(i.s.trim()));
        if (unit) line.unit ||= unit.s.trim();
      }
    }
  }
  const where = out.deliverAddress.toLowerCase();
  out.warehouse = /bh?iwandi/.test(where) ? 'Bhiwandi' : /mahim/.test(where) ? 'Mahim' : /sion/.test(where) ? 'Sion' : '';
  return out;
}
async function uploadPo(file) {
  if (window.CLOUD?.noStock || window.CLOUD?.noPurchase) return alert('Run inventory.sql once in Supabase first.');
  if (file.size > 1.5 * 1024 * 1024) return alert('This PDF is over 1.5 MB. Export a smaller one.');
  let read;
  try { read = await readPoPdf(file) } catch (err) { console.error(err); return alert('Could not read this PDF. Check your internet connection and try again.') }
  const dataUrl = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(file) });
  poDialog(read, dataUrl, file.name);
}
function poDialog({ pages, data }, fileData, fileName) {
  const goods = db.items.filter(i => i.type !== 'Service').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const d = document.createElement('dialog'); d.className = 'readyDlg poDlg';
  const line = (l = {}) => {
    const found = goods.find(i => sameName(i.name, l.item));
    return `<div class="poLine"><div class="poTop"><select name="item" required><option value="">${l.item ? `"${esc(l.item)}" is not in Items: choose` : 'Choose item'}</option>${goods.map(i => `<option${i === found ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select><button type="button" data-drop aria-label="Remove item">✕</button></div>
      <textarea name="description" rows="3" placeholder="Description">${esc(l.description || found?.description || '')}</textarea>
      <div class="poNums"><label>HSN/SAC<input name="hsn" value="${esc(l.hsn || '')}"></label><label>Qty<input name="qty" type="number" step="any" min="0.01" required value="${l.qty || ''}"></label><label>Unit<input name="unit" value="${esc(l.unit || found?.unit || '')}"></label><label>Rate<input name="rate" type="number" step="any" min="0" value="${l.rate ?? ''}"></label><label>Amount<input name="amount" type="number" step="any" readonly></label></div></div>`;
  };
  d.innerHTML = `<form><b>Purchase order: check before adding stock</b><div class="poCols">
    <div class="poDoc">${pages.map(p => `<img src="${p}" alt="Purchase order page">`).join('')}</div>
    <div>
      <label>Add stock to warehouse<select name="warehouse" required><option value="">Choose</option>${whList().map(w => `<option value="${w}"${w === data.warehouse ? ' selected' : ''}>${locName(w)}</option>`).join('')}</select></label>
      ${PO_FIELDS.map(([k, label, type]) => `<label>${label}${type === 'area' ? `<textarea name="${k}" rows="3">${esc(data[k] || '')}</textarea>` : `<input name="${k}" type="${type || 'text'}" value="${esc(data[k] || '')}"${['number', 'date', 'vendor'].includes(k) ? ' required' : ''}>`}</label>`).join('')}
      <h3>Items</h3><div data-lines>${(data.lines.length ? data.lines : [{}]).map(line).join('')}</div>
      <button type="button" data-more>+ Add item</button>
      <p class="poSum"></p>
      <p class="bad" role="alert"></p>
      <div class="actions"><button type="submit" class="primary">Save and add stock</button><button type="button" data-x>Cancel</button></div>
    </div></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
  const form = d.querySelector('form'), msg = d.querySelector('[role=alert]');
  const val = (el, n) => el.querySelector(`[name=${n}]`).value.trim();
  const tally = () => {
    let total = 0;
    d.querySelectorAll('.poLine').forEach(el => { const a = round((+val(el, 'qty') || 0) * (+val(el, 'rate') || 0)); el.querySelector('[name=amount]').value = a || ''; total += a });
    total = round(total);
    const off = data.subTotal && Math.abs(total - data.subTotal) > 1;
    d.querySelector('.poSum').innerHTML = `<b>Items total ${money(total)}</b>${data.total ? ` · PDF total ${money(data.total)}` : ''}${off ? ` <span class="bad">Items do not add up to the PDF sub total (${money(data.subTotal)}). Check the quantities.</span>` : ''}`;
    return total;
  };
  tally();
  form.addEventListener('input', tally);
  form.addEventListener('click', e => { const x = e.target.closest('[data-drop]'); if (x) { x.closest('.poLine').remove(); tally() } });
  d.querySelector('[data-more]').onclick = () => d.querySelector('[data-lines]').insertAdjacentHTML('beforeend', line());
  d.querySelector('[data-x]').onclick = () => d.close();
  form.onsubmit = e => {
    e.preventDefault(); msg.textContent = '';
    const lines = [...d.querySelectorAll('.poLine')].map(el => ({ item: val(el, 'item'), description: val(el, 'description'), hsn: val(el, 'hsn'), qty: +val(el, 'qty'), unit: val(el, 'unit'), rate: +val(el, 'rate') || 0, amount: +val(el, 'amount') || 0 }));
    if (!lines.length) return msg.textContent = 'Add at least one item.';
    const rec = { id: 'po' + Date.now() };
    PO_FIELDS.forEach(([k]) => rec[k] = form.elements[k].value.trim());
    if ((db.purchases || []).some(p => sameName(p.number, rec.number))) return msg.textContent = rec.number + ' is already uploaded, so its stock was not added again.';
    Object.assign(rec, { warehouse: form.elements.warehouse.value, lines, total: tally(), pdfTotal: data.total || 0, by: user.name, savedOn: day(0), savedAt: stamp(), file: fileData, fileName });
    (db.purchases ||= []).push(rec);
    lines.forEach((l, n) => addMove({ id: `po-${rec.id}-${n}`, kind: 'In', item: l.item, warehouse: rec.warehouse, qty: l.qty, ref: rec.id, note: `${rec.number} · ${rec.vendor}` }));
    save(); d.close(); invTab = 'Purchase Orders'; inventoryPage();
  };
}
function poListHtml() {
  const list = (db.purchases || []).filter(p => myWhs().includes(p.warehouse)).slice().reverse();
  return `<div class="card scroll"><table><tr><th>PO no.</th><th>Date</th><th>Vendor</th><th>Warehouse</th><th>Items</th><th class="num">Total</th></tr>${
    list.map(p => `<tr><td><button type="button" class="invName" data-po="${p.id}"><b>${esc(p.number)}</b></button></td><td>${esc(fmt(p.date))}</td><td>${esc(p.vendor)}</td><td>${esc(locName(p.warehouse))}</td><td>${esc((p.lines || []).map(l => `${l.item} × ${l.qty}`).join(', '))}</td><td class="num">${money(p.total)}</td></tr>`).join('') || '<tr><td class="mute" colspan="6">No purchase orders uploaded yet.</td></tr>'
  }</table></div>`;
}
function poView(id) {
  const p = (db.purchases || []).find(x => x.id === id); if (!p) return;
  const d = document.createElement('dialog'); d.className = 'readyDlg invDlg';
  d.innerHTML = `<form method="dialog"><b>${esc(p.number)}</b>
    <div class="poInfo">${[['warehouse', 'Warehouse'], ...PO_FIELDS].map(([k, label]) => `<div><span class="mute">${label}</span><span>${esc(k === 'warehouse' ? locName(p[k]) : fmt(p[k] || '—'))}</span></div>`).join('')}
      <div><span class="mute">Uploaded by</span><span>${esc(who(p.by))}, ${esc(fmt(p.savedOn))} ${esc(fmtTime(p.savedAt))}</span></div></div>
    <div class="scroll"><table><tr><th>Item &amp; Description</th><th>HSN/SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr>${(p.lines || []).map(l => `<tr><td><b>${esc(l.item)}</b><div class="mute poDesc">${esc(l.description)}</div></td><td>${esc(l.hsn)}</td><td class="num">${l.qty} ${esc(l.unit)}</td><td class="num">${money(l.rate)}</td><td class="num">${money(l.amount)}</td></tr>`).join('')}<tr class="sum"><td colspan="4">Total</td><td class="num">${money(p.total)}</td></tr></table></div>
    <div class="actions">${p.file ? `<a class="btn" href="${esc(p.file)}" download="${esc(p.fileName || p.number + '.pdf')}">↓ Original PDF</a>` : ''}<button>Close</button></div></form>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove();
}

// someone else changed something: draw the page again, but never under a person who is busy on it
let staleScreen = false;
function redraw() {
  if (!staleScreen) return;
  const busyNow = document.querySelector('dialog[open], details.alerts[open], .dropList:not([hidden])') || /\/(new|edit)\b/.test(location.hash)
    || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)
    || [...document.querySelectorAll('#main input:not([type=file]):not([type=hidden]), #main textarea')].some(i => i.value !== i.defaultValue);
  if (busyNow) return; // tried again shortly
  staleScreen = false;
  sortPeople();
  const y = scrollY; route(); scrollTo(0, y);
}
addEventListener('data-changed', () => { staleScreen = true; redraw() });
setInterval(redraw, 3000);
