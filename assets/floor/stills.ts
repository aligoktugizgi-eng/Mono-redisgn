/** Browser side of render-stills.mjs: draws the live model without the page around it. */
import { Color, CustomToneMapping, DataTexture, PerspectiveCamera, Scene, TextureLoader, Vector3, WebGLRenderer, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Director } from "@/components/three/floor/director";
import type { Surfaces } from "@/components/three/floor/materials";
import { buildFloor, surfaceFiles } from "@/components/three/floor/model";
import { building, range } from "@/components/three/floor/plots";
import { CLOSER, LENS, stand } from "@/components/three/floor/rig";
import { Story } from "@/components/three/floor/story";
import { systems } from "@/components/three/floor/systems";
import { Lens } from "@/components/three/lens";
import { stars, type SystemId } from "@/lib/floor-systems";
import { corners, draw, sheets, spreadOf, type SheetName } from "./drawing";

const panel = new Color("#0a0a0a");
const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
document.body.append(gl.domElement);

const loader = new TextureLoader();
const files = Object.entries(surfaceFiles(""));
const [model, ...pictures] = await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/floor.glb"),
  ...files.map(([, file]) => loader.loadAsync(file)),
]);
const surfaces = Object.fromEntries(files.map(([name], i) => [name, pictures[i] as Texture])) as unknown as Surfaces;
const floor = buildFloor(model.scene, surfaces, 8, true);
const lens = new Lens(gl, { page: panel, taps: 32, reach: 5 });
const square = Math.min(innerWidth, innerHeight) * devicePixelRatio;
const scene = new Scene();
scene.background = new Color(0, 0, 0);
scene.add(floor.root);
const camera = new PerspectiveCamera(LENS, innerWidth / innerHeight, 0.05, 40);

/** The view a system opens with, drawn by the same code as the live scene, with a quarter more height around it. */
function still(system: SystemId) {
  const director = new Director(floor, () => {}, true);
  director.show(system, stars[system]);
  director.frame(camera, camera.aspect);
  camera.zoom *= 0.8;
  camera.updateProjectionMatrix();
  lens.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, square * 0.8);
  floor.ahead(gl, scene, camera, lens.shot.width, lens.shot.height);
  lens.render(scene, camera, director.optics, 0);
  director.dispose();
}

/** A scene of a film, at rest. The first is the picture its page opens with. */
function film(name: SystemId | "range", scene: number) {
  const story = new Story(gl, floor, name === "range" ? range : building(name), "high");
  story.resize(innerHeight > innerWidth, innerWidth, innerHeight, devicePixelRatio);
  story.steer({ scroll: scene });
  story.step(0);
  story.draw();
  story.dispose();
}

/** The coating with its layers apart, from where drawing.ts draws it. */
function apart(name: SheetName) {
  const sheet = sheets[name];
  const { az, dist } = sheet.view;
  floor.dress("coating", (target, values) => Object.assign(target, values));
  for (const part of Object.values(floor.parts)) part.hover = spreadOf(part.id, sheet);
  floor.arrange(1);
  for (const part of Object.values(floor.parts)) part.hover = 0;
  floor.shared.uRig.value.set(Math.cos(az), Math.sin(az));
  camera.fov = LENS;
  camera.zoom = 1;
  camera.aspect = innerWidth / innerHeight;
  stand(camera, sheet.view);
  camera.updateProjectionMatrix();
  const open = new Lens(gl, { page: new Color("#050505"), taps: 40, reach: 5, fall: [0.95, 2] });
  open.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio);
  floor.ahead(gl, scene, camera, open.shot.width, open.shot.height);
  open.render(scene, camera, { distance: dist * CLOSER - 0.75, aperture: 0.006 }, 0);
  open.dispose();
}

/** The floor of the hall with nothing on it, for the call to action at the end of every page. */
function hall(at: [number, number, number], to: [number, number, number], fov: number) {
  floor.dress("coating", (target, values) => Object.assign(target, values));
  for (const { setup } of Object.values(floor.parts)) setup.shown = setup.stops = 0;
  // This also takes the crumbs away.
  floor.parts.underlay.setup.shown = 1;
  floor.arrange(0);
  floor.parts.underlay.group.visible = false;
  // The slab it would mirror is out of reach.
  floor.ground.uLayer.value.y = 60;
  floor.shared.uPower.value = 0.24;
  // Black between the lamps, or the button and the words would stand on a grey floor.
  floor.shared.uHall!.value = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  floor.shared.uHall!.value.needsUpdate = true;
  // Under the model the lamps are only a trace on the ground. Here they are all there is to see.
  floor.shared.uTubes.value.setScalar(1.91);
  floor.shared.uRig.value.set(1, 0);
  camera.fov = fov;
  camera.zoom = 1;
  camera.position.set(...at);
  camera.lookAt(...to);
  camera.updateProjectionMatrix();
  // The page fades this picture itself, so its corners keep their light.
  const open = new Lens(gl, { page: new Color(0, 0, 0), taps: 8, reach: 5, fall: [9, 10] });
  open.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio);
  open.render(scene, camera, { distance: 5, aperture: 0 }, 0);
  open.dispose();
}

/** One layer on its own, close to its cut corner. */
function sample(system: SystemId, row: number) {
  const id = systems[system].rows[row] ?? "base";
  floor.dress(system, (target, values) => Object.assign(target, values));
  for (const part of Object.values(floor.parts)) {
    part.rise = part.grow = part.focus.uGlow.value = 0;
    part.focus.uDim.value = 1.12;
    if (part.id !== id) part.setup.shown = part.setup.stops = 0;
  }
  floor.arrange(1);
  const { group, setup, cut } = floor.parts[id];
  // The coating shows its middle step, where the quartz is.
  const corner = (id === "coating" && setup.joined === 0 ? 1.14 : cut) / 2 + 0.05;
  const target = new Vector3(1.2 - corner, group.position.y + setup.tall * 0.6, 0.85 - corner);
  camera.position.setFromSphericalCoords(id === "base" ? 1.75 : 1.3, id === "base" ? 1.12 : 0.98, 0.62).add(target);
  camera.lookAt(target);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  floor.shared.uRig.value.set(Math.cos(0.62), Math.sin(0.62));
  lens.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, square * 1.4);
  floor.ahead(gl, scene, camera, lens.shot.width, lens.shot.height);
  lens.render(scene, camera, { distance: 1.3, aperture: 0 }, 0);
}

Object.assign(window, { still, film, apart, draw, corners, hall, sample, floor, camera, Director, systems });
