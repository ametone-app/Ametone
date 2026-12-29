"""Sessions at a library server this app has left (signed out, another server) that the server has not heard of yet: told
until it answers. The page's twin for the phone and the web client is app/leftSignIns.ts."""
import json
import os
import threading
import time

import httpx

from . import settings

KEEP_S = 365 * 86400  # an app's session has ended by itself then
_lock = threading.Lock()
_telling = threading.Lock()


def _path() -> str:
    from . import remote
    return os.path.join(remote._root, "left.json")


def _read() -> list:
    try:
        with open(_path(), encoding="utf-8") as f:
            d = json.load(f)
        return [x for x in d if isinstance(x, dict) and x.get("token") and x.get("at", 0) > time.time() - KEEP_S] if isinstance(d, list) else []
    except (OSError, ValueError, TypeError):
        return []


def _write(rows: list) -> None:
    if not rows:
        try:
            os.remove(_path())
        except OSError:
            pass
        return
    os.makedirs(os.path.dirname(_path()), exist_ok=True)
    tmp = _path() + ".tmp"
    with settings.private_file(tmp) as f:  # sign-ins and extra headers
        json.dump(rows, f)
    os.replace(tmp, _path())


def leave(token: str, server_id: str, headers: dict) -> None:
    """Remember a session to end. `headers`: {address: its extra headers}, the addresses that server answered at."""
    with _lock:
        _write([*(r for r in _read() if r["token"] != token), {"token": token, "server_id": server_id, "headers": headers, "at": int(time.time())}])


def _told(row: dict) -> bool:
    from . import remote_connect as rc
    for u, extra in (row.get("headers") or {}).items():
        cfg = rc.look(u, extra)["config"]
        if not cfg or (cfg.get("server_id") or "") != row.get("server_id"):
            continue  # away, or another server: it never gets this sign-in
        try:
            r = httpx.post(u + "/auth/logout", headers={**extra, "Authorization": f"Bearer {row['token']}"}, timeout=4.0)
        except httpx.HTTPError:
            continue
        if r.status_code < 500:
            return True
    return False


def tell() -> bool:
    """Tell the servers that answer. True: none is left to tell."""
    if not os.path.exists(_path()):
        return True
    with _telling:
        with _lock:
            rows = _read()
        done = {r["token"] for r in rows if _told(r)}
        with _lock:
            rest = [r for r in _read() if r["token"] not in done]
            _write(rest)
    return not rest
