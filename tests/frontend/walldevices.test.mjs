// SPDX-License-Identifier: GPL-3.0-or-later
// Wall devices on the dashboard (decision D-79): the device's own id (and nothing else kept on it), its kind from the user agent, settings
// cleaned as the integration cleans them, registration only when wall mode is switched on, and changes pushed by the integration.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const plain = (value) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
};

const DEFAULTS = {
  on: false, idle: 120, screen: "clock", weather: "", protect: true, auto: true, max: 80, level: 60, button: false, full: false,
  app: "", os: "", light: "", presence: false, sensor: "", off_after: 600, dim_night: true, calib: null,
};

/* app/walldevices.js on a pretend page: a shared local storage (two dashboards on one device share it), and a pretend integration. */
function device(storage = new Map(), store = { devices: [] }) {
  const calls = [];
  const subscribers = [];
  /* the list as the integration sends it: never the sign-in a device is bound to */
  const listed = () => plain(store.devices);
  const push = () => subscribers.forEach((cb) => cb({ devices: listed() }));
  const HA = {
    wall: {
      devices: () => Promise.resolve({ devices: listed() }),
      subscribe: (cb) => { subscribers.push(cb); cb({ devices: listed() }); return Promise.resolve(() => {}); },
      /* as wall.py: a new device is added (bound to the sign-in, which stays in the integration); every call touches last_seen; nothing comes back */
      register: (id, name, kind, os, seed, ...extra) => {
        calls.push(["register", id, name, kind, os, plain(seed), extra]);
        let d = store.devices.find((x) => x.id === id);
        if (!d) { d = { id, name, kind, os_hint: os, last_seen: "now", settings: { ...DEFAULTS, ...seed, on: false } }; store.devices.push(d); }
        d.last_seen = "seen " + calls.length;
        push();
        return Promise.resolve({});
      },
      set: (id, patch, ...extra) => {
        calls.push(["set", id, plain(patch), extra]);
        const d = store.devices.find((x) => x.id === id);
        Object.assign(d.settings, patch.settings || {});
        if (patch.name) d.name = patch.name;
        push();
        return Promise.resolve({ device: plain(d) });
      },
    },
  };
  const sandbox = {
    HA,
    window: { HA },
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131 Safari/537.36", maxTouchPoints: 5 },
    crypto: { getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 255; return a; } },
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) },
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("walldevices.js", APP), "utf8"), sandbox);
  return { sandbox, calls, store, storage, push };
}

const UA = {
  ipad: ["Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15", 5],
  ipadDesktop: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15", 5],
  iphone: ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148", 5],
  androidPhone: ["Mozilla/5.0 (Linux; Android 14; SM-A256E) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36", 5],
  androidTablet: ["Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131 Safari/537.36", 5],
  desktop: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36", 0],
};

test("kind is told from the user agent", () => {
  const { sandbox } = device();
  const kind = (k) => plain(sandbox.wallKind(UA[k][0], UA[k][1]));
  assert.deepEqual(kind("ipad"), { kind: "tablet", os_hint: "ios", name: "iPad" });
  assert.deepEqual(kind("ipadDesktop"), { kind: "tablet", os_hint: "ios", name: "iPad" });
  assert.deepEqual(kind("iphone"), { kind: "phone", os_hint: "ios", name: "iPhone" });
  assert.deepEqual(kind("androidPhone"), { kind: "phone", os_hint: "android", name: "Android phone" });
  assert.deepEqual(kind("androidTablet"), { kind: "tablet", os_hint: "android", name: "Android tablet" });
  assert.deepEqual(kind("desktop"), { kind: "browser", os_hint: "other", name: "Browser" });
});

test("settings are cleaned like the integration cleans them", () => {
  const { sandbox } = device();
  assert.deepEqual(plain(sandbox.wallClean({ idle: 61, screen: "x", max: 900, app: "notify.evil", calib: { min: 2 }, extra: 1 })), DEFAULTS);
  assert.deepEqual(plain(sandbox.wallClean("nonsense")), DEFAULTS);
  assert.deepEqual(
    plain(sandbox.wallClean({ idle: 300, screen: "photos_clock", max: 50, app: "mobile_app_tab", os: "android", light: "sensor.tab_light_sensor" })),
    { ...DEFAULTS, idle: 300, screen: "photos_clock", max: 50, app: "mobile_app_tab", os: "android", light: "sensor.tab_light_sensor" }
  );
  const calib = { min: 0.2, x0: 0.3, x1: 0.6, y0: 0.1, y1: 0.5, at: "2026-12-21T12:00:00Z" };
  assert.deepEqual(plain(sandbox.wallClean({ calib }).calib), calib);
  assert.equal(sandbox.wallClean({ calib: { ...calib, x0: 0.7 } }).calib, null);
  assert.equal(sandbox.wallClean({ weather: "light.kitchen" }).weather, "");
  assert.equal(sandbox.wallClean({ level: true }).level, 60);
});

test("off_after is any whole minute from 1 to 60, kept in seconds, as the integration keeps it", () => {
  const { sandbox } = device();
  for (const seconds of [60, 120, 420, 600, 1800, 3540, 3600]) assert.equal(sandbox.wallClean({ off_after: seconds }).off_after, seconds);
  for (const wrong of [0, 30, 90, 599, 3660, 7200, -60, 600.5, "600", true, null, NaN, Infinity])
    assert.equal(sandbox.wallClean({ off_after: wrong }).off_after, 600, String(wrong));
});

test("the seed carries the old account choices but never turns wall mode on", () => {
  const { sandbox } = device();
  const seed = plain(sandbox.wallSeed({ wall: true, wallIdle: 300, wallMode: "photo", wallDim: false }));
  assert.equal(seed.idle, 300);
  assert.equal(seed.screen, "photos_clock");
  assert.equal(seed.dim_night, false);
  assert.equal(seed.on, false);
  assert.equal(sandbox.wallSeed({ wallMode: "clock" }).screen, "clock");
});

test("an unregistered device does not register on boot, and shows defaults", async () => {
  const d = device();
  await d.sandbox.wallDevicesBoot();
  assert.equal(d.calls.filter((c) => c[0] === "register").length, 0);
  assert.deepEqual(plain(d.sandbox.wallMine()), DEFAULTS);
  assert.match(JSON.parse(d.storage.get("hc_wall_device")).id, /^[a-z0-9]{24}$/);
});

test("switching wall mode on registers once and keeps only the device's id", async () => {
  const d = device();
  await d.sandbox.wallDevicesBoot();
  await d.sandbox.wallRegister({ wallIdle: 300 });
  await d.sandbox.wallRegister({});
  const registers = d.calls.filter((c) => c[0] === "register");
  assert.equal(registers.length, 1);
  assert.equal(registers[0][2], "Android tablet");
  assert.equal(registers[0][5].idle, 300);
  assert.deepEqual(registers[0][6], [], "nothing but the device is sent");
  assert.deepEqual(JSON.parse(d.storage.get("hc_wall_device")), { id: d.sandbox.WALLDEV.id }, "no secret is kept on the device");
  assert.equal("secret" in d.sandbox.WALLDEV, false);
  assert.equal(d.sandbox.wallMine().idle, 300);
});

test("a second dashboard on the same device uses the same id and does not register again", async () => {
  const storage = new Map();
  const store = { devices: [] };
  const first = device(storage, store);
  await first.sandbox.wallDevicesBoot();
  await first.sandbox.wallRegister({});
  const second = device(storage, store);
  await second.sandbox.wallDevicesBoot();
  await second.sandbox.wallRegister({});
  assert.equal(second.sandbox.WALLDEV.id, first.sandbox.WALLDEV.id);
  assert.equal(second.calls.filter((c) => c[0] === "register").length, 1, "only the touch of its boot");
  assert.equal(store.devices.length, 1, "no second device");
  assert.deepEqual(JSON.parse(storage.get("hc_wall_device")), { id: first.sandbox.WALLDEV.id }, "only the shared id");
});

test("a stale id unknown to the integration registers again", async () => {
  const storage = new Map([["hc_wall_device", JSON.stringify({ id: "ffffffffffffffffffffffff", secret: "old" })]]);
  const d = device(storage);
  await d.sandbox.wallDevicesBoot();
  assert.deepEqual(plain(d.sandbox.wallMine()), DEFAULTS);
  await d.sandbox.wallRegister({});
  assert.equal(d.calls.filter((c) => c[0] === "register").length, 1);
  assert.deepEqual(JSON.parse(storage.get("hc_wall_device")), { id: "ffffffffffffffffffffffff" });
});

test("broken local storage makes a fresh id instead of failing", async () => {
  const d = device(new Map([["hc_wall_device", "{not json"]]));
  await d.sandbox.wallDevicesBoot();
  assert.match(d.sandbox.WALLDEV.id, /^[a-z0-9]{24}$/);
});

test("a change pushed by the integration reaches wallMine and the listeners, cleaned", async () => {
  const d = device();
  await d.sandbox.wallDevicesBoot();
  await d.sandbox.wallRegister({});
  let heard = 0;
  d.sandbox.wallOnChange(() => heard++);
  const me = d.store.devices[0];
  me.settings = { ...me.settings, screen: "weather", max: 9000, mystery: 1 };
  d.push();
  assert.equal(heard, 1);
  assert.equal(d.sandbox.wallMine().screen, "weather");
  assert.equal(d.sandbox.wallMine().max, 80);
  assert.equal("mystery" in d.sandbox.wallMine(), false);
});

test("this device and another device both save without a secret", async () => {
  const d = device();
  await d.sandbox.wallDevicesBoot();
  await d.sandbox.wallRegister({});
  d.store.devices.push({ id: "0123456789abcdef01234567", name: "Phone", kind: "phone", os_hint: "ios", last_seen: "", settings: { ...DEFAULTS } });
  await d.sandbox.wallSave(d.sandbox.WALLDEV.id, { settings: { on: true } });
  await d.sandbox.wallSave("0123456789abcdef01234567", { name: "Kitchen" });
  const sets = d.calls.filter((c) => c[0] === "set");
  assert.deepEqual(sets[0][3], [], "this device sends only its id and the change");
  assert.deepEqual(sets[1][3], []);
  assert.equal(d.sandbox.wallMine().on, true);
});

test("a registered device touches its entry once at boot, so when it was last seen moves on", async () => {
  const id = "0123456789abcdef01234567";
  const storage = new Map([["hc_wall_device", JSON.stringify({ id })]]);
  const store = { devices: [{ id, name: "Hall", kind: "tablet", os_hint: "android", last_seen: "long ago", settings: { ...DEFAULTS, on: true } }] };
  const d = device(storage, store);
  await d.sandbox.wallDevicesBoot();
  await settle();
  const registers = d.calls.filter((c) => c[0] === "register");
  assert.equal(registers.length, 1, "touched at boot");
  assert.equal(registers[0][1], id);
  assert.notEqual(store.devices[0].last_seen, "long ago");
  d.push();
  d.push();
  await settle();
  assert.equal(d.calls.filter((c) => c[0] === "register").length, 1, "once per boot, not on every list");
  assert.equal(store.devices[0].name, "Hall", "nothing but last seen changes");
  assert.deepEqual(JSON.parse(storage.get("hc_wall_device")), { id });
});

test("a secret an older version kept on this device is removed at boot, and never sent", async () => {
  const id = "0123456789abcdef01234567";
  const storage = new Map([["hc_wall_device", JSON.stringify({ id, secret: "old" })]]);
  const store = { devices: [{ id, name: "Hall", kind: "tablet", os_hint: "android", last_seen: "", settings: { ...DEFAULTS, on: true } }] };
  const d = device(storage, store);
  await d.sandbox.wallDevicesBoot();
  await settle();
  assert.deepEqual(JSON.parse(storage.get("hc_wall_device")), { id }, "the same id, without the secret");
  assert.equal(d.sandbox.WALLDEV.id, id);
  assert.equal("secret" in d.sandbox.WALLDEV, false);
  assert.equal(d.calls.filter((c) => c[0] === "register").length, 1, "the touch of its boot");
  await d.sandbox.wallSave(id, { settings: { screen: "weather" } });
  assert.deepEqual(d.calls.filter((c) => c[0] === "set")[0][3], [], "its changes go without one");
});

test("an entry without a secret is left as it is at boot", async () => {
  const id = "0123456789abcdef01234567";
  const kept = JSON.stringify({ id });
  let writes = 0;
  const storage = new Map([["hc_wall_device", kept]]);
  const set = storage.set.bind(storage);
  storage.set = (k, v) => { writes++; return set(k, v); };
  const d = device(storage);
  await d.sandbox.wallDevicesBoot();
  assert.equal(writes, 0);
  assert.equal(storage.get("hc_wall_device"), kept);
});
