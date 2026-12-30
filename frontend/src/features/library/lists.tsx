import { useLayoutEffect } from "react";
import { create } from "zustand";
import { PanelLeft } from "lucide-react";
import { useIsMobile } from "@/util/useMediaQuery";

/** The lists of the Library on a phone: a panel from the left (LIB-10). `openers`: the buttons for it on the page. */
export const useLists = create<{ open: boolean; openers: number }>(() => ({ open: false, openers: 0 }));
export const showLists = (open: boolean) => useLists.setState({ open });

/** The button that opens it: before "Library" in a list's path, beside the groups on Browse, or alone where neither is. */
export function ListsButton({ label, className = "", spare }: { label?: string; className?: string; spare?: boolean }) {
  const mobile = useIsMobile();
  useLayoutEffect(() => {
    if (spare || !mobile) return;
    useLists.setState((s) => ({ openers: s.openers + 1 }));
    return () => useLists.setState((s) => ({ openers: s.openers - 1 }));
  }, [spare, mobile]);
  if (!mobile) return null;
  return (
    <button
      type="button" data-lists="" aria-label="Show Your Lists" aria-haspopup="dialog" onClick={() => showLists(true)}
      className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-ui-sm text-primary focus-visible:outline-2 focus-visible:outline-ring ${className}`}
    >
      <PanelLeft aria-hidden className={label ? "size-4" : "size-5"} />
      {label}
    </button>
  );
}

/** On a page without a header (an empty library, a list that is gone) the lists still have their button. */
export function SpareListsButton() {
  const none = useLists((s) => s.openers === 0);
  return none ? <ListsButton spare label="Library" className="h-9 self-start px-1 text-sm font-semibold" /> : null;
}
