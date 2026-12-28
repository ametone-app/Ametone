import { Switch } from "my-you-eye";

/** The Music Only switch at the end of the Search title's row (IMP-95). `only`: the source has no other kind of search, so
 *  the switch is greyed. */
export function MusicOnly({ on, onChange, only }: { on: boolean; onChange: (on: boolean) => void; only?: boolean }) {
  return (
    <label className={`-my-3 ml-auto flex min-h-11 shrink-0 items-center gap-2.5 text-sm font-normal ${only ? "opacity-45" : "cursor-pointer"}`}>
      Music Only <Switch size="sm" disabled={only} checked={on || only} onCheckedChange={onChange} aria-label="Music Only" />
    </label>
  );
}

/** How many results there are, over them. */
export const ResultCount = ({ children }: { children: string }) => <p className="m-0 truncate text-sm text-muted tabular-nums" aria-live="polite">{children}</p>;
