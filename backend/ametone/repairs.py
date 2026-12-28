"""Saved tracks whose audio is in the music folder but whose record could not be written (SRV-44): kept in the cache with
all that the record needs, shown in the capsule, done again by Retry, at the start and before Look for New Files."""
from __future__ import annotations

import json
import logging
import os
import threading
import time
import uuid
from typing import Optional

from . import accounts, folder, writeback
from .config import CACHE_ROOT

log = logging.getLogger("ametone.repairs")

SAYS = "The song is saved, but not in your library yet. Press Retry at the top."


class NotRecorded(Exception):
    """The audio is there, its record is not. The text is for the user."""

    def __init__(self) -> None:
        super().__init__(SAYS)


_lock = threading.RLock()
_items: Optional[list] = None


def _file() -> str:
    return os.path.join(CACHE_ROOT, "repairs.json")


def _all() -> list:
    global _items
    if _items is None:
        try:
            with open(_file(), encoding="utf-8") as fh:
                _items = list(json.load(fh))
        except (OSError, ValueError, TypeError):
            _items = []
    return _items


def _keep() -> None:
    from . import news
    try:
        writeback._write_now(_file(), json.dumps(_all(), ensure_ascii=False), 0o600)
    except OSError as e:
        log.warning("The list of unfinished saves is only in memory: %s", e)
    news.tell("repairs")


def add(track_id: str, save: dict) -> None:
    """`save`: what store.record_saved_track was given, with the file where it is now."""
    with _lock:
        old = [x for x in _all() if x["track_id"] == track_id]
        _all()[:] = [x for x in _all() if x["track_id"] != track_id]
        _all().append({"id": uuid.uuid4().hex, "track_id": track_id, "at": time.time(), "by": accounts.uid() or "", "save": save})
        for x in old:
            _drop_file(x, save["final_path"])
        _keep()


def done(track_id: str, path: str) -> None:
    """The track is recorded with the file at `path`; an earlier try's own file goes."""
    with _lock:
        mine = [x for x in _all() if x["track_id"] == track_id]
        if not mine:
            return
        _all()[:] = [x for x in _all() if x["track_id"] != track_id]
        for x in mine:
            _drop_file(x, path)
        _keep()


def _drop_file(item: dict, keep: str) -> None:
    old = item["save"]["final_path"]
    if os.path.normpath(old) != os.path.normpath(keep):
        try:
            os.remove(old)
        except OSError:
            pass


def paths() -> set:
    """The files that wait for their record: nobody else may take them in."""
    with _lock:
        return {os.path.normpath(x["save"]["final_path"]) for x in _all()}


def sources() -> set:
    with _lock:
        return {x["save"]["video_id"] for x in _all()}


def listed() -> dict:
    with _lock:
        return {"items": [{"id": x["id"], "at": x["at"], "title": x["save"]["meta"].get("title") or x["save"]["filename_base"]} for x in _all()]}


def retry_all() -> dict:
    """Record what waits. Returns {"done", "items"}."""
    from . import store
    n = 0
    if not folder.away():
        with _lock:
            todo = list(_all())
        for x in todo:
            save = x["save"]
            if not os.path.exists(save["final_path"]):
                with _lock:
                    if x in _all():
                        _all().remove(x)
                    _keep()
                log.warning("An unfinished save is gone from the music folder: %s", save["final_path"])
                continue
            token = accounts.set_current(x["by"] or None)
            try:
                store.record_saved_track(**save)
                n += 1
            except NotRecorded:
                pass
            finally:
                accounts.reset(token)
    return {"done": n, **listed()}
