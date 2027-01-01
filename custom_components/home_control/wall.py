# SPDX-License-Identifier: GPL-3.0-or-later
"""Wall devices (decision D-79): the devices that show wall mode, each with its own settings.

Wall mode is set per device, not per account: one account can be signed in on two wall tablets and a phone that does not show wall
mode. A device makes its own id and registers itself when wall mode is switched on on it. It is then bound to the Home Assistant
sign-in that registered it (the websocket connection's refresh token id, one per sign-in on one device), and changes its own settings
from that sign-in; nothing is handed to the device to keep. After signing out and in again on it, a registration from it while an
administrator is signed in binds it again. An administrator can change or remove any device from any device. The list lives in the
integration's own small file (not the shared dashboard, which only administrators can write), the sign-in a device is bound to never
leaves the integration, and every open dashboard is sent the list again when it changes.
"""

from __future__ import annotations

import hmac
import math
import re
from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.wall_devices"
WALL_KEY = f"{DOMAIN}_wall"
MAX_DEVICES = 50

_DEVICE_ID = re.compile(r"^[a-z0-9]{16,40}$")
_NOTIFY = re.compile(r"^mobile_app_[a-z0-9_]{1,64}$")
_SENSOR = re.compile(r"^sensor\.[a-z0-9_]{1,128}$")
_BINARY = re.compile(r"^binary_sensor\.[a-z0-9_]{1,128}\Z")
_WEATHER = re.compile(r"^weather\.[a-z0-9_]{1,128}$")
KINDS = ("tablet", "phone", "browser")
OS_HINTS = ("android", "ios", "other")
SCREENS = ("clock", "weather", "photos", "photos_clock", "photos_clock_forecast")

DEFAULTS: dict[str, Any] = {
    "on": False,
    "idle": 120,
    "screen": "clock",
    "weather": "",
    "protect": True,
    "auto": True,
    "max": 80,
    "level": 60,
    "button": False,
    "full": False,
    "app": "",
    "os": "",
    "light": "",
    "presence": False,
    "sensor": "",
    "off_after": 600,
    "dim_night": True,
    "calib": None,
}
_BOOLS = ("on", "protect", "auto", "button", "full", "presence", "dim_night")
_CHOICES: dict[str, tuple[Any, ...]] = {
    "idle": (60, 120, 300, 600),
    "screen": SCREENS,
    "os": ("", "android", "ios"),
}
_RANGES = {"max": (5, 100), "level": (1, 100)}
_MINUTES = {"off_after": (1, 60)}  # whole minutes from low to high, kept in seconds
_PATTERNS = {"app": _NOTIFY, "light": _SENSOR, "sensor": _BINARY, "weather": _WEATHER}


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _fraction(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or not 0 <= value <= 1:
        return None
    return float(value)


def _clean_calibration(value: Any) -> dict[str, Any] | None:
    """A calibration as kept: the smallest face that counts as close and the range of face centres seen, all fractions of the frame."""
    if not isinstance(value, dict):
        return None
    numbers = {key: _fraction(value.get(key)) for key in ("min", "x0", "x1", "y0", "y1")}
    if any(v is None for v in numbers.values()) or numbers["x0"] > numbers["x1"] or numbers["y0"] > numbers["y1"]:
        return None
    at = value.get("at")
    return {**numbers, "at": at if isinstance(at, str) and len(at) <= 40 else ""}


def clean_settings(value: Any) -> dict[str, Any]:
    """One device's settings as they are kept: every known key, each value checked; a wrong value gets its default, others are dropped."""
    given = value if isinstance(value, dict) else {}
    out = dict(DEFAULTS)
    for key in _BOOLS:
        if isinstance(given.get(key), bool):
            out[key] = given[key]
    for key, allowed in _CHOICES.items():
        if key in given and not isinstance(given[key], bool) and given[key] in allowed:
            out[key] = given[key]
    for key, (low, high) in _RANGES.items():
        if _is_int(given.get(key)) and low <= given[key] <= high:
            out[key] = given[key]
    for key, (low, high) in _MINUTES.items():
        if _is_int(given.get(key)) and given[key] % 60 == 0 and low * 60 <= given[key] <= high * 60:
            out[key] = given[key]
    for key, pattern in _PATTERNS.items():
        if isinstance(given.get(key), str) and pattern.match(given[key]):
            out[key] = given[key]
    out["calib"] = _clean_calibration(given.get("calib"))
    return out


def _clean_name(value: Any, fallback: str) -> str:
    name = "".join(ch for ch in value if ch.isprintable()).strip()[:40] if isinstance(value, str) else ""
    return name or fallback


class WallDevices:
    """The wall devices and their settings, kept in a file of their own; listeners hear every change."""

    def __init__(self, hass: HomeAssistant, store: Store[dict[str, Any]]) -> None:
        self.hass = hass
        self._store = store
        self._devices: dict[str, dict[str, Any]] = {}
        self._listeners: list[Callable[[], None]] = []

    async def async_load(self) -> None:
        data = await self._store.async_load() or {}
        dropped = False
        for raw in data.get("devices", []) if isinstance(data, dict) else []:
            if isinstance(raw, dict) and isinstance(raw.get("id"), str) and _DEVICE_ID.match(raw["id"]):
                self._devices[raw["id"]] = self._clean_record(raw, keep_session=True)
                dropped = dropped or "secret_hash" in raw
        if dropped:  # a device secret's hash from before devices were bound to a sign-in: the file is written again without it
            self._save()

    @staticmethod
    def _clean_record(raw: dict[str, Any], *, keep_session: bool) -> dict[str, Any]:
        record = {
            "id": raw["id"],
            "name": _clean_name(raw.get("name"), "Wall screen"),
            "kind": raw.get("kind") if raw.get("kind") in KINDS else "browser",
            "os_hint": raw.get("os_hint") if raw.get("os_hint") in OS_HINTS else "other",
            "last_seen": raw.get("last_seen") if isinstance(raw.get("last_seen"), str) else "",
            "settings": clean_settings(raw.get("settings")),
        }
        if keep_session and isinstance(raw.get("session"), str) and 0 < len(raw["session"]) <= 128:
            record["session"] = raw["session"]
        return record

    @staticmethod
    def _shown(device: dict[str, Any]) -> dict[str, Any]:
        """A device as it is shown: never the sign-in it is bound to."""
        return {k: v for k, v in device.items() if k != "session"}

    def devices(self) -> list[dict[str, Any]]:
        return [self._shown(d) for d in self._devices.values()]

    def has(self, device_id: str) -> bool:
        return device_id in self._devices

    def owns(self, device_id: str, session: str | None) -> bool:
        """Whether this sign-in (a refresh token id) is the one the device is bound to. A connection without one owns nothing."""
        kept = self._devices.get(device_id, {}).get("session")
        return isinstance(session, str) and isinstance(kept, str) and hmac.compare_digest(kept.encode(), session.encode())

    def register(self, device_id: str, name: str, kind: str, os_hint: str, seed: Any, *, session: str | None, admin: bool) -> None:
        """Adds or touches a device. A new device is bound to the sign-in that adds it; one that exists is bound again only when an
        administrator registers it (signed in again on it, or listed by a restore with no sign-in). Anyone can read the ids in the
        list, so another user's registration never moves a device to their sign-in."""
        now = dt_util.utcnow().isoformat()
        device = self._devices.get(device_id)
        bind = device is None or admin
        if device is None:
            if len(self._devices) >= MAX_DEVICES:
                raise ValueError("too_many")
            settings = clean_settings(seed)
            settings["on"] = False
            device = {
                "id": device_id,
                "name": _clean_name(name, "Wall screen"),
                "kind": kind,
                "os_hint": os_hint,
                "last_seen": now,
                "settings": settings,
            }
            self._devices[device_id] = device
        device["last_seen"] = now
        if bind and session:
            device["session"] = session
        self._changed()

    def set(self, device_id: str, name: Any, settings: Any) -> dict[str, Any]:
        device = self._devices[device_id]
        if name is not None:
            device["name"] = _clean_name(name, device["name"])
        if settings is not None:
            device["settings"] = clean_settings({**device["settings"], **settings} if isinstance(settings, dict) else device["settings"])
        self._changed()
        return self._shown(device)

    def remove(self, device_id: str) -> None:
        if self._devices.pop(device_id, None) is not None:
            self._changed()

    def restore(self, devices: list[Any]) -> None:
        """Replaces the list with a backup's: a device that exists keeps its sign-in; one that did not is bound to none until an
        administrator's registration from it. A sign-in a backup names is never taken."""
        kept = {}
        for raw in devices:
            if (
                not isinstance(raw, dict)
                or not isinstance(raw.get("id"), str)
                or not _DEVICE_ID.match(raw["id"])
                or len(kept) >= MAX_DEVICES
            ):
                continue
            record = self._clean_record(raw, keep_session=False)
            old = self._devices.get(record["id"])
            if old and "session" in old:
                record["session"] = old["session"]
            kept[record["id"]] = record
        self._devices = kept
        self._changed()

    @callback
    def listen(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.append(listener)

        def remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return remove

    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"devices": list(self._devices.values())}, 1)

    def _changed(self) -> None:
        self._save()
        for listener in list(self._listeners):
            listener()


async def async_setup(hass: HomeAssistant, entry: ConfigEntry) -> WallDevices:
    keeper = WallDevices(hass, Store(hass, STORAGE_VERSION, STORAGE_KEY))
    await keeper.async_load()
    hass.data[WALL_KEY] = keeper

    @callback
    def forget() -> None:
        hass.data.pop(WALL_KEY, None)

    entry.async_on_unload(forget)
    return keeper


def _keeper(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> WallDevices | None:
    keeper = hass.data.get(WALL_KEY)
    if keeper is None:
        connection.send_error(msg["id"], "not_found", "Home Control is not set up")
    return keeper


_ID_SCHEMA = vol.All(str, vol.Match(_DEVICE_ID))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/wall_devices"})
@callback
def wall_devices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if keeper := _keeper(hass, connection, msg):
        connection.send_result(msg["id"], {"devices": keeper.devices()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/wall_register",
        vol.Required("device_id"): _ID_SCHEMA,
        vol.Required("name"): vol.All(str, vol.Length(max=80)),
        vol.Required("kind"): vol.In(KINDS),
        vol.Required("os_hint"): vol.In(OS_HINTS),
        vol.Optional("seed"): dict,
    }
)
@callback
def wall_register(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return
    try:
        keeper.register(
            msg["device_id"],
            msg["name"],
            msg["kind"],
            msg["os_hint"],
            msg.get("seed"),
            session=connection.refresh_token_id,
            admin=connection.user.is_admin,
        )
    except ValueError:
        connection.send_error(msg["id"], "too_many", f"No more than {MAX_DEVICES} wall devices")
        return
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/wall_set",
        vol.Required("device_id"): _ID_SCHEMA,
        vol.Optional("name"): vol.All(str, vol.Length(max=80)),
        vol.Optional("settings"): dict,
    }
)
@callback
def wall_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return
    if not keeper.has(msg["device_id"]):
        connection.send_error(msg["id"], "not_found", "No such wall device")
        return
    if not connection.user.is_admin and not keeper.owns(msg["device_id"], connection.refresh_token_id):
        connection.send_error(
            msg["id"], "unauthorized", "Only the sign-in that registered the device or an administrator can change its settings"
        )
        return
    connection.send_result(msg["id"], {"device": keeper.set(msg["device_id"], msg.get("name"), msg.get("settings"))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/wall_remove", vol.Required("device_id"): _ID_SCHEMA})
@websocket_api.require_admin
@callback
def wall_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if keeper := _keeper(hass, connection, msg):
        keeper.remove(msg["device_id"])
        connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/wall_restore", vol.Required("devices"): vol.All(list, vol.Length(max=200))}
)
@websocket_api.require_admin
@callback
def wall_restore(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if keeper := _keeper(hass, connection, msg):
        keeper.restore(msg["devices"])
        connection.send_result(msg["id"], {"devices": keeper.devices()})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/wall_subscribe"})
@callback
def wall_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return

    @callback
    def send() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], {"devices": keeper.devices()}))

    connection.subscriptions[msg["id"]] = keeper.listen(send)
    connection.send_result(msg["id"])
    send()


def async_register(hass: HomeAssistant) -> None:
    for command in (wall_devices, wall_register, wall_set, wall_remove, wall_restore, wall_subscribe):
        websocket_api.async_register_command(hass, command)
