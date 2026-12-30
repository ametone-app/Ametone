import { useRef, useState, type ReactNode } from "react";
import { Crop, ImageUp, Trash2 } from "lucide-react";
import { MenuLines } from "@/app/MenuLines";
import type { PictureOf } from "@/api";
import { confirm } from "@/app/confirm";
import { toastFail } from "@/app/toastFail";
import { adjustPicture } from "@/features/picture/AdjustPicture";
import { choosePicture, keepWhole } from "@/features/picture/whole";

interface Options {
  of: PictureOf;
  /** Its address, "" without one. */
  src: string;
  save: (base64: string | null) => Promise<unknown>;
  saved: () => Promise<unknown>;
  /** Whose it is, in an admin's list of users; without it, your own. */
  name?: string;
}

/** An account's picture: the lines of its menu (choose, adjust, remove) and the file field they need, which stands
 *  outside the menu. */
export function usePicture({ of, src, save, saved, name }: Options): { items: ReactNode; input: ReactNode; busy: boolean } {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const set = async (base64: string | null) => {
    setBusy(true);
    try {
      await save(base64);
      await keepWhole(of, base64);
      await saved();
    } catch (e) {
      toastFail("Could not save the picture", "Picture failed", e);
    } finally {
      setBusy(false);
    }
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      await set((await choosePicture(f, 256)).base64);
    } catch (e) {
      toastFail("Could not read that image", "Image read failed", e);
    }
  };
  const adjust = async () => {
    const r = await adjustPicture({ of, src }, 256, true);
    if (r) await set(r.base64);
  };
  const remove = async () => {
    const ok = await confirm({
      title: name ? `Remove the picture of ${name}?` : "Remove your picture?", description: `${name ? "Their" : "Your"} initial shows in its place.`, confirmLabel: "Remove", destructive: true,
    });
    if (ok) await set(null);
  };
  return {
    busy,
    items: (
      <MenuLines lines={[
        { label: "Upload", icon: <ImageUp aria-hidden />, onSelect: () => file.current?.click() },
        !!src && { label: "Adjust", icon: <Crop aria-hidden />, onSelect: () => void adjust() },
        !!src && { label: "Remove", icon: <Trash2 aria-hidden />, destructive: true, onSelect: () => void remove() },
      ]} />
    ),
    input: <input ref={file} type="file" accept="image/*" className="hidden" aria-label={name ? `Picture file for ${name}` : "Picture file"} onChange={(e) => void pick(e.target.files?.[0]).then(() => { e.target.value = ""; })} />,
  };
}
