// SPDX-License-Identifier: GPL-3.0-or-later
// The rooms of a robot vacuum follow the vacuum: a room it has no name for is still a room (app/vacuum.js, integrations.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const frontend = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};
const plain = (v) => JSON.parse(JSON.stringify(v));

/* integrations.js on a pretend page. */
function integrations() {
  const sandbox = vm.createContext({ window: {} });
  vm.runInContext(frontend("integrations.js"), sandbox);
  return sandbox.window.Integrations;
}

const roomInfo = (rows) => JSON.stringify({ version: 2, room_attrs: [["id", "room_name", "fan_level"], ...rows] });

test("every room the vacuum lists is a room, named or not", () => {
  const { vacuum } = integrations();
  /* a new map: six rooms and no names yet */
  const fresh = roomInfo([[3, "", 2], [4, "", 2], [5, "", 2], [6, "", 2], [7, "", 2], [8, "", 2]]);
  assert.deepEqual(plain(vacuum.rooms({ "vacuum_extend.room_info": fresh })).map((r) => [r.id, r.name]), [["3", ""], ["4", ""], ["5", ""], ["6", ""], ["7", ""], ["8", ""]]);
  const named = roomInfo([[3, "Salon", 2], [4, "  Koridor ", 2], [7, "Mutfak", 2]]);
  assert.deepEqual(plain(vacuum.rooms({ "vacuum_extend.room_info": named })), [{ id: "3", name: "Salon" }, { id: "4", name: "Koridor" }, { id: "7", name: "Mutfak" }]);
});

test("nothing is made up: no list, a list that is not one, or a room with no number gives no room", () => {
  const { vacuum } = integrations();
  assert.deepEqual(plain(vacuum.rooms({})), []);
  assert.deepEqual(plain(vacuum.rooms({ "vacuum_extend.room_info": "not json" })), []);
  assert.deepEqual(plain(vacuum.rooms({ "vacuum_extend.room_info": roomInfo([[null, "x", 1], ["a b", "y", 1], [9, "Z", 1]]) })), [{ id: "9", name: "Z" }]);
});

/* The popup's rooms (app/vacuum.js) on a pretend home: the vacuum's attributes, the map entity's rooms and the names given on the settings page. */
function popupRooms({ info, mapRooms = {}, given = {} }) {
  const src = frontend("app/vacuum.js");
  const ctx = vm.createContext({
    Integrations: integrations(),
    RBV: "vacuum.v",
    A: (id) => (id === "vacuum.v" ? { "vacuum_extend.room_info": info } : id === "image.m" ? { rooms: mapRooms } : {}),
    H: () => ({}),
    optionName: (id, list, v) => (id === "vacuum.v" && list === "room" && given[v]) || "",
    _T: (k, vars) => (k === "vac_room_n" ? `Room ${vars.n}` : k),
  });
  ctx.Integrations.vacuum.mapImage = () => "image.m";
  vm.runInContext(fn(src, "vacLiveRooms") + fn(src, "rbRooms"), ctx);
  return plain(ctx.rbRooms());
}

test("a room is shown as: the name given on the settings page, else the vacuum's, else the map's, else Room and its number; what is written back is the vacuum's own name", () => {
  const info = roomInfo([[3, "Salon", 2], [4, "", 2], [5, "", 2], [6, "", 2]]);
  const rooms = popupRooms({ info, mapRooms: { 4: { number: 4, name: "Koridor" } }, given: { 3: "Living room", 6: "Study" } });
  assert.deepEqual(rooms.map((r) => r.label), ["Living room", "Koridor", "Room 5", "Study"]);
  assert.deepEqual(rooms.map((r) => r.name), ["Salon", "", "", ""], "the room settings written to the vacuum keep the vacuum's own names, never a label made up here");
});

test("a new map is followed: the rooms are the vacuum's own numbers", () => {
  const before = popupRooms({ info: roomInfo([[3, "Salon", 2], [4, "Koridor", 2], [5, "Mutfak", 2], [6, "Oda", 2]]) });
  const after = popupRooms({ info: roomInfo([[3, "Salon", 2], [4, "Koridor", 2], [7, "Mutfak", 2]]) });
  assert.deepEqual(before.map((r) => r.id), ["3", "4", "5", "6"]);
  assert.deepEqual(after.map((r) => [r.id, r.label]), [["3", "Salon"], ["4", "Koridor"], ["7", "Mutfak"]]);
});

test("the popup that names a room and the rooms of its tiles use the label, and the clean command uses the numbers", () => {
  assert.ok(frontend("app/vacuum.js").includes("t.lastChild.textContent = r.label;"));
  assert.ok(frontend("app/popups.js").includes("title: rr ? rr.label : _T(\"room\")"));
  assert.ok(frontend("app/vacuum.js").includes("rm ? rm.name : \"\""), "the vacuum is told its own name for a room");
});
