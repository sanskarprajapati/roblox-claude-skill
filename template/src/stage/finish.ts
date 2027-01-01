// Averages the passes of one film frame, then adds soft bloom, filmic tone mapping and the warm grade.
// Each pass may be softened a little, which hides the gaps between lens positions.
import * as THREE from "three";

const VERT = "out vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);}";
const HEAD = `precision highp float;in vec2 uv0;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;
const ADD = (w: number, hpx: number) => `uniform sampler2D t,d;uniform float k,seed;uniform vec3 lens;uniform vec2 range;
float far(vec2 u){float z=texture(d,u).r*2.-1.;return 2.*range.x*range.y/(range.y+range.x-z*(range.y-range.x));}
void main(){vec3 s=texture(t,uv0).rgb;
 if(lens.z>.5){float z=far(uv0),c=min(lens.x*abs(1./lens.y-1./z),lens.z);
  if(c>.7){float a=h(gl_FragCoord.xy+seed*7.7)*6.2832,w=0.;vec3 q=vec3(0);
   for(int i=0;i<16;i++){float r=c*sqrt((float(i)+.5)/16.),e=a+float(i)*2.39996;vec2 u=uv0+r*vec2(cos(e),sin(e))/vec2(${w}.,${hpx}.);
    float g=max(clamp(lens.x*abs(1./lens.y-1./far(u))-r+1.5,0.,1.),.001);q+=min(texture(t,u).rgb,30.)*g;w+=g;}
   s=q/w;}}
 o=vec4(min(s,vec3(30.))*k,1);}`;
const DOWN = `uniform sampler2D t;uniform vec2 e;void main(){vec3 c=vec3(0);for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=texture(t,uv0+e*(vec2(x,y)-1.5)).rgb;o=vec4(c/16.,1);}`;
const BLUR = `uniform sampler2D t;uniform vec2 e;void main(){vec3 c=vec3(0);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/32.);c+=texture(t,uv0+e*float(i)).rgb*k;w+=k;}o=vec4(c/w,1);}`;
const FINAL = `uniform sampler2D t,g0,g1;uniform float bloom,exposure,warm,punch;
vec3 rrt(vec3 v){return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);}
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(B*rrt(A*(c/.6)),0.,1.);}
vec3 srgb(vec3 c){return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
void main(){vec3 c=mix(texture(t,uv0).rgb,texture(g0,uv0).rgb*.55+texture(g1,uv0).rgb*.45,bloom);vec2 d=uv0-.5;
 c=aces(c*exposure*(1.-.22*dot(d,d)));float l=dot(c,vec3(.2126,.7152,.0722));
 vec3 g=mix(vec3(l),c,1.+.12*warm)*mix(vec3(1),vec3(1.05,1.,.9),warm)+vec3(.025,.012,-.004)*warm*(1.-smoothstep(0.,.5,l));
 float l2=dot(max(g,0.),vec3(.2126,.7152,.0722));g=max(mix(vec3(l2),g,1.+punch),0.);g=max(.2+(g-.2)*(1.+.5*punch),0.);
 o=vec4(srgb(clamp(g,0.,1.))+(h(gl_FragCoord.xy)-.5)/255.,1);}`;

type Uniforms = Record<string, THREE.IUniform>;
export type Grade = { exposure: number; bloom: number; warm: number; punch: number };

export class Finish {
  passRT: THREE.WebGLRenderTarget;
  private sumRT: THREE.WebGLRenderTarget;
  private a: THREE.WebGLRenderTarget[]; private b: THREE.WebGLRenderTarget[];
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private tri = new THREE.BufferGeometry();
  private add_; private down; private blur; private final;
  private grade: Grade = { exposure: 0, bloom: 0, warm: 0, punch: 0 }; private weight = 0;

  constructor(private R: THREE.WebGLRenderer, private W: number, private H: number) {
    this.tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const rt = (w: number, h: number, type: THREE.TextureDataType, o: THREE.RenderTargetOptions = {}) =>
      new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.passRT = rt(W, H, THREE.HalfFloatType, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
    this.sumRT = rt(W, H, THREE.FloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const pair = () => [4, 16].map((k) => rt(Math.floor(W / k), Math.floor(H / k), THREE.HalfFloatType));
    this.a = pair(); this.b = pair();
    this.add_ = this.sheet(ADD(W, H), { t: { value: this.passRT.texture }, d: { value: this.passRT.depthTexture }, k: { value: 1 }, seed: { value: 0 }, lens: { value: new THREE.Vector3() }, range: { value: new THREE.Vector2() } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.down = this.sheet(DOWN, { t: { value: null }, e: { value: new THREE.Vector2() } });
    this.blur = this.sheet(BLUR, { t: { value: null }, e: { value: new THREE.Vector2() } });
    this.final = this.sheet(FINAL, { t: { value: this.sumRT.texture }, g0: { value: this.a[0].texture }, g1: { value: this.a[1].texture }, bloom: { value: 0 }, exposure: { value: 1 }, warm: { value: 1 }, punch: { value: 0 } });
  }
  private sheet(frag: string, uniforms: Uniforms, o: THREE.ShaderMaterialParameters = {}) {
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(this.tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VERT, fragmentShader: HEAD + frag, depthTest: false, depthWrite: false, ...o }));
    mesh.frustumCulled = false; scene.add(mesh); return { scene, u: uniforms };
  }
  private draw(target: THREE.WebGLRenderTarget | null, scene: THREE.Scene) { this.R.setRenderTarget(target); this.R.render(scene, this.flat); }
  private soften(k: number) {
    const a = this.a[k], b = this.b[k], u = this.blur.u;
    u.t.value = a.texture; u.e.value.set(1 / a.width, 0); this.draw(b, this.blur.scene);
    u.t.value = b.texture; u.e.value.set(0, 1 / a.height); this.draw(a, this.blur.scene);
  }
  begin() {
    this.R.setRenderTarget(this.sumRT); this.R.setClearColor(0, 0); this.R.clear();
    this.grade = { exposure: 0, bloom: 0, warm: 0, punch: 0 }; this.weight = 0;
  }
  /** share: weight of this pass. reach: blur in pixels per (1 / unit) away from focus. */
  add(share: number, reach: number, focus: number, max: number, cam: THREE.PerspectiveCamera, seed: number, g: Grade) {
    const u = this.add_.u;
    u.k.value = share; u.seed.value = seed; u.lens.value.set(reach, focus, max); u.range.value.set(cam.near, cam.far);
    this.draw(this.sumRT, this.add_.scene);
    this.weight += share;
    this.grade = { exposure: this.grade.exposure + share * g.exposure, bloom: this.grade.bloom + share * g.bloom, warm: this.grade.warm + share * g.warm, punch: this.grade.punch + share * g.punch };
  }
  end() {
    const d = this.down.u;
    d.t.value = this.sumRT.texture; d.e.value.set(1 / this.W, 1 / this.H); this.draw(this.a[0], this.down.scene);
    d.t.value = this.a[0].texture; d.e.value.set(1 / this.a[0].width, 1 / this.a[0].height); this.draw(this.a[1], this.down.scene);
    this.soften(0); this.soften(1);
    for (const k of ["exposure", "bloom", "warm", "punch"] as const) this.final.u[k].value = this.grade[k] / this.weight;
    this.draw(null, this.final.scene);
  }
}
