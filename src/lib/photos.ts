import type { ExpertiseKey } from "./routes";

/** Where a crop looks, across and down. Without an entry here it looks at the middle. */
export const photoFocus: Record<string, string> = {
  "partners/barikell": "72% 50%",
  "partners/rinol-drt-polish": "42% 0%",
};

/** The photograph that stands for each service, in /photos. */
export const expertisePhoto: Record<ExpertiseKey, string> = {
  concrete: "laser-screed",
  coating: "epoxy",
  xcoat: "xcoat-hall",
  polishing: "polished-concrete",
  levelling: "straightedge",
  testing: "deflectometer",
  maintenance: "joint-repair",
};

/** One for each step of the work, in the order of the steps in the texts. */
export const stepPhotos: Record<ExpertiseKey, string[]> = {
  concrete: [
    "instruments",
    "instruments",
    "laser-screed",
    "power-trowels",
    "card-joint",
    "fresh-concrete",
    "partners/adfil",
    "partners/barikell",
    "card-concrete",
    "partners/permaban",
  ],
  coating: ["coating-hall", "epoxy", "coating-work"],
  xcoat: ["xcoat-texture", "xcoat-half", "coating-work", "xcoat-hall"],
  polishing: ["dark-floor", "crack-repair", "card-polishing", "polished-concrete"],
  levelling: ["narrow-aisle", "straightedge", "partners/perfector", "card-racks"],
  testing: ["moisture-meter", "schmidt-hammer", "deflectometer"],
  maintenance: ["xcoat-scrubber", "renewed-hall", "crack-repair"],
};

/** In the order of the tests in the texts. */
export const testPhotos = [
  "deflectometer",
  "moisture-meter",
  "schmidt-hammer",
  "straightedge",
  "card-gloss",
  "dark-floor",
  "instruments",
  "partners/monoblok-flooring-test-laboratuvar",
];

export const galleries: Partial<Record<ExpertiseKey, string[]>> = {
  coating: ["epoxy", "coating-work", "card-coating", "coating-hall"],
  xcoat: ["xcoat-drops", "xcoat-plant", "xcoat-scrubber", "xcoat-food", "xcoat-texture", "xcoat-half"],
  polishing: ["polished-concrete", "card-polishing", "card-gloss"],
  maintenance: ["joint-repair", "renewed-hall", "card-joint"],
};
