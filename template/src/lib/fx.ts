// Particle effects: deterministic-in-time particles. puff/cloud/sand/sparkle/confetti/snow/crumbs/coins +
// steam, dust, flying rocks, wire lines. Every effect is a pure function of (position, t): call it
// each frame after reset().
import * as THREE from "three";

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const V = THREE.Vector3;

class Burst {
  mesh: THREE.InstancedMesh; used = false;
  m = new THREE.Matrix4(); q = new THREE.Quaternion(); s = new V(); p = new V();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, public n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false;
  }
  set(i: number, pos: THREE.Vector3, size: number, spin = 0) {
    this.q.setFromEuler(new THREE.Euler(spin, spin * 1.3, 0));
    this.m.compose(pos, this.q, this.s.setScalar(Math.max(size, 1e-4))); this.mesh.setMatrixAt(i, this.m);
  }
  done() { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = true; this.used = true; }
}

export class Fx {
  root = new THREE.Group();
  puffs: Burst[]; pepper: Burst; confetti: Burst; sandc: Burst[]; stars: Burst; grains: Burst; coins: Burst; souls: THREE.Mesh[] = []; snowB: Burst; crumbB: Burst;
  steamB: Burst; dustB: Burst; rockB: Burst; wires: THREE.Mesh[] = [];
  constructor() {
    const puffMat = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 1, transparent: true, opacity: 0.9 });
    this.puffs = [0, 1].map(() => new Burst(new THREE.SphereGeometry(0.35, 12, 8), puffMat, 36));
    this.pepper = new Burst(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 1, transparent: true, opacity: 0.8 }), 70);
    const cols = [0xff4d4d, 0xffd23f, 0x3fa7ff, 0x5ad35a, 0xff7ad9];
    const geo = new THREE.BoxGeometry(0.3, 0.05, 0.18);
    const cg = geo.clone(); const colors: number[] = [];
    this.confetti = new Burst(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 80);
    for (let i = 0; i < 80; i++) { const c = new THREE.Color(cols[i % 5]); this.confetti.mesh.setColorAt(i, c); colors.push(c.r); }
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), new THREE.MeshBasicMaterial({ color: i ? 0x7ff0ff : 0xffd36b, transparent: true, opacity: 0.85 }));
      this.souls.push(s); this.root.add(s);
    }
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xf0d79a, roughness: 1, transparent: true, opacity: 0.85 });
    this.sandc = [0, 1].map(() => new Burst(new THREE.SphereGeometry(0.5, 8, 6), sandMat, 90));
    this.stars = new Burst(new THREE.OctahedronGeometry(0.12).scale(0.35, 1, 0.35), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }), 24);
    this.grains = new Burst(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 2500);
    const gc = [0xf3dca0, 0xe8c98a, 0xfbe8bf, 0xd9b77a, 0xc9a874];
    for (let i = 0; i < 2500; i++) this.grains.mesh.setColorAt(i, new THREE.Color(gc[i % 5]));
    this.coins = new Burst(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xfbdc9e, metalness: 0.5, roughness: 0.35 }), 120);
    this.snowB = new Burst(new THREE.SphereGeometry(0.5, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 300);
    this.crumbB = new Burst(new THREE.BoxGeometry(1, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: 0xb07a3c, roughness: 0.9 }), 60);
    this.steamB = new Burst(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), 160);
    this.dustB = new Burst(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshStandardMaterial({ color: 0xb8a68a, roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }), 120);
    this.rockB = new Burst(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.95 }), 60);
    const wm = new THREE.MeshBasicMaterial({ color: 0x2a2a2a });
    for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), wm); w.frustumCulled = false; this.wires.push(w); this.root.add(w); }
    for (const b of this.all()) this.root.add(b.mesh);
  }
  /** big sand cloud blowing along dir (sneeze, leaf blower, tipping a bucket) */
  sand(at: THREE.Vector3, dir: THREE.Vector3, t: number, len = 10, life = 1.6, size = 1) {
    if (t < 0 || t > life) return;
    const b = this.sandc.find((x) => !x.used); if (!b) return;
    const d0 = dir.clone().normalize();
    for (let i = 0; i < b.n; i++) {
      const d = d0.clone().add(new V(rnd(i + 21) - 0.5, rnd(i + 29) * 0.6 - 0.2, rnd(i + 23) - 0.5).multiplyScalar(0.9)).normalize();
      const dist = (1 - Math.exp(-t * 3)) * len * (0.3 + rnd(i + 25) * 0.7);
      b.set(i, at.clone().addScaledVector(d, dist), size * (0.4 + rnd(i + 27)) * (0.5 + t * 1.5) * Math.max(0, 1 - t / life));
    }
    b.done();
  }
  /** twinkling stars around a point (diamond, glitter) */
  sparkle(at: THREE.Vector3, t: number, r = 1, n = 10, size = 1) {
    const b = this.stars;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, at, 0); continue; }
      const ph = (t * 1.7 + rnd(i + 40)) % 1;
      const p = at.clone().add(new V(rnd(i + 41) - 0.5, rnd(i + 42) - 0.5, rnd(i + 43) - 0.5).multiplyScalar(2 * r));
      b.set(i, p, size * Math.sin(ph * Math.PI) * 2.2, t * 3 + i);
    }
    b.done();
  }
  /** a heap of sand grains for macro shots, centred at `at`, radius r */
  grainBed(at: THREE.Vector3, r = 3, n = 2500, s = 1) {
    const b = this.grains;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, at, 0); continue; }
      const a = rnd(i + 50) * Math.PI * 2, d = Math.sqrt(rnd(i + 51)) * r;
      b.set(i, at.clone().add(new V(Math.cos(a) * d, rnd(i + 52) * 0.05, Math.sin(a) * d)), s * (0.7 + rnd(i + 53) * 0.8), i);
    }
    b.done();
  }
  /** coins raining down around `at` */
  coinRain(at: THREE.Vector3, t: number, r = 8, h = 14) {
    if (t < 0) return;
    const b = this.coins;
    for (let i = 0; i < b.n; i++) {
      const y = h - ((t * 9 + rnd(i + 60) * h) % h);
      b.set(i, at.clone().add(new V((rnd(i + 61) - 0.5) * 2 * r, y, (rnd(i + 62) - 0.5) * 2 * r)), 1, t * 6 + i);
    }
    b.done();
  }
  all() { return [...this.puffs, this.pepper, this.confetti, ...this.sandc, this.stars, this.grains, this.coins, this.snowB, this.crumbB, this.steamB, this.dustB, this.rockB]; }
  /** snow-globe flakes swirling in a cylinder (radius r, height h) above `at` */
  snow(at: THREE.Vector3, t: number, r: number, h: number, size: number, n = 300) {
    const b = this.snowB;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, at, 0); continue; }
      const a = rnd(i + 70) * 6.283 + t * (0.8 + rnd(i + 71)) * 1.5, d = Math.sqrt(rnd(i + 72)) * r;
      const y = (rnd(i + 73) * h + t * h * 0.35 * (0.5 + rnd(i + 74))) % h;
      b.set(i, at.clone().add(new V(Math.cos(a) * d, h - y, Math.sin(a) * d)), size * (0.6 + rnd(i + 75) * 0.8));
    }
    b.done();
  }
  /** crumbs dropping from `at` onto the ground at height `floor`, spread r */
  crumbs(at: THREE.Vector3, t: number, r: number, floor: number, size: number, n = 60) {
    if (t < 0) return;
    const b = this.crumbB;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, at, 0); continue; }
      const tt = Math.max(0, t - rnd(i + 80) * 0.3);
      const y = Math.max(floor, at.y - 9.8 * tt * tt * (at.y - floor) / 2);
      const s = Math.min(1, tt * 3);
      b.set(i, new V(at.x + (rnd(i + 81) - 0.5) * 2 * r * s, y, at.z + (rnd(i + 82) - 0.5) * 2 * r * s), size * (0.5 + rnd(i + 83)), i);
    }
    b.done();
  }
  reset() { for (const b of this.all()) { b.mesh.visible = false; b.used = false; } this.souls.forEach((s) => (s.visible = false)); this.wires.forEach((w) => (w.visible = false)); }
  /** sneeze cloud from `at` toward `dir`, t seconds after the sneeze */
  puff(at: THREE.Vector3, dir: THREE.Vector3, t: number) {
    if (t < 0 || t > 1.3) return;
    const b = this.puffs.find((x) => !x.used); if (!b) return;
    const d0 = dir.clone().normalize();
    for (let i = 0; i < b.n; i++) {
      const d = d0.clone().add(new V(rnd(i) - 0.5, rnd(i + 9) * 0.8 - 0.3, rnd(i + 3) - 0.5).multiplyScalar(1.1)).normalize();
      const dist = (1 - Math.exp(-t * 4)) * (2.5 + rnd(i + 5) * 2.5);
      b.set(i, at.clone().addScaledVector(d, dist), (0.5 + rnd(i + 7)) * (0.6 + t * 1.6) * Math.max(0, 1 - t / 1.3));
    }
    b.done();
  }
  cloud(at: THREE.Vector3, t: number, r = 5) {
    if (t < 0 || t > 2.5) return;
    const b = this.pepper;
    for (let i = 0; i < b.n; i++) {
      const d = new V(rnd(i) - 0.5, rnd(i + 2) * 0.7 - 0.2, rnd(i + 4) - 0.5).normalize();
      const dist = (1 - Math.exp(-t * 3)) * r * (0.4 + rnd(i + 6) * 0.6);
      b.set(i, at.clone().addScaledVector(d, dist).add(new V(0, -t * 0.4, 0)), (0.3 + rnd(i + 8) * 0.7) * Math.min(1, t * 5) * Math.max(0, 1 - t / 2.5) * 1.6);
    }
    b.done();
  }
  confettiAt(at: THREE.Vector3, t: number) {
    if (t < 0 || t > 2.2) return;
    const b = this.confetti;
    for (let i = 0; i < b.n; i++) {
      const v = new V(rnd(i) - 0.5, 1 + rnd(i + 1), rnd(i + 2) - 0.5).multiplyScalar(7);
      const p = at.clone().addScaledVector(v, t).add(new V(0, -6 * t * t, 0));
      b.set(i, p, 1, t * 10 + i);
    }
    b.done();
  }
  /** two souls trade places between a and b, u in 0..1 */
  swap(a: THREE.Vector3, b: THREE.Vector3, u: number) {
    if (u < 0 || u > 1) return;
    const e = u * u * (3 - 2 * u);
    this.souls.forEach((s, i) => {
      const [p, q] = i ? [b, a] : [a, b];
      s.visible = true; s.position.copy(p).lerp(q, e);
      s.position.y += Math.sin(e * Math.PI) * 3; s.position.x += Math.sin(e * Math.PI) * (i ? 1.2 : -1.2);
      s.scale.setScalar(0.6 + Math.sin(e * Math.PI) * 0.7);
    });
  }
  /** rising steam around a body: n puffs inside radius r, rising h, looping (t = time) */
  steam(at: THREE.Vector3, t: number, r: number, h: number, size: number, n = 160) {
    const b = this.steamB;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, at, 0); continue; }
      const ph = (t * (0.35 + rnd(i + 90) * 0.3) + rnd(i + 91)) % 1;
      const a = rnd(i + 92) * 6.283 + ph * 1.5, d = r * (0.4 + rnd(i + 93) * 0.8) * (1 + ph * 0.5);
      b.set(i, at.clone().add(new V(Math.cos(a) * d, rnd(i + 94) * h * 0.4 + ph * h, Math.sin(a) * d)), size * (0.5 + rnd(i + 95)) * (0.4 + ph) * Math.sin(Math.min(1, ph * 1.2) * Math.PI));
    }
    b.done();
  }
  /** a dust cloud bursting outward along the ground from `at` (impacts, falling walls), t seconds after */
  dust(at: THREE.Vector3, t: number, r: number, size: number, life = 2.2) {
    if (t < 0 || t > life) return;
    const b = this.dustB;
    for (let i = 0; i < b.n; i++) {
      const a = rnd(i + 100) * 6.283, d = r * (1 - Math.exp(-t * 2.5)) * (0.3 + rnd(i + 101) * 0.7);
      b.set(i, at.clone().add(new V(Math.cos(a) * d, size * 0.4 + rnd(i + 102) * size * 2 * Math.min(1, t * 2), Math.sin(a) * d)), size * (0.6 + rnd(i + 103)) * (0.5 + t) * Math.max(0, 1 - t / life));
    }
    b.done();
  }
  /** rocks flung from `from` toward a spread around `to` on a ballistic arc (gravity g), t seconds after */
  rocks(from: THREE.Vector3, to: THREE.Vector3, t: number, spread: number, size: number, flight = 1.4, n = 60) {
    if (t < 0) return;
    const b = this.rockB;
    for (let i = 0; i < b.n; i++) {
      if (i >= n) { b.set(i, from, 0); continue; }
      const ft = flight * (0.7 + rnd(i + 110) * 0.6), u = Math.min(1, t / ft);
      const dst = to.clone().add(new V((rnd(i + 111) - 0.5) * 2 * spread, 0, (rnd(i + 112) - 0.5) * 2 * spread));
      const p = from.clone().lerp(dst, u); p.y += Math.sin(u * Math.PI) * from.distanceTo(dst) * 0.35;
      b.set(i, p, size * (0.4 + rnd(i + 113)), t * 5 + i);
    }
    b.done();
  }
  /** a taut wire (thin cylinder) from a to b, radius r; k = 0..1 how far it has shot out */
  wire(i: number, a: THREE.Vector3, b: THREE.Vector3, r = 0.05, k = 1) {
    const w = this.wires[i]; if (!w || k <= 0) return;
    const e = a.clone().lerp(b, Math.min(1, k)); const d = e.clone().sub(a); const L = d.length();
    w.visible = true; w.position.copy(a).addScaledVector(d, 0.5); w.scale.set(r, L, r);
    w.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
  }
}
