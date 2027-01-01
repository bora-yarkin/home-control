# SPDX-License-Identifier: GPL-3.0-or-later
"""What Home Control makes for the Home app (decision D-82): switches for scenes, all lights off, and a dimmer for a number, for any integration."""

from datetime import timedelta

import pytest
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed, async_mock_service

from custom_components.home_control import homekit
from custom_components.home_control.accessories import STORAGE_KEY, clean
from custom_components.home_control.const import DOMAIN
from custom_components.home_control.light import to_brightness, to_number

from .test_live import ATTRIBUTES, LIGHTS, call, setup_home_control, wait_for
from .test_sharing import ask, bridge, lists

T1, T2, T3 = ("2027-01-01T10:00:00+00:00", "2027-01-01T11:00:00+00:00", "2027-01-01T12:00:00+00:00")


async def later(hass, seconds):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


@pytest.fixture
async def home(hass, hass_ws_client):
    """A bridge, Home Control, and a way to ask it. No maker's name is in any of it."""
    entry = bridge(hass)
    hass.states.async_set("switch.kettle", "off")
    hc = await setup_home_control(hass)

    class Home:
        bridge = entry
        control = hc

        async def ask(self, command, **message):
            return await ask(hass, hass_ws_client, type=f"home_control/{command}", **message)

        async def make(self, kind, name, **message):
            reply = await self.ask("homekit_accessory_make", kind=kind, name=name, **message)
            assert reply["success"], reply
            return next(i for i in reply["result"]["items"] if i["id"] == reply["result"]["id"])

    return Home()


def device(hass, name="Lounge"):
    """A device of an integration Home Control knows nothing of, with a light, two scenes and a select that says which scene plays."""
    owner = MockConfigEntry(domain="anybrand", entry_id=f"own-{name}")
    owner.add_to_hass(hass)
    made = dr.async_get(hass).async_get_or_create(config_entry_id=owner.entry_id, identifiers={("anybrand", name)}, name=name)
    registry = er.async_get(hass)

    def entity(domain, key):
        slug = f"{name}_{key}".lower()
        return registry.async_get_or_create(
            domain, "anybrand", slug, device_id=made.id, suggested_object_id=slug, original_name=key.title()
        ).entity_id

    return made, entity


def state(hass, entity_id):
    return hass.states.get(entity_id).state


async def switch(hass, entity_id, on):
    await hass.services.async_call("switch", f"turn_{'on' if on else 'off'}", {"entity_id": entity_id}, blocking=True)
    await hass.async_block_till_done()


# --- making, changing, removing ----------------------------------------------------------------------------------------------------


async def test_a_made_accessory_is_hidden_in_the_area_of_its_source_on_the_bridge_and_kept(hass, home, hass_storage):
    area = ar.async_get(hass).async_create("Lounge")
    made, entity = device(hass)
    dr.async_get(hass).async_update_device(made.id, area_id=area.id)
    scene = entity("scene", "evening")
    hass.states.async_set(scene, "unknown", {"friendly_name": "Lounge Evening"})
    homekit.set_exposed(hass, None, scene, True)

    item = await home.make("scene", "Evening", source=scene, keep_on=True)
    entry = er.async_get(hass).async_get(item["entity_id"])
    assert entry.hidden_by is er.RegistryEntryHider.INTEGRATION and entry.area_id == area.id
    assert hass.states.get(item["entity_id"]).attributes["friendly_name"] == "Evening"
    assert lists(home.bridge)["include_entities"] == ["switch.kettle", item["entity_id"]], (
        "the scene itself left: not in the Home app twice"
    )
    assert hass_storage[STORAGE_KEY]["data"]["items"][0]["source"] == scene

    again = await home.make("scene", "Other name", source=scene)
    assert again["id"] == item["id"] and again["name"] == "Evening", "one accessory for one scene"

    reply = await home.ask("homekit_accessory_change", accessory_id=item["id"], name="Night", keep_on=False)
    assert reply["result"]["items"][0]["name"] == "Night" and reply["result"]["items"][0]["keep_on"] is False
    assert reply["result"]["items"][0]["entity_id"] == item["entity_id"], "the Home app keeps the same accessory"

    assert await hass.config_entries.async_reload(home.control.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get(item["entity_id"]).attributes["friendly_name"] == "Night"

    reply = await home.ask("homekit_accessory_delete", accessory_id=item["id"])
    assert reply["result"]["items"] == [] and hass_storage[STORAGE_KEY]["data"]["items"] == []
    assert er.async_get(hass).async_get(item["entity_id"]) is None
    assert lists(home.bridge)["include_entities"] == ["switch.kettle"]
    assert (await home.ask("homekit_accessory_delete", accessory_id=item["id"]))["error"]["code"] == "not_found"


async def test_what_cannot_be_made_is_refused_and_leaves_nothing(hass, home):
    hass.states.async_set("scene.evening", "unknown")
    hass.states.async_set("light.lamp", "on")
    for message in (
        {"kind": "scene", "name": "X", "source": "scene.missing"},
        {"kind": "scene", "name": "X", "source": "light.lamp"},
        {"kind": "scene", "name": " ", "source": "scene.evening"},
        {"kind": "scene", "name": "X", "area": "nowhere"},
        {"kind": "off", "name": "X", "area": "nowhere"},
        {"kind": "off", "name": "X"},
        {"kind": "number", "name": "X", "source": "light.lamp"},
    ):
        reply = await home.ask("homekit_accessory_make", **message)
        assert not reply["success"] and reply["error"]["code"] == "invalid_format", message
    dimmer = await home.make("off", "Off", source="light.lamp")
    hass.states.async_set("number.x", "1", {"min": 0, "max": 2})
    own = await home.make("number", "Level", source="number.x")
    for source in (own["entity_id"],):
        assert not (await home.ask("homekit_accessory_make", kind="off", name="X", source=source))["success"]
    assert {i["id"] for i in (await home.ask("homekit_accessories"))["result"]["items"]} == {dimmer["id"], own["id"]}


async def test_without_a_bridge_nothing_is_made(hass, hass_ws_client):
    await setup_home_control(hass)
    hass.states.async_set("scene.evening", "unknown")
    reply = await ask(hass, hass_ws_client, type="home_control/homekit_accessory_make", kind="scene", name="X", source="scene.evening")
    assert reply["error"]["code"] == "not_supported"
    assert not [e for e in er.async_get(hass).entities.values() if "_homekit_" in e.unique_id]


async def test_a_bridge_that_cannot_be_changed_leaves_no_accessory_behind(hass, hass_ws_client):
    bridge(hass, source="import")
    await setup_home_control(hass)
    hass.states.async_set("scene.evening", "unknown")
    reply = await ask(hass, hass_ws_client, type="home_control/homekit_accessory_make", kind="scene", name="X", source="scene.evening")
    assert reply["error"]["code"] == "not_supported"
    assert not [e for e in er.async_get(hass).entities.values() if "_homekit_" in e.unique_id]
    assert (await ask(hass, hass_ws_client, type="home_control/homekit_accessories"))["result"]["items"] == []


async def test_only_an_administrator_can_see_or_change_them(hass, home, hass_ws_client, hass_read_only_access_token):
    hass.states.async_set("scene.evening", "unknown")
    for message in (
        {"type": "home_control/homekit_accessories"},
        {"type": "home_control/homekit_accessory_make", "kind": "scene", "name": "X", "source": "scene.evening"},
        {"type": "home_control/homekit_accessory_change", "accessory_id": "x", "name": "Y"},
        {"type": "home_control/homekit_accessory_delete", "accessory_id": "x"},
    ):
        reply = await ask(hass, hass_ws_client, hass_read_only_access_token, **message)
        assert reply["error"]["code"] == "unauthorized"


async def test_an_accessory_follows_its_source_to_another_entity_id(hass, home):
    _made, entity = device(hass)
    scene = entity("scene", "evening")
    hass.states.async_set(scene, "unknown")
    item = await home.make("scene", "Evening", source=scene)
    hass.states.async_remove(scene)
    er.async_get(hass).async_update_entity(scene, new_entity_id="scene.renamed")
    hass.states.async_set("scene.renamed", "unknown")
    await hass.async_block_till_done()
    started = async_mock_service(hass, "scene", "turn_on")
    await switch(hass, item["entity_id"], True)
    assert started[0].data["entity_id"] == "scene.renamed"
    assert (await home.ask("homekit_accessories"))["result"]["items"][0]["found"] is True


@pytest.mark.parametrize(
    "raw",
    [
        None,
        {},
        {"id": "a", "kind": "lock", "name": "X", "source": "lock.door"},
        {"id": "../a", "kind": "scene", "name": "X", "source": "scene.a"},
        {"id": "a", "kind": "scene", "name": "X" * 65, "source": "scene.a"},
        {"id": "a", "kind": "scene", "name": "X", "source": "scene.a", "area": "b"},
        {"id": "a", "kind": "number", "name": "X", "area": "b"},
    ],
)
async def test_a_damaged_file_entry_is_left_out(raw):
    with pytest.raises(ValueError):
        clean(raw)


# --- a scene's switch --------------------------------------------------------------------------------------------------------------


async def test_a_scene_switch_lets_go_after_a_second_unless_it_is_told_to_stay_on(hass, home):
    hass.states.async_set("scene.evening", "unknown")
    started = async_mock_service(hass, "scene", "turn_on")
    item = await home.make("scene", "Evening", source="scene.evening")
    await switch(hass, item["entity_id"], True)
    assert started[0].data["entity_id"] == "scene.evening" and state(hass, item["entity_id"]) == "on"
    await later(hass, 2)
    assert state(hass, item["entity_id"]) == "off"


async def test_it_stays_on_while_the_scene_s_own_integration_says_it_plays(hass, home):
    _made, entity = device(hass)
    evening, night, which, light = entity("scene", "evening"), entity("scene", "night"), entity("select", "scene"), entity("light", "all")
    hass.states.async_set(evening, "unknown", {"friendly_name": "Lounge Evening", "name": "Evening"})
    hass.states.async_set(night, "unknown", {"friendly_name": "Night"})
    hass.states.async_set(light, "on")
    options = {"options": ["Evening", "Night"]}
    hass.states.async_set(which, "unknown", options)
    one = await home.make("scene", "One", source=evening, keep_on=True)
    two = await home.make("scene", "Two", source=night, keep_on=True)

    hass.states.async_set(which, "Evening", options)  # started from a wall switch or the maker's app
    await hass.async_block_till_done()
    assert (state(hass, one["entity_id"]), state(hass, two["entity_id"])) == ("on", "off")
    hass.states.async_set(which, "Night", options)
    await hass.async_block_till_done()
    assert (state(hass, one["entity_id"]), state(hass, two["entity_id"])) == ("off", "on")

    off = async_mock_service(hass, "light", "turn_off")
    await switch(hass, one["entity_id"], False)
    assert not off, "a scene that does not play has nothing to turn off"
    await switch(hass, two["entity_id"], False)
    assert off[0].data["entity_id"] == [light]


async def test_a_plain_scene_is_on_from_its_start_until_something_it_set_changes(hass, home):
    hass.states.async_set("light.a", "off")
    hass.states.async_set("scene.evening", "unknown", {"entity_id": ["light.a", "switch.fan"]})
    hass.states.async_set("switch.fan", "off")
    item = await home.make("scene", "Evening", source="scene.evening", keep_on=True)

    async def start(at):
        hass.states.async_set("scene.evening", at, {"entity_id": ["light.a", "switch.fan"]})
        hass.states.async_set("light.a", "on", {"brightness": 90})
        hass.states.async_set("light.a", "on", {"brightness": 100})  # on its way
        await hass.async_block_till_done()
        assert state(hass, item["entity_id"]) == "on"
        await later(hass, 7)
        assert state(hass, item["entity_id"]) == "on"

    await start(T1)
    hass.states.async_set("light.a", "on", {"brightness": 102})
    hass.states.async_set("light.other", "on")
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "on", "a light reports only nearly what it was asked for, and other lights do not matter"
    hass.states.async_set("light.a", "on", {"brightness": 200})
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off"

    await start(T2)
    hass.states.async_set("switch.fan", "on")
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off", "not only lights count"

    await start(T3)
    hass.states.async_set("scene.elsewhere", "unknown", {"entity_id": ["light.z"]})
    hass.states.async_set("scene.elsewhere", T3, {"entity_id": ["light.z"]})
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "on", "a scene of other lights changes nothing here"
    hass.states.async_set("scene.night", "unknown", {"entity_id": ["light.a"]})
    hass.states.async_set("scene.night", T3, {"entity_id": ["light.a"]})
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off"


async def test_a_scene_restored_at_a_start_does_not_count_as_started(hass, home):
    hass.states.async_set("scene.evening", "unavailable")
    item = await home.make("scene", "Evening", source="scene.evening", keep_on=True)
    hass.states.async_set("scene.evening", T1)
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off"


async def test_a_live_scene_is_on_while_it_plays_and_switching_it_off_stops_it_and_its_lights(hass, home):
    registry = er.async_get(hass)
    for side in ("left", "right"):
        registry.async_get_or_create("light", "matter", side, suggested_object_id=side)
        hass.states.async_set(f"light.{side}", "on", ATTRIBUTES)
    async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    await call(hass, "area_save", {"id": "room", "name": "Room", "lights": LIGHTS})
    await call(hass, "scene_save", {"id": "glow", "name": "Glow", "preset": "candle", "area": "room"})
    await hass.async_block_till_done()
    scene = next(s.entity_id for s in hass.states.async_all("scene") if s.attributes.get("scene_id") == "glow")
    item = await home.make("scene", "Glow", source=scene, keep_on=True)
    await switch(hass, item["entity_id"], True)
    await wait_for(lambda: state(hass, item["entity_id"]) == "on")
    await switch(hass, item["entity_id"], False)
    await wait_for(lambda: state(hass, item["entity_id"]) == "off")
    assert set(off[0].data["entity_id"]) == {"light.left", "light.right"}
    assert hass.states.get("sensor.home_control_live_scenes").state == "0"


# --- all lights off ----------------------------------------------------------------------------------------------------------------


async def test_all_off_for_one_light_is_one_command_and_is_on_while_it_is_off(hass, home):
    hass.states.async_set("light.room", "on")
    item = await home.make("off", "Room off", source="light.room")
    off = async_mock_service(hass, "light", "turn_off")
    assert state(hass, item["entity_id"]) == "off"
    await switch(hass, item["entity_id"], True)
    assert [c.data["entity_id"] for c in off] == [["light.room"]]
    hass.states.async_set("light.room", "off")
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "on"
    on = async_mock_service(hass, "light", "turn_on")
    await switch(hass, item["entity_id"], False)
    assert not on and len(off) == 1 and state(hass, item["entity_id"]) == "on"


async def test_all_off_for_an_area_is_its_lights_without_hidden_ones_and_the_dimmers_made_here(hass, home):
    area = ar.async_get(hass).async_create("Den")
    registry = er.async_get(hass)
    for key in ("a", "b", "hidden", "elsewhere"):
        registry.async_get_or_create("light", "anybrand", key, suggested_object_id=key)
        hass.states.async_set(f"light.{key}", "on")
        if key != "elsewhere":
            registry.async_update_entity(f"light.{key}", area_id=area.id)
    registry.async_update_entity("light.hidden", hidden_by=er.RegistryEntryHider.USER)
    registry.async_get_or_create("number", "anybrand", "level", suggested_object_id="level")
    registry.async_update_entity("number.level", area_id=area.id)
    hass.states.async_set("number.level", "5", {"min": 0, "max": 10})
    await home.make("number", "Level", source="number.level")

    item = await home.make("off", "Den off", area=area.id)
    off = async_mock_service(hass, "light", "turn_off")
    await switch(hass, item["entity_id"], True)
    assert off[0].data["entity_id"] == ["light.a", "light.b"]
    hass.states.async_set("light.a", "off")
    hass.states.async_set("light.b", "unavailable")
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "on", "a light that cannot be reached does not count as on"

    registry.async_update_entity("light.elsewhere", area_id=area.id)
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off", "a light moved into the area counts at once"


# --- a number as a dimmer ----------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("domain", "low", "high", "step"), [("number", 0, 50, 1), ("input_number", -5, 5, 0.5), ("number", 100, 3000, 100)]
)
async def test_a_number_is_a_dimmer_over_its_whole_range(hass, home, domain, low, high, step):
    source = f"{domain}.level"
    attributes = {"min": low, "max": high, "step": step}
    hass.states.async_set(source, str(high), attributes)
    item = await home.make("number", "Level", source=source)
    assert hass.states.get(item["entity_id"]).attributes["brightness"] == 255
    sent = async_mock_service(hass, domain, "set_value")

    async def dim(brightness):
        await hass.services.async_call("light", "turn_on", {"entity_id": item["entity_id"], "brightness": brightness}, blocking=True)
        return sent[-1].data["value"]

    assert await dim(3) == low, "1 % in the Home app is the lowest there is"
    assert await dim(255) == high
    half = await dim(128)
    assert abs(half - (low + high) / 2) <= step and abs((half - low) / step - round((half - low) / step)) < 1e-6


async def test_switching_a_dimmer_on_or_off_changes_no_setting(hass, home):
    hass.states.async_set("number.level", "20", {"min": 0, "max": 50, "step": 1})
    item = await home.make("number", "Level", source="number.level")
    sent = async_mock_service(hass, "number", "set_value")
    for service in ("turn_off", "turn_on"):
        await hass.services.async_call("light", service, {"entity_id": item["entity_id"]}, blocking=True)
    assert not sent and state(hass, item["entity_id"]) == "on"
    hass.states.async_set("number.level", "unavailable", {"min": 0, "max": 50})
    await hass.async_block_till_done()
    assert state(hass, item["entity_id"]) == "off"
    await hass.services.async_call("light", "turn_on", {"entity_id": item["entity_id"], "brightness": 100}, blocking=True)
    assert not sent, "a device that is off is told nothing"


def test_every_value_comes_back_as_itself():
    for value in range(51):
        assert to_number(to_brightness(value, 0, 50), 0, 50, 1) == value


async def test_the_made_entities_belong_to_home_control(hass, home):
    hass.states.async_set("light.room", "on")
    item = await home.make("off", "Room off", source="light.room")
    entry = er.async_get(hass).async_get(item["entity_id"])
    assert entry.platform == DOMAIN and entry.config_entry_id == home.control.entry_id
