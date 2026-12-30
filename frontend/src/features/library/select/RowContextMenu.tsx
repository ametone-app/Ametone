import type { ReactNode } from "react";
import { MenuLines } from "@/app/MenuLines";
import { EllipsisVertical, SquareCheck } from "lucide-react";
import {
  Button, ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Tooltip,
} from "my-you-eye";

/** One action of a row's menu, after Select. */
export interface RowAction {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  /** Shown greyed out instead of left out, so the menu keeps its shape. */
  disabled?: boolean;
}

/** Falsy entries are left out, so a row can write `cond && {...}`. */
type Actions = (RowAction | false | null | undefined)[];
const shown = (a: Actions) => a.filter((x): x is RowAction => !!x);

interface Props {
  /** The row's outer element: it takes the right-click and the long press. */
  children: ReactNode;
  /** Starts selecting with this row picked (`pick` of `useRowSelect`); a list without selecting (Up Next) leaves it out. */
  onPick?: () => void;
  /** While selecting, a tap toggles rows and the menu stays shut. */
  selecting?: boolean;
  /** The list's own actions for this row, after Select. */
  actions: Actions;
}

/** The menu of a Trash, Up Next, Shared list or This Phone row (LIB-49), from a right-click or a long press; the row's ⋮
 *  (`RowMore`) has the same actions. */
export function RowContextMenu({ children, onPick, selecting, actions }: Props) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={selecting}>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {onPick && <ContextMenuItem onSelect={onPick}><SquareCheck aria-hidden /> Select</ContextMenuItem>}
        <MenuLines lines={shown(actions)} Item={ContextMenuItem} Line={ContextMenuSeparator} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** The row's ⋮: the only button on the row; the same menu as `RowContextMenu`. */
export function RowMore({ name, onPick, actions }: { name: string; onPick?: () => void; actions: Actions }) {
  return (
    <DropdownMenu>
      <Tooltip content="More">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${name}`}><EllipsisVertical aria-hidden /></Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end">
        {onPick && <DropdownMenuItem onSelect={onPick}><SquareCheck aria-hidden /> Select</DropdownMenuItem>}
        <MenuLines lines={shown(actions)} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
