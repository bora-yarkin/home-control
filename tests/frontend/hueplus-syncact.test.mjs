// What the other lights do while a sync plays (frontend/hueplus/src/huesyncact.js): which lights a step may act on, and the steps made from what the light popup shows.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const plain = (value) => JSON.parse(JSON.stringify(value));
const states = {
  "light.in_area": { attributes: { hue_light_id: "a" } },
  "light.other": { attributes: { hue_light_id: "b" } },
  "light.room": { attributes: { entity_id: ["light.in_area", "light.other"] } },
  "light.zone": { attributes: { entity_id: ["light.other"] } },
  "light.matter": { attributes: {} },
};
const context = {
  HP_PAGES: {},
  H: () => ({ states, entities: { "light.in_area": {}, "light.other": {}, "light.room": {}, "light.zone": {}, "light.matter": {}, "binary_sensor.area": { platform: "hue_plus", unique_id: "area1" }, "binary_sensor.else": { platform: "other", unique_id: "area2" } } }),
  A: (id) => (states[id] || {}).attributes || {},
  hpName: (id) => id,
  hpAreaLights: () => [{ light: "a" }],
  Object, Array, JSON, Math, String,
};
vm.createContext(context);
vm.runInContext(readFileSync(new URL("../../frontend/hueplus/src/huesyncact.js", import.meta.url), "utf8"), context);

test("a step may act on any light the area does not play on, and not on a group that holds one it does", () => {
  assert.deepEqual(plain(context.hsaCandidates({})), ["light.matter", "light.other", "light.zone"]);
});

test("an area's sensor is the binary sensor of the Hue integration or Hue Plus with the area's id", () => {
  assert.equal(context.hsaTrigger("area1"), "binary_sensor.area");
  assert.equal(context.hsaTrigger("area2"), null);
});

test("what the light popup shows becomes steps: the lights that are off together, equal colours together", () => {
  const steps = context.hsaSteps([
    { id: "light.a", on: false },
    { id: "light.b", on: true, bri: 40, col: { h: 10, s: 90 } },
    { id: "light.c", on: true, bri: 40, col: { h: 10, s: 90 } },
    { id: "light.d", on: true, col: { k: 2700 } },
    { id: "light.e", on: true, fx: "candle" },
    { id: "light.f", on: false },
  ]);
  assert.deepEqual(plain(steps), [
    { kind: "off", lights: ["light.a", "light.f"] },
    { kind: "color", brightness: 102, hs: [10, 90], lights: ["light.b", "light.c"] },
    { kind: "color", k: 2700, lights: ["light.d"] },
    { kind: "color", effect: "candle", lights: ["light.e"] },
  ]);
});

test("a new step takes its lights from the steps before it, and a step left with none goes", () => {
  const steps = [{ kind: "off", lights: ["light.a", "light.b"] }, { kind: "color", k: 3000, lights: ["light.c"] }];
  assert.deepEqual(plain(context.hsaMerge(steps, [{ kind: "scene", scene: "scene.x", lights: ["light.b", "light.c"] }])), [
    { kind: "off", lights: ["light.a"] },
    { kind: "scene", scene: "scene.x", lights: ["light.b", "light.c"] },
  ]);
});
