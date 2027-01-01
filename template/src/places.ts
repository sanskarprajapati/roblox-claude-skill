// The real places of this episode. Photographs: Poly Haven (CC0), packed by tools/fetch_places.py into assets/places.
// turn: which way of the panorama lies at -z, where the camera looks. Try values in steps of 20 with a still.
import type { Place } from "./world/places";

type Rgb = [number, number, number];
const MOON: Rgb = [0.5, 0.72, 1.4], GOLD: Rgb = [1.28, 0.86, 0.6], COOL: Rgb = [0.9, 1, 1.32], WHITE: Rgb = [0.8, 0.98, 1.75];
const street: Place = { file: "pretville_street", turn: -42, tall: 4.8, reach: 46, level: 1, sky: true };
const inn: Place = { file: "relax_inn_seaview_suite", turn: -143, tall: 4.6, reach: 18, level: 0.5, cap: 0.13, people: 0.72, tint: MOON };
const diner: Place = { file: "newman_cafeteria", turn: -84, tall: 4.6, reach: 30, level: 1, tint: COOL };
export const PLACES: Record<string, Place> = {
  town: street,
  shops: { ...street, turn: 62 },
  pink: { ...street, turn: -170 },
  sunset: { ...street, level: 0.8, people: 0.9, tint: GOLD, skyTint: [2.1, 0.95, 0.62] },
  midnight: { ...street, turn: 4, level: 0.24, people: 0.6, tint: MOON, skyTint: [0.3, 0.42, 1.0] },
  sunrise: { ...street, turn: -42, level: 0.95, tint: [1.15, 0.95, 0.8], skyTint: [1.9, 1.15, 0.85] },
  garden: { file: "suburban_garden", turn: -28, tall: 4.8, reach: 48, level: 1 },
  kitchen: { file: "small_empty_house", turn: 46, tall: 4.6, reach: 20, level: 1.1, tint: WHITE },
  home: { file: "small_empty_house", turn: -100, tall: 4.6, reach: 20, level: 1.1, tint: WHITE },
  school: diner,
  corridor: { ...diner, turn: -112, reach: 22 },
  bedroom: inn,
  balcony: { ...inn, turn: -116 },
};
