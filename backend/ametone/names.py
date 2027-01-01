"""What people type as a name (titles, artists, albums, tags, playlists, groups): every language and sign stays, only signs
nobody can see and endless length go. The page's twin is `frontend/src/util/names.ts`."""
import re
import unicodedata

LONGEST = 300
# Signs that turn the writing direction of what follows, end a line, or take no room. The joiners (U+200C, U+200D) stay:
# Persian, Hindi and emoji need them.
_HIDDEN = re.compile("[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]+")
_BREAK = re.compile("[\t\n\v\f\r\u0085\u2028\u2029]+")
# More than four marks on one letter: no language has them, and they run over the lines above and below.
_TOWER = 4
# What a library drive takes for one file name, less the room for "_copy12" and the ending of a file being written.
_FILE_BYTES = 230


def plain(text) -> str:
    """The name without signs nobody can see and towers of accents; a line break becomes a space."""
    return _low(_HIDDEN.sub("", _BREAK.sub(" ", str(text or "")))).strip()


def _low(text: str) -> str:
    if text.isascii():
        return text
    out, marks = [], 0
    for c in text:
        marks = marks + 1 if unicodedata.category(c)[0] == "M" else 0
        if marks <= _TOWER:
            out.append(c)
    return "".join(out)


def tidy(text, before=None) -> str:
    """A name as it is kept. One that stays as it was (`before`) is left alone, also a longer one from a file."""
    text = str(text or "")
    if before is not None and text == str(before):
        return text
    return cut(plain(text), LONGEST)


def tidy_all(values, before=None) -> list:
    """The same for a list of names; what is empty afterwards goes."""
    was = {str(b) for b in before or []}
    out = [str(v) if str(v) in was else tidy(v) for v in values or [] if v is not None]
    return [v for v in out if v.strip()]


def cut(text: str, longest: int) -> str:
    """At most so many letters, never between a letter and its marks."""
    if len(text) <= longest:
        return text
    end = longest
    while end > 1 and (unicodedata.category(text[end])[0] == "M" or text[end] in "\u200c\u200d" or text[end - 1] == "\u200d"):
        end -= 1
    return text[:end].strip()


def for_file(text) -> str:
    """The part of a name a file name keeps: letters with their marks, digits and ._- ,'&."""
    out, marks = [], 0
    for c in str(text or ""):
        mark = unicodedata.category(c)[0] == "M"
        marks = marks + 1 if mark else 0
        if (mark and out and marks <= _TOWER) or (not mark and (c.isalnum() or c in "._- ,'&")):
            out.append(c)
    return "".join(out).strip()


def without_marks(name: str) -> str:
    """The file name an older Ametone made of the same details: part of the ids of tracks saved with it."""
    return "".join(c for c in name if unicodedata.category(c)[0] != "M")


def fit_file(base: str) -> str:
    """A file name (without its ending) no longer than a drive takes, never cut inside a letter."""
    raw = base.encode("utf-8")
    if len(raw) <= _FILE_BYTES:
        return base
    return cut(base, len(raw[:_FILE_BYTES].decode("utf-8", "ignore"))).rstrip(" .-_,(") or "audio"


def tidy_joined(text, delimiter: str):
    """Several names in one text, each tidied."""
    return delimiter.join(tidy_all(str(text).split(delimiter))) if text else text


def tidy_tags(tags, before: dict | None = None) -> list:
    """Custom tags: the name like any other; a value of several lines (lyrics) stays as it is typed."""
    out = []
    for t in tags or []:
        key, value = str(t.get("key") or ""), t.get("value")
        if isinstance(value, str) and "\n" not in value and value != (before or {}).get(key):
            value = plain(value)
        out.append({**t, "key": key if key in (before or {}) else tidy(key), "value": value})
    return out
