// New / edit customer screen
const GST = ['Registered Business - Regular','Registered Business - Composition','Unregistered Business','Consumer','Overseas','Special Economic Zone'];
const TERMS = { 'Due on Receipt': 0, 'Net 15': 15, 'Net 30': 30, 'Net 45': 45, 'Net 60': 60 };
const CODES = ['+91','+971','+65','+44','+1','+94','+880','+977'];
const ADDRESS = [['attention','Attention'], ['country','Country'], ['street','Address (street, city, state)'], ['pin','Pin Code'], ['phone','Phone']];

function customerForm(old, preset) {
  const r = structuredClone(old || preset || blank('customers'));
  // older records only had a name, phone and city
  r.mobile ??= r.phone || '';
  r.company ??= old && r.type !== 'Individual' ? r.name : '';
  r.billing ??= { city: r.address || '', state: r.state || '', country: 'India' };
  r.shipping ??= {};
  // street, city and state are typed in one box
  for (const p of ['billing', 'shipping']) { const a = r[p] = { ...r[p] }; a.street = [...new Set([a.street, a.city, a.state].filter(Boolean))].join(', '); delete a.city; delete a.state }
  const pan = { ...r.panCard };
  r.contacts ??= [];
  r.custom ??= [];

  const opts = (list, v, empty) => (empty === undefined ? '' : `<option value="">${empty}</option>`) + list.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const text = (k, ph = '', type = 'text', extra = '') => `<input name="${k}" type="${type}" value="${esc(r[k])}" placeholder="${ph}" ${extra}>`;
  const radio = (k, list, v) => `<div class="radios">${list.map(o => `<label><input type="radio" name="${k}" value="${o}" ${o === v ? 'checked' : ''}> ${o}</label>`).join('')}</div>`;
  const row = (label, body, req, id = '') => `<div class="row2" ${id ? `id="${id}"` : ''}><span>${label}${req ? '<b class="req">*</b>' : ''}</span><div>${body}</div></div>`;
  const phone = (code, num, ph) => `<div class="joined"><select name="${code}">${opts(CODES, r[code] || '+91')}</select>${text(num, ph, 'tel', 'required')}</div>`;
  const address = (p, title) => `<div><b>${title}</b>${ADDRESS.map(([k, l]) => k === 'street' ? `<label>${l} <b class="req">*</b><textarea name="${p}.${k}" rows="2" required>${esc(r[p][k] || '')}</textarea></label>` : `<label>${l} <b class="req">*</b><input name="${p}.${k}" required value="${esc(r[p][k] ?? (k === 'country' ? 'India' : ''))}"></label>`).join('')}</div>`;
  const contactRow = c => `<tr>${['salutation','first','last','email','mobile'].map(k => `<td><input data-k="${k}" ${k === 'email' ? 'type="email"' : ''} value="${esc(c[k])}"></td>`).join('')}<td><button type="button" class="rm">✕</button></td></tr>`;
  const customRow = c => `<div class="joined pair"><input data-k="label" placeholder="Field name" value="${esc(c.label)}"><input data-k="value" placeholder="Value" value="${esc(c.value)}"><button type="button" class="rm">✕</button></div>`;

  const TABS = {
    'Address': `<div class="two">${address('billing', 'Billing Address *')}${address('shipping', 'Shipping Address *')}</div><div class="actions"><button type="button" id="copy">Copy billing to shipping</button></div>`,
    'PAN Details': row('PAN number', `<input name="pan" value="${esc(pan.number || r.pan)}" maxlength="10" pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Format: ABCDE1234F">`)
      + row('Name on card', `<input name="panName" value="${esc(pan.name)}">`)
      + row('Date of birth / incorporation', `<input type="date" name="panDob" value="${esc(pan.dob)}">`)
      + row("Father's name (individuals)", `<input name="panFather" value="${esc(pan.father)}">`)
      + row('PAN card photo', `<input type="file" id="panImg" accept="image/*"><div id="panPrev">${pan.src ? `<img src="${pan.src}" style="max-width:100%;max-height:150px;border-radius:8px">` : ''}</div>`),
    'Other Details': row('GST Treatment', `<select name="gstTreatment" required>${opts(GST, r.gstTreatment, 'Select a GST treatment')}</select>`, 1)
      + row('GSTIN', text('gstin', '', 'text', 'maxlength="15"'), 0, 'gstinRow')
      + row('Place of Supply', `<select name="state" required>${opts(STATES, r.state, '')}</select>`, 1)
      + row('Tax Preference', radio('taxPref', ['Taxable','Tax Exempt'], r.taxPref || 'Taxable'), 1)
      + row('Currency', '<select disabled><option>INR - Indian Rupee</option></select>')
      + row('Documents', `<input type="file" id="docs" multiple><div class="mute" id="docList">${esc((r.documents || []).join(', '))}</div><div class="mute">Demo: only file names are kept.</div>`),
  };

  $('#main').innerHTML = `<div class="head"><h1>${old ? 'Edit Customer' : 'New Customer'}</h1></div>
    <form class="card cust" id="f" novalidate>
      ${row('Customer Type', radio('type', ['Business','Individual'], r.type || 'Business'))}
      ${row('Primary Contact', `<div class="two">${text('first', 'First Name', 'text', 'required')}${text('last', 'Last Name', 'text', 'required')}</div>`, 1)}
      ${row('Company Name', text('company'), 1, 'companyRow')}
      ${row('Display Name', text('name', 'Select or type to add', 'text', 'list="displayNames" required') + '<datalist id="displayNames"></datalist>', 1)}
      ${row('Email Address', text('email', '✉', 'email'))}
      ${row('Phone', `<div class="two">${phone('workCode', 'work', 'Work Phone')}${phone('mobileCode', 'mobile', 'Mobile')}</div>`, 1)}
      ${row('Lead Source', '<select name="source" required>' + opts(['Website','IndiaMART','Instagram','Facebook','Phone','Free Sample','Referral'], r.source, 'Select a source') + '</select>', 1)}
      ${isExec() ? `<input type="hidden" name="owner" value="${esc(r.owner || user.name)}">` : row('Salesperson', `<select name="owner">${opts(staff(), r.owner)}</select>`)}
      <div class="tabs">${Object.keys(TABS).map((t, i) => `<button type="button" data-tab="${i}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>
      ${Object.values(TABS).map((body, i) => `<section data-panel="${i}" ${i ? 'hidden' : ''}>${body}</section>`).join('')}
      <div class="actions savebar"><button class="primary">Save</button><a class="btn" href="#/customers${old ? '/' + old.id : ''}">Cancel</a></div>
    </form>`;

  const form = $('#f'), el = n => form.elements[n];
  const showTab = i => {
    form.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab == i));
    form.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel != i);
  };
  const gstin = () => {
    const need = el('gstTreatment').value.startsWith('Registered') || el('gstTreatment').value === 'Special Economic Zone';
    $('#gstinRow').hidden = !need;
  };
  const suggest = () => {
    const person = [el('first').value, el('last').value].filter(Boolean).join(' ');
    const person2 = [el('first').value, el('last').value].filter(Boolean).join(' ');
    $('#displayNames').innerHTML = [...new Set([el('company').value, person, person2].filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('');
  };
  const company = () => { const need = el('type').value !== 'Individual'; el('company').required = need; $('#companyRow .req').hidden = !need };
  form.oninput = () => { suggest(); company() };
  form.onchange = company;
  company();
  $('#panImg').onchange = async e => { const file = e.target.files[0]; if (!file) return; pan.src = await shrink(file); $('#panPrev').innerHTML = `<img src="${pan.src}" style="max-width:100%;max-height:150px;border-radius:8px">` };
  el('gstTreatment').onchange = gstin;
  $('#docs').onchange = e => { r.documents = [...e.target.files].map(x => x.name); $('#docList').textContent = r.documents.join(', ') };
  form.onclick = e => {
    const t = e.target;
    if (t.dataset.tab !== undefined) showTab(t.dataset.tab);
    if (t.id === 'addContact') $('#contacts').insertAdjacentHTML('beforeend', contactRow({}));
    if (t.id === 'addCustom') $('#custom').insertAdjacentHTML('beforeend', customRow({}));
    if (t.classList.contains('rm')) t.closest('tr, .pair').remove();
    if (t.id === 'copy') ADDRESS.forEach(([k]) => el('shipping.' + k).value = el('billing.' + k).value);
  };
  gstin();
  suggest();

  form.onsubmit = e => {
    e.preventDefault();
    const bad = [...form.querySelectorAll('input, select, textarea')].find(x => !x.checkValidity());
    if (bad) {
      const panel = bad.closest('[data-panel]');
      if (panel) showTab(panel.dataset.panel);
      return bad.reportValidity();
    }
    for (const [k, v] of new FormData(form)) {
      if (k.includes('.')) { const [a, b] = k.split('.'); r[a][b] = v.trim() } else r[k] = v.trim();
    }
    if (!r.name) return alert('Enter a display name.');
    if (!r.shipping.street) { showTab(0); return alert('Fill in the shipping address.') }
    // the state is picked out of the address, so tax and the address boxes on quotes still have it
    for (const p of ['billing', 'shipping']) {
      const a = r[p], st = STATES.find(x => new RegExp('(^|[,\\s])' + x + '\\s*(?=$|[,\\-\\d])', 'i').test(a.street || ''));
      if (st) { a.state = st; a.street = a.street.replace(new RegExp(',?\\s*' + st + '(?![\\s\\S]*' + st + ')', 'i'), '').replace(/^[,\s]+|[,\s]+$/g, '') || st }
    }
    r.state = r.shipping.state || r.state || '';
    if (db.customers.some(x => x.id !== r.id && x.name.toLowerCase() === r.name.toLowerCase())) return alert('That display name already exists.');
    r.pan = r.pan.toUpperCase();
    if (r.pan || pan.src) r.panCard = { number: r.pan, name: r.panName, dob: r.panDob, father: r.panFather, src: pan.src || '', by: pan.by || user.name, date: pan.date || day(0) };
    delete r.panName; delete r.panDob; delete r.panFather; delete r.prospect;
    r.gstin = $('#gstinRow').hidden ? '' : r.gstin.toUpperCase();
    // short forms used by the lists and documents
    r.phone = r.mobile || r.work;
    r.address = ['street','state','pin'].map(k => r.shipping[k]).filter(Boolean).join(', ');
    if (old) {
      if (old.name !== r.name) rename('customers', old.name, r.name);
      Object.assign(db.customers.find(x => x.id === old.id), r);
    } else db.customers.push({ ...r, id: 'c' + Date.now() });
    save();
    if (after) { const next = after; after = null; if (next.doc) return newDoc(next.doc, r.name, next.owner); return location.hash = next.back }
    location.hash = '#/customers';
  };
}
