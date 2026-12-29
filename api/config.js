// Hands the browser the two public Supabase values set in Vercel > Environment Variables.
module.exports = (req, res) => {
  const url = (process.env.PROJECT_URL || '').trim().replace(/\/(rest\/v1)?\/?$/, '');
  const key = (process.env.SUPABASE_KEY || '').trim();
  res.setHeader('Cache-Control', 'no-store');
  if (!url || !key) return res.status(200).json({ configured: false });
  let role = '';
  try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role } catch {}
  // never send a secret key to browsers
  if (key.startsWith('sb_secret_') || role === 'service_role')
    return res.status(500).json({ error: 'SUPABASE_KEY is a secret key. Replace it in Vercel with the publishable key, and rotate the secret key in Supabase.' });
  res.status(200).json({ configured: true, url, key, pushKey: (process.env.VAPID_PUBLIC_KEY || '').trim() });
};
