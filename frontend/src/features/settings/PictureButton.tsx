import { Pencil } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "my-you-eye";
import { putPicture, pictureUrl } from "@/api";
import { AccountAvatar } from "@/app/AccountAvatar";
import { useConfig } from "@/app/configStore";
import { usePicture } from "./usePicture";

/** Your picture as a button (Settings › Account); without a photo the header shows your initial. */
export function PictureButton() {
  const me = useConfig((s) => s.config?.auth?.user);
  const { items, input, busy } = usePicture({ of: { kind: "me", id: "" }, src: me?.picture ? pictureUrl(me.id, me.picture) : "", save: putPicture, saved: () => useConfig.getState().load() });
  if (!me) return null;
  return (
    <>
      {/* 1C: the picture is the button. A pencil shows over it on hover; where there is no hover
          (phones) a small pencil badge stays on its corner. */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Change picture" disabled={busy}
            className="group relative cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait">
            <AccountAvatar size="md" />
            <span aria-hidden className="absolute inset-0 hidden place-items-center rounded-full bg-bg/60 text-fg opacity-0 transition-opacity duration-(--duration-fast) group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:hover)]:grid [&>svg]:size-4">
              <Pencil />
            </span>
            <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid size-5 place-items-center rounded-full border-2 border-surface bg-secondary text-fg [@media(hover:hover)]:hidden [&>svg]:size-2.5">
              <Pencil />
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {items}
        </DropdownMenuContent>
      </DropdownMenu>
      {input}
    </>
  );
}
