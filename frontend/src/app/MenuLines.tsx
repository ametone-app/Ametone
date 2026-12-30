import { Fragment, type ElementType, type ReactNode } from "react";
import { DropdownMenuItem, DropdownMenuSeparator } from "my-you-eye";

export interface MenuLine {
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  onSelect: () => void;
}

interface Props {
  lines: (MenuLine | false | null | undefined)[];
  /** The parts of a right-click menu; a list at a button without them. */
  Item?: ElementType;
  Line?: ElementType;
}

/** The lines of a menu (VIS-56): each with its icon, the red one last and set apart. */
export function MenuLines({ lines, Item = DropdownMenuItem, Line = DropdownMenuSeparator }: Props) {
  const shown = lines.filter((a): a is MenuLine => !!a);
  return shown.sort((a, b) => Number(!!a.destructive) - Number(!!b.destructive)).map((a, i) => (
    <Fragment key={a.label}>
      {a.destructive && i > 0 && <Line />}
      <Item destructive={a.destructive} disabled={a.disabled} onSelect={a.onSelect}>{a.icon} {a.label}</Item>
    </Fragment>
  ));
}
