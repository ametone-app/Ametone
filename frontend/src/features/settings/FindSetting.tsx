// Find a Setting, beside the page's name (SET-57): a pick scrolls to the setting and selects its control.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Input } from "my-you-eye";
import { SearchMark } from "@/app/SearchMark";
import { usePanelDismiss } from "@/app/usePanelDismiss";
import { useBackToClose } from "@/util/useBackToClose";
import { findSettings, goTo, type Found } from "./findSettings";

interface Props {
  page: RefObject<HTMLElement | null>;
  sections: { id: string; label: string }[];
  /** The section of the pick, for the index. */
  onSection: (id: string) => void;
}

export function FindSetting({ page, sections, onSection }: Props) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<Found[]>([]);
  const [room, setRoom] = useState(320);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const picked = useRef<Found | null>(null);
  const id = useId();
  const shown = open && !!text.trim();
  const close = () => setOpen(false);
  usePanelDismiss(shown, useMemo(() => [wrap], []), close);
  useBackToClose(shown, close);

  const look = (t: string) => {
    setText(t);
    setOpen(true);
    setAt(0);
    if (!page.current || !wrap.current) return;
    setFound(findSettings(page.current, sections, t));
    setRoom(Math.max(160, (visualViewport?.height ?? innerHeight) - wrap.current.getBoundingClientRect().bottom - 16));
  };
  // Looked up anew when the page changes under the open list: rows still loading, another role, another setup.
  useEffect(() => {
    const el = page.current;
    if (!shown || !el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const seen = new MutationObserver((all) => {
      if (all.every((m) => wrap.current?.contains(m.target))) return;
      clearTimeout(t);
      t = setTimeout(() => setFound(findSettings(el, sections, text)), 50);
    });
    seen.observe(el, { childList: true, subtree: true });
    return () => { clearTimeout(t); seen.disconnect(); };
  }, [shown, text, page, sections]);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);
  // Once the list is gone: closing it takes a step out of the history, which must not move the page back.
  useEffect(() => {
    const f = picked.current;
    if (shown || !f) return;
    picked.current = null;
    const t = setTimeout(() => { onSection(f.sectionId); goTo(f); }, 60);
    return () => clearTimeout(t);
  }, [shown, onSection]);

  const pick = (f: Found) => { picked.current = f; setText(""); setOpen(false); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!shown) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (found.length) setAt((at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
    } else if (e.key === "Enter" && found[at]) {
      e.preventDefault();
      pick(found[at]);
    }
  };
  return (
    // Raised while its list is open: on glass the field is a layer of its own, which the cards after it would cover.
    <div ref={wrap} data-search-field="" className={`relative -my-1 w-48 min-w-0 sm:w-72 ${shown ? "z-[var(--z-overlay)]" : ""}`}>
      <Input
        type="search" enterKeyHint="search" autoComplete="off" className="h-9 text-sm" role="combobox" aria-label="Find a setting" placeholder="Find a setting"
        aria-expanded={shown} aria-controls={shown ? id : undefined} aria-activedescendant={shown && found[at] ? `${id}-${at}` : undefined} aria-autocomplete="list"
        leading={<SearchMark text={text} onClear={() => setText("")} />} value={text} onFocus={() => look(text)}
        onChange={(e) => look(e.target.value)} onKeyDown={onKeyDown}
      />
      {shown && (
        <div data-in-page className="absolute right-0 top-full z-[var(--z-overlay)] mt-1 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-ui border border-border bg-surface-elevated shadow-lg backdrop-blur-ui">
          <ul ref={list} id={id} role="listbox" aria-label="Settings found" className="m-0 max-h-[min(22rem,var(--room))] list-none overflow-y-auto overscroll-contain p-1" style={{ ["--room" as string]: `${room}px` }}>
            {found.map((f, i) => (
              <li
                key={`${f.sectionId}-${i}`} id={`${id}-${i}`} role="option" aria-selected={i === at}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-ui-sm px-3 py-1.5 text-sm aria-selected:bg-secondary sm:min-h-9"
                onPointerEnter={() => setAt(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(f)}
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{f.label}</span>
                {f.section && <span className="shrink-0 text-xs text-muted">{f.section}</span>}
              </li>
            ))}
            {!found.length && <li className="px-3 py-2.5 text-sm text-muted" role="option" aria-selected={false} aria-disabled>No setting found.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
