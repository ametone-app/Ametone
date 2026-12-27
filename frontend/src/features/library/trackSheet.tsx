import { Heart, ListEnd, ListPlus, ListStart, Music, SquareCheck } from "lucide-react";
import { artistText, type LibraryItem } from "@/api";
import { listCover } from "@/features/offline/pictureStore";
import { enqueue, playNext } from "@/features/player";
import { openAddTo } from "./AddToSheet";
import { afterSheet, type SheetModel } from "./MenuSheet";
import { MissingNote } from "./Missing";
import { toggleFav } from "./trackActions";
import type { AddToModel, MenuAction, useTrackMenu } from "./trackMenuModel";

/** The rarest first; without a rank between the two halves. */
export const rarestFirst = (a: MenuAction, b: MenuAction) => (a.rank ?? 45) - (b.rank ?? 45);

export const trackHead = (item: LibraryItem, name: string) => ({ title: name, sub: artistText(item) || "No Artist", cover: listCover(item), icon: <Music aria-hidden /> });
export const openAdd = (addTo: AddToModel) => afterSheet(() => openAddTo(addTo));

/** A song's menu as a sheet (LIB-56). */
export function trackSheet(item: LibraryItem, m: ReturnType<typeof useTrackMenu>, onPick?: () => void): SheetModel {
  const head = trackHead(item, m.name);
  if (m.missing) return { ...head, big: [], rest: m.rest, danger: m.danger, note: <MissingNote item={item} /> };
  const { addTo } = m;
  // Favorite at the right end, nearest the thumb. A waiting song has Review and Resolve in the places of Add and Favorite.
  const [resolve, review] = m.rest.filter((a) => a.big);
  const add: MenuAction = { label: addTo?.label ?? "Add To", short: "Add", icon: <ListPlus aria-hidden />, disabled: !addTo, onSelect: () => { if (addTo) openAdd(addTo)(); } };
  const heart: MenuAction = { label: item.favorite ? "Unfavorite" : "Favorite", icon: <Heart aria-hidden className={item.favorite ? "fill-current" : undefined} />, onSelect: () => void toggleFav(item) };
  const big = [
    item.unresolved ? review : add,
    { label: "Play Next", short: "Next", icon: <ListStart aria-hidden />, onSelect: () => playNext(item) },
    { label: "Add to Queue", short: "Queue", icon: <ListEnd aria-hidden />, onSelect: () => enqueue(item) },
    item.unresolved ? resolve : heart,
  ].filter((a): a is MenuAction => !!a);
  const rest = m.rest.filter((a) => !a.big);
  if (onPick) rest.push({ label: "Select", icon: <SquareCheck aria-hidden />, rank: 80, onSelect: onPick });
  return { ...head, big, rest: rest.sort(rarestFirst), danger: m.danger };
}
