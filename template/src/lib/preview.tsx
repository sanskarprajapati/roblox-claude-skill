// <GlbGrid> renders library GLBs side by side with real materials (for preview PNGs and checks).
// Root.tsx registers it as the "Preview" composition.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { loadGlb } from "./glb";

const Grid: React.FC<{ models: THREE.Group[]; cols: number; yaw: number }> = ({ models, cols, yaw }) => {
  const { camera, scene, gl } = useThree();
  const [root] = useState(() => {
    const r = new THREE.Group(); const cell = 1.6;
    models.forEach((m, i) => {
      const c = m.clone(true); const box = new THREE.Box3().setFromObject(c); const s = box.getSize(new THREE.Vector3());
      const k = 1.2 / Math.max(s.x, s.y, s.z); c.scale.setScalar(k); const ctr = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
      const g = new THREE.Group(); g.add(c); c.position.set(-ctr.x, -box.min.y * k, -ctr.z); g.rotation.y = yaw;
      g.position.set((i % cols) * cell, 0, Math.floor(i / cols) * cell); r.add(g);
    });
    const rows = Math.ceil(models.length / cols);
    r.position.set(-((cols - 1) * cell) / 2, 0, -((rows - 1) * cell) / 2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xe8e8e4 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; r.add(fl);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(4, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); r.add(sun, new THREE.HemisphereLight(0xffffff, 0x888070, 1.3));
    return r;
  });
  scene.background = new THREE.Color(0xf4f4f2); gl.shadowMap.enabled = true; gl.toneMapping = THREE.ACESFilmicToneMapping;
  const rows = Math.ceil(models.length / cols), span = Math.max(cols, rows) * 1.6;
  camera.position.set(span * 0.9, span * 1.1, span * 1.5); camera.lookAt(0, 0.3, 0);
  return <primitive object={root} />;
};

export const GlbGrid: React.FC<{ rels: string[]; cols?: number; yaw?: number }> = ({ rels, cols = 4, yaw = 0 }) => {
  const [models, setModels] = useState<THREE.Group[] | null>(null);
  const [h] = useState(() => delayRender("glbs", { timeoutInMilliseconds: 60000 }));
  useEffect(() => { Promise.all(rels.map(loadGlb)).then((m) => { setModels(m); continueRender(h); }); }, [rels, h]);
  return (
    <AbsoluteFill style={{ background: "#f4f4f2" }}>
      {models && <ThreeCanvas width={1024} height={1024} camera={{ fov: 30, near: 0.05, far: 200 }} gl={{ antialias: true }}><Grid models={models} cols={cols} yaw={yaw} /></ThreeCanvas>}
    </AbsoluteFill>
  );
};
