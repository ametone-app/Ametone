# Plan

What is agreed and not built yet. Build from the top, tick an item in the commit that builds it, and drop it at the next release (the changelog and git keep what was done). Agreed behaviour goes into `docs/spec/` as it is built.

## Open

**From the review of the app.** Each item is fixed for its kind, on phone and computer.

- [x] **The tab names stay under their icons** on a phone whose system has animations turned off (VIS-43). The cause is in the library (#277); until it is fixed, `transition: none` on the part that is measured.
- [x] **Every control answers a 44 px tap:** the buttons of the full player and Study, Stats › Top, Show Your Lists, the globe in Import's search, story buttons, sign-out of a device, Close in a list's Stats, the tag name in Search Details. One rule covers all buttons, so a new one has it without being named. A guard opens every screen, window and sheet at a phone's size and measures every control; what is left out on purpose stands in a short list with its reason (VIS-16).
- [x] **Signing out a device asks properly** (VIS-58): the device's name in the title, one line about what happens, a red button, a message when it fails. With it a balanced window for all questions (`app/confirm.tsx`), phone and computer: title, text and buttons stand together instead of text at the left and buttons in the far corner. Mockups first.
- [x] **A search result opens with the source it came from** (`sources.resolve` takes the first source that knows the address). Results carry their source's id; for a pasted link the next source is tried when one refuses it.
- [x] **Choose Files says "Uploading…" only while it uploads.** Search and files share one busy flag (`useSource.busy`); files get their own.
- [x] **Five buttons get capitals** like the others: Clear Search and Filters, Clear All, Back to the Library, Continue Without Accounts, Batch Edit Metadata…. VIS-06 and SET-09 then say that buttons use Title Case, the guard checks them, and the guide quotes them as they stand (`docs/guide/server.md`).
- [x] **One inset, one gap, one heading.** Cards on Import, Settings and Stats share one set of values: 20 px inside a card on a computer and 16 px on a phone, 16 px between cards, headings of 18 px. A design rule and a guard: a difference is either in a short list with its reason, or the check fails.
- [x] **The heart stands nearer to ⋮** in a row on touch screens: 36 px from middle to middle instead of 44; the place between them belongs to the nearer one. Rows of a shared link, where the heart has a number beside it, are looked at on screen: the number never touches ⋮.
- [x] **Undo in place of a question** for a song that goes to the Trash, one or several: gone at once, the message has Undo, which puts all of it back. What cannot be restored still asks.
- [x] **The rules of a question are fixed (VIS-58)** for every new one: asked only where there is no way back, the title names the thing, the button says the action, the way out first and with the focus. A check refuses a question built outside `app/confirm.tsx`.
- [x] **Study's sound without a session** (for this release; replaces STY-20 to STY-24 and STY-30 to STY-33 where they differ):
  - Radio, Playlist and Ambience play as soon as they are pressed, and what played before is paused. Closing a list changes nothing.
  - A session touches the sound only at Start, in breaks and with the big Pause. Start: when nothing plays, the last choice made in Study starts; what plays already goes on. Breaks: what plays is paused and comes back with the next round, unless it was paused by hand. At the end and on Stop the sound stays as it is. The big Pause holds the timer and the sound together, and brings both back.
  - Any sound can go with a session, also songs picked in the Library meanwhile. "End the session?" stays for Import only. A queue that ends leaves it silent.
  - A playlist picked in Study plays in the normal player: it counts as plays and in Stats.
  - A press on what plays pauses it, the next one plays it.
  - A tile is blue only while its sound is heard. In silence none is; the line under the tiles names the last choice (Ambience at first) with a Play icon, which is what Start plays. None stays marked when silence was chosen.
  - A blue tile glows with the small player's light (`IslandLight`), by the Island Light setting: with the beat for a playlist, slowly for radio and Ambience, still with Animations left out or reduced motion.
  - Stop When Idle For also ends a station, playlist or mix without a session: tested.
  - One small player for everything that plays (`MiniBar.tsx`): a song, radio, a playlist, Ambience. `StudyIsland.tsx` goes. A phone has Play alone, a computer Previous, Play, Next and ×; swiping and dragging away, and Player Buttons in Minimal, count for all. × ends the sound and the timer runs on; Stop in the Study tab ends the session. Import's Cancel and Save stay: that is not a player. The guard opens it with each kind of sound.
  - One set of player controls: the big Study view, the small desktop window, Import's preview and the phone editor use the shared Previous, Play and Next. A check refuses them built anywhere else.
- [x] **The position moves gradually** in every player, and a press on the bar glides there in 0.12 s (PLY-71).
- [x] **The tick while selecting** is a rounded square of 20 px (LIB-49).
- [x] **Browse and Favorites with the same top:** the toolbar stands at one height in both, and the heart goes both ways (LIB-85, LIB-91). Heart to ⋮ stays 36 px on touch screens.
- [ ] **Opening Browse from a list** answers in about 114 ms on a real phone and 220 ms at the slowed phone size (limits 100 and 200): find what it draws first and make it quicker.
- [ ] **Report on parts built more than once** (changes nothing in the app, so the release does not wait for it): every screen is read for the same thing built twice (known: Ambience's mixes in Settings and Study, choosing a picture, choice tiles). For each: where it is, whether it should be one part or has a reason to be its own, and what would change on screen, shown with pictures. Nothing is merged before the owner has picked. The report is made; the picks are open.
- [x] **Website: one play row** under every demo, in the same place: a round button, the name and one line.
- [x] **Text stands in the middle of what it is in.** One shared way to centre a label beside an icon or in a button, for the app's own parts; a guard measures every label from pixels at 100, 125, 150 and 200 %, on a phone and a large screen, and finds new ones by itself. The place comes from the font's own line, never from the letters a text happens to have, so a name in Arabic or Chinese stands on the same line as one in English and no row moves. Parts of the library: my-you-eye #273 and #275.
- [x] **Every name fits, in every language.** No language and no ordinary sign is refused. Found with made-up names on phone and computer:
  - A stack of accents on one letter runs into the lines above and below: a row of text cuts what leaves its own height, with room for Arabic, Hindi and Thai.
  - A hidden sign that turns the writing direction also turns the artist beside it: each name is set apart from its neighbours, and such signs are taken out when a name is saved.
  - Arabic and Hebrew names that are too long lose their beginning instead of their end: the direction comes from the name itself.
  - File names lose the vowel signs of Hindi, Thai and others (`store.sanitize`): they stay. The name is part of a track's id, so songs already saved keep theirs and saving one again still finds it.
- [x] **Names have a generous limit** (titles, artists, albums, tags, playlists, Browse groups), on the server and in the field; a file already tagged with more is taken in as it is. A file name that gets too long is shortened, so a long title always saves (now 400 letters answer "could not rename").
- [x] **A check fills everything with extreme names** (one endless word, a very long title, Arabic, Chinese, Hindi, Thai, emoji, stacked accents, hidden signs, line breaks, nothing but spaces) and opens every screen, menu, window and message, on a phone and a computer: nothing leaves its box, pushes a control away or makes a row taller. A new screen goes into its list in the same commit.
- [x] **The player's caret is 4 px wide** instead of 2, the same line, in every player on phone and computer; at the start and the end it stays inside the bar.
- [x] **my-you-eye's next release** (#266 to #286). Take it over with before and after pictures of everything that moves, then take out the app's own workarounds. It goes out with the app's next release.

**Cleaning up.** Nothing changes on screen. The lines taken out are counted and reported at the end (422 so far: the page with the parts).

- [x] **Stats › Top is a real switch for the keyboard:** the arrow keys move between its groups, screen readers say which is chosen. The look stays.
- [x] **Code nothing uses goes:** the old effect rows, trim field, placeholder page and logo, about 20 functions in the page and the server, three sizes in `app.css`, one Android layout, and the progress texts no screen shows (`pipelineStore`: `label`, `visible`, `connectorDone`). A check then fails when something is exported and never used.
- [x] **One of each:** the small hash written eight times (`util/hash.ts`, with a test that names already stored stay the same), opening the browser's storage by hand in six places (`util/idb.ts`), and the row of the shared-link pages (`GuestView.tsx`, `LinkRow.tsx`).
- [x] **The Trash in a file of its own** (`api/trash.ts`, out of `api/library.ts`) and the styles of Stats in `styles/stats.css`. `preview/player.ts` stays whole.

**Crossfade with the screen off.**
- [x] Measured on a real phone with the screen off over many song changes: how late the second song starts, no gap, no stop.
- [x] Browsers, after their own test; the hint under Crossfade loses its line about the screen where the fade works.

**After the next release, to be talked about.**

- [ ] Other music servers in place of one's own (Navidrome and others through the Subsonic API, then Jellyfin): an answerer beside `api/local/`, which gives the page the same answers from there. Would work: browsing, search, playing, offline copies, playlists, Favorites, play counts. Would not: tag edits, effects, Import, sharing, devices together. First a list of what each feature needs; open: how several values in a field, own tags and cut ranges map onto theirs, and whether edits are written back. Google Drive is not planned: reading a whole folder needs a yearly security assessment by Google.
- [ ] Devices that find each other on the home network and play without the server (a mesh). It does not make playing together more exact, and opens every device to the network.
- [ ] Speakers as places to play, beside devices with Ametone: the server or an app tells a speaker (Google Cast; DLNA and Sonos) what to play, and the speaker fetches the audio from the server itself. Needs an address the speaker reaches and a key for that music alone, never the account's. Echo: only through a skill of Amazon's, with the server on the internet.

**Before the next release, none left out.** The release waits until every line is ticked.

- [ ] On the Samsung, with the build that is released: playing together with the computer; the presses timed (press speed), "List: Favorites" looked at first; missed frames of new motion.
- [ ] The test copy of the app is taken off the Samsung afterwards.
- [x] Crossfade with the page hidden, in Chromium and Firefox.
- [ ] Every guard of `frontend/tests/README.md` and `backend/tests/README.md` on the final state, `press-speed-check.mjs` for both sizes, the preview probe in Chromium and Firefox.
- [ ] Scrolling in Firefox with a glass surface measured, with and without the blur under the header and the island; the look changes only on the owner's word.
- [x] Last before the queue is finished: a newer my-you-eye, if it is out, is taken in with its ESLint rules; workarounds it makes needless go; nothing visible changes. What it has not closed does not hold the release.
- [x] The notes for my-you-eye are sent as issues (#288 to #290, #255 reopened).
- [ ] `nix build .#ametone-desktop`, the Linux packages, and the APK on Waydroid.

## Google Play

The Android app on Google Play, without ads. Start on the owner's word.

- [ ] **The website, ametone.com:** its own design with the parts of my-you-eye, in this order:
  - The front page, with short silent films of the real app over a sample library of openly licensed music, and a Credits page for it. Then the docs, then the demo below.
  - One documentation: the site's docs. Every guide page moves there in the design of its Install page (numbered steps, coloured code, pictures), which is locked. Its text stays in one place, `docs/guide/` in this repository, changed in the same commit as the feature. The wiki, its workflow and the site's links to GitHub go; the README and the app's Privacy link point to the site.
  - The site has its own `AGENTS.md`: the design rules and a table of what to update when a part of the app changes. A release fails its check when a link leads nowhere or a page names a setting or button the app does not have; films and pictures are made anew by scripts from the sample library.
  - Questions a reviewer would ask are on the front page: where music comes from, what is shared and by whom, what data is collected, how an account is deleted. What needs one's own server says so, with a link to its setup.
  - Everything goes out by itself: a change of the guide or the site on `main` checks and puts the site there; a release brings the new version to it.
  - It has the privacy policy, linked in the app's Settings, and how to delete an account. The app sends nothing to us; the site says what goes to the user's own server.
  - [ ] Google Play's text points to the site.
- [ ] **The README's old gallery pictures go after the next release:** Docker Hub shows the old README until then. In `docs/screenshots` all but `loop.*`, and `frontend/tests/readme-pictures.mjs` with its line in the tests' README.
- [ ] **A demo server anyone can look around in (later):** each visitor gets a copy of their own that is thrown away, so nobody sees another's changes and nothing piles up. It needs a real server; GitHub Pages only serves files.
- [ ] **Uploads by GitHub Actions:** a release in ametone-android builds the bundle and hands it to a test track, with a service account that cannot release to the public; the public release stays a press in the console. The first bundle is uploaded by hand.
- [ ] **The form's question about encryption:** how to answer it (plain `http` is allowed for home servers).
- [ ] **The app's name and signing key registered with Google,** also for the APK outside Google Play: Android begins to refuse apps of unknown developers, country by country. With it: the Play version and the APK signed with the same key, so one updates over the other.
- [ ] **What Google Play asks about permissions:** music files on the phone, playing in the background, notifications.
- [ ] **Store listing:** texts, screenshots (phone, from the demo library), banner and icon.
- [ ] **Answers for the console's forms:** data safety, content rating, audience, background playback with a short video.
- [ ] **Test server for reviewers:** openly licensed music and only the Internet Archive plugin.
- [ ] **Closed test:** at least 12 testers for 14 days in a row, then the request for the public release. The guide's Google Play link is checked when the page is live. A trademark check on "Ametone" before that.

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
- **Listening to radio in Stats:** time listened per station, favourite stations. Ambience could be counted the same way.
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
- **Study, never confirmed:** the look of the station search, the goal set by a tap on it, the late bell on a locked phone, an opened song in Import, how a phone stops a session, the Library's panel, no server and a TV. Left out, not decided: a line "What are you working on?" with subjects, and rounds as long as a playlist.
- **Ametone for AI agents:** a skill (`ametone-library`) that tells an agent how to work with someone's library over the server's API: sign in with an account of its own, ask which role it has, then only what that role may do. Listener: reading and questions about the library. Editor: adding, details, pictures, playlists. Admin: the rest, asked about each time. Rules in it: show a list before changing anything, keep the old values, a few songs at a time, sign out. Later perhaps a small program around it, so the agent does not write requests by hand. Shown with a longer film: an agent adds pictures to a group of genres and finds the songs whose details are wrong or missing.
