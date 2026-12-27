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

/**
 * What is searched for, and the project that is open. Both stand in the address of the page: a view can be shared
 * and survives a reload, and the browser's back button closes a project.
 */
export function useExplorer() {
  const [picks, setPicks] = useState(noPicks);
  const [open, setOpen] = useState<number>();
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The page itself is built without an address, so it is read once the page stands.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(location.search);
      const n = Number(params.get("project"));
      setPicks(fromParams(params));
      setOpen(projects.some((project) => project.n === n) ? n : undefined);
    };
    read();
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("popstate", read);
      clearTimeout(late.current);
    };
  }, []);

  const pick = useCallback((change: Partial<Picks>) => {
    setPicks((now) => {
      const next = { ...now, ...change };
      clearTimeout(late.current);
      late.current = setTimeout(() => history.replaceState(null, "", address(next)), pause);
      return next;
    });
  }, []);

  const show = useCallback(
    (project: number) => {
      clearTimeout(late.current);
      // Only the first one is a step of its own. Leafing through the others stays on that step.
      if (open) history.replaceState({ ...history.state }, "", address(picks, project));
      else {
        history.replaceState(null, "", address(picks));
        history.pushState({ opened: true }, "", address(picks, project));
      }
      setOpen(project);
    },
    [open, picks],
  );

  const close = useCallback(() => {
    if (history.state?.opened) history.back();
    else {
      // The visitor came straight to this project.
      history.replaceState(null, "", address(picks));
      setOpen(undefined);
    }
  }, [picks]);

  return { picks, pick, open, show, close };
}
