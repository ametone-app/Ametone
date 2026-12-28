"""The page's scripts and styles go out packed: smaller, the same content, 304 when unchanged, whole for one who cannot
unpack and for a range; pictures and fonts as they are; a share link's page the same.

Usage: python backend/tests/packed_check.py"""
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
tmp = tempfile.mkdtemp(prefix="ametone-packed-")
ui = os.path.join(tmp, "ui")
os.makedirs(os.path.join(ui, "assets"))
os.environ.update(CACHE_DIRECTORY=os.path.join(tmp, "cache"), AMETONE_AUTH="off", AMETONE_NO_DEFAULT_PLUGINS="1", AMETONE_UI_DIR=ui)
SCRIPT = "\n".join(f"export const a{i} = {i};" for i in range(9000)).encode()
for name, body in {"index-a1.js": SCRIPT, "index-a1.css": b".a{color:red}\n" * 900, "font-a1.woff2": b"\x00\x01" * 4000, "tiny-a1.js": b"1;"}.items():
    with open(os.path.join(ui, "assets", name), "wb") as fh:
        fh.write(body)
with open(os.path.join(ui, "index.html"), "w") as fh:
    fh.write("<html></html>")

from fastapi.testclient import TestClient  # noqa: E402
from ametone.app import app  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"))


c = TestClient(app, base_url="http://localhost")
get = lambda name, **h: c.get(f"/assets/{name}", headers={"accept-encoding": "identity", **{k.replace("_", "-"): v for k, v in h.items()}})  # noqa: E731
r = get("index-a1.js", accept_encoding="gzip, deflate, br")
check("a script goes out packed, with the same content", r.headers.get("content-encoding") == "gzip" and r.content == SCRIPT
      and int(r.headers["content-length"]) < len(SCRIPT) / 3, dict(r.headers))
check("it says what it is, and asks to be checked again", r.headers["content-type"].startswith("text/javascript") and r.headers["cache-control"] == "no-cache"
      and "Accept-Encoding" in r.headers["vary"], dict(r.headers))
tag = r.headers["etag"]
check("unchanged: 304, also with a proxy's weak tag", all(get("index-a1.js", accept_encoding="gzip", if_none_match=t).status_code == 304 for t in (tag, f"W/{tag}", f'"x", {tag}')))
for what, h in {"no packing asked": {}, "packing refused": {"accept_encoding": "gzip;q=0"}}.items():
    r = get("index-a1.js", **h)
    check(f"{what}: whole", "content-encoding" not in r.headers and r.content == SCRIPT and r.headers["etag"] != tag, dict(r.headers))
r = get("index-a1.js", accept_encoding="gzip", range="bytes=0-9")
check("a range comes from the file itself", r.status_code == 206 and r.content == SCRIPT[:10], r.status_code)
check("styles too", get("index-a1.css", accept_encoding="gzip").headers.get("content-encoding") == "gzip")
check("fonts and tiny files as they are", all("content-encoding" not in get(n, accept_encoding="gzip").headers for n in ("font-a1.woff2", "tiny-a1.js")))
check("a file that is not there: 404", get("nothing.js", accept_encoding="gzip").status_code == 404)
with open(os.path.join(ui, "assets", "index-a1.js"), "wb") as fh:
    fh.write(SCRIPT + b"\n//new")
r = get("index-a1.js", accept_encoding="gzip", if_none_match=tag)
check("a changed file is sent anew", r.status_code == 200 and r.content.endswith(b"//new"), r.status_code)
r = c.get("/share/abc/assets/index-a1.js", headers={"accept-encoding": "gzip"})
check("a share link's page: packed, kept for a year", r.headers.get("content-encoding") == "gzip" and "immutable" in r.headers["cache-control"], (r.status_code, dict(r.headers)))
print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
