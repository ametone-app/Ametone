import { getCacheStatus } from "@/api";
import { toastFail } from "@/app/toastFail";
import { useSource } from "@/stores/downloadSource";
import { usePipeline } from "@/stores/pipelineStore";

const POLL_MS = 600;
let timer: ReturnType<typeof setInterval> | null = null;
let generation = 0;

export function stopCachePoll() {
  generation++; // late responses of the old poll are ignored
  if (timer) clearInterval(timer);
  timer = null;
}

/** Poll `/cache-status` every 600 ms; the first half of the bar is the cache phase. */
export function startCachePoll(url: string) {
  stopCachePoll();
  const mine = generation;
  const pl = usePipeline.getState();
  useSource.getState().patch({ isCached: false });
  pl.show();
  pl.patch({ cache: "active" });
  pl.progress(2);

  timer = setInterval(() => {
    getCacheStatus(url)
      .then((data) => {
        if (mine !== generation) return;
        const p = usePipeline.getState();
        if (data.status === "error") {
          // Stop polling and show the failure.
          stopCachePoll();
          toastFail("Could not get this track from its source", "Caching failed", data.message);
          return;
        }
        if (!data.cached) {
          p.progress((data.progress || 0) * 0.5);
          return;
        }
        useSource.getState().patch({ isCached: true });
        stopCachePoll();
        p.patch({ cache: "done" });
        p.progress(50);
      })
      .catch(() => {
        /* silently retry */
      });
  }, POLL_MS);
}
