import { TOO_OLD } from "./app/olderBrowsers"; // first: functions an older browser lacks
import { desktop } from "./app/desktop";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { APP_BUILD, REMOTE_PAGE } from "./app/appBuild"; // first: marks the page as the app before anything reads it
import "./app/fontScale"; // the phone's Font Size as a zoom of the whole page, before the first paint
import "./styles/fonts.css";
import "./styles/theme.css";
import "./styles/app.css";
import "./styles/glass.css";
import "./styles/glass-parts.css";
import "./styles/ink.css";
import "./styles/hints.css";
import "./styles/toolbar.css";
import "./styles/capsule.css";
import "./styles/player-frame.css";
import "./styles/study.css";
import "./styles/keys.css";
import "./styles/performance.css";
import { App } from "./app/App";
import { TooOld } from "./app/TooOld";
import { GUEST } from "./app/guest";
import { startFadeEdges } from "./app/fadeEdges";
import { GuestApp } from "./features/guest/GuestApp";
import { ErrorBoundary } from "./app/ErrorBoundary";
import { registerServiceWorker } from "./app/registerSw";
import { startPlayerLive } from "./features/backdrop/playerLive";
import { startOffline } from "./features/offline/sync";
import { takeSharedLink } from "./app/shareTarget";
import { applyStartView } from "./features/library/startView";
import { applyUiScale } from "./app/uiScale";
import { PHONE, serverLink, setServerLink } from "./api/server";
import { startAndroidBackup } from "./api/local/androidBackup";
import { phoneDoc } from "./api/local/db";
import { toastError } from "./app/toast";
import { loadPickers } from "./api/local/pickers";
import { noteMissingPictures } from "./api/noPicture";
import { flingSheets } from "./app/sheetFling";
import { startSteadyPress } from "./app/steadyPress";
import { warmSheets } from "./app/warmSheets";
import { watchAddresses } from "./api/addresses";
import { pushExtraHeaders } from "./api/extraHeaders";
import "./features/player/addressMove";
import { installAndroidBack } from "./app/androidBack";
import { pauseOffScreen } from "./features/download/preview/background";
import { unplugged } from "./app/sounds";
import { bindUnplugged } from "./features/player/nativePlayback";
import { installOpenLinks } from "./app/openLinks";
import { startLeftSignIns } from "./app/leftSignIns";

noteMissingPictures();
flingSheets();
warmSheets();
startSteadyPress();
applyUiScale(); // before the first paint, so the UI never jumps size
// The Android app opens on the phone's own library until a server is connected.
if (APP_BUILD && !serverLink().base) setServerLink({ base: PHONE });
// The app: use the first of the server's addresses that answers.
if (APP_BUILD) pushExtraHeaders(); // before the first request to any address
watchAddresses();
if (REMOTE_PAGE) startLeftSignIns(); // a server that did not hear of signing out yet
if (APP_BUILD) startAndroidBackup();
if (APP_BUILD) phoneDoc().catch((e: Error) => toastError(e.message)); // toast-passthrough: docStore.ts says it // the phone's folders and upload links are read synchronously later
if (APP_BUILD) void loadPickers(); // what needs a missing system picker is disabled
if (!APP_BUILD && !GUEST) takeSharedLink(); // a link shared to the installed app opens the Import tab (before the router reads the hash)
if (!GUEST) applyStartView(); // the Library view chosen in Settings › Display

const root = document.getElementById("root");
if (!root) throw new Error("#root missing");
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      {TOO_OLD ? <TooOld /> : GUEST ? <GuestApp /> : <App />}
    </ErrorBoundary>
  </StrictMode>,
);

startFadeEdges(); // a scroller's faded edge grows with what is hidden past it
if (!GUEST) pauseOffScreen();
if (!GUEST) startPlayerLive(); // a track with no analysis is measured as it plays
if (!APP_BUILD && !GUEST) registerServiceWorker();
// The Android app has no service worker; the offline engine still keeps copies, played by the player itself
// (features/offline/appCopy.ts). It plans nothing in the phone's own library (filesHere).
if (APP_BUILD) startOffline();
if (APP_BUILD) bindUnplugged(unplugged);
if (APP_BUILD) installAndroidBack(); // the native Back asks the page first
if (APP_BUILD || desktop) installOpenLinks(); // what the system hands over: share links, audio files
// Waydroid draws text inside a blurred layer at half size, so the blur is off there (app.css).
if (/WayDroid/i.test(navigator.userAgent)) document.documentElement.dataset.waydroid = "";
