"""The page's scripts and styles, sent packed (gzip) to a browser that takes it. Each file is packed once and kept."""
import functools
import gzip
import os

from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

_TYPES = {".js": "text/javascript", ".css": "text/css"}
_LEAST = 1000  # smaller ones gain nothing


@functools.lru_cache(maxsize=64)
def _pack(path: str, mtime: int, size: int) -> bytes:
    with open(path, "rb") as fh:
        return gzip.compress(fh.read(), 9, mtime=0)


def packed(request_headers, path: str, headers: dict | None = None) -> Response | None:
    """The file's packed answer (304 when the browser has it), or None when it goes as it is."""
    kind = _TYPES.get(os.path.splitext(path)[1])
    asks = [e.split(";")[0].strip() for e in request_headers.get("accept-encoding", "").lower().split(",") if "q=0" not in e.replace("q=0.", "")]
    if not kind or "gzip" not in asks or "range" in request_headers:
        return None
    st = os.stat(path)
    if st.st_size < _LEAST:
        return None
    etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}-gz"'
    out = {**(headers or {}), "ETag": etag, "Vary": "Accept-Encoding"}
    # A proxy that packs anew marks the tag as weak (W/).
    if etag in [t.strip().removeprefix("W/") for t in request_headers.get("if-none-match", "").split(",")]:
        return Response(status_code=304, headers=out)
    return Response(_pack(path, st.st_mtime_ns, st.st_size), media_type=kind, headers={**out, "Content-Encoding": "gzip"})


class PackedFiles(StaticFiles):
    def file_response(self, full_path, stat_result, scope, status_code=200):
        from starlette.datastructures import Headers
        return packed(Headers(scope=scope), str(full_path)) or super().file_response(full_path, stat_result, scope, status_code)


def file_answer(request, path: str, headers: dict) -> Response:
    return packed(request.headers, path, headers) or FileResponse(path, headers=headers)
