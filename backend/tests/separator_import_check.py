"""Songs that come in without the editor are split at the Tag Separator (IMP-48): several files, Look for New Files, and an
edit made in another program. Usage (own throwaway server, ffmpeg): python backend/tests/separator_import_check.py"""
import os
import shutil
import subprocess
import sys
import tempfile

import httpx
from mutagen.id3 import ID3, TCON

from outside_changes_check import Server, check, results, until


def main() -> int:
    tmp = tempfile.mkdtemp(prefix="ametone-sep-")
    lib = os.path.join(tmp, "lib")
    os.makedirs(lib)

    def tone(path, hz, **tags):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"sine=f={hz}:d=3", *[x for k, v in tags.items() for x in ("-metadata", f"{k}={v}")], path], check=True)

    srv = Server(lib, os.path.join(tmp, "cache"))
    srv.start()
    try:
        rows = lambda: {it["title"]: it for it in httpx.get(srv.base + "/library", timeout=20).json()["items"]}  # noqa: E731

        def add(*files):
            r = httpx.post(srv.base + "/library/import", files=[("files", (os.path.basename(f), open(f, "rb"))) for f in files], timeout=60)
            r.raise_for_status()
        a, b, c = (os.path.join(tmp, n + ".mp3") for n in "abc")
        tone(a, 300, title="Two", artist="Ann; Bo", genre="Classical; Sonata")
        tone(b, 400, title="Comma", artist="Earth, Wind & Fire", genre="Rock/Pop, Soul")
        tone(c, 500, title="Real", artist="Ann", genre="x")
        t = ID3(c)
        t.setall("TCON", [TCON(3, ["Hip; Hop", "Jazz"])])
        t.save(c)
        add(a, b, c)
        r = rows()
        check("several files: artists and genres are apart", sorted(r["Two"]["artists"]) == ["Ann", "Bo"] and sorted(r["Two"]["genres"]) == ["Classical", "Sonata"], r["Two"])
        check("a comma or a slash stays inside a value", r["Comma"]["artists"] == ["Earth, Wind & Fire"] and r["Comma"]["genres"] == ["Rock/Pop, Soul"], r["Comma"])
        check("values the file keeps apart stay as they are", sorted(r["Real"]["genres"]) == ["Hip; Hop", "Jazz"], r["Real"])
        check("the file itself is not changed", str(ID3(os.path.join(lib, r["Two"]["rel_path"]))["TCON"]) == "Classical; Sonata")
        d = os.path.join(lib, "d.mp3")
        tone(d, 600, title="Found", artist="Cy; Di", genre="Folk; Blues")
        httpx.post(srv.base + "/library/discover?recursive=true", timeout=60).raise_for_status()
        check("Look for New Files splits too", until(lambda: sorted(rows()["Found"]["genres"]) == ["Blues", "Folk"] and sorted(rows()["Found"]["artists"]) == ["Cy", "Di"]), rows().get("Found"))
        t = ID3(d)
        t.setall("TCON", [TCON(3, "Folk; Ballad")])
        t.save(d)
        check("and an edit made in another program", until(lambda: sorted(rows()["Found"]["genres"]) == ["Ballad", "Folk"], 25), rows().get("Found"))
        httpx.patch(srv.base + "/settings", json={"tag_separator": " + "}, timeout=20).raise_for_status()
        e, f = os.path.join(tmp, "e.mp3"), os.path.join(tmp, "f.mp3")
        tone(e, 700, title="Plus", artist="Ed + Fay", genre="Soul + Funk")
        tone(f, 800, title="Old", artist="Gus; Hal", genre="Soul")
        add(e, f)
        r = rows()
        check("another separator is the one that counts", sorted(r["Plus"]["genres"]) == ["Funk", "Soul"] and r["Old"]["artists"] == ["Gus; Hal"], [r["Plus"], r["Old"]])
    finally:
        srv.stop()
        shutil.rmtree(tmp, ignore_errors=True)
    print("ALL PASSED" if all(results) else "FAILED", f"({len(results)})")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
