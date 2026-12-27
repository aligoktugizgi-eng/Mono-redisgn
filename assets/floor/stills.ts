/** Browser side of render-stills.mjs: draws the live model without the page around it. */
import { Color, CustomToneMapping, PerspectiveCamera, Scene, TextureLoader, Vector3, WebGLRenderer, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Director } from "@/components/three/floor/director";
import type { Surfaces } from "@/components/three/floor/materials";
import { buildFloor, surfaceFiles } from "@/components/three/floor/model";
import { Story } from "@/components/three/floor/story";
import { systems } from "@/components/three/floor/systems";
import { Lens } from "@/components/three/lens";
import { stars, type SystemId } from "@/lib/floor-systems";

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
const floor = buildFloor(model.scene, surfaces, 8);
const lens = new Lens(gl, { page: panel, taps: 32, reach: 5 });
const square = Math.min(innerWidth, innerHeight) * devicePixelRatio;
const scene = new Scene();
scene.background = new Color(0, 0, 0);
scene.add(floor.root);
const camera = new PerspectiveCamera(26, innerWidth / innerHeight, 0.05, 40);

/** The view a system opens with, drawn by the same code as the live scene, with a quarter more height around it. */
function still(system: SystemId) {
  const director = new Director(floor, () => {}, true);
  director.show(system, stars[system]);
  director.frame(camera, camera.aspect);
  camera.zoom *= 0.8;
  camera.updateProjectionMatrix();
  lens.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, square * 0.8);
  lens.render(scene, camera, director.optics, 0);
  director.dispose();
}

/** A scene of a system's own page, at rest. The first is the picture the page opens with. */
function film(system: SystemId, scene: number) {
  const story = new Story(gl, floor, system, "high");
  story.resize(innerHeight > innerWidth, innerWidth, innerHeight, devicePixelRatio);
  story.steer({ scroll: scene });
  story.step(0);
  story.draw();
  story.dispose();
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
  lens.render(scene, camera, { distance: 1.3, aperture: 0 }, 0);
}

Object.assign(window, { still, film, sample, floor, camera, Director, systems });
