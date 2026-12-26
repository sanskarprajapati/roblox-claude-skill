// The episode data: edit the files in episode/, not this one.
import shots from "../episode/shots.json";
import words from "../episode/words.json";
import { checkShots, type ShotRow, type Word } from "./lib/timeline";

export const ROWS = checkShots(shots as unknown as ShotRow[]);
export const WORDS = words as Word[];
