// Decides where data lives, then starts the app.
// With Supabase set up in Vercel: real logins and shared data. Without it: the browser-only demo.
(async () => {
  const s = (js, col = js) => [js, col, 's'];
  const n = (js, col = js) => [js, col, 'n'];
  const n0 = (js, col = js) => [js, col, 'n0'];
  const b = (js, col = js) => [js, col, 'b'];
  const ja = (js, col = js) => [js, col, 'ja'];
  const jo = (js, col = js) => [js, col, 'jo'];
  const jn = (js, col = js) => [js, col, 'jn'];
  const DOC_COLS = [s('number'), s('date'), s('customer'), s('owner'), s('status'), s('reference'), s('subject'), s('notes'), s('terms'), n0('discount'), s('discountType', 'discount_type'), s('taxType', 'tax_type'), n0('taxRate', 'tax_rate'), s('adjustmentLabel', 'adjustment_label'), n0('adjustment'), ja('lines')];

  const TABLES = {
    leads: { table: 'leads', cols: [s('name'), s('phone'), s('source'), s('segment'), s('stage'), s('reason'), s('followup'), s('followupTime', 'followup_time'), s('reminder'), s('owner'), s('notes'), n('amount'), s('stageDate', 'stage_date'), n('stageValue', 'stage_value'), ja('items'), ja('history')] },
    items: { table: 'items', cols: [s('name'), s('type'), s('unit'), s('hsn'), n0('rate'), n0('cost'), n0('tax'), n('stock'), s('description')] },
    customers: { table: 'customers', cols: [s('name'), s('type'), s('company'), s('first'), s('last'), s('phone'), s('workCode', 'work_code'), s('work'), s('mobileCode', 'mobile_code'), s('mobile'), s('email'), s('state'), s('address'), s('gstTreatment', 'gst_treatment'), s('gstin'), s('taxPref', 'tax_pref'), s('pan'), s('terms'), n0('opening'), s('source'), s('owner'), b('prospect'), jo('billing'), jo('shipping'), ja('shippingAddrs', 'shipping_addrs'), jn('panCard', 'pan_card'), ja('contacts'), ja('custom'), ja('documents')] },
    quotes: { table: 'quotes', cols: [...DOC_COLS, s('expiry'), s('shipment'), s('team'), s('delivery'), s('payTerms', 'pay_terms'), s('payShot', 'pay_shot'), jn('prod'), jn('billTo', 'bill_to'), jn('shipTo', 'ship_to'), ja('files')] },
    invoices: { table: 'invoices', cols: [...DOC_COLS, s('due'), s('payStatus', 'pay_status'), s('payTerms', 'pay_terms'), s('quote'), s('salesorder'), s('sample'), s('remindOn', 'remind_on'), s('remindTime', 'remind_time'), s('remindReason', 'remind_reason'), b('remindDone', 'remind_done'), jn('rejected'), jn('billTo', 'bill_to'), jn('shipTo', 'ship_to'), ja('files')] },
    challans: { table: 'delivery_challans', cols: [...DOC_COLS, s('courier'), s('tracking'), jn('billTo', 'bill_to'), jn('shipTo', 'ship_to')] },
    samples: { table: 'sample_orders', cols: [...DOC_COLS, s('shipment'), s('sampleType', 'sample_type'), s('team'), s('deliveryStatus', 'delivery_status'), s('deliveryType', 'delivery_type'), s('delivery'), s('courier'), s('tracking'), s('dispatchDate', 'dispatch_date'), s('deliveryDate', 'delivery_date'), s('followup'), s('followupTime', 'followup_time'), s('callReason', 'call_reason'), b('deliveryChecked', 'delivery_checked'), s('fromQuote', 'from_quote'), s('payTerms', 'pay_terms'), s('payShot', 'pay_shot'), jn('prod'), jn('approved'), jn('rejected'), jn('billTo', 'bill_to'), jn('shipTo', 'ship_to'), ja('files')] },
    sampleinvoices: { table: 'sample_invoices', cols: [s('number'), s('date'), s('sample'), s('customer'), s('owner'), s('payStatus', 'pay_status'), s('by'), s('subject'), s('notes'), s('terms'), n0('discount'), s('discountType', 'discount_type'), s('taxType', 'tax_type'), n0('taxRate', 'tax_rate'), s('adjustmentLabel', 'adjustment_label'), n0('adjustment'), ja('lines')] },
    payments: { table: 'payments', cols: [s('number'), s('date'), s('time'), s('invoice'), s('customer'), n0('amount'), s('mode'), s('reference'), s('notes'), s('shot'), jn('verified')] },
    creditnotes: { table: 'credit_notes', cols: [s('number'), s('date'), s('invoice'), s('customer'), n0('amount'), s('reason')] },
    reminders: { table: 'reminders', cols: [s('title'), s('date'), s('time'), s('customer'), s('phone'), s('reason'), s('owner'), b('done')] },
    reminderLog: { table: 'reminder_logs', cols: [s('kind'), s('recId', 'rec_id'), s('date'), s('time'), s('by'), s('status'), s('note'), jn('next')] },
    issues: { table: 'issues', cols: [s('soId', 'so_id'), s('so'), s('customer'), s('text'), s('by'), s('role'), s('date'), s('time'), s('status'), ja('log'), jn('resolution')] },
    vendors: { table: 'vendors', cols: [s('name'), s('phone'), s('email'), s('gstin'), s('address')] },
    bills: { table: 'bills', cols: [s('number'), s('date'), s('due'), s('vendor'), n0('amount'), s('status')] },
    expenses: { table: 'expenses', cols: [s('date'), s('category'), s('vendor'), n0('amount'), s('mode'), s('notes')] },
    stockMoves: { table: 'stock_moves', cols: [s('kind'), s('item'), s('warehouse'), n0('qty'), s('date'), s('time'), s('by'), s('note'), s('ref')] },
    purchases: { table: 'purchases', cols: [s('number'), s('date'), s('vendor'), s('warehouse'), n0('total'), ja('lines')] },
    attendance: { table: 'attendance', cols: [s('name'), s('date'), s('clockIn', 'clock_in'), s('clockOut', 'clock_out'), s('place')] },
    payslips: { table: 'payslips', cols: [s('name'), s('month'), n0('net')] },
    faces: { table: 'faces', cols: [s('name'), ja('descriptor')] },
    attRequests: { table: 'att_requests', cols: [s('name'), s('date'), s('clockIn', 'clock_in'), s('clockOut', 'clock_out'), s('status')] },
    settings: { table: 'settings', cols: [s('company'), s('gstin'), s('state'), s('phone'), s('address'), s('bank'), n0('discountLimit', 'discount_limit')] }
  };
  const KINDS = Object.keys(TABLES);
  const toRow = (kind, r) => {
    const spec = TABLES[kind], row = { id: r.id, updated_at: new Date().toISOString() }, known = new Set(['id']);
    for (const [js, col, type] of spec.cols) {
      known.add(js);
      const v = r[js];
      if (type === 's') row[col] = v == null ? '' : String(v);
      else if (type === 'n') row[col] = v === '' || v == null || Number.isNaN(+v) ? null : +v;
      else if (type === 'n0') row[col] = v === '' || v == null || Number.isNaN(+v) ? 0 : +v;
      else if (type === 'b') row[col] = !!v;
      else if (type === 'ja') row[col] = Array.isArray(v) ? v : [];
      else if (type === 'jo') row[col] = v && typeof v === 'object' ? v : {};
      else row[col] = v ?? null;
    }
    const extra = {};
    for (const [k, v] of Object.entries(r)) if (!known.has(k) && v !== undefined) extra[k] = v;
    row.extra = extra;
    return row;
  };
  const fromRow = (kind, row) => {
    const spec = TABLES[kind], r = { ...(row.extra || {}), id: row.id };
    for (const [js, col, type] of spec.cols) {
      const v = row[col];
      if (type === 'n' || type === 'jn') { if (v != null) r[js] = type === 'n' ? +v : v }
      else if (type === 'n0') r[js] = v == null ? 0 : +v;
      else if (type === 'b') r[js] = !!v;
      else if (type === 'ja') r[js] = Array.isArray(v) ? v : [];
      else if (type === 'jo') r[js] = v && typeof v === 'object' ? v : {};
      else r[js] = v ?? '';
    }
    return r;
  };

  const AUTH = 'amicare-auth';
  // the copy that lets Clock In open with no internet (not on file:// or in the packed Android app)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  const start = async () => {
    for (const src of ['data.js','customer.js','history.js','docform.js','demo.js','attendance.js','app.js','login.js'])
      await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.body.append(s) });
  };
  const screen = html => {
    document.body.classList.add('locked');
    document.querySelector('#login')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="login"><form class="card"><img src="logo.webp" alt="Ami Care Products"><h1>Ami Care CRM</h1>${html}</form></div>`);
    return document.querySelector('#login form');
  };
  // with no internet the person stays logged in: only a real answer from the server can end a session
  const offline = () => { const snap = readJson(SNAP, null), auth = readJson(AUTH, null); if (snap && auth?.user?.id === snap.id) { offlineScreen(snap); return true } return false };
  const message = text => { const f = screen('<p class="err" role="alert"></p><button class="btn">Try again</button>'); f.querySelector('.err').textContent = text; f.onsubmit = e => { e.preventDefault(); if (navigator.onLine) localStorage.removeItem(AUTH); location.reload() } };

  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  let config;
  try {
    const res = await fetch('/api/config');
    if (res.status === 404 && local) return start();
    config = await res.json();
    if (config.error) return message(config.error);
  } catch { return local ? start() : offline() || message('Could not read the server settings. Check your connection.') }
  if (!config.configured) return start();
  // the live login has no demo buttons; a phone left in the demo goes back to the real login
  localStorage.removeItem('amicare-demo');

  let session = JSON.parse(localStorage.getItem(AUTH) || 'null');
  const keep = s => { session = s; localStorage.setItem(AUTH, JSON.stringify(s)) };
  const token = async (type, body) => {
    const res = await fetch(`${config.url}/auth/v1/token?grant_type=${type}`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json();
    if (!res.ok) throw new Error(out.msg || out.error_description || 'Login failed');
    keep(out);
  };
  const api = async (path, options = {}, retried) => {
    const res = await fetch(`${config.url}/rest/v1/${path}`, { ...options, headers: { apikey: config.key, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json', ...options.headers } });
    if (res.status === 401 && !retried) { await token('refresh_token', { refresh_token: session.refresh_token }); return api(path, options, true) }
    const text = await res.text(), out = text ? JSON.parse(text) : null;
    if (!res.ok) throw Object.assign(new Error(out?.message || res.statusText), { code: out?.code });
    return out;
  };
  const all = async path => {
    const rows = [];
    for (;;) { const page = await api(`${path}&limit=1000&offset=${rows.length}`); rows.push(...page); if (page.length < 1000) return rows }
  };

  if (!session) {
    // staff type just a username: it stands for username@example.com in Supabase. A full email still works.
    const f = screen('<label>Username<input name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Password<span class="pwWrap"><input name="pass" type="password" autocomplete="current-password" required><button type="button" class="pwEye" data-eye aria-pressed="false">Show</button></span></label><p class="err" role="alert"></p><button class="btn primary">Log in</button>');
    f.onsubmit = async e => {
      e.preventDefault();
      try { await token('password', { email: (v => v.includes('@') ? v : v + '@example.com')(f.elements.email.value.trim().toLowerCase()), password: f.elements.pass.value }); location.hash = '#/home'; location.reload() }
      catch (err) { f.querySelector('.err').textContent = err.message }
    };
    return;
  }

  let users, loaded, noStock = false, noPurchase = false, noAttendance = false;
  const stamps = new Map(); // row -> when it was last changed, to spot other people's changes
  try {
    users = await all('profiles?select=*&order=name');
    loaded = await Promise.all(KINDS.map(async k => {
      // the app still opens before inventory.sql has been run
      const rows = await all(`${TABLES[k].table}?select=*&order=id`).catch(err => { if (k === 'stockMoves') noStock = true; else if (k === 'purchases') noPurchase = true; else if (['attendance', 'payslips', 'faces', 'attRequests'].includes(k)) noAttendance = true; else throw err; return [] });
      rows.forEach(x => stamps.set(k + '/' + x.id, x.updated_at));
      return [k, rows.map(r => fromRow(k, r))];
    }));
  } catch (err) { if (err instanceof TypeError && offline()) return; return message('Could not load data: ' + err.message) }
  const me = users.find(u => u.id === session.user.id && u.status === 'Active');
  if (!me) return message('This login has no active role yet. Ask the Super Admin to add it in Supabase.');

  const db = Object.fromEntries(loaded);
  Object.assign(db, { users, demoCredits: [], moreLeads: [], demoV3: [], quotesDraftV1: [], acpItems2: [], acpDocs: [] });

  const saved = new Map();
  KINDS.forEach(k => db[k].forEach(r => saved.set(k + '/' + r.id, JSON.stringify(r))));
  let queue = Promise.resolve(), waiting = 0;
  const write = async (kind, record) => {
    const tbl = TABLES[kind].table;
    for (let attempt = 0; ; attempt++) {
      try {
        return await api(`${tbl}?on_conflict=id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(toRow(kind, record)) });
      } catch (err) {
        // someone else already used this document number: take the next one
        const m = err.code === '23505' && /^(.*?)(\d+)$/.exec(record.number || '');
        if (!m || attempt > 200) throw err;
        record.number = m[1] + String(+m[2] + 1).padStart(m[2].length, '0');
      }
    }
  };
  const sync = () => {
    const now = new Map();
    KINDS.forEach(k => (db_()[k] || []).forEach(r => now.set(k + '/' + r.id, [k, r])));
    const changed = [...now].filter(([key, [, r]]) => saved.get(key) !== JSON.stringify(r));
    const removed = [...saved.keys()].filter(key => !now.has(key));
    changed.forEach(([key, [, r]]) => saved.set(key, JSON.stringify(r)));
    removed.forEach(key => saved.delete(key));
    if (!changed.length && !removed.length) return;
    waiting++;
    queue = queue.then(async () => {
      for (const [, [k, r]] of changed) await write(k, r);
      for (const key of removed) {
        const [k, id] = key.split('/');
        const gone = await api(`${TABLES[k].table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
        if (!gone.length) throw new Error('You are not allowed to delete this record.');
      }
    }).catch(async err => { await popUp('NOT SAVED: ' + err.message + '\nThe page will reload with what is stored.', { cancel: false }); waiting = 0; location.reload() })
      .finally(() => waiting--);
  };
  // clock ins are sent on their own, so one tapped with no internet waits and is tried again
  let sending = false;
  const flush = async () => {
    if (sending || noAttendance) return;
    sending = true;
    try {
      for (const p of pendingPunches().filter(p => p.uid === me.id)) {
        const rec = { ...p, ...(p.offline ? { sentAt: new Date().toISOString() } : {}) };
        saved.set('attendance/' + rec.id, JSON.stringify(rec));
        const list = db_().attendance, i = list.findIndex(a => a.id === rec.id);
        if (i < 0) list.push(rec); else list[i] = rec;
        await write('attendance', rec);
        dropPunch(p);
        dispatchEvent(new Event('punch-sent'));
      }
    } catch (err) { console.warn('Clock in not sent yet', err) } // stays waiting
    sending = false;
  };
  addEventListener('online', flush);
  setInterval(flush, 60000);
  // Other people's changes: every few seconds ask which rows changed lately (ids and times only) and fetch
  // just those. The full list of ids is compared less often, which also finds deleted rows.
  const RECENT = 10 * 60000, FULL = 2 * 60000; // RECENT also covers a phone whose clock is a little wrong
  let pulling = false, lastFull = Date.now();
  // only: just these kinds (and 'users'), after Supabase has said they changed
  const pull = async (full, only) => {
    if (pulling || waiting || !navigator.onLine) return;
    pulling = true;
    try {
      full ||= !only && Date.now() - lastFull > FULL;
      const since = encodeURIComponent(new Date(Date.now() - RECENT).toISOString());
      let touched = false;
      await Promise.all(KINDS.filter(k => !only || only.has(k)).map(async k => {
        const table = TABLES[k].table;
        let list, rows = [];
        try {
          list = await all(`${table}?select=id,updated_at&order=id` + (full ? '' : `&updated_at=gt.${since}`));
          const ids = list.filter(x => stamps.get(k + '/' + x.id) !== x.updated_at).map(x => '"' + encodeURIComponent(x.id) + '"');
          for (let i = 0; i < ids.length; i += 40) rows.push(...await api(`${table}?select=*&id=in.(${ids.slice(i, i + 40).join(',')})`));
        } catch { return } // a table not set up, or a bad moment: try again next time
        if (waiting) return; // something is being saved here: leave it until that is done
        const mine = db_()[k] ||= [];
        for (const row of rows) {
          const key = k + '/' + row.id, next = fromRow(k, row), at = mine.findIndex(r => r.id === row.id);
          stamps.set(key, row.updated_at);
          if (at >= 0 && JSON.stringify(mine[at]) === JSON.stringify(next)) continue;
          // changed in place, so a screen already holding the record sees the new values
          if (at >= 0) { for (const f in mine[at]) if (!(f in next)) delete mine[at][f]; Object.assign(mine[at], next) }
          else mine.push(next);
          saved.set(key, JSON.stringify(at >= 0 ? mine[at] : next));
          touched = true;
        }
        if (!full) return;
        const there = new Set(list.map(x => k + '/' + x.id));
        for (const key of [...stamps.keys()]) if (key.startsWith(k + '/') && !there.has(key)) {
          const at = mine.findIndex(r => k + '/' + r.id === key);
          if (at >= 0) { mine.splice(at, 1); touched = true }
          stamps.delete(key); saved.delete(key);
        }
      }));
      if (only ? only.has('users') : full) {
        if (!only) lastFull = Date.now();
        const people = await all('profiles?select=*&order=name');
        // switched off by an admin: start again, which shows the login page
        if (!people.some(u => u.id === me.id && u.status === 'Active')) return location.reload();
        const list = db_().users, key = l => JSON.stringify(l.map(u => [u.id, u.name, u.role, u.status]).sort());
        if (key(list) !== key(people)) { list.splice(0, list.length, ...people); touched = true }
      }
      if (touched) dispatchEvent(new Event('data-changed'));
    } catch (err) { console.warn('Could not look for changes', err) }
    finally { pulling = false }
  };
  // Supabase Realtime tells us at once which table changed (realtime.sql switches it on); that table is then
  // read the usual way. Until a first message arrives the check stays frequent, after that it is only a backup.
  let live = false, lastCheck = 0;
  setInterval(() => { if (!document.hidden && Date.now() - lastCheck >= (live ? 60000 : 7000)) { lastCheck = Date.now(); pull() } }, 8000);
  const wanted = new Map(); // kind -> whether its rows may have been deleted
  let timer = 0;
  const later = () => { timer ||= setTimeout(async () => {
    timer = 0;
    if (pulling || waiting) return later();
    const todo = [...wanted]; wanted.clear();
    for (const full of [false, true]) {
      const kinds = new Set(todo.filter(x => x[1] === full).map(x => x[0]));
      if (kinds.size) await pull(full, kinds);
    }
  }, 300) };
  const listen = () => {
    if (typeof WebSocket !== 'function') return;
    const ws = new WebSocket(config.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(config.key) + '&vsn=1.0.0');
    let ref = 0, beat = 0;
    const send = (topic, event, payload) => ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref) }));
    ws.onopen = () => {
      send('realtime:crm', 'phx_join', { config: { postgres_changes: [{ event: '*', schema: 'public' }] }, access_token: session.access_token });
      beat = setInterval(() => { send('phoenix', 'heartbeat', {}); send('realtime:crm', 'access_token', { access_token: session.access_token }) }, 25000);
    };
    ws.onmessage = e => {
      let data;
      try { const m = JSON.parse(e.data); if (m.event !== 'postgres_changes') return; data = m.payload.data } catch { return }
      const kind = data.table === 'profiles' ? 'users' : KINDS.find(k => TABLES[k].table === data.table);
      if (!kind) return;
      live = true;
      wanted.set(kind, wanted.get(kind) || data.type === 'DELETE');
      later();
    };
    // dropped (no signal, phone asleep): back to frequent checks, then connect again
    ws.onclose = () => { clearInterval(beat); live = false; setTimeout(listen, 5000) };
  };
  listen();
  // coming back to the app or the tab: catch up at once
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(true) });
  addEventListener('online', () => pull(true));
  // the app may replace whole lists, so always read its current copy
  let db_ = () => db;
  addEventListener('beforeunload', e => { if (waiting > 0) e.preventDefault() });

  window.CLOUD = {
    db, userId: me.id, noStock, noPurchase, noAttendance,
    // the settings default is only uploaded once someone changes it
    ready(current) { db_ = () => current; if (!saved.has('settings/org') && current.settings[0]) saved.set('settings/org', JSON.stringify(current.settings[0])) },
    sync, flush, pull,
    // phones that want reminders
    pushKey: config.pushKey,
    // what should ring, and when; rows already sent are left alone
    async queueReminders(rows) {
      await api('push_queue?sent_at=is.null&user_id=eq.' + me.id + (rows.length ? '&id=not.in.(' + rows.map(x => '"' + encodeURIComponent(x.id) + '"').join(',') + ')' : '') + '&id=not.like.clockin-*', { method: 'DELETE' });
      if (rows.length) await api('push_queue', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows.map(x => ({ ...x, user_id: me.id }))) });
    },
    async savePush(endpoint) {
      await api('push_subs', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ endpoint, user_id: me.id }) });
      localStorage.setItem('amicare-push', me.id);
    },
    // the app adds a clock in to its own list, and this stops the normal saving sending it a second time
    punched(rec) { saved.set('attendance/' + rec.id, JSON.stringify(rec)); keepPunch(rec); flush() },
    // admins create staff logins through our own server function
    async addUser(details) {
      await api('profiles?select=id&limit=1'); // renews an expired login first
      const res = await fetch('/api/add-user', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(details) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Could not add the employee.');
      return out.user;
    },
    async indiamart(body) {
      await api('profiles?select=id&limit=1');
      const res = await fetch('/api/indiamart', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'IndiaMART import works on the deployed site only.');
      return out;
    },
    async logout() {
      await queue;
      // a phone that is logged out stops getting this person's reminders
      try {
        const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
        if (sub) await api('push_subs?endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE' });
      } catch { }
      localStorage.removeItem('amicare-push'); localStorage.removeItem(AUTH); localStorage.removeItem(SNAP); location.hash = ''; location.reload() }
  };
  await start();
})();

// "Show" button beside the password box on either login screen
document.addEventListener('click', e => {
  const b = e.target.closest('[data-eye]'); if (!b) return;
  const input = b.previousElementSibling, show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  b.textContent = show ? 'Hide' : 'Show';
  b.setAttribute('aria-pressed', show);
});
