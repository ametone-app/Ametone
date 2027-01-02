"""Names in every language (LIB-89, LIB-90): signs nobody can see go, letters keep their marks in file names, long names
always save, and a track saved by an older Ametone is found again. Usage: python backend/tests/names_check.py (needs ffmpeg)"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
d = tempfile.mkdtemp(prefix="ametone-names-")
os.environ.update(SAVE_DIRECTORY=d + "/lib", CACHE_DIRECTORY=d + "/cache")
os.makedirs(d + "/lib")
from ametone import names, store  # noqa: E402

bad = 0


def check(ok, what, more=""):
    global bad
    print("PASS " if ok else "FAIL ", what, "" if ok else str(more)[:300])
    bad += not ok


HINDI, THAI = "दिल की धड़कन", "น้ำตาแสงใต้"
check(names.plain("Evil\u202eLive\u200b\nTwo") == "EvilLive Two", "signs nobody can see go, a line break is a space", names.plain("Evil\u202eLive\u200b\nTwo"))
check(names.plain("نام‌ها") == "نام‌ها" and names.plain("👨‍👩‍👧") == "👨‍👩‍👧", "the joiners of Persian and emoji stay")
check(names.tidy("W" * 400) == "W" * 300 and names.tidy("W" * 400, "W" * 400) == "W" * 400, "300 letters at most; one that is not changed stays")
check(names.for_file(HINDI) == HINDI and names.for_file(THAI) == THAI, "file names keep the vowel signs of Hindi and Thai")
check(len(names.for_file("Z" + "\u0301" * 60)) <= 5 and len(names.plain("Z" + "\u0301" * 60)) <= 5, "a tower of accents is cut to four")
check(names.for_file("a/b:c\u202e?") == "abc", "what a file name cannot hold goes as before")
f = names.fit_file("क़ि" * 200)
check(len(f.encode()) <= 230 and names.fit_file("Short") == "Short", "a file name fits the drive", len(f.encode()))

# The ids of tracks saved before, from the name without its marks.
old_name = names.without_marks(HINDI).casefold()
old_id = f"yt1__{hashlib.sha1(f'|{old_name}'.encode()).hexdigest()[:8]}"
check(store.resolve_track_id("yt1", None, None, HINDI) != old_id, "a new track gets an id of its whole name")
store.write_sidecar(old_id, {"track_id": old_id, "filename": old_name + ".mp3"})
check(store.resolve_track_id("yt1", None, None, HINDI) == old_id, "a track saved before is found again")
plain_id = f"yt2__{hashlib.sha1(b'|long exposure').hexdigest()[:8]}"
check(store.resolve_track_id("yt2", None, None, "Long Exposure") == plain_id, "other ids stay as they were")

# A server of its own: long names through the real routes.
port = "18797"
env = {**os.environ, "SAVE_DIRECTORY": d + "/lib2", "CACHE_DIRECTORY": d + "/c2", "AMETONE_AUTH": "off", "AMETONE_NO_DEFAULT_PLUGINS": "1", "LIBRARY_WRITE_DELAY": "0"}
os.makedirs(d + "/lib2")
srv = subprocess.Popen([sys.executable, os.path.join(HERE, "..", "main.py"), "--host", "127.0.0.1", "--port", port], env=env, stdout=open(d + "/log", "w"), stderr=subprocess.STDOUT)
base = f"http://127.0.0.1:{port}"


def call(path, body=None, method="POST"):
    data = None if body is None else json.dumps(body).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(base + path, data, {"Content-Type": "application/json"}, method=method if data else "GET"), timeout=20) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, e.read()[:200]


try:
    for _ in range(80):
        try:
            urllib.request.urlopen(base + "/config", timeout=2)
            break
        except OSError:
            time.sleep(0.25)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=300:duration=2", d + "/a.mp3"], check=True)
    subprocess.run(["curl", "-s", "-o", "/dev/null", "-F", f"files=@{d}/a.mp3;filename={HINDI}.mp3", base + "/library/import"], check=True)
    files = lambda: [f for f in os.listdir(d + "/lib2") if f.endswith(".mp3")]  # noqa: E731
    check(files() == [HINDI + ".mp3"], "an imported file keeps its Hindi name", files())
    one = call("/library")[1]["items"][0]["id"]
    for title in ("W" * 400, "漢" * 5000, THAI, "🎵" * 400, "Evil\u202eLive"):
        code, out = call(f"/library/{one}", {"title": title, "artists": ["Artist " * 90]}, "PATCH")
        time.sleep(0.2)
        now, name = call(f"/library/{one}")[1], files()
        check(code == 200 and len(name) == 1 and len(name[0].encode()) <= 255 and now["title"] == names.tidy(title), f"{title[:8]!r} × {len(title)} saves", (code, out, name))
    up = json.loads(subprocess.run(["curl", "-s", "-F", f"file=@{d}/a.mp3", base + "/upload"], check=True, capture_output=True).stdout)
    code, out = call(f"/save/peek?source_id={up.get('source_id') or up.get('video_id')}&meta_title=A&meta_artist=B&meta_album=C", {"metadata_json": "{}"})
    check(code == 200 and out["exists"] is False, "the question before a save is answered", (code, out, up))
    a = files()
    call(f"/library/{one}", {"genres": ["Jazz"]}, "PATCH")
    time.sleep(0.2)
    check(files() == a, "a further edit keeps the shortened file name", (a, files()))
    check(len(call("/playlists", {"name": "P" * 5000})[1]["name"]) == 300 and call("/playlists", {"name": " \u200b "})[1]["name"] == "Untitled", "playlists too; only signs nobody sees is no name")
    log = open(d + "/log").read()
    check("Traceback" not in log and "rename failed" not in log, "no errors in the server's log", log[-300:])
finally:
    srv.terminate()
    srv.wait(20)
    shutil.rmtree(d, ignore_errors=True)
print("all checks passed" if not bad else f"{bad} FAILED")
sys.exit(bool(bad))
