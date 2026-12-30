// The sleep timer: a number of minutes, or the end of the track (events.ts stops there). It runs where the sound is.
import { controlling } from "./controlState";
import { drive } from "./controlling";
import { farDevice } from "./far";
import { runSleep, showSleep } from "./sleepTimer";

export function setSleep(mode: "off" | number | "eot") {
  if (controlling() || farDevice()) return drive({ do: "sleep", sleep: mode });
  showSleep("off", 0);
  showSleep(mode, typeof mode === "number" ? mode * 60_000 : 0);
  runSleep();
}
