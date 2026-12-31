# Linux App

Plays the music in a folder on your computer. Nothing listens on the network.

## Install

Everything is in the [newest release](https://github.com/ametone-app/Ametone/releases/latest).

### AppImage

Runs on most Linux systems and brings everything it needs.

```sh
chmod +x Ametone-*.AppImage
./Ametone-*.AppImage
```

### Flatpak

```sh
flatpak install --user Ametone-*.flatpak
flatpak run io.github.sadigaxund.Ametone
```

It opens your Music and Downloads folders by itself, and any other folder you pick.

### Nix

Try it once:

```sh
nix run github:ametone-app/Ametone/latest#ametone-desktop
```

Install it, and update it later:

```sh
nix profile add github:ametone-app/Ametone/latest#ametone-desktop
nix profile upgrade ametone-desktop
```

In a flake:

```nix
# inputs
ametone.url = "github:ametone-app/Ametone/latest";

# home.packages or environment.systemPackages
inputs.ametone.packages.${pkgs.stdenv.hostPlatform.system}.default
```

`latest` is always the newest release. A tag such as `v2026.12.11` in its place stays on that one.

### Tarball

For packaging it yourself. It needs `ffmpeg`, and Python with the server's packages:

```sh
pip install -r packaging/requirements.txt
./ametone
```

## First Start

Choose **This Computer** and your music folder, or **Ametone Server** for a [server's library](desktop-with-server.md).
Settings › Library changes it later. Your files stay as they are.

## Open Audio Files

Choose Ametone under Open With in your file manager. The song plays and is not added to your library; **Import** beside its
title adds it. The AppImage and the tarball need an app menu entry for this.

## Keep Playing When Closed

Turn it on in Settings › Playback. Closing the window then hides it, and an icon stays in your desktop's bar.

- **Click the icon:** opens a small player. On GNOME, choose **Small Player** in its menu.
- **Quit:** in the icon's menu, ends the app.

The switch is grey when your desktop shows no app icons. GNOME needs the
[AppIndicator extension](https://extensions.gnome.org/extension/615/appindicator-support/).

## Files and Start Options

The app keeps its files in `~/.config/ametone-desktop`. For the Flatpak it is
`~/.var/app/io.github.sadigaxund.Ametone/config/ametone-desktop`.

- **`desktop.json`:** the library folder, or `null` for a server. Edit it only while the app is closed.
- **`backend.log`, `renderer.log`:** what the app writes down while it runs.
- **`backend-start.log`:** look here when it does not start.

Two options for the start:

- **`--performance`:** starts with Minimal on Full, for a slow computer.
- **`--user-data-dir=<folder>`:** keeps the app's files in that folder, for a second copy beside the first.

- **[Backups](backup-and-restore.md):** your music folder is the whole library.
