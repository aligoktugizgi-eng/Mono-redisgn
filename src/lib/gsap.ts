import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** Import GSAP from here, so plugins are registered once and every tween shares one house style. */
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);
gsap.defaults({ ease: "power3.out", duration: 1.1 });

/** For gsap.matchMedia(): motion runs only for visitors who have not asked for less of it. */
export const motionOk = "(prefers-reduced-motion: no-preference)";
/** Weighted scrolling is for mouse and trackpad. Touch screens keep their own, which is smoother there than any script. */
export const wheelOk = `${motionOk} and (hover: hover) and (pointer: fine)`;
/** Movement tied to the scroll position: also on tablets, but not on phones, which have little room for depth. */
export const scrollMotionOk = `${wheelOk}, ${motionOk} and (min-width: 48rem) and (min-height: 40rem)`;

export { gsap, ScrollTrigger, SplitText, useGSAP };
