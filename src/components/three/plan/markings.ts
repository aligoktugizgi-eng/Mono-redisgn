import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Vector4 } from "three";
import type { Plot } from "@/lib/floor-plan";

/** Text painted on the floor, in the far left corner of a rectangle. In Arabic in the far right one. */
export interface Marking {
  on: Plot;
  text: string;
  /** A second, smaller line below it. */
  note?: string;
}

interface Hand {
  /** Font families, as in the page. */
  family: string;
  rtl: boolean;
  /** Height of the letters in metres: at most, and at least, below which a text is left out. */
  sizes: [most: number, least: number];
  /** Free margin around a text, in metres. */
  margin: number;
}

const line = 1.08;
const small = 0.62;

/**
 * Markings as on the floor of a hall, painted from straight above onto a part of the plan. The canvas covers only that
 * part, so letters stay crisp when the camera comes close.
 */
export class Markings {
  readonly texture: CanvasTexture;
  /** The part of the plan it covers: middle, width and depth. */
  readonly on = new Vector4(0, 0, 1, 1);
  private readonly canvas = document.createElement("canvas");

  constructor(private readonly size: number, anisotropy: number) {
    this.canvas.width = this.canvas.height = 4;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = anisotropy;
    this.texture.flipY = false;
  }

  paint({ x, z, w, d }: Plot, markings: readonly Marking[], { family, rtl, sizes: [most, least], margin }: Hand) {
    const { canvas, texture, on, size } = this;
    const scale = size / Math.max(w, d);
    canvas.width = Math.max(4, Math.round(w * scale));
    canvas.height = Math.max(4, Math.round(d * scale));
    on.set(x, z, w, d);
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#fff";
    pen.textBaseline = "alphabetic";
    pen.textAlign = rtl ? "right" : "left";
    const write = (weight: number, height: number) => (pen.font = `${weight} semi-expanded ${height}px ${family}`);

    const arabic = /\p{Script=Arabic}/u;
    for (const { on: plot, text, note } of markings) {
      const room = { w: (plot.w - margin * 2) * scale, d: (plot.d - margin * 2) * scale };
      const words = text.split(" ");
      for (let height = most * scale; height >= least * scale; height *= 0.92) {
        write(600, height);
        const lines = wrap(words, room.w, (part) => pen.measureText(part).width);
        if (!lines) continue;
        write(500, height * small);
        const noted = note && pen.measureText(note).width <= room.w ? note : undefined;
        const tall = lines.length * height * line + (noted ? height * small * 1.7 : 0);
        if (tall > room.d) {
          if (!noted || tall - height * small * 1.7 > room.d) continue;
        }
        const left = (plot.x + (rtl ? 1 : -1) * (plot.w / 2 - margin) - x + w / 2) * scale;
        let base = (plot.z - plot.d / 2 + margin - z + d / 2) * scale + height * 0.8;
        write(600, height);
        pen.direction = arabic.test(text) ? "rtl" : "ltr";
        for (const part of lines) {
          pen.fillText(part, left, base);
          base += height * line;
        }
        if (noted && tall <= room.d) {
          write(500, height * small);
          pen.globalAlpha = 0.8;
          pen.direction = arabic.test(noted) ? "rtl" : "ltr";
          pen.fillText(noted, left, base - height * line + height * small * 1.65);
          pen.globalAlpha = 1;
        }
        break;
      }
    }
    // A texture cannot change its size, so the old one goes.
    texture.dispose();
    texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

/** Breaks a text into lines, or gives up where a word alone is too long. */
function wrap(words: readonly string[], width: number, measure: (text: string) => number): string[] | null {
  const lines: string[] = [];
  let now = "";
  for (const word of words) {
    const next = now ? `${now} ${word}` : word;
    if (measure(next) <= width) now = next;
    else if (!now || measure(word) > width) return null;
    else {
      lines.push(now);
      now = word;
    }
  }
  return [...lines, now];
}
