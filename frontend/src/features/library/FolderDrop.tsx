import type { DragEvent, ReactNode } from "react";
import { toastFail } from "@/app/toastFail";
import { importPicked, walkAll } from "./folderImport";

/** Imports a dropped folder with its subfolders, before the drop zone inside sees it. Loose files go on to the drop zone. */
export function FolderDrop({ children, onBusy, off }: { children: ReactNode; onBusy?: (b: boolean) => void; off?: boolean }) {
  const drop = async (e: DragEvent) => {
    if (off) return;
    const entries = [...e.dataTransfer.items].map((it) => it.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => !!x);
    if (!entries.some((x) => x.isDirectory)) return;
    e.preventDefault();
    e.stopPropagation();
    onBusy?.(true);
    try {
      await importPicked(await walkAll(entries));
    } catch (err) {
      toastFail("The import did not work", "Folder import failed", err);
    } finally {
      onBusy?.(false);
    }
  };
  return <div className="contents" onDropCapture={(e) => void drop(e)}>{children}</div>;
}
