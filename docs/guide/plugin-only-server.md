# Plugin-Only Server

A server without a music folder. It does the work of an import and sends the finished file back to you.

- **It does:** effects, previews, links and search.
- **In a browser:** the finished song is downloaded.
- **In the Android app:** it goes into the phone's Music Folder.
- **It keeps:** nothing but its working files.

## Set It Up

1. **Save this as docker-compose.yml.** It is the usual file without a music folder.

   ```yaml docker-compose.yml
   services:
     ametone:
       image: sakhund/ametone:latest
       restart: unless-stopped
       ports:
         - "8000:8000"
       volumes:
         - ./cache:/cache
       environment:
         PUID: "1000"
         PGID: "1000"
   ```

2. **Start it.**

   ```sh
   docker compose up -d
   ```

3. **Open it and make your account.** As on [any server](server.md#first-start).
4. **Add plugins.** In Settings › Plugins ([Plugins](plugins.md)).

The safety lines of [Your Own Server](server.md#install) work here too.

## Let Others Use It

Add them in Settings › Users. They are Editors: there is nothing to listen to, so there are no Listeners. Each finished song
goes to the person who made it.

- **[Phone to a Plugin-Only Server](android-with-plugin-only-server.md):** connect the Android app.
- **[From Outside Your Home](https.md):** reach it over HTTPS.
