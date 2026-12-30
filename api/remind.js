// Phone reminders. Supabase calls this every 5 minutes (reminders.sql): it adds the clock in reminders when
// office time comes, then pushes everything due in push_queue. A push carries no text; the phone's sw.js
// asks this same address for it, proving itself with its own secret push address.
// Needs SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and CRON_SECRET in Vercel.
const crypto = require('crypto');
// only real browser push services are ever called, whatever a saved address says
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

const authorization = (endpoint, pub, priv) => {
  const raw = Buffer.from(pub, 'base64url'), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const key = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: priv, x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
  const body = b64({ typ: 'JWT', alg: 'ES256' }) + '.' + b64({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'example.com') });
  return `vapid t=${body}.${crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${pub}`;
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  const env = k => (process.env[k] || '').trim();
  const url = env('PROJECT_URL').replace(/\/(rest\/v1)?\/?$/, ''), secret = env('SUPABASE_SERVICE_ROLE_KEY');
  const pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_KEY'), cron = env('CRON_SECRET');
  if (!url || !secret || !pub || !priv || !cron) return fail(500, 'Reminders are not set up: add the keys in Vercel and redeploy.');
  const headers = { apikey: secret, 'Content-Type': 'application/json', ...(secret.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + secret }) };
  const db = async (path, options = {}) => { const r = await fetch(`${url}/rest/v1/${path}`, { ...options, headers: { ...headers, ...options.headers } }); if (!r.ok) throw new Error(path); const t = await r.text(); return t ? JSON.parse(t) : [] };

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    // a phone asking what its push was about: only the last few minutes, only for its own person
    if (body.endpoint) {
      const [sub] = await db(`push_subs?select=user_id&endpoint=eq.${encodeURIComponent(body.endpoint)}`);
      if (!sub) return res.status(200).json([]);
      return res.status(200).json(await db(`push_queue?select=id,title,body,href&user_id=eq.${sub.user_id}&sent_at=gte.${new Date(Date.now() - 6 * 60000).toISOString()}&order=at`));
    }
    if (req.headers.authorization !== 'Bearer ' + cron) return fail(401, 'Not allowed.');

    const now = Date.now(), ist = new Date(now + 5.5 * 3600e3), today = ist.toISOString().slice(0, 10);
    const subs = await db('push_subs?select=endpoint,user_id');
    // clock in (Monday to Saturday): at the person's start time and 20 minutes later.
    // clock out: 10 minutes before their logout time and on time. Approved requests change both (see shiftFor in attendance.js).
    const [org] = await db('settings?select=extra&id=eq.org'), work = org?.extra?.work || {};
    const toMins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), text = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const shiftFor = (p, requests) => {
      const i = /^Mahim/.test(p.role) ? 1 : /^Bhiwandi/.test(p.role) ? 2 : 0;
      let start = work.start || '10:00', end = work.offices?.[i]?.end || (i === 0 ? '18:30' : work.end || '19:00'), away = false;
      const half = text(Math.round((toMins(start) + toMins(end)) / 2));
      requests.filter(q => q.name === p.name).forEach(q => {
        const x = q.extra || {};
        if (x.type === 'Leave' && q.date <= today && today <= (x.to || q.date)) away = true;
        else if (q.date !== today) return;
        else if (x.type === 'Half day') x.half === 'First half' ? start = half : end = half;
        else if (x.type === 'Outside office work' && q.clock_out > end) end = q.clock_out;
      });
      return { start: toMins(start), end: toMins(end), away };
    };
    const time = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
    const [people, present, requests] = await Promise.all([db('profiles?select=id,name,role,status'), db(`attendance?select=name,clock_out&date=eq.${today}`), db('att_requests?select=name,date,clock_out,extra&status=eq.Approved')]);
    const at = ist.getUTCHours() * 60 + ist.getUTCMinutes(), inWindow = m => at >= m && at < m + 5;
    const rows = [];
    people.filter(p => p.status === 'Active' && !['Super Admin', 'Admin'].includes(p.role) && subs.some(s => s.user_id === p.id)).forEach(p => {
      const s = shiftFor(p, requests), mine = present.find(a => a.name === p.name);
      const add = (key, title, body) => rows.push({ id: `clockin-${p.id}-${today}-${key}`, user_id: p.id, at: new Date(now).toISOString(), title, body, href: './#/attendance' });
      if (!mine && !s.away && ist.getUTCDay() !== 0) {
        if (inWindow(s.start)) add('1', 'Please clock in', `Office starts at ${time(s.start)}.`);
        else if (inWindow(s.start + 20)) add('2', 'Please clock in', `Office started at ${time(s.start)}.`);
      }
      if (mine && !mine.clock_out) {
        if (inWindow(s.end - 10)) add('out1', 'Logout time is near', `Clock out at ${time(s.end)}.`);
        else if (inWindow(s.end)) add('out2', 'Time to clock out', `It is ${time(s.end)}. Please clock out.`);
      }
    });
    if (rows.length) await db('push_queue', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) });
    // mark what is due as sent first, so two runs never send the same thing
    const due = await db(`push_queue?sent_at=is.null&at=lte.${new Date(now).toISOString()}&at=gte.${new Date(now - 2 * 3600e3).toISOString()}&select=user_id`,
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ sent_at: new Date(now).toISOString() }) });
    const users = new Set(due.map(d => d.user_id));
    let sent = 0;
    await Promise.all(subs.filter(s => users.has(s.user_id)).map(async s => {
      try {
        const target = new URL(s.endpoint);
        if (target.protocol !== 'https:' || !PUSH_HOSTS.test(target.hostname)) return;
        const r = await fetch(s.endpoint, { method: 'POST', headers: { Authorization: authorization(s.endpoint, pub, priv), TTL: '1800', Urgency: 'high' } });
        if (r.ok) sent++;
        // the phone has removed this registration
        else if (r.status === 404 || r.status === 410) await db(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });
      } catch { /* one phone failing must not stop the others */ }
    }));
    res.status(200).json({ sent });
  } catch {
    fail(500, 'Could not read the database. Run reminders.sql and attendance.sql in Supabase.');
  }
};
