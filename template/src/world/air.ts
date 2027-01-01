// The air is always full: floating motes in every shot. Warm, never snow-like: golden dust motes, 4-point star
// sparkles, thin golden glints (light streaks), leaf bits, night fireflies, confetti.
// Motes are camera-facing billboards with soft canvas sprites, additive blended, living in a box in front of the
// shot's starting camera, so a push-in shows real parallax. They stay out of the lens: close ones would only be blur.
import * as THREE from "three";

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export type AirKind = "dust" | "sparkle" | "glint" | "leaf" | "firefly" | "confetti";
const N = 90;

const sprite = (draw: (g: CanvasRenderingContext2D, S: number) => void) => {
  const S = 128; const cv = document.createElement("canvas"); cv.width = cv.height = S;
  draw(cv.getContext("2d")!, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const glowTex = () => sprite((g, S) => {
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,0.75)"); r.addColorStop(0.6, "rgba(255,255,255,0.18)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S);
});
const starTex = () => sprite((g, S) => {
  const c = S / 2;
  const r = g.createRadialGradient(c, c, 0, c, c, c * 0.45);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, S, S);
  g.fillStyle = "#fff";
  for (const [w, h] of [[S * 0.07, S * 0.98], [S * 0.98, S * 0.07]]) {
    g.beginPath(); g.ellipse(c, c, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill();
  }
});
const streakTex = () => sprite((g, S) => {
  const r = g.createLinearGradient(0, 0, S, 0);
  r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.5, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, S * 0.44, S, S * 0.12);
});
const leafTex = () => sprite((g, S) => {
  g.fillStyle = "#9be05a"; g.beginPath(); g.ellipse(S / 2, S / 2, S * 0.46, S * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#5fae2e"; g.lineWidth = S * 0.04; g.beginPath(); g.moveTo(S * 0.1, S / 2); g.lineTo(S * 0.9, S / 2); g.stroke();
});

export class Air {
  root = new THREE.Group();
  private sets: Record<AirKind, THREE.InstancedMesh>;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private qz = new THREE.Quaternion(); private s = new THREE.Vector3();
  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1);
    const add = (mat: THREE.Material) => { const im = new THREE.InstancedMesh(quad, mat, N); im.frustumCulled = false; im.visible = false; im.renderOrder = 5; this.root.add(im); return im; };
    const glow = (map: THREE.Texture, c: number, o: number) => new THREE.MeshBasicMaterial({ map, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    const g = glowTex(), st = starTex(), sk = streakTex();
    this.sets = {
      dust: add(glow(g, 0xffd27a, 0.5)),
      sparkle: add(glow(st, 0xffe39a, 1)),
      glint: add(glow(sk, 0xffd98a, 0.9)),
      leaf: add(new THREE.MeshStandardMaterial({ map: leafTex(), transparent: true, alphaTest: 0.4, roughness: 0.6, side: THREE.DoubleSide })),
      firefly: add(glow(g, 0xfff08a, 0.95)),
      confetti: add(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })),
    };
    const cols = [0xff4d6d, 0xffd23f, 0x3fa7ff, 0x5ad35a, 0xff7ad9];
    for (let i = 0; i < N; i++) this.sets.confetti.setColorAt(i, new THREE.Color(cols[i % 5]));
  }
  reset() { for (const im of Object.values(this.sets)) im.visible = false; }
  /** fill the view of a camera at `eye` looking at `look` with kinds of motes; t = video seconds; k = density 0..1.
   *  "sparkle" also brings golden glints along . */
  fill(eye: THREE.Vector3, look: THREE.Vector3, t: number, kinds: AirKind[], k = 1) {
    const all = kinds.includes("sparkle") && !kinds.includes("glint") ? [...kinds, "glint" as AirKind] : kinds;
    const fwd = look.clone().sub(eye); const dist = fwd.length(); fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    // camera-facing orientation for billboards
    const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate()));
    const near = Math.min(dist * 0.5, 40), far = Math.min(dist * 0.95, 90);
    all.forEach((kind, ki) => {
      const im = this.sets[kind];
      const share = { sparkle: 0.35, glint: 0.14, dust: 0.8, leaf: 0.45, firefly: 0.6, confetti: 0.7 }[kind];
      const n = Math.round(N * k * share);
      for (let i = 0; i < N; i++) {
        if (i >= n) { this.s.setScalar(1e-4); this.m.compose(eye, this.q, this.s); im.setMatrixAt(i, this.m); continue; }
        const j = i + ki * 1000;
        const d = near + (far - near) * Math.pow(rnd(j + 1), 1.4);
        const half = d * 0.42;   // ~fov 40 vertical half-height
        const drift = t * (0.15 + rnd(j + 2) * 0.25);
        const x = (rnd(j + 3) * 2 - 1) * half * 0.75 + Math.sin(drift * 2 + j) * d * 0.02;
        const yy = ((rnd(j + 4) + (kind === "leaf" || kind === "confetti" ? -drift * 0.08 : drift * 0.04)) % 1 + 1) % 1;
        const y = (yy * 2 - 1) * half;
        const p = eye.clone().addScaledVector(fwd, d).addScaledVector(right, x).addScaledVector(up, y);
        const tw = Math.abs(Math.sin(t * (1.5 + rnd(j + 6) * 2) + j));
        let size = d * 0.006 * (0.6 + rnd(j + 5) * 0.8), sx = 1;
        let spin = rnd(j + 8) * Math.PI;
        if (kind === "dust") size *= 1.6;
        if (kind === "sparkle") { size *= 2.6 * (0.25 + 0.95 * tw); spin = 0.785 * Math.round(rnd(j + 8)); }
        if (kind === "firefly") size *= 2 * (0.4 + 0.8 * tw);
        if (kind === "glint") { size *= 0.9 + tw * 0.5; sx = 5.5; spin = -0.5 + rnd(j + 8) * 0.35; }
        if (kind === "leaf" || kind === "confetti") size *= 2.2;
        if (kind === "leaf" || kind === "confetti") this.q.setFromEuler(new THREE.Euler(t * (0.5 + rnd(j + 7)) + j, t * 0.7 + j * 0.3, 0));
        else this.q.copy(face).multiply(this.qz.setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
        this.s.set(size * sx, size, size); this.m.compose(p, this.q, this.s); im.setMatrixAt(i, this.m);
      }
      im.instanceMatrix.needsUpdate = true; im.visible = true;
    });
  }
}
