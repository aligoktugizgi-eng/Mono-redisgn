import { categoryIds, projects, type Category, type Project } from "./projects";
import { expertiseNav, type ExpertiseKey } from "./routes";

export type Sort = "number" | "area" | "name";

export interface Picks {
  query: string;
  category: Category | "";
  city: string;
  status: "" | "done" | "ongoing";
  /** The work a project's name records. */
  system: ExpertiseKey | "";
  sort: Sort;
}

export const noPicks: Picks = { query: "", category: "", city: "", status: "", system: "", sort: "number" };

/** Without capitals and accents, so that "sisecam" finds Şişecam and "ISTANBUL" finds İstanbul. */
const fold = (text: string) =>
  text.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");

const index = new Map(projects.map((project) => [project, fold(`${project.name} ${project.district} ${project.city}`)]));

const matches = (project: Project, { query, category, city, status, system }: Picks) =>
  (!category || project.category === category) &&
  (!city || project.city === city) &&
  (!system || project.system === system) &&
  (!status || project.ongoing === (status === "ongoing")) &&
  fold(query)
    .split(/\s+/)
    .every((word) => index.get(project)!.includes(word));

const orders: Record<Sort, (a: Project, b: Project) => number> = {
  number: (a, b) => a.n - b.n,
  area: (a, b) => b.area - a.area || a.n - b.n,
  name: (a, b) => a.name.localeCompare(b.name, "tr") || a.n - b.n,
};

export const search = (picks: Picks) => projects.filter((project) => matches(project, picks)).sort(orders[picks.sort]);

/** How many of each kind would be left, whatever kind is picked now. */
export function countKinds(picks: Picks): Map<Category, number> {
  const counts = new Map<Category, number>();
  for (const { category } of search({ ...picks, category: "" })) counts.set(category, (counts.get(category) ?? 0) + 1);
  return counts;
}

/** The kinds of work that are recorded at all. */
export const recorded = expertiseNav.filter((key) => projects.some(({ system }) => system === key));

export const cities = [...new Set(projects.map(({ city }) => city).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));

/** The picks as they stand in the address of the page. */
export function toParams({ query, category, city, status, system, sort }: Picks): URLSearchParams {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (category) params.set("kind", category);
  if (city) params.set("city", city);
  if (system) params.set("work", system);
  if (status) params.set("status", status);
  if (sort !== "number") params.set("sort", sort);
  return params;
}

/** Anything the list does not know is left out. */
export function fromParams(params: URLSearchParams): Picks {
  const pick = <T extends string>(name: string, known: readonly T[]) => known.find((value) => value === params.get(name));
  return {
    query: params.get("q") ?? "",
    category: pick("kind", categoryIds) ?? "",
    city: pick("city", cities) ?? "",
    system: pick("work", recorded) ?? "",
    status: pick("status", ["done", "ongoing"]) ?? "",
    sort: pick("sort", ["area", "name"]) ?? "number",
  };
}
