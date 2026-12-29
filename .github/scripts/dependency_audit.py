"""Known security holes in the libraries, in one readable summary: npm audit, pip-audit and osv-scanner.

Usage: python dependency_audit.py <config.json> [--only <kind>...]   (run from the repository's root)
What it checks, and the exceptions, are in the config; the rules and how to act on a finding: docs/dependency-checks.md.
Exit code: 0 nothing that must be fixed, 1 something must be, 2 a check could not run (never the same as "nothing found").
"""
import datetime
import json
import os
import subprocess
import sys
import tempfile
import tomllib
import urllib.request

ORDER = ["critical", "high", "unknown", "moderate", "low"]
MUST_FIX = ("critical", "high", "unknown")


class Failed(Exception):
    """The check itself did not work: no answer from its database, an unreadable report."""


def run(cmd, cwd=None, ok=(0, 1)):
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=900)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Failed(f"{cmd[0]}: {e}")
    if p.returncode not in ok:
        raise Failed(f"{cmd[0]} ended with {p.returncode}: {(p.stderr or p.stdout).strip()[-400:]}")
    try:
        return json.loads(p.stdout)
    except ValueError:
        raise Failed(f"{cmd[0]} gave no report: {(p.stderr or p.stdout).strip()[-400:]}")


def level(name):
    name = str(name or "").lower()
    return {"medium": "moderate", "info": "low", "none": "low", "negligible": "low"}.get(name, name if name in ORDER else "unknown")


def npm(part):
    d = run(["npm", "audit", "--json"], part["path"])
    if "vulnerabilities" not in d or "metadata" not in d:
        raise Failed(f"npm audit: {json.dumps(d.get('error') or d)[:400]}")
    with open(os.path.join(part["path"], "package-lock.json"), encoding="utf-8") as fh:
        lock = json.load(fh)["packages"]
    ships = set(part.get("ships", []))
    for name, v in d["vulnerabilities"].items():
        nodes = [lock.get(n, {}) for n in v.get("nodes", [])]
        used = "shipped" if name in ships or any(not n.get("dev") for n in nodes) and not part.get("tools_only") else "build tools only"
        fix = v.get("fixAvailable")
        fix = f"{fix['name']} {fix['version']}" + (" (new major version)" if fix.get("isSemVerMajor") else "") if isinstance(fix, dict) else "npm audit fix" if fix else ""
        for via in v["via"]:
            if isinstance(via, dict):  # a plain name is another row's own finding
                yield {"id": via["url"].rsplit("/", 1)[-1], "aliases": [], "url": via["url"], "title": via["title"], "severity": level(via["severity"]),
                       "package": name, "version": ", ".join(sorted({n.get("version", "?") for n in nodes})), "fix": fix, "used": used}
    return d["metadata"]["dependencies"].get("total", 0)


def osv_severity(ids):
    """GitHub's reviewed severity of an advisory, from the open OSV database; "unknown" when nobody rated it."""
    for i in sorted(ids, key=lambda i: not i.startswith("GHSA-")):
        try:
            with urllib.request.urlopen(f"https://api.osv.dev/v1/vulns/{i}", timeout=20) as r:
                d = json.load(r)
        except urllib.error.HTTPError:
            continue
        except OSError as e:
            raise Failed(f"osv.dev did not answer: {e}")
        s = level(d.get("database_specific", {}).get("severity"))
        if s != "unknown":
            return s, d.get("summary", "")
    return "unknown", ""


def python(part):
    req = part["path"]
    if req.endswith("pyproject.toml"):
        with open(req, "rb") as fh:
            needs = tomllib.load(fh)["project"]["dependencies"]
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as fh:
            fh.write("\n".join(needs))
        req = fh.name
    d = run(["pip-audit", "-r", req, "-f", "json", "--progress-spinner", "off"])
    skipped = [x["name"] for x in d["dependencies"] if x.get("skip_reason")]
    if skipped:
        raise Failed(f"pip-audit could not check {', '.join(skipped)}")
    for x in d["dependencies"]:
        for v in x["vulns"]:
            ids = [v["id"], *v["aliases"]]
            severity, title = osv_severity(ids)
            main = next((i for i in ids if i.startswith("GHSA-")), v["id"])
            yield {"id": main, "aliases": ids, "url": f"https://osv.dev/vulnerability/{main}", "title": title or v["description"].strip().splitlines()[0][:120],
                   "severity": severity, "package": x["name"], "version": x["version"], "fix": ", ".join(v["fix_versions"]), "used": "shipped"}
    return len(d["dependencies"])


def osv(part):
    """osv-scanner's report on lock files (`path`) or a container image (`image`), made with its own databases on this machine."""
    what = ["scan", "image", part["image"]] if "image" in part else ["scan", "source", "-L", f"{part['format']}:{part['path']}"]
    offline = ["--offline-vulnerabilities", "--download-offline-databases"] if part.get("offline") else []
    d = run([os.environ.get("OSV_SCANNER", "osv-scanner"), *what, *offline, "--all-packages", "--format", "json"])
    count, seen = 0, set()
    for result in d.get("results") or []:
        file = result.get("source", {}).get("path", "").rsplit("/", 1)[-1]
        for p in result.get("packages") or []:
            count += 1
            home, name = p["package"].get("ecosystem", ""), p["package"]["name"]
            scores = {i: g.get("max_severity") for g in p.get("groups") or [] for i in g["ids"]}
            for v in p.get("vulnerabilities") or []:
                key = (v["id"], name, p["package"]["version"], file if name == "stdlib" else "")
                if key in seen:  # a Debian source package is listed once per piece it is split into
                    continue
                seen.add(key)
                severity = level(v.get("database_specific", {}).get("severity"))
                if severity == "unknown" and scores.get(v["id"]):
                    n = float(scores[v["id"]])
                    severity = "critical" if n >= 9 else "high" if n >= 7 else "moderate" if n >= 4 else "low"
                fixed = sorted({e["fixed"] for a in v.get("affected", []) if a.get("package", {}).get("name") == p["package"]["name"] and a["package"].get("ecosystem") == home  # not another Debian's fix
                                for r in a.get("ranges", []) for e in r.get("events", []) if "fixed" in e})
                yield {"id": v["id"], "aliases": [v["id"], *v.get("aliases", []), *v.get("upstream", [])], "url": f"https://osv.dev/vulnerability/{v['id']}",
                       "title": (v.get("summary") or v.get("details") or "").strip().split("\n")[0][:120], "severity": severity,
                       "package": f"{name} in {file}" if name == "stdlib" else name, "version": p["package"]["version"], "fix": ", ".join(fixed), "used": part.get("used", "shipped")}
    if not count:
        raise Failed("osv-scanner found no libraries to check")
    return count


def collect(part):
    """(findings, how many libraries were checked)"""
    gen, found = {"npm": npm, "python": python, "osv": osv}[part["kind"]](part), []
    while True:
        try:
            found.append(next(gen))
        except StopIteration as end:
            return found, end.value


def cell(s):
    return str(s).replace("|", "\\|").replace("\n", " ") or "none yet"


def table(rows):
    out = ["| Severity | Library | Installed | Fixed in | Used in | Advisory |", "|---|---|---|---|---|---|"]
    for f in sorted(rows, key=lambda f: (ORDER.index(f["severity"]), f["package"])):
        out.append(f"| {f['severity']} | {cell(f['package'])} | {cell(f['version'])} | {cell(f['fix'])} | {cell(f['part'])}, {f['used']} | [{f['id']}]({f['url']}) {cell(f['title'])} |")
    return out + [""]


def main(args):
    with open(args[0], encoding="utf-8") as fh:
        config = json.load(fh)
    only = args[args.index("--only") + 1:] if "--only" in args else None
    today = datetime.date.today().isoformat()
    exceptions = config.get("exceptions", [])
    for e in exceptions:
        if not (e.get("id") and e.get("package") and e.get("reason") and e.get("review")):
            raise SystemExit(f"An exception needs id, package, reason and review (a date): {e}")
    must, later, tools, excused, failed, lines = [], [], [], {}, [], ["# Known security holes in the libraries", ""]
    for part in config["parts"]:
        if only and part.get("job", part["kind"]) not in only:
            continue
        try:
            found, count = collect(part)
            lines.append(f"- {part['name']}: {count} libraries checked, {len(found)} findings" + (f". Reported only: {part['report_only']}" if part.get("report_only") else ""))
        except Failed as e:
            failed.append(part["name"])
            lines.append(f"- **{part['name']}: the check did not run.** {e}")
            continue
        for f in found:
            f["part"] = part["name"]
            ex = next((e for e in exceptions if e["package"] == f["package"] and (e["id"] == "*" or e["id"] in (f["id"], *f["aliases"]))), None)
            if ex and ex["review"] >= today:
                excused.setdefault(json.dumps(ex), []).append(f)
            elif part.get("report_only"):
                tools.append(f)
            elif f["severity"] in MUST_FIX and not (part.get("fixable_only") and not f["fix"]):
                must.append(f)
            else:
                later.append(f)
    lines.append("")
    if must:
        lines += [f"## Must be fixed: {len(must)}", "", *table(must)]
    if failed:
        lines += ["## Could not be checked", "", f"{', '.join(failed)}. This says nothing about holes there: run the check again.", ""]
    for title, rows in (("Reported only", tools), ("Lower severity, or no fix yet", later)):
        if rows:
            n = ", ".join(f"{k} {o}" for o in ORDER if (k := sum(f["severity"] == o for f in rows)))
            lines += [f"<details><summary>{title}: {n}</summary>", "", *table(rows), "</details>", ""]
    if excused:
        lines += ["## Exceptions", "", "| Library | Installed | Findings | Reason | Looked at again |", "|---|---|---|---|---|"]
        for e, rows in excused.items():
            ex, ids = json.loads(e), ", ".join(f"[{f['id']}]({f['url']}) ({f['severity']})" for f in rows)
            lines.append(f"| {cell(ex['package'])} | {cell(rows[0]['version'])} | {len(rows)}: {ids} | {cell(ex['reason'])} | {ex['review']} |")
        lines.append("")
    if not (must or failed):
        lines += ["Nothing must be fixed.", ""]
    text = "\n".join(lines)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as fh:
            fh.write(text[:900_000] + "\n")
        for title, names in (("Holes to fix", {f["package"] for f in must}), ("Checks that did not run", set(failed))):
            if names:
                print(f"::error title={title}::{', '.join(sorted(names))}")
    return 1 if must else 2 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
