# Server

One server owns the library: your music folder. It serves the web app at its address, so every browser opens the same
library, and the desktop and Android apps connect to it.

## Install

**Docker Compose.** Save this as `docker-compose.yml` (it is also attached to every release), set the two host paths
and your user and group ids (`id -u`, `id -g`), then start it in the same folder:

```sh
docker compose up -d
```

```yaml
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
      - ./music:/music      # your library; its .ametone/ folder lives inside
      - ./cache:/cache      # working files and the index; its own folder, never shared
    environment:
      SAVE_DIRECTORY: /music
      PUID: "1000"
      PGID: "1000"
```

**Docker.**

```sh
docker run -d --name ametone -p 8000:8000 \
  -v /path/to/music:/music -v /path/to/cache:/cache \
  -e SAVE_DIRECTORY=/music -e PUID=$(id -u) -e PGID=$(id -g) \
  sakhund/ametone:latest
```

**Python** (3.11 or newer, and ffmpeg):

```sh
git clone https://github.com/sadigaxund/Ametone.git && cd Ametone
(cd frontend && npm ci && npm run build)
pip install .                               # the server's Python packages
python backend/main.py --save-dir ~/Music   # from the checkout, so it finds the built page
```

The container never runs as root: `PUID` and `PGID` must be the owner of the music folder, not 0.

### What These Lines Do

- **`PUID`, `PGID`**: the user and group the server runs as (`id -u`, `id -g` on the host). Every file it writes is
  theirs. The container starts as root only to make that user, hand it the cache folder (and an empty music folder;
  one with music in it is never touched), and switch to it for good. Keep them the same later: if they change, the new
  user cannot read the old files (`chown -R <PUID>:<PGID>` on both folders fixes it).
- **`security_opt: no-new-privileges:true`**: nothing in the container can gain more rights later (through a setuid
  program, say). If a plugin or a crafted file ever got code running, it stays the plain user.
- **`cap_drop: [ALL]`**: takes away root's special powers inside the container (raw network, mounting and the rest).
- **`cap_add`**: gives back only what the start needs while it is still root: `CHOWN` and `FOWNER` to hand the
  folders over, `SETUID` and `SETGID` to switch to your user, `DAC_OVERRIDE` to check folders it does not own yet.
  The server itself, after the switch, has none of them.
- **`logging`**: Docker keeps a container's output in a file that otherwise grows forever. `max-size: "10m"` and
  `max-file: "3"` keep at most three files of 10 MB and drop the oldest. The server also no longer writes a line for
  every request; set `LOG_LEVEL: "DEBUG"` to get them back (see [Configuration](configuration.md)).

All of them can be left out and Ametone still runs; they limit the damage if something ever goes wrong, or (`logging`)
keep the disk from filling up.

### Two Folders

- **`/music`**, the library: your audio files and the hidden `.ametone/` folder (details, playlists, accounts, stats, a copy of
  the settings without its secrets).
- **`/cache`**, the working folder: the index database, installed plugins, the server's id, edits waiting to be written,
  and copies (hot, Compact, previews).

They are apart for a library on a big, slow disk (an HDD or a NAS share) with the cache on an SSD: the database stays
fast, small edits wait on the SSD so the music disk can sleep (`LIBRARY_WRITE_DELAY`), and favourite tracks play from
hot copies without waking it.

**Library on an SSD already?** Keep both volumes anyway, side by side on the same disk (`./music`, `./cache`): without
`/cache` the plugins and the server's id live inside the container and are lost when it is recreated (an
update), and the apps then see a new server. Ametone notices the shared disk and makes no hot copies;
`LIBRARY_WRITE_DELAY: "0"` writes edits at once, since there is no disk to let sleep.

The end of Settings shows both versions, "Client 2026.12.6 · Server 2026.12.5": the app or page you are using, and the
server. They may differ: an app keeps working with an older or newer server.

## First Start

Open `http://<server>:8000` in a browser on your home network. A fresh server shows only a setup card:

1. Find the setup code in the server's log (or the terminal running it). It is new at every start:

   ```sh
   docker logs ametone
   ```

2. Create the admin account with it. Sign-in is now on.

**Continue without accounts** (with the same code) runs the server with no sign-in instead. It then answers only on
home names (IP addresses, `localhost`, `.local`, `.lan` and the like); an admin can still be made later in
Settings › Account. To skip the card altogether, see [Set Up From Files](setup-from-files.md).

## Accounts

The admin adds people in Settings › Users:

- **Editor**: imports, edits and deletes tracks.
- **Listener**: plays, with their own playlists, Favorites, stats and share links.

The ⋮ beside a person has Rename, New Password and Remove; the pencil on the picture changes the picture. A new username keeps the password and everything
the person has, and they stay signed in; only the next sign-in uses the new name.

In Settings › Account everyone changes their own picture, username and password.

**Remove Account**, at the end of that page, asks for your password and takes everything of yours off the server:
playlists, Shared lists and their links, Favorites, plays, stats, pins and Looks. All songs stay. It cannot be undone; only
a [backup](backup-and-restore.md) made before still has it. Remove in Settings › Users does the same to somebody else's
account. The only admin makes somebody else an admin first.

Settings › Account also lists your signed-in devices, one entry each: signing in again on a device replaces its entry. A
browser counts as a new device after its site data is cleared, and in a private window.

A track you add, a playlist, a pin or a Browse picture you change shows on your other open devices within a few seconds.
A device that was asleep catches up when you open it.

Only an admin changes the server itself: Server Storage, Plugins, the Public Address and the Tag Separator in Settings are
there for admins only. A listener has no Import, Trash or Unresolved either.

The music is shared by everyone; playlists, Favorites, plays and share links are each account's own. Deleted tracks
wait 30 days in the Trash. A phone or another computer signs in with a password, or with a code from
Settings › Account › Connect a Device.

## Importing Files

On **Import**, drop audio files on the Files area or click it to choose them, or press **Choose Folder** for a whole folder
with its subfolders. One file opens in the editor; for several a window asks whether to **Add**, **Review** or
**Review Later**. **Delete After Import** removes the originals once their copies are in the library; it works in the
desktop and Android apps, not in a browser.

## Importing Several Tracks

A link to an album or a playlist lists its tracks in Import. Pick several and choose **Add** or **Review Later**: the
server imports them one after another, each with the details its source names, and each shows in the library as soon
as it is in. You can close the page or restart the server meanwhile, the import goes on. A track that is already in
the library is left alone. One that fails is tried again by itself.

While it works, a small line under the top bar fills. Press it, then **Importing 4 of 10**, for the list: the track coming in, those waiting,
and those that could not be imported with the reason and **Try Again**. **Stop** drops what still waits.

## Playing

A tap on a track in a list starts it from its beginning, also the one that is playing. Pause and go on with the
player's button, the logo or the Space key. **Shuffle** and **Repeat** go off by themselves when the player closes,
when the list ends, and after an hour without playing.

Press the tab of the page you are on to go back to its top.

Settings › Playback › **Crossfade** fades one song into the next, over 2 to 12 seconds. In the Android app also with the
screen off; in a browser only while the page is on screen, else the next song starts when this one ends.

Fall asleep to music? Settings › Playback › **Stop When Idle For** fades the music out and turns the page black after 1 to 4
hours without a touch. The first touch only wakes the page.

## Several Devices, One Player

Devices signed in to the same account share one player. The music sounds on one of them, and the others show
it: the line over the title says "Playing on" and its name.

- Play, pause, skip, seek, a song, Up Next, Shuffle, Repeat and the sleep timer act on the device that has the music,
  from any of your devices.
- To move the music, open the full player, press the speaker button, **Play On**, and pick a device. **This device**
  brings it here.
- When the device with the music is off, asleep or out of reach, Play goes on here, at the same place.
- A song that is only on your phone plays on your phone.

For music of its own on one device, at the same time, turn on Settings › Playback › **Standalone** there.

### The Same Music on Several Devices

1. Play something, open the full player and press the speaker button, **Play On**.
2. Press **Several Devices**, the last row, and tick the devices that should play.

They play the same song at the same moment, also with Bluetooth headphones or speakers. A device you tick joins after a
second or two. Every button works from any of your devices and acts on all of them. Take a tick away and that device
stops; press **Several Devices** again and only one plays on.

- Open Ametone on each device first, and press anywhere on the page once: browsers let a page sound only after that.
- Crossfade rests while several devices play.
- A song that is only on your phone plays on your phone alone.
- If one speaker seems late, pause and play once. Some speakers and TVs add a delay they do not report.

## One Device as the Remote

A phone or a browser can also control a device that has **Standalone** on, for example a TV. Both are signed in to the
same account.

1. Open the full player and press the speaker button, **Play On**.
2. Pick the device. Music that is playing moves there. If yours is paused and the device is playing, it keeps its song.
3. Now every track you press and every control goes to that device. The player says "Controlling" and its name.

Press **Disconnect**, or the × beside the name, to stop: that device plays on, and yours has its own song back, paused.
Closing the player closes it on both. The connection also ends when the player closes on the device, after an hour
without music, and when the device is off or out of reach for about 20 seconds. Then it comes back with the device by
itself, unless you played something else meanwhile.

An Android device in the background can be picked while it plays and up to 30 minutes after a pause. Later it is not in
the list: open the app on it first.

Tracks that are only on your phone are greyed meanwhile, because the other device cannot reach them.

## Look

On a slow device turn on **Minimal**, at the top of Settings › Display. It turns off the background, the rain,
blur, the light around the small player and animations. Your choices are greyed and come back when you turn it off.

**Find a setting**, beside the page's name in Settings, finds one by its name or by what you would call it, such as
"space" or "wallpaper".

Settings › Display holds how the app looks on this device: the background (or your own picture), the colour, the rain,
and **Surfaces**, how the bars, menus, cards, player and buttons look. **Solid** is plain. **Frosted**, the default, blurs what is behind.
**Tinted** is glass in the **Colour** chosen above it, its buttons, the search field and the row under the pointer too, and the page behind takes a little of it.
**Clear** is glass that bends what is behind towards its edges, without an outline (in the Android and desktop apps, Chrome and Edge; it needs a fast phone, and is not there on a TV; menus and windows show the page behind them too, and **Glass Darkness** makes them calmer). Rain is off until you turn it on; then **Rain Angle** sets which way it falls, and with Steady rain there are **Ripples** too. The glass is always dark enough to read; **Glass Darkness** makes it darker. **Island Light** is the light around the small player at the bottom: off, still,
breathing, or brighter on the beats of the song. **Reaction** sets how strongly the background and this light move with the music.

With your own picture, two switches keep text easy to read. **Adaptive Text** (on at first) makes text and icons dark or light, whichever suits
the part of the picture behind them. **Soften Behind Text** gently softens the picture behind text and buttons and keeps empty areas sharp; turn it
on for a busy picture. **Dim** darkens the whole picture, **Blur** softens it, and **Adjust** picks the part you see.

## Keyboard

Outside text fields: **Space** plays or pauses (in Import, the preview of the open track), the **arrow keys** move
5 seconds back or ahead, **Shift** with the arrows goes to the previous or next track, and **Ctrl+S** (**Cmd+S** on a
Mac) saves in Import.

Press **Tab** to move with the keyboard instead: a white outline shows what is selected, the arrows move it, **Enter**
presses it and, held on a track, opens its menu. On a slider, Enter takes hold of it and lets go. **Esc** or a mouse
click gives the arrows back to the song.

## Unresolved

**Unresolved** holds tracks you set aside: with **Review Later** at an import, or with **Move to Unresolved** in a
track's menu. They play from there, but are not in the rest of the library. **Review** opens one in the editor,
**Resolve** puts it into the library as it is, and **Resolve All** does that with all of them. Until then
it has no Favorite, Share or Add To, and guests of a Shared list do not see it.

A file without a title is called by its file name, whole. A title or artist the file has is never changed.

## Changing the Music Folder Yourself

You can move, rename, edit or delete the music files with other programs while Ametone runs:

- A **moved or renamed** file stays the same track, with its playlists, Favorites and plays.
- **Details changed by another program** (Picard, Kid3 and the like) show up in Ametone by themselves.
- A **deleted** file leaves its track in place with a warning icon, so nothing is lost if the file comes back. Its menu
  has Look Again and Remove. The filter and Stats list all of them.
- **New files** come in with Look for New Files (Settings › Server Storage).

Edits made from another computer over a network share are noticed when a track is played, when the server starts, or
with Look for New Files.

When the whole folder cannot be read, for example a drive that is not connected, Ametone says so and changes nothing
until it is back. To start over on purpose with an empty folder at the same place, also empty the cache folder.

## Links and Search

The server imports audio files on its own. Links and search come from source plugins: see [Plugins](plugins.md).
The Internet Archive's openly licensed music comes with it.

## Pictures

Covers, playlists, Browse groups, Shared lists and your photo can have a picture of your choice. **Adjust** (in the pencil's
menu, or the small button on the picture's corner) chooses which part shows: drag it, and pinch, scroll or use the slider to
zoom. The whole picture is kept, so you can adjust it again later.

## Search Details and History

Search Details looks up a song's cover, album, year, genres, composer and more in three open databases: MusicBrainz,
Cover Art Archive and Wikidata. No account or key is needed; the server needs internet for it.

- **One song**: Search on the Metadata card while you import or edit, or Search Details in a song's menu. Pick what you
  want with +, or change Fill Empty to Fill and Add or Replace to take more at once. Nothing changes before Save. You can close the window while it
  searches: the bar at the top opens the list with it. Cancel drops the search.
- **From your own library**: From Library, beside Custom Tags, copies details from another of your tracks. Choose the track,
  then pick in the same way. Cover, Title and Subtitle are only taken when you press their +.
- **Many songs**: pick them in the library, then Actions › Search Details. The search goes on with the app closed. Good
  matches are ticked, doubtful ones wait under Check, and all of it waits until you press Save or Discard, which take the ticked songs and leave
  the others in the list. A song you have open in Import is marked In Import; press it to go on there.
- **What is sent**: the title, subtitle and artist of the songs you search for, or the words you type, and the name,
  version and project page of Ametone, the same from every server. Nothing is asked unless you search.

The clock beside Search is the track's History: its last 10 saves, with an arrow to bring an old value back.

## HTTPS

Ametone serves plain HTTP; put HTTPS in front of it with a Cloudflare Tunnel, Tailscale or your own domain and Caddy.
Browsers then get offline copies, lock-screen controls and the home-screen install. Steps: [HTTPS](https.md).

## Next

- [Configuration](configuration.md) for cache sizes and every other setting.
- [Backup and Restore](backup-and-restore.md): back up the music folder, `.ametone/` included.
