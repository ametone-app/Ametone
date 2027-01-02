// One row's part in selecting several, for every track list: started by Select in its menu or a Ctrl- or Shift-click.
// While selecting, a tap toggles the row and a long press picks a range by dragging.
import { useRef, type MouseEvent, type PointerEvent } from "react";
import { selectRange, toggleSelected, useIsSelected, useSelecting, useSelection, type Pickable, type SelectionContext } from "@/stores/selection";
import { useLongPress } from "../useLongPress";
import { PICK_INDEX, PICK_KIND, startDragPick } from "./dragPick";

/** The list may be asked for at the press only, so that a change of one row draws that row alone. */
type RowContext = Omit<SelectionContext, "list"> & { list: Pickable[] | (() => Pickable[]) };

/** `onMenu` opens the row's own ⋮ menu on a right-click (at the pointer) or long press; a row without one uses
 *  `RowContextMenu`.
 *  Spread `rowProps` on the row's outer element, which must not be selectable text, and `pickProps` on its MediaRow. */
export function useRowSelect(item: Pickable, index: number, context: RowContext, onMenu?: (at?: { x: number; y: number }) => void) {
  const selecting = useSelecting();
  const selected = useIsSelected(item.id, context.kind);
  const made = (): SelectionContext => ({ ...context, list: typeof context.list === "function" ? context.list() : context.list });
  const pick = () => toggleSelected(item, index, made());
  const lastPointer = useRef("mouse");
  const hold = useLongPress(() => {
    if (!selecting) { onMenu?.(); return; }
    pick();
    if (useSelection.getState().items.some((t) => t.id === item.id)) startDragPick(index, made());
  }, !!onMenu || selecting);
  const keys = (e: MouseEvent) => {
    if (!(e.shiftKey || e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.shiftKey) selectRange(index, made());
    else pick();
  };
  const rowProps = {
    [PICK_INDEX]: index,
    [PICK_KIND]: context.kind,
    "aria-selected": selecting ? selected : undefined,
    onContextMenu: (e: MouseEvent) => {
      if (!onMenu && lastPointer.current !== "touch") return;
      e.preventDefault();
      if (onMenu && lastPointer.current !== "touch" && !selecting) onMenu({ x: e.clientX, y: e.clientY });
    },
    onPointerDown: (e: PointerEvent) => { lastPointer.current = e.pointerType; hold.onPointerDown(e); },
    onPointerMove: hold.onPointerMove,
    onPointerUp: hold.onPointerUp,
    onPointerCancel: hold.onPointerCancel,
    onClickCapture: (e: MouseEvent) => { hold.onClickCapture(e); if (!e.isPropagationStopped()) keys(e); },
  };
  const pickProps = { selecting, selected, onSelectedChange: pick, selectedBorder: true, tickAlign: "end", tickShape: "square", tickRestTone: "border" } as const;
  return { selecting, pick, rowProps, pickProps };
}
