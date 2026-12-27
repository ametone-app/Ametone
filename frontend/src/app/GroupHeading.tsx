import type { ReactNode } from "react";
import { InfoLabel } from "@/features/settings/InfoLabel";

/** A MediaRow's insets (a 1 px border, then 6 px before its picture and 4 px after its ⋮), so a heading's word starts where
 *  the pictures start and its button centres over the rows' ⋮. */
export const ROW_INSET = "ps-[calc(0.375rem+1px)] pe-[calc(0.25rem+1px)]";

/** The line an empty group shows, starting where the pictures start. */
export const EMPTY_LINE = `flex min-w-0 items-center gap-2 py-2 text-xs text-muted ${ROW_INSET}`;

interface Props {
  title: string;
  /** A longer explanation behind an (i). */
  info?: string;
  /** Icon buttons at its end; one with words only where no icon says it. */
  action?: ReactNode;
  level?: 2 | 3;
  /** Where its word starts and its button ends: the insets of the rows under it. */
  className?: string;
}

/** The one small heading over a list that shares its card or bar with other things (VIS-48). */
export function GroupHeading({ title, info, action, level = 2, className = ROW_INSET }: Props) {
  const H = level === 2 ? "h2" : "h3";
  return (
    // data-readable: the whole row gets the wallpaper's dark backing (Auto readability), not just the word.
    <div data-readable data-group-heading className={`flex min-h-7 min-w-0 items-center justify-between gap-2 ${className}`}>
      <H className="m-0 min-w-0 text-xs font-medium uppercase tracking-wider text-muted">{info ? <InfoLabel info={info}>{title}</InfoLabel> : title}</H>
      {action && <span className="flex shrink-0 items-center gap-1">{action}</span>}
    </div>
  );
}
