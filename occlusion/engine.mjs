// Tiny convex-solid renderer in the kit's look, for parts that rotate (the kit's prisms only stand on the floor).
// Needs the kit's `iso` and `cameraOf` in scope: imported in Node, global when inlined into the page.
import { iso, cameraOf } from "../.claude/skills/anatomy/kit/iso-kit.mjs";

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// A convex body lofted between two rings of 3D points (same count).
export function loft(a, b) {
  const n = a.length;
  const faces = [[...Array(n).keys()], [...Array(n).keys()].map((i) => n + i)];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); }
  return { verts: [...a, ...b], faces };
}

// A pyramid: a ring of points and an apex.
export function cone(ring, apex) {
  const n = ring.length;
  const faces = [[...Array(n).keys()]];
  for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n]);
  return { verts: [...ring, apex], faces };
}

export const ringZ = (poly, z) => poly.map(([x, y]) => [x, y, z]);
export const ringY = (poly, y) => poly.map(([x, z]) => [x, y, z]);
export const rrect = (cx, cy, w, d, r, steps = 3) => {
  const out = [];
  const corners = [[cx + w / 2 - r, cy + d / 2 - r, 0], [cx - w / 2 + r, cy + d / 2 - r, 90], [cx - w / 2 + r, cy - d / 2 + r, 180], [cx + w / 2 - r, cy - d / 2 + r, 270]];
  for (const [x, y, a0] of corners) for (let i = 0; i <= steps; i++) { const a = ((a0 + (90 * i) / steps) * Math.PI) / 180; out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
};
export const circle = (cx, cy, r, n = 12) => [...Array(n).keys()].map((i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]);

// Make every face wind outward: flip any whose normal points toward the body's centre.
export function orient(body) {
  const c = body.verts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / body.verts.length);
  body.faces = body.faces.map((f) => {
    const [p0, p1, p2] = f.map((i) => body.verts[i]);
    return dot(cross(sub(p1, p0), sub(p2, p0)), sub(p0, c)) < 0 ? [...f].reverse() : f;
  });
  return body;
}

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length > 1 && turn(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length > 1 && turn(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

const f2 = (v) => Math.round(v * 100) / 100;
const polyPath = (pts) => "M" + pts.map(([x, y]) => f2(x) + " " + f2(y)).join("L") + "Z";

// One body as kit-style markup: fill, side shades by facing, a lighter top, creases and the silhouette.
export function bodySvg(verts, faces, P, { tone = "hi", lit = false } = {}) {
  const { sinA, cosA, sinE, cosE } = cameraOf(P);
  const view = [cosA * cosE, sinA * cosE, sinE];
  const light = unit([-sinA, cosA, 1.2]);
  const screen = verts.map((p) => iso(p, P));
  const shades = [[], [], [], []], tops = [], creases = [];
  for (const f of faces) {
    const [p0, p1, p2] = f.map((i) => verts[i]);
    const n = unit(cross(sub(p1, p0), sub(p2, p0)));
    if (dot(n, view) <= 1e-6) continue;
    const d = polyPath(f.map((i) => screen[i]));
    if (n[2] > 0.72) tops.push(d);
    else { const s = dot(n, light); shades[s < 0 ? 0 : s < 0.2 ? 1 : s < 0.42 ? 2 : 3].push(d); }
    creases.push(d);
  }
  const outline = polyPath(hull(screen));
  return `<g class="iso-solid"${lit ? " data-lit" : ""}><path class="iso-fill" d="${outline}"/>${shades.map((d, i) => (d.length ? `<path class="iso-shade" data-shade="${i}" d="${d.join("")}"/>` : "")).join("")}${tops.length ? `<path class="iso-top" d="${tops.join("")}"/>` : ""}<path class="iso-line iso-crease" data-tone="faint" d="${creases.join("")}"/><path class="iso-line iso-edge" data-tone="${tone}" d="${outline}"/></g>`;
}

export const depthKey = (verts, P) => {
  const { sinA, cosA, sinE, cosE } = cameraOf(P);
  let s = 0;
  for (const [x, y, z] of verts) s += (x * cosA + y * sinA) * cosE + z * sinE;
  return s / verts.length;
};

// Rotate about the hinge axis (parallel to y through x = hx, z = hz); positive lifts the front.
export const hinge = (p, hx, hz, a) => {
  const dx = p[0] - hx, dz = p[2] - hz, c = Math.cos(a), s = Math.sin(a);
  return [hx + dx * c - dz * s, p[1], hz + dx * s + dz * c];
};

// Draw parts ({ body, tone, lit, moving, bias }) at hinge angle a, sorted back to front.
// shortcut: sorts whole convex parts by mean depth, so two interleaving parts can misorder; fine at this density.
export function sceneSvg(parts, P, H, a) {
  return parts
    .map((part) => {
      const verts = part.moving ? part.body.verts.map((p) => hinge(p, H[0], H[1], a)) : part.body.verts;
      return { part, verts, key: depthKey(verts, P) + (part.bias || 0) };
    })
    .sort((x, y) => x.key - y.key)
    .map(({ part, verts }) => bodySvg(verts, part.body.faces, P, part))
    .join("");
}
