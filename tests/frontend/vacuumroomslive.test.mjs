// SPDX-License-Identifier: GPL-3.0-or-later
// A vacuum popup that is open follows the vacuum's rooms: a room that comes (a door opened, a new map) is drawn, a room that goes loses its tile and its selection. Done in a real browser on the Showcase page.
// It needs Chrome (see helpers/browser.mjs). Run: node --test tests/frontend
import assert from "node:assert/strict";
import test from "node:test";
import { findChrome, launch, open, serve, sleep } from "./helpers/browser.mjs";

const chrome = findChrome();
const skip = !chrome && !process.env.CI ? "no Chrome found (set CHROME_PATH)" : false;

/* A value written into code that the browser runs: JSON, with what could end a script or a line escaped too. */
const UNSAFE = { "<": "\\u003C", ">": "\\u003E", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t", "\0": "\\0", "\u2028": "\\u2028", "\u2029": "\\u2029" };
const literal = (value) => JSON.stringify(value).replace(/[<>\b\f\n\r\t\0\u2028\u2029]/g, (c) => UNSAFE[c]);

async function session(run) {
  const server = await serve();
  const browser = await launch(chrome);
  try {
    await open(browser, `http://127.0.0.1:${server.address().port}`, 420, 1000);
    await run((code) => browser.evaluate(code));
  } finally {
    browser.close();
    server.closeAllConnections();
    server.close();
  }
}

/* The rooms the map names, given as the map integration gives them: {number: {number, name}}. */
const onMap = (rooms) => Object.fromEntries(rooms.map(([n, name]) => [n, { number: n, name }]));

test("a vacuum appliance's open popup follows the rooms its map names", { timeout: 120000, skip }, async () => {
  assert.ok(chrome, "CI needs Chrome or Chromium");
  await session(async (ev) => {
    const tiles = (sel = ".rooms .room") => ev(`[...document.querySelectorAll(${literal(sel)})].map((x) => x.textContent.trim())`);
    const setMap = async (rooms) => {
      await ev(`(() => { const s = H().states["camera.hallway_map"]; s.attributes = Object.assign({}, s.attributes, { rooms: ${literal(onMap(rooms))} }); refresh(); })()`);
      await sleep(400);
    };
    await ev(`go("showcase")`);
    await sleep(1500);
    await ev(`showPopup("appliance:scvacuum1", true)`);
    await sleep(1500);
    assert.deepEqual(await tiles(), ["Living room", "Bedroom", "Kitchen", "Hall", "Study"], "the map names none yet: the list typed in the set-up");
    await setMap([[3, "Salon"], [4, "Koridor"], [7, "Mutfak"]]);
    assert.deepEqual(await tiles(), ["Salon", "Koridor", "Mutfak"], "a map that names rooms replaces a typed list that no longer matches");
    await ev(`document.querySelectorAll(".rooms .room")[0].click()`);
    await setMap([[3, "Salon"], [4, "Koridor"], [6, "Oda"], [7, "Mutfak"]]);
    assert.deepEqual(await tiles(), ["Salon", "Koridor", "Oda", "Mutfak"], "a room that comes while the popup is open is drawn");
    assert.deepEqual(await tiles(".rooms .room.on"), ["Salon"], "and what was chosen stays chosen");
    await setMap([[4, "Koridor"], [7, "Mutfak"]]);
    assert.deepEqual(await tiles(), ["Koridor", "Mutfak"], "a room that goes loses its tile");
    assert.deepEqual(await tiles(".rooms .room.on"), [], "and its choice, so Start does not send a room that is gone");
    assert.match((await tiles(".rb-start span")).join(" "), /all rooms/i);
  });
});

test("the built-in vacuum popup follows the rooms the vacuum lists, named or not", { timeout: 120000, skip }, async () => {
  assert.ok(chrome, "CI needs Chrome or Chromium");
  await session(async (ev) => {
    await ev(`go("showcase")`);
    await sleep(1500);
    await ev(`(() => { window.RBV = "vacuum.hallway"; const host = document.createElement("div"); host.id = "rbhost"; document.body.appendChild(host); })()`);
    const info = (rows) => JSON.stringify({ version: 2, room_attrs: [["id", "room_name", "fan_level"], ...rows] });
    const setRooms = async (rows) => {
      await ev(`(() => { const s = H().states["vacuum.hallway"]; s.attributes = Object.assign({}, s.attributes, { "vacuum_extend.room_info": ${literal(info(rows))} }); refresh(); })()`);
      await sleep(400);
    };
    const tiles = (sel = ".rooms .room") => ev(`[...document.querySelectorAll(${literal("#rbhost " + sel)})].map((x) => x.textContent.trim())`);
    await setRooms([[3, "Salon", 2], [4, "Koridor", 2], [7, "Mutfak", 2]]);
    await ev(`robotCard(document.getElementById("rbhost"))`);
    await sleep(500);
    assert.deepEqual(await tiles(), ["Salon", "Koridor", "Mutfak"]);
    await ev(`document.querySelectorAll("#rbhost .rooms .room")[1].click()`);
    await setRooms([[3, "Salon", 2], [4, "Koridor", 2], [6, "", 2], [7, "Mutfak", 2]]);
    const withNew = await tiles();
    assert.equal(withNew.length, 4, "a room the vacuum has no name for is still a room");
    assert.ok(withNew.includes("Room 6") || withNew.includes("Oda"), "shown by the map's name when there is one, else as Room and its number: " + withNew.join(", "));
    assert.deepEqual(await tiles(".rooms .room.on"), ["Koridor"]);
    await setRooms([[3, "Salon", 2], [7, "Mutfak", 2]]);
    assert.deepEqual(await tiles(), ["Salon", "Mutfak"]);
    assert.deepEqual(await tiles(".rooms .room.on"), [], "a room that goes is no longer chosen");
  });
});
