import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, FolderOpen, Server } from "lucide-react";
import { Button } from "my-you-eye";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { firstFolder } from "@/features/library/firstFolder";
import { usePlayer } from "@/stores/playerStore";
import { openConnect } from "./connect";
import { useConfig } from "./configStore";
import { Logo } from "./Logo";
import { started, useStarted } from "./started";

function Choice({ icon, title, text, ...rest }: { icon: ReactNode; title: string; text: string; disabled?: boolean; onClick: () => void; "data-keys-first"?: string }) {
  return (
    <button type="button" {...rest} className="flex w-full cursor-pointer items-center gap-3.5 rounded-ui border border-border bg-surface p-4 text-left transition-colors duration-(--duration-fast) hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50">
      <span className="grid size-11 shrink-0 place-items-center rounded-ui bg-secondary text-primary [&>svg]:size-5">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted">{text}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </button>
  );
}

/** The Android app's first start (PHN-02): where the music is, or a look around first. */
export function Welcome() {
  const qc = useQueryClient();
  const canChoose = usePickers((p) => p.folder);
  const [busy, setBusy] = useState(false);
  const choose = async () => {
    setBusy(true);
    if (await firstFolder(qc)) started();
    setBusy(false);
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pb-[calc(var(--spacing-safe-bottom)+2rem)] pt-[calc(var(--spacing-safe-top)+2.5rem)]">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Logo className="size-20" />
        <h1 className="m-0 text-3xl font-bold">Welcome to Ametone</h1>
        <p className="m-0 max-w-72 text-muted">Plays the music you own, from this phone or your own server.</p>
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="m-0 text-center text-sm font-medium text-muted">Where is your music?</h2>
        <Choice icon={<FolderOpen aria-hidden />} title="On This Phone" text={canChoose ? "Choose the folder your music is in." : NO_FOLDER_PICKER} disabled={busy || !canChoose} onClick={() => void choose()} {...(canChoose && { "data-keys-first": "" })} />
        <Choice icon={<Server aria-hidden />} title="On Your Server" text="Connect to your Ametone server." disabled={busy} onClick={openConnect} {...(!canChoose && { "data-keys-first": "" })} />
        <Button variant="ghost" className="self-center" disabled={busy} onClick={started}>Look Around First</Button>
      </div>
    </main>
  );
}

/** Whether the first start's page is due. A song or link opened with the app comes first, and then it never shows. */
export function useWelcome(elsewhere: boolean): boolean {
  const done = useStarted((s) => s.done);
  const fresh = useConfig((s) => (s.config ? !!s.config.library?.fresh : null));
  const playing = usePlayer((s) => !!s.track);
  const over = !done && fresh !== null && (!fresh || elsewhere || playing);
  useEffect(() => { if (over) started(); }, [over]);
  return !done && !!fresh && !elsewhere && !playing;
}
