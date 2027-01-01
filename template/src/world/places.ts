// Real places. Each one is a 360-degree photograph (Poly Haven, CC0) with its full range of light, so it is the background
// and the light at once: the ground and the walls are put back at their real distance, characters throw shadows on the
// photographed ground, and the sun in the photograph is the sun of the scene.
import * as THREE from "three";
import { staticFile } from "../lib/asset";
import { DOME_GLSL, domeUniforms } from "../stage/dome";

export type Place = {
  file: string;
  /** degrees: turns the photograph so the best view lies at -z, where cameras look */
  turn: number;
  /** height of the lens above the ground in units (an adult is 5), and the distance at which walls and trees stand */
  tall: number; reach: number;
  /** 1 = a sunny day. Lower is darker: 0.2 for a room at night */
  level: number;
  /** colour of the light, for turning day into moonlight */
  tint?: [number, number, number];
  /** 0 to 1: how much of the light comes from one side, as from the sun or a window (found in the photograph when missing) */
  sun?: number;
  /** the sky was cut out (fetch_places.py --sky): things farther away than `reach` stand behind the houses, and the sky can be coloured */
  sky?: boolean; skyTint?: [number, number, number];
  /** nothing in the photograph gets brighter than this: turns windows to dusk in a night room */
  cap?: number;
  /** light on the people and props when it should differ from `level` */
  people?: number;
  /** how light the photograph is on its own, 1 = automatic */
  photo?: number;
};
type Loaded = { place: Place; photo: THREE.Texture; fold: number; env: THREE.Texture; sunDir: THREE.Vector3; sunColor: THREE.Color; mask: THREE.Texture; roof: Float32Array | null; small: Float32Array; mean: number; share: number; used: number };

// like on a film set: the place and the people are each exposed for the camera, and the main light stays on the faces
const PLACE_LEVEL = 0.2, SOFT = 0.62, KEY = 2.7;
const KEEP = 4, EW = 512, EH = 256;
const PHOTO = `uniform sampler2D photo;uniform vec3 lens;uniform vec3 gain,skyGain;uniform float cap;uniform sampler2D mask;uniform float cut;uniform float turn,fold;
vec3 shot(vec3 p){vec3 d=normalize(p-lens);float c=cos(turn),s=sin(turn);d=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);
 vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);vec3 x=pow(textureLod(photo,uv,0.).rgb,vec3(2.2));float sky=textureLod(mask,uv,0.).r;if(cut>.5&&sky>.5)discard;vec3 col=fold*x/max(1.-x,.004)*mix(gain,skyGain,sky);vec3 top=cap*mix(vec3(1.),gain/max(gain.g,1e-6),.9);return top*(1.-exp(-col/top));}`;

/** finds the sun in the small copy of the photograph, measures it and takes it out */
const study = (small: Float32Array) => {
  const lum = (k: number) => small[k] * 0.2126 + small[k + 1] * 0.7152 + small[k + 2] * 0.0722;
  const dirOf = (x: number, y: number) => { const v = ((y + 0.5) / EH - 0.5) * Math.PI, u = ((x + 0.5) / EW - 0.5) * 2 * Math.PI; return new THREE.Vector3(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)); };
  const upper: number[] = []; for (let y = EH / 2; y < EH; y++) for (let x = 0; x < EW; x += 3) upper.push(lum((y * EW + x) * 4));
  upper.sort((a, b) => a - b); const cap = Math.max(upper[Math.floor(upper.length * 0.9)] * 3, 1e-4);
  const sunDir = new THREE.Vector3(), sun = [0, 0, 0]; let sky = 0;
  for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) {
    const k = (y * EW + x) * 4, l = lum(k), d = dirOf(x, y), solid = (2 * Math.PI / EW) * (Math.PI / EH) * Math.cos(((y + 0.5) / EH - 0.5) * Math.PI);
    if (d.y > 0.05 && l > cap) { const over = 1 - cap / l; for (let c = 0; c < 3; c++) { sun[c] += small[k + c] * over * solid; small[k + c] *= 1 - over; } sunDir.addScaledVector(d, l * over * solid); }
    if (d.y > 0) sky += Math.min(l, cap) * d.y * solid;
  }
  return { sunDir: sunDir.lengthSq() ? sunDir.normalize() : new THREE.Vector3(0.4, 0.8, 0.4).normalize(), sun, sky };
};

const lumAt = (s: Float32Array, k: number) => s[k] * 0.2126 + s[k + 1] * 0.7152 + s[k + 2] * 0.0722;
const average = (s: Float32Array) => { let sum = 0, w = 0; for (let y = 0; y < EH; y++) { const c = Math.cos(((y + 0.5) / EH - 0.5) * Math.PI); for (let x = 0; x < EW; x++) { sum += lumAt(s, (y * EW + x) * 4) * c; w += c; } } return Math.max(sum / w, 1e-5); };
const NO_SKY = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NO_SKY.needsUpdate = true;
/** how high the houses reach in every direction (radians above the horizon) */
const roofs = (img: ImageBitmap) => {
  const cv = new OffscreenCanvas(EW, EH), g = cv.getContext("2d")!; g.drawImage(img, 0, 0, EW, EH); const d = g.getImageData(0, 0, EW, EH).data;
  return Float32Array.from({ length: EW }, (_, x) => { let y = EH / 2; while (y > 0 && d[(y * EW + x) * 4] < 128) y--; return (0.5 - y / EH) * Math.PI; });
};
const middles = new Map<string, number>();
/** typical brightness of the part of the photograph that the camera sees */
const middle = (s: Float32Array, turn: number) => {
  const key = `${s[0]}${s[999]}@${turn}`; if (middles.has(key)) return middles.get(key)!;
  const all: number[] = [], mid = Math.round((0.25 - turn / 360) * EW);
  for (let y = Math.round(EH * 0.42); y < EH * 0.66; y++) for (let x = mid - 34; x < mid + 34; x++) all.push(Math.log(lumAt(s, (y * EW + ((x % EW) + EW) % EW) * 4) + 1e-5));
  const m = Math.exp(all.reduce((a, b) => a + b, 0) / all.length); middles.set(key, m); return m;
};

export class Places {
  root = new THREE.Group();
  on: Loaded | null = null;
  private ready = new Map<string, Loaded>();
  private clock = 0;
  private uniforms = { photo: { value: null as THREE.Texture | null }, lens: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, turn: { value: 0 }, fold: { value: 1 }, cap: { value: 40 }, skyGain: { value: new THREE.Vector3() }, mask: { value: NO_SKY as THREE.Texture } };
  private front: THREE.Mesh; private ground: THREE.Mesh; private walls: THREE.Mesh; private shade: THREE.Mesh; private catcher: THREE.ShadowMaterial;

  constructor() {
    const mat = (o: THREE.ShaderMaterialParameters, cut = 0) => new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, cut: { value: cut } }, side: THREE.DoubleSide,
      vertexShader: "varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}",
      fragmentShader: `varying vec3 wp;${PHOTO}void main(){gl_FragColor=vec4(shot(wp),1.);}`, ...o });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(1, 96), mat({})); this.ground.rotation.x = -Math.PI / 2;
    // straight up where houses stand, then a roof of sky
    const side = [[1, 0], [1, 1.2], [0.94, 1.7], [0.75, 2.15], [0.45, 2.42], [0, 2.5]].map(([x, y]) => new THREE.Vector2(x, y));
    this.walls = new THREE.Mesh(new THREE.LatheGeometry(side, 96), mat({ depthWrite: false })); this.walls.renderOrder = -10;
    // the same walls without the sky, solid: what is farther away hides behind the houses
    this.front = new THREE.Mesh(this.walls.geometry, mat({}, 1));
    this.catcher = new THREE.ShadowMaterial({ color: 0x000000 });
    this.catcher.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, domeUniforms);
      s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec3 wp;${DOME_GLSL}\nvoid main(){`)
        .replace("#include <tonemapping_fragment>", "gl_FragColor.a=1.-(1.-gl_FragColor.a)*mix(1.-.9*(1.-opacity),1.,domeOpen(wp,vec3(0.,1.,0.)));");
    };
    this.catcher.userData.lit = true;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), this.catcher); this.shade.rotation.x = -Math.PI / 2; this.shade.position.y = 0.015; this.shade.receiveShadow = true;
    this.root.add(this.front, this.walls, this.ground, this.shade); this.root.visible = false;
    for (const m of [this.front, this.walls, this.ground, this.shade]) { m.frustumCulled = false; m.userData.caster = false; }
  }
  has(place: Place) { return this.ready.has(place.file); }
  /** loads the photograph and works out its light; old ones are let go, because one fills about 130 MB */
  async load(R: THREE.WebGLRenderer, place: Place) {
    const seen = this.ready.get(place.file); if (seen) { seen.used = ++this.clock; return; }
    const t0 = performance.now(), file = (end: string) => fetch(staticFile(`lib/places/${place.file}.${end}`)).then((r) => { if (!r.ok) throw new Error(`Place ${place.file} is missing. Run "uv run tools/fetch_places.py ${place.file}"`); return r; });
    const [picture, light] = await Promise.all([file("jpg").then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: "flipY", colorSpaceConversion: "none" })), file("bin").then((r) => r.arrayBuffer())]);
    const photo = new THREE.Texture(picture); photo.flipY = false; photo.wrapS = THREE.RepeatWrapping; photo.minFilter = photo.magFilter = THREE.LinearFilter; photo.generateMipmaps = false;
    let mask: THREE.Texture = NO_SKY, roof: Float32Array | null = null;
    if (place.sky) {
      const blob = await file("sky.png").then((r) => r.blob()), img = await createImageBitmap(blob, { imageOrientation: "flipY", colorSpaceConversion: "none" });
      mask = new THREE.Texture(img); mask.flipY = false; mask.wrapS = THREE.RepeatWrapping; mask.minFilter = mask.magFilter = THREE.LinearFilter; mask.generateMipmaps = false; mask.needsUpdate = true;
      roof = roofs(await createImageBitmap(blob));
    }
    const small = new Float32Array(light), fold = small[3]; for (let i = 3; i < small.length; i += 4) small[i] = 1;
    const { sunDir, sun, sky } = study(small);
    const tex = new THREE.DataTexture(small, EW, EH, THREE.RGBAFormat, THREE.FloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const gen = new THREE.PMREMGenerator(R), env = gen.fromEquirectangular(tex).texture; gen.dispose(); tex.dispose();
    const most = Math.max(...sun, 1e-6), sunLum = sun[0] * 0.2126 + sun[1] * 0.7152 + sun[2] * 0.0722, flat = sunLum * Math.max(0.15, sunDir.y), total = flat + sky;
    photo.needsUpdate = true; R.initTexture(photo); picture.close();
    this.ready.set(place.file, { place, photo, fold, env, sunDir, sunColor: new THREE.Color(sun[0] / most, sun[1] / most, sun[2] / most), mask, roof, small, mean: average(small), share: THREE.MathUtils.clamp(flat / total, 0.3, 0.7), used: ++this.clock });
    console.info(`place ${place.file}: sun ${Math.round(100 * flat / total)}% of the light, ${Math.round(THREE.MathUtils.radToDeg(Math.asin(sunDir.y)))} degrees high, ${Math.round(performance.now() - t0)} ms`);
    for (const [name, old] of [...this.ready].sort((a, b) => a[1].used - b[1].used).slice(0, Math.max(0, this.ready.size - KEEP))) { old.photo.dispose(); old.env.dispose(); this.ready.delete(name); }
  }
  /** show a loaded place, photographed from (x, z) */
  show(place: Place | null, x = 0, z = 14) {
    this.on = place ? this.ready.get(place.file) ?? null : null; this.root.visible = !!this.on;
    if (!this.on || !place) return;
    this.on.place = place;
    const u = this.uniforms, k = PLACE_LEVEL * place.level * (place.photo ?? 1) / middle(this.on.small, place.turn), t = place.tint ?? [1, 1, 1], r = place.reach;
    u.photo.value = this.on.photo; u.fold.value = this.on.fold; u.cap.value = place.cap ?? 40; u.lens.value.set(x, place.tall, z); u.gain.value.set(k * t[0], k * t[1], k * t[2]); u.turn.value = THREE.MathUtils.degToRad(place.turn);
    const s = place.skyTint ?? t; u.skyGain.value.set(k * s[0], k * s[1], k * s[2]); u.mask.value = this.on.mask; this.front.visible = !!place.sky;
    this.front.position.set(x, 0, z); this.front.scale.setScalar(r * 1.002);
    this.ground.position.set(x, 0, z); this.ground.scale.setScalar(r); this.walls.position.set(x, 0, z); this.walls.scale.setScalar(r);
    this.catcher.opacity = Math.min(0.85, place.sun ?? this.on.share);
  }
  /** the height of the photographed roofs in the direction of (px, pz), for something standing just behind their edge */
  roofAt(place: Place, x: number, z: number, px: number, pz: number) {
    const roof = this.ready.get(place.file)?.roof; if (!roof) return 14;
    const c = Math.cos(THREE.MathUtils.degToRad(place.turn)), s = Math.sin(THREE.MathUtils.degToRad(place.turn)), dx = px - x, dz = pz - z;
    const u = Math.atan2(c * dz - s * dx, c * dx + s * dz) / (2 * Math.PI) + 0.5;
    return place.tall + Math.tan(roof[Math.floor(u * EW) % EW]) * Math.hypot(dx, dz);
  }
  /** the photograph's own light falls on the characters */
  light(scene: THREE.Scene, sun: THREE.DirectionalLight, at: THREE.Vector3, span: number) {
    const on = this.on!, { place } = on, lit = place.people ?? place.level, share = place.sun ?? on.share, a = THREE.MathUtils.degToRad(place.turn), t = place.tint ?? [1, 1, 1];
    const d = on.sunDir, dir = new THREE.Vector3(Math.cos(a) * d.x - Math.sin(a) * d.z, d.y, Math.cos(a) * d.z + Math.sin(a) * d.x);
    dir.z = Math.max(Math.abs(dir.z), 0.45); dir.x = Math.sign(dir.x || 1) * Math.max(Math.abs(dir.x), 0.35); dir.y = THREE.MathUtils.clamp(dir.y, 0.6, 0.85); dir.normalize();
    scene.environment = on.env; scene.environmentRotation.set(0, -a, 0); scene.environmentIntensity = SOFT * lit / on.mean * (t[0] * 0.2126 + t[1] * 0.7152 + t[2] * 0.0722);
    sun.color.copy(on.sunColor).lerp(new THREE.Color(1, 1, 1), 0.5).multiply(new THREE.Color(...t)); sun.intensity = KEY * lit * share / 0.6;
    sun.position.copy(at).addScaledVector(dir, span * 2); sun.target.position.copy(at);
  }
}
