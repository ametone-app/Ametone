import { useState } from "react";
import { phonePlugin } from "@/api/local/native";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { isPhoneLibrary } from "@/api/server";
import { toastFail } from "@/app/toastFail";
import { SourcePage } from "../source/SourcePage";
import { openPhoneFile, reviewPhoneFiles } from "./phoneImport";
import { importPhoneFolder } from "./phoneFolder";

const TAP = "Tap to choose files";
const SEVERAL = "One file opens in the editor. For several, choose Add, Review or Review Later.";

/** Import in the Android app, with Android's own pickers. One file opens the editor; several or a folder ask Add, Review
 *  or Review Later. */
export function PhoneSourcePanel() {
  const p = phonePlugin();
  const [busy, setBusy] = useState<"" | "files" | "folder">("");
  const { open, folder, noFolder } = usePickers();
  // The phone's own library copies files into the Music Folder; a server takes them without one.
  const why = !open ? "This device has no file picker." : noFolder && isPhoneLibrary() ? `${NO_FOLDER_PICKER} Connect to a server to import music.` : null;
  const run = async (what: "files" | "folder", fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(what);
    try { await fn(); } catch (e) { toastFail("Could not read the phone's music", "Phone source failed", e); } finally { setBusy(""); }
  };
  const choose = () => run("files", async () => {
    const { files } = await p!.pickAudio({ multiple: true });
    if (files.length === 1) await openPhoneFile(files[0]!);
    else if (files.length > 1) await reviewPhoneFiles(files);
  });
  const info = isPhoneLibrary()
    ? `What you choose is copied into your Music Folder with the details you give it. ${SEVERAL}`
    : `What you choose goes to the server with its details and effects. ${SEVERAL}`;
  return (
    <SourcePage
      info={why ?? info} hint={why ?? SEVERAL} label={TAP} disabled={!!why} choose={() => void choose()}
      folder={{ busy: busy === "folder", disabled: !folder || !!why || !!busy, choose: () => void run("folder", importPhoneFolder) }}
    />
  );
}
