import { gsap, ScrollTrigger } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { Sheets } from "./sheets";
import { Words } from "./words";

/** Between two pictures the page scrolls by one window height. From here on the next sheet is pulled, here it gives way, and going back it lets go. */
const pull = { from: 0.06, gives: 0.56, back: 0.42 };
/** How far a flat sheet stretches with the scrolling page, per window height a second, and at most. */
const tug = { by: 0.011, most: 0.042 };
/** Dents behind a moving hand: per window height it travels, and at most at a time. */
const dent = { by: 5, most: 0.2 };

/**
 * Lays the photographs of a pile on sheets of rubber, see Sheet. Their words stay in the page and ride on the sheets.
 * Resolves once everything is ready and calls `live` right before the first frame. Returns what takes it all away again.
 */
export async function lay(pile: HTMLElement, canvas: HTMLCanvasElement, quality: Quality, live: () => void, onLost: () => void) {
  const slabs = gsap.utils.toArray<HTMLElement>("[data-slab]", pile);
  const images = slabs.map((slab) => slab.querySelector("img")!);
  const drawing = new Sheets(canvas, images, quality === "high" ? 2880 : 2048);
  const { sheets } = drawing;
  const undo: (() => void)[] = [() => drawing.dispose()];
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    for (const step of undo.splice(0).reverse()) step();
  };
  const on = <E extends Event>(target: EventTarget, names: string, heard: (event: E) => void) => {
    for (const name of names.split(" ")) {
      target.addEventListener(name, heard as EventListener, { passive: true });
      undo.push(() => target.removeEventListener(name, heard as EventListener));
    }
  };

  on(canvas, "webglcontextlost", () => {
    stop();
    onLost();
  });
  await Promise.all([drawing.compile(), document.fonts?.ready, ...images.map(loaded)]);
  for (let i = 0; i < images.length && !gone; i++) await drawing.load(i);
  if (gone) return stop;

  const words = slabs.map((slab) => new Words(slab));
  undo.push(() => words.forEach((print) => print.dispose()));
  let [width, height] = [1, 1];
  const resize = () => {
    [width, height] = [slabs[0]!.offsetWidth, slabs[0]!.offsetHeight];
    const pixels = window.devicePixelRatio || 1;
    drawing.resize(width, height, Math.min(pixels, quality === "high" ? 2 : 1.75));
    words.forEach((print) => print.measure());
  };

  /** Which picture the page has reached, counted in pictures. */
  const trigger = ScrollTrigger.create({ trigger: pile, start: "top top", end: "bottom bottom", invalidateOnRefresh: true });
  undo.push(() => trigger.kill());
  const reached = () => trigger.progress * (slabs.length - 1);
  /** The hand over the pile: its place, and the light it carries. */
  const hand = { x: 0.5, y: 0.5, held: false };
  const lamp = { x: 0.5, y: 0.5, power: 0 };

  const guide = (way: number, seconds: number) => {
    sheets.forEach((sheet, i) => {
      const pulled = i ? way - i + 1 : 9;
      if (pulled > pull.gives) sheet.snap(true);
      else if (pulled < pull.back) sheet.snap(false);
      sheet.tension = sheet.on ? 0 : gsap.utils.clamp(0, 1, (pulled - pull.from) / (pull.gives - pull.from));
      if (!sheet.on) sheet.hand += (hand.x - sheet.hand) * (1 - Math.exp(-seconds * 7));
    });
  };
  const show = () => {
    drawing.lamp(lamp.x, 1 - lamp.y, lamp.power);
    drawing.draw();
    words.forEach((print, i) => print.follow(sheets[i]!, sheets[i + 1], width, height));
    const top = sheets.findLastIndex((sheet) => sheet.on);
    slabs.forEach((slab, i) => slab.toggleAttribute("data-top", i === top));
  };
  /** Puts every sheet where it belongs, without a move. */
  const settle = () => {
    sheets.forEach((sheet, i) => sheet.set(!i || reached() - i + 1 > pull.gives));
    guide(reached(), 0);
  };

  let time = 0;
  let from = 0;
  let pace = 0;
  let lit = "";
  const frame = () => {
    // The moment this frame is shown, which is steadier than the moment it is worked out.
    const now = Number(document.timeline?.currentTime ?? performance.now()) / 1000;
    const seconds = Math.min(now - time, 0.05);
    if (seconds <= 0) return;
    time = now;
    const at = trigger.scroll() / height;
    pace += ((at - from) / seconds - pace) * (1 - Math.exp(-seconds * 14));
    from = at;
    const stretch = gsap.utils.clamp(-tug.most, tug.most, pace * tug.by);
    for (const sheet of sheets) sheet.tug = sheet.on && Math.abs(stretch) > 0.0004 ? stretch : 0;
    guide(reached(), seconds);
    const moves = drawing.advance(seconds);
    const light = `${lamp.x.toFixed(4)} ${lamp.y.toFixed(4)} ${lamp.power.toFixed(3)}`;
    if (moves || light !== lit) show();
    lit = light;
  };
  const start = () => {
    time = Number(document.timeline?.currentTime ?? performance.now()) / 1000;
    from = trigger.scroll() / height;
    pace = 0;
    settle();
    show();
    gsap.ticker.add(frame);
  };
  undo.push(() => gsap.ticker.remove(frame));

  // The hand: a mouse, a pencil or a finger. A finger still scrolls the page.
  const carry = { duration: 0.55, ease: "power3.out" };
  const [toX, toY] = [gsap.quickTo(lamp, "x", carry), gsap.quickTo(lamp, "y", carry)];
  const light = (power: number, duration: number) => gsap.to(lamp, { power, duration, overwrite: "auto" });
  undo.push(() => gsap.killTweensOf(lamp));
  const move = (clientX: number, clientY: number, power: number) => {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [(clientX - box.left) / box.width, (clientY - box.top) / box.height];
    // The light comes on where the hand is, instead of flying in from where it last was.
    if (!hand.held) {
      toX(x, x);
      toY(y, y);
      light(power, 0.5);
    } else {
      toX(x);
      toY(y);
      const way = Math.hypot((x - hand.x) * sheets[0]!.aspect, y - hand.y);
      const top = sheets.findLast((sheet) => sheet.on);
      if (way > 0.002) top?.touch(x, 1 - y, Math.min(way * dent.by, dent.most));
    }
    Object.assign(hand, { x, y, held: true });
  };
  const leave = () => {
    hand.held = false;
    light(0, 0.9);
  };
  on<PointerEvent>(pile, "pointermove", ({ pointerType, clientX, clientY }) => pointerType !== "touch" && move(clientX, clientY, 1));
  on<PointerEvent>(pile, "pointerleave", ({ pointerType }) => pointerType !== "touch" && leave());
  on<TouchEvent>(pile, "touchstart touchmove", ({ touches }) => move(touches[0]!.clientX, touches[0]!.clientY, 0.8));
  on<TouchEvent>(pile, "touchend touchcancel", ({ touches }) => touches.length || leave());

  // Tab leads to a link on a sheet that is not in place yet, or no longer: the page goes there.
  on<FocusEvent>(pile, "focusin", ({ target }) => {
    const i = slabs.findIndex((slab) => slab.contains(target as Node));
    if (i < 0 || slabs[i]!.hasAttribute("data-top")) return;
    requestAnimationFrame(() => window.scrollTo({ top: trigger.start + i * height + 1, behavior: "instant" }));
  });
  on(document, "visibilitychange", () => document.hidden || show());
  images.forEach((image, i) => on(image, "load", () => void drawing.load(i).then(() => gone || show())));

  live();
  undo.push(() => slabs.forEach((slab) => slab.removeAttribute("data-top")));
  resize();
  settle();
  show();
  const sized = new ResizeObserver(() => {
    if (slabs[0]!.offsetWidth === width && slabs[0]!.offsetHeight === height) return;
    resize();
    settle();
    show();
  });
  sized.observe(slabs[0]!);
  // On a fast swipe one call can report both coming and going. The last one counts.
  const seen = new IntersectionObserver((entries) => {
    gsap.ticker.remove(frame);
    if (entries.at(-1)!.isIntersecting) start();
  });
  seen.observe(pile);
  undo.push(() => sized.disconnect(), () => seen.disconnect());
  return stop;
}

const loaded = (image: HTMLImageElement) => {
  image.loading = "eager";
  return image.complete && image.naturalWidth ? image.decode().catch(() => undefined) : new Promise((done) => image.addEventListener("load", done, { once: true }));
};
