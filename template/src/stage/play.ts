// Plays the shots on one live stage. A film frame is the average of several passes, each at a slightly different moment,
// lens position and sun position. That gives motion blur, depth of field, soft shadows and smooth edges in one go.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { World } from "../world/world";
import type { Kit } from "../world/kit";
import type { Place } from "../world/places";
import { C } from "../shots/h";
import { shotFn } from "../shots/index";
import { ROWS } from "../data";
import { FPS } from "../config";
import { cameraProgress, flows, playingAt, whipTurn, WHIP } from "../lib/timeline";
import { Finish } from "./finish";
import { Dome } from "./dome";
import { adopt, lightTown } from "./light";

const SHUTTER = 0.5, WHIP_SHUTTER = 1;   // share of a frame during which the shutter is open
const WHIP_PASSES = 3;                   // times more passes while the camera swings, so the blur has no stripes
const SUN_SIZE = 0.022;                  // bigger sun = softer shadow edges
const MAX_BLUR = 40;                     // px at 1080 wide
const halton = (i: number, b: number) => { let f = 1, x = 0; while (i) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };

export class Stage {
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera();
  private finish: Finish; private dome: Dome; private world: World;
  private hidden = new Map<number, Set<unknown>>();
  private studioLight: THREE.Texture;

  constructor(private R: THREE.WebGLRenderer, kit: Kit, private W: number, private H: number) {
    R.autoClear = false; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
    this.finish = new Finish(R, W, H); this.dome = new Dome(R); this.world = new World(kit);
    this.scene.add(this.world.root); this.scene.fog = new THREE.Fog(0xd2ecfb, 200, 900);
    this.studioLight = this.scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
  }
  light() { return lightTown(this.R, this.world.town.root); }

  /** run a shot's function for one moment (frame can be a fraction) */
  private pose(i: number, frame: number) {
    const row = ROWS[i], c = new C(this.world, row, Math.max(0, (frame - row.f0) / FPS), (row.f1 - row.f0) / FPS, frame / FPS);
    c.camK = cameraProgress(ROWS, i, frame); c.flow = flows(ROWS, i);
    this.world.reset(); shotFn(row.n)(c);
    c.eye.y = Math.max(c.eye.y, 0.6);
    return c;
  }
  private blockers(i: number) {
    if (!this.hidden.has(i)) {
      const { f0, f1 } = ROWS[i], poses = [0, 0.25, 0.5, 0.75, 1].map((u) => this.pose(i, f0 + (f1 - 1 - f0) * u));
      this.hidden.set(i, poses[0].clearView ? this.world.town.inTheWay(poses) : new Set());
    }
    return this.hidden.get(i)!;
  }
  /** aim the camera through one point of the lens; returns the blur reach and the focus distance */
  private aim(c: C, turn: number, frame: number, p: number, n: number) {
    const cam = this.cam, { W, H } = this, f = Math.floor(frame), blurScale = W / 1080;
    Object.assign(cam, { fov: c.fov, near: c.near, far: c.far, aspect: W / H });
    const shake = new THREE.Vector3(Math.sin(f * 13.1), Math.sin(f * 7.7 + 1), Math.sin(f * 9.3 + 2) * 0.5).multiplyScalar(c.shake);
    cam.up.set(0, 1, 0); cam.position.copy(c.eye).add(shake); cam.lookAt(c.look); if (turn) cam.rotateOnWorldAxis(cam.up, turn); if (c.roll) cam.rotateZ(c.roll);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const half = Math.tan(c.fov * Math.PI / 360) * cam.aspect, fwd = cam.getWorldDirection(new THREE.Vector3());
    const focus = Math.max(0.3, (c.focus ?? c.look).clone().sub(c.eye).applyAxisAngle(cam.up, turn).dot(fwd)), lens = c.blur * focus * 2 * half / 1080;
    const [u, v, a, b] = [2, 3, 5, 7].map((k) => (halton(p + 1, k) + 0.5 / n) % 1), r = lens * Math.sqrt(a), x = r * Math.cos(6.2832 * b), y = r * Math.sin(6.2832 * b);
    const P = cam.projectionMatrix.elements, side = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    cam.position.addScaledVector(side, x).addScaledVector(up, y); cam.updateMatrixWorld();
    P[8] += (u - 0.5) * 2 / W - x * P[0] / focus; P[9] += (v - 0.5) * 2 / H - y * P[5] / focus;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    return { reach: c.blur * focus * blurScale, focus };
  }
  private softSun(p: number) {
    const sun = this.world.sky.sun, d = sun.position.clone().sub(sun.target.position), L = d.length(), x = new THREE.Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x).normalize();
    const a = 6.2832 * halton(p + 1, 2), q = SUN_SIZE * L * Math.sqrt(halton(p + 1, 3));
    sun.position.addScaledVector(x, q * Math.cos(a)).addScaledVector(y, q * Math.sin(a));
  }
  private pass(i: number, frame: number, p: number, n: number, share: number) {
    const { world, scene, R } = this, hidden = this.blockers(i), c = this.pose(i, frame);
    c.runAfter(); world.town.hide(hidden); world.finish(c, scene);
    const night = c.lightKind === "night";
    if (!world.wanted) { scene.environment = this.studioLight; scene.environmentRotation.set(0, 0, 0); scene.environmentIntensity = night ? 0.3 : 0.35; }
    adopt(world.root, world.town.root);
    const { reach, focus } = this.aim(c, whipTurn(ROWS, i, frame), frame, p, n);
    if (n > 1) this.softSun(p);
    const r = Math.min(45, Math.max(9, c.eye.distanceTo(c.look) * 0.8));
    this.dome.look(scene, halton(p + 1, 2), halton(p + 1, 3), c.look, r);
    R.shadowMap.needsUpdate = true; R.setRenderTarget(this.finish.passRT); R.setClearColor(0, 1); R.clear(); R.render(scene, this.cam);
    this.finish.add(share, reach * (n > 1 ? 1.5 / Math.sqrt(n) : 1), focus, MAX_BLUR * this.W / 1080, this.cam, p, { exposure: c.exposure, bloom: c.bloom, warm: night ? Math.min(c.warm, 0.15) : c.warm, punch: c.punch });
  }
  /** loads the real places that the shots around these frames need */
  async ready(from: number, to = from) {
    for (const i of new Set([from, to].flatMap((f) => playingAt(ROWS, Math.max(0, Math.min(f, ROWS[ROWS.length - 1].f1 - 1))).map((x) => x.i)))) {
      if (!this.placeOf.has(i)) { this.pose(i, ROWS[i].f0); this.placeOf.set(i, this.world.wanted?.place ?? null); }
      const p = this.placeOf.get(i); if (p) await this.world.places.load(this.R, p);
    }
  }
  private placeOf = new Map<number, Place | null>();
  /** draw one film frame on the canvas, averaged over n passes */
  shoot(frame: number, n: number) {
    const on = playingAt(ROWS, frame), whipping = ROWS.some((r) => r.join === "whip" && Math.abs(frame - r.f0) < WHIP);
    const shutter = n === 1 ? 0 : whipping ? WHIP_SHUTTER : SHUTTER, total = whipping && n > 1 ? n * WHIP_PASSES : n;
    this.finish.begin();
    for (const { i, weight } of on) {
      const k = on.length > 1 && total > 1 ? Math.max(2, Math.ceil(total * 0.75)) : total;
      for (let p = 0; p < k; p++) this.pass(i, frame + shutter * (p + 0.5) / k, p, k, weight / k);
    }
    this.finish.end();
  }
  info() { return { ...this.R.info.memory, triangles: this.R.info.render.triangles }; }
}
