"""IMP-93: /config names a source's own site only when it is a plain https address.  python backend/tests/source_home_check.py"""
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
print("FAILED " + repr(bad) if bad else f"ok: {len(GOOD)} addresses kept, {len(BAD) + 1} refused")
sys.exit(1 if bad else 0)
