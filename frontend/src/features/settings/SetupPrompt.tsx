import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useConfig } from "@/app/configStore";
import { desktop } from "@/app/desktop";
import { ConnectDialog } from "@/features/connect/ConnectDialog";
import { askWhere, signInAgain, useConnectServer } from "@/features/connect/store";

// Desktop app without a library (no folder, no server): Where Is Your Music? on the very first start, then a reminder in
// the capsule (app/going/asks.tsx) until a library is set. Both can be skipped.
const ASKED = "ametone.setupAsked";
const HIDDEN = "ametone.setupBannerHidden";

const store = {
  get: (s: Storage, k: string) => { try { return s.getItem(k) === "1"; } catch { return false; } },
  set: (s: Storage, k: string) => { try { s.setItem(k, "1"); } catch { /* blocked: asks again */ } },
};

const useNeedsSetup = () => useConfig((s) => desktop !== undefined && s.status === "ready" && s.config?.library?.mode === "none");
/** The server in use wants a sign-in and this computer has none (any more). */
const useSignedOutThere = () => useConfig((s) =>
  desktop !== undefined && s.config?.library?.mode === "remote" && s.config.library.online && !!s.config.owner_auth?.enabled && !s.config.owner_auth.user);

/** Mounted once: opens the connect dialog when the app needs it. */
export function SetupDialog() {
  const needs = useNeedsSetup(), out = useSignedOutThere();
  const open = useConnectServer((s) => s.open);
  const was = useRef(open);
  useEffect(() => {
    if (needs && !store.get(localStorage, ASKED)) askWhere();
  }, [needs]);
  useEffect(() => {
    if (out) signInAgain(); // the password changed, or this computer was removed there
  }, [out]);
  useEffect(() => {
    if (was.current && !open) store.set(localStorage, ASKED);
    was.current = open;
  }, [open]);
  return <ConnectDialog />;
}

const useHidden = create<{ hidden: boolean }>(() => ({ hidden: store.get(localStorage, HIDDEN) }));

/** The reminder in the capsule: no library yet, the dialog closed, and not hidden for good. */
export function useSetupAsked() {
  const needs = useNeedsSetup(), asking = useConnectServer((s) => s.open), hidden = useHidden((s) => s.hidden);
  return needs && !hidden && !asking;
}
/** Hidden for good: Settings › Library is always there (it survives updates, like every choice here). */
export function hideSetup() {
  store.set(localStorage, HIDDEN);
  useHidden.setState({ hidden: true });
}
