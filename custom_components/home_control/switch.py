# SPDX-License-Identifier: GPL-3.0-or-later
"""The switches made for the Home app: one that starts a scene, and one that turns lights off (``accessories.py``)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_platform
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event

from .accessories import ACCESSORIES_KEY
from .const import DOMAIN
from .following import Following

if TYPE_CHECKING:
    from .accessories import Accessories, Accessory

# How long a switch that lets go stays on, as Home Assistant's own button for a scene does.
LET_GO_SECONDS = 1.0
# After this long the Home app is told again what is so: it shows what it asked for, also when that did not happen.
SAY_AGAIN_SECONDS = 10.0


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    await hass.data[ACCESSORIES_KEY].async_attach(entity_platform.async_get_current_platform())


class AccessorySwitch(SwitchEntity):
    """What both have in common."""

    _attr_should_poll = False
    _attr_has_entity_name = False
    _attr_entity_registry_visible_default = False
    # Saying the same again must reach the Home app, which otherwise keeps showing what it asked for.
    _attr_force_update = True

    def __init__(self, keeper: Accessories, item: Accessory) -> None:
        self._keeper = keeper
        self._item = item
        self._attr_unique_id = keeper.unique_id(item)
        self._later: CALLBACK_TYPE | None = None

    @property
    def name(self) -> str:
        return self._item.name

    @callback
    def accessory_changed(self, item: Accessory) -> None:
        self._item = item
        if self.hass is not None:
            self._follow()
            self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        self._follow()

    async def async_will_remove_from_hass(self) -> None:
        self._cancel()

    def _follow(self) -> None:
        raise NotImplementedError

    def _cancel(self) -> None:
        if self._later:
            self._later()
            self._later = None

    def _write_in(self, seconds: float) -> None:
        self._cancel()

        @callback
        def write(_now: datetime) -> None:
            self._later = None
            self._pressed = False
            self.async_write_ha_state()

        self._later = async_call_later(self.hass, seconds, write)

    _pressed = False


class SceneSwitch(AccessorySwitch):
    """Starts a scene. It lets go after a second, or stays on while the scene plays."""

    _attr_icon = "mdi:palette"
    _following: Following | None = None
    _stop: CALLBACK_TYPE | None = None

    def _follow(self) -> None:
        if self._following and self._following.scene == self._item.source:
            return
        self._unfollow()
        self._following = Following(self.hass, self._keeper.entry.runtime_data, self._item.source, self._playing_changed)
        self._stop = self._following.start()

    def _unfollow(self) -> None:
        if self._stop:
            self._stop()
            self._stop = None

    async def async_will_remove_from_hass(self) -> None:
        self._unfollow()
        await super().async_will_remove_from_hass()

    @callback
    def _playing_changed(self) -> None:
        self.async_write_ha_state()

    @property
    def available(self) -> bool:
        return self._following is not None and self._following.there

    @property
    def is_on(self) -> bool:
        return self._following is not None and self._following.active if self._item.keep_on else self._pressed

    async def async_turn_on(self, **kwargs: Any) -> None:
        if not self._item.keep_on:
            self._pressed = True
            self.async_write_ha_state()
        self._write_in(SAY_AGAIN_SECONDS if self._item.keep_on else LET_GO_SECONDS)
        await self.hass.services.async_call("scene", "turn_on", {"entity_id": self._item.source}, blocking=True, context=self._context)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Switching off a scene that plays turns its lights off; one that does not play has nothing to turn off."""
        if self._item.keep_on and self._following and self._following.active and (lights := self._following.stop_scene()):
            self._write_in(SAY_AGAIN_SECONDS)
            await self.hass.services.async_call("light", "turn_off", {"entity_id": lights}, blocking=True, context=self._context)
        else:
            self._pressed = False
            self._write_in(0)


class AllOffSwitch(AccessorySwitch):
    """Turns a light, or the lights of an area, off. It is on while they all are; switching it off does nothing."""

    _attr_icon = "mdi:lightbulb-group-off"

    def __init__(self, keeper: Accessories, item: Accessory) -> None:
        super().__init__(keeper, item)
        self._lights: list[str] = []
        self._unsubscribe: CALLBACK_TYPE | None = None

    def _follow(self) -> None:
        lights = self._find()
        if lights == self._lights and self._unsubscribe:
            return
        self._unwatch()
        self._lights = lights
        self._unsubscribe = async_track_state_change_event(self.hass, lights, self._light_changed)
        self._said = self.is_on

    def _unwatch(self) -> None:
        if self._unsubscribe:
            self._unsubscribe()
            self._unsubscribe = None

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        for event in (er.EVENT_ENTITY_REGISTRY_UPDATED, dr.EVENT_DEVICE_REGISTRY_UPDATED):
            self.async_on_remove(self.hass.bus.async_listen(event, self._registry_changed))

    async def async_will_remove_from_hass(self) -> None:
        self._unwatch()
        await super().async_will_remove_from_hass()

    def _find(self) -> list[str]:
        """The light, or the lights of the area that are neither hidden nor an accessory made here."""
        if self._item.source:
            return [self._item.source]
        registry, devices = er.async_get(self.hass), dr.async_get(self.hass)
        found = []
        for entry in registry.entities.values():
            if entry.domain != "light" or entry.platform == DOMAIN or entry.hidden_by or entry.disabled_by:
                continue
            device = devices.async_get(entry.device_id) if entry.device_id else None
            if (entry.area_id or (device.area_id if device else None)) == self._item.area:
                found.append(entry.entity_id)
        return sorted(found)

    @callback
    def _registry_changed(self, _event: Event[Any]) -> None:
        before = self._lights
        self._follow()
        if self._lights != before:
            self.async_write_ha_state()

    @callback
    def _light_changed(self, _event: Event[Any]) -> None:
        now = (self.available, self.is_on)
        if now != self._said:
            self._said = now
            self.async_write_ha_state()

    _said: Any = None

    def _states(self) -> list[str]:
        states = [self.hass.states.get(i) for i in self._lights]
        return [s.state for s in states if s and s.state in (STATE_ON, STATE_OFF)]

    @property
    def available(self) -> bool:
        return bool(self._states())

    @property
    def is_on(self) -> bool:
        return all(state == STATE_OFF for state in self._states())

    async def async_turn_on(self, **kwargs: Any) -> None:
        self._write_in(SAY_AGAIN_SECONDS)
        await self.hass.services.async_call("light", "turn_off", {"entity_id": self._lights}, blocking=True, context=self._context)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self._write_in(0)
