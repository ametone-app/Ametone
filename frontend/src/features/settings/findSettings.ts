// The settings on the page right now, found by name or by other words for them (SET-57). Read from the page itself, so what
// this setup or role does not have is never offered.
import { calm } from "@/app/performance";
import { keysOn } from "@/app/keys/mode";
import { wordsFor } from "./settingWords";

export interface Found {
  label: string;
  /** The section's name, "" for a section itself. */
  section: string;
  sectionId: string;
  el: HTMLElement;
  /** A heading: gone to, nothing in it is selected. */
  heading: boolean;
}

const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase();
const words = (s: string) => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function all(page: HTMLElement, sections: { id: string; label: string }[]): Found[] {
  return sections.flatMap(({ id, label: section }) => {
    const card = page.querySelector<HTMLElement>(`#settings-${id}`);
    if (!card) return [];
    const inside = [...card.querySelectorAll<HTMLElement>("h3, h4, [data-control-width]")].flatMap((el): Found[] => {
      const heading = !el.matches("[data-control-width]");
      const label = ((heading ? el : el.querySelector(".text-sm.font-medium"))?.textContent ?? "").trim();
      return label && label !== section && el.checkVisibility() ? [{ label, section, sectionId: id, el, heading }] : [];
    });
    return [{ label: section, section: "", sectionId: id, el: card, heading: true }, ...inside];
  });
}

/** 0 the name starts so, 1 one of its words, 2 another word for it; null no match. Every word typed has to fit. */
function rank(f: Found, asked: string[], typed: string): number | null {
  if (plain(f.label).startsWith(typed)) return 0;
  const own = words(f.label), more = words(wordsFor(f.label));
  let worst = 1;
  for (const w of asked) {
    if (own.some((x) => x.startsWith(w))) continue;
    if (!more.some((x) => x.startsWith(w))) return null;
    worst = 2;
  }
  return worst;
}

export function findSettings(page: HTMLElement, sections: { id: string; label: string }[], text: string): Found[] {
  const asked = words(text), typed = plain(text).trim();
  if (!asked.length) return [];
  return all(page, sections).map((f, i) => ({ f, i, r: rank(f, asked, typed) })).filter((x) => x.r !== null)
    .sort((a, b) => a.r! - b.r! || a.i - b.i).map((x) => x.f);
}

const CONTROL = "[role=radio][aria-checked=true], input:checked, input:not([type=radio]), select, textarea, [role=slider], [role=switch], button";

/** Scroll to a setting and select its control, which stays as it is. A section gets no outline: nothing in it is selected. */
export function goTo({ el, heading }: Found) {
  el.scrollIntoView({ behavior: keysOn() || calm() ? "instant" : "smooth", block: heading ? "start" : "center" });
  const control = heading ? null : [...el.querySelectorAll<HTMLElement>(CONTROL)].find((e) => !e.matches(":disabled, [data-hit]") && e.checkVisibility());
  if (!control) {
    el.tabIndex = -1;
    el.style.outline = "none";
  }
  (control ?? el).focus({ preventScroll: true });
}
