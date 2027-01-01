# Backups

Everything that is yours is in the music folder. Copy that one folder and you can start again anywhere.

## What to Copy

- **The music folder:** with its hidden `.ametone` folder. It has your songs, details, playlists, accounts, stats, share
  links and settings.
- **The cache folder:** you do not need it. The server makes it anew.

## Make a Copy

Stop the server, copy, and start it again:

```sh
docker stop -t 60 ametone
cp -a music /path/to/backup/
docker start ametone
```

You can also copy while it runs, for example with restic, Borg or snapshots. Small edits wait up to 15 minutes before
they are written, so the last few may be missing. **Library Changes** in Settings › Server Storage says Saved when all
is written; press it to see what waits, and why something could not be written.

## Restore

1. **Put the music folder in its place.** Its owner is the user from `PUID` and `PGID`.

   ```sh
   sudo chown -R 1000:1000 music
   ```

2. **Start the server.** Your accounts, playlists and stats are there.
3. **Connect your apps again** and add your plugins again. Plugins in `AMETONE_PLUGINS` come back by themselves.

Songs the apps had downloaded from the server are downloaded again. To skip step 3, also copy `server_id` and `plugins` from
the cache folder and put them back before you start the server.

A song whose file is missing stays in the library, marked "File not found", and is fine again when the file is back.

## When Something Is Damaged

- **Nobody can sign in:** `.ametone/auth.json` cannot be read, so the server lets nobody in. Fix the file's owner or restore
  it.
- **Another file cannot be read:** the server renames it to `<name>.unreadable-<date>` and goes on without it.
- **Stats:** the server goes on from its newest copy. Copies are in `.ametone/stats/copies`, one a day for a week and one a
  month for a year. To use another, stop the server and save it as `.ametone/stats/stats.json`.

To start your stats over on purpose, stop the server and delete `.ametone/stats`. It holds everyone's.

## The Apps

- **With a server:** there is nothing to copy.
- **Linux app with a folder:** copy the folder, as above.
- **Android app on its own:** copy the music, and press **Export** in Settings › Library.
