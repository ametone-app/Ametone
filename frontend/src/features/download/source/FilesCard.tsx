import { useRef } from "react";
import { FolderOpen } from "lucide-react";
import { Button, FileDrop } from "my-you-eye";
import { useMinWidthRem } from "@/util/useMediaQuery";
import { AUDIO_ACCEPT, toastRejected } from "@/util/audioAccept";
import { canDeleteOriginals } from "../phone/deleteOriginals";
import { DeleteAfterSwitch } from "../phone/DeleteAfterSwitch";
import { ImportCard } from "./ImportCard";

export interface FilesCardProps {
  info: string;
  hint: string;
  label?: string;
  busy?: boolean;
  disabled?: boolean;
  multiple?: boolean;
  /** Opens the app's own file picker in place of the browser's. */
  choose?: () => void;
  onFiles?: (files: File[]) => void;
  /** A whole folder at once; without it (a server that keeps no library) there is neither Choose Folder nor the switch. */
  folder?: { busy?: boolean; disabled?: boolean; choose: () => void };
}

/** Import's Files card: the file area with Choose Folder in the title's row. With little room it is that row alone, which
 *  opens the file picker too. */
export function FilesCard({ info, hint, label, busy, disabled, multiple, choose, onFiles, folder }: FilesCardProps) {
  const drop = useRef<HTMLDivElement>(null);
  const wide = useMinWidthRem(40);
  const deletes = folder && <DeleteAfterSwitch off={!canDeleteOriginals()} className={wide ? "mr-4 text-sm font-normal" : "shrink-0 justify-between text-sm"} />;
  return (
    <ImportCard
      title="Files" info={info}
      under={<button type="button" data-fold-press aria-label="Choose Files" disabled={disabled || busy} onClick={() => drop.current?.click()} />}
      extra={folder && (
        <span className="ml-auto flex items-center">
          {wide && deletes}
          <Button variant="secondary" size="sm" loading={folder.busy} disabled={folder.disabled} onClick={folder.choose}><FolderOpen aria-hidden /> Choose Folder</Button>
        </span>
      )}
    >
      <FileDrop
        ref={drop} size="sm" className="min-h-32 flex-1" accept={AUDIO_ACCEPT} multiple={multiple} busy={busy} busyLabel="Uploading…" disabled={disabled}
        aria-label={choose ? "Choose files" : "Drop audio files here, or browse"} label={label} hint={hint}
        onDrop={(files) => onFiles?.(files)} onReject={(r) => toastRejected(r)}
        {...(choose ? {
          onClick: (e) => { e.preventDefault(); if (!disabled && !busy) choose(); },
          onKeyDownCapture: (e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); if (!disabled && !busy) choose(); },
        } : {})}
      />
      {!wide && deletes}
    </ImportCard>
  );
}
