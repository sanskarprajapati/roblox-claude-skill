// Modular giant walls built from Kenney Retro Medieval tiles (1x1x1 stone cubes, scaled up).
// Pure builders: they return new Groups of InstancedMeshes; nothing is mutated. Load the tiles first with
// loadGlbs(WALL_TILES) and pass that record in. Coordinates: three.js, y up, the wall's outer face is toward -z
// for wallLine (people on top look out to -z).
import * as THREE from "three";
import { instanced, M4 } from "./glb";

export const WALL_TILES = ["kenney-medieval/wall", "kenney-medieval/battlement", "kenney-medieval/tower", "kenney-medieval/tower-top", "kenney-medieval/floor"] as const;
type Tiles = Record<string, THREE.Group>;

export type WallLineOpts = {
  x0: number; x1: number; z: number;   // runs along x from x0 to x1 at depth z
  tiles: number;                       // height in tiles
  s: number;                           // tile size (world units per tile)
  depth?: number;                      // thickness in tiles (default 2)
  gate?: { x: number; w: number; h: number }; // opening centred at x, w wide, h tall (world units)
  battlements?: boolean;               // crenellations on the outer edge of the top
  towersEvery?: number;                // round towers every N tiles (0 = none)
};

/** a straight wall with an optional gate opening (fill it with props/gate_leaf), battlements and towers */
export const wallLine = (T: Tiles, o: WallLineOpts) => {
  const depth = o.depth ?? 2, s = o.s, n = Math.round((o.x1 - o.x0) / s);
  const block: THREE.Matrix4[] = [], bat: THREE.Matrix4[] = [], tow: THREE.Matrix4[] = [], towTop: THREE.Matrix4[] = [];
  for (let i = 0; i < n; i++) {
    const x = o.x0 + (i + 0.5) * s;
    const inGate = o.gate && Math.abs(x - o.gate.x) < o.gate.w / 2;
    for (let j = 0; j < o.tiles; j++) {
      if (inGate && (j + 1) * s <= o.gate!.h + 0.01) continue;
      for (let d = 0; d < depth; d++) block.push(M4(x, j * s, o.z + (d + 0.5) * s, 0, s));
    }
    if (o.battlements !== false) bat.push(M4(x, o.tiles * s, o.z + 0.5 * s, Math.PI, s));
    if (o.towersEvery && i % o.towersEvery === 0 && !inGate) {
      for (let j = 0; j < o.tiles + 1; j++) tow.push(M4(x, j * s, o.z - 0.2 * s, 0, s * 1.6));
      towTop.push(M4(x, (o.tiles + 1) * s, o.z - 0.2 * s, 0, s * 1.6));
    }
  }
  const g = new THREE.Group(); g.name = "wall";
  g.add(instanced(T["kenney-medieval/wall"], block));
  if (bat.length) g.add(instanced(T["kenney-medieval/battlement"], bat));
  if (tow.length) { g.add(instanced(T["kenney-medieval/tower"], tow)); g.add(instanced(T["kenney-medieval/tower-top"], towTop)); }
  return g;
};

/** a circular wall of radius r around (cx, cz): `tiles` high, tile size s; optional gaps at angles (radians) */
export const wallRing = (T: Tiles, cx: number, cz: number, r: number, tiles: number, s: number, gaps: number[] = []) => {
  const n = Math.max(12, Math.round((2 * Math.PI * r) / s));
  const block: THREE.Matrix4[] = [], bat: THREE.Matrix4[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gaps.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < (s * 0.6) / r)) continue;
    const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, sx: [number, number, number] = [(2 * Math.PI * r) / n * 1.04, s, s];
    for (let j = 0; j < tiles; j++) block.push(M4(x, j * s, z, a, sx));
    bat.push(M4(x, tiles * s, z, a, sx));
  }
  const g = new THREE.Group(); g.name = "ring";
  g.add(instanced(T["kenney-medieval/wall"], block), instanced(T["kenney-medieval/battlement"], bat));
  return g;
};
