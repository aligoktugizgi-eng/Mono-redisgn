/** Browser side of render-stills.mjs: draws the hall without the page around it. */
import { CustomToneMapping, WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Dock } from "@/components/three/hero/dock";
import { exposure, Hall } from "@/components/three/hero/hall";
import { Upkeep } from "@/components/three/hero/upkeep";

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
gl.toneMappingExposure = exposure;
document.body.append(gl.domElement);

const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/aisle.glb");
const films = {
  aisle: () => new Hall(gl, model.scene, "high"),
  dock: () => new Dock(gl, model.scene, "high"),
  levelling: () => new Upkeep(gl, model.scene, "high", "levelling"),
  testing: () => new Upkeep(gl, model.scene, "high", "testing"),
  maintenance: () => new Upkeep(gl, model.scene, "high", "maintenance"),
};

/** The moment a live scene starts from, or how it stands after some seconds. */
function still(name: keyof typeof films, seconds = 0) {
  const film = films[name]();
  film.resize(innerHeight > innerWidth, innerWidth, innerHeight, devicePixelRatio);
  for (let i = 0; i < seconds * 30; i++) film.step(1 / 30);
  film.draw();
}

Object.assign(window, { still });
