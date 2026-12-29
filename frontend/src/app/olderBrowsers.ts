// Browser functions the page and the library use that a browser of the last years may lack (Safari before 17.4, an Android
// System WebView before 116). Loaded first; what the browser has itself is left alone.
interface Seen { opacityProperty?: boolean; checkOpacity?: boolean; visibilityProperty?: boolean; checkVisibilityCSS?: boolean }

/** Drawn at all: no hidden box around it, and with the options neither see-through nor `visibility: hidden`. */
function drawn(at: Element, o: Seen): boolean {
  if (!at.isConnected || !at.getClientRects().length) return false;
  if ((o.visibilityProperty || o.checkVisibilityCSS) && getComputedStyle(at).visibility !== "visible") return false;
  for (let el: Element | null = at; el; el = el.parentElement) {
    const s = getComputedStyle(el);
    if (el !== at && s.contentVisibility === "hidden") return false;
    if ((o.opacityProperty || o.checkOpacity) && s.opacity === "0") return false;
  }
  return true;
}

function checkVisibility(this: Element, o: Seen = {}) { return drawn(this, o); }

/** Ends with the first of `signals` that ends. */
function any(signals: Iterable<AbortSignal>): AbortSignal {
  const all = [...signals], c = new AbortController(), over = all.find((s) => s.aborted);
  if (over) c.abort(over.reason);
  else for (const s of all) s.addEventListener("abort", () => c.abort(s.reason), { once: true, signal: c.signal });
  return c.signal;
}

function timeout(ms: number): AbortSignal {
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException("The operation timed out.", "TimeoutError")), ms);
  return c.signal;
}

function toSorted<T>(this: T[], by?: (a: T, b: T) => number): T[] {
  return [...this].sort(by);
}

const lend = (to: object, name: string, value: unknown) => {
  if (!(name in to)) Object.defineProperty(to, name, { value, configurable: true, writable: true });
};
lend(Element.prototype, "checkVisibility", checkVisibility);
lend(AbortSignal, "any", any);
lend(AbortSignal, "timeout", timeout);
lend(Array.prototype, "toSorted", toSorted);

// What the Android app tells the page before its scripts run; a WebView that cannot do that is asked here.
const told = (window as { ametoneFacts?: { json(): string } }).ametoneFacts;
if (told) for (const [k, v] of Object.entries(JSON.parse(told.json()) as Record<string, unknown>)) if (!(k in window)) lend(window, k, v);

/** The colours of the whole design (oklch) are unknown here: the text could not be read. */
export const TOO_OLD = !CSS.supports("color", "oklch(0 0 0)");
