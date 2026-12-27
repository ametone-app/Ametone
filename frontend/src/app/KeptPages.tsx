import { memo, startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LOW_MEMORY } from "./lowMemory";
import { pageScroller } from "./pageScroll";
import { PageShown } from "./pageShown";
import { PageScope, pageScope, type PageScopeValue, type ViewId } from "./router";

/** Pages kept alive once visited: Library, Study, Stats and Settings. Import is made fresh each time (its preview must not
 *  keep playing out of sight); the kit is a development page. */
const KEPT: ViewId[] = ["library", "study", "stats", "settings"];

/** Settings is built before its first visit, while nothing else goes on: building it at the press holds a phone's screen
 *  still for 150 ms (VIS-50). Not where memory is short. */
const AHEAD: ViewId = "settings";
const AHEAD_MS = 3000;
const PREPARES = !LOW_MEMORY && "requestIdleCallback" in window && matchMedia("(pointer: coarse)").matches;

/** One kept page: it re-renders only from its own state, not when the shell does. */
const Page = memo(
  function Page({ scope, render }: { scope: PageScopeValue; render: () => ReactNode }) {
    return <PageScope.Provider value={scope}>{render()}</PageScope.Provider>;
  },
  (a, b) => a.scope === b.scope,
);

/** Library, Study, Stats and Settings stay built once visited and are hidden meanwhile, since building one takes 50-100 ms on a
 *  phone. Each keeps its last address (PageScope) and scroll position. */
export function KeptPages({ view, pages, ahead }: { view: ViewId; pages: Partial<Record<ViewId, () => ReactNode>>; ahead: boolean }) {
  const [seen, setSeen] = useState<ViewId[]>([]);
  if (KEPT.includes(view) && !seen.includes(view)) setSeen([...seen, view]);
  const prepare = PREPARES && ahead && !seen.includes(AHEAD);
  useEffect(() => {
    if (!prepare) return;
    let idle = 0;
    const t = setTimeout(() => {
      idle = requestIdleCallback(() => startTransition(() => setSeen((s) => (s.includes(AHEAD) ? s : [...s, AHEAD]))));
    }, AHEAD_MS);
    return () => { clearTimeout(t); cancelIdleCallback(idle); };
  }, [prepare]);
  const [scopes] = useState(() => {
    const m = new Map<ViewId, PageScopeValue>();
    return (v: ViewId) => m.get(v) ?? (m.set(v, pageScope(v)), m.get(v)!);
  });
  const scrolls = useRef(new Map<ViewId, number>());
  const shown = useRef(view);

  // Noted as it scrolls: once another page shows, a shorter one has already cut the position.
  useEffect(() => {
    const note = (e: Event) => {
      const at = pageScroller();
      if (e.target === at || e.target === document) scrolls.current.set(shown.current, at.scrollTop);
    };
    window.addEventListener("scroll", note, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", note, { capture: true });
  }, []);

  // Leaving a page keeps its scroll; coming back puts it back (a page seen for the first time starts at the top).
  useLayoutEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    pageScroller().scrollTo({ top: scrolls.current.get(view) ?? 0, behavior: "instant" });
  }, [view]);

  return (
    <>
      {seen.map((v) => (
        <div key={v} data-page={v} hidden={v !== view} inert={v !== view}>
          <PageShown.Provider value={v === view}>
            <Page scope={scopes(v)} render={pages[v] ?? (() => null)} />
          </PageShown.Provider>
        </div>
      ))}
      {!KEPT.includes(view) && pages[view]?.()}
    </>
  );
}
