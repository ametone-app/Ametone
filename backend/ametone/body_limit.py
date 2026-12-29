"""The size limit of ordinary requests (SEC-24). Files have their own limits (uploads.py, `upload_limits` in app.py)."""
import json

MB = 1024 * 1024
ANYONE = 1 * MB  # from someone who has not signed in: names, passwords, codes, a guest's hearts and listens
SIGNED_IN = 64 * MB  # long lists of tracks, changes made while away, a picture
SAYS = "This request is too large."


class BodyLimit:
    """`limit(scope)` says how many bytes a request may have, None for no limit here. A length that is announced is
    refused before anything is read, one that is not is counted while it is read."""

    def __init__(self, app, limit):
        self.app, self.limit = app, limit

    async def __call__(self, scope, receive, send):
        most = self.limit(scope) if scope["type"] == "http" and scope["method"] not in ("GET", "HEAD", "OPTIONS") else None
        if most is None:
            return await self.app(scope, receive, send)
        announced = next((v for k, v in scope["headers"] if k == b"content-length"), b"0")
        if announced.isdigit() and int(announced) > most:
            return await self._refuse(send)
        read, over, started = 0, False, False

        async def counted():
            nonlocal read, over
            if over:
                return {"type": "http.disconnect"}
            m = await receive()
            read += len(m.get("body") or b"")
            if read > most:
                over = True
                return {"type": "http.disconnect"}
            return m

        async def answer(m):
            nonlocal started
            if over and not started:
                return  # what the route makes of the cut-off body: the refusal below is sent instead
            started = True
            await send(m)

        try:
            await self.app(scope, counted, answer)
        except Exception:
            if not over or started:
                raise
        if over and not started:
            await self._refuse(send)

    @staticmethod
    async def _refuse(send):
        body = json.dumps({"detail": SAYS}).encode()
        await send({"type": "http.response.start", "status": 413,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()), (b"connection", b"close")]})
        await send({"type": "http.response.body", "body": body})
