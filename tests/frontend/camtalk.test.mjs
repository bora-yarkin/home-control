// SPDX-License-Identifier: GPL-3.0-or-later
// A camera's microphone button: automatic when Home Assistant says the camera takes audio, On or Off from its settings (app/profiles.js, app/model.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/app/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};

/* A pretend page: `capabilities` is what Home Assistant answers for each camera (or an error), `item` is the camera's saved item, if any. */
function page({ capabilities = {}, item = null, talk = true } = {}) {
  const asked = [];
  const added = [];
  const ctx = vm.createContext({
    window: {
      CameraTalk: talk ? { start() {} } : undefined,
      HA: {
        camera: {
          capabilities: (id) => {
            asked.push(id);
            const c = capabilities[id];
            return c instanceof Error ? Promise.reject(c) : Promise.resolve(c);
          },
        },
      },
    },
    UIDEV: item ? { "camera.cam": item } : {},
    camTalkAdd: (box, id) => added.push(id),
  });
  const src = read("profiles.js");
  vm.runInContext("var CAMTALK = {};" + fn(src, "camTalkCan") + fn(src, "camTalkButton"), ctx);
  const group = { isConnected: true };
  const run = async (g = group, id = "camera.cam") => {
    ctx.camTalkButton({}, id, g);
    await new Promise((r) => setTimeout(r));
  };
  return { asked, added, run, group };
}

test("by default the button is there when Home Assistant says the camera takes audio, and only then", async () => {
  const yes = page({ capabilities: { "camera.cam": { two_way_audio: true } } });
  await yes.run();
  assert.deepEqual(yes.added, ["camera.cam"]);
  const no = page({ capabilities: { "camera.cam": { two_way_audio: false } } });
  await no.run();
  assert.deepEqual(no.added, []);
  const missing = page({ capabilities: { "camera.cam": {} } });
  await missing.run();
  assert.deepEqual(missing.added, [], "an answer that does not say it is not a yes");
});

test("it needs no saved item and no brand: a camera that is not on any page still gets the button", async () => {
  const p = page({ capabilities: { "camera.cam": { two_way_audio: true } }, item: null });
  await p.run();
  assert.deepEqual(p.added, ["camera.cam"]);
});

test("On adds the button without asking, for a camera that takes audio and does not say so; Off never does, even when it says so", async () => {
  const on = page({ capabilities: { "camera.cam": { two_way_audio: false } }, item: { talk: 1 } });
  await on.run();
  assert.deepEqual(on.added, ["camera.cam"]);
  assert.deepEqual(on.asked, [], "the setting is the answer");
  const off = page({ capabilities: { "camera.cam": { two_way_audio: true } }, item: { talk: "off" } });
  await off.run();
  assert.deepEqual(off.added, []);
  assert.deepEqual(off.asked, []);
});

test("a camera that cannot be asked gets no button, and one that is asked is asked once", async () => {
  const broken = page({ capabilities: { "camera.cam": new Error("unknown command") } });
  await broken.run();
  assert.deepEqual(broken.added, []);
  const p = page({ capabilities: { "camera.cam": { two_way_audio: true } } });
  await p.run();
  await p.run({ isConnected: true });
  await p.run({ isConnected: true });
  assert.deepEqual(p.asked, ["camera.cam"]);
  assert.equal(p.added.length, 3, "each popup that opens gets its button");
});

test("a popup that is closed before the answer comes gets no button, and a page without the talk code gets none", async () => {
  const closed = page({ capabilities: { "camera.cam": { two_way_audio: true } } });
  await closed.run({ isConnected: false });
  assert.deepEqual(closed.added, []);
  const none = page({ capabilities: { "camera.cam": { two_way_audio: true } }, talk: false });
  await none.run();
  assert.deepEqual(none.added, []);
  assert.deepEqual(none.asked, []);
});

test("only On and Off are saved: Automatic is nothing saved, and a value that is neither is dropped", () => {
  const model = read("model.js");
  assert.ok(model.includes('if (d.talk === 1 || d.talk === "off") c.talk = d.talk;'));
});

test("nothing in the dashboard knows an integration that carries a camera's microphone: the camera's own capability is the only source", () => {
  const profiles = read("profiles.js");
  assert.doesNotMatch(profiles, /talk_cameras|tapo|camTalkPath/i);
  assert.match(profiles, /window\.CameraTalk\.start\(id\)/);
});
