import React from "react";
import { Composition } from "remotion";
import { GlbGrid } from "./lib/preview";
import { Episode } from "./Episode";
import { ROWS } from "./data";
import { totalFrames } from "./lib/timeline";
import { FPS, HEIGHT, WIDTH } from "./config";

export const Root: React.FC = () => (
  <>
    <Composition id="Episode" component={Episode} durationInFrames={totalFrames(ROWS)} fps={FPS} width={WIDTH} height={HEIGHT} />
    {/* look at library models: npx remotion still src/index.ts Preview out/preview.png --props='{"rels":["polypizza/bush"]}' */}
    <Composition id="Preview" component={GlbGrid} durationInFrames={1} fps={FPS} width={1024} height={1024} defaultProps={{ rels: ["polypizza/tree_round"], cols: 4, yaw: 0 }} />
  </>
);
