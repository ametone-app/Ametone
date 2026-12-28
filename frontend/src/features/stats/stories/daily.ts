import type { Story } from "@/api";
import { isStudy } from "./look";

const SEEN = "ametone.stories.seen";
const ROUND = "ametone.stories.round";
export const PER_DAY = 5;
const STUDY_MOST = 2;

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local

/** A shuffle that is the same all day (seeded by the date), so today's stories stay put. */
function dayOrder<T extends { key: string }>(xs: T[]): T[] {
  let h = 2166136261;
  for (const c of today()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 2 ** 32;
  const out = [...xs].sort((a, b) => a.key.localeCompare(b.key));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Today's stories in fives, at most two of them about Study; the last five is filled up from the first ones. */
export function storyPages(all: Story[]): Story[][] {
  const order = dayOrder(all);
  const pages: Story[][] = [];
  const fits = (page: Story[], s: Story) => page.length < PER_DAY && !page.includes(s) && !(isStudy(s) && page.filter(isStudy).length >= STUDY_MOST);
  let rest = order;
  while (rest.length) {
    const page: Story[] = [];
    rest = rest.filter((s) => !(fits(page, s) && page.push(s)));
    pages.push(page);
  }
  const end = pages.at(-1);
  if (end && pages.length > 1) for (const s of order) if (fits(end, s)) end.push(s);
  return pages;
}

/** The five of a round, fixed all day; More Stories moves to the next five, each once, then starts over. */
export function todaysStories(all: Story[], round: number): Story[] {
  const pages = storyPages(all);
  return pages[round % Math.max(1, pages.length)] ?? [];
}

export function storedRound(): number {
  const raw = localStorage.getItem(ROUND);
  const [day, n] = (raw ?? "").split(":");
  return day === today() ? Number(n) || 0 : 0;
}
export const saveRound = (n: number) => localStorage.setItem(ROUND, `${today()}:${n}`);

/** The full-screen stories show once a day, on the first app open. */
export const shownToday = () => localStorage.getItem(SEEN) === today();
export const markShown = () => localStorage.setItem(SEEN, today());
