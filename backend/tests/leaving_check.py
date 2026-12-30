"""SRV-47: a part of a removed account that cannot go is remembered, also over a restart, and tried again until it is gone.

Usage: python backend/tests/leaving_check.py"""
import json
import logging
import os
import subprocess
import sys
import tempfile
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
TMP = os.environ.get("LEAVING_TMP") or tempfile.mkdtemp(prefix="ametone-leaving-")
os.environ.update(SAVE_DIRECTORY=os.path.join(TMP, "music"), CACHE_DIRECTORY=os.path.join(TMP, "cache"), AMETONE_NO_DEFAULT_PLUGINS="1")
os.makedirs(os.environ["SAVE_DIRECTORY"], exist_ok=True)
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"))


def main():
    from ametone import accounts, auth, import_queue, leaving, writeback
    from ametone.details import pending
    from ametone.config import db
    from ametone.store import playlist_sidecar_path
    logging.disable(logging.CRITICAL)
    auth.configure(os.environ["SAVE_DIRECTORY"], os.environ["CACHE_DIRECTORY"])
    import_queue.init(os.environ["CACHE_DIRECTORY"])
    pending.init(os.environ["CACHE_DIRECTORY"])
    auth_file = os.path.join(TMP, "music", ".ametone", "auth.json")
    if os.environ.get("LEAVING_TMP"):  # the second start
        check("a restart still knows what is left", [e["left"] for e in auth.leaving()] == [["own"]], auth.leaving())
        leaving.finish()
        check("and takes it away", not auth.leaving())
        writeback.flush()
        check("nothing about it is kept in the accounts file", "leaving" not in json.load(open(auth_file)))
        return
    auth.create_user("ann", "password-ann", "admin")
    names = list(leaving._parts("x", True))
    for name in names:
        u = auth.create_user("ben", "password-ben", "admin")
        real = leaving._parts

        def broken(uid, first, name=name, real=real):
            p = real(uid, first)
            if name in p:
                p[name] = mock.Mock(side_effect=OSError("disk full"))
            return p
        ran = []
        with mock.patch.object(leaving, "_parts", broken):
            done = leaving.remove(u["id"])
            left = [e["left"] for e in auth.leaving()]
        fails = name not in ("first", "pins", "looks")  # those are only the first admin's
        check(f"{name}: said to be done only when it is", done is not fails and left == ([[name]] if fails else []), (done, left))

        def counted(uid, first, real=real):
            return {k: (lambda k=k, f=f: (ran.append(k), f())) for k, f in real(uid, first).items()}
        with mock.patch.object(leaving, "_parts", counted):
            leaving.finish()
        check(f"{name}: tried again alone, then forgotten", ran == ([name] if fails else []) and not auth.leaving(), (ran, auth.leaving()))

    # A playlist whose file cannot go is found again; the others go at once.
    u = auth.create_user("ben", "password-ben", "editor")
    for pid in ("p1", "p2"):
        db.upsert_playlist(id=pid, name=pid, kind="manual", owner=u["id"])
        writeback.write_json(playlist_sidecar_path(pid), {"id": pid, "name": pid, "owner": u["id"]})
    gone = writeback.remove

    def stuck(path):
        if path == playlist_sidecar_path("p1"):
            raise OSError("busy")
        gone(path)
    with mock.patch.object(writeback, "remove", stuck):
        check("a stuck playlist is not done", leaving.remove(u["id"]) is False)
    check("and still known", "p1" in [p["id"] for p in db.list_playlists()])
    leaving.finish()
    check("then it is gone with its file", not [p for p in db.list_playlists() if p["owner"] == u["id"]] and not writeback.exists(playlist_sidecar_path("p1")) and not auth.leaving())

    u = auth.create_user("ben", "password-ben", "editor")
    with mock.patch.object(accounts, "drop", side_effect=OSError("disk full")):
        leaving.remove(u["id"])
    writeback.flush()
    r = subprocess.run([sys.executable, __file__], env={**os.environ, "LEAVING_TMP": TMP}, capture_output=True, text=True)
    print(r.stdout, end="")
    results.append(r.returncode == 0)
    if r.returncode:
        print(r.stderr[-1500:])


main()
print("ALL PASSED" if all(results) else "FAILED", f"({len(results)})")
sys.exit(0 if all(results) else 1)
