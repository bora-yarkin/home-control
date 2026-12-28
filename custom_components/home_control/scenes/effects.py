# SPDX-License-Identifier: GPL-3.0-or-later
"""The effect a scene brings (decisions D-78 and D-80; the dashboard's app/scenefx.js).

An effect chosen for an auto scene plays on the lights whose integration plays it in the scene's colours. Any other scene brings an effect to the
lights of its room it leaves out: the one chosen for it, or the one its name contains.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable, Iterable, Mapping, Sequence
from typing import Any

from .home import Home, domain, individuals

Source = Mapping[str, Any]
Pick = Callable[[str, Sequence[str]], str | None]


def _words(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text.lower().replace("\u0131", "i"))  # the Turkish dotless i
    return " ".join(re.findall(r"[a-z0-9]+", re.sub("[\u0300-\u036f]", "", folded)))


def chosen(choice: Any) -> list[str] | None:
    """The effects chosen for a scene, in the order a light picks from them; None for none."""
    names = choice if isinstance(choice, list) else [choice]
    return [n for n in names if isinstance(n, str) and n] or None


class Effects:
    """The effects of the lights of a home, and the catalogues that know them."""

    def __init__(self, home: Home, sources: Sequence[Source]) -> None:
        self._home = home
        self._sources = sources

    def listed(self, entity_id: str) -> list[str]:
        names = self._home.attributes(entity_id).get("effect_list")
        if not isinstance(names, (list, tuple)):
            return []
        return [n for n in names if isinstance(n, str) and n.lower() not in ("off", "none")]

    def _spelling(self, entity_id: str, name: str) -> str | None:
        return next((n for n in self.listed(entity_id) if n.lower() == name.lower()), None)

    def _covers(self, source: Source, entity_id: str) -> bool:
        lights = source.get("lights") or {}
        return (
            entity_id in (lights.get("entities") or ())
            or self._home.platform(entity_id) in (lights.get("platforms") or ())
            or any(m in (lights.get("models") or ()) for m in self._home.models(entity_id))
        )

    def _entry(self, source: Source, name: str, entity_id: str) -> Mapping[str, Any] | None:
        for effect in source.get("effects") or ():
            models = effect.get("models")
            if effect["id"] == name and (not models or any(m in models for m in self._home.models(entity_id))):
                return effect
        return None

    def _label(self, name: str, entity_id: str) -> str:
        for source in self._sources:
            if self._covers(source, entity_id) and (entry := self._entry(source, name, entity_id)):
                return entry.get("label") or name
        return name.replace("_", " ")

    def colour_source(self, name: str, entity_id: str) -> Source | None:
        """The plus integration that plays this effect on this light in chosen colours."""
        for source in self._sources:
            if source.get("set_effect") and (source.get("set_effect_colors") or 0) >= 2 and self._covers(source, entity_id):
                entry = self._entry(source, name, entity_id)
                if entry and not entry.get("fixed"):
                    return source
        return None

    def pick(self, entity_id: str, effects: Sequence[str]) -> str | None:
        """The light's own spelling of the first of the effects it lists."""
        return next((n for e in effects if (n := self._spelling(entity_id, e))), None)

    def pick_coloured(self, entity_id: str, effects: Sequence[str]) -> str | None:
        """The same, of the effects it plays in chosen colours."""
        return next((n for e in effects if (n := self._spelling(entity_id, e)) and self.colour_source(n, entity_id)), None)

    def matching(self, scene_name: str, lights: Iterable[str]) -> str | None:
        """The effect whose name or label the scene's name contains in whole words, the longest winning."""
        name, best, length = f" {_words(scene_name)} ", None, 0
        for entity_id in lights:
            for effect in self.listed(entity_id):
                for text in (effect, self._label(effect, entity_id)):
                    words = _words(text)
                    if len(words) > length and f" {words} " in name:
                        best, length = effect, len(words)
        return best

    def takers(self, effects: Sequence[str] | None, place: Sequence[str], pick: Pick) -> tuple[list[str], set[str]]:
        """The lights (a group too) that play one of the effects, and every single light that is covered by them."""
        ids: list[str] = []
        covered: set[str] = set()
        for entity_id in [*place, *individuals(self._home, place)] if effects else ():
            if entity_id not in covered and pick(entity_id, effects or ()):
                ids.append(entity_id)
                covered |= {entity_id, *individuals(self._home, [entity_id])}
        return ids, covered

    def follow(self, choice: Any, scene_name: str, scene_lights: Sequence[str], place: Sequence[str]) -> list[tuple[str, list[str]]]:
        """After a scene has set its lights: the effects to start, each with the lights of the place the scene leaves out that play it."""
        taken = {*scene_lights, *individuals(self._home, scene_lights)}
        left = [i for i in place if domain(i) == "light" and not taken & {i, *individuals(self._home, [i])}]
        if choice is None:
            match = self.matching(scene_name, left)
            effects = [match] if match else None
        else:
            effects = chosen(choice)
        by_effect: dict[str, list[str]] = {}
        for entity_id in self.takers(effects, left, self.pick)[0]:
            by_effect.setdefault(self.pick(entity_id, effects or ()) or "", []).append(entity_id)
        return list(by_effect.items())
