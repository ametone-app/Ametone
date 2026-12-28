// What opens or closes in place cannot be pressed twice by mistake (VIS-52): presses made before the change is on screen
// were meant for the screen before it, and are dropped: buttons with `aria-expanded`, Up Next, selecting and the capsule.
import { useSelection } from "@/stores/selection";
import { useGoingOpen } from "./going/going";

const OPENING_MS = 250; // the same button again while its part still glides open or closed
const TOGGLE = "[aria-expanded]:not([aria-haspopup]), [data-queue-toggle]";

let shownAt = 0;
let last: Element | null = null;

/** The screen changes in place with this press: until that is drawn, presses count for nothing. */
function changesInPlace() {
  shownAt = Infinity;
  const done = () => { shownAt = Math.min(shownAt, performance.now()); };
  requestAnimationFrame(() => requestAnimationFrame(done));
  setTimeout(done, 1000); // a page out of sight draws nothing
}

export function startSteadyPress() {
  const onClick = (e: MouseEvent) => {
    const toggle = e.target instanceof Element ? e.target.closest(TOGGLE) : null;
    if (e.timeStamp < shownAt + (toggle && toggle === last ? OPENING_MS : 0)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    last = toggle;
    if (toggle) changesInPlace();
  };
  window.addEventListener("click", onClick, true);
  // Selecting starts and ends, the capsule opens and closes: the bar and the rows change under the finger.
  useSelection.subscribe((s, was) => { if (!s.items.length !== !was.items.length) changesInPlace(); });
  useGoingOpen.subscribe((s, was) => { if (s.open !== was.open) changesInPlace(); });
}
