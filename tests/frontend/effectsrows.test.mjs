// SPDX-License-Identifier: GPL-3.0-or-later
// The Effects page's rows (app/lightpanel.js, lpFxPane): every group is one row, and an effect's tiles sit together in it: the effect, the versions
// of it that were kept, and the one applied once right after the tile it was made from. No tile makes an empty version; the pencil shows only where
// a colour or speed chosen for the effect can be played. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const panel = readFileSync(new URL("../../custom_components/home_control/frontend/app/lightpanel.js", import.meta.url), "utf8");
const fn = (name) => {
  const at = panel.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${name} exists`);
  return panel.slice(at, panel.indexOf("\n}\n", at) + 3);
};

class El {
  constructor(tag, className = "") {
    Object.assign(this, { tag, className, children: [], style: { setProperty() {} }, textContent: "", isConnected: true });
    this.classList = { toggle() {} };
  }
  appendChild(c) {
    this.children.push(c);
    return c;
  }
  addEventListener() {}
  setAttribute() {}
  querySelector() {
    return { scrollTop: 0 };
  }
  set innerHTML(v) {
    this.firstChild = { style: {} };
  }
}

// Natural: Winter with a colour version of its catalogue; three of the strip's scenes that play only as they are; Aurora. Festival: one scene.
const CAT = {
  winter: { cat: "natural", v: [["pink", "Pink", {}]] },
  starry: { cat: "natural", fixed: true, v: [] },
  rainbow: { cat: "natural", fixed: true, v: [] },
  aurora: { cat: "natural", v: [] },
  fire: { cat: "natural", fixed: true, v: [] },
  xmas: { cat: "festival", fixed: true, v: [] },
};
function pane({ custom = {}, tmp = {}, vary = () => true } = {}) {
  const box = new El("pane");
  const sandbox = {
    FX: {},
    LPFXRUN: {},
    LPFXC: custom,
    LPFXTMP: tmp,
    mk: (t, c) => new El(t, c),
    svg: () => "",
    _T: (k) => k,
    lpFxCat: (x) => CAT[x],
    lpFxLabel: (x) => x,
    lpFxArt: () => "<svg/>",
    lpFxLook: () => ({}),
    lpFxLight: (e) => e,
    lpFxRunning: () => false,
    lpFxCanVary: (S, effect) => vary(effect),
    lpFxTint: () => "",
    reg() {},
    fxGroups: (names) =>
      ["natural", "festival"].map((g) => ({ label: g, names: names.filter((n) => CAT[n].cat === g) })),
  };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpFxVars") + fn("lpFxPane"), sandbox);
  sandbox.lpFxPane({ target: () => ({ cmd: ["light.a"] }) }, box, { effects: ["off", ...Object.keys(CAT)] });
  return box.children[0];
}
// each row as "effect/version" for its tiles; a tile that would make a new empty version shows as "+"
const rows = (page) =>
  page.children.map((el) =>
    el.className === "lp-fx-h"
      ? "# " + el.textContent
      : el.children
          .filter((t) => /^lp-fxt/.test(t.className))
          .map((t) => (t.className.includes("new") ? "+" : t.children[1].textContent + "/" + t.children[2].textContent))
          .join(" ")
  );

test("every group is one row, with an effect's versions right after it", () => {
  assert.deepEqual(rows(pane({ custom: { aurora: [{ n: "c1", label: "Mine" }] } })), [
    "# natural",
    "winter/default winter/Pink starry/default rainbow/default aurora/default aurora/Mine fire/default",
    "# festival",
    "xmas/default",
  ]);
});

test("the version applied once sits right after the tile it was made from, and nothing makes an empty one", () => {
  assert.deepEqual(rows(pane({ tmp: { winter: { after: "winter", hs: [0, 100] } } }))[1], "winter/default winter/fx_not_saved winter/Pink starry/default rainbow/default aurora/default fire/default");
});

test("the pencil shows only on the effects whose colour or speed can be played", () => {
  const page = pane({ vary: (effect) => !CAT[effect].fixed });
  const row = page.children[1].children;
  const pens = {};
  row.forEach((el, i) => {
    if (/^lp-fxt/.test(el.className)) pens[el.children[1].textContent] = row[i + 1].children[0].style.display;
  });
  assert.deepEqual(pens, { winter: "", starry: "none", rainbow: "none", aurora: "", fire: "none" });
});
