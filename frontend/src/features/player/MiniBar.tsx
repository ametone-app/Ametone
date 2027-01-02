import type { ReactNode } from "react";
import { useHidden } from "@/app/minimal";
import { Button } from "my-you-eye";
import { Island } from "@/app/Island";
import { ControlLine, DisconnectButton } from "./ControlLine";
import { TitleMarquee } from "./TitleMarquee";
import { X } from "lucide-react";
import { artistText, trackTitle } from "@/api";
import { KIND_ICON } from "@/features/study/kinds";
import { useNow } from "@/features/study/now";
import { setFull } from "@/features/study/session";
import { endSound, isVoiced, stepSound, toggleSound, useStudySound } from "@/features/study/sound";
import { usePlayer } from "@/stores/playerStore";
import { useShownTime } from "./place";
import { PlayerCover } from "./PlayerCover";
import { PlayPauseButton, StepButtons, type Controls } from "./Transport";
import { CloseTip } from "./CloseTip";
import { closePlayer } from "./playback";
import { useSwipeAway } from "./useSwipeAway";

/** Playback-position sweep behind the bar content. */
function ProgressSweep() {
  const part = useShownTime((s) => (s.duration ? s.currentTime / s.duration : 0));
  return (
    <div
      aria-hidden
      data-testid="mini-progress"
      className="absolute inset-0 origin-left bg-[var(--color-primary-soft)] will-change-transform"
      style={{ transform: `scaleX(${part.toFixed(5)})` }}
    />
  );
}

/** What it shows and presses: the player's track, or Study's station or mix. */
interface Shown { key: string; cover: ReactNode; title: string; sub: string; of?: Controls; open: { label: string; run?: () => void }; close: () => void }

function useShown(onOpen?: () => void): Shown | null {
  const track = usePlayer((s) => s.track), v = useStudySound(), { sub } = useNow();
  if (isVoiced(v)) {
    const Icon = KIND_ICON[v.kind];
    return {
      key: "study", title: v.title, sub, of: { playing: v.playing || v.loading, loading: v.loading, toggle: toggleSound, step: stepSound },
      cover: <span aria-hidden className="island-cover grid place-items-center rounded-ui-lg bg-primary-soft text-primary"><Icon className="size-5" /></span>,
      open: { label: "Open Study", run: () => setFull(true) }, close: endSound,
    };
  }
  return track && { key: "track", title: trackTitle(track), sub: artistText(track), cover: <PlayerCover track={track} radius="lg" className="island-cover" />, open: { label: "Open Player", run: onOpen }, close: closePlayer };
}

/** The small player of everything that plays: a song, radio, Ambience. `sheet` (phones): Play alone, `dock` (a computer,
 *  where the panel does not show): previous, play, next and Close. Both close when they are moved to the side. */
export function MiniBar({ variant, onOpen }: { variant: "sheet" | "dock"; onOpen?: () => void }) {
  const shown = useShown(onOpen);
  return shown && <Bar key={shown.key} shown={shown} sheet={variant === "sheet"} />;
}

function Bar({ shown: { cover, title, sub, of, open, close }, sheet }: { shown: Shown; sheet: boolean }) {
  const few = useHidden("buttons");
  const { ref, ...swipe } = useSwipeAway<HTMLDivElement>(close);
  return (
    <Island aria-label="Now playing" ref={ref} {...swipe} data-of={of ? "study" : "track"} className="touch-pan-y" moves slow={!!of} ground={!of && <ProgressSweep />}>
      {/* Only the cover and the title open it, so the controls stay clickable. */}
      <div className="island-lead">
        {cover}
        <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
          <TitleMarquee className="text-sm font-semibold">{title}</TitleMarquee>
          <TitleMarquee className="text-xs text-fg/80">{sub}</TitleMarquee>
        </div>
        <OpenArea label={open.label} onClick={open.run} />
      </div>
      {sheet ? (
        <>
          {!of && <DisconnectButton />}
          {!few && <span data-no-swipe data-island-play="" className="relative shrink-0"><PlayPauseButton bare of={of} /></span>}
        </>
      ) : (
        <>
          {!of && <ControlLine className="relative mr-2 max-w-64 rounded-full bg-primary-soft px-3 py-2" />}
          {!few && (
            <div data-no-swipe className="relative flex shrink-0 items-center gap-2">
              <StepButtons step={of?.step}><PlayPauseButton size="icon-sm" of={of} /></StepButtons>
              {/* Close: set apart by a divider so it is not hit for Next. */}
              <span data-island-end="" className="flex items-center gap-2">
                <span aria-hidden className="mx-1 h-6 w-px bg-border" />
                <CloseTip plain={!!of}>{(name) => (
                  <Button type="button" variant="ghost-soft" shape="round" size="icon-sm" aria-label={name} onClick={close}>
                    <X aria-hidden />
                  </Button>
                )}</CloseTip>
              </span>
            </div>
          )}
        </>
      )}
    </Island>
  );
}

/** A see-through button over the cover and title. Not a library Button: its hover ground is opaque and would hide them. */
export function OpenArea({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button
      type="button" aria-label={label} onClick={onClick}
      className="absolute inset-0 size-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    />
  );
}
