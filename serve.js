// Local preview server: node serve.js, then open http://localhost:5178
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp' };
const files = ['index.html', 'style.css', 'theme.js', 'data.js', 'app.js', 'boot.js', 'login.js', 'demo.js', 'docform.js', 'history.js', 'customer.js', 'attendance.js', 'punch.js', 'sw.js', 'logo.webp'];
http.createServer((req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!files.includes(name)) { res.writeHead(404); return res.end('Not found') }
  res.writeHead(200, { 'Content-Type': types[path.extname(name)], 'Cache-Control': 'no-store' });
  fs.createReadStream(path.join(__dirname, name)).pipe(res);
}).listen(process.env.PORT || 5178, '127.0.0.1');
