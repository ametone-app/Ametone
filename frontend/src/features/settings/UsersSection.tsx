import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input, SettingsSection } from "my-you-eye";
import { addUser, editUser, listUsers, removeUser, roleOf, type AuthUser, type Role } from "@/api";
import { ROLE_NAME, roleDoes } from "@/app/roles";
import { OptionSelect } from "@/features/download/effects/OptionSelect";
import { useConfig, useFeature } from "@/app/configStore";
import { confirm } from "@/app/confirm";
import { toastError, toastInfo } from "@/app/toast";
import { serverSaid } from "@/app/toastFail";
import { Desc } from "./Desc";
import { PasswordDialog } from "./PasswordDialog";
import { PersonMenu } from "./PersonMenu";
import { PersonAvatar, PersonPicture } from "./PictureButton";
import { UsernameField } from "./UsernameField";

const ROLES = (["listener", "editor", "admin"] as const).map((r) => ({ value: r, label: ROLE_NAME[r], hint: roleDoes(r) }));
const KEY = ["auth-users"] as const;

/** Settings › Users (admins): everyone with an account, their role, a new password for them, removing; adding one. */
/** Adding: username, password, role, Add, from edge to edge like the people above (the role starts on Listener, on a
 *  server without a library on Editor). A phone: two and two. */
const ADD_GRID = "grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem_4.5rem]";

export function UsersSection({ meId }: { meId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: KEY, queryFn: listUsers });
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  // Without a library there is nothing to listen to and Import is all there is, which a Listener may not use (ROL-06).
  const noLibrary = useConfig((s) => !!s.config?.browser_download_mode || !!s.config?.processing);
  const offered = noLibrary ? ROLES.filter((r) => r.value !== "listener") : ROLES;
  const first: Role = noLibrary ? "editor" : "listener";
  const [role, setRole] = useState<Role>(first);
  const canRename = useFeature("rename-user"), canPicture = useFeature("user-picture");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [locking, setLocking] = useState<AuthUser | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      // toast-passthrough: `done` is a fixed sentence given by the caller
      if (done) toastInfo(done);
      await refresh();
      return true;
    } catch (e) {
      // toast-passthrough: the server says what is wrong with the name, password or role
      toastError(serverSaid(e, "That did not work"));
      return false;
    }
  };

  return (
    <SettingsSection align="center" controlSize="auto" title="Users" description="People who can sign in to this server">
      {(data?.users ?? []).map((u) => {
        const you = u.id === meId;
        const remove = () => void confirm({ title: `Remove ${u.name}?`, description: "Their playlists and stats go. All songs stay.", confirmLabel: "Remove", destructive: true }).then(async (ok) => { if (ok) await run(async () => { if ((await removeUser(u.id)).done === false) toastInfo("Account removed", "Some of its data takes a little longer."); }); });
        const setRole = (r: string) => void run(() => editUser(u.id, { role: r as Role }));
        // Each person's picture before the name, as in the header; no role line under it, the role
        // menu says what each role does.
        const who = (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {canPicture
              ? <PersonPicture u={u} you={you} onPicture={(picture) => qc.setQueryData<{ users: AuthUser[] }>(KEY, (d) => d && { ...d, users: d.users.map((x) => (x.id === u.id ? { ...x, picture } : x)) })} />
              : <PersonAvatar u={u} />}
            {renaming === u.id ? (
              <UsernameField name={u.name} onDone={() => setRenaming(null)} save={async (name) => {
                const now = await editUser(u.id, { name });
                qc.setQueryData<{ users: AuthUser[] }>(KEY, (d) => d && { ...d, users: d.users.map((x) => (x.id === u.id ? now : x)) });
              }} />
            ) : (
              <span className="min-w-0 break-words">{you ? `${u.name} (You)` : u.name}</span>
            )}
          </span>
        );
        // One line per person, the rest behind ⋮, like the plugins (on every width).
        return (
          <div key={u.id} className="flex min-w-0 items-center gap-2 py-3 text-sm font-medium">
            {who}
            <OptionSelect className="w-30 shrink-0" label={`Role of ${u.name}`} options={roleOf(u.role) === "listener" ? ROLES : offered} value={roleOf(u.role)} disabled={you} onChange={setRole} />
            <PersonMenu
              u={u} you={you} onRename={canRename ? () => setRenaming(u.id) : undefined} onPassword={() => setLocking(u)} onRemove={remove}
            />
          </div>
        );
      })}
      {locking && <PasswordDialog name={locking.name} onClose={() => setLocking(null)} save={(password) => run(() => editUser(locking.id, { password }), "Password changed, they are signed out everywhere")} />}
      <div className="flex min-w-0 flex-col gap-2 py-3">
        <span className="text-sm font-medium">Add User</span>
        <span className="text-muted"><Desc>They can change the password later</Desc></span>
        <span className={ADD_GRID}>
          <Input size="sm" className="w-full" aria-label="Username" placeholder="Username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} />
          <Input size="sm" type="password" className="w-full" aria-label="Password" placeholder="Password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <OptionSelect className="w-full" label="Role" options={offered} value={role} onChange={(r) => setRole(r as Role)} />
          <Button
            variant="primary" size="sm" className="w-full" disabled={!name.trim() || pw.length < 8}
            onClick={() => void run(async () => { await addUser(name.trim(), pw, role); setName(""); setPw(""); setRole(first); }, "Account added")}
          >
            Add
          </Button>
        </span>
      </div>
    </SettingsSection>
  );
}
