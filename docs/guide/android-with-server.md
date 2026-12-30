# Android App With a Server

The app shows your server's library and downloads songs for listening without it. The phone's own Music Folder stays beside
it among your lists (the icon beside Library opens them).

1. Install the app ([Android App](android.md)) and open Settings › Library › Server › **Connect** (or the sign-in screen at the first start).
2. Enter the server's address. With sign-in on, sign in with your password, or **Use a Code**: on a signed-in device
   open Settings › Account › **Connect a Device** and type the code it shows (it lasts 5 minutes).
3. Add the server's other addresses in Settings › Library › **Proxies** with the + (home first, internet second); the app uses the first
   that answers. Behind Cloudflare Access, give an address its **Extra Headers**.

To use another server, open the ⋮ beside Server in Settings › Library and press **Change Server**. The app stays on the one it has until the new one
worked. Offline copies from the old server are removed from the phone, and the app says so first. Changes still waiting
for the old server are kept for it and sent when you go back to it. Another address of the same server changes nothing
on the phone: it joins the list of addresses.

**Import** runs on the server, with effects and source plugins. Tracks in the phone's Music Folder can be uploaded to
the server from their menu (**Upload and Add to…**, **Upload and Share**).

**Two libraries:** the phone's and the server's each keep their own playlists, Favorites and stats. An upload sends the
song alone. While you are connected, a song that is also on the server counts there, wherever you play it; a song only
on the phone counts on the phone. When both hold the same audio, the phone's file plays and nothing is streamed.

**Trash:** songs deleted on the server and on the phone are listed together, each marked. Empty Trash says how many go
where; who is no admin on the server empties only the phone's.

**Offline:** Settings › Storage & Offline lists what is downloaded. **Download** in the menu of a song, playlist, album or artist keeps it in the app; **Smart Downloads** adds Favorites, the most played and the newest by itself. The filter Downloaded shows what is on the phone in any list. A blue arrow marks a track that is on the phone, an orange one a track that waits for space, Wi-Fi or the server. When the budget is full, the end of the bar turns orange and Waiting says how much is missing. Lowering the budget asks first when that removes 500 MB or more. Downloads pause while the phone has 1 GB free or less.
A track downloaded with its playlist, album, artist or Favorites says so in
its menu ("Downloaded with …"); to remove it, remove the download of that list or take the track out of it. While
the server is away the app plays what it keeps and sends your changes (Favorites, plays, edited details, playlists, pins, Looks, Shared lists, the Trash) by itself later, also when you close the app in between. When the same detail of a track was changed in two places, the last edit wins. The app does not wait for the server when it opens: it shows
your library as last seen at once and checks the server behind it.

**Playback** is shared by the devices of one account: start on the computer, skip and pause from the phone, or bring the music
to the phone with Play On › This device. See [Several Devices, One Player](server.md#several-devices-one-player). While the server is away every
player button works on the phone alone, and Play goes on from the position on screen. If two devices played meanwhile,
the one where you pressed Play last goes on when the server is back.

**Several people on one account:** turn on Settings › Playback › **Standalone** on a device that should have its
own player, for example a TV at home or a car. It then plays its own music, and neither stops nor is stopped by your
other devices. Playlists and Favorites stay shared, and its listening still counts in your stats. To control it
from another device, see [One Device as the Remote](server.md#one-device-as-the-remote).

## On a TV

The app runs on Android TV and Fire TV, best with a server, since a TV may have no folder picker.

1. Install the app's file on the TV and open it. Enter the server's address and use **Use a Code** (step 2 above): it is
   the least typing.
2. Move with the remote. What is selected has a white outline.

| Key | Does |
|---|---|
| Arrows | Move the selection. From a track, Right goes to its heart and ⋮ |
| OK | Plays or presses. Hold it on a track for its menu |
| ☰ Menu | Opens the full player. Again: closes it and selects the bar at the bottom (Right goes to ×) |
| Back | Closes a menu or the full player, the music plays on. Then goes back a page |

**Search:** press OK on the search field to type, then Search on the TV's keyboard, or Back and Down, for the first
result. **Seek bar:** press OK on it, move with Left and Right, press OK again.

A small stick has little memory, so the background and rain start off there. Settings › Display turns them on. If
it is still slow, turn on **Performance Mode** at the top of Display: no blur and no animations either. If Ametone closes right after it opens, open it again: that one time it starts without them.

Your phone or a browser signed in to the same account also works as the remote: turn on Settings › Playback ›
**Standalone** on the TV, then pick the TV in the phone's Play On list. See [One Device as the Remote](server.md#one-device-as-the-remote).

The server needs HTTPS to be reached from outside your home: [Reaching the Server From Outside](cloudflare.md).
