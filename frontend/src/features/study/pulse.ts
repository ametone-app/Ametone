// Beats for Study's timer. They come from a worker, which keeps its pace in the background; when it cannot load
// (offline), from the page. The timer reads the clock at each, so late ones lose nothing.
let stop: (() => void) | null = null;

export function startPulse(beat: () => void) {
  if (stop) return;
  let timer: number | undefined;
  const fromPage = () => { timer ??= window.setInterval(beat, 500); };
  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL("./clock.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = beat;
    worker.onerror = fromPage;
  } catch {
    fromPage();
  }
  document.addEventListener("visibilitychange", beat);
  stop = () => {
    worker?.terminate();
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", beat);
    stop = null;
  };
}

export const stopPulse = () => stop?.();
