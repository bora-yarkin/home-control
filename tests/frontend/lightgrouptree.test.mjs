// SPDX-License-Identifier: GPL-3.0-or-later
// A light panel whose groups are single lights (a lights master with grouped lights as one light): lights that look the same share a marker, a group is one light until it is separated, a light taken out of a group
// leaves the rest together, and dropping it back makes the group whole again (app/lightpanel.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const panel = readFileSync(new URL("lightpanel.js", APP), "utf8");
const fn = (name) => {
  const at = panel.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${name} exists`);
  return panel.slice(at, panel.indexOf("\n}\n", at) + 3);
};
const SRC = ["lpFrontier", "lpLeaves", "lpOpenKids", "lpCount", "lpFind", "lpFindIn", "lpVisible", "lpShownOf", "lpHolds", "lpLook", "lpSameLook", "lpNodeLook", "lpJoinAlike", "lpHierInit", "lpTrayUnits", "lpSortLights", "lpIsGroup", "lpTrayStruct", "lpTraySig", "lpGroupColours", "lpState"].map(fn).join("\n");

// The lights: a floor lamp group (L, R) and the Iris look the same; the ceiling light does not.
const looks = { "light.l": "warm", "light.r": "warm", "light.iris": "warm", "light.ceil": "blue" };
function build() {
  const sandbox = {
    isOn: () => true,
    A: (id) => ({ brightness: 180, xy_color: looks[id] === "warm" ? [0.5, 0.4] : [0.2, 0.2], color_mode: "xy" }),
    lpCap: () => [1],
    reg() {},
    countOn: () => 1,
  };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  const leaf = (id) => ({ key: id, name: id, icon: "light", cmd: [id], kids: null, parent: null, zones: false });
  const group = (key, kids) => {
    const n = { key, name: key, icon: "light", cmd: kids.flatMap((k) => k.cmd), kids, parent: null, zones: false };
    kids.forEach((k) => (k.parent = n));
    return n;
  };
  const l = leaf("light.l"), r = leaf("light.r"), iris = leaf("light.iris"), ceil = leaf("light.ceil");
  const floor = group("light.floor", [l, r]);
  const root = group("m:x", [floor, iris, ceil]);
  const S = vm.runInContext("lpState", sandbox)(root, true, true);
  return { S, sandbox, nodes: { l, r, iris, ceil, floor, root } };
}
const keys = (list) => Array.from(list, (n) => n.key);

test("lights that look the same share a marker, a group stays one light, and the lights row has the groups as tiles", () => {
  const { S, sandbox, nodes } = build();
  assert.equal(S.hier, true);
  const shown = sandbox.lpVisible(S);
  assert.equal(shown.length, 2, "the floor lamps and the Iris are one marker, the ceiling light another");
  const together = shown.filter((n) => n.virtual)[0];
  assert.deepEqual(keys(together.kids), ["light.floor", "light.iris"], "a group is one light of the marker");
  assert.deepEqual(keys(sandbox.lpTrayUnits(S)), ["light.floor", "light.iris", "light.ceil"]);
  assert.equal(S.ex[nodes.floor.key], undefined, "the group is not opened by itself");
});

test("taking a light out of a group on the wheel opens the group there and leaves the others together, and the lights row keeps the group", () => {
  const { S, sandbox, nodes } = build();
  S.rebuild = () => {};
  S.pullOut(nodes.r);
  const shown = sandbox.lpVisible(S);
  assert.deepEqual(keys(shown.filter((n) => n.virtual)[0].kids), ["light.l", "light.iris"], "the left lamp and the Iris still run together");
  assert.ok(keys(shown).includes("light.r"), "the right lamp has a marker of its own");
  assert.deepEqual(keys(sandbox.lpTrayUnits(S)), ["light.floor", "light.iris", "light.ceil"], "the lights row still has the group as a group: separating a light on the wheel does not separate it there");
});

test("dropping the light back on that marker makes the group whole again, with the Iris", () => {
  const { S, sandbox, nodes } = build();
  S.rebuild = () => {};
  S.pullOut(nodes.r);
  const shown = sandbox.lpVisible(S);
  S.join(shown.filter((n) => n.key === "light.r")[0], shown.filter((n) => n.virtual)[0]);
  const after = sandbox.lpVisible(S);
  assert.deepEqual(keys(after.filter((n) => n.virtual)[0].kids), ["light.floor", "light.iris"]);
  assert.equal(S.ex[nodes.floor.key], undefined, "the group is closed again");
  assert.deepEqual(keys(sandbox.lpTrayUnits(S)), ["light.floor", "light.iris", "light.ceil"]);
});

test("taking a whole group out of a marker leaves it a group with a marker of its own", () => {
  const { S, sandbox, nodes } = build();
  S.rebuild = () => {};
  S.pullOut(nodes.floor);
  const shown = sandbox.lpVisible(S);
  assert.deepEqual(keys(shown).sort(), ["light.ceil", "light.floor", "light.iris"]);
  assert.equal(shown.filter((n) => n.virtual).length, 0, "the Iris alone is not a marker of several");
});

test("a group that is one light shows its icon on its marker, not the number of its lights; a marker of several lights shows the number", () => {
  assert.match(panel, /lpCount\(n\) > 1 && !asIcon \? "<span class='lw-num'>"/);
  assert.match(panel, /lpMarker\(n, list\.length > 1, S\.hier && lpIsGroup\(n\)\)/);
  assert.match(panel, /lpMarker\(k, true, S\.hier && lpIsGroup\(k\)\)/);
  const { sandbox, nodes } = build();
  vm.runInContext(fn("lpIsGroup"), sandbox);
  assert.equal(sandbox.lpIsGroup(nodes.floor), true);
  assert.equal(sandbox.lpIsGroup(nodes.l), false);
  assert.equal(sandbox.lpIsGroup({ kids: [1, 2], virtual: true }), false, "lights that share a marker are not a group");
  assert.equal(sandbox.lpIsGroup({ kids: [1, 2], zones: true }), false, "the zones of a light are not a group");
});

test("tapping an entry of the circle never separates it: a group or a light made of zones lists what it is made of, and a drag needs more than a slip of the finger", () => {
  assert.match(panel, /if \(!moved && bub && S\.hier && cur\.n\.kids\) \{/);
  assert.match(panel, /\(cur\.inBub \? 12 : 6\)/);
});

test("a light dropped on a marker takes that marker's own colour or temperature, not the one its place on the wheel reads as", () => {
  assert.match(panel, /exact = own && isOn\(own\) \? \(isColor \? \{ hs_color: lpHs\(own\) \} : \{ color_temp_kelvin: lpKelvin\(own\) \}\) : null/);
  assert.match(panel, /data = exact && \(exact\.hs_color \|\| exact\.color_temp_kelvin\) \? exact : finger\(/);
});

test("the lights of a circle are spread evenly round the whole circle, not a fixed step apart", () => {
  assert.match(panel, /return -Math\.PI \/ 2 \+ \(i \* 2 \* Math\.PI\) \/ kids\.length;/);
  assert.doesNotMatch(panel, /Math\.min\(\(2 \* Math\.PI\) \/ kids\.length, Math\.PI \/ 4\)/);
});

test("a group of the lights row that is opened has its lights beside it, which can be groups that are opened too", () => {
  const { S, sandbox, nodes } = build();
  const units = () => sandbox.lpTrayStruct(S, sandbox.lpSortLights(sandbox.lpTrayUnits(S), null));
  assert.equal(sandbox.lpTraySig(units()), "light.ceil,light.floor,light.iris");
  S.trayEx["light.floor"] = true;
  assert.equal(sandbox.lpTraySig(units()), "light.ceil,light.floor[light.l,light.r],light.iris", "the group stays, its lights follow it");
  S.trayEx["light.l"] = true;
  assert.equal(sandbox.lpTraySig(units()), "light.ceil,light.floor[light.l,light.r],light.iris", "a light that is not a group has nothing to open");
  assert.deepEqual(Object.keys(S.ex), ["m:x"], "nothing was separated on the wheel");
  assert.deepEqual(keys(sandbox.lpVisible(S).filter((n) => n.virtual)[0].kids), ["light.floor", "light.iris"]);
});

test("a group whose lights run at different colours shows them as a gradient, and one colour when they run alike", () => {
  const w = build();
  vm.runInContext("var avgLight = function (ids) { return ids.length ? (ids[0] === 'light.r' ? [200, 100, 0] : [100, 100, 100]) : null; };", w.sandbox);
  assert.equal(w.sandbox.lpGroupColours({ kids: [{ cmd: ["light.l"] }, { cmd: ["light.l"] }] }), null, "alike: one colour");
  const two = w.sandbox.lpGroupColours({ kids: [{ cmd: ["light.l"] }, { cmd: ["light.r"] }] });
  assert.equal(two.length, 2, "different: the colours of its lights");
  // the colours are drawn as the tile's moving gradient, from the top left to the bottom right
  assert.match(panel, /lpLiveGradient\(t\.fxl, cs\.map\(cssRgb\)\)/);
  assert.match(panel, /"linear-gradient\(135deg," \+ colours\.concat\(\[colours\[0\]\]\)\.join\(","\)/);
});

test("a tap on a group tile opens it beside its tile, with an arrow that closes it, and neither double tap nor long press separates anything", () => {
  assert.match(panel, /if \(!S\.trayEx\[n\.key\]\) expandGroup\(n, el\);/);
  assert.match(panel, /col = mk\("div", "lp-tcol", svg\("chevs"\)\)/);
  assert.doesNotMatch(panel, /S\.openGroup|dblclick/);
});

test("tapping the tile of a group or of a light of a group picks it inside the marker that holds it and separates nothing", () => {
  const { S, sandbox, nodes } = build();
  S.rebuild = () => {};
  // everything runs alike: the whole is one marker
  for (const id of Object.keys(looks)) looks[id] = "warm";
  const s2 = vm.runInContext("lpState", sandbox)(nodes.root, true, true);
  s2.rebuild = () => {};
  assert.deepEqual(keys(sandbox.lpVisible(s2)), ["m:x"], "one marker for all the lights");
  assert.equal(sandbox.lpShownOf(s2, nodes.floor).key, "m:x", "a group is found in it");
  assert.equal(sandbox.lpShownOf(s2, nodes.l).key, "m:x", "and a light of a group");
  s2.reveal(nodes.floor);
  assert.equal(s2.focus.n, nodes.floor, "the marker shows the group's icon");
  assert.equal(s2.ex[nodes.root.key], undefined, "the whole is not separated");
  s2.reveal(nodes.r);
  assert.equal(s2.focus.n, nodes.r, "or the light's");
  looks["light.ceil"] = "blue";
});

test("a group whose lights run at different settings is opened by itself in the lights row (once), and closing it stays closed", () => {
  const { S, sandbox } = build();
  const units = () => sandbox.lpTrayStruct(S, sandbox.lpSortLights(sandbox.lpTrayUnits(S), null));
  assert.equal(sandbox.lpTraySig(units()), "light.ceil,light.floor,light.iris", "running alike: closed");
  const other = build();
  looks["light.r"] = "blue";
  assert.equal(other.sandbox.lpTraySig(other.sandbox.lpTrayStruct(other.S, other.sandbox.lpSortLights(other.sandbox.lpTrayUnits(other.S), null))), "light.ceil,light.floor[light.l,light.r],light.iris", "different: open, beside its tile");
  other.S.trayEx["light.floor"] = false;
  assert.equal(other.sandbox.lpTraySig(other.sandbox.lpTrayStruct(other.S, other.sandbox.lpSortLights(other.sandbox.lpTrayUnits(other.S), null))), "light.ceil,light.floor,light.iris", "closed by the person: it stays closed");
  looks["light.r"] = "warm";
});

// What the line under a light's name says.
function doing(over = {}) {
  const sandbox = {
    V_: (e) => (over.off && over.off.includes(e) ? "off" : "on"),
    A: (e) => ({ effect: (over.fx || {})[e] || "off", dynamics: (over.dynamics || {})[e] || "none" }),
    lpFxLight: (e) => e,
    pluginPlays: (e) => (over.sync || []).includes(e),
    lpFxLabel: (f) => f[0].toUpperCase() + f.slice(1),
    _T: (k) => ({ tile_sync: "Sync", tile_dynamics: "Dynamics", tile_static: "Static", tile_mixed: "Mixed" })[k] || k,
    cap: (s) => s,
  };
  vm.createContext(sandbox);
  vm.runInContext(["lpLightDoing", "lpLeaves", "lpTileDoing"].map(fn).join("\n"), sandbox);
  return sandbox;
}

test("under a light's name: the effect it runs, Dynamics for a scene that moves, Sync for a sync, Static for one colour, nothing when it is off", () => {
  const w = doing({ fx: { "light.bed": "candle" }, sync: ["light.iris"], off: ["light.off"] });
  const dyn = { "light.scene": 1 };
  assert.equal(w.lpLightDoing("light.bed", dyn), "Candle");
  assert.equal(w.lpLightDoing("light.iris", dyn), "Sync", "a plugin says a sync plays on it");
  assert.equal(w.lpLightDoing("light.scene", dyn), "Dynamics");
  assert.equal(w.lpLightDoing("light.plain", dyn), "Static");
  assert.equal(w.lpLightDoing("light.off", dyn), "");
  const hue = doing({ dynamics: { "light.play": "dynamic_palette" } });
  assert.equal(hue.lpLightDoing("light.play", {}), "Dynamics", "the bridge says the light plays a scene's colours");
  assert.equal(hue.lpLightDoing("light.other", {}), "Static", "dynamics none is one colour");
});

test("an opened group is exactly as wide as its lights, and opening and closing move tiles and clip, which never lay the row out again", () => {
  const css = readFileSync(new URL("../dashboard.css", APP), "utf8");
  /* not min-width:max-content: Safari counts the width of a tile's name (longer than the tile) in it, so a group with long names came out wider than its lights and the tile after it sat further away than the others */
  assert.match(css, /\.lp-tg\{[^}]*min-width:0\}/);
  assert.doesNotMatch(css, /\.lp-tg\{[^}]*max-content/);
  assert.doesNotMatch(css.match(/\.lp-tg\{[^}]*\}/)[0], /gap/, "spaced with margins: Safari leaves a flex container's gap out of its content width");
  assert.match(css, /\.lp-tg>\*\+\*\{margin-left:10px\}/);
  assert.match(css, /\.lp-tile\{[^}]*flex:0 0 98px/, "the width the group is worked out from");
  assert.match(css, /\.lp-tcol\{flex:0 0 30px;width:30px/);
  assert.match(panel, /g\.style\.width = g\.style\.flexBasis = groupWidth\(g\) \+ "px"/, "an opened group is as wide as its lights, said outright");
  // the slide: a clip on the section and a translate of the tiles after it, with one timing; nothing animates a width
  assert.match(panel, /wrap\.animate\(\[\{ clipPath: "inset\(0 100% 0 0\)" \}, \{ clipPath: "inset\(0 0 0 0\)" \}\], LP_SLIDE\)/);
  assert.match(panel, /s\.animate\(\[\{ transform: "translateX\(" \+ -shift \+ "px\)" \}, \{ transform: "translateX\(0\)" \}\], LP_SLIDE\)/);
  assert.doesNotMatch(panel, /width: "0px"/);
  // closing: the section goes and the slide of the tiles is cancelled in the same moment
  assert.match(panel, /wrap\.remove\(\);[\s\S]*moved\.forEach\(function \(a\) \{\s*a\.cancel\(\);/);
});

test("a tile of several lights says what they all do, and Mixed when they do not do the same", () => {
  const w = doing({ fx: { "light.a": "candle" } });
  const leaf = (id) => ({ cmd: [id], kids: null });
  const group = (...ids) => ({ cmd: ids, kids: ids.map(leaf) });
  assert.equal(w.lpTileDoing(group("light.b", "light.c"), {}), "Static");
  assert.equal(w.lpTileDoing(group("light.a", "light.b"), {}), "Mixed");
  assert.equal(w.lpTileDoing(group("light.a", "light.a"), {}), "Candle");
});

test("the tile of a light has the line under its name, kept up to date with the light", () => {
  assert.match(panel, /var doing = mk\("div", "lp-ts"\);/);
  assert.match(panel, /if \(t\.sub\) t\.sub\.textContent = lpTileDoing\(t\.n, dyn\);/);
  assert.match(panel, /Object\.keys\(s\)\.forEach\(function \(sid\) \{\s*\(s\[sid\]\.lights \|\| \[\]\)/, "the lights of the live scenes that run");
  assert.match(panel, /kind\.lights && kind\.dynamic\(id\) && kind\.active\(id\)/, "and of a plugin's scenes that play");
});

test("tapping an opened group again closes it, and the arrow between has no background and spins half a turn back when it closes and forward when it opens", () => {
  assert.match(panel, /else \{\s*var open = el\.nextElementSibling;[\s\S]*collapseGroup\(n, open\);/);
  assert.match(panel, /spin\(wrap, 180, 0\)/, "forward when it opens");
  assert.match(panel, /spin\(wrap, 0, 180\)/, "back when it closes");
  const css = readFileSync(new URL("../dashboard.css", APP), "utf8");
  assert.doesNotMatch(css.match(/\.lp-tcol\{[^}]*\}/)[0], /background|border-radius/);
});


test("opening a group slides the row so the group and its lights are in view, and closing one slides it back with the rest instead of letting the browser pull it in", () => {
  assert.match(panel, /if \(end > tray\.scrollLeft \+ tray\.clientWidth\) scrollTrayTo\(Math\.max\(0, Math\.min\(end - tray\.clientWidth, leftIn\(tileEl\) - 8\)\), LP_SLIDE\.duration\);/);
  assert.match(panel, /after = Math\.max\(0, tray\.scrollWidth - shift - tray\.clientWidth\);\s*if \(tray\.scrollLeft > after\) scrollTrayTo\(after, LP_SLIDE\.duration\);/);
});

test("lights that run differently do not share a marker, however close their colours are: an effect, a moving palette and a still colour are three things", () => {
  const states = {
    "light.still": { state: "on", attributes: { brightness: 100, xy_color: [0.5, 0.4], color_mode: "xy", effect: "off", dynamics: "none" } },
    "light.still2": { state: "on", attributes: { brightness: 102, xy_color: [0.502, 0.4], color_mode: "xy", effect: "off", dynamics: "none" } },
    "light.fire": { state: "on", attributes: { brightness: 100, xy_color: [0.5, 0.4], color_mode: "xy", effect: "fire", dynamics: "none" } },
    "light.moving": { state: "on", attributes: { brightness: 100, xy_color: [0.5, 0.4], color_mode: "xy", effect: "off", dynamics: "dynamic_palette" } },
    "light.moving2": { state: "on", attributes: { brightness: 100, xy_color: [0.501, 0.4], color_mode: "xy", effect: "off", dynamics: "dynamic_palette" } },
  };
  const sandbox = { isOn: (e) => states[e].state === "on", A: (e) => states[e].attributes };
  vm.createContext(sandbox);
  vm.runInContext(["lpLook", "lpSameLook"].map(fn).join("\n"), sandbox);
  const same = (a, b) => sandbox.lpSameLook(sandbox.lpLook(a), sandbox.lpLook(b));
  assert.equal(same("light.still", "light.still2"), true, "two lights that show the same colour");
  assert.equal(same("light.still", "light.fire"), false, "an effect is not a still colour");
  assert.equal(same("light.still", "light.moving"), false, "a live scene is not a still colour");
  assert.equal(same("light.fire", "light.moving"), false);
  assert.equal(same("light.moving", "light.moving2"), true, "two lights in a live scene at the same colour at the moment");
});

test("lights put in one marker because they looked alike are taken apart when one of them changes (on the second check), put together again when they look alike again, and what the person made stays", () => {
  for (const id of Object.keys(looks)) looks[id] = "warm";
  looks["light.ceil"] = "blue";
  const { S, sandbox, nodes } = build();
  assert.equal(S.resplit(), false, "nothing changed: nothing to take apart");
  looks["light.iris"] = "blue";
  assert.equal(S.resplit(), false, "the first check only notes it, so a light that crosses a limit for a moment does not shake the wheel");
  assert.equal(S.resplit(), true, "the Iris no longer looks like the floor lamps");
  assert.deepEqual(keys(sandbox.lpVisible(S).filter((n) => n.virtual)[0].kids), ["light.iris", "light.ceil"], "the floor lamps are on their own, and the Iris is with the ceiling light, which it now looks like");
  looks["light.iris"] = "warm";
  S.resplit();
  assert.equal(S.resplit(), true, "and when it looks like them again they are together again, as when the panel opens");
  assert.equal(sandbox.lpVisible(S).filter((n) => n.virtual).length, 1);
  // a panel the person has changed by hand keeps what they made, and only takes apart what it put together itself
  S.touched = true;
  const handmade = S.makeVirtual([nodes.floor, nodes.ceil], "light");
  S.joined = [handmade];
  assert.equal(S.resplit(), false, "dropped on one another by the person: it stays, whatever the colours are");
  assert.ok(S.joined.includes(handmade));
  assert.match(panel, /if \(!bub && S\.resplit\(\)\) return S\.rebuild\(\);/, "the circle checks it whenever the lights change, but never while a circle of lights is open or a finger is on it");
});

test("a whole room left as one marker because every light looked alike opens into the lights when one of them changes", () => {
  for (const id of Object.keys(looks)) looks[id] = "warm";
  const { S, sandbox, nodes } = build();
  assert.deepEqual(keys(sandbox.lpVisible(S)), ["m:x"], "everything alike: one marker");
  assert.equal(S.resplit(), false);
  looks["light.ceil"] = "blue";
  S.resplit();
  assert.equal(S.resplit(), true, "the ceiling light stopped looking like the rest");
  assert.equal(S.ex[nodes.root.key], true, "the whole is opened where it was");
  assert.deepEqual(keys(sandbox.lpVisible(S).filter((n) => !n.virtual)), ["light.ceil"], "the ceiling light has its own marker, the others stay together");
});

test("when one light of a marker changes the others that still look alike stay together, they do not all fall apart", () => {
  for (const id of Object.keys(looks)) looks[id] = "warm";
  const { S, sandbox } = build();
  assert.deepEqual(keys(sandbox.lpVisible(S)), ["m:x"]);
  looks["light.iris"] = "blue";
  S.resplit();
  assert.equal(S.resplit(), true);
  const shown = sandbox.lpVisible(S);
  assert.deepEqual(keys(shown.filter((n) => n.virtual)[0].kids), ["light.floor", "light.ceil"], "the floor lamps and the ceiling light still run alike");
  assert.ok(keys(shown).includes("light.iris"), "the Iris has a marker of its own");
});

test("two screens that show the same lights arrange the wheel the same, whatever each saw before: the arrangement follows what the lights do", () => {
  for (const id of Object.keys(looks)) looks[id] = "warm";
  const open = build(); // a screen that was open when the lights changed
  looks["light.iris"] = "blue";
  open.S.resplit();
  open.S.resplit();
  const fresh = build(); // a screen that opens now
  const sig = (w) => sandbox_sig(w);
  function sandbox_sig(w) {
    return w.sandbox.lpVisible(w.S).map((n) => (n.virtual ? "[" + keys(n.kids).join(",") + "]" : n.key)).join("|");
  }
  assert.equal(sig(open), sig(fresh), "the screen that was open follows the lights to what a screen that opens now shows");
  looks["light.iris"] = "warm";
  looks["light.ceil"] = "blue";
});

test("the white range of a marker or a wheel is what every one of its lights can show, so a group helper that reports 1000 to 20000 does not put every marker in the wrong place", () => {
  const range = {
    "light.group": [1000, 20000],
    "light.a": [2000, 6535],
    "light.b": [2237, 6535],
  };
  const sandbox = {
    isOn: () => true,
    lpCap: (n) => n.cmd,
    A: (e) => ({ min_color_temp_kelvin: range[e][0], max_color_temp_kelvin: range[e][1] }),
  };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpKrange"), sandbox);
  assert.deepEqual(Array.from(sandbox.lpKrange({ cmd: ["light.group", "light.a", "light.b"] })), [2237, 6535], "the lights' common range, whatever order they come in");
  assert.deepEqual(Array.from(sandbox.lpKrange({ cmd: ["light.group"] })), [1000, 20000], "a light alone has its own range");
  range["light.b"] = [6600, 7000];
  assert.deepEqual(Array.from(sandbox.lpKrange({ cmd: ["light.a", "light.b"] })), [2000, 6535], "lights with nothing in common: the first one's range, as before");
});

test("under the mode a tile says the brightness its lights that are on run at and the temperature of those on a white; nothing while they are off", () => {
  const A = {
    "light.a": { brightness: 255, color_mode: "color_temp", color_temp_kelvin: 2700 },
    "light.b": { brightness: 128, color_mode: "color_temp", color_temp_kelvin: 3500 },
    "light.c": { brightness: 128, color_mode: "hs" },
  };
  const sandbox = {
    A: (e) => A[e],
    briNow: (e) => A[e].brightness,
    isOn: (e) => e !== "light.off",
    lpFxOwners: (l) => l,
    _T: (k) => (k === "k" ? " K · " : k),
  };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpTileLevels"), sandbox);
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.a"] }), "100% · 2700K");
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.a", "light.b"] }), "75% · 3100K");
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.c"] }), "50%", "a colour has no temperature");
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.off"] }), "");
  assert.match(panel, /if \(t\.lv\) t\.lv\.textContent = lpTileLevels\(t\.n\);/);
});

test("a light that plays effects its member lights do not list is one light for effects and for its tile's level", () => {
  // Govee's ceiling light: a group of its centre panel and its ring, which list no effects of their own.
  const A = {
    "light.ceiling": { brightness: 102, effect_list: ["Aurora"], entity_id: ["light.centre", "light.ring"] },
    "light.centre": { brightness: 140 },
    "light.ring": { brightness: 166, effect_list: [] },
    "light.hue_group": { brightness: 128, effect_list: ["candle"], entity_id: ["light.hue_a", "light.hue_b"] },
    "light.hue_a": { brightness: 128, effect_list: ["candle"] },
    "light.hue_b": { brightness: 128, effect_list: ["candle"] },
  };
  const members = (id) => A[id].entity_id || [];
  const sandbox = { A: (e) => A[e], briNow: (e) => A[e].brightness, isOn: () => true, lightMembers: members, zoneMembers: () => [], _T: (k) => k, Array };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpFxPlaysItself") + fn("lpFxOwners") + fn("lpTileLevels"), sandbox);
  assert.deepEqual([...sandbox.lpFxOwners(["light.ceiling"])], ["light.ceiling"]);
  assert.deepEqual([...sandbox.lpFxOwners(["light.hue_group"])], ["light.hue_a", "light.hue_b"], "a group whose lights have the effects: its lights play them");
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.ceiling"] }), "40%", "the brightness it was set to, not its parts' average (60 %)");
});

test("a light made of zones shows its own brightness on its tile, not the average of its zones", () => {
  // A gradient light at 40 % playing a scene: its zones report 65 % and 55 %.
  const A = {
    "light.ceiling": { brightness: 102, color_mode: "rgb", entity_id: ["light.ring", "light.centre"], zone_colors: [] },
    "light.ring": { brightness: 166, color_mode: "rgb" },
    "light.centre": { brightness: 140, color_mode: "rgb" },
    "light.lamp": { brightness: 204, color_mode: "rgb" },
    "light.room": { entity_id: ["light.ceiling", "light.lamp"] },
  };
  const members = (id) => A[id].entity_id || [];
  const sandbox = {
    A: (e) => A[e],
    briNow: (e) => A[e].brightness,
    isOn: () => true,
    lightMembers: members,
    zoneMembers: (id) => (Array.isArray(A[id].zone_colors) ? members(id) : []),
    _T: (k) => k,
  };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpFxPlaysItself") + fn("lpFxOwners") + fn("lpTileLevels"), sandbox);
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.ceiling"] }), "40%");
  assert.equal(sandbox.lpTileLevels({ cmd: ["light.room"] }), "60%", "a group's zoned light counts once, at 40 %, beside the lamp at 80 %");
});

test("a tile keeps its width whatever its lines say: a long effect name is cut, not widening the tile", () => {
  assert.match(readFileSync(new URL("../dashboard.css", APP), "utf8"), /\.lp-tile\{[^}]*flex:0 0 98px;min-width:0;/);
});

test("the style button opens the style of the light selected or of the light its selected part belongs to, never of a group or a master", () => {
  const styled = { "light.ceiling": 1, "light.strip": 1 };
  const sandbox = { pluginStyle: (id) => (styled[id] ? {} : null) };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpStyleNode"), sandbox);
  const node = (key, cmd, parent) => ({ key, cmd: cmd || [key], parent: parent || null });
  const ceiling = node("light.ceiling");
  const master = node("m:room", ["light.ceiling", "light.lamp"]);
  const at = (n) => sandbox.lpStyleNode({ target: () => n });
  assert.equal(at(ceiling), ceiling, "a group of its own lights (no zones) has its style");
  assert.equal(at(node("light.ring", null, ceiling)), ceiling, "its ring opens the ceiling light's style");
  assert.equal(at(node("light.lamp", null, master)), null);
  assert.equal(at(master), null, "a master is no single light, though its first light has a style");
  const strip = node("light.strip");
  assert.equal(at(node("light.strip_zone_1", null, strip)), strip, "a zone of a gradient strip opens the strip's style, as before");
});

// Govee's ceiling light: a group of its centre panel and its ring, the ring a light made of twelve wedges. In a white, the wedges report the white's RGB tint, which is not
// the white a lamp at the same temperature reports; the ring itself says it is that white.
test("a light made of zones in a white looks as that white, so it shares a marker with the lamps at that temperature", () => {
  const lights = readFileSync(new URL("lights.js", APP), "utf8");
  const stops = lights.slice(lights.indexOf("function lightStops("), lights.indexOf("\n}\n", lights.indexOf("function lightStops(")) + 3);
  const white = { brightness: 255, color_mode: "color_temp", color_temp_kelvin: 3000, xy_color: [0.437, 0.404] };
  const tint = { brightness: 255, color_mode: "rgb", xy_color: [0.491, 0.396] };
  const attrs = {
    "light.centre": white,
    "light.ring": { ...white, zone_colors: Array(12).fill([0.491, 0.396]) },
    "light.lamp": { ...white, color_temp_kelvin: 3003 },
  };
  const sandbox = { isOn: () => true, A: (id) => attrs[id] || tint, liveXyRgb: (x, y) => [x, y, 0], lpCap: () => [1], reg() {}, countOn: () => 1 };
  vm.createContext(sandbox);
  vm.runInContext(SRC + "\n" + stops, sandbox);
  const leaf = (id) => ({ key: id, name: id, icon: "light", cmd: [id], kids: null, parent: null, zones: false });
  const wedges = Array.from({ length: 12 }, (_, i) => leaf(`light.wedge_${i}`));
  const ring = { ...leaf("light.ring"), kids: wedges, zones: true };
  wedges.forEach((w) => (w.parent = ring));
  const ceiling = { key: "light.ceiling", name: "ceiling", icon: "light", cmd: ["light.ceiling"], kids: [leaf("light.centre"), ring], parent: null, zones: false };
  ceiling.kids.forEach((k) => (k.parent = ceiling));
  const lamp = leaf("light.lamp");
  const root = { key: "m:x", name: "x", icon: "light", cmd: ["light.ceiling", "light.lamp"], kids: [ceiling, lamp], parent: null, zones: false };
  [ceiling, lamp].forEach((k) => (k.parent = root));
  assert.equal(sandbox.lpNodeLook(ring).mode, "color_temp");
  const S = vm.runInContext("lpState", sandbox)(root, true, true);
  assert.deepEqual(keys(sandbox.lpVisible(S)), ["m:x"], "the whole is one marker: every light shows the same white");

  // In colours the ring is its wedges: a ring of one colour still matches a lamp of that colour, a ring of several does not.
  attrs["light.ring"] = { ...tint, zone_colors: [[0.2, 0.2], ...Array(11).fill([0.491, 0.396])] };
  assert.equal(sandbox.lpNodeLook(ring).mode, "rgb", "the wedges' look, while each is the same");
  wedges[0].cmd = ["light.wedge_blue"];
  attrs["light.wedge_blue"] = { ...tint, xy_color: [0.2, 0.2] };
  assert.equal(sandbox.lpNodeLook(ring), null);
});
