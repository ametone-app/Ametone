# Plugins

Links and search come from source plugins: small Python packages the server installs. Each appears in Import as a source.
Ametone itself imports audio files and fetches no music from the internet.

## The Internet Archive

This plugin comes with Ametone: openly licensed and public-domain music from archive.org, searched and imported with its
details and cover.

- **Music Only:** beside Search. Turn it off to find audiobooks, radio and lectures too.
- **Do not want it?** Remove it in Settings › Plugins. `AMETONE_NO_DEFAULT_PLUGINS=1` keeps it out from the start.

How to search and take several songs at once: [Links and Search](add-music.md#links-and-search). While the search field is
empty, the globe in it opens the source's website; it is grey for a source that names none.

## The Two Public Ones

| Plugin | What it brings | Add it with |
|---|---|---|
| Internet Archive | Openly licensed and public-domain music from archive.org: Creative Commons or a public-domain mark only. Comes with Ametone. | `https://github.com/sadigaxund/ametone-archive` |
| Live Music Archive | Concert recordings from archive.org's Live Music Archive, by bands that allow taping and non-commercial trading of their shows. They carry no formal licence: shared by the bands' permission, for personal listening. Stream-only shows are left out. | `https://github.com/sadigaxund/ametone-livemusic` |

## Adding One

1. **Press Add Plugin** in Settings › Plugins.
2. **Enter where it is.** A package name from PyPI, a Git address or a zip link.
3. **Restart when it asks.** A server's first plugin loads at once. Later changes take effect at the next start:
   **Restart Now** in Settings › Plugins. Music that is playing goes on.

Or list them in the server's environment, separated by spaces (not commas), installed at every start when missing:

```yaml
    environment:
      AMETONE_PLUGINS: "https://github.com/sadigaxund/ametone-archive https://github.com/sadigaxund/ametone-livemusic"
```

A plugin is code that runs on your server with its permissions: add only ones you trust. Installs are allowed to
admins, and from other devices only with `AMETONE_ALLOW_PLUGIN_INSTALL=1` until an admin exists.

## Updates

Plugins never update by themselves. Every 12 hours the server looks for newer releases (GitHub releases or version
tags, or PyPI), and Settings › Plugins shows the new version with What's New and an **Update** button.
`AMETONE_NO_PLUGIN_UPDATE=1` stops the looking.

A plugin listed in `AMETONE_PLUGINS` without a version (a package name or a repo's address) gets the same **Update**
button, and the server keeps the release you picked through restarts. One listed with a version stays on it, and
**Remove** in its ⋮ menu is greyed out and says so: a package as `name==1.2.0`, a repo as a release's zip
(`https://github.com/<owner>/<repo>/archive/refs/tags/v1.2.0.zip`). Change the version there and restart: the server
installs it, then restarts once more by itself to use it.

To write your own: [Write a Plugin](writing-a-plugin.md).
