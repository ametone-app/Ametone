import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, LogOut, Monitor, Smartphone } from "lucide-react";
import { Button } from "my-you-eye";
import { GroupHeading } from "@/app/GroupHeading";
import { endSession, listSessions, type SessionInfo } from "@/api";
import { confirm } from "@/app/confirm";
import { toastFail } from "@/app/toastFail";

/** "Now" inside five minutes, then Today / Yesterday / N days ago (`last` is in seconds). */
export const ago = (t: number) => {
  const secs = Date.now() / 1000 - t;
  if (secs < 300) return "Now";
  const d = Math.round(secs / 86400);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`;
};

/** A browser's user-agent string as "Chrome on Linux" (sessions keep the raw string their sign-in sent). */
function browserName(ua: string): string | null {
  if (!/^Mozilla\/|AppleWebKit|Gecko\//.test(ua)) return null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux|X11/.test(ua) ? "Linux" : "";
  const name = os ? `${browser} on ${os}` : browser;
  return /Electron\//.test(ua) ? "Desktop App" : name;
}

const nameOf = (s: SessionInfo) => browserName(s.label) ?? (s.label || (s.kind === "app" ? "An app" : "A browser"));
const iconOf = (s: SessionInfo) => (/desktop/i.test(s.label) ? Monitor : s.kind === "app" ? Smartphone : Globe);

const SHOWN = 4;

/** Settings › Account: the signed-in devices, this one first, then the newest, each with when and a sign-out icon; four of
 *  them until Show All (SET-38). */
export function SignedInDevices() {
  const [all, setAll] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["auth-sessions"], queryFn: listSessions });
  const current = q.data?.current;
  const list = [...(q.data?.sessions ?? [])].sort((a, b) => Number(b.id === current) - Number(a.id === current) || b.last - a.last);
  if (!list.length) return null;
  const others = list.filter((s) => s.id !== current);
  const refresh = () => qc.invalidateQueries({ queryKey: ["auth-sessions"] });
  const signOutOne = async (s: SessionInfo) => {
    const name = s.label ? `"${nameOf(s)}"` : "this device";
    if (!(await confirm({ title: `Sign out ${name}?`, description: "It has to sign in again. Your songs stay as they are.", confirmLabel: "Sign Out", destructive: true }))) return;
    await endSession(s.id).catch((e: unknown) => toastFail("Could not sign the device out", "Signing a device out failed", e));
    await refresh();
  };
  const signOutAll = async () => {
    if (!(await confirm({ title: "Sign out all sessions?", description: "Only this device stays signed in. The others have to sign in again.", confirmLabel: "Sign Out All", destructive: true }))) return;
    const left = (await Promise.allSettled(others.map((s) => endSession(s.id)))).filter((r) => r.status === "rejected");
    if (left.length) toastFail(left.length === 1 ? "1 device is still signed in" : `${left.length} devices are still signed in`, "Signing devices out failed", left[0]!.reason);
    await refresh();
  };
  return (
    <div className="mt-2 flex flex-col gap-1 pt-3">
      <GroupHeading title="Signed-In Devices" level={3} className="px-2" />
      {(all ? list : list.slice(0, SHOWN)).map((s) => {
        const here = s.id === current;
        const Icon = iconOf(s);
        return (
          <div key={s.id} className="flex min-h-11 min-w-0 items-center gap-3 rounded-ui px-2 hover:bg-surface-hover">
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-ui bg-secondary text-muted"><Icon className="size-4" aria-hidden /></span>
            {/* D2: the name has its own line; when and whether it is this device under it. */}
            <span className="flex min-w-0 flex-1 flex-col py-1">
              <span className="text-sm [overflow-wrap:anywhere]">{nameOf(s)}</span>
              <span className={`text-xs ${here ? "text-primary" : "text-muted"}`}>{here ? `This device · ${ago(s.last)}` : ago(s.last)}</span>
            </span>
            {here ? (
              <span className="size-8 shrink-0" aria-hidden />
            ) : (
              <button
                type="button"
                aria-label={`Sign out ${nameOf(s)}`}
                onClick={() => void signOutOne(s)}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-ui text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            )}
          </div>
        );
      })}
      {others.length > 0 && (
        <span className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {list.length > SHOWN ? <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show Fewer" : `Show All ${list.length}`}</Button> : <span />}
          <Button variant="secondary" size="sm" onClick={() => void signOutAll()}>Sign Out All Sessions</Button>
        </span>
      )}
    </div>
  );
}
