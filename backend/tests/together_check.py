"""Who plays along with the leading device (PLY-73), and the exact form of an MP3. Needs ffmpeg.

Usage: python backend/tests/together_check.py"""
import asyncio
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ["CACHE_DIRECTORY"] = tmp = tempfile.mkdtemp(prefix="ametone-together-")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ametone import exact, playback as pb, playback_together as pt  # noqa: E402

pb._ensure_watch = lambda: None  # no event loop here
bad = 0


def check(what: str, ok: bool, got="") -> None:
    global bad
    bad += not ok
    print("PASS" if ok else "FAIL", what, "" if ok else got)


def room(*able: str, old: str = "") -> pb.Room:
    r = pb.Room()
    for k in [*able, *([old] if old else [])]:
        d = pb._seen(r, k, k)
        d["streams"], d["together"] = 1, k != old
        r.streams[asyncio.Queue()] = k
    r.state.update(active=able[0], track_id="t", playing=True)
    r.devices[able[0]]["reported"] = pb._now()
    return r


def takes(r: pb.Room, k: str) -> None:
    pb.take(r, k, r.state["version"])
    pb.started(r, k, {"track_id": "t", "playing": True})


r = room("a", "b", "c", old="z")
pt.choose(r, "a", ["b", "a", "z", "nobody", "b"])
check("only other devices that can, each once", r.state["with"] == ["b"], r.state["with"])
for q in r.streams:
    while not q.empty():
        q.get_nowait()
pt.beat(r, "b", {"pos": 1})
check("only the leading device says where it is", all(q.empty() for q in r.streams))
pt.beat(r, "a", {"track_id": "t", "pos": 1.5, "at": 10, "playing": True, "extra": 1})
got = {dev: q.get_nowait() for q, dev in r.streams.items() if not q.empty()}
check("and only those playing along hear it", list(got) == ["b"] and got["b"][0] == "beat" and "extra" not in json.loads(got["b"][1]), got)
pt.choose(r, "a", ["b", "c"])
takes(r, "b")
check("one of them takes over: the rest goes on with it", r.state["active"] == "b" and r.state["with"] == ["c"], r.state["with"])
pt.choose(r, "b", ["c"])
takes(r, "a")
check("any other device plays alone", r.state["with"] == [], r.state["with"])
pt.choose(r, "a", ["b", "c"])
pb.leave(r, "b")
check("Standalone takes a device out", r.state["with"] == ["c"], r.state["with"])
r.devices["c"].update(streams=0, seen=pb._now() - pb.GONE_S - 1)
pb._tick(r)
check("one that is gone is out", r.state["with"] == [], r.state["with"])
r.devices["c"]["streams"] = 1
pt.choose(r, "a", ["c"])
pb.close(r, "a")
check("closing the player ends it", r.state["with"] == [], r.state["with"])

mp3 = os.path.join(tmp, "a.mp3")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=20", mp3], check=True)
path = exact.copy_of(mp3, "t", "1")
probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,start_time,duration", "-of", "json", path or mp3], capture_output=True, text=True).stdout)["streams"][0]
check("the same MP3 sound in an MP4, from 0 on", bool(path) and probe["codec_name"] == "mp3" and float(probe["start_time"]) == 0 and abs(float(probe["duration"]) - 20) < 0.06, probe)
check("kept for the next one", exact.copy_of(mp3, "t", "1") == path)
broken = os.path.join(tmp, "b.mp3")
Path(broken).write_bytes(b"nothing")
check("a file that cannot be repacked is served as it is", exact.copy_of(broken, "b", "1") is None)
check("and leaves nothing behind", len(os.listdir(exact._dir)) == 1)
print("FAILED" if bad else "ALL PASSED")
sys.exit(bool(bad))
