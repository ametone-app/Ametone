# Cloudflare Tunnel

Gives your server an HTTPS address without opening a port. You need a domain on Cloudflare.

> **Create the admin account first,** from your home network ([First Start](server.md#first-start)). A server without
> accounts must never be reachable from the internet.

## Set It Up

1. **Create a tunnel.** In Cloudflare's Zero Trust dashboard, under Networks › Tunnels. Its public hostname points to
   `http://ametone:8000`.
2. **Save its token.** In a file named `.env` beside `docker-compose.yml`. Keep that file private.

   ```txt .env
   TUNNEL_TOKEN=paste-the-token-here
   ```

3. **Add the tunnel to docker-compose.yml.** Under `services`, beside `ametone`:

   ```yaml docker-compose.yml
     cloudflared:
       image: cloudflare/cloudflared:latest
       restart: unless-stopped
       command: tunnel --no-autoupdate run
       environment:
         TUNNEL_TOKEN: ${TUNNEL_TOKEN}
   ```

4. **Take the ports: lines out of ametone.** The tunnel reaches it without them, and nothing else can.
5. **Start it.**

   ```sh
   docker compose up -d
   ```

6. **Tell Ametone the address.** Enter it in Settings › Library › **Public Address**, so share links use it.

## Limit Login Attempts

Ametone slows down password guessing itself. A rule at Cloudflare stops a flood before it reaches your server. Add it under
Security › WAF › Rate limiting rules:

- **When:** URI Path starts with `/auth/`
- **Rate:** 20 requests per minute, per IP
- **Then:** Block for 10 minutes

## Share Links

Cloudflare can keep the songs of a shared playlist, so your server sends each one once and not to every guest. Add a rule
under Caching › Cache Rules:

- **When:** URI Path matches one of these:

  ```txt
  /share/*/api/audio/*
  /share/*/api/cover/*
  /share/*/api/playlist-cover
  ```

- **Then:** Eligible for cache
- **Edge TTL:** Use cache-control header if present

A song a guest already opened can keep playing from the cache after you end the link. To stop that too, purge
`your.domain/share/<name>/` under Caching › Configuration › Custom Purge.

## Cloudflare Access

Ametone's own sign-in is enough. If you put Access in front as well, its login page stops the Android app, the web client
and your guests. Pick one:

- **Let everybody through to Ametone:** a **Bypass** policy (Include: Everyone) for the whole address.
- **Only share links:** the same policy for `your.domain/share/*`.
- **Your apps:** a service token, entered as **Extra Headers** for the address in Settings › Library.
