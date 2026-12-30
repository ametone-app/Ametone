import { chooseMusicFolder } from "@/api/local/changeFolder";
import { musicFolder } from "@/api/local/library";
import { usePickers } from "@/api/local/pickers";
import { confirm } from "@/app/confirm";
import { toastError } from "@/app/toast";
import { toastFail } from "@/app/toastFail";

/** Before something is saved on the phone: true when there is a Music Folder. Without one it is asked for, and chosen here;
 *  false: not chosen, nothing is saved. */
export async function needFolder(songs = 1): Promise<boolean> {
  if (await musicFolder()) return true;
  if (usePickers.getState().noFolder) {
    toastError("There is no Music Folder to save into", "This device has no folder picker.");
    return false;
  }
  const ok = await confirm({
    title: "Choose a Music Folder", description: songs === 1 ? "Your song is saved there." : "Your songs are saved there.",
    confirmLabel: "Choose Folder", cancelLabel: "Not Now",
  });
  if (!ok) return false;
  try {
    return (await chooseMusicFolder()) !== null;
  } catch (e) {
    toastFail("Could not use that folder", "Choose Music Folder failed", e);
    return false;
  }
}
