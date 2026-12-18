# SPDX-License-Identifier: GPL-3.0-or-later
"""The "plus" integrations that expand what Home Control does for the lights of one brand (decision D-13).

A plus integration (Hue Plus, a future Govee Plus) declares itself with a file ``home_control.json`` in its own folder and provides
the services the declaration names. Nothing is imported from it, so load order does not matter and one that is not installed simply
is not there. Home Control plays every light through ``light.turn_on``; a declared provider adds, for the lights it owns, the
commands per second their bridge takes and a service that plays one of the light's own effects with a colour.

``home_control.json`` (schema 1)::

    {"schema": 1, "name": "Hue Plus",
     "lights": {"hue_plus": {"group": "hue:plus", "rate": 8.0, "effects": true}, "hue": {"rate": 8.0}},
     "effects": ["candle", "underwater"],
     "play_effect": "play_effect",
     "set_effect": "set_effect",
     "set_effect_colors": 5,
     "menu": {"url": "/hue_plus_static/menu.js"},
     "replaces": ["hue"],
     "separate_zones": {"service": "set_style", "field": "light", "data": {"style": "segmented"}},
     "catalogue": {"groups": [...], "effects": [...]}}

``lights`` maps an entity registry platform to what is known of its lights: ``rate`` (commands per second to share), ``group`` (lights of
one group share a rate; the default is the platform and its config entry), ``effects`` (true when the plus integration can play a
light's own effect on the lights of this platform) and ``parent`` (a regular expression: what to cut from the unique id of a light that is
a part of another, like a gradient light's zone, to get the unique id of the light it belongs to; saved with an area so that the part
can be played as the whole light when the plus integration is gone). ``effects`` at the top lists the ids of the effects that can be played with a colour;
``play_effect`` names the service of the plus integration that plays one (entity_id, effect, xy, brightness, speed). ``set_effect`` names its service that starts an
effect with a colour (hs_color or kelvin) and a speed on some lights (lights, effect, hs_color, kelvin, speed), which the effects page calls. ``set_effect_colors`` (2 to 5) says
that service also takes several colours for an effect's own (``rgb_colors``: a list of [r, g, b], at most that many, the first for the first colour of the effect's
catalogue palette and so on), so the effects page offers a marker for each colour. ``menu`` is the script the dashboard loads for administrators (the integration's own pages in Settings, in the dashboard's plugin API
``window.HomeControl``); its url must be a ``.js`` file under ``/<domain>_static/``, which the integration serves itself. ``separate_zones`` says how to make every zone of a strip (a light made of zones) a light of its own, when the light has a style in which the bridge blends
some of them: the service of the plus integration to call, the field that takes the entity id of one of the strip's zones, and the rest of its data. A scene
that plays on the zones of a strip plays all of them, in order, as separate lights next to each other, and calls it first when some of them are unavailable. ``replaces`` lists the integrations whose entities this one makes its own entity for (the same unique id), so the dashboard shows
only this one's: an entity of a replaced integration is left out when an enabled entity of this integration stands in for it. ``catalogue`` is what the
dashboard shows of the effects (their groups, labels, pictures, defaults and colour variants) in the syntax of ``docs/effects-file.md``; a
catalogue with a problem is ignored and logged, and the provider's lights and rates still count.
"""

from __future__ import annotations

import json
import logging
import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import voluptuous as vol
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.loader import async_get_custom_components

from ..const import DOMAIN
from ..effects.catalogue import Effect, Group, parse_effects
from .builtin_pages import BUILT_IN_DECLARATIONS, BUILT_IN_MENUS

_LOGGER = logging.getLogger(__name__)

DECLARATION = "home_control.json"
SCHEMA_VERSION = 1


def _regex(value: str) -> str:
    try:
        re.compile(value)
    except re.error as err:
        raise vol.Invalid(f"not a regular expression: {err}") from err
    return value


_ID = vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,31}$"))
_LIGHTS = vol.Schema(
    {
        vol.Required(cv.string): vol.Schema(
            {
                vol.Optional("group"): vol.All(cv.string, vol.Length(min=1, max=48)),
                vol.Optional("rate"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100)),
                vol.Optional("effects", default=False): cv.boolean,
                vol.Optional("parent"): vol.All(cv.string, vol.Length(max=64), _regex),
            }
        )
    }
)
_DECLARATION = vol.Schema(
    {
        vol.Required("schema"): SCHEMA_VERSION,
        vol.Required("name"): vol.All(cv.string, vol.Length(min=1, max=64)),
        vol.Required("lights"): _LIGHTS,
        vol.Optional("effects", default=list): [_ID],
        vol.Optional("play_effect"): vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,63}$")),
        vol.Optional("set_effect"): vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,63}$")),
        vol.Optional("set_effect_colors"): vol.All(int, vol.Range(min=2, max=5)),
        vol.Optional("menu"): vol.Schema(
            {vol.Required("url"): vol.All(cv.string, vol.Match(r"^/[a-z0-9_]+_static/[A-Za-z0-9_./-]{1,120}\.js$"))}
        ),
        vol.Optional("separate_zones"): vol.Schema(
            {
                vol.Required("service"): vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,63}$")),
                vol.Optional("field", default="light"): vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,31}$")),
                vol.Optional("data", default=dict): vol.All(
                    {vol.All(cv.string, vol.Match(r"^[a-z][a-z0-9_]{0,31}$")): vol.Any(str, int, float, bool)}, vol.Length(max=8)
                ),
            }
        ),
        vol.Optional("replaces", default=list): vol.All([vol.All(cv.string, vol.Match(r"^[a-z0-9_]{1,64}$"))], vol.Length(max=8)),
        vol.Optional("catalogue"): dict,
    }
)


@dataclass(frozen=True)
class LightClass:
    """What a provider knows of the lights of one platform."""

    group: str | None
    rate: float | None
    effects: bool  # its lights can play their own effects through the provider
    parent: str | None = None  # cut from a part's unique id to get its light's


@dataclass(frozen=True)
class SeparateZones:
    """How a plus integration makes every zone of a strip a light of its own."""

    service: str
    light_field: str = "light"  # the field of the service that takes the entity id of one of the strip's zones
    data: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Provider:
    domain: str
    name: str
    lights: dict[str, LightClass]
    effects: frozenset[str]
    play_effect: str | None
    set_effect: str | None = None
    set_effect_colors: int = 0  # how many colours set_effect takes for an effect's own (rgb_colors); 0: one colour only
    menu_url: str | None = None
    replaces: tuple[str, ...] = ()
    separate_zones: SeparateZones | None = None
    groups: tuple[Group, ...] = ()
    catalogue: tuple[Effect, ...] = ()
    catalogue_problems: tuple[str, ...] = ()

    def plays_effects(self) -> bool:
        return bool(self.effects) and self.play_effect is not None


def parse(domain: str, raw: Any) -> Provider:
    """A provider from the content of its declaration; raises ``vol.Invalid`` when the declaration is wrong."""
    data = _DECLARATION(raw)
    menu_url = data.get("menu", {}).get("url")
    if menu_url is not None and not menu_url.startswith(f"/{domain}_static/"):
        raise vol.Invalid(f"menu url must be under /{domain}_static/, the folder the integration serves itself")
    if menu_url is not None and ".." in menu_url:
        raise vol.Invalid("menu url must not contain ..")
    groups: tuple[Group, ...] = ()
    shown: tuple[Effect, ...] = ()
    problems: tuple[str, ...] = ()
    if "catalogue" in data:
        groups, shown, problems = parse_effects(data["catalogue"], allow_art=True)
        if problems:
            groups, shown = (), ()
    return Provider(
        domain=domain,
        name=data["name"],
        lights={
            platform: LightClass(item.get("group"), item.get("rate"), item["effects"], item.get("parent"))
            for platform, item in data["lights"].items()
        },
        effects=frozenset(data["effects"]),
        play_effect=data.get("play_effect"),
        set_effect=data.get("set_effect"),
        set_effect_colors=data.get("set_effect_colors", 0) if "set_effect" in data else 0,
        menu_url=menu_url,
        replaces=tuple(data["replaces"]),
        separate_zones=SeparateZones(data["separate_zones"]["service"], data["separate_zones"]["field"], data["separate_zones"]["data"])
        if "separate_zones" in data
        else None,
        groups=groups,
        catalogue=shown,
        catalogue_problems=problems,
    )


def _read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


@dataclass
class Providers:
    """The declared providers whose integration is loaded. Looked up when a light is read, so one that was removed stops counting."""

    hass: HomeAssistant
    declared: dict[str, Provider] = field(default_factory=dict)
    versions: dict[str, str] = field(
        default_factory=dict
    )  # the integration's own version, to name its script's file for the browser's cache
    own_version: str = ""  # Home Control's version, which names the scripts it carries

    def menu_of(self, provider: Provider) -> tuple[str, str]:
        """The script the dashboard loads for a provider and the version that names it: ("", "") when it has none. A script Home Control carries
        wins over one the integration declares, so an older release that still serves its own is not loaded twice."""
        built_in = BUILT_IN_MENUS.get(provider.domain)
        if built_in:
            return built_in, self.own_version
        return provider.menu_url or "", self.versions.get(provider.domain, "")

    async def async_scan(self) -> None:
        """Reads every custom integration's declaration. A bad one is logged and left out: it can never stop Home Control."""
        found: dict[str, Provider] = {}
        components = await async_get_custom_components(self.hass)
        own = components.get(DOMAIN)
        self.own_version = str(own.version or "") if own is not None else ""
        for domain, integration in components.items():
            # What Home Control carries for an integration wins over a file the integration still ships (an older release of it).
            path = BUILT_IN_DECLARATIONS.get(domain) or integration.file_path / DECLARATION
            if not await self.hass.async_add_executor_job(path.is_file):
                continue
            try:
                provider = parse(domain, await self.hass.async_add_executor_job(_read, path))
                for problem in provider.catalogue_problems:
                    _LOGGER.warning("The effects catalogue in %s of %s is ignored: %s", DECLARATION, domain, problem)
                found[domain] = provider
                self.versions[domain] = str(integration.version or "")
            except (OSError, ValueError, vol.Invalid) as err:
                _LOGGER.warning("%s of %s is not valid and is ignored: %s", DECLARATION, domain, err)
        self.declared = found

    def for_platform(self, platform: str, *, loaded: bool = True) -> tuple[Provider, LightClass] | None:
        """The provider that owns the lights of this entity platform. By default only when its integration is loaded, which playing
        needs; what a declaration says about a light (its parent) is true whether or not the integration has loaded yet."""
        for provider in self.declared.values():
            if (not loaded or provider.domain in self.hass.config.components) and platform in provider.lights:
                return provider, provider.lights[platform]
        return None

    async def async_separate_zones(self, provider: Provider, zone_entity_id: str) -> None:
        """Puts a strip in a style where each of its zones is a light of its own (what its provider declares). A failure is logged: the
        scene plays on the zones that are available."""
        how = provider.separate_zones
        if how is None:
            return
        try:
            await self.hass.services.async_call(provider.domain, how.service, {how.light_field: zone_entity_id, **how.data}, blocking=True)
        except HomeAssistantError as err:
            _LOGGER.warning("%s could not separate the zones of %s: %s", provider.name, zone_entity_id, err)

    async def async_play_effect(self, entity_id: str, platform: str, data: dict[str, Any]) -> bool:
        """Plays a light's own effect through its provider. False when no provider can (the caller plays the colour without it)."""
        found = self.for_platform(platform)
        if found is None or not found[0].plays_effects() or not found[1].effects:
            return False
        provider = found[0]
        try:
            await self.hass.services.async_call(provider.domain, provider.play_effect, {"entity_id": entity_id, **data}, blocking=True)
        except HomeAssistantError as err:
            _LOGGER.warning("%s could not play %s on %s: %s", provider.name, data.get("effect"), entity_id, err)
        return True
