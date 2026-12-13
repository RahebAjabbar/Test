// Sci Lab — Planned, Not Just Made. One tall case sheet, painted top to bottom. 1080×1920.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const SW = 1080, SH = 2950, OFF = 250;   // OFF: everything below the question sits 250 lower                       // the case sheet, world units
const ROSE = '#d99a8f', ROSE2 = '#b86f66', BONE = '#d8b98a', BONE2 = '#b8935f', IVORY = '#efe4cc', SHADE = '#c4b293',
  BLUE = '#7f9fb6', PENCIL = '#8a6e58', STEEL = '#7e8b97', VERM = '#c8442a';
const AR = '"Aref Ruqaa"', AMIRI = 'Amiri', CORM = '"Cormorant Garamond"', MONO = '"IBM Plex Mono"';
let TL, LINES, DURS, PAPER_IMG, DESK_IMG, CARD_IMG, LOGO = null;
const G = {};                                        // painted groups
const P = k => TL.paint[k];
const prog = (t, k) => seg(t, P(k)[0], P(k)[1]);

// ---------- sprites at 2× so push-ins stay crisp ----------
function spr2(fn, x0, y0, x1, y1, k = 2) {
  const c2 = document.createElement('canvas'); c2.width = Math.ceil((x1 - x0) * k); c2.height = Math.ceil((y1 - y0) * k);
  const c = c2.getContext('2d'); c.scale(k, k); c.translate(-x0, -y0); fn(c); return { cv: c2, x0, y0, x1, y1 };
}
const blit = (c, sp, a = 1) => { c.globalAlpha = a; c.drawImage(sp.cv, sp.x0, sp.y0, sp.x1 - sp.x0, sp.y1 - sp.y0); c.globalAlpha = 1; };
function group(L) { const [x0, y0, x1, y1] = bbox(L, 8); return { L, sp: spr2(c => { for (const s of L) drawS(c, s, 1); }, x0, y0, x1, y1) }; }
function paint(c, g, p, am = 1) { if (p <= 0) return; if (p >= 1) blit(c, g.sp, am); else drawList(c, g.L, p, null, am); }
function washPoly(c, pts, fill, a, passes = 3, jit = 4) {
  for (let q = 0; q < passes; q++) {
    c.beginPath(); pts.forEach(([x, y], i) => { const yy = y + (i % 3 === 0 ? rnd(-jit, jit) : 0), xx = x + (i % 4 === 1 ? rnd(-jit, jit) : 0); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); });
    c.closePath(); c.globalAlpha = a / passes * 1.6; c.fillStyle = fill; c.fill();
  }
  c.globalAlpha = 1;
}
// a wash revealed by a wavy brush edge moving left → right (dir 1) or top → bottom (dir 2)
function wipe(c, sp, p, dir = 1, am = 1) {
  if (p <= 0) return; if (p >= 1) return blit(c, sp, am);
  const { x0, y0, x1, y1 } = sp; c.save(); c.beginPath();
  if (dir === 1) { const e = x0 - 60 + (x1 - x0 + 120) * eio(p); c.moveTo(x0 - 5, y0 - 5); for (let y = y0 - 5; y <= y1 + 5; y += 12) c.lineTo(e + 26 * Math.sin(y / 37 + 1) + 14 * Math.sin(y / 13), y); c.lineTo(x0 - 5, y1 + 5); }
  else { const e = y0 - 60 + (y1 - y0 + 120) * eio(p); c.moveTo(x0 - 5, y0 - 5); for (let x = x0 - 5; x <= x1 + 5; x += 12) c.lineTo(x, e + 22 * Math.sin(x / 41 + 2) + 10 * Math.sin(x / 11)); c.lineTo(x1 + 5, y0 - 5); }
  c.closePath(); c.clip(); blit(c, sp, am); c.restore();
}

// ---------- handwriting (Arabic, right to left) ----------
function handAr(c, txt, xr, y, p, o = {}) {
  if (p <= 0) return;
  c.save(); c.font = `${o.w || 400} ${o.size || 40}px ${o.font || AR}`; c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'middle';
  const w = c.measureText(txt).width;
  c.beginPath(); c.rect(xr + 10 - (w + 20) * eo(p), y - o.size * 1.2, (w + 20) * eo(p), o.size * 2.4); c.clip();
  c.shadowColor = rgba(PAPER, .95); c.shadowBlur = 12; c.fillStyle = rgba(o.col || INK, o.a ?? .92); c.fillText(txt, xr, y); c.fillText(txt, xr, y);
  c.restore(); return w;
}
function leader(c, x0, y0, x1, y1, p, bend = 20, a = .75) {
  if (p <= 0) return;
  const pts = qcurve(x0, y0, x1, y1, bend, 16), m = Math.max(1, Math.round(16 * clamp(p)));
  c.beginPath(); for (let i = 0; i <= m; i++) i ? c.lineTo(pts[i][0], pts[i][1]) : c.moveTo(pts[i][0], pts[i][1]);
  c.strokeStyle = rgba(INK, a); c.lineWidth = 1.8; c.lineCap = 'round'; c.stroke();
  if (p >= 1) { c.beginPath(); c.arc(x1, y1, 3.4, 0, 7); c.fillStyle = rgba(INK, a); c.fill(); }
}
// a note: text right-aligned at (xr, ly), leader from under the text to the anchor; fades out at the end of its slot
function noteAr(c, t, k, ax, ay, xr, ly, txt, o = {}) {
  const [t0, t1] = P(k); if (t < t0) return; const f = o.keep ? 1 : 1 - ss(seg(t, t1 - .5, t1)); if (f <= 0) return;
  c.globalAlpha = f;
  const lx = o.lx ?? xr - 40;
  leader(c, lx, ly + (o.size || 40) * .7, ax, ay, seg(t, t0, t0 + .6), o.bend ?? 18);
  handAr(c, txt, xr, ly, seg(t, t0 + .3, t0 + 1.3), o);
  c.globalAlpha = 1;
}

// ---------- geometry of the case ----------
// occlusal (top-down) lower arch: anterior at the top, a horseshoe
const ARC = u => { const a = u * 1.3; return [540 + 330 * Math.sin(a) / Math.sin(1.3), 860 + 360 * (1 - Math.cos(a)) / (1 - Math.cos(1.3))]; };
const ARCN = u => { const [x0, y0] = ARC(u - .01), [x1, y1] = ARC(u + .01), L = Math.hypot(x1 - x0, y1 - y0); return [-(y1 - y0) / L, (x1 - x0) / L]; };
const MARK_U = [-.82, -.32, .32, .82];
// side view: upper teeth, the bite, the lower jaw with three implants
const UP_GUM = 1600, BITE = 1752, RIDGE = 1900;
const TEETH = [[178, 66, 150], [250, 70, 146], [328, 78, 140], [415, 86, 128], [507, 88, 124], [618, 116, 116], [744, 120, 112], [868, 116, 108]];
const TEETH_X = TEETH.map(d => d[0]);
const IMPL = [[250, .10], [507, 0], [744, -.10]];
const implTop = i => [IMPL[i][0], RIDGE + 6], implAxis = (i, y) => [IMPL[i][0] + Math.sin(IMPL[i][1]) * (y - RIDGE), y];

function toothStrokes(L, cx, yA, yB, w, up) {      // yA = neck (gum side), yB = cusp tip
  const dir = Math.sign(yB - yA), len = Math.abs(yB - yA);
  L.push(mk(qcurve(cx, yA - dir * 6, cx + rnd(-3, 3), yB, rnd(-6, 6), 10), w * .92, IVORY, { prof: 'leaf', nb: 5, a: .9, rib: .75, rough: .16 }));
  L.push(mk(qcurve(cx - w * .12, yA + dir * len * .15, cx - w * .1, yB - dir * 6, rnd(-4, 4), 8), w * .45, mixc(IVORY, '#fff8ea', .5), { prof: 'leaf', nb: 0, a: .55 }));
  for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 10; i++) { const s = i / 10, x = cx + side * w * (.36 + .12 * Math.sin(Math.PI * s * .9)); pts.push([x, yA + dir * len * s * .96]); }
    L.push(mk(pts, 2.6, side < 0 ? SHADE : '#a8987a', { prof: 'even', nb: 0, a: .7, rough: .3 }));
  }
  // cusp edge: two small bumps
  const cy = yB, pts = []; for (let i = 0; i <= 12; i++) { const s = i / 12, x = cx - w * .44 + w * .88 * s; pts.push([x, cy - dir * (3 + 7 * Math.abs(Math.sin(Math.PI * 2 * s)))]); }
  L.push(mk(pts, 2.4, '#9c8a6c', { prof: 'even', nb: 0, a: .65, rough: .3 }));
  L.push(mk(qcurve(cx - w * .3, yA + dir * 10, cx + w * .3, yA + dir * 10, dir * 8, 8), 7, SHADE, { prof: 'leaf', nb: 0, a: .45 }));
}

function build() {
  // header rule + small mono label (drawn as text later)
  G.rule = withSeed(11, () => group([mk(qcurve(110, 200, 970, 200, -3, 30), 4.5, INK2, { prof: 'even', nb: 4, a: .8, rough: .3 })]));
  // ---- scan: a cloud of small dabs along the ridge, ordered round the arch ----
  G.scan = withSeed(21, () => {
    const L = [];
    for (let i = 0; i < 420; i++) {
      const u = -1 + 2 * i / 419 + rnd(-.01, .01), [x, y] = ARC(u), [nx, ny] = ARCN(u), d = rnd(-58, 58);
      const px = x + nx * d, py = y + ny * d, a = rnd(0, 6.28);
      L.push(mk(qcurve(px, py, px + Math.cos(a) * 5, py + Math.sin(a) * 5, 0, 3), rnd(3.5, 6), rnd() < .3 ? '#6f8799' : '#9db0bf', { prof: 'leaf', nb: 0, a: rnd(.35, .7) }));
    }
    return group(L);
  });
  // ---- the edentulous ridge: rose wash band + brush strokes along the crest ----
  G.ridgeWash = withSeed(22, () => {
    const out = [], inn = []; for (let i = 0; i <= 80; i++) { const u = -1.04 + 2.08 * i / 80, [x, y] = ARC(u), [nx, ny] = ARCN(u); out.push([x + nx * 64, y + ny * 64]); inn.push([x - nx * 64, y - ny * 64]); }
    const pts = out.concat(inn.reverse());
    return spr2(c => { washPoly(c, pts, ROSE, .55, 3, 5); }, 120, 760, 960, 1320);
  });
  G.ridge = withSeed(23, () => {
    const L = [], crest = w => { const pts = []; for (let i = 0; i <= 50; i++) { const u = -1 + 2 * i / 50, [x, y] = ARC(u), [nx, ny] = ARCN(u); pts.push([x + nx * w, y + ny * w]); } return pts; };
    L.push(mk(crest(34), 30, ROSE, { prof: 'even', nb: 7, a: .55 }));
    L.push(mk(crest(-34), 30, ROSE, { prof: 'even', nb: 7, a: .55 }));
    L.push(mk(crest(0), 26, mixc(ROSE, '#f2d2c6', .55), { prof: 'even', nb: 6, a: .6 }));
    L.push(mk(crest(62), 3, ROSE2, { prof: 'even', nb: 0, a: .7, rough: .35 }));
    L.push(mk(crest(-62), 3, ROSE2, { prof: 'even', nb: 0, a: .7, rough: .35 }));
    L.push(mk(crest(0), 2.2, mixc(ROSE2, PAPER, .3), { prof: 'even', nb: 0, a: .45, rough: .4 }));
    for (const u of [-1.02, 1.02]) { const [x, y] = ARC(u); L.push(mk(qcurve(x, y - 30, x, y + 34, 0, 8), 92, mixc(ROSE, ROSE2, .3), { prof: 'leaf', nb: 6, a: .5 })); }
    return group(L);
  });
  // ---- plan on the occlusal view: four vermilion markers, axis ticks, a pencil arc ----
  G.marks = MARK_U.map((u, i) => withSeed(30 + i, () => {
    const [x, y] = ARC(u), [nx, ny] = ARCN(u), L = [];
    for (let k = -3; k <= 3; k++) { if (k === 0) continue; const a = 16 * k, b = a + (k > 0 ? 10 : -10); L.push(mk([[x + nx * a, y + ny * a], [x + nx * b, y + ny * b]], 2.4, PENCIL, { prof: 'even', nb: 0, a: .75, rough: .1 })); }
    const ring = []; for (let k = 0; k <= 22; k++) { const a = k / 22 * 6.6 - 1.6; ring.push([x + Math.cos(a) * 15, y + Math.sin(a) * 15]); }
    L.push(mk(ring, 3, VERM, { prof: 'even', nb: 0, a: .9, rough: .25 }));
    L.push(mk(qcurve(x - 4, y - 4, x + 4, y + 4, 2, 5), 13, VERM, { prof: 'leaf', nb: 3, a: .95 }));
    return group(L);
  }));
  G.arc = withSeed(35, () => { const L = []; for (let i = 0; i < 24; i++) { const u0 = -.96 + 1.92 * i / 24, u1 = u0 + 1.92 / 24 * .55, a = ARC(u0), b = ARC(u1); L.push(mk([a, b], 2, PENCIL, { prof: 'even', nb: 0, a: .55, rough: .1 })); } return group(L); });
  // ---- side view: upper gum + teeth ----
  G.upper = withSeed(41, () => {
    const L = [];
    L.push(mk(qcurve(150, UP_GUM - 30, 930, UP_GUM - 30, -6, 30), 70, ROSE, { prof: 'even', nb: 8, a: .55 }));
    L.push(mk(qcurve(150, UP_GUM + 2, 930, UP_GUM + 2, -4, 30), 3, ROSE2, { prof: 'even', nb: 0, a: .7, rough: .3 }));
    TEETH.forEach(([x, w, h]) => toothStrokes(L, x, BITE - 4 - h, BITE - 4, w, false));
    L.push(mk(qcurve(140, 1604, 940, 1642, -6, 30), 34, ROSE, { prof: 'even', nb: 6, a: .55 }));
    L.push(mk(qcurve(140, 1622, 940, 1660, -6, 30), 2.4, ROSE2, { prof: 'even', nb: 0, a: .6, rough: .3 }));
    return group(L);
  });
  // ---- lower jaw (bone wash + gum), before any teeth ----
  G.bone = withSeed(42, () => {
    const pts = []; for (let x = 140; x <= 940; x += 20) pts.push([x, RIDGE + 4 + 6 * Math.sin(x / 70)]);
    for (let x = 940; x >= 140; x -= 20) pts.push([x, 2135 + 18 * Math.sin((x - 140) / 800 * Math.PI) + 8 * Math.sin(x / 90)]);
    return spr2(c => { washPoly(c, pts, BONE, .62, 3, 5); for (let i = 0; i < 40; i++) { const x = rnd(170, 910), y = rnd(1935, 2110); c.globalAlpha = .12; c.fillStyle = BONE2; c.beginPath(); c.ellipse(x, y, rnd(6, 22), rnd(3, 8), rnd(0, 3), 0, 7); c.fill(); } c.globalAlpha = 1; }, 120, 1880, 960, 2170);
  });
  G.gum = withSeed(43, () => group([
    mk(qcurve(140, RIDGE - 6, 940, RIDGE - 6, -3, 30), 30, ROSE, { prof: 'even', nb: 7, a: .6 }),
    mk(qcurve(140, RIDGE - 21, 940, RIDGE - 21, -3, 30), 2.6, ROSE2, { prof: 'even', nb: 0, a: .7, rough: .3 }),
    mk(qcurve(150, 2128, 930, 2128, 16, 30), 3, BONE2, { prof: 'even', nb: 0, a: .6, rough: .3 })]));
  // ---- implants + planned axes ----
  G.impl = IMPL.map((im, i) => withSeed(50 + i, () => {
    const L = [], len = 190, [x0, y0] = implTop(i), [x1, y1] = implAxis(i, RIDGE + len);
    L.push(mk(qcurve(x0, y0, x1, y1, 0, 12), 30, STEEL, { prof: 'even', nb: 5, a: .85, rough: .08 }));
    for (let k = 1; k < 11; k++) { const y = y0 + k * 16, [x] = implAxis(i, y), w = k > 8 ? 10 : 15; L.push(mk([[x - w, y - 3], [x + w, y + 3]], 2.4, '#4f5b66', { prof: 'even', nb: 0, a: .6, rough: .1 })); }
    L.push(mk(qcurve(x0 - 18, y0, x0 + 18, y0, 0, 6), 9, VERM, { prof: 'even', nb: 3, a: .95, rough: .1 }));
    return group(L);
  }));
  G.axes = IMPL.map((im, i) => withSeed(60 + i, () => { const L = []; for (let y = 2110; y > BITE + 2; y -= 26) { const a = implAxis(i, y), b = implAxis(i, Math.max(BITE + 2, y - 14)); L.push(mk([a, b], 2.2, PENCIL, { prof: 'even', nb: 0, a: .8, rough: .1 })); } return group(L); }));
  // ---- the bite: a blue wash line where the arches meet ----
  G.bite = withSeed(70, () => group([mk(qcurve(150, BITE, 930, BITE, -2, 40), 14, BLUE, { prof: 'even', nb: 6, a: .7, rough: .25 }),
    ...TEETH_X.map(x => mk(qcurve(x - 6, BITE + 4, x + 6, BITE + 4, 0, 4), 9, '#5f7f99', { prof: 'leaf', nb: 0, a: .8 }))]));
  // ---- the design: gum-coloured flange + lower crowns, painted over the plan ----
  G.flange = withSeed(80, () => {
    const pts = []; for (let x = 140; x <= 940; x += 10) { const k = (x - 140) / 800; pts.push([x, 1868 + 10 * Math.cos(k * Math.PI * 14)]); }
    pts.push([940, RIDGE + 22], [140, RIDGE + 22]);
    return spr2(c => { washPoly(c, pts, '#d48f86', .7, 3, 3); }, 120, 1840, 960, 1940);
  });
  G.crowns = withSeed(81, () => { const L = []; TEETH.forEach(([x, w, h]) => toothStrokes(L, x, BITE + 6 + h * .86, BITE + 6, w * .97, true)); return group(L); });
  // ---- the stamp (sheet space) ----
  G.stamp = withSeed(90, () => spr2(c => {
    const X = 800, Y = 2330;
    for (let q = 0; q < 3; q++) for (const r of [92, 78]) { c.beginPath(); for (let k = 0; k <= 64; k++) { const a = k / 64 * 6.29, rr = r + rnd(-1.6, 1.6); k ? c.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr) : c.moveTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); } c.strokeStyle = rgba(VERM, .38); c.lineWidth = r > 80 ? 6 : 2.6; c.stroke(); }
    c.fillStyle = rgba(VERM, .85); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `500 25px ${MONO}`; c.letterSpacing = '6px'; c.fillText('PLANNED', X + 3, Y - 26);
    c.letterSpacing = '0px'; c.direction = 'rtl'; c.font = `700 44px ${AR}`; c.fillText('مخطط', X, Y + 22);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.globalAlpha = rnd(.2, .7); c.beginPath(); c.arc(X + rnd(-96, 96), Y + rnd(-96, 96), rnd(.8, 3.2), 0, 7); c.fill(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }, 690, 2220, 910, 2440));
  // ---- other case pages under this one (faint arches, painted once) ----
  G.page = withSeed(95, () => spr2(c => {
    c.drawImage(PAPER_IMG, 0, 0, SW, SH); c.translate(0, OFF);
    c.globalAlpha = .45; blit(c, G.ridgeWash, .5); c.globalAlpha = 1; for (const s of G.ridge.L) drawS(c, s, 1, null, .35);
    for (const s of G.upper.L) drawS(c, s, 1, null, .25);
  }, 0, 0, SW, SH, .5));
}

// ---------- the sheet's content, world space ----------
function drawSheet(c, t) {
  c.drawImage(PAPER_IMG, 0, 0, SW, SH);
  // header
  paint(c, G.rule, seg(t, ...P('rule')));
  c.save(); c.font = `500 20px ${MONO}`; c.letterSpacing = '7px'; c.fillStyle = rgba(INK, .7 * ss(seg(t, .2, .9))); c.textBaseline = 'middle';
  c.fillText('SCI LAB · CASE SHEET', 112, 168); c.restore();
  // the question, written by hand
  handAr(c, 'كيس زراعة صعب؟', 935, 380, prog(t, 'q1'), { size: 104, w: 700 });
  handAr(c, 'وخايف يتعقد؟', 935, 530, prog(t, 'q2'), { size: 84, col: INK2 });
  c.save(); c.translate(0, OFF);
  // occlusal view: scan → ridge → plan
  paint(c, G.scan, prog(t, 'scan'), 1 - .55 * ss(seg(t, 8.6, 10.2)));
  wipe(c, G.ridgeWash, seg(t, P('ridge')[0], P('ridge')[0] + 1.6), 1);
  paint(c, G.ridge, seg(t, P('ridge')[0] + .4, P('ridge')[1]));
  { const [x, y] = ARC(.62), [nx, ny] = ARCN(.62); noteAr(c, t, 'noteScan', x + nx * 70, y + ny * 70, 990, 700, 'السكان', { size: 46, keep: true, bend: -22 }); }
  paint(c, G.arc, prog(t, 'arc'));
  G.marks.forEach((g, i) => paint(c, g, prog(t, 'm' + (i + 1))));
  { const [x, y] = ARC(-.82); noteAr(c, t, 'notePlan', x - 18, y + 14, 520, 1330, 'مكان كل زرعة', { size: 46, keep: true, lx: 330, bend: 22 }); }
  // side view: upper teeth → jaw → implants → axes → bite
  paint(c, G.upper, prog(t, 'upper'));
  wipe(c, G.bone, prog(t, 'jaw'), 1);
  paint(c, G.gum, seg(t, P('jaw')[0] + .3, P('jaw')[1] + .3));
  const ip = prog(t, 'imp');
  G.impl.forEach((g, i) => paint(c, g, seg(ip, i * .22, i * .22 + .56)));
  // the plan's axes: full strength until the design is painted over them, then faint but still there
  const axA = 1 - .62 * ss(seg(t, P('crowns')[0] + .4, P('crowns')[1]));
  G.axes.forEach((g, i) => { const p = seg(ip, i * .22 + .3, i * .22 + .8); if (axA > .99) paint(c, g, p); });
  paint(c, G.bite, prog(t, 'bite'));
  noteAr(c, t, 'noteBite', 860, BITE - 6, 900, 1462, 'الإطباق', { size: 46, keep: true, lx: 840, bend: -14 });
  // design over the plan
  wipe(c, G.flange, prog(t, 'flange'), 1, .9);
  paint(c, G.crowns, prog(t, 'crowns'));
  if (axA <= .99) G.axes.forEach(g => blit(c, g.sp, axA));
  noteAr(c, t, 'noteDesign', 328, 1815, 470, 1462, 'نراجعه وياك', { size: 46, keep: true, lx: 300, bend: 16 });
  // stamp
  const st = TL.paint.stamp;
  if (t >= st) { const k = 1 + .18 * (1 - eo(seg(t, st, st + .14))); c.save(); c.translate(800, 2330); c.scale(k, k); c.translate(-800, -2330); blit(c, G.stamp, .92 * ss(seg(t, st, st + .06))); c.restore(); }
  c.restore();
}

// ---------- camera ----------
const KEYS = [  // [t, cy, s]
  [0, 880, 1.10], [4.6, 870, 1.15], [6.8, 1290, 1.12], [15.3, 1310, 1.16], [17.2, 2080, 1.10], [21.6, 2085, 1.12],
  [26.4, 2050, 1.45], [27.6, 2050, 1.47], [31.6, 1475, .6], [41, 1475, .6]];
function cam(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [ta, ya, sa] = KEYS[i], [tb, yb, sb] = KEYS[i + 1], u = eio(seg(t, ta, tb));
  // scale interpolates in log space so a push or pull feels even
  return { cy: lerp(ya, yb, u), s: Math.exp(lerp(Math.log(sa), Math.log(sb), u)) };
}
function sheetXf(t) {
  const { cy, s } = cam(t), k = eio(prog(t, 'slide'));
  const s2 = s * lerp(1, .84, k), rot = lerp(0, -.035, k), dy = lerp(0, -30, k);
  return { s: s2, rot, cy, dy };
}

// ---------- subtitles ----------
let SUBS = [];
function buildSubs() {
  const ids = TL.sub;
  SUBS = ids.map((id, j) => {
    const t0 = TL.vo[id] - .1, end = TL.vo[id] + DURS[id], next = j + 1 < ids.length ? TL.vo[ids[j + 1]] - .25 : 1e9;
    return { id, t0, t1: Math.min(next, Math.max(t0 + 1.8, end + .6) + .4), text: LINES[id] };
  });
}
function drawSubs(t) {
  for (const s of SUBS) {
    if (t < s.t0 || t > s.t1) continue;
    const a = ss(seg(t, s.t0, s.t0 + .25)) * (1 - ss(seg(t, s.t1 - .25, s.t1)));
    ctx.save(); ctx.font = `400 50px ${AMIRI}`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = rgba(PAPER, 1); ctx.shadowBlur = 18; ctx.fillStyle = rgba(INK, .8 * a);
    ctx.fillText(s.text, 540, 1600); ctx.fillText(s.text, 540, 1600); ctx.restore();
  }
}

// ---------- end card ----------
function drawCard(t) {
  const [m0, m1] = P('mist'); if (t < m0) return;
  const p = eio(seg(t, m0, m1));
  ctx.save(); ctx.beginPath();
  const e = 1980 - 2100 * p; ctx.moveTo(-10, 1930); for (let x = -10; x <= 1090; x += 12) ctx.lineTo(x, e + 40 * Math.sin(x / 83 + 1.3) + 18 * Math.sin(x / 29));
  ctx.lineTo(1090, 1930); ctx.closePath(); ctx.clip(); ctx.drawImage(CARD_IMG, 0, 0);
  // a soft mist edge: paper-coloured, a little transparent
  ctx.restore();
  const c0 = P('card')[0];
  if (LOGO) { const w = 460, h = w * LOGO.height / LOGO.width, a = ss(seg(t, c0, c0 + .9)); ctx.globalAlpha = a; ctx.drawImage(LOGO, 540 - w / 2, 760 - h / 2, w, h); ctx.globalAlpha = 1; }
  else { ctx.save(); ctx.font = `600 150px ${CORM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = rgba(INK, .92 * ss(seg(t, c0, c0 + .9))); ctx.fillText('Sci Lab', 540, 780); ctx.restore(); }
  // tagline, written left to right
  { const p2 = seg(t, c0 + .9, c0 + 2.1); ctx.save(); ctx.font = `italic 500 62px ${CORM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText('Planned, Not Just Made').width;
    ctx.beginPath(); ctx.rect(540 - w / 2 - 10, 900, (w + 20) * eo(p2), 120); ctx.clip(); ctx.fillStyle = rgba(INK2, .9); ctx.fillText('Planned, Not Just Made', 540, 960); ctx.restore(); }
  { ctx.save(); ctx.font = `400 64px ${AR}`; ctx.direction = 'rtl'; const w = ctx.measureText('مخطط، مو بس مصنوع').width; ctx.restore();
    handAr(ctx, 'مخطط، مو بس مصنوع', 540 + w / 2, 1080, seg(t, c0 + 2.0, c0 + 3.2), { size: 64, col: INK2 }); }
  // one vermilion brush accent under the tagline
  withSeed(97, () => drawS(ctx, mk(qcurve(470, 1170, 610, 1166, -3, 14), 9, VERM, { prof: 'brush', nb: 4, a: .9 }), seg(t, c0 + 3.0, c0 + 3.6)));
}

// ---------- frame ----------
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(DESK_IMG, 0, 0);
  const X = sheetXf(t);
  // the stack of earlier case sheets, visible once the camera pulls back
  if (X.s < 1.02) {
    [[.06, -60, 40], [-.035, 64, 20], [.025, -20, -6]].forEach(([r, dx, dy]) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(540 + dx * X.s, 960 + dy * X.s); ctx.rotate(r); ctx.scale(X.s * .97, X.s * .97); ctx.translate(-540, -SH / 2);
      ctx.shadowColor = 'rgba(60,40,20,.18)'; ctx.shadowBlur = 26; ctx.drawImage(G.page.cv, 0, 0, SW, SH); ctx.shadowBlur = 0;
    });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(540, 960 + X.dy); ctx.rotate(X.rot); ctx.scale(X.s, X.s); ctx.translate(-540, -X.cy);
  if (X.s < 1.02) { ctx.shadowColor = 'rgba(60,40,20,.22)'; ctx.shadowBlur = 30; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, SW, SH); ctx.shadowBlur = 0; }
  drawSheet(ctx, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSubs(t);
  drawCard(t);
}
window.render = render;
window.TEXTS = t => {
  const out = [];
  if (t > P('q2')[1] && t < 5.5) out.push({ id: 'q', text: 'كيس زراعة صعب؟ وخايف يتعقد؟', x0: 100, y0: 300, x1: 1000, y1: 640 });
  const c0 = P('card')[0];
  if (t > c0 + 3.2) out.push({ id: 'card', text: 'Sci Lab Planned, Not Just Made مخطط، مو بس مصنوع', x0: 100, y0: 700, x1: 980, y1: 1120 });
  return out;
};

(async () => {
  TL = await (await fetch('timeline.json')).json();
  window.DUR = TL.dur;
  const lines = await (await fetch('voice/lines.json')).json(); LINES = {}; lines.forEach(l => LINES[l.id] = l.text);
  DURS = await (await fetch('voice/out/dur.json')).json();
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  PAPER_IMG = await img('paper.jpg'); DESK_IMG = await img('desk.jpg'); CARD_IMG = await img('card.jpg');
  try { LOGO = await img('logo.png'); } catch (e) { LOGO = null; }
  await Promise.all([`400 40px ${AR}`, `700 40px ${AR}`, `400 40px ${AMIRI}`, `600 40px ${CORM}`, `italic 500 40px ${CORM}`, `500 20px ${MONO}`].map(f => document.fonts.load(f, 'كيس Sci')));
  build(); buildSubs();
  // sound and cue events for the mixer
  const p = TL.paint, EV = [];
  EV.push({ t: p.q1[0], type: 'pen', d: p.q1[1] - p.q1[0] }, { t: p.q2[0], type: 'pen', d: p.q2[1] - p.q2[0] });
  EV.push({ t: p.scan[0], type: 'dabs', d: p.scan[1] - p.scan[0] }, { t: p.ridge[0], type: 'brush', d: 2.6, pan0: -.7, pan1: .7 });
  for (const k of ['noteScan', 'notePlan', 'noteBite', 'noteDesign']) EV.push({ t: p[k][0] + .3, type: 'pen', d: 1.0 });
  ['m1', 'm2', 'm3', 'm4'].forEach((k, i) => EV.push({ t: p[k][0], type: 'tick', pan: [-.6, -.2, .2, .6][i] }));
  EV.push({ t: p.arc[0], type: 'pencil', d: 2.6 });
  EV.push({ t: p.upper[0], type: 'brush', d: 1.9, pan0: -.7, pan1: .7 }, { t: p.jaw[0], type: 'brush', d: 1.4, pan0: -.6, pan1: .6 });
  IMPL.forEach((im, i) => EV.push({ t: p.imp[0] + i * .22 * (p.imp[1] - p.imp[0]), type: 'tick', pan: [-.5, 0, .5][i] }));
  EV.push({ t: p.bite[0], type: 'brush', d: 1.2, pan0: -.8, pan1: .8, bright: 1 });
  EV.push({ t: p.flange[0], type: 'brush', d: 1.2, pan0: -.6, pan1: .6, wet: 1 }, { t: p.crowns[0], type: 'brush', d: 2.7, pan0: -.7, pan1: .7, wet: 1 });
  EV.push({ t: 27.6, type: 'whoosh', d: 3.6 }, { t: p.slide[0], type: 'slide', d: p.slide[1] - p.slide[0] }, { t: p.stamp, type: 'stamp' }, { t: p.mist[0], type: 'mist', d: 1.6 });
  window.EV = EV;
  window.READY = true;
})();
