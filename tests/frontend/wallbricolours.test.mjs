// SPDX-License-Identifier: GPL-3.0-or-later
// The brightness slider on the wall screen (decision D-79) is drawn in the wall's greys on black, never white, whatever the theme: the light theme's
// raised colour (near white) and the slider's light fill would light an OLED wall at night. Read from dashboard.css. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../../custom_components/home_control/frontend/dashboard.css", import.meta.url), "utf8");

/* the declarations of every rule whose selector list has exactly this selector */
function decls(selector) {
  const out = {};
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(",").map((s) => s.trim()).includes(selector)) continue;
    for (const d of m[2].split(";")) {
      const i = d.indexOf(":");
      if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim();
    }
  }
  return out;
}

const WHITE = /#fff\b|#ffffff|#eceef2|white|var\(--f-raise\)|var\(--f-card\)/i;

test("on the wall screen the open slider, its fill and its value are greys on black, never white", () => {
  const open = decls(".wall .lp-bri.open .lp-bri-sl");
  assert.equal(open.background, "#000", "the open slider is black");
  assert.doesNotMatch(open["border-color"] || "", WHITE);
  const fill = decls(".wall .lp-bri-fill");
  assert.ok(fill.background, "the fill has a colour of its own on the wall");
  assert.doesNotMatch(fill.background, WHITE);
  const val = decls(".wall .lp-bri-val");
  assert.equal(val.background, "#000");
  assert.ok(val.color && !WHITE.test(val.color), "the value's text is grey");
});
