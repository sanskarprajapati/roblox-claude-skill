// Runs the current shot function against the world, then sets camera, light, air and post effects for this frame.
import React, { useMemo } from "react";
import * as THREE from "three";
import { getInputProps, useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer, N8AO } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "./post/lensblur";
import { WarmEffect } from "./post/warm";
import { World } from "./world/world";
import type { Kit } from "./world/kit";
import { C } from "./shots/h";
import { shotFn } from "./shots/index";
import { ROWS } from "./data";
import { shotIndexAt } from "./lib/timeline";
import { FPS } from "./config";

/** test toggles for stills: inputProps.post = { ao: false, dof: false, warm: false } */
const postToggles = () => ({ ao: true, dof: true, warm: true, ...((getInputProps() as { post?: Record<string, boolean> }).post ?? {}) });
const forward = new THREE.Vector3(), focusPoint = new THREE.Vector3(), jitter = new THREE.Vector3();

const useSetup = () => {
  const { gl, scene } = useThree();
  useMemo(() => {
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.NoToneMapping;   // tone mapping happens in the post chain
    scene.fog = new THREE.Fog(0xd2ecfb, 200, 900);
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  }, [gl, scene]);
};
const usePost = () => {
  const on = useMemo(postToggles, []);
  const fx = useMemo(() => ({ lens: new LensBlur({ maxCoC: 22 }), tone: new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), warm: new WarmEffect(1) }), []);
  const chain = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.dof ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {on.dof ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {/* AO after the lens blur: N8AO rewrites the depth the blur reads */}
      {on.ao ? <N8AO aoRadius={2.2} distanceFalloff={1} intensity={2.2} color="#3a2412" quality="high" /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      {on.warm ? <primitive object={fx.warm} dispose={null} /> : <></>}
    </EffectComposer>
  ), [fx, on]);
  return { fx, chain };
};

const applyCamera = (cam: THREE.PerspectiveCamera, c: C, frame: number) => {
  cam.fov = c.fov; cam.near = c.near; cam.far = c.far; cam.updateProjectionMatrix();
  jitter.set(Math.sin(frame * 13.1), Math.sin(frame * 7.7 + 1), Math.sin(frame * 9.3 + 2) * 0.5).multiplyScalar(c.shake);
  cam.position.copy(c.eye).add(jitter); cam.up.set(0, 1, 0); cam.lookAt(c.look); if (c.roll) cam.rotateZ(c.roll);
};

export const Scene: React.FC<{ kit: Kit }> = ({ kit }) => {
  const frame = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit), [kit]);
  useSetup();
  const { fx, chain } = usePost();

  const row = ROWS[shotIndexAt(ROWS, frame)];
  const c = new C(world, row, (frame - row.f0) / FPS, (row.f1 - row.f0) / FPS, frame / FPS);
  world.reset();
  shotFn(row.n)(c);
  c.eye.y = Math.max(c.eye.y, 0.6);
  c.runAfter();
  world.town.clearView(c.eye, c.look);
  world.finish(c, scene);
  scene.environmentIntensity = c.lightKind === "night" ? 0.3 : 0.35;
  fx.warm.amount = c.lightKind === "night" ? 0.15 : 1;
  const cam = camera as THREE.PerspectiveCamera;
  applyCamera(cam, c, frame);
  // thin-lens focus: distance along the view axis to the focus point (default: what the camera looks at)
  cam.getWorldDirection(forward); focusPoint.copy(c.focus ?? c.look);
  fx.lens.focus = Math.max(0.3, focusPoint.sub(cam.position).dot(forward)); fx.lens.cInf = c.blur;
  return (<><primitive object={world.root} dispose={null} />{chain}</>);
};
