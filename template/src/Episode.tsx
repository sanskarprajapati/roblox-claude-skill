// The video: 3D canvas, flash cuts, captions and (only if public/audio/master.wav exists) the sound track.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, cancelRender, getStaticFiles, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Captions } from "./Captions";
import { Scene } from "./Scene";
import { loadKit, type Kit } from "./world/kit";
import { ROWS, WORDS } from "./data";
import { flashAt } from "./lib/timeline";
import { FPS, HEIGHT, WIDTH } from "./config";

const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("loading models, avatars and fonts", { timeoutInMilliseconds: 180000 }));
  useEffect(() => {
    loadKit().then((k) => { setKit(k); continueRender(handle); }).catch((e) => cancelRender(e));
  }, [handle]);
  return kit;
};
const hasAudio = () => getStaticFiles().some((f) => f.name === "audio/master.wav");

export const Episode: React.FC = () => {
  const frame = useCurrentFrame();
  const kit = useKit();
  const flash = flashAt(ROWS, frame);
  return (
    <AbsoluteFill style={{ background: "#79c2fa" }}>
      {kit && (
        <ThreeCanvas width={WIDTH} height={HEIGHT} camera={{ fov: 40, near: 0.2, far: 3000 }} gl={{ antialias: false, stencil: false }}>
          <Scene kit={kit} />
        </ThreeCanvas>
      )}
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flash }} />}
      <Captions t={frame / FPS} words={WORDS} />
      {hasAudio() && <Audio src={staticFile("audio/master.wav")} />}
    </AbsoluteFill>
  );
};
