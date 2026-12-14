// Decides where data lives, then starts the app.
// With Supabase set up in Vercel: real logins and shared data. Without it: the browser-only demo.
(async () => {
  const KINDS = ['leads','items','customers','quotes','salesorders','invoices','challans','samples','sampleinvoices','reminders','payments','creditnotes','vendors','bills','expenses','settings'];
  const AUTH = 'amicare-auth';
  const start = async () => {
    for (const src of ['data.js','customer.js','history.js','docform.js','demo.js','app.js','login.js'])
      await new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.body.append(s) });
  };
  const screen = html => {
    document.body.classList.add('locked');
    document.querySelector('#login')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="login"><form class="card"><img src="logo.webp" alt="Ami Care Products"><h1>Ami Care CRM</h1>${html}</form></div>`);
    return document.querySelector('#login form');
  };
  const message = text => { const f = screen('<p class="err" role="alert"></p><button class="btn">Try again</button>'); f.querySelector('.err').textContent = text; f.onsubmit = e => { e.preventDefault(); localStorage.removeItem(AUTH); location.reload() } };

  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  let config;
  try {
    const res = await fetch('/api/config');
    if (res.status === 404 && local) return start();
    config = await res.json();
    if (config.error) return message(config.error);
  } catch { return local ? start() : message('Could not read the server settings. Check your connection.') }
  if (!config.configured) return start();
  // a demo role was picked on the login page: sample data in this browser only, Supabase is not touched
  if (localStorage.getItem('amicare-demo')) { window.DEMO_ON_LIVE = true; return start() }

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
    const f = screen('<label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="pass" type="password" autocomplete="current-password" required></label><p class="err" role="alert"></p><button class="btn primary">Log in</button><p class="mute">Or try the demo (sample data, saved only in this browser)</p><div class="quick">' +
      [['Super Admin'],['Admin'],['Sales Manager'],['Sales Executive'],['Sales Executive'],['Marketing'],['Order Dispatch'],['Accounts'],['Operations'],['Sample Head'],['Sion Dispatch'],['Bhiwandi Dispatch']].map(([role], i) => `<button type="button" class="btn" data-demo="u${i}">${role}${i === 3 ? ' 1' : i === 4 ? ' 2' : ''}</button>`).join('') + '</div>');
    f.querySelector('.quick').onclick = e => {
      const b = e.target.closest('[data-demo]');
      if (!b) return;
      localStorage.setItem('amicare-demo', '1');
      localStorage.setItem('amicare-crm-v2-session', b.dataset.demo);
      location.hash = '#/home'; location.reload();
    };
    f.onsubmit = async e => {
      e.preventDefault();
      try { await token('password', { email: f.elements.email.value.trim(), password: f.elements.pass.value }); location.hash = '#/home'; location.reload() }
      catch (err) { f.querySelector('.err').textContent = err.message }
    };
    return;
  }

  let users, rows;
  try {
    users = await all('profiles?select=*&order=name');
    rows = await all('records?select=kind,id,data&order=kind,id');
  } catch (err) { return message('Could not load data: ' + err.message) }
  const me = users.find(u => u.id === session.user.id && u.status === 'Active');
  if (!me) return message('This login has no active role yet. Ask the Super Admin to add it in Supabase.');

  const db = Object.fromEntries(KINDS.map(k => [k, []]));
  rows.forEach(r => db[r.kind].push({ ...r.data, id: r.id }));
  Object.assign(db, { users, demoCredits: [], moreLeads: [], demoV3: [] });

  const saved = new Map(rows.map(r => [r.kind + '/' + r.id, JSON.stringify({ ...r.data, id: r.id })]));
  let queue = Promise.resolve(), waiting = 0;
  const write = async (kind, record) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await api('records?on_conflict=kind,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ kind, id: record.id, data: record, updated_at: new Date().toISOString() }) });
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
    KINDS.forEach(k => db_()[k].forEach(r => now.set(k + '/' + r.id, [k, r])));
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
        const gone = await api(`records?kind=eq.${k}&id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
        if (!gone.length) throw new Error('You are not allowed to delete this record.');
      }
    }).catch(err => { alert('NOT SAVED: ' + err.message + '\nThe page will reload with what is stored.'); waiting = 0; location.reload() })
      .finally(() => waiting--);
  };
  // the app may replace whole lists, so always read its current copy
  let db_ = () => db;
  addEventListener('beforeunload', e => { if (waiting > 0) e.preventDefault() });

  window.CLOUD = {
    db, userId: me.id,
    // the settings default is only uploaded once someone changes it
    ready(current) { db_ = () => current; if (!saved.has('settings/org') && current.settings[0]) saved.set('settings/org', JSON.stringify(current.settings[0])) },
    sync,
    async logout() { await queue; localStorage.removeItem(AUTH); location.hash = ''; location.reload() }
  };
  await start();
})();
