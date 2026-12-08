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
    const quote = { id: 'demo-q' + i, number: pad('EST', db.quotes), date: day(-13 + i), customer: l.name, owner: l.owner, lines, discount: 0, status: l.stage === 'Won' ? 'Accepted' : 'Sent' };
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
    // group two-product documents under headings
    if (d.lines.length > 1 && !d.lines.some(l => l.header !== undefined)) {
      const head = header => ({ header, qty: 0, rate: 0, tax: 0 });
      d.lines = [head('Main order'), d.lines[0], head('Additional items'), ...d.lines.slice(1)];
    }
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
