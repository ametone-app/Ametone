// Minimal (Settings › Display, SET-51): Off, Full, or Custom with the parts one leaves out. On this device; what was
// chosen for a part stays saved. Only the user switches it (`--performance`: Full for one start).
import { create } from "zustand";
import { desktop } from "./desktop";

export type Mode = "off" | "full" | "custom";
export type Part = "genres" | "heart" | "signs" | "numbers" | "pictures" | "actions" | "buttons" | "motion" | "background" | "glass" | "light" | "colour";

/** The parts as Settings shows them, in groups. */
export const PARTS: { group: string; parts: { part: Part; label: string }[] }[] = [
  { group: "Tracks", parts: [{ part: "genres", label: "Genres" }, { part: "heart", label: "Heart" }, { part: "signs", label: "Download Signs" }, { part: "numbers", label: "Numbers" }] },
  { group: "Everywhere", parts: [{ part: "pictures", label: "Pictures" }, { part: "actions", label: "List Buttons" }, { part: "buttons", label: "Player Buttons" }, { part: "motion", label: "Animations" }] },
  { group: "Look", parts: [{ part: "background", label: "Background" }, { part: "glass", label: "Surfaces" }, { part: "light", label: "Island Light" }, { part: "colour", label: "Colour" }] },
];
const ALL = PARTS.flatMap((g) => g.parts.map((p) => p.part));

const KEY = "ametone.minimal", OLD_KEY = "ametone.performance";
interface Minimal { mode: Mode; hidden: Part[] }

function read(): Minimal {
  const none: Minimal = { mode: "off", hidden: [] };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Minimal> | null;
    const hidden = Array.isArray(v?.hidden) ? ALL.filter((p) => v.hidden!.includes(p)) : [];
    if (desktop?.performance) return { mode: "full", hidden };
    if (v) return { mode: v.mode === "full" || v.mode === "custom" ? v.mode : "off", hidden };
    // The older switch turned off these four and nothing else.
    return localStorage.getItem(OLD_KEY) === "1" ? { mode: "custom", hidden: ["motion", "background", "glass", "light"] } : none;
  } catch {
    return desktop?.performance ? { ...none, mode: "full" } : none;
  }
}

export const useMinimal = create<Minimal>(read);
const hides = (s: Minimal, part: Part) => s.mode === "full" || (s.mode === "custom" && s.hidden.includes(part));
/** Whether Minimal leaves this part out. */
export const useHidden = (part: Part) => useMinimal((s) => hides(s, part));
export const isHidden = (part: Part) => hides(useMinimal.getState(), part);

/** The parts left out, as words on the root for styles/minimal.css. */
const mark = () => {
  const out = ALL.filter(isHidden).join(" ");
  if (out) document.documentElement.dataset.minimal = out;
  else delete document.documentElement.dataset.minimal;
};
mark();

export function setMinimal(change: Partial<Minimal>) {
  useMinimal.setState(change);
  try {
    const { mode, hidden } = useMinimal.getState();
    localStorage.setItem(KEY, JSON.stringify({ mode, hidden }));
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* this visit only */
  }
  // The switch moves first: the mark restyles the whole page.
  requestAnimationFrame(() => setTimeout(mark));
}

/** A picture's address where pictures are shown; "" while they are left out, so its icon shows. */
export const shownPicture = <T extends string | null | undefined>(url: T): T | "" => (isHidden("pictures") ? "" : url);

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
export const lessMotion = () => reduce.matches;
/** Nothing glides or moves by itself: Animations left out, or the system asks for less motion. */
export const calm = () => isHidden("motion") || reduce.matches;
