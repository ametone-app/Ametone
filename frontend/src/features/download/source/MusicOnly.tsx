import { Checkbox } from "my-you-eye";

/** The line over a search's results: how many, and the Music Only tick at its end. */
export function MusicOnly({ count, on, onChange }: { count: string | null; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate text-muted tabular-nums" aria-live="polite">{count}</span>
      <label className="-my-2 flex min-h-11 shrink-0 cursor-pointer items-center gap-2">
        <Checkbox size="sm" checked={on} onCheckedChange={(v) => onChange(v === true)} aria-label="Music Only" /> Music Only
      </label>
    </div>
  );
}
