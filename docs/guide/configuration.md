# All Settings

Set these in `docker-compose.yml`, or on the Settings page where it has them. A variable wins, and locks its setting on the
page. Restart the server after a change.

Switches take `1` or `0`. A value the server cannot use is named in its log, in a line that starts with `Environment:`.

## Folders

| Variable | Default | What it does |
|---|---|---|
| `SAVE_DIRECTORY` | none | The music folder. Without it: a [Plugin-Only Server](plugin-only-server.md). |
| `CACHE_DIRECTORY` | `~/.cache/ametone` | Working files. `/cache` in Docker. |
| `PUID`, `PGID` | `568` | Docker: the user and group who own the files. Never `0`. |

## Space and Writing

| Variable | Default | What it does |
|---|---|---|
| `HOT_CACHE_GB` | `2` | Space for favourite and recent songs, so the music disk can sleep. In Settings: **Hot Copies**. |
| `PREVIEW_CACHE_GB` | `2` | Space for previews of effects. In Settings: **Preview Cache Size**. |
| `LIBRARY_WRITE_DELAY` | `15` | Minutes small edits wait before they are written together. `0`: at once. In Settings: **Library Write Delay**. |
| `LIBRARY_WRITE_BATCH` | `50` | Write earlier once this many edits wait. |
| `UPLOAD_MAX_GB` | `4` | The largest file in one upload. In Settings: **Largest Upload**. |

## Library and Sharing

| Variable | Default | What it does |
|---|---|---|
| `TAG_SEPARATOR` | `;` | The sign between several artists or genres. In Settings: **Tag Separator**. |
| `PUBLIC_URL` | none | The address in share links. In Settings: **Public Address**. |
| `REMOTE_URLS` | none | Use another server's library: its addresses, separated by commas. In Settings: **Proxies**. |
| `REMOTE_ACCESS_ID`, `REMOTE_ACCESS_SECRET` | none | A Cloudflare Access service token for those addresses. |
| `AMETONE_REMOTE_HEADERS_FILE` | none | [Extra headers](setup-from-files.md#extra-headers) for those addresses. |

## Accounts

| Variable | Default | What it does |
|---|---|---|
| `AMETONE_ADMIN_USER`, `AMETONE_ADMIN_PASSWORD` | none | [The admin](setup-from-files.md) at the first start. |
| `AMETONE_SETUP_CODE` | random | The code of the first start. |
| `AMETONE_ALLOW_REMOTE_SETUP` | `0` | `1`: the first admin can be made from outside your home. |
| `AMETONE_AUTH` | on | `off`: no accounts. For a server that stays at home. |
| `AMETONE_ALLOWED_HOSTS` | none | Without accounts: more names the server answers to, separated by commas. |

A password or code can be in a file: add `_FILE` to the name and give the path, as in `AMETONE_ADMIN_PASSWORD_FILE`,
`AMETONE_SETUP_CODE_FILE` and `REMOTE_ACCESS_SECRET_FILE`.

## Plugins

| Variable | Default | What it does |
|---|---|---|
| `AMETONE_PLUGINS` | none | [Plugins to have](plugins.md#add-plugins-in-docker), separated by spaces. |
| `AMETONE_NO_DEFAULT_PLUGINS` | `0` | `1`: start without the Internet Archive plugin. |
| `AMETONE_NO_PLUGIN_UPDATE` | `0` | `1`: do not look for new versions. |
| `AMETONE_ALLOW_PLUGIN_INSTALL` | `0` | `1`: any device can add plugins, also while there are no accounts. |

## Pages and Logs

| Variable | Default | What it does |
|---|---|---|
| `SERVE_UI` | `1` | `0`: no web page ([API Only](api-only.md)). |
| `AMETONE_API_DOCS` | `0` | `1`: pages about the API. |
| `LOG_LEVEL` | `INFO` | `DEBUG` also logs every request. |
| `AMETONE_LOG_FILE` | none | Also log to this file. |
| `AMETONE_LOG_MAX_MB` | `10` | Start a new log file at this size. |
| `AMETONE_LOG_KEEP` | `3` | How many old log files stay. |

## Command Line

| Option | Default | What it does |
|---|---|---|
| `--save-dir` | `SAVE_DIRECTORY` | The music folder. |
| `--cache-dir` | `CACHE_DIRECTORY` | Working files. |
| `--port`, `--host` | `8000` | Where the server listens. |
| `--demo` | | A made-up library to look around in. `--demo-reset` starts it over. |
