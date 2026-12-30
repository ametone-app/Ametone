// The server's clock on this device, for playing the same music together: asked often, the quickest answers count.
import { askClock } from "@/api";

const KEEP_MS = 40_000;
let samples: { took: number; off: number; when: number }[] = [];
let offset = 0, known = false;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function ask(times: number) {
  for (let i = 0; i < times; i++) {
    const a = performance.now();
    try {
      const t = await askClock(), b = performance.now();
      samples.push({ took: b - a, off: t - (a + b) / 2, when: b });
    } catch {
      break;
    }
  }
  if (!samples.length) return;
  const now = performance.now();
  const fresh = samples.filter((s) => now - s.when < KEEP_MS);
  if (fresh.length) samples = fresh;
  const best = [...samples].sort((x, y) => x.took - y.took).slice(0, 3);
  offset = best.reduce((sum, s) => sum + s.off, 0) / best.length;
  known = true;
}

async function run(times: number) {
  await ask(times);
  if (users) timer = setTimeout(() => void run(2), 3000);
}

/** Keep the clock while it is needed. Returns how to let it go. */
export function holdClock(): () => void {
  if (!users++) {
    samples = [];
    known = false;
    void run(10);
  }
  return () => {
    if (--users) return;
    clearTimeout(timer);
  };
}

/** Not before the first round of answers is worked out: `clockNow` is far off until then. */
export const clockKnown = () => known;
/** The server's time now, in ms. */
export const clockNow = () => performance.now() + offset;
