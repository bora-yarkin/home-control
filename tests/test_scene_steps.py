# SPDX-License-Identifier: GPL-3.0-or-later
"""What a scene of the dashboard does when Home Assistant runs it (``scenes/``): the cases the dashboard's own code is checked against too."""

import json
from pathlib import Path

import pytest

from custom_components.home_control.scenes.dashboard import Dashboard
from custom_components.home_control.scenes.effects import Effects
from custom_components.home_control.scenes.steps import auto_scene, kelvin_rgb, stepped_scene

CASES = json.loads((Path(__file__).parent / "scene_cases.json").read_text())


class FakeHome:
    def state(self, entity_id):
        return CASES["states"].get(entity_id, ["unavailable"])[0]

    def attributes(self, entity_id):
        return CASES["states"].get(entity_id, ["", {}])[1]

    def platform(self, entity_id):
        return CASES["registry"].get(entity_id, [""])[0]

    def models(self, entity_id):
        return CASES["registry"].get(entity_id, ["", ""])[1:]


HOME = FakeHome()


def does(scene_id):
    """[milliseconds, action, entity id, the rest of the data] of every light and device, sorted."""
    dashboard = Dashboard.read(CASES["dashboard"])
    scene = dashboard.scenes[scene_id]
    effects, place = Effects(HOME, CASES["sources"]), dashboard.lights(HOME, scene.room)
    out = []
    if scene.auto:
        actions, _ = auto_scene(scene, dashboard, HOME, effects, place, shuffle=lambda _: None)
    else:
        actions, lights = stepped_scene(scene, dashboard, HOME)
        choice = dashboard.chosen_effect(scene.id)
        out += [[0, "light.turn_on", i, {"effect": name}] for name, ids in effects.follow(choice, scene.name, lights, place) for i in ids]
    for a in actions:
        rest = dict(a.data)
        ids = rest.pop("lights", None) or rest.pop("entity_id", "")
        out += [[round(a.at * 1000), f"{a.domain}.{a.service}", i, rest] for i in ([ids] if isinstance(ids, str) else ids)]
    return sorted(out, key=json.dumps)


@pytest.mark.parametrize("scene_id", [s["id"] for s in CASES["dashboard"]["scenes"] if not s.get("live")])
def test_a_scene_does_what_the_dashboard_does(scene_id):
    assert does(scene_id) == CASES["does"][scene_id]


def test_a_live_scene_is_not_among_the_dashboards_own_scenes_but_its_room_is_known():
    dashboard = Dashboard.read(CASES["dashboard"])
    assert "l1" not in dashboard.scenes and dashboard.live_rooms == {"l1": "den"}


@pytest.mark.parametrize("data", [None, [], "x", {}, {"scenes": None, "ui": {}}, {"scenes": []}, {"scenes": [], "ui": 3}])
def test_what_is_not_a_dashboard_says_nothing_about_its_scenes(data):
    assert Dashboard.read(data) is None


def test_damaged_scenes_and_steps_are_left_out_and_only_the_known_actions_come_out():
    bad = [
        None,
        5,
        {"id": 3},
        {"id": "x"},
        {"id": "y", "name": " ", "room": "r"},
        {"id": "z", "name": "Z", "room": "r", "auto": {"colors": [{"h": "a"}]}},
    ]
    steps = [
        None,
        {"id": "lock.door", "on": True},
        {"id": "shell_command.x", "run": 1},
        {"id": "light.a", "bri": "9", "col": {"h": None}, "fx": 4},
        {"id": "cover.a", "cov": "explode"},
        {"id": "number.n", "val": True},
        {"id": "nodot"},
    ]
    dashboard = Dashboard.read(
        {"ui": {"rooms": "x", "layout": []}, "scenes": [*bad, {"id": "ok", "name": "OK", "room": "gone", "acts": steps}]}
    )
    assert list(dashboard.scenes) == ["ok"]
    actions, _ = stepped_scene(dashboard.scenes["ok"], dashboard, HOME)
    assert [(a.domain, a.service, dict(a.data)) for a in actions] == [
        ("light", "turn_on", {"entity_id": "light.a"}),
        ("cover", "open_cover", {"entity_id": "cover.a"}),
    ]
    assert dashboard.lights(HOME, "gone") == [] and dashboard.area("gone") is None


def test_a_white_is_the_colour_the_dashboard_shows_it_in():
    assert kelvin_rgb(1850) == [239, 106, 50] and kelvin_rgb(6500) == [140, 208, 250]
