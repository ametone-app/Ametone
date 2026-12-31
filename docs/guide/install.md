# Install

Choose where your music is. You need only one of these, and you can add another later.

## On My Phone

Android, without a server or an account.

<!-- show: phone-library -->

1. **Get the app.** It is coming to Google Play.

   <!-- show: google-play -->

2. **Choose On This Phone.** Pick the folder with your music. Ametone reads what is in it.
3. **Press a song.** It plays. The rest is there when you want it.

- **[Android App](android.md):** bring in more music, change the folder, backups.

## On My Computer

Linux. The app brings everything it needs.

1. **Download the AppImage.** It is in the [newest release](https://github.com/ametone-app/Ametone/releases/latest)
   and runs on most Linux systems.
2. **Start it.**

   ```sh
   chmod +x Ametone-*.AppImage
   ./Ametone-*.AppImage
   ```

3. **Choose This Computer.** Pick your music folder. The library opens.

- **[Linux App](desktop.md):** Flatpak, Nix, and where the app keeps its files.

## On My Server

One library for every device in the house. You need Docker.

1. **Save this as docker-compose.yml.** Change `./music` to your music folder, and the two
   numbers to its owner (`id -u` and `id -g` show yours).

   ```yaml docker-compose.yml {8,12,13}
   services:
     ametone:
       image: sakhund/ametone:latest
       restart: unless-stopped
       ports:
         - "8000:8000"
       volumes:
         - ./music:/music
         - ./cache:/cache
       environment:
         SAVE_DIRECTORY: /music
         PUID: "1000"
         PGID: "1000"
   ```

2. **Start it in the same folder.**

   ```sh
   docker compose up -d
   ```

3. **Make your account.** Open `http://localhost:8000`. It asks for a code that only the server knows. This shows it:

   ```sh
   docker compose logs ametone
   ```

- **[Your Own Server](server.md):** accounts, updates, and running it without Docker.
- **[Phone to a Server](android-with-server.md):** connect the Android app.
