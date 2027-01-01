# SPDX-License-Identifier: GPL-3.0-or-later
"""A dimmer for a number, made for the Home app, which has no slider for one (``accessories.py``)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.components.light import ATTR_BRIGHTNESS, ColorMode, LightEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import entity_platform
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event

from .accessories import ACCESSORIES_KEY

if TYPE_CHECKING:
    from .accessories import Accessories, Accessory

# What the Home app sends for 1 %, its lowest (0 % is "off"): the number's minimum, which could not be reached otherwise.
LOWEST = 3
FULL = 255
SAY_AGAIN_SECONDS = 10.0


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    await hass.data[ACCESSORIES_KEY].async_attach(entity_platform.async_get_current_platform())


def to_brightness(value: float, low: float, high: float) -> int:
    """The brightness a number is shown as."""
    share = (min(max(value, low), high) - low) / (high - low)
    return max(LOWEST, round(share * FULL))


def to_number(brightness: int, low: float, high: float, step: float) -> float:
    """The number a brightness stands for, on one of the number's own steps."""
    if brightness <= LOWEST:
        return low
    value = low + min(brightness, FULL) / FULL * (high - low)
    if step > 0:
        value = low + round((value - low) / step) * step
    return round(min(max(value, low), high), 6)


class NumberDimmer(LightEntity):
    """Passes its brightness on to a number. Switching it on or off changes nothing: "turn off the lights" must not change a setting, and a number has no
    off. It is on while the number has a value."""

    _attr_should_poll = False
    _attr_has_entity_name = False
    _attr_entity_registry_visible_default = False
    _attr_force_update = True
    _attr_icon = "mdi:tune-variant"
    _attr_color_mode = ColorMode.BRIGHTNESS
    _attr_supported_color_modes = {ColorMode.BRIGHTNESS}

    def __init__(self, keeper: Accessories, item: Accessory) -> None:
        self._item = item
        self._attr_unique_id = keeper.unique_id(item)
        self._unsubscribe: CALLBACK_TYPE | None = None
        self._later: CALLBACK_TYPE | None = None

    @property
    def name(self) -> str:
        return self._item.name

    async def async_added_to_hass(self) -> None:
        self._follow()

    async def async_will_remove_from_hass(self) -> None:
        for undo in (self._unsubscribe, self._later):
            if undo:
                undo()

    def _follow(self) -> None:
        if self._unsubscribe:
            self._unsubscribe()
        self._unsubscribe = async_track_state_change_event(self.hass, [self._item.source], self._number_changed)

    @callback
    def accessory_changed(self, item: Accessory) -> None:
        self._item = item
        if self.hass is not None:
            self._follow()
            self.async_write_ha_state()

    @callback
    def _number_changed(self, _event: Event[Any]) -> None:
        self.async_write_ha_state()

    def _range(self) -> tuple[float, float, float, float] | None:
        """The number's value, minimum, maximum and step; nothing while it has no value."""
        state = self.hass.states.get(self._item.source)
        if state is None:
            return None
        try:
            value = float(state.state)
            low, high = float(state.attributes["min"]), float(state.attributes["max"])
            step = float(state.attributes.get("step") or 0)
        except KeyError, TypeError, ValueError:
            return None
        return (value, low, high, step) if high > low else None

    @property
    def is_on(self) -> bool:
        return self._range() is not None

    @property
    def brightness(self) -> int | None:
        found = self._range()
        return to_brightness(*found[:3]) if found else None

    async def async_turn_on(self, **kwargs: Any) -> None:
        found = self._range()
        if found and ATTR_BRIGHTNESS in kwargs:
            _value, low, high, step = found
            data = {"entity_id": self._item.source, "value": to_number(kwargs[ATTR_BRIGHTNESS], low, high, step)}
            await self.hass.services.async_call(
                self._item.source.partition(".")[0], "set_value", data, blocking=True, context=self._context
            )
            self._say_again()
        else:
            self.async_write_ha_state()

    def _say_again(self) -> None:
        """Tells the Home app once more what the number is, a while after a change: one that took another value must not stay shown as asked for."""
        if self._later:
            self._later()

        @callback
        def write(_now: datetime) -> None:
            self._later = None
            self.async_write_ha_state()

        self._later = async_call_later(self.hass, SAY_AGAIN_SECONDS, write)

    async def async_turn_off(self, **kwargs: Any) -> None:
        self.async_write_ha_state()
