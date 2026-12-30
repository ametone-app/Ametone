import { Pencil } from "lucide-react";
import { Avatar, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "my-you-eye";
import { putPicture, putUserPicture, pictureUrl, type AuthUser } from "@/api";
import { AccountAvatar } from "@/app/AccountAvatar";
import { useConfig } from "@/app/configStore";
import { usePicture } from "./usePicture";
import { useOpensFrom } from "@/app/towardsMiddle";

/** An account's picture as a button (SET-41): the pencil shows over it on hover, and stands on its corner where there is
 *  no hover (phones). */
function EditablePicture({ picture, avatar, label, small }: { picture: ReturnType<typeof usePicture>; avatar: React.ReactNode; label: string; small?: boolean }) {
  const { items, input, busy } = picture;
  const { from, press } = useOpensFrom();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={label} disabled={busy} {...press}
            className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait">
            {avatar}
            <span aria-hidden className={`absolute inset-0 hidden place-items-center rounded-full bg-bg/60 text-fg opacity-0 transition-opacity duration-(--duration-fast) group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:hover)]:grid ${small ? "[&>svg]:size-3.5" : "[&>svg]:size-4"}`}>
              <Pencil />
            </span>
            <span aria-hidden className={`absolute grid place-items-center rounded-full border-2 border-surface bg-secondary text-fg [@media(hover:hover)]:hidden ${small ? "-bottom-1 -right-1 size-4.5 [&>svg]:size-2" : "-bottom-0.5 -right-0.5 size-5 [&>svg]:size-2.5"}`}>
              <Pencil />
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent {...from}>{items}</DropdownMenuContent>
      </DropdownMenu>
      {input}
    </>
  );
}

/** Your picture (Settings › Account); without one the header shows your initial. */
export function PictureButton() {
  const me = useConfig((s) => s.config?.auth?.user);
  const picture = usePicture({ of: { kind: "me", id: "" }, src: me?.picture ? pictureUrl(me.id, me.picture) : "", save: putPicture, saved: () => useConfig.getState().load() });
  return me ? <EditablePicture picture={picture} avatar={<AccountAvatar size="md" />} label="Change Picture" /> : null;
}

/** Anybody's, yours too, for an admin (Settings › Users). */
export function PersonPicture({ u, you, onPicture }: { u: AuthUser; you: boolean; onPicture: (version: string) => void }) {
  const src = u.picture ? pictureUrl(u.id, u.picture) : "";
  const picture = usePicture({ of: { kind: "me", id: you ? "" : u.id }, src, name: you ? undefined : u.name, save: async (b) => onPicture((await (you ? putPicture(b) : putUserPicture(u.id, b))).picture), saved: async () => { if (you) await useConfig.getState().load(); } });
  return <EditablePicture small picture={picture} avatar={<PersonAvatar u={u} />} label={`Change the Picture of ${u.name}`} />;
}

export const PersonAvatar = ({ u }: { u: AuthUser }) => <Avatar size="sm" src={u.picture ? pictureUrl(u.id, u.picture) : undefined} alt="" fallback={u.name.slice(0, 1).toUpperCase()} />;
