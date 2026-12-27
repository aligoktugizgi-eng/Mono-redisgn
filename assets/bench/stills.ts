/** Browser side of render-stills.mjs: draws the stage with things to pick up, without the page around it. */
import { CustomToneMapping, TextureLoader, WebGLRenderer } from "three";
import { Bench } from "@/components/three/bench/bench";
import "@/components/three/tone";

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
document.body.append(gl.domElement);

const [skin, skinDetail, open, resin] = await Promise.all(
  ["floor-top", "floor-top-n", "floor-polished", "floor-resin"].map((name) => new TextureLoader().loadAsync(`/textures/${name}.webp`)),
);

/** As the live scene begins for whoever is there before it is ready: everything lies in its place. */
function still() {
  const film = new Bench(gl, { skin: skin!, skinDetail: skinDetail!, open: open!, resin: resin! }, "high", "polishing");
  film.resize(innerHeight > innerWidth, innerWidth, innerHeight, devicePixelRatio);
  film.enter(true);
  for (let i = 0; i < 30; i++) film.step(1 / 60);
  film.draw();
}

Object.assign(window, { still, ready: true });
