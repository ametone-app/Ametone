# From Outside Your Home

Ametone itself speaks plain HTTP. HTTPS comes from what you put in front of it, so you are not tied to any service.

## When You Need It

- **From outside your home:** always. Over plain HTTP your password and session cross the internet unencrypted.
- **In a browser at home:** for downloads, installing to the home screen, lock-screen controls and the share sheet.
  Browsers allow them only on secure addresses.
- **In the Android and Linux apps at home:** not needed. They have all of it over plain HTTP.

**Create the admin account first**, from your home network ([First Start](server.md#first-start)). A server with no account
must never be reachable from the internet.

## Three Ways

| Way | Reachable by | You need |
|---|---|---|
| [Cloudflare Tunnel](cloudflare.md) | Anyone, at your domain | A domain on Cloudflare. No open ports; traffic passes through Cloudflare |
| [Tailscale](#tailscale) | Your own devices only | Tailscale on the server and your devices. Nothing public |
| [Your own domain](#your-own-domain) | Anyone, at your domain | Ports 80 and 443 forwarded to the server, and a name pointing at your public IP |

## Tailscale

On the server's machine, with Ametone on port 8000:

```sh
tailscale serve --bg 8000
```

It prints an address like `https://server.your-tailnet.ts.net`, with a real certificate. Open that on any device in your
tailnet.

## Your Own Domain

1. **Point a name at your public IP.** A domain you own (an A record), or a free dynamic-DNS name if your IP changes.
2. **Forward ports 80 and 443** on your router to the server.
3. **Put Caddy in front of Ametone.** It gets and renews the certificate by itself. Save this beside `docker-compose.yml`:

   ```txt Caddyfile
   music.example.com {
       reverse_proxy ametone:8000
   }
   ```

   In `docker-compose.yml`, give `ametone` no `ports:` and add this service:

   ```yaml docker-compose.yml
     caddy:
       image: caddy:2
       restart: unless-stopped
       ports: ["80:80", "443:443"]
       volumes:
         - ./Caddyfile:/etc/caddy/Caddyfile:ro
         - ./caddy-data:/data
   ```

   Without Docker, use the same `Caddyfile` with `reverse_proxy localhost:8000`.
4. **Open it.** `https://music.example.com`

Ametone reads the visitor's address from the proxy (`X-Forwarded-For`, or Cloudflare's own header), so its limits on
guessing passwords count each visitor separately. It believes those headers only from a proxy on the same machine or home
network.

## After Any of Them

- **Public Address:** in Settings › Library, enter the HTTPS address, so copied share links use it.
- **Proxies:** in Settings › Library (**Server** in the Android app), add the HTTPS address beside the home one. The apps
  use whichever answers.
- **Plugins:** install from the server's own machine, or by an admin when sign-in is on; never by a visitor through the
  proxy.
- **The proxy's own log:** writes down whole addresses, and some of them open something: a share link's address, and the
  `key=` in the addresses the apps load music and covers from. Keep that log to yourself, keep it short, or turn it off.
  Ametone's own log leaves the keys out.
