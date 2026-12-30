"""Presses on one device for another: one with its own player (Standalone, PLY-46, PLY-59), whose state comes back to those
controlling it, or the device that has the shared player (PLY-21), whose reports everybody sees."""
import asyncio
import json
import secrets

from .playback import Room, _now, alone_queue

HEARD_S = 2.0  # the device that has the player says within this time that it heard the press


async def press(r: Room, device: str, target: str, data: dict) -> bool:
    """Hand a press (or `connect`, `leave`) to the target. False: it is not there."""
    q = alone_queue(r, target, "controls")
    if q is None:
        return await _press_active(r, device, target, data)
    drivers = r.driven.setdefault(target, set())
    if data.get("do") == "leave":
        drivers.discard(device)
    else:
        drivers.add(device)
    q.put_nowait(("control", json.dumps({**data, "from": device, "now": _now()})))
    return True


async def _press_active(r: Room, device: str, target: str, data: dict) -> bool:
    """A press for the active device of the shared player. False: it did not answer (asleep, or gone unnoticed)."""
    q = next((q for q, dev in reversed(list(r.streams.items())) if dev == target), None)
    if q is None or target != r.state["active"] or not r.devices[target].get("controls"):
        return False
    key = secrets.token_hex(8)
    heard = r.sending[key] = asyncio.get_running_loop().create_future()
    q.put_nowait(("control", json.dumps({**data, "from": device, "id": key, "now": _now()})))
    try:
        return await asyncio.wait_for(heard, timeout=HEARD_S)
    except asyncio.TimeoutError:
        return False
    finally:
        r.sending.pop(key, None)


def state(r: Room, device: str, data: dict) -> int:
    """What the controlled device plays, to everyone who controls it and is there. How many those are."""
    here = r.driven.get(device, set()) & set(r.streams.values())
    r.driven[device] = here
    msg = ("controlled", json.dumps({**data, "device": device, "now": _now()}))
    for q, dev in list(r.streams.items()):
        if dev in here:
            q.put_nowait(msg)
    return len(here)
