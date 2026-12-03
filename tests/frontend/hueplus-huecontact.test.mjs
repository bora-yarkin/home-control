// The Contact Sensor editor reads and writes what the bridge keeps for the Hue app's choices (frontend/hueplus/src/huecontact.js). The shapes are those read from a bridge. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const ctx = vm.createContext({ HP_PAGES: {} });
vm.runInContext(readFileSync(new URL("../../frontend/hueplus/src/huecontact.js", import.meta.url), "utf8"), ctx);
const plain = (v) => JSON.parse(JSON.stringify(v));
const scene = (rid) => ({ recall: { rid, rtype: "scene" } });
const conf = (open, close, extra = {}) => ({
  device: { rid: "dev", rtype: "device" },
  where: [{ group: { rid: "zone", rtype: "zone" } }],
  when: { always: { on_open: { recall_single: [{ action: open }] }, on_close: { recall_single: [{ action: close }], ...extra } } },
});
const timer = (type, minutes) => ({ timer: { duration: { minutes }, type } });

test("each choice of the app is read and written back as the bridge keeps it", () => {
  for (const [was, expected] of [
    [conf(scene("s1"), "all_off"), { open: "s1", close: "all_off", mode: "closed", timeout: 0 }],
    [conf("do_nothing", "all_off", timer("after_a_set_time", 5)), { open: "do_nothing", mode: "after", after: 5, timeout: 0 }],
    [conf(scene("s1"), "previous_state", timer("time_out_after", 10)), { close: "previous_state", mode: "closed", timeout: 10 }],
  ]) {
    const draft = ctx.hpctRead(was);
    for (const [k, v] of Object.entries(expected)) assert.equal(draft[k], v, k);
    assert.deepEqual(plain(ctx.hpctConfig(draft, "dev", was)), was);
  }
});

test("an automation with anything the editor does not know is not edited", () => {
  const two = conf("all_off", "all_off");
  two.where.push({ group: { rid: "other", rtype: "room" } });
  for (const was of [
    two,
    conf("all_off", "all_off", timer("something_else", 5)),
    conf("a_new_action", "all_off"),
    conf("all_off", "all_off", { fade: 1 }),
    { ...conf("all_off", "all_off"), when: { timeslots: [] } },
  ])
    assert.equal(ctx.hpctRead(was), null);
});

test("settings beside the ones the editor sets are kept", () => {
  const was = { ...conf(scene("s1"), "all_off"), settings: { x: 1 } };
  const draft = ctx.hpctRead(was);
  draft.open = "all_off";
  const out = plain(ctx.hpctConfig(draft, "dev", was));
  assert.deepEqual(out.settings, { x: 1 });
  assert.equal(out.when.always.on_open.recall_single[0].action, "all_off");
});
