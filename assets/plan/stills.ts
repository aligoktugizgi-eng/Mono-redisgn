/** Browser side of render-stills.mjs: draws the plan of all floors without the page around it. */
import { CustomToneMapping, TextureLoader, WebGLRenderer } from "three";
import { framings } from "@/components/three/plan/framing";
import { Plan } from "@/components/three/plan/plan";
import "@/components/three/tone";
import { layPlan } from "@/lib/floor-plan";

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
document.body.append(gl.domElement);

const [stone, ripple] = await Promise.all(["floor-polished", "floor-resin"].map((name) => new TextureLoader().loadAsync(`/textures/${name}.webp`)));

/** As the live scene stands once the floor has been laid. Nothing is written on it, as the picture serves all languages. */
function still(shape: keyof typeof framings) {
  const framing = framings[shape];
  const film = new Plan(gl, { stone: stone!, ripple: ripple! }, layPlan(...framing.floor), framing, "high");
  film.resize(shape === "tall", innerWidth, innerHeight, devicePixelRatio);
  film.enter(true);
  film.step(1 / 30);
  film.draw();
}

Object.assign(window, { still, ready: true });
