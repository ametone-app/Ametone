# API Only

A server that answers the apps and shows no web page at its address. Shared playlists still open for guests, and
the [web client](web-client.md) can bring the page from another host.

1. **Add one line.** To the `docker-compose.yml` of [your server](server.md).

   ```yaml docker-compose.yml {3}
   environment:
     SAVE_DIRECTORY: /music
     SERVE_UI: "0"
   ```

2. **Start it.** With `docker compose up -d`.
3. **Make your account in an app.** The setup card shows in the first app that connects from your home network. The code is
   in the server's log.

You can also [make the account from a file](setup-from-files.md).

## Write Your Own Client

- **`AMETONE_API_DOCS=1`:** turns on the API pages at `/docs`, `/redoc` and `/openapi.json`.
- **`/config`:** has `api` and `features`. `api` goes up only when a change breaks older clients. Check both.
