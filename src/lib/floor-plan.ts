import { categoryIds, projects, type Category, type Project } from "./projects";

/** A rectangle on the plan: its middle, its width and its depth. */
export interface Plot {
  x: number;
  z: number;
  w: number;
  d: number;
}
export interface FloorPlan {
  /** Size of the whole plan. */
  w: number;
  d: number;
  /** One for each project with an area, in the order of the list. Joints between them are not taken off yet. */
  slabs: (Plot & { project: Project })[];
  groups: (Plot & { category: Category })[];
}

/** How far a group stands off its neighbours, on each side. */
const JOINT = 0.022;

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0);

/**
 * Fills a rectangle with others in given proportions, largest first, each as close to a square as it can be: a squarified
 * treemap. Rows are laid along the shorter side and end where one more would make their worst member longer and thinner.
 */
function fill(shares: readonly number[], { x, z, w, d }: Plot): Plot[] {
  const scale = (w * d) / sum(shares);
  const plots: Plot[] = [];
  let [left, top, wide, deep] = [x - w / 2, z - d / 2, w, d];
  let next = 0;
  while (next < shares.length) {
    const side = Math.min(wide, deep);
    let end = next;
    let row = 0;
    let worst = Infinity;
    for (; end < shares.length; end++) {
      const longer = row + shares[end]! * scale;
      const thick = (longer / side) ** 2;
      const ratio = Math.max((shares[next]! * scale) / thick, thick / (shares[end]! * scale));
      if (ratio > worst) break;
      worst = ratio;
      row = longer;
    }
    const thick = row / side;
    let along = 0;
    for (; next < end; next++) {
      const length = (shares[next]! * scale) / thick;
      if (wide >= deep) plots.push({ x: left + thick / 2, z: top + along + length / 2, w: thick, d: length });
      else plots.push({ x: left + along + length / 2, z: top + thick / 2, w: length, d: thick });
      along += length;
    }
    if (wide >= deep) [left, wide] = [left + thick, wide - thick];
    else [top, deep] = [top + thick, deep - thick];
  }
  return plots;
}

/** Every listed floor on one plan, all to the same scale and side by side with others of its kind. In Arabic it starts on the right. */
export function layPlan(w: number, d: number, rtl = false): FloorPlan {
  const side = rtl ? -1 : 1;
  const kinds = categoryIds
    .map((category) => {
      const members = projects.filter((project) => project.category === category && project.area > 0).sort((a, b) => b.area - a.area);
      return { category, members, area: sum(members.map(({ area }) => area)) };
    })
    .filter(({ area }) => area > 0)
    .sort((a, b) => b.area - a.area);

  // Joints cost small groups more of their room than large ones. A few rounds give it back, so one scale holds for all.
  const whole = sum(kinds.map(({ area }) => area));
  let shares = kinds.map(({ area }) => area / whole);
  let groups: Plot[] = [];
  for (let round = 0; round < 6; round++) {
    groups = fill(shares, { x: 0, z: 0, w, d });
    const inner = groups.map((group) => (group.w - 2 * JOINT) * (group.d - 2 * JOINT));
    const all = sum(inner);
    shares = shares.map((share, i) => share * (kinds[i]!.area / whole / (inner[i]! / all)));
  }

  const slabs = kinds.flatMap(({ members }, i) => {
    const group = groups[i]!;
    const room = { ...group, w: group.w - 2 * JOINT, d: group.d - 2 * JOINT };
    return fill(
      members.map(({ area }) => area),
      room,
    ).map((plot, k) => ({ ...plot, x: plot.x * side, project: members[k]! }));
  });
  return {
    w,
    d,
    slabs: slabs.sort((a, b) => a.project.n - b.project.n),
    groups: groups.map((group, i) => ({ ...group, x: group.x * side, category: kinds[i]!.category })),
  };
}

/** The smallest rectangle around some plots. */
export function around(plots: readonly Plot[]): Plot {
  const [left, right] = [Math.min(...plots.map(({ x, w }) => x - w / 2)), Math.max(...plots.map(({ x, w }) => x + w / 2))];
  const [top, bottom] = [Math.min(...plots.map(({ z, d }) => z - d / 2)), Math.max(...plots.map(({ z, d }) => z + d / 2))];
  return { x: (left + right) / 2, z: (top + bottom) / 2, w: right - left, d: bottom - top };
}
