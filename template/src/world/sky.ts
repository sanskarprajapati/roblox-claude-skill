// Sky gradients and the sun/fill light presets (day, morning, evening, night).
import * as THREE from "three";
import { gradient } from "../lib/build";

export type Light = "day" | "morning" | "evening" | "night" | "indoor";
type Preset = { sun: number; sunI: number; sky: number; ground: number; fillI: number; fog: number; stops: [number, string][] };
const PRESETS: Record<Light, Preset> = {
  day: { sun: 0xffdcaa, sunI: 3.3, sky: 0xcfe6ff, ground: 0xb89a62, fillI: 1.15, fog: 0xd9ecf2, stops: [[0, "#1a78ea"], [0.5, "#3f9df5"], [0.85, "#8fcdfb"], [1, "#d8eefb"]] },
  morning: { sun: 0xffc890, sunI: 2.4, sky: 0xffe2c8, ground: 0x7a6050, fillI: 1.2, fog: 0xffd8b0, stops: [[0, "#5b8fe0"], [0.55, "#f7b98a"], [1, "#ffe3b0"]] },
  indoor: { sun: 0xfff0d8, sunI: 1.5, sky: 0xfff4e4, ground: 0xc9a88a, fillI: 2.1, fog: 0xfff1dc, stops: [[0, "#fff4e4"], [1, "#fff4e4"]] },
  evening: { sun: 0xffa070, sunI: 1.7, sky: 0xb9a0e0, ground: 0x4a3a50, fillI: 1.0, fog: 0x8a6a98, stops: [[0, "#22285e"], [0.55, "#6b4a86"], [1, "#e58f6a"]] },
  night: { sun: 0x9fb4ff, sunI: 0.6, sky: 0x5a72c8, ground: 0x1e2650, fillI: 0.6, fog: 0x34519e, stops: [[0, "#0b1d5a"], [0.6, "#1d3a8a"], [1, "#35589e"]] },
};

export class Sky {
  sun = new THREE.DirectionalLight();
  hemi = new THREE.HemisphereLight();
  private textures: Partial<Record<Light, THREE.Texture>> = {};
  constructor() { this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); }
  /** light the scene around `at`; span = half-size of the shadow area, fogFar = where distance haze ends */
  apply(kind: Light, at: THREE.Vector3, scene: THREE.Scene, span: number, fogFar: number) {
    const p = PRESETS[kind];
    this.sun.color.set(p.sun); this.sun.intensity = p.sunI;
    this.hemi.color.set(p.sky); this.hemi.groundColor.set(p.ground); this.hemi.intensity = p.fillI;
    scene.background = (this.textures[kind] ??= gradient(p.stops));
    const fog = scene.fog as THREE.Fog; fog.color.set(p.fog); fog.near = fogFar * 0.4; fog.far = fogFar;
    const d = span / 28;
    this.sun.position.set(at.x - 32 * d, at.y + 38 * d, at.z + 26 * d);
    this.sun.target.position.copy(at);
    const sc = this.sun.shadow.camera;
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 0.5 * d; sc.far = 300 * d; sc.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05 * Math.min(2, d);
  }
}
