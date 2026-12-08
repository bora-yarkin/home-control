# SPDX-License-Identifier: GPL-3.0-or-later
"""What the other lights do while a sync plays (decision D-53).

A rule belongs to a trigger, a ``binary_sensor`` that is on while something plays (a Hue entertainment area while a sync streams to it, whichever app or box
does the streaming). When it turns on, the rule's steps run: lights switched off, set to a colour, a scene turned on, or a live scene started. When it turns off
(and stays off for a few seconds) the lights go back to how they were before, except those a person changed in the meantime.

What can be asked for is a fixed list of calls (light on and off, a scene, a live scene), so a rule is not a way to run other services; rules are written by
administrators only. The state taken before the steps ran is saved at once, so a restart of Home Assistant during a sync still puts the lights back.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_call_later, async_track_state_change_event
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.state import async_reproduce_state
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.sync_actions"
DATA_KEY = f"{DOMAIN}_sync_actions"
# A sync that drops and comes back within this is one sync: the lights are not put back in between.
STOP_AFTER = 5.0
MAX_RULES = 32
MAX_STEPS = 16
MAX_LIGHTS = 64
KEPT_ATTRIBUTES = (
    "color_mode",
    "brightness",
    "hs_color",
    "xy_color",
    "rgb_color",
    "rgbw_color",
    "rgbww_color",
    "color_temp_kelvin",
    "effect",
)

_LIGHTS = vol.All([cv.entity_domain("light")], vol.Length(min=1, max=MAX_LIGHTS), vol.Unique())
_OFF = vol.Schema({vol.Required("kind"): "off", vol.Required("lights"): _LIGHTS})
# On as the light was last: no colour or brightness is sent.
_ON = vol.Schema({vol.Required("kind"): "on", vol.Required("lights"): _LIGHTS})
_COLOUR = vol.All(
    vol.Schema(
        {
            vol.Required("kind"): "color",
            vol.Required("lights"): _LIGHTS,
            vol.Exclusive("xy", "colour"): vol.ExactSequence([vol.All(vol.Coerce(float), vol.Range(min=0, max=1))] * 2),
            vol.Exclusive("hs", "colour"): vol.ExactSequence(
                [vol.All(vol.Coerce(float), vol.Range(min=0, max=360)), vol.All(vol.Coerce(float), vol.Range(min=0, max=100))]
            ),
            vol.Exclusive("k", "colour"): vol.All(vol.Coerce(int), vol.Range(min=1500, max=10000)),
            vol.Optional("brightness"): vol.All(vol.Coerce(int), vol.Range(min=1, max=255)),
            vol.Optional("effect"): vol.All(cv.string, vol.Length(min=1, max=64)),
        }
    ),
    cv.has_at_least_one_key("xy", "hs", "k", "brightness", "effect"),
)
# A scene acts on its own lights; ``lights`` says which those are, so that they can be put back.
_SCENE = vol.Schema({vol.Required("kind"): "scene", vol.Required("scene"): cv.entity_domain("scene"), vol.Required("lights"): _LIGHTS})
_LIVE = vol.Schema(
    {
        vol.Required("kind"): "live",
        vol.Required("scene_id"): vol.All(cv.string, vol.Match(r"^[a-z0-9_-]{1,48}$")),
        vol.Required("lights"): _LIGHTS,
    }
)
_STEP_BY_KIND = {"off": _OFF, "on": _ON, "color": _COLOUR, "scene": _SCENE, "live": _LIVE}


def _step(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict) or value.get("kind") not in _STEP_BY_KIND:
        raise vol.Invalid(f"a step's kind is one of {', '.join(_STEP_BY_KIND)}")
    return _STEP_BY_KIND[value["kind"]](value)


STEPS = vol.All([_step], vol.Length(max=MAX_STEPS))


def lights_of(steps: list[dict[str, Any]]) -> list[str]:
    return list(dict.fromkeys(light for step in steps for light in step["lights"]))


class SyncActions:
    """The rules, what is running, and the listening. One instance for the config entry."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.rules: dict[str, list[dict[str, Any]]] = {}
        # trigger -> {"before": {light: {"state", "attributes"}}, "live": [scene ids], "changed": [lights a person changed]}
        self.active: dict[str, dict[str, Any]] = {}
        self._unlisten: Callable[[], None] | None = None
        self._stopping: dict[str, Callable[[], None]] = {}
        self._lock = asyncio.Lock()

    async def async_load(self) -> None:
        stored = await self._store.async_load() or {}
        for trigger, steps in (stored.get("rules") or {}).items():
            try:
                self.rules[trigger] = STEPS(steps)
            except vol.Invalid as err:
                _LOGGER.warning("The sync actions of %s are not valid and are ignored: %s", trigger, err)
        self.active = dict(stored.get("active") or {})

    async def _save(self) -> None:
        await self._store.async_save({"rules": self.rules, "active": self.active})

    @callback
    def listen(self) -> None:
        """Watches the triggers of the rules and of what is running, and the lights of what is running."""
        if self._unlisten:
            self._unlisten()
            self._unlisten = None
        watched = set(self.rules) | set(self.active)
        watched.update(light for session in self.active.values() for light in session["before"])
        if watched:
            self._unlisten = async_track_state_change_event(self.hass, sorted(watched), self._changed)

    @callback
    def close(self) -> None:
        if self._unlisten:
            self._unlisten()
            self._unlisten = None
        for cancel in self._stopping.values():
            cancel()
        self._stopping.clear()

    @callback
    def _changed(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        new, old = event.data["new_state"], event.data["old_state"]
        if entity_id.startswith("light."):
            # A person's own change during a sync is theirs: it is not undone when the sync ends.
            if event.context.user_id:
                for session in self.active.values():
                    if entity_id in session["before"] and entity_id not in session["changed"]:
                        session["changed"].append(entity_id)
                        self.hass.async_create_task(self._save())
            return
        if new is None or new.state not in ("on", "off"):
            return  # unavailable or unknown says nothing about the sync
        if new.state == "on":
            if cancel := self._stopping.pop(entity_id, None):
                cancel()
            if old is not None and old.state != "on":
                self.hass.async_create_task(self.async_start(entity_id))
        elif entity_id in self.active and entity_id not in self._stopping:

            @callback
            def stop(_now: Any, trigger: str = entity_id) -> None:
                self._stopping.pop(trigger, None)
                self.hass.async_create_task(self.async_stop(trigger))

            self._stopping[entity_id] = async_call_later(self.hass, STOP_AFTER, stop)

    async def async_resume(self, *_: Any) -> None:
        """After a start of Home Assistant: a sync that ended while it was down has its lights put back now."""
        for trigger in list(self.active):
            state = self.hass.states.get(trigger)
            if state is not None and state.state == "off":
                await self.async_stop(trigger)
        self.listen()

    def _before(self, light: str) -> dict[str, Any] | None:
        """How the light was before any sync: what another running sync already holds, else how it is now."""
        for session in self.active.values():
            if light in session["before"]:
                return session["before"][light]
        state = self.hass.states.get(light)
        if state is None or state.state not in ("on", "off"):
            return None
        attributes = {key: state.attributes[key] for key in KEPT_ATTRIBUTES if state.attributes.get(key) is not None}
        return {"state": state.state, "attributes": {k: list(v) if isinstance(v, tuple) else v for k, v in attributes.items()}}

    async def async_start(self, trigger: str) -> None:
        async with self._lock:
            steps = self.rules.get(trigger)
            if not steps or trigger in self.active:
                return
            before = {light: kept for light in lights_of(steps) if (kept := self._before(light)) is not None}
            live = list(dict.fromkeys(step["scene_id"] for step in steps if step["kind"] == "live"))
            self.active[trigger] = {"before": before, "live": live, "changed": []}
            await self._save()
            self.listen()
            for step in steps:
                await self._run(step)

    async def _call(self, domain: str, service: str, data: dict[str, Any]) -> None:
        try:
            await self.hass.services.async_call(domain, service, data, blocking=True)
        except Exception as err:  # one step failing never stops the others
            _LOGGER.warning("Sync action %s.%s %s failed: %s", domain, service, data.get("entity_id", data.get("scene_id")), err)

    async def _run(self, step: dict[str, Any]) -> None:
        kind, lights = step["kind"], step["lights"]
        if kind in ("off", "on"):
            await self._call("light", f"turn_{kind}", {"entity_id": lights})
        elif kind == "color":
            data: dict[str, Any] = {"entity_id": lights}
            if "xy" in step:
                data["xy_color"] = list(step["xy"])
            if "hs" in step:
                data["hs_color"] = list(step["hs"])
            if "k" in step:
                data["color_temp_kelvin"] = step["k"]
            if "effect" in step:
                data["effect"] = step["effect"]
            if "brightness" in step:
                data["brightness"] = step["brightness"]
            await self._call("light", "turn_on", data)
        elif kind == "scene":
            await self._call("scene", "turn_on", {"entity_id": step["scene"]})
        else:
            # Side by side from left to right, in the order they were chosen.
            places = [
                {"entity_id": light, "x": 0.0 if len(lights) == 1 else round(-1 + 2 * i / (len(lights) - 1), 3), "y": 0, "z": 0}
                for i, light in enumerate(lights)
            ]
            await self._call(DOMAIN, "scene_start", {"scene_id": step["scene_id"], "lights": places, "wake": True})

    async def async_stop(self, trigger: str) -> None:
        async with self._lock:
            session = self.active.pop(trigger, None)
            if session is None:
                return
            for scene_id in session["live"]:
                if not any(scene_id in other["live"] for other in self.active.values()):
                    await self._call(DOMAIN, "scene_stop", {"scene_id": scene_id})
            # A light that another running sync still holds is left to it; one a person changed is theirs.
            held = {light for other in self.active.values() for light in other["before"]}
            states = [
                State(light, kept["state"], kept["attributes"])
                for light, kept in session["before"].items()
                if light not in held and light not in session["changed"] and self.hass.states.get(light) is not None
            ]
            await self._save()
            self.listen()
            if states:
                try:
                    await async_reproduce_state(self.hass, states)
                except Exception as err:
                    _LOGGER.warning("The lights could not be put back after the sync of %s: %s", trigger, err)

    async def async_set(self, trigger: str, steps: list[dict[str, Any]]) -> None:
        """Keeps the steps of a trigger; no steps removes its rule. A sync that is playing keeps what it already did."""
        if steps:
            if trigger not in self.rules and len(self.rules) >= MAX_RULES:
                raise vol.Invalid(f"at most {MAX_RULES} rules")
            self.rules[trigger] = steps
        else:
            self.rules.pop(trigger, None)
        await self._save()
        self.listen()


async def async_setup(hass: HomeAssistant, entry: ConfigEntry) -> None:
    actions = SyncActions(hass)
    await actions.async_load()
    actions.listen()
    hass.data[DATA_KEY] = actions
    entry.async_on_unload(async_at_started(hass, actions.async_resume))
    entry.async_on_unload(actions.close)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/sync_actions"})
@websocket_api.require_admin
@callback
def websocket_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    actions: SyncActions | None = hass.data.get(DATA_KEY)
    connection.send_result(msg["id"], {"rules": actions.rules if actions else {}})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/sync_actions_set",
        vol.Required("trigger"): cv.entity_domain("binary_sensor"),
        vol.Required("steps"): STEPS,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    actions: SyncActions | None = hass.data.get(DATA_KEY)
    if actions is None:
        connection.send_error(msg["id"], "not_found", "Home Control is not set up")
        return
    try:
        await actions.async_set(msg["trigger"], msg["steps"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
        return
    connection.send_result(msg["id"], {"rules": actions.rules})


def async_register(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, websocket_get)
    websocket_api.async_register_command(hass, websocket_set)
