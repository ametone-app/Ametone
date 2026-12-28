"""SRV-38, SRV-43: what waited for the music disk is brought back after a stop without replacing anything newer, and what
could not be written is tried again until it is.

Usage: python backend/tests/writeback_recovery_check.py   (a few seconds)"""
import json
import logging
import os
import sys
import tempfile
import time

tmp = tempfile.mkdtemp(prefix="ametone-recovery-")
lib, cache = os.path.join(tmp, "music"), os.path.join(tmp, "cache")
os.environ.update(SAVE_DIRECTORY=lib, CACHE_DIRECTORY=cache, LIBRARY_WRITE_DELAY="15", AMETONE_NO_DEFAULT_PLUGINS="1")
os.makedirs(lib)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from ametone import store, writeback as w  # noqa: E402

bad = 0
said = []
logging.getLogger("ametone.writeback").addHandler(type("H", (logging.Handler,), {"emit": lambda self, r: said.append(r.getMessage())})())


def check(name, ok, detail=""):
    global bad
    bad += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"), flush=True)


def restart(runner=None):
    """What a new process does: nothing in memory, the journal read again."""
    w._pending.clear(); w._jobs.clear(); said.clear()
    w.configure(lib, cache, runner)


def put(name, data):
    p = os.path.join(lib, name)
    with open(p, "wb") as fh:
        fh.write(data)
    return p


def read(p):
    with open(p, "rb") as fh:
        return fh.read()


def age(p, seconds):
    t = time.time() - seconds
    os.utime(p, (t, t))


w.configure(lib, cache)
for kind, write in (("text", lambda p, d: w.write_text(p, d.decode())), ("picture", w.write_bytes)):
    p = os.path.join(lib, f"a.{kind}")
    write(p, b"waiting")
    restart()
    w.flush()
    check(f"{kind}: no file yet, the waiting one is written", read(p) == b"waiting")

    put(f"a.{kind}", b"old"); age(p, 60)
    write(p, b"waiting 2")
    restart()
    w.flush()
    check(f"{kind}: over an older file", read(p) == b"waiting 2")

    write(p, b"waiting 3")
    e = json.load(open(w._journal))
    e["files"][p]["wall"] -= 60
    json.dump(e, open(w._journal, "w"))
    put(f"a.{kind}", b"newer")
    restart()
    check(f"{kind}: a newer file stays, and the log says so", any("the file is kept" in s for s in said), said)
    w.flush()
    check(f"{kind}: also after writing the rest", read(p) == b"newer", read(p))
    check(f"{kind}: nothing of it is left waiting", not os.path.exists(w._journal) and not os.listdir(w._shadow_dir() if os.path.isdir(w._shadow_dir()) else tmp + "/cache/writeback/files") if kind == "picture" else not os.path.exists(w._journal))

    # Stopped after the file was written, before the journal knew.
    write(p, b"waiting 4")
    e = json.load(open(w._journal))
    e["files"][p]["wall"] -= 60
    json.dump(e, open(w._journal, "w"))
    put(f"a.{kind}", b"waiting 4")
    restart()
    check(f"{kind}: written already when it stopped: no warning, nothing waits", not any("is kept" in s for s in said) and not w._pending, said)

# File updates: they stay until they succeed.
ran = []


def breaks(key):
    ran.append(key)
    raise OSError("busy")


w.set_job_runner(breaks)
w.defer_job("t1")
w.flush()
check("an update that failed still waits", w.waiting()["file_updates"] == 1 and w.waiting()["failed_updates"] == 1, w.waiting())
check("in the journal too", json.load(open(w._journal))["jobs"] == ["t1"])
n = len(ran)
w.flush(due_only=True)
check("it is not tried again at once by itself", len(ran) == n)
w._jobs["t1"]["due"] = 0
w.flush(due_only=True)
a, b = len(ran) - n, w._jobs["t1"]["due"] - time.monotonic()
check("but later, with a growing pause", a == 1 and 100 < b <= 120, (a, b))
restart(ran.append)
check("after a restart it waits again", list(w._jobs) == ["t1"])
w.flush()
check("and is gone once it worked", not w._jobs and not os.path.exists(w._journal))
check("the time everything was written is known, also after a restart", (restart(), abs(time.time() - (w.waiting()["last_flush"] or 0)) < 60)[1], w.waiting())


def edited_meanwhile(key):
    if ran.append(key) or len(ran) == 1:
        w.defer_job(key)


ran.clear()
w.set_job_runner(edited_meanwhile)
w.defer_job("t2")
w.flush()
check("edited again while it was written: that edit still waits", list(w._jobs) == ["t2"] and not w.waiting()["failed_updates"], w._jobs)
w.flush()
check("and is written next", not w._jobs and len(ran) == 2)

# A file that cannot be written waits like that too, and does not hold back the others.
real = w._write_now
stuck, fine = os.path.join(lib, "stuck.json"), os.path.join(lib, "fine.json")
w._write_now = lambda p, *a: (_ for _ in ()).throw(OSError("full")) if p == stuck else real(p, *a)
w.write_json(stuck, {"a": 1}); w.write_json(fine, {"a": 1})
w.flush()
check("a file that cannot be written waits, the others are written", w.waiting()["failed_files"] == 1 and os.path.exists(fine), w.waiting())
w._write_now = real
w.flush()
check("and is written once it can be", json.load(open(stuck)) == {"a": 1} and not w._pending)

# The real update of a track: its tags.
rel = "Song.mp3"
put(rel, b"x")
side = {"track_id": "tt", "rel_path": rel, "filename": rel, "file_pending": True, "metadata": {"title": "Song"}, "effects": {}}
store.write_sidecar("tt", side)
store.db.init_db() if hasattr(store.db, "init_db") else None
w.set_job_runner(store.sync_pending_file)
real_tag, store.retag_mp3_in_place = store.retag_mp3_in_place, lambda *a, **k: (_ for _ in ()).throw(OSError("read-only"))
w.defer_job("tt")
w.flush()
check("tags that could not be written: the update waits", list(w._jobs) == ["tt"] and store.read_sidecar("tt").get("file_pending"), w._jobs)
store.retag_mp3_in_place = lambda *a, **k: None
w.flush()
check("and is done once they are", not w._jobs and "file_pending" not in store.read_sidecar("tt"), store.read_sidecar("tt"))
for name, change in (("in the Trash", {"trashed": {"at": "x"}}), ("whose file is not there", {"rel_path": "gone.mp3"})):
    store.write_sidecar("tt", {**side, **change})
    w.defer_job("tt")
    w.flush()
    check(f"a track {name} keeps its edit for later and is not tried over and over", not w._jobs and store.read_sidecar("tt").get("file_pending"))
print("ALL PASSED" if not bad else f"FAILED ({bad})", flush=True)
os._exit(1 if bad else 0)
