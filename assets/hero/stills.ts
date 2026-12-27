/** Browser side of render-stills.mjs: draws the hall without the page around it. */
import { CustomToneMapping, WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { framings } from "@/components/three/hero/framing";
import { exposure, Hall } from "@/components/three/hero/hall";

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
gl.toneMappingExposure = exposure;
document.body.append(gl.domElement);

const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/aisle.glb");
const hall = new Hall(gl, model.scene, "high");

/** The moment the live scene starts from. */
function still() {
  hall.resize(innerWidth > innerHeight ? framings.wide : framings.tall, innerWidth, innerHeight, devicePixelRatio);
  hall.draw();
}

Object.assign(window, { still, hall });
