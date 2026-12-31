// Search and Files share Import's page (IMP-65): Search is as tall as its results need, Files takes the rest down to the
// island's place. Where too little is left Files is its title row alone and the results scroll above it.
import { useLayoutEffect, type RefObject } from "react";
import { remPx } from "@/util/useMediaQuery";

/** Under this height (rem) a file area is of no use: Files folds. With the switch on a line of its own it needs more. */
const LEAST = 13.5, LEAST_LINE = 2.5;
/** What the results keep on a very low screen (rem); there the page scrolls. */
const RESULTS = 12;

export function useSharedRoom(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const page = ref.current!, search = page.querySelector<HTMLElement>('[data-import="search"]')!, files = page.querySelector<HTMLElement>('[data-import="files"]')!;
    let room = 0, wide = 0;
    const place = () => {
      if (!page.checkVisibility()) return;
      const box = search.querySelector<HTMLElement>("[data-results]"), inner = box?.firstElementChild as HTMLElement | null;
      const rem = remPx(), gap = rem, all = parseFloat(getComputedStyle(page).minHeight), found = inner?.offsetHeight ?? 0;
      const head = files.firstElementChild!.querySelector<HTMLElement>("[data-fold-press] + *")!.offsetHeight + 2;
      // The card without its results: down to where they begin, and its own edge under them.
      const card = search.firstElementChild, base = box ? box.getBoundingClientRect().top - card!.getBoundingClientRect().top + parseFloat(getComputedStyle(box.parentElement!).paddingBottom) + 1 : 0;
      const need = base ? base + found : 0, line = files.querySelector(":scope > * > :last-child [data-delete-after]") ? LEAST_LINE : 0;
      const fold = all - gap - need < (LEAST + line) * rem;
      const tall = fold && base ? Math.max(all - gap - head, base + Math.min(found, RESULTS * rem)) : need;
      // Another window size places it at once; only the results move it.
      page.toggleAttribute("data-still", room !== all || wide !== page.offsetWidth);
      room = all; wide = page.offsetWidth;
      page.toggleAttribute("data-fold", fold);
      page.style.setProperty("--search-h", `${tall}px`);
      page.style.setProperty("--fold-h", `${head}px`);
    };
    const sizes = new ResizeObserver(place);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(page);
      const box = search.querySelector("[data-results]");
      for (const e of [box?.firstElementChild, ...(box?.parentElement?.children ?? [])]) if (e && e !== box) sizes.observe(e);
      place();
    };
    const parts = new MutationObserver(watch); // the search field or a source's entry came or went
    parts.observe(search, { childList: true, subtree: true });
    watch();
    return () => { sizes.disconnect(); parts.disconnect(); };
  }, [ref]);
}
