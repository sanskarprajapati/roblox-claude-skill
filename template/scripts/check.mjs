// Verify out/episode.mp4 (or the file you name) against episode/shots.json.
import path from "node:path";
import { TOOLS, PYTHON, run } from "./common.mjs";

const video = process.argv[2] ?? path.join("out", "episode.mp4");
process.exit(run(PYTHON, [path.join(TOOLS, "check_video.py"), video, "--shots", path.join("episode", "shots.json")]));
