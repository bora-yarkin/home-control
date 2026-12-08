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
  "light.room": { attributes: { is_hue_group: true, entity_id: ["light.in_area", "light.other"] } },
  "light.helper": { attributes: { entity_id: ["light.other"] } },
  "light.tube": { attributes: { hue_light_id: "c", entity_id: ["light.tube_zone_1"] } },
  "light.tube_zone_1": { attributes: {} },
  "light.matter": { attributes: {} },
};
const entities = {
  "light.in_area": { platform: "hue_plus", unique_id: "a", area_id: "bed" },
  "light.other": { platform: "hue_plus", unique_id: "b" },
  "light.room": { platform: "hue_plus", unique_id: "g" },
  "light.helper": { platform: "group", unique_id: "h" },
  "light.tube": { platform: "hue_plus", unique_id: "c", device_id: "d1" },
  "light.tube_zone_1": { platform: "hue_plus", unique_id: "c_zone_1" },
  "light.matter": { platform: "matter", unique_id: "m", area_id: "bath" },
  "binary_sensor.area": { platform: "hue_plus", unique_id: "area1" },
  "binary_sensor.else": { platform: "other", unique_id: "area2" },
};
const context = {
  HP_PAGES: {},
  H: () => ({ states, entities, devices: { d1: { area_id: "bed" } } }),
  A: (id) => (states[id] || {}).attributes || {},
  hpName: (id) => id,
  hpAreaLights: () => [{ light: "a" }],
  Object, Array, JSON, Math, String,
};
vm.createContext(context);
vm.runInContext(readFileSync(new URL("../../frontend/hueplus/src/huesyncact.js", import.meta.url), "utf8"), context);

test("the list is every single light the area does not play on: no rooms, helper groups or parts of a gradient light", () => {
  assert.deepEqual(plain(context.hsaCandidates({})), ["light.matter", "light.other", "light.tube"]);
});

test("the page lists the rooms of the area's own lights first, taking a device's room when the light has none", () => {
  assert.deepEqual(plain(context.hsaRooms({})), { bed: 1 });
  assert.equal(context.hsaRoomOf("light.tube"), "bed");
  assert.equal(context.hsaRoomOf("light.matter"), "bath");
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
    { id: "light.e", on: true },
    { id: "light.f", on: false },
  ]);
  assert.deepEqual(plain(steps), [
    { kind: "off", lights: ["light.a", "light.f"] },
    { kind: "color", brightness: 102, hs: [10, 90], lights: ["light.b", "light.c"] },
    { kind: "color", k: 2700, lights: ["light.d"] },
    { kind: "on", lights: ["light.e"] },
  ]);
});

test("one light, several or all can be given a thing: a light is in one step, and steps that do the same are one", () => {
  let steps = context.hsaMerge([], [{ kind: "off", lights: ["light.a", "light.b", "light.c"] }]);
  steps = context.hsaMerge(steps, [{ kind: "on", lights: ["light.b"] }]);
  steps = context.hsaMerge(steps, [{ kind: "off", lights: ["light.d"] }]);
  assert.deepEqual(plain(steps), [{ kind: "off", lights: ["light.a", "light.c", "light.d"] }, { kind: "on", lights: ["light.b"] }]);
  assert.equal(context.hsaStepOfLight(steps, "light.b").kind, "on");
  assert.equal(context.hsaStepOfLight(steps, "light.z"), null);
  assert.deepEqual(plain(context.hsaWithout(steps, ["light.a", "light.b"])), [{ kind: "off", lights: ["light.c", "light.d"] }]);
});
