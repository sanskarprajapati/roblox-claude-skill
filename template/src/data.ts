// The episode data: edit the files in episode/, not this one.
import shots from "../episode/shots.json";
import words from "../episode/words.json";
import { checkShots, checkText, type ShotRow, type Word } from "./lib/timeline";

export const WORDS = words as Word[];
export const ROWS = checkText(checkShots(shots as unknown as ShotRow[]), WORDS);
