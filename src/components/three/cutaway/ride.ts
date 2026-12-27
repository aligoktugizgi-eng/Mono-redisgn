import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { halls } from "./halls";
import { PITCH, SLAB, Storeys } from "./storeys";

/** Share of the window a hall has to fill for its lamps to come on, and below which they go off again. */
const share = { on: 0.42, off: 0.18 };
/** Real pixels per frame, at most. */
const pixels = { high: 5.8e6, low: 1.9e6 };

/**
 * Takes the window down through the building, one to one with the page. Resolves once everything is ready and calls
 * `live` right before the first frame. Returns what takes it all away again.
 *
 * Only the lamps have a time of their own. Nothing here answers to a hand or a mouse.
 */
export async function ride(building: HTMLElement, canvas: HTMLCanvasElement, quality: Quality, live: () => void, onLost: () => void) {
  const storeys = gsap.utils.toArray<HTMLElement>("[data-storey]", building);
  const stills = storeys.map((storey) => storey.querySelector<HTMLElement>("[data-still]")!);
  const images = stills.map((still) => still.querySelector("img")!);
  const side = getComputedStyle(building).direction === "rtl" ? -1 : 1;
  const drawing = new Storeys(canvas, images, storeys.map(({ dataset }) => halls[dataset.storey!]!), quality === "high" ? 2880 : 2048, side);
  const undo: (() => void)[] = [() => drawing.dispose()];
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    for (const step of undo.splice(0).reverse()) step();
  };
  const on = (target: EventTarget, name: string, heard: () => void) => {
    target.addEventListener(name, heard);
    undo.push(() => target.removeEventListener(name, heard));
  };

  on(canvas, "webglcontextlost", () => {
    stop();
    onLost();
  });
  const fine = quality === "high" ? "" : "-sm";
  await Promise.all([drawing.compile(), drawing.dress(`/textures/slab-cut${fine}.webp`, "/textures/slab-cut-n.webp", "/textures/floor-resin.webp"), ...images.map(loaded)]);
  for (let i = 0; i < images.length && !gone; i++) await drawing.load(i);
  if (gone) return stop;

  let [width, height] = [1, 1];
  const resize = () => {
    [width, height] = [stills[0]!.offsetWidth, stills[0]!.offsetHeight];
    const most = Math.sqrt(pixels[quality] / (width * height));
    drawing.resize(width, height, Math.min(window.devicePixelRatio || 1, 2, most));
  };
  /** Where the building begins, down from the top of the window, in window heights. */
  const top = () => (building.getBoundingClientRect().top - canvas.getBoundingClientRect().top) / height;

  const lamps = storeys.map(() => ({ light: 0, on: false }));
  undo.push(() => gsap.killTweensOf(lamps));
  const switchLamps = (at: number, now = false) =>
    lamps.forEach((lamp, i) => {
      const from = at + i * PITCH + SLAB;
      const fills = Math.min(from + 1, 1) - Math.max(from, 0);
      const wanted = lamp.on ? fills > share.off : fills > share.on;
      if (wanted === lamp.on && !now) return;
      lamp.on = wanted;
      if (now) lamp.light = Number(wanted);
      else gsap.to(lamp, { light: Number(wanted), duration: wanted ? 1.7 : 1, ease: "none", overwrite: true });
    });

  let drawn = "";
  const frame = () => {
    const at = top();
    switchLamps(at);
    const next = `${at.toFixed(5)} ${lamps.map(({ light }) => light.toFixed(3)).join()}`;
    if (next === drawn) return;
    drawn = next;
    drawing.draw(at, lamps.map(({ light }) => light));
  };
  const again = () => {
    drawn = "";
    frame();
  };
  undo.push(() => gsap.ticker.remove(frame));

  live();
  resize();
  // Someone who is already here has seen the halls lit.
  switchLamps(top(), true);
  again();

  const sized = new ResizeObserver(() => {
    if (stills[0]!.offsetWidth === width && stills[0]!.offsetHeight === height) return;
    resize();
    again();
  });
  sized.observe(building);
  on(document, "visibilitychange", () => document.hidden || again());
  images.forEach((image, i) => on(image, "load", () => void drawing.load(i).then(() => gone || again())));
  // On a fast swipe one call can report both coming and going. The last one counts.
  const seen = new IntersectionObserver(
    (entries) => {
      gsap.ticker.remove(frame);
      // Also on leaving, or the last slab would stay in the window.
      frame();
      if (entries.at(-1)!.isIntersecting) gsap.ticker.add(frame);
    },
    { rootMargin: "25% 0px" },
  );
  seen.observe(building);
  undo.push(() => sized.disconnect(), () => seen.disconnect());
  return stop;
}

const loaded = (image: HTMLImageElement) => {
  image.loading = "eager";
  return image.complete && image.naturalWidth ? undefined : new Promise((done) => image.addEventListener("load", done, { once: true }));
};
