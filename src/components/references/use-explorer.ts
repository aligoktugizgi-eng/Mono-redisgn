import { useCallback, useEffect, useRef, useState } from "react";
import { fromParams, noPicks, toParams, type Picks } from "@/lib/project-search";
import { projects } from "@/lib/projects";

/** Browsers refuse an address that changes with every key. */
const pause = 350;

const address = (picks: Picks, project?: number) => {
  const params = toParams(picks);
  if (project) params.set("project", String(project));
  return `${location.pathname}${params.size ? `?${params}` : ""}`;
};

/** Some frames and busy browsers refuse to change the address. The page has to work without it. */
const write = (how: "pushState" | "replaceState", state: unknown, to: string) => {
  try {
    history[how](state, "", to);
  } catch {}
};

/** What was set in the fields before the scripts were there to hear it. */
const early = (fields: HTMLElement) => {
  const set = [...fields.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")].filter(({ name, value }) => value !== noPicks[name as keyof Picks]);
  return Object.fromEntries(set.map(({ name, value }) => [name, value])) as Partial<Picks>;
};

/**
 * What is searched for, and the project that is open. Both stand in the address of the page: a view can be shared
 * and survives a reload, and the browser's back button closes a project. What is on screen never waits for the address.
 */
export function useExplorer() {
  const [picks, setPicks] = useState(noPicks);
  const [open, setOpen] = useState<number>();
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fields = useRef<HTMLDivElement>(null);

  const pick = useCallback((change: Partial<Picks>) => {
    setPicks((now) => {
      const next = { ...now, ...change };
      clearTimeout(late.current);
      late.current = setTimeout(() => write("replaceState", null, address(next)), pause);
      return next;
    });
  }, []);

  // The page itself is built without an address, so it is read once the page stands.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(location.search);
      const n = Number(params.get("project"));
      setPicks(fromParams(params));
      setOpen(projects.some((project) => project.n === n) ? n : undefined);
    };
    read();
    const set = early(fields.current!);
    if (Object.keys(set).length) pick(set);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("popstate", read);
      clearTimeout(late.current);
      clearTimeout(leaving.current);
    };
  }, [pick]);

  const show = useCallback(
    (project: number) => {
      setOpen(project);
      clearTimeout(late.current);
      clearTimeout(leaving.current);
      // Only the first one is a step of its own. Leafing through the others stays on that step.
      if (open || history.state?.opened) write("replaceState", { ...history.state }, address(picks, project));
      else {
        write("replaceState", null, address(picks));
        write("pushState", { opened: true }, address(picks, project));
      }
    },
    [open, picks],
  );

  const close = useCallback(() => {
    setOpen(undefined);
    const tidy = () => write("replaceState", null, address(picks));
    // The visitor came straight to this project.
    if (!history.state?.opened) return tidy();
    history.back();
    // Where a browser does not go back, the project leaves the address this way.
    leaving.current = setTimeout(() => history.state?.opened && tidy(), 600);
  }, [picks]);

  return { fields, picks, pick, open, show, close };
}
