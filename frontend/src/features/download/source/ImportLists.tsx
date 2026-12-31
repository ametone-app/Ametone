import { shownPicture } from "@/app/minimal";
import { Music } from "lucide-react";
import { Button, Image, Progress } from "my-you-eye";
import { GroupHeading } from "@/app/GroupHeading";
import { toastFail } from "@/app/toastFail";
import { retryItem, type QueueItem } from "./importQueue";

/** Rows drawn of a long list; the rest are counted. */
const SHOWN = 100;


function Row({ it, children }: { it: QueueItem; children?: React.ReactNode }) {
  const working = it.state === "working", failed = it.state === "failed" || it.state === "notfound";
  return (
    <li className="flex min-w-0 items-center gap-3 px-1 py-1.5">
      <Image src={shownPicture(it.thumbnail) || "data:,"} alt="" aspect="square" radius="sm" fallback={<Music aria-hidden className="size-1/3" />} className="size-9 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="m-0 truncate font-medium">{it.title || it.url}</p>
        <p className={`m-0 text-xs text-muted ${failed ? "" : "truncate"}`}>{failed ? it.reason : it.author}</p>
        {working && <Progress className="mt-1.5" size="xs" value={it.progress ?? 0} aria-label={`Importing ${it.title}`} />}
      </div>
      {children}
    </li>
  );
}

function Group({ title, items, render }: { title: string; items: QueueItem[]; render: (it: QueueItem) => React.ReactNode }) {
  if (!items.length) return null;
  return (
    <section aria-label={title} className="flex min-w-0 flex-col">
      <GroupHeading title={title} level={3} className="px-1 pt-1" />
      <ul className="m-0 flex list-none flex-col p-0">{items.slice(0, SHOWN).map(render)}</ul>
      {items.length > SHOWN && <p className="m-0 px-1 py-1 text-xs text-muted">And {items.length - SHOWN} more</p>}
    </section>
  );
}

/** The import queue's list, under its line in the capsule: now, waiting, not imported. */
export function ImportLists({ items }: { items: QueueItem[] }) {
  const of = (...s: QueueItem["state"][]) => items.filter((it) => s.includes(it.state));
  const waiting = of("waiting", "retrying"), failed = of("failed", "notfound");
  const note = (text: string) => <span className="shrink-0 text-xs tabular-nums text-muted">{text}</span>;
  const again = (id: string) => void retryItem(id).catch((e) => toastFail("Could not try this track again", "Import queue retry failed", e));
  return (
    <>
      <Group title="Now" items={of("working")} render={(it) => <Row key={it.id} it={it}>{note(`${it.progress ?? 0}%`)}</Row>} />
      <Group title={`Waiting · ${waiting.length}`} items={waiting} render={(it) => <Row key={it.id} it={it}>{note(it.state === "retrying" ? "Trying again soon" : "Waiting")}</Row>} />
      <Group title={`Not Imported · ${failed.length}`} items={failed} render={(it) => (
        <Row key={it.id} it={it}><Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={() => again(it.id)}>Try Again</Button></Row>
      )} />
    </>
  );
}
