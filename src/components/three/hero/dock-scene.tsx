"use client";

import { Dock } from "./dock";
import { hallScene } from "./hall-scene";

/** The dock door at the top of the contact page. */
export default hallScene((...set) => new Dock(...set));
