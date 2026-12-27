"use client";

import { Hall } from "./hall";
import { hallScene } from "./hall-scene";

/** The warehouse aisle at the top of the home page. */
export default hallScene((...set) => new Hall(...set));
