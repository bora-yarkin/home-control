# SPDX-License-Identifier: GPL-3.0-or-later
"""Whether a scene is the one that plays, for any scene (decision D-82).

Home Assistant only keeps when a scene was last started. What is known beyond that, the best first:

1. A live scene of Home Control: it plays until it is stopped.
2. A ``select`` on the scene's own device that has the scene among its choices: the integration says itself which scene is the current one, also when it
   was started elsewhere (a wall switch, the maker's app).
3. Nothing: the scene plays from when it is started in Home Assistant until something it set changes, or another scene is started on the same device, the
   same lights or in the same area. What it set is looked at after a few seconds, as lights take a while to get there.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime
from typing import Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import TrackStates, async_call_later, async_track_state_change_filtered

from .live.setup import LiveRuntime
from .published import PUBLISHED_KEY

SETTLE_SECONDS = 6.0
_NOT_THERE = (STATE_UNAVAILABLE, STATE_UNKNOWN)
# A light reports what it was asked for only nearly.
_BRIGHTNESS_SLACK, _KELVIN_SLACK, _COLOUR_SLACK = 6, 120, 0.03


def _area(hass: HomeAssistant, entity_id: str) -> str | None:
    entry = er.async_get(hass).async_get(entity_id)
    device = dr.async_get(hass).async_get(entry.device_id) if entry and entry.device_id else None
    return (entry.area_id or (device.area_id if device else None)) if entry else None


def _siblings(hass: HomeAssistant, entity_id: str, domain: str) -> list[str]:
    """The entities of a domain on the same device."""
    registry = er.async_get(hass)
    entry = registry.async_get(entity_id)
    if entry is None or entry.device_id is None:
        return []
    return [e.entity_id for e in er.async_entries_for_device(registry, entry.device_id) if e.domain == domain]


def _started(event: Event[EventStateChangedData]) -> bool:
    """Whether a change of a scene entity is the scene being started: its state is the time of that."""
    old, new = event.data["old_state"], event.data["new_state"]
    return bool(old and new and old.state != STATE_UNAVAILABLE and new.state not in _NOT_THERE and old.state != new.state)


def same_look(before: State, now: State) -> bool:
    """Whether an entity still is as the scene left it."""
    if now.state == STATE_UNAVAILABLE or before.state == STATE_UNAVAILABLE:
        return True
    if before.state != now.state:
        return False

    def near(key: str, slack: float) -> bool:
        a, b = before.attributes.get(key), now.attributes.get(key)
        if isinstance(a, (tuple, list)) and isinstance(b, (tuple, list)):
            return all(abs(x - y) <= slack for x, y in zip(a, b, strict=False))
        return not (isinstance(a, (int, float)) and isinstance(b, (int, float))) or abs(a - b) <= slack

    if not near("brightness", _BRIGHTNESS_SLACK):
        return False
    if before.attributes.get("color_mode") == "color_temp" == now.attributes.get("color_mode"):
        return near("color_temp_kelvin", _KELVIN_SLACK)
    return near("xy_color", _COLOUR_SLACK)


class Following:
    """Follows one scene and says so whenever it starts or stops being the one that plays, or cannot be reached any more."""

    def __init__(self, hass: HomeAssistant, live: LiveRuntime, scene: str, changed: Callable[[], None]) -> None:
        self.hass = hass
        self.scene = scene
        self._live = live
        self._changed = changed
        self._watching = False
        self._looks: dict[str, State] = {}
        self._settling: CALLBACK_TYPE | None = None
        self._was = (False, False)

    @callback
    def start(self) -> CALLBACK_TYPE:
        tracker = async_track_state_change_filtered(
            self.hass, TrackStates(False, set(), {"scene", "select", "light", "switch", "media_player", "cover", "fan"}), self._event
        )
        unsubscribe = self._live.engine.add_listener(self._tell)
        self._was = self.active, self.there

        @callback
        def stop() -> None:
            tracker.async_remove()
            unsubscribe()
            self._end()

        return stop

    def _names(self) -> set[str]:
        """What the scene may be called in a list of scenes: its own name, with or without the device's before it."""
        state = self.hass.states.get(self.scene)
        entry = er.async_get(self.hass).async_get(self.scene)
        names = [state.attributes.get("name"), state.attributes.get("friendly_name")] if state else []
        if entry:
            names += [entry.original_name, entry.name]
        return {n for n in names if isinstance(n, str) and n}

    def _select(self) -> State | None:
        names = self._names()
        for entity_id in _siblings(self.hass, self.scene, "select"):
            state = self.hass.states.get(entity_id)
            if state and names & set(state.attributes.get("options") or ()):
                return state
        return None

    def _live_id(self) -> str | None:
        state = self.hass.states.get(self.scene)
        return str(state.attributes.get("scene_id")) if state and state.attributes.get("live") is True else None

    @property
    def there(self) -> bool:
        state = self.hass.states.get(self.scene)
        return state is not None and state.state != STATE_UNAVAILABLE

    @property
    def active(self) -> bool:
        if live_id := self._live_id():
            return live_id in self._live.engine.sessions
        if select := self._select():
            return select.state in self._names()
        return self._watching

    def lights(self) -> list[str]:
        """The lights the scene sets, as far as anything says: one light for the whole device (a room, a zone) before single ones."""
        if live_id := self._live_id():
            return list((self._live.engine.snapshot().get(live_id) or {}).get("lights") or ())
        state = self.hass.states.get(self.scene)
        listed = state.attributes.get("entity_id") if state else None
        if isinstance(listed, (list, tuple)) and listed:
            return [str(i) for i in listed if str(i).startswith("light.")]
        if mine := _siblings(self.hass, self.scene, "light"):
            return mine
        published = self.hass.data.get(PUBLISHED_KEY)
        return published.lights_played(self.scene) if published else []

    def _set_things(self) -> list[str]:
        """Everything the scene sets that can be looked at."""
        state = self.hass.states.get(self.scene)
        listed = state.attributes.get("entity_id") if state else None
        return [str(i) for i in listed] if isinstance(listed, (list, tuple)) and listed else self.lights()

    def stop_scene(self) -> list[str]:
        """Ends the scene where that is something to do; the lights that are then to be turned off."""
        lights = self.lights()
        if live_id := self._live_id():
            self._live.engine.stop(live_id)
        self._end()
        return lights

    @callback
    def _event(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        if entity_id.startswith("scene."):
            if _started(event):
                if entity_id == self.scene:
                    self._begin()
                elif self._watching and self._shares(entity_id):
                    self._end()
            elif entity_id != self.scene:
                return
        elif (before := self._looks.get(entity_id)) and (new := event.data["new_state"]) and not same_look(before, new):
            self._end()
        elif not entity_id.startswith("select."):
            return
        self._tell()

    def _shares(self, other: str) -> bool:
        """Whether another scene is for the same device, lights or area."""
        registry = er.async_get(self.hass)
        mine, theirs = registry.async_get(self.scene), registry.async_get(other)
        if mine and theirs and mine.device_id and mine.device_id == theirs.device_id:
            return True
        state = self.hass.states.get(other)
        listed = state.attributes.get("entity_id") if state else None
        ours = set(self._set_things())
        if ours and isinstance(listed, (list, tuple)) and listed:
            return bool(ours & set(listed))
        area = _area(self.hass, self.scene)
        return area is not None and area == _area(self.hass, other)

    def _begin(self) -> None:
        self._end()
        self._watching = True

        @callback
        def settled(_now: datetime) -> None:
            self._settling = None
            self._looks = {i: s for i in self._set_things() if (s := self.hass.states.get(i))}

        self._settling = async_call_later(self.hass, SETTLE_SECONDS, settled)

    def _end(self) -> None:
        self._watching = False
        self._looks = {}
        if self._settling:
            self._settling()
            self._settling = None

    @callback
    def _tell(self, *_args: Any) -> None:
        if (now := (self.active, self.there)) != self._was:
            self._was = now
            self._changed()
