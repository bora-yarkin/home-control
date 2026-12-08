// A dropdown that stands on its own line in a popup is a full-width row (`dropRow`, class `selrow`), which has the space under it and the title size of the rows around it.
// `selectTile` alone is for grids. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);

test("no popup puts a bare dropdown tile straight into its body", () => {
  const found = [];
  for (const name of readdirSync(APP).filter((n) => n.endsWith(".js"))) {
    const source = readFileSync(new URL(name, APP), "utf8");
    for (const m of source.matchAll(/(?<![\w.])(?:box|b)\.appendChild\(\s*(?:selectTile|selectEnt)\(/g)) found.push(`${name}:${source.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(found, [], "use dropRow, or add the class selrow before appending");
});

test("a full-width dropdown has the row's space and title size", () => {
  const css = readFileSync(new URL("../dashboard.css", APP), "utf8");
  assert.match(css, /:where\([^)]*\.sel\.selrow[^)]*\)\{margin-bottom:var\(--sp\)\}/);
  assert.match(css, /\.sel\.selrow \.nm\{font-size:15\.5px;font-weight:600/);
});
