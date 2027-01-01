// Pure camera-move maths. A shot gives the "middle" framing (eye, look); the move named in the shot list grows around it.
export type V3 = [number, number, number];
export type Move = { e0: V3; e1: V3; l0: V3; l1: V3 };
export const MOVES = ["glide", "push", "pull", "whip", "drift", "pan", "crane", "static"] as const;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** glide: a slow arc around the subject while moving closer; size = degrees, negative or "left" turns the other way.
 *  size: move strength in percent (push/pull/whip), or "left"/"down" to flip pan/crane */
export const moveFor = (kind: string, size: number | string, eye: V3, look: V3): Move => {
  if (!(MOVES as readonly string[]).includes(kind)) throw new Error(`Unknown camera move "${kind}". Use one of: ${MOVES.join(", ")}`);
  const d = len(sub(eye, look)) || 1;
  const dir = sub(eye, look).map((v) => v / d) as V3;
  const flat = Math.hypot(dir[0], dir[2]) || 1;
  const right: V3 = [dir[2] / flat, 0, -dir[0] / flat];
  const g = typeof size === "number" ? size / 100 : 0.14;
  const at = (dist: number, side = 0, up = 0): V3 => [look[0] + dir[0] * dist + right[0] * side, look[1] + dir[1] * dist + up, look[2] + dir[2] * dist + right[2] * side];
  const l = (side = 0, up = 0): V3 => [look[0] + right[0] * side, look[1] + up, look[2] + right[2] * side];
  const near = d / (1 + g * 0.5), far = d * (1 + g * 0.5);
  /** the eye turned around the subject, at another distance */
  const arc = (angle: number, dist: number): V3 => {
    const c = Math.cos(angle), s = Math.sin(angle), x = (eye[0] - look[0]) * c + (eye[2] - look[2]) * s, z = (eye[2] - look[2]) * c - (eye[0] - look[0]) * s;
    return [look[0] + x * dist, look[1] + (eye[1] - look[1]) * dist, look[2] + z * dist];
  };
  switch (kind) {
    case "glide": { const a = (typeof size === "number" ? size : size === "left" ? -14 : 14) * Math.PI / 180; return { e0: arc(-a / 2, 1.07), e1: arc(a / 2, 0.93), l0: look, l1: look }; }
    case "push": return { e0: at(far), e1: at(near), l0: look, l1: look };
    case "whip": return { e0: at(d * (1 + g * 0.6)), e1: at(d / (1 + g * 0.6)), l0: look, l1: look };
    case "pull": return { e0: at(near), e1: at(far), l0: look, l1: look };
    case "drift": return { e0: at(d * 1.04, -d * 0.04), e1: at(d * 0.96, d * 0.04), l0: l(-d * 0.02), l1: l(d * 0.02) };
    case "pan": { const s = (size === "left" ? -1 : 1) * d * 0.16; return { e0: at(d * 1.03, -s / 2), e1: at(d * 0.97, s / 2), l0: l(-s / 2), l1: l(s / 2) }; }
    case "crane": { const s = (size === "down" ? -1 : 1) * d * 0.14; return { e0: at(d * 1.03, 0, -s / 2), e1: at(d * 0.97, 0, s / 2), l0: l(0, -s / 3), l1: l(0, s / 3) }; }
    default: return { e0: eye, e1: eye, l0: look, l1: look };
  }
};
