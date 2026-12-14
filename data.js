// Sample data only. Customers, vendors and staff are fictional; products and prices are from acp2u.in.
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') };
const line = (item, qty, rate, tax = 0) => ({ item, qty, rate, tax });
const DEMO_PASSWORD = 'demo123';
const SEED = {
  users: [['Owner','Super Admin'],['Asha Admin','Admin'],['Sunil Manager','Sales Manager'],['Priya Exec','Sales Executive'],['Ravi Exec','Sales Executive'],['Meera Marketing','Marketing'],['Dev Dispatch','Order Dispatch'],['Anil Accounts','Accounts'],['Omar Ops','Operations'],['Harsh Head','Sample Head'],['Sion Team','Sion Dispatch'],['Bhiwandi Team','Bhiwandi Dispatch']]
    .map(([name, role], i) => ({ id: 'u' + i, name, role, status: 'Active' })),
  items: [['Anion Chip Panty Liner 180mm (20 pads)',95],['Bamboo Cotton Napkin Big Box (40 pcs)',258],['Bamboo Cotton Napkin XL 290mm (10 pads)',85],['Bamboo Cotton Napkin XXL 320mm (10 pads)',95],['Cotton Napkin XL 280mm (6 pads)',30],['Cotton Napkin XXL 320mm (6 pads)',35],['Anion Chip Napkin Trifold (40 pads)',199]]
    .map(([name, rate], i) => ({ id: 'i' + i, name, type: 'Goods', unit: 'pkt', hsn: '9619', rate, cost: 0, tax: 0, description: '' })),
  customers: [
    { id: 'c1', name: 'Sample Pharma', type: 'Business', phone: '9000000001', email: '', state: 'Maharashtra', gstin: '', address: 'Mumbai', owner: 'Priya Exec' },
    { id: 'c2', name: 'Demo Hygiene Distributors', type: 'Business', phone: '9000000002', email: '', state: 'Tamil Nadu', gstin: '', address: 'Chennai', owner: 'Ravi Exec' },
    { id: 'c3', name: 'Test Customer', type: 'Individual', phone: '9000000003', email: '', state: 'Maharashtra', gstin: '', address: '', owner: 'Priya Exec' }],
  leads: [
    { id: 'l1', name: 'Example Retail Mart', phone: '9000000011', source: 'IndiaMART', segment: 'Bulk / B2B', stage: 'New', followup: day(0), owner: 'Priya Exec', notes: '' },
    { id: 'l2', name: 'Example Women Trust', phone: '9000000012', source: 'Website', segment: 'NGO / Govt', stage: 'Quotation Sent', followup: day(2), owner: 'Ravi Exec', notes: '' }],
  quotes: [{ id: 'q1', number: 'EST-0001', date: day(-6), customer: 'Sample Pharma', status: 'Draft', owner: 'Priya Exec', lines: [line('Cotton Napkin XL 280mm (6 pads)', 200, 30)], discount: 0 }],
  salesorders: [{ id: 's1', number: 'SO-0001', date: day(-4), customer: 'Demo Hygiene Distributors', status: 'Confirmed', owner: 'Ravi Exec', lines: [line('Bamboo Cotton Napkin Big Box (40 pcs)', 50, 258)], discount: 0 }],
  invoices: [{ id: 'v1', number: 'INV-0001', date: day(-10), due: day(-3), customer: 'Sample Pharma', status: 'Sent', owner: 'Priya Exec', lines: [line('Anion Chip Napkin Trifold (40 pads)', 40, 199)], discount: 0 }],
  challans: [],
  samples: [
    { id: 'smp1', number: 'SMP-0001', date: day(-1), customer: 'Sample Pharma', status: 'Pending Approval', sampleType: 'Paid', deliveryStatus: 'Not Dispatched', owner: 'Priya Exec', lines: [line('Cotton Napkin XL 280mm (6 pads)', 10, 30)], discount: 0, reference: 'EST-0001', subject: 'Sample pack for clinic evaluation' },
    { id: 'smp2', number: 'SMP-0002', date: day(-2), customer: 'Demo Hygiene Distributors', status: 'Approved', deliveryStatus: 'Shipped', courier: 'BlueDart', tracking: 'BD-448210', followup: day(0), callReason: 'Confirm sample parcel delivered & ask feedback', owner: 'Priya Exec', lines: [line('Anion Chip Panty Liner 180mm (20 pads)', 5, 95)], discount: 0, reference: 'Direct sample', subject: 'Approved sample batch', approved: { by: 'Dev Dispatch', role: 'Order Dispatch', date: day(0), seen: false, popupShown: false } }
  ],
  reminders: [],
  payments: [{ id: 'p1', number: 'PAY-0001', date: day(-2), invoice: 'INV-0001', customer: 'Sample Pharma', mode: 'Bank Transfer', amount: 3000, reference: '' }],
  creditnotes: [],
  vendors: [{ id: 'n1', name: 'Sample Packaging Supplier', phone: '9000000021', email: '', gstin: '', address: '' }],
  bills: [{ id: 'b1', number: 'BILL-0001', date: day(-5), due: day(10), vendor: 'Sample Packaging Supplier', amount: 8500, status: 'Unpaid' }],
  expenses: [{ id: 'e1', date: day(-3), category: 'Transport', vendor: '', amount: 1200, mode: 'Cash', notes: '' }],
  settings: [{ id: 'org', company: 'Ami Care Products', gstin: '27AZMPM7781M1ZD', state: 'Maharashtra', phone: '8779818208 / 7718086678', address: 'Office no. 24, Gold Filled Plaza, Ground Floor, Sion Bandra Link Road, Opp pearl Residency, Sion West, Mumbai, Maharashtra 400017', bank: 'AMI CARE PRODUCTS\nA/C No - 032005004863\nIFSC - ICIC0000320\nUPI - amicareproducts.ibz@icici\nAccount Type - Current A/c\nBranch - Mahim, Mumbai - 400016', discountLimit: 10 }]
};

(() => {
  // [business, state, city, source, segment, how far the deal has gone 0-7, item index, qty]
  const deals = [
    ['Greenleaf Medicals','Maharashtra','Pune','IndiaMART','Bulk / B2B',7,1,120],
    ['Lotus Care Pharmacy','Tamil Nadu','Madurai','Website','Bulk / B2B',7,2,300],
    ['Sakhi Women Foundation','Maharashtra','Nashik','Referral','NGO / Govt',7,4,1000],
    ['Bright Mart Retail','Gujarat','Surat','Instagram','Bulk / B2B',6,3,250],
    ['Nila Distributors','Tamil Nadu','Coimbatore','IndiaMART','Bulk / B2B',6,6,150],
    ['City Girls Hostel','Karnataka','Bengaluru','Phone','Bulk / B2B',5,5,400],
    ['Anand General Stores','Maharashtra','Thane','Facebook','Bulk / B2B',5,0,100],
    ['Shakti Wellness Hub','Delhi','Delhi','Website','Bulk / B2B',4,1,80],
    ['Udaan School Trust','Kerala','Kochi','Referral','NGO / Govt',3,4,600],
    ['Metro Health Supplies','Telangana','Hyderabad','IndiaMART','Bulk / B2B',2,6,90],
    ['Kavya Sharma','Maharashtra','Mumbai','Free Sample','B2C',2,3,5],
    ['Riverside Chemists','Gujarat','Vadodara','Phone','Bulk / B2B',1,2,200],
    ['Meena Iyer','Tamil Nadu','Chennai','Instagram','B2C',0,0,3],
    ['Prime Corporate Services','Maharashtra','Navi Mumbai','Website','Bulk / B2B',0,6,70]];
  const stages = ['New','Contacted','Quotation Sent','Negotiation','Won','Won','Won','Won'];
  const no = (p, list) => p + '-' + String(list.length + 1).padStart(4, '0');
  deals.forEach(([name, state, city, source, segment, step, item, qty], i) => {
    const owner = i % 2 ? 'Ravi Exec' : 'Priya Exec', it = SEED.items[item], phone = '90000001' + String(i).padStart(2, '0');
    const lines = () => [line(it.name, qty, it.rate), ...(i % 3 === 0 ? [line(SEED.items[(item + 1) % 7].name, Math.ceil(qty / 4), SEED.items[(item + 1) % 7].rate)] : [])];
    const start = -75 + i * 5, base = { customer: name, owner, discount: i % 4 === 0 ? 5 : 0 };
    const add = (key, p, offset, more) => { const r = { id: key + i, number: no(p, SEED[key]), date: day(Math.min(0, start + offset)), ...base, lines: lines(), ...more }; SEED[key].push(r); return r };
    SEED.leads.push({ id: 'lead' + i, name, phone, source, segment, stage: stages[step], followup: step < 4 ? day(i % 4 - 1) : '', owner,
      notes: 'Interested in ' + it.name + ', about ' + qty + ' packets.' });
    if (step < 1) return;
    SEED.customers.push({ id: 'cust' + i, name, type: segment === 'B2C' ? 'Individual' : 'Business', phone, email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', state, gstin: '', address: city, owner });
    if (step < 2) return;
    add('quotes', 'EST', 2, { status: step >= 4 ? 'Accepted' : 'Draft' });
    if (step < 4) return;
    add('salesorders', 'SO', 5, { status: step >= 6 ? 'Closed' : 'Confirmed' });
    if (step < 5) return;
    add('challans', 'DC', 7, { status: step >= 6 ? 'Delivered' : 'Shipped', courier: i % 2 ? 'Delhivery' : 'Shiprocket', tracking: 'DEMO' + (48210 + i) });
    const inv = add('invoices', 'INV', 8, { status: 'Sent', due: day(Math.min(0, start + 8) + 15) });
    if (step < 6) return;
    const gross = lines().reduce((s, l) => s + l.qty * l.rate, 0) * (1 - base.discount / 100);
    SEED.payments.push({ id: 'pay' + i, number: no('PAY', SEED.payments), date: day(Math.min(0, start + 14)), invoice: inv.number, customer: name,
      mode: ['Bank Transfer','UPI','Cheque'][i % 3], amount: Math.round(gross * (step === 7 ? 1 : 0.5) * 100) / 100, reference: 'DEMO-TXN-' + (100 + i) });
  });
  SEED.creditnotes.push({ id: 'cn1', number: 'CN-0001', date: day(-3), invoice: SEED.invoices.at(-1).number, customer: SEED.invoices.at(-1).customer, amount: 200, reason: 'Damaged packets in transit' });
  [['Raw Material',42000],['Packaging',9800],['Marketing',6500],['Salary',55000],['Rent',18000]].forEach(([category, amount], i) =>
    SEED.expenses.push({ id: 'exp' + i, date: day(-5 - i * 17), category, vendor: i < 2 ? 'Sample Packaging Supplier' : '', amount, mode: 'Bank Transfer', notes: 'Demo entry' }));
  SEED.items.forEach(x => { x.cost = Math.round(x.rate * 0.6); x.description = x.name + ', SoftCozi brand.' });
})();

// extra demo leads: three in every stage
(() => {
  const names = ['Aarogya Medical','Blossom Boutique','Cura Pharmacy','Disha Foundation','Everyday Needs','Fatima Shaikh','Gayatri Stores','Harmony Hostel','Indus Traders','Jyoti Mahila Mandal','Krishna Chemists','Lakshmi Agencies','Mitra Clinic','Neha Verma','Orchid Wellness','Pragati School','Quality Bazaar','Rainbow NGO','Sunrise Distributors','Tulsi Medicals','Uma Enterprises','Vidya College','Wellspring Mart','Xavier Institute','Yashoda Hospital','Zenith Retail','Amber Supermarket','Bhakti Trust','Coral Pharma','Deepa Nair','Ekta Society','Flora Cosmetics','Ganga Wholesale','Hope Care Centre','Ira Collections','Janani Maternity','Kiran Provisions','Lotus Ladies Gym','Madhuri Joshi'];
  const stages = ['New','Contacted','Interested','Not Connected','In Future','Requirement','Sample Sent','Quotation Sent','Negotiation','Won','Lost','No Requirement','WDS'];
  const reasons = { 'Interested': ['Wants bulk price list','Liked the sample quality','Asked for XXL size rates'], 'Lost': ['Chose a cheaper supplier','Price too high','Went with another brand'],
    'No Requirement': ['Already has enough stock','Does not sell hygiene products','Not buying this year'], 'WDS': ['Demo reason A','Demo reason B','Demo reason C'],
    'Requirement': ['Needs 500 packets of XL 280mm every month','Wants 200 boxes of panty liners with own branding','Needs XXL 320mm, first order 1000 packets'] };
  const closed = ['Won','Lost','No Requirement','WDS'];
  names.forEach((name, i) => {
    const stage = stages[i % 13], n = Math.floor(i / 13);
    SEED.leads.push({ id: 'more' + i, name, phone: '90000002' + String(i).padStart(2, '0'), stage,
      source: ['Website','IndiaMART','Instagram','Facebook','Phone','Free Sample','Referral'][(i * 3) % 7],
      segment: ['Bulk / B2B','B2C','NGO / Govt'][(i + n) % 3], owner: i % 2 ? 'Ravi Exec' : 'Priya Exec', reason: reasons[stage]?.[n] || '', notes: 'Demo enquiry.',
      // some open leads have no reminder yet, so the empty bell shows
      followup: closed.includes(stage) || (['New','Contacted'].includes(stage) && n === 2) ? '' : day((i % 9) - 2) });
  });
})();

// credit notes on already-paid invoices, so some customers have unused credit
[['Greenleaf Medicals', 1500], ['Lotus Care Pharmacy', 750]].forEach(([customer, amount], i) => {
  const inv = SEED.invoices.find(x => x.customer === customer);
  SEED.creditnotes.push({ id: 'cr' + i, number: 'CN-000' + (i + 2), date: day(-4), invoice: inv.number, customer, amount, reason: 'Returned stock after payment' });
});
