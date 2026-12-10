'use strict';
// ───────────────────────── Cam Küre engine ─────────────────────────
const W = 1920, H = 1080, FPS = 30;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const SERIF = '"Fraunces"', SANS = '"Inter"';

// deterministic randomness
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash3(x, y, z, s) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const smooth = t => t * t * (3 - 2 * t);
function vnoise3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf), L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}

// easing
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const eOut3 = t => 1 - Math.pow(1 - t, 3);
const eIn3 = t => t * t * t;
const eIO3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eIOS = t => -(Math.cos(Math.PI * t) - 1) / 2;
const eOutBack = (t, s = 1.2) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const prog = (t, t0, d) => clamp((t - t0) / d);

// colour
function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = typeof a === 'string' ? hex(a) : a, B = typeof b === 'string' ? hex(b) : b; return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]; }
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// ───────── palettes (background worlds) ─────────
const PAL = {
  teal:   { abyss: '#041D24', deep: '#0B2E36', mid: '#123E47', light: '#127481', mist: '#639298', sunEdge: '#8C3C07', sun: '#E08A30', core: '#FFD9A0' },
  lab:    { abyss: '#04162A', deep: '#0A2A44', mid: '#0F3A5A', light: '#2E7BD1', mist: '#7FA8C8', sunEdge: '#7A3410', sun: '#E08A3A', core: '#FFE2B8' },
  violet: { abyss: '#120E2A', deep: '#211A47', mid: '#2E2560', light: '#6B5FB8', mist: '#9C8FD8', sunEdge: '#7A2E4E', sun: '#E07A8C', core: '#FFD8E0' },
  warm:   { abyss: '#08202A', deep: '#0E3440', mid: '#16505C', light: '#1C8A95', mist: '#7FB0B0', sunEdge: '#9C470E', sun: '#F2A33A', core: '#FFE0A8' },
};
function palMix(a, b, t) { const o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; }

// ───────── background world ─────────
const BG = mk(W, H), bgx = BG.getContext('2d');
let BOKEH;            // pre-blurred bokeh sprite
function buildBokeh() {
  const s = 128, c = mk(s, s), g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2 - 6);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(.82, 'rgba(255,255,255,0.16)'); gr.addColorStop(.95, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.filter = 'blur(2px)'; g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 6, 0, 7); g.fill();
  BOKEH = c;
}
const BOKEH_FIELD = (() => { const R = mulberry32(77), a = []; for (let i = 0; i < 34; i++) a.push({ x: R(), y: R(), r: 8 + Math.pow(R(), 2) * 90, a: .15 + R() * .5, p: 6 + R() * 10, ph: R() * 6.28, z: R() }); return a; })();

// sun = {x,y,r,k} in screen space; k = intensity 0..1
function drawBackground(g, P, sun, t, camX = 0, camY = 0) {
  // base: diagonal from abyss (top-left) to light (right)
  let gr = g.createLinearGradient(0, 0, W, H * .6);
  gr.addColorStop(0, rgba(P.abyss)); gr.addColorStop(.45, rgba(P.deep)); gr.addColorStop(.8, rgba(P.mid)); gr.addColorStop(1, rgba(P.light));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // cool light pool on the right
  gr = g.createRadialGradient(W * .95, H * .45, 0, W * .95, H * .45, W * .55);
  gr.addColorStop(0, rgba(P.light, .55)); gr.addColorStop(1, rgba(P.light, 0));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // warm sun (3 stacked radial gradients)
  if (sun && sun.k > 0) {
    const { x, y, r, k } = sun;
    gr = g.createRadialGradient(x, y, 0, x, y, r * 1.35);
    gr.addColorStop(0, rgba(P.sunEdge, .0)); gr.addColorStop(.55, rgba(P.sunEdge, .55 * k)); gr.addColorStop(1, rgba(P.sunEdge, 0));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(x - r * .15, y - r * .2, r * .05, x, y, r);
    gr.addColorStop(0, rgba(P.core, .95 * k)); gr.addColorStop(.35, rgba(P.sun, .95 * k)); gr.addColorStop(.78, rgba(P.sunEdge, .85 * k)); gr.addColorStop(.97, rgba(P.sunEdge, .25 * k)); gr.addColorStop(1, rgba(P.sunEdge, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // mist floor
  gr = g.createLinearGradient(0, H * .62, 0, H);
  gr.addColorStop(0, rgba(P.mist, 0)); gr.addColorStop(1, rgba(P.mist, .38));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // far bokeh (parallax .4)
  for (const b of BOKEH_FIELD) {
    const x = ((b.x * W * 1.3 - camX * (.25 + b.z * .3) + Math.sin(t / b.p + b.ph) * 18) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * .15;
    const y = b.y * H - camY * (.25 + b.z * .3) + Math.cos(t / b.p * .8 + b.ph) * 14;
    g.globalAlpha = b.a * .55; g.drawImage(BOKEH, x - b.r, y - b.r, b.r * 2, b.r * 2);
  }
  g.globalAlpha = 1;
}

// ───────── glass sphere ─────────
// o: {x,y,r, blur, alpha, content(g,r), sun:{x,y}, src(bg canvas), refr, rim (0..1 sweep progress), tint}
const POOL = {};
function buf(key, s) { const k = key + ':' + s; if (!POOL[k]) POOL[k] = mk(s, s); const c = POOL[k]; c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); c.getContext('2d').clearRect(0, 0, s, s); return c; }
function drawSphere(g, o) {
  const r = o.r; if (r < 1 || (o.alpha ?? 1) <= 0) return;
  const pad = 24, S = Math.ceil(2 * r + 2 * pad), b = buf('sph', Math.ceil(S / 32) * 32), x = b.getContext('2d');
  const c = b.width / 2;
  const sun = o.sun || { x: -W, y: H * 1.2 };
  const ang = Math.atan2(sun.y - o.y, sun.x - o.x);            // direction to the warm light
  x.save(); x.translate(c, c);
  // inside the glass
  x.save(); x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip();
  // (a) ball-lens refraction: inverted, minified world
  if (o.src) {
    const k = o.refr ?? .52;
    x.save(); x.scale(-k, -k); x.drawImage(o.src, -o.x, -o.y); x.restore();
    x.fillStyle = 'rgba(8,36,44,0.16)'; x.fillRect(-r, -r, 2 * r, 2 * r);
  }
  // (b) contents + edge magnification
  if (o.content) {
    x.save(); o.content(x, r); x.restore();
    if (o.magnify !== false) {
      x.save(); x.beginPath(); x.arc(0, 0, r * .985, 0, 7); x.arc(0, 0, r * .8, 0, 7, true); x.clip();
      x.globalAlpha = .55; x.scale(1.1, 1.1); o.content(x, r); x.restore();
    }
  }
  // (c) absorption toward the rim
  let gr = x.createRadialGradient(0, 0, r * .55, 0, 0, r);
  gr.addColorStop(0, 'rgba(4,29,36,0)'); gr.addColorStop(1, `rgba(4,29,36,${o.absorb ?? .38})`);
  x.fillStyle = gr; x.fillRect(-r, -r, 2 * r, 2 * r);
  // (d) environment reflection on the side facing the sun (warm), cool on the other
  x.save(); x.beginPath(); x.arc(0, 0, r, 0, 7); x.arc(0, 0, r * .84, 0, 7, true); x.clip('evenodd');
  gr = x.createRadialGradient(Math.cos(ang) * r, Math.sin(ang) * r, 0, Math.cos(ang) * r, Math.sin(ang) * r, r * 1.3);
  gr.addColorStop(0, 'rgba(255,170,90,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = gr; x.fillRect(-r, -r, 2 * r, 2 * r);
  gr = x.createRadialGradient(-Math.cos(ang) * r, -Math.sin(ang) * r, 0, -Math.cos(ang) * r, -Math.sin(ang) * r, r * 1.2);
  gr.addColorStop(0, 'rgba(160,230,240,0.22)'); gr.addColorStop(1, 'rgba(160,230,240,0)');
  x.fillStyle = gr; x.fillRect(-r, -r, 2 * r, 2 * r);
  x.restore();
  // (e) caustic crescent: light focused through the ball lands opposite the sun
  x.save(); x.beginPath(); x.arc(0, 0, r * .96, 0, 7); x.arc(0, 0, r * .74, 0, 7, true); x.clip('evenodd');
  const cx = -Math.cos(ang) * r * .82, cy = -Math.sin(ang) * r * .82;
  gr = x.createRadialGradient(cx, cy, 0, cx, cy, r * .55);
  gr.addColorStop(0, 'rgba(255,190,120,0.42)'); gr.addColorStop(1, 'rgba(255,190,120,0)');
  x.fillStyle = gr; x.fillRect(-r, -r, 2 * r, 2 * r);
  x.restore();
  x.restore(); // end clip
  // (f) Fresnel rim
  x.lineWidth = Math.max(1.2, r * .012); x.strokeStyle = 'rgba(232,251,255,0.72)'; x.beginPath(); x.arc(0, 0, r - x.lineWidth / 2, 0, 7); x.stroke();
  x.lineWidth = Math.max(4, r * .05); x.strokeStyle = 'rgba(232,251,255,0.09)'; x.beginPath(); x.arc(0, 0, r * .965, 0, 7); x.stroke();
  // rim sweep (birth)
  if (o.rim != null && o.rim < 1) {
    const a0 = -Math.PI / 2 + o.rim * Math.PI * 2;
    x.lineWidth = Math.max(2, r * .018); x.strokeStyle = `rgba(255,255,255,${.9 * Math.sin(o.rim * Math.PI)})`;
    x.beginPath(); x.arc(0, 0, r * .995, a0, a0 + Math.PI / 2); x.stroke();
  }
  // (g) specular window + (h) hard highlight
  x.save(); x.translate(-r * .36, -r * .46); x.rotate(-.62);
  gr = x.createRadialGradient(0, 0, 0, 0, 0, r * .34);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(.55, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.scale(1, .45); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, r * .34, 0, 7); x.fill(); x.restore();
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(-r * .2, -r * .62, Math.max(1.2, r * .028), 0, 7); x.fill();
  // lower secondary reflection arc
  x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = Math.max(1, r * .02); x.beginPath(); x.arc(0, 0, r * .86, Math.PI * .15, Math.PI * .55); x.stroke();
  x.restore();
  // composite
  g.save(); g.globalAlpha = o.alpha ?? 1;
  if (o.blur > .3) g.filter = `blur(${o.blur.toFixed(1)}px)`;
  g.drawImage(b, o.x - c, o.y - c);
  g.restore();
}

// ───────── particle colony (living matter) ─────────
function makeColony(seed, n, palette) {
  const R = mulberry32(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    let px = s * Math.cos(th), py = u, pz = s * Math.sin(th);
    const d = .72 + vnoise3(px * 2.2 + 5, py * 2.2, pz * 2.2, seed) * .5;
    const loose = R() < .08 ? 1.15 + R() * .35 : 1;
    pts.push({ x: px * d * loose, y: py * d * loose, z: pz * d * loose, c: palette[(R() * palette.length) | 0], s: .5 + R() * .7 });
  }
  return pts;
}
function drawColony(g, pts, R, yaw, pitch = .3) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const proj = pts.map(p => { const x1 = p.x * cy + p.z * sy, z1 = -p.x * sy + p.z * cy; const y2 = p.y * cp - z1 * sp, z2 = p.y * sp + z1 * cp; return [x1, y2, z2, p]; });
  proj.sort((a, b) => a[2] - b[2]);
  for (const [x, y, z, p] of proj) {
    const depth = (z + 1.4) / 2.8, rr = R * (.018 + .022 * depth) * p.s;
    g.globalAlpha = .35 + .65 * depth;
    g.fillStyle = p.c; g.beginPath(); g.arc(x * R, y * R, rr, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(x * R - rr * .3, y * R - rr * .35, rr * .32, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
const CORAL = ['#F07A4A', '#E5533A', '#FFB36B', '#F29A5C', '#D9482F', '#FFC98A', '#3F7FD8'];
const COOL = ['#3F7FD8', '#8EC5FF', '#2B4C9A', '#6FB0E8', '#F07A4A', '#BFE3FF'];

// ───────── glass capsule ─────────
const CAPS = {};
function capsuleSprite(a, b) {
  const key = a + b; if (CAPS[key]) return CAPS[key];
  const w = 300, h = 112, c = mk(w + 20, h + 20), g = c.getContext('2d'); g.translate(10, 10);
  const r = h / 2;
  const path = () => { g.beginPath(); g.moveTo(r, 0); g.lineTo(w - r, 0); g.arc(w - r, r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(r, h); g.arc(r, r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); };
  path(); g.save(); g.clip();
  for (const [x0, x1, col] of [[0, w / 2, a], [w / 2, w, b]]) {
    const C = hex(col);
    let gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, rgba(mix(C, [255, 255, 255], .35), .78)); gr.addColorStop(.45, rgba(C, .55)); gr.addColorStop(1, rgba(mix(C, [0, 0, 0], .45), .9));
    g.fillStyle = gr; g.fillRect(x0, 0, x1 - x0, h);
  }
  // inner liquid glow & seam
  let gr = g.createRadialGradient(w * .5, h * .7, 0, w * .5, h * .7, w * .5); gr.addColorStop(0, 'rgba(255,240,220,0.25)'); gr.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(w / 2 - 3, 0, 6, h);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(w / 2 + 3, 0, 2, h);
  // specular stripe
  gr = g.createLinearGradient(0, h * .12, 0, h * .36); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(r * .6, h * .12, w - r * 1.2, h * .24);
  // bubbles
  const R = mulberry32(key.length * 31 + a.charCodeAt(1));
  for (let i = 0; i < 5; i++) { const bx = r + R() * (w - 2 * r), by = h * .45 + R() * h * .4, br = 2 + R() * 5; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.beginPath(); g.arc(bx, by, br, 0, 7); g.stroke(); }
  g.restore();
  path(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.stroke();
  CAPS[key] = c; return c;
}
function drawCapsule(g, x, y, len, rot, a, b, alpha = 1, blur = 0) {
  const s = capsuleSprite(a, b), k = len / 300;
  g.save(); g.globalAlpha = alpha; if (blur > .3) g.filter = `blur(${blur}px)`;
  g.translate(x, y); g.rotate(rot); g.scale(k, k); g.drawImage(s, -s.width / 2, -s.height / 2); g.restore();
}

// ───────── assets ─────────
const IMG = {};
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + src)); i.src = src; }); }
// grade a person/photo into the light: cool shadows, warm highlights
function grade(img, maxW = 900) {
  const k = Math.min(1, maxW / img.width), w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = mk(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    const sh = (1 - L) * .12, hi = L * .08;
    d[i] = d[i] * (1 - sh) + 8 * sh + (255 - d[i]) * hi * .9;
    d[i + 1] = d[i + 1] * (1 - sh) + 40 * sh + (190 - d[i + 1]) * hi * .5;
    d[i + 2] = d[i + 2] * (1 - sh) + 50 * sh - d[i + 2] * hi * .3;
    const m = (d[i] + d[i + 1] + d[i + 2]) / 3; d[i] = lerp(d[i], m, .08); d[i + 1] = lerp(d[i + 1], m, .08); d[i + 2] = lerp(d[i + 2], m, .08);
  }
  g.putImageData(id, 0, 0); return c;
}

// draw a person cut-out inside a sphere: head in the upper-middle third, warm back-glow
function personContent(img, opt = {}) {
  return (g, r) => {
    const gr = g.createRadialGradient(0, -r * .15, 0, 0, -r * .15, r * .9);
    gr.addColorStop(0, `rgba(242,163,58,${opt.glow ?? .32})`); gr.addColorStop(1, 'rgba(242,163,58,0)');
    g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
    const s = (opt.scale ?? 1.9) * r / img.height * (img.height / Math.max(img.width, img.height)) * (img.height / img.width > 1 ? 1 : img.height / img.width);
    const k = (opt.h ?? 1.7) * r / img.height;
    const w = img.width * k, h = img.height * k;
    g.drawImage(img, -w / 2 + (opt.dx ?? 0) * r, -r * (opt.top ?? .62), w, h);
    void s;
  };
}
// a photo shown as a circular crop inside the sphere
function photoContent(img, opt = {}) {
  return (g, r) => {
    const rr = r * (opt.inner ?? .9);
    const fx = opt.fx ?? .5, fy = opt.fy ?? .5, z = opt.zoom ?? 1;
    const sc = (2 * rr / Math.min(img.width, img.height)) * z;
    const w = img.width * sc, h = img.height * sc;
    g.save(); g.beginPath(); g.arc(0, 0, rr, 0, 7); g.clip();
    g.drawImage(img, -w * fx, -h * fy, w, h);
    const gr = g.createRadialGradient(0, 0, rr * .6, 0, 0, rr); gr.addColorStop(0, 'rgba(4,29,36,0)'); gr.addColorStop(1, 'rgba(4,29,36,0.45)');
    g.fillStyle = gr; g.fillRect(-rr, -rr, 2 * rr, 2 * rr);
    g.restore();
  };
}
// logo on a pale "lens window" disc
function logoContent(img, opt = {}) {
  return (g, r) => {
    const rr = r * (opt.inner ?? .8);
    const gr = g.createRadialGradient(-rr * .2, -rr * .25, 0, 0, 0, rr);
    gr.addColorStop(0, 'rgba(255,255,255,0.97)'); gr.addColorStop(.8, 'rgba(244,247,246,0.93)'); gr.addColorStop(1, 'rgba(220,232,232,0.85)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.fill();
    const w = rr * (opt.w ?? 1.45), h = w * img.height / img.width;
    g.drawImage(img, -w / 2, -h / 2 + (opt.dy ?? 0) * rr, w, h);
  };
}

// ───────── text ─────────
function focusText(g, str, x, y, px, t, t0, opt = {}) {
  // word-by-word lens focus: blur 8→0, opacity 0→1, rise 12px
  const fam = opt.fam || SERIF, wt = opt.wt || 300, col = opt.col || 'rgba(244,247,246,1)';
  g.font = `${wt} ${px}px ${fam}`; g.textBaseline = 'alphabetic';
  const words = str.split(' '); const sp = g.measureText(' ').width;
  let tw = 0; const ws = words.map(w => { const m = g.measureText(w).width; tw += m; return m; }); tw += sp * (words.length - 1);
  let cx = opt.align === 'center' ? x - tw / 2 : opt.align === 'right' ? x - tw : x;
  const out = opt.out != null ? prog(t, opt.out, .6) : 0;
  words.forEach((w, i) => {
    const p = eOut3(prog(t, t0 + i * (opt.stagger ?? .075), opt.dur ?? .8));
    if (p > 0) {
      g.save();
      const bl = (1 - p) * 8 + out * 10;
      if (bl > .3) g.filter = `blur(${bl.toFixed(1)}px)`;
      g.globalAlpha = p * (1 - out) * (opt.alpha ?? 1);
      g.fillStyle = col; g.fillText(w, cx, y + (1 - p) * 12);
      g.restore();
    }
    cx += ws[i] + sp;
  });
  return tw;
}
// label with a leading hairline; returns end x
function label(g, str, x, y, t, t0, opt = {}) {
  const px = opt.px || 28, out = opt.out != null ? prog(t, opt.out, .5) : 0;
  const p = eOut3(prog(t, t0, .6)); if (p <= 0) return;
  g.save(); g.globalAlpha = (1 - out) * (opt.alpha ?? 1);
  const L = (opt.rule ?? 56) * p;
  const right = opt.align === 'right';
  g.fillStyle = opt.ruleCol || 'rgba(207,224,224,0.7)';
  g.fillRect(right ? x - L : x, y - px * .36, L, 1.5);
  g.font = `${opt.wt || 400} ${px}px ${SANS}`; g.fillStyle = opt.col || 'rgba(222,236,236,0.92)';
  const tx = right ? x - (opt.rule ?? 56) - 16 : x + (opt.rule ?? 56) + 16;
  const q = eOut3(prog(t, t0 + .2, .6));
  g.save(); if (q < 1) g.filter = `blur(${((1 - q) * 6).toFixed(1)}px)`; g.globalAlpha *= q; g.textAlign = right ? 'right' : 'left'; g.fillText(str, tx, y); g.restore();
  g.restore();
}
// dotted leader from (x0,y0) to (x1,y1)
function leader(g, x0, y0, x1, y1, t, t0, opt = {}) {
  const p = eOut3(prog(t, t0, .7)); if (p <= 0) return;
  const out = opt.out != null ? prog(t, opt.out, .5) : 0;
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L * p / 8);
  g.save(); g.globalAlpha = (1 - out) * .8; g.fillStyle = 'rgba(222,236,236,0.85)';
  for (let i = 0; i <= n; i++) { const k = i * 8 / L; g.beginPath(); g.arc(lerp(x0, x1, k), lerp(y0, y1, k), 1.3, 0, 7); g.fill(); }
  if (p > .98) { g.beginPath(); g.arc(x1, y1, 4, 0, 7); g.fill(); }
  g.restore();
}

// ───────── grain ─────────
const GRAINS = [];
function buildGrain() {
  for (let k = 0; k < 6; k++) {
    const c = mk(W / 2, H / 2), g = c.getContext('2d'), id = g.createImageData(c.width, c.height), d = id.data, R = mulberry32(500 + k);
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (R() - .5) * 22; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(id, 0, 0); GRAINS.push(c);
  }
}
