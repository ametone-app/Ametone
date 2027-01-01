# Plugins

A plugin gives Import a place to search and take links from. Without one, Ametone imports audio files and fetches no
music from the internet. You can also [write one](writing-a-plugin.md).

## Available Plugins

- **Internet Archive:** openly licensed and public-domain music from archive.org, with its details and cover. It comes with
  Ametone.

  ```txt
  https://github.com/ametone-app/ametone-archive
  ```

- **Live Music Archive:** concert recordings by bands that allow taping and trading of their shows. They carry no formal
  licence and are for personal listening. Stream-only shows are left out.

  ```txt
  https://github.com/ametone-app/ametone-livemusic
  ```

## Add a Plugin

1. **Press Add Plugin.** It is in Settings › Plugins.
2. **Enter where it is.** One of the addresses above, a package name from PyPI, or a link to a zip file.
3. **Restart when it asks.** Press **Restart Now**. Music that is playing goes on. The first plugin of a server needs no
   restart.

Once there are accounts, only admins can add plugins. [Read this](#before-you-add-one) before you add one.

## Add Plugins in Docker

List them in `docker-compose.yml`, one address per line. The server installs what is missing at every start.

```yaml docker-compose.yml
environment:
  AMETONE_PLUGINS: >-
    https://github.com/ametone-app/ametone-archive
    https://github.com/ametone-app/ametone-livemusic
```

## Update a Plugin

The server looks for new versions every 12 hours. Settings › Plugins then shows the new version, **What's New** and an
**Update** button. Nothing updates by itself.

To keep a plugin on one version, name the version in `docker-compose.yml`:

- **From PyPI:** `name==1.2.0`
- **From GitHub:** the address of that release's zip file, ending in `/archive/refs/tags/v1.2.0.zip`

Change the version there and restart to move on.

## Remove a Plugin

Press **Remove** in its ⋮ menu. The Internet Archive goes the same way. Remove is grey for a plugin whose version is set in
`docker-compose.yml`: delete its line there first.

[Two settings](configuration.md#plugins) start a server without any plugin and stop the look for new versions.

## Before You Add One

> **Only add plugins you trust.** A plugin is a program. It can do whatever your server can do: read and delete your music, and
> reach your home network. Ametone does not check plugins. If you don't know who made one, leave it out.
