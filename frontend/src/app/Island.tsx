import type { ComponentProps, ReactNode, Ref } from "react";
import { IslandLight } from "./IslandLight";

/** The floating island at the bottom of the page: the player's and Import's. Its place and size are `.island` in
 *  styles/app.css, which also gives the page its room under the last card. `ground`: what is drawn behind the content, cut
 *  to the round corners. `moves`: its light goes with the song, `slow`: it breathes. */
export function Island({ className = "", ref, ground, moves = false, slow = false, children, ...rest }: ComponentProps<"div"> & { ref?: Ref<HTMLDivElement>; ground?: ReactNode; moves?: boolean; slow?: boolean }) {
  return (
    <div
      role="region" data-player-bar data-pane="island" ref={ref} {...rest}
      className={`island fixed z-[var(--z-dropdown)] flex items-center rounded-[var(--radius-island)] border border-border/80 bg-surface-opaque shadow-lg ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 rounded-[inherit]"><IslandLight moves={moves} slow={slow} /></span>
      {ground && <div className="pointer-events-none absolute -inset-px overflow-hidden rounded-[inherit]">{ground}</div>}
      {children}
    </div>
  );
}
