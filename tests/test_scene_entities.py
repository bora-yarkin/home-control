# SPDX-License-Identifier: GPL-3.0-or-later
"""Every scene of Home Control is a ``scene`` entity in the area of its room, follows the scene, and runs it (decision D-81)."""

import asyncio
import copy

import pytest
from homeassistant.components.frontend.storage import async_system_store
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import async_mock_service

from custom_components.home_control import homekit
from custom_components.home_control.const import DOMAIN

from .test_live import LIGHTS, call, setup_home_control
from .test_sharing import ask, bridge, lists

COLOUR = {"supported_color_modes": ["xy"]}


def scene(scene_id, name, room="bed", **more):
    return {"id": scene_id, "name": name, "room": room, "icon": "scene", "others": "keep", "acts": [], **more}


def auto(scene_id, name, room="bed"):
    return scene(scene_id, name, room, auto={"colors": [{"h": 261, "s": 100, "b": 80}]})


def light(entity_id):
    return {"id": entity_id, "name": entity_id, "kind": "light"}


def dashboard(*scenes):
    rooms = {"bed": ["light.a", "light.b"], "den": ["light.c"]}
    return {
        "ui": {
            "rooms": [{"id": r, "name": r.title(), "area": {"bed": "bedroom", "den": "den"}[r]} for r in rooms],
            "layout": {"home": [], "rooms": {r: [{"id": "s", "k": "devs", "devs": [light(i) for i in ids]}] for r, ids in rooms.items()}},
        },
        "scenes": list(scenes),
        "cfg": {},
    }


async def save(hass, data):
    await (await async_system_store(hass)).async_set_item("dashboard", copy.deepcopy(data))
    await hass.async_block_till_done()


@pytest.fixture
async def home(hass):
    """Two rooms with their areas and lights, and a recorder for what the lights are told."""
    for name in ("Bedroom", "Den"):
        ar.async_get(hass).async_create(name)
    for entity_id in ("light.a", "light.b", "light.c"):
        hass.states.async_set(entity_id, "on", COLOUR)
    # Home Control has lights of its own: the light integration is there before its action is recorded, or its own would take the recorder's place.
    assert await async_setup_component(hass, "light", {})
    return async_mock_service(hass, "light", "turn_on")


def entities(hass):
    """{entity id: (name, area)} of every scene entity there is."""
    found = [e for e in er.async_get(hass).entities.values() if e.domain == "scene"]
    return {e.entity_id: (hass.states.get(e.entity_id).attributes["friendly_name"], e.area_id) for e in found}


async def run(hass, entity_id):
    await hass.services.async_call("scene", "turn_on", {"entity_id": entity_id}, blocking=True)
    await hass.async_block_till_done()


async def test_every_kind_of_scene_is_an_entity_in_the_area_of_its_room(hass, home):
    await save(
        hass,
        dashboard(
            auto("a1", "Arctic"),
            auto("a2", "Arctic", "den"),
            scene("s1", "Movie"),
            auto("h", "All", "home"),
            scene("glow", "Glow", "den", live={}),
        ),
    )
    await setup_home_control(hass)
    await call(hass, "scene_save", {"id": "glow", "name": "Glow", "preset": "ocean", "lights": LIGHTS, "ui": {"room": "den"}})
    await hass.async_block_till_done()
    assert entities(hass) == {
        "scene.bedroom_arctic": ("Arctic", "bedroom"),
        "scene.den_arctic": ("Arctic", "den"),
        "scene.bedroom_movie": ("Movie", "bedroom"),
        "scene.all": ("All", None),
        "scene.den_glow": ("Glow", "den"),
    }
    kinds = {e: hass.states.get(e).attributes["home_control"] for e in entities(hass)}
    assert kinds == {
        "scene.bedroom_arctic": "auto",
        "scene.den_arctic": "auto",
        "scene.bedroom_movie": "steps",
        "scene.all": "auto",
        "scene.den_glow": "live",
    }


async def test_the_entities_follow_the_dashboard(hass, home):
    entry = bridge(hass)
    await setup_home_control(hass)
    assert entities(hass) == {}, "no dashboard yet"
    await save(hass, dashboard(auto("a1", "Arctic"), auto("a2", "Love")))
    assert set(entities(hass)) == {"scene.bedroom_arctic", "scene.bedroom_love"}
    homekit.set_exposed(hass, None, "scene.bedroom_love", True)
    await save(hass, dashboard(auto("a1", "Northern", "den")))
    assert entities(hass) == {"scene.bedroom_arctic": ("Northern", "den")}, "its entity id stays, so what uses it goes on working"
    assert lists(entry)["include_entities"] == ["switch.kettle"], "a scene that is gone is off the HomeKit Bridge's list"


async def test_an_area_and_a_name_chosen_in_home_assistant_are_kept(hass, home):
    await save(hass, dashboard(auto("a1", "Arctic")))
    entry = await setup_home_control(hass)
    er.async_get(hass).async_update_entity("scene.bedroom_arctic", area_id="den", name="Ice", new_entity_id="scene.ice")
    await save(hass, dashboard(auto("a1", "Arctic 2")))
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entities(hass) == {"scene.ice": ("Ice", "den")}


async def test_an_entity_id_is_made_of_the_areas_id_and_not_of_its_name(hass, home):
    ar.async_get(hass).async_update("bedroom", name="Yatak Odas\u0131")
    await save(hass, dashboard(auto("a1", "GTA VI · Vice City"), auto("a2", "Gün Bat\u0131m\u0131")))
    await setup_home_control(hass)
    assert set(entities(hass)) == {"scene.bedroom_gta_vi_vice_city", "scene.bedroom_gun_batimi"}


async def test_a_dashboard_that_cannot_be_read_removes_nothing(hass, home):
    await save(hass, dashboard(auto("a1", "Arctic")))
    entry = await setup_home_control(hass)
    for damaged in (None, {}, {"scenes": None, "ui": {}}):
        store = await async_system_store(hass)
        await store.async_set_item("dashboard", damaged)
        await hass.async_block_till_done()
        assert set(entities(hass)) == {"scene.bedroom_arctic"}
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert er.async_get(hass).async_get("scene.bedroom_arctic") is not None, "nor when it cannot be read at a start"


async def test_an_auto_scene_colours_the_lights_of_its_room_and_ends_a_live_scene_on_them(hass, home):
    await save(hass, dashboard(auto("a1", "Arctic")))
    await setup_home_control(hass)
    spot = [{"entity_id": "light.a", "x": 0, "y": 0, "z": 0}]
    await call(hass, "scene_start", {"scene_id": "now", "preset": "ocean", "lights": spot})
    home.clear()
    await run(hass, "scene.bedroom_arctic")
    mine = [c.data for c in home if "hs_color" in c.data]
    assert sorted(i for d in mine for i in d["entity_id"]) == ["light.a", "light.b"]
    assert all(tuple(d["hs_color"]) == (261, 100) and d["brightness_pct"] == 80 for d in mine)
    assert hass.states.get("sensor.home_control_live_scenes").state == "0"


async def test_a_scene_whose_lights_are_all_gone_says_so(hass, home):
    await save(hass, dashboard(auto("a1", "Arctic", "den")))
    await setup_home_control(hass)
    hass.states.async_set("light.c", "unavailable")
    with pytest.raises(HomeAssistantError, match="Arctic"):
        await run(hass, "scene.den_arctic")


async def test_the_steps_run_with_their_waits_and_one_that_fails_does_not_stop_the_others(hass, home, caplog, monkeypatch):
    waited = []

    async def sleep(seconds):
        waited.append(seconds)

    steps = [{"id": "light.a", "bri": 40}, {"id": "script.gone", "run": 1}, {"wait": 5}, {"id": "light.b"}, {"live": "glow"}]
    await save(hass, dashboard(scene("s1", "Movie", acts=steps)))
    await setup_home_control(hass)
    started = async_mock_service(hass, DOMAIN, "scene_start")
    monkeypatch.setattr("custom_components.home_control.published.asyncio.sleep", sleep)
    await run(hass, "scene.bedroom_movie")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert [c.data for c in home] == [{"entity_id": "light.a", "brightness_pct": 40}, {"entity_id": "light.b"}]
    assert waited[0] == 5 and [c.data["scene_id"] for c in started] == ["glow"]
    assert "script.turn_on" in caplog.text


async def test_scenes_that_run_each_other_end_and_a_scene_can_be_run_again(hass, home, caplog):
    first = scene("s1", "One", acts=[{"id": "light.a"}, {"id": "scene.bedroom_two", "run": 1}])
    second = scene("s2", "Two", acts=[{"id": "light.b"}, {"id": "scene.bedroom_one", "run": 1}])
    await save(hass, dashboard(first, second))
    await setup_home_control(hass)
    await run(hass, "scene.bedroom_one")
    assert len(home) == 2 and "runs itself" in caplog.text
    await run(hass, "scene.bedroom_one")
    assert len(home) == 4


async def test_a_disabled_entity_is_left_disabled(hass, home):
    await save(hass, dashboard(auto("a1", "Arctic")))
    entry = await setup_home_control(hass)
    registry = er.async_get(hass)
    registry.async_update_entity("scene.bedroom_arctic", disabled_by=er.RegistryEntryDisabler.USER)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await save(hass, dashboard(auto("a1", "Ice")))
    assert hass.states.get("scene.bedroom_arctic") is None and registry.async_get("scene.bedroom_arctic").disabled


async def test_changes_that_come_together_make_one_entity(hass, home):
    await setup_home_control(hass)
    store = await async_system_store(hass)
    await asyncio.gather(*(store.async_set_item("dashboard", dashboard(auto("a1", f"Arctic {n}"))) for n in range(5)))
    await hass.async_block_till_done()
    assert [name for name, _ in entities(hass).values()] == ["Arctic 4"]


async def test_live_scenes_keep_the_entity_they_had_and_the_websocket_names_it(
    hass, home, hass_ws_client, hass_storage, hass_read_only_access_token
):
    hass_storage["home_control.published"] = {"version": 1, "key": "home_control.published", "data": {"scenes": ["evening"]}}
    entry = await setup_home_control(hass)
    er.async_get(hass).async_get_or_create("scene", DOMAIN, f"{entry.entry_id}_scene_evening", suggested_object_id="my_evening")
    await call(hass, "scene_save", {"id": "evening", "name": "Evening", "preset": "ocean", "lights": LIGHTS})
    reply = await ask(hass, hass_ws_client, type="home_control/published")
    assert reply["result"] == {"scenes": {"evening": "scene.my_evening"}}
    assert "home_control.published" not in hass_storage, "the old list of chosen scenes is gone"
    started = async_mock_service(hass, DOMAIN, "scene_start")
    await run(hass, "scene.my_evening")
    assert [c.data for c in started] == [{"scene_id": "evening"}]
    await call(hass, "scene_delete", {"id": "evening"})
    await hass.async_block_till_done()
    assert entities(hass) == {}
    refused = await ask(hass, hass_ws_client, hass_read_only_access_token, type="home_control/published")
    assert not refused["success"] and refused["error"]["code"] == "unauthorized"
