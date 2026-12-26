// Superpower effects: glowing orbs, streams, flames on hands, lightning bolts,
// laser beams, zap sparks, splashes. Every effect is a pure function of (position, t): call after reset(), each frame.
import * as THREE from "three";

const V = THREE.Vector3;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
type Kind = "sph" | "cyl" | "cone" | "box";
const GEO: Record<Kind, THREE.BufferGeometry> = {
  sph: new THREE.SphereGeometry(0.5, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 10),
  box: new THREE.BoxGeometry(1, 1, 1),
};
export const POWER_COL = { bolt: 0xfff27a, laser: 0xff2a2a } as const;

export class PowerFx {
  root = new THREE.Group();
  private pools: Record<Kind, THREE.Mesh[]> = { sph: [], cyl: [], cone: [], box: [] };
  private used: Record<Kind, number> = { sph: 0, cyl: 0, cone: 0, box: 0 };
  constructor() { this.root.name = "powerfx"; }
  reset() { for (const k of Object.keys(this.pools) as Kind[]) { this.pools[k].forEach((m) => (m.visible = false)); this.used[k] = 0; } }
  /** a pooled mesh of a kind, coloured; glow = additive blending */
  get(k: Kind, color: number, opacity = 1, glow = false) {
    const pool = this.pools[k];
    if (this.used[k] >= pool.length) {
      const m = new THREE.Mesh(GEO[k], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }));
      m.frustumCulled = false; m.renderOrder = 5; pool.push(m); this.root.add(m);
    }
    const m = pool[this.used[k]++]; const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.set(color); mat.opacity = opacity; const bl = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (mat.blending !== bl) { mat.blending = bl; mat.needsUpdate = true; }
    m.visible = true; m.rotation.set(0, 0, 0); m.quaternion.identity(); return m;
  }
  /** one glowing orb (core + halo) */
  orb(p: THREE.Vector3, size: number, color: number, halo = 2.2) {
    if (size <= 0.001) return;
    const c = this.get("sph", 0xffffff, 0.95); c.position.copy(p); c.scale.setScalar(size * 0.55);
    const h = this.get("sph", color, 0.55, true); h.position.copy(p); h.scale.setScalar(size * halo);
  }
  /** a cylinder from a to b (beam, bolt segment, rope) */
  seg(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number, opacity = 1, glow = false) {
    const d = b.clone().sub(a); const L = d.length(); if (L < 1e-4) return;
    const m = this.get("cyl", color, opacity, glow); m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); return m;
  }
  /** a laser beam: white core + coloured glow */
  beam(a: THREE.Vector3, b: THREE.Vector3, r = 0.12, color: number = POWER_COL.laser, flick = 1) {
    this.seg(a, b, r * 0.45, 0xffe6e6, 0.95 * flick); this.seg(a, b, r * 1.6, color, 0.5 * flick, true);
  }
  /** power orbs flowing from a to b on an arc (the hose sucking a power out). u0..1 = how much of it has flowed */
  stream(a: THREE.Vector3, b: THREE.Vector3, t: number, color: number, n = 26, size = 0.5, arc = 1.5, amt = 1) {
    if (t < 0) return;
    for (let i = 0; i < n; i++) {
      const ph = (t * 1.6 + i / n) % 1;
      if (i / n > amt) continue;
      const p = a.clone().lerp(b, ph); p.y += Math.sin(ph * Math.PI) * arc;
      p.x += Math.sin(t * 7 + i) * 0.25 * (1 - ph); p.z += Math.cos(t * 6 + i * 2) * 0.25 * (1 - ph);
      this.orb(p, size * (0.6 + rnd(i) * 0.6) * (1 - ph * 0.4), color);
    }
  }
  /** orbs swirling inside a jar centred at c (n orbs, radius r, height h) */
  swirl(c: THREE.Vector3, t: number, n: number, r: number, h: number, cols: number[], size = 0.35) {
    for (let i = 0; i < n; i++) {
      const a = rnd(i + 5) * 6.283 + t * (1.2 + rnd(i + 6)), d = r * (0.3 + rnd(i + 7) * 0.7);
      const y = ((rnd(i + 8) + t * 0.15 * (0.5 + rnd(i + 9))) % 1) * h - h / 2;
      this.orb(c.clone().add(new V(Math.cos(a) * d, y, Math.sin(a) * d)), size * (0.7 + rnd(i + 10) * 0.6), cols[i % cols.length], 1.8);
    }
  }
  /** orbs bursting out of c in all directions (jar smashed), flying to `targets` (optional) */
  burst(c: THREE.Vector3, t: number, n: number, cols: number[], dist = 30, size = 0.6) {
    if (t < 0) return;
    for (let i = 0; i < n; i++) {
      const d = new V(rnd(i + 20) - 0.5, 0.35 + rnd(i + 21) * 0.7, rnd(i + 22) - 0.5).normalize();
      const k = 1 - Math.exp(-t * (1.2 + rnd(i + 23)));
      this.orb(c.clone().addScaledVector(d, k * dist * (0.5 + rnd(i + 24))), size * (0.7 + rnd(i + 25) * 0.6), cols[i % cols.length]);
    }
  }
  /** flames dancing on a point (fire hands); s = size */
  flame(at: THREE.Vector3, t: number, s = 1, n = 14) {
    for (let i = 0; i < n; i++) {
      const ph = (t * (1.8 + rnd(i) * 1.2) + rnd(i + 1)) % 1;
      const p = at.clone().add(new V((rnd(i + 2) - 0.5) * 0.6 * s, ph * 1.6 * s, (rnd(i + 3) - 0.5) * 0.6 * s));
      const k = s * (1 - ph) * (0.6 + rnd(i + 4) * 0.6);
      const col = ph < 0.35 ? 0xffe45c : ph < 0.7 ? 0xff8a1f : 0xff4a1a;
      const m = this.get("cone", col, 0.9 - ph * 0.5, true); m.position.copy(p); m.scale.set(k * 0.7, k * 1.4, k * 0.7);
    }
    const g = this.get("sph", 0xff9a3a, 0.35, true); g.position.copy(at).add(new V(0, 0.4 * s, 0)); g.scale.setScalar(1.8 * s);
  }
  /** a jagged lightning bolt from a to b (re-rolls its shape a few times a second) */
  bolt(a: THREE.Vector3, b: THREE.Vector3, t: number, r = 0.12, jag = 0.9, seed = 0) {
    const k = Math.floor(t * 14) + seed * 31, steps = 9; let prev = a.clone();
    const d = b.clone().sub(a); const side = new V(-d.z, 0, d.x).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0);
    for (let i = 1; i <= steps; i++) {
      const p = a.clone().lerp(b, i / steps);
      if (i < steps) p.addScaledVector(side, (rnd(k * 13 + i) - 0.5) * 2 * jag).add(new V(0, (rnd(k * 7 + i) - 0.5) * jag, 0));
      this.seg(prev, p, r * 0.5, 0xffffff, 1); this.seg(prev, p, r * 2.4, POWER_COL.bolt, 0.5, true); prev = p;
    }
  }
  /** zap: crackling sparks + mini bolts at a point, t seconds after the hit */
  zap(at: THREE.Vector3, t: number, s = 1) {
    if (t < 0 || t > 0.9) return;
    const f = 1 - t / 0.9;
    for (let i = 0; i < 4; i++) {
      const d = new V(rnd(i + 40) - 0.5, rnd(i + 41) - 0.3, rnd(i + 42) - 0.5).normalize();
      this.bolt(at, at.clone().addScaledVector(d, 2.2 * s * f + 0.5), t + i, 0.08 * s, 0.4 * s, i);
    }
    for (let i = 0; i < 18; i++) {
      const d = new V(rnd(i + 50) - 0.5, rnd(i + 51) * 0.9, rnd(i + 52) - 0.5).normalize();
      const p = at.clone().addScaledVector(d, t * 9 * s * (0.5 + rnd(i + 53))); p.y -= 6 * t * t;
      const m = this.get("sph", i % 2 ? 0xffef9a : 0xff5040, f, true); m.position.copy(p); m.scale.setScalar(0.25 * s);
    }
    const g = this.get("sph", 0xffffff, 0.6 * f, true); g.position.copy(at); g.scale.setScalar(3 * s * (0.5 + t));
  }
  /** a water splash ring + droplets at `at`, t seconds after the hit */
  splash(at: THREE.Vector3, t: number, s = 1) {
    if (t < 0 || t > 1.8) return;
    for (let i = 0; i < 40; i++) {
      const a = rnd(i + 60) * 6.283, v = 4 + rnd(i + 61) * 6, up = 8 + rnd(i + 62) * 8;
      const p = at.clone().add(new V(Math.cos(a) * v * t * s, Math.max(0, up * t - 9.8 * t * t) * s, Math.sin(a) * v * t * s));
      const m = this.get("sph", 0xdff4ff, Math.max(0, 1 - t / 1.8), false); m.position.copy(p); m.scale.setScalar(0.5 * s * (0.6 + rnd(i + 63)));
    }
    const ring = this.get("cyl", 0xffffff, Math.max(0, 0.7 - t / 1.8)); ring.position.copy(at).add(new V(0, 0.05, 0)); ring.scale.set(2 + t * 6 * s, 0.05, 2 + t * 6 * s);
  }
  /** speed lines streaking behind a runner moving along dir */
  speed(at: THREE.Vector3, dir: THREE.Vector3, t: number, n = 10, len = 5) {
    const d = dir.clone().normalize();
    for (let i = 0; i < n; i++) {
      const o = new V((rnd(i + 70) - 0.5) * 2, 0.6 + rnd(i + 71) * 4, (rnd(i + 72) - 0.5) * 2);
      const a = at.clone().add(o).addScaledVector(d, -1 - ((t * 6 + rnd(i + 73) * 3) % 3));
      this.seg(a, a.clone().addScaledVector(d, -len * (0.5 + rnd(i + 74))), 0.05, 0xffffff, 0.7);
    }
  }
}
