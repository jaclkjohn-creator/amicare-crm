// New / edit customer screen
const GST = ['Registered Business - Regular','Registered Business - Composition','Unregistered Business','Consumer','Overseas','Special Economic Zone'];
const TERMS = { 'Due on Receipt': 0, 'Net 15': 15, 'Net 30': 30, 'Net 45': 45, 'Net 60': 60 };
const CODES = ['+91','+971','+65','+44','+1','+94','+880','+977'];
const ADDRESS = [['attention','Attention'], ['country','Country'], ['street','Street'], ['city','City'], ['state','State'], ['pin','Pin Code'], ['phone','Phone']];

function customerForm(old, preset) {
  const r = structuredClone(old || preset || blank('customers'));
  // older records only had a name, phone and city
  r.mobile ??= r.phone || '';
  r.company ??= old && r.type !== 'Individual' ? r.name : '';
  r.billing ??= { city: r.address || '', state: r.state || '', country: 'India' };
  r.shipping ??= {};
  r.contacts ??= [];
  r.custom ??= [];

  const opts = (list, v, empty) => (empty === undefined ? '' : `<option value="">${empty}</option>`) + list.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const text = (k, ph = '', type = 'text', extra = '') => `<input name="${k}" type="${type}" value="${esc(r[k])}" placeholder="${ph}" ${extra}>`;
  const radio = (k, list, v) => `<div class="radios">${list.map(o => `<label><input type="radio" name="${k}" value="${o}" ${o === v ? 'checked' : ''}> ${o}</label>`).join('')}</div>`;
  const row = (label, body, req, id = '') => `<div class="row2" ${id ? `id="${id}"` : ''}><span>${label}${req ? '<b class="req">*</b>' : ''}</span><div>${body}</div></div>`;
  const phone = (code, num, ph) => `<div class="joined"><select name="${code}">${opts(CODES, r[code] || '+91')}</select>${text(num, ph, 'tel')}</div>`;
  const address = (p, title) => `<div><b>${title}</b>${ADDRESS.map(([k, l]) => `<label>${l}<input name="${p}.${k}" value="${esc(r[p][k] ?? (k === 'country' ? 'India' : ''))}"></label>`).join('')}</div>`;
  const contactRow = c => `<tr>${['salutation','first','last','email','mobile'].map(k => `<td><input data-k="${k}" ${k === 'email' ? 'type="email"' : ''} value="${esc(c[k])}"></td>`).join('')}<td><button type="button" class="rm">✕</button></td></tr>`;
  const customRow = c => `<div class="joined pair"><input data-k="label" placeholder="Field name" value="${esc(c.label)}"><input data-k="value" placeholder="Value" value="${esc(c.value)}"><button type="button" class="rm">✕</button></div>`;

  const TABS = {
    'Other Details': row('GST Treatment', `<select name="gstTreatment" required>${opts(GST, r.gstTreatment, 'Select a GST treatment')}</select>`, 1)
      + row('GSTIN', text('gstin', '', 'text', 'maxlength="15"'), 1, 'gstinRow')
      + row('Place of Supply', `<select name="state" required>${opts(STATES, r.state, '')}</select>`, 1)
      + row('PAN', text('pan', '', 'text', 'maxlength="10" pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Format: ABCDE1234F"'))
      + row('Tax Preference', radio('taxPref', ['Taxable','Tax Exempt'], r.taxPref || 'Taxable'), 1)
      + row('Currency', '<select disabled><option>INR - Indian Rupee</option></select>')
      + row('Opening Balance', `<div class="joined"><b class="addon">INR</b>${text('opening', '', 'number', 'min="0" step="any"')}</div>`)
      + row('Payment Terms', `<select name="terms">${opts(Object.keys(TERMS), r.terms || 'Due on Receipt')}</select>`)
      + row('Enable Portal?', `<label class="check"><input type="checkbox" name="portal" ${r.portal ? 'checked' : ''}> Allow portal access for this customer</label>`)
      + row('Documents', `<input type="file" id="docs" multiple><div class="mute" id="docList">${esc((r.documents || []).join(', '))}</div><div class="mute">Demo: only file names are kept.</div>`),
    'Address': `<div class="two">${address('billing', 'Billing Address')}${address('shipping', 'Shipping Address')}</div><div class="actions"><button type="button" id="copy">Copy billing to shipping</button></div>`,
    'Contact Persons': `<div class="scroll"><table class="lines"><thead><tr><th>Salutation</th><th>First Name</th><th>Last Name</th><th>Email</th><th>Mobile</th><th></th></tr></thead><tbody id="contacts">${r.contacts.map(contactRow).join('')}</tbody></table></div><div class="actions"><button type="button" id="addContact">+ Add Contact Person</button></div>`,
    'Custom Fields': `<div id="custom">${r.custom.map(customRow).join('')}</div><div class="actions"><button type="button" id="addCustom">+ Add Field</button></div>`,
  };

  $('#main').innerHTML = `<div class="head"><h1>${old ? 'Edit Customer' : 'New Customer'}</h1></div>
    <form class="card cust" id="f" novalidate>
      ${row('Customer Type', radio('type', ['Business','Individual'], r.type || 'Business'))}
      ${row('Primary Contact', `<div class="triple"><select name="salutation">${opts(['Mr.','Mrs.','Ms.','Miss','Dr.'], r.salutation, 'Salutation')}</select>${text('first', 'First Name')}${text('last', 'Last Name')}</div>`)}
      ${row('Company Name', text('company'))}
      ${row('Display Name', text('name', 'Select or type to add', 'text', 'list="displayNames" required') + '<datalist id="displayNames"></datalist>', 1)}
      ${row('Email Address', text('email', '✉', 'email'))}
      ${row('Phone', `<div class="two">${phone('workCode', 'work', 'Work Phone')}${phone('mobileCode', 'mobile', 'Mobile')}</div>`)}
      ${row('Customer Language', `<select name="language">${opts(['English','Hindi','Tamil','Marathi','Gujarati','Kannada','Malayalam','Telugu'], r.language || 'English')}</select>`)}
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
    el('gstin').required = need;
  };
  const suggest = () => {
    const person = [el('salutation').value, el('first').value, el('last').value].filter(Boolean).join(' ');
    const person2 = [el('first').value, el('last').value].filter(Boolean).join(' ');
    $('#displayNames').innerHTML = [...new Set([el('company').value, person, person2].filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('');
  };
  form.oninput = suggest;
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
    if (db.customers.some(x => x.id !== r.id && x.name.toLowerCase() === r.name.toLowerCase())) return alert('That display name already exists.');
    const read = row => Object.fromEntries([...row.querySelectorAll('[data-k]')].map(x => [x.dataset.k, x.value.trim()]));
    const filled = o => Object.values(o).some(Boolean);
    r.contacts = [...form.querySelectorAll('#contacts tr')].map(read).filter(filled);
    r.custom = [...form.querySelectorAll('#custom .pair')].map(read).filter(filled);
    r.portal = el('portal').checked;
    r.pan = r.pan.toUpperCase();
    r.gstin = el('gstin').required ? r.gstin.toUpperCase() : '';
    // short forms used by the lists and documents
    r.phone = r.mobile || r.work;
    r.address = ['street','city','pin'].map(k => r.billing[k]).filter(Boolean).join(', ');
    if (old) {
      if (old.name !== r.name) rename('customers', old.name, r.name);
      Object.assign(db.customers.find(x => x.id === old.id), r);
    } else db.customers.push({ ...r, id: 'c' + Date.now() });
    save();
    if (after) { const next = after; after = null; if (next.doc) return newDoc(next.doc, r.name, next.owner); return location.hash = next.back }
    location.hash = '#/customers';
  };
}
