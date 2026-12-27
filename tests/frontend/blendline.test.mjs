// SPDX-License-Identifier: GPL-3.0-or-later
// The line through the markers of a light made of zones (app/lights.js): between two markers it passes the colours between them.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const src = readFileSync(new URL("../../custom_components/home_control/frontend/app/lights.js", import.meta.url), "utf8");
const at = src.indexOf("function blendLine(");
const ctx = vm.createContext({});
vm.runInContext(src.slice(at, src.indexOf("\n}\n", at) + 3), ctx);

const R = 100;
const mark = (hue, sat = 90) => [R + sat * Math.sin((hue * Math.PI) / 180), R - sat * Math.cos((hue * Math.PI) / 180)];
const hueOf = ([x, y]) => ((Math.atan2(x - R, R - y) * 180) / Math.PI + 360) % 360;
const apart = (a, b) => Math.abs(((((b - a + 180) % 360) + 360) % 360) - 180);

test("the point between two markers lies between them, also when the line goes back the way it came", () => {
  for (const hues of [[261, 279, 261], [350, 10, 350], [261, 269, 279], [15, 52, 28]]) {
    const line = ctx.blendLine(R, hues.map((h) => mark(h)));
    assert.equal(line.length, 5);
    for (const i of [0, 1])
      for (const end of [hues[i], hues[i + 1]])
        assert.ok(apart(hueOf(line[2 * i + 1]), end) <= apart(hues[i], hues[i + 1]) / 2 + 0.01, `${hues}: ${hueOf(line[2 * i + 1])}`);
  }
});
