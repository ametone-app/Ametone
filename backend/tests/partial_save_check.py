"""SRV-44: a save whose record cannot be written says so, keeps the audio, and Retry (or a restart, or saving again)
finishes it without a second track or file. Real failures: the records' folder is made read-only.

Usage (own throwaway servers, ffmpeg): python backend/tests/partial_save_check.py"""
import glob
import json
import os
import socket
import subprocess
import sys
import tempfile
import time

import httpx

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bad = 0


def check(name, ok, detail=""):
    global bad
    bad += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"), flush=True)


class Server:
    def __init__(self, cache, **env):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        self.env = {**{k: v for k, v in os.environ.items() if k not in ("SAVE_DIRECTORY", "REMOTE_URLS", "AMETONE_PLUGINS")},
                    "CACHE_DIRECTORY": cache, "AMETONE_AUTH": "off", "AMETONE_NO_DEFAULT_PLUGINS": "1", "AMETONE_NO_PLUGIN_UPDATE": "1",
                    "LIBRARY_WRITE_DELAY": "0", **env}
        self.c = httpx.Client(base_url=f"http://127.0.0.1:{self.port}", timeout=60, headers={"referer": f"http://127.0.0.1:{self.port}/"})
        self.start()

    def start(self):
        self.p = subprocess.Popen([sys.executable, "-m", "uvicorn", "ametone.app:app", "--app-dir", ROOT, "--port", str(self.port)],
                                  env=self.env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(80):
            try:
                self.c.get("/config", timeout=2)
                return
            except httpx.HTTPError:
                time.sleep(0.25)

    def stop(self):
        self.p.terminate()
        try:
            self.p.wait(10)
        except subprocess.TimeoutExpired:
            self.p.kill()


tmp = tempfile.mkdtemp(prefix="ametone-partial-")
lib = os.path.join(tmp, "music")
os.makedirs(lib)
songs = []
for i, f in enumerate((440, 550, 660)):
    songs.append(os.path.join(tmp, f"tone{i}.mp3"))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", f"sine=frequency={f}:duration=2", songs[-1]], check=True)
own = Server(os.path.join(tmp, "cache"), SAVE_DIRECTORY=lib)
relay = None
records = os.path.join(lib, ".ametone", "meta")
break_ = lambda: os.chmod(records, 0o555)  # noqa: E731
mend = lambda: os.chmod(records, 0o755)  # noqa: E731
files = lambda: sorted(os.path.basename(p) for p in glob.glob(lib + "/**/*.mp3", recursive=True))  # noqa: E731
items = lambda: own.c.get("/library").json()["items"]  # noqa: E731
waiting = lambda: own.c.get("/library/repairs").json()["items"]  # noqa: E731


def save(srv, song, **meta):
    sid = srv.c.post("/upload", files={"file": (os.path.basename(songs[song]), open(songs[song], "rb"))}).json()
    sid = sid.get("video_id") or sid.get("source_id") or sid.get("id")
    q = {"source_id": sid, "session_id": f"s{time.time()}", **{f"meta_{k}": v for k, v in meta.items()}}
    r = srv.c.post("/save", params=q, json={})
    return r, srv.c.get(f"/progress/{q['session_id']}").json()


try:
    r, p = save(own, 0, title="First", artist="A")
    check("a save that works: one track, nothing to repair", r.status_code == 200 and len(items()) == 1 and not waiting(), r.text)

    break_()
    r, p = save(own, 1, title="Second", artist="A")
    check("a save without its record is a failure, told in one sentence", r.status_code == 500 and "not in your library yet" in r.json()["detail"] and p["status"] == "error", (r.text, p))
    check("the audio stays, and it is on the list", "Second - A.mp3" in files() and [x["title"] for x in waiting()] == ["Second"], (files(), waiting()))
    r = own.c.post("/library/repairs/retry").json()
    check("Retry while it still cannot be written: it stays on the list", r["done"] == 0 and len(r["items"]) == 1 and len(items()) == 1, r)
    own.c.post("/library/discover")
    check("Look for New Files does not take it in as a new file", len(items()) == 1, items())
    mend()
    r = own.c.post("/library/repairs/retry").json()
    t = next((x for x in items() if x["title"] == "Second"), None)
    check("Retry finishes it: in the library, off the list, one file", r == {"done": 1, "items": []} and bool(t) and files() == ["First - A.mp3", "Second - A.mp3"], (r, files()))
    check("it plays, and its original is kept", own.c.get(f"/library/{t['id']}/audio").status_code == 200 and own.c.post(f"/library/{t['id']}/edit-source").status_code == 200)

    # A replacement.
    old = items()
    break_()
    r, p = save(own, 1, title="Second", artist="A")
    check("a replacement whose record fails says so too", r.status_code == 500 and len(waiting()) == 1, r.text)
    r, p = save(own, 1, title="Second", artist="A")
    check("the same song saved again meanwhile: still one entry", len(waiting()) == 1, waiting())
    mend()
    r, p = save(own, 1, title="Second", artist="A")
    check("and once more when it works: one track, one file, nothing on the list",
          r.status_code == 200 and not waiting() and files() == ["First - A.mp3", "Second - A.mp3"] and [x["id"] for x in items()] == [x["id"] for x in old], (r.text, files(), waiting()))

    # A restart finishes it by itself.
    break_()
    save(own, 0, title="Third", artist="A")
    own.stop()
    mend()
    own.start()
    check("a restart finishes what was left", len(items()) == 3 and not waiting() and "Third - A.mp3" in files(), (files(), waiting()))

    # Files added to the library: nothing half stays.
    break_()
    r = own.c.post("/library/import", files={"files": ("Loose.mp3", open(songs[2], "rb"))})
    r = r.json()
    n = len(items())
    check("an added file that cannot be recorded is an error, and no file is left", len(r.get("errors", [])) == 1 and not r["already"], r)
    check("the library's folder has no stray file", n == 3 and len(files()) == 3, files())
    mend()

    # Saved from a computer on this server's library.
    relay = Server(os.path.join(tmp, "relay"), REMOTE_URLS=f"http://127.0.0.1:{own.port}")
    break_()
    r, p = save(relay, 0, title="Far", artist="A")
    check("from another computer: the same truth", r.status_code == 500 and "not in your library yet" in r.json()["detail"], r.text)
    check("which sees it on the list", len(relay.c.get("/library/repairs").json()["items"]) == 1)
    mend()
    r = relay.c.post("/library/repairs/retry").json()
    check("and finishes it with Retry", r["done"] == 1 and len(items()) == 4 and not [f for f in files() if "copy" in f], (r, files()))
finally:
    mend()
    own.stop()
    if relay:
        relay.stop()
print("ALL PASSED" if not bad else f"FAILED ({bad})")
sys.exit(1 if bad else 0)
