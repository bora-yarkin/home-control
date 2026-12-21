// SPDX-License-Identifier: GPL-3.0-or-later
// Wall mode brightness (decision D-79): the level from the room's light and presence, the page darkening, and the commands sent to the Home Assistant
// app (Android brightness 0–255, iOS kiosk_set_brightness 0–100), rate limited, with the Android setup and teardown when wall mode is switched on or off.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const plain = (value) => JSON.parse(JSON.stringify(value));

const DEFAULTS = {
  on: false, idle: 120, screen: "clock", weather: "", protect: true, auto: true, max: 80, level: 60, button: false,
  app: "", os: "", light: "", presence: false, off_after: 600, dim_night: true, calib: null,
};
const ANDROID = { ...DEFAULTS, on: true, app: "mobile_app_tab", os: "android" };
const IOS = { ...DEFAULTS, on: true, app: "mobile_app_ipad", os: "ios" };

/* app/wallbright.js on a pretend page: Home Assistant's states, a recording callService, and a clock the test moves. */
function page(states = {}, presence) {
  const calls = [];
  const HA = {
    callService: (domain, service, data) => {
      calls.push([domain, service, plain(data)]);
      return Promise.resolve();
    },
  };
  const clock = { t: 1000000 };
  const sandbox = {
    HA,
    window: { HA },
    S: (id) => states[id],
    A: (id) => (states[id] && states[id].attributes) || {},
    console,
  };
  if (presence) sandbox.PRESENCE = presence;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("wallbright.js", APP), "utf8"), sandbox);
  return { sandbox, calls, clock, now: () => clock.t };
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test("room light from lux", () => {
  const { sandbox } = page();
  near(sandbox.wallRoomLevel({ lux: 0 }), 0.1);
  near(sandbox.wallRoomLevel({ lux: 9 }), 0.4);
  near(sandbox.wallRoomLevel({ lux: 999 }), 1);
  near(sandbox.wallRoomLevel({ lux: 50000 }), 1);
  near(sandbox.wallRoomLevel({ lux: -5 }), 0.1);
});

test("room light from camera luma", () => {
  const { sandbox } = page();
  near(sandbox.wallRoomLevel({ luma: 30 }), 0.15);
  near(sandbox.wallRoomLevel({ luma: 100 }), 0.45);
  near(sandbox.wallRoomLevel({ luma: 200 }), 0.85);
});

test("room light from the sun", () => {
  const { sandbox } = page();
  near(sandbox.wallRoomLevel({ elev: -10 }), 0.15);
  near(sandbox.wallRoomLevel({ elev: 0 }), 0.45);
  near(sandbox.wallRoomLevel({ elev: 30 }), 0.85);
});

test("lux wins over luma over sun, and no reading at all leaves the level to the maximum", () => {
  const { sandbox } = page();
  near(sandbox.wallRoomLevel({ lux: 0, luma: 200, elev: 30 }), 0.1);
  near(sandbox.wallRoomLevel({ luma: 30, elev: 30 }), 0.15);
  near(sandbox.wallRoomLevel({ lux: NaN, luma: undefined, elev: -10 }), 0.15);
  near(sandbox.wallRoomLevel({}), 1);
});

test("close never exceeds the maximum", () => {
  const { sandbox } = page();
  near(sandbox.wallLevel({ ...DEFAULTS, auto: true, max: 40 }, "close", 1.0, false), 0.4);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: true, max: 80 }, "close", 0.5, false), 0.5);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: false, level: 90, max: 50 }, "close", 0.1, false), 0.5);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: false, level: 30, max: 50 }, "close", 1.0, false), 0.3);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: true, max: 50 }, "close", 0.2, false, 90), 0.5);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: true, max: 80 }, "close", 0.2, false, 70), 0.7);
});

test("room is dimmer but visible", () => {
  const { sandbox } = page();
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100 }, "room", 0.5, false), 0.2);
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100 }, "room", 0.1, false), 0.06);
});

test("nobody is black", () => {
  const { sandbox } = page();
  assert.equal(sandbox.wallLevel({ ...DEFAULTS, max: 100 }, "nobody", 1, false), 0);
  assert.equal(sandbox.wallLevel({ ...DEFAULTS, max: 100 }, "nobody", 1, false, 80), 0);
});

test("night with dim_night multiplies by 0.6", () => {
  const { sandbox } = page();
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100, dim_night: true }, "close", 0.5, true), 0.3);
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100, dim_night: false }, "close", 0.5, true), 0.5);
  near(sandbox.wallLevel({ ...DEFAULTS, auto: false, level: 50, max: 100, dim_night: true }, "close", 1, true), 0.3);
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100, dim_night: true }, "close", 0.5, false), 0.5);
  // the brightness button's value is what was just chosen: not dimmed again
  near(sandbox.wallLevel({ ...DEFAULTS, max: 100, dim_night: true }, "close", 0.5, true, 70), 0.7);
});

test("darkness with and without an app link", () => {
  const { sandbox } = page();
  assert.equal(sandbox.wallDarkness(0, true), 1);
  assert.equal(sandbox.wallDarkness(0.5, true), 0);
  assert.equal(sandbox.wallDarkness(1, true), 0);
  assert.equal(sandbox.wallDarkness(0, false), 1);
  near(sandbox.wallDarkness(0.5, false), 0.425);
  near(sandbox.wallDarkness(1, false), 0);
  near(sandbox.wallDarkness(0.2, false), 0.68);
});

test("android: right service and data", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  sender.send(0.5, ANDROID);
  assert.deepEqual(p.calls, [["notify", "mobile_app_tab", { message: "command_screen_brightness_level", data: { command: 128 } }]]);
  assert.equal(sender.last, 128);
});

test("rate limit", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  sender.send(0.5, ANDROID); // 128
  p.clock.t += 1000;
  sender.send(0.52, ANDROID); // 133: too small and too soon
  assert.equal(p.calls.length, 1);
  p.clock.t += 1000;
  sender.send(0.6, ANDROID); // 153: big enough but too soon
  assert.equal(p.calls.length, 1);
  p.clock.t += 5000;
  sender.send(0.52, ANDROID); // 133: soon enough but too small against 128
  assert.equal(p.calls.length, 1);
  sender.send(0.6, ANDROID); // 153: both
  assert.equal(p.calls.length, 2);
  assert.equal(p.calls[1][2].data.command, 153);
  p.clock.t += 100;
  sender.send(0, ANDROID); // to black: at once
  assert.equal(p.calls.length, 3);
  assert.equal(p.calls[2][2].data.command, 0);
  p.clock.t += 100;
  sender.send(0.02, ANDROID); // back from black: at once, even a small step
  assert.equal(p.calls.length, 4);
  assert.equal(p.calls[3][2].data.command, 5);
  p.clock.t += 100;
  sender.send(0.5, ANDROID); // a normal change right after: waits
  assert.equal(p.calls.length, 4);
});

test("ios: kiosk_set_brightness with level 0–100", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  sender.send(0.5, IOS);
  assert.deepEqual(p.calls, [["notify", "mobile_app_ipad", { message: "kiosk_set_brightness", data: { level: 50 } }]]);
  p.clock.t += 6000;
  sender.send(0.52, IOS); // 52: step of 2 is below 3
  assert.equal(p.calls.length, 1);
  sender.send(0.53, IOS);
  assert.equal(p.calls.length, 2);
  assert.equal(p.calls[1][2].data.level, 53);
  p.clock.t += 100;
  sender.send(0, IOS);
  assert.equal(p.calls[2][2].data.level, 0);
});

test("ios: a level of 1 is never sent, because the app reads 1 as the whole (100 %)", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  sender.send(0.01, IOS);
  assert.equal(p.calls[0][2].data.level, 2);
});

test("a new app link or system starts over and is sent at once", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  sender.send(0.5, ANDROID);
  p.clock.t += 100;
  sender.send(0.5, { ...ANDROID, app: "mobile_app_other" });
  assert.equal(p.calls.length, 2);
  assert.equal(p.calls[1][1], "mobile_app_other");
});

test("a failed send is tried again on a later send, not lost", async () => {
  const p = page();
  let fail = true;
  p.sandbox.window.HA.callService = (domain, service, data) => {
    p.calls.push([domain, service, plain(data)]);
    return fail ? Promise.reject(new Error("no such service")) : Promise.resolve();
  };
  const sender = p.sandbox.wallSender(p.now);
  await assert.rejects(sender.send(0.5, ANDROID));
  assert.equal(sender.last, null);
  fail = false;
  p.clock.t += 1000;
  sender.send(0.5, ANDROID); // too soon after the failed try
  assert.equal(p.calls.length, 1);
  p.clock.t += 5000;
  await sender.send(0.5, ANDROID);
  assert.equal(p.calls.length, 2);
  assert.equal(sender.last, 128);
});

test("setup and teardown on android", () => {
  const p = page();
  p.sandbox.wallDeviceSetup(ANDROID, true);
  assert.deepEqual(p.calls, [
    ["notify", "mobile_app_tab", { message: "command_auto_screen_brightness", data: { command: "turn_off" } }],
    ["notify", "mobile_app_tab", { message: "command_screen_on", data: { command: "keep_screen_on" } }],
  ]);
  p.calls.length = 0;
  p.sandbox.wallDeviceSetup(ANDROID, false);
  assert.deepEqual(p.calls, [
    ["notify", "mobile_app_tab", { message: "command_auto_screen_brightness", data: { command: "turn_on" } }],
    ["notify", "mobile_app_tab", { message: "command_screen_on" }],
  ]);
  p.calls.length = 0;
  p.sandbox.wallDeviceSetup({ ...ANDROID, app: "" }, true);
  p.sandbox.wallDeviceSetup({ ...ANDROID, os: "" }, false);
  assert.equal(p.calls.length, 0, "no app link: nothing");
});

test("iOS has nothing to set up; its teardown sets the screen to the device's Maximum, which wall mode may have left at its lowest", () => {
  const p = page();
  p.sandbox.wallDeviceSetup(IOS, true);
  assert.equal(p.calls.length, 0);
  p.sandbox.wallDeviceSetup({ ...IOS, max: 70 }, false);
  assert.deepEqual(p.calls, [["notify", IOS.app, { message: "kiosk_set_brightness", data: { level: 70 } }]]);
});

test("no app link sends nothing", () => {
  const p = page();
  const sender = p.sandbox.wallSender(p.now);
  assert.equal(sender.send(0.5, { ...DEFAULTS, on: true }), null);
  assert.equal(sender.send(0, { ...DEFAULTS, on: true, os: "android" }), null);
  assert.equal(sender.send(0, { ...DEFAULTS, on: true, app: "mobile_app_tab" }), null);
  assert.equal(p.calls.length, 0);
});

test("wallLight reads the light sensor, the camera and the sun", () => {
  const states = {
    "sensor.tab_light": { state: "42.5", attributes: {} },
    "sun.sun": { state: "above_horizon", attributes: { elevation: 12.3 } },
  };
  const camera = { state: "room", available: true, luma: 90, reason: "" };
  const withAll = page(states, camera).sandbox;
  assert.deepEqual(plain(withAll.wallLight({ ...DEFAULTS, light: "sensor.tab_light", presence: true })), { lux: 42.5, luma: 90, elev: 12.3 });
  assert.deepEqual(plain(withAll.wallLight({ ...DEFAULTS, presence: false })), { elev: 12.3 });

  const broken = page({ "sensor.tab_light": { state: "unavailable", attributes: {} } }, { ...camera, available: false }).sandbox;
  assert.deepEqual(plain(broken.wallLight({ ...DEFAULTS, light: "sensor.tab_light", presence: true })), {});

  const noPresenceModule = page({}).sandbox;
  assert.deepEqual(plain(noPresenceModule.wallLight({ ...DEFAULTS, light: "sensor.gone", presence: true })), {});
});
