// SPDX-License-Identifier: GPL-3.0-or-later
// Screen protection of the wall screen (decision D-79): the content moves to the next of six spots every 4 minutes so every spot is used as often, drifts a
// few pixels each minute in between, the brightness button moves among four places near the bottom-right corner, and text, photos and the sky are drawn
// dimmer (darker still at night). Pure functions over a pretend clock: hours of simulated time take a moment. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const plain = (value) => JSON.parse(JSON.stringify(value));

/* app/wallscreens.js alone: its protection part needs nothing from the page. */
function protect() {
  const sandbox = { Math };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("wallscreens.js", APP), "utf8"), sandbox, { filename: "wallscreens.js" });
  return sandbox;
}

const SEC = 1000;
const MIN = 60 * SEC;
const DAY = 24 * 60 * MIN;
/* an afternoon's clock, not a round number: the rules must hold from any start */
const START = Date.parse("2026-12-21T13:47:23Z");

test("the six spots, in the decided order", () => {
  assert.deepEqual(plain(protect().WALL_SPOTS), ["tl", "tr", "br", "bl", "tc", "bc"]);
});

test("over 24 hours every spot is used, none more than 1 % more often than another, and none is kept longer than 4 minutes", () => {
  const w = protect();
  const count = {};
  let last = null;
  let since = START;
  let longest = 0;
  for (let t = START; t < START + DAY; t += SEC) {
    const spot = w.wallSpotAt(t);
    assert.ok(w.WALL_SPOTS.includes(spot), "a spot of the list: " + spot);
    count[spot] = (count[spot] || 0) + 1;
    if (spot !== last) {
      if (last !== null) longest = Math.max(longest, t - since);
      last = spot;
      since = t;
    }
  }
  assert.deepEqual(Object.keys(count).sort(), ["bc", "bl", "br", "tc", "tl", "tr"]);
  const n = Object.values(count);
  assert.ok(Math.max(...n) <= Math.min(...n) * 1.01, "even use: " + JSON.stringify(count));
  assert.ok(longest > 0 && longest <= 240 * SEC, "longest stay " + longest + " ms");
});

test("the spot is the same for the same time and moves on in turn: every move goes to the next spot of the list", () => {
  const w = protect();
  for (let k = 0; k < 30; k++) {
    const t = START + k * 240 * SEC;
    assert.equal(w.wallSpotAt(t), w.wallSpotAt(t), "pure");
    const i = w.WALL_SPOTS.indexOf(w.wallSpotAt(t));
    const j = w.WALL_SPOTS.indexOf(w.wallSpotAt(t + 240 * SEC));
    assert.equal(j, (i + 1) % 6);
  }
  assert.ok(w.WALL_SPOTS.includes(w.wallSpotAt(-5 * MIN)), "a clock before 1970 still gives a spot");
});

test("the drift stays within 12 px each way, holds for a minute and changes every minute", () => {
  const w = protect();
  let prev = null;
  for (let m = 0; m < 24 * 60; m++) {
    const t = START - (START % MIN) + m * MIN;
    const d = plain(w.wallDriftAt(t));
    assert.ok(Number.isInteger(d.x) && Number.isInteger(d.y), "whole pixels");
    assert.ok(Math.abs(d.x) <= 12 && Math.abs(d.y) <= 12, "within ±12: " + JSON.stringify(d));
    assert.deepEqual(plain(w.wallDriftAt(t + 59 * SEC)), d, "the same all minute");
    if (prev) assert.notDeepEqual(d, prev, "a new place each minute (minute " + m + ")");
    prev = d;
  }
});

test("the drift uses the whole range, not a few pixels", () => {
  const w = protect();
  const xs = new Set();
  const ys = new Set();
  for (let m = 0; m < 120; m++) {
    const d = w.wallDriftAt(m * MIN);
    xs.add(d.x);
    ys.add(d.y);
  }
  assert.ok(Math.min(...xs) <= -10 && Math.max(...xs) >= 10, "x from side to side");
  assert.ok(Math.min(...ys) <= -10 && Math.max(...ys) >= 10, "y from top to bottom");
});

test("the brightness button stays within 24 px of the bottom-right corner, inside the screen, and moves every 4 minutes among four places", () => {
  const w = protect();
  const seen = new Set();
  let prev = null;
  for (let k = 0; k < 360; k++) {
    const t = START - (START % (240 * SEC)) + k * 240 * SEC;
    const o = plain(w.wallButtonOffsetAt(t));
    assert.ok(Math.hypot(o.x, o.y) <= 24, "within 24 px: " + JSON.stringify(o));
    assert.ok(o.x <= 0 && o.y <= 0, "towards the inside of the screen");
    assert.deepEqual(plain(w.wallButtonOffsetAt(t + 239 * SEC)), o, "held for 4 minutes");
    if (prev) assert.notDeepEqual(o, prev, "a move every 4 minutes");
    prev = o;
    seen.add(o.x + "," + o.y);
  }
  assert.equal(seen.size, 4);
});

test("text, photos and the sky are dimmed as decided, never white, and darker at night", () => {
  const w = protect();
  const day = plain(w.wallGreys(false));
  const night = plain(w.wallGreys(true));
  assert.deepEqual(day, { text: "#9a9a9a", photo: 0.55, sky: 0.7 });
  assert.deepEqual(night, { text: "#6e6e6e", photo: 0.35, sky: 0.7 });
  const grey = (hex) => parseInt(hex.slice(1, 3), 16);
  for (const g of [day, night]) {
    assert.match(g.text, /^#([0-9a-f]{2})\1\1$/, "a neutral grey");
    assert.ok(grey(g.text) < 0xff, "not white");
    assert.ok(g.photo <= 0.55 && g.sky < 1);
  }
  assert.ok(grey(night.text) < grey(day.text), "night text darker");
  assert.ok(night.photo < day.photo, "night photos darker");
  assert.ok(night.sky <= day.sky);
});
