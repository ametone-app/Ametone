# All Settings

A setting comes from its environment variable, else from the Settings page, else it has its default. A variable **locks**
the setting on the page, so your Compose file always says what is true; delete the line to change it on the page again.

Restart the server after changing a variable. If something is wrong with one, its log says so at the start (lines with
`Environment:`), and for a number also its setting on the page:

- A value that is no number is not used.
- A number outside the limits becomes the nearest one allowed.
- A name Ametone does not know is named, with the one you may have meant.

What you change on the page is kept in the cache folder, with a copy (without secrets) beside the library, so an emptied
cache does not lose it.

## Environment Variables

Switches take `1`, `true`, `yes` or `on`, and `0`, `false`, `no` or `off`.

### Folders

| Variable | Default | What it does |
|---|---|---|
| `SAVE_DIRECTORY` | none | The music library. Without it the server keeps no library ([Plugin-Only Server](plugin-only-server.md)). |
| `CACHE_DIRECTORY` | `~/.cache/ametone` | Working files and the index. `/cache` in Docker. |
| `PUID`, `PGID` | `568` | Docker: the user and group that own written files (never `0`). |

### Space and Writing

| Variable | Default | What it does |
|---|---|---|
| `HOT_CACHE_GB` | `2` | Cache space for favourite and recent tracks, so the music disk can sleep (only when the cache is on another drive). In Settings: **Hot Copies**. |
| `PREVIEW_CACHE_GB` | `2` | Space for rendered effect previews. In Settings: **Preview Cache Size**. |
| `LIBRARY_WRITE_DELAY` | `15` | Minutes small edits (titles, plays, playlists) wait on the cache disk before they reach the music disk together; sooner when it is awake anyway. `0` writes each at once. In Settings: **Library Write Delay**. |
| `LIBRARY_WRITE_BATCH` | `50` | Write the waiting edits once this many have collected. |
| `UPLOAD_MAX_GB` | `4` | The largest file the server takes in one upload. In Settings: **Largest Upload**. |

### Library and Sharing

| Variable | Default | What it does |
|---|---|---|
| `TAG_SEPARATOR` | `;` | The sign between several values of one field (artists, genres). In Settings: **Tag Separator**. |
| `PUBLIC_URL` | none | The address people outside your home use, for share links (`https://music.example.com`). In Settings: **Public Address**. |
| `REMOTE_URLS` | none | Use another Ametone server's library: its addresses, tried in order, comma-separated. This server is then a client: it serves its own web page only, and apps and other servers connect to the library's server instead. In Settings: **Proxies**. |
| `REMOTE_ACCESS_ID`, `REMOTE_ACCESS_SECRET` or `REMOTE_ACCESS_SECRET_FILE` | none | A Cloudflare Access service token for those addresses. |
| `AMETONE_REMOTE_HEADERS_FILE` | none | Extra headers per address from a file ([Set Up From Files](setup-from-files.md)). |

### Accounts

| Variable | Default | What it does |
|---|---|---|
| `AMETONE_SETUP_CODE` or `AMETONE_SETUP_CODE_FILE` | random | The first start's one-time code. Without it a new one is printed in the log at every start. |
| `AMETONE_ALLOW_REMOTE_SETUP` | `0` | `1` lets the first admin be made from an address outside your home. |
| `AMETONE_ADMIN_USER`, `AMETONE_ADMIN_PASSWORD` or `AMETONE_ADMIN_PASSWORD_FILE` | none | The admin at the first start, no setup card ([Set Up From Files](setup-from-files.md)). |
| `AMETONE_AUTH` | on | `off`: no accounts and no setup card (for a server that stays at home). An admin can still be made in Settings › Account. |
| `AMETONE_ALLOWED_HOSTS` | none | With sign-in off the server answers only on home names (IP addresses, `localhost`, single names, `.local`, `.lan`, `.home.arpa`, `.internal`) and its Public Address. List other names here, comma-separated. |

### Plugins

| Variable | Default | What it does |
|---|---|---|
| `AMETONE_PLUGINS` | none | Source plugins to have, separated by spaces (not commas): package names (`name==1.2.0` for a set version) or Git and zip links ([Plugins](plugins.md)). |
| `AMETONE_NO_DEFAULT_PLUGINS` | `0` | `1`: no Internet Archive plugin on the first start. |
| `AMETONE_NO_PLUGIN_UPDATE` | `0` | `1` skips looking for plugin updates (a server without internet). |
| `AMETONE_ALLOW_PLUGIN_INSTALL` | `0` | `1` lets Settings › Plugins add, update and remove plugins from any device (that runs code on the server; until an admin exists it is allowed only from the server's own machine). |

### Pages and Logs

| Variable | Default | What it does |
|---|---|---|
| `SERVE_UI` | `1` | `0`: no web page at the server's address ([API Only](api-only.md)). |
| `AMETONE_API_DOCS` | `0` | `1` turns on the API pages (`/docs`, `/redoc`, `/openapi.json`). |
| `LOG_LEVEL` | `INFO` | Log detail. `DEBUG` also logs one line per request (off otherwise, they are most of a log). |
| `AMETONE_LOG_FILE` | none | Also log to this file, rotated at `AMETONE_LOG_MAX_MB` (the desktop app sets it to its `backend.log`). |
| `AMETONE_LOG_MAX_MB` | `10` | Size at which the log file rotates. |
| `AMETONE_LOG_KEEP` | `3` | How many old log files are kept (`.1`, `.2`, ...). |

`REMOTE_ACCESS_SECRET_FILE`, `AMETONE_SETUP_CODE_FILE` and `AMETONE_ADMIN_PASSWORD_FILE` are paths of a file that holds the value (a
Docker secret, say); they win over the plain ones.

## Command Line

| Flag | Default | What it does |
|---|---|---|
| `--save-dir` | `SAVE_DIRECTORY` | The music library. |
| `--cache-dir` | `CACHE_DIRECTORY` | Working files and the index. |
| `--port`, `--host` | `8000` | Where the server listens (Python; the Docker image listens on 8000). |
| `--demo` | | A made-up library with a year of listening, kept in the cache folder; `--demo-reset` starts it over. |

The desktop app: `AMETONE_PYTHON` runs its server with another Python (from a checkout); its own files are in
`~/.config/ametone-desktop` ([Linux App](desktop.md)).
