# Web Client

Ametone's web page on a host of your choice, such as Cloudflare Pages or GitHub Pages. It asks for your server's address and
signs in there.

1. **Get the code.**

   ```sh
   git clone https://github.com/ametone-app/Ametone.git
   cd Ametone/frontend
   ```

2. **Build the page.** You need Node.js 22 or newer.

   ```sh
   npm ci
   npm run build:client
   ```

3. **Upload it.** The folder is `dist-client`.
4. **Open it.** Enter your server's address and sign in.

> **The server needs an HTTPS address.** A page on HTTPS cannot reach a plain `http` one.

Behind Cloudflare Access the page cannot sign in: let Ametone through as [described here](cloudflare.md#cloudflare-access).

- **[From Outside Your Home](https.md):** give the server an HTTPS address.
- **[API Only](api-only.md):** turn off the page at the server's own address.
