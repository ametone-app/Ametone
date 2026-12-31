# Your Own Server

One server owns the library: your music folder. Every browser opens it at its address, and the phone and computer apps
connect to it.

## Install

The short way is [On My Server](install.md#on-my-server). This file is the same with everything a server that is always
on should have. It is also attached to every release.

1. **Save this as docker-compose.yml.** Set the two host folders, and your user and group (`id -u`, `id -g`).

   ```yaml docker-compose.yml
   services:
     ametone:
       image: sakhund/ametone:latest
       container_name: ametone
       restart: unless-stopped
       security_opt:
         - no-new-privileges:true
       cap_drop: [ALL]
       cap_add: [CHOWN, SETUID, SETGID, DAC_OVERRIDE, FOWNER]
       logging:              # the container's log keeps at most 3 files of 10 MB
         driver: json-file
         options: {max-size: "10m", max-file: "3"}
       ports:
         - "8000:8000"
       volumes:
         - ./music:/music      # your library, .ametone/ included
         - ./cache:/cache      # working files; its own folder, never shared
       environment:
         SAVE_DIRECTORY: /music
         PUID: "1000"
         PGID: "1000"
   ```

2. **Start it in the same folder.**

   ```sh
   docker compose up -d
   ```

## First Start

A fresh server shows only a setup card.

1. **Open it.** Go to `http://<server>:8000` in a browser on your home network.
2. **Find the setup code.** It is in the server's log, and new at every start:

   ```sh
   docker logs ametone
   ```

3. **Create the admin account.** Sign-in is now on.

**Continue without accounts**, with the same code, runs the server with no sign-in instead. It then answers only on home
names (IP addresses, `localhost`, `.local`, `.lan` and the like). An admin can still be made later in Settings › Account.

To skip the card altogether, see [Set Up From Files](setup-from-files.md).

## Accounts

The admin adds people in Settings › Users:

- **Editor:** imports, edits and deletes tracks.
- **Listener:** plays, with their own playlists, Favorites, stats and share links. No Import, Trash or Unresolved.

The music is shared by everyone. Playlists, Favorites, plays and share links are each account's own.

Only an admin changes the server itself: Server Storage, Plugins, the Public Address and the Tag Separator.

The ⋮ beside a person has Rename, New Password and Remove. A new username keeps the password and everything the person has,
and they stay signed in; only the next sign-in uses the new name.

### Your Own Account

In Settings › Account everyone changes their own picture, username and password.

- **Connect a Device:** shows a code. A phone or another computer signs in with it, or with your password.
- **Signed-In Devices:** one entry each. Signing in again on a device replaces its entry. A browser counts as a new device
  after its site data is cleared, and in a private window.
- **Remove Account:** asks for your password and takes everything of yours off the server: playlists, Shared lists and
  their links, Favorites, plays, stats, pins and Looks. All songs stay. It cannot be undone; only a
  [backup](backup-and-restore.md) made before still has it.

Remove in Settings › Users does the same to somebody else's account. The only admin makes somebody else an admin first.

## Update

```sh
docker compose pull && docker compose up -d
```

The end of Settings shows both versions, "Client 2026.12.6 · Server 2026.12.5": the app or page you are using, and the
server. They may differ: an app keeps working with an older or newer server.

## Two Folders

- **`/music`:** the library: your audio files and the hidden `.ametone/` folder with details, playlists, accounts, stats
  and a copy of the settings without its secrets.
- **`/cache`:** the working folder: the index, installed plugins, the server's id, edits waiting to be written, and copies.

They are apart for a library on a big, slow disk with the cache on an SSD. The index stays fast, small edits wait on the
SSD so the music disk can sleep (`LIBRARY_WRITE_DELAY`), and favourite tracks play without waking it.

**Library on an SSD already?** Keep both volumes anyway, side by side on the same disk. Without `/cache` the plugins and
the server's id are lost at an update, and the apps then see a new server. Ametone notices the shared disk and makes no hot
copies. `LIBRARY_WRITE_DELAY: "0"` writes edits at once, since there is no disk to let sleep.

## What the Lines Do

- **`PUID`, `PGID`:** the user and group the server runs as, the owner of the music folder and not 0. Every file it writes
  is theirs. The container starts as root only to make that user, hand it the cache folder (and an empty music folder; one
  with music in it is never touched) and switch to it for good. Keep them the same later. If they change, `chown -R
  <PUID>:<PGID>` on both folders fixes it.
- **`no-new-privileges`:** nothing in the container can gain more rights later. If a plugin or a crafted file ever got code
  running, it stays the plain user.
- **`cap_drop: [ALL]`:** takes away root's special powers inside the container.
- **`cap_add`:** gives back only what the start needs while it is still root: `CHOWN` and `FOWNER` to hand the folders over,
  `SETUID` and `SETGID` to switch to your user, `DAC_OVERRIDE` to check folders it does not own yet. The server itself has
  none of them.
- **`logging`:** Docker keeps a container's output in a file that otherwise grows forever.

All but the user and group can be left out and Ametone still runs. They limit the damage if something ever goes wrong, and
keep the disk from filling up.

## Without Compose

With Docker alone:

```sh
docker run -d --name ametone -p 8000:8000 \
  -v /path/to/music:/music -v /path/to/cache:/cache \
  -e SAVE_DIRECTORY=/music -e PUID=$(id -u) -e PGID=$(id -g) \
  sakhund/ametone:latest
```

With Python 3.11 or newer, and ffmpeg:

```sh
git clone https://github.com/sadigaxund/Ametone.git && cd Ametone
(cd frontend && npm ci && npm run build)
pip install .                               # the server's Python packages
python backend/main.py --save-dir ~/Music   # from the checkout, so it finds the built page
```

## Next

- **[From Outside Your Home](https.md):** the server on the internet, safely.
- **[All Settings](configuration.md):** cache sizes and everything else.
- **[Backups](backup-and-restore.md):** back up the music folder, `.ametone/` included.
