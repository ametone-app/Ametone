"""Sign-in, accounts and sessions (auth.py). The gate itself is the `auth_gate` middleware in app.py."""
import base64
import os
from fastapi import APIRouter, Body, HTTPException, Request, Response
from fastapi.responses import FileResponse
from .. import auth, environment, throttle
from ..config import BROWSER_DOWNLOAD_MODE, remote_mode
from ..throttle import client_address

router = APIRouter()
COOKIE = "ametone_session"


def current(request: Request):
    return getattr(request.state, "user", None)


def require_admin(request: Request) -> None:
    """Admins only once sign-in is on; everyone while it is off."""
    if auth.enabled():
        u = current(request)
        if not auth.at_least(u, "admin"):
            raise HTTPException(status_code=403, detail="Only an admin can do this.")


def _me(request: Request):
    u = current(request)
    if not u:
        raise HTTPException(status_code=401, detail="Sign in first.")
    return u


def _set_cookie(request: Request, response: Response, token: str) -> None:
    secure = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
    response.set_cookie(COOKIE, token, max_age=auth.BROWSER_DAYS * 86400, httponly=True, samesite="lax", secure=secure, path="/")


def _too_many(e: throttle.TooMany) -> HTTPException:
    return HTTPException(status_code=429, detail=str(e), headers={"Retry-After": str(e.wait)})


def _guard(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except throttle.TooMany as e:
        raise _too_many(e)
    except auth.AuthError as e:
        raise HTTPException(status_code=400, detail=str(e))


def _device(body: dict) -> str:
    return str(body.get("device") or "")


def _device_label(body: dict, request: Request) -> str:
    """A session's name in Settings › Account: what the app sent, else "Chrome on Linux" from the browser's string."""
    given = str(body.get("label") or "").strip()
    if given:
        return given[:80]
    ua = request.headers.get("user-agent", "")
    if "Electron/" in ua:
        return "Desktop App"
    browser = next((n for k, n in (("Edg/", "Edge"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("Safari/", "Safari")) if k in ua), "")
    os_name = next((n for k, n in (("Android", "Android"), ("iPhone", "iPhone"), ("iPad", "iPad"), ("Mac OS", "Mac"),
                                    ("Windows", "Windows"), ("Linux", "Linux")) if k in ua), "")
    if browser:
        return f"{browser} on {os_name}" if os_name else browser
    return ua[:80]


@router.get("/auth/status")
def status(request: Request):
    u = current(request)
    return {"enabled": auth.enabled(), "user": u and {**{k: u[k] for k in ("id", "name", "role")}, "picture": auth.picture_version(u["id"])}}


@router.put("/auth/picture")
def put_picture(request: Request, body: dict = Body(...)):
    """Your picture (`cover_base64`, resized to 256 px); `null` goes back to the initial."""
    return _keep_picture(_me(request)["id"], body)


@router.put("/auth/users/{uid}/picture")
def put_user_picture(uid: str, request: Request, body: dict = Body(...)):
    """Another account's picture, set by an admin; like PUT /auth/picture."""
    require_admin(request)
    if not auth.user_by_id(uid):
        raise HTTPException(status_code=404, detail="No such account.")
    return _keep_picture(uid, body)


def _keep_picture(uid: str, body: dict) -> dict:
    if body.get("cover_base64") is None:
        auth.set_picture(uid, None)
        return {"picture": ""}
    from ..render import normalize_cover
    try:
        data, _ = normalize_cover(base64.b64decode(body["cover_base64"]), max_side=256)
    except Exception:
        data = None
    if not data:
        raise HTTPException(status_code=422, detail="Could not read that image.")
    auth.set_picture(uid, data)
    return {"picture": auth.picture_version(uid)}


@router.get("/users/{uid}/picture")
def picture(uid: str):
    """Any signed-in account may see another's picture (the gate has checked the session or media key)."""
    p = auth.picture_path(uid)
    from .. import writeback
    if not p or not writeback.exists(p):
        raise HTTPException(status_code=404)
    return FileResponse(writeback.path(p), media_type="image/jpeg", headers={"Cache-Control": "private, max-age=604800"})


def _first_start(request: Request, body: dict) -> None:
    """Who may decide a fresh server's sign-in: someone on its network, with the setup code from its log."""
    # A fresh server reachable from the internet must not be claimed by a stranger: the first admin is made from this
    # machine or its network (AMETONE_ALLOW_REMOTE_SETUP=1 allows it from anywhere).
    if not throttle.is_local(request) and not environment.switch("AMETONE_ALLOW_REMOTE_SETUP"):
        raise HTTPException(status_code=403, detail="Do this from your home network (or set AMETONE_ALLOW_REMOTE_SETUP=1 on the server).")
    # And the one-time code from the server's log (auth.setup_code); the desktop app's own server needs none.
    if not os.environ.get("AMETONE_LAUNCH_TOKEN"):
        who = client_address(request)
        try:
            mark = throttle.begin(who, "setup-code")
        except throttle.TooMany as e:
            raise _too_many(e)
        if not auth.setup_code_ok(str(body.get("code") or "")):
            raise HTTPException(status_code=403, detail="Enter the setup code from the server's log (it is printed when the server starts).")
        throttle.succeeded(who, "setup-code", mark)


def _answer(request: Request, response: Response, body: dict, s: dict) -> dict:
    """A browser keeps its session as an HttpOnly cookie, so the answer leaves the token and media key out (a page
    script never sees them); an app (`app: true`) gets them to keep."""
    if body.get("app"):
        return s
    _set_cookie(request, response, s["token"])
    return {k: v for k, v in s.items() if k not in ("token", "media_key")}


@router.post("/auth/setup")
def setup(request: Request, response: Response, body: dict = Body(...)):
    """The first admin account; it turns sign-in on. Allowed only while there is none."""
    if auth.enabled():
        raise HTTPException(status_code=409, detail="Sign-in is already set up.")
    _first_start(request, body)
    _guard(auth.create_user, body.get("name"), body.get("password"), "admin", True)
    s = _guard(auth.sign_in, body.get("name"), body.get("password"), bool(body.get("app")), _device_label(body, request), client_address(request), _device(body))
    return _answer(request, response, body, s)


@router.post("/auth/open")
def open_server(request: Request, body: dict = Body(...)):
    """The first start's "Continue without accounts": same checks as the first admin."""
    if not auth.setup_pending():
        raise HTTPException(status_code=409, detail="This server is already set up.")
    _first_start(request, body)
    _guard(auth.choose_open)
    return {"open": True}


@router.post("/auth/login")
def login(request: Request, response: Response, body: dict = Body(...)):
    """`app: true` for an app: a year-long session whose token the app keeps (Bearer); otherwise a cookie."""
    try:
        s = auth.sign_in(body.get("name"), body.get("password"), bool(body.get("app")), _device_label(body, request), client_address(request), _device(body))
    except throttle.TooMany as e:
        raise _too_many(e)
    except auth.AuthError as e:
        raise HTTPException(status_code=401, detail=str(e))
    return _answer(request, response, body, s)


@router.post("/auth/pair")
def pair_code(request: Request):
    """A short code that signs another device into this account (Settings › Account › Connect a Device)."""
    return auth.new_pair_code(_me(request)["id"])


@router.post("/auth/pair/claim")
def pair_claim(request: Request, body: dict = Body(...)):
    """The other side: trade the code for an app session (open in the sign-in gate, like /auth/login)."""
    try:
        return auth.claim_pair_code(body.get("code"), client_address(request), _device_label(body, request), _device(body))
    except throttle.TooMany as e:
        raise _too_many(e)
    except auth.AuthError as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.post("/auth/logout")
def logout(request: Request, response: Response):
    u = current(request)
    if u:
        auth.sign_out(u["session"])
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.post("/auth/password")
def change_password(request: Request, response: Response, body: dict = Body(...)):
    """Your own password; signs you out everywhere, then in again here."""
    u = _me(request)
    if not _guard(auth.check_password, u["id"], str(body.get("current") or ""), client_address(request)):
        raise HTTPException(status_code=400, detail="The current password is wrong.")
    _guard(auth.update_user, u["id"], password=body.get("new"))
    s = _guard(auth.sign_in, u["name"], body.get("new"), bool(body.get("app")), _device_label(body, request), client_address(request), _device(body))
    return _answer(request, response, body, s)


@router.post("/auth/name")
def change_name(request: Request, body: dict = Body(...)):
    """Your own username; the sessions, playlists and all else stay (SET-59)."""
    return _guard(auth.update_user, _me(request)["id"], name=str(body.get("name") or ""))


@router.post("/auth/remove")
def remove_me(request: Request, response: Response, body: dict = Body(...)):
    """Your own account with everything of yours, after the password (counted like a sign-in). The last admin stays."""
    u = _me(request)
    if auth.last_admin(u["id"]):  # said before a password is asked for nothing
        raise HTTPException(status_code=400, detail="You are the only admin. Make somebody else an admin first.")
    if not _guard(auth.check_password, u["id"], str(body.get("password") or ""), client_address(request)):
        raise HTTPException(status_code=400, detail="The password is wrong.")
    from .. import leaving
    done = _guard(leaving.remove, u["id"])
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True, "done": done}


@router.post("/auth/device")
def this_device(request: Request, body: dict = Body(...)):
    """Which device this session is (`device`, its own id), for one signed in before devices had one."""
    u = _me(request)
    auth.set_device(u["id"], u["session"], _device(body))
    return {"ok": True}


@router.get("/auth/sessions")
def my_sessions(request: Request):
    u = _me(request)
    return {"current": u["session"], "sessions": auth.sessions(u["id"])}


@router.delete("/auth/sessions/{sid}")
def end_session(sid: str, request: Request):
    u = _me(request)
    auth.revoke(u["id"], sid)
    return {"ok": True}


def _no_library() -> bool:
    """A plugin-only server: nothing to listen to, so no Listener is made there (ROL-06)."""
    return BROWSER_DOWNLOAD_MODE and not remote_mode()


def _check_role(role, before=None) -> None:
    if role == "listener" and before != "listener" and _no_library():
        raise HTTPException(status_code=400, detail="This server has no music library to listen to. Choose Editor or Admin.")


@router.get("/auth/users")
def list_users(request: Request):
    require_admin(request)
    return {"users": auth.users()}


@router.post("/auth/users")
def add_user(request: Request, body: dict = Body(...)):
    require_admin(request)
    if not auth.enabled():
        raise HTTPException(status_code=409, detail="Set up sign-in (the first admin) first.")
    role = body.get("role") or ("editor" if _no_library() else "listener")
    _check_role(role)
    return _guard(auth.create_user, body.get("name"), body.get("password"), role)


@router.patch("/auth/users/{uid}")
def edit_user(uid: str, request: Request, body: dict = Body(...)):
    require_admin(request)
    _check_role(body.get("role"), auth.role_of(auth.user_by_id(uid)))
    return _guard(auth.update_user, uid, role=body.get("role"), password=body.get("password"), name=body.get("name"))


@router.delete("/auth/users/{uid}")
def remove_user(uid: str, request: Request):
    require_admin(request)
    u = current(request)
    if u and u["id"] == uid:
        raise HTTPException(status_code=400, detail="You cannot remove your own account.")
    from .. import leaving
    done = _guard(leaving.remove, uid)
    return {"ok": True, "done": done}
