# SPDX-License-Identifier: GPL-3.0-or-later
"""What a scene of the dashboard does, as Home Assistant actions with the time each starts.

A step's data was checked when the dashboard saved it; it is checked again here, because only these actions may ever come out of the stored data.
"""

from __future__ import annotations

import json
import random
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from .dashboard import Dashboard, Scene, entity_id_of, is_number
from .effects import Effects, chosen
from .home import COLOUR_MODES, Home, domain, individuals, rounded

LIVE = "live"  # the action that starts a live scene; its data has the scene's id
MAX_WAIT = 300
_BEFORE_STEPS = 0.35  # after the lights and devices that are switched off, before the scene's own steps
_RUN = {"script": "turn_on", "scene": "turn_on", "button": "press", "input_button": "press"}
_SWITCHED = ("light", "media_player", "fan", "switch", "input_boolean")
_COVER = {"open": "open_cover", "close": "close_cover", "stop": "stop_cover"}
_HVAC = ("auto", "cool", "heat", "dry", "fan_only", "heat_cool")
_CLIMATE_EXTRAS = (
    ("pre", "set_preset_mode", "preset_mode"),
    ("fan", "set_fan_mode", "fan_mode"),
    ("sw", "set_swing_mode", "swing_mode"),
    ("swh", "set_swing_horizontal_mode", "swing_horizontal_mode"),
)
# The feature bits of turn_off and turn_on of the devices that may lack them.
_ON_OFF_BITS = {"media_player": (256, 128), "climate": (128, 256), "fan": (16, 32)}

# A white as the dashboard shows it: the colours down its white wheel, from 1850 K to 6500 K (app/lights.js).
_WARM, _COOL = 1850, 6500
_WHEEL = (
    (0, (239, 106, 50)),
    (0.05, (239, 125, 63)),
    (0.1, (240, 151, 83)),
    (0.15, (242, 172, 87)),
    (0.2, (243, 183, 95)),
    (0.25, (243, 191, 105)),
    (0.3, (245, 200, 115)),
    (0.35, (244, 209, 127)),
    (0.4, (246, 217, 139)),
    (0.45, (248, 225, 157)),
    (0.5, (250, 231, 173)),
    (0.55, (248, 236, 188)),
    (0.6, (254, 244, 208)),
    (0.65, (254, 247, 219)),
    (0.7, (253, 248, 226)),
    (0.75, (255, 252, 237)),
    (0.8, (255, 255, 247)),
    (0.85, (253, 255, 254)),
    (0.9, (232, 249, 255)),
    (0.95, (191, 234, 251)),
    (1, (140, 208, 250)),
)


@dataclass(frozen=True, slots=True)
class Action:
    at: float
    """Seconds after the scene is started."""
    domain: str
    service: str
    data: Mapping[str, Any] = field(default_factory=dict)


def kelvin_rgb(kelvin: float) -> list[int]:
    place = max(0.0, min(1.0, (1 / _WARM - 1 / kelvin) / (1 / _WARM - 1 / _COOL)))
    i = 1
    while i < len(_WHEEL) - 1 and _WHEEL[i][0] < place:
        i += 1
    (low, first), (high, second) = _WHEEL[i - 1], _WHEEL[i]
    share = (place - low) / (high - low)
    return [rounded(a + (b - a) * share) for a, b in zip(first, second, strict=True)]


def hs_rgb(hue: float, saturation: float) -> list[int]:
    s, sector = saturation / 100, (hue % 360) / 60
    x = s * (1 - abs(sector % 2 - 1))
    r, g, b = ((s, x, 0), (x, s, 0), (0, s, x), (0, x, s), (x, 0, s), (s, 0, x))[min(int(sector), 5)]
    return [rounded((c + 1 - s) * 255) for c in (r, g, b)]


def auto_scene(
    scene: Scene,
    dashboard: Dashboard,
    home: Home,
    effects: Effects,
    place: Sequence[str],
    shuffle: Callable[[list[Any]], None] = random.shuffle,
) -> tuple[list[Action], list[str]]:
    """Gives each light one still colour of the scene at random; an effect chosen for the scene plays on the lights that play it in its colours.
    Returns the actions and the lights they are for."""
    place = [i for i in place if home.state(i) != "unavailable"]
    names = chosen(dashboard.chosen_effect(scene.id))
    takers, covered = effects.takers(names, place, effects.pick_coloured)
    lights = [i for i in individuals(home, place) if home.state(i) != "unavailable" and i not in covered]
    actions: list[Action] = []
    coloured: dict[tuple[str, str], tuple[Mapping[str, Any], list[str]]] = {}
    for entity_id in takers:
        name = effects.pick_coloured(entity_id, names or ()) or ""
        source = effects.colour_source(name, entity_id) or {}
        coloured.setdefault((source["id"], name), (source, []))[1].append(entity_id)
    palette = [kelvin_rgb(c["k"]) if "k" in c else hs_rgb(c["h"], c["s"]) for c in scene.colours]
    for (integration, name), (source, ids) in coloured.items():
        data = {"lights": ids, "effect": name, "rgb_colors": palette[: source["set_effect_colors"]]}
        actions.append(Action(0, integration, source["set_effect"], data))
    order, colours = list(lights), list(scene.colours)
    shuffle(order)
    shuffle(colours)
    groups: dict[str, tuple[dict[str, Any], list[str]]] = {}
    for i, entity_id in enumerate(order):
        data = _colour_data(colours[i % len(colours)], entity_id, dashboard, home)
        groups.setdefault(json.dumps(data, sort_keys=True), (data, []))[1].append(entity_id)
    actions += [Action(0, "light", "turn_on", {"entity_id": ids, **data}) for data, ids in groups.values()]
    return actions, [*takers, *lights]


def _colour_data(colour: Mapping[str, Any], entity_id: str, dashboard: Dashboard, home: Home) -> dict[str, Any]:
    """A colour for a light; one that cannot show it keeps to the brightness."""
    modes, caps = set(home.attributes(entity_id).get("supported_color_modes") or ()), dashboard.caps(entity_id)
    can_colour = bool(modes & COLOUR_MODES) and not caps.get("nc")
    can_white = "color_temp" in modes and not caps.get("nw")
    data: dict[str, Any] = {"brightness_pct": colour["b"]}
    if "k" in colour:
        if can_white or can_colour:
            data["color_temp_kelvin"] = colour["k"]
    elif can_colour:
        data["hs_color"] = [colour["h"], colour["s"]]
    return data


def stepped_scene(scene: Scene, dashboard: Dashboard, home: Home) -> tuple[list[Action], list[str]]:
    """The steps of a scene, after switching off what it says goes off. Returns the actions and the lights the steps set."""
    actions = _others_off(scene, dashboard, home)
    at = _BEFORE_STEPS if actions and scene.steps else 0.0
    lights: list[str] = []
    for step in scene.steps:
        if is_number(step.get("wait")):
            at += max(1, min(MAX_WAIT, step["wait"]))
        elif isinstance(step.get("live"), str):
            actions.append(Action(at, LIVE, "start", {"scene_id": step["live"]}))
        elif entity_id := entity_id_of(step.get("id")):
            actions += _step(step, entity_id, home, at)
            if domain(entity_id) == "light":
                lights.append(entity_id)
            elif domain(entity_id) == "scene" and isinstance(own := home.attributes(entity_id).get("entity_id"), (list, tuple)):
                lights += [i for i in own if isinstance(i, str) and domain(i) == "light"]
    return sorted(actions, key=lambda a: a.at), lights


def _others_off(scene: Scene, dashboard: Dashboard, home: Home) -> list[Action]:
    if scene.others == "keep":
        return []
    listed: set[str] = set()
    for step in scene.steps:
        if entity_id := entity_id_of(step.get("id")):
            listed |= {entity_id, *(home.attributes(entity_id).get("entity_id") or ())}
    rooms = dashboard.scene_rooms(scene.room)
    actions = []
    lights = [i for i in dict.fromkeys(i for r in rooms for i in dashboard.room_lights(r)) if i not in listed]
    if lights:
        actions.append(Action(0, "light", "turn_off", {"entity_id": lights}))
    if scene.others == "all":
        by_domain: dict[str, list[str]] = {}
        for device in dict.fromkeys(d for r in rooms for d in dashboard.room_devices(r)):
            kind = domain(device.entity_id)
            if kind != "light" and not device.keep and device.entity_id not in listed:
                by_domain.setdefault(kind, []).append(device.entity_id)
        for kind, ids in by_domain.items():
            actions += _off(kind, ids, home, 0)
    return actions


def _can_switch(entity_id: str, on: bool, home: Home) -> bool:
    bits, features = _ON_OFF_BITS.get(domain(entity_id)), home.attributes(entity_id).get("supported_features")
    return bits is None or not isinstance(features, int) or bool(features & bits[on])


def _off(kind: str, ids: Sequence[str], home: Home, at: float) -> list[Action]:
    """Switches devices of one kind off; an air conditioner without the command by its mode, a device with neither not at all."""
    off = [i for i in ids if _can_switch(i, False, home)]
    by_mode = [i for i in ids if i not in off and kind == "climate" and "off" in (home.attributes(i).get("hvac_modes") or ())]
    actions = [Action(at, kind, "turn_off", {"entity_id": off})] if off else []
    if by_mode:
        actions.append(Action(at, "climate", "set_hvac_mode", {"entity_id": by_mode, "hvac_mode": "off"}))
    return actions


def _text(value: Any) -> bool:
    return isinstance(value, str) and 0 < len(value) <= 100


def _step(step: Mapping[str, Any], entity_id: str, home: Home, at: float) -> list[Action]:
    kind, target = domain(entity_id), {"entity_id": entity_id}
    if kind in _RUN:
        return [Action(at, kind, _RUN[kind], target)]
    if kind == "climate":
        return _climate(step, entity_id, home, at)
    if kind == "cover":
        if step.get("cov") == "pos" and is_number(step.get("pos")):
            return [Action(at, kind, "set_cover_position", {**target, "position": max(0, min(100, step["pos"]))})]
        return [Action(at, kind, _COVER.get(str(step.get("cov")), "open_cover"), target)]
    if kind in ("select", "input_select"):
        return [Action(at, kind, "select_option", {**target, "option": step["opt"]})] if _text(step.get("opt")) else []
    if kind in ("number", "input_number"):
        return [Action(at, kind, "set_value", {**target, "value": step["val"]})] if is_number(step.get("val")) else []
    if kind not in _SWITCHED:
        return []
    on = step.get("on") is not False
    if kind == "light":
        return [Action(at, kind, "turn_on", {**target, **_light(step, entity_id, home)}) if on else Action(at, kind, "turn_off", target)]
    actions = [Action(at, kind, "turn_on" if on else "turn_off", target)] if _can_switch(entity_id, on, home) else []
    if kind == "media_player" and on:
        # A device that is off needs a moment before it takes a source or a volume.
        ready = at + (0.3 if home.state(entity_id) == "on" else 3.0)
        if _text(step.get("src")):
            actions.append(Action(ready, kind, "select_source", {**target, "source": step["src"]}))
            ready += 0.6
        if is_number(step.get("vol")):
            actions.append(Action(ready, kind, "volume_set", {**target, "volume_level": max(0, min(100, step["vol"])) / 100}))
    return actions


def _light(step: Mapping[str, Any], entity_id: str, home: Home) -> dict[str, Any]:
    data: dict[str, Any] = {}
    if is_number(step.get("bri")) and step["bri"]:
        data["brightness_pct"] = max(1, min(100, step["bri"]))
    colour = step.get("col")
    if isinstance(colour, Mapping):
        if is_number(colour.get("k")) and colour["k"]:
            attributes = home.attributes(entity_id)
            low, high = attributes.get("min_color_temp_kelvin") or 0, attributes.get("max_color_temp_kelvin") or 99999
            data["color_temp_kelvin"] = max(low, min(high, colour["k"]))
        elif is_number(colour.get("h")) and is_number(colour.get("s")):
            data["hs_color"] = [colour["h"], colour["s"]]
    if _text(step.get("fx")):
        data["effect"] = step["fx"]
    return data


def _climate(step: Mapping[str, Any], entity_id: str, home: Home, at: float) -> list[Action]:
    mode, target = step.get("mode"), {"entity_id": entity_id}
    if mode not in _HVAC:
        return _off("climate", [entity_id], home, at)
    warmth = step["temp"] if is_number(step.get("temp")) and step["temp"] else None
    if mode in ("cool", "heat") or (mode == "auto" and warmth):
        actions = [Action(at, "climate", "set_temperature", {**target, "hvac_mode": mode, "temperature": warmth or 24})]
    else:
        actions = [Action(at, "climate", "set_hvac_mode", {**target, "hvac_mode": mode})]
    return actions + [
        Action(at + 0.8, "climate", service, {**target, name: step[key]}) for key, service, name in _CLIMATE_EXTRAS if _text(step.get(key))
    ]
