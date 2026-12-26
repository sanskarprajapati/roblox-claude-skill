// Soft contact shadows: a dark disc under every visible character so feet read as touching the ground.
import * as THREE from "three";
import type { Avatar } from "../lib/avatar";

const blob = () => {
  const S = 128, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d")!; const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, "rgba(0,0,0,0.55)"); r.addColorStop(0.6, "rgba(0,0,0,0.25)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S); return new THREE.CanvasTexture(cv);
};

export class ContactShadows {
  root = new THREE.Group();
  private geo = new THREE.PlaneGeometry(4.2, 3);
  private mat = new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, toneMapped: false });
  private pool: THREE.Mesh[] = [];
  update(avatars: Avatar[]) {
    this.pool.forEach((m) => { m.visible = false; });
    avatars.filter((a) => a.root.visible && a.root.position.y < 1).forEach((a, i) => {
      let m = this.pool[i];
      if (!m) { m = new THREE.Mesh(this.geo, this.mat); m.rotation.x = -Math.PI / 2; this.pool[i] = m; this.root.add(m); }
      m.visible = true; m.position.set(a.root.position.x, 0.06, a.root.position.z); m.scale.setScalar(a.root.scale.x);
    });
  }
}
