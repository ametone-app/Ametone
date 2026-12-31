# Install

Choose where your music is. You need only one of these, and you can add another later.

## On My Phone

Android, without a server or an account.

<!-- show: phone-library -->

1. **Get the app.** Ametone is coming to Google Play. It cannot be downloaded there yet.
2. **Choose On This Phone.** Pick the folder with your music. Ametone reads what is in it.
3. **Press a song.** That is all. Playlists, tags and downloads are there when you want them.

[More about the Android app](android.md)

## On My Computer

Linux. The app brings everything it needs.

1. **Download the AppImage.** One file that runs on most Linux systems. It is in the
   [newest release](https://github.com/sadigaxund/Ametone/releases/latest), with a Flatpak. There is a Nix package too.
2. **Start it.**

   ```sh
   chmod +x Ametone-*.AppImage
   ./Ametone-*.AppImage
   ```

3. **Choose This Computer.** Pick your music folder. The library opens.

[Flatpak, Nix and where the app keeps its files](desktop.md)

## On My Server

One library for every device in the house. You need Docker.

1. **Save this as docker-compose.yml.** Change `./music` to your music folder, and the two numbers to its owner.

   ```yaml docker-compose.yml {8,12,13}
   services:
     ametone:
       image: sakhund/ametone:latest
       restart: unless-stopped
       ports:
         - "8000:8000"
       volumes:
         - ./music:/music   # your music folder
         - ./cache:/cache   # working files, its own folder
       environment:
         SAVE_DIRECTORY: /music
         PUID: "1000"       # the owner of the music: id -u
         PGID: "1000"       # the group: id -g
   ```

2. **Start it in the same folder.**

   ```sh
   docker compose up -d
   ```

3. **Make your account.** Open `http://localhost:8000`. It asks for a code that only the server knows. This shows it:

   ```sh
   docker compose logs ametone
   ```

[Accounts, updates and everything else about the server](server.md)
