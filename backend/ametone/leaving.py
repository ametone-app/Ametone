"""Removing an account with everything that is its own: playlists, Shared lists and links, Favorites, plays, stats, pins,
Looks, picture. The music stays. The first admin's data is in the library's own files and is cleared there (SRV-39).
A part that fails stays noted in auth.json and is tried again until it is gone (SRV-47)."""
import glob
import os
import threading
import time

from . import accounts, adjusted, auth, fx_presets, import_queue, pins, playback, share_source, shares, stats, writeback
from .config import META_DIR, PLAYLISTS_DIR, db, log
from .details import pending
from .store import SIDECAR_LOCK, playlist_cover_path, playlist_sidecar_path, read_sidecar, write_sidecar

AGAIN = 600  # seconds between two tries
_one = threading.Lock()


def remove(uid: str) -> bool:
    """True when all of it is gone, False when some is tried again later. auth.AuthError when the account cannot go (the
    last admin, no such account). The sessions end first, so nothing is added while the rest goes."""
    auth.delete_user(uid, first=uid == accounts.primary_id())
    finish()
    return not any(e["id"] == uid for e in auth.leaving())


def _parts(uid: str, first: bool) -> dict:
    parts = {"imports": lambda: import_queue.stop(uid), "searches": lambda: pending.discard(uid), "playlists": lambda: _playlists(uid, first),
             "links": lambda: shares.delete_owner(uid, first, lambda token: adjusted.drop("share:" + token)),
             "stats": lambda: stats.drop(uid, first), "own": lambda: accounts.drop(uid), "adjusted": lambda: adjusted.drop("me:" + uid),
             "picture": lambda: auth.set_picture(uid, None), "player": lambda: playback.forget(uid)}
    if first:
        parts |= {"first": _first_data, "pins": pins.drop, "looks": fx_presets.drop}
    return parts


def finish() -> None:
    """Take away what removed accounts still have here. A part that fails is logged and does not keep the others."""
    with _one:
        for e in auth.leaving() if auth.enabled() else []:
            left = []
            for name, part in _parts(e["id"], bool(e.get("first"))).items():
                if e.get("left") is not None and name not in e["left"]:
                    continue
                try:
                    part()
                except Exception:
                    left.append(name)
                    log.exception("Removing an account: its %s stayed, tried again later", name)
            if left != e.get("left"):
                auth.still_leaving(e["id"], left)


def start() -> None:
    """At the start and every 10 minutes, for what stayed."""
    def loop() -> None:
        while True:
            try:
                finish()
            except Exception:
                log.exception("Removing accounts failed")
            time.sleep(AGAIN)
    threading.Thread(target=loop, daemon=True).start()


def _playlists(uid: str, first: bool) -> None:
    """The entry goes last, so a try that failed finds the playlist again."""
    if not PLAYLISTS_DIR:
        return
    for pl in db.list_playlists():
        if pl.get("owner") == uid or (first and not pl.get("owner")):
            pid = pl["id"]
            share_source.playlist_leaving(pid)
            for path in (playlist_sidecar_path(pid), playlist_cover_path(pid)):
                writeback.remove(path)
            adjusted.drop("playlist:" + pid)
            db.delete_playlist(pid)


def _first_data() -> None:
    """The first admin's Favorites and plays, in the tracks' sidecars (the Trash's too) and the index."""
    if not META_DIR:
        return
    for path in glob.glob(os.path.join(META_DIR, "*.json")):
        tid = os.path.basename(path)[:-5]
        with SIDECAR_LOCK:
            sc = read_sidecar(tid)
            if not sc or not (sc.get("favorite") or sc.get("favorite_at") or (sc.get("stats") or {}).get("play_count")):
                continue
            sc["favorite"], sc["stats"] = False, {"play_count": 0, "last_played": None}
            sc.pop("favorite_at", None)
            write_sidecar(tid, sc)
    db.clear_plays_and_favorites()
