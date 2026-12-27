// While a sheet, a dialog or the capsule moves, what moves behind it rests (PLY-70): the glass over it is then not drawn anew each frame.
const SPARE_MS = 60, DRAG_MS = 150;

let until = 0, timer: ReturnType<typeof setTimeout> | undefined;
const heard = new Set<(moving: boolean) => void>();

export const sheetMoving = () => until > 0;
export function onSheetMotion(fn: (moving: boolean) => void) {
  heard.add(fn);
  return () => void heard.delete(fn);
}

function tell(moving: boolean) {
  document.documentElement.toggleAttribute("data-sheet-moving", moving);
  heard.forEach((fn) => fn(moving));
}

/** A sheet moves for the next `ms`. */
export function sheetMovesFor(ms: number) {
  const end = performance.now() + ms, first = !until;
  if (end <= until) return;
  until = end;
  clearTimeout(timer);
  timer = setTimeout(() => { until = 0; tell(false); }, ms);
  if (first) tell(true);
}

export function watchSheets() {
  document.addEventListener("animationstart", (e) => {
    const el = e.target as HTMLElement;
    if (e.pseudoElement || !el.matches("[role=dialog][data-state]")) return;
    const ms = Math.max(0, ...el.getAnimations().map((a) => Number(a.effect?.getComputedTiming().endTime) || 0).filter(Number.isFinite));
    if (ms) sheetMovesFor(Math.min(ms, 1000) + SPARE_MS);
  }, true);
  document.addEventListener("transitionrun", (e) => {
    if ((e.target as Element).matches(".going") && e.propertyName === "height") sheetMovesFor(Math.min(1000, 1000 * parseFloat(getComputedStyle(e.target as Element).transitionDuration)) + SPARE_MS);
  }, true);
  document.addEventListener("pointermove", (e) => {
    const sheet = (e.target as Element).closest?.<HTMLElement>("[role=dialog][data-state=open]");
    if (sheet && parseFloat(sheet.style.getPropertyValue("--sheet-dy")) > 0) sheetMovesFor(DRAG_MS);
  }, { passive: true });
}
