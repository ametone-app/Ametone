// After a confirmed import, delete the originals when Delete After Import is on, never one inside the Music Folder or the
// library folder. Android asks once per batch, the desktop app deletes files. A browser never gets here.
import { phoneDoc } from "@/api/local/db";
import { musicFolder } from "@/api/local/library";
import { phonePlugin } from "@/api/local/native";
import { desktop } from "@/app/desktop";
import { toastError, toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";
import { useImportPrefs } from "@/stores/importPrefs";

/** Can this device delete originals at all (the Android app or the desktop app)? */
export const canDeleteOriginals = () => !!phonePlugin() || !!desktop?.deleteFiles;

/** `n` of `all` were deleted. */
function say(n: number, all: number) {
  if (n === all) toastInfo(`Deleted ${n} original${n === 1 ? "" : "s"}`);
  else if (n) toastInfo(`Deleted ${n} of ${all} originals`);
  else toastError(all === 1 ? "The original was not deleted" : "The originals were not deleted");
}

/** `uris`: the originals (Android addresses, or desktop paths) of files whose copies are now in the library. */
export async function deleteOriginals(uris: string[]) {
  const p = phonePlugin();
  uris = uris.filter(Boolean);
  if (!uris.length || !useImportPrefs.getState().deleteAfter) return;
  try {
    if (!p && desktop?.deleteFiles) {
      say((await desktop.deleteFiles(uris)).deleted, uris.length);
      return;
    }
    if (!p) return;
    const folder = await musicFolder();
    const own = new Set((await phoneDoc()).tracks.map((t) => t.uri));
    uris = uris.filter((u) => !own.has(u));
    if (!uris.length) return;
    const r = await p.deleteFiles({ uris, ...(folder ? { keepIn: folder.uri } : {}) });
    const all = uris.length - r.gone.length - (r.kept?.length ?? 0);
    if (all && !(r.cancelled && !r.uris.length)) say(r.uris.length, all);
  } catch (e) {
    toastFail("The originals were not deleted", "Delete originals failed", e);
  }
}

/** The file open in Import was imported: its original goes (when the setting is on). */
export function deleteOpenOriginal() {
  const { origin } = useImportPrefs.getState();
  useImportPrefs.setState({ origin: [] });
  void deleteOriginals(origin);
}
