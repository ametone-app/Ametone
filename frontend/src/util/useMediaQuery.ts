import { useSyncExternalStore } from "react";

const queries = new Map<string, MediaQueryList>();
/** One list per query: every row of a long list asks. */
const queryList = (query: string) => queries.get(query) ?? (queries.set(query, window.matchMedia(query)), queries.get(query)!);

/** Live `matchMedia` result (false during SSR/tests without matchMedia). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = queryList(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => queryList(query).matches,
    () => false,
  );
}

/** The root font size in px: Interface Size (and theme.css on very wide screens) change it. */
export function remPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

/** Fired after Interface Size changes the root font size (app/uiScale.ts). */
export const UI_SCALE_EVENT = "ametone:uiscale";

/** Whether the window is at least `rem` wide in the UI's own rem, so Interface Size counts; media queries use the browser's
 *  base size. */
export function useMinWidthRem(rem: number): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("resize", cb);
      window.addEventListener(UI_SCALE_EVENT, cb);
      return () => {
        window.removeEventListener("resize", cb);
        window.removeEventListener(UI_SCALE_EVENT, cb);
      };
    },
    () => window.innerWidth >= rem * remPx(),
    () => true,
  );
}

/** Phone layout: under 56.3rem (900 px at 100%). Scales with Interface Size. */
export const MOBILE_MAX_REM = 56.3125;
export const useIsMobile = () => !useMinWidthRem(MOBILE_MAX_REM);
