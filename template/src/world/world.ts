// The stage every shot draws on: town, cast, background people, props, particles, air motes, light.
// Each frame: reset() hides and re-poses everything, the shot function places what it needs, finish() lights it.
import * as THREE from "three";
import type { Kit } from "./kit";
import { Town } from "./town";
import { Rooms, type RoomName } from "./rooms";
import { Places, type Place } from "./places";
import { PLACES } from "../places";
import { Sky, type Light } from "./sky";
import { Air, type AirKind } from "./air";
import { ContactShadows } from "./shadows";
import { Avatar } from "../lib/avatar";
import { Fx } from "../lib/fx";
import { prep } from "../lib/glb";
import { fit, saveT, loadT } from "../lib/build";
import type { Stage } from "../lib/ctx";
import { CAST_AVATARS, CROWD_AVATARS, CROWD_SIZE } from "../config";

/** what finish() needs from the shot */
export type Look = {
  eye: THREE.Vector3; look: THREE.Vector3; e0: THREE.Vector3; l0: THREE.Vector3; t: number; lightKind: Light | undefined;
  lightAt: THREE.Vector3; span: number; fogFar: number; airKinds: AirKind[]; airK: number;
};
/** hand-held / placeable props: name -> [library model, size in world units, measured axis] */
const PROPS: Record<string, [string, number, "x" | "y" | "z" | "max"]> = {
  bush: ["polypizza/bush", 3, "y"], mailbox: ["polypizza/mailbox", 3.6, "y"], bench: ["polypizza/bench_yellow", 6, "x"],
};

export class World implements Stage {
  root = new THREE.Group();
  cast: Record<string, Avatar> = {};
  fx = new Fx();
  air = new Air();
  sky = new Sky();
  town: Town; rooms: Rooms; places = new Places();
  /** the place the current shot asked for, and where it is photographed from */
  wanted: { place: Place; x: number; z: number } | null = null;
  private shadows = new ContactShadows();
  private props: Record<string, THREE.Group> = {};
  private made: Record<string, THREE.Group> = {};

  constructor(public kit: Kit) {
    this.town = new Town(kit); this.rooms = new Rooms(kit);
    this.root.add(this.town.root, this.rooms.root, this.places.root, this.sky.hemi, this.sky.sun, this.sky.sun.target, this.fx.root, this.air.root, this.shadows.root);
    for (const [alias, name] of Object.entries(CAST_AVATARS)) this.addActor(alias, name);
    for (let i = 0; i < CROWD_SIZE; i++) this.addActor("x" + i, CROWD_AVATARS[i % CROWD_AVATARS.length]);
  }
  private addActor(alias: string, avatar: string) {
    const a = new Avatar(this.kit.avatars[avatar], this.kit.faces); a.root.userData.avatar = avatar; this.cast[alias] = a; this.root.add(a.root);
  }
  actor(alias: string) {
    const a = this.cast[alias];
    if (!a) throw new Error(`Unknown character "${alias}". Add it to CAST_AVATARS in src/config.ts`);
    return a;
  }
  baseHeight(who: string) { const name = CAST_AVATARS[who] ?? who; return this.kit.avatars[name]?.height ?? 1; }
  /** a library prop by name; "bush#2" gives an extra copy */
  p(name: string) {
    if (this.props[name]) return this.props[name];
    const def = PROPS[name.split("#")[0]];
    if (!def) throw new Error(`Unknown prop "${name}". Add it to PROPS in src/world/world.ts`);
    const g = fit(this.kit.m[def[0]], def[1], def[2]); prep(g); g.name = name; this.props[name] = g; this.root.add(g); g.traverse(saveT);
    return g;
  }
  /** a custom object built once by `factory` (signs, balloons, shapes), then reused every frame it is asked for */
  make(key: string, factory: () => THREE.Object3D) {
    let g = this.made[key];
    if (!g) { g = new THREE.Group(); g.add(factory()); this.made[key] = g; this.root.add(g); g.traverse(saveT); }
    g.visible = true; return g;
  }
  /** show an indoor set instead of the town */
  room(name: RoomName | null) { this.rooms.show(name); this.town.root.visible = !name; }
  /** film in a real place instead of the built town */
  place(name: string, x = 0, z = 14, change: Partial<Place> = {}) {
    const p = PLACES[name]; if (!p) throw new Error(`Unknown place "${name}". Add it to src/places.ts. There are: ${Object.keys(PLACES).join(", ")}`);
    this.wanted = { place: { ...p, ...change }, x, z }; this.rooms.show(null); this.town.root.visible = false;
  }
  reset() {
    this.room(null); this.wanted = null;
    for (const [alias, a] of Object.entries(this.cast)) {
      a.root.scale.setScalar(this.baseHeight(a.root.userData.avatar ?? alias)); a.rest(); a.root.visible = false; a.face("happy"); a.root.rotation.set(0, 0, 0);
      a.restoreSkin();
    }
    for (const g of [...Object.values(this.props), ...Object.values(this.made)]) {
      g.traverse(loadT); g.visible = false; if (g.parent !== this.root) this.root.add(g);
    }
    this.fx.reset(); this.air.reset();
  }
  finish(c: Look, scene: THREE.Scene) {
    this.town.tintClouds(c.lightKind ?? "day");
    this.shadows.update(Object.values(this.cast));
    this.air.fill(c.e0, c.l0, c.t, c.airKinds, c.airK);
    this.sky.apply(c.lightKind ?? "day", c.lightAt, scene, c.span, c.fogFar);
    const w = this.wanted; this.places.show(w?.place ?? null, w?.x, w?.z); this.shadows.root.visible = !w;
    if (w) { this.sky.hemi.intensity = 0; scene.background = null; (scene.fog as THREE.Fog).near = 5000; (scene.fog as THREE.Fog).far = 9000; this.places.light(scene, this.sky.sun, c.lightAt, c.span); }
  }
}
