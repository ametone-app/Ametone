# Computer to a Server

The Linux app shows your server's library. Imports and effects run on the computer, and the finished track is sent to the
server.

## Connect

1. **Install the app.** [Linux App](desktop.md)
2. **Choose Ametone Server at the first start.** Later: Settings › Library › Connect to Server, or Location when the app
   uses a folder.
3. **Type the server's address.** Behind a login proxy (Cloudflare Access), open **Extra Headers** and add what it asks for.
   The Cloudflare Access preset fills in the header names.
4. **Sign in.** With your name and password, or with a code from a device that is signed in: Settings › Account ›
   **Connect a Device** there.

The Library opens, and the computer stays signed in. When something is wrong, the dialog says what, and nothing is changed
before it worked. When the server signs the computer out, because the password changed or the device was removed, the app
asks again by itself.

What you can do is what your account may do on that server.

## More Addresses

Add the same server's other addresses under Settings › Library › **Proxies**: home first, internet second. The app uses the
first that answers and moves back home when it can. Extra headers can also come from a file:
[Set Up From Files](setup-from-files.md).

To use a different server, remove the addresses, then connect to the new one.

## Without the Server

The computer keeps songs for listening anywhere: [Without Internet](offline.md).
