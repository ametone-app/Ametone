"""Playlists and Shared lists of 10,000 tracks: a new order, and many tracks added at once, take no repeated scans.
What was left out of a new order keeps its order at the end; nothing is added by a new order.

Usage: python backend/tests/long_lists_check.py"""
import os
import random
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
tmp = tempfile.mkdtemp(prefix="ametone-long-")
os.makedirs(os.path.join(tmp, "music"))
os.environ.update(SAVE_DIRECTORY=os.path.join(tmp, "music"), CACHE_DIRECTORY=os.path.join(tmp, "cache"), AMETONE_AUTH="off",
                  AMETONE_NO_DEFAULT_PLUGINS="1", LIBRARY_WRITE_DELAY="15")

from ametone import shares  # noqa: E402
from ametone.config import db  # noqa: E402
from ametone.routes import playlists  # noqa: E402

N, LIMIT = 10_000, 0.5
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"))


def timed(fn):
    t = time.perf_counter()
    out = fn()
    return out, time.perf_counter() - t


ids = [f"t{i:05d}" for i in range(N)]
order = ids[:-5]
random.Random(1).shuffle(order)
want = order + ids[-5:]

pid = playlists.playlist_create({"name": "Long"})["id"]
playlists._save_playlist(pid, name="Long", kind="manual", filters=[], sort={}, track_ids=ids, has_cover=False)
out, s = timed(lambda: playlists.playlist_update(pid, {"track_ids": [*order, "stranger", order[0]]}))
got = db.get_playlist(pid)["track_ids"]
check("a playlist: the new order is kept, what was left out comes last, a stranger is not added", got == want, got[:3])
check(f"a playlist of {N} tracks is put in a new order within {LIMIT} s ({s * 1000:.0f} ms)", s < LIMIT)

shares.configure(os.environ["SAVE_DIRECTORY"])
token = shares.create("tracks", "", "Long", "7d", track_ids=ids)["token"]
got, s = timed(lambda: shares.update(token, order=[*order, "stranger"])["track_ids"])
check("a Shared list: the same", got == want, got[:3])
check(f"a Shared list of {N} tracks: within {LIMIT} s ({s * 1000:.0f} ms)", s < LIMIT)
more = [f"n{i:05d}" for i in range(N)]
got, s = timed(lambda: shares.update(token, add=[*ids[:100], *more, more[0]])["track_ids"])
check("a Shared list: added tracks come last, each once, those there stay", got == want + more, len(got))
check(f"{N} more tracks added within {LIMIT} s ({s * 1000:.0f} ms)", s < LIMIT)

print(f"\n{sum(results)}/{len(results)} passed")
sys.stdout.flush()
os._exit(0 if all(results) else 1)
