import { serverFetch } from "./server";
import { apiGet, apiPost } from "./client";

/** Shared playback across devices; the server's view, as every device sees it. */
/** `controls`: presses for it can be sent there (an older app does not hear them). */
export interface SharedDevice { id: string; name: string; kind: string; online: boolean; controls?: boolean; together?: boolean }
export interface SharedState {
  version: number;
  active: string | null;
  incoming: { device: string; since: number } | null;
  ask: { device: string; since: number; by: string } | null;
  /** `position` (s) at server time `at` (s since epoch); `now` is the server time when this was sent. */
  position: number;
  at: number;
  now: number;
  playing: boolean;
  track_id: string | null;
  pos: number;
  order: number[];
  queue: string[];
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  label: string;
  duration: number;
  list_version: number;
  /** When the player was last closed (island swiped away); null once something plays again. */
  closed?: number | null;
  /** When Play was last pressed on the active device (server time); an older server does not say. */
  pressed?: number;
  /** When something last played (server time). */
  played_at?: number;
  /** The last press the active device did, by device; and its sleep timer (`sleepLeft`: ms, at `at`). An older server says none of it. */
  ack?: Record<string, number>;
  sleep?: "off" | number | "eot";
  sleepLeft?: number;
  /** The devices that play along with the active one (PLY-73); an older server has none. */
  with?: string[];
  /** Nothing has played for an hour: a device that opens keeps its own last track. */
  stale?: boolean;
  devices: SharedDevice[];
  /** Devices with their own player (Standalone) that take music sent to them; an older server names none. */
  apart?: ApartDevice[];
}

/** `controls`: it can be controlled from here (an older app only takes music). */
export type ApartDevice = Omit<SharedDevice, "online">;

/** Music sent to a device with its own player. */
export interface SentMusic extends Pick<SharedState, "track_id" | "position" | "pos" | "order" | "queue" | "shuffle" | "repeat" | "label"> {
  id: string;
  list: string[];
  /** When it was sent (server time); an older server does not say. */
  now?: number;
  /** Playing already, the device goes on with its own music. */
  quiet?: boolean;
}

/** A press for another device. */
export type Press =
  | { do: "hello" | "connect" | "leave" | "previous" | "close" }
  | { do: "play"; list: string[]; index: number; label: string; shuffle?: boolean }
  | { do: "toggle"; playing: boolean }
  | { do: "step"; delta: 1 | -1 }
  | { do: "seek"; position: number }
  | { do: "shuffle"; on: boolean }
  | { do: "repeat"; repeat: SharedState["repeat"] }
  | { do: "queue"; queue: string[] }
  | { do: "playQueued"; index: number }
  | { do: "sleep"; sleep: "off" | number | "eot" };

/** What a controlled device plays. `list` only when it changed, `idle`: ms since it last played, `ack`: the last press done, by device. */
export interface ControlledState extends Pick<SharedState, "track_id" | "position" | "duration" | "playing" | "pos" | "order" | "queue" | "shuffle" | "repeat" | "label"> {
  device: string;
  loading: boolean;
  list?: string[];
  sleep: "off" | number | "eot";
  sleepLeft: number;
  idle: number;
  ack: Record<string, number>;
}

/** Hand a press to another device; false when it is not there, null when the server gives no answer. `signal` takes it back:
 *  a browser sends a waiting request again when the connection breaks. */
export const pressThere = (body: Press & { device: string; target: string; seq: number }, ms = 3500, signal?: AbortSignal): Promise<boolean | null> =>
  Promise.race([silence(ms), apiPost<{ ok: boolean }>("/playback/control", body, { signal })]).then((r) => r.ok, () => null);
/** Say what this device plays to those controlling it; how many they are (null: no answer). */
export const tellControllers = (body: ControlledState) => apiPost<{ watched: number }>("/playback/controlled", body).then((r) => r.watched, () => null);

export const getSharedList = () => apiGet<{ list_version: number; list: string[] }>("/playback/list");

/** A playback state as the server sends it (an error body, like the 503 while the library server is away, is not). */
export function isSharedState(x: unknown): x is SharedState {
  const s = x as Partial<SharedState> | null;
  return !!s && typeof s === "object" && typeof s.version === "number" && Array.isArray(s.devices);
}

const ANSWER_MS = 5000;
const silence = (ms = ANSWER_MS) => new Promise<never>((_, no) => setTimeout(() => no(new Error("no answer")), ms));

/** Send music to a device with its own player; false when it did not start there (the server waits for it, 9 s). */
export const sendMusic = (body: object) => apiPost<{ ok: boolean }>("/playback/send", body).then((r) => r.ok, () => false);
/** Also: a press was heard here. */
export const musicReceived = (body: { id: string; ok: boolean }) => apiPost("/playback/received", body).catch(() => {});

/** POST that also returns the 409 body (the current state) instead of throwing. No state: the server gave no answer. */
export async function postShared(path: "report" | "take" | "started" | "cancel" | "transfer" | "close" | "together", body: object): Promise<{ ok: boolean; state: SharedState | null }> {
  try {
    const r = await Promise.race([silence(), serverFetch(`/playback/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })]);
    const json: unknown = await r.json().catch(() => null);
    return { ok: r.ok, state: isSharedState(json) ? json : null };
  } catch {
    return { ok: false, state: null };
  }
}

/** Where exactly the leading device is: `pos` (s) heard at `at` (ms on the server's clock). `next`: what follows by itself. */
export interface Beat {
  track_id: string | null;
  pos: number;
  at: number;
  playing: boolean;
  /** Measured, not a start only planned yet. */
  sure: boolean;
  next: string | null;
  /** The next track starts by itself at this time, from its beginning. */
  then?: NextStart | null;
}
export interface NextStart { track_id: string; at: number }
export const sendBeat = (device: string, b: Beat) =>
  serverFetch("/playback/beat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ device, ...b }) }).catch(() => {});
/** The clock all devices go by (ms). */
export const askClock = async () => ((await (await serverFetch("/playback/clock")).json()) as { t: number }).t;
