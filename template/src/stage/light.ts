// Light once: how much open sky reaches every point of the town is worked out one time, stored in public/light, and only
// looked up while filming. Things that move get their soft shade from one extra sky direction per pass (see dome.ts).
import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { staticFile } from "../lib/asset";
import { domeUniforms, DOME_GLSL } from "./dome";

const DIRECTIONS = 192;
const MAX_EDGE = 1.8;               // stored light needs points close enough to hold a gradient (units)
const MAX_TRIANGLES = 24000;        // a model this dense already has enough points
const TEX_W = 2048;
/** the lawn and street are two triangles, so their light is a picture seen from above: x0, z0, width, depth */
const GROUND = { x: -140, z: -110, w: 280, d: 180, px: 1120, pz: 720 };
const SKY_LOW = new THREE.Vector3(0.34, 0.27, 0.24);   // colour of fully shaded corners: warm, never black

const groundSky = { value: null as THREE.Texture | null };
const shared = { ...domeUniforms, groundSky, skyLow: { value: SKY_LOW }, groundBox: { value: new THREE.Vector4(GROUND.x, GROUND.z, GROUND.w, GROUND.d) } };

type Kind = "moving" | "stored" | "leaf" | "ground";
/** adds stored light, soft shade and a little colour variation to a normal three.js material */
const patch = (m: THREE.MeshStandardMaterial, kind: Kind) => {
  const before = m.onBeforeCompile, points = kind === "stored" || kind === "leaf";
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r); Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 wp,wn;${points ? "attribute float skyLight;varying float vSky;" : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);vec3 n=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
#endif
wp=(modelMatrix*q).xyz;wn=mat3(modelMatrix)*n;}${points ? "vSky=skyLight;" : ""}`);
    const sky = { moving: "1.", stored: "vSky", leaf: "(.35+.65*vSky)", ground: "texture2D(groundSky,(wp.xz-groundBox.xy)/groundBox.zw).r" }[kind];
    const pars = THREE.ShaderChunk.lights_physical_pars_fragment.replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );",
      "reflectedLight.directDiffuse += (irradiance + .55 * saturate(-dot(geometryNormal, directLight.direction)) * directLight.color) * BRDF_Lambert( material.diffuseColor );");
    if (kind === "leaf") s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_pars_fragment>", pars);   // sun shines through leaves
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 wp,wn;${points ? "varying float vSky;" : ""}uniform sampler2D groundSky;uniform vec4 groundBox;uniform vec3 skyLow;\n${DOME_GLSL}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${kind === "moving" ? "" : "diffuseColor.rgb*=.9+.13*n3(wp*.16)+.07*n3(wp*.9);"}`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>\n{float open=clamp(${sky},0.,1.)*domeOpen(wp,normalize(wn));vec3 tone=mix(skyLow,vec3(1.),open);reflectedLight.indirectDiffuse*=tone;reflectedLight.indirectSpecular*=tone;}`);
  };
  m.customProgramCacheKey = () => `town-${kind}`;
  m.userData.lit = true; m.needsUpdate = true;
  return m;
};

/** every new material in the scene joins the lighting, so shots can add anything without thinking about it */
export const adopt = (root: THREE.Object3D, still: THREE.Object3D) => root.traverse((o) => {
  const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats as THREE.MeshStandardMaterial[]) if (m.isMeshStandardMaterial && !m.userData.lit) patch(m, "moving");
  if (mesh.userData.caster === undefined) {
    let p: THREE.Object3D | null = mesh; while (p && p !== still) p = p.parent;
    mesh.userData.caster = !p && mesh.castShadow && !mats.some((m) => m.transparent);
    if (mesh.userData.caster) mesh.layers.enable(1);
  }
});

type Part = { mesh: THREE.Mesh; from: number; count: number };
const leafy = (o: THREE.Object3D | null): boolean => !!o && (/tree|bush/i.test(o.name) || leafy(o.parent));
const isGround = (m: THREE.Mesh) => m.geometry.type === "PlaneGeometry";

/** split the town's meshes into points that can hold light */
const prepare = (town: THREE.Object3D) => {
  const fine = new Map<string, THREE.BufferGeometry>(), mats = new Map<string, THREE.Material>();
  const own = (m: THREE.Material, kind: Kind) => {
    const key = m.uuid + kind;
    if (!mats.has(key)) mats.set(key, (m as THREE.MeshStandardMaterial).isMeshStandardMaterial ? patch(m.clone() as THREE.MeshStandardMaterial, kind) : m);
    return mats.get(key)!;
  };
  const swap = (mesh: THREE.Mesh, kind: Kind) => { mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => own(m, kind)) : own(mesh.material, kind); };
  const parts: Part[] = []; let total = 0;
  town.updateMatrixWorld(true);
  const scale = new THREE.Vector3(), here = new THREE.Vector3();
  town.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    if (isGround(mesh)) { swap(mesh, "ground"); return; }
    mesh.getWorldPosition(here);
    if (!mesh.castShadow || Math.abs(here.x) > 150) return;
    mesh.getWorldScale(scale);
    const size = Math.max(scale.x, scale.y, scale.z), key = `${mesh.geometry.uuid}@${Math.round(Math.log2(size) * 2)}`;
    if (!fine.has(key)) {
      const g = mesh.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
      fine.set(key, tris > MAX_TRIANGLES || g.groups.length ? g : new TessellateModifier(MAX_EDGE / size, 5).modify(g));
    }
    const src = fine.get(key)!, g = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a);
    g.setIndex(src.index); src.groups.forEach((x) => g.addGroup(x.start, x.count, x.materialIndex));
    mesh.geometry = g; swap(mesh, leafy(mesh) ? "leaf" : "stored");
    const count = g.attributes.position.count; parts.push({ mesh, from: total, count }); total += count;
  });
  return { parts, total };
};

const halton = (i: number, b: number) => { let f = 1, x = 0; while (i) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
const QUAD = "in vec3 position;out vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);}";
const GATHER = `precision highp float;precision highp sampler2D;in vec2 uv0;out vec4 o;uniform sampler2D P,N,D;uniform mat4 M;uniform vec3 dir;
void main(){vec4 p=texture(P,uv0);vec3 n=texture(N,uv0).xyz;float w=max(dot(n,dir),0.)+.02;vec4 q=M*vec4(p.xyz+n*.14+dir*.05,1.);vec3 s=q.xyz*.5+.5;
float vis=0.;vec2 e=1./vec2(textureSize(D,0));for(int i=0;i<4;i++)vis+=step(s.z-.0002,texture(D,s.xy+e*(vec2(i&1,i>>1)-.5)).r)*.25;o=vec4(vis*w,w,0,1);}`;

const dataTex = (a: Float32Array, w: number, h: number) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

/** look at the town from many sky directions and count, for every point, how often it can be seen */
const gather = (R: THREE.WebGLRenderer, town: THREE.Object3D, P: Float32Array, N: Float32Array, w: number, h: number, show: (m: THREE.Mesh) => boolean) => {
  const S = 4096, depth = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.FloatType) });
  depth.depthTexture!.minFilter = depth.depthTexture!.magFilter = THREE.NearestFilter;
  const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const cam = new THREE.OrthographicCamera(-150, 150, 150, -150, 1, 900), scene = new THREE.Scene(), flat = new THREE.Camera(), quad = new THREE.Scene();
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const hidden: THREE.Object3D[] = []; town.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible && !show(m)) { m.visible = false; hidden.push(m); } });
  const parent = town.parent; scene.add(town);
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: GATHER, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { P: { value: dataTex(P, w, h) }, N: { value: dataTex(N, w, h) }, D: { value: depth.depthTexture }, M: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector3() } } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tri = new THREE.Mesh(g, mat); tri.frustumCulled = false; quad.add(tri);
  R.setRenderTarget(sum); R.setClearColor(0, 0); R.clear();
  for (let i = 0; i < DIRECTIONS; i++) {
    const y = 0.06 + 0.94 * halton(i + 1, 2), a = 6.2832 * halton(i + 1, 3), r = Math.sqrt(1 - y * y), dir = mat.uniforms.dir.value.set(r * Math.cos(a), y, r * Math.sin(a));
    cam.position.set(0, 0, -25).addScaledVector(dir, 450); cam.up.set(0, y > 0.99 ? 0 : 1, y > 0.99 ? 1 : 0); cam.lookAt(0, 0, -25); cam.updateMatrixWorld();
    R.setRenderTarget(depth); R.clear(); R.render(scene, cam);
    mat.uniforms.M.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    R.setRenderTarget(sum); R.render(quad, flat);
  }
  const out = new Float32Array(w * h * 4); R.readRenderTargetPixels(sum, 0, 0, w, h, out);
  hidden.forEach((m) => { m.visible = true; }); if (parent) parent.add(town); else scene.remove(town);
  for (const x of [depth, sum, mat.uniforms.P.value, mat.uniforms.N.value, mat, g]) x.dispose();
  return out;
};
const toBytes = (a: Float32Array, n: number) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = Math.round(255 * Math.min(1, a[i * 4] / Math.max(1e-4, a[i * 4 + 1]))); return b; };

const work = (R: THREE.WebGLRenderer, town: THREE.Object3D, parts: Part[], total: number) => {
  const h = Math.ceil(total / TEX_W), P = new Float32Array(TEX_W * h * 4), N = new Float32Array(TEX_W * h * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { mesh, from, count } of parts) {
    const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal; nm.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(P, (from + i) * 4);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (from + i) * 4);
    }
  }
  const solid = (m: THREE.Mesh) => m.castShadow;
  const points = toBytes(gather(R, town, P, N, TEX_W, h, solid), total);
  const { px, pz } = GROUND, GP = new Float32Array(px * pz * 4), GN = new Float32Array(px * pz * 4);
  for (let j = 0; j < pz; j++) for (let i = 0; i < px; i++) { const k = (j * px + i) * 4; GP[k] = GROUND.x + (i + 0.5) / px * GROUND.w; GP[k + 1] = 0.05; GP[k + 2] = GROUND.z + (j + 0.5) / pz * GROUND.d; GN[k + 1] = 1; }
  const ground = toBytes(gather(R, town, GP, GN, px, pz, solid), px * pz);
  const all = new Uint8Array(total + ground.length); all.set(points); all.set(ground, total); return all;
};

/** changes when the town changes, so old light is never used on a new town */
const fingerprint = (parts: Part[], total: number) => {
  let h = 2166136261; const mix = (x: number) => { h = Math.imul(h ^ (Math.round(x * 100) | 0), 16777619); };
  mix(DIRECTIONS); mix(total); parts.forEach(({ mesh, count }) => { mix(count); mesh.matrixWorld.elements.forEach(mix); });
  return (h >>> 0).toString(16);
};

/** loads the stored light, or works it out once and saves it */
export const lightTown = async (R: THREE.WebGLRenderer, town: THREE.Object3D) => {
  const started = performance.now(), { parts, total } = prepare(town), file = `light/town_${fingerprint(parts, total)}.bin`, size = total + GROUND.px * GROUND.pz;
  const res = await fetch(staticFile(file)); let data = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  const stored = data?.length === size;
  if (!stored) { data = work(R, town, parts, total); await fetch(`/save?to=public/${file}`, { method: "POST", body: data as unknown as BodyInit }); }
  for (const { mesh, from, count } of parts) mesh.geometry.setAttribute("skyLight", new THREE.BufferAttribute(data!.subarray(from, from + count), 1, true));
  const g = new THREE.DataTexture(data!.slice(total), GROUND.px, GROUND.pz, THREE.RedFormat, THREE.UnsignedByteType);
  g.minFilter = g.magFilter = THREE.LinearFilter; g.unpackAlignment = 1; g.needsUpdate = true; groundSky.value = g;
  console.info(`light ${stored ? "loaded" : "stored"}: ${total} points, ${Math.round(performance.now() - started)} ms`);
};
