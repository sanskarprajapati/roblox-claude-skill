// Demo story, shots 1-7: the rule and the neighbours who obey it. One function per shot.
import { A, A2, A3, type Shot } from "./h";
import { balloon, balloonsOn, cookie } from "./props";

const RULE = "TOWN RULE\n1 SECRET = 1 BALLOON";

/** 1: establishing push down the street: everyone walks under their balloons, the rule on a sign */
const s01: Shot = (c) => {
  const walkers: [string, number, number, number][] = [["dad", -7, -2, 2], ["mia", -2.5, 3, 3], ["baker", 4.5, -4, 1], ["mom", 9, 2, 2], ["teacher", 1.5, -9, 1]];
  walkers.forEach(([name, x, z, n], i) => {
    const a = c.who(name, x, z, { yaw: 0.15 - x * 0.02, pose: (b, t) => A.walk(b, t + i, 0.7) });
    balloonsOn(c, a, name, n, 1.1, 2.4);
  });
  c.sign(RULE, 13, 6, [-3, 11, -13], { post: true, bg: "#fff7e0" });
  c.move([0, 9, 36], [0, 7.5, -4], 46);
  c.dof([0, 6, 0], 5);
};
/** 2: a secret is told and a balloon inflates out of dad's head */
const s02: Shot = (c) => {
  const dad = c.who("dad", 0, 4, { face: "shock", pose: A.shock });
  const grow = Math.min(1, 0.15 + c.lt / 0.45);
  balloonsOn(c, dad, "pop", 1, 2.1, 2.9, grow);
  c.who("mom", -6.5, 2, { yaw: 0.6, face: "sus", pose: A.crossArms });
  c.fx.sparkle(c.headTop(dad), c.t, 2.5, 14, 1.2);
  c.move([2.5, 6.5, 22], [0, 7, 4], 40);
  c.dof([0, 5, 4], 8);
};
/** 3: pull out from one balloon to a whole street of them */
const s03: Shot = (c) => {
  const names = ["x0", "x1", "x2", "x3", "x4", "x5", "x6", "x7"];
  names.forEach((n, i) => {
    const a = c.who(n, -15 + i * 4.3, -4 + (i % 3) * 4, { pose: A.idle, face: i % 2 ? "happy" : "neutral" });
    balloonsOn(c, a, n, 1 + (i % 2), 1.2, 3);
  });
  c.move([3, 13, 30], [0, 9, -2], 50);
  c.dof([0, 8, 0], 4);
};
/** 4: Leo and his one small balloon */
const s04: Shot = (c) => {
  const leo = c.who("leo", 0, 5, { face: "smug", pose: A.idle });
  balloonsOn(c, leo, "leo", 1, 0.95, 2.1);
  c.who("mom", -8, -3, { yaw: 0.4, pose: A.idle }); c.who("teacher", 8, -5, { yaw: -0.4, pose: A.wave });
  c.move([1.2, 5.8, 21], [0, 5.6, 5], 38);
  c.dof([0, 4, 5], 9);
};
/** 5: low angle: the cookie */
const s05: Shot = (c) => {
  const leo = c.who("leo", 0, 6, { face: "joy", pose: (a, t) => { A.idle(a, t); a.j("Right Arm").rotation.set(1.9 + Math.sin(t * 9) * 0.15, 0, -0.25); } });
  const hand = c.jointPos(leo, "Right Arm");
  cookie(c, "leo", [hand.x, hand.y + 0.35, hand.z + 0.2], 0.85);
  c.fx.crumbs(hand.clone(), c.lt, 0.9, 0, 0.14, 30);
  balloonsOn(c, leo, "leo", 1, 0.95, 2.1);
  c.move([-3.5, 2.2, 19], [0, 4.8, 6], 38);
  c.dof([0, 4, 6], 9);
};
/** 6: low angle up at Mia holding three */
const s06: Shot = (c) => {
  const mia = c.who("mia", 0, 4, { face: "worried", pose: A.idle });
  balloonsOn(c, mia, "mia", 3, 1.45, 3);
  c.move([2, 2.2, 24], [0, 8.2, 4], 44);
  c.dof([0, 6, 4], 7);
};
/** 7: Mia is not telling */
const s07: Shot = (c) => {
  const mia = c.who("mia", 0, 6, { face: "sus", pose: A.crossArms, yaw: 0.25 });
  balloonsOn(c, mia, "mia", 3, 1.0, 1.9);
  c.who("x3", -7.5, -1, { yaw: 0.9, face: "sus", pose: A2.turn });
  c.who("x2", 8, -2, { yaw: -0.9, face: "shock", pose: A3.freeze });
  c.move([0.8, 4.6, 18], [0, 4.8, 6], 38);
  c.dof([0, 4, 6], 10);
  balloon(c, "stray", 0x9b5cff, [-7, 11, -2], 1.3);
};

export const SHOTS_1: Record<number, Shot> = { 1: s01, 2: s02, 3: s03, 4: s04, 5: s05, 6: s06, 7: s07 };
