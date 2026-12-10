// usage: node render.js            -> out/final.mp4
//        node render.js 1.2 5 9.4   -> preview PNGs at those times in previews/
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('playwright');
const ROOT = __dirname, FPS = 30;
const LAND = process.env.LAND === '1';
const W = LAND ? 1920 : 1080, H = LAND ? 1080 : 1920;
const OUTNAME = LAND ? 'final-yatay.mp4' : 'final.mp4';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html${LAND ? '?land' : ''}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const canvas = await page.$('canvas');
  const times = process.argv.slice(2).map(Number);
  if (times.length) {
    fs.mkdirSync(path.join(ROOT, 'previews'), { recursive: true });
    for (const t of times) {
      await page.evaluate(t => window.seek(t), t);
      await canvas.screenshot({ path: path.join(ROOT, 'previews', `${LAND ? 'L' : ''}t${t.toFixed(2).padStart(6, '0')}.png`) });
    }
  } else {
    const dur = await page.evaluate(() => window.DUR);
    const n = Math.round(dur * FPS);
    fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-movflags', '+faststart', path.join(ROOT, 'out', OUTNAME)], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < n; i++) {
      await page.evaluate(t => window.seek(t), i / FPS);
      const buf = await canvas.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 150 === 0) console.log(`frame ${i}/${n}`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close(); server.close();
})();
