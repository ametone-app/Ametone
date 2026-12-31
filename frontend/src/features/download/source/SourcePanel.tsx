import { useFolderInput } from "@/features/library/folderImport";
import { FolderDrop } from "@/features/library/FolderDrop";
import { useServerSaveMode } from "@/app/configStore";
import { useSource } from "@/stores/downloadSource";
import { useMediaQuery } from "@/util/useMediaQuery";
import { SourcePage } from "./SourcePage";
import { openDropped, PageDrop } from "./PageDrop";

/** Import in a browser and in the desktop app. The Android app's twin is phone/PhoneSourcePanel.tsx. */
export function SourcePanel() {
  const library = useServerSaveMode(); // a whole folder goes straight into the library
  const busy = useSource((s) => s.busy);
  const touch = useMediaQuery("(hover: none)");
  const folder = useFolderInput();
  const info = library
    ? "One file opens in the editor, for its details and effects. For several files or a folder a window asks: Add puts them in the library, Review opens them one by one, Review Later keeps them in Unresolved. Lossless files stay lossless."
    : "The file opens in the editor, for its details and effects. Then you save it to this device. Lossless files stay lossless.";
  return (
    <FolderDrop off={!library}>
      <SourcePage
        info={info} busy={busy} multiple={library} label={touch ? "Tap to choose files" : undefined}
        hint={library ? "One file opens in the editor. For several, choose Add, Review or Review Later." : "One file at a time. It opens in the editor."}
        // One file opens in the editor; several (or a folder) ask: Add, Review, Review Later.
        onFiles={(files) => openDropped(files, library)}
        folder={library ? { busy: folder.busy, choose: folder.choose } : undefined}
      >
        <PageDrop library={library} />
        {folder.input}
      </SourcePage>
    </FolderDrop>
  );
}
