import { useEffect, useState } from "react";
import { Heart, Import, ListMusic, SkipBack, SkipForward } from "lucide-react";
import { PlayPauseIcon } from "./PlayIcon";
import { RoundPlay } from "./RoundPlay";
import { Button, Tooltip } from "my-you-eye";
import type { LibraryItem } from "@/api";
import { useCanEdit } from "@/app/configStore";
import { usePlayer } from "@/stores/playerStore";
import { DevicesMenu } from "./DevicesMenu";
import { importOpenedFile } from "./openedFile";
import { PlayerButton, PlayerFoot, PlayerRow } from "./PlayerFrame";
import { SleepMenu } from "./SleepMenu";
import { RepeatButton, ShuffleButton } from "./ModeButtons";
import { previousOrRestart, step, toggleFavorite, togglePlay } from "./playback";

/** `on` only once it has stayed true for `ms` (a quick seek on a cached file never flashes the spinner). */
function useLingering(on: boolean, ms: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setShown(true), ms);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [on, ms]);
  return on && shown;
}

/** What a small player's controls act on when it is not the player itself: a station, a mix. */
export interface Controls { playing: boolean; loading: boolean; toggle(): void; step: ((d: 1 | -1) => void) | null }

/** `bare`: the icon alone (the phone's island player): no fill, a light highlight when pressed. */
export function PlayPauseButton({ size = "lg", round, bare, of }: { size?: "lg" | "icon-sm"; round?: boolean; bare?: boolean; of?: Controls }) {
  const own = usePlayer((s) => s.playing), ownLoads = usePlayer((s) => s.loading && s.playing);
  const playing = of ? of.playing : own, press = of ? of.toggle : togglePlay;
  const loading = useLingering(of ? of.loading : ownLoads, 250);
  const label = playing ? "Pause" : "Play";
  if (round) return <Tooltip content={label}><RoundPlay playing={playing} blur={false} loading={loading} aria-label={label} data-keys-first="" onClick={press} /></Tooltip>;
  return (
    <Tooltip content={label}>
      <Button
        type="button"
        variant={bare ? "ghost" : "secondary"}
        size={bare ? "icon" : size}
        className={size === "lg" && !bare ? "w-14 px-0" : undefined}
        blur={false}
        loading={loading}
        aria-label={label}
        data-keys-first=""
        onClick={press}
      >
        <PlayPauseIcon playing={playing} />
      </Button>
    </Tooltip>
  );
}

/** Previous and Next with Play between them. `step`: of something else than the player; null greys them out. */
export function StepButtons({ children, step: other }: { children: React.ReactNode; step?: Controls["step"] }) {
  const none = other === null;
  return (
    <>
      <PlayerButton label="Previous" disabled={none} onClick={() => (other ? other(-1) : previousOrRestart())}><SkipBack aria-hidden /></PlayerButton>
      {children}
      <PlayerButton label="Next" disabled={none} onClick={() => (other ? other(1) : step(1))}><SkipForward aria-hidden /></PlayerButton>
    </>
  );
}

/** Heart in the player and in track lists: outline when off, filled accent when on, no ring (player on/off rule). */
export function HeartIcon({ on }: { on: boolean }) {
  return <Heart aria-hidden className={on ? "fill-current text-primary" : undefined} />;
}

/** Heart for the playing track; sits beside the title. */
export function FavoriteButton() {
  const favorite = usePlayer((s) => !!s.track?.favorite);
  const label = favorite ? "Unfavorite" : "Favorite";
  return (
    <Tooltip content={label}>
      <Button size="icon-sm" variant="ghost-soft" shape="round" aria-pressed={favorite} aria-label={label} onClick={() => void toggleFavorite()}>
        <HeartIcon on={favorite} />
      </Button>
    </Tooltip>
  );
}

/** In the heart's place for a file opened with the app (PLY-47), for those who may import. */
export function ImportFileButton({ track }: { track: LibraryItem }) {
  const canEdit = useCanEdit();
  if (!canEdit) return null;
  return (
    <Tooltip content="Import">
      <Button size="icon-sm" variant="ghost-soft" shape="round" aria-label="Import" onClick={() => importOpenedFile(track)}>
        <Import aria-hidden />
      </Button>
    </Tooltip>
  );
}

/** Shuffle, previous, play, next, repeat. */
export const TransportRow = () => (
  <>
    <ShuffleButton />
    <StepButtons><PlayPauseButton round /></StepButtons>
    <RepeatButton />
  </>
);

/** The footer's right group. `queue`: the full player's own Up Next panel; without it the button shows the queue under the
 *  controls. */
export function TransportRight({ queue }: { queue?: { open: boolean; toggle: () => void } }) {
  const hasQueue = usePlayer((s) => s.queue.length > 0);
  const showQueue = usePlayer((s) => s.showQueue);
  const shown = queue ? queue.open : hasQueue && showQueue;
  const label = !queue && !hasQueue ? "Queue is empty" : shown ? "Hide up next" : "Show up next";
  return (
    <>
      <DevicesMenu />
      <PlayerButton
        label={label} disabled={!queue && !hasQueue} aria-pressed={shown} data-queue-toggle="" indicator={hasQueue}
        onClick={() => (queue ? queue.toggle() : usePlayer.getState().patch({ showQueue: !showQueue }))}
      >
        <ListMusic aria-hidden />
      </PlayerButton>
    </>
  );
}

/** The row and the footer of the small players. */
export function Transport() {
  return (
    <div className="flex flex-col gap-1">
      <PlayerRow><TransportRow /></PlayerRow>
      <PlayerFoot left={<SleepMenu />} right={<TransportRight />} />
    </div>
  );
}
