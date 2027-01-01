// Demo story: five long gliding shots in real photographed places, acted with recorded human motion. Actions start on a
// spoken word (c.since), the camera flies through framings (c.glide), and the joins in shots.spec.json hide the cuts.
import { act, ease, on, then, type Shot, type Avatar } from "./h";
import { balloon, balloonsOn, cookie, METRE, real } from "./props";

type Scene = Parameters<Shot>[0];
const SEAT = 0.47 * METRE;   // height of a real chair

/** 1: in among the neighbours, dad's secret pops out on "balloon", then up over a street full of them */
const s01: Shot = (c) => {
  c.place("town", 0, 20);
  const walkers: [string, number, number, number][] = [["mia", -6, 1, 3], ["baker", 7.5, -4, 1], ["teacher", -10, -6, 1], ["x0", 12, -2, 2], ["x2", -14, -12, 1], ["x5", 4, -14, 1]];
  walkers.forEach(([name, x, z, n], i) => {
    const speed = 1.6 + (i % 3) * 0.3;
    const a = c.who(name, x, z + c.lt * speed, { yaw: -x * 0.015, pose: act(i % 2 ? "walk_jaunty" : "walk", { speed, from: i * 0.4 }) });
    balloonsOn(c, a, name, n, 1.1, 2.4);
  });
  const told = c.since("balloon"), pop = ease(told / 0.35);
  const dad = c.who("dad", 1, 4, { face: told > -0.1 ? "shock" : "sus", pose: on(told, act("surprised", { from: 0.3, rate: 0.7 })) });
  if (told > 0) { balloonsOn(c, dad, "pop", 1, 2, 2.9, pop); if (told < 0.8) c.fx.sparkle(c.headTop(dad), c.t, 2.5, 14, 1.2); }
  c.glide([[0, [-7, 1.6, 19], [1, 5.6, 0], 50], ["balloon", [-2.5, 2.4, 20], [1.2, 5.6, 4], 48], ["right", [4, 6, 24], [0.5, 5.4, 2], 48], [c.dur, [6, 9.5, 29], [0, 4.6, 0], 50]]);
  c.dof([1, 6, 3], 4);
};
/** 2: Leo in the garden with his small balloon; the cookie comes up on the word */
const s02: Shot = (c) => {
  c.place("garden", 0, 18);
  const up = ease((c.since("cookie") + 0.55) / 0.3), bite = c.since("cookie");
  const leo = c.who("leo", 0, 6, { face: up > 0.5 ? "joy" : "smug", pose: then(act("wait_teen", { chest: 0.4 }), (a) => { if (up > 0) a.j("Right Arm").rotation.set(1.75 * up, 0, -0.55 * up); }) });
  if (up > 0.05) { const h = c.jointPos(leo, "Right Arm"); cookie(c, "leo", [h.x, h.y + 0.2, h.z + 0.25], 0.7 * up); if (bite > 0) c.fx.crumbs(h, bite, 0.9, 0, 0.1, 24); }
  balloonsOn(c, leo, "leo", 1, 0.95, 2.1);
  c.glide([["leo", [7, 2, 18], [0, 6.2, 5], 46], ["cookie", [3.5, 2.8, 18.5], [0.2, 5.6, 6], 40], [c.dur, [-1.5, 3.6, 17], [0, 5, 6], 36]]);
  c.dof([0, 4.6, 6], 6);
};
/** 3: Mia at her school desk, three balloons, not telling */
const s03: Shot = (c) => {
  c.place("school", 0, 16);
  const s = c.since("won't"), quiet = s > -0.15;
  const sit = (from: number) => act("wait", { seat: SEAT, from });
  const pupil = (name: string, x: number, z: number, face: string, from: number) => { real(c, "SchoolDesk_01", [x, 0, z + 1.9], 0, 1, "desk" + name); real(c, "SchoolChair_01", [x, 0, z - 0.2], 0, 1, "chair" + name); return c.who(name, x, z, { face, pose: sit(from) }); };
  pupil("x3", -5, 0, "sus", 1); pupil("x2", 5, 0, "shock", 2);
  const no = (a: Avatar) => { const k = ease((s + 0.15) / 0.3); a.j("Left Arm").rotation.set(1.4 * k, 0, 0.9 * k); a.j("Right Arm").rotation.set(1.4 * k, 0, -0.9 * k); a.j("Head").rotation.y += Math.sin(Math.max(0, s) * 13) * 0.4 * Math.exp(-Math.max(0, s - 0.3) * 2); };
  real(c, "SchoolDesk_01", [0, 0, 7.9]); real(c, "SchoolChair_01", [0, 0, 5.8]);
  const mia = c.who("mia", 0, 6, { face: quiet ? "sus" : "worried", pose: quiet ? then(sit(0), no) : sit(0) });
  balloonsOn(c, mia, "mia", 3, 1.05, 2.2);
  // down from her balloons to her face, closer and closer
  c.glide([[0, [-5, 7.5, 21], [0, 6.2, 5], 48], ["won't", [-3, 5, 18.5], [0, 4.9, 6], 42], [c.dur, [-1.2, 4.6, 16], [0, 4.6, 6], 38]]);
  c.dof([0, 4.6, 6], 5);
};
/** 4: grandma walks in past the lens, nothing over her head, and the town claps on the word */
const s04: Shot = (c) => {
  c.place("shops", 0, 22);
  const claps = c.since("claps"), stop = c.said("balloon") + 0.3, speed = 2.1, walk = Math.min(c.lt, stop);
  const arrive = on(c.lt - stop, on(claps, act("wave"), act("wait_old")), act("walk", { speed }), 0.3);
  c.who("grandma", 0, -4 + walk * speed, { pose: arrive, face: claps > -0.2 ? "happy" : "smug" });
  const clap = (a: Avatar) => { if (claps < -0.2) return; const s = Math.abs(Math.sin(c.t * 14)); a.j("Left Arm").rotation.set(1.45, 0, 0.15 + s * 0.4); a.j("Right Arm").rotation.set(1.45, 0, -0.15 - s * 0.4); };
  c.crowd(14, -13, -6, 13, -6, { rows: 2, face: claps > -0.2 ? "joy" : "shock", pose: then(act("wait"), clap), faceTo: [0, 12] });
  if (claps > -0.2) { c.fx.confettiAt(c.v(0, 11, 2), claps + 0.4); c.air(["dust", "confetti"], 0.7); }
  c.glide([["grandma", [6, 1.8, 17], [0, 4.6, -1], 46], ["balloon", [3.5, 2.2, 20], [0, 5, 2], 42], ["whole", [-3, 4.6, 25], [0, 5, 0], 44], [c.dur, [-6, 8.5, 30], [0, 4.5, -2], 46]]);
  c.dof([0, 4, 3], 4);
};
/** grandma's secret: behind the whole town */
const bigBalloon = (c: Scene, r: number, y: number) => balloon(c, "grandma", 0xc4162a, [0, y, -150], r, [1.5, 7, -10]);
/** 5: everyone looks up as it rises behind the houses */
const s05: Shot = (c) => {
  c.place("sunset", 0, 22, { turn: -66 }); c.span = 60;
  const folk: [string, number, number][] = [["mom", -5.5, 3], ["leo", -1.8, 6], ["mia", 2.2, 5.5], ["dad", 6, 2], ["mayor", -9, -2]];
  folk.forEach(([n, x, z], i) => c.who(n, x, z, { face: "terror", yaw: Math.PI + x * 0.03, pose: then(act("scared", { from: i * 0.6 }), (a) => { a.j("Head").rotation.x += 0.5; }) }));
  c.who("grandma", 1.5, -6, { face: "happy", pose: act("wait_old") });
  const rise = ease((c.since("dark") + 0.1) / 1.5);
  bigBalloon(c, 52, -70 + 150 * rise); if (c.since("town") > 0) c.quake(0.15);
  c.glide([["until", [4, 1.8, 20], [0, 8, -4], 50], ["balloon", [1, 2.2, 25], [0, 20, -40], 58], [c.dur, [-2, 2.2, 31], [0, 27, -60], 66]]);
  c.dof(null, 1);
};

export const DEMO: Record<number, Shot> = { 1: s01, 2: s02, 3: s03, 4: s04, 5: s05 };
