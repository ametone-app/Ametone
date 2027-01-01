// The phone editor's Save: the edit, then the file itself.
import { toastFail } from "@/app/toastFail";
import type { LibraryPatch } from "../library";
import { phoneDoc, saveSoon, type PhoneTrack } from "./db";
import { holdFile } from "./fileHold";
import { sameAfterEdit } from "./links";
import { phonePlugin, type FileTags } from "./native";
import { dropWhole } from "./whole";
import { tidy, tidyAll } from "@/util/names";

const now = () => new Date().toISOString().slice(0, 19);

/** Save an edit and write it into the file. When it cannot be written (no access, an unsupported format), it stays in the
 *  app and the user is told why. */
export async function editTrack(t: PhoneTrack, body: LibraryPatch) {
  const e = { ...(t.edit ?? {}) };
  if (body.title !== undefined) e.title = tidy(body.title, e.title ?? t.tags.title);
  if (body.subtitle !== undefined) e.subtitle = body.subtitle && tidy(body.subtitle, e.subtitle ?? t.tags.subtitle);
  if (body.artists) e.artists = tidyAll(body.artists, e.artists ?? t.tags.artists);
  if (body.genres) e.genres = tidyAll(body.genres, e.genres ?? t.tags.genres);
  if (body.albums) { e.albums = tidyAll(body.albums, e.albums ?? t.tags.albums); e.album = e.albums[0] ?? ""; }
  else if (body.album !== undefined) { e.album = body.album; e.albums = body.album ? [body.album] : []; }
  if (body.year !== undefined) e.year = body.year === null ? null : String(body.year);
  if (body.custom_tags) e.custom = Object.fromEntries(body.custom_tags.filter((c) => c.key).map((c) => [c.key, String(c.value ?? "")]));
  t.edit = e;
  t.resolved = true;
  delete t.aside;
  if (body.thumbnail_base64) void dropWhole(t.id).catch(() => undefined);
  if (body.thumbnail_base64) t.cover_edit = `data:image/jpeg;base64,${body.thumbnail_base64}`;
  t.updated_at = now();
  saveSoon();
  await writeIntoFile(t, body.thumbnail_base64 ?? undefined);
}

async function writeIntoFile(t: PhoneTrack, cover?: string) {
  const p = phonePlugin();
  if (!p || !t.edit) return;
  const g = { ...t.tags, ...t.edit };
  const removed = Object.keys(t.tags.custom).filter((k) => !(k in g.custom));
  const tags: FileTags = {
    title: g.title ?? "", subtitle: g.subtitle ?? "", album: g.album ?? "", year: g.year ?? "",
    artists: g.artists, genres: g.genres, custom: g.custom, removed, ...(cover ? { cover } : {}),
  };
  const release = holdFile(t.id);
  try {
    const r = await p.writeTags({ uri: t.uri, name: t.name, tags });
    t.tags = { title: g.title, subtitle: g.subtitle, artists: g.artists, album: g.album, albums: g.albums, genres: g.genres, year: g.year, custom: g.custom };
    delete t.edit;
    t.size = r.size;
    sameAfterEdit(await phoneDoc(), t);
    saveSoon();
  } catch (e) {
    toastFail("The file could not be changed", "Writing tags failed", e, "Your edit is saved in the app.");
  } finally {
    release();
  }
}
