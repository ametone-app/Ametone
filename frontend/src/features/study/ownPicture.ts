// Your own Study picture, kept on this device in IndexedDB, one per account using this browser.
import { create } from "zustand";
import { idbStore } from "@/util/idb";

const MAX_SIDE = 2560;
const who = () => {
  try {
    return localStorage.getItem("ametone.account") || "";
  } catch {
    return "";
  }
};

const tx = idbStore("ametone-study", "pictures");

/** The picture's address, or null while there is none. */
export const useOwnPicture = create<{ url: string | null }>(() => ({ url: null }));

function show(blob: Blob) {
  const old = useOwnPicture.getState().url;
  useOwnPicture.setState({ url: URL.createObjectURL(blob) });
  if (old) URL.revokeObjectURL(old);
}

let asked = false;
export function loadOwnPicture() {
  if (asked) return;
  asked = true;
  void tx<Blob | undefined>("readonly", (s) => s.get(who()) as IDBRequest<Blob | undefined>).then((b) => b && show(b)).catch(() => {});
}

export async function setOwnPicture(file: Blob) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("Could not read that picture."))), "image/jpeg", 0.88));
  show(blob);
  await tx("readwrite", (s) => s.put(blob, who()));
}
