import { getTrack, listLibrary, type LibraryItem } from "@/api";
import { phoneDoc } from "@/api/local/db";
import { asItem } from "@/api/local/library";
import { isPhoneLibrary } from "@/api/server";
import { APP_BUILD } from "@/app/appBuild";
import { usePlayer } from "@/stores/playerStore";
import { loadTrack } from "./engine";
import { cameBackAlone, keptList } from "./keepList";
import { lapseModes } from "./modes";
import { bindHandlers } from "./mediaSession";
import { nativeStop } from "./nativePlayback";
import { clearResume, readResume } from "./resume";
import { getMediaOwner } from "@/util/mediaOwner";
import { trackKey } from "@/util/trackKey";

/** Every track this device can play: the library's, and in the app beside a server also the Music Folder's. */
async function tracks(): Promise<LibraryItem[]> {
  const { items } = await listLibrary();
  if (!APP_BUILD || isPhoneLibrary()) return items;
  return [...items, ...(await phoneDoc()).tracks.map((t) => ({ ...asItem(t), id: -t.id, unresolved: false }))];
}

/** Boot (server-save mode): bring back the last track with its list, paused at its saved position. */
export async function restoreResume() {
  const saved = readResume();
  if (usePlayer.getState().track) return;
  // A page Android started again: the app's notification may still be there, its buttons reach this page before it plays.
  const mine = APP_BUILD && getMediaOwner() !== "study";
  if (mine) bindHandlers();
  if (!saved) return mine ? nativeStop() : undefined;
  try {
    const byKey = new Map((await tracks()).map((it) => [trackKey(it), it]));
    const track = saved.key ? byKey.get(saved.key) : await getTrack(saved.id);
    if (usePlayer.getState().track) return; // the user started something meanwhile
    if (!track) return clearResume(); // the track is gone
    const kept = keptList(track, byKey);
    if (!kept) cameBackAlone(track);
    usePlayer.getState().patch(kept ?? { list: [track], contextLabel: "" });
    lapseModes();
    loadTrack(track, { autoplay: false, startAt: saved.t });
  } catch {
    /* the library did not answer: the next start tries again */
  }
}
