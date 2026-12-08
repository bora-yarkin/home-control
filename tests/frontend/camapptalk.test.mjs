// Talking to a camera on a page without https, through Home Assistant's mobile app (camera-stream.js): the app's own messages, and the browser's microphone everywhere else.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const SRC = readFileSync(new URL("../../custom_components/home_control/frontend/camera-stream.js", import.meta.url), "utf8");
const piece = SRC.slice(SRC.indexOf("function appMicrophone()"), SRC.indexOf("function talk(id){"));
const plain = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setTimeout(r));

function page({ secure = false, answer = Promise.resolve({ session_id: "s1" }) } = {}) {
  const sent = [];
  const fired = [];
  const listeners = {};
  const ext = { sendMessage: (m) => (sent.push(plain(m)), answer), fireMessage: (m) => fired.push(plain(m)) };
  const around = { addEventListener: (n, f) => (listeners[n] = f), removeEventListener: (n) => delete listeners[n] };
  const ctx = vm.createContext({ window: { isSecureContext: secure, parent: around, HA: { appMicrophone: () => ext } }, _T: (k) => k, Object, Error });
  vm.runInContext(piece, ctx);
  return { ctx, ext, sent, fired, listeners };
}

test("the app is asked to send the microphone, and told to stop when the button is let go", async () => {
  const p = page();
  const talk = p.ctx.appTalk(p.ext, "camera.cam");
  await talk.ready;
  assert.deepEqual(p.sent, [{ type: "webrtc/stream/start", payload: { stream_type: "microphone", entity_id: "camera.cam" } }]);
  talk.stop();
  assert.deepEqual(p.fired, [{ type: "webrtc/stream/stop", payload: { session_id: "s1" } }]);
  assert.deepEqual(Object.keys(p.listeners), []);
});

test("letting go while the app is still connecting stops the stream it then opens", async () => {
  const p = page();
  const talk = p.ctx.appTalk(p.ext, "camera.cam");
  talk.stop();
  await assert.rejects(talk.ready);
  assert.deepEqual(p.fired, [{ type: "webrtc/stream/stop", payload: { session_id: "s1" } }]);
});

test("a stream the app ends by itself is reported, and another session's end is not", async () => {
  const p = page();
  const talk = p.ctx.appTalk(p.ext, "camera.cam");
  let ended = 0;
  talk.onend = () => ended++;
  await talk.ready;
  p.listeners["webrtc-stream-stopped"]({ detail: { session_id: "other" } });
  assert.equal(ended, 0);
  p.listeners["webrtc-stream-stopped"]({ detail: { session_id: "s1" } });
  assert.equal(ended, 1);
  assert.deepEqual(p.fired, [], "a stream that already ended is not stopped again");
});

test("a refused microphone says it is blocked", async () => {
  const p = page({ answer: Promise.reject({ code: "microphone_denied" }) });
  const talk = p.ctx.appTalk(p.ext, "camera.cam");
  await assert.rejects(talk.ready, (e) => e.userMessage === "cam_the_microphone_is_blocked_allow_it_for_this");
  await tick();
});

test("on an https page the browser's microphone is used, not the app's", () => {
  assert.equal(page({ secure: true }).ctx.appMicrophone(), null);
  assert.ok(page().ctx.appMicrophone());
});
