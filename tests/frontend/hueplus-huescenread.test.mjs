// Reading a Hue scene from the bridge to import it (frontend/hueplus/src/huescenread.js): the palette, speed and lights of a live scene, and what a static scene sets each light to.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const plain = (value) => JSON.parse(JSON.stringify(value));
const context = { Math, Object, Array, Error, Promise };
vm.createContext(context);
vm.runInContext(readFileSync(new URL("../../frontend/hueplus/src/huescenread.js", import.meta.url), "utf8") + "\n;this.R = HUESCENREAD;", context);
const R = context.R;

const hass = {
  states: { "light.lamp": { attributes: { hue_light_id: "lamp" } }, "light.tube": { attributes: { hue_light_id: "tube" } }, "light.off": { attributes: { hue_light_id: "off-lamp" } }, "light.white": { attributes: { hue_light_id: "white-lamp" } } },
  entities: { "light.registered": { platform: "hue", unique_id: "only-registered" }, "light.other": { platform: "other", unique_id: "not-hue" } },
};
const PALETTE = { color: [{ color: { xy: { x: 0.2072, y: 0.4525 } }, dimming: { brightness: 100 } }, { color: { xy: { x: 0.1868, y: 0.3328 } }, dimming: { brightness: 50 } }] };
const light = (rid) => ({ target: { rid, rtype: "light" } });

test("a live scene is read as its palette scaled so the brightest colour is 100, with its speed, name and lights", () => {
  const scene = { metadata: { name: "Relax" }, speed: 0.5555555, palette: PALETTE, actions: [{ ...light("lamp"), action: {} }, { ...light("lamp"), action: {} }, { ...light("tube"), action: {} }, { target: { rid: "room", rtype: "room" }, action: {} }] };
  const read = plain(R.read(hass, scene));
  assert.equal(read.name, "Relax");
  assert.equal(read.live, true);
  assert.equal(read.speed, 0.5556);
  assert.deepEqual(read.palette, [{ xy: [0.2072, 0.4525], b: 100 }, { xy: [0.1868, 0.3328], b: 50 }]);
  assert.equal(read.brightness, 255);
  assert.deepEqual(read.lights, ["light.lamp", "light.tube"], "each light once, a room is not a light");
});

test("the white the bridge adds to a colour palette is left out, and a palette of only whites is kept as kelvin", () => {
  const colour = { palette: { ...PALETTE, color_temperature: [{ color_temperature: { mirek: 400 }, dimming: { brightness: 100 } }] }, actions: [] };
  assert.equal(R.palette(colour).colours.length, 2);
  const whites = { palette: { color_temperature: [{ color_temperature: { mirek: 400 }, dimming: { brightness: 60 } }] }, actions: [] };
  assert.deepEqual(plain(R.palette(whites)), { colours: [{ k: 2500, b: 60 }], live: true });
});

test("a static scene has the colours of its lights as its palette, and is not live", () => {
  const scene = { actions: [{ ...light("lamp"), action: { color: { xy: { x: 0.5, y: 0.4 } }, dimming: { brightness: 40 } } }, { ...light("tube"), action: { color: { xy: { x: 0.5, y: 0.4 } }, dimming: { brightness: 40 } } }] };
  assert.deepEqual(plain(R.palette(scene)), { colours: [{ xy: [0.5, 0.4], b: 40 }], live: false });
});

test("a scene with no colours cannot be imported", () => {
  assert.throws(() => R.read(hass, { actions: [{ ...light("lamp"), action: { on: { on: true } } }] }), /no colours/);
});

test("what a static scene sets each light to: off, a colour with its brightness, a white, a gradient's middle colour", () => {
  const scene = {
    actions: [
      { ...light("lamp"), action: { on: { on: true }, dimming: { brightness: 40 }, color: { xy: { x: 0.5, y: 0.4 } } } },
      { ...light("tube"), action: { on: { on: true }, gradient: { points: [{ color: { xy: { x: 0.1, y: 0.1 } } }, { color: { xy: { x: 0.2, y: 0.3 } } }, { color: { xy: { x: 0.6, y: 0.3 } } }] } } },
      { ...light("off-lamp"), action: { on: { on: false } } },
      { ...light("white-lamp"), action: { on: { on: true }, dimming: { brightness: 100 }, color_temperature: { mirek: 400 } } },
      { target: { rid: "x", rtype: "room" }, action: {} },
    ],
  };
  assert.deepEqual(plain(R.states(hass, scene)), [
    { entity_id: "light.lamp", on: true, brightness: 102, xy: [0.5, 0.4] },
    { entity_id: "light.tube", on: true, xy: [0.2, 0.3] },
    { entity_id: "light.off", on: false },
    { entity_id: "light.white", on: true, brightness: 255, k: 2500 },
  ]);
});

test("a bridge light is the light that names it, else the registry's Hue light of that id, else nothing", () => {
  assert.equal(R.lightEntity(hass, "lamp"), "light.lamp");
  assert.equal(R.lightEntity(hass, "only-registered"), "light.registered");
  assert.equal(R.lightEntity(hass, "not-hue"), null);
  assert.equal(R.lightEntity(hass, "unknown"), null);
});
