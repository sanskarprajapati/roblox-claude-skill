// Demo story, shots 8-13: grandma has no balloon... or so it seems.
import { A, A2, A3, at, ease, type Shot } from "./h";
import { balloon, balloonsOn } from "./props";

/** where grandma's secret floats: behind and above the whole town */
const BIG: [number, number, number] = [0, 92, -150];
const bigBalloon = (c: Parameters<Shot>[0], r: number, y = BIG[1]) => balloon(c, "grandma", 0xc4162a, [BIG[0], y, BIG[2]], r, [1.5, 7, -10]);

const onlookers = (c: Parameters<Shot>[0], face: string, pose = A.idle) => {
  [["mom", -6.5, 1], ["dad", 6.5, 0], ["teacher", -11, -4], ["baker", 11, -5]].forEach(([n, x, z], i) => {
    const a = c.who(n as string, x as number, z as number, { yaw: (x as number) < 0 ? 0.7 : -0.7, face, pose });
    balloonsOn(c, a, n as string, 1 + (i % 2), 1.15, 2.6);
  });
};

/** 8: grandma strolls toward the camera, nothing over her head */
const s08: Shot = (c) => {
  onlookers(c, "shock", A.shock);
  c.who("grandma", 0, -3 + c.lt * 3.2, { pose: (a, t) => A.walk(a, t, 0.55), face: "happy" });
  c.move([0, 4.6, 23], [0, 5, 2], 40);
  c.dof([0, 4, 2], 8);
};
/** 9: close on her: empty sky above */
const s09: Shot = (c) => {
  c.who("grandma", 0, 6, { face: "smug", pose: A.idle });
  c.sign("BALLOONS: 0", 7, 2.2, [5.5, 8.6, -4], { bg: "#1d8f3a", fg: "#ffffff" }, -0.3);
  c.move([-1.5, 5.6, 20], [0.5, 6.2, 6], 38);
  c.dof([0, 4, 6], 7);
};
/** 10: the whole town claps */
const s10: Shot = (c) => {
  c.who("grandma", 0, 7, { face: "happy", pose: A.wave });
  const clap = (a: Parameters<typeof A.idle>[0], t: number) => {
    A.idle(a, t); const s = Math.abs(Math.sin(t * 14));
    a.j("Left Arm").rotation.set(1.45, 0, 0.15 + s * 0.4); a.j("Right Arm").rotation.set(1.45, 0, -0.15 - s * 0.4); a.body.position.y = s * 0.25;
  };
  c.crowd(16, -17, -2, 17, -2, { rows: 3, face: "joy", pose: clap, faceTo: [0, 14] });
  c.fx.confettiAt(c.v(0, 10, 3), c.lt + 0.5);
  c.air(["dust", "confetti"], 0.7);
  c.move([0, 11, 32], [0, 4, 0], 44);
  c.dof([0, 4, 4], 5);
};
/** 11: low angle: the light goes and everyone looks up */
const s11: Shot = (c) => {
  c.light("evening");
  const folk: [string, number, number][] = [["mom", -5.5, 3], ["leo", -1.8, 6], ["mia", 2.2, 5.5], ["dad", 6, 2], ["mayor", -9, -2], ["grandma", 10, -2]];
  folk.forEach(([n, x, z]) => c.who(n, x, z, { face: n === "grandma" ? "smug" : "terror", pose: n === "grandma" ? A.idle : A2.lookUp, yaw: -x * 0.03 }));
  c.air(["dust"], 0.5);
  c.move([1, 1.6, 22], [0, 7.5, 3], 50);
  c.dof([0, 5, 4], 5);
};
/** 12: pull out: a balloon the size of the sky, its string in grandma's hand */
const s12: Shot = (c) => {
  c.light("evening"); c.span = 120; c.fogFar = 1200;
  c.who("grandma", 1.5, -10, { face: "smug", pose: A.holdUp });
  c.crowd(12, -16, 6, 16, 6, { face: "terror", pose: A3.freeze, faceTo: [0, -60] });
  bigBalloon(c, 30, 62 + ease(c.k) * 8);
  c.air(["dust"], 0.6);
  c.move([0, 14, 62], [0, 34, -40], 58);
  c.dof(null, 2);
};
/** 13: scale gag: the whole town is tiny under it */
const s13: Shot = (c) => {
  c.light("evening"); c.span = 160; c.fogFar = 1600;
  c.who("grandma", 1.5, -10, { face: "happy", pose: A.wave, size: 1.5 });
  c.crowd(18, -24, 2, 24, 2, { rows: 3, face: "scream", pose: A.scream, faceTo: [0, -150] });
  bigBalloon(c, 62);
  c.sign("UH OH.", 16, 7, [-24, 22, -20], { post: true, bg: "#ffe14d" }, 0.25);
  c.air(["dust", "sparkle"], 0.5);
  c.quake(0.25);
  c.move([0, 60, 175], [0, 56, -90], 52);
  c.dof(at(c.v(0, 40, -60)), 2);
};

export const SHOTS_2: Record<number, Shot> = { 8: s08, 9: s09, 10: s10, 11: s11, 12: s12, 13: s13 };
