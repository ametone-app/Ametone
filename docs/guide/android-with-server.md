# Phone to a Server

The app plays your server's library and keeps songs for listening without it. The phone's own Music Folder stays, beside the
other lists.

## Connect

1. **Install the app.** Choose **On My Server** at the first start, or press **Connect** in Settings › Library later.
2. **Enter the server's address.**
3. **Sign in.** With your password or a code. **Connect a Device**, in Settings › Account of a device that is signed in,
   shows a code for 5 minutes.
4. **Add its other addresses.** With + in Settings › Library › **Server**: home first, internet second. The app uses the
   first that answers.

Behind Cloudflare Access, give the address its **Extra Headers**.

## Two Libraries

The phone and the server each keep their own playlists, Favorites and stats.

- **A song on both:** the phone's file plays, so nothing is streamed. The play counts on the server.
- **Upload:** **Upload and Add to…** and **Upload and Share**, in the menu of a song in the Music Folder.
- **Import:** runs on the server, with effects and sources.
- **Trash:** shows both, each song marked. Only an admin can empty the server's.

## Change Server

Open the ⋮ beside Server in Settings › Library and press **Change Server**. The app keeps the old one until the new one
works.

- **Downloads:** those from the old server are removed. The app says so first.
- **Changes not sent yet:** wait for the old server, and go there when you connect to it again.

Another address of the same server changes nothing on the phone.

- **[Without Internet](offline.md):** download songs, and what happens while the server is away.
- **[From Outside Your Home](https.md):** use the server when you are not at home.
