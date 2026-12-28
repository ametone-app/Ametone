# Queue evidence

Use the [active plan](../plan.md#open) for scope and order. Reproduce with a temporary demo, a fresh browser profile and muted audio. The reference build used Chromium at 390 × 844 with touch emulation and 1366 × 850 on a computer. Real phone motion, packaged apps and audio fidelity need separate checks.

## Recovery

- Give two disposable destinations newer contents and a writeback journal with timestamps 60 seconds earlier. Use an inline text entry and a staged picture entry. Run `writeback.configure`, then flush. JSON stayed new but the picture reverted. Compare both branches in `backend/ametone/writeback.py` under SRV-38.
- Queue a file update with a runner that raises a temporary OSError. Flush counted it as done, removed the job and cleared the journal. Check both exceptions and a false tagging result from `store.sync_pending_file`. Restart with a working runner and verify only the latest edit reaches the file.
- Partial saves need fault injection. In `store.record_saved_track`, exceptions during sidecar or index writing are logged before returning the filename to `routes/download.py`. Fail each step separately. Check the file, the index, the capsule and recovery after restart.
- For backup readiness compare waiting, failed and successful flushes with the [backup guide](../guide/backup-and-restore.md). A live copy can miss queued changes.

## Offline study

Load Study online in a new context, wait for service worker registration, reload online, disconnect, reload and start the first session. The clock worker request failed. Both timers stayed at 25:00 across three samples 1.3 seconds apart. Online they showed 24:59, 24:58 and 24:57. Check `frontend/public/sw.js` asset pruning against the build output and the worker created on Start in `features/study/session.ts`. STY-04 keeps a restored session paused.

## Access

The role classifier in `backend/ametone/app.py` defaults to Listener. This is preventive hardening. Preserve the passing `roles_check.py`, `news_check.py` and `writeback_race_check.py` guards. Compare the route inventory to ROL-05 and test setup, guest and media exceptions. Check `desktop/main.js` window isolation and IPC origin checks in a packaged build.

## Speed

Expand the demo library response in memory with unique numeric IDs and track keys. Block cover requests and use a fresh touch context per size with service workers disabled. Count DOM elements and observe long tasks during cold navigation to Library.

| Tracks | Elements | Longest task |
| ---: | ---: | ---: |
| 32 | 1,454 | 185 ms |
| 320 | 8,742 | 574 ms |
| 960 | 24,742 | 1,338 ms |

These are single startup samples. Measure repeated presses separately. Check `useVisible.ts`, `TrackList.tsx` and `KeptPages.tsx` for mounting and retention. The main script measured 1,518 kB or 483 kB gzip. Check coverage before splitting. Verify new chunks survive offline reloads.

For reorder, filter 10,000 string IDs against the same IDs in reverse order. Five isolated Node runs gave medians of 113 ms with repeated includes and 1.2 ms including Set construction. Verify missing-track order and refusal rollback in the UI.

## Interaction

- In Browse the first Favorite button measured 24 × 24 at center (333, 449). Hit testing 15 px above missed it and 21 px right reached More. Check actual hit areas in `TrackRow.tsx` and `styles/app.css`, including adjacent controls (VIS-16).
- Compare `FullPlayer.tsx` Minimize with `MiniBar.tsx` and `NowPlayingPanel.tsx` Close. In `playback.ts`, closing clears playback history, queue and resume state and can close other devices. Check newer playback before offering Undo.
- For Search Details mix checked and unchecked results. Compare `ManyDialog.tsx` and `backend/ametone/details/pending.py`. Save drops unselected results and Discard drops the pending list. Verify both preserve unrelated results and the editor's own entry.

## Settings search

The phone page measured 5,224 px tall. Account began at 4,670 px. The approved design puts a magnifier and “Find a setting” beside the heading on both sizes. Keep the computer index. The player in the computer mockup reflects playback state only. Use the app's tokens and controls.

| Screen | Before | Approved mockup |
| --- | --- | --- |
| Phone | [Settings](phonesettings.jpg) | [Find a setting](phonefind.jpg) |
| Computer | [Settings](desksettings.jpg) | [Find a setting](deskfind.jpg) |
