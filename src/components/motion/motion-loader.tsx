"use client";

import dynamic from "next/dynamic";

/** GSAP and Lenis arrive after the page is interactive, so they never delay it. */
export const MotionLoader = dynamic(() => import("./page-motion"), { ssr: false });
