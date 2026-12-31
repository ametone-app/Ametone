# Phone to a Server

The app shows your server's library and downloads songs for listening without it. The phone's own Music Folder stays beside
it among your lists; the icon beside Library opens them.

## Connect

1. **Install the app.** Then open Settings › Library › Server › **Connect**, or choose the server at the first start.
2. **Enter the server's address.** With accounts on, sign in with your password or with **Use a Code**: on a device that is
   signed in, open Settings › Account › **Connect a Device** and type the code it shows. It lasts 5 minutes.
3. **Add its other addresses.** Settings › Library › **Server**, with the +: home first, internet second. The app uses the
   first that answers. Behind Cloudflare Access, give an address its **Extra Headers**.

To be reached from outside your home, the server needs HTTPS: [From Outside Your Home](https.md).

## Two Libraries

The phone's and the server's each keep their own playlists, Favorites and stats.

- **Upload:** **Upload and Add to…** and **Upload and Share**, in the menu of a track in the Music Folder. An upload sends
  the song alone.
- **Plays:** while you are connected, a song that is also on the server counts there, wherever you play it. A song only on
  the phone counts on the phone.
- **The same song on both:** the phone's file plays, and nothing is streamed.
- **Trash:** songs deleted on the server and on the phone are listed together, each marked. Empty Trash says how many go
  where. Who is no admin on the server empties only the phone's.

**Import** runs on the server, with effects and source plugins.

## Without the Server

The app keeps songs for listening anywhere: [Without Internet](offline.md).

## Change Server

Open the ⋮ beside Server in Settings › Library and press **Change Server**. The app stays on the one it has until the new
one worked.

- **Offline copies:** those from the old server are removed from the phone, and the app says so first.
- **Changes still waiting:** are kept for the old server and sent when you go back to it.
- **Another address of the same server:** changes nothing on the phone. It joins the list of addresses.
