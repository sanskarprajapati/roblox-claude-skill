// Vegetable characters built in code. Each one is a single merged mesh with vertex colours, so crowds stay cheap.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rnd } from "../lib/build";

export type Kind = "broccoli" | "carrot" | "pea";
export type Mood = "happy" | "sad" | "scream" | "blank" | "joy";
export type VegLook = { mood?: Mood; arms?: "down" | "up"; bitten?: boolean; /** eyes closed for a blink */ shut?: boolean; detail?: number };

const GREEN = 0x5c9a35, GREEN_DARK = 0x17450f, STALK = 0xb5d07a, ORANGE = 0xf47a1c, LEAF = 0x4d9a34, PEA = 0x7fbe3a;
/** total height of each vegetable as modelled; veg() scales it to the size a shot asks for */
export const UNIT_HEIGHT: Record<Kind, number> = { broccoli: 1.78, carrot: 1.95, pea: 1.12 };

/** paint a geometry one colour (optionally a per-vertex shade) and place it */
const paint = (g: THREE.BufferGeometry, color: number, m: THREE.Matrix4, shade?: (p: THREE.Vector3) => number) => {
  const out = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
  const pos = out.attributes.position, base = new THREE.Color(color), p = new THREE.Vector3();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = shade ? shade(p.fromBufferAttribute(pos, i)) : 1;
    col.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.deleteAttribute("uv");
  return out;
};
const T = (x: number, y: number, z: number, s: number | [number, number, number] = 1, r: [number, number, number] = [0, 0, 0]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
const ball = (d = 14) => new THREE.SphereGeometry(1, d, Math.max(8, Math.round(d * 0.75)));

/** eyes, brows and mouth on a surface at (0, y, z); s = face scale */
const face = (mood: Mood, y: number, z: number, s: number, shut = false) => {
  const parts: THREE.BufferGeometry[] = [];
  const big = mood === "scream" ? 1.25 : mood === "sad" ? 1.15 : 1;
  for (const side of [-1, 1]) {
    const x = side * 0.155 * s;
    if (mood === "joy") {
      parts.push(paint(new THREE.TorusGeometry(0.085, 0.026, 8, 14, Math.PI), 0x15210f, T(x, y, z + 0.06 * s, s)));
      continue;
    }
    if (shut) { parts.push(paint(new THREE.CapsuleGeometry(0.022, 0.16, 3, 8), 0x15210f, T(x, y - 0.03 * s, z + 0.07 * s, s, [0, 0, Math.PI / 2]))); continue; }
    parts.push(paint(ball(16), 0xffffff, T(x, y, z, [0.13 * s * big, 0.15 * s * big, 0.09 * s])));
    const down = mood === "sad" ? 0.02 : 0;
    const pupil = mood === "scream" ? 0.045 : mood === "sad" ? 0.085 : 0.07;
    parts.push(paint(ball(12), 0x10140c, T(x - side * 0.018 * s, y - down * s, z + 0.066 * s, [pupil * s, pupil * 1.15 * s, 0.035 * s])));
    parts.push(paint(ball(8), 0xffffff, T(x + 0.014 * s, y + 0.035 * s, z + 0.098 * s, 0.02 * s)));
    if (mood === "sad") parts.push(paint(new THREE.CapsuleGeometry(0.02, 0.13, 3, 8), 0x234a17, T(x, y + 0.235 * s, z + 0.05 * s, s, [0, 0, Math.PI / 2 + side * -0.42])));
  }
  const my = y - 0.24 * s, mz = z + 0.035 * s;
  if (mood === "happy") parts.push(paint(new THREE.TorusGeometry(0.1, 0.024, 8, 16, Math.PI), 0x15210f, T(0, my + 0.05 * s, mz, s, [0, 0, Math.PI])));
  if (mood === "blank") parts.push(paint(new THREE.CapsuleGeometry(0.02, 0.11, 3, 8), 0x15210f, T(0, my, mz, s, [0, 0, Math.PI / 2])));
  if (mood === "sad") parts.push(paint(new THREE.TorusGeometry(0.08, 0.024, 8, 16, Math.PI), 0x15210f, T(0, my - 0.06 * s, mz, s)));
  if (mood === "scream" || mood === "joy") {
    const h = mood === "scream" ? 0.17 : 0.1;
    parts.push(paint(ball(16), 0x3a0d12, T(0, my - 0.03 * s, mz - 0.01 * s, [0.12 * s, h * s, 0.05 * s])));
    parts.push(paint(ball(10), 0xff6f7d, T(0, my - 0.03 * s - h * 0.5 * s, mz + 0.018 * s, [0.075 * s, h * 0.4 * s, 0.032 * s])));
  }
  return parts;
};
const limbs = (color: number, shoulderY: number, halfW: number, arms: "down" | "up") => {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const tilt = arms === "up" ? side * -0.55 : side * 0.5, dy = arms === "up" ? 0.15 : -0.14;
    parts.push(paint(new THREE.CapsuleGeometry(0.05, 0.26, 4, 10), color, T(side * (halfW + 0.07), shoulderY + dy, 0.05, 1, [0, 0, tilt])));
    parts.push(paint(ball(10), color, T(side * 0.15, 0.05, 0.07, [0.12, 0.075, 0.17]), () => 0.75));
  }
  return parts;
};
/** blobs of a broccoli crown inside a unit dome: [x, y, z, radius] */
export const crownBlobs = (n: number, seed = 0): [number, number, number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const up = 1 - (i / (n - 1)) * 1.15, r = Math.sqrt(Math.max(0, 1 - up * up)), a = i * 2.39996 + seed;
    return [Math.cos(a) * r * 0.66, up * 0.5, Math.sin(a) * r * 0.66, 0.36 + rnd(i + seed) * 0.1];
  });
/** evenly spread points on a ball */
const BUDS = Array.from({ length: 90 }, (_, i) => { const y = 1 - (2 * i + 1) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd(i) * 0.35; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
export const crownGeometry = (n: number, detail: number, seed: number, light: number, dark: number, skip: (b: number[]) => boolean = () => false) => {
  const parts: THREE.BufferGeometry[] = [], a = new THREE.Color(light), b = new THREE.Color(dark);
  for (const blob of crownBlobs(n, seed)) {
    if (skip(blob)) continue;
    const ico = new THREE.IcosahedronGeometry(1, detail); ico.deleteAttribute("uv"); ico.deleteAttribute("normal");
    const g = mergeVertices(ico), pos = g.attributes.position, p = new THREE.Vector3();
    const deep = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {   // buds: every point rises towards the nearest of many small heads, like real broccoli
      p.fromBufferAttribute(pos, i); let near = 9;
      for (const q of BUDS) near = Math.min(near, p.distanceToSquared(q));
      const bud = Math.sqrt(Math.max(0, 1 - near / 0.075)); deep[i] = bud;
      p.multiplyScalar(0.9 + bud * 0.15); pos.setXYZ(i, p.x, p.y, p.z);
    }
    g.setAttribute("deep", new THREE.BufferAttribute(deep, 1));
    g.computeVertexNormals();
    const out = paint(g, 0xffffff, T(blob[0], blob[1], blob[2], blob[3]));
    const deeps = out.attributes.deep, op = out.attributes.position, col = out.attributes.color;
    for (let i = 0; i < op.count; i++) {
      p.fromBufferAttribute(op, i); const k = THREE.MathUtils.smoothstep(p.length(), 0.5, 1.05) * (0.25 + 0.75 * deeps.getX(i));
      col.setXYZ(i, b.r + (a.r - b.r) * k, b.g + (a.g - b.g) * k, b.b + (a.b - b.b) * k);
    }
    out.deleteAttribute("deep"); parts.push(out);
  }
  return mergeGeometries(parts)!;
};
const lathe = (pts: [number, number][], seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

const broccoli = (o: Required<VegLook>) => {
  const stalk = lathe([[0, 0.05], [0.24, 0.05], [0.31, 0.14], [0.3, 0.5], [0.33, 0.8], [0.45, 1.02], [0, 1.1]]);
  const crown = crownGeometry(16, o.detail, 2, GREEN, GREEN_DARK, (b) => o.bitten && b[0] > 0.05 && b[1] > 0.02 && b[2] > -0.35);
  crown.applyMatrix4(T(0, 1.18, 0, [0.68, 0.66, 0.68]));
  return [paint(stalk, STALK, T(0, 0, 0), (p) => 0.8 + p.y * 0.22), crown, ...face(o.mood, 0.68, 0.28, 1, o.shut), ...limbs(STALK, 0.55, 0.3, o.arms)];
};
const carrot = (o: Required<VegLook>) => {
  const body = new THREE.LatheGeometry(new THREE.SplineCurve([[0, 0.03], [0.13, 0.06], [0.2, 0.25], [0.29, 0.6], [0.37, 1.0], [0.38, 1.2], [0.27, 1.34], [0, 1.37]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(70), 40);
  const parts = [paint(body, ORANGE, T(0, 0, 0), (p) => 0.94 + 0.1 * Math.sin(p.y * 31 + Math.sin(Math.atan2(p.x, p.z) * 3)) - (Math.sin(p.y * 24 + Math.sin(Math.atan2(p.x, p.z) * 2) * 1.5) > 0.9 ? 0.25 : 0))];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(paint(new THREE.ConeGeometry(0.085, 0.62, 7), LEAF, T(Math.sin(a) * 0.13, 1.6, Math.cos(a) * 0.13, 1, [Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38]), () => 0.85 + (i % 2) * 0.25));
  }
  return [...parts, ...face(o.mood, 1.0, 0.32, 0.95, o.shut), ...limbs(ORANGE, 0.72, 0.28, o.arms)];
};
const pea = (o: Required<VegLook>) => [
  paint(ball(36), PEA, T(0, 0.58, 0, 0.54), (p) => 0.82 + p.y * 0.2), ...face(o.mood, 0.68, 0.46, 1.1, o.shut), ...limbs(PEA, 0.5, 0.48, o.arms),
];
const BUILD = { broccoli, carrot, pea };
const cache = new Map<string, THREE.BufferGeometry>();
export const vegGeometry = (kind: Kind, look: VegLook) => {
  const o: Required<VegLook> = { mood: "happy", arms: "down", bitten: false, shut: false, detail: 11, ...look };
  const key = kind + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, mergeGeometries(BUILD[kind](o))!);
  return cache.get(key)!;
};
export const vegMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
