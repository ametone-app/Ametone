"""IMP-93: /config names a source's own site only when it is a plain https address. IMP-95: Music Only reaches a plugin only when it has it.  python backend/tests/source_home_check.py"""
import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("CACHE_DIRECTORY", tempfile.mkdtemp())
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ametone import sources

GOOD = ["https://archive.org/", "https://archive.org", "https://archive.org/details/audio?sort=-date"]
BAD = ["", None, 5, "http://archive.org/", "javascript:alert(1)", "https://", "https://a b.org", "https://a.org/\nx", "https://u@a.org/",
       "https://a.org/<b>", "file:///etc", "https://a.org/\n"]
bad = [u for u in GOOD if sources._home(type("S", (), {"home": u})()) != u]
bad += [u for u in BAD if sources._home(type("S", (), {"home": u})()) != ""]
if sources._home(object()) != "":
    bad.append("no member")


class Old:
    id, calls = "old", []
    def search(self, query, limit):
        self.calls.append((query, limit))
        return [{"id": "x"}]


class New(Old):
    id, calls, music_only = "new", [], True
    def search(self, query, limit, music_only=True):
        self.calls.append(music_only)
        return []


old, new = Old(), New()
sources.active = lambda: [old, new]
if [s["music_only"] for s in sources.describe()] != [False, True]:
    bad.append("music_only in /config")
for on in (True, False):
    sources.search("q", 30, "old", on)
    sources.search("q", 30, "new", on)
if old.calls != [("q", 30)] * 2 or new.calls != [True, False]:
    bad.append(("music_only", old.calls, new.calls))
print("FAILED " + repr(bad) if bad else f"ok: {len(GOOD)} addresses kept, {len(BAD) + 1} refused")
sys.exit(1 if bad else 0)
