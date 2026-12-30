import type { ReactNode } from "react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Button, FormField, Input, SettingsRow, SettingsSection } from "my-you-eye";
import { changePassword, roleOf, serverLink, setServerLink, setupAuth } from "@/api";
import { ROLE_NAME, roleDoes } from "@/app/roles";
import { signOutHere } from "@/app/AccountAvatar";
import { PictureButton } from "./PictureButton";
import { useConfig, useFeature } from "@/app/configStore";
import { desktop } from "@/app/desktop";
import { isAppShell } from "@/app/SignIn";
import { toastError, toastInfo } from "@/app/toast";
import { serverSaid } from "@/app/toastFail";
import { Desc } from "./Desc";
import { OwnName } from "./OwnName";
import { PairRow } from "./PairRow";
import { PasswordDialog } from "./PasswordDialog";
import { RemoveMe } from "./RemoveMe";
import { UsersSection } from "./UsersSection";
import { InfoLabel, InfoTip } from "./InfoLabel";
import { DeviceNameRow } from "./DeviceNameRow";
import { SignedInDevices } from "./SignedInDevices";

/** Name, password and confirmation; `onSubmit` gets the first two. A repeat that differs shows on the button, so the form
 *  keeps its height. */
function NewAccountForm({ heading, submitLabel, onSubmit }: { heading?: ReactNode; submitLabel: string; onSubmit: (name: string, pw: string, code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const mismatch = pw2 !== "" && pw !== pw2;
  return (
    <form
      className="grid max-w-md gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (mismatch) return;
        setBusy(true);
        void onSubmit(name.trim(), pw, code.trim()).finally(() => setBusy(false));
      }}
    >
      {heading && <span className="text-sm font-medium">{heading}</span>}
      {/* The one-time code the server prints in its log at the start (auth.py); the desktop app's own server needs none. */}
      {!desktop && (
        <FormField label="Setup Code">
          <Input autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="From the server's log" value={code} onChange={(e) => setCode(e.target.value)} required />
        </FormField>
      )}
      <FormField label="Username"><Input autoComplete="username" autoCapitalize="none" placeholder="Letters, digits, . _ -" pattern="[A-Za-z0-9._\-]+" value={name} onChange={(e) => setName(e.target.value)} required /></FormField>
      <FormField label="Password"><Input type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} required /></FormField>
      <FormField label="Repeat Password">
        <Input type="password" autoComplete="new-password" aria-invalid={mismatch || undefined} value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      </FormField>
      <Button type="submit" variant="primary" loading={busy} disabled={mismatch} className="sm:justify-self-start">{mismatch ? "Passwords Differ" : submitLabel}</Button>
    </form>
  );
}

/** The address of the server this account is on. */
const serverHost = () => { try { return new URL(serverLink().base || location.href).host; } catch { return location.host; } };

/** Settings › Account: set up sign-in while it is off; then who is signed in, the username, password and devices, Users for
 *  admins, and at the end Remove Account and Sign Out. */
export function AccountSection() {
  const qc = useQueryClient();
  const auth = useConfig((s) => s.config?.auth);
  const load = useConfig((s) => s.load);
  const own = useFeature("own-account");
  const [ask, setAsk] = useState<"password" | "remove" | null>(null);
  if (!auth) return null;

  if (!auth.enabled)
    return (
      <SettingsSection align="center" controlSize="auto" title="Sign-In" description="Sign-in is off, so anyone who can reach this server can use it.">
        <NewAccountForm
          // The (i) on the form's own heading, where it is seen (SettingsSection's title takes text only).
          heading={
            <InfoLabel info={"The first account turns sign-in on: from then on every device signs in. It is an admin, who changes the server and adds people and plugins.\nThe setup code is in the server's log, new at each start (docker logs, or the terminal running it)."}>
              Create the Admin Account
            </InfoLabel>
          }
          submitLabel="Turn On Sign-In"
          onSubmit={async (name, pw, code) => {
            try {
              const s = await setupAuth(name, pw, isAppShell(), code);
              if (isAppShell()) setServerLink({ token: s.token, mediaKey: s.media_key });
              toastInfo("Sign-in is on", "You are signed in as the admin.");
              await load();
            } catch (e) {
              // toast-passthrough: the server says what to fix in a name, password or code
              toastError(serverSaid(e, "Could not turn sign-in on"));
            }
          }}
        />
      </SettingsSection>
    );

  const me = auth.user;
  if (!me) return null;
  const savePassword = async (next: string, current: string) => {
    try {
      const s = await changePassword(current, next, isAppShell());
      if (isAppShell()) setServerLink({ token: s.token, mediaKey: s.media_key });
      toastInfo("Password changed", "Your other devices are signed out.");
      await qc.invalidateQueries({ queryKey: ["auth-sessions"] });
      return true;
    } catch (e) {
      // toast-passthrough: the server says what to fix in a password
      toastError(serverSaid(e, "Could not change the password"));
      return false;
    }
  };
  return (
    <>
      <SettingsSection align="center" controlSize="auto" title="Account">
        {/* Who you are, only to read; the picture's pencil changes the picture (SET-41). */}
        <div className="flex min-w-0 items-center gap-4 pb-4 pt-2">
          <PictureButton />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-lg font-semibold leading-tight">{me.name}</span>
              <InfoTip info={roleDoes(roleOf(me.role))}><Badge variant="neutral" tone="soft">{ROLE_NAME[roleOf(me.role)]}</Badge></InfoTip>
            </span>
            <span className="truncate text-sm text-muted">{serverHost()}</span>
          </span>
        </div>
        {own && <OwnName key={me.name} name={me.name} />}
        <SettingsRow label="Password" controlWidth="auto" description={<Desc>Changing it signs out your other devices.</Desc>}>
          <Button variant="secondary" size="sm" onClick={() => setAsk("password")}>Change</Button>
        </SettingsRow>
        <DeviceNameRow />
        <PairRow />
        <SignedInDevices />
      </SettingsSection>
      {me.role === "admin" && <div className="mt-6"><UsersSection meId={me.id} /></div>}
      <div data-account-end className="mt-6 grid grid-cols-2 gap-2 border-t border-border-subtle pt-4 sm:flex sm:justify-end">
        {own ? <Button variant="ghost-danger" onClick={() => setAsk("remove")}>Remove Account</Button> : <span />}
        <Button variant="secondary" onClick={() => void signOutHere()}>Sign Out</Button>
      </div>
      {ask === "password" && <PasswordDialog own onClose={() => setAsk(null)} save={savePassword} />}
      {ask === "remove" && <RemoveMe admin={roleOf(me.role) === "admin"} onClose={() => setAsk(null)} />}
    </>
  );
}
