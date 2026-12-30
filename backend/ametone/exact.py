"""MP3 sound in an MP4 file, as it is: in an MP3 a browser finds a place only roughly (up to a second off), in this one
exactly. Devices that play the same music together ask for it (PLY-73). The newest are kept on the cache drive."""
import hashlib
import json
import logging
import os
import shutil
import subprocess
import threading
from typing import Optional

from .config import CACHE_DIR
from .media_tool import FILES_ONLY

log = logging.getLogger("ametone.exact")

MIME = "audio/mp4"
KEEP = 20
_dir = os.path.join(CACHE_DIR, "exact")
_lock = threading.Lock()


def copy_of(src: str, track_id: str, version: str) -> Optional[str]:
    """The exact copy of this MP3 file, made now if it is missing. None: it could not be made."""
    path = os.path.join(_dir, hashlib.sha1(f"{track_id}|{version}".encode()).hexdigest() + ".m4a")
    with _lock:
        if not os.path.exists(path) and not _make(src, path):
            return None
        os.utime(path)
        _sweep()
    return path


def _lead_in(src: str) -> int:
    """How many silent frames the MP3 begins with. Left in, a browser would skip them after a jump but not from the start."""
    r = subprocess.run([shutil.which("ffprobe") or "ffprobe", "-v", "error", *FILES_ONLY, "-select_streams", "a:0", "-show_entries",
                        "stream=start_time,sample_rate", "-of", "json", src], capture_output=True, text=True, timeout=30)
    s = json.loads(r.stdout)["streams"][0]
    rate = int(s["sample_rate"])
    return round(float(s.get("start_time") or 0) * rate / (1152 if rate >= 32000 else 576))


def _make(src: str, path: str) -> bool:
    os.makedirs(_dir, exist_ok=True)
    tmp = path + ".part"
    try:
        r = subprocess.run([shutil.which("ffmpeg") or "ffmpeg", "-nostdin", "-v", "error", "-y", *FILES_ONLY, "-i", src, "-map", "0:a:0",
                            "-map_metadata", "-1", "-c", "copy", "-bsf:a", f"noise=drop=lt(n\\,{_lead_in(src)})",
                            "-avoid_negative_ts", "make_zero", "-use_editlist", "0", "-movflags", "+faststart", "-f", "mp4", tmp], capture_output=True, text=True, timeout=60)
        if r.returncode != 0:
            log.warning("no exact copy of %s: %s", os.path.basename(src), (r.stderr or "").strip()[-200:])
            return False
        os.replace(tmp, path)
        return True
    except (OSError, ValueError, LookupError, subprocess.SubprocessError) as e:
        log.warning("no exact copy of %s: %s", os.path.basename(src), e)
        return False
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def _sweep() -> None:
    files = sorted((os.path.join(_dir, f) for f in os.listdir(_dir)), key=os.path.getmtime, reverse=True)
    for f in files[KEEP:]:
        try:
            os.remove(f)
        except OSError:
            pass
