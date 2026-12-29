# Dependency checks

Known security holes in the libraries Ametone uses are looked for by GitHub Actions. This is a development tool: the app, its server and its packages contain none of it.

| Workflow | Looks at | Runs |
|---|---|---|
| `dependencies.yml` | npm of the page and the desktop app (Electron too), the server's Python libraries, those of the desktop packages | Mondays, by hand, when one of these files changes, on proposals |
| `dependencies-image.yml` | the Docker image built fresh: Debian's packages, Python's, programs in it | Mondays, by hand, when the Dockerfile changes |
| `dependencies.yml` in the Android repository | npm with Capacitor, the Java libraries in the app, those of the build tools | Mondays, by hand, when one of these files changes, on proposals |

All of them run `.github/scripts/dependency_audit.py` with the parts named in `.github/dependency-audit.json`. It uses `npm audit`, `pip-audit` and `osv-scanner`, each at a fixed version, and writes one summary: library, installed version, severity, the version that fixes it, which part of Ametone uses it, whether it ships or only builds, and the official advisory.

## What fails

| Result | The run |
|---|---|
| Critical or high | fails |
| No severity known | fails: somebody has to look at it |
| Moderate or low | passes, listed |
| In the Docker image without a fix from Debian | passes, listed |
| Android build tools | passes, listed: they never reach a phone and change only with the Android Gradle plugin |
| A check that could not run (no answer from its database, an unreadable report) | fails with "Checks that did not run", never as "nothing found" |

## Acting on a finding

1. Take the smallest version that fixes it. In a lock file: `npm audit fix --package-lock-only`, then `npm ci`. In `pyproject.toml` and `packaging/requirements.txt`: raise the range in both.
2. Prove nothing else changed: `npm run validate`, the guards of what uses the library, and for Python `python backend/tests/python_versions_check.py 3.11 3.13`.
3. After `frontend/package-lock.json` changed, update `npmDepsHash` in `flake.nix` (`nix run nixpkgs#prefetch-npm-deps -- frontend/package-lock.json`) and build `nix build .#ametone-desktop`.
4. Electron: run the desktop guards and build the packages. my-you-eye: the upgrade rule in `AGENTS.md` (an old-versus-new screenshot comparison). A client/server change follows the compatibility policy there.
5. Commit to `main`. Close the proposal that asked for it.

Proposals come from Dependabot, for security fixes only: routine version updates are off (`open-pull-requests-limit: 0`). They are notes, not branches to merge: the change is made on `main` with the steps above. Nothing is merged, released or installed by itself.

## Exceptions

A finding that does not apply is entered in `exceptions` of `.github/dependency-audit.json` with `id` (the advisory, or `*` for one library), `package`, `reason` and `review`, a date. It stays in every summary with its reason, and counts again after that date. No list of accepted findings is ever made by a tool.

## Not covered

- ffmpeg, rubberband and Deno in the AppImage and the Flatpak, and the packages of the Nix build.
- Source plugins and what they bring along: they are installed where Ametone runs.
- An image already published: its Debian packages stay as they were on the day it was built.

## Settings on GitHub

They are off until turned on by hand, in both repositories: **Settings › Advanced Security › Dependabot alerts** and **Dependabot security updates**. Mails about failed runs: your own **Settings › Notifications › Actions**.
