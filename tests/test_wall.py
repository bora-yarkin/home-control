# SPDX-License-Identifier: GPL-3.0-or-later
"""Wall devices (decision D-79): each device that shows wall mode keeps its own settings, kept by the integration so a device signed in
with any account can add itself and change its own settings from the sign-in that registered it, and an administrator can change any
device from anywhere. The sign-in a device is bound to (Home Assistant's refresh token id) stays in the integration and is never sent."""

import json

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.helpers.storage import Store
from pytest_homeassistant_custom_component.common import CLIENT_ID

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
    "full": False,
    "app": "",
    "os": "",
    "light": "",
    "presence": False,
    "sensor": "",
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


def login_of(hass, access_token):
    """The id of the sign-in (refresh token) an access token belongs to: what a wall device is bound to."""
    return hass.auth.async_validate_access_token(access_token).id


async def another_login(hass, user):
    """A second sign-in of the same user, as on another device: a new refresh token and an access token for it."""
    refresh_token = await hass.auth.async_create_refresh_token(user, CLIENT_ID)
    return hass.auth.async_create_access_token(refresh_token)


async def saved_devices(hass, hass_storage):
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)  # a stopping Home Assistant writes what is waiting to be saved
    await hass.async_block_till_done()
    return hass_storage[wall.STORAGE_KEY]["data"]["devices"]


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


async def test_a_device_registers_once_and_is_bound_to_the_sign_in_that_added_it(hass, hass_ws_client, hass_access_token, hass_storage):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    first = await register(client)
    assert first["success"] and first["result"] == {}, "nothing is handed to the device"
    again = await register(client)
    assert again["success"] and again["result"] == {}
    listed = (await ask(client, type=f"{DOMAIN}/wall_devices"))["result"]["devices"]
    assert [d["id"] for d in listed] == [TABLET]
    assert set(listed[0]) == {"id", "name", "kind", "os_hint", "last_seen", "settings"}
    assert listed[0]["last_seen"] and listed[0]["settings"] == DEFAULTS
    assert listed[0]["name"] == "Android tablet" and listed[0]["kind"] == "tablet" and listed[0]["os_hint"] == "android"
    assert hass.data[wall.WALL_KEY].owns(TABLET, login_of(hass, hass_access_token))
    assert (await saved_devices(hass, hass_storage))[0]["session"] == login_of(hass, hass_access_token), "kept in the integration's file"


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


async def test_a_device_changes_its_own_settings_from_the_sign_in_that_registered_it(
    hass, hass_ws_client, hass_read_only_user, hass_read_only_access_token
):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    assert (await register(reader))["success"]
    same = await hass_ws_client(hass, hass_read_only_access_token)  # a second dashboard on the device: the same sign-in
    ok = await ask(same, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"on": True, "screen": "weather"}, name="Hall")
    assert ok["success"] and ok["result"]["device"]["settings"]["screen"] == "weather" and ok["result"]["device"]["name"] == "Hall"
    elsewhere = await hass_ws_client(hass, await another_login(hass, hass_read_only_user))  # the same user signed in on another device
    refused = await ask(elsewhere, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"on": False})
    assert not refused["success"] and refused["error"]["code"] == "unauthorized"
    stale = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, secret="x" * 43, settings={"on": False})
    assert not stale["success"] and stale["error"]["code"] == "invalid_format", "there is no secret to send any more"
    listed = (await ask(reader, type=f"{DOMAIN}/wall_devices"))["result"]["devices"][0]
    assert listed["settings"]["on"] is True, "neither refused change was made"


async def test_an_administrator_changes_any_device_from_any_sign_in(hass, hass_ws_client, hass_read_only_access_token):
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


async def test_restore_keeps_the_sign_in_of_devices_that_exist_and_adds_others_bound_to_none(
    hass, hass_ws_client, hass_read_only_access_token
):
    await setup_home_control(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    assert (await register(reader))["success"]
    admin = await hass_ws_client(hass)
    backup = [
        {"id": TABLET, "name": "Hall", "kind": "tablet", "os_hint": "android", "settings": {"on": True, "screen": "weather"}},
        {"id": PHONE, "name": "Kitchen phone", "kind": "phone", "os_hint": "ios", "settings": {"on": True}, "session": "f" * 32},
    ]
    restored = await ask(admin, type=f"{DOMAIN}/wall_restore", devices=backup)
    assert restored["success"] and [d["id"] for d in restored["result"]["devices"]] == [TABLET, PHONE]
    own = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"on": False})
    assert own["success"], "the device that existed is still bound to the sign-in that registered it"
    keeper = hass.data[wall.WALL_KEY]
    assert not keeper.owns(PHONE, "f" * 32), "a sign-in named in the file is never taken"
    refused = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=PHONE, settings={"on": False})
    assert not refused["success"] and refused["error"]["code"] == "unauthorized"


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


async def test_the_store_survives_a_restart(hass, hass_ws_client, hass_access_token, hass_storage):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    await register(client)
    await ask(client, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"screen": "photos"})
    assert (await saved_devices(hass, hass_storage))[0]["settings"]["screen"] == "photos"
    keeper = wall.WallDevices(hass, Store(hass, wall.STORAGE_VERSION, wall.STORAGE_KEY))
    await keeper.async_load()
    assert keeper.devices()[0]["settings"]["screen"] == "photos"
    assert keeper.owns(TABLET, login_of(hass, hass_access_token)), "and the sign-in it is bound to"


async def test_there_is_a_limit_of_fifty_devices(hass, hass_ws_client):
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    for i in range(50):
        assert (await register(client, device_id=f"{i:024x}"))["success"]
    over = await register(client, device_id="f" * 24)
    assert not over["success"] and over["error"]["code"] == "too_many"


async def test_a_restored_device_is_bound_only_by_an_administrators_registration(
    hass, hass_ws_client, hass_access_token, hass_read_only_access_token
):
    """A device restored from a backup is bound to no sign-in: one signed-in user who is not an administrator, who can read its id in the
    list, must not bind it to their own sign-in (they could then change its settings); an administrator, on the device itself, does."""
    await setup_home_control(hass)
    admin = await hass_ws_client(hass)
    backup = [{"id": PHONE, "name": "Kitchen phone", "kind": "phone", "os_hint": "ios", "last_seen": "2030-01-01T00:00:00+00:00"}]
    assert (await ask(admin, type=f"{DOMAIN}/wall_restore", devices=backup))["success"]
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    touched = await register(reader, device_id=PHONE)
    assert touched["success"] and touched["result"] == {}
    listed = (await ask(reader, type=f"{DOMAIN}/wall_devices"))["result"]["devices"][0]
    assert listed["last_seen"] != "2030-01-01T00:00:00+00:00", "the touch still counts as seen"
    assert listed["name"] == "Kitchen phone" and listed["kind"] == "phone" and listed["settings"] == DEFAULTS, "nothing else changed"
    refused = await ask(reader, type=f"{DOMAIN}/wall_set", device_id=PHONE, settings={"presence": True})
    assert not refused["success"] and refused["error"]["code"] == "unauthorized"
    keeper = hass.data[wall.WALL_KEY]
    assert not keeper.owns(PHONE, login_of(hass, hass_read_only_access_token))
    assert (await register(admin, device_id=PHONE))["result"] == {}
    assert keeper.owns(PHONE, login_of(hass, hass_access_token)), "bound to the administrator's sign-in on it"


async def test_an_administrators_registration_binds_the_device_again_and_another_users_does_not(
    hass, hass_ws_client, hass_access_token, hass_read_only_user, hass_read_only_access_token
):
    """After signing out and in again on a device, its sign-in is new: a registration from it binds the device again only when an
    administrator is signed in, so nobody can take over a device whose id they read in the list."""
    await setup_home_control(hass)
    first = await hass_ws_client(hass, hass_read_only_access_token)
    assert (await register(first))["success"]
    again = await hass_ws_client(hass, await another_login(hass, hass_read_only_user))
    touched = await register(again)
    assert touched["success"] and touched["result"] == {}
    refused = await ask(again, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"max": 20})
    assert not refused["success"] and refused["error"]["code"] == "unauthorized", "a user's new sign-in does not take the device"
    assert (await ask(first, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"max": 30}))["success"], "the first still has it"
    admin = await hass_ws_client(hass)
    assert (await register(admin))["result"] == {}
    keeper = hass.data[wall.WALL_KEY]
    assert keeper.owns(TABLET, login_of(hass, hass_access_token))
    after = await ask(first, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"max": 40})
    assert not after["success"] and after["error"]["code"] == "unauthorized", "an administrator's registration moved it to their sign-in"


async def test_no_answer_shows_the_sign_in_a_device_is_bound_to(hass, hass_ws_client, hass_access_token, hass_read_only_access_token):
    await setup_home_control(hass)
    watcher = await hass_ws_client(hass)
    await watcher.send_json_auto_id({"type": f"{DOMAIN}/wall_subscribe"})
    assert (await watcher.receive_json(timeout=5))["success"]
    answers = [await watcher.receive_json(timeout=5)]
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    answers.append(await register(reader))
    answers.append(await watcher.receive_json(timeout=5))
    answers.append(await ask(reader, type=f"{DOMAIN}/wall_devices"))
    answers.append(await ask(reader, type=f"{DOMAIN}/wall_set", device_id=TABLET, settings={"idle": 300}))
    answers.append(await watcher.receive_json(timeout=5))
    admin = await hass_ws_client(hass)
    answers.append(await register(admin, device_id=PHONE))
    answers.append(await watcher.receive_json(timeout=5))
    answers.append(await ask(admin, type=f"{DOMAIN}/wall_set", device_id=PHONE, settings={"idle": 600}))
    answers.append(await watcher.receive_json(timeout=5))
    backup = [{"id": TABLET, "name": "Hall"}, {"id": PHONE, "name": "Kitchen phone"}]
    answers.append(await ask(admin, type=f"{DOMAIN}/wall_restore", devices=backup))
    answers.append(await watcher.receive_json(timeout=5))
    answers.append(await ask(admin, type=f"{DOMAIN}/wall_devices"))
    assert all(a.get("success", True) for a in answers)
    assert [d["id"] for d in answers[-1]["result"]["devices"]] == [TABLET, PHONE]
    keeper = hass.data[wall.WALL_KEY]
    reader_login, admin_login = login_of(hass, hass_read_only_access_token), login_of(hass, hass_access_token)
    assert keeper.owns(TABLET, reader_login) and keeper.owns(PHONE, admin_login), "both devices are bound"
    text = json.dumps(answers)
    assert reader_login not in text and admin_login not in text
    assert "session" not in text and "secret" not in text


async def test_an_old_secret_hash_is_dropped_on_load(hass, hass_ws_client, hass_storage):
    """Before devices were bound to a sign-in they had a secret's hash: it is not kept, shown or written again."""
    hass_storage[wall.STORAGE_KEY] = {
        "version": wall.STORAGE_VERSION,
        "minor_version": 1,
        "key": wall.STORAGE_KEY,
        "data": {"devices": [{"id": TABLET, "name": "Hall", "kind": "tablet", "os_hint": "android", "secret_hash": "f" * 64}]},
    }
    await setup_home_control(hass)
    client = await hass_ws_client(hass)
    listed = (await ask(client, type=f"{DOMAIN}/wall_devices"))["result"]["devices"]
    assert [d["id"] for d in listed] == [TABLET] and "secret" not in json.dumps(listed)
    saved = await saved_devices(hass, hass_storage)
    assert [d["id"] for d in saved] == [TABLET] and "secret_hash" not in saved[0], "the file is written again without it"


@pytest.mark.parametrize(
    ("given", "kept"),
    [
        ("binary_sensor.hall_motion", "binary_sensor.hall_motion"),
        ("sensor.hall_motion", ""),
        ("binary_sensor.Hall", ""),
        ("binary_sensor.x\n", ""),
        (5, ""),
        (None, ""),
    ],
)
def test_the_sensor_that_says_whether_someone_is_there_is_a_binary_sensor(given, kept):
    assert wall.clean_settings({"sensor": given})["sensor"] == kept
