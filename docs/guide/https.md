# From Outside Your Home

To reach your server from anywhere you need an HTTPS address. Over plain HTTP, others could read your password on the way.

> **Create the admin account first,** from your home network ([First Start](server.md#first-start)). A server without
> accounts must never be reachable from the internet.

## Three Ways

- **[Cloudflare Tunnel](cloudflare.md):** for you and your guests. You need a domain on Cloudflare. No open ports, but the
  traffic passes through Cloudflare.
- **[Tailscale](#tailscale):** for your own devices only. Nothing is public. The easiest one.
- **[Your Own Domain](#your-own-domain):** for you and your guests. You open two ports on your router, and nobody stands in
  between.

## Tailscale

1. **Install Tailscale.** On the server and on your devices.
2. **Run this on the server.**

   ```sh
   tailscale serve --bg 8000
   ```

3. **Open the address it prints.** Such as `https://server.your-tailnet.ts.net`.

## Your Own Domain

1. **Point a name at your home.** An A record of your domain, or a free dynamic DNS name if your address changes.
2. **Forward ports 80 and 443.** On your router, to the server.
3. **Save this as Caddyfile.** Beside `docker-compose.yml`, with your name in it. Caddy gets the certificate by itself.

   ```txt Caddyfile
   music.example.com {
       reverse_proxy ametone:8000
   }
   ```

4. **Add Caddy to docker-compose.yml.** Under `services`. Take the `ports:` lines out of `ametone`.

   ```yaml docker-compose.yml
     caddy:
       image: caddy:2
       restart: unless-stopped
       ports:
         - "80:80"
         - "443:443"
       volumes:
         - ./Caddyfile:/etc/caddy/Caddyfile:ro
         - ./caddy-data:/data
   ```

5. **Start it.** With `docker compose up -d`, then open `https://music.example.com`.

Without Docker, use `reverse_proxy localhost:8000`.

## After That

- **Public Address:** enter the new address in Settings › Library, so share links use it.
- **Your apps:** add it beside the home address, in Settings › Library. They use whichever answers.
- **The proxy's log:** can hold addresses that open a song or a shared list. Keep it private, or turn it off.

## At Home

- **The Android and Linux apps:** work fully over plain HTTP.
- **A browser:** needs HTTPS for downloads, for installing the page as an app and for the lock screen's buttons.
