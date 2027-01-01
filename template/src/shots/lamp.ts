// One warm point light shared by all shots. It always exists (so materials compile once) and is off unless a shot asks.
import * as THREE from "three";
import type { C, V3 } from "./h";

const light = new THREE.PointLight(0xffffff, 0, 0, 1.8);
export const resetLamp = (c: C) => { if (light.parent !== c.world.root) c.world.root.add(light); light.intensity = 0; };
export const lamp = (_c: C, p: V3, intensity: number, color = 0xffffff) => { light.position.set(...p); light.intensity = intensity; light.color.set(color); };
