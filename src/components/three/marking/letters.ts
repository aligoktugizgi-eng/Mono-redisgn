/** Where a picture of words lies, in pixels of the page. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Draws the words of an element exactly where they stand on the page, white on black, with the screen's own pixels.
 * `left` and `top` are where the picture's floor begins in the window. `reach` is how far the longest line goes across.
 */
export function letters(text: HTMLElement, { left, top }: { left: number; top: number }, ratio: number) {
  const style = getComputedStyle(text);
  const around = text.getBoundingClientRect();
  // Room for what hangs below the last line.
  const room = Math.ceil(parseFloat(style.fontSize) * 0.4);
  const box: Box = { left: around.left - left - room, top: around.top - top - room, width: around.width + room * 2, height: around.height + room * 2 };
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.ceil(box.width * ratio), Math.ceil(box.height * ratio)];
  const pen = canvas.getContext("2d", { alpha: false })!;
  pen.scale(canvas.width / box.width, canvas.height / box.height);
  pen.translate(-left - box.left, -top - box.top);
  pen.font = `${style.fontWeight} semi-expanded ${style.fontSize} ${style.fontFamily}`;
  pen.fillStyle = "#fff";
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("M");
  const rtl = style.direction === "rtl";
  if (rtl) [pen.direction, pen.textAlign] = ["rtl", "right"];

  let reach = 0;
  const range = document.createRange();
  const nodes = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode as Text;
    // Letter by letter, each has the place the page gave it. Arabic letters are joined, so there it goes word by word.
    for (const { 0: piece, index } of node.data.matchAll(rtl ? /\S+/g : /\S/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + piece.length);
      const at = range.getBoundingClientRect();
      pen.fillText(piece, rtl ? at.right : at.left, at.top + (at.height - up - down) / 2 + up);
      reach = Math.max(reach, rtl ? around.right - at.left : at.right - around.left);
    }
  }
  return { canvas, box, reach };
}
