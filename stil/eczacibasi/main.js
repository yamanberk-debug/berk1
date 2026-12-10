'use strict';
// Kırmızı Omurga — Eczacıbaşı İlaç Pazarlama: Dünü, Bugünü, Yarını
const LAND = new URLSearchParams(location.search).has('land');   // 1920×1080 layout
const W = LAND ? 1920 : 1080, H = LAND ? 1080 : 1920, FPS = 30;
const BASE = 44;            // timing is authored on a 44 s base…
const DUR = 44;             // …and scaled to the resolved duration
const K = DUR / BASE;
const BL = LAND ? 700 : 290, BR = LAND ? 960 : 540, BW = BR - BL;   // the spine
const COL_X = LAND ? 1000 : 575, COL_W = LAND ? 760 : 440;           // right text column
// orientation-specific layout
const LY = LAND ? {
  camOff: 270, photoX: 150, photoDY: -10, rulerDY: -40, forceLeft: true,
  introTitleY: 130, founderX: 250, founderY: 330, capX: 250, endDY: 0,
  partnerRowY: 290, partnerRowGap: 150, signingY: 180, crowdX: 150, crowdY: 420, areaGap: 56,
} : {
  camOff: 380, photoX: 40, photoDY: 470, rulerDY: 8, forceLeft: false,
  introTitleY: 330, founderX: 40, founderY: 1080, capX: COL_X, endDY: 420,
  partnerRowY: 400, partnerRowGap: 190, signingY: 980, crowdX: 40, crowdY: 640, areaGap: 62,
};
const C = {
  paper: '#F4EFEA', red: '#E22228', ink: '#141112', white: '#FFFFFF', speck: '#A9A19A',
};
const DISPLAY = '"Bebas Neue"', BODY = '"Oswald"';

const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
ctx.imageSmoothingQuality = 'high';

// ---------- deterministic randomness ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; }
const n1 = (x, s) => vnoise(x, 0.5, s);
// periodic value noise for seamless tiles: px, py = lattice periods
function pnoise(x, y, px, py, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const m = (v, p) => ((v % p) + p) % p;
  const a = hash2(m(xi, px), m(yi, py), s), b = hash2(m(xi + 1, px), m(yi, py), s), c = hash2(m(xi, px), m(yi + 1, py), s), d = hash2(m(xi + 1, px), m(yi + 1, py), s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; }

// ---------- easing ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const eIO3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eOut3 = t => 1 - Math.pow(1 - t, 3);
const eOut4 = t => 1 - Math.pow(1 - t, 4);
const eIn3 = t => t * t * t;
const eOutExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
const prog = (t, t0, d) => clamp((t - t0 * K) / (d * K));

function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------- textures (built once) ----------
let paperTex, bandTex, grains = [];
function buildPaper() {
  const S = 1080, c = mk(S, S), g = c.getContext('2d');
  const id = g.createImageData(S, S), d = id.data, [r, gg, b] = hex(C.paper);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // tileable low-frequency mottling: sample noise on a torus-ish wrap
    const m = (pnoise(x / 360, y / 360, 3, 3, 7) - .5) * 0.04 + (pnoise(x / 90, y / 90, 12, 12, 9) - .5) * 0.012;
    const i = (y * S + x) * 4; const f = 1 + m;
    d[i] = r * f; d[i + 1] = gg * f; d[i + 2] = b * f; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const R = mulberry32(11), n = Math.round(S * S / 2500);
  for (let k = 0; k < n; k++) {
    const x = R() * S, y = R() * S, a = .25 + R() * .35;
    g.fillStyle = `rgba(169,161,154,${a})`;
    if (R() < .12) { const L = 3 + R() * 6, an = R() * Math.PI; g.save(); g.translate(x, y); g.rotate(an); g.fillRect(-L / 2, -.5, L, 1); g.restore(); }
    else { g.beginPath(); g.arc(x, y, .6 + R() * 1.6, 0, 7); g.fill(); }
  }
  return c;
}
function buildBand() {
  const w = 1080, h = 1024, c = mk(w, h), g = c.getContext('2d');
  const id = g.createImageData(w, h), d = id.data, [r, gg, b] = hex(C.red);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = 1 + (pnoise(x / 135, y / 128, 8, 8, 3) - .5) * 0.06 + (pnoise(x / 27, y / 32, 40, 32, 4) - .5) * 0.02;
    const i = (y * w + x) * 4; d[i] = r * f; d[i + 1] = gg * f; d[i + 2] = b * f; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const R = mulberry32(21), n = Math.round(w * h / 1800);
  for (let k = 0; k < n; k++) {
    g.fillStyle = `rgba(244,239,234,${.35 + R() * .55})`;
    g.beginPath(); g.arc(R() * w, R() * h, .5 + R() * 2, 0, 7); g.fill();
  }
  for (let k = 0; k < 10; k++) { // hairline scratches
    g.strokeStyle = `rgba(244,239,234,${.1 + R() * .15})`; g.lineWidth = .8;
    const x = R() * w, y = R() * h, L = 40 + R() * 160, an = (R() - .5) * 1.2 + Math.PI / 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * L, y + Math.sin(an) * L); g.stroke();
  }
  return c;
}
function buildGrain(seed) {
  const c = mk(W, H), g = c.getContext('2d'), id = g.createImageData(W, H), d = id.data, R = mulberry32(seed);
  for (let i = 0; i < d.length; i += 4) { const v = 128 + (R() - .5) * 26; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(id, 0, 0); return c;
}

// ---------- photos: grey + red monotone ----------
const PH = {};
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function processPhoto(img, w, h, seed, focus = [.5, .5]) {
  const src = mk(w, h), g = src.getContext('2d');
  const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
  const sx = clamp((img.width - sw) * focus[0], 0, img.width - sw), sy = clamp((img.height - sh) * focus[1], 0, img.height - sh);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data, R = mulberry32(seed);
  const grey = mk(w, h), red = mk(w, h);
  const gi = grey.getContext('2d').createImageData(w, h), ri = red.getContext('2d').createImageData(w, h);
  const g0 = hex('#2A2627'), g1 = hex('#D9D3CE'), r0 = hex('#3A0A0E'), r1 = hex(C.red);
  for (let i = 0; i < d.length; i += 4) {
    let L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    L = clamp((L - .5) * 1.35 + .5 + .03);
    const gr = 1 + (R() - .5) * .14;
    const tg = clamp(L * gr), tr = clamp(Math.min(1, L / .82) * gr);
    for (let k = 0; k < 3; k++) { gi.data[i + k] = lerp(g0[k], g1[k], tg); ri.data[i + k] = lerp(r0[k], r1[k], tr); }
    gi.data[i + 3] = ri.data[i + 3] = 255;
  }
  // dust specks
  const n = Math.round(w * h / 3000);
  for (let k = 0; k < n; k++) { const x = (R() * w) | 0, y = (R() * h) | 0, i = (y * w + x) * 4, v = R() < .5 ? 235 : 40;
    gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = v; }
  grey.getContext('2d').putImageData(gi, 0, 0); red.getContext('2d').putImageData(ri, 0, 0);
  return { grey, red, w, h };
}

// ---------- camera ----------
// keys: [t(base s), y]. Equal-t pairs are cuts. Holds drift slowly.
const DRIFT = 14; // px per second during holds
const CAMKEYS = [];
function camY(t) {
  const tb = t / K; const ks = CAMKEYS;
  if (tb <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) {
    const [ta, ya] = ks[i], [tc, yc] = ks[i + 1];
    if (tb >= ta && tb < tc) {
      const p = (tb - ta) / (tc - ta);
      const isHold = (i % 2 === 0);   // even segments are holds (linear drift), odd are moves
      return isHold ? lerp(ya, yc, p) : lerp(ya, yc, eIO3(p));
    }
  }
  return ks[ks.length - 1][1];
}

// ---------- story layout (world coordinates) ----------
const T = {
  roll: 0, emblem: .75, title: .9, founder: 1.35,
  flood1: 3.5, b1942: 5.2,
  m1952: 8.9, b1952: 10.0,
  m1989: 13.2, b1989: 13.9,
  m1992: 17.1, b1992: 18.0,
  flood2: 21.2, partners: 22.9,
  mAward: 27.3, award: 28.2,
  mArea: 31.0, area: 31.9,
  flood3: 35.4, future: 37.1,
  mEnd: 40.0, end: 40.8,
};
const FLOOD_LEN = 1.7;
const Y = LAND
  ? { b1942: 1500, b1952: 2400, b1989: 3500, b1992: 4400, partners: 5600, award: 6550, area: 7600, future: 8800, end: 9700 }
  : { b1942: 2500, b1952: 3750, b1989: 5300, b1992: 6550, partners: 8100, award: 9550, area: 10850, future: 12300, end: 13500 };
const Y_FUTURE = Y.future - 40;  // solid band ends here, hatching begins
const CAM_OFF = LY.camOff;
// Rebuild cleanly so even segments are holds and odd ones are moves (cuts = zero-length moves).
(function rebuild() {
  const MO = LAND ? 410 : CAM_OFF;   // milestones with a ruler above them
  const H2 = [
    [0, T.flood1 + .8, 0],
    [T.flood1 + .8, T.m1952, Y.b1942 - MO],
    [T.b1952, T.m1989, Y.b1952 - MO],
    [T.b1989, T.m1992, Y.b1989 - MO],
    [T.b1992, T.flood2 + .8, Y.b1992 - MO],
    [T.flood2 + .8, T.mAward, Y.partners - CAM_OFF],
    [T.award, T.mArea, Y.award - CAM_OFF],
    [T.area, T.flood3 + .8, Y.area - CAM_OFF],
    [T.flood3 + .8, T.mEnd, Y.future - CAM_OFF],
    [T.end, 60, Y.end - CAM_OFF],
  ];
  CAMKEYS.length = 0;
  for (const [a, b, y] of H2) CAMKEYS.push([a, y], [b, y + DRIFT * (b - a)]);
  // equal-time neighbours (cuts) make a zero-length move segment; nudge by 1e-4 to avoid division by zero
  for (let i = 1; i < CAMKEYS.length; i++) if (CAMKEYS[i][0] <= CAMKEYS[i - 1][0]) CAMKEYS[i][0] = CAMKEYS[i - 1][0] + 1e-4;
})();

// ---------- band geometry state (per frame) ----------
let cam = 0, solidEnd = Y_FUTURE, bandTop = 0, rollEdge = false;
function bandRect(g) { g.rect(BL, bandTop, BW, solidEnd - bandTop); }
function clipBand(g) { g.beginPath(); bandRect(g); g.clip(); }
function clipPaper(g) { g.beginPath(); g.rect(-5000, -100000, 20000, 300000); bandRect(g); g.clip('evenodd'); }
// draw something twice with two inks: paper ink outside the band, band ink inside it
function drawCross(fn) {
  ctx.save(); clipPaper(ctx); fn(false); ctx.restore();
  ctx.save(); clipBand(ctx); fn(true); ctx.restore();
}

// ---------- type helpers ----------
function font(px, fam = DISPLAY, wt = 400) { return `${wt} ${px}px ${fam}`; }
function wrap(text, maxW, f) {
  ctx.font = f; const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t.replace(/\*/g, '')).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  for (const l of lines) if (ctx.measureText(l.replace(/\*/g, '')).width > maxW + 1) console.warn('OVERFLOW', l);
  return lines;
}
// slot reveal of one line; supports *highlight* words; crossing rule built in
function slotLine(str, x, y, px, fam, inkPaper, inkBand, hiPaper, hiBand, p, align = 'left', boxW = null) {
  if (p <= 0) return;
  const f = font(px, fam, fam === BODY ? 500 : 400);
  ctx.font = f;
  const plain = str.replace(/\*/g, '');
  const tw = ctx.measureText(plain).width;
  let x0 = align === 'right' ? x - tw : x;
  const off = (1 - eOutExpo(p)) * px * 0.9;
  const segs = []; let hi = false; for (const part of str.split('*')) { if (part) segs.push([part, hi]); hi = !hi; }
  drawCross(onBand => {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0 - 6, y - px * 0.95, (boxW || tw) + 12, px * 1.2); ctx.clip();
    ctx.font = f; ctx.textBaseline = 'alphabetic';
    let cx = x0;
    for (const [s, h] of segs) {
      ctx.fillStyle = onBand ? (h ? hiBand : inkBand) : (h ? hiPaper : inkPaper);
      ctx.fillText(s, cx, y + off); cx += ctx.measureText(s).width;
    }
    ctx.restore();
  });
}
function block(lines, x, y, px, lh, fam, inks, t, t0, stagger = .07, align = 'left') {
  lines.forEach((l, i) => slotLine(l, x, y + i * lh, px, fam, inks[0], inks[1], inks[2], inks[3], prog(t, t0 + i * stagger, .45), align));
  return y + lines.length * lh;
}
const INK_HEAD = [C.red, C.white, C.ink, C.white];
const INK_KICK = [C.ink, C.white, C.red, C.white];
const INK_BODY = [C.ink, C.ink, C.red, C.white];

// odometer: string "from" rolls to "to"; right-aligned at x (or left)
function odometer(from, to, x, y, px, p, align = 'right', inks = [C.red, C.white]) {
  ctx.font = font(px);
  const cw = ctx.measureText('0').width * 0.98;
  const n = Math.max(from.length, to.length); from = from.padStart(n, ' '); to = to.padStart(n, ' ');
  const total = cw * n, x0 = align === 'right' ? x - total : x;
  const lh = px * 0.86;
  drawCross(onBand => {
    ctx.font = font(px); ctx.fillStyle = onBand ? inks[1] : inks[0]; ctx.textAlign = 'center';
    for (let i = 0; i < n; i++) {
      const a = from[i], b = to[i]; const cx = x0 + cw * (i + .5);
      ctx.save(); ctx.beginPath(); ctx.rect(cx - cw / 2 - 2, y - px * .8, cw + 4, px * .86); ctx.clip();
      if (a === b) { if (a !== ' ') ctx.fillText(a, cx, y); }
      else {
        const delay = (n - 1 - i) * .08; const q = eIO3(clamp((p * 1.0 - delay) / (1 - delay * 0 - .16)));
        if (a !== ' ') ctx.fillText(a, cx, y - q * lh);
        if (b !== ' ') ctx.fillText(b, cx, y + (1 - q) * lh);
      }
      ctx.restore();
    }
    ctx.textAlign = 'left';
  });
}
// stamped element: scale 112%→100% in ~6 frames, no fade
function stampScale(t, t0) { const p = prog(t, t0, .2); return p <= 0 ? 0 : 1 + .12 * (1 - eOut3(p)); }

// stacked split year e.g. "19" / "42"
function stackedYear(from, to, xRight, yTop, t, t0, dur = .8) {
  const px = 210, lh = px * .82;
  const tin = t0 - .4;
  if (t < tin * K) return;
  if (t < t0 * K) { // slot-in of the starting value
    const q = prog(t, tin, .4);
    odometer('  ', from.slice(0, 2), xRight, yTop + px * .8, px, q, 'right');
    odometer('  ', from.slice(2), xRight, yTop + px * .8 + lh, px, q, 'right');
    return;
  }
  const p = prog(t, t0, dur);
  odometer(from.slice(0, 2), to.slice(0, 2), xRight, yTop + px * .8, px, p, 'right');
  odometer(from.slice(2), to.slice(2), xRight, yTop + px * .8 + lh, px, p, 'right');
}

// photo with paper slide + mask opening from the band edge; crossing rule
function photo(ph, x, y, t, t0, side = 'left') {
  const p = prog(t, t0, .55); if (p <= 0) return;
  const e = eOutExpo(p);
  const dx = (side === 'left' ? -1 : 1) * (1 - e) * W * .08;
  const rw = ph.w * e;
  const mx = side === 'left' ? x + ph.w - rw : x;
  const draw = (img) => { ctx.save(); ctx.beginPath(); ctx.rect(mx + dx, y, rw, ph.h); ctx.clip(); ctx.drawImage(img, x + dx, y); ctx.restore(); };
  ctx.save(); clipPaper(ctx); draw(ph.grey); ctx.restore();
  ctx.save(); clipBand(ctx); draw(ph.red); ctx.restore();
}

// ruler years on the outside of the band
function ruler(years, yEnd, side, t, t0, outlined = false, gap = 64) {
  ctx.font = font(30); ctx.textBaseline = 'alphabetic';
  years.forEach((yr, i) => {
    const yy = yEnd - (years.length - 1 - i) * gap;
    const p = prog(t, t0 + i * .05, .3); if (p <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(side === 'left' ? 100 : BR + 4, yy - 30, BL - 104, 36); ctx.clip();
    const off = (1 - eOutExpo(p)) * 26;
    if (outlined) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; side === 'left' ? (ctx.textAlign = 'right', ctx.strokeText(yr, BL - 18, yy + off)) : (ctx.textAlign = 'left', ctx.strokeText(yr, BR + 18, yy + off)); }
    else { ctx.fillStyle = C.ink; side === 'left' ? (ctx.textAlign = 'right', ctx.fillText(yr, BL - 18, yy + off)) : (ctx.textAlign = 'left', ctx.fillText(yr, BR + 18, yy + off)); }
    ctx.restore(); ctx.textAlign = 'left';
  });
}
function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(String(i)); return r; }

// ---------- scenes ----------
function drawEmblem(cx, cy, t, t0, s = 1) {
  const sc = stampScale(t, t0); if (!sc) return;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc * s, sc * s); ctx.rotate(-0.6);
  // capsule pictogram: left half solid, right half outline
  const w = 110, h = 44, r = h / 2;
  ctx.lineWidth = 5; ctx.strokeStyle = C.white; ctx.fillStyle = C.white;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w / 2, h); ctx.clip(); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill(); ctx.restore();
  ctx.restore();
}

function sceneIntro(t) {
  drawEmblem((BL + BR) / 2, LAND ? 110 : 170, t, T.emblem);
  // title block
  const x = COL_X; let y = LY.introTitleY;
  const pr = eOutExpo(prog(t, T.title, .5));
  ctx.fillStyle = C.red; ctx.fillRect(x, y, 110 * pr, 6);
  block(['ECZACIBAŞI İLAÇ PAZARLAMA'], x, y + 70, 44, 50, DISPLAY, INK_KICK, t, T.title + .1);
  block(['*DÜNÜ*', 'BUGÜNÜ', 'YARINI'], x, y + 250, 178, 164, DISPLAY, [C.ink, C.white, C.red, C.white], t, T.title + .25, .1);
  block(['1942\'DEN *BUGÜNE*'], x, y + 720, 46, 50, DISPLAY, [C.ink, C.white, C.red, C.white], t, T.title + .7);
  // founder portrait crossing the spine
  photo(PH.founder, LY.founderX, LY.founderY, t, T.founder, 'left');
  block(['DR. NEJAT F. ECZACIBAŞI'], LY.capX, LY.founderY + PH.founder.h + 64, 46, 50, DISPLAY, INK_KICK, t, T.founder + .4);
  block(['*KURUCU*'], LY.capX, LY.founderY + PH.founder.h + 114, 40, 50, DISPLAY, [C.ink, C.white, C.red, C.white], t, T.founder + .5);
}

function milestone(t, o) {
  const by = o.y, a = o.t;
  // ruler years leading into the milestone
  if (o.ruler) ruler(o.ruler, by + LY.rulerDY, 'left', t, (o.rulerT ?? a - .6));
  const side = LY.forceLeft ? 'left' : o.side;
  if (o.photo) photo(o.photo, side === 'left' ? LY.photoX : BL + 40, by + LY.photoDY, t, a + .15, side);
  stackedYear(o.from, o.year, BR + 14, by + 20, t, o.odoT ?? a, .8);
  let y = by + 92;
  y = block(wrap(o.head, COL_W, font(78)), COL_X, y, 78, 74, DISPLAY, INK_HEAD, t, a + .35);
  if (o.kick) y = block(wrap(o.kick, COL_W, font(50)), COL_X, y + 4, 50, 52, DISPLAY, INK_KICK, t, a + .5);
  if (o.body) y = block(wrap(o.body, COL_W, font(LAND ? 32 : 30, BODY, 500)), COL_X, y + 30, LAND ? 32 : 30, LAND ? 42 : 40, BODY, INK_BODY, t, a + .62);
  return y;
}

function scene1942(t) {
  milestone(t, { y: Y.b1942, t: T.b1942, odoT: T.b1942 - .3, from: '1942', year: '1942', photo: PH.lab, side: 'left',
    ruler: range(1938, 1941), rulerT: T.b1942 - .2,
    head: 'TEMELLER ATILDI', kick: 'GALATA, AYA ANDREA HANI',
    body: 'DR. NEJAT F. ECZACIBAŞI\'NIN *5 ODALI*, *10 İŞÇİLİ* İLAÇ İMALATHANESİ' });
}
function scene1952(t) {
  milestone(t, { y: Y.b1952, t: T.b1952, odoT: T.m1952 + .25, from: '1942', year: '1952', photo: PH.factory, side: 'right',
    ruler: range(1948, 1951), rulerT: T.m1952 + .2,
    head: 'TÜRKİYE\'NİN İLK MODERN İLAÇ FABRİKASI', kick: 'LEVENT',
    body: 'İMALATHANE, *FABRİKAYA* DÖNÜŞTÜ' });
}
function scene1989(t) {
  milestone(t, { y: Y.b1989, t: T.b1989, odoT: T.m1989 + .1, from: '1952', year: '1989', photo: PH.levent, side: 'left',
    ruler: range(1985, 1988), rulerT: T.m1989 + .1,
    head: 'ECZACIBAŞI İLAÇ PAZARLAMA KURULDU', kick: 'EİP',
    body: 'SATIŞ VE PAZARLAMA, *EİS* BÜNYESİNDEN *EİP*\'YE GEÇTİ' });
}
function scene1992(t) {
  const by = Y.b1992, a = T.b1992;
  ruler(range(1990, 1991), by + LY.rulerDY, 'left', t, T.m1992 + .2);
  if (LAND) photo(PH.opening, LY.photoX, by + LY.photoDY, t, a + .15, 'left');
  else photo(PH.opening, BL + 40, by + LY.photoDY, t, a + .15, 'right');
  stackedYear('1989', '1992', BR + 14, by + 20, t, T.m1992 + .25, .8);
  let y = by + 92;
  y = block(['LÜLEBURGAZ'], COL_X, y, 78, 74, DISPLAY, INK_HEAD, t, a + .3);
  y = block(['İLAÇ KOMPLEKSİ ÜRETİMDE'], COL_X, y + 4, 46, 52, DISPLAY, INK_KICK, t, a + .42);
  // counter 000 → 150
  const p = prog(t, a + .5, 1.3);
  if (p > 0) {
    const v = Math.round(150 * eIO3(p));
    const s = String(v).padStart(3, '0');
    // count with a rolling last digit: use odometer between consecutive values
    const fv = 150 * eIO3(p), lo = Math.floor(fv / 10) * 10;
    odometer(String(Math.floor(fv)).padStart(3, '0'), String(Math.min(150, Math.floor(fv) + 1)).padStart(3, '0'), COL_X, y + 150, 170, fv % 1, 'left', [C.red, C.white]);
    void s; void lo;
  }
  block(['MİLYON BİRİM / YIL'], COL_X, y + 210, 46, 50, DISPLAY, INK_KICK, t, a + .7);
}

function sceneFlood(t, t0, word) {
  const tw = t / K - t0; if (tw < 0 || tw > FLOOD_LEN) return;
  let p;
  if (tw < .45) p = eIn3(tw / .45);
  else if (tw < FLOOD_LEN - .5) p = 1;
  else p = 1 - eOut3((tw - (FLOOD_LEN - .5)) / .5);
  const x0 = BL * (1 - p), x1 = BR + (W - BR) * p;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // ragged edges
  ctx.beginPath();
  const seed = Math.floor(t0 * 10);
  for (let y = -20; y <= H + 20; y += 16) ctx.lineTo(x0 + (n1(y / 40, seed) - .5) * 5 * Math.min(1, p * 4), y);
  for (let y = H + 20; y >= -20; y -= 16) ctx.lineTo(x1 + (n1(y / 40, seed + 1) - .5) * 5 * Math.min(1, p * 4), y);
  ctx.closePath();
  ctx.save(); ctx.clip();
  const pat = ctx.createPattern(bandTex, 'repeat'); ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
  // chapter word stamps in
  const sc = stampScale(t, t0 + .35);
  if (sc && tw < FLOOD_LEN - .5) {
    ctx.translate(W / 2, H / 2); ctx.scale(sc, sc);
    ctx.fillStyle = C.white; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let px = 420; ctx.font = font(px); while (ctx.measureText(word).width > W * .86) { px -= 10; ctx.font = font(px); }
    ctx.fillText(word, 0, 10);
  }
  ctx.restore(); ctx.restore();
}

function scenePartners(t) {
  const by = Y.partners, a = T.partners;
  photo(PH.signing, LY.photoX, by + LY.signingY, t, a + 1.9, 'left');
  let y = by + 92;
  y = block(['GÜÇLÜ'], COL_X, y, 78, 74, DISPLAY, INK_KICK, t, a + .1);
  y = block(['İŞ BİRLİKLERİ'], COL_X, y, 92, 84, DISPLAY, INK_HEAD, t, a + .2);
  const rows = [
    ['2011', 'JUVISÉ PHARMACEUTICALS', 'PSİKİYATRİDE LİSANS İŞ BİRLİĞİ'],
    ['2014', 'P&G', 'ÜRÜNLER ECZANE KANALINDA'],
    ['2019', 'NOVARTIS ONKOLOJİ', 'SATIŞ, TANITIM VE DAĞITIM HAKLARI'],
  ];
  rows.forEach((r, i) => {
    const ry = by + LY.partnerRowY + i * LY.partnerRowGap, t0 = a + .6 + i * .55;
    // leader line from inside the band out to the label (crossing rule)
    const p = eOutExpo(prog(t, t0, .5)); if (p <= 0) return;
    const lx0 = BL + 36, lx1 = lerp(lx0, COL_X - 14, p);
    drawCross(on => { ctx.fillStyle = on ? C.white : C.ink; ctx.fillRect(lx0, ry - 14, lx1 - lx0, 3); });
    const sq = stampScale(t, t0 + .1);
    if (sq) { ctx.save(); ctx.translate(BR, ry - 12.5); ctx.scale(sq, sq); drawCross(on => { ctx.fillStyle = on ? C.white : C.ink; ctx.fillRect(-7, -7, 14, 14); }); ctx.restore(); }
    // year in the band (white) next to the line start
    slotLine(r[0], BL + 36, ry - 30, 40, DISPLAY, C.ink, C.white, C.red, C.white, prog(t, t0, .4));
    let nx = 60; ctx.font = font(nx); while (ctx.measureText(r[1]).width > COL_W) { nx -= 2; ctx.font = font(nx); }
    slotLine(r[1], COL_X, ry, nx, DISPLAY, C.ink, C.white, C.red, C.white, prog(t, t0 + .2, .45));
    slotLine(r[2], COL_X, ry + 44, 28, BODY, C.red, C.white, C.red, C.white, prog(t, t0 + .32, .45));
  });
}

function sceneAward(t) {
  const by = Y.award, a = T.award;
  // big "3" in the band, rolling up from 0
  odometer(' ', '3', BR - 30, by + 250, 260, prog(t, a, .8), 'right');
  block(['YIL', 'ÜST ÜSTE'], BL + 26, by + 330, 44, 46, DISPLAY, [C.ink, C.white, C.red, C.white], t, a + .3);
  let y = by + 92;
  y = block(wrap('TÜRKİYE\'NİN EN İTİBARLI MARKASI', COL_W, font(74)), COL_X, y, 74, 70, DISPLAY, INK_HEAD, t, a + .2);
  y = block(['İLAÇ SEKTÖRÜ · TÜRKİYE İTİBAR ENDEKSİ'], COL_X, y + 20, 26, 34, BODY, INK_BODY, t, a + .4);
  ['2017', '2018', '2019'].forEach((yr, i) => {
    const sc = stampScale(t, a + .75 + i * .3); if (!sc) return;
    const bx = COL_X + i * 148, bw = 136, bh = 84, cy = y + 50;
    ctx.save(); ctx.translate(bx + bw / 2, cy + bh / 2); ctx.scale(sc, sc);
    ctx.fillStyle = C.red; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = C.paper; ctx.font = font(58); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(yr, 0, 4);
    ctx.restore(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  });
  // crowd frieze across the whole spine
  photo(PH.crowd, LY.crowdX, by + LY.crowdY, t, a + 1.4, 'left');
}

function sceneArea(t) {
  const by = Y.area, a = T.area;
  odometer(' ', '9', BR - 50, by + 270, 280, prog(t, a, .8), 'right');
  block(['TEDAVİ', 'ALANI'], BL + 26, by + 350, 44, 46, DISPLAY, [C.ink, C.white, C.red, C.white], t, a + .3);
  let y = by + 92;
  y = block(['TEDAVİ ALANLARI'], COL_X, y, 78, 74, DISPLAY, INK_HEAD, t, a + .15);
  const items = ['DERİ', 'GASTROİNTESTİNAL SİSTEM', 'GENİTOÜRİNER SİSTEM', 'MERKEZİ SİNİR SİSTEMİ', 'ENFEKSİYON', 'KAS VE İSKELET SİSTEMİ', 'HEMATOLOJİ', 'ONKOLOJİ', 'ENDOKRİNOLOJİ'];
  items.forEach((it, i) => {
    const ry = y + 30 + i * LY.areaGap, t0 = a + .45 + i * .11;
    const p = eOutExpo(prog(t, t0, .45)); if (p <= 0) return;
    ctx.fillStyle = C.ink; ctx.fillRect(COL_X, ry, COL_W * p, 1.5);
    slotLine(String(i + 1).padStart(2, '0'), COL_X, ry + 46, 32, DISPLAY, C.red, C.white, C.red, C.white, prog(t, t0 + .05, .4));
    slotLine(it, COL_X + 56, ry + 44, 30, BODY, C.ink, C.white, C.red, C.white, prog(t, t0 + .1, .4));
  });
}

function sceneFuture(t) {
  const by = Y.future, a = T.future;
  // "today" marker at the end of the printed band
  ruler(['2024', '2025', '2026'], Y_FUTURE - 20, 'left', t, a - 1.2);
  block(['BUGÜN'], LAND ? BL - 110 : 120, Y_FUTURE + 30, 30, 34, DISPLAY, [C.red, C.white, C.red, C.white], t, a);
  ruler(['2027', '2028', '2029', '2030'], by + 340, 'left', t, a + .2, true, 90);
  let y = by + 92;
  y = block(['VİZYONUMUZ'], COL_X, y, 96, 90, DISPLAY, INK_HEAD, t, a + .2);
  const q = 'SAĞLIKTA *YAŞAM KALİTESİNİ* ARTTIRARAK; *YENİLİKÇİ ÇÖZÜMLERLE* HAYATIN HER EVRESİNDE YER ALIRIZ.';
  block(wrap(q, COL_W, font(40, BODY, 500)), COL_X, y + 40, 40, 54, BODY, INK_BODY, t, a + .45, .1);
}

function sceneEnd(t) {
  const by = Y.end + LY.endDY, a = T.end;
  const pr = eOutExpo(prog(t, a, .5));
  ctx.fillStyle = C.red; ctx.fillRect(COL_X, by + 200, 110 * pr, 6);
  const sc = stampScale(t, a + .2);
  if (sc && LOGO) {
    const s = 1.7, w = 257 * s, h = 54 * s;
    ctx.save(); ctx.translate(COL_X + w / 2, by + 260 + h / 2); ctx.scale(sc, sc); ctx.drawImage(LOGO, -w / 2, -h / 2, w, h); ctx.restore();
  }
  block(['1942\'DEN *BUGÜNE*,', '*YARINA*'], COL_X, by + 500, 72, 78, DISPLAY, [C.ink, C.white, C.red, C.white], t, a + .5, .12);
}

// ---------- frame ----------
let LOGO = null;
function seek(t) {
  t = clamp(t, 0, DUR);
  cam = camY(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // band extents (intro ink roll, future creep)
  const roll = eOut4(prog(t, T.roll, .95));
  rollEdge = roll < 1;
  solidEnd = rollEdge ? roll * (H + 120) : Y_FUTURE + 60 * eIO3(prog(t, T.future + .6, 2.4));
  bandTop = 0;

  // 1 paper (world-anchored tiles)
  ctx.setTransform(1, 0, 0, 1, 0, -cam);
  const ty0 = Math.floor(cam / 1080) * 1080;
  for (let ty = ty0; ty < cam + H; ty += 1080) for (let tx = 0; tx < W; tx += 1080) ctx.drawImage(paperTex, tx, ty);

  // 2 band: solid part with ragged edges
  const v0 = Math.max(bandTop, cam - 20), v1 = Math.min(solidEnd, cam + H + 20);
  if (v1 > v0) {
    ctx.beginPath();
    for (let y = v0; y <= v1; y += 12) ctx.lineTo(BL + (n1(y / 50, 5) - .5) * 2, y);
    if (rollEdge) for (let x = BL; x <= BR; x += 10) ctx.lineTo(x, v1 + (n1(x / 18, 8) - .5) * 9);
    for (let y = v1; y >= v0; y -= 12) ctx.lineTo(BR + (n1(y / 50, 6) - .5) * 2, y);
    ctx.closePath();
    const pat = ctx.createPattern(bandTex, 'repeat'); ctx.fillStyle = pat; ctx.fill();
  }
  // 2b future: hatched (not yet printed)
  if (!rollEdge && cam + H > solidEnd) {
    ctx.save(); ctx.beginPath(); ctx.rect(BL, solidEnd, BW, cam + H - solidEnd + 40); ctx.clip();
    ctx.strokeStyle = C.red; ctx.lineWidth = 10;
    const s0 = Math.floor((solidEnd - BW) / 28) * 28;
    for (let y = s0; y < cam + H + BW; y += 28) { ctx.beginPath(); ctx.moveTo(BL - 10, y + BW + 10); ctx.lineTo(BR + 10, y - 10); ctx.stroke(); }
    ctx.restore();
  }

  // 3 world content (cull by visibility)
  const vis = (y0, y1) => y1 > cam - 50 && y0 < cam + H + 50;
  if (vis(0, 2000)) sceneIntro(t);
  if (vis(Y.b1942 - 400, Y.b1942 + 1000)) scene1942(t);
  if (vis(Y.b1952 - 400, Y.b1952 + 1100)) scene1952(t);
  if (vis(Y.b1989 - 400, Y.b1989 + 1000)) scene1989(t);
  if (vis(Y.b1992 - 400, Y.b1992 + 1000)) scene1992(t);
  if (vis(Y.partners - 100, Y.partners + 1400)) scenePartners(t);
  if (vis(Y.award - 100, Y.award + 1100)) sceneAward(t);
  if (vis(Y.area - 100, Y.area + 900)) sceneArea(t);
  if (vis(Y.future - 300, Y.future + 900)) sceneFuture(t);
  if (vis(Y.end - 100, Y.end + 1400)) sceneEnd(t);

  // 4 signature transitions (screen space)
  sceneFlood(t, T.flood1, 'DÜN');
  sceneFlood(t, T.flood2, 'BUGÜN');
  sceneFlood(t, T.flood3, 'YARIN');

  // 5 print boil: grain changes at 12 fps
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .55;
  ctx.drawImage(grains[Math.floor(t * 12) % grains.length], 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

// ---------- init ----------
async function init() {
  await document.fonts.load('400 100px "Bebas Neue"', 'AİŞĞÜÇÖ0123');
  await document.fonts.load('500 40px "Oswald"', 'AİŞĞÜÇÖ0123');
  await document.fonts.ready;
  paperTex = buildPaper(); bandTex = buildBand();
  for (let i = 0; i < 6; i++) grains.push(buildGrain(100 + i));
  const L = async f => loadImg('assets/photos/' + f);
  const [i4, i1, i52, i2, i3, i16, i12] = await Promise.all(['4.jpg', '1.jpg', '1952.jpg', '2.jpg', '3.jpg', '16.jpg', '12.jpg'].map(L));
  if (LAND) {
    PH.founder = processPhoto(i4, 620, 420, 1, [.25, .4]);
    PH.lab = processPhoto(i1, 780, 440, 2, [.5, .5]);
    PH.factory = processPhoto(i52, 780, 440, 3, [.5, .5]);
    PH.levent = processPhoto(i2, 780, 440, 4, [.5, .5]);
    PH.opening = processPhoto(i3, 780, 440, 5, [.5, .3]);
    PH.signing = processPhoto(i16, 700, 420, 6, [.5, .7]);
    PH.crowd = processPhoto(i12, 1620, 330, 7, [.5, .55]);
  } else {
    PH.founder = processPhoto(i4, 600, 400, 1, [.25, .4]);
    PH.lab = processPhoto(i1, 660, 450, 2, [.5, .5]);
    PH.factory = processPhoto(i52, 710, 470, 3, [.5, .5]);
    PH.levent = processPhoto(i2, 660, 420, 4, [.5, .5]);
    PH.opening = processPhoto(i3, 710, 470, 5, [.5, .3]);
    PH.signing = processPhoto(i16, 620, 400, 6, [.5, .7]);
    PH.crowd = processPhoto(i12, 1000, 400, 7, [.5, .6]);
  }
  LOGO = await loadImg('assets/logo.svg');
  window.seek = seek; window.DUR = DUR; window.W = W; window.H = H;
  seek(0);
  window.ready = true;
}
init();
