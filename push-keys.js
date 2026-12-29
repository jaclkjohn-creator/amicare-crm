// Run once on your computer: node push-keys.js
// Copy the three lines into Vercel > Settings > Environment Variables. Do not share or save them anywhere else.
const crypto = require('crypto');
const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const k = privateKey.export({ format: 'jwk' }), bytes = v => Buffer.from(v, 'base64url');
console.log('VAPID_PUBLIC_KEY=' + Buffer.concat([Buffer.from([4]), bytes(k.x), bytes(k.y)]).toString('base64url'));
console.log('VAPID_PRIVATE_KEY=' + k.d);
console.log('CRON_SECRET=' + crypto.randomBytes(24).toString('base64url'));
