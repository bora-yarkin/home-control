// SPDX-License-Identifier: GPL-3.0-or-later
// Roadmap P7-2: a command given while the connection is coming back is held and sent once it is back; only the latest per device; a command that waits too long is dropped.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const core = readFileSync(new URL("../../custom_components/home_control/frontend/app/core.js", import.meta.url), "utf8");

function world() {
  const sent = [],
    toasts = [],
    timers = [];
  let now = 1000;
  const w = vm.createContext({
    JSON,
    Object,
    Array,
    Date: { now: () => now },
    setTimeout: (fn, ms) => timers.push({ fn, at: now + ms }),
    toast: (t) => toasts.push(t),
    _T: (k) => k,
  });
  vm.runInContext(core.slice(core.indexOf("function entIds("), core.indexOf("function call(d, s, data)")), w);
  vm.runInContext(core.slice(core.indexOf("var HELD = {}"), core.indexOf("function offlineInit()")), w);
  w.callRaw = (d, s, data) => sent.push([d, s, data]);
  const later = (ms) => {
    now += ms;
    timers.splice(0).forEach((t) => (t.at <= now ? t.fn() : timers.push(t)));
  };
  return { w, sent, toasts, later };
}

test("held commands are sent when the connection is back, the latest per device", () => {
  const { w, sent, toasts, later } = world();
  w.holdCmd("light", "turn_on", { entity_id: "light.a" });
  w.holdCmd("light", "turn_off", { entity_id: "light.a" });
  w.holdCmd("fan", "turn_on", { entity_id: "fan.b" });
  assert.deepEqual(toasts, ["held_until_connected"], "said once");
  later(3000);
  w.holdFlush();
  assert.deepEqual(sent.map((c) => c[1] + " " + c[2].entity_id), ["turn_off light.a", "turn_on fan.b"]);
  w.holdFlush();
  assert.equal(sent.length, 2, "nothing is sent twice");
});

test("a command that waited too long is dropped and the page says it was not sent", () => {
  const { w, sent, toasts, later } = world();
  w.holdCmd("light", "turn_on", { entity_id: "light.a" });
  later(10100);
  assert.deepEqual(toasts, ["held_until_connected", "not_connected_to_home_assistant"]);
  w.holdFlush();
  assert.equal(sent.length, 0);
});
