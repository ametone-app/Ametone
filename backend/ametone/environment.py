"""How environment variables are read: switches, secrets from a file, and what the log says about one that is wrong."""
import difflib
import logging
import os
from functools import lru_cache

ON, OFF = ("1", "true", "yes", "on"), ("0", "false", "no", "off")

LEVELS = ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")

# name -> on when it is not set
SWITCHES = {
    "SERVE_UI": True, "AMETONE_AUTH": True, "AMETONE_API_DOCS": False, "AMETONE_NO_DEFAULT_PLUGINS": False,
    "AMETONE_NO_PLUGIN_UPDATE": False, "AMETONE_ALLOW_PLUGIN_INSTALL": False, "AMETONE_ALLOW_REMOTE_SETUP": False,
}
# Secrets that can come from a file named in <name>_FILE (AMETONE_ADMIN_PASSWORD's is read in auth.py).
FROM_FILE = ("REMOTE_ACCESS_SECRET", "AMETONE_SETUP_CODE")
KNOWN = {
    *SWITCHES, *FROM_FILE, *(f"{n}_FILE" for n in FROM_FILE), "AMETONE_ADMIN_USER", "AMETONE_ADMIN_PASSWORD",
    "AMETONE_ADMIN_PASSWORD_FILE", "AMETONE_ALLOWED_HOSTS", "AMETONE_PLUGINS", "AMETONE_REMOTE_HEADERS_FILE",
    "AMETONE_LOG_FILE", "AMETONE_LOG_MAX_MB", "AMETONE_LOG_KEEP",
    # Set by the desktop app, the packages and the checks.
    "AMETONE_LAUNCH_TOKEN", "AMETONE_UI_DIR", "AMETONE_SOFA", "AMETONE_DEMO", "AMETONE_DETAILS_SPEED", "AMETONE_BACKEND",
    "AMETONE_PYTHON", "AMETONE_ELECTRON", "AMETONE_SOURCE", "AMETONE_VERSION",
}


def switch(name: str) -> bool:
    """1/true/yes/on or 0/false/no/off; anything else counts as not set (problems() says so)."""
    v = os.environ.get(name, "").strip().lower()
    return v in ON if v in ON + OFF else SWITCHES[name]


def log_level() -> str:
    v = os.environ.get("LOG_LEVEL", "").strip().upper()
    return v if v in LEVELS else "INFO"


@lru_cache(maxsize=None)
def _read(path: str) -> tuple[str, str]:
    """(what the file holds, why it cannot be read); read once, like a variable."""
    try:
        with open(path, encoding="utf-8") as fh:
            text = fh.read().strip()
        return text, "" if text else "it is empty"
    except (OSError, ValueError) as e:
        return "", getattr(e, "strerror", None) or "it is not text"


def secret(name: str) -> str:
    """Its value, or what the file in <name>_FILE holds; the file wins."""
    path = os.environ.get(f"{name}_FILE", "").strip()
    return _read(path)[0] if path else os.environ.get(name, "").strip()


def problems() -> list[str]:
    """What is wrong with the variables that are no setting (settings.problems has those). Never a secret's value."""
    out = []
    for name in SWITCHES:
        v = os.environ.get(name, "").strip()
        if v and v.lower() not in ON + OFF:
            out.append(f"{name} is neither on (1) nor off (0): it stays {'on' if SWITCHES[name] else 'off'}.")
    level = os.environ.get("LOG_LEVEL", "").strip()
    if level and level.upper() not in LEVELS:
        out.append(f"LOG_LEVEL is none of {', '.join(LEVELS)}: INFO is used.")
    for name in FROM_FILE:
        path = os.environ.get(f"{name}_FILE", "").strip()
        if path and _read(path)[1]:
            out.append(f"{name}_FILE cannot be used: {_read(path)[1]} ({path}).")
    for name, kind in (("AMETONE_LOG_MAX_MB", float), ("AMETONE_LOG_KEEP", int)):
        try:
            kind(os.environ.get(name) or 1)
        except ValueError:
            out.append(f"{name} is not a number.")
    for name in sorted(os.environ):
        if name.startswith("AMETONE_") and name not in KNOWN:
            near = difflib.get_close_matches(name, KNOWN, 1, 0.8)
            out.append(f"{name} is no variable of Ametone{f': is {near[0]} meant?' if near else '.'}")
    return out


def report(log: logging.Logger, more: list[str]) -> None:
    """Every problem in the log, once at the start."""
    for line in problems() + more:
        log.warning("Environment: %s", line)
