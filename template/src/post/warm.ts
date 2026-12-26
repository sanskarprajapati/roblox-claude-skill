// A small display-referred warm grade after tone mapping: warm white balance, a touch more saturation, lifted shadows
// toward amber, so every frame has the reference's golden-sunlight feel.
import { Effect, BlendFunction } from "postprocessing";
import { Uniform } from "three";

const frag = /* glsl */ `
uniform float amount;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 g = mix(vec3(l), c, 1.0 + 0.12 * amount);                       // saturation
  g *= mix(vec3(1.0), vec3(1.05, 1.0, 0.9), amount);                   // warm white balance
  g += vec3(0.025, 0.012, -0.004) * amount * (1.0 - smoothstep(0.0, 0.5, l)); // amber shadows
  outputColor = vec4(max(g, 0.0), inputColor.a);
}`;

export class WarmEffect extends Effect {
  constructor(amount = 1) {
    super("WarmEffect", frag, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([["amount", new Uniform(amount)]]) });
  }
  set amount(v: number) { this.uniforms.get("amount")!.value = v; }
}
