# SPDX-License-Identifier: GPL-3.0-or-later
"""What the other lights do while a sync plays (syncactions.py, decision D-53)."""

from datetime import timedelta

import pytest
from homeassistant.core import Context
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from custom_components.home_control.syncactions import DATA_KEY, STOP_AFTER

from .test_live import setup_home_control

TRIGGER = "binary_sensor.area_tv"
OTHER = "binary_sensor.area_music"
ON = {"supported_color_modes": ["xy", "color_temp"], "color_mode": "color_temp", "color_temp_kelvin": 2700, "brightness": 120}


@pytest.fixture
async def home(hass, hass_ws_client):
    for light, state in (("light.ceiling", "on"), ("light.lamp", "off"), ("light.desk", "on")):
        hass.states.async_set(light, state, ON if state == "on" else {"supported_color_modes": ["xy"]})
    hass.states.async_set(TRIGGER, "off")
    hass.states.async_set(OTHER, "off")
    await setup_home_control(hass)
    calls = {
        "off": async_mock_service(hass, "light", "turn_off"),
        "on": async_mock_service(hass, "light", "turn_on"),
        "scene": async_mock_service(hass, "scene", "turn_on"),
    }
    return await hass_ws_client(hass), calls


async def save(client, trigger, steps):
    await client.send_json_auto_id({"type": "home_control/sync_actions_set", "trigger": trigger, "steps": steps})
    return await client.receive_json()


async def turn(hass, trigger, state):
    hass.states.async_set(trigger, state)
    await hass.async_block_till_done(wait_background_tasks=True)


async def settle(hass):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=STOP_AFTER + 1))
    await hass.async_block_till_done(wait_background_tasks=True)


STEPS = [
    {"kind": "off", "lights": ["light.ceiling"]},
    {"kind": "color", "lights": ["light.lamp"], "xy": [0.4, 0.4], "brightness": 80},
    {"kind": "scene", "scene": "scene.dim", "lights": ["light.desk"]},
]


async def test_the_steps_run_when_the_sync_starts_and_the_lights_go_back_when_it_ends(hass, home):
    client, calls = home
    assert (await save(client, TRIGGER, STEPS))["success"]
    await turn(hass, TRIGGER, "on")
    assert calls["off"][0].data == {"entity_id": ["light.ceiling"]}
    assert calls["on"][0].data == {"entity_id": ["light.lamp"], "xy_color": [0.4, 0.4], "brightness": 80}
    assert calls["scene"][0].data == {"entity_id": "scene.dim"}
    for light in ("light.ceiling", "light.lamp", "light.desk"):
        hass.states.async_set(light, "off" if light == "light.ceiling" else "on", {"supported_color_modes": ["xy"], "brightness": 80})
    calls["on"].clear()
    calls["off"].clear()
    await turn(hass, TRIGGER, "off")
    assert not calls["on"] and not calls["off"], "nothing is put back until the sync has stayed off"
    await settle(hass)
    on = {call.data["entity_id"]: call.data for call in calls["on"]}
    assert on["light.ceiling"]["color_temp_kelvin"] == 2700 and on["light.ceiling"]["brightness"] == 120
    assert on["light.desk"]["brightness"] == 120
    assert [call.data["entity_id"] for call in calls["off"]] == ["light.lamp"], "a light that was off goes off"
    assert hass.data[DATA_KEY].active == {}


async def test_a_sync_that_drops_and_comes_back_is_one_sync(hass, home):
    client, calls = home
    await save(client, TRIGGER, STEPS[:1])
    await turn(hass, TRIGGER, "on")
    await turn(hass, TRIGGER, "off")
    await turn(hass, TRIGGER, "on")
    await settle(hass)
    assert len(calls["off"]) == 1 and not calls["on"] and TRIGGER in hass.data[DATA_KEY].active


async def test_a_light_a_person_changes_during_the_sync_is_left_as_they_set_it(hass, home, hass_admin_user):
    client, calls = home
    await save(client, TRIGGER, STEPS[:1])
    await turn(hass, TRIGGER, "on")
    hass.states.async_set("light.ceiling", "on", {"brightness": 10}, context=Context(user_id=hass_admin_user.id))
    await hass.async_block_till_done()
    await turn(hass, TRIGGER, "off")
    await settle(hass)
    assert not calls["on"]


async def test_two_syncs_that_hold_one_light_put_it_back_when_the_last_ends(hass, home):
    client, calls = home
    await save(client, TRIGGER, STEPS[:1])
    await save(client, OTHER, STEPS[:1])
    await turn(hass, TRIGGER, "on")
    hass.states.async_set("light.ceiling", "off")
    await turn(hass, OTHER, "on")
    await turn(hass, TRIGGER, "off")
    await settle(hass)
    assert not calls["on"], "the other sync still holds it"
    await turn(hass, OTHER, "off")
    await settle(hass)
    assert calls["on"][0].data["brightness"] == 120, "as it was before either"


async def test_a_sync_that_ended_while_home_assistant_was_down_puts_the_lights_back(hass, home):
    client, calls = home
    await save(client, TRIGGER, STEPS[:1])
    await turn(hass, TRIGGER, "on")
    actions = hass.data[DATA_KEY]
    actions.close()
    hass.states.async_set("light.ceiling", "off")
    hass.states.async_set(TRIGGER, "off")
    await actions.async_resume()
    await hass.async_block_till_done()
    assert calls["on"][0].data["entity_id"] == "light.ceiling"


async def test_a_live_scene_is_started_on_the_chosen_lights_and_stopped_with_the_sync(hass, home):
    client, _ = home
    started = async_mock_service(hass, "home_control", "scene_start")
    stopped = async_mock_service(hass, "home_control", "scene_stop")
    await save(client, TRIGGER, [{"kind": "live", "scene_id": "evening", "lights": ["light.lamp", "light.desk"]}])
    await turn(hass, TRIGGER, "on")
    assert started[0].data["scene_id"] == "evening" and [light["x"] for light in started[0].data["lights"]] == [-1.0, 1.0]
    await turn(hass, TRIGGER, "off")
    await settle(hass)
    assert stopped[0].data == {"scene_id": "evening"}


async def test_a_light_can_be_switched_on_as_it_was_last(hass, home):
    client, calls = home
    await save(client, TRIGGER, [{"kind": "on", "lights": ["light.lamp"]}])
    await turn(hass, TRIGGER, "on")
    assert calls["on"][0].data == {"entity_id": ["light.lamp"]}


async def test_nothing_runs_for_unavailable_or_without_a_rule(hass, home):
    client, calls = home
    await save(client, TRIGGER, STEPS[:1])
    await turn(hass, TRIGGER, "unavailable")
    await turn(hass, OTHER, "on")
    assert not calls["off"]


async def test_rules_are_read_back_and_an_empty_list_removes_one(hass, home):
    client, _ = home
    await save(client, TRIGGER, STEPS)
    await client.send_json_auto_id({"type": "home_control/sync_actions"})
    assert list((await client.receive_json())["result"]["rules"]) == [TRIGGER]
    assert (await save(client, TRIGGER, []))["result"]["rules"] == {}


@pytest.mark.parametrize(
    "step",
    [
        {"kind": "service", "lights": ["light.a"]},
        {"kind": "off", "lights": ["switch.a"]},
        {"kind": "off", "lights": []},
        {"kind": "color", "lights": ["light.a"]},
        {"kind": "color", "lights": ["light.a"], "xy": [2, 0]},
        {"kind": "color", "lights": ["light.a"], "xy": [0.1, 0.1], "k": 3000},
        {"kind": "scene", "scene": "script.a", "lights": ["light.a"]},
        {"kind": "live", "scene_id": "../x", "lights": ["light.a"]},
        {"kind": "off", "lights": ["light.a"], "data": {}},
    ],
)
async def test_a_step_that_is_not_one_of_the_kinds_is_refused(hass, home, step):
    client, _ = home
    assert not (await save(client, TRIGGER, [step]))["success"]


async def test_only_an_administrator_reads_or_writes_the_rules(hass, home, hass_ws_client, hass_read_only_access_token):
    other = await hass_ws_client(hass, hass_read_only_access_token)
    assert not (await save(other, TRIGGER, STEPS))["success"]
    await other.send_json_auto_id({"type": "home_control/sync_actions"})
    assert not (await other.receive_json())["success"]
