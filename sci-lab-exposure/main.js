// Sci Lab — «ما تواجه الكيس الصعب وحدك». Double Exposure, 1080×1920, Canvas 2D, every frame a pure function of t.
// A doctor's profile holds the hard case → a technician's profile is superimposed, holding the lab's work →
// a tooth develops on a shutter click, holding the finished case → inside and outside register into one photograph.
const W = 1080, H = 1920, cv = document.getElementById('c'), ctx = cv.getContext('2d');
let TL, LINES, DURS, IMG = {}, LOGO;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ss = x => x * x * (3 - 2 * x);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eo = x => 1 - Math.pow(1 - x, 3);
const eo5 = x => 1 - Math.pow(1 - x, 5);                 // alignments: the last pixels take the longest
const lerp = (a, b, k) => a + (b - a) * k;
const AMIRI = 'Amiri', CORM = '"Cormorant Garamond"', RUQ = '"Aref Ruqaa"';
const LAMP = [255, 161, 82], CORE = [255, 219, 158], TITLE = 'rgb(245,230,204)', INK = 'rgb(30,27,24)';
function mk(w = W, h = H) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- silhouettes (canonical units, drawn as closed Catmull-Rom curves) ----------
// a head-and-shoulders profile facing right
const PROFILE = [[-40, 1420], [-40, 1080], [40, 975], [140, 900], [165, 810], [138, 640], [160, 430], [250, 255], [410, 160], [580, 172],
  [682, 258], [722, 378], [728, 448], [706, 492], [742, 566], [792, 632], [764, 660], [738, 672], [750, 704], [734, 726], [745, 752],
  [720, 790], [737, 838], [702, 880], [605, 902], [592, 962], [624, 1040], [762, 1108], [880, 1190], [930, 1420]];
// the technician: the same grammar, a different head (short hair line at the back, loupes on the brow)
const TECH = [[-40, 1420], [-40, 1070], [50, 968], [150, 905], [176, 818], [150, 660], [168, 450], [262, 268], [420, 168], [590, 176],
  [690, 262], [726, 380], [730, 450], [712, 494], [746, 566], [790, 628], [762, 656], [736, 668], [748, 700], [732, 722], [742, 748],
  [718, 784], [734, 830], [700, 872], [608, 896], [596, 960], [630, 1036], [770, 1100], [890, 1182], [940, 1420]];
const LOUPE = [[702, 470], [758, 464], [772, 482], [760, 500], [702, 502]];
// a molar: two cusps, the cervical waist, two roots
const MOLAR = [[80, 300], [70, 180], [130, 90], [230, 58], [312, 96], [380, 132], [450, 96], [532, 58], [632, 90], [692, 180], [682, 300],
  [660, 420], [622, 522], [634, 644], [652, 800], [640, 952], [602, 1100], [560, 1152], [518, 1100], [488, 952], [452, 800], [380, 716],
  [310, 800], [272, 952], [242, 1100], [200, 1152], [158, 1100], [120, 952], [108, 800], [126, 644], [138, 522], [100, 420]];

function crPath(pts, tf) {                               // closed Catmull-Rom → Path2D, pts transformed by tf
  const P = pts.map(tf), n = P.length, p = new Path2D();
  p.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  p.closePath(); return p;
}
// the body deforms along its own axis: the head turns on the neck, the shoulders breathe
function headWarp(nod, breath) {
  const px = 400, py = 905, c = Math.cos(nod), s = Math.sin(nod);
  return ([x, y]) => {
    const w = ss(clamp((1010 - y) / 190));               // 1 above the jaw, 0 at the shoulders
    const dx = x - px, dy = y - py, rx = px + dx * c - dy * s, ry = py + dx * s + dy * c;
    const by = y > 900 ? (y - 900) * breath : 0;
    return [lerp(x, rx, w), lerp(y, ry, w) + by];
  };
}

// ---------- camera: world = screen at s = 1; the fill sits deeper than the outline ----------
function camXf(c, depth = 1) { return [c.s, 0, 0, c.s, (-540 - c.x * depth) * c.s + 540, (-960 - c.y * depth) * c.s + 960]; }
const apply = (g, m) => g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (x, y, s = 1, r = 0) => [s * Math.cos(r), s * Math.sin(r), -s * Math.sin(r), s * Math.cos(r), x, y];

// ---------- the first exposure: a quiet high-key sky with mist ----------
let SKY, GRAIN = [], VIG;
function buildSky() {
  SKY = mk(1500, 2400); const g = SKY.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 2400);
  gr.addColorStop(0, '#d4d4d1'); gr.addColorStop(.35, '#ecebe7'); gr.addColorStop(.62, '#f3f2ee'); gr.addColorStop(1, '#d2d1cd');
  g.fillStyle = gr; g.fillRect(0, 0, 1500, 2400);
  const r = rng(11);
  for (let i = 0; i < 70; i++) {                         // soft cloud banks, darker and lighter
    const x = r() * 1500, y = 200 + r() * 1300, rx = 160 + r() * 420, dark = r() < .55;
    g.save(); g.translate(x, y); g.scale(1, .32 + r() * .2);
    const c = g.createRadialGradient(0, 0, 0, 0, 0, rx); const a = .05 + r() * .07;
    c.addColorStop(0, dark ? `rgba(120,120,118,${a})` : `rgba(255,255,252,${a * 1.3})`); c.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
  }
  for (let k = 0; k < 3; k++) { const c = mk(540, 960), q = c.getContext('2d'), d = q.createImageData(540, 960), r2 = rng(100 + k);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r2() + r2() + r2() - 1.5) * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    q.putImageData(d, 0, 0); GRAIN.push(c); }
  VIG = mk(); const v = VIG.getContext('2d'), vg = v.createRadialGradient(540, 900, 380, 540, 960, 1250);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,9,8,.55)'); v.fillStyle = vg; v.fillRect(0, 0, W, H);
}
function drawSky(g, c, exposure) {
  apply(g, camXf(c, .25)); g.drawImage(SKY, -210, -240);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (exposure < 1) { g.fillStyle = `rgba(6,6,7,${1 - exposure})`; g.fillRect(0, 0, W, H); }
}

// ---------- photographs, padded so a fill never runs out ----------
function pad(im, top, bot, side) {
  const c = mk(im.width + 2 * side, im.height + top + bot), g = c.getContext('2d');
  const e = 10;                                          // edge rows (skip the screenshot's last dark lines)
  g.drawImage(im, 0, e, im.width, 2, side, 0, im.width, top + e + 1);                   // edge rows stretched,
  g.drawImage(im, 0, im.height - e - 2, im.width, 2, side, top + im.height - e - 1, im.width, bot + e + 1);
  // …then settled into the edge's mean tone, so no streaks run away from the photograph
  const mean = y => { const q = mk(1, 1).getContext('2d'); q.drawImage(im, 0, y, im.width, 2, 0, 0, 1, 1); const d = q.getImageData(0, 0, 1, 1).data; return `${d[0]},${d[1]},${d[2]}`; };
  const mt = mean(e), mb = mean(im.height - e - 2);
  let gr = g.createLinearGradient(0, top - 160, 0, top); gr.addColorStop(0, `rgba(${mt},1)`); gr.addColorStop(1, `rgba(${mt},0)`);
  g.fillStyle = gr; g.fillRect(side, 0, im.width, top + 2);
  g.drawImage(im, 0, e, im.width, im.height - 2 * e, side, top + e, im.width, im.height - 2 * e);
  gr = g.createLinearGradient(0, top + im.height - 60, 0, top + im.height + 60); gr.addColorStop(0, `rgba(${mb},0)`); gr.addColorStop(1, `rgba(${mb},1)`);
  g.fillStyle = gr; g.fillRect(side, top + im.height - 60, im.width, bot + 60);
  g.drawImage(c, side, 0, 2, c.height, 0, 0, side + 1, c.height);
  g.drawImage(c, side + im.width - 2, 0, 2, c.height, side + im.width - 1, 0, side + 1, c.height);
  c.ox = side; c.oy = top; c.pw = im.width; c.ph = im.height; return c;
}
// draw photo P centred (in its own pixel coords) at world (x, y), scale s, through matrix m
function drawPhoto(g, P, m, x, y, s, a = 1) {
  apply(g, mul(m, at(x, y, s))); g.globalAlpha = a;
  g.drawImage(P, -P.ox - P.pw / 2, -P.oy - P.ph / 2); g.globalAlpha = 1;
}
// warm lamps: a glow and a small hot core, swelling as they light
function lamp(g, m, x, y, k, r = 120) {
  if (k <= 0) return; const sw = 1 + .25 * Math.sin(Math.PI * clamp(k * 1.6)) ;
  apply(g, m); g.globalCompositeOperation = 'lighter';
  const R = r * sw, gr = g.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, `rgba(${CORE},${.95 * k})`); gr.addColorStop(.08, `rgba(${LAMP},${.75 * k})`);
  gr.addColorStop(.35, `rgba(${LAMP},${.22 * k})`); gr.addColorStop(1, `rgba(${LAMP},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  g.globalCompositeOperation = 'source-over';
}
const lampK = (t, t0) => t < t0 ? 0 : ss(seg(t, t0, t0 + .7)) * (1 - .06 * Math.sin((t - t0) * 2.3));

// ---------- a window: silhouette × photograph, with inner rim and outer halo ----------
const M = mk(), MH = mk(540, 960), RIM = mk(), LAY = [mk(), mk()], HALO = mk(540, 960);
function windowLayer(out, w, t) {
  // w: { paths:[Path2D], m: outline matrix, fill(g), dark, develop }
  const mg = M.getContext('2d'); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, W, H);
  apply(mg, w.m); mg.fillStyle = '#000'; for (const p of w.paths) mg.fill(p);
  const h = MH.getContext('2d'); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, 540, 960);
  h.filter = 'blur(13px)'; h.drawImage(M, 0, 0, 540, 960); h.filter = 'none';
  const g = out.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.fillStyle = '#171615'; g.fillRect(0, 0, W, H);                  // the dark first exposure of the shape
  g.save(); w.fill(g); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(M, 0, 0);
  // inner rim: mask × (1 − blurred mask)
  const r = RIM.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-over';
  r.clearRect(0, 0, W, H); r.fillStyle = '#000'; r.fillRect(0, 0, W, H);
  r.globalCompositeOperation = 'destination-out'; r.drawImage(MH, 0, 0, W, H); r.globalCompositeOperation = 'source-over';
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .62; g.drawImage(RIM, 0, 0); g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return MH;
}

// ---------- the film ----------
const T = () => TL;
// placements (world units)
const PRO = { x: 70, y: 600, s: 1 };                    // profiles: head top ≈ y 760, shoulders leave the frame
const TOO = { x: 103, y: 540, s: 1.15 };                // the molar: centred, crown ≈ y 600–1140
const proXf = (nod, br, P) => { const wf = headWarp(nod, br); return ([x, y]) => { const [a, b] = wf([x, y]); return [P.x + a * P.s, P.y + b * P.s]; }; };
const tooXf = (r, dy) => ([x, y]) => { const cx = 380, cy = 600, c = Math.cos(r), s = Math.sin(r), dx = x - cx, dy2 = y - cy;
  return [TOO.x + (cx + dx * c - dy2 * s) * TOO.s, TOO.y + dy + (cy + dx * s + dy2 * c) * TOO.s]; };

// fills, in fill-world coordinates
const CASE = { x: -190, y: 1500, s: 2.05, lamp: [500, 1120] };   // the margin mark lands near the middle of the head
const WORK = { x: 430, y: 1080, s: 1.75, lamps: [[230, 1150], [420, 930], [640, 1010]] };
const FIN = { x: 540, y: 820, s: 1.62, lamps: [[452, 780], [640, 790], [318, 850]] };
const REG = { x: 540, y: 905, s: 1.5 };                // the finished case as one photograph, full width

function camAt(t) {
  const L = T().lamps.case[0], push = T().push;
  // S1 pull-out from inside the fill (centred on the lamp) to the whole profile
  const k = eio(seg(t, .5, 4.4)), s0 = 3.4;
  const cx0 = (CASE.lamp[0] - 540) / .72, cy0 = (CASE.lamp[1] - 960) / .72;
  let c = { s: lerp(s0, 1, k), x: lerp(cx0, 0, k), y: lerp(cy0, 0, k) };
  // S2–S3 a slow track to the right
  const tr = seg(t, 4.0, 14);
  c.x += lerp(-25, 30, ss(tr)); c.y += lerp(0, -12, ss(tr));
  // S4 push through the technician's window
  const p = eio(seg(t, push[0], push[1]));
  if (p > 0) { const tx = (WORK.lamps[1][0] - 540) / .72, ty = (WORK.lamps[1][1] - 960) / .72; c = { s: lerp(c.s, 3.6, p), x: lerp(c.x, tx, p), y: lerp(c.y, ty, p) }; }
  return c;
}
function fillDrift(t) { return [t * 2.4, -t * .9]; }   // the inner photograph keeps drifting, slower than everything

function profileWindow(t, which) {
  const c = camAt(t), mO = camXf(c, 1), dr = fillDrift(t), mF = mul(camXf(c, .72), at(dr[0], dr[1]));
  const br = .006 * Math.sin(t * 2 * Math.PI / 4.4);
  if (which === 'doc') {
    const nod = (2 + 4 * ss(seg(t, 1.5, 9))) * Math.PI / 180 + .006 * Math.sin(t * 1.3);
    const xf = proXf(nod, br, PRO);
    return { paths: [crPath(PROFILE, xf)], m: mO, fill: g => {
      const ex = ss(seg(t, .3, 2.6));                    // the case is dark until the lamp has found it
      drawPhoto(g, IMG.case, mul(mF, at(0, 0, 1, nod * .5)), CASE.x, CASE.y, CASE.s, .1 + .9 * ex);
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(12,12,14,.42)'; g.fillRect(0, 0, W, H);   // the worry: printed dark
      lamp(g, mF, CASE.lamp[0], CASE.lamp[1], lampK(t, T().lamps.case[0]), 150);
    } };
  }
  const nod = (1.5 - 4.5 * ss(seg(t, 8.4, 13))) * Math.PI / 180 + .006 * Math.sin(t * 1.1 + 1);
  const xf = proXf(nod, br, PRO);
  const lo = LOUPE.map(p => p);                          // loupes ride on the head
  return { paths: [crPath(TECH, xf)], m: mO, fill: g => {
    drawPhoto(g, IMG.work, mul(mF, at(0, 0, 1, nod * .5)), WORK.x, WORK.y, WORK.s);
    T().lamps.work.forEach((t0, i) => lamp(g, mF, WORK.lamps[i][0], WORK.lamps[i][1], lampK(t, t0), 130));
  } };
}
function toothWindow(t, reg) {
  const c = { s: 1 + .05 * ss(seg(t, 16.5, 20.5)), x: 0, y: -10 * ss(seg(t, 16.5, 20.5)) };
  const fl = 1 - reg;                                     // the tooth floats until it registers
  const r = fl * .012 * Math.sin(t * 2 * Math.PI / 5.2), dy = fl * 7 * Math.sin(t * 2 * Math.PI / 4.1 + .7);
  const mO = camXf(c, 1), dr = fillDrift(t - 16), mF = mul(camXf(c, .72), at(dr[0] * .6, dr[1] * .6));
  const xf = tooXf(r, dy), dev = T().develop;
  return { paths: [crPath(MOLAR, xf)], m: mO, fill: g => {
    // the inner photograph slides from the layer's coordinates into screen coordinates (register)
    const k = eo5(reg), fm = k > 0 ? null : mF;
    const P = k > 0 ? { x: lerp(FIN.x, REG.x, k), y: lerp(FIN.y, REG.y, k), s: lerp(FIN.s, REG.s, k) } : FIN;
    const m = k > 0 ? (() => { const a = mF, b = [1, 0, 0, 1, 0, 0]; return a.map((v, i) => lerp(v, b[i], k)); })() : fm;
    drawPhoto(g, IMG.final, m, P.x, P.y, P.s);
    // develop: the print rises from the bottom on the click
    const d = seg(t, dev[0], dev[1]);
    if (d < 1) { g.setTransform(1, 0, 0, 1, 0, 0); const e = lerp(1950, 380, eo(d)), gr = g.createLinearGradient(0, e - 260, 0, e + 40);
      gr.addColorStop(0, 'rgba(23,22,21,1)'); gr.addColorStop(1, 'rgba(23,22,21,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    T().lamps.final.forEach((t0, i) => lamp(g, m, P.x + (FIN.lamps[i][0] - FIN.x) * P.s / FIN.s, P.y + (FIN.lamps[i][1] - FIN.y) * P.s / FIN.s, lampK(t, t0) * (1 - k), 95));
  } };
}

// scene canvases
const SA = mk(), SB = mk(), OV = mk();
function sceneProfiles(t, out) {
  const g = out.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const c = camAt(t), ex = ss(seg(t, 1.2, 4.6));
  drawSky(g, c, .08 + .92 * ex);
  const sp = T().super, k = ss(seg(t, sp[0], sp[1]));
  const ws = [];
  if (k < 1) ws.push(['doc', 1 - k]); if (k > 0) ws.push(['tech', k]);
  // halos first, then the windows: the first whole, the second screened over it (never a morph)
  ws.forEach(([w, a], i) => { const mh = windowLayer(LAY[i], profileWindow(t, w), t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .28 * a * (.3 + .7 * ex); g.drawImage(mh, 0, 0, W, H); g.globalAlpha = 1; });
  const o = OV.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H);
  ws.forEach(([w, a], i) => { o.globalCompositeOperation = i ? 'screen' : 'source-over'; o.globalAlpha = a; o.drawImage(LAY[i], 0, 0); });
  o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
  g.drawImage(OV, 0, 0);
}
function sceneTooth(t, out, reg) {
  const g = out.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const k = eo5(reg);
  drawSky(g, { s: 1, x: 0, y: 0 }, 1);
  // outside, the same photograph keyed light (it will become the inside)
  if (k > 0) {
    g.globalAlpha = k; drawPhoto(g, IMG.finalOut, [1, 0, 0, 1, 0, 0], REG.x, REG.y, REG.s); g.globalAlpha = 1;
  }
  const w = toothWindow(t, reg), mh = windowLayer(LAY[0], w, t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .3 * (1 - k); g.drawImage(mh, 0, 0, W, H);
  // the outline loosens to a veil: the masked window and the whole photograph meet
  g.globalAlpha = 1; g.drawImage(LAY[0], 0, 0);
  if (k > 0) { g.globalAlpha = k * k; drawPhoto(g, IMG.finalReg, [1, 0, 0, 1, 0, 0], REG.x, REG.y, REG.s); g.globalAlpha = 1;
    // a thin warm line where the outline was
    apply(g, w.m); g.lineWidth = 2.2; g.strokeStyle = `rgba(${LAMP},${.55 * Math.sin(Math.PI * clamp(k * 1.15)) + .12 * k})`;
    g.stroke(w.paths[0]); g.setTransform(1, 0, 0, 1, 0, 0);
    // the finished case keeps its lamps
    T().lamps.final.forEach((t0, i) => lamp(g, [1, 0, 0, 1, 0, 0], REG.x + (FIN.lamps[i][0] - FIN.x) * REG.s / FIN.s,
      REG.y + (FIN.lamps[i][1] - FIN.y) * REG.s / FIN.s, lampK(t, t0) * k * .8, 90));
  }
}

// ---------- type ----------
let SUBS = [];
function buildSubs() {
  const ids = T().sub; SUBS = ids.map((id, j) => {
    const t0 = T().vo[id] - .1, end = T().vo[id] + DURS[id], nxt = j + 1 < ids.length ? T().vo[ids[j + 1]] - .25 : 1e9;
    return { id, t0, t1: Math.min(nxt, Math.max(t0 + 1.8, end + .6) + .4), text: LINES[id] };
  });
}
function drawSubs(t) {
  for (const s of SUBS) {
    if (t < s.t0 || t > s.t1) continue;
    const a = ss(seg(t, s.t0, s.t0 + .3)) * (1 - ss(seg(t, s.t1 - .35, s.t1)));
    const light = s.id === 'L1';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 54px ${AMIRI}`;
    ctx.shadowColor = light ? 'rgba(0,0,0,.75)' : 'rgba(250,248,242,.85)'; ctx.shadowBlur = 16;
    ctx.fillStyle = light ? TITLE : INK; ctx.fillText(s.text, 540, 330); ctx.shadowBlur = 0; ctx.fillText(s.text, 540, 330);
    ctx.restore();
  }
}
function drawTitle(t) {
  const [t0, t1] = T().title; if (t < t0) return;
  const d = seg(t, t0, t1), blur = 14 * (1 - eo(d)), a = ss(d);
  // the lower frame sinks to black so the print can develop there
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const gr = ctx.createLinearGradient(0, 1150, 0, 1400); gr.addColorStop(0, 'rgba(8,8,8,0)'); gr.addColorStop(1, `rgba(8,8,8,${.92 * ss(seg(t, t0 - .6, t0 + .8))})`);
  ctx.fillStyle = gr; ctx.fillRect(0, 1150, W, 770);
  ctx.save(); ctx.globalAlpha = a; ctx.filter = blur > .3 ? `blur(${blur.toFixed(2)}px)` : 'none';
  if (LOGO) { ctx.save(); ctx.beginPath(); ctx.arc(540, 1440, 98, 0, 7); ctx.clip(); ctx.drawImage(LOGO, 540 - 105, 1335, 210, 210); ctx.restore(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = TITLE;
  ctx.font = `600 104px ${CORM}`; ctx.fillText('Sci Lab', 540, 1660);
  ctx.font = `italic 500 46px ${CORM}`; ctx.fillText('Planned, Not Just Made', 540, 1728);
  ctx.direction = 'rtl'; ctx.font = `400 50px ${RUQ}`; ctx.fillText('مخطط، مو بس مصنوع', 540, 1808);
  ctx.restore();
}

// ---------- frame ----------
function render(t) {
  const tl = T(), dis = tl.dissolve, reg = eio(seg(t, tl.register[0], tl.register[1]));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (t < dis[0]) { sceneProfiles(t, SA); ctx.drawImage(SA, 0, 0); }
  else if (t >= dis[1]) { sceneTooth(t, SA, reg); ctx.drawImage(SA, 0, 0); }
  else {                                                   // screen-blend dissolve through the window
    const k = ss(seg(t, dis[0], dis[1]));
    sceneProfiles(t, SA); sceneTooth(t, SB, 0);
    ctx.globalAlpha = 1 - k; ctx.drawImage(SA, 0, 0);
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = k; ctx.drawImage(SB, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k * k; ctx.drawImage(SB, 0, 0); ctx.globalAlpha = 1;
  }
  drawTitle(t);
  // post: vignette, grain, the end
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(VIG, 0, 0);
  const f = Math.floor(t * 30); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .09;
  ctx.drawImage(GRAIN[f % 3], (f * 37) % 50 - 50, (f * 53) % 70 - 70, W + 100, H + 140);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  drawSubs(t);
  const o = ss(seg(t, tl.out[0], tl.out[1])); if (o > 0) { ctx.fillStyle = `rgba(0,0,0,${o})`; ctx.fillRect(0, 0, W, H); }
}
window.render = render;
window.TEXTS = t => {
  const out = [];
  if (t > T().title[1] && t < T().out[0]) out.push({ id: 'title', text: 'Sci Lab Planned, Not Just Made مخطط، مو بس مصنوع', x0: 120, y0: 1560, x1: 960, y1: 1840 });
  return out;
};

(async () => {
  TL = await (await fetch('timeline.json')).json(); window.DUR = TL.dur;
  const lines = await (await fetch('voice/lines.json')).json(); LINES = {}; lines.forEach(l => LINES[l.id] = l.text);
  DURS = await (await fetch('voice/out/dur.json')).json();
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [cs, wk, fn, fo, fr] = await Promise.all(['photos/case.jpg', 'photos/work.jpg', 'photos/final.jpg', 'photos/final_out.png', 'photos/final_reg.png'].map(img));
  IMG.case = pad(cs, 900, 1400, 900); IMG.work = pad(wk, 700, 900, 700); IMG.final = pad(fn, 300, 1200, 500);
  // keyed versions for the outside: feathered top, black continued below (pad 200 at the top, as in photos.py)
  for (const [k, im] of [['finalOut', fo], ['finalReg', fr]]) { im.ox = 0; im.oy = 200; im.pw = fn.width; im.ph = fn.height; IMG[k] = im; }
  try { LOGO = await img('photos/logo.png'); } catch (e) { LOGO = null; }
  await Promise.all([`700 54px ${AMIRI}`, `600 104px ${CORM}`, `italic 500 46px ${CORM}`, `400 50px ${RUQ}`].map(f => document.fonts.load(f, 'كيس Sci')));
  buildSky(); buildSubs();
  const EV = [];
  EV.push({ t: TL.lamps.case[0], type: 'lamp', pan: 0 });
  TL.lamps.work.forEach((t, i) => EV.push({ t, type: 'lamp', pan: [-.5, 0, .5][i] }));
  TL.lamps.final.forEach((t, i) => EV.push({ t, type: 'glint', pan: [-.3, .3, -.6][i] }));
  EV.push({ t: TL.super[0], type: 'super', d: TL.super[1] - TL.super[0] });
  EV.push({ t: TL.push[0], type: 'push', d: TL.push[1] - TL.push[0] });
  EV.push({ t: TL.develop[0], type: 'shutter' }, { t: TL.register[1] - .25, type: 'shutter' });
  EV.push({ t: TL.title[0], type: 'develop', d: TL.title[1] - TL.title[0] });
  window.EV = EV; window.READY = true;
})();
