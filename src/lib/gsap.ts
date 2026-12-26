import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** Import GSAP from here, so plugins are registered once and every tween shares one house style. */
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);
gsap.defaults({ ease: "power3.out", duration: 1.1 });

/** For gsap.matchMedia(): motion runs only for visitors who have not asked for less of it. */
export const motionOk = "(prefers-reduced-motion: no-preference)";
/** Movement tied to the scroll position is for mouse and trackpad. Touch scrolling stays native. */
export const scrollMotionOk = `${motionOk} and (hover: hover) and (pointer: fine)`;

export { gsap, ScrollTrigger, SplitText, useGSAP };
