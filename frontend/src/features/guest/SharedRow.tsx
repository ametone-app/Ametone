import { useHidden } from "@/app/minimal";
import { FileDown, ListEnd, ListStart, MoreVertical } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, MediaRow } from "my-you-eye";
import { trackPicture, artistText, trackTitle, type LibraryItem } from "@/api";
import { HeartIcon } from "@/features/player/Transport";
import { enqueue, playList, playNext, usePlayer } from "@/features/player";
import { shortCount } from "@/util/count";
import { fmtDuration } from "@/util/format";

interface Props {
  t: LibraryItem;
  list: LibraryItem[];
  index: number;
  title: string;
  /** Missing where the list shows no hearts. */
  heart?: { mine: boolean; count: number; press: () => void };
  /** Where its file is, when the link gives it out. */
  file?: string;
}

/** One track of a shared link, on its web page (GuestView) and in the app (LinkView): its heart counts on the link. */
export function SharedRow({ t, list, index, title, heart, file }: Props) {
  const quiet = useHidden("numbers");
  const active = usePlayer((s) => s.track?.id === t.id);
  const { mine, count, press } = heart ?? { mine: false, count: 0 };
  return (
    <li className="min-w-0">
      <MediaRow
        title={trackTitle(t)} titleSuffix={t.subtitle || undefined} subtitle={artistText(t)} cover={trackPicture(t, 96)}
        active={active} hint="Play" meta={quiet ? undefined : fmtDuration(t.duration)} onSelect={() => playList(list, index, title)}
        actions={
          <>
            {heart && (
              // The count as small raised text past the heart's upper right, never on it; a mouse's narrower gap gets its room.
              <Button size="icon-sm" variant="ghost-soft" shape="round" className="pointer-fine:mr-2" aria-pressed={mine} title={`${count.toLocaleString()} heart${count === 1 ? "" : "s"}`}
                aria-label={`Heart ${trackTitle(t)}${count ? `, ${count} hearts` : ""}`} onClick={press}>
                <HeartIcon on={mine} />
                {count > 0 && (
                  <span aria-hidden className={`pointer-events-none absolute left-[calc(100%-0.0625rem)] top-0 whitespace-nowrap text-[0.625rem] font-semibold leading-3 tabular-nums ${mine ? "text-primary" : "text-muted"}`}>
                    {shortCount(count)}
                  </span>
                )}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label={`More for ${trackTitle(t)}`}><MoreVertical aria-hidden /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => playNext(t)}><ListStart aria-hidden /> Play Next</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => enqueue(t)}><ListEnd aria-hidden /> Add to Queue</DropdownMenuItem>
                {file && <DropdownMenuItem onSelect={() => window.open(file, "_blank")}><FileDown aria-hidden /> Save File</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
    </li>
  );
}
