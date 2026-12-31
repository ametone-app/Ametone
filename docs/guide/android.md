# Android App

On its own, the Android app is a player and tag editor for one Music Folder on the phone: no server, no account.

## Start

<!-- show: phone-library -->

1. **Get the app.** Ametone is coming to Google Play. It cannot be downloaded there yet.
2. **Choose On This Phone.** Pick the folder with your music. **Look Around First** leaves it for later: Library ›
   **Choose Music Folder**.
3. **Take the songs in.** The app reads the files and their tags. The small mark under the tabs turns amber: press it and
   choose **Add**, **Review** or **Review Later**.

On a device without a folder picker, such as a Fire TV, On This Phone is greyed: connect to a server instead
([On a TV](keys.md#on-a-tv)).

## Bring In More Music

The **Import** tab has three ways:

- **This Phone:** search the music already on the phone. Turn **Music Only** off to find recordings and other sounds too.
  Other apps' own folders, such as WhatsApp's, are never searched.
- **Files:** choose one file or several.
- **Choose Folder:** a whole folder with its subfolders. Android does not offer the main Download folder; pick a folder
  inside it.

One file opens in the editor, and a copy with your details goes into the Music Folder. Several ask whether to **Add**,
**Review** or **Review Later**. **Delete After Import** removes the original once its copy is in.

Import's player pauses when you leave the app.

## Open a Song From Another App

Tap an audio file in a file manager or a chat and choose Ametone. It plays at once and is not added to anything. The
Import button beside the title opens it in Import.

## Links

With a server that has a source plugin, paste a link into the Search field, or share it to Ametone from another app's
share menu. It opens in Import. With a song still open there, Ametone asks before it replaces it.

Android may also suggest **Import to Ametone** in the share menu; it chooses these by what you use. The same entry in the
app icon's long-press menu opens Import.

## Another Music Folder

Press Settings › Library › **Change Folder**. When songs of the old folder are not in the new one, the app asks:

- **Move:** their files come along.
- **Leave:** they stay where they are and leave the Library. Their plays, Favorite and playlist places come back when the
  app finds the files again.

## Trash and Backup

Deleted tracks wait 30 days in the Music Folder's hidden `.trash` folder.

Android's own backup keeps the app's library: playlists, Favorites, plays and tag edits. Settings › Library › Backup ›
**Export** also saves it to a file. The music files are yours to back up.

## With a Server

Effects, links and search need one: [your own server](android-with-server.md), or a server
[without a library](android-with-plugin-only-server.md) just for imports.
