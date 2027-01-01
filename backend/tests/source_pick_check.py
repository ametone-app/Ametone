"""A link two sources know (IMP-98): a search result opens with the source it came from, a pasted link that one source
refuses goes to the next.

Usage: python backend/tests/source_pick_check.py"""
import os
import sys
import tempfile

os.environ["CACHE_DIRECTORY"] = tempfile.mkdtemp(prefix="ametone-pick-")
os.environ.pop("AMETONE_PLUGINS", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from ametone import plugins, sources  # noqa: E402

failed = 0


def check(ok, what, got=None):
    global failed
    print(("PASS " if ok else "FAIL ") + what + ("" if ok else f"  ({got})"))
    failed += not ok


class Src:
    def __init__(self, sid, refuses=(), broken=()):
        self.id = self.name = sid
        self._ametone_pkg, self.refuses, self.broken = sid, refuses, broken

    def item_id(self, url):
        if url in self.broken:
            raise ValueError(f"{self.id}: broken")
        return f"{self.id}_1" if url.startswith("https://site/") else None

    def info(self, url):
        if url in self.refuses:
            raise ValueError(f"{self.id}: no open licence")
        return {"title": self.id}

    def cover(self, url):
        return self.id.encode()

    def search(self, q, limit):
        return [{"id": "x", "url": "https://site/found", "title": q}]


sources._sources.update(first=Src("first", ["https://site/closed", "https://site/none"], ["https://site/broken"]),
                        second=Src("second", ["https://site/none"]))
plugins.state = lambda: {"specs": {"first": "x", "second": "x"}, "disabled": []}
plugins.env_specs = lambda: {}

check(sources.info("https://site/a")["source"] == "first", "a pasted link opens with the first source that knows it")
sources.search("rain", source_id="second")
got = sources.info("https://site/found")
check((got["source"], got["video_id"]) == ("second", "second_1"), "a result opens with the source it was found in", got)
check(sources.cover("https://site/found") == b"second" and sources.item_id("https://site/found") == "second_1", "its cover and its audio come from there too")
check(sources.info("https://site/closed")["source"] == "second", "a link the first refuses goes to the next")
check(sources.cover("https://site/closed") == b"second", "and stays there")
check(sources.info("https://site/broken")["source"] == "second", "so does one the first calls broken")
for url, error, what in (("https://site/none", "first: no open licence", "refused by all: the first refusal is said"), ("https://other/", "No installed source handles this link.", "known to none: said so")):
    try:
        sources.info(url)
        check(False, what, "opened")
    except ValueError as e:
        check(str(e) == error, what, e)
print("ALL PASSED" if not failed else f"{failed} FAILED")
sys.exit(1 if failed else 0)
