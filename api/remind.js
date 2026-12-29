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
    // clock in: at office time and again 20 minutes later, Monday to Saturday
    if (ist.getUTCDay() !== 0) {
      const [org] = await db('settings?select=extra&id=eq.org'), start = org?.extra?.work?.start || '10:00';
      const after = ist.getUTCHours() * 60 + ist.getUTCMinutes() - (+start.slice(0, 2) * 60 + +start.slice(3, 5));
      const round = after >= 0 && after < 5 ? 1 : after >= 20 && after < 25 ? 2 : 0;
      if (round) {
        const [people, present, requests] = await Promise.all([db('profiles?select=id,name,role,status'), db(`attendance?select=name&date=eq.${today}`), db('att_requests?select=name,date,extra&status=eq.Approved')]);
        const away = q => (q.extra?.type === 'Leave' && q.date <= today && today <= (q.extra.to || q.date)) || (q.extra?.type === 'Half day' && q.extra.half === 'First half' && q.date === today);
        const skip = new Set([...present.map(a => a.name), ...requests.filter(away).map(q => q.name)]);
        const rows = people.filter(p => p.status === 'Active' && !['Super Admin', 'Admin'].includes(p.role) && !skip.has(p.name) && subs.some(s => s.user_id === p.id))
          .map(p => ({ id: `clockin-${p.id}-${today}-${round}`, user_id: p.id, at: new Date(now).toISOString(), title: 'Please clock in', body: `Office starts at ${start}.`, href: './#/attendance' }));
        if (rows.length) await db('push_queue', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) });
      }
    }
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
