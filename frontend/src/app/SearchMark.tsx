// The magnifier at the left of a search field; with text in the field it is an × that clears it (VIS-54).
import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

/** For an Input's `leading`. `icon`: another picture than the magnifier. */
export function SearchMark({ text, onClear, icon }: { text: string; onClear: () => void; icon?: ReactNode }) {
  if (!text) return icon ?? <Search aria-hidden className="relative z-[1] size-4 text-muted" />;
  return (
    <button
      type="button" aria-label="Clear Search" data-hit
      className="focus-ring pointer-events-auto relative z-[1] inline-flex cursor-pointer rounded-ui-sm text-muted hover:text-fg"
      onPointerDown={(e) => e.preventDefault()} // the field keeps the focus, a phone its keyboard
      onClick={(e) => {
        const field = e.currentTarget.parentElement?.parentElement?.querySelector("input");
        onClear();
        field?.focus();
      }}
    >
      <X aria-hidden className="size-4" />
    </button>
  );
}
