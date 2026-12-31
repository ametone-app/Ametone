import { RowWindow } from "@/app/RowWindow";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SearchMark } from "@/app/SearchMark";
import type { SelectionContext } from "@/stores/selection";
import type { PhoneRow } from "@/features/library/select/PhoneBar";
import { ArrowRight, Music, Search, Smartphone } from "lucide-react";
import { Button, EmptyState, Input } from "my-you-eye";
import { phonePlugin, type PhoneAudio } from "@/api/local/native";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { isPhoneLibrary } from "@/api/server";
import { musicFolderPath } from "@/api/local/library";
import { useConfig } from "@/app/configStore";
import { toastFail } from "@/app/toastFail";
import { PhoneAudioRow } from "./PhoneAudioRow";
import { openPhoneFile } from "./phoneImport";
import { openLink } from "../source/actions";
import { looksLikeLink } from "../source/search";
import { MusicOnly, ResultCount } from "../source/MusicOnly";

const ALL_KEY = "ametone.phoneSearch.all";
/** Android's last answer. Until it is asked again, the page shows what that means, never the ask by mistake. */
const ACCESS_KEY = "ametone.phoneSearch.access";
const lastAccess = () => { try { return localStorage.getItem(ACCESS_KEY) ?? ""; } catch { return ""; } };
const MOST = 200; // the native search stops here

/** The id of the This Phone entry in Import's source picker (a server source never has this id). */
export const PHONE_SOURCE = "@phone";
export const PHONE_INFO = "Music already on this phone, outside your Music Folder. Pick a track to import it.";

export interface PhoneSearch {
  /** The app has the native plugin: This Phone is an entry of the source picker. */
  available: boolean;
  /** The search field, or (without access) the ask for it in the field's place. */
  field: ReactNode;
  /** The Music Only switch, for the card's title. */
  musicOnly: ReactNode;
  /** The count and the results; nothing without access. */
  below: ReactNode;
}

/** This Phone as a source in Import's Search card (PHN-29). Without access it asks for it. Music Only is
 *  remembered on this device; changing it searches again in place. */
export function usePhoneSearch(active: boolean): PhoneSearch {
  const p = phonePlugin();
  const stuck = usePickers((x) => x.noFolder) && isPhoneLibrary(); // nowhere to copy a found file to
  const [access, set] = useState(lastAccess);
  const setAccess = (state: string) => { set(state); try { localStorage.setItem(ACCESS_KEY, state); } catch { /* this session only */ } };
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PhoneAudio[] | null>(null);
  const [busy, setBusy] = useState(false);
  // Asked, and Android said no without a prompt (refused before, or a Samsung Dual App copy): its settings page.
  const [refused, setRefused] = useState(false);
  const [all, setAll] = useState(() => localStorage.getItem(ALL_KEY) === "1");
  useEffect(() => {
    if (!p) return;
    // Again whenever the app comes back on screen: after allowing it in Android's settings, the search shows at once.
    const check = () => void p.audioAccess().then((r) => { setAccess(r.state); if (r.state === "granted") setRefused(false); }).catch(() => setAccess("denied"));
    check();
    const onShow = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [p]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toastFail("Could not read the phone's music", "Phone search failed", e); } finally { setBusy(false); }
  };
  // Files already in the Music Folder are in the library: left out of the search.
  const exclude = async () => { const f = await musicFolderPath(); return f ? [f] : []; };
  const search = (everything = all) => run(async () => setResults((await p!.listAudio({ query: query.trim(), exclude: await exclude(), all: everything })).files));
  // An emptied field takes its results along (Files gets their room).
  const clear = () => { setQuery(""); setResults(null); };
  // A link is no search of the phone: it goes to the source it belongs to.
  const submit = () => {
    if (!looksLikeLink(query.trim())) return void search();
    openLink(query.trim());
    if (useConfig.getState().config?.sources?.length) clear();
  };
  const setMusicOnly = (on: boolean) => {
    const everything = !on;
    setAll(everything);
    try { localStorage.setItem(ALL_KEY, everything ? "1" : "0"); } catch { /* this session only */ }
    if (results) void search(everything);
  };
  const allow = () => run(async () => {
    const r = await p!.requestAudioAccess();
    setAccess(r.state);
    setRefused(r.state !== "granted");
    if (r.state === "granted") setResults((await p!.listAudio({ query: "", exclude: await exclude(), all })).files);
  });
  // Several can be picked: each file is a row whose id is its uri; adding them looks again.
  const rows: PhoneRow[] = useMemo(() => (results ?? []).map((r) => ({ ...r, id: r.uri })), [results]);
  if (!p || !active) return { available: !!p, field: null, musicOnly: null, below: null };
  const musicOnly = <MusicOnly on={!all} onChange={setMusicOnly} />;

  const ctx: SelectionContext = { kind: "phone", list: rows, inPlaylistId: null, manualPlaylists: [], after: () => void search() };
  if (access && access !== "granted") {
    return {
      available: true, musicOnly, below: null,
      field: (
        <div className="flex flex-col items-center gap-3 py-1 text-center">
          <p className="m-0 text-sm text-muted">
            {stuck ? `${NO_FOLDER_PICKER} Connect to a server to import music.` : refused
              ? "Android did not let Ametone read your music. Allow Music and Audio in Ametone's app settings, then come back."
              : "Search the songs already on this phone and import them. Android asks once whether Ametone may read them."}
          </p>
          {refused && p.openAppSettings && !stuck ? (
            <Button variant="primary" className="w-full" onClick={() => void p.openAppSettings!().catch(() => undefined)}>Open App Settings</Button>
          ) : (
            <Button variant="primary" className="w-full" loading={busy} disabled={stuck} onClick={() => void allow()}><Search aria-hidden /> Allow Access to Music</Button>
          )}
        </div>
      ),
    };
  }
  return {
    available: true, musicOnly,
    field: (
      <Input
        value={query} onChange={(e) => (e.target.value ? setQuery(e.target.value) : clear())} aria-label="Search this phone"
        placeholder="Title, artist, album or file name"
        leading={<SearchMark text={query || (results ? "all" : "")} onClear={clear} icon={<Smartphone aria-hidden className="size-4 text-muted" />} />}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        trailing={
          <span className="flex">
            <Button type="button" variant="secondary" size="icon-sm" loading={busy} aria-label="Search this phone" onClick={submit}><ArrowRight aria-hidden /></Button>
          </span>
        }
      />
    ),
    below: (
      <>
        {results && results.length > 0 && <ResultCount>{`${results.length}${results.length >= MOST ? "+" : ""} ${all ? "file" : "song"}${results.length === 1 ? "" : "s"}`}</ResultCount>}
        {results && results.length === 0 && <EmptyState icon={<Music aria-hidden />} title="No music found" description={query ? "Nothing matches those words." : all ? "No audio files on this phone." : "No music on this phone. Without Music Only, recordings and other sounds are listed too."} />}
        {results && results.length > 0 && (
          <RowWindow
            aria-label="This phone's music" className="flex min-w-0 flex-col" items={rows}
            row={(r, i) => <PhoneAudioRow key={r.id} r={r} index={i} ctx={ctx} onSelect={() => void run(() => openPhoneFile(r))} />}
          />
        )}
      </>
    ),
  };
}
