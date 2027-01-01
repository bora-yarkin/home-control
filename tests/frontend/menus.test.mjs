// SPDX-License-Identifier: GPL-3.0-or-later
// A dropdown closes on a second tap of what opened it, and the Media popup lists the remotes (app/widgets.js, app/media.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (n) => readFileSync(new URL("../../custom_components/home_control/frontend/app/" + n, import.meta.url), "utf8");
const cut = (src, from, to) => {
  assert.ok(src.includes(from) && src.includes(to), from);
  return src.slice(src.indexOf(from), src.indexOf(to));
};

test("a tap on what opened a menu closes it and takes the click that would open it again, whatever it is", () => {
  const listeners = [];
  let closed = 0;
  const anchor = { contains: (t) => t === "inside" };
  const ctx = vm.createContext({
    MENU: { contains: () => false },
    MENU_ANCHOR: anchor,
    closeMenu: () => closed++,
    setTimeout: () => 1,
    clearTimeout() {},
    document: { addEventListener: (n, f) => listeners.push(f), removeEventListener: (n, f) => listeners.splice(listeners.indexOf(f), 1) },
  });
  vm.runInContext(cut(read("widgets.js"), "function menuAway(", "function closeMenu("), ctx);
  ctx.menuAway({ target: "inside" });
  assert.equal(closed, 1);
  let taken = 0;
  listeners[0]({ target: "inside", stopPropagation: () => taken++, preventDefault() {} });
  assert.equal(taken, 1);
  assert.equal(listeners.length, 0, "only the one click");
  ctx.menuAway({ target: "elsewhere" });
  assert.equal(listeners.length, 0, "a tap elsewhere takes nothing");
  for (const f of ["widgets.js", "icons.js"]) assert.doesNotMatch(read(f), /_noopen/);
});

test("the Media popup's remotes: masters and built remotes of visible rooms and sections", () => {
  const master = { kind: "widget", w: "rmaster", wid: "w1", wx: { def: "media_player.tv" } };
  const ctx = vm.createContext({
    UIROOM: { den: {} },
    UI: { layout: { home: [], rooms: { den: [{ id: "media", devs: [master, { kind: "remote", rid: "r1" }, { ...master, wid: "w2", hide: 1 }, { kind: "widget", w: "rmaster", wid: "w3", wx: {} }] }, { id: "off", hide: true, devs: [master] }], gone: [{ id: "m", devs: [master] }] } } },
    rmExists: () => true,
    rmVisible: () => true,
    remoteRow: (d) => "remote " + d.rid,
    remoteMasterRow: (d, key) => "master " + key,
  });
  vm.runInContext(cut(read("media.js"), "function hubRemotes()", "function mediaHub("), ctx);
  assert.deepEqual(Array.from(ctx.hubRemotes(), (r) => r.room + ": " + r.row()), ["den: master den:media:w1", "den: remote r1"]);
});

test("a menu is as tall as its list where the screen has the room, and else as tall as the side with more of it", () => {
  const ctx = vm.createContext({ Math });
  vm.runInContext(cut(read("widgets.js"), "function menuSpot(", "/* A floating layer over the page"), ctx);
  const spot = (...a) => JSON.parse(JSON.stringify(ctx.menuSpot(...a)));
  assert.deepEqual(spot(430, 180, 240, 932, 0), { up: false, height: 430, top: 246 }, "eleven rows under Now playing on a phone need no scrolling");
  assert.deepEqual(spot(300, 700, 760, 932, 0), { up: true, height: 300, top: 394 }, "above when it does not fit below");
  assert.deepEqual(spot(900, 180, 240, 932, 34), { up: false, height: 644, top: 246 }, "the larger side, clear of the home bar");
  assert.deepEqual(spot(900, 600, 660, 932, 0), { up: true, height: 586, top: 8 });
  for (const at of [0, 200, 450, 700, 880]) {
    const s = spot(2000, at, at + 50, 932, 34);
    assert.ok(s.top >= 8 && s.top + s.height <= 932 - 34 - 8 + 0.01, "always on the screen: " + at);
  }
});
