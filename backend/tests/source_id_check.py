"""Records and an index from before the name `source_id` get it at start: numbers, plays, dates and originals stay, the former
name goes, and so it does in the Trash's list.
Usage: python backend/tests/source_id_check.py   (project venv)"""
import json
import os
import shutil
import sqlite3
import sys
import tempfile

tmp = tempfile.mkdtemp(prefix="ametone-source-")
os.environ.update(SAVE_DIRECTORY=os.path.join(tmp, "lib"), CACHE_DIRECTORY=os.path.join(tmp, "cache"), AMETONE_NO_DEFAULT_PLUGINS="1")
os.makedirs(os.environ["SAVE_DIRECTORY"])
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ametone import store, trash, writeback  # noqa: E402
from ametone.config import DOWNLOAD_DIR, ORIGINALS_DIR, db, ensure_cache_dirs  # noqa: E402
from ametone.database import source_of  # noqa: E402

FAILED = []


def check(ok: bool, what: str) -> None:
    print("ok  " if ok else "FAIL", what)
    if not ok:
        FAILED.append(what)


def record(tid: str, source: str, **more) -> dict:
    sc = {"schema_version": 2, "track_id": tid, "old_id": source, "source_url": "upload:x", "rel_path": f"{tid}.mp3", "filename": f"{tid}.mp3",
          "updated_at": "2026-01-01T00:00:00", "created_at": "2025-01-01T00:00:00", "stats": {"play_count": 7}, "metadata": {"title": tid}, **more}
    store.write_sidecar(tid, sc)
    return sc


try:
    ensure_cache_dirs()
    os.makedirs(store.META_DIR, exist_ok=True)
    os.makedirs(trash._dir(), exist_ok=True)
    live = {"ab__cd-EF12__0123abcd": "ab__cd-EF12", "plain__id_1": "plain__id_1", "loc0123456789ab": "loc0123456789ab"}
    was = {t: record(t, s) for t, s in live.items()}
    record("gone__89abcdef", "gone", trashed={"at": 1, "rel_path": "gone.mp3"})
    for s in (*live.values(), "gone", "nobody"):
        with open(os.path.join(ORIGINALS_DIR, s + ".webm"), "w") as fh:
            fh.write("x")
    writeback.write_json(trash._index_path(), {"gone__89abcdef": {"title": "Gone", "old_id": "gone", "at": 1}})
    writeback.flush()

    # The index as an older version made it: the same table, the column under another name, numbers with gaps.
    db.rebuild_from_sidecars(store.META_DIR, DOWNLOAD_DIR)
    with sqlite3.connect(db.db_path) as c:
        c.execute("ALTER TABLE audio_files RENAME COLUMN source_id TO old_id")
        c.execute("UPDATE audio_files SET id = id + 6000")
        ids = dict(c.execute("SELECT track_id, id FROM audio_files").fetchall())
    c.close()

    db.init_db()
    store.cleanup_stale_sidecars()
    db.rebuild_from_sidecars(store.META_DIR, DOWNLOAD_DIR)
    check(store.name_source_ids() == 4 and store.name_source_ids() == 0, "every record is converted, once")
    writeback.flush()
    with sqlite3.connect(db.db_path) as c:
        rows = {t: (i, s) for t, i, s in c.execute("SELECT track_id, id, source_id FROM audio_files")}
    c.close()
    check(rows == {t: (ids[t], s) for t, s in live.items()}, "tracks keep their numbers and sources in the index")
    now = {t: store.read_sidecar(t) for t in live}
    check(all(now[t] == {**{k: v for k, v in was[t].items() if k != "old_id"}, "source_id": live[t]} for t in live), "nothing else in a record changes")
    check(sorted(os.listdir(ORIGINALS_DIR)) == sorted(s + ".webm" for s in (*live.values(), "gone")), "originals in use stay, one of no track goes")
    with open(trash._index_path()) as fh:
        entry = json.load(fh)["gone__89abcdef"]
    check(entry["source_id"] == "gone" and "old_id" not in entry, "the Trash's list too")
    check(source_of({}, "plain") == "plain" and source_of({"track_id": "a__b"}) == "a__b", "an id with __ of its own stays whole")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print(f"{len(FAILED)} failed" if FAILED else "all good")
sys.exit(1 if FAILED else 0)
