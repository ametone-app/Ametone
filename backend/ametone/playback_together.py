"""The same music on several devices (PLY-73): the active device leads; the devices in `with` play along. The server
keeps who they are, gives all of them one clock, and hands on where exactly the leading one is."""
import json
import time

from .playback import Room, _broadcast, _seen, snapshot


def clock() -> float:
    """The clock all devices go by, in ms. It only runs forward (the time of day may be corrected)."""
    return time.monotonic() * 1000


def choose(r: Room, device: str, ids: list) -> dict:
    """These devices play along with the active one; an empty list: only the active one plays."""
    _seen(r, device)
    r.state["with"] = [k for k in dict.fromkeys(map(str, ids)) if k != r.state["active"] and r.devices.get(k, {}).get("together")][:20]
    _broadcast(r)
    return snapshot(r)


def beat(r: Room, device: str, data: dict) -> None:
    """The leading device says where it is (`pos` s at `at` on the clock), for those playing along."""
    if device != r.state["active"]:
        return
    msg = ("beat", json.dumps({k: data.get(k) for k in ("track_id", "pos", "at", "playing", "next", "sure", "then")}))
    for q, dev in list(r.streams.items()):
        if dev in r.state["with"]:
            q.put_nowait(msg)
