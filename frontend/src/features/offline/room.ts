// The phone's own free space (the Android app tells it): downloads pause while little is left.
import { phonePlugin } from "@/api/local/native";
import { facts, soon } from "./state";

const PAUSE_AT = 1024 ** 3;
/** Going on needs a little more than the pause, so one freed file does not switch it on and off. */
const GO_ON_AT = 1.1 * 1024 ** 3;

/** Ask the phone; true when what may download changed. An older app or a browser says nothing: never paused. */
export async function checkRoom(): Promise<boolean> {
  const free = (await phonePlugin()?.freeSpace?.().catch(() => null))?.bytes;
  const low = free != null && free <= (facts.lowSpace ? GO_ON_AT : PAUSE_AT);
  if (low === facts.lowSpace) return false;
  facts.lowSpace = low;
  soon();
  return true;
}
