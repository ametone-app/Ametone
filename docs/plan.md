# Plan

What is agreed and not built yet. Build from the top, tick an item in the commit that builds it, and drop it at the next release (the changelog and git keep what was done). Agreed behaviour goes into `docs/spec/` as it is built.

## Open

- [x] **Keep newer pictures during recovery.** Apply the same freshness check to staged pictures and text in `writeback.configure` (SRV-38). Log a conflict and keep the newer destination. Test older, newer and missing files, including a restart between replacement and journal cleanup. [Review notes](review/README.md#recovery)
- [x] **Keep failed file updates until they succeed.** In `writeback.flush` and `store.sync_pending_file`, retry temporary errors and unsuccessful tag writes with a delay. Only acknowledge the job revision that finished. Preserve the handling of missing and trashed tracks. Test restart, a second edit during a flush and recovery after a failure. [Review notes](review/README.md#recovery)
- [x] **A partial save tells the truth.** When audio was written but its sidecar or index failed, keep the audio, record what still needs repair and offer Retry in the capsule. Report success only when the track is available. Cover new saves, replacements and remote uploads, including retries without duplicates (`store.record_saved_track`, IMP-45, IMP-53, IMP-63, NTC-02). [Review notes](review/README.md#recovery)
- [x] **Study starts offline on the first try.** Cache required workers with the built page across updates (`sw.js`). Fall back to clock-based ticks when the timer worker fails to start or load (`study/session.ts`, STY-04). Test a first session after an offline reload, an upgrade, a hidden tab and a round boundary. Check the other workers separately. [Review notes](review/README.md#offline-study)
- [x] **Every route has an explicit access decision.** Run the route inventory guard for every route change. Require explicit classification before granting Listener access, with unclassified actions admin-only (ROL-02, ROL-05). Preserve public pages, setup, media and sharing exceptions. Check the packaged desktop's isolated window and IPC origin checks too. [Review notes](review/README.md#access)
- [x] **Every press answers within 0.1 s, also with a large library.** Measured with 1500 tracks on a computer: opening the groups 1.5 s, another group 0.9 s, selecting on or off 1.1-1.3 s; four times that on a slow phone. The network has no part in it. [Review notes](review/README.md#speed)
  - `:root:has([data-idle-cover="black"]) body *` in `styles/app.css` makes every change restyle the whole page (without it: 0.56 s in place of 1.5 s): an attribute on the page's root instead, and no other rule of that kind.
  - Selecting draws only the rows that change anew, in every list; rows out of sight are left out of the browser's work.
  - Then the main presses of every screen are timed (Import, Study, Stats, Settings, menus, dialogs), and what takes longer is fixed.
  - A guard with a large made-up library times them, each several times, the middle value counts.
  - Measure cold startup separately from presses. Check search, returning to lists and retained pages. If mounting still dominates, test rendering a window of rows with the existing page scroller. Keep scroll restoration, keyboard and TV navigation, accessible positions, selection and dragging.
- [x] **Reorder long playlists without repeated scans.** Use a Set for membership in `TrackList.tsx`, keeping the ordered IDs and missing tracks in their relative order. Check bulk Add to Shared in `select/SelectionBar.tsx` too. Compare timings with large lists and test rollback. [Review notes](review/README.md#speed)
- [x] **Measure the startup bundle.** Profile coverage and startup before splitting rarely used editors. Keep only measured improvements, with playback mounted, first use offline and upgrades tested for every new chunk. [Review notes](review/README.md#speed)
- [x] **A press on a track or a player button shows at once, everywhere.** With the player on another device the page waits for the server first (0.5 s with a server 150 ms away; `takeOver` in `handover.ts`). The row and the island change at once and the sound follows. Pressed on two devices at the same moment, one wins and the other shows its track, as today.
- [x] **What opens or closes in place cannot be pressed twice by mistake**, a rule for all of it (the groups in Browse, the Filter panel, Up Next, the capsule, selecting): the button changes at once, and presses made before it is open are dropped.
- [x] **New Year in Browse.** The last tile of Years is New Year, like New Genre, New Artist and New Album, so every standard group has it (`canAdd` in `browse/BrowseGrid.tsx` leaves Years out). LIB-74 says "not for Years": it changes in the same commit, and so does Remove from Browse where it leaves Years out.
  - Its name is a year: the dialog takes only what the Year field takes.
- [x] **Favorite beside Add in a track's menu on a phone.** The four big buttons are Add, Favorite, Next, Queue, so Next and Queue are nearest the thumb; the same in the selection's Actions (`trackSheet.tsx`, `select/SelectionBar.tsx`).
- [x] **Favorite and More have separate 44 px touch targets.** Keep the icons their current size. Check the shared row and every variant, including Review, long titles and durations. Test actual hit points and adjacent actions at all interface sizes (VIS-16, VIS-33). [Review notes](review/README.md#interaction)
- [x] **The bars of the playing device in Play On move**, like the ones on the playing track's picture (`Bars` in `DevicesMenu.tsx`); still with Performance Mode or reduced motion.
- [x] **One search list for details.** A search from one track's menu joins the list of several (LIB-75), and goes on when its window is closed.
  - The capsule's line opens the list, also with one track ("0 of 1"). Cancel in a track's window drops that search; the ×, Back and a press outside keep it.
  - Import's search is in the same list, marked "In Import": a press opens it there, the list's Save leaves it out, and what it found goes into the editor. It leaves the list with the editor's Save or Cancel, or when another track is opened. A library track that is open in the editor is in the list once, as In Import.
- [x] **Save and Discard act on the ticked tracks only**; the others stay in the list. Today Discard drops the whole list, and Save the tracks not ticked. [Review notes](review/README.md#interaction)
- [x] **A message for the queue:** "Added to queue", "Plays next", one for several tracks with their number.
- [x] **Make clearing the queue clear.** When the queue has songs, use “Stop and Clear Queue” for the close tooltip and accessible name. Keep Minimize and the phone swipe as agreed (PLY-16, PLY-17). Offer Undo in the capsule only if the right queue and device can be restored without overwriting newer playback. Check shared, local and disconnected playback. [Review notes](review/README.md#interaction)
  - No Undo: closing goes to every device of the account and keeps no copy, so bringing a queue back could take playback over from another device.
- [x] **Text in fields sits half a pixel high** (capitals: 11 px above, 12 below in the library's search field, at 100 to 200 %). Every field, by the library's `--field-text-lift`; the guard's limit (0.7 px, VIS-31) gets stricter with it.
  - Measured at every size: browsers set a field's text on whole pixels, 0.39 px above the middle now and 0.61 px below with any other lift. The lift stays, the guard's limit is 0.5 px.
- [x] **The background stands still when a phone browser's address bar hides** (web page only, the app has no such bar): every background, your own image and the drawn ones, is sized for the tallest window, not the visible one (`ImageLayer.tsx`, `useBackdropLoop.ts`). Tested with a played address bar; still to look at in a real phone's browser.
- [x] **A press on the magnifier clears a search field**: with text in it the icon on its left is an ×, for every search field with a magnifier (Import with a link or words, This Phone, the library, Add Tracks, Settings); the field keeps the focus, results stay until the next search.
- [x] **Music Only in Import's search, the same for every source** (IMP-95), in This Phone too.
  - A switch at the right end of the Search title's row, in place of the tick on the results' line; no row of its own. Always there: a source with only one of the two shows it greyed out.
  - A plugin that can search for songs only offers both (`music_only` in the plugin interface); each source plugin is looked through for it.
- [x] **Find a setting.** A search field on the right of the Settings heading on phone and computer, keeping the computer index and stacked phone sections (SET-01). Search locally by label and synonyms such as “space” for Storage. Show only controls available in this setup and role. Pick a result to scroll to and focus the original control without changing it. Check empty results, clearing, touch, keys, Back, reduced motion and role changes (ROL-03, VIS-40). [Approved mockups](review/README.md#settings-search)
- [x] **Backup readiness in Server Storage.** Show admins pending writes, failed file updates and the last successful flush. Distinguish waiting, failed and never flushed. Explain live copies and clean shutdown in the backup guide. Keep disk batching and avoid exposing paths or secrets (SRV-06, SET-18). [Review notes](review/README.md#recovery)
- [x] **Clarify the choices on Import and Stats.** For file picking, try “One file opens in the editor. For several, choose Add, Review or Review Later.” Match the actual choices in each setup. Use “More Stories” for the next set of stories. Check narrow layouts and large text (IMP-06, STA-10).
- [x] **Clear on phones.** Settings › Display › Surfaces offers Clear on touch screens with Chromium, as a normal choice; not on a TV or a device with little memory (VIS-34).
- [x] **Clear for the drawer, menus and the search field.** The same glass as the panes, also in windows, and one line on the outer edge lit from a corner, for Clear and for Tinted on computers (VIS-34, VIS-36).
- [x] **Fast by default: shared parts.** Every list that can grow long is drawn with `RowWindow` or `useRowWindow`; "show now, save behind" has one shared way. Find the places that do it by hand and move them over (VIS-25, VIS-51).
- [x] **Fast by default: the code checker.** `npm run lint` refuses, with the line and the part to use instead: a track list drawn whole, a component that listens to a whole store, a style rule that looks at the whole page from its root, and motion of anything but place and opacity (VIS-50, VIS-51).
- [x] **Fast by default: Keep It Fast in `AGENTS.md`.** A few lines: which shared part to use for what.
- [x] **Fast by default: the safety net.** `press-speed-check.mjs` also fails when a press is clearly slower than the kept times; a new screen or action adds its press in the same commit; before a release it runs, and the presses are timed on a real phone.
- [x] **Clear and Tinted: the edge.** Every surface is one piece, bent towards its edge by the same amount, without a line (VIS-34 to VIS-36). The buttons lose their light upper edge.
- [x] **The players without their ⋮.** Go to Album is in the track's ⋮ in the lists (PLY-60).
- [x] **The island keeps its glass while it is swiped away** and fades gradually with the finger (PLY-16).
- [x] **Study's lengths are easier to find:** the pencil stands beside the time (STY-01).

**Desktop and Android compatibility.** Each finding is confirmed in the code or by reproducing it before it is changed, fixed for its kind, and gets a guard.

- [x] **The server starts on every supported Python.** `app.py` names `Optional` without importing it. Check 3.11 and 3.13, the AppImage, the Flatpak and the Docker image; a guard for the start.
- [x] **Android: a music file survives an interrupted write.** `AmetoneLibraryPlugin.java` writes tags into a temporary file, empties the original and deletes the temporary file even after a failure. Recoverable writes: interruption, no space, permission taken away, SD card removed; also the other places that copy files.
- [x] **Desktop: a port taken by another program does not lose what the app keeps** (`desktop/main.js`, DSK-05): offline music and settings of the page are there again.
- [x] **Desktop: the small window** has its size, theme, seeking and scrolling title from the start (`features/mini/`); guard `desktop-tray-check.mjs`.
- [x] **Older Android WebViews:** no crash without `checkVisibility`; the other newer browser functions the page uses are checked the same way.
- [x] **Android: the page's process ended by the system** (memory) comes back with its state, and playback, Study and the notification agree with it again.
- [x] **Android TV:** launcher entry, banner, optional touch screen; remote control, start, Back, typing, media keys, devices without a file picker. Phones stay as they are.
- [x] **Android: text size, TV and low memory reach the page on older WebViews too;** Clear only where it is fast.
- [x] **Android: deleting reports what was really deleted:** partial failures, a cancelled question, missing files, several storages.
- [x] **Both shells reviewed for the rest:** headphones, calls and other players, screen off, the service and its notification, sleep and network changes, removable storage, little memory, Wayland, X11, tray, display scaling, the cost of Clear.

**Security.** Changes to how signing in works need the owner's OK first; missing protections found on the way are listed here for review.

- [x] **A security specification,** `docs/spec/security.md` (SEC-01 on), in the index and in `AGENTS.md`: only what the code does today, with references to the SRV, ROL, SHR, PHN and DSK rules.
- [x] **Dependency checks in CI,** here and in the Android repository: npm, Python, Gradle, Actions, Docker; weekly, by hand and when a dependency file changes; readable summaries; nothing merged, released or installed by itself.
- [x] **Security review** of password hashing, where the apps keep their sign-in, extra headers, signing out without the server, keys in addresses and logs, CORS and proxies: a report with recommendations, no change of behaviour.

**Settings, agreed.**

- [x] The section list in Settings on a card, its top level with the first card and staying at that height.

**Position slider, agreed.**

- [x] The slider never falls to 0 while a track loads that goes on somewhere else in it (`loadTrack` in `engine.ts` sets position and length to 0; seen on a switch between devices): it keeps the known position and length until the sound reports its own.
- [x] One rule in the slider for every other cause: a larger jump that is not the listener's own drag glides there shortly, a small correction does not show, a new track starts at its beginning. None in Performance Mode. Guard: the slider's value in every frame through a switch in both directions, playing and paused, a reconnect and a change of address.

**Playing on other devices, agreed.**

- [x] The player's controls act on the device that has the player: play, pause, skip, seek, a track, the queue, Shuffle, Repeat. The Play On list brings the music here. Play sounds here only when that device is gone. Standalone stays, for a second music at the same time. With it: PLY-27, PLY-45, PLY-46, PLY-59, the guide.
- [x] While another device has the player, the small heading over the title says "Playing on <device>" with the device's icon before it, in place of "Playing from …", cut with dots; no line under the artist. "Controlling …" of a Standalone device goes the same way.
- [x] The same music on several devices at once: an entry of its own in the Play On list, under a line that sets it apart from the single devices. The server is the common clock; no connection between the devices. Measured: a phone with a Bluetooth earphone and a computer, on Wi-Fi, sound as one without any setting: the clocks agree within about 1 ms, and each device's own report of its output delay is right (240 ms and about 30 ms). The sound clock of a phone slips now and then, so each device keeps correcting itself, unheard. Built as PLY-73: Several Devices with a box on each device.

**Scrolling, agreed.**

- [x] Android app: a fast scroll that arrives at an end comes to rest smoothly, without a push of the page (PHN-38); the stretch under the finger stays. Measured frame by frame in the browser (`stretch-check.mjs`) and on a phone.

**Up Next in the expanded player, agreed.** A moving mockup first, phone and computer: A was picked, the title goes up to the top (PLY-72).

- [x] It is closed whenever the player is opened (PLY-12).
- [x] Opening it moves nothing suddenly: the list rises from below, and closing goes the same way back. None of the motion in Performance Mode.
- [x] The cover, the title and the controls keep their size: the player becomes taller than the screen and scrolls to the list, which is no longer a small scrolling box of its own. A drag down closes the player only from the top of that scroll. The player's panel in the Library follows the same idea.

**Readability and the surfaces: Sections and Highlights, agreed.**

- [x] Build the approved design, with tests and documentation. The description, the prototype and its pictures are in `.dev/astra-readability/` (start with its `CLAUDE.md`). Read it against the section list on a card, above, before either is built.

**Colour and Browse, agreed.**

- [x] The Colour "Native" renamed to "Blue".
- [x] Browse: no blink on a switch between groups. The tiles are made anew each time, and the browser lets go of pictures that are not on the page, so they are read from the disk again (`BrowseGrid.tsx`). The pictures of the groups seen are held in memory (tried: no frame without a picture), and the first 12 of the other groups are loaded when the app is idle, not in data saver mode. Guard: frames with missing pictures through repeated switches, also after a memory cleanup.

**Library, a redesign with small additions.**

- [x] Build it from `.dev/astra-library/` (start with `BRIEF.md`; its mockups are beside it). The toolbar and the labelled actions are settled; the numbers open in a small window from a line with a small chart at its left; the buttons are all of one width, the most used first, More at the end; the lists on a phone slide in from the left, opened by Library in the path and, on Browse, by the same icon beside the groups. Order: Shuffle, Download, Edit, Share, More; a group has Pin in place of Edit. A box in a menu sheet never needs two lines: all sheets are measured. The buttons look the same on a computer as on a phone: icon above text, no boxes. The small window is called Stats, without the list's name: Tracks, Length, Size, Plays, Listened, then a small graph of the last 30 days (the server and the phone's library both have the days per track). Drawn in `.dev/mocks/library-round-3.patch`. Read it together with the readability design above: both may change the same parts.

**Pictures and menus in Settings, agreed.**

- [x] Every account picture (Account, Users) has the pencil on it; its menu is Upload, Adjust, Remove. The ⋮ of a person keeps Rename, New Password and, set apart, Remove. SET-41, SET-47, SET-55, the guide.
- [x] Every menu and every (i) hint starts at its button and opens towards the middle, inside its card and never at the screen's edge: the account picture's menu, the cover's menu in Import, all hints on a phone and a computer, Import's Advanced and Study's pictures on a phone. A new VIS rule and one guard that opens them all and measures.
- [x] The lines of a menu, a rule for all: each has an icon, one that takes away or ends something is the last, red, and set apart by a line; never two red ones. Not so yet: a playlist's menu on a computer, a Look's menu (Delete not set apart), the server's ⋮ (no icons, Disconnect not set apart), a Shared link's track menus (no icons).
- [x] The names in menus, a rule for all: a menu of one thing says only the action; the object stays where the action goes somewhere else or one word could mean two things; the same action has the same word everywhere. A playlist: Edit, Delete. The cover: Upload, Adjust, Restore. A Music Folder song: Upload, Delete. Selected songs: Delete (was Move to Trash). A Shared list: Share (was Share Link). A Browse group: Remove (was Remove from Browse).
- [x] Short messages (toasts) that say two things: a short title and one quiet line under it. Done together with the next item.
- [x] The texts of the (i) hints and of longer lines under settings are laid out to be read at a glance, by one short rule for all after the look and the rules in `.dev/astra-library/` (`BRIEF.md`, `info-phone.jpg`, the version Unified).
- [x] Questions before something goes, all alike: the title names the thing, one line says what goes, the button repeats the action, red when it takes something away. Red is missing for removing a user, overwriting a song, Disconnect and removing a plugin; Without a question, as today: Discard in the list of searches and one's own background picture, both easily done again.

**Settings texts, second round, agreed.**
- [x] Short lines, shorter hints with small pictures, their box, the Usage legend, the setup code's own hint, the sound cards, Music Folder, Metadata in Privacy, the note of a plugin from the environment (SET-02, VIS-57).
- [x] The environment variables: they lock their setting as before; a wrong value is said in Settings and in the log, an unknown name in the log; secrets from files; what the page saves survives an emptied cache; one table in the guide (SRV-21).
- [x] Text over your own picture: two switches in place of Readability, one that lets text and icons be light or dark to suit the picture behind them, one that softens the picture only behind content and leaves empty areas sharp. All five tabs, phone and computer. Names: Adaptive Text (on at first) and Soften Behind Text (off at first), the same for everyone who used Sections or Highlights. Lettering may change while scrolling: gradually, and only once a row is clearly over another ground.
- [x] Five notices move from the page into the Going On capsule: new Music Folder tracks, lost folder access, an update that is needed, restored stats, setting up the desktop app. One is shown open with its buttons, further ones can be opened. Closing the capsule answers nothing.

**Crossfade with the screen off, agreed.**
- [x] In the Android app songs fade into each other with the screen off; an output that stops mid-fade leaves the next song at full volume; measured on Waydroid (PLY-41).
- [ ] Measured on a real phone with the screen off over many song changes: how late the second song starts, no gap, no stop.
- [ ] Browsers, after their own test; the hint under Crossfade loses its line about the screen where the fade works.

**Study, agreed.**

- [x] The pencil stands at the time's upper right corner, like a small mark on it, its distance growing with the digits, in the tab and full screen, phone and computer. The time stays in the middle, the pencil keeps its size. With it: STY-01.

**my-you-eye 2026.12.9, the last item before a release.**
- [x] The library's own parts take over: the grown fade, the quick swipe, the broken picture, opening again while closing, the sheet's outline and full width, the empty line in tag fields, Save with progress, Study's ring and bars, Meter's warning colour. Nothing looks different on any surface, computer and phone.
- [x] Ours stays where the library's looks or behaves differently: the number stepper, the sound tiles, the gliding text, the legends in columns, the names in the small window.
- [x] On a real phone: the quick swipe of a sheet (PLY-68) and the press times.
- [x] The gaps found meanwhile are offered as issues.

**Before the release, agreed.**
- [x] Delete After Import never deletes a file inside the Music Folder: not after Save Again, not in a batch, not for a file that was in the library already, on the phone and in the desktop app (IMP-07 says so already).
- [x] Settings › Privacy names the search for a radio station and who is asked, and links to the full policy.
- [x] Save in Import on a phone without a Music Folder asks for one: "Choose a Music Folder", "Your song is saved there.", Not Now, Choose Folder. Once chosen, the song is saved by itself; Not Now keeps what was typed. The Save button stays as it is.
- [x] A server address: an IP address on the internet typed without a scheme uses https, home addresses keep http. With http to a place outside the home one amber line stands under the field: "Use https to protect your password". Everywhere an address is typed, phone and computer.
- [x] Removing an account remembers what could not be removed, tries again until it is gone, and never says it is done before.
- [x] In the phone's own library a picked file counts as one already there only when its contents are the same too, not by name and size alone: at Save and in the list of several files. No new text or question.

**After the next release, to be talked about.**

- [ ] Other music servers in place of one's own (Navidrome and others through the Subsonic API, then Jellyfin): an answerer beside `api/local/`, which gives the page the same answers from there. Would work: browsing, search, playing, offline copies, playlists, Favorites, play counts. Would not: tag edits, effects, Import, sharing, devices together. First a list of what each feature needs; open: how several values in a field, own tags and cut ranges map onto theirs, and whether edits are written back. Google Drive is not planned: reading a whole folder needs a yearly security assessment by Google.
- [ ] Devices that find each other on the home network and play without the server (a mesh). It does not make playing together more exact, and opens every device to the network.
- [ ] Speakers as places to play, beside devices with Ametone: the server or an app tells a speaker (Google Cast; DLNA and Sonos) what to play, and the speaker fetches the audio from the server itself. Needs an address the speaker reaches and a key for that music alone, never the account's. Echo: only through a skill of Amazon's, with the server on the internet.

**Security, agreed.**

- [x] **Sign-in off: a request whose sender is "null" is refused** (`_home_request` in `app.py`). A page of any website can send one from a closed-off frame and read or change the library of a server without sign-in, when it knows the address.
- [x] **A limit on the size of ordinary requests.** Only file uploads have one; a request of 300 MB to the sign-in, without an account, takes over 1 GB of memory (`upload_limits` in `app.py`).
- [x] **The Docker image without a compiler:** `gcc` and `python3-dev` stay in it after the build. Every plugin the guide names still installs.
- [x] **The guide says that a proxy's log holds media keys and share addresses,** since both are part of addresses.
- [x] **Stronger password hashes:** N = 2¹⁵ with p = 3, the same memory and about three times the time; old ones are made anew at the next sign-in, for which `_weaker` has to look at p too (`auth.py`).
- [x] **Signing out without an answer from the server says so** and is sent again later: today the device forgets the sign-in and the session stays valid on the server (`AccountAvatar.tsx`). The device is signed out at once in any case; a browser, whose cookie only the server can end, is told that it is still signed in.
- [x] **Delete After Import deletes only files the person dropped or picked** in that window (`desktop/main.js` takes any path the page names).
- [x] **ffmpeg is told to open plain files only** (`-protocol_whitelist`), as a second lock: the files tried were all refused already.
- [x] **Files with secrets are private from their first moment:** settings and the sign-ins for other servers get their mode only after they are written (`settings.py`, `remote.py`).

- [x] **Import: the button to a source's own site always has its place.** A source without an address (`home`, IMP-93) shows the button disabled, where today there is none (`SourceSearchCard.tsx`). With it: IMP-03 and IMP-93, the guide's Plugins page and the guard `frontend/tests/link-list-check.mjs`.
  - Its icon is a globe.
- [x] **A light around the island** so it stands out from the page (`app/Island.tsx`): edge and glow in the app's Colour.
  - Island Light in Settings › Display, kept on the device: Off, Still, Breath, Beat (the default; how strong: Reaction).
  - Performance Mode locks it to Off: the row shows Off and is disabled; the choice comes back when Performance Mode ends. With the system's reduced motion the light stands still.
  - Beat follows the playing song, by the measure the logo's bars use (`features/backdrop/music.ts`), and stands still while paused. Import's and Study's islands have the still light in every choice but Off.
  - Only the glow's opacity changes, never its size or blur. Measure frames and battery on the phone before it ships.
- [x] **A sheet rises without a hitch the first time.** The first opening after a start of the app misses frames in its first 0.25 s, for the menu and the player each; later ones do not. Measured on a computer: the graphics chip draws the sheet's content for the first time while it already moves (`GPUTask` 15 to 145 ms); without blur or a moving background it is the same. To do: measure on the phone, then have the sheet drawn before it starts to move. Goes with `app/sheetFling.ts` (PLY-68).
- [x] **Everything that moves, measured on the phone** (VIS-50).
  - Smooth: menus, the player opened and swiped down, the capsule, sliders, lists scrolling, the island swiped, a dragged row, tabs already visited. The background's own 30 frames a second are not missed frames.
  - Up Next opens and closes without motion: nothing to miss.
  - Settings at its first press held the screen 150-167 ms, now 84-117 ms: it is built before its first visit (`app/KeptPages.tsx`). Study's first press (50-84 ms) did not gain from the same and stays as it was.
- [x] **What changes on one device shows on the others.** (LIB-82) Tracks, playlists, pins and Browse pictures (their pictures and the groups kept without tracks).
  - The server says only that something changed, never what, over the live connection each open device has (`/playback/events`); the device then asks for what is new. Many changes close together make one message.
  - What is a person's own (playlists, pins) is said only to that account's devices.
  - A device that slept or lost its connection asks once when it is back.
  - A Browse picture's address carries its version, so only a changed one is fetched again.
  - Older apps and older servers keep today's way.
- [x] **No Listener on a plugin-only server**, where there is nothing to listen to.
  - Settings › Users there offers Editor and Admin only, for a new account and for a changed role; the server refuses to make a Listener too.
  - A Listener account that exists stays as it is until an admin changes it, and is still told that it can only listen (ROL-08).
  - Once the server has a library, Listener is offered again.
  - With it: ROL-06, SET-50, the guide's Plugin-Only Server page, `plugin-only-check.mjs`, `roles_check.py`.
- [x] **An open list comes away from its button when the page is dragged** (on a phone). Filmed: the phone moves the page about four frames before the app hears of the scroll. The list closes at the finger's touch instead (VIS-40).
- [x] **Music Only for sources that filter** (PHN-29's tick, at the same place, ticked at first and remembered on the device): a source says that it can search without its music filter, Import shows the tick for it, and `search` gets the choice. ametone-archive is the first; its licence filter always stays. A source without such a filter, and an older plugin, shows no tick.
- [x] **A README that shows what Ametone can do.**
  - [x] The logo at the top moves: its three bars pulse like a playing track's. The app's icons stay still.
  - [x] At the top a silent loop of about 10 seconds, which plays by itself.
  - [x] The loop opens the full video.
  - [x] The video: the real app, made with a showcase library of real, openly licensed songs and covers; never the owner's own library. 2 to 2½ minutes. The looks and pictures each play another of the listed songs; it ends on Take Our Time (Tollef), which plays through most of the video. The songs are downloaded by hand from ncs.io (3 a day, 20 signed in; its terms forbid automated downloads) and credited in the description. The loop in the README shows only openly licensed covers.
    - The showcase library: 56 openly licensed songs from 19 albums with their real covers (Nine Inch Nails, Broke For Free, Josh Woodward, Jahzzar, Chris Zabriskie, Revolution Void, Brad Sucks, Tours), with playlists, Shared lists, Shared with Me and pinned artists. All credited in the description.
    - The look of the app: Settings is shown once, for the first look (Fog). The next ones (Aurora, Bars) change in place by a cut, without the way back to Settings.
    - Then once more into Settings for Image: choosing a picture and the Tinted surface. Three paintings by David Revoy (CC BY 4.0, credited) follow each other with a rain effect between them: Komona Sunset, The Fairy Fir Tree (blue, the app's own colour), and last Rain City, which stays.
- [x] **The demo video, next cut.** It starts in the app's own blue; at the last picture Settings sets Colour to Cover and Surfaces to Tinted. The computer beside the phone plays the same song at the same second. Stats opens loaded. Take Our Time plays through Stats and fades out at the end.
- [x] **Opening a playlist without a flicker** (LIB-81): the header stands at once, the tracks are fetched ahead, the search field is at one height in every list.
- [x] **Import: a button that opens the source's own site** while nothing is typed (IMP-93); a plugin gives the address in `home`.
- [x] **New Playlist, Dynamic: rules as sentences.** Each rule is a line in plain words that opens in the same window; Match (all or any), Sort by and Limit are lines too, the starting points one Start From menu. New: Duration, Is any of / Is none of with values from the library, Is empty, Random, a limit in minutes.
- [x] **This Phone search: a Music Only tick** beside the count, in place of Music / All Audio.
- [x] **Six Study stories:** hours this month, streak, usual time, longest day, rounds this week, study and music by time of day; at most two of a day's five; the button opens Study.
- [x] **Plugins from `AMETONE_PLUGINS` can be updated.** Settings says "Change the version in AMETONE_PLUGINS to update" and offers no button, but a changed version there is not installed either: the start only looks whether each plugin is there (`startup` in `backend/ametone/plugins.py`), and an address without a version has none to change. To build: a plugin whose address or name has no version gets the Update button like one added in Settings, and the server remembers the release picked, also through restarts and later builds. One that names a version stays on it, Settings says so, and a changed version is installed at the next start. With it: a guard for both, SET-30, SRV-11 and the plugins page of the guide.
- [x] **A link to several tracks does not flash the editor.** Every pasted link opens the editor at once (`runSearch` in `frontend/src/features/download/source/actions.ts`, IMP-70), and one to several goes back to the search when its list arrives. To build: a plugin tells from the address alone, without a request, that a link names a list (an optional call beside `items`); the search then stays and shows loading rows until the tracks are in. A link to one track opens the editor at once as before, and so does a link whose address does not tell (see Later). With it: IMP-68, IMP-70, the guard `link-list-check.mjs`.
- [x] **An import queue on the server.** Add and Review Later on several results are worked through by the page, one after another (`importLinks` in `frontend/src/features/download/source/importLinks.ts`): a page that is reloaded or closed leaves the rest out, and failures are only counted in a toast at the end. Wanted: the page sends the whole list once and the server does the rest. To build:
  - The queue is kept on disk and goes on after a restart. An item already waiting or already in the library is not taken twice, so sending a list again is harmless.
  - Each track shows in the library as soon as it is in. A failed one is tried again by itself a few times, then listed with its reason and Try Again.
  - Progress: a pill in the toast's shape and place ("Importing 4 of 10", a ring), which stays until all is done and opens a list by a tap: the track coming in now, those waiting, the failed ones with their reason and Try Again, and Stop. The list is a sheet on a phone and a small panel on a computer, not a library view. The same pill can serve Upload progress (Later).
  - On a server without a library the server keeps the finished files for a while, and the app takes them into the Music Folder when it is open.
  - Skip and Cancel in a review use the same queue. An older server keeps today's way.
  - Built: the queue on the server, the page sending and following it, the files on a server without a library, "not found" told apart (IMP-77). The look is picked: a pill in the toast's place with a ring and "Importing 4 of 10"; a tap opens a small panel under it on a computer and a sheet on a phone, with Now (the track and its progress), Waiting, Not Imported (reason, Try Again) and Stop in its header.
  - A track that cannot be found in any source is told apart from a failed download: it is not tried again by itself, and its reason in the list says so in our own words (today the real reason is only in the server's log, and the page says "could not be added" for 3 seconds when all are done).
- [x] **Better matches for links whose audio comes from another source.** The links' plugin asks the video source for 8 results and takes one within 8 seconds of the right length (`best_match`); the artist is not compared, and a song whose album version is not among the 8 is not found. To build: the video plugin offers a song search (song results, the album versions), asked first; today's search stays as the fallback, with the artist compared. Only plugin files change.
- [x] **All details a link's source knows are filled in.** The editor (`hydrate.ts`) and the import of several results (`importLinks.ts`) take only title, author and the year of `upload_date`. To build, in both places and in the import queue alike:
  - **Artists:** a plugin may answer `artists` as a list, used as it is. A text is never split at commas, names hold them ("Earth, Wind & Fire"). Without the list, `author` stays one artist as today.
  - **Album:** plugins answer it already, Ametone drops it.
  - **Year** stays the year of `upload_date`.
  - **Track number**, an optional answer, into the Track tag. **Genre** stays empty: Ametone reads none from a link, and no source names one reliably.
  - The plugins: the links' one takes artists from the embedded player, album and track number from the page; the video one takes artists and album where a music track names them, a plain video keeps its channel name; both archive.org ones answer all creators, not only the first, and the track number.
  - **The same track again.** Names and ids come from title, album and artist, so a track imported before would come in a second time under its fuller name. An import of several leaves a source item alone when the library has it whole (not only a cut of it), compared by the link's item, so the same song from two sources is two tracks. A second copy on purpose is made in the editor, as today.
  - With it: the guide's Writing a Plugin page, `docs/spec/import.md`, a guard with a stand-in plugin, new plugin versions.
- [x] **A click below a tag field reaches what is there.** Artist, Album and Genre open their whole suggestion list when focused and again after a value is added (my-you-eye TagInput asks with an empty text), and the list covers the fields below: a click on Album or Year picks a suggestion and keeps focus in Artist. To build: the list opens only while something is typed (a field's `suggest` answers nothing for an empty text), in every tag field of the app.
- [x] **Copy From lists only tracks in the library proper.** It lists Unresolved tracks and tracks whose file is missing (`CopyMetaDialog.tsx` takes `/library` whole). Tracks in the Trash are not in it. To build: both are left out.
- [x] **A tap on an empty custom-tag row adds one.** The rows that fill the Metadata card are inert (`FillerRows.tsx`). To build: a tap on one adds a row, like Add, and the text cursor goes into its key field. Nothing else changes in how the rows look.
- [x] **Add To marks the playlists a track is in.** Shared lists say "Already in it", playlists say nothing (`trackMenuModel.tsx`, the sheet on a phone and the submenu on a computer); adding again changes nothing and says nothing. To build: playlists say "Already in it" too. The playlist list does not carry its tracks, so the server says which playlists hold the track.
- [x] **Artist names in the player open the artist.** Built as one link for the line (several artists: a menu of them), since the scrolling line takes text only. To build: in the full player each artist is its own link to the artist's Browse page and the player closes; the mini bar stays as it is (a tap opens the player); tracks without one (a link's, an opened file) keep plain text.

- [x] **Import review fixes.** From the design review of the Import tab. To build:
  - **Files after a search:** Files and the page-wide drop come back when the search field is emptied (`source/actions.ts:87` hides them for good today); a search with no results says so in the page, not only in a toast. IMP-01.
  - **New keeps the results:** New keeps the search text and its results, as it keeps the picked source (`actions.ts:207`).
  - **Overwrite asked first:** the overwrite question comes before the bar shows progress (`pipeline/saveFlow.ts:57-76`).
  - **Waiting shown in the preview card:** while a link or file loads, the card shows what it waits for. The look is open: mockups of a few ways first (the thin line with text was not liked).
  - **Tab order:** Year before Genre in `MetadataFields.tsx` (nothing moves on screen).
  - **Slider tracks** at about 3:1 against the card, in the app's theme; a note for my-you-eye too.
  - **Field outlines and grey buttons** at about 3:1, through the border colour, everywhere.
  - **Phone tap areas** of at least 44 px without a change in look: trim handles, (i), slider resets, × on pills and chips.
  - **Spec:** the effect pills use the accent colour (IMP-21, AGENTS.md say pink).
  - **Text:** "Audio Effects", "Copy Metadata From…"; "1.25×" with a times sign; "Saved ✓" in the success colour; "Tap to choose files" on touch screens; no "No custom tags…" sentence above the empty tag rows.
  - **Keyboard:** Space plays or pauses the preview, Ctrl+S (Cmd+S) saves; "No effects" is not a tab stop (`PillsRow.tsx:18`).
  - **Loudness off by default**, and Output's mark and "No effects" agree: the mark shows only what differs from the defaults (today on-by-default Loudness and Trim show it). IMP-26, IMP-27, the guide.
  - Built: all of the above. Grey buttons have no outline of their own, so the lighter border colour does not reach them. The waiting state is picked: quiet placeholder bars where the loudness bars go, a spinner in the play button and the status beside it ("Looking up the link", "Waiting for the file"). Grey buttons stay as they are.
- [x] **Library review fixes.** From the design review of the Library tab and the player. To build:
  - **Field pickers on a phone** (sort, filter fields): the list fits the space under its button, and its search field takes focus only with a mouse (`components/local/GroupedPicker.tsx:72, 86`).
  - **Sort direction in a playlist:** the button stays, greyed, with "Playlist Order has no direction", instead of disappearing (`SortMenu.tsx:45`, VIS-08).
  - **New Playlist in a track's Add To on a computer**, as LIB-47 says (`RowMenu.tsx:189-199`).
  - **The track menu in groups:** lines after Select, Add to Queue, Add To and Save File, on a computer and in the phone sheet.
  - **The phone track sheet:** Delete in the danger colour under a line, as on a computer (`TrackSheet.tsx:42`). The sheet header's bottom line goes, so the four big buttons no longer touch it and no height is spent on a gap.
  - **Right-click** on a track row opens the menu at the pointer, as Trash and Up Next rows do.
  - **"Minimize Player"** for the controls that only shrink the player (`FullPlayer.tsx:66`, `PlayerSheet.tsx:41`); "Close Player" stays for the ones that stop playback.
  - **Keyboard:** outside text fields, Space plays or pauses, Shift with the arrows goes to the next or previous track, the arrows seek.
  - **The sleep menu** opens toward the player (`SleepMenu.tsx:60`, `align="start"`).
  - **"Ended"** in the sidebar readable (3.4:1 today, the whole row is dimmed in `SharedEntry.tsx:22`): only the picture and title are dimmed.
  - **One sentence** in the empty player panel ("Pick a track to play.").
  - **Add To for several tracks** keeps its sheet, with the Shared lists added (`SelectionBar.tsx:34` passes none).
  - **The Favorites heart in Unresolved** shows greyed (VIS-08).
  - **No "tap" in tooltips on a computer:** the sort direction says only "Newest first" or "Oldest first" (`SortMenu.tsx:46`).
  - **Focus after the phone track sheet closes** goes back to the ⋮ it was opened from; after a selection is cleared, to the list.
  - Stay as they are: ended Shared lists in Add To (tracks may still be added), Batch Edit in the Filter popover, the selection's Actions button.
- [x] **Playback that waits on the server.** On a phone opened after a while, a track kept offline took long to start, and picking another one reset the player (not reproduced, no logs). In the code: when another device was the last to play, this device shows that device's track, and Play first asks the server to take over (`handover.ts` `takeOver`: `take`, then `started`); those requests have no time limit (`api/client.ts` limits only reads), so a connection that went stale while the phone slept can hold Play. To build: a time limit on the takeover's requests, after which the track plays here and the server hears it later (as with the server away); and playback state that expires: a device that has not played for some time (an hour, to confirm) is not shown on another device that opens, which shows its own last track instead. Seen on the phone's system log: the app had been closed by Android and started fresh, its first sound came about ten minutes after it opened, and it read about 95 MB from storage at that moment (a kept-offline file read whole before playing is a second lead). Reproduce on purpose first: the app closed in the background, then opened on a kept-offline track, each step timed. Built: the expiry after an hour (PLY-52); the time limit on the takeover's requests was already there (5 s per answer, `postShared`), but not yet in the phone's version. The slow start, reproduced on Waydroid: after a fresh start a kept track was asked from the server until the first sync ended, so with a silent server it stayed at "Loading". `appCopy.ts` now asks the stored files themselves: the first sound is there about 0.1 s after the tap (`scripts/kept-offline-check.mjs` in ametone-android).
- [x] **A check for Title Case.** VIS-06 has no check, so titles drifted ("Audio effects"). To build: a guard like the toast check that finds visible titles, headings, labels and tab names in the frontend and fails on ones not in Title Case, with a short list of allowed exceptions; then fix every one it finds, in all tabs.
- [x] **The drop zone on computers.** It stays as it is (the shapes drawn were no improvement). It takes about 60% of the empty Import page. It was made near square on purpose, but is larger than needed. The way is open: mockups of a few sizes and shapes when this starts.
- [x] **Story cards readable on bright colours.** White text on the cyan story colour is 2.1 to 2.8:1, on red and green 3.4 to 4.3:1 (`.story-field[data-tone]` in `app.css`, chart tokens). To build: a deeper end to those fields so the text is at least 4.5:1, the colour kept.
- [x] **The ended share link's page looks like Ametone.** Today a bare page in the system font (`_GONE` in `routes/share.py`). To build: the app's font, the logo and the dark background, the same words.
- [x] **The share dialog opens without a ring on "Once".** Opened by a mouse, a focus ring sits on "Once" while another duration is picked. To build: read why, then open with no ring or with the focus on the picked one.
- [x] **Switches answer a 44 px tap on phones**, like the other small controls (`data-hit`), with no change in look.
- [x] **Pictures of tracks kept offline show in the player.** A list row asks for the small picture (`s=96`), the player for the whole one (`trackCover` in `NowPlayingBody.tsx`), and each is kept only if it was shown before (the browser's own cache, and by address in the desktop app's stored answers, `remote.py` `_store`). Keeping a track offline keeps its audio alone, so with the server away a row has its picture and the player a note, and a picture that failed is not asked for again. To build: the player shows the small picture at once and the whole one over it when it comes; keeping a track offline keeps its whole picture too (one per picture, not per track); a failed picture is asked for again when the server is back. Guard: server away, a kept track never played before shows its picture.
- [x] **The full player on computers.** Three things: over your own image the darkening still follows the library page behind it (`contentBoxes` in `readability.ts` reads `#app-main`, which is only hidden, and nothing redraws the layer when the player opens); it slides in but has no way out (`FullPlayer.tsx` returns nothing at once, `full-player-in` has no reverse); and wanted: as close as possible to the phone's player (its own backdrop from the cover instead of the wallpaper and its effects, the same slide open and closed). Picked: today's layout on the blurred cover, also closed by a drag down.
- [x] **Each list keeps its own sort order** (LIB-67), on the device.
- [x] **Design review of the rest, after the items above:** Settings, Stats and the share pages, with the same review as Import and Library. One combined report of its findings for the owner to decide on; a release may follow.

### Agreed, not started

- [x] **The Android app's id is `com.ametone.app`,** before the first upload to Google Play: the app, share links that open it (`OpenInApp.tsx`), checks and scripts. An installed copy with the old id is another app: its library comes over with Export and Import.
- [x] **Songs added without the editor split at the Tag Separator too** (several files, a folder, Look for New Files): `adopt_file` in `backend/ametone/store.py` splits artists and genres only at `|`, so "Classical; Sonata" becomes one genre. It takes the library's separator, also as the track's own `delimiter`. The files are not changed, and songs already in the library stay as they are. A check with `;`, with another separator, with several real values, and with a value that holds a comma.
- [x] **The Music Folder row says how much space it takes.** In Settings › Library of the Android app: "1,204 tracks · 8.1 GB", without the folder's name in front (the list's own header shows it). The sizes are known already (`size` of each track in `api/local/db.ts`). A folder that can no longer be read keeps its name in the message (`PhoneLibrarySection.tsx`, PHN-15).
- [x] **The Music Folder list shows its Size beside a server too**, like every other list: Tracks, Length, On the Server, Size (`shownStats` in `FolderHeader.tsx` leaves it out). The sizes come from the phone's own tracks, not from the server's list of sizes. To check: the same number as in the Settings row, with and without a server.
- [x] **No system picker, no crash: what needs it is disabled, never hidden.** Fire OS has no folder picker, and Choose Music Folder crashes the Android app there. The app asks Android which pickers exist (folder, open file, save file) and tells the page once at start.
  - Without the folder picker: Choose Music Folder (empty Library, Settings › Library, the folder banner) and saving tracks to the phone (`saveToFolder.ts`, `keepProcessed.ts`) are greyed in place, with the reason in reach.
  - Without the file pickers: Choose Files in Import and the backup's Export and Import, each by its own check.
  - The native calls catch a missing picker too and answer with an error (`AmetoneLibraryPlugin.java`: `pickFolder`, `saveFile`, `pickAudio`).
  - To check: a device without pickers (nothing crashes, nothing moves) and a phone (unchanged).
- [x] **Arrow keys move the selection, on a TV and on a computer.** One shared piece over the same screens, no separate TV screen:
  - Look: a white outline, 3 px, with a thin dark gap outside it, the same for everything that can be selected. Blue stays for state (the playing track, the open tab).
  - The outline goes round the whole row. Today it is drawn on the row's main button, which ends before the heart and ⋮ (`data-row-main`, 610 of 668 px), in track rows and in the sidebar's entries: fixed for every row built that way, also with Tab today. If the library's MediaRow should do it itself, note it in the library notes.
  - Areas (top bar, sidebar, list, player, open menu or dialog): arrows stay inside one until its edge, then go to the next. Each area remembers its last selection. Something is always selected.
  - A track row is one stop: OK or Enter plays. Right goes to the heart, then to ⋮; Up and Down from there go back to the tracks. Holding OK opens the menu too, and closing it returns to the track.
  - The page scrolls so the selected row is never under the player.
  - Search: Down from the field (or closing the keyboard) goes to the first result. The player is reached after the last one.
  - The remote's Menu key opens the full player from anywhere, with Play / Pause selected. To check first: that Fire TV hands the key to the app; if not, back to the owner.
  - The song moves only when asked: on a TV Left and Right never seek by themselves (`app/shortcuts.ts`). The seek bar is passed over until OK takes hold of it: then Left and Right move 5 s, OK or Back lets go.
  - TV: on from the start (the Android app tells the page it runs on a TV). Computer: on after Tab, off with Esc or a mouse click; until then the arrows seek and scroll as today. Phone: touch stays as it is.
  - First the top bar, sidebar, lists, menus and player. Import's editor last or not at all.
  - Guards: every main screen walked with arrow keys, nothing out of reach, no lost selection, the outline as wide as its row; on a computer the arrows seek and scroll before Tab.
  - Docs in the same commit: the rules in `docs/spec/` (navigation, visual language, player), the map in `AGENTS.md`, and the guide: a short "On a TV" part in `android-with-server.md` (install, connect with a code, the remote's keys, effects off on a small stick, the phone or a browser as the remote with the same account), one line in `android.md` pointing to it, and the keys for a computer in `desktop.md` and `web-client.md`. No page of its own.
- [x] **Effects do not close the app on a device with little memory.** On a TV stick with 1 GB, Fog and Rain with a library open left 26 to 49 MB free and Fire OS closed the app 7 s after each start; with both off 258 MB stayed free.
  - Such a device starts with Background None and Rain off for every new account; every look can still be chosen.
  - Closed right after starting: the next start is without effects, once, so Settings can be reached.
  - Why the rain takes about 75 MB of graphics memory, and Fog 14 frames a second there: measured, then made lighter.
- [x] **Each list keeps its own search and filters.** A search or filter set in one list follows into the next (`stores/libraryUi.ts` holds one of each), so a full playlist can say "No tracks match". To build: search, filters, Only Favorites, Only kept offline and Only missing files are kept per list, as its sort is (LIB-67, `stores/listSorts.ts`), in memory only. Phone and computer the same. With it: LIB-67 or a rule beside it, the guide, a guard.
- [x] **The greyed Ambience mixes are readable.** While Background Sound is off the mixes are drawn at 60 % (`AmbienceSection.tsx`), their descriptions about 3.9 to 1 and the badges about 3 to 1, although a press starts them. To build: at least 4.5 to 1 for both, in every look and surface, phone and computer.
- [x] **Hot Copies once in Server Storage.** With the cache on the library's drive the section shows a "0 MB of 0 MB" meter and a row that says Off, both named Hot Copies (`ServerStorageSection.tsx`). To build: no meter there, only the row.
- [x] **Ambience: the mixes in one row.** The mix cards stand in one row that scrolls sideways with a faded edge, on a phone and a computer, and nothing that can be pressed is greyed while Background Sound is off (this replaces the greying of the item above; `AmbienceSection.tsx`).
- [x] **Stats tiles name the period they compare with**, so it is never cut on a phone: the ranges are the last 7, 30 and 365 days, so no month's name is true: "more" or "less" (`StatsView.tsx`).
- [x] **Texts and times.** Import's Files card: "One file opens here. With several files or a folder, you choose what happens next." and its (i); empty playlist: "Open a track's menu and choose Add To."; empty Shared list: "Add some with ＋, or from any track's menu with Add To."; empty library: "Import a track and it will show up here."; "Favorites" for every "favourites" on screen; Stats lists in Title Case ("Forgotten Favorites", "Never Played"); On Repeat: "Played to the end 215 times"; Completion Sound: "A water drop when an import or download is done."; times in Import as `0:00`, like the lists and the player.
- [x] **The storage meter.** "Free" becomes "Budget Left", and the Android app shows the phone's real free space (`OfflineMeter.tsx`, SET-16).
- [x] **Server and Proxies are one block** in Settings › Library of the Android app, called Server: the address list as it is, and beside Check Now a ⋮ with Change Server and Disconnect. The highlighted row and its dot say what is connected; without a server only Connect to a Server shows (`ServerRow.tsx`, `AppAddresses.tsx`, `PhoneLibrarySection.tsx`).
- [x] **Public Address moves into Settings › Library** and the Sharing section goes (`SharingSection.tsx`, `SettingsView.tsx`), for the same people as before. With it: the two hints in the Share dialog, SET-45, `docs/spec/roles.md`, and the guide's `cloudflare.md`, `https.md` and `server.md`.
- [x] **How many match, in the search field.** While a list is searched, "1 of 7" stands in the field to the left of its ×, which stays where it is; in Browse too. The header keeps the whole list's numbers, whatever is searched or filtered (`LibraryToolbar.tsx`, `SourceHeader.tsx`).
- [x] **A switch knob's shadow falls evenly**, so its gap looks the same on every side (`glass-parts.css`, VIS-31).
- [x] **Reordering a playlist's tracks from its menu.** The rows show no drag handles. Reorder, a new item in the menu behind the pencil in the playlist's header, shows them, with "Drag tracks into the order you like." and Done in place of the toolbar, and without the hearts and ⋮ meanwhile. The same on a phone and a computer (`TrackList.tsx`, `SourceHeader.tsx`, LIB-12). Greyed while the list is sorted, searched or filtered.
- [x] **Desktop app on a server behind Cloudflare: "Internal Server Error".** `_send` in `backend/ametone/remote.py` passes the window's `Accept-Encoding` on to the library server; Cloudflare then answers in zstd, which httpx cannot unpack here (gzip and deflate only). `GET /library` fails in `_send_library` (`resp.json()`), and other JSON answers go to the page and into the offline store still packed, without their encoding header. Only through such a proxy, not at a home address. To build:
  - `accept-encoding` joins `_DROP_REQ`, so httpx asks for what it can unpack.
  - `_stored` skips a JSON answer it cannot read, so what is already stored that way does no harm while the server is away.
  - A check with a stand-in server that answers in zstd when it is offered: the library, another list, and the stored copy. Then the whole `remote_check.py`.

- [x] **Tinted reaches the buttons too.** With Surfaces on Tinted, Play, the toolbar's buttons and its search field, the sidebar's icon tiles, the filter chips and all other neutral buttons take the glass's hue; today they are a fixed grey (`glass.css`, `glass-parts.css`). Ground `oklch(0.32 0.085 var(--glass-hue) / 0.7)` under the light film, the search field `oklch(0.26 0.068 …)`. Switches, the header's button group and the accent's own buttons stay; Solid, Frosted and Clear stay. To check: text and icons at 4.5 to 1 in every hue, pressed and greyed buttons, phone and computer. Rule VIS-34, the guide, `surfaces-check.mjs`.

- [x] **Open lists stay put: a pressed button.** A list opened from a raised button (the filter's field, Sort, every Picker) moves while the button is held: the press shrinks the button (`scale: 0.97`, `glass.css` line 59) and the list is placed again on every frame from the button's drawn box (my-you-eye's `PopoverContent`, `updatePositionStrategy: "always"`). To build: a button that holds an open list (`aria-expanded="true"`) does not shrink; check every kind that opens one (Picker, Select, ⋮ menus, the filter).
- [x] **Open lists follow the page when it scrolls.** The filter panel and every open list lag behind the page while it scrolls: they sit outside the page (a portal) and are placed again by script one frame later than the page moves. Picked: a small list (Picker, Select, ⋮ menus) closes when the page behind it scrolls; the filter panel is drawn inside the scrolling area and moves with it. Written down in the library notes too.
- [x] **Which way an open list opens.** Today a list opens upward when the room below is smaller than its full height, and turns while the page scrolls (Sort's list on a phone). Agreed for every list (Picker, Select, ⋮ menus): it opens downward and takes the room there, scrolling inside; upward only when less than about four rows fit below; its side is chosen once when it opens and kept until it closes.
- [x] **The pin before the name on Browse cards.** The pinned mark leaves the picture (the 26 px accent circle in `FacetCard.tsx`) and becomes a small filled accent pin before the card's name, on round and square covers. Rules: the pin does not count in centring the name (the name is centred on the card as if the pin were not there); the pin's flat top lines up with the top of the name's capitals and the flat bottom of its head (not the needle) with the name's baseline; it may reach into half the gap between cards, and the name leaves it room on both sides. The hover pin (computers) and the tile's menu stay as they are. To confirm with the owner from the mock.
- [x] **Browse grid: no jump when coming back.** Opened as a grid (the chevron), then a group, then Back: the grid shows its cards packed to the left for a moment, then spreads them. `useColumns` in `BrowseGrid.tsx` starts at `Infinity` cards a line and measures only after the first picture, so `justify-between` comes a frame late. To build: measure before the first picture (a layout effect), checked by frames on phone and computer.
- [x] **Sidebar headings line up with the rows.** A group heading's word starts at `pl-3` (`GroupHeading.tsx`), not at the row pictures' left edge, and its + (`icon-sm`) sits at the row's end, not over the rows' ⋮. To build: the word starts where the pictures start and the + centres over the ⋮, measured from pixels at 100, 125, 150 and 200 %, phone and computer; the same for every heading (Playlists, Shared, Pinned, Shared with Me) and the empty-group lines.
- [x] **Every change of your own waits while the server is away.** Only Favorites, plays, detail edits and a playlist's tracks wait today (`changeOf` in `api/away/writes.ts`, PHN-12, SRV-40); every other write gets the away answer and is put back ("Could not change the pins"). To build, each kept on the device, shown at once in the remembered lists and sent with the rest (`/changes` takes the new kinds, the latest wins per thing):
  - Pins (`PUT /pins`).
  - Playlists: New Playlist, rename and description, delete, the sidebar's order (`POST /playlists/reorder`).
  - Looks and EQ profiles (`PUT /fx-presets`).
  - Shared lists' own changes (`PATCH /shares/{token}`: title, tracks, order, Keep Up to Date, extend, end).
  - Move to Trash, Restore, Move to Unresolved, Resolve.
  - A playlist whose tracks were never opened on this device still takes Add to… (today refused).
  Still need the server, with the away sentence saying so: new pictures (covers, playlist, share, account and Browse pictures), import and save, effects on a track, batch edit, a new Shared link, emptying the Trash, settings, plugins, accounts. PHN-12, SRV-40, the guide and `waiting-changes-check.mjs` (one case per kind) follow.

- [x] **Settings › Plugins: a shorter line under the title.** Add Plugin's (i) already explains what a plugin is and where it comes from, so the section's line ("Plugins run on the server. A source plugin adds links and search to Import. Checked for updates when the server starts.") becomes one short sentence. Proposed: "Add sources for Import." with "Checked for updates when the server starts." kept only while that is on. To confirm the words with the owner.

- [x] **Add To: a list that already holds the track.** Today its row is greyed with "Already in it" at its end (`holding.ts`, `trackMenuModel.tsx`, `RowMenu.tsx`, `AddToSheet.tsx`), which takes much room. Picked: a tick in the accent at the row's end, the row greyed, "Already in it" kept as its name for screen readers; phone and computer the same, playlists and Shared lists alike.

- [x] **Library Away only when the server is really away.** The desktop app's backend reuses a connection the library server closes at the same moment: both drop idle connections after 5 s, and the player's reports come every 5 s, so a report now and then gets no answer (`RemoteProtocolError` in its log, nearly all 5.0 s after the request before). One such failure makes `forward()` in `remote.py` look for another address or answer "away". To build:
  - The server keeps idle connections about 60 s (uvicorn `timeout_keep_alive`), the desktop app's client about 30 s, so the client always lets go first.
  - A request whose reused connection died before any answer is sent once more on a fresh one (the server never got it).
  - Away, or another address, only when a fresh look at the server also gets no answer.
  - The player reports every 15 s while playing (and at once on play, pause, seek and a new track); a device silent for 45 s counts as gone (`REPORT_MS` in `handover.ts`, `GONE_S` in `playback.py`).
  - A check: a server that closes idle connections at the client's interval, nothing goes away; the guide and spec where they name 20 s.

- [x] **A plain icon for tracks without a tag (LIB-48).** No Album, No Artist, No Genre and No Year in Browse show their icon, not the picture of the group's first track, on the card and on the group's page, phone and computer (`cover` in `frontend/src/features/library/browse/useFacetCovers.ts`).
  - [x] **Groups without a picture do not flicker on the way back.** A group whose first track has no picture still asks for one each time the grid opens: `useFacetCovers.ts:32` uses `coverUrl`, which always gives an address, while `trackCoverUrl` gives none for a track known to have no picture (`cover_hash` empty). Measured on returning to the grid: three such groups, three requests answered 404, the tiles empty for two to three frames on a local server, as long as the answers take on a slower one. A picture that failed is forgotten when the grid is drawn anew, so it happens every time. To build: the group's picture comes from `trackCoverUrl` (`Facet` carries the first track), on the card, the group's page and in the sidebar's Pinned; in Browse on shared pages too (`GuestView.tsx:85, 131` use `coverUrl` the same way). An address that answered "no picture" is remembered until the track changes, for tracks the server has not looked at yet. Guard: no request and no empty frame on the way back.
- [x] **One way for everything that sounds (PLY-67).** `frontend/src/app/sounds.ts`; in the Android app a silent looping track takes the system's sound for what is not a media element. Left: the same check on the Samsung.
- [x] **The faded edge of sideways rows grows with the scrolling (VIS-46).** `frontend/src/app/fadeEdges.ts`, until my-you-eye#231.
- [x] **Ticked checkboxes keep their colour on glass.** `styles/glass-parts.css`; guard `surfaces-check.mjs`.
- [x] **Search Details (LIB-75).** `backend/ametone/details/`, `frontend/src/features/details/`. Left: Discogs, as a metadata plugin that asks for its key in Settings › Plugins.
- [x] **History of a track's edits (LIB-76).** `backend/ametone/history.py`.
- [x] **Pictures for instruments.** After groups can stay in Browse without songs; no placeholder tracks.
- [x] **Pinned groups first in Browse (LIB-72).** `pinnedFirst` in `features/library/browse/facets.ts`.
- [x] **Groups that stay in Browse (LIB-74).**
- [x] **One sheet for every menu on a phone (LIB-73).** `features/library/MenuSheet.tsx`.
- [x] **Dangerous actions that act at once.** Remove Photo and Remove in Shared with Me ask; Remove Image waits for Save in Change Image.
- [x] **Keep Playing When Closed on the desktop.** Agreed: the setting, off at first. Closing the window then hides it, and a click on Ametone's icon in the system bar opens a small player with a large cover, the seek bar and five buttons; the window icon beside the heart opens the app. The window keeps the system's own title bar and buttons. On Wayland the desktop decides where the small window appears.
- [x] **Batch Edit keeps the order.** Renaming or deleting a tag, or replacing a value, saves a track's artists, albums and genres in alphabetical order, since `apply_metadata_edit` (`backend/ametone/store.py`) falls back to the index's sorted lists; the main artist and the file name can change. Take the order from the sidecar. Edits that leave the lists out keep it already; renaming and replacing inside a list are left.
- [x] **Batch Edit keeps the separator.** Replacing a value inside a custom tag joins the values with `|` whatever the track's own separator is (`library_batch_edit` in `backend/ametone/routes/library.py`), so the editor reads them as one value. Join with the track's `delimiter`.
- [x] **Custom tags are split only at the track's own separator, everywhere (IMP-48).** The fields do so; these still split at commas too: Browse and what uses its values (`customTokens` in `frontend/src/features/library/browse/facets.ts`), the suggestions (`backend/ametone/database.py`), Batch Edit's replace (`backend/ametone/routes/library.py`), and genres from a source (`GENRE_SPLIT` in `features/download/source/hydrate.ts`). One shared rule for all, and a check with a value that holds a comma.
- [x] **The phone's wait on opening, on mobile data.** Measured on a phone over LTE through Cloudflare: 0.13 to 0.28 s for `/config`, also after the radio slept. The 3 s limit (`START_WAIT` in `api/away/reach.ts`) stays.

The Android app on Google Play, without ads. Start on the owner's word.

- [x] **App bundle:** the release script in ametone-android also makes a signed `.aab`, with the existing signing key. The APK stays as it is.
- [x] **Play version:** (PHN-54) a build switch that leaves out Settings › Plugins and the sources that come from a server's plugins, apart from the Internet Archive. Beside a server that has others, Import shows only that one and says nothing of the rest. The APK keeps everything.
- [x] **First start of the Android app,** one screen, once, on a fresh install: Welcome to Ametone, one sentence, On This Phone, On My Server, Look Around First. The web page and the desktop app keep what they have. PHN-02.
- [x] **Seen on the phone and in Study** (starts on the owner's word):
  - [x] Empty Library with a Music Folder already chosen: it offers Choose Music Folder again (`TrackList.tsx` `Zero` does not ask whether there is one). It says "No music in <folder> yet", with Import Files and Connect to a Server; Choose Music Folder only while there is none.
  - [x] Browse in an empty library: the group tabs and New are missing (`BrowseScreen.tsx` draws nothing without tracks). They stay, so groups can be made before the first song; the same on a server and a computer.
  - [x] A list's header while it loads says "– tracks · –" (`listMeta.ts` `useListStats` gives dashes for values not there yet). The line stays empty, in its room, until the numbers are known; the number of tracks shows where it is known.
  - [x] Library Away in the capsule: its text takes three lines on a phone (`useGoing.tsx`). It says "Can't reach the server. Only songs on this device play." or "The music drive isn't connected. Only songs on this device play." At most two lines; the same limit for every other line there, checked at phone width.
  - [x] Settings › Library: Daily Stories is the last row of the section (SET-10 changes with it).
  - [x] Settings › Server Storage: the value of Library Changes is bare text beside switches, fields and buttons (`LibraryChangesRow.tsx`). Mockup made: a button with a light and one word (Saved, Waiting, Failed), nothing under the name; a press opens a small window with Last Written, how many wait or failed, and the reason. The server keeps the reason of a failed write only in its log today and has to send it along (SRV-46).
  - [x] Study's lengths: a third digit widens the time, which moves the pencil and the open window with it (`Timer.tsx`, `Lengths.tsx`). The window hangs from the middle of the time, so nothing in it moves while the numbers change.
- [ ] **The website, ametone.com:** its own design with the parts of my-you-eye, in this order:
  - The front page, with short silent films of the real app over a sample library of openly licensed music, and a Credits page for it. Then the docs, then the demo below.
  - One documentation: the site's docs. Every guide page moves there in the design of its Install page (numbered steps, coloured code, pictures), which is locked. Its text stays in one place, `docs/guide/` in this repository, changed in the same commit as the feature. The wiki, its workflow and the site's links to GitHub go; the README and the app's Privacy link point to the site.
  - The site has its own `AGENTS.md`: the design rules and a table of what to update when a part of the app changes. A release fails its check when a link leads nowhere or a page names a setting or button the app does not have; films and pictures are made anew by scripts from the sample library.
  - Questions a reviewer would ask are on the front page: where music comes from, what is shared and by whom, what data is collected, how an account is deleted. What needs one's own server says so, with a link to its setup.
  - Everything goes out by itself: a change of the guide or the site on `main` checks and puts the site there; a release brings the new version to it.
  - It has the privacy policy, linked in the app's Settings, and how to delete an account. The app sends nothing to us; the site says what goes to the user's own server.
  - [x] Its code is in a repository of its own (`ametone-site`); the docs' text stays here and is fetched when the site is built. All docs pages are there.
  - [x] **The docs, a pass over every page:** loops for what moves, one rule for a phone beside steps, one part for what comes next, one for a hint, shorter texts. The rules are in `docs/guide/README.md` and the site's `AGENTS.md`.
  - [x] Change the Look shows Minimal with Off and Full.
  - [x] "As Little as You Like" on the front page: the parts of Minimal go off one after the other while the app beside them gets emptier.
  - [x] The front page shorter: From a File to a Song goes. Shape the Sound keeps the picture of the effects. Good to Know stays as it is.
  - [x] The record's cover: a fine step is still seen in the light line under it in Zen. A quick fix only (the line drawn softer, or not as a hard shadow).
  - [x] Online at ametone.com with GitHub Pages; the repositories are in the organization `ametone-app`, and every written address is the new one. The README and the app's Privacy link point to the site; the wiki is gone.
  - [ ] Google Play's text points to the site.
  - [x] The READMEs of ametone-archive and ametone-livemusic, a little nicer: what the source is and what music one finds there. Nothing about how it is made.
  - [x] **The website, next round** (starts on the owner's word; what is marked (mockup) is drawn first, for phone and computer). A finding is looked for on every page, not only where it was seen:
    - Size on large screens: the page grows in one step only, 1.5 times from 2240 px, so on a window near 3800 px it fills less than half. It gets more steps by itself. No zoom control for visitors (recommended).
    - See It in Use: the list at the right ends with the film at the left, not below it. The film blinks for a moment when it first starts: find the cause, then fix it.
    - Shape the Sound: the title at the left starts level with the top of the card at the right; the same for every section with two sides.
    - Take It With You: the three texts end on one line; each name is itself the link, with a small arrow; no links below. The text about friends is shorter ("Send a playlist as a link. It opens in any browser."). The line under the title says the server is needed. The phones are whole.
    - There Is More: the title at the left, two columns at the right, each an icon, a name and a text, with thin lines between the rows and none above the first.
    - "Your" everywhere, also in On My Phone, On My Computer, On My Server and the links to them; old links to these sections still work. The Android app's first screen too (On Your Server), and every other place in the app and the guide that says "my".
    - Install: a quiet separation between phone, computer and server.
    - Links at the end of a docs page look like the way to the next page. No list at the end: each link stands in the sentence it belongs to, and the page ends with the way to the next one. A link that fits no sentence goes.
    - A hint: its icon stands in the middle of the text's height.
    - Study's phone is a loop of 30 seconds in real time: the clock ticks and the bar fills.
    - Plugins: Music Only and the globe are shown in a picture of the search, not described in a sentence, and stand where searching is explained.
    - Ambience on the front page is too crisp: rain.mp3 has far more treble than the app's "By the Window" (above 5 kHz it is 6 dB under the whole, that one 14 dB). Use `window.ogg` and its credit, listened to on the page.
- [x] **Settings › Account, reworked:** the first line only informs (picture with pencil, name, role, the server's address; no "Signed in on this device"); then Username, Password (a button that opens a window), This Device's Name, Connect a Device, Signed-In Devices (this one first, four shown, Show All, and Sign Out All Sessions in place of Sign Out All Others); Users for admins, unchanged; at the end two buttons, Remove Account and Sign Out.
- [x] **Remove Account** for everyone: one line ("Your playlists and stats go. All songs stay.") and the password. The account goes with its playlists, Shared lists, Favorites, stats and links; the music stays. The last admin cannot. An admin who removes somebody else removes the same (today the playlists and the stats file stay). Changing one's own username needs a route. The website says how to ask for removal. ROL-06, SEC, `roles_check.py`, the guide.
- [x] **Player Buttons on a computer leaves no button either** (SET-51): the small player there keeps its cover, title and light, like on a phone; a press opens the full player.
- [x] **Several Devices: a device that joined stays silent.** One wrong first measurement made every start count as too late (`together/along.ts`, PLY-73).
- [x] **Several Devices: the device you press on starts at once.** A song picked by hand plays there without waiting, as when it is alone, from its own copy if it has one; the others come in softly once they are in time, about 1 to 3 seconds later, and miss its first moments. The next song of the list is made ready on every device beforehand (its exact copy too), so all start together without a wait. Today every start waits for all devices (`startTogether` in `together/lead.ts`, PLY-73).
- [x] **New Playlist without a height jump:** the window grows from 257 to 547 px in one step when Manual changes to Dynamic, upward too, so the switch leaves the finger (LIB-24). The top stays and the window opens downward in 0.2 seconds, on phone and computer.
- [x] **A new demo video:** one song (Take Our Time by Tollef, NCS, for YouTube only), a title before each part, mostly in the app's blue, with Minimal and new pictures. It is on YouTube; the README and the website link to it.
- [x] **More Background Sound:** four new ones, heard and agreed: a calm cat, a loud cat, a fire in a wood stove, a fireplace without rain. Seamless loops as loud as the others, with their credits. All four are CC0:
  - Two purring cats: https://freesound.org/people/BadIdeaProductions/sounds/856508/ (calm) and https://freesound.org/people/%C3%91ado/sounds/843099/ (loud, like a motor).
  - Two fires: https://freesound.org/people/kyles/sounds/635542/ (small, in a wood stove) and https://opengameart.org/content/fireplace-sound-loop (Cabin plays this one already, with rain over it; here it would be a fire alone).
- [ ] **A device that took over while the server was silent:** once in a few tries the other device plays on after the
  server answers again, so both sound (`hiccup-check.mjs <client build> press`, "server silent, another device playing"). Agreed: the cause first,
  then the fix, then the check many times over.
- [ ] **The README's moving picture, filmed anew:** the library in several moving looks, without the NCS song in the list, with its credits at the README's end.
- [ ] **The README's old gallery pictures go after the next release:** Docker Hub shows the old README until then. In `docs/screenshots` all but `loop.*`, and `frontend/tests/readme-pictures.mjs` with its line in the tests' README.
- [ ] **A demo server anyone can look around in (later):** each visitor gets a copy of their own that is thrown away, so nobody sees another's changes and nothing piles up. It needs a real server; GitHub Pages only serves files.
- [x] **The phone's own library and an account stay apart:** connecting, signing out and removing an account never change the phone's playlists, Favorites and stats, and no stats are merged. Music Folder songs that are not on the server count on the phone only, plays and time.
- [x] **One word for one thing, everywhere** (screens, menus, hints, marks, search words, spec, guide):
  - **Download:** listen without internet; the app looks after the copy. Replaces Keep Offline, Kept, Don't Keep (Remove Download).
  - **Save File:** a real file of one's own, the same word on every device: into the Music Folder in the Android app, into the browser's or computer's download folder elsewhere. Replaces Save to Music Folder and To Music Folder.
  - **Automatic copies** are named only in Settings › Storage, as what they are for: Smart Downloads.
  - The list Kept Offline leaves the left panel and Library Opens On; the filter "Downloaded" shows the same in every list. Whoever has it as start view opens on Browse.
- [x] **Privacy, said where people look** (the website and Google Play's form follow with them). The word Privacy beside the versions at the end of Settings opens a short text in a window (`.dev/mocks/privacy-line.patch`), the same in the guide, on the website and in Google Play's form. Only what is true: nothing goes to us; what goes to others and when (radio in Study, Search Details, plugins, Google Play for Pro, Android's own backup of the phone's playlists and stats); encrypted on the way only with an https address (SEC-15).
- [x] **Phone and server library, each whole** (`.dev/astra-two-libraries/DESIGN.md`; the order in it):
  - [x] Only songs cross, by Upload and Save to Music Folder. Playlists and Favorites no longer go along with an upload (`carryLists.ts` goes, PHN-09), and there is no other way to copy them.
  - [x] While connected, a song the server has counts there, also when played from the Music Folder's list; one only on the phone counts on the phone.
  - [x] The phone's file plays for a server song only when it is surely the same, never by title and length; the note that a file is on the server names the server and ends when the song is gone there.
  - [x] Repairs: a deleted song's id is not given to a new file (PHN-50); a backup file's Trash is checked before it is taken over (SEC-39); Empty Trash beside a server says what it empties (PHN-27).
  - [x] Android's own backup: only the phone's document is in it (PHN-06); all the app stores has no upper size (the music analysis alone takes about 35 MB an hour of music).
- [x] **Changing the Music Folder** (agreed): the new folder is read first and its files matched with the known songs. When some are missing in it, one question, "Move Your Songs Too?", with Leave and Move side by side; the × cancels and keeps the old folder. Songs left behind leave the Library and the playlists but are remembered with their plays, Favorite and playlist places, and come back when their file is found again; never into Unresolved. Totals never change (PHN-51).
- [x] **The phone's data is never replaced by an empty one** (PHN-49).
- [ ] **Uploads by GitHub Actions:** a release in ametone-android builds the bundle and hands it to a test track, with a service account that cannot release to the public; the public release stays a press in the console. The first bundle is uploaded by hand.
- [x] **Names of other services in the texts of the repository** looked through once more before the first bundle: README, docs, comments, the changelog. The seed in `fx_chain.py` stays.
- [ ] **The form's question about encryption:** how to answer it (plain `http` is allowed for home servers).
- [ ] **The app's name and signing key registered with Google,** also for the APK outside Google Play: Android begins to refuse apps of unknown developers, country by country. With it: the Play version and the APK signed with the same key, so one updates over the other.
- [ ] **What Google Play asks about permissions:** music files on the phone, playing in the background, notifications.
- [ ] **Store listing:** texts, screenshots (phone, from the demo library), banner and icon.
- [ ] **Answers for the console's forms:** data safety, content rating, audience, background playback with a short video.
- [ ] **Test server for reviewers:** openly licensed music and only the Internet Archive plugin.
- [x] **The Android app keeps its sign-in and extra headers encrypted** with a key of the phone's Keystore, not in the page's storage (`api/server.ts`, `api/extraHeaders.ts`).
- [ ] **Closed test:** at least 12 testers for 14 days in a row, then the request for the public release. The guide's Google Play link is checked when the page is live. A trademark check on "Ametone" before that.

- [x] **Adaptive Text scrolls smoothly on a phone (BDP-14, VIS-50).** Tones change only when the list comes to rest, by glide and wave: the colour goes from one tone to the other in 350 ms (`cubic-bezier(.2, .6, .2, 1)`), row after row from the top, 32 ms apart, the last starting 250 ms after the first at most; nothing dims. The edge changes in one step after 55 ms, when the colour is halfway: moving it costs most of the frames. A new touch lets the rows that started finish and starts no more. Reduced motion and Minimal change at once. Adaptive Text is on for everyone from the start; whoever turned it off keeps it off.
- [x] **What Minimal also leaves out (SET-51),** all agreed: the shadow behind text; the fades at the ends of sideways rows; the large shadow of the small player and sheets; see-through counts and pin buttons on covers (solid instead); the shadow of the player's cover and of Study's icons; half-transparent greyed parts (a solid grey that still reads as greyed).

- [x] **Import: Search and Files share the page,** the same on phone and computer (agreed). IMP-01, IMP-65 (the 2:1 box goes).
  - Files is one large area down to the island's place, which is always free (one island gap above it), so nothing moves when music starts. In the Android app the whole area is the button, "Tap to choose files", in place of Choose Files.
  - Search is as tall as its results need and Files takes the rest. Where less than its least height is left (many results, a phone on its side) Files folds to its title row at the bottom, which still opens the file chooser, and the results scroll above it. Clearing the search brings it back. All in one movement of about 380 ms; at once with reduced motion or Minimal.
  - Choose Folder stands at the right end of the Files title row, and comes to the Android app too: Android's folder picker, the folder read as the Music Folder is, then the same question as for several files (Add, Review, Review Later); the permission for the folder is given back when the import is done. Android does not offer the whole storage or the main Download folder.
  - Delete After Import: under the area on a phone, in the title row in the desktop app; greyed in a browser, with an (i) that says where it works.

## Performance Mode, Standalone and the phone as a remote

- [x] **Performance Mode**, in Settings › Display, this device only. A row of its own, first in Display, with a switch and a short description. No automatic mode: only the user turns it on or off. On: no Background, Rain or Ripples, Surfaces solid, no blur, no moving bars, no gliding or fading. What it overrides is greyed in place and comes back when it is off; Interface Size and Colour stay usable. Off until the user turns it on, on every device: the app never decides. The bars that stand still by themselves on a small device move under this switch; VIS-42 (Background and Rain start off there) stays as it is.
  - Not with it: `content-visibility: auto` on the rows. Measured on the TV with 480 tracks: Down 0.18 s instead of 0.23 s, but Left to the sidebar 4.9 s instead of 0.5 to 0.8 s.
- [x] **Standalone** is the new name of Play Separately, everywhere: the switch, "Plays separately" in Play On, the guide, the spec.
- [x] **The phone as a remote for a Standalone device.** Picking the device in Play On keeps the phone connected to it, and every control and every track pressed goes there, until it is disconnected. It ends when the player closes on either device (by hand, at the end of the list, after an hour without music) and when that device is off or its app closed; no toast. Shown in one place per screen, always in the player, with an × that disconnects in one press: the small player on a phone has a Disconnect button beside Pause, the full player and the computer's player the line "Controlling <device>" with ×, the bar at the bottom of a computer the same line as a chip. No pill under the top bar, no strip.
  - The control in the small player is a button with the cast icon and the word Disconnect; the full player, the computer's player and the bar have the line with the cast icon and an ×.
  - Tracks that are only on the phone never go there: greyed while connected, and left out of a list that is sent. Server playlists hold none, but Browse, albums, artists and Up Next can. The rest keeps its order, also with Shuffle (today the receiving device falls back to the list's plain order when a track is missing, `listOf` in `features/player/shared.ts`).
  - A song that is only on the phone cannot be sent: while it is in the player, the device is greyed in Play On, with the reason. Play On only exists with a song in the player.
  - Which song wins when the device is picked: music playing here moves there; paused here while the device plays, the device keeps its song and is controlled; paused on both, this player's song goes there and plays.
  - Closing the player on the controlling device closes it on the controlled one too. Disconnecting leaves the music there playing.

## Edit from the player, and pictures on the device

- [x] **A ⋮ in the player**, left of the sleep timer, in the full player (phone and computer) and in the computer's player beside the library, not in the small ones. It opens a short menu of its own about the playing track: a sheet on a phone, a menu on a computer. Not in it: Favorite (the heart is there), Share, Play Next, Add to Queue, Select. In it: Add To, Keep Offline, Go to Album (greyed without an album), Edit (only for those who may); Save File, Move to Unresolved and Delete stay in the lists' menu. No pencil: one tap must not leave the player. For a track of someone's link and an opened file the ⋮ is greyed.
- [x] **What Keep Offline says**, in the player's menu and the lists': Keep Offline while the track is not here or only an automatic copy; Don't Keep when the track itself is kept; "Kept with <list>", greyed, when only a kept list, album, artist or Favorites keeps it. No exceptions from a kept list. The guide says it in a sentence.
- [x] **Count the pictures of kept tracks** in Storage & Offline, with the tracks they belong to.
- [x] **Keep the lists' small picture** (96 px) of kept tracks too, so lists have pictures without the server.

## Fixes from the code review

- [x] **An offline copy is deleted only after an explicit "this is gone", never because an answer is missing.** Today a kept playlist the server fails to answer for counts as empty and its copies are deleted (`sync()` in `features/offline/sync.ts`, `resolveKept` in `plan.ts`), and one 404, from whatever answered, makes the app forget the kept playlist.
  - A finished copy goes only when it is no longer kept on this device by the user's own choice (Don't Keep, Clear, a smaller budget, Automatic Copies off), or when the server confirms it.
  - The server confirms a deleted playlist with two answers that agree: the playlist itself is not found, and the full list of playlists, answered by the same server (`server_id`), does not have it. A track left a playlist when the playlist's own answer no longer has it.
  - Any error, no answer, or two answers that do not agree: nothing finished is deleted and nothing is forgotten in that round, and it is asked again later.
  - Automatic copies: nothing finished is deleted while the server's lists of tracks and sizes do not agree (the `behind` check tests the server's own sizes, not this device's).
  - Guard: a kept playlist answered with 500, with a 404 while the list still has it, and really deleted. Copies stay in the first two and go in the third.

- [x] **A track whose file is on this device is never greyed out and always plays**, whatever the settings, the budget or the server say. Greyed only when it really cannot play: no file here and no way to get it.
  - Today "is it here" is read from what the plan wants (`byTrack` from `publish.ts`), not from the files: after a change of Offline Quality the other quality counts as missing, and without the server the budget can push stored tracks out (`tracksHere` in `here.ts`, `makePlan` in `plan.ts`).
  - To build: one answer for "is it here" from the files alone, in either quality, used wherever a track shows or is chosen (`TrackRow.tsx`, `playback.ts` `gone`, `listen.ts`, `useStoredIds.ts`, the marks, the kept lists' counts). The plan only decides what to download or remove.
  - Storage & Offline counts every stored file, also one waiting to be replaced.
  - Guard: server away with the quality changed, the budget full, Automatic Copies off, a kept list half downloaded; every row with a file plays.
- [x] **A track stored here plays at once when the server is slow or silent.** After another device played last, a press first asks the server to take the player over and waits up to 5 s for its answer (`takeOver` in `handover.ts`, `postShared`, PLY-52); measured 5.0 s of silence with a silent server, 0.07 s with a working one.
  - To build: a stored track waits at most 0.3 s for that answer, then plays here, and the takeover goes on behind it. When the server answers later, the other device stops; without an answer the last Play pressed wins, as today (PLY-52).
  - Guard: time from the press to the sound, stored track, with the server working, silent and gone, with and without another device playing: at most 0.5 s. `offline-start-check.mjs` allows 6 s today: the same limit there.

- [x] **A short hiccup of the connection goes unnoticed: one failure is never final.** Measured: a connection cut for 1 s shows Library Away and greys rows for 10 s, and a streamed track pressed meanwhile fails for good. PHN-34 covers only a server that is slow, not a connection that is cut.
  - **One rule: missed tries are counted, not seconds.** Every connection is tried again after 1, 2, 5 and 10 s, then every 10 s, from one shared schedule; the limits are computed from it. Any answer or sign of life starts the count from zero. Missed tries change what is shown, never what is kept, and everything recovers by itself, except starting sound that may no longer be wanted.
  - **Library Away** shows after 2 missed tries (about 3 s; at the first failure today, `ask()` and `goAway` in `api/away/index.ts`). What was pressed waits meanwhile, stored tracks play at once.
  - **How long it asks:** with the page on screen every 10 s for 5 minutes, then once a minute; in the background and not playing, not at all; at once when the page is opened again, the network is back, or Retry is pressed.
  - **A streamed track** pressed or playing during a dropout shows as loading, is tried by the schedule and goes on by itself; after 4 missed tries "Could not play this track", and that is final (`recoverOnce` in `recover.ts` tries once, at once).
  - **Control of a Standalone device** ends after 4 missed tries (about 20 s; 10 s today). A press that works and any answer of the device (`onControlled`) start the count again; today only a change of the device list stops it (`missing()` in `controlling.ts`). When the device is back, control goes on by itself, unless something was played here meanwhile (the memory used after a restart: `lastControlled`, `deviceSeen`).
  - Guard, one for all: the connection cut and the server silent for 1, 3, 8 and 15 s, while browsing, while a streamed and a stored track are pressed, and while controlling a device; and a device that comes back at the 5th try. Up to 3 s nothing shows; what recovers is back within 2 s of the next try.
- [x] **Whether a device is there is told from its signs of life; the stop message is only a shortcut.** Today a page left while playing, and the web client closed while playing, tell nobody: the others show it as playing for up to 45 s (the message is sent relative to the page's own address, and not at all once the page counts as disconnected: `pagehide` in `handover.ts`).
  - **The open connection** (`/playback/events`) is the main sign, also for the playing device: closed and not back within the 4 tries of the schedule (25 s), it shows as Not Answering (`_online` in `playback.py` waits for `SILENT_S` alone today).
  - **Expiry:** a connection that looks open but is silent counts as gone after 3 missed reports (45 s). Any request of the device is a sign of life; that it plays comes only from the player's reports.
  - **The stop message** goes to the server with the sign-in (`sendReport`), whenever this device was the one playing; the others show it as stopped within about 1 s.
  - **Forgotten after an hour:** a device that vanished while playing stays listed as not answering until the server restarts (`stale` in `snapshot` needs `playing` off, `_tick` never drops the active one). After an hour without a sign of life the room lets go of it (`STALE_S`).
  - A change of the server (restart). PLY-57 is updated with it.
  - Guard: closed tab, page left, web client closed, killed process, dropouts of 1, 3, 8 and 15 s (never Not Answering), behind a proxy too; the Android app swiped away and ended by the system, on Waydroid.

- [x] **The offline marks say what is true now, at once.**
  - "Downloading" and the pulse only while downloads can run. On mobile data with Wi-Fi Only every kept track pulses "Downloading for offline (0%)" today (`publish.ts` calls everything not stored "downloading"). Else the waiting mark there is: the amber arrow, still, with the reason: "Waiting for space", "Waiting for Wi-Fi", "Waiting for the server". The same on a list's Keep Offline button.
  - Settings › Storage & Offline says it in one line, for phones, which have no hover: "3 tracks wait for Wi-Fi".
  - A press on Keep Offline or Don't Keep changes the mark at once, from this device alone. Today it follows the next sync, which asks the server first: 0.3 s with a working server, still the old mark after 9 s with a silent one. The same after a change of a kept list, of Favorites (3 s today) or of the settings.
  - LIB-32 is updated with it.
  - Guard: marks on mobile data with Wi-Fi Only and with Any Network, on Wi-Fi, and with the server silent and gone; a mark follows a press within 0.1 s in each.

- [x] **Pictures arrive in the end, whatever failed on the way.** All reproduced in a test library.
  - **The player's picture stays blurry** after one failed request: the full picture is asked for once per track, again only after Library Away (`onError` and `SERVER_BACK_EVENT` in `PlayerCover.tsx`); pictures cut for 3 s as a track starts leave the 96 px one until the player is closed and opened. To build: ask again by the shared schedule (1, 2, 5, 10 s, then every 10 s while the player is on screen), and show this device's own copy as soon as it is stored, also when that happens while the track plays.
  - **One picture the server cannot give stops all the others from being stored** (`reconcilePictures` in `pictureStore.ts` returns at the first answer that is neither OK nor 404): skip it, store the rest, ask for it again at the next sync.
  - **A removed small picture stays in memory** until a restart (`setSmall` and `clearPictures` never revoke the address): revoke it when it goes.
  - Guard: a picture that fails for 3 s as a track starts is sharp within 2 s of the next try; one of three pictures always failing leaves the other two stored; no address opens after Clear.
- [x] **Downloads go on as soon as the server answers.** A server busy for some seconds at the start leaves kept tracks at "0 of 3" for up to 10 minutes: the sizes are asked for at a sync and then only at the 10-minute round (`need` and `round` in `sync.ts`). To build: ask again by the shared schedule. Guard: sizes failing for the first 9 s, everything is stored within 15 s after.

- [x] **A menu entry that cannot work is greyed, in its place.** Phone and computer.
  - **Edit** in the player's menu, for a track whose file the server cannot find (`track.missing`, ignored by `PlayerMenu.tsx`; the list's menu knows it): greyed until the file is found. The track still plays from this device's copy.
  - **Go to Album** for a phone track beside a server, when the server's library has no such album: greyed. With the album there it opens as now; Edit and Upload and Add To stay.
  - Guard: both entries in the player's menu, phone and computer, with and without the file or the album.

- [x] **Kept music never goes over the budget.** A new track whose size the server did not say counts as 0 and is downloaded (`makePlan` in `plan.ts`): 9.6 MB stored with a budget of 2 MB. To build: a track of unknown size is not downloaded; it waits, and its size is asked for by the shared schedule. Guard: a full budget and a new track while the sizes fail; nothing more is stored.
- [x] **A full budget shows in the bar, not in a box** (Settings › Storage & Offline, phone and computer the same).
  - While tracks wait for space the bar is filled to the end: Kept and Automatic keep their colours, the rest is the warning colour, and the "1.93 GB of 2.00 GB" above it takes the warning colour too. No warning box and no "Full".
  - The numbers under the bar stand in two even columns, name left and value right: Kept, Automatic, Budget Left, Waiting. All four are always there; Waiting is muted with "0 MB" while nothing waits. Nothing comes or goes with the state.
  - Guard: the same elements at the same places with and without waiting tracks, phone and computer.
- [x] **The Android app hears the server while its page sleeps, in every mode.** The WebView freezes a page that is hidden and silent for some minutes. Today only a Standalone device is woken, for a second every minute, also while it plays and after a change to the phone's own library (`setReachable`, `nudge`). A sleeping device that is not Standalone stays listed, does not answer Play On, and takes the music over when it wakes later.
  - Measured on a phone with Android 16, the app in the background: its network is cut after 6 s, for the native part too, and the page freezes after 60 s; the process runs on for at least 8 minutes. With the playback notification held (up to 30 minutes after a pause) or the app exempt from battery optimisation, the native part hears every message, the page still freezes after 60 s and gets them all at once when it wakes. Not measured: the battery cost, hours with the screen off, a TV.
  - Decided: no exemption and no switch. The phone is reachable while it plays and while the playback notification is held (up to 30 minutes after a pause); after that it shows as gone in Play On, and the app has to be opened first.
  - To build: while the notification is held and the page is hidden, the native part keeps a connection to the server, Standalone or not, and wakes the page only when something is for this device (a transfer, music sent to it, a press). Never with the phone's own library. The wake-up every minute goes.
  - Once Android ends or freezes the app, the device shows as gone by the rule for signs of life above.
  - A request that got no answer in time is over: a device that wakes later does not start it.
  - Guard: Play On, sent music and a press to a sleeping phone, Standalone and not; a request that is over starts nothing.
- [x] **Clean-up of the code, nothing visible changes** (each with the guards of what it touches):
  - one size formatter for `offline/keep.ts`, `library/listMeta.ts`, `library/saveToFolder.ts`; one of `fmtDur` and `fmtDuration`; one helper that opens an IndexedDB store (`pictureStore.ts`, `analysisStore.ts`); `trackKey` in place of its copies
  - unused: `useCurrentTrackId`, `useIsPlaying`, the re-export of `keptKey`
  - comments that say something wrong: `engine.ts` (one audio element), `handover.ts` (every 5 s), `keep.ts` (over the wrong function)
- [x] **Less wasted work, measured before and after:** `reconcileAnalyses` loads every stored analysis at each sync only to see that it exists; the pictures' total loads every picture; each row builds its menu while it is closed. Kept only where the numbers show a gain. Rows keep building their menu: opening a list of 600 tracks takes the same 105 ms of script either way.

## Look of the player and of Tinted

- [x] **No outline on the phone's full-screen player.** The sheet draws a 1 px line in the border colour along its top and sides (`rounded-t-ui-lg border border-b-0` of the library's drawer, `PlayerSheet.tsx`). It goes on this sheet only, in every surface: the rounded corners stay, other sheets and the fields keep their borders. The computer's full player has no line. Guard: no border on the open sheet, a field's border unchanged.
- [x] **Tinted colours the page's ground too, faintly** (`oklch(0.177 0.02 <hue>)`). The page's grey (`--color-bg`) and the moving background, which paints the same grey itself (`bg` in `useBackdropLoop.ts`), take a touch of the hue of Display › Colour, as dark as today, in every view. Your own background picture stays as it is.
- [x] **Rain is off by default** (`START` in `app/rain.ts`), and Ripples with it, since they need Steady rain. A stored choice stays; who never chose loses it. BDP-02, the guide and the README's pictures change with it.
- [x] **Lines in Settings › Display only between groups:** Background with the chosen look's options, Colour with its slider, Surfaces with Glass Darkness, Rain with Ripples. No line inside a group, phone and computer.
- [x] **A wider page on computers, the tabs in the middle.** The page grows to 96rem (`--shell-max-w`, 72rem today; the header's own `max-w-6xl` follows it). In the Library the sidebar and the player keep their widths and the list takes the room; Settings keeps its narrow column. The tabs stand in the middle of the window, the logo at the left, the account picture at the right, at the same place on every page. Phones and the header's compact forms stay as they are.
  - Look at Import, Stats and the guest page at the new width before it is done.
  - Guard: tabs centred at 1280, 1920 and 2560 px, with and without the account picture, never over the logo.
- [x] **Custom tags: one box per tag** (`CustomTagRows.tsx`), phone and computer the same: the name on the left, a thin line, the values, the × at the right end, all in one outlined box.
  - No empty second line: the field for the next value reserves 96 px (`min-w-24` in the library's TagInput) and wraps when they do not fit. While it has no focus and there are values it takes no room.
  - The name is as tall as its values and sits in the middle. The × is in the middle of the height too, like the name, always there, 32 px wide, quiet grey, brighter under the pointer; its touch area stays large.
  - The empty rows that fill the Metadata card look the same. Guard: row heights with one, several and long values, and an empty row.
- [x] **The phone's player fills the window at every Interface Size.** The library's bottom sheet stops at 42rem (`max-w-2xl`), so a computer at 200 % shows gaps at its sides. Guard: the open sheet as wide as the window at 100 to 200 %.
- [x] **Tinted reaches the parts that are still grey:** a row under the pointer (tracks, sidebar and every list built the same way), an entry of the Settings menu under it, empty covers, the empty part of storage bars, the round play buttons of the Ambience mixes. Set once, through the theme's colours (`--color-surface-hover`, `--color-surface-active`, `--color-secondary`, the sidebar's two), next to the page's ground. Guard: no grey ground left on Library, Import, Stats and Settings with Tinted on.
- [x] **The knobs of sliders follow the finger.** Settings' sliders with coarse steps (Reaction, Glass Darkness, Position, Spread, Height, Blur, Dim, Darkness, Fade, Corners) jump up to 14 px at a time: they follow the pointer and settle on the step when let go (`snap="release"`), as in Import. Sliders that count things (lines, curtains, beams, bars) keep their whole steps.
  - The effect changes live while dragging. The Custom colour slider restyles the whole page at each step (38 ms on a fast computer, 176 ms at a quarter of its speed): the knob moves at once, the page's colour follows at most about 10 times a second and always ends on the last value.
  - Look at the other sliders of the app (Import's effects, Zoom, volume) for the same jumps.
  - Guard: the knob within 2 px of the pointer over a whole drag, no frame over 50 ms on the colour slider.

## Settings

- [x] **A simpler Backup row** (Settings › Library on the phone, `settings/PhoneLibrarySection.tsx`). In view: "Playlists, Favorites, plays and tag edits." Behind an (i): a file you can restore here or on another phone, the music is not in it, Android also keeps its own copy. On a device without file pickers the buttons stay greyed in place and the reason stays in view (PHN-39).

## Larger text on a phone

The app follows the phone's Font Size (`app/fontScale.ts`) and stays that way; what breaks at a larger size is fixed.

- [x] **Browse's open grid keeps at least 3 columns on a phone.** The covers are a fixed 6rem (`browse/BrowseGrid.tsx`): on a 366 px wide phone at 115 % three need 359 px and get 339, so 2 are shown with a wide gap. The covers shrink a little to fit, the text keeps its size.
- [x] **A muted text beside a title never leaves its card.** Seen in Stats: Added per Month and Time to First Sound. Cause: `glass.css` gives every `.truncate` `overflow: clip`, and such a text in a flex row no longer shrinks. Fix it in that rule (`min-width: 0`), so for every row built this way. In Stats' cards the note goes under the title when both do not fit side by side.
- [x] **Stats' own words are not cut.** At 115 % on 366 px: Time Listened, its value and change, Different Tracks and "of 32 in the library". Shorter words, the same on phone and computer: Listened, Tracks, "of 32", no "more" or "less" beside the arrow; on a phone the number is a little smaller. Only names (tracks, artists, albums) may end in "…".
- [x] **Guard:** Browse, Stats, Library, Import and Settings at 360 to 412 px and 100, 115 and 130 %: nothing past its card, no label of ours cut, 3 columns in Browse.

## Import and idle stop

Everything new here and in Study follows the theme: Surfaces (Solid, Frosted, Clear, Tinted), Colour (Native, Cover, RGB, Custom), your own background, Performance Mode and Font Size. Tokens only, no colours of its own; the surface guards cover the island and Study.



- [x] **A link in Import finds its source by itself.** Also with This Phone picked: it goes to the server, and the picker moves to its source. Without a source a message says what links need.
- [x] **Links shared to the Android app open in Import**, as if pasted, with "Import to Ametone" among the share sheet's suggestions. Unsaved work in Import is asked about first ("Discard your changes?"). No "Open in" for other sites' links.

## Study

Built with the simplest answer where nothing was drawn (docs/spec/study.md); to be confirmed or changed: the look of the station search, the goal set by a tap on it, the late bell on a locked phone, an opened song in Import, how a phone stops a session, the Library's panel, no server and a TV.

- [x] **At most 8 rounds.** 12 are wider than their row on a phone. A higher saved number becomes 8.
- [x] **One player layout, shared by Study and the library's full player** (one component; its own width decides the shape). From the top: the cover or the time, the name, the line, a row of five, the footer.
  - Narrow: a column. Wide (the full player, Study on a computer, a phone held sideways): the line over the full width, the footer's buttons in the corners beside the row, all at the bottom edge; the cover takes the freed room. Up Next ends above that bar, so its button stays free.
  - The library's small player on a computer and the player on a phone look as they do today; Study's picture in its tab stays as large as it is.
  - Study's row: Stop, Previous, Play, Next, Break. Footer: the pencil (Focus, Break, Rounds) and the picture at the left, full screen at the right, all the size of the player's buttons. The rounds line only shows progress. A press above the controls opens the big view. Pencil and picture stay during a session; what needs a session is greyed out without one.
- [x] **Study and the library do not mix.** Replaces STY-31 to STY-34 where they differ.
  - Start pauses whatever plays (library, Import, Background Sound) without asking. None is silence: no music and no Background Sound.
  - One island, and it always belongs to one side. It changes its content in place, without going away and coming back:
    - No session: the library's, in the Study tab too, playing or paused.
    - Start: the song pauses and the island becomes Study's, on every tab, also in breaks and while paused.
    - Stop, or the last round's end: the library's again, with the song paused at the same second. Without a song there is no island.
    - End Session in the question: the library's, with the pressed song playing.
    - A sound tried in Study's lists without a session: the island stays the library's, paused meanwhile; the song goes on as the list closes.
    - A song open in Import: Import's (it holds Cancel and Save), then back to whose it was. Opening it does not end or pause the session; playing it asks.
  - Every tab can be used during a session; leaving the Study tab asks nothing. When something else is about to play, "End the session?" asks (Keep Studying, End Session): End Session ends it and plays what was pressed, Keep Studying changes nothing.
  - Stop ends the session at once.
- [x] **A break pauses Study's sound**, and the next round starts on time on a locked phone: the service keeps the phone awake during a session and wakes the page as a round or break ends.
- [x] **A shorter question.** "End the session?" and "14:12 is left in this round." (in a break "in this break"), nothing else.
- [x] **The session in the notification.** One entry, the one the music has, changed for Study; on a computer the same in the system's media entry (GNOME: picture, two lines, three buttons).
  - In a round "Focus · Round 2 of 4" and "Until 15:20 · Rainy Night", in a break "Break" and "Until 15:25 · Next: round 3", paused "Paused · Round 2 of 4" and "14:12 left"; Study's picture; on Android a bar through the round. Also with None.
  - Android: the session counts as playing in rounds and breaks, so the app is held for all of it, also with None (nothing holds it there today).
  - Computer: the entry stays through silence and while paused, as long as the silent sound is longer than 5 s (tried with 10 s).
  - Buttons: Previous, Pause, Next; Pause pauses the timer and the sound, a headset's too. A tap opens Study.
- [x] **Header without the account's picture, on phones the tab names under their icons.** All names show on every phone width, at today's header height; no line after the logo. The account stays in Settings. Changes SET-22 and VIS-43.

Left out, not decided: a line "What are you working on?" with subjects, and rounds as long as a playlist.

- [x] **From Library: Copy From uses the Search Details window** (IMP-94).
- [x] **A track's menu on a phone:** the big buttons are Add, Next, Queue, Favorite from left to right, for several selected tracks too (LIB-56).
- [x] **Up Next in the full player:** the panel takes the chosen surface (Tinted too) and ends level with the cover's bottom. Its header and rows are the same component as under the small player, with nothing of its own. It stays attached to the top and right edges and slides out of the right one. Its header is like the sidebar headings: small grey capitals, and a clear icon in line with the ⋮ buttons; no ×.
- [x] **Small grey headings like the sidebar's**, all through one shared heading component (`GroupHeading`), Up Next and the phone's Add To sheet included:
  - Custom Tags in the editor: the heading, and Add becomes a + in line with the × buttons; From Library keeps its words.
  - Rules and Order of a dynamic playlist: the headings; Start From… keeps its words.
  - Now, Waiting and Not Imported in the panel of a running import.
  - Settings › Plugins: "Installed" above the installed plugins, also when there are none; Add Plugin stays a setting.
  - Settings › Kept Offline: the heading, Add becomes a + in line with the × buttons, and the line under the title goes. A row whose tracks wait says for what ("5 waiting for Wi-Fi").
  - Settings › Library, Proxies: the heading, and a + beside Check Now in place of the wide Add Proxy button.
  - Settings › Account, Signed-In Devices: the heading starts where the icons start, without "Most recent first."
- [x] **The capsule: one quiet place for what goes on,** in place of the pill under the top bar (NTC-02 to NTC-06 are rewritten with it). Every status, also each new one, goes into it and never gets a sign of its own; AGENTS.md says so too.
  - Closed: 48 x 6 px, centred under the top bar on phone and computer, no text; it fills with the progress of all that runs. The accent colour: runs by itself. Amber: needs someone, or something cannot be reached.
  - A press grows it into the panel "Going On" with a line per status (icon, name, what now, progress, one button at most); a press outside, x, Esc or Back shrinks it back. It never opens by itself. The list scrolls when it is longer than the screen. Performance Mode and reduced motion: no growing.
  - It comes after 3 s of work and goes 3 s after the last one ended, so short breaks do not show. Library Away shows its name once for 4 s, then only the amber mark.
  - In it: Library Away, imports (also those that failed), songs searched, changes waiting, and new: downloads of what is kept offline (also while they wait, with the reason; not automatic copies), uploads from the phone, and long work on the server (Look for New Files, Rebuild Index, a plugin being installed). No more than these for now.
- [x] **Toasts in the capsule:** a message has no place of its own. The capsule grows into it, without the progress line, for 3 seconds, and shrinks back to the mark, or to nothing when nothing goes on. One message at a time: the next takes its place without shrinking in between, and an error goes first. With the list open the message is a line at its lower end, which goes away with it. It shows above the full player and dialogs.
- [x] **New Password in the app's own window** (Settings › Users), in place of the browser's prompt, the only one left in the app.
- [x] **Change Picture for another person** in Settings › Users, for admins, with Adjust and Remove.
- [x] **Rain Angle** (Settings › Display, a slider under Rain, on this device): so the rain falls the same way as the rain in one's own picture. From 45° left to 45° right, 0 is straight down; it starts at today's 8° and is greyed while Rain is off. The streaks lean and fall along the same angle, and the whole screen stays covered at every angle (`features/backdrop/weather.ts`). A Shared link takes it over with Copy My Display.
- [x] **Storage & Offline:** a small heading "Usage" with an (i) over the chart, which explains Kept, Automatic, Budget Left, Waiting and Phone; the numbers and their names stay. In the Android app downloads of kept and automatic copies pause while the phone has 1 GB free or less, and the tracks say "waiting for space", not "waiting for the server" (`features/offline/worker.ts`); they go on when there is room.
  - Lowering the Offline Budget asks first when it would remove 500 MB or more ("Lower the budget to 5 GB?", "25 GB of offline music will be removed from this device."), like removing a kept item does; Cancel keeps the old number.

## Later

Ideas kept for later. Not started until the owner says so.

- **Jamendo as a source:** its plugin is in a private repository and stays there: Jamendo's terms forbid offline access to its music. The key would be typed in a window of its own, opened from the plugin's menu and from Import.
- **Invite links:** a link for one person, who picks a name and a password. Agreed look: a window of its own with Role and Works For (1, 7 or 30 days), beside Add User, which stays as it is. Single use, kept only as a hash, checked against `docs/spec/security.md` first. Not for Google's reviewers: they need an account that always works.
- **`seek-steady-check.mjs`:** its last case (a change of the server's address) passes alone and fails after the others, whose pages stay open. Close them first.
- **Forgotten favourites:** a list of songs that were played a lot and not for a long time.
- **Repeat the last Study session:** its lengths and sound with one press.
- **Podcasts:** set aside; how they would fit beside songs is open.
- **Sharing Stats:** a section (Listening, Study) as one picture for its range, with Save Image, Copy Image and on a phone Share (the Android app's own share sends only a title and a link today); and a link to the Stats page, without Storage. The drawn picture was turned down for its look: new mockups first.
- **Recovery after a cut-off start on every device:** today only low-memory devices start without effects after a start that was cut off within 20 seconds (`app/lowMemory.ts`). Wanted only if Clear or another heavy look comes to phones.
- **Edge Light**, a fourth glass style: dark smoked glass with a thin light along its rim in the accent colour. Open: what is lit and what is not (player, selected rows, search, menus); the header only along its lower edge, because the top of a screen may cut it off.
- **More source plugins:** a link resolver through song.link (several streaming services), Bandcamp, SoundCloud. Not podcasts.
- **Metadata search:** a new plugin kind that fills and fixes details: MusicBrainz (free, no key, one request a second), AcoustID fingerprints (free key for non-commercial use, needs `fpcalc`), lyrics from LRCLIB. It is also where Genre would come from, since no link source names one: for new tracks in the import queue and for those already in the library. First check how many songs of a real playlist get a sensible genre. Later perhaps recognising a song that plays nearby, which needs a recognition service such as AudD or ACRCloud.
- **Upload progress:** files picked in This Phone search and Upload to Server show nothing until the end, Choose Files or Folder only a spinner. Idea: a pill in the toast's style under the top bar, apart from toasts (they leave after 3 s): a ring with "12 of 80", opened by a tap (the current file, Stop), "Waiting for the server", and "3 files not imported" with Try Again. Mockups first: that pill, a ring around the Import icon, or a line under the top bar. Open: whether uploads survive a locked screen.
- **Home screen widget** on Android: cover, title, Previous, Play, Next. Designed, set aside by decision.
- **A format stamp on the library**, so an older server does not open a newer library.
- **Language packs:** every text in a catalog extracted from the code (a tool such as Lingui), a translated copy per language, server and Android messages sent as codes, plurals and dates per language, the text checks on every language. A plan for approval before any code.
- **Desktop app as a home server:** a fixed port on the home network, sign-in on, its address or a pairing code shown, the computer kept awake, a tray icon, a guide page. About 3 to 5 days.
- **archive.org links and the editor flash:** the address does not tell a concert from a single recording, so a concert's link still shows the editor for a moment before its list. Idea: such links wait in the search with loading rows until the answer is in.
- **Screen readers and keyboard, the hidden parts.** Nothing changes on screen. Headings only screen readers hear (Import, Library, the full player), and Settings, Stats and a Shared list's page going from h1 straight to h3; one tab stop to the Library (not the logo and a hidden "Ametone" link); a stop button on a phone only screen readers hear, since closing is a swipe; the sleep button not announced as a toggle; the mini bar hidden from screen readers behind the open phone player sheet (two Pause buttons today); a name for Browse's "+" tab ("Add a Custom Tag Tab") and a "Custom Tags" heading in its menu.
- **Long lists from a link:** progress and Stop for a long import, and the list kept after one of its tracks is opened.
- **A switch per person for saving tracks as files**, only if it is ever needed (today everyone with an account may).
- **Playback that stopped after a pause** with Background Sound on (once on the desktop, once on a phone after about 2 minutes). Not reproduced. Lead: the track had just been hearted, so its offline copy was made while it played and later requests went to the offline worker. No log or self-check is wanted.
