// Clock in reminders. Supabase calls this at office time (reminders.sql); it sends a push to every
// staff phone that asked for reminders and has not clocked in. The push carries no data: sw.js shows the words.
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
  if (req.headers.authorization !== 'Bearer ' + cron) return fail(401, 'Not allowed.');
  const headers = { apikey: secret, ...(secret.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + secret }) };
  const read = async path => { const r = await fetch(`${url}/rest/v1/${path}`, { headers }); if (!r.ok) throw new Error(path); return r.json() };

  try {
    const now = new Date(Date.now() + 5.5 * 3600e3), today = now.toISOString().slice(0, 10); // Indian time
    if (now.getUTCDay() === 0) return res.status(200).json({ sent: 0, note: 'Sunday' });
    const [subs, people, present, requests] = await Promise.all([
      read('push_subs?select=endpoint,user_id'),
      read('profiles?select=id,name,role,status'),
      read(`attendance?select=name&date=eq.${today}`),
      read('att_requests?select=name,date,extra&status=eq.Approved')
    ]);
    const away = q => (q.extra?.type === 'Leave' && q.date <= today && today <= (q.extra.to || q.date)) || (q.extra?.type === 'Half day' && q.extra.half === 'First half' && q.date === today);
    const skip = new Set([...present.map(a => a.name), ...requests.filter(away).map(q => q.name)]);
    const due = new Set(people.filter(p => p.status === 'Active' && !['Super Admin', 'Admin'].includes(p.role) && !skip.has(p.name)).map(p => p.id));
    let sent = 0;
    await Promise.all(subs.filter(s => due.has(s.user_id)).map(async s => {
      try {
        const target = new URL(s.endpoint);
        if (target.protocol !== 'https:' || !PUSH_HOSTS.test(target.hostname)) return;
        const r = await fetch(s.endpoint, { method: 'POST', headers: { Authorization: authorization(s.endpoint, pub, priv), TTL: '1800', Urgency: 'high' } });
        if (r.ok) sent++;
        // the phone has removed this registration
        else if (r.status === 404 || r.status === 410) await fetch(`${url}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE', headers });
      } catch { /* one phone failing must not stop the others */ }
    }));
    res.status(200).json({ sent });
  } catch {
    fail(500, 'Could not read the database. Run reminders.sql and attendance.sql in Supabase.');
  }
};
