import { useEffect, useState, type PointerEvent } from "react";
import { SeekBar as Bar } from "my-you-eye";
import { holdPlaceShown, useShownTime } from "./place";
import { seek } from "./playback";
import { fmtDuration } from "@/util/format";

/** Seek bar with elapsed and total time. Scrubbing moves only the playhead; the seek happens on release, and the playhead
 *  holds there until playback reports the new position (place.ts, which glides over every other jump). */
export function SeekBar() {
  const currentTime = useShownTime((s) => s.currentTime);
  const duration = useShownTime((s) => s.duration);
  const [drag, setDrag] = useState<number | null>(null);
  const value = drag ?? currentTime;
  // A press beside the playhead lets it glide there; a drag keeps it under the finger.
  const [press, setPress] = useState<number | null>(null);
  useEffect(() => {
    if (press === null) return;
    const t = setTimeout(() => setPress(null), 160);
    return () => clearTimeout(t);
  }, [press]);
  const down = (e: PointerEvent) => { if (!(e.target as Element).closest("[role=slider]")) setPress(e.clientX); };
  const move = (e: PointerEvent) => { if (press !== null && Math.abs(e.clientX - press) > 3) setPress(null); };
  return (
    // The track keeps the quiet secondary colour here, over a cover; the lighter slider track is for cards.
    <div data-seek={press === null ? "" : "press"} onPointerDownCapture={down} onPointerMoveCapture={move} onKeyDownCapture={() => setPress(-1)} className="flex min-w-0 flex-col gap-1 [--color-slider-track:var(--color-secondary)]">
      <Bar
        aria-label="Seek" min={0} max={duration || 0} step={1} keyStep={5} pageStep={30} value={value} disabled={!duration}
        formatValue={(v) => `${fmtDuration(v) || "0:00"}`}
        onValueChange={setDrag}
        onValueCommit={(v) => {
          setDrag(null);
          holdPlaceShown(v);
          seek(Math.min(Math.max(0, v), duration));
        }}
      />
      <div className="flex justify-between text-xs tabular-nums text-muted">
        <span>{fmtDuration(value) || "0:00"}</span>
        <span>{fmtDuration(duration) || "0:00"}</span>
      </div>
    </div>
  );
}
