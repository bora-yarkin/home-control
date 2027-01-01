# SPDX-License-Identifier: GPL-3.0-or-later
"""What Home Control makes for the Home app, because Home Assistant has no entity HomeKit can show for it (decision D-82).

Three kinds, each made from something any integration can have:

* ``scene``: a switch that starts a scene. Home Assistant shows a scene to HomeKit as a button that lets go after a second. This one does the same, or,
  with ``keep_on``, stays on while the scene is the one that plays (``following.py`` says how that is known).
* ``off``: a switch that turns off a light (a group or a room's light too, with one command) or every light of an area, and is on while they are all off.
* ``number``: a light that is only a dimmer, for a ``number`` or ``input_number``. Its lowest step is the number's minimum, full is its maximum.

They are entities of Home Control, hidden in Home Assistant so that room-wide actions there leave them alone, and are kept in a file of Home Control's.
"""

from __future__ import annotations

import logging
import secrets
from dataclasses import asdict, dataclass, replace
from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from .const import DOMAIN
from .homekit import HomeKitError, bridges, is_exposed, set_exposed

if TYPE_CHECKING:
    from homeassistant.helpers.entity import Entity
    from homeassistant.helpers.entity_platform import EntityPlatform

_LOGGER = logging.getLogger(__name__)

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.homekit_accessories"
ACCESSORIES_KEY = f"{DOMAIN}_homekit_accessories"

SCENE, OFF, NUMBER = "scene", "off", "number"
# The domains each kind is made from. ``off`` can have an area instead.
SOURCES = {SCENE: ("scene",), OFF: ("light",), NUMBER: ("number", "input_number")}
PLATFORM_OF = {SCENE: "switch", OFF: "switch", NUMBER: "light"}
MAX_NAME = 64
# HomeKit takes 150 accessories on a bridge.
MAX_ACCESSORIES = 150


@dataclass(frozen=True, slots=True)
class Accessory:
    """One thing made for the Home app."""

    id: str
    kind: str
    name: str
    source: str = ""
    area: str = ""
    keep_on: bool = False


def clean(raw: Any) -> Accessory:
    """An accessory as it is kept, or ValueError saying what is wrong with it."""
    if not isinstance(raw, dict) or raw.get("kind") not in SOURCES:
        raise ValueError("an accessory is a scene, an off switch or a number")
    kind, source, area = raw["kind"], raw.get("source") or "", raw.get("area") or ""
    ident, name = raw.get("id"), raw.get("name")
    if not isinstance(ident, str) or not ident.isalnum() or len(ident) > 32:
        raise ValueError("an accessory's id is 1 to 32 letters and digits")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > MAX_NAME:
        raise ValueError(f"an accessory has a name of 1 to {MAX_NAME} letters")
    if not isinstance(source, str) or not isinstance(area, str) or bool(source) == bool(area) or (area and kind != OFF):
        raise ValueError("an accessory is made from one entity, or an off switch from one area")
    if source and source.partition(".")[0] not in SOURCES[kind]:
        raise ValueError(f"{source} is not something this kind of accessory is made from")
    return Accessory(ident, kind, name.strip(), source, area, kind == SCENE and raw.get("keep_on") is True)


class Accessories:
    """The accessories that were made, and their entities."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.items: dict[str, Accessory] = {}
        self._platforms: dict[str, EntityPlatform] = {}
        self._entities: dict[str, Entity] = {}
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)

    async def async_load(self) -> None:
        """Reads the file; what is not a valid accessory is left out (the file can be edited by hand)."""
        stored = await self._store.async_load()
        raw = stored.get("items", []) if isinstance(stored, dict) else []
        for one in raw if isinstance(raw, list) else []:
            try:
                item = clean(one)
            except ValueError as err:
                _LOGGER.warning("An accessory for the Home app was left out: %s", err)
            else:
                self.items[item.id] = item

    async def _async_save(self) -> None:
        await self._store.async_save({"items": [asdict(item) for item in self.items.values()]})

    def unique_id(self, item: Accessory) -> str:
        return f"{self.entry.entry_id}_homekit_{item.id}"

    def entity_id(self, item: Accessory) -> str | None:
        return er.async_get(self.hass).async_get_entity_id(PLATFORM_OF[item.kind], DOMAIN, self.unique_id(item))

    async def async_attach(self, platform: EntityPlatform) -> None:
        """A platform is ready: the accessories it has get their entities."""
        self._platforms[platform.domain] = platform
        await self._async_add([item for item in self.items.values() if PLATFORM_OF[item.kind] == platform.domain])

    def area_of(self, item: Accessory) -> str | None:
        """The area an accessory belongs in: its own, or that of the entity it is made from."""
        if item.area:
            return item.area if ar.async_get(self.hass).async_get_area(item.area) else None
        entry = er.async_get(self.hass).async_get(item.source)
        if entry is None:
            return None
        device = dr.async_get(self.hass).async_get(entry.device_id) if entry.device_id else None
        return entry.area_id or (device.area_id if device else None)

    async def _async_add(self, items: list[Accessory]) -> None:
        from .light import NumberDimmer
        from .switch import AllOffSwitch, SceneSwitch

        classes = {SCENE: SceneSwitch, OFF: AllOffSwitch, NUMBER: NumberDimmer}
        registry = er.async_get(self.hass)
        for item in items:
            platform = self._platforms.get(PLATFORM_OF[item.kind])
            if platform is None:
                continue
            first_time, area = self.entity_id(item) is None, self.area_of(item)
            entity = classes[item.kind](self, item)
            entity.entity_id = f"{PLATFORM_OF[item.kind]}.{slugify(f'{area or ""} {item.name}') or 'homekit'}"
            self._entities[item.id] = entity
            await platform.async_add_entities([entity])
            if first_time and area and (entity_id := self.entity_id(item)):
                registry.async_update_entity(entity_id, area_id=area)

    def _check_source(self, item: Accessory) -> None:
        if item.area:
            if ar.async_get(self.hass).async_get_area(item.area) is None:
                raise ValueError("that area does not exist")
            return
        entry = er.async_get(self.hass).async_get(item.source)
        if entry is not None and entry.platform == DOMAIN and entry.unique_id.startswith(f"{self.entry.entry_id}_homekit_"):
            raise ValueError("an accessory cannot be made from another accessory")
        if entry is None and self.hass.states.get(item.source) is None:
            raise ValueError(f"{item.source} does not exist")

    async def async_make(self, raw: dict[str, Any], bridge_id: str | None = None) -> Accessory:
        """Makes an accessory and puts it on the HomeKit Bridge. What is there already for the same thing is given back as it is. A scene that was on
        the bridge as itself leaves it, so the Home app does not have it twice."""
        item = clean({**raw, "id": secrets.token_hex(6)})
        self._check_source(item)
        for other in self.items.values():
            if (other.kind, other.source, other.area) == (item.kind, item.source, item.area):
                return other
        if len(self.items) >= MAX_ACCESSORIES:
            raise ValueError(f"there can be {MAX_ACCESSORIES} accessories")
        if not bridges(self.hass):
            raise HomeKitError("There is no HomeKit Bridge to change.")
        self.items[item.id] = item
        await self._async_add([item])
        try:
            entity_id = self.entity_id(item)
            if entity_id is None:
                raise HomeKitError("The accessory could not be made: Home Assistant did not add its entity.")
            set_exposed(self.hass, bridge_id, entity_id, True)
        except HomeKitError:
            self._forget(item)
            raise
        await self._async_save()
        if item.kind == SCENE:
            self._take_off(item.source)
        return item

    async def async_change(self, ident: str, *, name: str | None = None, keep_on: bool | None = None) -> Accessory:
        """Another name, or staying on or not. What it is made from stays: that would be another accessory."""
        item = self.items[ident]
        changed = replace(item, name=item.name if name is None else name, keep_on=item.keep_on if keep_on is None else keep_on)
        self.items[ident] = item = clean(asdict(changed))
        if entity := self._entities.get(ident):
            entity.accessory_changed(item)  # type: ignore[attr-defined]
        await self._async_save()
        return item

    async def async_delete(self, ident: str) -> None:
        self._forget(self.items[ident])
        await self._async_save()

    def _take_off(self, entity_id: str) -> None:
        for bridge in bridges(self.hass):
            try:
                if is_exposed(bridge, entity_id):
                    set_exposed(self.hass, bridge.entry_id, entity_id, False)
            except HomeKitError as err:
                _LOGGER.warning("%s could not be taken off the HomeKit Bridge list: %s", entity_id, err)

    def _forget(self, item: Accessory) -> None:
        """Takes an accessory off the bridge's list and removes its entity (a list must not keep an entity that is gone)."""
        self.items.pop(item.id, None)
        self._entities.pop(item.id, None)
        if entity_id := self.entity_id(item):
            self._take_off(entity_id)
            er.async_get(self.hass).async_remove(entity_id)

    @callback
    def registry_updated(self, event: Event[er.EventEntityRegistryUpdatedData]) -> None:
        """An entity got another id: the accessories made from it follow."""
        old = event.data.get("old_entity_id")
        if event.data["action"] != "update" or not old:
            return
        moved = [item for item in self.items.values() if item.source == old]
        for item in moved:
            self.items[item.id] = now = replace(item, source=event.data["entity_id"])
            if entity := self._entities.get(item.id):
                entity.accessory_changed(now)  # type: ignore[attr-defined]
        if moved:
            self.hass.async_create_task(self._async_save(), f"{DOMAIN} HomeKit accessories")

    def describe(self) -> list[dict[str, Any]]:
        return [
            {
                **asdict(item),
                "entity_id": self.entity_id(item),
                "room": self.area_of(item) or "",
                "found": bool(item.area and ar.async_get(self.hass).async_get_area(item.area))
                or (bool(item.source) and self.hass.states.get(item.source) is not None),
            }
            for item in self.items.values()
        ]


async def async_setup(hass: HomeAssistant, entry: ConfigEntry) -> Accessories:
    keeper = Accessories(hass, entry)
    await keeper.async_load()
    hass.data[ACCESSORIES_KEY] = keeper
    entry.async_on_unload(hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, keeper.registry_updated))

    @callback
    def forget() -> None:
        hass.data.pop(ACCESSORIES_KEY, None)

    entry.async_on_unload(forget)
    return keeper


def _keeper(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> Accessories | None:
    keeper: Accessories | None = hass.data.get(ACCESSORIES_KEY)
    if keeper is None:
        connection.send_error(msg["id"], "not_found", "Home Control is not set up")
    elif "accessory_id" in msg and msg["accessory_id"] not in keeper.items:
        connection.send_error(msg["id"], "not_found", "That accessory is not there any more")
        return None
    return keeper


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/homekit_accessories"})
@websocket_api.require_admin
@callback
def accessories(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if keeper := _keeper(hass, connection, msg):
        connection.send_result(msg["id"], {"items": keeper.describe()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/homekit_accessory_make",
        vol.Required("kind"): vol.In(tuple(SOURCES)),
        vol.Required("name"): str,
        vol.Exclusive("source", "from"): str,
        vol.Exclusive("area", "from"): str,
        vol.Optional("keep_on", default=False): bool,
        vol.Optional("entry_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def accessory_make(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return
    raw = {key: msg[key] for key in ("kind", "name", "source", "area", "keep_on") if key in msg}
    try:
        item = await keeper.async_make(raw, msg.get("entry_id"))
    except HomeKitError as err:
        connection.send_error(msg["id"], "not_supported", str(err))
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
    else:
        connection.send_result(msg["id"], {"id": item.id, "items": keeper.describe()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/homekit_accessory_change",
        vol.Required("accessory_id"): str,
        vol.Optional("name"): str,
        vol.Optional("keep_on"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def accessory_change(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return
    try:
        await keeper.async_change(msg["accessory_id"], name=msg.get("name"), keep_on=msg.get("keep_on"))
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
        return
    connection.send_result(msg["id"], {"items": keeper.describe()})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/homekit_accessory_delete", vol.Required("accessory_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
async def accessory_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not (keeper := _keeper(hass, connection, msg)):
        return
    await keeper.async_delete(msg["accessory_id"])
    connection.send_result(msg["id"], {"items": keeper.describe()})


def async_register(hass: HomeAssistant) -> None:
    for command in (accessories, accessory_make, accessory_change, accessory_delete):
        websocket_api.async_register_command(hass, command)
