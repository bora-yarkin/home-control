# SPDX-License-Identifier: GPL-3.0-or-later
"""What the scene rules read of Home Assistant: the states, and which integration and models an entity is of."""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping
from typing import Any, Protocol

COLOUR_MODES = frozenset({"hs", "xy", "rgb", "rgbw", "rgbww"})
_DEPTH = 3


class Home(Protocol):
    def state(self, entity_id: str) -> str:
        """The entity's state; "unavailable" for one that is not there."""

    def attributes(self, entity_id: str) -> Mapping[str, Any]: ...

    def platform(self, entity_id: str) -> str:
        """The integration the entity is of, or ""."""

    def models(self, entity_id: str) -> list[str]:
        """The model and the model id of its device."""


def domain(entity_id: str) -> str:
    return entity_id.split(".", 1)[0]


def members(home: Home, entity_id: str) -> list[str]:
    """The lights a light group is made of."""
    listed = home.attributes(entity_id).get("entity_id")
    if not isinstance(listed, (list, tuple)):
        return []
    return [m for m in listed if isinstance(m, str) and m != entity_id and domain(m) == "light"]


def individuals(home: Home, entity_ids: Iterable[str], depth: int = 0) -> list[str]:
    """The single lights behind a list of lights: a group is replaced by its members."""
    out: dict[str, None] = {}
    for entity_id in entity_ids:
        inside = members(home, entity_id) if depth < _DEPTH else []
        out.update(dict.fromkeys(individuals(home, inside, depth + 1) if inside else [entity_id]))
    return list(out)


def units(home: Home, entity_ids: Iterable[str]) -> list[str]:
    """The lights without those that are in a group of the list."""
    ids = list(dict.fromkeys(entity_ids))
    inside = {m for i in ids for m in home.attributes(i).get("entity_id") or () if m != i}
    return [i for i in ids if i not in inside]


def rounded(value: float) -> int:
    """Rounds a half up, as the dashboard does."""
    return math.floor(value + 0.5)
