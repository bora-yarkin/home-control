// SPDX-License-Identifier: GPL-3.0-or-later
// The Siri and HomeKit page (decisions D-23 and D-82): what it lists, what can be added, and what adding and removing do, for any integration. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../../custom_components/home_control/frontend/app/sharing.js", import.meta.url), "utf8");
const logic = source.slice(0, source.indexOf("/* ---- the page ---- */")) + source.slice(source.indexOf("/* What can be added of a kind"), source.indexOf("/* The list of one kind"));

function world({ states = {}, scenes = [], bridge = { entry_id: "hk", title: "Bridge", editable: true, exposed: {} }, published = {}, area = { id: "room" }, devices = [], entities = {}, areas = {}, made = [], old = false } = {}) {
  const log = [];
  const toasts = [];
  const sandbox = {
    Promise,
    Object,
    String,
    SHARE: undefined,
    H: () => ({ states, entities, areas }),
    S: (id) => states[id],
    UIROOM: {},
    norm: (s) => String(s).toLowerCase(),
    isFinite,
    areaIdOf: (id) => (entities[id] || {}).area_id || null,
    isLightGroup: (id) => Array.isArray(((states[id] || {}).attributes || {}).entity_id),
    hkExposed: (d) => !!sandbox.SHARE.bridge.exposed[d.entity],
    hkSetDevice: (d, on, done) => {
      log.push(["device", d.entity, on]);
      done();
    },
    STORE: { scenes },
    dom: (id) => id.split(".")[0],
    A: (id) => (states[id] || {}).attributes || {},
    pluginSceneKind: (id) => (id.startsWith("scene.hue_") ? { icon: "palette" } : null),
    pluginDeviceKind: (id) => (id === "switch.sync" ? { sync: true, icon: "sparkle" } : id === "switch.other" ? { icon: "plug" } : null),
    hkDevices: () => devices,
    areaName: (id) => (areas[(entities[id] || {}).area_id] || {}).name || "",
    sceneGroupOf: (id) => {
      const a = (states[id] || {}).attributes || {};
      return a.group_type ? { type: a.group_type, name: a.group_name, token: "group:" + a.group_type + ":" + a.group_name.toLowerCase() } : null;
    },
    liveIcon: () => "sparkle",
    liveId: (id) => String(id),
    liveSceneArea: () => area,
    liveAreaPayload: () => ({ id: "room" }),
    liveScenePayload: (sc) => ({ id: sc.id }),
    LIVESVC: { area: "area_save", scene: "scene_save" },
    callRaw: (domain, service, data) => {
      log.push(["service", service, data.id]);
      return Promise.resolve();
    },
    toast: (t) => toasts.push(t),
    _T: (k, v) => (v ? k + ":" + Object.values(v).join(",") : k),
    HA: {
      sharing: {
        /* saving a live scene gives it an entity */
        published: () => Promise.resolve({ scenes: { ...published, ...Object.fromEntries(log.filter((x) => x[1] === "scene_save").map((x) => [x[2], "scene." + x[2]])) } }),
        tvHome: () => Promise.resolve({ calls: {} }),
        homekit: (ids) => Promise.resolve({ bridges: bridge ? [{ listed: [], ...bridge, exposed: Object.fromEntries(ids.map((i) => [i, !!bridge.exposed[i]])) }] : [] }),
        accessories: () => (old ? Promise.reject({ code: "unknown_command" }) : Promise.resolve({ items: made })),
        makeAccessory: (what) => {
          log.push(["make", what]);
          const one = { area: "", source: "", keep_on: false, ...what, id: "n" + log.length, entity_id: "switch.made", found: true };
          made = [...made, one];
          return Promise.resolve({ id: one.id, items: made });
        },
        deleteAccessory: (id) => {
          log.push(["delete", id]);
          made = made.filter((m) => m.id !== id);
          return Promise.resolve({ items: made });
        },
        expose: (entry, id, on) => {
          log.push(["expose", id, on]);
          return Promise.resolve({ changed: true });
        },
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(logic, sandbox);
  return { w: sandbox, log, toasts };
}

const state = (id, attributes = {}) => [id, { state: "off", attributes }];

const json = (v) => JSON.parse(JSON.stringify(v));
const load = (w) => new Promise((done) => vm.runInContext("shareLoad", w)(done));
const entity = (area_id, more = {}) => ({ area_id, ...more });

test("any scene of any integration and the dashboard's own can be added, and the switches a plus integration calls a sync, and nothing else", () => {
  const states = Object.fromEntries([
    state("scene.hue_bedroom_soho", { friendly_name: "Bedroom Soho", name: "Soho" }),
    state("scene.anybrand_evening", { friendly_name: "Den Evening" }),
    state("scene.evening_glow", { friendly_name: "Evening glow", live: true, scene_id: "glow" }),
    state("scene.den_violet", { friendly_name: "Violet", home_control: "auto" }),
    state("switch.sync", { friendly_name: "Spotify sync" }),
    state("switch.other", { friendly_name: "Plain switch" }),
    state("light.lamp"),
  ]);
  const { w } = world({ states, areas: { den: { name: "Den" } }, entities: { "scene.anybrand_evening": entity("den"), "scene.den_violet": entity("den") }, scenes: [{ id: "glow", name: "Glow", live: {} }, { id: "static", name: "Static" }] });
  assert.deepEqual(json(w.shareItems()).map((i) => [i.group, i.name]), [["scene", "Evening"], ["live", "Glow"], ["scene", "Soho"], ["sync", "Spotify sync"], ["scene", "Violet"]], "by name, without the room's in front");
});

test("a scene that is its own entity is shared as it is; a live scene has an entity once the integration has it", () => {
  const { w } = world();
  vm.runInContext("SHARE = { published: { glow: 'scene.glow' } }", w);
  assert.equal(vm.runInContext("shareEntity({ entity: 'scene.evening' })", w), "scene.evening");
  assert.equal(vm.runInContext("shareEntity({ live: 'glow' })", w), "scene.glow");
  assert.equal(vm.runInContext("shareEntity({ live: 'other' })", w), "");
});

test("loading takes the first HomeKit Bridge that can be changed, and notes the exposure of every shared entity", async () => {
  const states = Object.fromEntries([state("scene.evening"), state("scene.night")]);
  const { w } = world({ states, published: { glow: "scene.glow" }, bridge: { entry_id: "hk", title: "Bridge", editable: true, exposed: { "scene.night": true, "scene.glow": true } } });
  vm.runInContext("SHARE = { bridge: null, bridges: 0, published: {}, tv: {}, ready: false, failed: false }", w);
  await new Promise((done) => vm.runInContext("shareLoad", w)(done));
  const share = vm.runInContext("SHARE", w);
  assert.equal(share.ready, true);
  assert.equal(share.bridge.entry_id, "hk");
  assert.deepEqual(JSON.parse(JSON.stringify(share.published)), { glow: "scene.glow" });
  assert.equal(share.bridge.exposed["scene.night"], true);
  assert.equal(share.bridge.exposed["scene.evening"], false);
});

test("a bridge set up in configuration.yaml, or no bridge, leaves HomeKit with nothing to change", async () => {
  for (const bridge of [null, { entry_id: "y", title: "Yaml", editable: false, exposed: {} }]) {
    const { w } = world({ bridge });
    vm.runInContext("SHARE = { bridge: null, bridges: 0, published: {}, tv: {}, ready: false, failed: false }", w);
    await new Promise((done) => vm.runInContext("shareLoad", w)(done));
    assert.equal(vm.runInContext("SHARE.bridge", w), null);
    assert.equal(vm.runInContext("SHARE.bridges", w), bridge ? 1 : 0);
  }
});

test("a scene is added as a switch of its own that stays on or lets go, as chosen", async () => {
  const states = Object.fromEntries([state("scene.evening", { friendly_name: "Evening" })]);
  const { w, log } = world({ states, bridge: { entry_id: "hk", title: "Bridge", editable: true, exposed: { "scene.evening": true }, listed: ["scene.evening"] } });
  await load(w);
  await w.shareAddScene(w.shareItems()[0], true);
  assert.deepEqual(json(log), [["make", { entry_id: "hk", name: "Evening", kind: "scene", source: "scene.evening", keep_on: true }]]);
  assert.deepEqual(json(w.shareShown()).map((x) => [x.entity, x.note]), [["switch.made", "hk_stays_on"]], "the plain scene is not listed beside it");
});

test("a live scene that the integration does not have is saved there first, which gives it an entity, and is then added", async () => {
  const { w, log } = world();
  await load(w);
  await w.shareAddScene({ group: "live", name: "Glow", live: "glow", sc: { id: "glow" } }, false);
  assert.deepEqual(json(log).map((x) => (x[0] === "make" ? [x[0], x[1].source] : x)), [["service", "area_save", "room"], ["service", "scene_save", "glow"], ["make", "scene.glow"]]);
});

test("a live scene with no area cannot be added", async () => {
  const { w, log } = world({ area: null });
  await load(w);
  await assert.rejects(w.shareAddScene({ group: "live", name: "Glow", live: "glow", sc: { id: "glow" } }, false), /this_scene_has_no_area/);
  assert.deepEqual(json(log), []);
});

test("with an integration from before accessories a scene is put on the list as itself", async () => {
  const states = Object.fromEntries([state("scene.evening")]);
  const { w, log } = world({ states, old: true });
  await load(w);
  assert.equal(w.SHARE.failed, false);
  await w.shareAddScene(w.shareItems()[0], true);
  assert.deepEqual(json(log), [["expose", "scene.evening", true]]);
  assert.deepEqual(json(w.shareShown()).map((x) => x.entity), ["scene.evening"]);
});

test("the page lists what the bridge shows, whatever it is, each in its room, and says what is gone", async () => {
  const states = Object.fromEntries([state("switch.made", { friendly_name: "Evening" }), state("light.lamp", { friendly_name: "Lamp" }), state("valve.water", { friendly_name: "Water" })]);
  const { w } = world({
    states,
    areas: { den: { name: "Den" }, bath: { name: "Bath" } },
    entities: { "light.lamp": entity("den") },
    devices: [{ entity: "light.lamp", name: "Lamp", icon: "bulb", what: "Light", group: "lights" }],
    made: [{ id: "a", kind: "scene", name: "Evening", source: "scene.x", area: "", keep_on: true, entity_id: "switch.made", room: "bath", found: true }],
    bridge: { entry_id: "hk", title: "Bridge", editable: true, exposed: { "switch.made": true, "light.lamp": true }, listed: ["switch.made", "valve.water", "fan.gone"] },
  });
  await load(w);
  const rooms = json(w.shareByRoom(w.shareShown())).map((g) => [g.room, g.items.map((i) => [i.name, i.what, i.gone])]);
  assert.deepEqual(rooms, [
    ["Bath", [["Evening", "hk_what_scene", false]]],
    ["Den", [["Lamp", "Light", false]]],
    ["", [["fan.gone", "hk_what_other", true], ["Water", "hk_what_other", false]]],
  ], "what has no room comes last");
  assert.deepEqual(json(w.shareFind(w.shareShown(), "den la")).map((i) => i.name), ["Lamp"], "the search reads the name and the room");
});

test("removing deletes what was made for the Home app and takes anything else off the list; a TV loses its Home key with it", async () => {
  const { w, log } = world({ made: [{ id: "a", kind: "off", name: "Off", source: "light.room", area: "", entity_id: "switch.made", found: true }], bridge: { entry_id: "hk", title: "B", editable: true, exposed: { "switch.made": true }, listed: ["switch.made", "valve.water"] } });
  await load(w);
  await w.shareRemove({ entity: "switch.made", made: { id: "a" } });
  await w.shareRemove({ entity: "valve.water" });
  await w.shareRemove({ entity: "media_player.tv", dev: { entity: "media_player.tv", tv: true } });
  assert.deepEqual(json(log), [["delete", "a"], ["expose", "valve.water", false], ["device", "media_player.tv", false]]);
  assert.deepEqual(json(w.shareShown()), []);
});

test("all lights off is offered for every light group and every room with lights, of any brand, and hidden lights are left out", async () => {
  const states = Object.fromEntries([state("light.a"), state("light.b"), state("light.secret"), state("light.all", { friendly_name: "All", entity_id: ["light.a", "light.b"] }), state("switch.x")]);
  const entities = { "light.a": entity("den"), "light.b": entity("den"), "light.secret": entity("den", { hidden: true }), "light.all": entity("den") };
  const { w, log } = world({ states, entities, areas: { den: { name: "Den" } } });
  await load(w);
  const choices = w.shareChoices("off");
  assert.deepEqual(json(choices).map((c) => [c.name, c.what]), [["All", "hk_off_group:2"], ["Den", "hk_off_area:3"]]);
  for (const c of choices) await c.add();
  assert.deepEqual(json(log).map((x) => [x[1].name, x[1].source || x[1].area]), [["hk_x_off:All", "light.all"], ["hk_x_lights_off:Den", "den"]]);
  assert.deepEqual(json(choices.map((c) => c.shown())), ["switch.made", "switch.made"]);
});

test("every number setting is offered as a dimmer with its range, also one Home Assistant counts as configuration", async () => {
  const states = Object.fromEntries([state("number.tv_backlight", { friendly_name: "Backlight", min: 0, max: 50 }), state("input_number.level", { friendly_name: "Level", min: 1, max: 9, unit_of_measurement: "%" }), state("number.hidden"), state("sensor.x")]);
  const { w, log } = world({ states, entities: { "number.tv_backlight": entity(null, { entity_category: "config" }), "number.hidden": entity(null, { hidden: true }) } });
  await load(w);
  const choices = w.shareChoices("number");
  assert.deepEqual(json(choices).map((c) => [c.name, c.what]), [["Backlight", "hk_from_to:0,50"], ["Level", "hk_from_to:1,9 %"]]);
  await choices[0].add();
  assert.deepEqual(json(log), [["make", { entry_id: "hk", name: "Backlight", kind: "number", source: "number.tv_backlight" }]]);
});

test("the page is wired in: a settings category, its popups, administrators only, and its calls to the integration", () => {
  const frontend = (file) => readFileSync(new URL("../../custom_components/home_control/frontend/" + file, import.meta.url), "utf8");
  assert.match(frontend("app/settings.js"), /\["share", _T\("siri_and_homekit"\), "stg-share"/);
  assert.match(frontend("app/popups.js"), /"stg-share": function[\s\S]*build: sharePage/);
  for (const page of ["share-how", "share-add", "share-item"]) assert.match(frontend("app/popups.js"), new RegExp(`"${page}": function`));
  assert.match(frontend("app/access.js"), /stg-\|share-\|/);
  assert.match(frontend("version.json"), /app\/sharing\.js/);
  const adapter = frontend("ha-adapter.js");
  for (const type of ["published", "homekit", "homekit_expose", "homekit_accessories", "homekit_accessory_make", "homekit_accessory_change", "homekit_accessory_delete"]) assert.match(adapter, new RegExp(`type:"home_control/${type}"`));
});

test("a room's scene and the scene of the same name in a zone of it say which group each is in", async () => {
  const states = {
    "scene.hue_room_relax": { attributes: { friendly_name: "Bed Relax", name: "Relax", group_type: "room", group_name: "Bed" } },
    "scene.hue_zone_relax": { attributes: { friendly_name: "Bed Relax", name: "Relax", group_type: "zone", group_name: "Shelf" } },
  };
  const { w } = world({ states });
  await load(w);
  assert.deepEqual(json(w.shareChoices("scene")).map((c) => [c.name, c.what]), [["Relax", "src_group_room · Bed"], ["Relax", "src_group_zone · Shelf"]]);
});
