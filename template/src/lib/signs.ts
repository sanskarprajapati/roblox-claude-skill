// In-world signs and boards (canvas textures in Nunito Black): town rules, shop names, price boards.
import * as THREE from "three";
export const FONT = "Nunito";

export type SignStyle = { bg?: string; fg?: string; border?: string; post?: boolean; emissive?: boolean; size?: number; lines?: string[] };

/** a flat board w x h (world units) with centred text; "\n" splits lines. Double-sided (back shows the plain board). */
export const sign = (text: string, w: number, h: number, o: SignStyle = {}) => {
  const W = 1024, H = Math.max(64, Math.round((W * h) / w));
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const r = Math.min(W, H) * 0.12, bw = Math.min(W, H) * 0.07;
  g.fillStyle = o.border ?? "#1a1a1a"; round(g, 0, 0, W, H, r); g.fill();
  g.fillStyle = o.bg ?? "#ffffff"; round(g, bw, bw, W - 2 * bw, H - 2 * bw, r * 0.7); g.fill();
  const lines = text.split("\n");
  let fs = (H - 2 * bw) * (o.size ?? 0.72) / lines.length;
  g.font = `900 ${fs}px ${FONT}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  if (widest > W * 0.88) { fs *= (W * 0.88) / widest; g.font = `900 ${fs}px ${FONT}`; }
  g.fillStyle = o.fg ?? "#1a1a1a"; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.05 + fs * 0.06));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const front = o.emissive ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  const grp = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front); m.position.z = 0.04; m.castShadow = true; grp.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), new THREE.MeshStandardMaterial({ color: o.border ?? "#1a1a1a", roughness: 0.8 }));
  back.position.z = -0.12; back.castShadow = true; grp.add(back);
  if (o.post) {
    const pm = new THREE.MeshStandardMaterial({ color: 0x6e4424, roughness: 0.9 });
    for (const sx of [-w * 0.35, w * 0.35]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, h * 1.6, 0.5), pm); p.position.set(sx, -h * 0.8, -0.1); p.castShadow = true; grp.add(p); }
  }
  return grp;
};

const round = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
