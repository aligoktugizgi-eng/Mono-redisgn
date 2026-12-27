/**
 * Tells how far a film has been scrolled, in scenes: 0 at the top of the page, and a whole number whenever an element
 * marked data-scene is in the middle of the picture. Without any, the film has one move, which ends when the page has
 * moved on by the height of the picture. Returns how to stop.
 */
export function follow(picture: HTMLElement, onScene: (scene: number) => void) {
  const section = picture.closest("section");
  const scenes = [...(section?.querySelectorAll("[data-scene]") ?? [])];
  /** Where the page has to be scrolled for each scene. */
  let marks = [0, 1];

  const onScroll = () => {
    const y = window.scrollY;
    let next = 1;
    while (next < marks.length - 1 && marks[next]! <= y) next += 1;
    const [before, after] = [marks[next - 1]!, marks[next]!];
    onScene(Math.max(0, Math.min(next - 1 + (y - before) / (after - before), marks.length - 0.9)));
  };
  const measure = () => {
    const height = picture.clientHeight;
    const places = scenes.map((scene) => {
      const box = scene.getBoundingClientRect();
      return box.top + window.scrollY + (box.height - height) / 2;
    });
    marks = [0, ...(places.length > 0 ? places : [height])];
    onScroll();
  };

  measure();
  const sizes = new ResizeObserver(measure);
  sizes.observe(picture);
  if (section) sizes.observe(section);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    sizes.disconnect();
    window.removeEventListener("scroll", onScroll);
  };
}
