// IndiaMART leads. An Admin saves the Pull API key from the CRM; it is kept in the api_keys table,
// which only this server function can read. Needs SUPABASE_SERVICE_ROLE_KEY in Vercel.
const WAIT = 5 * 60 * 1000; // IndiaMART allows one call in 5 minutes
// IndiaMART expects Indian time written as 01-Jan-202209:00:00
const ist = ms => {
  const d = new Date(ms + 5.5 * 3600e3), p = n => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}-${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]}-${d.getUTCFullYear()}${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  const url = (process.env.PROJECT_URL || '').trim().replace(/\/(rest\/v1)?\/?$/, '');
  const anon = (process.env.SUPABASE_KEY || '').trim();
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !anon || !secret) return fail(500, 'Not set up yet: add SUPABASE_SERVICE_ROLE_KEY in Vercel and redeploy.');
  const admin = { apikey: secret, 'Content-Type': 'application/json', ...(secret.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + secret }) };
  const table = `${url}/rest/v1/api_keys`;
  const write = (name, value) => fetch(table, { method: 'POST', headers: { ...admin, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ name, value }) });

  try {
    const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: req.headers.authorization || '' } });
    if (!who.ok) return fail(401, 'Please log in again.');
    const { id } = await who.json();
    const [me] = await (await fetch(`${url}/rest/v1/profiles?id=eq.${id}&select=role,status`, { headers: admin })).json();
    if (!me || me.status !== 'Active' || !['Super Admin', 'Admin'].includes(me.role)) return fail(403, 'Only an Admin can use IndiaMART import.');

    const read = await fetch(`${table}?select=name,value`, { headers: admin });
    if (!read.ok) return fail(500, 'The api_keys table is missing: run indiamart.sql once in Supabase.');
    const saved = Object.fromEntries((await read.json()).map(r => [r.name, r.value]));
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    if (body.action === 'status') return res.status(200).json({ saved: !!saved.indiamart });
    if (body.action === 'save') {
      const key = String(body.key || '').trim();
      if (key.length < 10 || /\s/.test(key)) return fail(400, 'Paste the whole key from IndiaMART.');
      if (!(await write('indiamart', key)).ok) return fail(500, 'Could not save the key.');
      return res.status(200).json({ saved: true });
    }
    if (body.action !== 'import') return fail(400, 'Unknown request.');
    if (!saved.indiamart) return fail(400, 'Save the IndiaMART key first.');
    const now = Date.now(), wait = +saved.indiamart_last + WAIT - now;
    if (wait > 0) return fail(429, `IndiaMART allows one import every 5 minutes. Try again in ${Math.ceil(wait / 60000)} min.`);
    await write('indiamart_last', String(now));
    // the last 7 days every time (the most allowed), so nothing is missed; the CRM skips what it already has
    const q = new URLSearchParams({ glusr_crm_key: saved.indiamart, start_time: ist(now - 7 * 864e5 + 60000), end_time: ist(now) });
    const out = await (await fetch(`https://mapi.indiamart.com/wservce/crm/crmListing/v2/?${q}`)).json();
    if (+out.CODE === 204) return res.status(200).json({ leads: [] });
    if (+out.CODE !== 200) return fail(400, 'IndiaMART: ' + (out.MESSAGE || 'could not fetch the leads.'));
    res.status(200).json({ leads: out.RESPONSE || [] });
  } catch {
    fail(500, 'Could not reach IndiaMART or the database. Try again.');
  }
};
