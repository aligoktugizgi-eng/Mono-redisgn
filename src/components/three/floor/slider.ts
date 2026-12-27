/** What one press of an arrow key does, and one of Page up or Page down. */
const steps = { ArrowUp: 0.05, ArrowDown: -0.05, PageUp: 0.25, PageDown: -0.25, Home: -1, End: 1 } as const;
/** Within this many pixels of the top line, a hand takes hold of it. Further away, the line comes to the hand. */
const REACH = 28;

export interface Slider {
  /** Draws the layers this far apart, from 0 to 1. */
  show: (gap: number) => void;
  disconnect: () => void;
}

interface SliderEvents {
  onPull: (gap: number) => void;
  onRelease: () => void;
}

/**
 * The slider beside the model is a small drawing of the four layers. A hand pulls the top line up, and the layers part.
 * Its first child is the track. Its styles read how far it is open from --open.
 */
export function connectSlider(element: HTMLElement, { onPull, onRelease }: SliderEvents): Slider {
  const track = element.firstElementChild!;
  let shown = 1;
  let hold: { id: number; at: (y: number) => number } | null = null;

  const show = (gap: number) => {
    if (gap === shown) return;
    shown = gap;
    element.style.setProperty("--open", gap.toFixed(4));
    element.ariaValueNow = String(Math.round(gap * 100));
  };
  const pull = (gap: number) => {
    const within = Math.min(1, Math.max(0, gap));
    // At once, so the line never trails the finger. The model follows with its own weight.
    show(within);
    onPull(within);
  };

  const down = (event: PointerEvent) => {
    if (hold || event.button !== 0) return;
    const { bottom, height } = track.getBoundingClientRect();
    const off = shown - (bottom - event.clientY) / height;
    const by = Math.abs(off) * height < REACH ? off : 0;
    hold = { id: event.pointerId, at: (y) => (bottom - y) / height + by };
    element.setPointerCapture(event.pointerId);
    pull(hold.at(event.clientY));
  };
  const move = (event: PointerEvent) => {
    if (hold?.id === event.pointerId) pull(hold.at(event.clientY));
  };
  const up = (event: PointerEvent) => {
    if (hold?.id !== event.pointerId) return;
    hold = null;
    onRelease();
  };
  const key = (event: KeyboardEvent) => {
    const step = steps[event.key as keyof typeof steps];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    pull(shown + step);
    onRelease();
  };

  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);
  element.addEventListener("keydown", key);
  return {
    show,
    disconnect: () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      element.removeEventListener("keydown", key);
    },
  };
}
