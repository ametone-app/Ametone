"""Word to the open pages that something in the library changed: which lists (library, playlists, pins, facets), never
what in them. A page asks for what is new itself. Heard at the one place every library file is written (writeback.py)."""
from __future__ import annotations

import logging
import os
import threading
import time
from typing import Callable, Optional

log = logging.getLogger("ametone.news")

QUIET_S = 1.0   # said once nothing has changed for this long, so an import of many files is one message
MOST_S = 10.0   # and at least this often while it goes on

_lock = threading.Lock()
_root: Optional[str] = None
_say: Optional[Callable[[Callable[[str], Optional[dict]]], None]] = None
_waiting: dict = {}  # account id (None: everyone) -> the lists that changed
_first = 0.0
_timer: Optional[threading.Timer] = None


def start(data_dir: str, say: Callable[[Callable[[str], Optional[dict]]], None]) -> None:
    """`say(data)` sends every open page `data(account)`; nothing goes to an account it answers None for."""
    global _root, _say
    _root, _say = data_dir, say


def _lists(path: str) -> tuple[Optional[str], set]:
    """Whose lists a library file belongs to (None: everyone's), and which."""
    from . import accounts
    top, _, rest = os.path.relpath(path, _root).partition(os.sep)
    name = os.path.basename(rest)
    if top == "meta":
        return None, {"library"}
    if top == "playlists":
        return accounts.uid(), {"playlists"}
    if top == "facets" and name != "versions.json":
        return None, {"facets"}
    if top == "pins.json":
        return accounts.me() or None, {"pins"}
    if top == "users":  # an account's own Favorites, plays and pins
        return os.path.splitext(name)[0], {"library", "pins"}
    return None, set()


def wrote(path: str) -> None:
    """A library file was written or removed."""
    global _first, _timer
    if not _say or not _root or not path.startswith(_root + os.sep):
        return
    who, lists = _lists(path)
    if not lists:
        return
    now = time.monotonic()
    with _lock:
        if not _waiting:
            _first = now
        _waiting.setdefault(who, set()).update(lists)
        if _timer:
            _timer.cancel()
        _timer = threading.Timer(max(0.0, min(QUIET_S, _first + MOST_S - now)), _send)
        _timer.daemon = True
        _timer.start()


def tell(what: str) -> None:
    """A list that is not a library file changed (repairs.py)."""
    if _say:
        _say(lambda uid: {"lists": [what]})


def _send() -> None:
    global _waiting
    with _lock:
        what, _waiting = _waiting, {}
    say = _say
    if not what or not say:
        return

    def for_account(uid: str) -> Optional[dict]:
        lists = what.get(None, set()) | what.get(uid, set())
        return {"lists": sorted(lists)} if lists else None
    try:
        say(for_account)
    except RuntimeError as e:  # the server is stopping
        log.debug("News not sent: %s", e)
