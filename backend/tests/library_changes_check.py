"""SRV-46: what the Server Storage page tells an admin about changes that wait for the library drive: never written, waiting,
failed, written; no folder or name in it, and nothing for other roles.
Usage: python backend/tests/library_changes_check.py"""
import errno
import os
import sys
import tempfile

root = tempfile.mkdtemp(prefix="ametone-changes-")
lib, cache = os.path.join(root, "music"), os.path.join(root, "cache")
os.environ.update(SAVE_DIRECTORY=lib, CACHE_DIRECTORY=cache, AMETONE_NO_DEFAULT_PLUGINS="1", LIBRARY_WRITE_DELAY="15", AMETONE_SETUP_CODE="TEST2345")
os.makedirs(lib)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from fastapi.testclient import TestClient  # noqa: E402
from ametone.app import app  # noqa: E402
from ametone import writeback as w  # noqa: E402

failed = 0


def check(good, text):
    global failed
    print(("ok   " if good else "FAIL ") + text)
    failed += not good


def user(c, name):
    r = c.post("/auth/login", json={"name": name, "password": f"pass-{name}-1", "app": True})
    return {"Authorization": f"Bearer {r.json()['token']}"}


with TestClient(app, base_url="http://localhost", client=("127.0.0.1", 5000)) as c:
    r = c.post("/auth/setup", json={"name": "boss", "password": "pass-boss-1", "code": "TEST-2345", "app": True})
    boss = {"Authorization": f"Bearer {r.json()['token']}"}
    c.cookies.clear()
    for name, role in (("eddie", "editor"), ("lisa", "listener")):
        c.post("/auth/users", json={"name": name, "password": f"pass-{name}-1", "role": role}, headers=boss)
    writes = lambda: c.get("/cache/status", headers=boss).json()["writes"]  # noqa: E731
    w._last_flush = None
    a = os.path.join(lib, ".ametone", "secret-name.json")
    w.write_text(a, "{}")
    now = writes()
    check(now["last_flush"] is None and now["files"] >= 1 and not now["failed_files"], f"never written, some wait: {now}")
    real = w._write_now
    w._write_now = lambda p, *x, **k: (_ for _ in ()).throw(OSError(errno.ENOSPC, "secret-name: no space")) if p == a else real(p, *x, **k)
    w.flush()
    now = writes()
    check(now["files"] == 1 and now["failed_files"] == 1 and now["last_flush"] is None and now["why"] == "full", f"one failed: not a finished write, the drive is full: {now}")
    check("secret" not in c.get("/cache/status", headers=boss).text, "the reason is a word, without a file name")
    away = OSError(errno.ENXIO, "gone")
    told = RuntimeError("could not tag")
    told.__cause__ = away
    check(w.why(told) == "away" and w.why(OSError(errno.EIO, "x")) == "drive" and w.why(ValueError("x")) == "", "the reason behind an error is found")
    w.write_text(os.path.join(lib, ".ametone", "b.json"), "{}")
    now = writes()
    check(now["files"] == 2 and now["failed_files"] == 1, f"one failed, one waits: {now}")
    w._write_now = real
    w.flush()
    now = writes()
    check(not now["files"] and not now["failed_files"] and now["last_flush"] and not now["why"], f"all written: {now}")
    body = c.get("/cache/status", headers=boss).text
    check(root not in body and "secret" not in body and set(now) == {"files", "file_updates", "failed_files", "failed_updates", "last_flush", "why"}, "no folder and no file name in the answer")
    for name in ("eddie", "lisa"):
        r = c.get("/cache/status", headers=user(c, name))
        check(r.status_code == 200 and "writes" not in r.json(), f"{name}: not told")
print("ALL PASSED" if not failed else f"FAILED ({failed})")
sys.stdout.flush()
os._exit(bool(failed))
