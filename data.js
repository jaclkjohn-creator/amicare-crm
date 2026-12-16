// Sample data only. Customers, vendors and staff are fictional; products and prices are from acp2u.in.
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') };
const line = (item, qty, rate, tax = 0) => ({ item, qty, rate, tax });
const DEMO_PASSWORD = 'demo123';
const SEED = {
  users: [['Rakesh Shah','Super Admin'],['Asha Patel','Admin'],['Sunil Mehta','Sales Manager'],['Priya Sharma','Sales Executive'],['Ravi Verma','Sales Executive'],['Meera Nair','Marketing'],['Dev Joshi','Order Dispatch'],['Anil Gupta','Accounts'],['Omar Khan','Operations'],['Harsh Desai','Sample Head'],['Sameer Pawar','Sion Dispatch'],['Kiran Patil','Bhiwandi Dispatch']]
    .map(([name, role], i) => ({ id: 'u' + i, name, role, status: 'Active' })),
  // from the company price list (Acp Item.xlsx)
  items: [
    {"id":"acp1","name":"Cotton White Maxi 280mm Trifold XL","type":"Goods","unit":"Piece","hsn":"96190010","rate":2.5,"cost":0,"tax":0,"description":""},
    {"id":"acp2","name":"Cotton White Maxi 320mm Trifold XXL","type":"Goods","unit":"Piece","hsn":"96190010","rate":3,"cost":0,"tax":0,"description":""},
    {"id":"acp3","name":"Cotton White 240mm Straight Napkin XL","type":"Goods","unit":"Piece","hsn":"96190010","rate":3,"cost":0,"tax":0,"description":""},
    {"id":"acp4","name":"320mm Black Chip Sanitary Napkin","type":"Goods","unit":"pcs","hsn":"96190010","rate":3,"cost":0,"tax":0,"description":""},
    {"id":"acp5","name":"IMPORTED Pencil Pack Sanitary Napkin","type":"Goods","unit":"pcs","hsn":"96190010","rate":4.3,"cost":0,"tax":0,"description":"A Grade Sanitary Napkin\nSize - ___mm\nType - Double Wings"},
    {"id":"acp6","name":"360mm Pink Chip Double wing","type":"Goods","unit":"Piece","hsn":"96190010","rate":4.55,"cost":0,"tax":0,"description":"Pink Graphine Chip Sanitary Pad\nSize - 360mm\nType - Trifold\n1 Bundle - 6400pcs"},
    {"id":"acp7","name":"A1","type":"Goods","unit":"Piece","hsn":"96190010","rate":4.69,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Loose Pieces)\nSize - 280mm XL\nType - Trifold"},
    {"id":"acp8","name":"A2","type":"Goods","unit":"Piece","hsn":"96190010","rate":4.98,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Loose Pieces)\nSize - 320mm XXL \nType - Trifold"},
    {"id":"acp9","name":"A3","type":"Goods","unit":"Piece","hsn":"96190010","rate":4.59,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Loose Pieces) \nSize - 280mm XL \nType - Ultra Trifold"},
    {"id":"acp10","name":"A4","type":"Goods","unit":"Piece","hsn":"96190010","rate":4.74,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Loose Pieces) \nSize - 320mm XXL \nType - Ultra Trifold"},
    {"id":"acp11","name":"A5","type":"Goods","unit":"Piece","hsn":"96190010","rate":3.69,"cost":0,"tax":0,"description":"Cotton Sanitary Pad (Loose Pieces) \nSize - 280mm XL \nType - Maxi Straight"},
    {"id":"acp12","name":"A6","type":"Goods","unit":"Piece","hsn":"96190010","rate":3.79,"cost":0,"tax":0,"description":"Drynet Sanitary Pad (Loose Pieces) \nSize - 280mm XL \nType - Maxi Straight"},
    {"id":"acp13","name":"A7","type":"Goods","unit":"Piece","hsn":"96190010","rate":2.5,"cost":0,"tax":0,"description":"White Panty Liner (Loose Pieces) \nSize - 180mm S\nType - Ultra Trifold"},
    {"id":"acp14","name":"A8","type":"Goods","unit":"Piece","hsn":"96190010","rate":7.69,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Loose Pieces)\nSize - 280 mm XL\nType - Ultra Trifold"},
    {"id":"acp15","name":"A9","type":"Goods","unit":"Piece","hsn":"96190010","rate":8.69,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Loose Pieces)\nSize - 320mm XXL\nType - Ultra Trifold"},
    {"id":"acp16","name":"A11","type":"Goods","unit":"Packet","hsn":"96190010","rate":34,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Packet)\nSize - 280mm XL\nType - Trifold\nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp17","name":"A22","type":"Goods","unit":"Packet","hsn":"96190010","rate":36,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Packet)\nSize - 320mm XXL \nType - Trifold \nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp18","name":"A33","type":"Goods","unit":"Packet","hsn":"96190010","rate":33,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Packet) \nSize - 280mm XL \nType - Trifold \nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp19","name":"A44","type":"Goods","unit":"Packet","hsn":"96190010","rate":35,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Packet) \nSize - 320mm XXL \nType - Ultra Trifold \nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp20","name":"A55","type":"Goods","unit":"Packet","hsn":"96190010","rate":34,"cost":0,"tax":0,"description":"Cotton Sanitary Pad (Packet) \nSize - 280mm XL \nType - Maxi Straight\nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp21","name":"A66","type":"Goods","unit":"Packet","hsn":"96190010","rate":33,"cost":0,"tax":0,"description":"Drynet Sanitary Pad (Packet) \nSize - 280mm XL \nType - Maxi Straight\nPacking - 6pcs (Soft Cozi)"},
    {"id":"acp22","name":"A77","type":"Goods","unit":"Packet","hsn":"96190010","rate":22,"cost":0,"tax":0,"description":"White Panty Liner (Packet) \nSize - 180mm S\nType - Ultra Trifold\nPacking - 20pcs (Soft Cozi)"},
    {"id":"acp23","name":"A88","type":"Goods","unit":"Packet","hsn":"96190010","rate":74,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Packet)\nSize - 280 mm XL\nType - Ultra Trifold\nPacking - 10pcs (Soft Cozi)"},
    {"id":"acp24","name":"A99","type":"Goods","unit":"Packet","hsn":"96190010","rate":84,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Packet)\nSize - 320mm XXL\nType - Ultra Trifold\nPacking - 10pcs (Soft Cozi)"},
    {"id":"acp25","name":"A111","type":"Goods","unit":"Box","hsn":"96190010","rate":179,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Jumbo)\nSize - 280mm XL\nType - Trifold\nPacking - 40pcs (Soft Cozi Jumbo)"},
    {"id":"acp26","name":"A222","type":"Goods","unit":"Box","hsn":"96190010","rate":189,"cost":0,"tax":0,"description":"Anion Chip Sanitary Pad (Jumbo)\nSize - 320mm XXL \nType - Trifold \nPacking - 40pcs (Soft Cozi Jumbo)"},
    {"id":"acp27","name":"A333","type":"Goods","unit":"Box","hsn":"96190010","rate":159,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Jumbo) \nSize - 280mm XL \nType - Trifold \nPacking - 40pcs (Soft Cozi Jumbo)"},
    {"id":"acp28","name":"A444","type":"Goods","unit":"Box","hsn":"96190010","rate":169,"cost":0,"tax":0,"description":"Drynet Plain White Sanitary Pad (Jumbo) \nSize - 320mm XXL \nType - Ultra Trifold \nPacking - 40pcs (Soft Cozi Jumbo)"},
    {"id":"acp29","name":"A888","type":"Goods","unit":"Box","hsn":"96190010","rate":299,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Jumbo)\nSize - 280 mm XL\nType - Ultra Trifold\nPacking - 40pcs (Soft Cozi)"},
    {"id":"acp30","name":"A999","type":"Goods","unit":"Box","hsn":"96190010","rate":339,"cost":0,"tax":0,"description":"Bamboo Pink Chip Sanitary Pad (Jumbo)\nSize - 320mm XXL\nType - Ultra Trifold\nPacking - 40pcs (Soft Cozi)"},
    {"id":"acp31","name":"A1111","type":"Goods","unit":"Packet","hsn":"96190010","rate":11.85,"cost":0,"tax":0,"description":"Packing Anion Chip Sanitary Pad (Customized)\nSize - 280mm XL\nType - Trifold\nPacket - ___pcs\nPacking - White Poly with ____ Sticker"},
    {"id":"acp32","name":"A2222","type":"Goods","unit":"Packet","hsn":"96190010","rate":20,"cost":0,"tax":0,"description":"Packing Anion Chip Sanitary Pad (Customized)\nSize - 320mm XXL\nType - Trifold \nPacket - ___pcs\nPacking - White Poly with ____ Sticker"},
    {"id":"acp33","name":"A5555","type":"Goods","unit":"Packet","hsn":"96190010","rate":9.05,"cost":0,"tax":0,"description":"Cotton Sanitary Pad (Customized) \nSize - 280mm XL \nType - Maxi Straight\nPacket - ___pcs\nPacking - White Poly with ____ Sticker"},
    {"id":"acp34","name":"A7777","type":"Goods","unit":"Packet","hsn":"96190010","rate":50,"cost":0,"tax":0,"description":"Anion Chip Panty Liner (Customized)\nSize - 180mm S\nType - Trifold \nPacket -20pcs\nPacking - White Paper Packing"},
    {"id":"acp35","name":"A8888","type":"Goods","unit":"Packet","hsn":"96190010","rate":0,"cost":0,"tax":0,"description":"Bamboo Sanitary Pad (Customized)\nSize - 320mm XL\nType - Trifold\nPacket - ___pcs\nPacking - White Poly with ____ Sticker"},
    {"id":"acp36","name":"A9999","type":"Goods","unit":"Packet","hsn":"96190010","rate":42,"cost":0,"tax":0,"description":"Bamboo Sanitary Pad (Customized)\nSize - 320mm XXL\nType - Trifold \nPacket - ___pcs\nPacking - White Poly with ____ Sticker"},
    {"id":"acp37","name":"All Sanitary Pads","type":"Goods","unit":"Pack","hsn":"96190010","rate":0,"cost":0,"tax":0,"description":"All Variety Sanitary Pads\nQuantity - 2pcs Each"},
    {"id":"acp38","name":"COURIER CHARGES","type":"Service","unit":"Unit","hsn":"996812","rate":200,"cost":0,"tax":0,"description":""},
    {"id":"acp39","name":"TRANSPORT CHARGES","type":"Service","unit":"Unit","hsn":"996511","rate":300,"cost":0,"tax":0,"description":""},
    {"id":"acp40","name":"Packaging Charges","type":"Goods","unit":"Unit","hsn":"8432929","rate":50,"cost":0,"tax":0,"description":""},
    {"id":"acp41","name":"VISITING CARD","type":"Goods","unit":"Unit","hsn":"000000","rate":1.2,"cost":0,"tax":0,"description":""},
    {"id":"acp42","name":"Only Empty Pouch","type":"Goods","unit":"Packet","hsn":"000000","rate":1,"cost":0,"tax":0,"description":"1pc of Each Pouch (Pink, Blue & Green) total 3 Pouches"},
    {"id":"acp43","name":"Designing Charges (Custom Packet)","type":"Service","unit":"Unit","hsn":"998391","rate":4000,"cost":0,"tax":0,"description":""},
    {"id":"acp44","name":"Cylinder","type":"Goods","unit":"Unit","hsn":"84425090","rate":0,"cost":0,"tax":0,"description":""},
    {"id":"acp45","name":"Custom Poly Pouch","type":"Goods","unit":"pcs","hsn":"39231090","rate":0,"cost":0,"tax":0,"description":"Brand = \nSize = \nColor = \nPrinting Type ="},
    {"id":"acp46","name":"Baby Diaper","type":"Goods","unit":"pcs","hsn":"96190040","rate":365,"cost":0,"tax":0,"description":"Pull-up Baby Diaper\nSize - S / M / L / XL\n1 Packet = 75 pcs / 6 Packet = 1 Bundle\nTotal = 450pcs"},
    {"id":"acp47","name":"Adult Diaper","type":"Goods","unit":"PACKET","hsn":"96190040","rate":0,"cost":0,"tax":0,"description":"Size - M / L / XL\n20pcs = 1 Packet\n8 Packet = 1 Bundle\n1 Bundle = 160pcs\n\nDirect Dispatch from Importer"},
    {"id":"acp48","name":"Periods Panty","type":"Goods","unit":"pcs","hsn":"96190010","rate":14.6,"cost":0,"tax":0,"description":"Size - M-L / L-XL / XL-2XL\n1 Bundle = 640pcs"}],
  customers: [
    { id: 'c1', name: 'Sample Pharma', type: 'Business', phone: '9000000001', email: '', state: 'Maharashtra', gstin: '', address: 'Mumbai', owner: 'Priya Sharma' },
    { id: 'c2', name: 'Demo Hygiene Distributors', type: 'Business', phone: '9000000002', email: '', state: 'Tamil Nadu', gstin: '', address: 'Chennai', owner: 'Ravi Verma' },
    { id: 'c3', name: 'Test Customer', type: 'Individual', phone: '9000000003', email: '', state: 'Maharashtra', gstin: '', address: '', owner: 'Priya Sharma' }],
  leads: [
    { id: 'l1', name: 'Example Retail Mart', phone: '9000000011', source: 'IndiaMART', segment: 'Bulk / B2B', stage: 'New', followup: day(0), owner: 'Priya Sharma', notes: '' },
    { id: 'l2', name: 'Example Women Trust', phone: '9000000012', source: 'Website', segment: 'NGO / Govt', stage: 'Quotation Sent', followup: day(2), owner: 'Ravi Verma', notes: '' }],
  quotes: [{ id: 'q1', number: 'EST-0001', date: day(-6), customer: 'Sample Pharma', status: 'Draft', owner: 'Priya Sharma', lines: [line('A55', 200, 30)], discount: 0 },
    { id: 'q2', number: 'EST-0002', date: day(-4), customer: 'Demo Hygiene Distributors', status: 'Approved', team: 'Sion', owner: 'Ravi Verma', lines: [line('A888', 50, 258)], discount: 0 }],
  invoices: [{ id: 'v1', number: 'INV-0001', date: day(-10), due: day(-3), customer: 'Sample Pharma', status: 'Sent', owner: 'Priya Sharma', lines: [line('A111', 40, 199)], discount: 0 }],
  challans: [],
  samples: [
    { id: 'smp1', number: 'SMP-0001', date: day(-1), customer: 'Sample Pharma', status: 'Pending Approval', sampleType: 'Paid', deliveryStatus: 'Not Dispatched', owner: 'Priya Sharma', lines: [line('A55', 10, 30)], discount: 0, reference: 'EST-0001', subject: 'Sample pack for clinic evaluation' },
    { id: 'smp2', number: 'SMP-0002', date: day(-2), customer: 'Demo Hygiene Distributors', status: 'Approved', deliveryStatus: 'Shipped', courier: 'BlueDart', tracking: 'BD-448210', followup: day(0), callReason: 'Confirm sample parcel delivered & ask feedback', owner: 'Priya Sharma', lines: [line('Anion Chip Panty Liner 180mm (20 pads)', 5, 95)], discount: 0, reference: 'Direct sample', subject: 'Approved sample batch', approved: { by: 'Dev Joshi', role: 'Order Dispatch', date: day(0), seen: false, popupShown: false } }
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
    const owner = i % 2 ? 'Ravi Verma' : 'Priya Sharma', it = SEED.items[item], phone = '90000001' + String(i).padStart(2, '0');
    const lines = () => [line(it.name, qty, it.rate), ...(i % 3 === 0 ? [line(SEED.items[(item + 1) % 7].name, Math.ceil(qty / 4), SEED.items[(item + 1) % 7].rate)] : [])];
    const start = -75 + i * 5, base = { customer: name, owner, discount: i % 4 === 0 ? 5 : 0 };
    const add = (key, p, offset, more) => { const r = { id: key + i, number: no(p, SEED[key]), date: day(Math.min(0, start + offset)), ...base, lines: lines(), ...more }; SEED[key].push(r); return r };
    SEED.leads.push({ id: 'lead' + i, name, phone, source, segment, stage: stages[step], followup: step < 4 ? day(i % 4 - 1) : '', owner,
      notes: 'Interested in ' + it.name + ', about ' + qty + ' packets.' });
    if (step < 1) return;
    SEED.customers.push({ id: 'cust' + i, name, type: segment === 'B2C' ? 'Individual' : 'Business', phone, email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', state, gstin: '', address: city, owner, source });
    if (step < 2) return;
    const q = add('quotes', 'EST', 2, { status: step >= 6 ? 'Closed' : step >= 4 ? 'Approved' : 'Draft', ...(step >= 4 ? { team: i % 2 ? 'Bhiwandi' : 'Sion' } : {}) });
    if (step < 5) return;
    add('challans', 'DC', 7, { status: step >= 6 ? 'Delivered' : 'Shipped', courier: i % 2 ? 'Delhivery' : 'Shiprocket', tracking: 'DEMO' + (48210 + i) });
    const inv = add('invoices', 'INV', 8, { status: 'Sent', quote: q.number, reference: q.number, due: day(Math.min(0, start + 8) + 15) });
    if (step < 6) return;
    const gross = lines().reduce((s, l) => s + l.qty * l.rate, 0) * (1 - base.discount / 100);
    SEED.payments.push({ id: 'pay' + i, number: no('PAY', SEED.payments), date: day(Math.min(0, start + 14)), invoice: inv.number, customer: name,
      mode: ['Bank Transfer','UPI','Cheque'][i % 3], amount: Math.round(gross * (step === 7 ? 1 : 0.5) * 100) / 100, reference: 'DEMO-TXN-' + (100 + i) });
  });
  SEED.creditnotes.push({ id: 'cn1', number: 'CN-0001', date: day(-3), invoice: SEED.invoices.at(-1).number, customer: SEED.invoices.at(-1).customer, amount: 200, reason: 'Damaged packets in transit' });
  [['Raw Material',42000],['Packaging',9800],['Marketing',6500],['Salary',55000],['Rent',18000]].forEach(([category, amount], i) =>
    SEED.expenses.push({ id: 'exp' + i, date: day(-5 - i * 17), category, vendor: i < 2 ? 'Sample Packaging Supplier' : '', amount, mode: 'Bank Transfer', notes: 'Demo entry' }));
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
      segment: ['Bulk / B2B','B2C','NGO / Govt'][(i + n) % 3], owner: i % 2 ? 'Ravi Verma' : 'Priya Sharma', reason: reasons[stage]?.[n] || '', notes: 'Demo enquiry.',
      // some open leads have no reminder yet, so the empty bell shows
      followup: closed.includes(stage) || (['New','Contacted'].includes(stage) && n === 2) ? '' : day((i % 9) - 2) });
  });
})();

// credit notes on already-paid invoices, so some customers have unused credit
[['Greenleaf Medicals', 1500], ['Lotus Care Pharmacy', 750]].forEach(([customer, amount], i) => {
  const inv = SEED.invoices.find(x => x.customer === customer);
  SEED.creditnotes.push({ id: 'cr' + i, number: 'CN-000' + (i + 2), date: day(-4), invoice: inv.number, customer, amount, reason: 'Returned stock after payment' });
});
