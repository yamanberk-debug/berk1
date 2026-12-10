// node preview.js t1 t2 ... → out/prev/f_<t>.png
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = __dirname; const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(`http://localhost:${port}/index.html`); await p.waitForFunction('window.ready||window.initError', null, { timeout: 60000 });
  const err = await p.evaluate('window.initError'); if (err) { console.log('INIT', err); process.exit(1); }
  fs.mkdirSync(path.join(root, 'out/prev'), { recursive: true });
  for (const t of process.argv.slice(2).map(Number)) { await p.evaluate(t => window.seek(t), t); await p.locator('canvas').screenshot({ path: path.join(root, `out/prev/f_${t.toFixed(1)}.png`) }); }
  await b.close(); srv.close();
});
