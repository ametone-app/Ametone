"""LIB-82: open pages hear that something changed: which lists, not what; many changes close together are one message;
what is a person's own is said to their devices only; a Browse picture has a version.

Usage (own throwaway server): python backend/tests/news_check.py   (ffmpeg; about 30 s)"""
import base64
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
import time

import httpx
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tests"))
from trash_check import check, results  # noqa: E402


class Page:
    """An open page: its connection, and the news it heard."""

    def __init__(self, base, token, device, alone=False):
        self.news, self.open = [], threading.Event()
        self.c = httpx.Client(base_url=base, headers={"Authorization": f"Bearer {token}"}, timeout=30)
        threading.Thread(target=self._listen, args=(device, alone), daemon=True).start()
        self.open.wait(10)

    def _listen(self, device, alone):
        event = ""
        with self.c.stream("GET", "/playback/events", params={"device": device, "alone": alone}, timeout=None) as r:
            for line in r.iter_lines():
                if line.startswith("event: "):
                    event = line[7:]
                    self.open.set()
                elif line.startswith("data: ") and event == "news":
                    self.news.append(json.loads(line[6:])["lists"])


def main() -> int:
    tmp = tempfile.mkdtemp(prefix="ametone-news-")
    lib, cache, mp3 = os.path.join(tmp, "music"), os.path.join(tmp, "cache"), os.path.join(tmp, "a.mp3")
    os.makedirs(lib)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=f=440:d=2", mp3], check=True)
    import socket
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    env = {**os.environ, "SAVE_DIRECTORY": lib, "CACHE_DIRECTORY": cache, "AMETONE_SETUP_CODE": "TEST2345", "AMETONE_NO_DEFAULT_PLUGINS": "1"}
    env.pop("AMETONE_AUTH", None)
    srv = subprocess.Popen([sys.executable, "-m", "uvicorn", "ametone.app:app", "--app-dir", ROOT, "--port", str(port)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f"http://127.0.0.1:{port}"
    c = httpx.Client(base_url=base, timeout=30)
    try:
        for _ in range(60):
            try:
                c.get("/config"); break
            except httpx.HTTPError:
                time.sleep(0.5)
        c.post("/auth/setup", json={"name": "owner", "password": "owner-pass-1", "code": "TEST-2345"}).raise_for_status()

        def sign_in(name, pw):
            return httpx.post(f"{base}/auth/login", json={"name": name, "password": pw, "app": True}).json()["token"]
        t1 = sign_in("owner", "owner-pass-1")
        httpx.post(f"{base}/auth/users", json={"name": "friend", "password": "friend-pass-1", "role": "editor"}, headers={"Authorization": f"Bearer {t1}"}).raise_for_status()
        t2 = sign_in("friend", "friend-pass-1")
        mine, other, friend = Page(base, t1, "a"), Page(base, t1, "b", alone=True), Page(base, t2, "c")
        pages = {"mine": mine, "other": other, "friend": friend}

        def after(do, wait=2.5):
            time.sleep(0.2)
            for p in pages.values():
                p.news.clear()
            do()
            time.sleep(wait)
            return {k: [list(n) for n in p.news] for k, p in pages.items()}

        def upload(i):
            meta = {"video_id": f"v{i}", "filename_base": f"Song {i} - Tester", "meta": {"title": f"Song {i}", "artist": "Tester", "genre": "Folk"}}
            mine.c.post("/library/upload", data={"meta": json.dumps(meta)}, files={"audio": ("a.mp3", open(mp3, "rb"))}).raise_for_status()

        time.sleep(2)
        got = after(lambda: upload(1))
        check("a new track: every open page hears of the library", all("library" in sum(v, []) for v in got.values()), got)
        got = after(lambda: [upload(i) for i in range(2, 14)])
        check("twelve tracks at once: one or two messages", all(1 <= len(v) <= 2 for v in got.values()), got)
        ids = [it["id"] for it in mine.c.get("/library").json()["items"]]

        got = after(lambda: friend.c.put("/pins", json={"items": [{"field": "genre", "value": "Folk"}]}).raise_for_status())
        check("the friend's pins: only the friend hears", "pins" in sum(got["friend"], []) and not got["mine"] and not got["other"], got)
        got = after(lambda: friend.c.post("/playlists", json={"name": "Theirs"}).raise_for_status())
        check("the friend's playlist: only the friend hears", "playlists" in sum(got["friend"], []) and not got["mine"], got)
        got = after(lambda: mine.c.post("/playlists", json={"name": "Mine"}).raise_for_status())
        check("my playlist: both my devices hear, one with Standalone too, the friend does not", all("playlists" in sum(got[k], []) for k in ("mine", "other")) and not got["friend"], got)
        got = after(lambda: mine.c.delete(f"/library/{ids[0]}").raise_for_status())
        check("a deleted track is heard of", all("library" in sum(v, []) for v in got.values()), got)

        def picture(color):
            b = io.BytesIO(); Image.new("RGB", (400, 400), color).save(b, "JPEG")
            mine.c.put("/facets/genre/Folk/cover", json={"cover_base64": base64.b64encode(b.getvalue()).decode()}).raise_for_status()
        got = after(lambda: picture("red"))
        check("a Browse picture: everyone hears of the pictures", all("facets" in sum(v, []) for v in got.values()), got)
        one = friend.c.get("/facets", params={"versions": True}).json()["genre"]["Folk"]
        got = after(lambda: picture("blue"))
        two = friend.c.get("/facets", params={"versions": True}).json()["genre"]["Folk"]
        check("another picture has another version", two > one, (one, two))
        mine.c.post("/library/write-now")
        check("and keeps it once written to the disk", friend.c.get("/facets", params={"versions": True}).json()["genre"]["Folk"] == two)
        check("without `versions` the answer is the old one", friend.c.get("/facets").json()["genre"] == ["Folk"], friend.c.get("/facets").json())
        os.remove(os.path.join(lib, ".ametone", "facets", "genre", "versions.json"))
        got = after(lambda: check("a picture from before versions gets one", friend.c.get("/facets", params={"versions": True}).json()["genre"]["Folk"] > 0))
        check("which is no news", not any(got.values()), got)

        def look():
            for p in pages.values():
                for u in ("/library", "/playlists", "/pins", "/facets?versions=true", "/facets/kept", "/stats", "/genre"):
                    p.c.get(u)
                p.c.get(f"/library/{ids[1]}/cover")
        got = after(look)
        check("asking for lists is no news, so pages never set each other off", not any(got.values()), got)
    finally:
        srv.kill()  # not asked nicely: the open connections would hold it
    print("ALL PASSED" if all(results) else "FAILED")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
