"""Runtime settings: environment variable > <cache root>/settings.json > default, read on every use. A setting set by
its variable is locked in the page. With a library a copy without the secrets is kept in .ametone/settings.json, for a
cache folder that was emptied."""
import json
import math
import os
import threading
from dataclasses import dataclass
from typing import Optional, Union

from . import environment

Value = Union[float, str]


@dataclass(frozen=True)
class Spec:
    env: str
    default: Value
    label: str
    help: str
    min: float = 0.0
    max: float = 0.0
    unit: str = "GB"
    # "number" (min..max), "text", or "secret" (text that is never sent back: describe() only says whether it is set)
    kind: str = "number"


SPECS: dict[str, Spec] = {
    "hot_cache_gb": Spec(
        env="HOT_CACHE_GB", default=2.0, min=0.0, max=1000.0, label="Hot Tier Budget",
        help="Space for copies of your most-listened tracks on the cache disk. 0 turns the hot tier off.",
    ),
    "upload_max_gb": Spec(
        env="UPLOAD_MAX_GB", default=4.0, min=0.1, max=1000.0, label="Largest Upload",
        help="The largest file this server takes in one upload (imports, phone tracks).",
    ),
    "preview_cache_gb": Spec(
        env="PREVIEW_CACHE_GB", default=2.0, min=0.5, max=1000.0, label="Preview Cache Size",
        help="Space for rendered preview chunks; the oldest are removed beyond it.",
    ),
    "public_url": Spec(
        env="PUBLIC_URL", default="", kind="text", unit="", label="Public Address",
        help="The address people outside your home use to reach this server (e.g. https://music.example.com). "
             "Share links always use it, whichever address you opened Ametone at.",
    ),
    "tag_separator": Spec(
        env="TAG_SEPARATOR", default=";", kind="text", unit="", label="Tag Separator",
        help="Between the values of a field with several (artists, genres, custom tags) where a file holds them as one "
             "text. Most players split on \";\".",
    ),
    "library_write_delay": Spec(
        env="LIBRARY_WRITE_DELAY", default=15.0, min=0.0, max=1440.0, unit="min", label="Library Write Delay",
        help="Small edits (titles, plays, playlists) wait on the cache disk up to this long and reach the music disk "
             "together, or sooner when it is awake anyway. 0 writes each one at once.",
    ),
    "library_write_batch": Spec(
        env="LIBRARY_WRITE_BATCH", default=50.0, min=1.0, max=10000.0, unit="changes", label="Library Write Batch",
        help="Write the waiting edits as soon as this many have collected.",
    ),
    # Remote-library mode: a backend without a music folder of its own uses the
    # library of another Ametone server. Only read when this backend has no save directory.
    "remote_urls": Spec(
        env="REMOTE_URLS", default="", kind="text", unit="", label="Library Server",
        help="Addresses of the Ametone server that owns the library, tried in order, separated by commas.",
    ),
    "remote_access_id": Spec(
        env="REMOTE_ACCESS_ID", default="", kind="text", unit="", label="Access Client ID",
        help="Cloudflare Access service token ID for every address (environment setups); the Settings page stores one per address.",
    ),
    "remote_access_secret": Spec(
        env="REMOTE_ACCESS_SECRET", default="", kind="secret", unit="", label="Access Client Secret",
        help="Cloudflare Access service token secret, sent with every request to the server.",
    ),
}

_path: Optional[str] = None
_copy: Optional[str] = None
_lock = threading.Lock()


def private_file(path: str):
    """A new file to write text into that only this user can read, from its first moment."""
    if os.path.exists(path):
        os.remove(path)  # a leftover would keep its own permissions
    return os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8")


def init(cache_root: str, library: Optional[str] = None) -> None:
    """Without settings in the cache folder, those kept beside the library come back."""
    global _path, _copy
    _path = os.path.join(cache_root, "settings.json")
    _copy = os.path.join(library, ".ametone", "settings.json") if library else None
    if not _copy or os.path.exists(_path):
        return
    try:
        with open(_copy, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            _store(data)
    except (OSError, ValueError):
        pass


def _store(data: dict) -> None:
    tmp = _path + ".tmp"
    with private_file(tmp) as f:  # may hold secrets (settings of kind "secret")
        json.dump(data, f, indent=2)
    os.replace(tmp, _path)


def keep_copy() -> None:
    """The copy beside the library follows the settings (writeback.py must be set up)."""
    from . import folder, writeback
    if not _copy or not os.path.exists(_path or ""):
        return
    data = {k: v for k, v in _file().items() if k in SPECS and SPECS[k].kind != "secret"}
    try:
        if writeback.read_json(_copy) != data:
            writeback.write_json(_copy, data, mode=0o600)
    except (OSError, folder.FolderAway):
        pass  # followed at the next change or start


def _file() -> dict:
    if not _path:
        return {}
    try:
        with open(_path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _env(spec: Spec) -> Optional[Value]:
    return _read_env(spec)[0]


def _read_env(spec: Spec) -> tuple[Optional[Value], str]:
    """(the variable's value, what is wrong with it): no number is not used, one outside the limits becomes the nearest."""
    raw = environment.secret(spec.env) if spec.kind == "secret" else os.environ.get(spec.env, "").strip()
    if not raw:
        return None, ""
    if spec.kind != "number":
        return raw, ""
    try:
        v = float(raw)
    except ValueError:
        v = math.nan
    if not math.isfinite(v):
        return None, f"{spec.env} is not a number, so it is not used"
    near = min(max(v, spec.min), spec.max)
    return near, "" if near == v else f"{spec.env} goes from {spec.min:g} to {spec.max:g}, so {near:g} is used"


def problems() -> list[str]:
    return [f"{p}." for p in (_read_env(s)[1] for s in SPECS.values()) if p]


def _valid(spec: Spec, value) -> bool:
    if spec.kind != "number":
        return isinstance(value, str) and len(value) <= 2000
    return isinstance(value, (int, float)) and not isinstance(value, bool) and spec.min <= value <= spec.max


def get(key: str) -> Value:
    spec = SPECS[key]
    env = _env(spec)
    if env is not None:
        return env
    value = _file().get(key)
    if _valid(spec, value):
        return value.strip() if isinstance(value, str) else float(value)
    return spec.default


def locked(key: str) -> bool:
    """Set by its environment variable (the page cannot change it)."""
    return _env(SPECS[key]) is not None


def get_number(key: str) -> float:
    return float(get(key))


def get_text(key: str) -> str:
    return str(get(key))


def tag_separator() -> str:
    """The library's tag separator: never empty, at most 5 characters."""
    v = str(_env(SPECS["tag_separator"]) or _file().get("tag_separator") or "")[:5]
    return v if v.strip() or v == " " else ";"


def describe() -> list[dict]:
    """Every setting with its value, where the value comes from, and whether the page may change it."""
    stored = _file()
    out = []
    for key, spec in SPECS.items():
        env, problem = _read_env(spec)
        source = "env" if env is not None else "file" if key in stored else "default"
        value = get(key)
        if spec.kind == "secret":
            value = bool(value)  # whether it is set; the secret itself never leaves the backend
        out.append({
            "key": key, "value": value, "kind": spec.kind, "source": source, "locked": env is not None, "env": spec.env,
            "default": spec.default, "min": spec.min, "max": spec.max, "unit": spec.unit,
            "label": spec.label, "help": spec.help, "problem": problem,
        })
    return out


class SettingError(ValueError):
    pass


def update(changes: dict) -> list[dict]:
    """Validate and store changes (all or none). `None` as a value resets that setting to its default."""
    for key, value in changes.items():
        spec = SPECS.get(key)
        if spec is None:
            raise SettingError("Unknown setting.")
        if _env(spec) is not None:
            raise SettingError(f"{spec.label} is set by the server and cannot be changed here.")
        if value is not None and not _valid(spec, value):
            if spec.kind != "number":
                raise SettingError(f"{spec.label} must be text")
            raise SettingError(f"{spec.label} must be between {spec.min:g} and {spec.max:g} {spec.unit}")
    if not _path:
        raise SettingError("Settings are not available yet")
    with _lock:
        data = _file()
        for key, value in changes.items():
            if value is None:
                data.pop(key, None)
            else:
                data[key] = value.strip() if isinstance(value, str) else float(value)
        _store(data)
        keep_copy()
    return describe()
