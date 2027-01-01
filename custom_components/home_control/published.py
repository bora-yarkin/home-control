# SPDX-License-Identifier: GPL-3.0-or-later
"""Every scene of Home Control as a Home Assistant ``scene`` entity (decision D-81): live scenes, auto scenes and scenes of device steps.

The entities follow the scenes: one for each, with its name, in the Home Assistant area of the room it was made for, and gone when the scene is
deleted (and with it its place on the HomeKit Bridge's list). A live scene is kept by Home Control (``live/library.py``); the others are in the
dashboard's data, which Home Assistant keeps, and are run by ``scenes/``.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Mapping
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.components.frontend.storage import async_system_store
from homeassistant.components.scene import Scene
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import EntityPlatform
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from .const import DOMAIN, SIGNAL_LIBRARY_CHANGED
from .homekit import HomeKitError, bridges, is_exposed, set_exposed
from .live.setup import LiveRuntime
from .scenes.dashboard import KEY, Dashboard
from .scenes.effects import Effects
from .scenes.home import individuals
from .scenes.steps import LIVE, Action, auto_scene, stepped_scene

_LOGGER = logging.getLogger(__name__)

AUTO, STEPS = "auto", "steps"
# Until 0.57 only live scenes had an entity, and only those chosen in this file.
_OLD_STORE = f"{DOMAIN}.published"
# The scenes whose steps led to what runs now. Tasks inherit it, so a scene that comes back to itself, through other scenes and scripts too, is seen.
_RUNNING: ContextVar[tuple[str, ...]] = ContextVar(f"{DOMAIN}_running_scenes", default=())


@dataclass(frozen=True, slots=True)
class Wanted:
    """A scene that has an entity."""

    kind: str
    scene_id: str
    name: str
    room: str

    @property
    def unique(self) -> str:
        """The end of its unique id. That of a live scene is from when only live scenes had one."""
        return f"scene_{self.scene_id}" if self.kind == LIVE else f"dashboard_{self.scene_id}"


class HassHome:
    """``scenes.home.Home`` over Home Assistant."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass

    def state(self, entity_id: str) -> str:
        state = self._hass.states.get(entity_id)
        return state.state if state else "unavailable"

    def attributes(self, entity_id: str) -> Mapping[str, Any]:
        state = self._hass.states.get(entity_id)
        return state.attributes if state else {}

    def platform(self, entity_id: str) -> str:
        entry = er.async_get(self._hass).async_get(entity_id)
        return entry.platform if entry else ""

    def models(self, entity_id: str) -> list[str]:
        entry = er.async_get(self._hass).async_get(entity_id)
        device = dr.async_get(self._hass).async_get(entry.device_id) if entry and entry.device_id else None
        return [m for m in (device.model, device.model_id) if m] if device else []


class SceneEntity(Scene):
    """The entity of one scene."""

    _attr_should_poll = False
    # No device and no entity-name prefix: the name is the scene's own, as it is said to Siri and shown in the Home app ("Evening", not
    # "Home Control Evening").
    _attr_has_entity_name = False

    def __init__(self, published: Published, wanted: Wanted) -> None:
        self._published = published
        self.wanted = wanted
        self._attr_unique_id = f"{published.entry_id}_{wanted.unique}"
        self._attr_icon = "mdi:palette" if wanted.kind != STEPS else "mdi:lightbulb-group"
        self.entity_id = f"scene.{published.object_id(wanted)}"

    @property
    def name(self) -> str:
        return self.wanted.name

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """``home_control`` is the kind of the scene: the dashboard leaves these entities out of its lists, where the scenes themselves are."""
        return {"scene_id": self.wanted.scene_id, "home_control": self.wanted.kind, **({"live": True} if self.wanted.kind == LIVE else {})}

    async def async_activate(self, **kwargs: Any) -> None:
        await self._published.async_run(self.wanted, self._context)


class Published:
    """The entities of the scenes, and what running one does."""

    def __init__(self, hass: HomeAssistant, live: LiveRuntime, entry: ConfigEntry) -> None:
        self.hass = hass
        self.live = live
        self.entry = entry
        self.entry_id = entry.entry_id
        self.dashboard: Dashboard | None = None
        self._platform: EntityPlatform | None = None
        self._entities: dict[str, SceneEntity] = {}
        self._changing = asyncio.Lock()
        # The lights each scene of steps or colours was last played on.
        self._played: dict[str, list[str]] = {}

    async def async_attach(self, platform: EntityPlatform) -> None:
        """The scene platform is ready: every scene gets its entity."""
        self._platform = platform
        await self.async_changed()

    def object_id(self, wanted: Wanted) -> str:
        """The room comes first, as scenes of two rooms often have one name: by the id of its area, which other entities' ids are made of too."""
        room = self._area(wanted) or (self.dashboard.room_name(wanted.room) if self.dashboard else "")
        return slugify(f"{room} {wanted.name}") or "home_control"

    def _area(self, wanted: Wanted) -> str | None:
        area = self.dashboard.area(wanted.room) if self.dashboard else None
        return area if area and ar.async_get(self.hass).async_get_area(area) else None

    def _wanted(self) -> dict[str, Wanted]:
        rooms = self.dashboard.live_rooms if self.dashboard else {}
        out = [
            Wanted(LIVE, i, scene["name"], rooms.get(i) or str((scene.get("ui") or {}).get("room") or ""))
            for i, scene in self.live.library.scenes.items()
        ]
        if self.dashboard:
            out += [Wanted(AUTO if s.auto else STEPS, s.id, s.name, s.room) for s in self.dashboard.scenes.values()]
        return {w.unique: w for w in out}

    async def async_changed(self) -> None:
        """Brings the entities in line with the scenes: one for each, a new name or area shown, the rest removed."""
        if self._platform is None:
            return
        async with self._changing:
            wanted = self._wanted()
            self._drop_the_rest(wanted)
            new = []
            for key, scene in wanted.items():
                if entity := self._entities.get(key):
                    self._follow(entity, scene)
                else:
                    self._entities[key] = entity = SceneEntity(self, scene)
                    new.append(entity)
            if not new:
                return
            registry = er.async_get(self.hass)
            first_time = [e for e in new if not registry.async_get_entity_id("scene", DOMAIN, e.unique_id or "")]
            await self._platform.async_add_entities(new)
            for entity in first_time:
                if area := self._area(entity.wanted):
                    registry.async_update_entity(entity.entity_id, area_id=area)

    def _follow(self, entity: SceneEntity, scene: Wanted) -> None:
        before, now = self._area(entity.wanted), self._area(scene)
        moved = entity.wanted.room != scene.room and before != now
        entity.wanted = scene
        if entity.hass is None:  # disabled in Home Assistant
            return
        entity.async_write_ha_state()
        registry = er.async_get(self.hass)
        entry = registry.async_get(entity.entity_id)
        # An area someone chose for the entity in Home Assistant is left alone.
        if moved and entry and entry.area_id == before:
            registry.async_update_entity(entity.entity_id, area_id=now)

    def _drop_the_rest(self, wanted: Mapping[str, Wanted]) -> None:
        """Removes the entities of scenes that are gone, off the HomeKit Bridge's list first (a list must not keep an entity that is gone).
        While the dashboard's data cannot be read nothing is known of its scenes, and their entities stay."""
        registry = er.async_get(self.hass)
        for entry in er.async_entries_for_config_entry(registry, self.entry_id):
            key = entry.unique_id.removeprefix(f"{self.entry_id}_")
            if entry.domain != "scene" or key in wanted or (self.dashboard is None and key.startswith("dashboard_")):
                continue
            for bridge in bridges(self.hass):
                try:
                    if is_exposed(bridge, entry.entity_id):
                        set_exposed(self.hass, bridge.entry_id, entry.entity_id, False)
                except HomeKitError as err:
                    _LOGGER.warning("%s could not be taken off the HomeKit Bridge list: %s", entry.entity_id, err)
            registry.async_remove(entry.entity_id)
            self._entities.pop(key, None)

    def live_entity_ids(self) -> dict[str, str]:
        return {e.wanted.scene_id: e.entity_id for e in self._entities.values() if e.wanted.kind == LIVE and e.hass is not None}

    def lights_played(self, entity_id: str) -> list[str]:
        """The lights a scene of the dashboard was last played on, by its entity; none for a scene that is not the dashboard's or was not played yet."""
        return next((list(self._played.get(key, ())) for key, e in self._entities.items() if e.entity_id == entity_id), [])

    async def async_run(self, wanted: Wanted, context: Context | None) -> None:
        """Plays a scene on the lights of its room."""
        led_here = _RUNNING.get()
        if wanted.unique in led_here:
            _LOGGER.warning("The scene %s runs itself through its steps; it was not run again", wanted.name)
            return
        token = _RUNNING.set((*led_here, wanted.unique))
        try:
            await self._play(wanted, context or Context())
        finally:
            _RUNNING.reset(token)

    async def _play(self, wanted: Wanted, context: Context) -> None:
        if wanted.kind == LIVE:
            await self.hass.services.async_call(DOMAIN, "scene_start", {"scene_id": wanted.scene_id}, blocking=True, context=context)
            return
        dashboard = self.dashboard
        scene = dashboard.scenes.get(wanted.scene_id) if dashboard else None
        if dashboard is None or scene is None:
            raise HomeAssistantError(f"The scene {wanted.name} is not in the dashboard any more")
        home = HassHome(self.hass)
        effects = Effects(home, self.live.effects.sources())
        place = dashboard.lights(home, scene.room)
        if scene.auto:
            actions, lights = auto_scene(scene, dashboard, home, effects, place)
            if not lights:
                raise HomeAssistantError(f"The room of the scene {wanted.name} has no light that is available")
        else:
            actions, lights = stepped_scene(scene, dashboard, home)
            follow = effects.follow(dashboard.chosen_effect(scene.id), scene.name, lights, place)
            actions += [Action(0, "light", "turn_on", {"entity_id": ids, "effect": name}) for name, ids in follow]
        self._leave_live_scenes(home, lights)
        self._played[wanted.unique] = individuals(home, lights)
        now = [a for a in actions if a.at <= 0]
        later = sorted((a for a in actions if a.at > 0), key=lambda a: a.at)
        for action in now:
            await self._call(wanted, action, context)
        if later:
            self.entry.async_create_background_task(self.hass, self._later(wanted, later, context), f"{DOMAIN} scene {wanted.scene_id}")

    def _leave_live_scenes(self, home: HassHome, lights: list[str]) -> None:
        """Ends the live scenes that play on any of these lights."""
        mine = set(individuals(home, lights))
        for scene_id, session in self.live.engine.snapshot().items():
            if mine & set(session.get("lights") or ()):
                self.live.engine.stop(scene_id)

    async def _later(self, wanted: Wanted, actions: list[Action], context: Context) -> None:
        done = 0.0
        for action in actions:
            await asyncio.sleep(action.at - done)
            done = action.at
            await self._call(wanted, action, context)

    async def _call(self, wanted: Wanted, action: Action, context: Context) -> None:
        """One action; what goes wrong with it is logged and does not keep the others from running."""
        domain, service, data = (
            (DOMAIN, "scene_start", action.data) if action.domain == LIVE else (action.domain, action.service, action.data)
        )
        try:
            await self.hass.services.async_call(domain, service, dict(data), blocking=False, context=context)
        except (HomeAssistantError, vol.Invalid) as err:
            _LOGGER.warning("A step of the scene %s (%s.%s) did not run: %s", wanted.name, domain, service, err)


PUBLISHED_KEY = f"{DOMAIN}_published"


def _published(hass: HomeAssistant) -> Published | None:
    return hass.data.get(PUBLISHED_KEY)


async def async_setup(hass: HomeAssistant, entry: ConfigEntry) -> Published:
    """The entities of this entry's scenes, following the saved live scenes and the dashboard from now on."""
    keeper = Published(hass, entry.runtime_data, entry)
    await Store(hass, 1, _OLD_STORE).async_remove()
    store = await async_system_store(hass)
    keeper.dashboard = Dashboard.read(store.data.get(KEY))
    hass.data[PUBLISHED_KEY] = keeper

    @callback
    def changed() -> None:
        hass.async_create_task(keeper.async_changed(), f"{DOMAIN} scene entities")

    @callback
    def dashboard_changed() -> None:
        keeper.dashboard = Dashboard.read(store.data.get(KEY)) or keeper.dashboard
        changed()

    @callback
    def forget() -> None:
        hass.data.pop(PUBLISHED_KEY, None)

    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_LIBRARY_CHANGED, changed))
    entry.async_on_unload(store.async_subscribe(KEY, dashboard_changed))
    entry.async_on_unload(forget)
    return keeper


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/published"})
@websocket_api.require_admin
@websocket_api.async_response
async def published(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The entity of each live scene, by the scene's id. The other scenes' entities name theirs in their attributes."""
    keeper = _published(hass)
    if keeper is None:
        connection.send_error(msg["id"], "not_found", "Home Control is not set up")
        return
    await keeper.async_changed()
    connection.send_result(msg["id"], {"scenes": keeper.live_entity_ids()})


def async_register(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, published)
