// SPDX-License-Identifier: GPL-3.0-or-later
// Settings → Wall mode (decision D-79): the list of wall devices (This device first and always; the others for an administrator only) and a page for
// each device with the rows of the design, saved through wallSave; registration when wall mode is first switched on on this device; the Home Assistant
// app picker; the presence rows; the calibration kept when a new one saw no face; Remove for an administrator on another device's page. The real
// walldevices.js and wall.js with stand-ins for the shared rows that record what they were given. Every name here is invented.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
};

const ME = "abcdef0123456789abcdef01";
const OTHER = "0123456789abcdef01234567";
const DEFAULTS = {
  on: false, idle: 120, screen: "clock", weather: "", protect: true, auto: true, max: 80, level: 60, button: false, full: false,
  app: "", os: "", light: "", presence: false, sensor: "", off_after: 600, dim_night: true, calib: null,
};
const CALIB = { min: 0.2, x0: 0.3, x1: 0.6, y0: 0.1, y1: 0.5, at: "2030-01-09T10:00:00.000Z" };

/* A recorded row: what kind of shared piece it is, its name and what it was given. */
class Row {
  constructor(kind, name, o = {}) {
    this.kind = kind;
    this.name = name;
    this.o = o;
    this.children = [];
    this.parentNode = null;
    this.isConnected = true;
  }
  appendChild(c) {
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  contains() {
    return false;
  }
  setAttribute() {}
  addEventListener() {}
}

function settingsPage({ me = null, others = [], admin = true, states = {}, services = {}, entities = {}, devices = {}, presence = { available: false, reason: "off" }, prefs = {}, photos = [], camera = true, user = "", inside = true } = {}) {
  const log = { sets: [], registers: [], removed: [], popups: [], toasts: [], confirms: [], calibrate: [], back: 0, closed: 0 };
  const store = { devices: [] };
  if (me) store.devices.push({ id: ME, name: "Android tablet", kind: "tablet", os_hint: "android", last_seen: "2030-01-10T11:00:00Z", settings: { ...DEFAULTS, ...me } });
  others.forEach((d) => store.devices.push({ last_seen: "2030-01-10T11:50:00Z", kind: "phone", os_hint: "ios", ...d, settings: { ...DEFAULTS, ...d.settings } }));
  const subscribers = [];
  const push = () => subscribers.forEach((cb) => cb({ devices: plain(store.devices) }));
  const HA = {
    wall: {
      devices: () => Promise.resolve({ devices: plain(store.devices) }),
      subscribe: (cb) => {
        subscribers.push(cb);
        cb({ devices: plain(store.devices) });
        return Promise.resolve(() => {});
      },
      /* as the integration: a new device is added; one that is listed is only seen now (the page's touch at boot); nothing comes back */
      register: (id, name, kind, os, seed) => {
        log.registers.push({ id, name, seed: plain(seed) });
        const known = store.devices.find((x) => x.id === id);
        if (known) known.last_seen = "now";
        else store.devices.push({ id, name, kind, os_hint: os, last_seen: "now", settings: { ...DEFAULTS, ...seed, on: false } });
        push();
        return Promise.resolve({});
      },
      set: (id, patch, ...extra) => {
        log.sets.push({ id, patch: plain(patch), extra });
        const d = store.devices.find((x) => x.id === id);
        if (!d) return Promise.reject({ code: "not_found" });
        Object.assign(d.settings, patch.settings || {});
        if (patch.name) d.name = patch.name;
        push();
        return Promise.resolve({ device: plain(d) });
      },
      remove: (id) => {
        log.removed.push(id);
        return Promise.resolve({});
      },
    },
  };
  const storage = new Map([["hc_wall_device", JSON.stringify({ id: ME })]]);
  const row = (kind) => (name, o) => new Row(kind, name, o);
  const sandbox = {
    window: { HA },
    wallHost: () => inside,
    document: { activeElement: null, createElement: () => new Row("el", "") },
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131 Safari/537.36", maxTouchPoints: 5, mediaDevices: camera ? { getUserMedia() {} } : undefined },
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) },
    crypto: { getRandomValues: (a) => a },
    Math, JSON, Object, Array, Number, String, isFinite, isNaN, Promise, Date, console,
    POPUP_DEFS: {},
    ISADMIN: admin,
    WALL_OLDPREFS: prefs,
    STORE: { cfg: { wallPhotos: photos, wallOff: [] } },
    PRESENCE: { state: "room", luma: null, ...presence },
    _T: (k, o) => (o ? k + JSON.stringify(o) : k),
    LOC: () => "en-GB",
    mk: (t, c) => new Row("el", c || ""),
    svg: () => "",
    pill: (icon, name, o) => Object.assign(new Row("pill", name, o), { icon }),
    sep: (name) => new Row("sep", name),
    hintRow: (text) => new Row("hint", text),
    textRow: (icon, ph, val, onChange) => new Row("text", ph, { val, onChange }),
    sliderRow: (o) => new Row("slider", o.name, o),
    dropRow: (label, opts, cur, pick, icon, fmt) => new Row("drop", label, { opts, cur, pick, fmt }),
    optRow: (label, opts, cur, pick, icon, fmt) => new Row("opt", label, { opts, cur, pick, fmt }),
    segField: (parent, label, opts, cur, pick) => parent.appendChild(new Row("seg", label, { opts, cur, pick })),
    /* a fold, open: its heading and then what is in it */
    foldBlock: (box, key, title, count, build) => {
      box.appendChild(new Row("fold", title, { key, count }));
      build(box);
    },
    redrawBox: (box, draw) => {
      box.children = [];
      draw();
    },
    cntS: (n) => String(n),
    toast: (m) => log.toasts.push(m),
    confirmDlg: (text, fn, label) => log.confirms.push({ text, fn, label }),
    showPopup: (key, push) => log.popups.push([key, push]),
    closeSheet: () => log.closed++,
    backStep: () => log.back++,
    setTimeout: () => 0,
    entName: (id) => (states[id] && states[id].attributes.friendly_name) || id,
    ago2: () => "10 min ago",
    presenceReasonText: (r) => (r && r !== "off" ? "reason:" + r : ""),
    presenceCalibrate: (s, done) => log.calibrate.push({ s: plain(s), done }),
  };
  sandbox.H = () => ({ states, services, entities, devices, user: { name: user } });
  sandbox.S = (id) => states[id];
  sandbox.A = (id) => (states[id] && states[id].attributes) || {};
  vm.createContext(sandbox);
  for (const f of ["walldevices.js", "wall.js"]) vm.runInContext(read(f), sandbox, { filename: f });
  const list = () => {
    const b = new Row("body", "");
    sandbox.wallSettings(b);
    return b.children[0].children;
  };
  const devicePage = (id) => {
    const b = new Row("body", "");
    sandbox.wallDevicePage(b, id);
    return { rows: () => b.children[0].children, box: b.children[0] };
  };
  const named = (rows, name) => rows.filter((r) => r.name === name)[0];
  return { sandbox, log, store, push, list, devicePage, named, boot: async () => { await sandbox.wallDevicesBoot(); await settle(); } };
}

const sub = (r) => (r.o.sub ? r.o.sub() : "");

test("This device is listed first and always, registered or not; the others follow for an administrator, with their kind and when they were last seen", async () => {
  const p = settingsPage({ others: [{ id: OTHER, name: "Kitchen phone", settings: { on: true, screen: "weather" } }] });
  await p.boot();
  const rows = p.list();
  assert.equal(rows[0].name, "wall_this_device");
  assert.equal(sub(rows[0]), "off", "not registered: Off");
  assert.equal(rows[1].kind, "sep");
  assert.equal(rows[2].name, "Kitchen phone");
  assert.equal(sub(rows[2]), 'weather · wall_kind_phone · wall_seen{"x":"10 min ago"}');
  rows[2].o.tap();
  assert.deepEqual(p.log.popups.at(-1), ["stg-walldev:" + OTHER, true], "its page opens in the same sheet");
  rows[0].o.tap();
  assert.deepEqual(p.log.popups.at(-1), ["stg-walldev:" + ME, true]);

  const on = settingsPage({ me: { on: true, screen: "photos_clock" } });
  await on.boot();
  assert.equal(sub(on.list()[0]), "wall_scr_photos_clock", "the screen it shows");
  assert.equal(on.list().length, 1, "no other device: no heading");
});

test("a non-administrator sees only This device, and no other device's page", async () => {
  const p = settingsPage({ admin: false, me: { on: true }, others: [{ id: OTHER, name: "Kitchen phone" }] });
  await p.boot();
  assert.deepEqual(p.list().map((r) => r.name), ["wall_this_device"]);
  const page = p.devicePage(OTHER).rows();
  assert.deepEqual(page.map((r) => r.name), ["wall_device_gone"]);
});

test("switching wall mode on for this device registers it with the account's old choices, then turns it on", async () => {
  const p = settingsPage({ prefs: { wallIdle: 300, wallMode: "photo", wallDim: false } });
  await p.boot();
  const page = p.devicePage(ME);
  assert.deepEqual(page.rows().map((r) => r.name), ["wall_mode"], "off and unregistered: only the switch");
  await p.named(page.rows(), "wall_mode").o.tap();
  await settle();
  assert.equal(p.log.registers.length, 1);
  assert.equal(p.log.registers[0].id, ME);
  assert.deepEqual([p.log.registers[0].seed.idle, p.log.registers[0].seed.screen, p.log.registers[0].seed.dim_night], [300, "photos_clock", false]);
  assert.deepEqual(p.log.sets, [{ id: ME, patch: { settings: { on: true } }, extra: [] }]);
  assert.equal(p.sandbox.wallMine().on, true);
  assert.equal(p.sandbox.wallMine().idle, 300);
});

test("the device page has the rows of the design in order, and each saves its own change", async () => {
  const states = { "weather.home": { state: "sunny", attributes: { friendly_name: "Home" } }, "weather.cabin": { state: "rainy", attributes: { friendly_name: "Cabin" } } };
  const p = settingsPage({ me: { on: true, screen: "clock" }, states });
  await p.boot();
  const page = p.devicePage(ME);
  const names = page.rows().map((r) => r.name);
  assert.deepEqual(names, [
    "wall_mode", "preview_wall_mode",
    "wall_sec_shows", "wall_screen", "weather", "wall_full",
    "wall_sec_when", "wall_start_after", "wall_who", "wall_app_motion",
    "brightness", "wall_auto_sub", "wall_max", "dim_at_night",
    "more", "wall_protect", "wall_button", "device_name",
  ]);
  const save = async (name, act) => {
    p.log.sets.length = 0;
    act(p.named(page.rows(), name));
    await settle();
    return p.log.sets.map((s) => s.patch);
  };
  assert.deepEqual(await save("device_name", (r) => r.o.onChange("Hall tablet")), [{ name: "Hall tablet" }]);
  assert.deepEqual(await save("wall_start_after", (r) => r.o.pick("300")), [{ settings: { idle: 300 } }]);
  assert.deepEqual(await save("wall_screen", (r) => r.o.pick("weather")), [{ settings: { screen: "weather" } }]);
  const weather = p.named(page.rows(), "weather");
  assert.deepEqual(plain(weather.o.opts), ["", "weather.cabin", "weather.home"]);
  assert.equal(weather.o.fmt(""), "default");
  assert.equal(weather.o.fmt("weather.home"), "Home");
  assert.deepEqual(await save("weather", (r) => r.o.pick("weather.cabin")), [{ settings: { weather: "weather.cabin" } }]);
  assert.deepEqual(await save("wall_full", (r) => r.o.tap()), [{ settings: { full: true } }]);
  assert.deepEqual(await save("wall_protect", (r) => r.o.tap()), [{ settings: { protect: false } }]);
  assert.deepEqual(await save("wall_max", (r) => r.o.commit(55)), [{ settings: { max: 55 } }]);
  assert.deepEqual(await save("wall_button", (r) => r.o.tap()), [{ settings: { button: true } }]);
  assert.deepEqual(await save("dim_at_night", (r) => r.o.tap()), [{ settings: { dim_night: false } }]);
  assert.deepEqual(await save("wall_auto_sub", (r) => r.o.pick("fixed")), [{ settings: { auto: false } }]);
  assert.equal(p.named(page.rows(), "wall_max"), undefined, "Maximum is the automatic brightness's");
  const level = page.rows().find((r) => r.name === "brightness" && r.kind === "slider");
  assert.equal(level.o.get(), 55, "never more than Maximum allows now");
  p.log.sets.length = 0;
  level.o.commit(30);
  await settle();
  assert.deepEqual(p.log.sets.map((s) => s.patch), [{ settings: { level: 30, max: 55 } }]);
  level.o.commit(90);
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { level: 90, max: 90 } }, "Maximum does not hold a fixed brightness down");
  p.log.sets.length = 1;
  assert.ok(p.log.sets.length === 1 && p.log.sets[0].extra.length === 0, "this device sends no secret");
  p.named(page.rows(), "preview_wall_mode").o.tap();
  assert.equal(p.log.closed, 1, "the preview closes Settings first");
});

test("the photo screens show the gallery to an administrator, and the weather row only where weather is shown", async () => {
  const photo = "data:image/jpeg;base64,AAAA";
  const admin = settingsPage({ me: { on: true, screen: "photos_clock" }, photos: [photo] });
  await admin.boot();
  const rows = admin.devicePage(ME).rows();
  const at = rows.findIndex((r) => r.name === "screensaver_photos");
  assert.ok(at > rows.findIndex((r) => r.name === "wall_screen") && at < rows.findIndex((r) => r.name === "wall_sec_when"), "with what it shows");
  assert.ok(rows[at + 1].children[0].children.some((r) => r.name === "upload_a_photo"), "the gallery itself (wallPhotosPage)");
  assert.equal(admin.named(rows, "weather"), undefined, "photos and the clock show no weather");
  const user = settingsPage({ admin: false, me: { on: true, screen: "photos" } });
  await user.boot();
  const urows = user.devicePage(ME).rows();
  assert.equal(user.named(urows, "screensaver_photos"), undefined, "not for a non-administrator");
  assert.ok(user.named(urows, "no_photos_are_set_up_yet_so_the_cloc"), "but the hint that the clock shows meanwhile");
});

const APPS = {
  services: { notify: { mobile_app_hall_tablet: {}, mobile_app_my_ipad: {}, mobile_app_robins_ipad: {}, mobile_app_robin_iphone: {}, persistent_notification: {} } },
  devices: {
    d1: { id: "d1", name: "Hall Tablet", manufacturer: "samsung", model: "SM-X710" },
    d2: { id: "d2", name: "My iPad", name_by_user: "Wall iPad", manufacturer: "Apple", model: "iPad13,1" },
    d3: { id: "d3", name: "Robin’s iPad", manufacturer: "Apple", model: "iPad8,2" },
    d4: { id: "d4", name: "Robin iPhone", manufacturer: "Apple", model: "iPhone16,2" },
  },
  entities: {
    "sensor.hall_tablet_light_sensor": { device_id: "d1", platform: "mobile_app" },
    "sensor.my_ipad_battery_level": { device_id: "d2", platform: "mobile_app" },
    "binary_sensor.robins_ipad_camera_motion": { device_id: "d3", platform: "mobile_app" },
    "binary_sensor.robin_iphone_camera_motion": { device_id: "d4", platform: "mobile_app" },
    "binary_sensor.secret": { hidden: true },
  },
  states: {
    "sensor.hall_tablet_light_sensor": { state: "120", attributes: { device_class: "illuminance" } },
    "binary_sensor.robins_ipad_camera_motion": { state: "off", attributes: { device_class: "motion", friendly_name: "Robin iPad Camera motion" } },
    "binary_sensor.robin_iphone_camera_motion": { state: "off", attributes: { device_class: "motion", friendly_name: "A phone" } },
    "binary_sensor.hall": { state: "off", attributes: { device_class: "occupancy", friendly_name: "Hall" } },
    "binary_sensor.secret": { state: "off", attributes: { device_class: "motion" } },
    "binary_sensor.door": { state: "off", attributes: { device_class: "door" } },
  },
};

test("the real screen brightness is one switch that picks the app that fits the device, with the system and light sensor; the app can be changed", async () => {
  const p = settingsPage({ me: { on: true }, ...APPS });
  await p.boot();
  const row = (name) => p.named(p.devicePage(ME).rows(), name);
  assert.equal(row("wall_app"), undefined, "no list until it is on");
  row("wall_real").o.tap();
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { app: "mobile_app_hall_tablet", os: "android", light: "sensor.hall_tablet_light_sensor" } }, "the Android tablet's");
  assert.equal(row("wall_app").o.fmt("mobile_app_my_ipad"), "Wall iPad", "the device's own name");
  assert.ok(!row("wall_app").o.opts.includes(""));
  row("wall_app").o.pick("mobile_app_my_ipad");
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { app: "mobile_app_my_ipad", os: "ios", light: "" } });
  assert.ok(row("wall_ios_kiosk"));
  row("wall_real").o.tap();
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { app: "", os: "", light: "" } });
});

test("an iPad is offered the iPads first, the one named after who is signed in before the others; a computer, which has no such app, nothing", async () => {
  const ipad = { id: OTHER, name: "iPad", kind: "tablet", os_hint: "ios", settings: { on: true } };
  const p = settingsPage({ me: { on: true }, others: [ipad], user: "Robin Doe", ...APPS });
  await p.boot();
  assert.deepEqual(plain(p.sandbox.wallAppsFor(ipad)), ["mobile_app_robins_ipad", "mobile_app_my_ipad", "mobile_app_robin_iphone", "mobile_app_hall_tablet"]);
  assert.equal(p.sandbox.wallAppName("mobile_app_robins_ipad"), "Robin’s iPad", "Home Assistant drops the apostrophe");
  assert.equal(p.sandbox.wallAppChoice("mobile_app_robins_ipad").os, "ios");
  const pc = { id: OTHER, name: "Browser", kind: "browser", os_hint: "other", settings: { on: true } };
  const q = settingsPage({ others: [pc], ...APPS });
  await q.boot();
  const names = q.devicePage(OTHER).rows().map((r) => r.name);
  assert.ok(!names.includes("wall_real") && !names.includes("wall_app_motion"));
});

test("nobody there: never, any motion or presence sensor (the device's own first, other phones' last), or the camera; the rest shows only when needed", async () => {
  const ipad = { id: OTHER, name: "iPad", kind: "tablet", os_hint: "ios", settings: { on: true } };
  const p = settingsPage({ me: { on: true }, others: [ipad], user: "Robin", ...APPS });
  await p.boot();
  const row = (name) => p.named(p.devicePage(OTHER).rows(), name);
  const who = row("wall_who");
  assert.deepEqual(plain(who.o.opts), ["", "binary_sensor.robins_ipad_camera_motion", "binary_sensor.hall", "binary_sensor.robin_iphone_camera_motion", "camera"]);
  assert.deepEqual(plain(who.o.opts.map(who.o.fmt)), ["wall_who_never", "Robin iPad Camera motion", "Hall", "A phone", "wall_who_camera"]);
  assert.equal(who.o.cur(), "");
  assert.equal(row("wall_off_after"), undefined);
  assert.equal(row("wall_app_motion"), undefined, "its app gives the sensor already");
  const pick = async (v) => {
    row("wall_who").o.pick(v);
    await settle();
    return p.log.sets.at(-1).patch.settings;
  };
  assert.deepEqual(await pick("binary_sensor.hall"), { presence: true, sensor: "binary_sensor.hall" });
  assert.equal(row("wall_who").o.cur(), "binary_sensor.hall");
  assert.equal(row("wall_off_after").o.get(), 10, "the default 600 s shows as 10 minutes");
  assert.equal(row("wall_not_calibrated"), undefined, "calibration is the camera's");
  assert.deepEqual(await pick("camera"), { presence: true, sensor: "" });
  assert.equal(row("wall_who").o.cur(), "camera", "as a device set before sensors could be chosen");
  assert.deepEqual(await pick(""), { presence: false });
});

test("the app's own motion sensor is offered before it has reported anything, when it has no class yet; while it says nothing the page says so", async () => {
  const states = { ...APPS.states, "binary_sensor.robins_ipad_camera_motion": { state: "unavailable", attributes: { friendly_name: "Robin iPad Camera motion" } }, "binary_sensor.robins_ipad_focus": { state: "off", attributes: {} }, "binary_sensor.promotion": { state: "off", attributes: {} } };
  const entities = { ...APPS.entities, "binary_sensor.robins_ipad_focus": { device_id: "d3", platform: "mobile_app" } };
  const p = settingsPage({ others: [{ id: OTHER, name: "iPad", kind: "tablet", os_hint: "ios", settings: { on: true, presence: true, sensor: "binary_sensor.robins_ipad_camera_motion" } }], user: "Robin", ...APPS, states, entities });
  await p.boot();
  const row = (name) => p.named(p.devicePage(OTHER).rows(), name);
  assert.deepEqual(plain(row("wall_who").o.opts), ["", "binary_sensor.robins_ipad_camera_motion", "binary_sensor.hall", "binary_sensor.robin_iphone_camera_motion", "camera"]);
  assert.equal(row("wall_app_motion"), undefined);
  assert.ok(row("wall_sensor_gone"));
  states["binary_sensor.robins_ipad_camera_motion"].state = "off";
  assert.equal(row("wall_sensor_gone"), undefined);
});

test("where the browser gives no camera it is not offered, the page says why, and a sensor that is gone is still named", async () => {
  const p = settingsPage({ me: { on: true }, camera: false });
  await p.boot();
  const rows = () => p.devicePage(ME).rows();
  assert.deepEqual(plain(p.named(rows(), "wall_who").o.opts), [""]);
  assert.ok(p.named(rows(), "wall_camera_https"));
  p.sandbox.wallSave(ME, { settings: { presence: true } });
  await settle();
  assert.deepEqual(plain(p.named(rows(), "wall_who").o.opts), ["", "camera"], "chosen before: shown, so that it can be changed");
  assert.ok(p.named(rows(), "wall_camera_https"));
  assert.equal(p.named(rows(), "wall_calibrate"), undefined);
  assert.equal(p.named(rows(), "wall_not_calibrated"), undefined);
  p.sandbox.wallSave(ME, { settings: { sensor: "binary_sensor.gone" } });
  await settle();
  assert.deepEqual(plain(p.named(rows(), "wall_who").o.opts), ["", "binary_sensor.gone"]);
  assert.ok(p.named(rows(), "wall_sensor_gone"));
});

test("Turn off after is whole minutes from 1 to 60, and Calibrate keeps the earlier calibration when the new one saw no face", async () => {
  const p = settingsPage({ me: { on: true, presence: true } });
  await p.boot();
  const row = (name) => p.named(p.devicePage(ME).rows(), name);
  const offAfter = row("wall_off_after");
  assert.deepEqual([offAfter.kind, offAfter.o.min, offAfter.o.max, offAfter.o.step], ["slider", 1, 60, 1]);
  assert.equal(offAfter.o.fmt(7), 'minutes_short{"n":7}');
  assert.equal(offAfter.o.live, undefined, "nothing is saved while the finger moves");
  for (const [minutes, seconds] of [[7, 420], [1, 60], [60, 3600]]) {
    offAfter.o.commit(minutes);
    await settle();
    assert.deepEqual(p.log.sets.at(-1).patch, { settings: { off_after: seconds } });
  }
  assert.ok(row("wall_not_calibrated"));
  p.log.sets.length = 0;
  row("wall_calibrate").o.tap();
  p.log.calibrate[0].done(null);
  await settle();
  assert.deepEqual(p.log.sets, [], "no face seen: nothing saved, the earlier calibration stays");
  p.log.calibrate[0].done(CALIB);
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { calib: CALIB } });
  assert.ok(row('wall_calibrated_on{"x":"9 January 2030"}'), "says when it was calibrated");
  row("wall_clear_calibration").o.tap();
  await settle();
  assert.deepEqual(p.log.sets.at(-1).patch, { settings: { calib: null } });
});

test("a camera that is not available says why", async () => {
  const p = settingsPage({ me: { on: true, presence: true }, presence: { available: false, reason: "denied" } });
  await p.boot();
  assert.ok(p.named(p.devicePage(ME).rows(), "reason:denied"));
  const ok = settingsPage({ me: { on: true, presence: true }, presence: { available: true, reason: "" } });
  await ok.boot();
  assert.ok(!ok.devicePage(ME).rows().some((r) => String(r.name).startsWith("reason:")));
});

test("full screen is not offered where there is no Home Assistant around the dashboard; an iPad is told how to take the bar at the top away", async () => {
  const alone = settingsPage({ me: { on: true }, inside: false });
  await alone.boot();
  assert.equal(alone.named(alone.devicePage(ME).rows(), "wall_full"), undefined);
  const p = settingsPage({ me: { on: true }, others: [{ id: OTHER, name: "iPad", kind: "tablet", os_hint: "ios", settings: { on: true, full: true } }] });
  await p.boot();
  assert.ok(p.named(p.devicePage(OTHER).rows(), "wall_full_ios"));
});

test("another device's page: its name, no Calibrate and no Preview, and Remove for an administrator after asking", async () => {
  const p = settingsPage({ me: { on: true }, others: [{ id: OTHER, name: "Kitchen phone", settings: { on: true, presence: true } }] });
  await p.boot();
  assert.equal(p.sandbox.POPUP_DEFS["stg-walldev"](OTHER).title, "Kitchen phone", "its title says which device");
  assert.equal(p.sandbox.POPUP_DEFS["stg-walldev"](ME).title, "wall_this_device");
  const rows = p.devicePage(OTHER).rows();
  const names = rows.map((r) => r.name);
  assert.ok(!names.includes("wall_calibrate"));
  assert.ok(!names.includes("preview_wall_mode"));
  assert.ok(names.includes("wall_off_after"));
  assert.equal(names.at(-1), "wall_remove_device");
  assert.ok(!p.devicePage(ME).rows().some((r) => r.name === "wall_remove_device"), "this device is not removed from its own page");
  p.named(rows, "wall_max").o.commit(40);
  await settle();
  assert.deepEqual(p.log.sets.at(-1), { id: OTHER, patch: { settings: { max: 40 } }, extra: [] }, "another device's change goes without a secret too");
  p.named(rows, "wall_remove_device").o.tap();
  assert.equal(p.log.removed.length, 0, "it asks first");
  assert.equal(p.log.confirms[0].label, "wg_remove");
  p.log.confirms[0].fn();
  await settle();
  assert.deepEqual(p.log.removed, [OTHER]);
  assert.equal(p.log.back, 1, "back to the list");
});

test("Settings' Wall mode line reads this device's settings", async () => {
  const p = settingsPage({ me: { on: true, idle: 300 } });
  await p.boot();
  const src = read("settings.js");
  vm.runInContext(src.slice(src.indexOf("function stgNavSub"), src.indexOf("var STG_INDEX")), Object.assign(p.sandbox, { PLUGIN_SETTINGS: {} }));
  assert.equal(p.sandbox.stgNavSub("wall"), 'on_2 · minutes_short{"n":5}');
  p.store.devices[0].settings.on = false;
  p.push();
  assert.equal(p.sandbox.stgNavSub("wall"), "off");
});
