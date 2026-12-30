// This device's part when several play the same music (PLY-73): it leads (lead.ts) or plays along (along.ts).
export const group = {
  lead: false,
  along: false,
  /** A track here is ready and starts in a moment, with the others. */
  waiting: false,
  /** The next start does not wait for the others. */
  hurry: false,
  /** Start a loaded track; the leading device gives the others a moment to start with it. */
  start: (el: HTMLAudioElement) => void el.play().catch(() => {}),
};
