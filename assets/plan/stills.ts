/** Browser side of render-stills.mjs: draws the plan of all floors without the page around it. */
import { CustomToneMapping, TextureLoader, WebGLRenderer } from "three";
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
function still() {
  const upright = innerHeight > innerWidth;
  const film = new Plan(gl, { stone: stone!, ripple: ripple! }, layPlan(...((upright ? [3, 5.2] : [5.6, 3.5]) as [number, number])), "high");
  film.leave(upright ? { top: 0.34, bottom: 0.05, side: 0.05, words: 0 } : { top: 0.13, bottom: 0.11, side: 0.045, words: 0 });
  film.resize(upright, innerWidth, innerHeight, devicePixelRatio);
  film.enter(true);
  film.step(1 / 30);
  film.draw();
}

Object.assign(window, { still, ready: true });
