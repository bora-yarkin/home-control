// SPDX-License-Identifier: GPL-3.0-or-later
// The rows of a settings popup: a typed number (mode box), a time typed in its row, and a note with live values. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));

function world(states = {}) {
  const ctx = vm.createContext({
    V_: (id) => states[id]?.state ?? "",
    A: (id) => states[id]?.attributes ?? {},
    svOk: (id) => !!states[id] && !["unavailable", "unknown", ""].includes(states[id].state),
    dom: (id) => id.split(".")[0],
    cap: (x) => x.charAt(0).toUpperCase() + x.slice(1),
  });
  vm.runInContext(between(read("devices.js"), "/* The value a typed number becomes", "/* A row with a field on its right"), ctx);
  vm.runInContext(between(read("widgetkinds.js"), "/* A note's text:", "/* A note drawn into"), ctx);
  return ctx;
}

test("a typed number lands on the entity's step and inside its range; text that is not a number is refused", () => {
  const w = world();
  assert.equal(w.boxValue("10", 1, 3600, 1), 10);
  assert.equal(w.boxValue("7.4", 4, 60, 1), 7);
  assert.equal(w.boxValue("2", 4, 60, 1), 4, "below the range: the lowest");
  assert.equal(w.boxValue("999", 4, 60, 1), 60, "above the range: the highest");
  assert.equal(w.boxValue("1,5", 0, 10, 0.5), 1.5, "a comma is a decimal point");
  assert.equal(w.boxValue("", 0, 10, 1), null);
  assert.equal(w.boxValue("abc", 0, 10, 1), null);
  assert.equal(w.boxShow("10.0"), "10", "a whole number has no decimals");
  assert.equal(w.boxShow(1.5), "1.5");
});

test("a note is headings and paragraphs with bold words: a ### line is a heading of its own and a blank line ends a paragraph", () => {
  const w = world();
  const b = JSON.parse(JSON.stringify(w.noteBlocks("### Corridor\nMotion lights.\n\n**Active hours:** now\nline two\n\n   \n")));
  assert.equal(b.length, 3, "the heading, the sentence under it, and the next paragraph; an empty block is dropped");
  assert.deepEqual([b[0].h, b[0].lines], [true, [[{ b: false, t: "Corridor" }]]]);
  assert.deepEqual([b[1].h, b[1].lines], [false, [[{ b: false, t: "Motion lights." }]]]);
  assert.deepEqual(b[2].lines[0], [{ b: false, t: "" }, { b: true, t: "Active hours:" }, { b: false, t: " now" }]);
  assert.equal(b[2].lines.length, 2, "a single line break stays inside the paragraph");
});

test("a note shows the value of an entity as it is now: a time without seconds, a number without a trailing zero, a word for a chosen value", () => {
  const w = world({
    "input_datetime.start": { state: "17:30:00", attributes: { has_time: true, has_date: false } },
    "input_number.idle": { state: "10.0", attributes: {} },
    "number.level": { state: "2", attributes: {} },
    "number.odd": { state: "7", attributes: {} },
    "sensor.mode": { state: "docked", attributes: {} },
    "sensor.gone": { state: "unavailable", attributes: {} },
  });
  assert.equal(w.noteSubst("from {input_datetime.start}"), "from 17:30");
  assert.equal(w.noteSubst("{input_number.idle} seconds"), "10 seconds");
  assert.equal(w.noteSubst("{number.level|1=Low|2=Normal|3=High}"), "Normal");
  assert.equal(w.noteSubst("{number.odd|1=Low|2=Normal}"), "7", "a value with no word is shown as it is");
  assert.equal(w.noteSubst("{sensor.mode}"), "Docked");
  assert.equal(w.noteSubst("{sensor.gone} and {sensor.missing}"), "– and –", "an entity that cannot be read is a dash");
  assert.equal(w.noteSubst("a {not an entity} b"), "a {not an entity} b", "braces that name no entity stay as they are");
});

test("a note is written as text nodes only, never as markup", () => {
  const src = between(read("widgetkinds.js"), "/* A note drawn into", 'registerWidget("note"');
  assert.doesNotMatch(src, /innerHTML/);
  assert.match(src, /textContent/);
});

test("a number helper in box mode is typed, a time helper has its time in the row, and the others keep their rows", () => {
  const dev = read("devices.js");
  assert.match(dev, /if \(a\.mode === "box"\) return numberBoxRow\(d\);/);
  assert.match(dev, /if \(a\.has_time && !a\.has_date\) return timeFieldRow\(d\);/);
  assert.match(dev, /call\(dom\(id\), "set_value", \{ entity_id: id, value: v \}\)/);
  assert.match(dev, /datetimeSet\(id, "time", inp\.value\)/);
});
