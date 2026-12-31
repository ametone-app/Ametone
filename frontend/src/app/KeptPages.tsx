import { memo, startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { settle } from "@/features/backdrop/ink";
import { LOW_MEMORY } from "./lowMemory";
import { useHidden } from "./minimal";
import { pageScroller } from "./pageScroll";
import { PageShown } from "./pageShown";
import { PageScope, pageScope, type PageScopeValue, type ViewId } from "./router";

/** Pages kept alive once visited: Library, Study, Stats and Settings. Import is made fresh each time (its preview must not
 *  keep playing out of sight); the kit is a development page. */
const KEPT: ViewId[] = ["library", "study", "stats", "settings"];

/** Settings and Stats are built before their first visit, one after the other, after 3 s without a press, key or scroll:
 *  building takes up to 90 ms, which would show in whatever moves (VIS-50, VIS-51). Not where memory is short. */
const AHEAD: ViewId[] = ["settings", "stats"];
const AHEAD_MS = 3000;
const USED = ["pointerdown", "keydown", "wheel", "scroll"] as const;
const PREPARES = !LOW_MEMORY && "requestIdleCallback" in window;

/** One kept page: it re-renders only from its own state, not when the shell does. */
const Page = memo(
  function Page({ scope, render }: { scope: PageScopeValue; render: () => ReactNode }) {
    return <PageScope.Provider value={scope}>{render()}</PageScope.Provider>;
  },
  (a, b) => a.scope === b.scope,
);

/** Library, Study, Stats and Settings stay built once visited and are hidden meanwhile with their layout kept (`data-away`, app.css),
 *  since building one takes 50-100 ms on a phone. Each keeps its last address (PageScope) and scroll position. */
export function KeptPages({ view, pages, ahead }: { view: ViewId; pages: Partial<Record<ViewId, () => ReactNode>>; ahead: boolean }) {
  const [seen, setSeen] = useState<ViewId[]>([]);
  if (KEPT.includes(view) && !seen.includes(view)) setSeen([...seen, view]);
  // Pictures came or went: the pages out of sight are built anew, with or without them.
  const plain = useHidden("pictures"), [builtPlain, setBuiltPlain] = useState(plain);
  if (plain !== builtPlain) {
    setBuiltPlain(plain);
    setSeen(seen.filter((v) => v === view));
  }
  const next = PREPARES && ahead ? AHEAD.find((v) => pages[v] && !seen.includes(v)) : undefined;
  useEffect(() => {
    if (!next) return;
    let idle = 0, t = 0;
    const build = () => startTransition(() => setSeen((s) => (s.includes(next) ? s : [...s, next])));
    const wait = () => {
      clearTimeout(t);
      cancelIdleCallback(idle);
      t = window.setTimeout(() => { idle = requestIdleCallback(build); }, AHEAD_MS);
    };
    wait();
    for (const e of USED) window.addEventListener(e, wait, { capture: true, passive: true });
    return () => {
      clearTimeout(t);
      cancelIdleCallback(idle);
      for (const e of USED) window.removeEventListener(e, wait, { capture: true });
    };
  }, [next]);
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
    settle(); // the lettering of this page over your own picture
  }, [view]);

  return (
    <>
      {seen.map((v) => (
        <div key={v} data-page={v} data-away={v !== view || undefined} inert={v !== view}>
          <PageShown.Provider value={v === view}>
            <Page scope={scopes(v)} render={pages[v] ?? (() => null)} />
          </PageShown.Provider>
        </div>
      ))}
      {!KEPT.includes(view) && pages[view]?.()}
    </>
  );
}
