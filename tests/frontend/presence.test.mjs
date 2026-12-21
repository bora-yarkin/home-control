// SPDX-License-Identifier: GPL-3.0-or-later
// Wall mode presence decisions (decision D-79): movement between two small grey frames, a face counted when it is found in two of the last four
// frames, the close / in the room / nobody states with their delays, what counts as close with and without a calibration, and the calibration made
// from the faces recorded while someone walks towards the device. Fed with numbers only: no camera.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const plain = (value) => JSON.parse(JSON.stringify(value));

/* app/presence.js with nothing of a page around it: the decisions need none. */
function presence() {
  const sandbox = { console };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("presence.js", APP), "utf8"), sandbox);
  return sandbox;
}

const SETTINGS = { presence: true, off_after: 600, calib: null };
const NONE = { moved: 0, faces: [] };
const MOVED = { moved: 0.05, faces: [] };
const FAR = { moved: 0, faces: [{ x: 0.5, y: 0.5, s: 0.06 }] };
const NEAR = { moved: 0, faces: [{ x: 0.5, y: 0.5, s: 0.2 }] };

/* Runs observations through presenceState, one every 250 ms from `start`, and gives the states after each. */
function feed(p, list, { start = 0, state = null, settings = SETTINGS } = {}) {
  let st = state;
  const out = [];
  list.forEach((obs, i) => {
    st = p.presenceState(st, obs, start + i * 250, settings);
    out.push(st.state);
  });
  return { st, out };
}

/* Feeds the same observation every 250 ms from `from` to `to`, and gives each time with its state. */
function run(p, state, obs, from, to, settings = SETTINGS) {
  let st = state;
  const list = [];
  for (let t = from; t <= to; t += 250) {
    st = p.presenceState(st, obs, t, settings);
    list.push([t, st.state]);
  }
  return { st, list, filter: (fn) => list.filter(fn) };
}

test("movement is the share of pixels whose grey changed by more than 25", () => {
  const p = presence();
  const a = new Uint8Array(160 * 120).fill(100);
  assert.equal(p.presenceMotion(a, a.slice()), 0);
  const b = a.slice();
  for (let r = 10; r < 20; r++) for (let c = 30; c < 40; c++) b[r * 160 + c] = 140;
  assert.equal(p.presenceMotion(a, b), 100 / 19200);
  const by25 = a.slice();
  for (let i = 0; i < 500; i++) by25[i] = 125;
  assert.equal(p.presenceMotion(a, by25), 0, "a change of exactly 25 is noise");
  const down = a.slice();
  for (let i = 0; i < 192; i++) down[i] = 50;
  assert.equal(p.presenceMotion(a, down), 192 / 19200, "darker counts as much as brighter");
  assert.equal(p.presenceMotion(null, a), 0, "the first frame has nothing to compare with");
  assert.equal(p.presenceMotion(a, new Uint8Array(10)), 0, "frames of different sizes are not compared");
});

test("presence starts in the room, never at nobody", () => {
  const p = presence();
  assert.equal(p.presenceState(null, NONE, 1000, SETTINGS).state, "room");
  assert.equal(p.presenceState(null, NONE, 1000, SETTINGS).since, 1000);
});

test("a face found in one frame does not count; in two of the last four it does", () => {
  const p = presence();
  /* far faces: in the room only by the face, there is no movement */
  const once = feed(p, [FAR, NONE, NONE, NONE], { state: { state: "nobody", since: 0, faceHits: [] }, start: 1000 });
  assert.deepEqual(once.out, ["nobody", "nobody", "nobody", "nobody"]);
  const twice = feed(p, [FAR, NONE, FAR], { state: { state: "nobody", since: 0, faceHits: [] }, start: 1000 });
  assert.deepEqual(twice.out, ["nobody", "nobody", "room"]);
  const outOfWindow = feed(p, [FAR, NONE, NONE, NONE, FAR], { state: { state: "nobody", since: 0, faceHits: [] }, start: 1000 });
  assert.deepEqual(outOfWindow.out, ["nobody", "nobody", "nobody", "nobody", "nobody"], "two faces five frames apart are not two of four");
  const near = feed(p, [NEAR, NEAR], { state: { state: "room", since: 0, faceHits: [] }, start: 1000 });
  assert.deepEqual(near.out, ["room", "close"]);
  assert.equal(near.st.faceHits.length, 2);
  const many = feed(p, [NEAR, NEAR, NEAR, NEAR, NEAR, NEAR]);
  assert.equal(many.st.faceHits.length, 4, "only the last four frames are kept");
});

test("nobody only after off_after seconds with neither movement nor a face", () => {
  const p = presence();
  const settings = { ...SETTINGS, off_after: 300 };
  let st = p.presenceState(null, MOVED, 0, settings);
  st = p.presenceState(st, NONE, 299999, settings);
  assert.equal(st.state, "room");
  st = p.presenceState(st, NONE, 300000, settings);
  assert.equal(st.state, "nobody");
  assert.equal(st.since, 300000);

  /* movement keeps it in the room, and counts again from there */
  let kept = p.presenceState(null, NONE, 0, settings);
  kept = p.presenceState(kept, MOVED, 200000, settings);
  kept = p.presenceState(kept, NONE, 450000, settings);
  assert.equal(kept.state, "room");
  kept = p.presenceState(kept, NONE, 500000, settings);
  assert.equal(kept.state, "nobody");

  /* a face that is counted keeps it too, without any movement */
  let face = feed(p, [FAR, FAR], { settings }).st;
  face = p.presenceState(face, FAR, 299000, settings);
  face = p.presenceState(face, FAR, 400000, settings);
  assert.equal(face.state, "room");

  /* nobody → room at once */
  const back = p.presenceState({ state: "nobody", since: 0, faceHits: [] }, MOVED, 1000, settings);
  assert.equal(back.state, "room");
  assert.equal(back.since, 1000);

  /* an off_after that is not a whole minute from 1 to 60 is read as the default 600 */
  for (const wrong of ["x", 90, 0, 3660, true, null]) {
    let odd = p.presenceState(null, NONE, 0, { ...SETTINGS, off_after: wrong });
    odd = p.presenceState(odd, NONE, 599999, { ...SETTINGS, off_after: wrong });
    assert.equal(odd.state, "room", String(wrong));
    odd = p.presenceState(odd, NONE, 600000, { ...SETTINGS, off_after: wrong });
    assert.equal(odd.state, "nobody", String(wrong));
  }
});

test("off_after is any whole minute from 1 to 60", () => {
  const p = presence();
  for (const minutes of [1, 7, 60]) {
    const settings = { ...SETTINGS, off_after: minutes * 60 };
    let st = p.presenceState(null, MOVED, 0, settings);
    st = p.presenceState(st, NONE, minutes * 60000 - 1, settings);
    assert.equal(st.state, "room", minutes + " min");
    st = p.presenceState(st, NONE, minutes * 60000, settings);
    assert.equal(st.state, "nobody", minutes + " min");
  }
});

test("close goes down to the room only after 5 seconds; the room goes up to close at once", () => {
  const p = presence();
  const near = feed(p, [NEAR, NEAR]);
  assert.deepEqual(near.out, ["room", "close"], "up at the second frame with a near face");
  /* the face is gone and someone still moves: the four-frame window holds two near faces until 750 ms, so close lasts until 5 s after that */
  const moving = run(p, near.st, MOVED, 500, 7000);
  assert.ok(moving.filter(([t]) => t < 5750).every(([, s]) => s === "close"));
  assert.ok(moving.filter(([t]) => t >= 5750).every(([, s]) => s === "room"));
  /* back to close as soon as the face counts again: two of four */
  let st = moving.st;
  st = p.presenceState(st, NEAR, 7250, SETTINGS);
  assert.equal(st.state, "room");
  st = p.presenceState(st, NEAR, 7500, SETTINGS);
  assert.equal(st.state, "close");
  assert.equal(st.since, 7500);

  /* close and then nothing at all: room after 5 s, nobody off_after after the face was last seen (750 ms) */
  const gone = run(p, near.st, NONE, 500, 601000);
  const at = (t) => gone.list.find(([x]) => x === t)[1];
  assert.equal(at(5500), "close");
  assert.equal(at(5750), "room");
  assert.equal(at(600500), "room");
  assert.equal(at(600750), "nobody");
});

test("close without a calibration is a face at least 0.125 of the frame's width", () => {
  const p = presence();
  assert.equal(p.presenceClose({ x: 0.9, y: 0.1, s: 0.125 }, null), true);
  assert.equal(p.presenceClose({ x: 0.5, y: 0.5, s: 0.124 }, null), false);
  assert.equal(p.presenceClose(null, null), false);
  assert.equal(p.presenceClose({ x: 0.5, y: 0.5, s: Number.NaN }, null), false);
});

test("close with a calibration: big enough, and inside the recorded range widened by 0.05", () => {
  const p = presence();
  const calib = { min: 0.08, x0: 0.3, x1: 0.6, y0: 0.4, y1: 0.5, at: "2026-12-21T10:00:00.000Z" };
  assert.equal(p.presenceClose({ x: 0.45, y: 0.45, s: 0.08 }, calib), true);
  assert.equal(p.presenceClose({ x: 0.45, y: 0.45, s: 0.079 }, calib), false, "smaller than the starting spot");
  assert.equal(p.presenceClose({ x: 0.26, y: 0.45, s: 0.3 }, calib), true, "inside the widened range");
  assert.equal(p.presenceClose({ x: 0.649, y: 0.45, s: 0.3 }, calib), true);
  assert.equal(p.presenceClose({ x: 0.24, y: 0.45, s: 0.5 }, calib), false, "a big face left of the range");
  assert.equal(p.presenceClose({ x: 0.66, y: 0.45, s: 0.5 }, calib), false, "a big face right of the range");
  assert.equal(p.presenceClose({ x: 0.45, y: 0.56, s: 0.5 }, calib), false, "a big face below the range");
  assert.equal(p.presenceClose({ x: 0.45, y: 0.34, s: 0.5 }, calib), false, "a big face above the range");

  /* presenceState uses the calibration in the settings */
  const settings = { ...SETTINGS, calib };
  const outside = { moved: 0, faces: [{ x: 0.9, y: 0.45, s: 0.4 }] };
  assert.equal(feed(p, [outside, outside, outside], { settings }).st.state, "room");
  const inside = { moved: 0, faces: [{ x: 0.9, y: 0.45, s: 0.4 }, { x: 0.4, y: 0.45, s: 0.1 }] };
  assert.equal(feed(p, [inside, inside], { settings }).st.state, "close", "any face in the frame may be the close one");
});

test("calibration: the median size of the first 2 seconds that saw faces, and the range of the centres", () => {
  const p = presence();
  const samples = [
    { t: 10000, x: 0.5, y: 0.5, s: 0.06 },
    { t: 10250, x: 0.52, y: 0.48, s: 0.07 },
    { t: 10500, x: 0.54, y: 0.47, s: 0.05 },
    { t: 11999, x: 0.55, y: 0.46, s: 0.09 },
    { t: 12000, x: 0.6, y: 0.44, s: 0.02 },
    { t: 15000, x: 0.4, y: 0.6, s: 0.25 },
  ];
  const c = plain(p.calibrationFrom(samples, null));
  assert.equal(c.min, 0.065, "median of 0.06, 0.07, 0.05, 0.09; not the sizes after 2 s");
  assert.equal(c.x0, 0.4);
  assert.equal(c.x1, 0.6);
  assert.equal(c.y0, 0.44);
  assert.equal(c.y1, 0.6);
  assert.equal(typeof c.at, "string");
  assert.ok(c.at.length > 0 && c.at.length <= 40);
  assert.ok(!Number.isNaN(Date.parse(c.at)));

  /* the order the samples come in does not matter; an odd count takes the middle */
  const odd = plain(p.calibrationFrom([samples[2], samples[0], samples[1]], null));
  assert.equal(odd.min, 0.06);
});

test("calibration joins the ranges with the previous one and keeps the new starting size", () => {
  const p = presence();
  const previous = { min: 0.1, x0: 0.1, x1: 0.3, y0: 0.5, y1: 0.7, at: "2026-12-20T10:00:00.000Z" };
  const c = plain(p.calibrationFrom([{ t: 0, x: 0.5, y: 0.4, s: 0.07 }, { t: 500, x: 0.6, y: 0.45, s: 0.08 }], previous));
  assert.equal(c.min, 0.075);
  assert.equal(c.x0, 0.1);
  assert.equal(c.x1, 0.6);
  assert.equal(c.y0, 0.4);
  assert.equal(c.y1, 0.7);
  assert.notEqual(c.at, previous.at);
});

test("calibration with no face seen is null, and bad samples are left out", () => {
  const p = presence();
  assert.equal(p.calibrationFrom([], null), null);
  assert.equal(p.calibrationFrom([], { min: 0.1, x0: 0, x1: 1, y0: 0, y1: 1, at: "x" }), null);
  assert.equal(p.calibrationFrom(null, null), null);
  assert.equal(p.calibrationFrom([{ t: 0, x: 2, y: 0.5, s: 0.1 }, { t: 1, x: 0.5, y: Number.NaN, s: 0.1 }], null), null);
  const c = plain(p.calibrationFrom([{ t: 0, x: 0.5, y: 0.5, s: 0.1 }, { t: 100, x: -1, y: 0.5, s: 0.1 }], null));
  assert.deepEqual([c.min, c.x0, c.x1, c.y0, c.y1], [0.1, 0.5, 0.5, 0.5, 0.5]);
});
