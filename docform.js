// New / edit screen for Quotes, Sales Orders and Invoices
const DOC_NOTES = 'Looking forward for your business. Thanks for Choosing Ami Care Products..!';
const DOC_TERMS = '100% Advance Payment before Dispatch. No Credit. No Return or Refund. Transportation to be Paid by the Buyer only. (TOPAY)';
const WITHHOLD = ['0','0.1','1','2','5','10'];

function docForm(k, old, preset, asOrder) {
  const quote = k === 'quotes', invoice = k === 'invoices', sample = k === 'samples', ordMode = quote && (asOrder || !!old?.prod?.orderNo);
  const ops = ['Super Admin','Admin','Operations'].includes(user.role);
  const r = structuredClone(old || preset || blank(k));
  r.lines = (r.lines || []).filter(l => l.header === undefined);
  if (!r.lines.length) r.lines = [{ item: '', qty: 1, rate: 0, tax: 0 }];
  r.notes ??= DOC_NOTES;
  r.terms ??= DOC_TERMS;
  r.taxType ??= 'TDS';
  r.files ??= [];
  const opts = (list, v, empty) => (empty === undefined ? '' : `<option value="">${empty}</option>`) + list.map(o => `<option ${String(o) === String(v ?? '') ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const input = (n, type = 'text', extra = '') => `<input name="${n}" type="${type}" value="${esc(r[n])}" ${extra}>`;
  const row = (label, body, req) => `<div class="row2"><span>${label}${req ? '<b class="req">*</b>' : ''}</span><div>${body}</div></div>`;

  const addressed = ['quotes','samples'].includes(k);
  const AF = [['street','Street'], ['city','City'], ['state','State'], ['pin','Pin Code'], ['phone','Phone']];
  const addrBox = (p, title) => `<div class="addrCard" data-p="${p}"><div class="addrHead">${title} <b class="req">*</b> <button type="button" class="pen" title="Edit address">✎</button></div><div class="addrView"></div><div class="addrEdit" hidden>${p === 'ship' ? '<select id="shipPick" class="shipPick"><option value="def">Default shipping address</option><option value="diff">Different address (this order only)</option></select><label class="sameAddr" id="saveExtraL" hidden><input type="checkbox" id="saveExtra"> Also save as a new shipping address for this customer</label><label class="sameAddr"><input type="checkbox" id="sameAddr"> Same as billing</label>' : ''}
    <label>Address <b class="req">*</b><textarea name="${p}_street" rows="2" placeholder="Shop / building, street, area, city"></textarea></label><input type="hidden" name="${p}_city">
    <label>State <b class="req">*</b><select name="${p}_state"></select></label><label>Pin Code <b class="req">*</b><input name="${p}_pin" inputmode="numeric" maxlength="6"></label><label>Phone<input name="${p}_phone"></label></div></div>`;
  $('#main').innerHTML = `<div class="head"><h1>${old ? 'Edit' : 'New'} ${ordMode ? ('Order ' + esc(old.prod.orderNo)) : M[k].one}</h1></div>
  <form class="card docform" id="f">
    <div class="band">${row('Customer Name', `<div class="joined">${input('customer', 'text', 'placeholder="Select or add a customer" required autocomplete="off"')}<button type="button" id="allCust" title="Show all customers">▾</button><button type="button" id="findCust" title="Search customers">🔍</button></div>
      <div class="stockList custDrop" id="custDrop" hidden></div>
      <template id="custNames">${[...new Set([...mine('customers').map(c => c.name), ...(addressed ? mine('leads').map(l => l.name) : [])])].map(n => `<i data-n="${esc(n)}"></i>`).join('')}</template>
      ${can('customers', 'w') ? '<button type="button" class="link" id="addCust">+ Add new customer</button>' : ''}`, 1)}
${addressed ? `<div class="two addrWrap">${addrBox('bill', 'Billing Address')}${addrBox('ship', 'Shipping Address')}</div><button type="button" class="primary saveAddr" id="saveAddrBtn" hidden>Save address</button>` : ''}</div>
    ${row(M[k].one + '#', input('number', 'text', 'required'), 1)}
    ${row(invoice ? 'Order / Quote#' : 'Reference#', input('reference', 'text', invoice ? '' : 'required'), invoice ? 0 : 1)}
    <div class="pairRow">${row(M[k].one + ' Date', input('date', 'date', 'required'), 1)}
      ${invoice ? row('Terms', `<select name="payTerms">${opts(Object.keys(TERMS), r.payTerms || 'Due on Receipt')}</select>`) + '<span></span>' + row('Due Date', input('due', 'date', 'required'), 1)
        : ''}</div>
    <hr>
    ${!quote && isExec() ? `<input type="hidden" name="owner" value="${esc(r.owner || user.name)}">` : row('Salesperson', `<select name="owner" required>${opts(staff(), r.owner || user.name, 'Select Salesperson')}</select>`, 1)}
    ${invoice ? '' : (quote ? '' : row('Payment Terms', `<select name="payTerms">${opts(Object.keys(TERMS), r.payTerms || 'Due on Receipt')}</select>`)) + row('Delivery Method', `<select name="delivery" required>${opts(deliveryList(), r.delivery, 'Select a delivery method')}<option value="__add__">+ Add new Delivery Method…</option></select>`, 1)}
    ${sample ? row('Sample Type', `<span class="radios">${['Paid','Free'].map(t => `<label><input type="radio" name="sampleType" value="${t}" required ${(r.sampleType || 'Paid') === t ? 'checked' : ''}> ${t} sample</label>`).join('')}</span>`, 1) : ''}
    
    <hr>
    ${row('Subject', `<textarea name="subject" rows="1" placeholder="Let your customer know what this ${M[k].one} is for">${esc(r.subject)}</textarea>`)}

    <div class="tableBox"><b>Item Table</b><div class="scroll"><table class="lines"><thead><tr><th>Item details</th><th class="num">Quantity</th><th class="num">Rate</th><th>Tax</th><th class="num">Amount</th><th></th></tr></thead><tbody id="lines"></tbody></table></div></div>
    <div class="docGrid">
      <div><div class="actions"><button type="button" id="add">＋ Add New Row</button></div>
        <label>Customer Notes<textarea name="notes" rows="3">${esc(r.notes)}</textarea></label></div>
      <div class="summary">
        <div><b>Sub Total</b><span></span><b id="sSub"></b></div>
        <div><span>Discount</span><span class="joined">${input('discount', 'number', 'min="0" step="any"')}<select name="discountType"><option value="pct" ${r.discountType !== 'amt' ? 'selected' : ''}>%</option><option value="amt" ${r.discountType === 'amt' ? 'selected' : ''}>₹</option></select></span><span id="sDisc"></span></div>
        <div id="sGstRow"><span id="sGstName"></span><span></span><span id="sGst"></span></div>
        <div><span class="radios">${['TDS','TCS'].map(t => `<label><input type="radio" name="taxType" value="${t}" ${r.taxType === t ? 'checked' : ''}> ${t}</label>`).join('')}</span>
          <select name="taxRate">${WITHHOLD.map(x => `<option value="${x}" ${String(r.taxRate || 0) === x ? 'selected' : ''}>${x === '0' ? 'Select a Tax' : x + '%'}</option>`).join('')}</select><span id="sWith"></span></div>
        <div><input name="adjustmentLabel" value="${esc(r.adjustmentLabel || 'Adjustment')}" class="dashed">${input('adjustment', 'number', 'step="any"')}<span id="sAdj"></span></div>
        <div class="grand"><b>Total ( ₹ )</b><span></span><b id="sTotal"></b></div>
      </div>
    </div>
    <div class="docGrid band">
      <label>Terms &amp; Conditions<textarea name="terms" rows="4">${esc(r.terms)}</textarea></label>
    </div>
    <div class="actions savebar">${sample ? (old && (ops || user.role === 'Sample Head' || ['With Sample Head', 'Approved'].includes(r.status)) ? '<button class="primary">Save</button>' : '<button class="primary" data-status="Draft">Save</button>') : (old ? '<button class="primary">Save</button>' : '<button class="primary" data-status="Sent" data-nosend="1">Save</button>')}<a class="btn" href="#/${asOrder && old ? 'production/' + old.id : k}">Cancel</a></div>
  </form>`;

  const form = $('#f'), el = n => form.elements[n];
  const customer = () => db.customers.find(c => c.name === el('customer').value);
  const fillAddress = () => {
    if (!addressed) return;
    const c = customer() || db.leads.find(l => l.name === el('customer').value) || {};
    // older records keep the address as one line, "street, city, pin"
    const parts = String(c.address || '').split(',').map(x => x.trim()).filter(Boolean), pin = parts.find(x => /^\d{6}$/.test(x)) || c.pin || '';
    const words = parts.filter(x => x !== pin), city = c.city || words.pop() || '';
    const old = { street: words.join(', '), city, state: c.state, pin };
    for (const [p, key] of [['ship', 'shipping'], ['bill', 'billing']]) for (const [f] of AF) {
      const x = el(p + '_' + f), v = c[key]?.[f] || (f === 'phone' ? c.mobile || c.phone : c[key]?.street ? '' : old[f]) || '';
      if (f === 'state') x.innerHTML = '<option value=""></option>' + STATES.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
      else x.value = v;
    }
    for (const p of ['ship', 'bill']) { const st = el(p + '_street'); st.value = [st.value, el(p + '_city').value].filter(Boolean).join(', '); st.dataset.init = st.value; el(p + '_city').dataset.keep = el(p + '_city').value; addrView(p, !st.value) }
    defAddr = Object.fromEntries(['ship', 'bill'].map(p => [p, Object.fromEntries(AF.map(([f]) => [f, el(p + '_' + f).value]))]));
    for (const p of ['ship', 'bill']) if (r[p + 'To']) setAddr(p, r[p + 'To']);
    fillPick(r.shipTo ? 'diff' : 'def');
  };
  const fillPick = v => {
    const ex = customer()?.shippingAddrs || [], sel = $('#shipPick');
    sel.innerHTML = '<option value="def">Default shipping address</option>' + ex.map((a, i) => `<option value="${i + 1}">Shipping address ${i + 2}: ${esc([a.street, a.city].filter(Boolean).join(', ').slice(0, 40))}</option>`).join('') + '<option value="diff">Different address (this order only)</option>';
    sel.value = v; $('#saveExtraL').hidden = v !== 'diff';
  };
  let defAddr = { ship: {}, bill: {} };
  const setAddr = (p, o, edit) => {
    const st = el(p + '_street'); st.value = [o.street, o.city].filter(Boolean).join(', '); st.dataset.init = st.value;
    el(p + '_city').value = o.city || ''; el(p + '_state').value = o.state || ''; el(p + '_pin').value = o.pin || ''; el(p + '_phone').value = o.phone || '';
    if (p === 'ship') { $('#sameAddr').checked = false; for (const [f] of AF) el('ship_' + f).disabled = false }
    addrView(p, edit === undefined ? !st.value : edit);
  };
  const isDef = p => AF.every(([f]) => f === 'city' || el(p + '_' + f).value.trim() === (defAddr[p][f] || '').trim());
  const readAddr = p => {
    const a = Object.fromEntries(AF.map(([f]) => [f, el(p + '_' + f).value.trim()]));
    if (a.street !== el(p + '_street').dataset.init) a.city = ''; else if (a.city && a.street.endsWith(', ' + a.city)) a.street = a.street.slice(0, -a.city.length - 2);
    return a;
  };
  const addrView = (p, edit) => {
    const box = form.querySelector('.addrCard[data-p=' + p + ']'), g = f => el(p + '_' + f).value.trim();
    const loc = [g('state'), g('pin')].filter(Boolean).join(' - ');
    box.querySelector('.addrView').innerHTML = [g('phone') && 'Contact No. - ' + esc(g('phone')), esc(g('street')), esc(loc)].filter(Boolean).join('<br>') || '<span class="mute">No address yet</span>';
    if (edit !== undefined) { box.querySelector('.addrEdit').hidden = !edit; box.querySelector('.addrView').hidden = edit }
    const sb = $('#saveAddrBtn'); if (sb) sb.hidden = ![...form.querySelectorAll('.addrEdit')].some(x => !x.hidden);
  };
  fillAddress();
  if (addressed) $('#shipPick').onchange = e => { const v = e.target.value; setAddr('ship', v === 'diff' ? {} : v === 'def' ? defAddr.ship : (customer()?.shippingAddrs || [])[v - 1] || {}, true); $('#saveExtraL').hidden = v !== 'diff'; if (v !== 'diff') $('#saveExtra').checked = false };
  form.addEventListener('click', e => { const b = e.target.closest('.pen'); if (b) { const p = b.closest('.addrCard').dataset.p; addrView(p, b.closest('.addrCard').querySelector('.addrEdit').hidden) } });
  const syncShip = () => {
    const on = $('#sameAddr').checked;
    for (const [f] of AF) { const x = el('ship_' + f); if (on) x.value = el('bill_' + f).value; x.disabled = on }
    if (on) { el('ship_street').dataset.init = el('bill_street').dataset.init; addrView('ship') }
  };
  if (addressed) $('#sameAddr').onchange = syncShip;
  form.querySelectorAll('.saveAddr').forEach(b => b.onclick = () => {
    for (const [p, n] of [['bill', 'billing'], ['ship', 'shipping']]) { const miss = [['street', 'address'], ['state', 'state'], ['pin', 'pin code']].filter(([f]) => !el(p + '_' + f).value.trim()).map(x => x[1]); if (miss.length) { addrView(p, true); return alert('Fill in the ' + n + ' ' + miss.join(', ') + '.') } }
    if ($('#saveExtra').checked && customer()) { const c = customer(), list = c.shippingAddrs ||= []; list.push(readAddr('ship')); save(); $('#saveExtra').checked = false; fillPick(String(list.length)) }
    addrView('bill', false); addrView('ship', false);   // kept on this document only; saved with it
  });
  form.addEventListener('input', e => { if (e.target.name?.startsWith('bill_') && $('#sameAddr').checked) syncShip() });
  form.addEventListener('change', e => { if (e.target.name?.startsWith('bill_') && $('#sameAddr').checked) syncShip() });
  form.addEventListener('input', e => { const p = e.target.name?.match(/^(ship|bill)_/)?.[1]; if (p) addrView(p) });
  form.addEventListener('change', e => { const p = e.target.name?.match(/^(ship|bill)_/)?.[1]; if (p) addrView(p) });
  // names matching what is typed; the typed text stays
  const custNames = [...$('#custNames').content.querySelectorAll('i')].map(x => x.dataset.n);
  const showCust = all => {
    const q = all === true ? '' : el('customer').value.trim().toLowerCase(), found = custNames.filter(n => n.toLowerCase().includes(q));
    $('#custDrop').innerHTML = found.map(n => `<div data-cust="${esc(n)}"><b>${esc(n)}</b></div>`).join('') || '<div class="mute">No matching customer.</div>';
    $('#custDrop').hidden = false;
  };
  el('customer').addEventListener('input', showCust);
  el('customer').addEventListener('click', showCust);
  el('customer').addEventListener('blur', () => setTimeout(() => { const d = $('#custDrop'); if (d && document.activeElement !== el('customer')) d.hidden = true }, 150));
  el('customer').addEventListener('keydown', e => { if (e.key === 'Escape') $('#custDrop').hidden = true });
  // mousedown, so the choice lands before the box loses focus
  $('#custDrop').onmousedown = e => {
    e.preventDefault();
    const pick = e.target.closest('[data-cust]'); if (!pick) return;
    el('customer').value = pick.dataset.cust; $('#custDrop').hidden = true;
    el('customer').dispatchEvent(new Event('change', { bubbles: true })); refresh();
  };
  el('customer').addEventListener('change', () => {
    delete r.shipTo; delete r.billTo;
    fillAddress();
    fillRef();
    refresh();
  });
  function fillRef() {
    // Reference# follows the lead source, unless the user typed their own
    const ref = el('reference'), nm = el('customer').value, src = (db.leads.find(l => l.name === nm) || db.customers.find(c => c.name === nm && c.source) || db.leads.find(l => l.phone && l.phone === db.customers.find(c => c.name === nm)?.phone) || {}).source || '';
    if (src && !invoice && (!ref.value || ref.dataset.auto === ref.value)) { ref.value = src; ref.dataset.auto = src }
  }
  fillRef();
  const refresh = () => {
    const t = totals(r), state = customer()?.state;
    r.lines.forEach((l, i) => { const cell = $('#amt' + i); if (cell) cell.textContent = money(l.qty * l.rate) });
    $('#sSub').textContent = money(t.sub);
    $('#sDisc').textContent = money(t.disc);
    $('#sGstName').textContent = state && state !== org().state ? 'IGST' : 'CGST + SGST';
    $('#sGst').textContent = money(t.tax);
    $('#sWith').textContent = (r.taxType === 'TDS' && t.withheld ? '- ' : '') + money(t.withheld);
    $('#sAdj').textContent = money(r.adjustment);
    $('#sTotal').textContent = money(t.total);
  };
  // the item's description, editable for this document only
  const lineDesc = l => { const text = l.description ?? db.items.find(x => x.name === l.item)?.description; return text == null ? '' : `<textarea name="description" class="lineDesc" rows="${Math.min(8, Math.max(2, text.split('\n').length))}" placeholder="Add a description">${esc(text)}</textarea>` };
  const rows = () => {
    const tools = `<td class="rowTools"><button type="button" class="dots" title="More">⋯</button><button type="button" class="rm" title="Remove">✕</button>
      <div class="rowMenu" hidden><button type="button" data-row="clone">Clone</button><hr><button type="button" data-row="insert">Insert New Row</button><button type="button" data-row="bulk">Insert Items in Bulk</button></div></td>`;
    $('#lines').innerHTML = r.lines.map((l, i) => l.header !== undefined
      ? `<tr data-i="${i}" class="headRow"><td colspan="5"><input name="header" value="${esc(l.header)}" placeholder="Add New Header" required></td>${tools}</tr>`
      : `<tr data-i="${i}"><td class="itemCell"><input name="item" value="${esc(l.item)}" placeholder="Type or click to select an item." required autocomplete="off"><div class="stockList" hidden></div>${lineDesc(l)}</td>
      <td><input name="qty" type="number" min="1" step="any" value="${l.qty}" required><div class="docUnit num">${esc(db.items.find(x => x.name === l.item)?.unit || '')}</div></td><td><input name="rate" type="number" min="0" step="any" value="${l.rate}" required></td>
      <td><select name="tax">${[0,5,12,18,28].map(x => `<option value="${x}" ${+l.tax === x ? 'selected' : ''}>GST ${x}%</option>`).join('')}</select></td>
      <td class="num" id="amt${i}"></td>${tools}</tr>`).join('');
    refresh();
  };

  const showStock = (box, q) => {
    const list = box.nextElementSibling;
    const found = db.items.filter(i => i.name.toLowerCase().includes(q.toLowerCase()));
    list.innerHTML = found.map(i => { const n = stockOf(i); return `<div data-pick="${esc(i.name)}"><span><b>${esc(i.name)}</b><small>Rate: ${money(i.rate)}</small></span>
      <span class="num"><small>Stock on Hand</small><b class="${n > 0 ? 'good' : 'bad'}">${n} ${esc(i.unit)}</b></span></div>`; }).join('') || '<div class="mute">No items found.</div>';
    list.hidden = false;
  };
  const closeStock = () => form.querySelectorAll('.stockList').forEach(x => x.hidden = true);
  $('#lines').addEventListener('focusin', e => { if (e.target.name === 'item') showStock(e.target, '') });
  $('#lines').addEventListener('click', e => { if (e.target.name === 'item' && e.target.nextElementSibling.hidden) showStock(e.target, '') });
  $('#lines').addEventListener('focusout', e => { if (e.target.name === 'item') closeStock() });
  $('#lines').addEventListener('keydown', e => { if (e.key === 'Escape') closeStock() });
  // mousedown, so the choice lands before the box loses focus
  $('#lines').addEventListener('mousedown', e => {
    if (!e.target.closest('.stockList')) return;
    e.preventDefault();
    const pick = e.target.closest('[data-pick]');
    if (!pick) return;
    const line = r.lines[pick.closest('tr').dataset.i], item = db.items.find(x => x.name === pick.dataset.pick);
    Object.assign(line, { item: item.name, rate: +item.rate || 0, tax: +item.tax || 0, description: item.description || '' });
    rows();
  });
  $('#lines').oninput = e => {
    if (e.target.name === 'item') showStock(e.target, e.target.value);
    const line = r.lines[e.target.closest('tr').dataset.i], n = e.target.name;
    if (n === 'header' || n === 'description') { line[n] = e.target.value; return }
    if (n !== 'item') { line[n] = +e.target.value; return refresh() }
    line.item = e.target.value;
    const item = db.items.find(x => x.name === line.item);
    if (item) { Object.assign(line, { rate: +item.rate || 0, tax: +item.tax || 0, description: item.description || '' }); rows() }
  };
  form.addEventListener('input', e => {
    const n = e.target.name;
    if (['discount','taxRate','adjustment'].includes(n)) r[n] = +e.target.value || 0;
    if (n === 'taxType') r.taxType = e.target.value;
    if (n === 'discountType') { r.discountType = e.target.value; refresh() }
    if (['discount','taxRate','adjustment','taxType','customer'].includes(n)) refresh();
  });
  form.onclick = e => {
    const t = e.target;
    const blankLine = () => ({ item: '', qty: 1, rate: 0, tax: 0 });
    const menu = t.classList.contains('dots') ? t.parentElement.querySelector('.rowMenu') : null;
    const wasOpen = menu && !menu.hidden;
    form.querySelectorAll('.rowMenu').forEach(m => m.hidden = true);
    if (menu) menu.hidden = wasOpen;
    const at = Number(t.closest('tr')?.dataset.i);
    if (t.classList.contains('rm')) {
      r.lines.splice(at, 1);
      if (!r.lines.some(l => l.header === undefined)) r.lines.push(blankLine());
      rows();
    }
    if (t.id === 'add') { r.lines.push(blankLine()); rows() }
    const action = t.dataset.row;
    if (action === 'clone') { r.lines.splice(at + 1, 0, structuredClone(r.lines[at])); rows() }
    if (action === 'insert') { r.lines.splice(at + 1, 0, blankLine()); rows() }
    if (action === 'bulk') popup('Insert Items in Bulk', [['items', 'Items', 'items', 1]], v => {
      const added = v.items.map(x => {
        const item = db.items.find(i => i.name === x.item);
        return { item: x.item, qty: x.qty, rate: +item.rate || 0, tax: +item.tax || 0 };
      });
      const empty = r.lines[at].item === '';
      r.lines.splice(empty ? at : at + 1, empty ? 1 : 0, ...added);
      rows();
    });
    if (t.id === 'allCust') { el('customer').focus(); showCust(true) }
    if (t.id === 'findCust') { el('customer').focus(); showCust() }
    if (t.id === 'addCust') { after = { doc: k, owner: el('owner').value || user.name }; openNew('customers', blank('customers')) }
  };
  rows();
  const wireAddable = (name, title, storeKey) => {
    const s = el(name); if (!s || s.tagName !== 'SELECT') return;
    let prev = s.value;
    s.onchange = () => {
      if (s.value !== '__add__') { prev = s.value; return }
      s.value = prev;
      popup('Add ' + title, [['val', title, 'text', 1, '']], v => {
        const val = v.val.trim(); if (!val) return;
        const cfg = db.settings[0] ||= {}; (cfg[storeKey] ||= []).includes(val) || cfg[storeKey].push(val);
        save();
        if (![...s.options].some(o => o.value === val)) s.add(new Option(val, val), s.options[s.options.length - 1]);
        s.value = prev = val;
      });
    };
  };
  wireAddable('delivery', 'Delivery Method', 'extraDelivery');
  if (invoice) {
    const due = () => { const d = new Date(el('date').value + 'T00:00'); d.setDate(d.getDate() + TERMS[el('payTerms').value]); el('due').value = d.toLocaleDateString('en-CA') };
    el('payTerms').onchange = el('date').onchange = due;
    el('customer').onchange = () => { const terms = customer()?.terms; if (terms) { el('payTerms').value = terms; due() } };
  }

  let payOk = false;
  form.onsubmit = e => {
    e.preventDefault();
    for (const x of form.querySelectorAll('[name]')) {
      if (x.closest('#lines') || x.type === 'file' || (x.type === 'radio' && !x.checked)) continue;
      r[x.name] = x.value.trim();
    }
    ['discount','taxRate','adjustment'].forEach(n => r[n] = +r[n] || 0);
    if (!old || ((sample || k === 'quotes' || k === 'invoices') && e.submitter?.dataset.status)) r.status = e.submitter?.dataset.status || 'Draft';
    if (sample && r.status === 'Pending Approval') {
      delete r.rejected;
      if (r.sampleType === 'Free') { delete r.payShot; r.status = 'With Sample Head'; r.deliveryStatus = 'Not Dispatched'; (r.prod ||= {}).orderInfo = { pay: 'Free sample' } }
    }
    if (sample && ['Shipped','Delivered'].includes(r.deliveryStatus)) {
      r.followup ||= day(1);
      r.callReason ||= 'Check if sample was delivered to ' + r.customer;
    }
    if (!customer()) ensureCustomer(r.customer);
    if (!customer()) return alert('Pick a customer from the list, or add them as a new customer.');
    if (addressed) {
      for (const [p, n] of [['bill', 'billing'], ['ship', 'shipping']]) { const miss = [['street', 'address'], ['state', 'state'], ['pin', 'pin code']].filter(([f]) => !el(p + '_' + f).value.trim()).map(x => x[1]); if (miss.length) { addrView(p, true); return alert('Fill in the ' + n + ' ' + miss.join(', ') + '.') } }
      const c = customer();
      for (const [p, key] of [['ship', 'shipping'], ['bill', 'billing']]) {
        const a = readAddr(p);
        if (defAddr[p].street) { if (isDef(p)) delete r[p + 'To']; else r[p + 'To'] = a }   // the customer's own address stays as it is
        else { c[key] = { country: 'India', ...c[key], ...a }; delete r[p + 'To']; if (p === 'ship') { c.state ||= a.state; c.address = [a.street, a.city, a.pin].filter(Boolean).join(', ') } }
        AF.forEach(([f]) => delete r[p + '_' + f]);
      }
    }
    if (r.lines.some(l => l.header === undefined && !db.items.some(i => i.name === l.item))) return alert('Pick every item from the list.');
    if (db[k].some(x => x.id !== r.id && x.number === r.number)) return alert('That number is already used.');
    if (isExec() && (r.discountType === 'amt' ? 100 * r.discount / (totals({ lines: r.lines }).sub || 1) : r.discount) > org().discountLimit) return alert(`A discount above ${org().discountLimit}% must be saved by a Sales Manager or Admin.`);
    if (customer().taxPref === 'Tax Exempt') r.lines.forEach(l => l.tax = 0);
    if (totals(r).total < 0) return alert('The total cannot be below zero.');
    if (sample && r.status === 'Pending Approval' && !payOk) return askPayment(r, () => { payOk = true; form.requestSubmit(e.submitter) });
    if (old) Object.assign(db[k].find(x => x.id === old.id), r); else db[k].push({ ...r, id: k[0] + Date.now() });
    if (k === 'quotes' || k === 'samples') {
      const ld = db.leads.find(x => x.name.toLowerCase() === String(r.customer || '').toLowerCase());
      if (ld && (!old || !['Draft', 'Declined', 'Cancelled', 'Rejected'].includes(r.status))) delete ld.rejected;
    }
    save();
    const done = db[k].find(x => x.number === r.number);
    if (sample && e.submitter?.dataset.send) return sendDialog(k, done);
    if (e.submitter?.dataset.status === 'Sent' && !e.submitter.dataset.nosend && (k === 'quotes' || k === 'invoices')) return sendDialog(k, done);
    location.hash = asOrder ? (/^#\/approvals/.test(location.hash) ? '#/approvals/' + done.id : '#/production/' + done.id) : '#/' + k + '/' + done.id;
  };
}

// shown after Save and Send: pick how to send; the document is already marked Sent
function sendDialog(k, r) {
  const name = k === 'quotes' ? 'Quotation' : k === 'samples' ? 'Sample Order' : 'Invoice', link = location.origin + location.pathname + '#/' + k + '/' + r.id;
  const text = name + ' ' + r.number + ' for ' + r.customer + '\nAmount: ' + money(totals(r).total) + '\n' + link;
  const c = db.customers.find(x => x.name === r.customer) || {}, d = document.createElement('dialog'); d.className = 'sendDlg';
  d.innerHTML = '<h3>' + name + ' ' + esc(r.number) + ' ' + (k === 'samples' ? 'saved' : 'saved and marked Sent') + '</h3><p class="mute">Send it to ' + esc(r.customer) + ':</p><div class="sendBtns"><button type="button" data-s="wa"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#1fa855" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M3 21l1.7-5A8.5 8.5 0 1112 20.5a8.6 8.6 0 01-4-1L3 21z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2.2-1-1 1c-1.3-.5-2.3-1.5-2.8-2.8l1-1-1-2.2z"/></svg>WhatsApp</button><button type="button" data-s="mail"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#d93025" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>Email</button><button type="button" data-s="copy"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1.5-1.5"/></svg>Copy link</button>' + (navigator.share ? '<button type="button" data-s="sys"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>More apps…</button>' : '') + '</div><div class="actions"><button type="button" class="primary" data-s="done">Done</button></div>';
  const finish = () => { d.close(); d.remove(); location.hash = '#/' + k + '/' + r.id };
  d.onclick = ev => {
    const h = ev.target.closest('[data-s]')?.dataset.s; if (!h) return;
    if (h === 'done') return finish();
    if (h === 'wa') { let ph = custPhone(r.customer).replace(/\D/g, ''); if (ph.length === 10) ph = '91' + ph; window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(text), '_blank', 'noopener') }
    else if (h === 'mail') location.href = 'mailto:' + (c.email || '') + '?subject=' + encodeURIComponent(name + ' ' + r.number) + '&body=' + encodeURIComponent(text);
    else if (h === 'copy') navigator.clipboard?.writeText(text).then(() => alert('Copied.'), () => alert(text));
    else navigator.share?.({ title: name + ' ' + r.number, text, url: link }).catch(() => {});
  };
  d.oncancel = finish; document.body.append(d); d.showModal();
}

// asked when a quotation or paid sample is sent for approval; Accounts checks what is entered here
function askPayment(r, done, msg, okLabel) {
  const oi = r.prod?.orderInfo || {}, total = totals(r).total, paid = /^SMP/.test(r.number || '') ? 0 : invoicesOf(r).reduce((n, i) => n + received(i), 0);
  const was = oi.pay || 'Not paid', bal = Math.max(0, round(total - paid)), dlg = document.createElement('dialog'); dlg.className = 'readyDlg payDlg';
  const initAmt = oi.amount !== undefined && oi.amount > 0 ? oi.amount : (was === 'Fully paid' || was === 'Overpaid' ? bal : was === 'Partially paid' ? round(bal / 2) : 0);
  dlg.innerHTML = `<form method="dialog"><b>Payment details · ${esc(r.number)}</b><div class="mute" style="margin-bottom:6px">${esc(msg || 'Accounts checks this before the sample is made.')}</div>
    ${paySummaryHtml({ label: (/^SMP/.test(r.number || '') ? 'Sample ' : 'Quote ') + r.number, customer: r.customer, total, paid })}
    ${payRadiosHtml(was)}
    ${payFieldsHtml({ amount: initAmt, date: oi.date || (r.payShot ? day(0) : ''), time: oi.time || (r.payShot ? nowTime24() : ''), mode: oi.mode || (r.payShot ? MODES[0] : ''), reference: oi.reference || '', notes: oi.note || '', shot: r.payShot || '', notesLabel: 'Sales / Payment Notes', notesPh: 'Any notes about this payment...', reqAmt: false, reqShot: true })}
    <div class="actions"><button class="primary" value="ok">${esc(okLabel || 'Send for Approval')}</button><button type="button" data-x>Cancel</button></div></form>`;
  document.body.appendChild(dlg); dlg.showModal();
  const f = dlg.querySelector('form'), shotBox = dlg.querySelector('[data-payshot]'), shotHead = shotBox?.querySelector('label'), grid = dlg.querySelector('.payGrid'), afterBox = dlg.querySelector('.payAfter'), amtIn = f.elements.amount;
  let pf;
  const syncPaidMode = (pay = f.elements.pay.value) => {
    const isPaid = pay !== 'Not paid';
    shotBox.hidden = false;
    if (shotHead) shotHead.innerHTML = `${isPaid ? 'Payment Screenshot <b class="req">*</b>' : 'Payment Screenshot <span class="mute">(optional)</span>'} <span class="mute" style="font-weight:400">(auto-fills amount, date, time, mode &amp; UTR)</span>`;
    grid.querySelectorAll('label').forEach(el => { if (!el.querySelector('[name=notes]')) el.hidden = !isPaid });
    afterBox.hidden = !isPaid;
    amtIn.required = isPaid;
    f.elements.date.required = isPaid;
    if (!isPaid) pf?.syncAfter(0); else pf?.syncAfter();
  };
  const oneShot = r.payShot && !/^\[/.test(String(r.payShot).trim()), keep = oi.parts?.length ? oi.parts : oneShot && oi.amount > 0 ? [{ amount: oi.amount, date: oi.date, time: oi.time, mode: oi.mode, reference: oi.reference }] : undefined;
  pf = wirePayFields(dlg, { total, paid, shot: r.payShot || '', parts: keep, reread: !keep && !!r.payShot && /^\s*\[/.test(String(r.payShot)), hideWhenUnpaid: true, onPayChange: syncPaidMode });
  syncPaidMode(was);
  dlg.onclose = () => dlg.remove();
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  f.onsubmit = e => {
    e.preventDefault();
    const pay = f.elements.pay.value, shot = pf.getShot(), amt = +amtIn.value || 0;
    if (pay !== 'Not paid' && !shot) return alert('Attach the payment screenshot.');
    if (pay !== 'Not paid' && !(amt > 0)) return alert('Enter the amount received.');
    if (shot) r.payShot = shot; else delete r.payShot;
    const savedPay = pay === 'Not paid' ? 'Not paid' : payStateFromAmt(total, paid, amt);
    (r.prod ||= {}).orderInfo = {
      ...(r.prod?.orderInfo || {}), pay: savedPay,
      ...(pay !== 'Not paid' ? { amount: amt, date: f.elements.date.value || day(0), time: f.elements.time.value || '', mode: f.elements.mode.value, reference: f.elements.reference.value.trim() } : { amount: 0 }),
      parts: pf.getParts(),
      note: f.elements.notes.value.trim(),
      ...(f.elements.notes.value.trim() ? { noteBy: user.name } : {})
    };
    dlg.close(); done();
  };
}
