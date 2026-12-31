// Choose Folder in the Android app: Android's folder picker, the audio files in it and in its subfolders, then the review.
import { phoneDoc } from "@/api/local/db";
import { phonePlugin } from "@/api/local/native";
import { during } from "@/app/going/going";
import { toastInfo } from "@/app/toast";
import { reviewPhoneFiles } from "./phoneImport";

export async function importPhoneFolder() {
  const p = phonePlugin()!, { uri, name = "" } = await p.pickFolder();
  if (!uri) return;
  const own = (await phoneDoc()).folders.some((f) => f.uri === uri);
  const { files } = await during({ kind: "files", title: "Reading the Folder" }, () => p.scan({ uri })).finally(() => {
    // Android lets the app read it until it closes; keeping the permission longer is for the Music Folder alone.
    if (!own) void p.forget({ uri });
  });
  if (!files.length) return toastInfo("No music in this folder");
  await reviewPhoneFiles(files.map((f) => ({ ...f, path: name ? `${name}/${f.rel}` : f.rel })));
}
