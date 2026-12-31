# Write a Plugin

A plugin is a small Python package with one class. Ametone draws all the screens, so you write no interface.
[ametone-archive](https://github.com/ametone-app/ametone-archive) is a complete example in one file.

## The Package

Name the class in `pyproject.toml`, under `ametone.sources`:

```toml pyproject.toml
[project]
name = "ametone-example"
version = "1.0.0"
dependencies = []

[project.entry-points."ametone.sources"]
example = "ametone_example:Source"
```

Libraries in `dependencies` must exist as wheels for Linux. The Docker image has no compiler.

## The Class

These parts are needed. Ametone makes one instance, without arguments.

```python
class Source:
    api = 1
    id = "example"
    name = "Example"
    hint = "Link or search terms"

    def item_id(self, url):
        ...

    def info(self, url) -> dict:
        ...

    def fetch(self, url, dest_dir, item_id, progress) -> str:
        ...
```

- **`api`:** the plugin interface you wrote it for. It is 1.
- **`id`:** short, and never changed later. One plugin per id.
- **`name`, `hint`:** what Import shows for the source and in its empty search field.
- **`item_id`:** the id of the song a link names, worked out from the address alone. Up to 64 letters, digits, `-` and `_`,
  with a prefix of your own such as `ex-1234`: tracks are known by it. Return `None` when the link is not yours, and raise
  `ValueError` when it is yours but broken.
- **`info`:** the song's details: `title`, `author`, `duration` in seconds, `thumbnail`, `upload_date` as YYYYMMDD,
  `view_count` and `artist_ref`. You can add `artists` (a list of whole names), `album` and `track`.
- **`fetch`:** saves the best audio as `<item_id>.<ext>` in `dest_dir` and returns the path. Call `progress` with 0 to 100
  meanwhile. When no such song exists, raise an error with `not_found = True`, and Ametone does not try again.

## More Parts

Add the ones you want.

```python
    home = "https://example.com/"
    music_only = True

    def search(self, query, limit, music_only=True) -> list:
        ...

    def items(self, url) -> list | None:
        ...

    def is_list(self, url) -> bool | None:
        ...

    def cover(self, url) -> bytes | None:
        ...

    def artist_image(self, ref) -> bytes | None:
        ...

    def friendly_error(self, exc) -> str | None:
        ...
```

- **`home`:** your website, opened by the globe in the empty search field. Only `https`.
- **`search`:** a list of songs, each with `id`, `url`, `title`, `author`, `duration` and `thumbnail`.
- **`music_only`:** your search can leave out what is not music. Import then shows the **Music Only** switch.
- **`items`:** the songs of an album or playlist link, in the same form as `search`. Up to 500 are shown. Return `None` when
  the link names one song. Raise `ValueError` to refuse it, with `missing = True` when the list is private or gone. If you
  can give only a part, return a list with an attribute `total`.
- **`is_list`:** whether a link names several songs, from the address alone. Import then shows the list at once.
- **`cover`:** the song's picture, used when it is saved without one.
- **`artist_image`:** a picture of the artist, for Browse. `ref` is the `artist_ref` from `info`.
- **`friendly_error`:** one plain sentence about an error of yours, shown to the user.

## Try It

1. **Install your checkout.** Into the Python that runs the server:

   ```sh
   pip install -e .
   ```

2. **Restart the server.** Settings › Plugins lists your plugin, and Import shows it as a source.

You can also add its Git address in Settings › Plugins.

## Release It

1. **Raise the version.** In `pyproject.toml`.
2. **Make a GitHub release.** With a tag such as `v1.2.0`. Or publish it on PyPI.

Servers that have the plugin then show the new version, with your release notes under **What's New**.

> **You are responsible for what your plugin fetches.** Keep its licence and the rights to the music in order.
