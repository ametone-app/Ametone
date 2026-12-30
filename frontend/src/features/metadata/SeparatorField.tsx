// The Tag Separator, in Import's Advanced and Settings › Library: one setting per library, changed by admins, on the
// device for the phone's own. Leaving the field after a change asks once: Rewrite All Files or Not Now.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "my-you-eye";
import { rewriteSeparator } from "@/api";
import { getSettings, patchSettings, settingsKey } from "@/api/settings";
import { isPhoneLibrary } from "@/api/server";
import { confirm } from "@/app/confirm";
import { useConfig, useIsServerAdmin } from "@/app/configStore";
import { queryClient } from "@/app/queryClient";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";
import { libraryKey } from "@/features/library/data";
import { useMeta } from "@/stores/downloadMeta";

/** Whether this user may change the library's separator (sign-in off, or an admin; always in the phone's library). */
export function useCanSetSeparator(): boolean {
  const admin = useIsServerAdmin();
  return isPhoneLibrary() || admin;
}

/** The server's variable that sets it, "" when the page may change it. */
export function useSeparatorLock(): string {
  const local = useConfig((s) => s.config?.library?.mode === "local"), can = useCanSetSeparator();
  const { data } = useQuery({ queryKey: settingsKey, queryFn: getSettings, enabled: can && local && !isPhoneLibrary() });
  const s = data?.settings.find((x) => x.key === "tag_separator");
  return s?.locked ? s.env : "";
}

async function commit(sep: string) {
  const onServer = !isPhoneLibrary() && useConfig.getState().config?.library?.mode === "local";
  if (!onServer) return useMeta.getState().patch({ delimiter: sep });
  try {
    await patchSettings({ tag_separator: sep });
  } catch (e) {
    return toastFail("The Tag Separator was not changed", "Tag separator failed", e);
  }
  useMeta.getState().patch({ delimiter: sep });
  void useConfig.getState().load();
  const { tracks } = await rewriteSeparator(true).catch(() => ({ tracks: 0 }));
  if (!tracks) return;
  const ok = await confirm({
    title: `Write ${tracks} track${tracks === 1 ? "" : "s"} with "${sep}"?`,
    description: "They were saved with another separator. Their files are written again, so the library drive is busy for a while.",
    confirmLabel: "Write Tracks",
    cancelLabel: "Not Now",
  });
  if (!ok) return;
  try {
    const r = await rewriteSeparator(false);
    toastInfo(`${r.tracks} track${r.tracks === 1 ? "" : "s"} updated`, "The files follow soon.");
    // full-refetch: the Tag Separator rewrite changes every track saved with another one.
    await queryClient.invalidateQueries({ queryKey: libraryKey });
  } catch (e) {
    toastFail("Could not rewrite the files", "Rewrite separator failed", e);
  }
}

export function SeparatorField({ id }: { id?: string }) {
  const current = useMeta((s) => s.delimiter);
  const can = useCanSetSeparator(), lock = useSeparatorLock();
  const [text, setText] = useState<string | null>(null);
  const done = () => {
    const sep = (text ?? current).slice(0, 5) || ";";
    setText(null);
    if (sep !== current) void commit(sep);
  };
  return (
    <Input
      id={id} size="sm" maxLength={5} autoComplete="off" aria-label="Tag Separator" disabled={!can || !!lock}
      value={text ?? current} onChange={(e) => setText(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
    />
  );
}
