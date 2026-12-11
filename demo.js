// Fills the demo records with the fields the newer screens use. Only demo records are touched,
// only empty fields are filled, and no existing amount changes.
function refreshDemo() {
  if (db.demoV3) return;
  const isDemo = r => /^(q1|s1|v1|c[1-3])$|^(quotes|salesorders|invoices|challans|cust)[0-9]{1,3}$|^demo-/.test(r.id);
  const fill = (r, values) => Object.entries(values).forEach(([k, v]) => { if (r[k] === undefined || r[k] === '') r[k] = v });
  const shift = (date, n) => { const d = new Date(date + 'T00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') };
  const pad = (p, list) => `${p}-${String(Math.max(0, ...list.map(x => +x.number.split('-').pop() || 0)) + 1).padStart(4, '0')}`;

  // quotes and orders for the extra leads that say they have one
  db.leads.filter(l => /^more/.test(l.id) && ['Quotation Sent','Won'].includes(l.stage)).forEach((l, i) => {
    if (!db.customers.some(c => c.name === l.name))
      db.customers.push({ id: 'demo-c' + i, name: l.name, type: l.segment === 'B2C' ? 'Individual' : 'Business', phone: l.phone, email: '', state: ['Maharashtra','Tamil Nadu','Gujarat','Karnataka'][i % 4], gstin: '', address: ['Mumbai','Chennai','Surat','Mysuru'][i % 4], owner: l.owner });
    const item = db.items[i % db.items.length];
    const lines = [{ item: item.name, qty: 50 + i * 20, rate: +item.rate, tax: 0 }];
    const quote = { id: 'demo-q' + i, number: pad('EST', db.quotes), date: day(-13 + i), customer: l.name, owner: l.owner, lines, discount: 0, status: l.stage === 'Won' ? 'Accepted' : 'Draft' };
    db.quotes.push(quote);
    if (l.stage === 'Won') db.salesorders.push({ ...quote, id: 'demo-s' + i, number: pad('SO', db.salesorders), date: day(-12 + i), lines: structuredClone(lines), status: 'Confirmed' });
  });

  db.customers.filter(isDemo).forEach((c, i) => {
    const business = c.type !== 'Individual';
    fill(c, { company: business ? c.name : '', mobile: c.phone, email: c.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
      gstTreatment: business ? 'Unregistered Business' : 'Consumer', taxPref: 'Taxable', terms: ['Due on Receipt','Net 15','Net 30'][i % 3], language: 'English' });
    c.billing ??= { street: `Shop ${i + 11}, Market Road`, city: c.address, state: c.state, country: 'India', pin: String(400001 + i * 37) };
    c.shipping ??= { ...c.billing };
    c.contacts ??= business ? [{ salutation: 'Ms.', first: 'Demo', last: 'Contact', email: '', mobile: c.phone }] : [];
  });

  ['quotes','salesorders','invoices'].forEach(k => db[k].filter(isDemo).forEach((d, i) => {
    const sameCustomer = list => db[list].find(x => x.customer === d.customer);
    fill(d, { notes: DOC_NOTES, terms: DOC_TERMS, subject: `Supply of SoftCozi products to ${d.customer}`, taxType: 'TDS' });
    if (k === 'quotes') fill(d, { reference: ['IndiaMART enquiry','Website enquiry','Phone enquiry'][i % 3], expiry: shift(d.date, 15) });
    if (k === 'salesorders') fill(d, { reference: sameCustomer('quotes')?.number || 'Direct order', shipment: shift(d.date, 5), payTerms: 'Due on Receipt', delivery: ['Courier','Transport (TOPAY)'][i % 2] });
    if (k === 'invoices') fill(d, { reference: sameCustomer('salesorders')?.number || '', payTerms: 'Net 15' });
    // one plain list of items, no headings
    d.lines = d.lines.filter(l => l.header === undefined);
  }));
  db.challans.filter(isDemo).forEach(c => c.lines = c.lines.filter(l => l.header === undefined));

  // lead values and items agree with their documents
  db.leads.filter(l => /^(more|lead)/.test(l.id)).forEach(l => {
    const quote = db.quotes.find(q => q.customer === l.name), order = db.salesorders.find(s => s.customer === l.name);
    if (l.stage === 'Quotation Sent' && quote) Object.assign(l, { amount: totals(quote).total, items: [] });
    if (l.stage === 'Won' && order) l.items = order.lines.filter(x => x.item).map(x => ({ item: x.item, qty: x.qty }));
  });
  db.demoV3 = [];
  save();
}

// Demo data for the Production flow, issues, reminders, reject / decline / status features.
function refreshDemoV4() {
  if (db.demoV4) return;
  const D = db, shift = n => day(n), ph = (label, hue) => { const c = document.createElement('canvas'); c.width = 360; c.height = 240; const g = c.getContext('2d'); g.fillStyle = `hsl(${hue},45%,82%)`; g.fillRect(0, 0, 360, 240); g.fillStyle = `hsl(${hue},45%,30%)`; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText(label, 180, 125); return c.toDataURL('image/jpeg', 0.5) };
  const photo = (label, hue, by, d) => ({ src: ph(label, hue), by, date: shift(d), time: '11:30 am' });
  const so = D.salesorders.filter(o => /^(s1|demo-s|salesorders)/.test(o.id)).sort((a, b) => a.number.localeCompare(b.number));
  const pick = i => so[i];
  const set = (o, status, prod) => { if (o) { o.status = status; o.prod = prod } };
  // production stages, one order per stage
  set(pick(0), 'Draft', {});
  set(pick(1), 'Sent for Approval', { sentBy: pick(1)?.owner || 'Priya Exec', sentDate: shift(-1) });
  set(pick(2), 'Approved', { sentBy: 'Priya Exec', sentDate: shift(-3), approvedBy: 'Omar Ops', approvedDate: shift(-2), photos: { ready: [photo('Ready Qty', 330, 'Dev Dispatch', -1)] }, details: {} });
  set(pick(3), 'Dispatched', { sentBy: 'Priya Exec', sentDate: shift(-6), approvedBy: 'Omar Ops', approvedDate: shift(-5), dispatchedBy: 'Dev Dispatch', dispatchedDate: shift(-3),
    photos: { ready: [photo('Ready Qty', 330, 'Dev Dispatch', -4)], bundle: [photo('Bundle', 260, 'Dev Dispatch', -4)], transport: [photo('At Transport', 200, 'Dev Dispatch', -3)], lr: [photo('LR Receipt', 40, 'Dev Dispatch', -3)] }, details: { ready: '120 cartons packed, 40 pads each', lr: 'Porter LR 55821, expected in 3 days' } });
  set(pick(4), 'Delivered', { sentBy: 'Ravi Exec', sentDate: shift(-12), approvedBy: 'Omar Ops', approvedDate: shift(-11), dispatchedBy: 'Dev Dispatch', dispatchedDate: shift(-9), deliveredBy: 'Omar Ops', deliveredDate: shift(-6),
    photos: { ready: [photo('Ready Qty', 330, 'Dev Dispatch', -10)], bundle: [photo('Bundle', 260, 'Dev Dispatch', -10)], transport: [photo('At Transport', 200, 'Dev Dispatch', -9)], lr: [photo('LR Receipt', 40, 'Dev Dispatch', -9)] }, details: { ready: '80 cartons ready', lr: 'DTDC LR 7791 delivered' } });
  set(pick(5), 'Rejected', { sentBy: 'Priya Exec', sentDate: shift(-4), rejected: { by: 'Omar Ops', date: shift(-3), reason: 'Quantity does not match the quote' } });
  set(pick(6), 'Cancelled', {});
  // issues, some ongoing and some resolved
  const iss = (o, text, by, role, status, resolver, d) => o && D.issues.push({ id: 'iss-demo-' + D.issues.length, soId: o.id, so: o.number, customer: o.customer, text, by, role, date: shift(d), time: '10:15 am', status,
    log: status === 'Completed' ? [{ by: resolver, date: shift(d + 1), time: '04:40 pm', action: 'Resolved', note: 'Called the transporter, got the correct LR number and re-sent the corrected receipt to the customer' }] : [] });
  iss(pick(3), '2 cartons arrived damaged at the transport office', 'Priya Exec', 'Sales Executive', 'Ongoing', '', -1);
  iss(pick(2), 'Customer asked to change the delivery address', 'Sunil Manager', 'Sales Manager', 'Ongoing', '', 0);
  iss(pick(4), 'LR number was written wrong on the receipt', 'Ravi Exec', 'Sales Executive', 'Completed', 'Omar Ops', -8);
  // quotes: one declined, one cloned-style draft
  const q = D.quotes.filter(x => /^(q1|demo-q|quotes)/.test(x.id)); if (q[0]) q[0].status = 'Declined'; if (q[1]) q[1].status = 'Draft';
  // invoices: manual status, a reject with note, an overdue 30+ day invoice
  const inv = D.invoices.filter(x => /^(inv|demo-i|invoices)/.test(x.id) || true).sort((a, b) => a.number.localeCompare(b.number));
  if (inv[1] && !inv[1].payStatus) inv[1].payStatus = 'Outstanding';
  if (inv[2] && !inv[2].payStatus) inv[2].payStatus = 'Partial';
  if (inv[3] && !inv[3].rejected) inv[3].rejected = { reason: 'Payment pending', by: 'Anil Accounts', role: 'Accounts', date: shift(-2) };
  if (inv[4]) Object.assign(inv[4], { remindOn: shift(0), remindTime: '16:00', remindReason: 'Call accounts for the pending payment' });
  // reminders with times, and a call log
  const lead = D.leads.filter(l => l.followup && !['Won', 'Lost', 'No Requirement'].includes(l.stage));
  lead.slice(0, 5).forEach((l, i) => { l.followupTime = ['09:30', '11:00', '14:15', '16:45', '18:00'][i]; l.followup = shift([0, 0, 1, 2, -1][i]) });
  D.reminders.push(
    { id: 'rem-demo-1', owner: 'Priya Exec', done: false, title: 'Send revised price list to Bright Mart', date: shift(0), time: '12:30', reason: 'They asked for bulk rates' },
    { id: 'rem-demo-2', owner: 'Owner', done: false, title: 'Review monthly stock with operations', date: shift(2), time: '10:00', reason: 'Month-end check' },
    { id: 'rem-demo-3', owner: 'Ravi Exec', done: true, title: 'Courier follow-up for SO-0004', date: shift(-2), time: '15:00', reason: 'LR not received' });
  if (lead[0]) D.reminderLog.push({ id: 'rl-demo-1', kind: 'leads', recId: lead[0].id, date: shift(-1), time: '11:20 am', by: 'Priya Exec', status: 'New → Interested', note: 'Customer asked for the price list', next: { date: shift(0), time: '09:30', reason: 'Waiting for price list' } });
  D.demoV4 = [];
  save();
}


function refreshDemoV5() {
  if (db.demoV5) return;
  const so = db.salesorders.filter(o => /^(s1|demo-s|salesorders)/.test(o.id)).sort((a, b) => a.number.localeCompare(b.number));
  const mk = (o, tweak, by) => { if (!o || !o.prod) return; const lines = (o.lines || []).filter(l => l.item).map((l, i) => ({ item: l.item, ordered: +l.qty, checked: true, code: 'AC-' + (5550 + i), total: +l.qty + (tweak && i === 0 ? -tweak : 0), perBag: 50, perBundle: 8, weight: 12 }));
    const diff = lines.filter(x => +x.total !== +x.ordered).map(x => x.item + ': ordered ' + x.ordered + ', ready ' + x.total);
    o.prod.ready = { date: o.prod.approvedDate || day(0), by, at: '11:45 am', lines, mismatch: diff.length > 0, diff };
    (o.prod.details ||= {}).ready = lines.map(x => x.item + ': ' + x.total + ' pcs (' + x.code + ')').join('\n'); };
  mk(so[2], 20, 'Omar Ops'); mk(so[3], 0, 'Omar Ops'); mk(so[4], 0, 'Omar Ops');
  db.demoV5 = []; save();
}

function refreshDemoV6() { if (db.demoV6) return; const so = db.salesorders.filter(o => o.prod?.photos?.lr?.length); so.forEach((o, i) => { o.prod.lr = { courier: ['VRL', 'DTDC'][i % 2], tracking: '111008' + (4187 + i), booked: o.prod.dispatchedDate || day(-3), from: 'Bhiwandi', to: 'Hyderabad', articles: 26, aWeight: 812, cWeight: 820, freight: 6702, delivery: day(2 - i), by: 'Dev Dispatch', date: o.prod.dispatchedDate || day(-3) } }); db.demoV6 = []; save() }

// extra draft quotes and draft sales orders so the lists and the approval flow have something to work with
function refreshDemoV7() {
  if (db.demoV7) return;
  const nextNo = (p, list) => `${p}-${String(Math.max(0, ...list.map(x => +x.number.split('-').pop() || 0)) + 1).padStart(4, '0')}`;
  const custs = db.customers.filter(c => c.name && !/^Sample/.test(c.name)), items = db.items.filter(i => +i.rate > 0), owners = ['Priya Exec', 'Ravi Exec'];
  for (let i = 0; i < 6; i++) {
    const c = custs[(i * 3 + 1) % custs.length], it = items[i % items.length], it2 = items[(i + 3) % items.length], owner = owners[i % 2];
    const lines = [{ item: it.name, qty: 40 + i * 25, rate: +it.rate, tax: 0 }, ...(i % 2 ? [{ item: it2.name, qty: 20 + i * 5, rate: +it2.rate, tax: 0 }] : [])];
    const base = { customer: c.name, owner, discount: 0, status: 'Draft', lines };
    db.quotes.push({ ...base, id: 'dq' + i, number: nextNo('EST', db.quotes), date: day(-i), expiry: day(14 - i) });
    db.salesorders.push({ ...base, id: 'ds' + i, number: nextNo('SO', db.salesorders), date: day(-i), lines: structuredClone(lines) });
  }
  db.demoV7 = []; save();
}

// demo PAN cards for every customer (a drawn sample card, not a real document)
function refreshDemoV8() {
  if (db.demoV8) return;
  const mk = (num, name, dob) => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 380; const g = c.getContext('2d');
    g.fillStyle = '#dbe7f5'; g.fillRect(0, 0, 600, 380); g.fillStyle = '#1b4f8a'; g.fillRect(0, 0, 600, 56);
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('INCOME TAX DEPARTMENT  ·  SAMPLE', 24, 36);
    g.fillStyle = '#222'; g.font = '16px sans-serif'; g.fillText('Permanent Account Number', 24, 110);
    g.font = 'bold 34px monospace'; g.fillText(num, 24, 154);
    g.font = '15px sans-serif'; g.fillText('Name', 24, 205); g.font = 'bold 20px sans-serif'; g.fillText(name.toUpperCase().slice(0, 34), 24, 232);
    g.font = '15px sans-serif'; g.fillText('Date of birth / incorporation', 24, 280); g.font = 'bold 20px sans-serif'; g.fillText(dob.split('-').reverse().join('/'), 24, 308);
    g.fillStyle = '#9db6d4'; g.fillRect(440, 90, 130, 150);
    return c.toDataURL('image/jpeg', 0.7);
  };
  db.customers.forEach((c, i) => {
    if (c.panCard) return;
    const L = (c.name.toUpperCase().replace(/[^A-Z]/g, '') + 'XXXXX').slice(0, 4), t = /pvt|ltd|trust|foundation|mandal|hostel|school/i.test(c.name) ? 'C' : 'P';
    const num = 'ABCDEFGHJK'[i % 10] + L + String(1000 + (i * 737) % 9000) + 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(i * 5) % 24];
    const n2 = num.slice(0, 3) + t + num.slice(4), dob = `${2000 - (i % 25) - (t === 'C' ? 0 : 15)}-${String(1 + i % 12).padStart(2, '0')}-${String(1 + (i * 3) % 28).padStart(2, '0')}`;
    c.panCard = { number: n2, name: c.name, dob, father: t === 'P' ? 'Demo Father' : '', src: mk(n2, c.name, dob), by: user?.name || 'Owner', date: day(0) };
    c.pan = n2;
  });
  db.demoV8 = []; save();
}

