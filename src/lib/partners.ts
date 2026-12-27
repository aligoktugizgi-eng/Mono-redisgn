import type { Entry } from "@/content/types";
import ar from "@/content/partners.ar.json";
import en from "@/content/partners.en.json";
import tr from "@/content/partners.tr.json";
import type { ExpertiseKey, Locale, PartnerId } from "./routes";

export interface PartnerText {
  name: string;
  category: string;
  short: string;
  /** The first title is empty: that text opens the page. */
  body: Entry[];
  products: { title: string; items: Entry[] };
}

/** Filters of the technology portfolio. The laboratory and the service team belong to none of them. */
export const partnerGroups = ["fibre", "joint", "chemicals", "surface"] as const;
export type PartnerGroup = (typeof partnerGroups)[number];

/** Parts of a floor in the drawing on a partner's page, from the ground up. */
export type FloorPart = "ground" | "concrete" | "joint" | "hardener" | "coating" | "surface";

interface PartnerFacts {
  group?: PartnerGroup;
  site?: string;
  /** Where its products do their work. */
  part: FloorPart;
  /** The service of Monoblok that uses them. */
  expertise: ExpertiseKey;
  /** Pixels of its logo in /photos/logos. */
  logo: [width: number, height: number];
}

export const partners: Record<PartnerId, PartnerFacts> = {
  dramix: { group: "fibre", site: "https://www.bekaert.com/", part: "concrete", expertise: "concrete", logo: [640, 142] },
  adfil: { group: "fibre", site: "https://www.adfil.com/", part: "concrete", expertise: "concrete", logo: [640, 141] },
  permaban: { group: "joint", site: "https://www.permaban.com/", part: "joint", expertise: "maintenance", logo: [640, 179] },
  rocland: { group: "surface", site: "https://www.rocland.eu/", part: "hardener", expertise: "concrete", logo: [171, 200] },
  perk: { group: "surface", part: "hardener", expertise: "concrete", logo: [640, 197] },
  "rinol-drt-polish": { group: "surface", part: "surface", expertise: "polishing", logo: [456, 200] },
  rinol: { group: "surface", part: "coating", expertise: "coating", logo: [532, 200] },
  "rinol-crete": { group: "chemicals", part: "coating", expertise: "coating", logo: [295, 200] },
  "monoblok-flooring-test-laboratuvar": { part: "ground", expertise: "testing", logo: [640, 144] },
  "monoblok-service": { part: "surface", expertise: "maintenance", logo: [640, 187] },
  perfector: { group: "surface", part: "surface", expertise: "levelling", logo: [640, 145] },
  "joint-fighter": { group: "joint", part: "joint", expertise: "maintenance", logo: [640, 112] },
  barikell: { group: "surface", part: "surface", expertise: "concrete", logo: [640, 149] },
};

export const partnerText = { tr, en, ar } as unknown as Record<Locale, Record<PartnerId, PartnerText>>;
