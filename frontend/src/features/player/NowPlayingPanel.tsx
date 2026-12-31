import { useHidden } from "@/app/minimal";
import { AmbientBackdrop, Card, CardContent, EmptyState } from "my-you-eye";
import { X } from "lucide-react";
import { CloseTip } from "./CloseTip";
import { closePlayer } from "./playback";
import { usePlayer } from "@/stores/playerStore";
import { NowPlayingControls, NowPlayingCover, NowPlayingInfo } from "./NowPlayingBody";
import { smallCover } from "./PlayerCover";
import { QueuePanel } from "./QueuePanel";
import { useQueueRise } from "./useQueueRise";

/** The room beside the Library, less the card's two lines. */
const most = (box: HTMLElement) => parseFloat(getComputedStyle(box.closest("[data-np-panel]")!).maxHeight) - 2;

/** Desktop now-playing card beside the library. In a short window the cover is cropped and the controls stay. The cover
 *  opens the full player (`onOpen`); the × on its corner closes the player. */
export function NowPlayingPanel({ onOpen }: { onOpen?: () => void }) {
  const track = usePlayer((s) => s.track);
  useHidden("pictures"); // drawn anew when pictures come or go
  const { there, box, page, low, list } = useQueueRise({ gap: 14, most });
  return (
    <Card data-pane="player" role="region" aria-label="Now playing" className="group relative isolate flex min-h-0 flex-col overflow-hidden">
      <AmbientBackdrop src={track ? smallCover(track) : null} className="flex min-h-0 flex-col">
        {track ? (
          <div ref={box} className="flex min-h-0 flex-col overflow-hidden overscroll-contain [scrollbar-width:none]">
            <div ref={page} className="flex min-h-0 flex-col">
            <div className="relative flex min-h-24 shrink flex-col">
              <NowPlayingCover track={track} className="min-h-0 shrink" />
              {/* See-through hit area, as on the bar (a library Button's hover would paint over the cover). */}
              <button
                type="button"
                aria-label="Open Player"
                className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                onClick={onOpen}
              />
              {/* Close: a round × on the card's corner, shown while the pointer is over the
                  card or the × has keyboard focus. It stops the sound and clears the track and the queue. */}
              <CloseTip>{(name) => (
                <button
                  type="button"
                  aria-label={name}
                  onClick={closePlayer}
                  className="absolute right-2.5 top-2.5 z-10 grid size-[30px] cursor-pointer place-items-center rounded-full bg-bg/70 text-fg opacity-0 transition-opacity duration-(--duration-fast) hover:bg-bg focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring group-hover:opacity-100 [&>svg]:size-4"
                >
                  <X aria-hidden />
                </button>
              )}</CloseTip>
            </div>
            <CardContent ref={low} className="relative -mt-12 flex shrink-0 flex-col gap-4">
              <NowPlayingInfo track={track} />
              <NowPlayingControls />
            </CardContent>
            </div>
            {there && <div ref={list} className="shrink-0 overflow-hidden px-panel"><QueuePanel /></div>}
          </div>
        ) : (
          // As tall as the Library's list header (headerEdge.ts), on Browse too (the last header's height).
          <CardContent className="relative flex flex-col justify-center pt-panel" style={{ minHeight: "calc(var(--list-header-bottom, 0px) - var(--topbar-h) - var(--spacing-safe-top) - 1.5rem - 2px)" }}>
            <EmptyState title="Pick a track to play." />
          </CardContent>
        )}
      </AmbientBackdrop>
    </Card>
  );
}
