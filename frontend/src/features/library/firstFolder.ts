import type { QueryClient } from "@tanstack/react-query";
import { chooseMusicFolder } from "@/api/local/changeFolder";
import { folderQuestion } from "@/api/local/library";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";

/** Choose Music Folder, where the phone has none yet (the empty Library, the first start). True: one was chosen. */
export async function firstFolder(qc: QueryClient): Promise<boolean> {
  let n: number | null = null;
  try {
    n = await chooseMusicFolder();
    // New tracks: the capsule asks what to do with them, so nothing says they were added.
    if (n !== null && !(await folderQuestion())) toastInfo(n ? `Added ${n} track${n === 1 ? "" : "s"}` : "Music Folder chosen", n ? undefined : "It has no music yet.");
  } catch (e) {
    toastFail("Could not use that folder", "Choose Music Folder failed", e);
  }
  await qc.invalidateQueries();
  return n !== null;
}
