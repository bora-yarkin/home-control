// SPDX-License-Identifier: GPL-3.0-or-later
// Readings, lists, repeated tiles and their problems (app/monitor.js, decision D-54), the drafts of new conditions (D-55) and the one condition list of sections (D-56).
// Every entity here is invented. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v));
const NOW = Date.parse("2030-05-01T12:00:00Z");

/* A pretend Home Assistant: two machines that publish their state as attributes, a CPU sensor beside one, and an entity of another kind. */
function states(over = {}) {
  const iso = (s) => new Date(NOW - s * 1000).toISOString();
  return {
    "sensor.lab_alpha": {
      state: "online",
      last_updated: iso(20),
      attributes: {
        friendly_name: "Alpha",
        kind: "host",
        uptime_seconds: 93784,
        updated: NOW / 1000 - 20,
        disks: [{ mount: "/", used_percent: 91.5, size_bytes: 2147483648 }],
        containers: [
          { name: "web", state: "running" },
          { name: "db", state: "exited" },
        ],
        temps: { cpu: 61, board: 40 },
        failed_units: ["backup.service"],
        reboot_required: true,
      },
    },
    "sensor.lab_alpha_cpu": { state: "37.25", last_updated: iso(20), attributes: { unit_of_measurement: "%" } },
    "sensor.lab_beta": { state: "unreachable", last_updated: iso(400), attributes: { friendly_name: "Beta", kind: "qemu", updated: NOW / 1000 - 400 } },
    "sensor.lab_gamma": { state: "stopped", last_updated: iso(30), attributes: { friendly_name: "Gamma" } },
    "binary_sensor.lab_site": { state: "off", last_updated: iso(5), attributes: { friendly_name: "Site" } },
    ...over,
  };
}

function world(over) {
  const widgets = {};
  const sandbox = {
    _T: (k, v) => (v ? k + ":" + JSON.stringify(v) : k),
    ENTRE: /^[a-z_]+\.[a-z0-9_]+$/,
    registerWidget: (w, def) => (widgets[w] = def),
    cap: (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1),
    entName: (id) => (sandbox.__states[id] && sandbox.__states[id].attributes.friendly_name) || id,
    stateOptions: () => ["on", "off", "unavailable"],
    Date: class extends Date {
      static now() {
        return NOW;
      }
    },
    __states: states(over),
  };
  sandbox.H = () => ({ states: sandbox.__states });
  sandbox.S = (id) => sandbox.__states[id];
  sandbox.A = (id) => (sandbox.__states[id] && sandbox.__states[id].attributes) || {};
  sandbox.V_ = (id) => (sandbox.__states[id] ? sandbox.__states[id].state : "unavailable");
  sandbox.svOk = (id) => !["unavailable", "unknown", undefined].includes(sandbox.V_(id));
  vm.createContext(sandbox);
  vm.runInContext(read("monitor.js"), sandbox, { filename: "monitor.js" });
  sandbox.widgets = widgets;
  return sandbox;
}

test("a reading keeps only valid settings, capped, and an attribute path never reaches a prototype", () => {
  const w = world();
  assert.deepEqual(plain(w.rdClean({ at: "disks.0.used_percent", u: "GB", dp: 2, f: "bytes", w: 80, p: 90, lo: 1, bad: ["off", "off", "x".repeat(41), "<b>"], st: 180, ts: "updated", att: 1 }, {})), {
    at: "disks.0.used_percent",
    u: "GB",
    dp: 2,
    f: "bytes",
    w: 80,
    p: 90,
    lo: 1,
    bad: ["off"],
    st: 180,
    ts: "updated",
    att: 1,
  });
  assert.deepEqual(plain(w.rdClean({ at: "a..b", u: "<i>", dp: 7, f: "html", w: "x", lo: 1, st: 5, ts: "updated" }, {})), {}, "nothing invalid is kept; lo needs a limit, ts needs st");
  assert.equal(w.rdClean({ bad: Array.from({ length: 20 }, (_, i) => "s" + i) }, {}).bad.length, 8);
  assert.equal(w.rdPath({ a: [{ b: 5 }] }, "a.0.b"), 5);
  assert.equal(w.rdPath({ a: [1] }, "a.x"), undefined);
  assert.equal(w.rdPath({}, "constructor"), undefined, "only own properties are read");
  assert.equal(w.rdPath({}, "__proto__"), undefined);
  assert.equal(w.rdRefOk("@"), true);
  assert.equal(w.rdRefOk("@_cpu"), true);
  assert.equal(w.rdRefOk("@x.y"), false);
});

test("a reading says what it is: missing, offline, a problem, a warning, or fine; lower limits work the other way", () => {
  const w = world();
  const s = (r) => w.rdStatus(r).k;
  assert.equal(s({ id: "sensor.nope" }), "none");
  assert.equal(s({ id: "sensor.lab_alpha", at: "nothing.here" }), "empty", "an attribute that is not there is no value, not an offline entity");
  assert.equal(w.rdText({ id: "sensor.lab_alpha", at: "nothing.here" }), "–");
  assert.equal(w.rdClass(w.rdStatus({ id: "sensor.lab_alpha", at: "nothing.here" })), "", "and it is not coloured");
  assert.equal(s({ id: "sensor.lab_alpha_cpu", w: 30, p: 50 }), "warn");
  assert.equal(s({ id: "sensor.lab_alpha_cpu", w: 10, p: 30 }), "bad");
  assert.equal(s({ id: "sensor.lab_alpha_cpu", w: 40, p: 50 }), "ok");
  assert.equal(s({ id: "sensor.lab_alpha_cpu", lo: 1, w: 40, p: 20 }), "warn", "below 40 is a warning when the limits are lower limits");
  assert.equal(s({ id: "sensor.lab_alpha", at: "disks.0.used_percent", p: 90 }), "bad");
  assert.equal(s({ id: "sensor.lab_beta", bad: ["unreachable"] }), "bad");
  assert.equal(s({ id: "sensor.lab_gamma", bad: ["unreachable"] }), "ok", "a stopped machine is calm unless its state is listed");
  w.__states["sensor.lab_alpha_cpu"].state = "unavailable";
  assert.equal(s({ id: "sensor.lab_alpha_cpu", p: 1 }), "off", "unavailable is offline, never the last value");
  w.__states["sensor.lab_alpha_cpu"].state = "unknown";
  assert.equal(w.rdText({ id: "sensor.lab_alpha_cpu" }), "offline");
});

test("data is stale by Home Assistant's clock, from its update time or a time attribute, and a wrong browser clock does not make it stale", () => {
  const w = world();
  assert.equal(w.rdStatus({ id: "sensor.lab_alpha", st: 180 }).stale, 0);
  /* Home Assistant's clock is taken from its newest update (five seconds ago here) until a change is watched, so an age is known to within that */
  const near = (v, want) => assert.ok(Math.abs(v - want) <= 10, v + " is about " + want);
  near(w.rdStatus({ id: "sensor.lab_beta", st: 180 }).stale, 400);
  assert.equal(w.rdStatus({ id: "sensor.lab_beta", st: 600 }).stale, 0);
  near(w.rdStatus({ id: "sensor.lab_beta", st: 180, ts: "updated" }).stale, 400);
  // a browser clock ten minutes ahead: the newest update is then ten minutes "old", which is the offset, not age
  const ahead = world();
  ahead.Date.now = () => NOW + 600000;
  ahead.HA_SKEW = null;
  assert.equal(ahead.rdStatus({ id: "sensor.lab_alpha", st: 180 }).stale, 0, "no false stale from a clock that is ahead");
  assert.ok(ahead.rdAge({}, "sensor.lab_beta") < 600, "ages are measured against Home Assistant's clock");
});

test("values are written as their format says, and text from an entity is capped", () => {
  const w = world();
  assert.equal(w.rdFormat({ f: "bytes" }, 2147483648), "2 GB");
  assert.equal(w.rdFormat({ f: "bytes" }, 1536), "1.5 KB");
  assert.equal(w.rdFormat({ f: "bps" }, 7340032), 'mon_per_s:{"x":"7 MB"}');
  assert.equal(w.rdFormat({ f: "dur" }, 93784), 'mon_dur_d:{"d":1,"h":2}');
  assert.equal(w.rdFormat({ f: "pct", dp: 1 }, 37.25), "37.3%");
  assert.equal(w.rdFormat({ f: "ago" }, NOW / 1000 - 3600), 'mon_ago:{"x":"mon_dur_hh:{\\"h\\":1}"}', "an hour ago, with no zero minutes");
  assert.equal(w.rdFormat({ f: "dur" }, 2 * 86400), 'mon_dur_dd:{"d":2}');
  assert.equal(w.rdFormat({}, "37.25", "%"), "37.25%");
  assert.equal(w.rdFormat({ dp: 0 }, 37.25, "W"), "37 W");
  assert.equal(w.rdFormat({}, true), "mon_yes");
  assert.equal(w.rdFormat({}, [1, 2, 3]), 'mon_n_items:{"n":3}');
  assert.equal(w.rdFormat({}, ""), "–");
  assert.equal(w.rdFormat({}, "x".repeat(500)).length, 120);
});

test("a list draws a list of objects, a list of texts and an object; anything else is no rows; a row is a problem by its rule", () => {
  const w = world();
  const items = (at) => plain(w.listItems({ at }, "sensor.lab_alpha"));
  assert.equal(items("containers").length, 2);
  assert.deepEqual(items("failed_units"), [{ key: "0", item: "backup.service" }]);
  assert.deepEqual(items("temps"), [
    { key: "cpu", item: 61 },
    { key: "board", item: 40 },
  ]);
  assert.deepEqual(items("uptime_seconds"), [], "a number is not a list");
  assert.deepEqual(items("kind"), [], "a text is not a list");
  assert.deepEqual(plain(w.listItems({ at: "containers" }, "sensor.nope")), []);
  const rows = w.listItems({ at: "containers" }, "sensor.lab_alpha");
  const rule = { pf: "state", po: "not", pv: "running" };
  assert.deepEqual(rows.map((r) => w.listBad(rule, r)), [false, true]);
  assert.equal(w.listBad({ pf: "$value", po: "above", pv: "50" }, { key: "cpu", item: 61 }), true);
  assert.equal(w.listBad({ pf: "$value", po: "above", pv: "50" }, { key: "x", item: "n/a" }), false, "a text is never above a number");
  assert.deepEqual(plain(w.listGuess({}, rows)), { nm: "name", vl: "" });
  const huge = world({ "sensor.big": { state: "ok", last_updated: new Date(NOW).toISOString(), attributes: { l: Array.from({ length: 2000 }, (_, i) => i) } } });
  assert.equal(huge.listItems({ at: "l" }, "sensor.big").length, 500, "a huge list is cut before it is drawn");
  assert.deepEqual(plain(w.listClean({ id: "sensor.lab_alpha", at: "containers", nm: "name", vl: "state", max: 99, po: "is", pf: "state", pv: "exited", att: 1, he: 1 })), {
    id: "sensor.lab_alpha",
    at: "containers",
    nm: "name",
    vl: "state",
    he: 1,
    pf: "state",
    po: "is",
    pv: "exited",
    att: 1,
  });
  assert.deepEqual(plain(w.listClean({ pf: "state", po: "eval", pv: "x" })), {}, "an unknown rule is dropped whole");
});

test("a repeat finds the entities whose id starts the same way, leaves out their parts and the excluded, and @ names the tile's entity", () => {
  const w = world();
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_" })), ["sensor.lab_alpha", "sensor.lab_beta", "sensor.lab_gamma"], "sensor.lab_alpha_cpu is a part of alpha");
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_", has: "kind" })), ["sensor.lab_alpha", "sensor.lab_beta"]);
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_", ex: ["sensor.lab_beta"] })), ["sensor.lab_alpha", "sensor.lab_gamma"]);
  assert.equal(w.repClean({ pre: "not an id" }), null);
  assert.deepEqual(plain(w.repClean({ pre: "sensor.lab_", has: "kind", s1: { at: "uptime_seconds", f: "dur", att: 1, l: "Up" }, s2: { at: "load_1m", l: "<b>" }, bad: ["unreachable"], att: 1, junk: 1 })), {
    pre: "sensor.lab_",
    has: "kind",
    s1: { at: "uptime_seconds", f: "dur", l: "Up" },
    s2: { at: "load_1m" },
    bad: ["unreachable"],
    att: 1,
  });
  assert.equal(w.rdId("@_cpu"), "", "outside a repeated popup @ names nothing");
  w.REP = "sensor.lab_alpha";
  assert.equal(w.rdId("@"), "sensor.lab_alpha");
  assert.equal(w.rdId("@_cpu"), "sensor.lab_alpha_cpu");
  assert.equal(w.rdStatus({ id: "@_cpu", p: 30 }).k, "bad");
});

test("repeated tiles keep the order a person dragged them into; entities not in it follow by name, and the saved order is cleaned", () => {
  const w = world();
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_", ord: ["sensor.lab_gamma", "sensor.lab_alpha"] })), ["sensor.lab_gamma", "sensor.lab_alpha", "sensor.lab_beta"], "beta is not in the order, so it comes after it");
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_", ord: ["sensor.lab_gone", "sensor.lab_beta"] })), ["sensor.lab_beta", "sensor.lab_alpha", "sensor.lab_gamma"], "an entity that no longer exists takes no place");
  assert.deepEqual(plain(w.repMatches({ pre: "sensor.lab_", ex: ["sensor.lab_gamma"], ord: ["sensor.lab_gamma", "sensor.lab_beta"] })), ["sensor.lab_beta", "sensor.lab_alpha"], "an excluded entity stays out");
  assert.deepEqual(
    plain(w.repClean({ pre: "sensor.lab_", ord: ["sensor.lab_beta", "sensor.lab_beta", "sensor.other_x", "not an id", 5, "sensor.lab_alpha"] })),
    { pre: "sensor.lab_", ord: ["sensor.lab_beta", "sensor.lab_alpha"] },
    "only entity ids the repeat can match, once each"
  );
  assert.equal(w.repClean({ pre: "sensor.lab_", ord: Array.from({ length: 80 }, (_, i) => "sensor.lab_m" + i) }).ord.length, 60, "no longer than the tiles a repeat draws");
  assert.equal("ord" in w.repClean({ pre: "sensor.lab_", ord: [] }), false, "an empty order is not saved");
  assert.equal("ord" in w.repClean({ pre: "sensor.lab_" }), false, "a repeat that was never ordered is unchanged");
});

test("Attention gets the problems only of the widgets that ask for it, never of an entity hidden from the person, and nothing when the dashboard switches them off", () => {
  const w = world({ "sensor.lab_hidden": { state: "unreachable", last_updated: new Date(NOW).toISOString(), attributes: { friendly_name: "Hidden", kind: "vm" } } });
  const repeat = { kind: "widget", w: "popup", wid: "wlab", name: "Machines", wx: { rep: { pre: "sensor.lab_", has: "kind", bad: ["unreachable"], att: 1 } } };
  const cpu = { kind: "widget", w: "value", wid: "wcpu", name: "CPU", wx: { id: "@_cpu", p: 30, att: 1 } };
  const quiet = { kind: "widget", w: "value", wid: "wq", name: "Quiet", wx: { id: "sensor.lab_alpha_cpu", p: 1 } };
  const list = { kind: "widget", w: "list", wid: "wl", name: "Containers", wx: { id: "sensor.lab_alpha", at: "containers", pf: "state", po: "not", pv: "running", att: 1 } };
  Object.assign(w, {
    UIROOM: { lab: {} },
    scopeKey: (p) => p,
    secOrder: (p) => (p === "lab" ? [{ id: "s1", devs: [repeat, quiet, list] }, { id: "s2", of: "wlab", devs: [cpu] }] : []),
    ruleOk: () => true,
    itemShown: () => true,
    alertGo: () => {},
    wxVisible: (id) => id !== "sensor.lab_hidden",
  });
  const texts = w.monAlerts().map((a) => a[0]);
  assert.ok(texts.includes("Beta: Unreachable"), "the unreachable machine");
  assert.ok(texts.some((t) => t.startsWith("Alpha · CPU")), "a reading inside the repeated popup, for its machine");
  assert.ok(texts.some((t) => t.startsWith("mon_alert_row:")), "the list's problem row, one");
  assert.ok(!texts.some((t) => t.startsWith("Quiet")), "a widget that does not ask stays out of Attention");
  assert.ok(!texts.some((t) => t.includes("Hidden")), "an entity hidden from the person is not named");
  const status = read("status.js");
  assert.match(status, /if \(alertOn\("monitor"\) && typeof monAlerts === "function"\) out = out\.concat\(monAlerts\(\)\);/, "one switch turns them all off");
});

test("monitoring only reads: no service call, no markup made from an entity's text", () => {
  const src = read("monitor.js");
  assert.doesNotMatch(src.replace(/hasOwnProperty\.call\(/g, ""), /\bcall(Raw|Confirmed|Service)?\(|HA\.(call|serviceResponse)|callService|toggle(Ent|Device)\(|actRun\(/, "no service is called");
  for (const m of src.matchAll(/innerHTML\s*=\s*([^;]+);/g)) assert.equal(m[1].trim(), '""', "innerHTML is only ever emptied: " + m[0]);
  for (const m of src.matchAll(/mk\("[a-z]+",\s*"[^"]*",\s*([^)]+)\)/g)) assert.doesNotMatch(m[1], /\+/, "no markup is built from values: " + m[0]);
});

test("a new condition is a draft: nothing is added until the checkmark, and an unfinished one is refused", () => {
  const src = read("conditions.js");
  const body = src.slice(src.indexOf("var CONDDRAFT"));
  const added = [];
  let guard = null,
    toastSaid = "";
  const ctx = vm.createContext({
    _T: (k) => k,
    showPopup: () => {},
    textRow: () => ({ querySelector: () => ({}) }),
    hintRow: () => ({}),
    insertValueRow: () => ({}),
    condBody: () => {},
    guardUnsaved: (g) => (guard = g),
    toast: (t) => (toastSaid = t),
    cleanCond: (c) => (c.c === "state" && c.id ? { c: "state", id: c.id, is: c.is } : null),
    POPGUARD: null,
  });
  vm.runInContext(body, ctx);
  ctx.condDraft({ onSave: (c) => added.push(c) });
  ctx.condNewPage({ appendChild: () => {} });
  assert.equal(added.length, 0, "opening it adds nothing");
  assert.equal(guard.dirty(), false, "nothing chosen yet: closing asks nothing");
  assert.equal(guard.save(() => {}), false, "an unfinished condition is not saved");
  assert.equal(toastSaid, "cond_not_finished");
  ctx.CONDDRAFT.c = { c: "state", id: "binary_sensor.lab_site", is: "on" };
  assert.equal(guard.dirty(), true);
  let left = false;
  assert.equal(guard.save(() => (left = true)), true);
  assert.deepEqual(plain(added), [{ c: "state", id: "binary_sensor.lab_site", is: "on" }]);
  assert.ok(left, "and the page is left");
  for (const file of ["rules.js", "customize.js"])
    assert.doesNotMatch(read(file), /push\(\{ c: "between", from: "22:00"|push\(\{ c: \{ c: "state"|myAlertsSave\(myAlerts\(\)\.concat\(\[\{ c: \{ c: "state", id: "sun\.sun"/, file + " adds no default condition");
});

test("a section's device rule becomes the first condition of its list, 'is not' included, and shows the same", () => {
  const ctx = vm.createContext({
    _T: (k) => k,
    window: {},
    document: { getElementById: () => null, querySelector: () => null },
    iconOk: (n) => typeof n === "string" && !!n,
    deviceGet: (k, d) => d,
    TITLES: {},
    H: () => ({ states: { "light.lab": { state: "on", attributes: {} } } }),
    GL_IDS: [],
    GL_DOMS: [],
  });
  for (const f of ["model.js", "sections.js", "widgetkinds.js", "homewidgets.js"]) vm.runInContext(read(f), ctx, { filename: f });
  const cond = read("conditions.js");
  vm.runInContext(cond.slice(cond.indexOf("var HHMM"), cond.indexOf("/* A service step can call")), ctx);
  const out = plain(ctx.cleanLayout([{ id: "s1", k: "devs", t: "Lab", when: { id: "light.lab", is: "on", not: true }, and: [{ c: "sun", v: "dark" }], devs: [] }]));
  assert.equal(out[0].when, undefined, "no device rule is kept beside the list");
  assert.deepEqual(out[0].and, [
    { c: "state", id: "light.lab", is: "on", not: 1 },
    { c: "sun", v: "dark" },
  ]);
  assert.deepEqual(plain(ctx.cleanLayout(out)), out, "converting twice changes nothing");
  const rules = read("rules.js");
  const ev = vm.createContext({ V_: () => "on", A: () => ({}), H: () => null, condValue: (c) => "on" });
  vm.runInContext(rules.slice(rules.indexOf("function ruleOk"), rules.indexOf("/* Rules that depend on the clock")), ev);
  assert.equal(ev.ruleEvalCond({ c: "state", id: "light.lab", is: "on", not: 1 }), false, "the light is on, so 'is not on' does not hold");
  assert.equal(ev.ruleEvalCond({ c: "state", id: "light.lab", is: "on" }), true);
  assert.equal(ev.ruleOk({ and: [{ c: "state", id: "light.lab", is: "on", not: 1 }] }), false, "the section is hidden as its device rule hid it");
});

test("a note and a state text read an attribute inside an entity", () => {
  const w = world();
  const wk = read("widgetkinds.js");
  vm.runInContext(wk.slice(wk.indexOf("var NOTE_REF"), wk.indexOf("/* A note drawn into")), w);
  w.dom = (id) => id.split(".")[0];
  assert.equal(w.noteSubst("Disk {sensor.lab_alpha:disks.0.used_percent} %"), "Disk 91.5 %");
  assert.equal(w.noteSubst("{sensor.lab_alpha:kind|host=Machine}"), "Machine");
  assert.equal(w.noteSubst("{sensor.lab_alpha:nothing}"), "–");
  assert.equal(w.noteSubst("{sensor.lab_alpha_cpu}"), "37.25");
});

test("a value can be named in the person's words, everywhere it is written, and names are checked", () => {
  const w = world();
  const vn = plain(w.vnClean({ vzdump: "Nightly backup", passed: "Healthy", "<b>": "x", long: "y".repeat(33), empty: " " }));
  assert.deepEqual(vn, { vzdump: "Nightly backup", passed: "Healthy" });
  assert.equal(w.rdFormat({ vn }, "vzdump"), "Nightly backup");
  assert.equal(w.rdFormat({ vn }, "other"), "Other", "a value with no name is written as before");
  assert.equal(w.listText("vzdump", vn), "Nightly backup");
  assert.equal(Object.keys(w.vnClean(Object.fromEntries(Array.from({ length: 80 }, (_, i) => ["k" + i, "v"])))).length, 60, "at most 60 names");
  assert.equal(plain(w.repClean({ pre: "sensor.lab_", vn: { online: "Running" } })).vn.online, "Running");
  assert.equal(w.repName({ nm: "kind", vn: { host: "Main server" } }, "sensor.lab_alpha"), "Main server", "a tile's name can be named too");
});

test("a fill bar is the value against its full number, and nothing for a value that is not a number", () => {
  const w = world();
  assert.equal(w.barFrac(37.5, 100), 0.375);
  assert.equal(w.barFrac("150", 100), 1, "never more than full");
  assert.equal(w.barFrac(-5, 100), 0);
  assert.equal(w.barFrac("online", 100), null);
  assert.equal(w.rdClean({ bar: 0 }, {}).bar, undefined);
  assert.equal(w.rdClean({ bar: 100 }, {}).bar, 100);
});

test("the Status widget says everything is fine, or what needs a look, from its page's widgets and an entity's sentences", () => {
  const w = world();
  const quiet = { kind: "widget", w: "value", wid: "wq", name: "CPU", wx: { id: "sensor.lab_alpha_cpu", p: 90 } };
  const loud = { kind: "widget", w: "value", wid: "wl", name: "CPU", wx: { id: "sensor.lab_alpha_cpu", p: 30 } };
  const plainTile = { kind: "widget", w: "value", wid: "wp", name: "Load", wx: { id: "sensor.nope" } };
  let devs = [quiet, plainTile];
  Object.assign(w, {
    UIROOM: { lab: {} },
    scopeKey: (p) => p,
    secOrder: (p) => (p === "lab" ? [{ id: "s1", devs }] : []),
    ruleOk: () => true,
    itemShown: () => true,
    alertGo: () => {},
    wxVisible: () => true,
  });
  assert.deepEqual(plain(w.statusLines({}, "lab")), [], "nothing to report: everything is fine (a tile with no limits is not watched)");
  devs = [loud, plainTile];
  assert.deepEqual(plain(w.statusLines({}, "lab")), ["CPU: 37.25%"], "a reading past its limit counts, even when it does not go to Attention");
  assert.deepEqual(plain(w.statusLines({ id: "sensor.lab_alpha", at: "failed_units", vn: { "backup.service": "Backup service failed" } }, "lab")), ["CPU: 37.25%", "Backup service failed"]);
  assert.equal(plain(w.monAlerts("lab")).length, 0, "and Attention still takes only what asks for it");
});

test("a note's value can be written as a time ago, a size or a duration", () => {
  const w = world();
  const wk = read("widgetkinds.js");
  vm.runInContext(wk.slice(wk.indexOf("var NOTE_REF"), wk.indexOf("/* A note drawn into")), w);
  w.dom = (id) => id.split(".")[0];
  assert.equal(w.noteSubst("{sensor.lab_alpha:uptime_seconds!dur}"), 'mon_dur_d:{"d":1,"h":2}');
  assert.equal(w.noteSubst("{sensor.lab_alpha:disks.0.size_bytes!bytes}"), "2 GB");
  assert.equal(w.noteSubst("{sensor.lab_alpha:updated!ago}"), "just_now");
});

test("repeated tiles fill their row in balanced columns: no row of two under a row of eight", () => {
  const w = world();
  assert.equal(w.repCols(10, 1800), 5, "ten machines on a wide screen: two rows of five");
  assert.equal(w.repCols(3, 1800), 3, "three disks fill the width");
  assert.equal(w.repCols(10, 760), 3, "a tablet: three across");
  assert.equal(w.repCols(10, 340), 1, "a phone: one across, full width");
  assert.equal(w.repCols(1, 1800), 1);
});

test("a chart adds the live values it sees after its recorded history, and keeps one point per update", () => {
  const w = world();
  const sec = read("sections.js");
  vm.runInContext("var CHH = {};" + sec.slice(sec.indexOf("/* The key a series' points are kept under"), sec.indexOf("/* The history of series that may read attributes")), w);
  const start = sec.indexOf("/* The live points of a source");
  vm.runInContext("var LIVEBUF = {}, LIVEBUF_MAX = 3;" + sec.slice(start, sec.indexOf("function chartLoad")), w);
  const src = { id: "sensor.lab_alpha", at: "uptime_seconds" };
  w.liveSample(src);
  w.liveSample(src);
  assert.equal(w.LIVEBUF["sensor.lab_alpha|uptime_seconds"].length, 1, "the same update is one point");
  for (let i = 1; i <= 5; i++) {
    w.__states["sensor.lab_alpha"] = { ...w.__states["sensor.lab_alpha"], last_updated: new Date(NOW + i * 5000).toISOString(), attributes: { ...w.__states["sensor.lab_alpha"].attributes, uptime_seconds: i } };
    w.liveSample(src);
  }
  assert.equal(w.LIVEBUF["sensor.lab_alpha|uptime_seconds"].length, 3, "the buffer is capped");
  const ds = [{ id: "sensor.lab_alpha_cpu", lv: src }, { id: "sensor.lab_beta_cpu" }];
  const hist = { "sensor.lab_alpha_cpu": [[NOW + 10000, 50]], "sensor.lab_beta_cpu": [[NOW, 1]] };
  const merged = plain(w.withLive(hist, ds));
  assert.deepEqual(merged["sensor.lab_alpha_cpu"].map((p) => p[1]), [50, 3, 4, 5], "only live points after the last recorded one");
  assert.deepEqual(merged["sensor.lab_beta_cpu"], [[NOW, 1]], "a series without live values is unchanged");
  assert.equal(plain(hist)["sensor.lab_alpha_cpu"].length, 1, "the loaded history is not changed");
});

test("a chart can draw only its busiest lines, keeping each line's colour", () => {
  const w = world();
  const sec = read("sections.js");
  vm.runInContext(sec.slice(sec.indexOf("/* The key a series' points are kept under"), sec.indexOf("/* The history of series that may read attributes")), w);
  vm.runInContext(sec.slice(sec.indexOf("/* The series a chart draws"), sec.indexOf("function chartCard")), w);
  const ds = ["a", "b", "c", "d"].map((x) => ({ id: "sensor." + x }));
  const data = { "sensor.a": [[1, 5], [2, 60]], "sensor.b": [[1, 50], [2, 40]], "sensor.c": [[1, 20], [2, 30]], "sensor.d": [] };
  assert.deepEqual(w.chartTop(ds, data, 2).map((d) => d.id), ["sensor.b", "sensor.a"], "the two busiest over the range, not the highest last point");
  assert.equal(w.chartTop(ds, data, 0).length, 4, "no limit: all of them");
  assert.equal(w.chartTop(ds, data, 9).length, 4);
});

test("a chart adds the values it sees arrive, from its live source or its own entity", () => {
  const w = world();
  const sec = read("sections.js");
  vm.runInContext(sec.slice(sec.indexOf("/* The key a series' points are kept under"), sec.indexOf("/* The history of series that may read attributes")), w);
  vm.runInContext("var LIVEBUF = {};" + sec.slice(sec.indexOf("/* Where a series' live points come from"), sec.indexOf("function chartLoad")), w);
  w.LIVEBUF["sensor.a|"] = [[5, 1], [20, 2], [30, 3]];
  w.LIVEBUF["sensor.m|cpu"] = [[40, 9]];
  const own = { id: "sensor.a" },
    other = { id: "sensor.b", lv: { id: "sensor.m", at: "cpu" } };
  const out = w.withLive({ "sensor.a": [[10, 0]], "sensor.b": [[10, 7]] }, [own, other]);
  assert.deepEqual(plain(out["sensor.a"]), [[10, 0], [20, 2], [30, 3]], "own entity: only points after the recorded ones");
  assert.deepEqual(plain(out["sensor.b"]), [[10, 7], [40, 9]], "live source used instead of the series' own entity");
});

test("each problem of a page says since when it has been shown, kept across reloads and forgotten once it is gone", () => {
  const store = {};
  const w = vm.createContext({
    JSON,
    deviceGet: (k, f) => (k in store ? JSON.parse(store[k]) : f),
    deviceSet: (k, v) => (store[k] = JSON.stringify(v)),
  });
  const mon = read("monitor.js");
  vm.runInContext(mon.slice(mon.indexOf("function statusSince("), mon.indexOf("function sinceText(")), w);
  const a = w.statusSince("lab", ["Disk: 95% · sda", "Backups: Overdue"], 1000);
  assert.equal(a["Disk: 95%"], 1000);
  const b = w.statusSince("lab", ["Disk: 96% · sda", "Backups: Overdue"], 5000);
  assert.equal(b["Backups: Overdue"], 1000, "kept");
  assert.equal(b["Disk: 96%"], 5000, "a headline that changes is a new problem");
  const c = w.statusSince("lab", ["Backups: Overdue"], 9000);
  assert.deepEqual(Object.keys(c), ["Backups: Overdue"], "gone problems are forgotten");
  assert.equal(w.statusSince("home", [], 9000) && JSON.parse(store.mon_seen).lab["Backups: Overdue"], 1000, "pages are kept apart");
});

test("a chart's line never goes back in time or past the values around it, however the points come (decision D-63)", () => {
  const w = vm.createContext({ Math });
  const sec = read("sections.js");
  vm.runInContext(sec.slice(sec.indexOf("function chartCurve("), sec.indexOf("/* The chart's picture.")), w);
  /* ten-minute history, then live points seconds apart with a jump, given out of order */
  const pts = [[0, 100], [40, 90], [80, 95], [120, 20], [120.5, 90], [121, 30], [119, 60], [200, 40], [320, 40]];
  const d = w.chartCurve(pts);
  const nums = d.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
  const xs = nums.filter((_, i) => i % 2 === 0),
    ys = nums.filter((_, i) => i % 2 === 1);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] >= xs[i - 1] - 1e-9, "x never decreases: " + xs.slice(i - 1, i + 1));
  assert.ok(Math.min(...ys) >= 20 - 1e-9 && Math.max(...ys) <= 100 + 1e-9, "no control point outside the values, so no overshoot");
  assert.match(d, /^M0\.0 100\.0/);
});

test("no two files of the app define a function of the same name (one would silently replace the other)", () => {
  const files = JSON.parse(readFileSync(new URL("../../custom_components/home_control/frontend/version.json", import.meta.url), "utf8")).files;
  const seen = {};
  for (const f of files)
    for (const m of readFileSync(new URL("../../custom_components/home_control/frontend/" + f, import.meta.url), "utf8").matchAll(/^function ([A-Za-z0-9_$]+)\s*\(/gm))
      (seen[m[1]] ||= []).push(f);
  const twice = Object.entries(seen).filter(([, v]) => v.length > 1);
  assert.deepEqual(twice, []);
});

test("a chart of percentages can use the whole 0 to 100 scale; automatic stays the default and other units are not touched", () => {
  const sec = read("sections.js");
  const axes = (unit, values, full) => {
    const added = [];
    const node = () => ({ appendChild: (x) => added.push(x), addEventListener() {}, children: [{}, {}, {}], firstChild: {}, lastChild: {}, querySelector: () => null });
    const ctx = vm.createContext({
      CHH: { "24h": 24 }, CHCOL: ["red"], A: () => ({ unit_of_measurement: unit }), seriesKey: (d) => d.id, chartCurve: () => "M0 0", hintRow: node, _T: (k) => k,
      fmtNum: String, LOC: () => "en", tfmt: () => "", chartHover() {}, mk: (t, c) => Object.assign(node(), { c }),
    });
    const a = sec.indexOf("function chartDraw(");
    vm.runInContext(sec.slice(a, sec.indexOf("\n}\n", a) + 3), ctx);
    const now = Date.now();
    try {
      ctx.chartDraw(node(), [{ id: "sensor.x" }], { "sensor.x": values.map((v, i) => [now - (values.length - i) * 3600000, v]) }, "24h", "s", [], full);
    } catch (e) {
      if (added.filter((x) => /^ax/.test(x.c || "")).length < 3) throw e;
    }
    return ["ax", "ax mid", "ax lo"].map((c) => added.find((x) => x.c === c).textContent);
  };
  assert.deepEqual(axes("%", [10, 20], true), ["100 %", "50 %", "0 %"]);
  assert.notDeepEqual(axes("%", [10, 20], false), ["100 %", "50 %", "0 %"]);
  assert.deepEqual(axes("°C", [40, 50], true), axes("°C", [40, 50], false));
  assert.match(read("widgetkinds.js"), /if \(x\.fs\) o\.fs = 1;/);
});
