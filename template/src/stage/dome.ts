// Soft shade from things that move. Each pass looks at the moving things from one more sky direction; averaged over the
// passes of a frame this gives the soft contact shade that a real sky gives. Only moving things are drawn here (layer 1).
import * as THREE from "three";

const SIZE = 1024;
export const domeUniforms = { domeMap: { value: null as THREE.Texture | null }, domeMat: { value: new THREE.Matrix4() }, domeDir: { value: new THREE.Vector3(0, 1, 0) } };
export const DOME_GLSL = `uniform sampler2D domeMap;uniform mat4 domeMat;uniform vec3 domeDir;
float domeOpen(vec3 p,vec3 n){float f=max(dot(n,domeDir),0.)*2.;vec4 q=domeMat*vec4(p+n*.09+domeDir*.03,1.);vec3 s=q.xyz*.5+.5;
if(any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998)))||s.z>.999)return 1.;
vec2 e=vec2(1./${SIZE}.),b=s.xy/e-.5,w=fract(b);b=(floor(b)+.5)*e;float z=s.z-.0006;
vec4 v=vec4(step(z,texture2D(domeMap,b).r),step(z,texture2D(domeMap,b+vec2(e.x,0)).r),step(z,texture2D(domeMap,b+vec2(0,e.y)).r),step(z,texture2D(domeMap,b+e).r));
return 1.-f*(1.-mix(mix(v.x,v.y,w.x),mix(v.z,v.w,w.x),w.y));}`;

export class Dome {
  private rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthTexture: new THREE.DepthTexture(SIZE, SIZE, THREE.FloatType) });
  private cam = new THREE.OrthographicCamera();
  private mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  constructor(private R: THREE.WebGLRenderer) {
    this.rt.depthTexture!.minFilter = this.rt.depthTexture!.magFilter = THREE.NearestFilter;
    this.cam.layers.set(1); domeUniforms.domeMap.value = this.rt.depthTexture;
  }
  /** u, v: two numbers 0..1 that pick the sky direction; r: half-size of the area around `at` that gets soft shade */
  look(scene: THREE.Scene, u: number, v: number, at: THREE.Vector3, r: number) {
    const y = 0.12 + 0.88 * u, a = 6.2832 * v, s = Math.sqrt(1 - y * y), dir = domeUniforms.domeDir.value.set(s * Math.cos(a), y, s * Math.sin(a)), c = this.cam;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 }); c.updateProjectionMatrix();
    c.position.copy(at).addScaledVector(dir, r * 3); c.up.set(0, y > 0.99 ? 0 : 1, y > 0.99 ? 1 : 0); c.lookAt(at); c.updateMatrixWorld();
    const { background, overrideMaterial } = scene;
    scene.background = null; scene.overrideMaterial = this.mat;
    // the map cannot be read while it is being written
    domeUniforms.domeMap.value = null;
    this.R.setRenderTarget(this.rt); this.R.clear(); this.R.render(scene, c);
    domeUniforms.domeMap.value = this.rt.depthTexture;
    scene.background = background; scene.overrideMaterial = overrideMaterial;
    domeUniforms.domeMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
}
