import { gsap, ScrollTrigger, SplitText } from "@/lib/gsap";

/**
 * How things come into view. What something is decides how it arrives: light passes over a text, a row slides out from
 * under its line, joined cards are one slab until a saw has cut the joints. The marks are listed in marks.tsx.
 *
 * Nothing is hidden with visibility or display, only clear or cut away: the Tab key has to find the links in here.
 */

/** Gaps between the members of a group shrink, so that it lands as one gesture instead of being counted out. */
const gathering = gsap.parseEase("power1.out");
const gathered = (each: number) => ({ each, ease: gathering });

/** Blocks already on screen are left alone, so nothing a visitor is reading can blink. Returns what puts the page back. */
export function reveal(block: HTMLElement): (() => void)[] {
  if (block.getBoundingClientRect().top < window.innerHeight) return [];
  const marked = gsap.utils.toArray<HTMLElement>("[data-reveal]", block);
  const of = (kind: string) => marked.filter(({ dataset }) => dataset.reveal === kind);
  // The words of a hall lie near its lower edge. They set off with the hall itself, or a flick of the thumb would be there first.
  const hall = block.closest<HTMLElement>("[data-storey]");
  const thumb = window.matchMedia("(pointer: coarse)").matches;
  const usual = hall ? "top 82%" : thumb ? "clamp(top 90%)" : "clamp(top 80%)";
  const scrollTrigger = (start = usual) => ({ trigger: hall ?? block, start, once: true });
  /** For what may still be far below when its block comes into view. */
  const onItsOwn = (trigger: HTMLElement) => ({ trigger, start: thumb ? "clamp(top 94%)" : "clamp(top 86%)", once: true });
  /** A thumb moves a page faster than a wheel does, so words take less time there. */
  const quick = hall || thumb ? 0.62 : 1;
  const headings = of("lines");
  const rules = of("rule");

  for (const heading of headings) {
    SplitText.create(heading, {
      type: "lines",
      mask: "lines",
      linesClass: "reveal-line",
      autoSplit: true,
      onSplit: ({ lines }) =>
        gsap.from(lines, { yPercent: 115, duration: 1.25 * quick, stagger: gathered(0.1 * quick), ease: "power4.out", scrollTrigger: scrollTrigger() }),
    });
  }

  if (rules.length) {
    gsap.from(rules, {
      scaleX: 0,
      transformOrigin: isRtl() ? "right center" : "left center",
      duration: 1.3,
      stagger: gathered(ROWS),
      clearProps: "transform,transformOrigin",
      // As soon as it shows. The footer's line sits too low on the page to climb any higher.
      scrollTrigger: scrollTrigger("top 96%"),
    });
  }

  const free: HTMLElement[] = [];
  const sheets = new Map<HTMLElement, HTMLElement[]>();
  for (const text of of("true")) {
    const rule = ruleOver(text, block);
    if (rule) sheets.set(rule, [...(sheets.get(rule) ?? []), text]);
    else free.push(text);
  }
  if (block.offsetHeight > window.innerHeight) for (const text of free) sweep([text], { scrollTrigger: onItsOwn(text) }, quick);
  else if (free.length) sweep(free, { delay: headings.length && quick === 1 ? 0.2 : 0, stagger: gathered(0.12 * quick), scrollTrigger: scrollTrigger() }, quick);
  const lines = rules.length - 1;
  sheets.forEach((texts, rule) => slide(texts, rule, { delay: 0.3 + ROWS * lines * gathering(rules.indexOf(rule) / (lines || 1)), scrollTrigger: scrollTrigger() }));

  for (const list of of("each")) {
    const { length } = list.children;
    sweep([...list.children], { delay: 0.2 * quick, duration: quick, stagger: { amount: Math.min(1, length * 0.08) * quick, ease: gathering }, scrollTrigger: scrollTrigger() }, quick);
  }

  const wide = of("widen");
  if (wide.length) widen(wide, scrollTrigger());

  const pictures = of("picture");
  const tops = pictures.map((picture) => picture.getBoundingClientRect().top);
  pictures.forEach((picture, i) => {
    // Neighbours follow one another. On a phone they are stacked, so each waits until it is there itself.
    const before = tops.filter((top, k) => k < i && Math.abs(top - tops[i]!) < 8).length;
    uncover(picture, { delay: 0.12 * before, scrollTrigger: onItsOwn(picture) });
  });

  return [
    ...of("slab").map((slab) => saw(slab, scrollTrigger())),
    // A figure can be a word, such as "Low-VOC". That one stands still.
    ...of("figure").flatMap((figure, i) => (/\d/.test(figure.textContent ?? "") ? [roll(figure, 0.12 * i, scrollTrigger())] : [])),
  ];
}

/** Seconds between the rows of a list. */
const ROWS = 0.14;
const isRtl = () => document.documentElement.dir === "rtl";

/** Light passes over it in the direction of reading, as over a floor that is being checked. In a hurry it does not build up speed first. */
function sweep(texts: Element[], vars: gsap.TweenVars, quick = 1) {
  const mask = (edge: number) => `linear-gradient(${isRtl() ? -102 : 102}deg, rgba(0, 0, 0, 1) ${edge - 40}%, rgba(0, 0, 0, 0) ${edge}%)`;
  gsap.fromTo(texts, { maskImage: mask(0) }, { maskImage: mask(140), duration: 1.4 * quick, ease: quick < 1 ? "power2.out" : "power2.inOut", clearProps: "maskImage", ...vars });
}

/** The line a text hangs from, if there is one in its row. */
function ruleOver(text: HTMLElement, block: HTMLElement) {
  for (let box = text.parentElement; box; box = box === block ? null : box.parentElement) {
    const rule = box.querySelector<HTMLElement>(":scope > [data-reveal='rule']");
    if (rule) return rule;
  }
  return null;
}

/** All of a row slides out from under its line in one piece, like a blade from its case. */
function slide(texts: HTMLElement[], rule: HTMLElement, vars: gsap.TweenVars) {
  const edge = rule.getBoundingClientRect().bottom;
  const boxes = texts.map((text) => text.getBoundingClientRect());
  const way = Math.max(...boxes.map(({ bottom }) => bottom - edge));
  // What is still above the line is cut away. Below there is room for descenders.
  const cut = (above: number) => `inset(${above}px 0px -16px 0px)`;
  texts.forEach((text, i) => {
    const below = boxes[i]!.top - edge;
    gsap.fromTo(
      text,
      { y: -way, clipPath: cut(way - below) },
      { y: 0, clipPath: cut(-below), duration: 1.25, ease: "power3.out", clearProps: "transform,clipPath", ...vars },
    );
  });
}

/** Words set in the narrowest cut of the typeface spread to their full width. Arabic has only one, so there light passes over them. */
function widen(names: HTMLElement[], scrollTrigger: ScrollTrigger.Vars) {
  if (document.documentElement.lang === "ar") return sweep(names, { stagger: gathered(0.14), scrollTrigger });
  const timing = { stagger: gathered(0.14), delay: 0.1, scrollTrigger };
  gsap.fromTo(names, { fontStretch: "62%" }, { fontStretch: "112%", duration: 1.7, ease: "power4.out", clearProps: "fontStretch", ...timing });
  gsap.from(names, { opacity: 0, duration: 0.7, ease: "power1.out", clearProps: "opacity", ...timing });
}

/** A picture is uncovered from the bottom up while its camera comes to rest. */
function uncover(picture: HTMLElement, vars: gsap.TweenVars) {
  const images = picture.querySelectorAll("img");
  // Cards move theirs with a transition on hover. It would trail behind this.
  gsap.set(images, { transition: "none" });
  gsap.from(picture, { clipPath: "inset(100% 0% 0% 0%)", duration: 1.5, ease: "power4.inOut", clearProps: "clipPath", ...vars });
  gsap.from(images, { scale: 1.3, duration: 2.1, ease: "power3.out", clearProps: "transform,transition", ...vars });
}

/**
 * Joined cards arrive as one slab. Then a saw runs along the joints, and the cards light up behind it.
 * Returns what stops it and puts the page back.
 */
function saw(slab: HTMLElement, scrollTrigger: ScrollTrigger.Vars) {
  const plate = make("saw");
  plate.ariaHidden = "true";
  let work: gsap.core.Timeline | undefined;
  const finish = () => {
    work?.kill();
    plate.remove();
    gsap.set(slab, { clearProps: "opacity,clipPath,position" });
  };
  // Only when it starts, because the window may have been turned or resized since.
  const start = () => {
    const rtl = isRtl();
    const frame = slab.getBoundingClientRect();
    const joint = parseFloat(getComputedStyle(slab).columnGap) || 0;
    const cards = [...slab.children].map((card) => {
      const { left, top, right, bottom } = card.getBoundingClientRect();
      return { left: left - frame.left, top: top - frame.top, right: right - frame.left, bottom: bottom - frame.top };
    });
    const lay = (name: string, { left, top, right, bottom }: Edges) => {
      const piece = make(name, plate);
      Object.assign(piece.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      return piece;
    };
    const covers = cards.map((card) => lay("saw-cover", card));
    const down = joints(cards.map(({ right, top, bottom }) => [right, top, bottom]), frame.width, joint);
    const across = joints(cards.map(({ bottom, left, right }) => [bottom, left, right]), frame.height, joint);
    if (rtl) down.reverse();

    gsap.set(slab, { opacity: 1, position: "relative" });
    slab.append(plate);
    work = gsap.timeline({ defaults: { duration: 0.75, ease: "power2.inOut" }, onComplete: finish });
    work.fromTo(slab, { clipPath: rtl ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "power3.inOut" });
    down.forEach(([at, from, to], i) => {
      const slot = lay("saw-slot", { left: at, right: at + joint, top: from, bottom: to });
      cut(slot, { scaleY: 0, transformOrigin: "bottom" }, { y: to - from }, 0.4 + 0.05 * i);
    });
    across.forEach(([at, from, to], i) => {
      const slot = lay("saw-slot across", { left: from, right: to, top: at, bottom: at + joint });
      cut(slot, { scaleX: 0, transformOrigin: rtl ? "left" : "right" }, { x: rtl ? from - to : to - from }, 0.55 + 0.06 * i);
    });
    covers.forEach((cover, i) => {
      const { left, right, top } = cards[i]!;
      const far = (rtl ? frame.width - right : left) / frame.width;
      work!.to(cover, { opacity: 0, duration: 0.6, ease: "power1.out" }, 0.7 + 0.35 * far + 0.15 * (top / frame.height));
    });
  };
  /** The joint is still filled ahead of the blade, which is lifted out at the end. */
  const cut = (slot: HTMLElement, filled: gsap.TweenVars, moved: gsap.TweenVars, at: number) => {
    const blade = make("saw-blade", slot);
    work!.to(make("saw-cover", slot), filled, at).to(blade, moved, at).to(blade, { opacity: 0, duration: 0.25, ease: "none" }, at + 0.62);
  };
  gsap.set(slab, { opacity: 0 });
  ScrollTrigger.create({ ...scrollTrigger, onEnter: start });
  return finish;
}

function make(name: string, parent?: Element) {
  const span = document.createElement("span");
  span.className = name;
  parent?.append(span);
  return span;
}

interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where a joint is, and from where to where it runs. */
type Joint = [at: number, from: number, to: number];

/** The joints along one direction, from the far edges of the cards. What lies in one line is one cut. */
function joints(edges: Joint[], end: number, gap: number): Joint[] {
  const cuts: Joint[] = [];
  for (const [at, from, to] of edges.filter(([at]) => at < end - 1).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const last = cuts.at(-1);
    if (last && Math.abs(last[0] - at) < 1 && from - last[2] <= gap + 1) last[2] = Math.max(last[2], to);
    else cuts.push([at, from, to]);
  }
  return cuts;
}

/** Digits roll into place, like those of a measuring instrument. Returns what puts the plain text back. */
function roll(figure: HTMLElement, delay: number, scrollTrigger: ScrollTrigger.Vars) {
  const text = figure.textContent ?? "";
  const restore = () => {
    figure.textContent = text;
  };
  figure.textContent = "";
  make("sr-only", figure).textContent = text;
  const shown = make("", figure);
  shown.ariaHidden = "true";
  const strips: HTMLElement[] = [];
  for (const piece of text.split(/(\d+[#%]?)/)) {
    if (!/^\d/.test(piece)) {
      shown.append(piece);
      continue;
    }
    const digits = make("", shown);
    // Digits run from left to right in every language.
    digits.dir = "ltr";
    for (const digit of piece) {
      if (!/\d/.test(digit)) {
        digits.append(digit);
        continue;
      }
      const strip = make("", make("reel", digits));
      strip.textContent = Array.from({ length: 11 + Number(digit) }, (_, n) => n % 10).join("\n");
      strips.push(strip);
    }
  }
  gsap.to(strips, {
    yPercent: (_, strip: HTMLElement) => -100 * (1 - 1 / (strip.textContent ?? "").split("\n").length),
    duration: 2.1,
    delay,
    stagger: gathered(0.16),
    ease: "power4.inOut",
    onComplete: restore,
    scrollTrigger,
  });
  return restore;
}
