import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../.claude/skills/anatomy/kit/iso-kit.mjs";
import { kitScript } from "../.claude/skills/anatomy/scripts/inline-kit.mjs";
import * as E from "./engine.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 620, HEIGHT = 420;

// World units are millimetres. x: toward the front teeth, y: across the mouth, z: up.
const OCC = 60; // the plane where the back teeth meet
const HINGE = [-46, 98]; // hinge axle (x, z), like the jaw joint (condyle)
const OVERBITE = 2.5, OVERJET = 2.5;
const MAX_OPEN = 32; // mm at the incisors

// Real crown sizes (mm): width along the arch, depth cheek-to-tongue, crown height.
const UPPER = [
  { kind: "incisor", w: 8.5, d: 7, h: 10.5 }, { kind: "incisor", w: 6.5, d: 6, h: 9 }, { kind: "canine", w: 7.6, d: 8, h: 10 },
  { kind: "premolar", w: 7, d: 9, h: 8.5 }, { kind: "premolar", w: 6.6, d: 9, h: 8 }, { kind: "molar", w: 10.2, d: 11, h: 7.5 }, { kind: "molar", w: 9, d: 11, h: 7 },
];
const LOWER = [
  { kind: "incisor", w: 5.3, d: 6, h: 9 }, { kind: "incisor", w: 5.9, d: 6.2, h: 9.5 }, { kind: "canine", w: 6.9, d: 7.5, h: 11 },
  { kind: "premolar", w: 7, d: 7.5, h: 8.5 }, { kind: "premolar", w: 7.2, d: 8, h: 8 }, { kind: "molar", w: 11.2, d: 10.5, h: 7.5 }, { kind: "molar", w: 10.5, d: 10, h: 7 },
];

// Simpler, explicit frame: tangent along +s, normal outward (away from the midline/inside of the arch).
function frame(front, a, s, side) {
  const curve = (u) => [front - a * u * u, u];
  let u = 0, acc = 0;
  while (acc < s) { const p = curve(u), q = curve(u + 0.02); acc += Math.hypot(q[0] - p[0], q[1] - p[1]); u += 0.02; }
  const [x, y] = curve(u);
  const tx = -2 * a * u, ty = 1, tl = Math.hypot(tx, ty);
  const t = [tx / tl, (ty / tl) * side];
  const n = [ty / tl, (-tx / tl) * side]; // points out of the arch (forward at the midline, toward the cheek at the back)
  return { c: [x, y * side], t, n };
}

const at = (F, along, out) => [F.c[0] + F.t[0] * along + F.n[0] * out, F.c[1] + F.t[1] * along + F.n[1] * out];

// One crown, built in its own frame. dir = -1 for an upper tooth (crown hangs down from the gum).
function crown(tooth, F, dir, edgeZ) {
  const { kind, w, d, h } = tooth;
  const neckZ = edgeZ - dir * h;
  const parts = [];
  const quad = (aw, ad, out = 0) => [[-aw / 2, -ad / 2 + out], [aw / 2, -ad / 2 + out], [aw / 2, ad / 2 + out], [-aw / 2, ad / 2 + out]];
  const oct = (aw, ad, out = 0, c = 0.28) => {
    const x = aw / 2, y = ad / 2, cx = aw * c, cy = ad * c;
    return [[-x + cx, -y + out], [x - cx, -y + out], [x, -y + cy + out], [x, y - cy + out], [x - cx, y + out], [-x + cx, y + out], [-x, y - cy + out], [-x, -y + cy + out]];
  };
  const place = (poly, z) => poly.map(([al, ou]) => [...at(F, al, ou), z]);
  if (kind === "incisor") {
    // A blade: thick at the neck, a thin edge. Upper incisors lean forward over the lower ones.
    const lean = dir < 0 ? 2.2 : 0.6;
    parts.push(E.loft(place(oct(w * 0.72, d), neckZ), place(oct(w, 1.6, lean - d * 0.15, 0.2), edgeZ)));
  } else if (kind === "canine") {
    const mid = edgeZ - dir * 2.2;
    parts.push(E.loft(place(oct(w * 0.75, d), neckZ), place(oct(w, d * 0.7, 0.4), mid)));
    parts.push(E.cone(place(oct(w, d * 0.7, 0.4), mid), [...at(F, 0, 0.6), edgeZ]));
  } else {
    // Back teeth: a table and cusps. Upper cusps point down, lower cusps up, offset so tips sit in the other arch's grooves.
    const cusp = 1.6;
    const table = edgeZ - dir * cusp;
    parts.push(E.loft(place(oct(w * 0.8, d * 0.82), neckZ), place(oct(w, d), table)));
    const rows = kind === "molar" ? [-w * 0.24, w * 0.24] : [0];
    const shift = dir < 0 ? w * 0.12 : -w * 0.12; // half-cusp offset front-to-back
    for (const along of rows) for (const out of [-d * 0.24, d * 0.24]) {
      const cw = kind === "molar" ? w * 0.4 : w * 0.62, cd = d * 0.42;
      const base = place(quad(cw, cd).map(([a, o]) => [a + along + shift, o + out]), table);
      parts.push(E.cone(base, [...at(F, along + shift, out + (dir < 0 ? 0.6 : -0.6)), edgeZ - dir * 0.15]));
    }
  }
  return parts.map(E.orient);
}

// A whole arch: crowns, gum blocks (one per tooth, sharing edges so the U is seamless), and the cast base.
function arch(teeth, front, a, dir, edgeFor) {
  const crowns = [], gums = [];
  for (const side of [1, -1]) {
    let s = 0;
    teeth.forEach((tooth, i) => {
      const F = frame(front, a, s + tooth.w / 2, side);
      const A = frame(front, a, s, side), B = frame(front, a, s + tooth.w, side);
      s += tooth.w;
      for (const body of crown(tooth, F, dir, edgeFor(tooth, i))) crowns.push({ body, tone: "hi", moving: dir < 0, i, side });
      const neck = edgeFor(tooth, i) - dir * (tooth.h - 1.6);
      const gz0 = neck, gz1 = neck - dir * 9;
      const inner = -tooth.d / 2 - 2.2, outer = tooth.d / 2 + 2.2;
      const ring = [at(A, 0, inner), at(B, 0, inner), at(B, 0, outer), at(A, 0, outer)];
      gums.push({ body: E.orient(E.loft(E.ringZ(ring, gz0), E.ringZ(ring.map(([x, y]) => [x - (x - front + 20) * 0.04, y * 0.97]), gz1))), tone: "mid", moving: dir < 0, bias: -8 });
    });
  }
  return { crowns, gums };
}

const UFRONT = 44, LFRONT = UFRONT - OVERJET - 1.6;
const upperEdge = (t, i) => (t.kind === "incisor" ? OCC - OVERBITE : t.kind === "canine" ? OCC - 1.4 : OCC);
const lowerEdge = (t, i) => (t.kind === "incisor" ? OCC : t.kind === "canine" ? OCC + 0.6 : OCC);
const U = arch(UPPER, UFRONT, 0.046, -1, upperEdge);
const L = arch(LOWER, LFRONT, 0.052, 1, lowerEdge);

const box = (x0, x1, y0, y1, z0, z1, r = 1.5) => E.orient(E.loft(E.ringZ(E.rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, r, 2), z0), E.ringZ(E.rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, r, 2), z1)));
const rodZ = (x, y, r, z0, z1, n = 12) => E.orient(E.loft(E.ringZ(E.circle(x, y, r, n), z0), E.ringZ(E.circle(x, y, r, n), z1)));
const rodY = (x, z, r, y0, y1, n = 14) => E.orient(E.loft(E.ringY(E.circle(x, z, r, n), y0), E.ringY(E.circle(x, z, r, n), y1)));

const [HX, HZ] = HINGE;
const lowerGumBottom = OCC - 7.5 - 7.4; // matches the gum blocks above
const upperGumTop = OCC + 7.5 + 7.4;
const PIN_X = 72;

const parts = [
  // Lower member: pedestal, mounting plate, plaster cast.
  { body: rodZ(25, 0, 7, 0, 20, 16), tone: "mid", bias: -300 },
  { body: box(12, 38, -12, 12, 20, 24, 3), tone: "mid", bias: -290 },
  { body: box(-6, 56, -38, 38, 24, 28, 4), tone: "mid", bias: -250 },
  { body: box(-3, 53, -35, 35, 28, lowerGumBottom + 0.5, 6), tone: "lo", bias: -200 },
  // Rear posts and condyle housings (the jaw joint).
  ...[1, -1].flatMap((side) => [
    { body: box(HX - 6, HX + 6, side * 42 - 4, side * 42 + 4, 0, HZ - 8, 1.5), tone: "mid", bias: 90 },
    { body: box(HX - 9, HX + 9, side * 42 - 5, side * 42 + 5, HZ - 8, HZ - 1, 2), tone: "mid", bias: 92 },
  ]),
  // Incisal table on the base: the pin rests here when the teeth are together.
  { body: box(PIN_X - 9, PIN_X + 9, -9, 9, 0, 5, 1.5), tone: "mid" },
  // Upper member: axle (rides in the housings), beam to the front, mounting plate, plaster cast.
  { body: rodY(HX, HZ, 4.2, -48, 48), tone: "mid", moving: true },
  { body: box(HX - 4, PIN_X + 7, -6, 6, HZ - 4, HZ + 5, 2), tone: "mid", moving: true, bias: 70 },
  { body: box(-6, 56, -38, 38, HZ - 8, HZ - 4, 4), tone: "mid", moving: true, bias: 60 },
  { body: box(-3, 53, -35, 35, upperGumTop - 0.5, HZ - 8, 6), tone: "lo", moving: true, bias: 50 },
  { body: box(PIN_X - 5, PIN_X + 5, -5, 5, HZ - 6, HZ + 8, 1.5), tone: "mid", moving: true, bias: 75 },
  // Incisal pin: it holds the bite height; lit, because its gap to the table is the opening.
  { body: rodZ(PIN_X, 0, 1.6, 5, HZ + 14, 10), tone: "hi", moving: true, lit: true, bias: 80 },
  ...L.gums, ...U.gums, ...L.crowns, ...U.crowns,
];

const allPoints = parts.flatMap((p) => p.body.verts);
const P = k.fitProjection([...k.boxCorners({ x: -64, y: -54, w: 150, d: 108, r: 8 }, -14, 0), ...allPoints, [PIN_X, 0, HZ + 14 + 40]], WIDTH, HEIGHT, { pad: 26, azimuth: 64, elevation: 22 });

// Opening at the incisors for a hinge angle, from the same hinge the drawing uses.
const incisalTip = [UFRONT + 1.4, 0, OCC - OVERBITE];
const gapAt = (a) => E.hinge(incisalTip, HX, HZ, a)[2] - OCC; // negative while the upper incisors overlap the lower
const angleFor = (mm) => { let lo = 0, hi = 0.6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (gapAt(m) + OVERBITE < mm ? (lo = m) : (hi = m)); } return lo; };
const MAX_A = angleFor(MAX_OPEN);
// self-check: closed is overbite, and the solver hits its target
console.assert(Math.abs(gapAt(0) + OVERBITE) < 1e-9 && Math.abs(gapAt(angleFor(20)) + OVERBITE - 20) < 0.01, "opening model");

const PLATE = { x: -64, y: -54, w: 150, d: 108, r: 8 };
function base() {
  const S = (paths, style) => k.solidSvg(paths, style);
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -14, 14, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 16).sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P))) {
    out.push(S(k.cylinder(x, y, 6, -14, 4, P, 24), { tone: "lo" }));
  }
  out.push(S(k.slabOf(PLATE, -10, 10, P, 8, 1.4), { tone: "mid" }));
  out.push(k.lineSvg(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(k.lineSvg(screws.map(([x, y]) => k.ring(x, y, 2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(k.dotsSvg(screws.map(([x, y]) => k.iso([x, y, 0], P)), { size: 0.5 }));
  // Millimetre ruler beside the incisal table.
  const strip = { x: PIN_X - 22, y: 18, w: 34, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 2, strip.x + strip.w - 2, 2, 5, strip.y + 0.6, 0.6, [1.6, 3], P);
  out.push(k.lineSvg(ticks.minor, { tone: "lo" }), k.lineSvg(ticks.major, { tone: "mid" }));
  return out.join("");
}

const textFor = (a) => {
  const g = gapAt(a);
  return g <= -OVERBITE + 0.05 ? `مطبق · تراكب ${OVERBITE} مم · بروز ${OVERJET} مم` : g < 0 ? `يلامس · تراكب ${(-g).toFixed(1)} مم` : `فتحة القواطع ${(g + OVERBITE).toFixed(0)} مم`;
};

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "مفصل أسنان يحمل قالب الفك العلوي فوق قالب الفك السفلي. الفك العلوي يدور على محور خلفي مثل مفصل الفك، فينفتح من الأمام ثم يعود فتنطبق الأسنان: الحدبات العلوية في أخاديد الأسنان السفلية، والقواطع العلوية أمام السفلية وفوقها.",
  body: [base(), `<g data-part="scene">${E.sceneSvg(parts, P, HINGE, MAX_A * 0.45)}</g>`],
});

const engineSrc = readFileSync(join(HERE, "engine.mjs"), "utf8").replace(/^import .*$/m, "").replace(/^export /gm, "");
const live = `
${engineSrc}
const P = ${JSON.stringify(P)}, H = ${JSON.stringify(HINGE)};
const PARTS = ${JSON.stringify(parts)};
const OVERBITE = ${OVERBITE}, OVERJET = ${OVERJET}, MAX_A = ${MAX_A};
const TIP = ${JSON.stringify(incisalTip)}, OCC = ${OCC};
const gapAt = (a) => hinge(TIP, H[0], H[1], a)[2] - OCC;
const textFor = ${textFor.toString()};
const stage = document.querySelector(".iso-stage");
const scene = stage.querySelector('[data-part="scene"]');
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let a = ${MAX_A * 0.45}, target = a, clock = 0, touring = !still.matches, frame = 0, last = 0, visible = false, idle = 0, drawn = -1;
// Chewing tour: open, close, hold the bite so the fit can be seen.
const tourAt = (t) => { const c = t % 4.2; return c < 1.4 ? MAX_A * Math.sin((c / 1.4) * Math.PI / 2) : c < 2.4 ? MAX_A * Math.cos(((c - 1.4) / 1.0) * Math.PI / 2) : 0; };
function draw() {
  if (Math.abs(a - drawn) > 1e-5) { scene.innerHTML = sceneSvg(PARTS, P, H, a); drawn = a; }
  const text = textFor(a);
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(Math.round(Math.max(0, gapAt(a) + OVERBITE))));
  stage.setAttribute("aria-valuetext", text);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) { clock += dt; target = tourAt(clock); }
  a = still.matches ? target : a + (target - a) * (1 - Math.exp(-dt / 0.12));
  if (Math.abs(target - a) < 1e-5) a = target;
  draw();
  frame = visible && (touring || a !== target) ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (next) => { touring = false; target = Math.min(MAX_A, Math.max(0, next)); clearTimeout(idle); idle = setTimeout(() => { touring = !still.matches; clock = 0; run(); }, 4000); run(); };
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("pointermove", (event) => { const b = stage.getBoundingClientRect(); steer(MAX_A * (1 - Math.min(1, Math.max(0, ((event.clientY - b.top) / b.height - 0.2) / 0.6)))); });
stage.addEventListener("keydown", (event) => {
  const stepA = MAX_A / 16;
  const to = { ArrowUp: target + stepA, ArrowRight: target + stepA, ArrowDown: target - stepA, ArrowLeft: target - stepA, Home: 0, End: MAX_A }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  steer(to);
});
draw();
`;

const body = k.plateHtml({
  fig: "شكل 1",
  title: "إطباق الأسنان",
  hint: "مرّر المؤشر للأعلى والأسفل لفتح الفك",
  readout: textFor(MAX_A * 0.45),
  keys: [
    { mark: "raised", label: "الأسنان العلوية والسفلية بأحجامها الحقيقية" },
    { mark: "lit", label: "الدبوس الأمامي: المسافة بينه وبين القاعدة هي فتحة الفم" },
  ],
  caption: `الفك العلوي يدور على المفصل الخلفي مثل مفصل الفك. عند الإطباق تدخل حدبات الأضراس في أخاديد الأضراس المقابلة، ويكون القوس العلوي أعرض قليلاً من السفلي فتغطي حدباته الخارجية الأسنان السفلية من الخارج. القواطع العلوية تغطي السفلية رأسياً ${OVERBITE} مم (التراكب) وتتقدم عليها أفقياً ${OVERJET} مم (البروز).`,
  body: `<div class="iso-stage" dir="ltr" tabindex="0" role="slider" aria-label="فتح وإغلاق الفك: الأسهم تفتح وتغلق" aria-valuemin="0" aria-valuemax="${MAX_OPEN}" aria-valuenow="0">${svg}</div>`,
});

const html = k.pageHtml({ title: "إطباق الأسنان", theme, body, script: kitScript() + live }).replace('<html lang="en">', '<html lang="ar" dir="rtl">');
const out = theme === "light" ? "occlusion-light.html" : "index.html";
writeFileSync(join(HERE, out), html);
console.log("wrote", out);
