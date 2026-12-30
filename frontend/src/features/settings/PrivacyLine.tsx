import { useState } from "react";
import { CloudUpload, Globe, LockKeyhole, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "my-you-eye";
import { APP_BUILD, PLAY_BUILD } from "@/app/appBuild";

// The words are the ones of docs/guide/privacy.md: change both.
const TEXT: { icon: typeof Globe; title: string; text: string; list?: [string, string][] }[] = [
  { icon: ShieldCheck, title: "Ametone collects nothing", text: "No tracking, no ads. Your songs, playlists and stats stay on your phone and your own server." },
  { icon: LockKeyhole, title: "On the way", text: "The connection to your server is encrypted when its address starts with https." },
  { icon: Globe, title: "Other services", text: "Contacted only by these features:", list: [
    ["Radio", "The station you play"],
    ["Station Search", "Radio Browser, an open list"],
    ["Metadata", "Open music databases"],
    PLAY_BUILD ? ["Internet Archive", "What you search or open there"] : ["Plugins", "Their sources and updates"],
  ] },
  // Only the Android app's own library is in Android's backup.
  ...(APP_BUILD ? [{ icon: CloudUpload, title: "Backup", text: "If your phone backs up to Google, its playlists and stats may be included." }] : []),
];

/** What happens with your data, from a line at the end of Settings. */
export function PrivacyLine() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="cursor-pointer rounded-ui-sm px-1.5 py-2 text-xs text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">Privacy</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Privacy</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-4 pb-2">
            {TEXT.map(({ icon: Icon, title, text, list }) => (
              <div key={title} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="min-w-0 text-sm"><div className="font-semibold">{title}</div><p className="m-0 mt-0.5 leading-relaxed text-muted">{text}</p>
                  {list && <dl className="m-0 mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 leading-snug">{list.map(([k, v]) => <div key={k} className="contents"><dt className="text-fg">{k}</dt><dd className="m-0 text-muted">{v}</dd></div>)}</dl>}</div>
              </div>
            ))}
            <a href="https://github.com/sadigaxund/Ametone/blob/latest/docs/guide/privacy.md" target="_blank" rel="noreferrer" className="self-start rounded-ui-sm text-sm text-primary hover:underline">Full Privacy Policy</a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
