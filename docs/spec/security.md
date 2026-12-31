# Security

What protects accounts, music and devices, as built. Rules that live elsewhere are named, not repeated: roles in [roles.md](roles.md), plugins and server modes in [server.md](server.md), guests in [sharing.md](sharing.md), the phone in [phone.md](phone.md), the desktop app in [desktop.md](desktop.md).

A protection that is not in the code is not written here.

## Passwords, sessions and pairing

- **SEC-01** Passwords are kept only as scrypt hashes (N = 2¹⁵, r = 8, p = 3: 32 MB of memory, gone through three times), each with its own random salt of 16 bytes and its own parameters beside it. A hash that cost less is made anew at the next sign-in. A password has at least 8 characters.
- **SEC-02** Signing in with an unknown name takes as long, and says the same, as with a wrong password.
- **SEC-03** Guessing is limited before anything is checked, and answered 429 with the time to wait: per address and account after 3 wrong tries (waiting twice as long each time, up to 15 minutes), per address after 20 in 15 minutes, per account after 50 in an hour (then one try a minute). It counts for signing in, the current password when changing it or removing the account, pairing codes and the setup code. The counts are in memory: a restart clears them.
- **SEC-04** A session is a random token of 32 bytes; the server keeps only its SHA-256. A browser's lasts 90 days and is prolonged by use, an app's 365 days from signing in. Signing in again on the same device replaces its older session.
- **SEC-05** A browser gets its session as a cookie no script can read (HttpOnly, SameSite=Lax, Secure when the page came over HTTPS), and neither the token nor the media key in an answer. An app gets both, to keep.
- **SEC-06** Signing out ends the session on the server. When it does not answer, an app forgets the sign-in at once, shows the sign-in page and says that the server is told as soon as it answers; it is told on the usual schedule and at the next start, for as long as the session could last, and only where it answers with its own server id. A browser's cookie can only be ended by the server: it says that it is still signed in. A sign-in left behind by changing servers is ended the same way, without a word. A changed password, by its owner or an admin, ends every session of the account and its pairing code; the device that changed it is signed in anew. Everyone sees and ends their own sessions in Settings › Account. A removed account, by its owner or an admin, loses its sessions, its pairing code, its share links and all its own data at once (SRV-47).
- **SEC-07** A pairing code has 8 characters, works once, for 5 minutes, one at a time per account, and is kept in memory only.
- **SEC-08** The media key opens audio, covers, pictures and the playback stream, only by reading, for as long as its session lasts, and nothing else. It exists because players and pictures cannot send a header.
- **SEC-09** The first admin: SRV-14, SRV-30, SRV-35. Made only from the home network and with the setup code from the server's log, until then the server answers nothing but its setup.
- **SEC-10** An accounts file that cannot be read keeps sign-in on and lets nobody in; it is never written over (SRV-38).

## Who may do what

- **SEC-11** With sign-in on, every request needs a session, except the page and its files, `/config` (shortened for someone not signed in), `/auth/`, and `/share/<token>/`. The server decides (ROL-02), by one table for all routes (`need` in `app.py`).
- **SEC-12** A route nobody has decided about is an admin's (ROL-05). Every route's role is stored in `backend/tests/role_routes.json`; a new one without an entry fails `roles_check.py`, so its role is tested in the same commit.
- **SEC-13** What belongs to one person stays theirs, for admins too (ROL-04): the account comes from the session, never from the request.
- **SEC-14** A guest's link opens its own list only, by a random token (16 characters) or the address its owner chose, which can be guessed (SHR-07, SRV-25). Unknown addresses are limited to 30 in 10 minutes per visitor. A guest of the web page is a cookie no script can read, limited to `/share/`.

## The network

- **SEC-15** The server speaks plain HTTP and is meant to stand on a home network or behind something that adds HTTPS. Over HTTP a password and a session can be read by whoever sits on the way.
- **SEC-16** With sign-in off the server answers only under home names and addresses, and only to requests from pages of such places or the app (`AMETONE_ALLOWED_HOSTS` adds names). A request without a sender passes; one with the sender "null", which any website can send from a closed-off frame, is refused.
- **SEC-17** The visitor's address is taken from a proxy's header only when the proxy itself is on a private network. A request that came through a proxy never counts as from home, neither for the first admin nor for installing plugins.
- **SEC-18** Pages of other places may ask the server (CORS is open, for the apps and the web client), but never with a browser's cookie: they need a token of their own.
- **SEC-19** The page runs its own scripts only: no inline script, no `eval`, never inside another page's frame, connections to its own server and Study's station list only. The desktop app's page may also connect to other servers, for share links (SHR-25). The policy goes out with every HTML answer; every answer says that its type is not to be guessed.
- **SEC-20** The server opens no address a person or a plugin's result gives it: fetching belongs to plugins (SRV-10). It asks only for plugin updates and Search Details' open databases, whose redirects are followed only to hosts named in the code. Of a plugin's update check only GitHub's own note that a repository moved is followed. Another Ametone server is asked at the addresses an admin entered, and redirects from it are not followed.
- **SEC-21** A sign-in and extra headers go only to the server they belong to: a stored sign-in only to an address that answered with the same server id (DSK-22), extra headers only to the address they were entered for. The Android app follows a redirect to another host without either.
- **SEC-22** A server that uses another server's library answers its own page only and passes on nothing for others (SRV-41). It passes on plain paths only.

## Files and storage

- **SEC-23** Names from outside never choose a place: item ids, upload ids, playlist and share ids are checked against a fixed form before they name a file, and an upload's name cannot climb out of its folder.
- **SEC-24** Uploads of files are refused by their announced length before they are read: Largest Upload, 2 GB kept free, 64 MB for a piece (SRV-16). Every other request may have 64 MB, and 1 MB from someone who has not signed in or a guest; one that does not tell its length is counted while it is read (413).
- **SEC-25** An uploaded file has to be a known audio type and readable as audio, else it is refused. A picture is refused above 40 million pixels and is stored as a new JPEG; one Pillow cannot read stays as it is. ffmpeg opens nothing but the file itself, so a file made to look like music cannot send it to an address.
- **SEC-26** Files with secrets are readable by the server's user only (mode 600): accounts, share links, settings, the sign-ins and headers for other servers, and the journal of waiting writes. They are so from the moment they are made. Settings that are secret never leave the server, only whether they are set, and are left out of the copy of the settings beside the library.
- **SEC-27** A library file is never half written, and an unreadable one never written over (SRV-38, SRV-43); on Android an interrupted write of a song is finished or undone at the next start (PHN-41).
- **SEC-28** Error messages name folders by role, not by path. The log has a line per request only with `LOG_LEVEL=DEBUG`, and media keys are blanked in it. A share link's address does appear there. A proxy in front of the server writes its own log, with whole addresses: share links and media keys are in it (the guide says so).
- **SEC-29** The container's server never runs as root and cannot change its own code. The image has no compiler: a plugin whose libraries do not come ready made cannot be added there.

## Plugins

- **SEC-30** A plugin is Python code with everything the server may do; there is no fence around it (SRV-11). With sign-in on, only an admin installs, updates or removes one. With it off, only this computer itself, unless `AMETONE_ALLOW_PLUGIN_INSTALL=1`.
- **SEC-31** The plugin that comes with Ametone is pinned to a commit, one added by its package name to the version installed, and all libraries to those of the last good build. An address of a branch means whatever is there when it is installed. Nothing is updated by itself; a newer version is only shown.
- **SEC-32** A plugin brings no code for the page (SRV-13). What it returns is shown as text and pictures.

## Desktop app

- **SEC-33** Its server listens on this computer only and answers its own window only, by a random token new at every start (DSK-06). Guests of its share links pass, for their link.
- **SEC-34** The window has no access to Node or the system: isolated, in Chromium's sandbox (not in the AppImage, which cannot carry its helper), with a short list of calls that answer the app's own page only. Every permission but copying text and full screen is refused. Links to other sites open in the browser.
- **SEC-35** Delete After Import deletes only files the person picked or dropped, each once, and never one inside the library folder. A path the page only names is not deleted.
- **SEC-36** The app does not update itself. Each release carries the checksums of its packages.

## Android app

- **SEC-37** The page is the app's own copy; it loads no page from elsewhere. It may speak plain HTTP, for servers at home.
- **SEC-38** The sign-in token, the media key and the extra headers are kept in the app's own storage, which other apps cannot read. They are encrypted there with a key that stays in the phone's Keystore (AES-GCM); the page keeps none of them in its own storage and gets them only with a word that Android tells to the app's own page. A phone whose Keystore refuses, or whose WebView is too old for that word, keeps them unencrypted in the app's storage as before. Guard: `frontend/tests/phone-kept-check.mjs`.
- **SEC-39** Android's backup to Google holds the phone library's document only (PHN-06): no sign-in, no headers, nothing of a server's library but which of its songs a phone file is. The library's own backup file has neither, and an imported one cannot point the app at other files: only songs and deleted songs that lie in its own Music Folder are taken over. Guard: `phone-trash-check.mjs`.
- **SEC-40** Only the main screen, the headphones' buttons and shared links reach the app from outside. A link or file from another app is opened as a share link, a link for Import or an audio file, nothing else.
- **SEC-41** A file is changed or deleted only in the Music Folder the person chose, or after Android's own question.
- **SEC-42** Changing servers leaves nothing of one with the other: remembered lists are kept per server and sign-in, and a new server starts with no address or token of the old. Extra headers stay stored under the address they were entered for, and the old sign-in until its server has ended it (SEC-06).
