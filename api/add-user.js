// Lets a logged-in Admin or Super Admin create a staff login.
// Needs SUPABASE_SERVICE_ROLE_KEY in Vercel > Environment Variables. That key stays on the server.
const ROLES = ['Super Admin', 'Admin', 'Sales Manager', 'Sales Executive', 'Operations', 'Sample Head', 'Sion Dispatch', 'Bhiwandi Dispatch', 'Mahim Dispatch'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') return fail(405, 'Use POST.');
  const url = (process.env.PROJECT_URL || '').trim().replace(/\/(rest\/v1)?\/?$/, '');
  const anon = (process.env.SUPABASE_KEY || '').trim();
  const secret = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !anon || !secret) return fail(500, 'Adding employees is not set up yet: add SUPABASE_SERVICE_ROLE_KEY in Vercel and redeploy.');
  const admin = { apikey: secret, 'Content-Type': 'application/json', ...(secret.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + secret }) };

  try {
    // who is asking?
    const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: req.headers.authorization || '' } });
    if (!who.ok) return fail(401, 'Please log in again.');
    const { id } = await who.json();
    const [me] = await (await fetch(`${url}/rest/v1/profiles?id=eq.${id}&select=role,status`, { headers: admin })).json();
    if (!me || me.status !== 'Active' || !['Super Admin', 'Admin'].includes(me.role)) return fail(403, 'Only an Admin can add employees.');

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const name = String(body.name || '').trim(), username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || ''), role = String(body.role || '');
    if (!name) return fail(400, 'Enter the name.');
    if (!/^[a-z0-9._-]{2,30}$/.test(username)) return fail(400, 'Username: 2 to 30 letters or numbers, no spaces.');
    if (password.length < 8) return fail(400, 'The password needs at least 8 characters.');
    if (!ROLES.includes(role)) return fail(400, 'Choose a role.');
    if (role === 'Super Admin' && me.role !== 'Super Admin') return fail(403, 'Only a Super Admin can add a Super Admin.');
    const names = await (await fetch(`${url}/rest/v1/profiles?select=name`, { headers: admin })).json();
    if (names.some(p => p.name.toLowerCase() === name.toLowerCase())) return fail(409, 'That name already exists.');

    const made = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email: username + '@example.com', password, email_confirm: true }) });
    const account = await made.json();
    if (!made.ok) return fail(400, /already/i.test(account.msg || account.message || '') ? 'That username is already taken.' : account.msg || account.message || 'Could not create the login.');

    const profile = { id: account.id, name, role, status: 'Active' };
    const saved = await fetch(`${url}/rest/v1/profiles`, { method: 'POST', headers: { ...admin, Prefer: 'return=minimal' }, body: JSON.stringify(profile) });
    if (!saved.ok) {
      // do not leave a login behind that has no role
      await fetch(`${url}/auth/v1/admin/users/${account.id}`, { method: 'DELETE', headers: admin });
      return fail(400, 'Could not save the name and role.');
    }
    res.status(200).json({ user: profile });
  } catch {
    fail(500, 'Could not reach the database. Try again.');
  }
};
