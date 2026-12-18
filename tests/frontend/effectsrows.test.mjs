// SPDX-License-Identifier: GPL-3.0-or-later
// The Effects page's rows (app/lightpanel.js, lpFxPane): an effect with colours and speeds to choose has a row of its own, and the effects of a
// group that play only as they are, one tile each, share one row instead of each being a row of one tile. Run: node --test tests/frontend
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

// Natural: Winter with colours; three of the strip's scenes that play only as they are; Aurora with colours. Festival: one scene alone.
const CAT = {
  winter: { cat: "natural", v: [["pink", "Pink", {}]] },
  starry: { cat: "natural", fixed: true, v: [] },
  rainbow: { cat: "natural", fixed: true, v: [] },
  aurora: { cat: "natural", v: [["blue", "Blue", {}]] },
  fire: { cat: "natural", fixed: true, v: [] },
  xmas: { cat: "festival", fixed: true, v: [] },
};
function pane(custom = {}) {
  const box = new El("pane");
  const sandbox = {
    FX: {},
    LPFXRUN: {},
    LPFXC: custom,
    LPFXTMP: {},
    mk: (t, c) => new El(t, c),
    svg: () => "",
    _T: (k) => k,
    lpFxCat: (x) => CAT[x],
    lpFxLabel: (x) => x,
    lpFxArt: () => "<svg/>",
    lpFxLook: () => ({}),
    lpFxLight: (e) => e,
    lpFxRunning: () => false,
    lpFxCanVary: () => true,
    lpFxTint: () => "",
    reg() {},
    fxGroups: (names) =>
      ["natural", "festival"].map((g) => ({ label: g, names: names.filter((n) => CAT[n].cat === g) })),
  };
  vm.createContext(sandbox);
  vm.runInContext(fn("lpFxVars") + fn("lpFxPane"), sandbox);
  sandbox.lpFxPane({ target: () => ({ cmd: ["light.a"] }) }, box, { effects: ["off", ...Object.keys(CAT)] });
  const page = box.children[0];
  // each row: the effects its tiles are of, the Create tile as "+"
  return page.children.map((el) =>
    el.className === "lp-fx-h"
      ? "# " + el.textContent
      : el.children.filter((t) => /^lp-fxt/.test(t.className)).map((t) => (t.className.includes("new") ? "+" : t.children[1].textContent)).join(" ")
  );
}

test("the effects of a group that play only as they are share one row, where the first of them is", () => {
  assert.deepEqual(pane(), ["# natural", "winter winter +", "starry rainbow fire", "aurora aurora +", "# festival", "xmas"]);
});

test("such an effect that was given a tile of its own (made before it played only as it is) keeps a row of its own", () => {
  assert.deepEqual(pane({ rainbow: [{ n: "c1", label: "Mine" }] }), [
    "# natural",
    "winter winter +",
    "starry fire",
    "rainbow rainbow +",
    "aurora aurora +",
    "# festival",
    "xmas",
  ]);
});
