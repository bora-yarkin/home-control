# SPDX-License-Identifier: GPL-3.0-or-later
"""Wall devices (decision D-79): each device that shows wall mode keeps its own settings, kept by the integration so a device signed in
with any account can add itself, change its own settings with its secret, and an administrator can change any device from anywhere."""

import hashlib
import json

from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.helpers.storage import Store

from custom_components.home_control import wall
from custom_components.home_control.const import DOMAIN

from .test_live import setup_home_control

DEFAULTS = {
    "on": False,
    "idle": 120,
    "screen": "clock",
    "weather": "",
    "protect": True,
    "auto": True,
    "max": 80,
    "level": 60,
    "button": False,
    "app": "",
    "os": "",
    "light": "",
    "presence": False,
    "off_after": 600,
    "dim_night": True,
    "calib": None,
}

TABLET = "a1b2c3d4e5f6a7b8c9d0e1f2"
PHONE = "0123456789abcdef01234567"


async def ask(client, **message):
    await client.send_json_auto_id(message)
    return await client.receive_json()


async def register(client, device_id=TABLET, **extra):
    return await ask(
        client, type=f"{DOMAIN}/wall_register", device_id=device_id, name="Android tablet", kind="tablet", os_hint="android", **extra
    )


def test_settings_are_cleaned_to_the_table():
    assert wall.clean_settings({"idle": 61, "screen": "x", "max": 900, "app": "notify.evil", "calib": {"min": 2}, "extra": 1}) == DEFAULTS
    assert wall.clean_settings("nonsense") == DEFAULTS
    kept = wall.clean_settings(
        {"idle": 300, "screen": "photos_clock", "max": 50, "app": "mobile_app_tab", "os": "android", "light": "sensor.tab_light_sensor"}
    )
    assert kept == {
        **DEFAULTS,
        "idle": 300,
        "screen": "photos_clock",
        "max": 50,
        "app": "mobile_app_tab",
        "os": "android",
        "light": "sensor.tab_light_sensor",
    }
    calib = {"min": 0.2, "x0": 0.3, "x1": 0.6, "y0": 0.1, "y1": 0.5, "at": "2026-12-21T12:00:00Z"}
    assert wall.clean_settings({"calib": calib})["calib"] == calib
    assert wall.clean_settings({"calib": {**calib, "x0": 0.7}})["calib"] is None  # x0 above x1
    assert wall.clean_settings({"weather": "light.kitchen"})["weather"] == ""
    assert wall.clean_settings({"level": True})["level"] == 60  # a bool is not a number here


def test_off_after_is_any_whole_minute_from_1_to_60():
    """Turn off after this long without anyone: a slider from 1 to 60 minutes, kept in seconds (owner, 2026-12-21)."""
    for seconds in (60, 120, 420, 600, 1800, 3540, 3600):
        assert wall.clean_settings({"off_after": seconds})["off_after"] == seconds
    for wrong in (0, 30, 90, 599, 3660, 7200, -60, 600.0, 600.5, "600", True, None):
        assert wall.clean_settings({"off_after": wrong})["off_after"] == 600, wrong


async def test_a_device_registers_once_and_gets_a_secret(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    first = await register(client)
    assert first["success"] and len(first["result"]["secret"]) >= 43
    again = await register(client)
    assert again["success"] and again["result"] == {}
    listed = (await ask(client, type=f"{DOMAIN}/wall_devices"))["result"]["devices"]
    assert [d["id"] for d in listed] == [TABLET]
    assert "secret_hash" not in listed[0] and listed[0]["last_seen"] and listed[0]["settings"] == DEFAULTS
    assert listed[0]["name"] == "Android tablet" and listed[0]["kind"] == "tablet" and listed[0]["os_hint"] == "android"


async def test_a_bad_device_id_or_kind_is_refused(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    assert not (await register(client, device_id="../etc"))["success"]
    bad = await ask(client, type=f"{DOMAIN}/wall_register", device_id=TABLET, name="x", kind="toaster", os_hint="android")
    assert not bad["success"]


async def test_register_uses_the_seed_but_never_turns_wall_mode_on(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    await register(client, seed={"idle": 300, "on": True, "screen": "photos_clock"})
    device = (await ask(client, type=f"{DOMAIN}/wall_devices"))["result"]["devices"][0]
    assert device["settings"]["idle"] == 300 and device["settings"]["screen"] == "photos_clock" and device["settings"]["on"] is False


async def test_a_device_changes_its_own_settings_with_its_secret(hass, hass_ws_client, hass_read_only_access_token):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    secret = (await register(reader))["result"]["secret"]
    ok = await ask(
        reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, secret=secret, settings={"on": True, "screen": "weather"}, name="Hall"
    )
    assert ok["success"] and ok["result"]["device"]["settings"]["screen"] == "weather" and ok["result"]["device"]["name"] == "Hall"
    wrong = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, secret="x" * 43, settings={"on": False})
    assert not wrong["success"] and wrong["error"]["code"] == "unauthorized"
    missing = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"on": False})
    assert not missing["success"] and missing["error"]["code"] == "unauthorized"


async def test_an_administrator_changes_any_device_without_a_secret(hass, hass_ws_client, hass_read_only_access_token):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    await register(reader)
    admin = await hass_ws_client(hass)
    ok = await ask(admin, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"max": 40})
    assert ok["success"] and ok["result"]["device"]["settings"]["max"] == 40
    unknown = await ask(admin, type=f"{DOMAIN}/wall_set", device_id=PHONE, settings={"max": 40})
    assert not unknown["success"] and unknown["error"]["code"] == "not_found"


async def test_only_an_administrator_removes_a_device(hass, hass_ws_client, hass_read_only_access_token):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    await register(reader)
    refused = await ask(reader, type=f"{DOMAIN}/wall_remove", device_id=TABLET)
    assert not refused["success"]
    admin = await hass_ws_client(hass)
    assert (await ask(admin, type=f"{DOMAIN}/wall_remove", device_id=TABLET))["success"]
    assert (await ask(admin, type=f"{DOMAIN}/wall_devices"))["result"]["devices"] == []


async def test_restore_keeps_secrets_of_devices_that_exist_and_adds_others_without_one(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    secret = (await register(client))["result"]["secret"]
    backup = [
        {"id": TABLET, "name": "Hall", "kind": "tablet", "os_hint": "android", "settings": {"on": True, "screen": "weather"}},
        {"id": PHONE, "name": "Kitchen phone", "kind": "phone", "os_hint": "ios", "settings": {"on": True}},
    ]
    restored = await ask(client, type=f"{DOMAIN}/wall_restore", devices=backup)
    assert restored["success"] and [d["id"] for d in restored["result"]["devices"]] == [TABLET, PHONE]
    own = await ask(client, type=f"{DOMAIN}/wall_set", device_id=TABLET, secret=secret, settings={"on": False})
    assert own["success"]
    issued = await register(client, device_id=PHONE)
    assert issued["success"] and len(issued["result"]["secret"]) >= 43


async def test_restore_is_for_administrators(hass, hass_ws_client, hass_read_only_access_token):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    refused = await ask(reader, type=f"{DOMAIN}/wall_restore", devices=[])
    assert not refused["success"]


async def test_subscribers_get_the_list_on_every_change(hass, hass_ws_client):
    await setup_home_control(hass)
    watcher = await hass_ws_client(hass)
    await watcher.send_json_auto_id({"type": f"{DOMAIN}/wall_subscribe"})
    assert (await watcher.receive_json())["success"]
    first = await watcher.receive_json()
    assert first["event"]["devices"] == []
    client = await hass_ws_client(hass)
    await register(client)
    after_register = await watcher.receive_json()
    assert [d["id"] for d in after_register["event"]["devices"]] == [TABLET]
    await ask(client, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"idle": 600})
    after_set = await watcher.receive_json()
    assert after_set["event"]["devices"][0]["settings"]["idle"] == 600


async def test_the_store_survives_a_restart(hass, hass_ws_client, hass_storage):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    await register(client)
    await ask(client, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"screen": "photos"})
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)  # a stopping Home Assistant writes what is waiting to be saved
    await hass.async_block_till_done()
    assert hass_storage[wall.STORAGE_KEY]["data"]["devices"][0]["settings"]["screen"] == "photos"
    keeper = wall.WallDevices(hass, Store(hass, wall.STORAGE_VERSION, wall.STORAGE_KEY))
    await keeper.async_load()
    assert keeper.devices()[0]["settings"]["screen"] == "photos"


async def test_there_is_a_limit_of_fifty_devices(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    for i in range(50):
        assert (await register(client, device_id=f"{i:024x}"))["success"]
    over = await register(client, device_id="f" * 24)
    assert not over["success"] and over["error"]["code"] == "too_many"


async def test_a_device_without_a_secret_is_claimed_only_by_an_administrator(hass, hass_ws_client, hass_read_only_access_token):
    """A device restored from a backup has no secret: one signed-in user who is not an administrator, who can read its id in the list,
    must not get a secret for it (they could then change its settings); an administrator, on the device itself, does."""
    await setup_home_control(hass)
    admin = await hass_ws_client(hass)
    backup = [{"id": PHONE, "name": "Kitchen phone", "kind": "phone", "os_hint": "ios", "last_seen": "2030-01-01T00:00:00+00:00"}]
    assert (await ask(admin, type=f"{DOMAIN}/wall_restore", devices=backup))["success"]
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    claimed = await register(reader, device_id=PHONE)
    assert claimed["success"] and claimed["result"] == {}
    listed = (await ask(reader, type=f"{DOMAIN}/wall_devices"))["result"]["devices"][0]
    assert listed["has_secret"] is False
    assert listed["last_seen"] != "2030-01-01T00:00:00+00:00", "the touch still counts as seen"
    assert listed["name"] == "Kitchen phone" and listed["kind"] == "phone" and listed["settings"] == DEFAULTS, "nothing else changed"
    refused = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=PHONE, secret="x" * 43, settings={"presence": True})
    assert not refused["success"] and refused["error"]["code"] == "unauthorized"
    issued = await register(admin, device_id=PHONE)
    assert issued["success"] and len(issued["result"]["secret"]) >= 43
    assert (await ask(reader, type=f"{DOMAIN}/wall_devices"))["result"]["devices"][0]["has_secret"] is True
    own = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=PHONE, secret=issued["result"]["secret"], settings={"presence": True})
    assert own["success"], "the secret the administrator's registration gave works from then on, whoever is signed in"
    assert (await register(admin, device_id=PHONE))["result"] == {}, "and is given once"


async def test_every_answer_says_whether_a_device_has_a_secret_and_never_shows_its_hash(hass, hass_ws_client):
    await setup_home_control(hass)
    watcher = await hass_ws_client(hass)
    await watcher.send_json_auto_id({"type": f"{DOMAIN}/wall_subscribe"})
    assert (await watcher.receive_json())["success"]
    await watcher.receive_json()
    client = await hass_ws_client(hass)
    secret = (await register(client))["result"]["secret"]
    answers = [await watcher.receive_json(), await ask(client, type=f"{DOMAIN}/wall_devices")]
    answers.append(await ask(client, type=f"{DOMAIN}/wall_set", device_id=TABLET, secret=secret, settings={"idle": 300}))
    backup = [{"id": TABLET, "name": "Hall"}, {"id": PHONE, "name": "Kitchen phone"}]
    answers.append(await ask(client, type=f"{DOMAIN}/wall_restore", devices=backup))
    assert answers[0]["event"]["devices"][0]["has_secret"] is True
    assert answers[1]["result"]["devices"][0]["has_secret"] is True
    assert answers[2]["result"]["device"]["has_secret"] is True
    assert {d["id"]: d["has_secret"] for d in answers[3]["result"]["devices"]} == {TABLET: True, PHONE: False}
    text = json.dumps(answers)
    assert "secret_hash" not in text and hashlib.sha256(secret.encode()).hexdigest() not in text and secret not in text
