// SPDX-License-Identifier: GPL-3.0-or-later
// Auto scenes and scene tags (app/autoscenes.js).
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v));
const piece = (file, from, to) => {
  const s = read(file);
  const a = s.indexOf(from);
  return s.slice(a, to ? s.indexOf(to, a) : undefined);
};

function sandbox(extra = {}) {
  const ctx = vm.createContext({ STORE: { scenes: [] }, Math, JSON, Array, Object, ...extra });
  vm.runInContext(piece("model.js", "/* The tags of a scene", "function cleanLayout"), ctx);
  vm.runInContext(piece("store.js", "/* An auto scene: up to ten colours", "function cleanStore"), ctx);
  vm.runInContext(piece("scenes.js", "/* Whether a scene has any of these tags. */", "function scnToggle"), ctx);
  return ctx;
}

test("tags are lower case words, once each, at most twelve, and the search of them ignores case", () => {
  const c = sandbox({ sceneAllowed: () => true, sceneById: () => null });
  assert.deepEqual(plain(c.cleanTags(["Bathroom", " bathroom ", "BED  room", "", 5, "x"])), ["bathroom", "bed room", "x"]);
  assert.equal(c.cleanTags(Array.from({ length: 30 }, (_, i) => "t" + i)).length, 12);
});

test("the tags of the home are the tags the scenes have; a tag no scene has is gone", () => {
  const c = sandbox();
  c.STORE.scenes = [{ id: "a", tags: ["bath", "warm"] }, { id: "b", tags: ["warm"] }];
  assert.deepEqual(plain(c.sceneTags()), ["bath", "warm"]);
  c.STORE.scenes = [{ id: "b", tags: ["warm"] }];
  assert.deepEqual(plain(c.sceneTags()), ["warm"], "its last scene was deleted");
});

test("an auto scene keeps up to ten colours, each a colour or a white with a brightness, and drops what is not one", () => {
  const c = sandbox();
  const out = plain(c.cleanAuto({ colors: [{ h: 10, s: 80, b: 50 }, { k: 2700 }, { h: 999, s: 1 }, { k: 100 }, ...Array.from({ length: 12 }, () => ({ h: 1, s: 1, b: 500 }))] }));
  assert.equal(out.colors.length, 10);
  assert.deepEqual(out.colors[0], { h: 10, s: 80, b: 50 });
  assert.deepEqual(out.colors[1], { k: 2700, b: 100 });
  assert.equal(out.colors[2].b, 100, "brightness is at most 100");
  assert.equal(c.cleanAuto({ colors: [] }), null);
});

test("playing an auto scene gives every light one colour of it at random, uses every colour when there are lights enough, and lights that cannot show a colour keep to the brightness", () => {
  const calls = [];
  const ctx = vm.createContext({
    Math, JSON, Array, Object,
    lightIndividuals: (ids) => ids,
    V_: () => "on",
    gate: (ids, go) => go(),
    liveStopOn() {},
    lightCaps: (id) => (id === "light.w" ? { white: true } : { color: true, white: true }),
    call: (d, s, data) => calls.push(plain(data)),
    toast() {},
    _T: (k) => k,
    sfxChosen: () => null,
    sfxColourPick: () => null,
    sfxTakers: () => ({ ids: [], covered: {} }),
    sfxStart() {},
  });
  vm.runInContext(piece("autoscenes.js", "function autoScenePlay", "/* ---- the editor ---- */"), ctx);
  const sc = { name: "S", auto: { colors: [{ h: 0, s: 100, b: 40 }, { h: 120, s: 100, b: 60 }, { k: 2700, b: 80 }] } };
  ctx.autoScenePlay(sc, ["light.a", "light.b", "light.c", "light.d", "light.e", "light.w"]);
  const lit = calls.flatMap((c) => c.entity_id);
  assert.deepEqual(lit.sort(), ["light.a", "light.b", "light.c", "light.d", "light.e", "light.w"], "every light is given something");
  const used = new Set(calls.filter((c) => c.hs_color || c.color_temp_kelvin).map((c) => JSON.stringify(c.hs_color || c.color_temp_kelvin)));
  assert.ok(used.size >= 2);
  assert.ok(calls.every((c) => typeof c.brightness_pct === "number"));
  assert.ok(!calls.some((c) => c.entity_id.includes("light.w") && c.hs_color), "a white-only light is never given a hue");
});

test("auto scenes and tags are wired: the new scene page offers Auto scene, the editors have a Tags row, a master and a scenes section can take in or leave out by tag", () => {
  assert.match(read("scenenew.js"), /autoSceneNew\(scope, target\)/);
  assert.match(read("staticmaker.js"), /sceneTagsRow\(d\)/);
  assert.match(read("livemaker.js"), /sceneTagsRow\(LMK\)/);
  assert.match(read("scenetab.js"), /sceneSourceTiles\(\s*box,/);
  assert.match(read("manage.js"), /sceneCollectionSettings\(box, d\)/);
  assert.match(read("scenes.js"), /return autoScenePlay\(sc, place \|\| autoPageLights\(at\)\);/);
  assert.ok(JSON.parse(readFileSync(new URL("../../custom_components/home_control/frontend/version.json", import.meta.url), "utf8")).files.includes("app/autoscenes.js"));
});

test("a master takes in the scenes made for any pages it names (page:<id>), and the pages and tags are always on its Scenes settings", () => {
  const tab = read("scenetab.js");
  assert.match(tab, /src\.indexOf\("page:"\) === 0/);
  assert.match(tab, /sceneSourceTiles\(/);
  assert.match(read("autoscenes.js"), /multiTile\(\s*_T\("src_pages"\)[\s\S]*multiTile\(\s*_T\("src_tags"\)/, "one Rooms dropdown and one Tags dropdown, side by side");
  assert.doesNotMatch(read("autoscenes.js"), /src_leave_out|sceneTagLeaveOut/, "no separate leave-out dropdown");
  assert.doesNotMatch(tab, /scene_source_page|scene_source_section_sub/, "the older choices are not offered");
  const model = read("model.js");
  assert.match(model, /page:\[a-z0-9_-\]\{1,24\}/);
  assert.match(model, /if \(sp\.length\) c\.spage = sp;/);
  assert.match(read("autoscenes.js"), /function sceneCollectionSettings[\s\S]*sceneSourceTiles/);
});

test("the colours of an auto scene go to the colour wheel and come back the same, colours and whites, each with its brightness", () => {
  const ctx = vm.createContext({ liveXyHs: () => [12, 34] });
  vm.runInContext(piece("autoscenes.js", "/* The scene's colours as the colour lights", "/* What the editor holds now"), ctx);
  const colors = [{ h: 10, s: 80, b: 50 }, { k: 2700, b: 100 }];
  assert.deepEqual(plain(ctx.autoPalette(colors)), [{ hs: [10, 80], b: 50 }, { k: 2700, b: 100 }]);
  assert.deepEqual(plain(ctx.autoColours(ctx.autoPalette(colors))), colors);
  assert.deepEqual(plain(ctx.autoColours([{ xy: [0.4, 0.4] }])), [{ h: 12, s: 34, b: 100 }]);
});

test("the editor is the light popup's colour wheel on the dashboard's own colour lights, with no ready-made swatches", () => {
  const src = read("autoscenes.js");
  assert.match(src, /lightPanel\(b, root, \{\s*maker: true,\s*still: true,/);
  assert.match(src, /liveMakerColours\(stepper, root, colorNode, AUTOED\)/, "colours are added and removed as in the live scene maker");
  assert.match(src, /separate = true/, "the colours stand apart, no blend line");
  assert.doesNotMatch(src, /AUTO_HUES|AUTO_WHITES|swatch\(/);
  assert.match(read("lightpanel.js"), /if \(S\.maker && !S\.still\) return lpMakerBrightness\(S\);/, "the brightness button sets the chosen colour's brightness");
  assert.match(read("vlights.js"), /separate: separate/, "removing a colour keeps them apart");
});

test("an auto scene is tagged \"auto scene\" when made, belongs to no room, and changes only the lights of the page it is played from", () => {
  assert.match(read("autoscenes.js"), /tags: \[AUTO_TAG\]/);
  assert.match(read("autoscenes.js"), /var AUTO_TAG = "auto scene";/);
  const played = [];
  const ctx = vm.createContext({
    VIEW: "master",
    sceneAllowed: (sc) => sc.room !== "guest",
    autoPageLights: (page) => [page],
    autoScenePlay: (sc, ids) => played.push(ids[0]),
    toast: () => played.push("refused"),
    _T: (k) => k,
  });
  vm.runInContext(piece("scenes.js", "function runScene(sc, page, place)", "  if (!sceneAllowed(sc)) {\n    toast") + "}", ctx);
  const sc = { auto: { colors: [] }, room: "bora" };
  ctx.runScene(sc, "living");
  ctx.runScene(sc);
  ctx.runScene(sc, "guest");
  assert.deepEqual(played, ["living", "master", "refused"], "the page it is played from, else the one open; never the room it was made in");
  assert.match(read("scenes.js"), /var page = secKey\(\);[\s\S]*runScene\(sc, page\)/);
  assert.match(read("access.js"), /!ACCESS_ME \|\| sc\.auto \|\| sc\.room === "home"/);
});
