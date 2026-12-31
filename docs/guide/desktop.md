# Linux App

A library in a folder on your computer. The app runs its own private server inside: nothing listens on the network, and
only its window can use it.

To use a server's library instead, see [Computer to a Server](desktop-with-server.md).

## AppImage

It brings its own Python, ffmpeg and Deno. Download `Ametone-<version>-x86_64.AppImage` from the
[newest release](https://github.com/sadigaxund/Ametone/releases/latest), make it executable and run it:

```sh
chmod +x Ametone-*.AppImage
./Ametone-*.AppImage
```

## Flatpak

Download `Ametone-<version>-x86_64.flatpak` from the same page. Start Ametone from your app menu or with the second line:

```sh
flatpak install --user Ametone-*.flatpak
flatpak run io.github.sadigaxund.Ametone
```

It can open your Music and Downloads folders, and any other folder through the system's folder picker.

## Nix

`latest` always points at the newest release, never at work that is not released yet. Run it once:

```sh
nix run github:sadigaxund/Ametone/latest#ametone-desktop
```

Install it, so it is in your app menu, and update it later:

```sh
nix profile add github:sadigaxund/Ametone/latest#ametone-desktop
nix profile upgrade ametone-desktop
```

In a flake, add it to your inputs and to your packages, and update it with `nix flake update ametone`:

```nix
inputs.ametone.url = "github:sadigaxund/Ametone/latest";
# in home.packages or environment.systemPackages:
inputs.ametone.packages.${pkgs.stdenv.hostPlatform.system}.default
```

A tag in place of `latest` (`github:sadigaxund/Ametone/v2026.12.11`) stays on that release.

## Tarball

`ametone-desktop-<version>-linux-x64.tar.gz` is the app without Python, ffmpeg or Deno, for packaging it your own way. It
runs when `python3` has the server's packages and `ffmpeg` is on the path:

```sh
pip install -r packaging/requirements.txt   # from the source, into the Python that runs it
./ametone
```

## First Start

The app asks where your music is: **This Computer** or **Ametone Server**. Settings › Library changes it later. Going from
a folder to a server leaves the folder and its files as they are.

Imports, effects, playlists and stats work as on a server. The library is yours alone, so there are no accounts.

## Open Audio Files

In your file manager, open an audio file with Ametone (Open With). It plays at once, and nothing is added to your library.
To keep it, press **Import** beside its title.

The AppImage and the tarball are offered there only once they have an app menu entry.

## Keep Playing When Closed

Turn on Settings › Playback › **Keep Playing When Closed**, and closing the window only hides it. The music plays on, and
Ametone's icon stays in your desktop's bar.

- **Click the icon:** a small player with the cover, the seek bar and the buttons. The window icon beside the heart opens
  Ametone again.
- **On GNOME:** a single click opens the icon's menu. Choose **Small Player** there, or double-click.
- **Quit:** in the icon's menu, ends the app. It asks first when a track in the editor has unsaved changes.

The switch is grey when your desktop shows no app icons. GNOME needs the
[AppIndicator extension](https://extensions.gnome.org/extension/615/appindicator-support/); KDE Plasma and most others
show them already.

## Its Files

Settings, cache and offline copies are in `~/.config/ametone-desktop`, for the Flatpak in
`~/.var/app/io.github.sadigaxund.Ametone/config/ametone-desktop`.

- **`desktop.json`:** the library folder, or `null` for a server. Edit it only while the app is closed.
- **`backend.log`:** the log of the server inside.
- **`backend-start.log`:** what that server printed while starting, and its last output if it ever stops by itself.
- **`renderer.log`:** the log of the window.

Each log rotates at 10 MB and keeps 3 old files (`AMETONE_LOG_MAX_MB`, `AMETONE_LOG_KEEP`).

The library itself is the folder you chose. [Back it up](backup-and-restore.md) like a server's.

## Start Options

- **`--performance`:** starts with Minimal on, for a slow computer: no background, blur or animations.
- **`--user-data-dir=<folder>`:** keeps the app's files in that folder instead. Two copies with different folders run side
  by side, each with its own library choice, logs and offline copies. Copies that share a folder run one at a time.
