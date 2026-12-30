"""Environment variables (SRV-21): a wrong value is said and never locks a setting, one outside its limits becomes the nearest,
an unknown name is named, secrets come from files, and what the page saves outlives an emptied cache.
Usage: python backend/tests/environment_check.py   (its own processes, about 15 s)"""
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = tempfile.mkdtemp(prefix="ametone-env-")
LIB, CACHE = os.path.join(TMP, "music"), os.path.join(TMP, "cache")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  ({detail})"))


def run(code: str, **env):
    """One start of the server's code; answers (the JSON it prints last, its log)."""
    base = {k: v for k, v in os.environ.items() if not k.startswith("AMETONE_") and k != "PYTHONPATH"}
    base.update({"SAVE_DIRECTORY": LIB, "CACHE_DIRECTORY": CACHE, "PYTHONPATH": ROOT, "AMETONE_NO_DEFAULT_PLUGINS": "1", "LIBRARY_WRITE_DELAY": "0", **env})
    r = subprocess.run([sys.executable, "-c", "import json\nfrom ametone import config, settings, environment, auth\n" + code],
                       env={k: v for k, v in base.items() if v is not None}, capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise SystemExit(r.stderr[-2000:])
    return json.loads(r.stdout.strip().splitlines()[-1]), r.stderr


SHOW = "print(json.dumps({s['key']: s for s in settings.describe()}))"
os.makedirs(LIB)
try:
    d, log = run(SHOW, HOT_CACHE_GB="lots", PREVIEW_CACHE_GB="9000", UPLOAD_MAX_GB="8", AMETONE_PLUGIN="x", AMETONE_API_DOCS="perhaps", LOG_LEVEL="LOUD")
    hot, prev, up = d["hot_cache_gb"], d["preview_cache_gb"], d["upload_max_gb"]
    check("a value that is no number is not used and locks nothing", hot["value"] == 2 and not hot["locked"] and "HOT_CACHE_GB" in hot["problem"], hot)
    check("a value outside the limits becomes the nearest and stays locked", prev["value"] == 1000 and prev["locked"] and "1000" in prev["problem"], prev)
    check("a right value locks its setting without a word", up["value"] == 8 and up["locked"] and not up["problem"], up)
    check("the log says both", "HOT_CACHE_GB is not a number" in log and "PREVIEW_CACHE_GB goes from" in log, log)
    check("an unknown name is named with the one that was meant", "AMETONE_PLUGIN is no variable of Ametone: is AMETONE_PLUGINS meant?" in log, log)
    check("a switch that is neither on nor off, and a wrong log level", "AMETONE_API_DOCS is neither" in log and "LOG_LEVEL is none of" in log, log)

    _, log = run(SHOW)
    check("nothing wrong, nothing said", "Environment:" not in log, log)
    d, _ = run("print(json.dumps([environment.switch(n) for n in ('AMETONE_NO_PLUGIN_UPDATE', 'AMETONE_API_DOCS', 'SERVE_UI')]))", AMETONE_NO_PLUGIN_UPDATE="0", AMETONE_API_DOCS="true", SERVE_UI="no")
    check("switches read the same words", d == [False, True, False], d)

    for name, text in (("secret", "s3cret\n"), ("code", "ABCD2345\n")):
        with open(os.path.join(TMP, name), "w", encoding="utf-8") as f:
            f.write(text)
    d, log = run("print(json.dumps([settings.get('remote_access_secret'), auth.setup_code_ok('ABCD2345'), [s['value'] for s in settings.describe() if s['kind'] == 'secret']]))",
                 REMOTE_ACCESS_SECRET_FILE=os.path.join(TMP, "secret"), REMOTE_ACCESS_SECRET="other", AMETONE_SETUP_CODE_FILE=os.path.join(TMP, "code"))
    check("secrets from files win and are never shown", d == ["s3cret", True, [True]] and "s3cret" not in log, (d, log))
    _, log = run(SHOW, REMOTE_ACCESS_SECRET_FILE=os.path.join(TMP, "nothing"))
    check("a secret's file that is not there is said", "REMOTE_ACCESS_SECRET_FILE cannot be used" in log, log)

    run("settings.update({'preview_cache_gb': 7, 'remote_access_secret': 'kept here'}); print('0')")
    copy = os.path.join(LIB, ".ametone", "settings.json")
    text = open(copy, encoding="utf-8").read() if os.path.exists(copy) else ""
    check("the settings are kept beside the library, without the secret, for this user only",
          '"preview_cache_gb"' in text and "kept here" not in text and stat.S_IMODE(os.stat(copy).st_mode) == 0o600, text)
    shutil.rmtree(CACHE)
    d, _ = run(SHOW)
    check("an emptied cache folder gets them back", d["preview_cache_gb"]["value"] == 7, d["preview_cache_gb"])
    os.remove(copy)
    run("print('0')")
    check("an older installation's settings are copied at the next start", os.path.exists(copy))
    with open(copy, "w", encoding="utf-8") as f:
        json.dump({"preview_cache_gb": 3}, f)
    d, _ = run(SHOW)
    check("the cache folder's own settings win over the copy", d["preview_cache_gb"]["value"] == 7, d["preview_cache_gb"])
    d, _ = run(SHOW, SAVE_DIRECTORY=None)
    check("without a library they stay in the cache folder", d["preview_cache_gb"]["value"] == 7, d["preview_cache_gb"])
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print("ALL PASSED" if all(results) else "FAILED")
sys.exit(0 if all(results) else 1)
