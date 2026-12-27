// SPDX-License-Identifier: GPL-3.0-or-later
// The Scenes page of a lights master's light popup (app/scenetab.js): its own list of scenes from the sources the section chose, folders, order, and nothing of it is in the Effects page any more.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));
const fn = (src, name) => {
  const at = src.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${name} exists`);
  return src.slice(at, src.indexOf("\n}\n", at) + 3);
};
const tab = read("scenetab.js");
const SRC = ["mscSection", "mscItems", "mscKindLabel", "mscFoldersChange", "mscTop"].map((n) => fn(tab, n)).join("\n") + "\nvar MSC_AUTO = {}, MSC_DEFAULT_SRC = [\"hue:@lights\"];";

function world(section = {}, extra = {}) {
  const e = { id: "lights", k: "devs", master: 1, ...section };
  const stored = [
    { id: "c1", name: "Movie", room: "r1", acts: [] },
    { id: "l1", name: "Aurora", room: "r1", live: { palette: [] } },
    { id: "c2", name: "Elsewhere", room: "r2", acts: [] },
  ];
  const states = { "scene.bath_dim": { attributes: { friendly_name: "Bathroom Dim" } } };
  const sandbox = {
    sceneHasTag: () => false,
    cleanTags: () => [],
    secById: (scope, sid) => (scope === "r1" && sid === "lights" ? e : sid === "sc" ? { id: "sc", k: "scenes", scn: ["c2"] } : null),
    masterById: (scope, sid) => (scope === "r1" && sid === "lights" ? e : null),
    STORE: { scenes: stored },
    sceneById: (id) => stored.find((s) => s.id === id) || null,
    sceneAllowed: () => true,
    lpFxOf: () => ({ scenes: ["scene.bath_dim"] }),
    A: (id) => (states[id] || {}).attributes || {},
    UIROOM: { r1: { name: "Robin's Bedroom", area: "robin" } },
    sceneShortName: (name) => name.replace(/^Bathroom /, ""),
    sceneGroupIds: (token) => (token === "group:zone:wardrobe" ? ["scene.ward_a", "scene.ward_b"] : []),
    sceneNameSuffixes: (ids) => (ids.includes("scene.ward_a") && ids.includes("scene.bath_dim") ? { "scene.ward_a": " · Zone", "scene.bath_dim": " · Room" } : {}),
    secScenes: (s) => s.scn.map((id) => stored.find((x) => x.id === id)),
    lightingScenesExtra: () => () => [{ id: "scene.bath_dim", kind: {} }],
    uiChanged() {},
    _T: (k) => k,
    ...extra,
  };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { w: sandbox, e };
}
const keys = (list) => plain(list.map((x) => x.key));

test("the Scenes page is only for the light popup of a lights master section", () => {
  const { w } = world();
  assert.equal(w.mscSection({ key: "m:r1~lights" }).scope, "r1");
  assert.equal(w.mscSection({ key: "m:edit" }), null, "the scene editor's popup has none");
  assert.equal(w.mscSection({ key: "m:r2~lights" }), null, "another page's section of the same id is another section");
  assert.equal(w.mscSection({ key: "light.lamp" }), null);
});

test("with nothing chosen the scenes are the Hue scenes of the lights' areas, and the ones made from its + come first", () => {
  const { w } = world({ scn: ["c1", "l1"] });
  const items = w.mscItems({ root: { key: "m:r1~lights" } });
  assert.deepEqual(keys(items), ["c1", "l1", "scene.bath_dim"]);
  assert.deepEqual(plain(items.map((x) => x.kind)), ["classic", "live", "plugin"], "each says what kind it is");
  assert.equal(items[2].name, "Dim", "the area's name is left out of a Hue scene's name");
});

test("the sources the section chose add their scenes: the scenes made for the pages it names (\"page\" is its own page, as it was called before), by tag, and a scenes section's source is gone", () => {
  const { w } = world({ msrc: ["page"] });
  assert.deepEqual(keys(w.mscItems({ root: { key: "m:r1~lights" } })), ["c1", "l1"], "only the page's own scenes, no Hue scenes");
  const other = world({ msrc: ["page:r2"] });
  assert.deepEqual(keys(other.w.mscItems({ root: { key: "m:r1~lights" } })), ["c2"], "the scenes made for another page");
  const old = world({ msrc: ["sec:sc"] });
  assert.deepEqual(keys(old.w.mscItems({ root: { key: "m:r1~lights" } })), [], "a scenes section is not a source any more");
});

test("a Hue room or zone chosen as a source adds the scenes of that group, with the ones of other sources, once each", () => {
  const { w } = world({ msrc: ["group:zone:wardrobe", "hue:@lights"] });
  const items = w.mscItems({ root: { key: "m:r1~lights" } });
  assert.deepEqual(keys(items), ["scene.ward_a", "scene.ward_b", "scene.bath_dim"]);
  assert.ok(items.every((x) => x.kind === "plugin"));
  assert.deepEqual(keys(world({ msrc: ["group:room:nothing"] }).w.mscItems({ root: { key: "m:r1~lights" } })), [], "a group with no scenes brings none");
});

test("two scenes of one name in a room and in a zone of it say which is which, in the master's tiles", () => {
  const { w } = world({ msrc: ["group:zone:wardrobe", "hue:@lights"] });
  const names = plain(w.mscItems({ root: { key: "m:r1~lights" } }).map((x) => x.name));
  assert.equal(names.find((n) => n.endsWith(" · Zone")) !== undefined, true);
  assert.equal(names.find((n) => n.endsWith(" · Room")) !== undefined, true);
  assert.equal(names.includes("Dim"), false, "the bare name is not left on a scene that has a namesake");
});

test("removing a scenes section does not remove a scene from the master that was made from its own +", () => {
  const { w } = world({ scn: ["c1"], msrc: ["sec:gone"] });
  assert.deepEqual(keys(w.mscItems({ root: { key: "m:r1~lights" } })), ["c1"]);
});

test("folders and the order: scenes in a folder are in its tile, the rest in the order given, new ones last", () => {
  const { w, e } = world({ scn: ["c1", "l1"], mf: [{ id: "f1", n: "Evening", s: ["l1"] }], mtop: ["scene.bath_dim", "c1"] });
  const entries = w.mscTop(w.mscItems({ root: { key: "m:r1~lights" } }), e);
  assert.deepEqual(plain(entries.map((x) => x.key)), ["scene.bath_dim", "c1", "f:f1"]);
  assert.deepEqual(plain(entries[2].scenes.map((x) => x.key)), ["l1"]);
});

test("a folder that loses its last scene is gone, and a scene that no longer exists leaves a folder without a tile", () => {
  const { w, e } = world({ scn: ["c1"], msrc: [], mf: [{ id: "f1", n: "A", s: ["c1"] }, { id: "f2", n: "B", s: ["gone"] }] });
  const entries = w.mscTop(w.mscItems({ root: { key: "m:r1~lights" } }), e);
  assert.deepEqual(plain(entries.map((x) => x.key)), ["f:f1"], "the folder of a scene that is gone has no tile");
  w.mscFoldersChange(e, (folders) => {
    folders[0].s = [];
  });
  assert.deepEqual(plain(e.mf.map((f) => f.id)), ["f2"]);
  w.mscFoldersChange(e, (folders) => {
    folders[0].s = [];
  });
  assert.equal(e.mf, undefined);
});

test("a master keeps its sources, folders and order through the layout clean-up, and drops what is not valid", () => {
  const ctx = vm.createContext({ cleanTags: (l) => (Array.isArray(l) ? l.filter((x) => typeof x === "string" && x) : []), cleanDev: () => null, ENTRE: /^[a-z_]+\.[a-z0-9_]+$/ });
  const model = read("model.js");
  vm.runInContext(model.slice(model.indexOf("function cleanMaster("), model.indexOf("/* A section that has a master")), ctx);
  const run = (s) => plain(ctx.cleanMaster(s, "lights"));
  const out = run({ msrc: ["hue", "page", "page:r2", "page:Bad Id", "hue:bath", "hue:Bad Area", "sec:a1", "tag:bath", "plugin"], mf: [{ id: "f1", n: "X", s: ["c1", "scene.a", "bad key!"] }, { id: "no id!", n: "Y", s: ["c1"] }, { id: "f2", n: "Z", s: [] }], mtop: ["c1", "f:f1", "x y"] });
  assert.deepEqual(
    { msrc: out.msrc, mf: out.mf, mtop: out.mtop },
    {
      msrc: ["hue:@lights", "page", "page:r2", "hue:bath", "tag:bath"],
      mf: [{ id: "f1", n: "X", s: ["c1", "scene.a"] }],
      mtop: ["c1", "f:f1"],
    }
  );
});

test("the Effects page has no Scenes row any more, and the light popup has the Scenes tab after Effects only for a lights master", () => {
  const panel = read("lightpanel.js");
  const fx = panel.slice(panel.indexOf("function lpFxPane("), panel.indexOf("function lpSpeedWord("));
  assert.doesNotMatch(fx, /fx\.scenes/);
  assert.doesNotMatch(fx, /_T\("scenes"\)/);
  assert.match(panel, /if \(!S\.maker && mscSection\(root\)\) modes\.push\("scenes"\);/);
  assert.match(panel, /if \(m === "fx" \|\| m === "scenes" \|\| m === "sync"\) tabs\.appendChild\(mk\("div", "lp-sep"\)\);/);
});

test("the Scenes file is in the list of files, after the light panel", () => {
  const files = JSON.parse(readFileSync(new URL("../../custom_components/home_control/frontend/version.json", import.meta.url), "utf8")).files;
  assert.ok(files.indexOf("app/scenetab.js") === files.indexOf("app/lightpanel.js") + 1);
});

test("a still scene has no stop on its picture, and tapping it again while it is on switches the lights off", () => {
  const tab = read("scenetab.js");
  assert.match(tab, /if \(mscDynamic\(it\)\) sw\.appendChild\(mk\("div", "lp-fxstop", "<i><\/i>"\)\);/);
  const play = tab.slice(tab.indexOf("function mscPlay("), tab.indexOf("\n}\n", tab.indexOf("function mscPlay(")) + 3);
  const calls = [];
  const run = (it, active) => {
    const sandbox = {
      MSC_AUTO: {},
      liveToggle: () => calls.push("live"),
      mscDynamic: (x) => x.kind === "live" || x.dyn,
      mscActive: () => active,
      call: (d, s, data) => calls.push([d, s, plain(data)]),
      runScene: () => calls.push("run"),
      liveStopOn: () => {},
      pluginSceneKind: () => ({ dynamic: () => true, active: () => active, toggle: () => calls.push("toggle"), start: () => calls.push("start") }),
    };
    vm.createContext(sandbox);
    vm.runInContext(play, sandbox);
    calls.length = 0;
    sandbox.mscPlay({ root: { cmd: ["light.a", "light.b"] } }, it);
    return plain(calls);
  };
  assert.deepEqual(run({ kind: "classic", sc: {} }, true), [["light", "turn_off", { entity_id: ["light.a", "light.b"] }]], "a classic scene that is on: off");
  assert.deepEqual(run({ kind: "classic", sc: {} }, false), ["run"], "not on: it runs");
  assert.deepEqual(run({ kind: "plugin", id: "scene.x", dyn: false }, true), [["light", "turn_off", { entity_id: ["light.a", "light.b"] }]], "a still Hue scene that is on: off");
  assert.deepEqual(run({ kind: "plugin", id: "scene.x", dyn: true }, true), ["toggle"], "a moving one stops");
});

test("the pen and dots of the scene that plays stay put when the rows are made again, and a folder that opens slides the page only as far as it needs", () => {
  const tab = read("scenetab.js");
  const apply = tab.slice(tab.indexOf("function apply(list, animate, skip)"), tab.indexOf("wrap.apply = apply;"));
  assert.doesNotMatch(apply, /side\.el\.remove\(\);\s*side = null;\s*\}\s*var all/, "they are not taken away before the rows are made");
  assert.match(apply, /side\.t\.parentNode\.insertBefore\(side\.el, side\.t\.nextSibling\)/, "they are put back after their tile, with the class that has them out");
  assert.match(tab, /to = Math\.min\(want, top - 10\)/, "never above the folder's own top");
  assert.match(tab, /if \(to > box\.scrollTop \+ 1\) mscSlideScroll\(box, to, 340\)/, "a folder that fits moves nothing");
  assert.match(tab, /cards\[id\]\.classList\.add\("open"\);\s*mscRevealCard\(box, cards\[id\]\);/);
  // the helper works out where to slide to from the heights
  const sandbox = { performance: { now: () => 0 }, requestAnimationFrame() {} };
  vm.createContext(sandbox);
  vm.runInContext(tab.slice(tab.indexOf("function mscSlideScroll("), tab.indexOf("/* The Scenes page. */")), sandbox);
  const box = (scrollTop, clientHeight, boxTop = 100) => ({ scrollTop, clientHeight, getBoundingClientRect: () => ({ top: boxTop }) });
  const card = (cardTop, inner) => ({ firstElementChild: { scrollHeight: inner }, getBoundingClientRect: () => ({ top: cardTop }) });
  let b = box(0, 400);
  vm.runInContext("1", sandbox);
  sandbox.mscRevealCard(b, card(150, 120)); // top 50 + 132 + 8 = 190 < 400: it fits
  assert.equal(b.scrollTop, 0, "a short folder that fits: no scroll");
  b = box(0, 400);
  sandbox.mscRevealCard(b, card(400, 500)); // top 300, height 512: want 420, but not above top - 10 = 290
  assert.equal(b.scrollTop, 0, "the scroll is started with an animation, not set in one step");
});

test("the rooms of Hue are sources: the areas named, the page's own area, and the areas of the lights", () => {
  const extra = { sceneIds: (a) => (a === "bath" ? [["scene.bath_dim"], ["scene.plain"]] : a === "robin" ? [["scene.robin_one"]] : []), pluginSceneKind: (id) => (id === "scene.plain" ? null : {}) };
  const named = world({ msrc: ["hue:bath"] }, extra);
  assert.deepEqual(keys(named.w.mscItems({ root: { key: "m:r1~lights" } })), ["scene.bath_dim"], "only the scenes a plugin owns");
  const page = world({ msrc: ["hue:@page"] }, extra);
  assert.deepEqual(keys(page.w.mscItems({ root: { key: "m:r1~lights" } })), ["scene.robin_one"], "the area of the master's page");
  const lights = world({ msrc: ["hue:@lights"] }, extra);
  assert.deepEqual(keys(lights.w.mscItems({ root: { key: "m:r1~lights" } })), ["scene.bath_dim"], "the areas of its lights (what lpFxOf says)");
});

test("the auto scene last played from a master counts as the scene that plays there, so it has its pen and dots, until another scene is played or the lights are off", () => {
  const on = new Set(["light.a"]);
  const played = [];
  const { w } = world({}, {
    isOn: (id) => on.has(id),
    autoScenePlay: (sc) => played.push(sc.id),
    sfxFollow() {},
    sfxEntityLights: () => [],
    liveStopOn() {},
    call() {},
  });
  vm.runInContext(["mscActive", "mscPlay"].map((n) => fn(tab, n)).join("\n"), w);
  const S = { root: { key: "m:r1~lights", cmd: ["light.a", "light.b"] } };
  const other = { root: { key: "m:r2~lights", cmd: ["light.a"] } };
  const arctic = { kind: "auto", key: "a1", sc: { id: "a1" } };
  const love = { kind: "auto", key: "a2", sc: { id: "a2" } };
  assert.equal(w.mscActive(S, arctic), false, "nothing has been played");
  w.mscPlay(S, arctic);
  assert.equal(w.mscActive(S, arctic), true);
  assert.equal(w.mscActive(other, arctic), false, "another master's scenes are its own");
  w.mscPlay(S, arctic);
  assert.deepEqual(played, ["a1", "a1"], "played again it gives out its colours again and switches nothing off");
  w.mscPlay(S, love);
  assert.deepEqual([w.mscActive(S, arctic), w.mscActive(S, love)], [false, true]);
  on.clear();
  assert.equal(w.mscActive(S, love), false, "the lights are off");
  on.add("light.a");
  w.mscPlay(S, { kind: "entity", key: "scene.x", id: "scene.x", name: "X" });
  assert.equal(w.mscActive(S, love), false, "another scene was played");
});
