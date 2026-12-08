// The microphone button of a camera (app/profiles.js): hold, tap, or both; talking turns the camera's sound on; closing the picture ends the talk.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const SRC = readFileSync(new URL("../../custom_components/home_control/frontend/app/profiles.js", import.meta.url), "utf8");
const piece = SRC.slice(SRC.indexOf("/* How the microphone button works"), SRC.indexOf("/* ---- a light's scenes from another entity"));
const tick = () => new Promise((r) => setTimeout(r));

function button(tm) {
  const handlers = {};
  const log = [];
  let now = 1000;
  const el = {
    classList: { add() {}, remove() {} },
    style: {},
    setAttribute() {},
    setPointerCapture() {},
    addEventListener: (n, f) => (handlers[n] = f),
  };
  const video = { muted: true, play: () => Promise.resolve() };
  const mute = {};
  const box = { querySelector: () => video, _mu: mute };
  const ctx = vm.createContext({
    UIDEV: { "camera.cam": tm ? { tm } : {} },
    mk: () => el,
    svg: (n) => n,
    _T: (k) => k,
    toast() {},
    Date: { now: () => now },
    document: { addEventListener() {}, removeEventListener() {}, hidden: false },
    window: { CameraTalk: { start: () => (log.push("start"), { ready: Promise.resolve(), stop: () => log.push("stop") }) } },
  });
  vm.runInContext(piece, ctx);
  ctx.camTalkAdd(box, "camera.cam", { appendChild() {} });
  const event = { stopPropagation() {}, preventDefault() {}, pointerId: 1, key: "", repeat: false };
  const fire = (n, more = {}) => handlers[n] && handlers[n]({ ...event, ...more });
  /* what a browser sends for a press of `ms` */
  const press = (ms) => {
    fire("pointerdown");
    now += ms;
    fire("pointerup");
    fire("lostpointercapture");
    fire("click");
  };
  return { log, press, fire, video, mute, box };
}

test("hold: the microphone is used only while the button is held", async () => {
  const b = button();
  b.fire("pointerdown");
  assert.deepEqual(b.log, ["start"]);
  b.fire("pointerup");
  assert.deepEqual(b.log, ["start", "stop"]);
  b.press(50);
  assert.deepEqual(b.log, ["start", "stop", "start", "stop"], "a short press does not stay on");
  await tick();
});

test("press: a tap switches the microphone on, and only the next tap switches it off", () => {
  const b = button("press");
  b.press(50);
  assert.deepEqual(b.log, ["start"]);
  b.press(2000);
  assert.deepEqual(b.log, ["start", "stop"]);
});

test("both: a tap leaves it on until the next, a long press talks until it is let go", () => {
  const b = button("both");
  b.press(100);
  assert.deepEqual(b.log, ["start"]);
  b.press(100);
  assert.deepEqual(b.log, ["start", "stop"]);
  b.press(900);
  assert.deepEqual(b.log, ["start", "stop", "start", "stop"]);
});

test("a press that is taken away never leaves the microphone on", () => {
  const b = button("both");
  b.fire("pointerdown");
  b.fire("pointercancel");
  assert.deepEqual(b.log, ["start", "stop"]);
});

test("talking turns the camera's sound on, in every mode", () => {
  for (const mode of ["", "press", "both"]) {
    const b = button(mode);
    b.press(50);
    assert.equal(b.video.muted, false, mode);
    assert.equal(b.mute.innerHTML, "volup", mode);
  }
});

test("closing the picture ends a talk that was left on", () => {
  const b = button("press");
  b.press(50);
  b.box._talkEnd();
  assert.deepEqual(b.log, ["start", "stop"]);
});
