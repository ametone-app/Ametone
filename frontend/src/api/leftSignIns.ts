// Sign-ins this page has given up (signed out, another server) that their server has not ended yet. app/leftSignIns.ts
// tells the servers.
import { getKept, setKept } from "./kept";

const KEY = "ametone.left";
const KEEP_MS = 365 * 86_400_000; // an app's session has ended by itself then

export interface LeftSignIn {
  token: string;
  /** Where that server answers, and its id ("": from before ids). */
  addresses: string[];
  serverId: string;
  at: number;
}

let heard = () => {};
/** Called when a sign-in is left behind. */
export const onLeave = (fn: () => void) => void (heard = fn);

export function readLeft(): LeftSignIn[] {
  try {
    const v = JSON.parse(getKept(KEY) || "[]") as LeftSignIn[];
    return Array.isArray(v) ? v.filter((l) => l?.token && Array.isArray(l.addresses) && l.at > Date.now() - KEEP_MS) : [];
  } catch {
    return [];
  }
}

function write(rows: LeftSignIn[]) {
  try {
    setKept(KEY, rows.length ? JSON.stringify(rows) : "");
  } catch {
    /* storage refused: the session ends by its age */
  }
}

export function leaveSignIn({ token, addresses, serverId }: Omit<LeftSignIn, "at">) {
  write([...readLeft().filter((l) => l.token !== token), { token, addresses, serverId, at: Date.now() }]);
  heard();
}

export const dropLeft = (token: string) => write(readLeft().filter((l) => l.token !== token));
