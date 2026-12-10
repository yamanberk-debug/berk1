'use strict';
// ───────────────────────── Eczacıbaşı Sağlık — scenes ─────────────────────────
let TL = null, DUR = 178;
// time of a spoken word (n-th occurrence) inside a section; the master clock is the voiceover
function cue(sec, word, n = 1) {
  const s = TL.sections.find(x => x.id === sec); if (!s) throw new Error('no section ' + sec);
  const norm = w => w.toLocaleLowerCase('tr').replace(/[.,;:!?'’…"]/g, '');
  let k = 0;
  const q = norm(word);
  for (const [w, a] of s.words) { const v = norm(w); if ((v === q || (q.length >= 4 && v.startsWith(q))) && ++k === n) return a; }
  throw new Error(`cue not found: ${sec}/${word}#${n}`);
}
const S = id => TL.sections.find(x => x.id === id);

// floating motion (liquid drift)
function fl(seed, t, amp = 10) { const R = mulberry32(seed); const p1 = 6 + R() * 5, p2 = 7 + R() * 4, f1 = R() * 6.28, f2 = R() * 6.28; return [Math.sin(t / p1 * 6.28 + f1) * amp, Math.cos(t / p2 * 6.28 + f2) * amp * .8]; }
// keyframed sphere track: keys [[t, x, y, r, blur, alpha]]
function track(t, keys) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t < b[0]) { const p = eIO3((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], p)); }
  }
  return keys[keys.length - 1].slice(1);
}
// birth: inflate with a small overshoot, rim sweep, contents focus in
function birth(t, tb) { const p = prog(t, tb, .9); return { s: p <= 0 ? 0 : eOutBack(p, 1.1), rim: prog(t, tb, .85), foc: (1 - eOut3(prog(t, tb + .1, .9))) * 10 }; }

// ───────── sun keyframes (screen space) — continuous across scenes ─────────
let SUNK;
function sunAt(t) {
  const k = SUNK; if (t <= k[0][0]) return { x: k[0][1], y: k[0][2], r: k[0][3], k: k[0][4] };
  for (let i = 0; i < k.length - 1; i++) { const a = k[i], b = k[i + 1]; if (t < b[0]) { const p = eIOS((t - a[0]) / (b[0] - a[0])); return { x: lerp(a[1], b[1], p), y: lerp(a[2], b[2], p), r: lerp(a[3], b[3], p), k: lerp(a[4], b[4], p) }; } }
  const z = k[k.length - 1]; return { x: z[1], y: z[2], r: z[3], k: z[4] };
}
// palette per time
let PALK;
function palAt(t) {
  for (let i = 0; i < PALK.length - 1; i++) { const a = PALK[i], b = PALK[i + 1]; if (t < b[0]) { if (t < b[0] - 1.4) return PAL[a[1]]; return palMix(PAL[a[1]], PAL[b[1]], eIOS(clamp((t - (b[0] - 1.4)) / 1.4))); } }
  return PAL[PALK[PALK.length - 1][1]];
}
// convert palette entries to arrays once
for (const k in PAL) for (const c in PAL[k]) PAL[k][c] = hex(PAL[k][c]);

// ───────── assets & contents ─────────
let C = {};       // content functions
let COL = {};     // colonies
let SPARK;        // binlerce an: small sphere field
function photoCrop(img, cx, cy, D, inner = .92) {
  return (g, r) => {
    const rr = r * inner, sc = 2 * rr / D;
    g.save(); g.beginPath(); g.arc(0, 0, rr, 0, 7); g.clip();
    g.drawImage(img, -cx * sc, -cy * sc, img.width * sc, img.height * sc);
    const gr = g.createRadialGradient(0, 0, rr * .6, 0, 0, rr); gr.addColorStop(0, 'rgba(4,29,36,0)'); gr.addColorStop(1, 'rgba(4,29,36,0.42)');
    g.fillStyle = gr; g.fillRect(-rr, -rr, 2 * rr, 2 * rr); g.restore();
  };
}
const colonyContent = (pts, spin = .35, pitch = .35, scale = .62) => (g, r) => drawColony(g, pts, r * scale, CUR_T * spin, pitch);
const tintContent = (col) => (g, r) => { const c = hex(col); const gr = g.createRadialGradient(-r * .3, -r * .3, 0, 0, 0, r); gr.addColorStop(0, rgba(mix(c, [255, 255, 255], .55), .85)); gr.addColorStop(.6, rgba(c, .7)); gr.addColorStop(1, rgba(mix(c, [0, 0, 0], .35), .8)); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); };
const capsuleInSphere = (a, b, rot = -.5) => (g, r) => { drawCapsule(g, 0, 0, r * 1.45, rot + Math.sin(CUR_T * .5) * .08, a, b, 1); };
let CUR_T = 0;

// sphere helper bound to the current frame
let FR = null; // {g, src, sun}
function sph(x, y, r, content, opt = {}) {
  drawSphere(FR.g, Object.assign({ x, y, r, content, src: FR.src, sun: FR.sun }, opt));
}
// a sphere with a birth animation and an optional keyframe track
function liveSphere(t, tb, keys, content, seed, opt = {}) {
  if (t < tb) return null;
  const b = birth(t, tb); const [x, y, r, blur = 0, alpha = 1] = track(t, keys);
  const [dx, dy] = fl(seed, t, opt.amp ?? 9);
  const R = r * b.s, X = x + dx, Y = y + dy;
  if (alpha <= 0.01) return { x: X, y: Y, r: R };
  sph(X, Y, R, content, { blur: Math.max(blur, 0) + b.foc * .35, rim: b.rim, alpha, absorb: opt.absorb, refr: opt.refr, magnify: opt.magnify });
  return { x: X, y: Y, r: R };
}
function rod(g, a, b, t, t0, alpha = 1) {
  if (!a || !b) return; const p = eOut3(prog(t, t0, .6)); if (p <= 0) return;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const x0 = a.x + Math.cos(ang) * a.r, y0 = a.y + Math.sin(ang) * a.r, x1 = b.x - Math.cos(ang) * b.r, y1 = b.y - Math.sin(ang) * b.r;
  const xe = lerp(x0, x1, p), ye = lerp(y0, y1, p);
  g.save(); g.globalAlpha = alpha; g.lineCap = 'round';
  g.strokeStyle = 'rgba(220,245,250,0.22)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye); g.stroke();
  g.strokeStyle = 'rgba(240,252,255,0.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0 - 2.5); g.lineTo(xe, ye - 2.5); g.stroke();
  // light pulse travelling once
  const q = prog(t, t0 + .5, 1.0);
  if (q > 0 && q < 1) { const px = lerp(x0, x1, q), py = lerp(y0, y1, q); const gr = g.createRadialGradient(px, py, 0, px, py, 18); gr.addColorStop(0, 'rgba(255,220,170,0.9)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, 18, 0, 7); g.fill(); }
  g.restore();
}
// the next world seen through a growing lens: covers the disc, reaches 1:1 screen alignment as it fills the frame
function diveContent(x, y, dv, inner) {
  return (gg, rr) => {
    const k = Math.min(1, 2 * rr / H), a = k * k;
    gg.save(); gg.scale(k, k);
    gg.drawImage(NEXT, lerp(-W / 2, -x, a), lerp(-H / 2, -y, a));
    gg.restore();
    gg.globalAlpha = 1 - clamp(dv * 2); inner(gg, rr); gg.globalAlpha = 1;
  };
}
// count-up number in the serif
function countNum(g, to, suffix, x, y, px, t, t0, opt = {}) {
  const p = prog(t, t0, opt.dur ?? 1.4); if (p <= 0) return;
  const out = opt.out != null ? prog(t, opt.out, .6) : 0;
  const v = Math.round(to * eOut3(p));
  g.save(); g.globalAlpha = Math.min(1, p * 3) * (1 - out);
  const bl = (1 - Math.min(1, p * 2.5)) * 8 + out * 10; if (bl > .3) g.filter = `blur(${bl.toFixed(1)}px)`;
  g.font = `300 ${px}px ${SERIF}`; g.fillStyle = opt.col || '#F4F7F6'; g.textAlign = opt.align || 'left';
  g.fillText(v.toLocaleString('tr-TR') + (p > .85 ? suffix : ''), x, y); g.restore();
}
const fadeOut = (t, t0, d = .7) => 1 - eIO3(prog(t, t0, d));

// ───────── scenes ─────────
// each scene: {id, t0, t1, draw(g,t)} — t0/t1 from the voiceover timeline
let SCENES = [];
function buildScenes() {
  const end = TL.total;
  const st = id => S(id).start;
  const a0 = 0, b0 = st('anlar') - .4, c0 = st('grup') - .3, d0 = st('gensenta') - .2, e0 = st('eip') - .4, f0 = st('evital') - .2, g0 = st('dynavit') - .4, h0 = st('ekosistem') - .4, i0 = st('kapanis') - .3;
  const DIVE1 = [d0 - 1.4, d0], DIVE2 = [f0 - 1.4, f0];

  SUNK = [
    [0, 240, 1250, 520, 0], [3, 260, 980, 680, 1], [b0 - 1, 300, 900, 700, 1], [b0 + 1, 180, 820, 640, 1],
    [c0, 220, 860, 640, 1], [c0 + 2, 1700, 980, 640, 1], [d0 + 1, 160, 980, 620, .9], [e0, 200, 960, 640, .9], [e0 + 2, 1760, 880, 660, 1],
    [f0 + 1, 180, 900, 620, .9], [g0 + 1, 1700, 1000, 700, 1], [h0 + 2, 960, 1260, 820, 1], [i0 + 2, 960, 1180, 760, 1], [end, 960, 1100, 760, 1],
  ];
  PALK = [[0, 'teal'], [d0, 'lab'], [e0 + .8, 'warm'], [f0, 'violet'], [g0 + .8, 'warm'], [h0 + .8, 'teal']];

  // ── A · Açılış
  SCENES.push({ id: 'acilis', t0: a0, t1: b0 + .8, draw(g, t) {
    const out = fadeOut(t, b0 - .6, 1.2);
    const z = 1 + .05 * eIOS(clamp(t / 12)); g.save(); g.translate(1250, 500); g.scale(z, z); g.translate(-1250, -500);
    const blurOut = (1 - out) * 10;
    const items = [
      [.5, 1260, 470, 230, COL.coralA, 11], [1.1, 1580, 250, 118, COL.coolA, 12], [1.5, 1010, 770, 140, COL.coralB, 13],
      [1.9, 1720, 640, 62, COL.coolB, 14], [2.3, 880, 300, 46, COL.coralC, 15], [2.6, 1470, 840, 74, COL.coralC, 16],
    ];
    for (const [tb, x, y, r, col, sd] of items) liveSphere(t, tb, [[0, x, y, r, blurOut, out]], colonyContent(col, .25 + sd % 3 * .08), sd);
    // "binlerce" — a field of small spheres
    const tb = cue('acilis', 'binlerce');
    SPARK.forEach((s, i) => { const tt = tb + i * .045; if (t < tt) return; const [dx, dy] = fl(100 + i, t, 6); const b = birth(t, tt); sph(s.x + dx, s.y + dy, s.r * b.s, null, { blur: s.blur + blurOut, rim: b.rim, alpha: out * s.a, magnify: false }); });
    g.restore();
    focusText(g, 'Bir yılı daha', 140, 410, 76, t, cue('acilis', 'Bir'), { out: b0 - .9 });
    focusText(g, 'geride bırakırken…', 140, 500, 76, t, cue('acilis', 'geride'), { out: b0 - .9 });
    focusText(g, 'Binlerce hayat, binlerce an.', 144, 600, 40, t, cue('acilis', 'binlerce'), { fam: SANS, wt: 300, out: b0 - .9, col: 'rgba(222,236,236,0.9)' });
  } });

  // ── B · Anlar
  const bGece = cue('anlar', 'Gece'), bSabah = cue('anlar', 'Sabah'), bHekim = cue('anlar', 'hekimin'), bVe = cue('anlar', 'Ve');
  SCENES.push({ id: 'anlar', t0: b0, t1: c0 + .8, draw(g, t) {
    const out = fadeOut(t, c0 - .5, 1.1), ob = (1 - out) * 10;
    const m1 = liveSphere(t, bGece - .2, [[0, 1240, 520, 300, 0], [bSabah - .3, 1240, 520, 300, 0], [bSabah + .7, 1690, 240, 118, 3], [bVe - .2, 1690, 240, 118, 3], [bVe + 1, 1520, 300, 160, 0], [c0, 1520, 300, 160, ob, out]].map((k, i, a) => i === a.length - 1 ? k : k.concat([])), C.hands, 21);
    const m2 = liveSphere(t, bSabah, [[0, 1280, 560, 280, 0], [bHekim - .3, 1280, 560, 280, 0], [bHekim + .7, 1720, 830, 124, 3], [bVe - .2, 1720, 830, 124, 3], [bVe + 1, 1600, 780, 175, 0], [c0, 1600, 780, 175, ob, out]], C.watch, 22);
    const m3 = liveSphere(t, bHekim, [[0, 1180, 520, 290, 0], [bVe - .2, 1180, 520, 290, 0], [bVe + 1, 1100, 560, 240, 0], [c0, 1100, 560, 240, ob, out]], C.consult, 23);
    // texts per moment
    focusText(g, 'Gece yarısı,', 140, 430, 70, t, bGece, { out: bSabah - .6 });
    focusText(g, 'bir annenin eli.', 140, 515, 70, t, cue('anlar', 'annenin'), { out: bSabah - .6 });
    focusText(g, 'Sabah,', 140, 430, 70, t, bSabah, { out: bHekim - .6 });
    focusText(g, 'sağlığı için ilk adım.', 140, 515, 70, t, cue('anlar', 'ilk'), { out: bHekim - .6 });
    focusText(g, 'Bir hekimin,', 140, 430, 70, t, bHekim, { out: bVe - .6 });
    focusText(g, 'güven veren sesi.', 140, 515, 70, t, cue('anlar', 'güven'), { out: bVe - .6 });
    focusText(g, 'Ve hepsinin arkasında,', 140, 430, 70, t, bVe, { out: c0 - .7 });
    focusText(g, 'görünmeyen bir emek.', 140, 515, 70, t, cue('anlar', 'görünmeyen'), { out: c0 - .7 });
    // annotations
    if (m1) { label(g, 'Gece yarısı', m1.x - m1.r - 28, m1.y + 6, t, bVe + .9, { px: 24, align: 'right', out: c0 - .7 }); }
    if (m2) { label(g, 'Sabah', m2.x - m2.r - 28, m2.y + 6, t, bVe + 1.0, { px: 24, align: 'right', out: c0 - .7 }); }
    if (m3) { label(g, 'Bir hekim', m3.x - m3.r - 28, m3.y + m3.r * .55, t, bVe + 1.1, { px: 24, align: 'right', out: c0 - .7 }); }
  } });

  // ── C · Grup (ends with a lens dive into the "Tedavi" sphere)
  const cIns = cue('grup', 'insan'), cKor = cue('grup', 'Korumak'), cErk = cue('grup', 'erken'), cTed = cue('grup', 'tedavi'), cSag = cue('grup', 'sağlıklı');
  SCENES.push({ id: 'grup', t0: c0, t1: DIVE1[1], draw(g, t) {
    const dv = prog(t, DIVE1[0], DIVE1[1] - DIVE1[0]), other = 1 - eIO3(clamp(dv * 1.6));
    const logo = liveSphere(t, c0 + .3, [[0, 1300, 450, 215, 0], [cKor - .4, 1300, 450, 215, 0], [cKor + .6, 1330, 330, 165, 0], [DIVE1[0], 1330, 330, 165, 0], [DIVE1[1], 1330, 330, 165, 8, 0]], C.ecz, 31);
    const four = [
      [cKor, 960, 760, 'Korumak', C.family], [cErk, 1215, 840, 'Erken teşhis', C.doctorWoman], [cTed, 1470, 840, 'Tedavi', C.capsule], [cSag, 1725, 760, 'Sağlıklı yaşam', C.laptop],
    ];
    four.forEach(([tb, x, y, name, cont], i) => {
      if (i === 2) return; // the dive sphere is drawn last
      const s = liveSphere(t, tb, [[0, x, y, 108, 0], [DIVE1[0], x, y, 108, 0], [DIVE1[1], x + (x - 1470) * .6, y + 120, 108, 10, 0]], cont, 40 + i);
      if (s) label(g, name, s.x, s.y + s.r + 46, t, tb + .2, { px: 24, rule: 0, out: DIVE1[0] - .2 });
    });
    focusText(g, 'İnsan yaşamının', 140, 400, 72, t, cIns, { out: DIVE1[0] });
    focusText(g, 'her evresine dokunmak.', 140, 485, 72, t, cue('grup', 'her'), { out: DIVE1[0] });
    focusText(g, 'Eczacıbaşı Sağlık', 144, 300, 30, t, c0 + .6, { fam: SANS, wt: 400, out: DIVE1[0], col: 'rgba(222,236,236,0.85)' });
    // the "Tedavi" sphere — grows into the next world
    if (t >= cTed) {
      const b = birth(t, cTed); const [dx, dy] = fl(42, t, 9 * (1 - dv));
      const p = eIn3(dv);
      const x = lerp(1470 + dx, W / 2, p), y = lerp(840 + dy, H / 2, p), r = lerp(108 * b.s, 1300, p);
      const cont = dv > 0 ? (gg, rr) => { gg.save(); gg.globalAlpha = 1; const k = (2 * rr) / Math.hypot(W, H) * 1.02; gg.scale(k, k); gg.drawImage(NEXT, -W / 2, -H / 2); gg.restore(); C.capsule(gg, rr); } : C.capsule;
      if (dv > 0) { NEED_NEXT = 'gensenta'; }
      sph(x, y, r, dv > 0 ? diveContent(x, y, dv, C.capsule) : C.capsule, { rim: b.rim, blur: b.foc * .35, magnify: dv === 0 });
      if (dv > .72) { g.save(); g.globalAlpha = eIO3((dv - .72) / .28); g.drawImage(NEXT, 0, 0); g.restore(); }
      if (dv === 0) label(g, 'Tedavi', 1470 + dx, 840 + dy + 108 * b.s + 46, t, cTed + .2, { px: 24, rule: 0 });
    }
    void other; void logo;
  } });

  // ── D · Gensenta (lab palette)
  const dAsr = cue('gensenta', 'asrı'), dGen = cue('gensenta', 'Gensenta'), dMod = cue('gensenta', 'modern'), dKal = cue('gensenta', 'kaliteye'), dUzm = cue('gensenta', 'uzman'), dMam = cue('gensenta', 'mamul'), dHam = cue('gensenta', 'hammaddesinde'), dCun = cue('gensenta', 'Çünkü'), dUm = cue('gensenta', 'birinin');
  SCENES.push({ id: 'gensenta', t0: d0 - 1.4, t1: e0 + 1.2, draw(g, t) {
    // capsule cloud
    const cloudA = (1 - eIO3(prog(t, dCun - .8, 1.0))) * (1 - .6 * eIO3(prog(t, dGen - .5, 1.2)));
    CAPSULE_FIELD.forEach((c, i) => {
      const [dx, dy] = fl(300 + i, t, 14); const x = c.x + dx - (t - d0) * c.v, y = c.y + dy;
      const a = Math.min(1, prog(t, d0 - .6 + i * .05, .8)) * cloudA * c.a;
      if (a > .01) drawCapsule(g, ((x % (W + 400)) + W + 400) % (W + 400) - 200, y, c.len, c.rot + t * c.w, c.a1, c.a2, a, c.blur);
    });
    const mid = 1 - eIO3(prog(t, dCun - .8, 1.0));
    focusText(g, 'Her şey, güvenle üretilen', 140, 400, 70, t, d0 + .1, { out: dAsr - .9 });
    focusText(g, 'bir ilaçla başlıyor.', 140, 485, 70, t, cue('gensenta', 'ilaçla'), { out: dAsr - .9 });
    focusText(g, 'Bir asrı aşkın süredir,', 140, 300, 60, t, dAsr - .2, { out: dCun - .9 });
    focusText(g, 'toplum sağlığı için.', 140, 375, 60, t, cue('gensenta', 'toplum'), { out: dCun - .9 });
    const lg = liveSphere(t, dGen - .1, [[0, 1080, 380, 175, 0], [dCun - .8, 1080, 380, 175, 0], [dCun + .2, 1080, 380, 175, 10, 0]], C.gensenta, 51);
    const items = [
      [dMod, 1440, 245, 118, C.building, 'Modern üretim altyapısı', 560],
      [dKal, 1600, 560, 112, colonyContent(COL.coolA, .3), 'Kaliteye adanmış süreçler', 630],
      [dUzm, 1250, 740, 150, C.doctors, 'Uzman insanlar', 700],
      [dMam, 1700, 850, 92, C.capsuleBlue, 'Mamul ilaç', 800],
      [dHam, 1480, 960, 72, colonyContent(COL.powder, .4, .5, .7), 'İlaç hammaddesi', 870],
    ];
    items.forEach(([tb, x, y, r, cont, name, ly], i) => {
      const s = liveSphere(t, tb, [[0, x, y, r, 0], [dCun - .8, x, y, r, 0], [dCun + .2, x, y, r, 10, 0]], cont, 60 + i);
      if (!s) return;
      g.font = `400 26px ${SANS}`; const lw = g.measureText(name).width;
      label(g, name, 140, ly, t, tb + .05, { px: 26, out: dCun - .9 });
      leader(g, 140 + 56 + 16 + lw + 22, ly - 9, s.x - s.r * .98, s.y, t, tb + .35, { out: dCun - .9 });
    });
    void lg; void mid;
    // hope inside the capsule
    if (t > dCun - .4) {
      const p = eOut3(prog(t, dCun - .4, 1.4)); const o = fadeOut(t, e0 + .2, 1.0);
      const fam = liveSphere(t, dCun - .1, [[0, 1040, 470, 125, 0], [e0 - .2, 1040, 470, 125, 0], [e0 + 1.4, 1500, 330, 120, 0]], C.family, 70, { amp: 4 });
      drawCapsule(g, 960, 470, 980 * (.85 + .15 * p), -.08 + Math.sin(t * .4) * .03, '#E8508C', '#5FC6D8', .62 * p * o);
      void fam;
      focusText(g, 'Her kapsülün içinde,', W / 2, 850, 62, t, cue('gensenta', 'kapsülün'), { align: 'center', out: e0 - .5 });
      focusText(g, 'birinin iyileşme umudu var.', W / 2, 935, 62, t, dUm, { align: 'center', out: e0 - .5 });
    }
  } });

  // ── E · Eczacıbaşı İlaç Pazarlama
  const eEcz = cue('eip', 'Eczacıbaşı'), eOtuz = cue('eip', 'otuz'), eYuz = cue('eip', 'yüz'), eOn = cue('eip', 'on'), eAlti = cue('eip', 'altı'), eHek = cue('eip', 'hekimle'), eEcza = cue('eip', 'eczacıyla'), eHas = cue('eip', 'hastayla'), eSaha = cue('eip', 'Sahada');
  SCENES.push({ id: 'eip', t0: e0, t1: DIVE2[1], draw(g, t) {
    const dv = prog(t, DIVE2[0], DIVE2[1] - DIVE2[0]);
    // continuity: the family sphere from the capsule drifts up-right and leaves
    if (t < eEcz + 1) liveSphere(t, e0 - 10, [[0, 1500, 330, 120, 0], [eEcz - .5, 1500, 330, 120, 0], [eEcz + .6, 1700, 200, 80, 8, 0]], C.family, 70, { amp: 4 });
    focusText(g, 'O umut, doğru kişiye', 140, 400, 70, t, e0 + .1, { out: eEcz - .7 });
    focusText(g, 'ulaştığında anlam kazanıyor.', 140, 485, 70, t, cue('eip', 'ulaştığında'), { out: eEcz - .7 });
    const numOut = eHek - .5;
    const logo = liveSphere(t, eEcz, [[0, 1380, 400, 205, 0], [numOut, 1380, 400, 205, 0], [eHek + .4, 1380, 330, 160, 0], [eSaha - .4, 1380, 330, 160, 0], [eSaha + .6, 1600, 260, 120, 5, 0]], C.eip, 81);
    focusText(g, 'Eczacıbaşı İlaç Pazarlama', 140, 300, 56, t, eEcz + .1, { out: eSaha - .6 });
    // quantities: sphere sized by value
    const Q = [[eOtuz, 30, '', 'tedavi alanı', 140, 560], [eYuz, 140, '+', 'ürün, formlarıyla birlikte', 700, 560], [eOn, 14, '', 'lisansör şirket', 140, 830], [eAlti, 6, '', 'ana satış bölgesi', 700, 830]];
    Q.forEach(([tb, v, suf, name, x, y], i) => {
      const r = 15 * Math.pow(v, .36);
      const sx = x + 100 - r; const s = liveSphere(t, tb - .1, [[0, sx, y - 30, r, 0], [numOut, sx, y - 30, r, 0], [numOut + .6, sx, y - 30, r, 8, 0]], colonyContent(i % 2 ? COL.coralB : COL.coralA, .3), 90 + i, { amp: 4 });
      void s;
      countNum(g, v, suf, x + 140, y, 104, t, tb, { out: numOut });
      label(g, name, x + 140, y + 52, t, tb + .3, { px: 24, rule: 0, out: numOut });
    });
    // people connected to the brand
    const P3 = [[eHek, 1000, 780, 'Hekim', C.doctors], [eEcza, 1380, 850, 'Eczacı', C.doctorWoman], [eHas, 1760, 720, 'Hasta', C.consult]];
    const ps = P3.map(([tb, x, y, name, cont], i) => {
      const s = liveSphere(t, tb, [[0, x, y, 128, 0], [eSaha - .4, x, y, 128, 0], [eSaha + .6, x + 80, y + 40, 110, 6, 0]], cont, 95 + i);
      if (s) label(g, name, s.x, s.y + s.r + 44, t, tb + .2, { px: 24, rule: 0, out: eSaha - .6 });
      return s;
    });
    ps.forEach((s, i) => rod(g, logo, s, t, P3[i][0] + .2, fadeOut(t, eSaha - .5)));
    focusText(g, 'Hekimle, eczacıyla,', 140, 520, 64, t, eHek, { out: eSaha - .6 });
    focusText(g, 'hastayla buluşma.', 140, 600, 64, t, eHas, { out: eSaha - .6 });
    // the field team — lens dive into evital
    if (t >= eSaha) {
      const b = birth(t, eSaha); const p = eIn3(dv); const [dx, dy] = fl(99, t, 8 * (1 - dv));
      const x = lerp(1240 + dx, W / 2, p), y = lerp(500 + dy, H / 2, p), r = lerp(300 * b.s, 1300, p);
      if (dv > 0) NEED_NEXT = 'evital';
      sph(x, y, r, dv > 0 ? diveContent(x, y, dv, C.team) : C.team, { rim: b.rim, blur: b.foc * .35, magnify: dv === 0 });
      if (dv > .72) { g.save(); g.globalAlpha = eIO3((dv - .72) / .28); g.drawImage(NEXT, 0, 0); g.restore(); }
      focusText(g, 'Sahada geçen her kilometrede,', 140, 820, 56, t, eSaha + .1, { out: DIVE2[0] });
      focusText(g, 'bir insanın hikâyesine dokunuyoruz.', 140, 895, 56, t, cue('eip', 'insanın'), { out: DIVE2[0] });
    }
  } });

  // ── F · evital (violet)
  const fHer = cue('evital', 'her'), fIki = cue('evital', 'İki'), fEv = cue('evital', 'evital'), fKor = cue('evital', 'koruyucu'), fEse = cue('evital', 'esenliği'), fKis = cue('evital', 'kişiselleştirilmiş'), fTek = cue('evital', 'tek'), fSag = cue('evital', 'Sağlıklı');
  SCENES.push({ id: 'evital', t0: f0 - 1.4, t1: g0 + 1.0, draw(g, t) {
    const out = fadeOut(t, g0 - .4, 1.1), ob = (1 - out) * 10;
    liveSphere(t, f0 - 1.4, [[0, 1260, 520, 290, 0], [fIki - .3, 1260, 520, 290, 0], [fIki + .7, 1640, 250, 140, 2], [fTek, 1640, 250, 140, 2], [fTek + 1.2, 1220, 450, 60, 4, 0]], C.laptop, 101);
    focusText(g, 'Sağlık, yalnızca', 140, 360, 70, t, f0 + .05, { out: fIki - .6 });
    focusText(g, 'hastalık anlarında değil;', 140, 445, 70, t, cue('evital', 'hastalık'), { out: fIki - .6 });
    focusText(g, 'her gün, yeniden kurulur.', 140, 560, 70, t, fHer, { out: fIki - .6, col: 'rgba(255,226,200,1)' });
    const logo = liveSphere(t, fEv - .2, [[0, 1180, 420, 195, 0], [fTek, 1180, 420, 195, 0], [fTek + 1.2, 1220, 450, 250, 0], [g0, 1220, 450, 250, ob, out]], C.evital, 102);
    focusText(g, '2022', 140, 400, 150, t, fIki, { out: fSag - .8 });
    label(g, 'Eczacıbaşı Evital kuruldu', 144, 470, t, fEv, { px: 28, out: fSag - .8 });
    const three = [[fKor, 960, 800, 118, C.watch, 'Koruyucu sağlık', 640], [fEse, 1290, 880, 118, C.mood, 'Esenlik', 710], [fKis, 1640, 740, 140, C.app, 'Kişiselleştirilmiş çözümler', 780]];
    const ss = three.map(([tb, x, y, r, cont, name, ly], i) => {
      const s = liveSphere(t, tb, [[0, x, y, r, 0], [fTek + .4, x, y, r, 0], [fTek + 1.4, 1220, 450, r * .2, 3, 0]], cont, 110 + i);
      if (s && t < fTek + .8) { g.font = `400 26px ${SANS}`; const lw = g.measureText(name).width; label(g, name, 140, ly, t, tb + .05, { px: 26, out: fTek + .2 }); leader(g, 140 + 72 + lw + 22, ly - 9, s.x - s.r * .98, s.y, t, tb + .3, { out: fTek + .2 }); }
      return s;
    });
    ss.forEach((s, i) => rod(g, s, logo, t, fTek - .1 + i * .12, fadeOut(t, fTek + .7, .5)));
    focusText(g, 'Tek platform.', 140, 640, 64, t, fTek + .6, { out: fSag - .8 });
    focusText(g, 'Sağlıklı yaşam,', 140, 760, 70, t, fSag, { out: g0 - .7 });
    focusText(g, 'herkes için erişilebilir.', 140, 845, 70, t, cue('evital', 'erişilebilir'), { out: g0 - .7 });
  } });

  // ── G · Dynavit (warm)
  const gDes = cue('dynavit', 'destek'), gVit = cue('dynavit', 'Vitamin'), gDyn = cue('dynavit', 'Dynavit'), gSah = cue('dynavit', 'Sahada'), gKad = cue('dynavit', 'Kadın');
  const DYN = ['#B0379A', '#56B847', '#F5B800', '#2F7FD0'];
  SCENES.push({ id: 'dynavit', t0: g0, t1: h0 + 1.2, draw(g, t) {
    const out = fadeOut(t, h0 - .3, 1.1), ob = (1 - out) * 10;
    // ball-and-stick molecule in Dynavit colours
    const cx = 1300, cy = 470, yaw = t * .35;
    const beads = DYN.map((c, i) => { const a = yaw + i * Math.PI / 2; const z = Math.sin(a); return { c, x: cx + Math.cos(a) * 300, y: cy + z * 110 + (i % 2 ? -60 : 60), z, i }; });
    const molOut = 1 - eIO3(prog(t, gSah - .5, 1.0));
    const centre = { x: cx, y: cy, r: 150 };
    const drawn = beads.sort((a, b) => a.z - b.z).map(b => { const r = (70 + 22 * b.z); const tb = g0 + .4 + b.i * .25; if (t < tb) return null; const bb = birth(t, tb); const s = { x: b.x, y: b.y, r: r * bb.s }; if (molOut > .01) sph(s.x, s.y, s.r, tintContent(b.c), { blur: (1 - b.z) * 2.2 + bb.foc * .3 + (1 - molOut) * 8, rim: bb.rim, alpha: molOut, magnify: false }); return s; });
    if (t > gVit) drawn.forEach((s, i) => s && rod(g, s, centre, t, gVit + i * .1, molOut * .9));
    const lg = liveSphere(t, gDyn - .3, [[0, cx, cy, 165, 0], [gSah - .4, cx, cy, 165, 0], [gSah + .8, 1700, 250, 118, 0], [h0, 1700, 250, 118, ob, out]], C.dynavit, 131);
    void lg;
    focusText(g, 'Bazen ihtiyacımız olan', 140, 400, 70, t, g0 + .2, { out: gVit - .6 });
    focusText(g, 'tek şey: doğru destek.', 140, 485, 70, t, cue('dynavit', 'tek'), { out: gVit - .6 });
    focusText(g, 'Vitamin ve mineral markamız', 144, 330, 30, t, gVit, { fam: SANS, wt: 400, out: gSah - .6, col: 'rgba(222,236,236,0.9)' });
    focusText(g, 'Dynavit,', 140, 440, 84, t, gDyn, { out: gSah - .6 });
    focusText(g, 'günlük hayatın temposunda', 140, 530, 60, t, cue('dynavit', 'günlük'), { out: gSah - .6 });
    focusText(g, 'yanımızda.', 140, 605, 60, t, cue('dynavit', 'yanımızda'), { out: gSah - .6 });
    // the volleyball team
    liveSphere(t, gSah - .1, [[0, 1400, 560, 300, 0], [h0 - .3, 1400, 560, 300, 0], [h0 + .8, 1400, 560, 300, 10, 0]], C.volley, 132);
    focusText(g, 'Sahada ise,', 140, 380, 58, t, gSah, { out: h0 - .6 });
    focusText(g, 'Eczacıbaşı Kadın Voleybol', 140, 460, 58, t, gKad - .3, { out: h0 - .6 });
    focusText(g, 'Takımı’nın aradığı destek.', 140, 540, 58, t, cue('dynavit', 'aradığı'), { out: h0 - .6 });
  } });

  // ── H · Ekosistem
  const hGen = cue('ekosistem', 'Gensenta'), hEip = cue('ekosistem', 'Eczacıbaşı'), hEv = cue('ekosistem', 'evital'), hDy = cue('ekosistem', 'Dynavit'), hHep = cue('ekosistem', 'Hepsi'), hIki = cue('ekosistem', 'İki'), hBin = cue('ekosistem', 'Binin'), hSek = cue('ekosistem', 'Seksen'), hOn = cue('ekosistem', 'On');
  SCENES.push({ id: 'ekosistem', t0: h0, t1: i0 + 1.6, draw(g, t) {
    const out = fadeOut(t, i0 - .2, 1.4), ob = (1 - out) * 12;
    const cx = 1430, cy = 500, yaw = (t - h0) * .22 - .6;
    const B = [[hGen, C.gensenta], [hEip, C.eip], [hEv, C.evital], [hDy, C.dynavit]];
    const pos = B.map(([tb, cont], i) => { const a = yaw + i * Math.PI / 2; const z = Math.sin(a); return { tb, cont, i, x: cx + Math.cos(a) * 330, y: cy + z * 150, z }; });
    const centre = t >= hHep - .2 ? { x: cx, y: cy, r: 150 * birth(t, hHep - .2).s } : null;
    const order = pos.slice().sort((a, b) => a.z - b.z);
    const drawOne = p => { if (t < p.tb) return; const b = birth(t, p.tb); const r = (118 + 28 * p.z) * b.s; const [dx, dy] = fl(140 + p.i, t, 6); p.s = { x: p.x + dx, y: p.y + dy, r }; sph(p.s.x, p.s.y, r, p.cont, { blur: (1 - p.z) * 1.8 + b.foc * .3 + ob * (1 + p.i * .2), rim: b.rim, alpha: out }); };
    order.filter(p => p.z < 0).forEach(drawOne);
    if (centre) { pos.forEach(p => p.s && rod(g, centre, p.s, t, hHep + p.i * .12, out)); const b = birth(t, hHep - .2); sph(cx, cy, centre.r, C.ecz, { rim: b.rim, blur: b.foc * .3 + ob, alpha: out }); }
    order.filter(p => p.z >= 0).forEach(drawOne);
    const nameT = [[hGen, 'Gensenta', 'üretim gücü'], [hEip, 'Eczacıbaşı İlaç Pazarlama', 'saha deneyimi'], [hEv, 'evital', 'bireyi merkeze alan yaklaşım'], [hDy, 'Dynavit', 'destek']];
    nameT.forEach(([tb, a, b2], i) => { const nx = i < 3 ? nameT[i + 1][0] : hHep; focusText(g, a, 140, 420, 64, t, tb, { out: nx - .3 }); focusText(g, b2, 144, 485, 34, t, tb + .4, { fam: SANS, wt: 300, out: nx - .3, col: 'rgba(222,236,236,0.9)' }); });
    focusText(g, 'Aynı ekosistemin', 140, 330, 64, t, hHep, { out: i0 - .4 });
    focusText(g, 'parçaları.', 140, 410, 64, t, cue('ekosistem', 'parçaları'), { out: i0 - .4 });
    const N = [[hIki, 2, '', 'üretim tesisi', 140, 610], [hBin, 1000, '+', 'çalışan', 560, 610], [hSek, 80, '+', 'yıllık deneyim', 140, 860], [hOn, 15, '+', 'ülkeye ihracat', 560, 860]];
    N.forEach(([tb, v, suf, name, x, y]) => { countNum(g, v, suf, x, y, 104, t, tb, { out: i0 - .4, dur: 1.2 }); label(g, name, x, y + 50, t, tb + .3, { px: 26, rule: 0, out: i0 - .4 }); });
  } });

  // ── I · Kapanış
  const iIns = cue('kapanis', 'İnsan'), iBu = cue('kapanis', 'Bu', 2), iTes = cue('kapanis', 'teşekkür'), iEcz = cue('kapanis', 'Eczacıbaşı'), iHay = cue('kapanis', 'Hayatın');
  const FLOOD = iEcz - .6;
  SCENES.push({ id: 'kapanis', t0: i0, t1: end + 1, draw(g, t) {
    liveSphere(t, i0 + .6, [[0, 960, 450, 270, 0], [FLOOD, 960, 450, 270, 0], [FLOOD + 1.6, 960, 430, 330, 6, 0]], C.hands, 161, { amp: 6 });
    focusText(g, 'Bütün bu rakamların arkasında,', W / 2, 860, 56, t, i0 + .1, { align: 'center', out: iIns - .7 });
    focusText(g, 'tek bir şey var:', W / 2, 935, 56, t, cue('kapanis', 'tek'), { align: 'center', out: iIns - .7 });
    focusText(g, 'İnsan.', W / 2, 900, 110, t, iIns - .1, { align: 'center', out: iBu - .5 });
    focusText(g, 'Bu yıl dokunduğunuz her hayat,', W / 2, 860, 56, t, iBu, { align: 'center', out: iTes - .5 });
    focusText(g, 'uzattığınız her el için…', W / 2, 935, 56, t, cue('kapanis', 'uzattığınız'), { align: 'center', out: iTes - .5 });
    focusText(g, 'Teşekkür ederiz.', W / 2, 900, 92, t, iTes - .05, { align: 'center', out: FLOOD + .3 });
    // light flood → cream end card
    const f = eIO3(prog(t, FLOOD, 1.8));
    if (f > 0) {
      const R = lerp(0, 2400, f);
      const gr = g.createRadialGradient(960, 520, R * .2, 960, 520, R);
      gr.addColorStop(0, 'rgba(248,241,232,1)'); gr.addColorStop(.75, 'rgba(246,236,224,1)'); gr.addColorStop(1, 'rgba(246,236,224,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const lp = eOut3(prog(t, iEcz - .1, 1.2));
      if (lp > 0) {
        g.save(); g.globalAlpha = lp; if (lp < 1) g.filter = `blur(${((1 - lp) * 8).toFixed(1)}px)`;
        const w = 640, h = w * IMG.ecz.height / IMG.ecz.width; g.drawImage(IMG.ecz, W / 2 - w / 2, 400 - h / 2 + (1 - lp) * 10, w, h); g.restore();
      }
      focusText(g, 'Sağlık', W / 2, 600, 66, t, cue('kapanis', 'Sağlık'), { align: 'center', fam: '"Roboto"', wt: 300, col: '#7D6A55' });
      focusText(g, 'Hayatın her evresinde.', W / 2, 690, 36, t, iHay, { align: 'center', fam: '"Roboto"', wt: 300, col: '#9A8775' });
    }
    // fade to black at the very end
    const fb = prog(t, end - 1.0, 1.0); if (fb > 0) { g.fillStyle = `rgba(0,0,0,${eIO3(fb)})`; g.fillRect(0, 0, W, H); }
  } });
}

// ───────── frame ─────────
const NEXT = mk(W, H), NEXTBG = mk(W, H);
let NEED_NEXT = null;
function renderWorld(g, bgc, t, only, exclude) {
  const P = palAt(t), sun = sunAt(t);
  const bx = bgc.getContext('2d'); drawBackground(bx, P, sun, t);
  g.drawImage(bgc, 0, 0);
  const prev = FR; FR = { g, src: bgc, sun };
  for (const s of SCENES) {
    if (t < s.t0 || t > s.t1) continue;
    if (only && s.id !== only) continue;
    if (exclude && s.id === exclude) continue;
    s.draw(g, t);
  }
  FR = prev;
}
function seek(t) {
  t = clamp(t, 0, DUR - 1 / FPS); CUR_T = t;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1;
  // pre-render the next world when a lens dive is in progress
  NEED_NEXT = null;
  const diveScene = SCENES.find(s => (s.id === 'grup' || s.id === 'eip') && t >= s.t1 - 1.4 && t <= s.t1);
  if (diveScene) {
    const nextId = diveScene.id === 'grup' ? 'gensenta' : 'evital';
    const nx = NEXT.getContext('2d'); nx.setTransform(1, 0, 0, 1, 0, 0); nx.clearRect(0, 0, W, H);
    renderWorld(nx, NEXTBG, t, nextId);
    renderWorld(ctx, BG, t, null, nextId);
  } else renderWorld(ctx, BG, t);
  // grain
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .22;
  ctx.drawImage(GRAINS[Math.floor(t * 24) % GRAINS.length], 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

// ───────── init ─────────
let CAPSULE_FIELD;
async function init() {
  for (const f of ['300 80px "Fraunces"', '400 80px "Fraunces"', '300 30px "Inter"', '400 30px "Inter"', '300 60px "Roboto"']) await document.fonts.load(f, 'AİŞĞÜÇÖaışğüçö0123');
  await document.fonts.ready;
  TL = await (await fetch('audio/timeline.json')).json();
  DUR = Math.ceil(TL.total * FPS) / FPS;
  buildBokeh(); buildGrain();
  const L = p => loadImg(p);
  const [hands, watch, consult, family, docW, laptop, doctors, building, team, mood, app, volley, ecz, gens, eip, ev, dyn] = await Promise.all([
    'assets/photos/hands-heart.png', 'assets/photos/watch.png', 'assets/people/consult.png', 'assets/people/family.png', 'assets/people/doctor-woman.png', 'assets/people/woman-laptop.png', 'assets/people/doctors.png',
    'assets/photos/gensenta-building.png', 'assets/photos/eip-team.jpg', 'assets/photos/mood.png', 'assets/photos/evital-app.png', 'assets/photos/dynavit-banner.jpg',
    'assets/logos/eczacibasi.png', 'assets/logos/gensenta.svg', 'assets/logos/eip.svg', 'assets/logos/evital.svg', 'assets/logos/dynavit.svg'].map(L));
  IMG.ecz = ecz;
  const G = i => grade(i, 900);
  const PC = (img, fx, fy, zoom) => photoContent(G(img), { fx, fy, zoom, inner: .93 });
  C.hands = PC(hands, .5, .42, 1.25);
  C.watch = PC(watch, .34, .55, 1.0);
  C.mood = PC(mood, .5, .5, 1.0);
  C.consult = personContent(G(consult), { h: 1.75, top: .66 });
  C.family = personContent(G(family), { h: 1.75, top: .62 });
  C.doctorWoman = personContent(G(docW), { h: 1.8, top: .64, dx: -.05 });
  C.laptop = personContent(G(laptop), { h: 1.9, top: .62, dx: .18 });
  C.doctors = personContent(G(doctors), { h: 1.7, top: .6 });
  C.building = PC(building, .55, .38, 1.15);
  C.team = PC(team, .45, .5, 1.0);
  C.app = PC(app, .55, .5, 1.0);
  C.volley = PC(volley, .2, .5, 1.05);
  C.ecz = logoContent(ecz, { w: 1.5 });
  C.gensenta = logoContent(gens, { w: 1.5 });
  C.eip = logoContent(eip, { w: 1.55 });
  C.evital = logoContent(ev, { w: 1.2 });
  C.dynavit = logoContent(dyn, { w: 1.35 });
  C.capsule = capsuleInSphere('#E8508C', '#F2C48A');
  C.capsuleBlue = capsuleInSphere('#3D5BD8', '#BFE3FF', .4);
  COL.coralA = makeColony(1, 520, CORAL); COL.coralB = makeColony(2, 420, CORAL); COL.coralC = makeColony(3, 260, CORAL);
  COL.coolA = makeColony(4, 420, COOL); COL.coolB = makeColony(5, 260, COOL); COL.powder = makeColony(6, 600, ['#F4E9DA', '#E8D6BE', '#FFFFFF', '#D9C3A5']);
  const R = mulberry32(9);
  SPARK = []; for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = 260 + R() * 420; SPARK.push({ x: 1250 + Math.cos(a) * d * 1.2, y: 480 + Math.sin(a) * d * .75, r: 10 + R() * 30, blur: R() < .4 ? 2 + R() * 4 : 0, a: .6 + R() * .4 }); }
  const CP = [['#E8508C', '#F2C48A'], ['#3D5BD8', '#8EC5FF'], ['#5FC6D8', '#E8E8F0'], ['#E0A040', '#F4D9B0'], ['#B067D8', '#F0B8E0']];
  CAPSULE_FIELD = []; for (let i = 0; i < 16; i++) { const p = CP[i % CP.length]; const near = R(); CAPSULE_FIELD.push({ x: 700 + R() * 1400, y: 80 + R() * 920, len: 90 + near * 230, rot: R() * 6.28, w: (R() - .5) * .25, v: 6 + near * 18, a1: p[0], a2: p[1], a: .55 + near * .45, blur: near < .35 ? 5 : near > .85 ? 3 : 0 }); }
  buildScenes();
  window.seek = seek; window.DUR = DUR; window.W = W; window.H = H;
  seek(0);
  window.ready = true;
}
init().catch(e => { console.error(e.stack || e); window.initError = String(e); });
