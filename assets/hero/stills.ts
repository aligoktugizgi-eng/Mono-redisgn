/** Browser side of render-stills.mjs: draws the hall without the page around it. */
import { CustomToneMapping, Points, WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Dock } from "@/components/three/hero/dock";
import { applyFraming, framings } from "@/components/three/hero/framing";
import { exposure, Hall } from "@/components/three/hero/hall";
import { Upkeep } from "@/components/three/hero/upkeep";

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
gl.toneMappingExposure = exposure;
document.body.append(gl.domElement);

/** One floor from one place, before and after the work, for the pictures that visitors compare. */
class Comparison extends Upkeep {
  before = false;
  /** Specks would hang in other places on each side. */
  sweepDust() {
    this.scene.traverse((object) => object instanceof Points && object.geometry.setDrawRange(0, 0));
  }
  protected override pose() {
    super.pose();
    const { camera, floor, shared, optics } = this;
    applyFraming(camera, { ...framings.wide, shiftX: 0, posY: 0.5 }, innerWidth, innerHeight);
    camera.position.set(0, 0.74, 1.2);
    camera.rotation.x = -0.2;
    camera.updateMatrixWorld();
    shared.uLaser.value.set(9, 0);
    // Ahead of the camera nothing has been done yet, or everything.
    floor.material.uniforms.uWork!.value.x = this.before ? 9 : -90;
    optics.distance = 4;
    optics.aperture = 0.0024;
  }
}

const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/aisle.glb");
const films = {
  aisle: () => new Hall(gl, model.scene, "high"),
  dock: () => new Dock(gl, model.scene, "high"),
  levelling: () => new Upkeep(gl, model.scene, "high", "levelling"),
  testing: () => new Upkeep(gl, model.scene, "high", "testing"),
  maintenance: () => new Upkeep(gl, model.scene, "high", "maintenance"),
};

function compare(service: "levelling" | "maintenance", before: boolean) {
  const film = new Comparison(gl, model.scene, "high", service);
  film.before = before;
  film.sweepDust();
  film.resize(false, innerWidth, innerHeight, devicePixelRatio);
  for (let i = 0; i < 270; i++) film.step(1 / 30);
  film.draw();
}

/** The moment a live scene starts from, or how it stands after some seconds. */
function still(name: keyof typeof films, seconds = 0) {
  const film = films[name]();
  film.resize(innerHeight > innerWidth, innerWidth, innerHeight, devicePixelRatio);
  for (let i = 0; i < seconds * 30; i++) film.step(1 / 30);
  film.draw();
}

Object.assign(window, { still, compare });
