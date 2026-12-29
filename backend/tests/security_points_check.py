"""SEC-01, SEC-06, SEC-16, SEC-20, SEC-24, SEC-26: the sender "null", how large a request may be, what a password's hash
costs, private files, ffmpeg opening nothing but files, and a sign-out the library server did not hear.

Usage (own throwaway servers): python backend/tests/security_points_check.py   (about 40 s)"""
import glob
import hashlib
import json
import os
import re
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx

import remote_connect_check as rcc
from remote_connect_check import ROOT, Server, check, results

MB = 1024 * 1024
JS = {"content-type": "application/json"}


def peak_mb(s) -> int:
    return int(re.search(r"VmHWM:\s+(\d+)", open(f"/proc/{s.p.pid}/status").read())[1]) // 1024


def chunked(s, path, mb, headers=""):
    """A body whose length is not announced; answers the status line."""
    c = socket.create_connection(("127.0.0.1", s.port), 20)
    c.sendall(f"POST {path} HTTP/1.1\r\nHost: 127.0.0.1:{s.port}\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n{headers}\r\n".encode())
    piece = b"%x\r\n" % MB + b"1" * MB + b"\r\n"
    try:
        for _ in range(mb):
            c.sendall(piece)
        c.sendall(b"0\r\n\r\n")
    except OSError:
        pass  # refused while sending
    try:
        return c.recv(200).split(b"\r\n")[0].decode()
    except OSError:
        return "closed"


def senders(tmp, up):
    s = up("open", AMETONE_AUTH="off")
    ask = lambda origin, method="GET", path="/library": httpx.request(method, s.base + path, headers={"origin": origin} if origin else {}, timeout=10).status_code
    check("sign-in off: a closed-off frame of a website reads nothing", ask("null") == 403, ask("null"))
    check("  and changes nothing", ask("null", "POST", "/library/rebuild") == 403)
    check("  another website neither", ask("https://evil.example") == 403)
    for who in (None, s.base, "http://localhost", "capacitor://localhost", "http://192.168.1.20:8000"):
        check(f"  as before: {who or 'no sender'}", ask(who) == 200, ask(who))


def sizes(tmp, up):
    s = up("sizes")
    admin = httpx.Client(base_url=s.base, timeout=60)
    admin.post("/auth/setup", json={"name": "ann", "password": "password-ann", "code": "TEST2345"}).raise_for_status()
    anyone = httpx.Client(base_url=s.base, timeout=60)
    was = peak_mb(s)
    try:
        code = anyone.post("/auth/login", content=b'{"name": "' + b"a" * 200 * MB + b'"}', headers=JS).status_code
    except httpx.HTTPError:
        code = "closed"
    check("200 MB to the sign-in, without an account: refused", code in (413, "closed"), code)
    line = chunked(s, "/auth/login", 200)
    check("  also without its length", "413" in line or line == "closed", line)
    check(f"  and the server's memory stays ({was} to {peak_mb(s)} MB)", peak_mb(s) - was < 40, peak_mb(s))
    check("a name and a password still sign in", anyone.post("/auth/login", json={"name": "ann", "password": "password-ann"}).status_code == 200)
    check("a guest's link takes no large request", httpx.post(f"{s.base}/share/abc/api/listen", content=b"1" * 2 * MB, headers=JS).status_code == 413)
    ids = [f"some-source-id-{i:08d}" for i in range(100_000)]
    r = admin.post("/library/sizes", json={"ids": ids})
    check("signed in: 100,000 tracks in one request are no matter", r.status_code != 413, r.status_code)
    r = admin.post("/playlists", content=b'{"name": "' + b"a" * 65 * MB + b'"}', headers=JS)
    check("  65 MB are", r.status_code == 413 and r.json()["detail"], r.status_code)
    png = "A" * (20 * MB)
    r = admin.put("/auth/picture", json={"cover_base64": png})
    check("  a large picture reaches the account's page", r.status_code != 413, r.status_code)
    r = admin.post("/uploads", json={"name": "a.mp3", "size": 100 * MB})
    check("  files keep their own limit", r.status_code == 200 and admin.put(f"/uploads/{r.json()['id']}?offset=0", content=b"1" * 5 * MB).status_code == 200, r.status_code)
    return s


def hashes(s):
    path = os.path.join(os.path.dirname(s.cache), "music", ".ametone", "auth.json")
    s.stop()
    doc = json.load(open(path))
    parts = lambda: json.load(open(path))["users"][0]["pw"].split("$")
    check("a password's hash goes through its memory three times", parts()[1:4] == ["32768", "8", "3"], parts()[:4])
    salt = secrets.token_bytes(16)
    doc["users"][0]["pw"] = f"scrypt$32768$8$1${salt.hex()}${hashlib.scrypt(b'password-ann', salt=salt, n=2 ** 15, r=8, p=1, dklen=32, maxmem=64 * MB).hex()}"
    json.dump(doc, open(path, "w"))
    s.start()
    t = time.monotonic()
    ok = httpx.post(s.base + "/auth/login", json={"name": "ann", "password": "password-ann"}, timeout=20).status_code == 200
    took = time.monotonic() - t
    s.stop()
    check(f"one made before still signs in ({took:.1f} s) and is made anew", ok and parts()[3] == "3", parts()[:4])
    s.start()


def private(tmp):
    sys.path.insert(0, ROOT)
    from ametone import settings
    seen, real = [], os.replace
    old = os.umask(0)
    try:
        p = os.path.join(tmp, "secret.tmp")
        open(p, "w").close()  # a leftover anyone may read
        with settings.private_file(p) as f:
            seen.append(stat.S_IMODE(os.stat(p).st_mode))
            f.write("x")
    finally:
        os.umask(old)
    check("a file with secrets is private before anything is in it", seen == [0o600], [oct(m) for m in seen])
    src = {f: open(f).read() for f in glob.glob(os.path.join(ROOT, "ametone", "**", "*.py"), recursive=True)}
    check("  and none gets its mode afterwards", not [f for f, t in src.items() if "os.chmod(" in t])
    return src


def ffmpeg(tmp, src):
    loose = []
    for f, t in src.items():
        for m in re.finditer(r"""(["'])-i\1, ([^\],]+)""", t):
            what, before = m[2].strip("\"'"), t[max(0, m.start() - 60):m.start()]
            if what != "pipe:0" and "lavfi" not in before and "FILES_ONLY" not in before and "ir[" not in what:
                loose.append(f"{os.path.basename(f)}: {m[0]}")
        loose += [os.path.basename(f) for m in re.finditer(r"""\[(["'])ffprobe\1.{0,30}""", t) if "FILES_ONLY" not in m[0]]
    check("every ffmpeg and ffprobe call on a music file opens files only", not loose, loose)
    from ametone import render
    asked = []

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            asked.append(self.path)
            self.send_error(404)

        def log_message(self, *a):
            pass
    web = HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    at = f"http://127.0.0.1:{web.server_port}/x.mp3"
    for name, text in (("a.mp3", f"#EXTM3U\n#EXT-X-TARGETDURATION:9\n#EXTINF:9,\n{at}\n#EXT-X-ENDLIST\n"), ("b.mp3", f"ffconcat version 1.0\nfile '{at}'\n")):
        p = os.path.join(tmp, name)
        open(p, "w").write(text)
        check(f"a trick file ({name}) is no music and opens no address", render.get_audio_duration(p) is None and not asked, asked)
    good = os.path.join(tmp, "good.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=3", good], check=True)
    check("music is still read", abs((render.get_audio_duration(good) or 0) - 3) < 0.2, render.get_audio_duration(good))
    web.shutdown()


def signed_out_while_away(tmp, s, up):
    d_srv = up("desk", library=False, AMETONE_LAUNCH_TOKEN=rcc.TOKEN)
    d = httpx.Client(base_url=d_srv.base, timeout=60, headers={"X-Ametone-Token": rcc.TOKEN})
    d.post("/remote/connect", json={"url": s.base, "headers": [], "name": "ann", "password": "password-ann"})
    left = os.path.join(d_srv.cache, "remote", "left.json")
    tok = json.load(open(os.path.join(d_srv.cache, "remote", "session.json")))["token"]
    alive = lambda: httpx.get(s.base + "/library", headers={"Authorization": f"Bearer {tok}"}, timeout=10).status_code == 200
    check("the desktop app is signed in", alive())
    s.stop()
    r = d.post("/remote/signout").json()
    check("signed out while the server is away: here at once, and it says so", r.get("told") is False and d.get("/remote/servers").status_code == 200, r)
    check("  the app keeps nothing but the reminder, for its own eyes", not os.path.exists(os.path.join(d_srv.cache, "remote", "session.json"))
          and stat.S_IMODE(os.stat(left).st_mode) == 0o600)
    other = rcc.Fake(s.port, rcc.like_ametone("another-server"))
    d.post("/remote/signout")
    check("  another server at that address never gets it", not any(tok in line for line in other.seen), other.seen[:3])
    other.stop()
    s.start()
    check("  the session is still there", alive())
    r = d.post("/remote/signout").json()
    check("the server is back: it ends the session", r.get("told") is True and not alive() and not os.path.exists(left), r)


def main() -> int:
    tmp = tempfile.mkdtemp(prefix="ametone-security-")
    running = []
    up = lambda *a, **k: running.append(x := Server(tmp, *a, **k).start()) or x
    try:
        senders(tmp, up)
        s = sizes(tmp, up)
        hashes(s)
        ffmpeg(tmp, private(tmp))
        signed_out_while_away(tmp, s, up)
    finally:
        for x in running:
            x.stop()
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{sum(results)}/{len(results)} passed")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
