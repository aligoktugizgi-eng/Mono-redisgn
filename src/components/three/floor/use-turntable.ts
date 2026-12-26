import { useEffect, useRef, type RefObject } from "react";

export interface Turntable {
  yaw: number;
  pitch: number;
  zoom: number;
  dragging: boolean;
}

export const PITCH = { min: -0.12, max: 1.35 } as const;
const ZOOM = { min: 0.62, max: 1.15 } as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

interface Options {
  surface: RefObject<HTMLElement | null>;
  start: Omit<Turntable, "dragging">;
  onMove: () => void;
  /** A press without a drag. Coordinates run from -1 to 1. */
  onTap: (x: number, y: number) => void;
  onHover: (x: number, y: number) => void;
  onLeave: () => void;
}

/**
 * Free 360° rotation by mouse, touch and keyboard.
 * Touch uses `touch-action: pan-y`, so a vertical swipe still scrolls the page,
 * while a sideways drag turns the model and may then tilt it as well.
 */
export function useTurntable(options: Options) {
  const goal = useRef<Turntable>({ ...options.start, dragging: false });
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const element = options.surface.current;
    if (!element) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let travelled = 0;
    let speed = 0;
    let last = 0;
    let spread = 0;

    const place = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      return [
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      ] as const;
    };
    const gap = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const zoom = (factor: number) => {
      goal.current.zoom = clamp(goal.current.zoom * factor, ZOOM.min, ZOOM.max);
      latest.current.onMove();
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      element.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        travelled = 0;
        speed = 0;
        last = event.timeStamp;
      }
      spread = gap();
      goal.current.dragging = true;
    };

    const onPointerMove = (event: PointerEvent) => {
      const from = pointers.get(event.pointerId);
      if (!from) {
        if (event.pointerType === "mouse") latest.current.onHover(...place(event));
        return;
      }
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      travelled += Math.abs(dx) + Math.abs(dy);
      if (pointers.size > 1) {
        const now = gap();
        if (spread > 0 && now > 0) zoom(spread / now);
        spread = now;
        return;
      }
      // A full turn takes about one and a half widths, whatever the screen size.
      const rate = (Math.PI * 1.35) / Math.max(320, element.clientWidth);
      goal.current.yaw += dx * rate;
      goal.current.pitch = clamp(goal.current.pitch + dy * rate * 0.75, PITCH.min, PITCH.max);
      const elapsed = Math.max(1, event.timeStamp - last);
      last = event.timeStamp;
      speed = speed * 0.6 + ((dx * rate) / elapsed) * 0.4;
      latest.current.onMove();
    };

    const onUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return;
      spread = gap();
      if (pointers.size > 0) return;
      goal.current.dragging = false;
      if (event.type === "pointerup" && travelled < 8) latest.current.onTap(...place(event));
      // Carry the last movement on for a moment, unless the pointer had stopped.
      else if (event.timeStamp - last < 60) goal.current.yaw += clamp(speed * 260, -1.6, 1.6);
      latest.current.onMove();
    };

    const onKey = (event: KeyboardEvent) => {
      const step = 0.26;
      const { current } = goal;
      if (event.key === "ArrowLeft") current.yaw -= step;
      else if (event.key === "ArrowRight") current.yaw += step;
      else if (event.key === "ArrowUp") current.pitch = clamp(current.pitch + step, PITCH.min, PITCH.max);
      else if (event.key === "ArrowDown") current.pitch = clamp(current.pitch - step, PITCH.min, PITCH.max);
      else if (event.key === "+" || event.key === "=") zoom(0.9);
      else if (event.key === "-") zoom(1.1);
      else return;
      event.preventDefault();
      latest.current.onMove();
    };

    // Trackpad pinch only. A plain wheel always scrolls the page.
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      zoom(Math.exp(event.deltaY * 0.008));
    };
    const onLeave = () => latest.current.onLeave();

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("keydown", onKey);
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("keydown", onKey);
      element.removeEventListener("wheel", onWheel);
    };
  }, [options.surface]);

  return goal;
}
