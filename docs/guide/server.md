# Your Own Server

One server holds your music, and every phone, computer and browser plays from it. You need Docker.

## Install

[On My Server](install.md#on-my-server) has the short file. This one also protects the machine, for a server that is always
on.

1. **Save this as docker-compose.yml.** Set your music folder, and your user and group (`id -u` and `id -g` show them).

   ```yaml docker-compose.yml {7,10,11}
   services:
     ametone:
       image: sakhund/ametone:latest
       container_name: ametone
       restart: unless-stopped
       volumes:
         - ./music:/music
         - ./cache:/cache
       environment:
         PUID: "1000"
         PGID: "1000"
         SAVE_DIRECTORY: /music
       ports:
         - "8000:8000"
       security_opt:
         - no-new-privileges:true
       cap_drop: [ALL]
       cap_add: [CHOWN, SETUID, SETGID, DAC_OVERRIDE, FOWNER]
       logging:
         driver: json-file
         options:
           max-size: "10m"
           max-file: "3"
   ```

2. **Start it in the same folder.**

   ```sh
   docker compose up -d
   ```

## First Start

1. **Open it.** Go to `http://<server>:8000` in a browser on your home network.
2. **Find the setup code.** It is in the server's log, and new at every start.

   ```sh
   docker logs ametone
   ```

3. **Create the admin account.** From now on people sign in.

**Continue without accounts** runs the server with no sign-in, for your home network only. You can still make an admin later
in Settings › Account.

## Accounts

Add people in Settings › Users. Everyone hears the same music and has their own playlists, Favorites, plays and share
links.

- **Admin:** does everything, and is the only one who changes the server: people, plugins, storage and the Public Address.
- **Editor:** imports, edits and deletes songs.
- **Listener:** plays and shares. No Import, Trash or Unresolved.

The ⋮ beside a person has **Rename**, **New Password** and **Remove**.

### Your Own Account

In Settings › Account you change your picture, username and password.

- **Connect a Device:** shows a code that signs in a phone or another computer.
- **Signed-In Devices:** where you are signed in. Sign one out here.
- **Remove Account:** takes your playlists, Favorites, plays, stats and links off the server. The songs stay.

> **A removed account cannot be brought back.** Only a [backup](backup-and-restore.md) from before still has it.

## Update

```sh
docker compose pull
docker compose up -d
```

The end of Settings shows the version of the app you use and of the server. They may differ.

## The Two Folders

- **`/music`:** your library. The songs, and a hidden `.ametone` folder with everything else that is yours: details,
  playlists, accounts, stats.
- **`/cache`:** working files, plugins, and the id the apps know the server by.

Put the music on a large disk and the cache on an SSD if you have both. The music disk can then sleep: small edits wait on
the SSD, and favourite songs play from there. With one disk, keep them side by side.

## What the Lines Do

- **`PUID`, `PGID`:** the user and group who own the music folder. The server writes as this user.
- **`no-new-privileges`, `cap_drop`:** take away the rights a container does not need, so a mistake can do less harm.
- **`cap_add`:** gives back the few that the start needs, to hand the folders to your user.
- **`logging`:** keeps the log at 30 MB. Docker lets it grow forever otherwise.

Changed `PUID` or `PGID` later? Hand both folders over once:

```sh
sudo chown -R 1000:1000 music cache
```

## Without Compose

With Docker alone:

```sh
docker run -d \
  --name ametone \
  --restart unless-stopped \
  -p 8000:8000 \
  -v /path/to/music:/music \
  -v /path/to/cache:/cache \
  -e SAVE_DIRECTORY=/music \
  -e PUID=1000 \
  -e PGID=1000 \
  sakhund/ametone:latest
```

## From the Source

You need Python 3.11, Node.js 22 (or newer ones) and ffmpeg.

1. **Get the code.**

   ```sh
   git clone https://github.com/ametone-app/Ametone.git
   cd Ametone
   ```

2. **Build the web page.**

   ```sh
   cd frontend
   npm ci
   npm run build
   cd ..
   ```

3. **Install and start the server.** Start it from this folder, where it finds the page.

   ```sh
   pip install .
   python backend/main.py --save-dir ~/Music
   ```

## Next Steps

- **[From Outside Your Home](https.md):** reach the server from anywhere.
- **[Backups](backup-and-restore.md):** keep a copy of the music folder.
- **[Phone to a Server](android-with-server.md):** connect the Android app.
- **[All Settings](configuration.md):** cache sizes and everything else.
