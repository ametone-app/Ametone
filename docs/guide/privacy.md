# Privacy

Ametone collects nothing: no tracking, no ads, no account with us. Your songs, playlists and stats stay on your phone and
your own server. The short form of this page is in the app: **Privacy**, beside the versions at the end of Settings.

## On the Way

The connection between the app and your server is encrypted when the server's address starts with `https`
([HTTPS](https.md)). With `http` it is not: use that at home only.

## Other Services

Only these features contact somebody else. Like every website, those see the internet address the request comes from.

| Feature | Who is asked | What is sent | By |
|---|---|---|---|
| Radio in [Study](study.md) | The station you play | Nothing but the request | Your device |
| Search for a station | [Radio Browser](https://www.radio-browser.info/), an open list | The words you type | Your device |
| [Metadata](server.md#search-details-and-history) (Search Details) | The open databases MusicBrainz, Cover Art Archive and Wikidata | The title, artist and album you look up | The server |
| [Plugins](plugins.md) | Each plugin's own source, such as the Internet Archive | Your search or link | The server |
| Updates of plugins | GitHub and PyPI, when the server starts and every 12 hours | The plugins' names | The server |

A server behind Cloudflare or another service sends its traffic through that service
([Reaching the Server From Outside](cloudflare.md)).

## Backup

If your phone backs up to Google, the phone library's playlists, Favorites, plays and stats are included. Moving to a
new phone directly also takes the lists the app keeps from your server. The music files, downloads and your sign-in are not. You turn it off in Android's settings.

## Deleting Your Data

- **On a server:** Settings › Account › **Remove Account** takes everything of yours off the server
  ([Accounts](server.md#accounts)).
- **On the phone:** delete the app, or clear its storage in Android's settings. The music files stay.
