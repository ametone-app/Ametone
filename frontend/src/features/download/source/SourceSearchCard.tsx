import { useEffect, useRef } from "react";
import { Button, Input, SegmentedControl } from "my-you-eye";
import { ArrowRight, Globe } from "lucide-react";
import { SearchMark } from "@/app/SearchMark";
import { useConfig } from "@/app/configStore";
import { phonePlugin } from "@/api/local/native";
import { useSource } from "@/stores/downloadSource";
import { clearSearch, searchAgain, submitSearch, typeSearch } from "./search";
import { MusicOnly, ResultCount } from "./MusicOnly";
import { setAllAudio, useAllAudio } from "./allAudio";
import { SearchResults } from "./SearchResults";
import { ImportCard } from "./ImportCard";
import { PHONE_INFO, PHONE_SOURCE, usePhoneSearch } from "../phone/usePhoneSearch";

/** Music Only for a source plugin; greyed for one whose search has no other kind (IMP-95). */
function SourceMusicOnly({ only }: { only: boolean }) {
  const all = useAllAudio((s) => s.all);
  return <MusicOnly only={only} on={!all} onChange={(on) => { setAllAudio(!on); searchAgain(); }} />;
}

/** Import's Search card: a link or words, one chip per source when there are several, the results inside it. Nothing when
 *  there is no source. */
export function SourceSearchCard() {
  const urlText = useSource((s) => s.urlText);
  const busy = useSource((s) => s.busy);
  const focusRequest = useSource((s) => s.focusRequest);
  const picked = useSource((s) => s.searchSource);
  const patch = useSource((s) => s.patch);
  const count = useSource((s) => s.results.length);
  const sources = useConfig((s) => s.config?.sources) ?? [];
  const input = useRef<HTMLInputElement>(null);
  // The Android app's This Phone is one more entry of the picker: the first, and the one selected
  // until another is picked (IMP-72).
  const onPhone = !!phonePlugin() && !sources.some((s) => s.id === picked);
  const phone = usePhoneSearch(onPhone);
  const entries = [...(phone.available ? [{ id: PHONE_SOURCE, name: "This Phone" }] : []), ...sources.map((s) => ({ id: s.id, name: s.name }))];
  const current = onPhone ? undefined : sources.find((s) => s.id === picked) ?? sources[0];
  const canSearch = sources.some((s) => s.search);

  // New: bring the focus back to the entry field.
  useEffect(() => {
    if (!focusRequest) return;
    input.current?.focus();
    patch({ focusRequest: false });
  }, [focusRequest, patch]);

  if (!current && !onPhone) return null;
  return (
    <ImportCard
      title="Search"
      extra={onPhone ? phone.musicOnly : <SourceMusicOnly only={!current!.music_only} />}
      info={onPhone ? PHONE_INFO : canSearch ? "Paste a link, or type words to search the source. Picking a result opens it here." : "Paste a link to open it here."}
    >
      {onPhone ? phone.field : <Input
        ref={input}
        aria-label={canSearch ? "Link or search terms" : "Link"}
        placeholder={current?.hint || "Paste a link"}
        autoComplete="off"
        value={urlText}
        leading={<SearchMark text={urlText} onClear={clearSearch} />}
        onChange={(e) => typeSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submitSearch();
          }
        }}
        // Find lives in the field: Enter does the same. With nothing typed its place opens the source's own site,
        // disabled for a source without one (IMP-93).
        trailing={
          urlText.trim() || busy ? (
            <Button type="button" variant="secondary" size="icon-sm" loading={busy} aria-label={canSearch ? "Find" : "Open link"} onClick={submitSearch}>
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="icon-sm" aria-label={`Open ${current!.name}`} disabled={!current!.home} onClick={() => void window.open(current!.home, "_blank", "noopener,noreferrer")}>
              <Globe aria-hidden />
            </Button>
          )
        }
      />}
      {entries.length > 1 && (
        // The control scrolls itself: inside a ScrollArea it shrank to the card's width and cut the names.
        <SegmentedControl
          size="sm" scrollable fade aria-label="Source" value={onPhone ? PHONE_SOURCE : current!.id} onValueChange={(searchSource) => patch({ searchSource })}
          options={entries.map((s) => ({ value: s.id, label: s.name }))} className="self-start max-sm:w-full max-sm:[&>label]:grow"
        />
      )}
      {/* Always there, also empty: how tall the card is goes by it (sharedRoom.ts). */}
      <div data-results>
        <div className="flex min-w-0 flex-col gap-3">
          {onPhone ? phone.below : <>{count > 0 && <ResultCount>{`${count} result${count === 1 ? "" : "s"}`}</ResultCount>}<SearchResults /></>}
        </div>
      </div>
    </ImportCard>
  );
}
