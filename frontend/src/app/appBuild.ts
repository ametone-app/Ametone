/** The app build (`VITE_APP=1 npm run build`): the page bundled into the Android app. It talks to a server by address
 *  (api/server.ts) and has no service worker. */
export const APP_BUILD = !!import.meta.env.VITE_APP;

/** The app for Google Play (`VITE_PLAY=1` with VITE_APP): Internet Archive as the only source, no Settings › Plugins (PHN-54). */
export const PLAY_BUILD = !!import.meta.env.VITE_PLAY;

/** The one source of that build, and whether an address is its. */
export const PLAY_SOURCE = "archive";
export const playLink = (url: string) => { try { return /(^|\.)archive\.org$/i.test(new URL(url).hostname); } catch { return false; } };

/** The web client build (`npm run build:client`): the full web app on any static host. Like the app it asks for the server's
 *  address and signs in by token. */
export const CLIENT_BUILD = !!import.meta.env.VITE_CLIENT;

/** The page talks to a server at another address (the app or the web client). */
export const REMOTE_PAGE = APP_BUILD || CLIENT_BUILD;

if (REMOTE_PAGE) (globalThis as { __AMETONE_APP__?: boolean }).__AMETONE_APP__ = true;
