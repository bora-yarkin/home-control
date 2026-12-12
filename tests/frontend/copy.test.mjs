// SPDX-License-Identifier: GPL-3.0-or-later
// Copying a device, a widget or a section to another place (app/copy.js, decision D-63): the copy has ids of its own and takes what is in its popup along.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL("../../custom_components/home_control/frontend/app/" + name, import.meta.url), "utf8");

function world(pages) {
  let n = 0;
  const w = vm.createContext({
    JSON,
    PAGES: pages,
    secOrder: (sk) => pages[sk] || (pages[sk] = []),
    setSecOrder: (sk, arr) => (pages[sk] = arr),
    newSecId: (list) => "s" + (list.length + 100),
    widgetNewId: () => "wnew" + ++n,
    masterNewId: (scope) => "lm_" + scope + "_" + ++n,
    uiChanged: () => (w.changed = (w.changed || 0) + 1),
  });
  vm.runInContext(read("copy.js"), w);
  return w;
}

test("a copied Popup widget gets a new id and a copy of its popup on the page it goes to; the original is untouched", () => {
  const pages = {
    "room:lab": [
      { id: "s1", k: "devs", devs: [{ kind: "widget", w: "popup", wid: "wp", name: "Servers" }] },
      { id: "s2", k: "devs", of: "wp", devs: [{ kind: "widget", w: "value", wid: "wv", name: "CPU" }] },
    ],
    home: [{ id: "h1", k: "devs", devs: [] }],
  };
  const w = world(pages);
  w.copyDevTo(pages["room:lab"][0].devs[0], "room:lab", "home", pages.home[0]);
  const copy = pages.home[0].devs[0];
  assert.notEqual(copy.wid, "wp");
  const popup = pages.home.find((s) => s.of === copy.wid);
  assert.ok(popup, "the popup's content came along to Home");
  assert.notEqual(popup.devs[0].wid, "wv", "widgets inside the popup get ids of their own too");
  assert.equal(pages["room:lab"].length, 2, "the room is unchanged");
  assert.equal(pages["room:lab"][0].devs[0].wid, "wp");
  assert.equal(pages.home.filter((s) => s.of).length, 1, "one popup section, not one per copy step");
});

test("a copied section keeps its name, goes to the end of the page, and its lights master is renamed for the new page", () => {
  const pages = {
    "room:living": [{ id: "s1", k: "devs", t: "Lights", devs: [{ kind: "widget", w: "lmaster", wid: "lm_living_1", wx: { id: "lm_living_1" } }, { id: "light.a", kind: "light" }] }],
    "room:bed": [{ id: "s1", k: "devs", devs: [] }],
  };
  const w = world(pages);
  w.copySecTo(pages["room:living"][0], "room:living", "room:bed");
  const c = pages["room:bed"][1];
  assert.equal(c.t, "Lights");
  assert.notEqual(c.id, "s1", "a section id that is free on that page");
  assert.match(c.devs[0].wid, /^lm_bed_/);
  assert.equal(c.devs[0].wx.id, c.devs[0].wid);
  assert.equal(c.devs[1].id, "light.a", "a device keeps its entity");
  assert.equal(pages["room:living"][0].devs[0].wid, "lm_living_1", "the original keeps its master");
});
