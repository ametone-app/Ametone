import { useRef } from "react";
import { EllipsisVertical, KeyRound, Pencil, Trash2 } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "my-you-eye";
import { pictureUrl, putUserPicture, type AuthUser } from "@/api";
import { useFeature } from "@/app/configStore";
import { usePicture } from "./usePicture";

interface Props {
  u: AuthUser;
  you: boolean;
  /** Absent on a server that cannot rename. */
  onRename?: () => void;
  onPicture: (version: string) => void;
  onPassword: () => void;
  onRemove: () => void;
}

/** What an admin can do with another person's account (Settings › Users). */
export function PersonMenu({ u, you, onRename, onPicture, onPassword, onRemove }: Props) {
  const canPicture = useFeature("user-picture");
  const renaming = useRef(false); // the name is edited once the menu is closed: it holds the focus until then
  const { items, input, busy } = usePicture({
    of: { kind: "me", id: u.id }, src: u.picture ? pictureUrl(u.id, u.picture) : "", name: u.name,
    save: async (b) => onPicture((await putUserPicture(u.id, b)).picture), saved: async () => {},
  });
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label={`${u.name}: actions`} disabled={you} loading={busy}><EllipsisVertical aria-hidden /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onCloseAutoFocus={(e) => { if (renaming.current) { e.preventDefault(); renaming.current = false; onRename?.(); } }}>
          {onRename && <DropdownMenuItem onSelect={() => { renaming.current = true; }}><Pencil aria-hidden /> Change Username</DropdownMenuItem>}
          {canPicture && items}
          <DropdownMenuItem onSelect={onPassword}><KeyRound aria-hidden /> New Password</DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={onRemove}><Trash2 aria-hidden /> Remove</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {canPicture && input}
    </>
  );
}
