// SPDX-License-Identifier: GPL-3.0-or-later
// The drag grips of the page editor, measured in a real browser on the Showcase and Lab pages at a phone and a desktop width: every item that can be moved has one grip,
// inside the item; a widget has it at its top right and nothing of the widget lies under it; repeated tiles each have one and the order they are dragged into is saved.
// It needs Chrome (see helpers/browser.mjs): with no browser the test is skipped on a developer's machine and FAILS where CI is set. Run: node --test tests/frontend
import assert from "node:assert/strict";
import test from "node:test";
import { findChrome, launch, open, serve } from "./helpers/browser.mjs";

const chrome = findChrome();
const SKIP = !chrome && !process.env.CI ? "no Chrome found (set CHROME_PATH)" : false;

/* Runs in the page: opens a page in edit mode and lists what is wrong with its grips. The Lab's repeated tiles get a neighbour first, so the repeat itself has a grip too. */
const MEASURE = `async (page) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const lab = UI.layout.rooms.lab.find((s) => s.id === "machines");
  if (lab.devs.length === 1) lab.devs.push(JSON.parse(JSON.stringify(UI.layout.rooms.lab.find((s) => s.id === "work").devs[1])));
  EDIT = false;
  go(page);
  for (let i = 0; i < 40 && VIEW !== page; i++) await wait(100);
  await wait(900);
  EDIT = true;
  render();
  await wait(1000);
  const faults = [];
  const grips = [...document.querySelectorAll(".pg .edgrip")];
  const name = (el) => (el.className || "").replace(/ ed-t| ed-h/g, "") + " '" + (el.textContent || "").trim().slice(0, 20) + "'";
  for (const g of grips) {
    const el = g.parentElement, r = el.getBoundingClientRect(), b = g.getBoundingClientRect();
    if ([...el.children].filter((c) => c.classList.contains("edgrip")).length !== 1) faults.push("more than one grip: " + name(el));
    if (g.offsetParent !== el) faults.push("grip placed by another element than its item: " + name(el));
    if (b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.top < r.top - 0.5 || b.bottom > r.bottom + 0.5) faults.push("grip outside its item: " + name(el));
    if (el.matches(".wgt, .monr") && (b.top - r.top > 12 || r.right - b.right > 12)) faults.push("widget grip not at its top right (" + Math.round(b.top - r.top) + ", " + Math.round(r.right - b.right) + "): " + name(el));
    const under = [...el.querySelectorAll("*")].filter((x) => {
      if (g.contains(x) || x.contains(g) || x.querySelector(".edgrip") || x.children.length || !x.getClientRects().length) return false;
      if (!(x.textContent.trim() || x.tagName === "svg" || x.tagName === "BUTTON" || x.getAttribute("role") === "button")) return false;
      const q = x.getBoundingClientRect();
      return q.width > 0 && q.height > 0 && q.left < b.right - 1 && q.right > b.left + 1 && q.top < b.bottom - 1 && q.bottom > b.top + 1;
    });
    if (under.length) faults.push("grip covers '" + under.map((x) => x.textContent.trim().slice(0, 16)).join("', '") + "' in " + name(el));
  }
  const tiles = document.querySelectorAll(".pg .monrep .monr").length, tileGrips = document.querySelectorAll(".pg .monrep .monr > .edgrip").length;
  return { grips: grips.length, tiles, tileGrips, faults };
}`;

for (const [width, height] of [
  [390, 844],
  [1280, 900],
]) {
  test(`every grip of the page editor is one per item, inside it, and at a widget's top right without covering it (${width}px wide)`, { timeout: 180000, skip: SKIP }, async () => {
    assert.ok(chrome, "CI needs Chrome or Chromium: this check must run, not be skipped");
    const server = await serve();
    const browser = await launch(chrome);
    try {
      await open(browser, `http://127.0.0.1:${server.address().port}`, width, height);
      for (const page of ["showcase", "lab"]) {
        const r = await browser.evaluate(`(${MEASURE})(${JSON.stringify(page)})`);
        assert.ok(r.grips > 10, `the ${page} page was measured in edit mode (${r.grips} grips)`);
        assert.deepEqual(r.faults, [], `grip faults on ${page} at ${width}px:\n  ` + r.faults.join("\n  "));
        if (page === "lab") assert.ok(r.tiles >= 2 && r.tileGrips === r.tiles, `each repeated tile has a grip (${r.tileGrips} of ${r.tiles})`);
      }
    } finally {
      browser.close();
      server.closeAllConnections();
      server.close();
    }
  });
}

test("a repeated tile moved with its grip keeps its new place, saved as the repeat's order, and Done shows that order without grips", { timeout: 120000, skip: SKIP }, async () => {
  assert.ok(chrome, "CI needs Chrome or Chromium");
  const server = await serve();
  const browser = await launch(chrome);
  try {
    await open(browser, `http://127.0.0.1:${server.address().port}`, 1280, 900);
    const r = await browser.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      await (${MEASURE})("lab");
      const names = () => [...document.querySelectorAll(".pg .monrep .monr .mrn")].map((e) => e.textContent);
      const before = names();
      const g = document.querySelector(".pg .monrep .monr > .edgrip");
      g.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      await wait(700);
      const after = names();
      const rep = UI.layout.rooms.lab.find((s) => s.id === "machines").devs.find((d) => d.w === "popup").wx.rep;
      const ord = rep.ord ? rep.ord.map((id) => repName(rep, id)) : null;
      EDIT = false;
      render();
      await wait(800);
      return { before, after, ord, shown: names(), grips: document.querySelectorAll(".pg .edgrip").length };
    })()`);
    assert.ok(r.before.length >= 2, "the Lab has repeated tiles");
    assert.deepEqual(r.after, [r.before[1], r.before[0], ...r.before.slice(2)], "the first tile moved one place on");
    assert.deepEqual(r.ord, r.after, "the order is saved with the repeat");
    assert.deepEqual(r.shown, r.after, "the page shows the saved order once editing is done");
    assert.equal(r.grips, 0, "no grips outside edit mode");
  } finally {
    browser.close();
    server.closeAllConnections();
    server.close();
  }
});
