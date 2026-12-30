"""Removing an account with everything that is its own: playlists, Shared lists and links, Favorites, plays, stats, pins,
Looks, picture. The music stays. The first admin's data is in the library's own files and is cleared there (SRV-39)."""
import glob
import os

from . import accounts, adjusted, auth, fx_presets, import_queue, pins, playback, share_source, shares, stats, writeback
from .config import META_DIR, PLAYLISTS_DIR, db, log
from .details import pending
from .store import SIDECAR_LOCK, playlist_cover_path, playlist_sidecar_path, read_sidecar, write_sidecar


def remove(uid: str) -> None:
    """auth.AuthError when it cannot go (the last admin, no such account). The sessions end first, so nothing is added
    while the rest goes; a part that fails is logged and does not keep the others."""
    first = uid == accounts.primary_id()
    auth.delete_user(uid)
    parts = [lambda: import_queue.stop(uid), lambda: pending.discard(uid), lambda: _playlists(uid, first),
             lambda: _links(uid, first), lambda: stats.drop(uid, first), lambda: accounts.drop(uid),
             lambda: adjusted.drop("me:" + uid), lambda: auth.set_picture(uid, None), lambda: playback.forget(uid)]
    if first:
        parts += [_first_data, pins.drop, fx_presets.drop]
    for part in parts:
        try:
            part()
        except Exception:
            log.exception("Removing an account: a part of its data stayed")


def _playlists(uid: str, first: bool) -> None:
    if not PLAYLISTS_DIR:
        return
    for pl in db.list_playlists():
        if pl.get("owner") == uid or (first and not pl.get("owner")):
            pid = pl["id"]
            share_source.playlist_leaving(pid)
            db.delete_playlist(pid)
            for path in (playlist_sidecar_path(pid), playlist_cover_path(pid)):
                writeback.remove(path)
            adjusted.drop("playlist:" + pid)


def _links(uid: str, first: bool) -> None:
    for token in shares.delete_owner(uid, first):
        adjusted.drop("share:" + token)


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
