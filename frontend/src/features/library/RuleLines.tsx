import type { ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { Button } from "my-you-eye";

const PRESS = "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-ui-sm text-left text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50";

/** A box of lines with a rule between them. */
export function Lines({ label, children }: { label: string; children: ReactNode }) {
  return <ul aria-label={label} className="m-0 flex min-w-0 list-none flex-col divide-y divide-border rounded-ui border border-border px-3 py-0">{children}</ul>;
}

/** A name, what is chosen for it, and a page behind it. */
export function ChoiceLine({ name, value, disabled, onClick }: { name: string; value: string; disabled?: boolean; onClick: () => void }) {
  return (
    <li className="flex min-w-0">
      <button type="button" className={PRESS} disabled={disabled} onClick={onClick}>
        <span className="shrink-0">{name}</span>
        <span className="ml-auto min-w-0 truncate text-muted">{value}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
      </button>
    </li>
  );
}

/** One rule in plain words: a press opens it, × removes it. */
export function RuleLine({ text, onClick, onRemove }: { text: string; onClick: () => void; onRemove: () => void }) {
  return (
    <li className="flex min-w-0 items-center gap-1">
      <button type="button" className={PRESS} aria-label={`Change the rule ${text}`} onClick={onClick}>
        <span className="line-clamp-2 min-w-0 py-1 [overflow-wrap:anywhere]">{text}</span>
      </button>
      <Button type="button" variant="ghost" size="icon-sm" className="-mr-1.5 shrink-0" aria-label={`Remove the rule ${text}`} onClick={onRemove}><X aria-hidden /></Button>
    </li>
  );
}

export function AddLine({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <li className="flex min-w-0"><button type="button" className={`${PRESS} text-primary [&_svg]:size-4`} onClick={onClick}>{children}</button></li>;
}
