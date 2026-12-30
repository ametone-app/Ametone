// Ends the sign-ins this page has given up at their servers: now, else again on the schedule of app/retry.ts, and at the
// next start.
import { probeAddress } from "@/api/addresses";
import { extraHeadersFor } from "@/api/extraHeaders";
import { dropLeft, onLeave, readLeft, type LeftSignIn } from "@/api/leftSignIns";
import { retrying, type Retry } from "./retry";
import { toastInfo } from "./toast";

const TRIES = 10; // about two minutes; the next start goes on
let running: Promise<boolean> | null = null, retry: Retry | null = null;

/** True: that server ended it, or did not know it any more. It is asked only where it answers as itself. */
async function end(l: LeftSignIn): Promise<boolean> {
  for (const base of l.addresses) {
    const a = await probeAddress(base);
    if (!a.ok || (l.serverId && a.id !== l.serverId)) continue;
    const r = await fetch(`${base}/auth/logout`, { method: "POST", headers: { ...extraHeadersFor(base), Authorization: `Bearer ${l.token}` }, signal: AbortSignal.timeout(6000) }).catch(() => null);
    if (r && r.status < 500) return true;
  }
  return false;
}

/** Tell the servers. True: none is left to tell. */
export function endLeftSignIns(): Promise<boolean> {
  running ??= (async () => {
    await Promise.all(readLeft().map(async (l) => void ((await end(l)) && dropLeft(l.token))));
    const all = !readLeft().length;
    if (all) {
      retry?.end();
      retry = null;
    } else if ((retry ??= retrying(() => void endLeftSignIns())).miss() >= TRIES) {
      retry.end();
      retry = null;
    }
    return all;
  })().finally(() => (running = null));
  return running;
}

export const sayToldLater = () => toastInfo("Signed out here", "The server is told as soon as it answers.");

export function startLeftSignIns() {
  onLeave(() => void endLeftSignIns());
  if (readLeft().length) void endLeftSignIns();
}
