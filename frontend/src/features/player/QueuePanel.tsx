import { RowWindow } from "@/app/RowWindow";
import { listCover } from "@/features/offline/pictureStore";
import { ListStart, ListX, X } from "lucide-react";
import { Button, Tooltip, MediaRow } from "my-you-eye";
import { EMPTY_LINE, GroupHeading, ROW_INSET } from "@/app/GroupHeading";
import { trackTitle } from "@/api";
import { usePlayer, type QueueEntry } from "@/stores/playerStore";
import { RowContextMenu, RowMore } from "@/features/library/select/RowContextMenu";
import { clearQueue, playFromQueue, removeFromQueue } from "./playback";
import { reorderQueueTo } from "./queue";

/** "Up next": click a row to play it; hidden when empty. `fill`: the full player's side panel, full height, with
 *  a line of text when empty. */
export function QueuePanel({ fill }: { fill?: boolean }) {
  const queue = usePlayer((s) => s.queue);
  if (!queue.length && !fill) return null;
  return (
    <section aria-label="Up next" className={`flex min-w-0 flex-col gap-2 text-left ${fill ? "min-h-0 flex-1" : "border-t border-border pt-3"}`}>
      <GroupHeading title="Up Next" level={3} className={`min-h-8 ${ROW_INSET}`} action={queue.length > 0 && (
        <Tooltip content="Clear Up Next">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Clear Up Next" onClick={clearQueue}><ListX aria-hidden /></Button>
        </Tooltip>
      )} />
      <div className={`min-w-0 overflow-y-auto ${fill ? "min-h-0 flex-1" : "max-h-48"}`}>
        {queue.length ? (
          <RowWindow
            as="ul" aria-label="Up next queue" className="m-0 flex list-none flex-col gap-1 p-0" items={queue}
            row={(e, i) => <li key={e.qid}><QueueRowView e={e} index={i} /></li>}
          />
        ) : <p className={EMPTY_LINE}>Nothing up next.</p>}
      </div>
    </section>
  );
}

function QueueRowView({ e, index }: { e: QueueEntry; index: number }) {
  // One ⋮ holds everything; no selecting here (LIB-49). A right-click or
  // a long press opens the same menu.
  const actions = [
    { label: "Play Next", icon: <ListStart aria-hidden />, disabled: index === 0, onSelect: () => reorderQueueTo((q) => [...q.filter((x) => x.qid === e.qid), ...q.filter((x) => x.qid !== e.qid)]) },
    { label: "Remove", icon: <X aria-hidden />, onSelect: () => removeFromQueue(index), destructive: true },
  ];
  return (
    <RowContextMenu actions={actions}>
      <div className="group/row relative flex min-w-0 select-none [-webkit-touch-callout:none]">
        <MediaRow
          size="sm"
          className="min-w-0 flex-1"
          title={trackTitle(e.track)}
          subtitle={e.track.artists.join(", ")}
          cover={listCover(e.track)}
          hint="Play now"
          onSelect={() => playFromQueue(index)}
          actions={<RowMore name={trackTitle(e.track)} actions={actions} />}
        />
      </div>
    </RowContextMenu>
  );
}
