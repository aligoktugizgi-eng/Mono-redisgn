import { SplitText } from "@/lib/gsap";
import { ABOVE, type Sheet, WIDE } from "./sheet";
import { DIM, DRAG, FAR } from "./sheets";

/** Straight lines that make up the rim where it cuts words off. */
const CUTS = 32;

/**
 * The words of one picture, printed on its sheet: every piece is moved, turned and stretched with the place it lies on,
 * and the sheet above cuts them off along its rim. At rest they are ordinary text again.
 *
 * Mark the pieces with data-printed. A heading marked "words" comes apart into its words.
 */
export class Words {
  private readonly splits: SplitText[] = [];
  private readonly pieces: { element: HTMLElement; x: number; y: number }[] = [];
  private flat = false;

  constructor(private readonly slab: HTMLElement) {
    for (const element of slab.querySelectorAll<HTMLElement>("[data-printed]")) {
      let elements = [element];
      if (element.dataset.printed === "words") {
        const split = SplitText.create(element, { type: "words" });
        this.splits.push(split);
        elements = split.words as HTMLElement[];
      }
      for (const piece of elements) {
        piece.style.willChange = "transform";
        this.pieces.push({ element: piece, x: 0, y: 0 });
      }
    }
  }

  /** Looks up where every piece lies when the sheet is in place. */
  measure() {
    for (const { element } of this.pieces) element.style.transform = "none";
    const box = this.slab.getBoundingClientRect();
    for (const piece of this.pieces) {
      const { left, top, width, height } = piece.element.getBoundingClientRect();
      piece.x = (left + width / 2 - box.left) / box.width;
      piece.y = 1 - (top + height / 2 - box.top) / box.height;
    }
    this.flat = true;
  }

  /** Follows its sheet and the one above it, in a window of this size. */
  follow(sheet: Sheet, above: Sheet | undefined, width: number, height: number) {
    const covered = above ? Math.min(Math.max(above.edge(0.5), 0), 1) : 0;
    const free = !above || (!above.on && !above.busy && above.tension === 0);
    this.slab.style.clipPath = free ? "" : above.covers ? "inset(100% 0 0)" : rim(above);
    this.slab.style.opacity = covered > 0 ? String(1 - DIM * covered) : "";
    if (free && sheet.on && !sheet.busy) {
      if (!this.flat) for (const { element } of this.pieces) element.style.transform = "none";
      this.flat = true;
      return;
    }
    this.flat = false;
    for (const { element, x, y } of this.pieces) {
      const bend = sheet.at(x, y);
      const near = 1 / (1 - bend.z / FAR);
      const dragged = above ? DRAG * Math.min(Math.max(above.edge(x), 0), 1) : 0;
      const [fromX, fromY] = [(x - 0.5) * width, (y - 0.5) * height];
      const right = (fromX + bend.x * height) * near - fromX;
      const up = (fromY + (bend.y + dragged) * height) * near - fromY;
      const turn = [(1 + bend.xx) * near, -bend.yx * near, -bend.xy * near, (1 + bend.yy) * near].map((value) => value.toFixed(5));
      element.style.transform = `matrix(${turn.join()},${right.toFixed(2)},${(-up).toFixed(2)})`;
    }
  }

  dispose() {
    for (const { element } of this.pieces) element.removeAttribute("style");
    for (const split of this.splits) split.revert();
    this.slab.style.clipPath = this.slab.style.opacity = "";
  }
}

/** Everything above the rim of a sheet, as a clip path. */
function rim(sheet: Sheet) {
  const points = ["0 0", "100% 0"];
  for (let i = CUTS; i >= 0; i--) {
    const x = (i / CUTS - 0.5) * WIDE + 0.5;
    const bend = sheet.at(x, 1 + ABOVE);
    const near = 1 / (1 - bend.z / FAR);
    const across = (x - 0.5 + bend.x / sheet.aspect) * near + 0.5;
    const up = (0.5 + ABOVE + bend.y) * near + 0.5;
    points.push(`${(across * 100).toFixed(2)}% ${((1 - up) * 100).toFixed(2)}%`);
  }
  return `polygon(${points.join()})`;
}
