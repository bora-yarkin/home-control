// SPDX-License-Identifier: GPL-3.0-or-later
// "Open the sidebar" in the settings popup (app/settings.js): where it shows, what it does, and that everyone has it. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL("../../custom_components/home_control/frontend/app/" + name, import.meta.url), "utf8");
const cut = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

function page({ hass = {}, narrow = false, inside = true, admin = true } = {}) {
  const log = [];
  const row = (name, o = {}) => ({ name, o, refresh() {}, children: [], appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, setAttribute() {}, style: {} });
  const host = {
    root: { hass },
    w: {
      matchMedia: (q) => ({ matches: q === "(max-width: 870px)" && narrow }),
      CustomEvent: class { constructor(type, o) { Object.assign(this, { type }, o); } },
    },
  };
  const ctx = vm.createContext({
    window: { frameElement: { dispatchEvent: (e) => log.push([e.type, JSON.stringify(e.detail), e.bubbles && e.composed]) }, HC_LANGUAGES: {} },
    wallHost: () => (inside ? host : null),
    closeSheet: () => log.push(["closed"]),
    pill: (icon, name, o) => row(name, o),
    sep: (name) => row("sep " + name),
    mk: (t, c) => row(c || t),
    dropRow: (name) => row(name),
    redrawBox: () => {},
    svg: () => "",
    _T: (k) => k,
    ISADMIN: admin, CAT_GROUPS: [], CATS: [], MANUAL_URL: "",
  });
  vm.runInContext(cut(read("settings.js"), "function sidebarRow(", "\nfunction stgRows("), ctx);
  const src = read("appearance.js");
  vm.runInContext(cut(src, "function appearancePage(", "\n}\n") + "\n}", ctx);
  const names = (build) => {
    const b = row("body");
    ctx[build](b);
    const all = [];
    (function walk(r) { r.children.forEach((c) => { all.push(c.name); walk(c); }); })(b);
    return all;
  };
  return { ctx, log, names };
}

test("it shows where Home Assistant's sidebar is out of sight, and nowhere else", () => {
  const shown = (o) => !!page(o).ctx.sidebarRow();
  assert.equal(shown({ narrow: true }), true, "a phone");
  assert.equal(shown({ hass: { kioskMode: true } }), true, "full screen");
  assert.equal(shown({ hass: { dockedSidebar: "always_hidden" } }), true);
  assert.equal(shown({ hass: { auth: { external: { config: { hasSidebar: true } } } } }), true, "an app with a sidebar of its own");
  assert.equal(shown({ hass: { dockedSidebar: "docked", auth: {} } }), false, "a computer shows it already");
  assert.equal(shown({ narrow: true, inside: false }), false);
});

test("a tap closes the popup and asks Home Assistant to open the sidebar, from the dashboard's frame", () => {
  const p = page({ narrow: true });
  p.ctx.sidebarRow().o.tap();
  assert.deepEqual(p.log, [["closed"], ["hass-toggle-menu", '{"open":true}', true]]);
});

test("administrators have it in Settings, everyone else in Appearance, which is their settings popup", () => {
  assert.ok(page({ narrow: true }).names("settingsRoot").includes("open_sidebar"));
  assert.ok(page({ narrow: true, admin: false }).names("appearancePage").includes("open_sidebar"));
  assert.ok(!page({ narrow: true }).names("appearancePage").includes("open_sidebar"), "not twice for an administrator");
});
