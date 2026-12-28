# SPDX-License-Identifier: GPL-3.0-or-later
"""The dashboard as Home Assistant keeps it (the ``dashboard`` key of the frontend's shared data): its rooms and its scenes.

Whoever may write that data is an administrator, but the file can be edited and restored, so nothing in it is taken for granted: what is not as
expected is left out.
"""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import dataclass
from typing import Any

from .home import Home, domain, units

KEY = "dashboard"
HOME = "home"
MAX_SCENES = 200
MAX_STEPS = 40
MAX_COLOURS = 10
_ROOM_KINDS = ("light", "media", "climate", "fan", "switch")


def _dict(value: Any) -> Mapping[str, Any]:
    return value if isinstance(value, Mapping) else {}


def _dicts(value: Any) -> list[Mapping[str, Any]]:
    return [v for v in value if isinstance(v, Mapping)] if isinstance(value, list) else []


def entity_id_of(value: Any) -> str:
    return value if isinstance(value, str) and value.count(".") == 1 and all(value.split(".")) else ""


def is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


@dataclass(frozen=True, slots=True)
class RoomDevice:
    entity_id: str
    keep: bool


@dataclass(frozen=True, slots=True)
class Scene:
    """A scene of the dashboard that is not a live one: an auto scene has colours, the others have steps."""

    id: str
    name: str
    room: str
    others: str
    colours: tuple[Mapping[str, Any], ...]
    steps: tuple[Mapping[str, Any], ...]

    @property
    def auto(self) -> bool:
        return bool(self.colours)


def _colours(raw: Any) -> tuple[Mapping[str, Any], ...]:
    out = []
    for c in _dicts(_dict(raw).get("colors")):
        bright = c.get("b") if is_number(c.get("b")) else 100
        shown = {"b": max(1, min(100, bright))}
        if is_number(c.get("k")) and 1500 <= c["k"] <= 9000:
            out.append({**shown, "k": c["k"]})
        elif is_number(c.get("h")) and is_number(c.get("s")) and 0 <= c["h"] <= 360 and 0 <= c["s"] <= 100:
            out.append({**shown, "h": c["h"], "s": c["s"]})
    return tuple(out[:MAX_COLOURS])


def _scene(raw: Mapping[str, Any]) -> Scene | None:
    scene_id, name, room = raw.get("id"), raw.get("name"), raw.get("room")
    if not (isinstance(scene_id, str) and 0 < len(scene_id) <= 24 and isinstance(name, str) and name.strip() and isinstance(room, str)):
        return None
    if raw.get("live") is not None:
        return None
    colours = _colours(raw.get("auto"))
    if raw.get("auto") and not colours:
        return None
    others = raw.get("others") if raw.get("others") in ("lights", "all") else "keep"
    return Scene(scene_id, name.strip()[:40], room, others, colours, () if colours else tuple(_dicts(raw.get("acts"))[:MAX_STEPS]))


class Dashboard:
    """The rooms and the scenes of a dashboard's data."""

    def __init__(self, data: Mapping[str, Any]) -> None:
        ui = _dict(data.get("ui"))
        self._layout = _dict(ui.get("layout"))
        self._caps = _dict(ui.get("caps"))
        self._chosen = _dict(_dict(data.get("cfg")).get("sfx"))
        self._rooms = {r["id"]: r for r in _dicts(ui.get("rooms")) if isinstance(r.get("id"), str)}
        found = (_scene(raw) for raw in _dicts(data.get("scenes"))[:MAX_SCENES])
        self.scenes: dict[str, Scene] = {s.id: s for s in found if s is not None}
        # A live scene is kept by Home Control itself; the dashboard says which room it was made for.
        self.live_rooms = {
            raw["id"]: raw["room"]
            for raw in _dicts(data.get("scenes"))
            if raw.get("live") is not None and isinstance(raw.get("id"), str) and isinstance(raw.get("room"), str)
        }

    @classmethod
    def read(cls, data: Any) -> Dashboard | None:
        """None when this is not a dashboard's data: nothing can be said of its scenes then, not even that there are none."""
        return (
            cls(data)
            if isinstance(data, Mapping) and isinstance(data.get("scenes"), list) and isinstance(data.get("ui"), Mapping)
            else None
        )

    def area(self, room: str) -> str | None:
        """The Home Assistant area a room is set to."""
        area = self._rooms.get(room, {}).get("area")
        return area if isinstance(area, str) and area else None

    def room_name(self, room: str) -> str:
        name = self._rooms.get(room, {}).get("name")
        return name if isinstance(name, str) else ""

    def caps(self, entity_id: str) -> Mapping[str, Any]:
        """What the administrator said a light cannot do: ``nc`` no colour, ``nw`` no white."""
        return _dict(self._caps.get(entity_id))

    def chosen_effect(self, key: str) -> Any:
        """The effect chosen for a scene: a name, a list of names, "" for none; None when nothing is chosen."""
        return self._chosen.get(key)

    def _sections(self, room: str) -> list[Mapping[str, Any]]:
        if room == HOME:
            return _dicts(self._layout.get(HOME))
        return _dicts(_dict(self._layout.get("rooms")).get(room))

    def _devices(self, room: str) -> list[Mapping[str, Any]]:
        """What a room's page holds: its sections' devices (those of its popups last), and the lights chosen for its lights masters."""
        out: list[Mapping[str, Any]] = []
        listed: set[str] = set()
        sections = self._sections(room)
        for section in [s for s in sections if not s.get("of")] + [s for s in sections if s.get("of")]:
            devices = _dicts(section.get("devs"))
            for device in devices + [light for d in devices for light in _master_lights(d)]:
                entity_id = entity_id_of(device.get("id"))
                if entity_id and entity_id in listed:
                    continue
                listed.add(entity_id)
                out.append(device)
        return out

    def _shown_rooms(self, room: str) -> Iterator[str]:
        """The room itself; for the home every room that is not hidden."""
        if room != HOME:
            yield room
            return
        for room_id, raw in self._rooms.items():
            if not raw.get("hide"):
                yield room_id

    def lights(self, home: Home, room: str) -> list[str]:
        """The lights a scene of this room plays on."""
        out = [i for r in self._shown_rooms(room) for i in self.room_lights(r)]
        if room == HOME:
            for r in (HOME, *self._shown_rooms(HOME)):
                for section in self._sections(r):
                    if not section.get("hide"):
                        for device in _dicts(section.get("devs")):
                            out += _lights_of_master(section, device)
        return units(home, out)

    def room_lights(self, room: str) -> list[str]:
        ids = (entity_id_of(d.get("id")) for d in self._devices(room) if d.get("kind") == "light" and not d.get("hide"))
        return list(dict.fromkeys(i for i in ids if i))

    def scene_rooms(self, room: str) -> list[str]:
        return list(self._shown_rooms(room))

    def room_devices(self, room: str) -> list[RoomDevice]:
        """The devices "everything else off" is about, with those that are kept on."""
        out: dict[str, RoomDevice] = {}
        devices = self._devices(room)
        for d in devices:
            entity_id = entity_id_of(d.get("id"))
            if entity_id and not d.get("hide") and d.get("kind") in _ROOM_KINDS:
                keep = bool(d.get("keep")) or d["kind"] == "switch" or (d["kind"] == "media" and d.get("icon") != "tv")
                out.setdefault(entity_id, RoomDevice(entity_id, keep))
        for d in devices:
            if d.get("kind") == "widget" and d.get("w") == "rmaster" and not d.get("hide"):
                for entity_id, speaker in _remote_players(_dict(d.get("wx"))):
                    out.setdefault(entity_id, RoomDevice(entity_id, bool(d.get("keep")) or speaker))
        return list(out.values())


def _master(device: Mapping[str, Any]) -> Mapping[str, Any]:
    return _dict(device.get("wx")) if device.get("kind") == "widget" and device.get("w") == "lmaster" else {}


def _master_lights(device: Mapping[str, Any]) -> list[Mapping[str, Any]]:
    """The lights picked by hand for a lights master."""
    master = _master(device)
    return [{"kind": "light", **light} for light in _dicts(master.get("ml"))] if master.get("mm") else []


def _lights_of_master(section: Mapping[str, Any], device: Mapping[str, Any]) -> list[str]:
    master = _master(device)
    if not master:
        return []
    lights = _dicts(master.get("ml")) if master.get("mm") else [d for d in _dicts(section.get("devs")) if d.get("kind") == "light"]
    return [i for i in (entity_id_of(light.get("id")) for light in lights) if i and domain(i) == "light"]


def _remote_players(master: Mapping[str, Any]) -> Iterator[tuple[str, bool]]:
    """The media players of a remote master, and whether each is one of its speakers. A custom remote names the player that says its state."""
    speakers = [k for k in master.get("spk") or [] if isinstance(k, str)] if isinstance(master.get("spk"), list) else []
    options = _dict(master.get("opt"))
    for key in [master.get("def"), *(s.get("id") for s in _dicts(master.get("subs"))), *speakers]:
        if isinstance(key, str) and key:
            player = entity_id_of(key) or entity_id_of(_dict(options.get(key)).get("state"))
            if player:
                yield player, key in speakers
