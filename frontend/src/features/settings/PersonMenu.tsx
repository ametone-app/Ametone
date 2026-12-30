import { useRef } from "react";
import { EllipsisVertical, KeyRound, Pencil, Trash2 } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "my-you-eye";
import type { AuthUser } from "@/api";
import { MenuLines } from "@/app/MenuLines";

interface Props {
  u: AuthUser;
  you: boolean;
  /** Absent on a server that cannot rename. */
  onRename?: () => void;
  onPassword: () => void;
  onRemove: () => void;
}

/** What an admin can do with another person's account (Settings › Users); the picture has its own pencil. */
export function PersonMenu({ u, you, onRename, onPassword, onRemove }: Props) {
  const renaming = useRef(false); // the name is edited once the menu is closed: it holds the focus until then
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label={`${u.name}: actions`} disabled={you}><EllipsisVertical aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={(e) => { if (renaming.current) { e.preventDefault(); renaming.current = false; onRename?.(); } }}>
        <MenuLines lines={[
          !!onRename && { label: "Rename", icon: <Pencil aria-hidden />, onSelect: () => { renaming.current = true; } },
          { label: "New Password", icon: <KeyRound aria-hidden />, onSelect: onPassword },
          { label: "Remove", icon: <Trash2 aria-hidden />, destructive: true, onSelect: onRemove },
        ]} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
