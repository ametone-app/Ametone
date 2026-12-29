"""The server starts on every Python it may run on (pyproject.toml): each module is loaded, then the server answers /config.

Usage: python backend/tests/python_versions_check.py [3.11 3.13 ...]   (needs uv, which fetches the Pythons and libraries)
Newer Pythons read annotations late, so a missing import can stay hidden on the one used for development.
"""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import tomllib
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOAD = "import importlib, pkgutil, ametone; [importlib.import_module(m.name) for m in pkgutil.walk_packages(ametone.__path__, 'ametone.') if not m.name.endswith('__main__')]"


def start(version: str) -> str:
    """'' when the server starts on this Python, else what went wrong."""
    needs = tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]["dependencies"]
    run = ["uv", "run", "--isolated", "--no-project", "--python", version, *[a for n in needs for a in ("--with", n)], "python"]
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "PYTHONPATH": str(ROOT / "backend"), "CACHE_DIRECTORY": f"{tmp}/cache", "SAVE_DIRECTORY": f"{tmp}/music",
               "AMETONE_NO_DEFAULT_PLUGINS": "1", "PYTHONDONTWRITEBYTECODE": "1"}
        os.makedirs(env["SAVE_DIRECTORY"])
        loaded = subprocess.run([*run, "-W", "error::SyntaxWarning", "-c", LOAD], env=env, capture_output=True, text=True)
        if loaded.returncode:
            return loaded.stderr.strip().splitlines()[-1]
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        with open(f"{tmp}/log", "w+") as out:
            server = subprocess.Popen([*run, "-m", "uvicorn", "ametone.app:app", "--port", str(port)], env=env, stdout=out, stderr=out)
            try:
                for _ in range(120):
                    if server.poll() is not None:
                        break
                    try:
                        return "" if json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/config", timeout=2)).get("version") else "no version in /config"
                    except OSError:
                        time.sleep(0.25)
                out.seek(0)
                return (out.read().strip().splitlines() or ["no answer"])[-1]
            finally:
                server.terminate()
                server.wait(20)


bad = 0
for v in sys.argv[1:] or ["3.11", "3.13"]:
    wrong = start(v)
    bad += bool(wrong)
    print(f"{'FAIL' if wrong else 'PASS'}  Python {v}{': ' + wrong if wrong else ''}")
sys.exit(bool(bad))
