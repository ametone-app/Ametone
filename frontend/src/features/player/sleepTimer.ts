// The sleep timer's clock; what is chosen, and on which device: sleep.ts.
import { usePlayer } from "@/stores/playerStore";
import { getAudio } from "./engine";

type Mode = "off" | number | "eot";
let timer: ReturnType<typeof setTimeout> | null = null;

/** Show another device's timer, without one here. `left`: ms. */
export function showSleep(sleep: Mode, left: number) {
  if (timer) clearTimeout(timer);
  timer = null;
  const p = usePlayer.getState(), sleepEndsAt = typeof sleep === "number" ? Date.now() + Math.max(0, left) : null;
  if (p.sleep !== sleep || Math.abs((p.sleepEndsAt ?? 0) - (sleepEndsAt ?? 0)) > 2000) p.patch({ sleep, sleepEndsAt });
}

/** The timer on screen runs here from now on: chosen here, or come with the music from another device. */
export function runSleep() {
  if (timer) clearTimeout(timer);
  const { sleepEndsAt } = usePlayer.getState();
  timer = sleepEndsAt === null ? null : setTimeout(() => {
    timer = null;
    getAudio().pause();
    usePlayer.getState().patch({ sleep: "off", sleepEndsAt: null });
  }, Math.max(0, sleepEndsAt - Date.now()));
}
