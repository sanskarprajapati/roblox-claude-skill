// Everything the episode loads once, from the shared library (public/lib -> ../../assets).
import * as THREE from "three";
import { staticFile } from "../lib/asset";
import { loadGlbs, loadFaces, loadTex } from "../lib/glb";
import { loadAvatar, type AvatarData } from "../lib/avatar";
import { loadMotion } from "../lib/mocap";
import { FONT } from "../lib/signs";
import { ROOM_MODELS } from "./rooms";
import { CAST_AVATARS, CROWD_AVATARS } from "../config";

export const HOUSES = ["house_kenney_a", "house_redroof", "house_kenney_b", "house_porch", "house_kenney_c", "house_tan"];
export const TREES = ["tree_round", "tree_tall", "tree_branchy"];
export const CLOUDS = ["cloud_q", "cloud_q2"];
/** add model names here to use them in shots: "bush" is assets/glb/polypizza/bush.glb, "sets/school" is assets/glb/sets/school.glb.
 *  Names are in assets/CATALOG.md */
/** real props in real sizes, fetched by tools/fetch_models.py */
export const REAL = ["dining_table", "dining_chair_02", "SchoolDesk_01", "SchoolChair_01", "standing_chalkboard_01", "covered_car", "tea_set_01"].map((n) => "real/" + n);
export const MODELS = [...REAL, ...HOUSES, ...TREES, ...CLOUDS, "bush", "streetlight", "mailbox", "bench_yellow",
  "schoolhouse_red", "picket_fence", ...ROOM_MODELS].map((n) => (n.includes("/") ? n : "polypizza/" + n));
export const FACES = ["angry", "blank", "cry", "evil", "grin", "happy", "joy", "love", "neutral", "sad", "scream", "shock", "sleep", "smug",
  "sus", "talk", "teary", "terror", "worried", "blushing"];

export type Kit = {
  m: Record<string, THREE.Group>;
  avatars: Record<string, AvatarData>;
  faces: Record<string, THREE.Texture>;
  tex: Record<"grass" | "asphalt" | "concrete", THREE.Texture>;
};

const loadFont = async () => {
  const f = new FontFace(FONT, `url(${staticFile("lib/fonts/Nunito-var.ttf")})`, { weight: "200 1000" });
  await f.load().catch(() => { throw new Error('Font assets/fonts/Nunito-var.ttf could not be loaded. Did you run "npm run setup"?'); });
  (document.fonts as unknown as { add: (f: FontFace) => void }).add(f);
};

export const loadKit = async (): Promise<Kit> => {
  await Promise.all([loadFont(), loadMotion()]);
  const names = [...new Set([...Object.values(CAST_AVATARS), ...CROWD_AVATARS])];
  const [m, faces, grass, asphalt, concrete, avatarList] = await Promise.all([
    loadGlbs(MODELS), loadFaces(FACES),
    loadTex("textures/grass_col.jpg", 300), loadTex("textures/asphalt_col.jpg", 1), loadTex("textures/concrete_col.jpg", 1),
    Promise.all(names.map(loadAvatar)),
  ]);
  const avatars = Object.fromEntries(names.map((n, i) => [n, avatarList[i]]));
  return { m, avatars, faces, tex: { grass, asphalt, concrete } };
};
