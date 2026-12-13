// SPDX-License-Identifier: GPL-3.0-or-later
// What lies on the controls (snow, drops) keeps to them in a real browser (decisions D-71, D-72): when the header's power button is hidden (another page), its snow and
// rain are gone in the very next frame; in the weather popup the snow on the cards is part of the scrolled content, so the browser scrolls it with the cards even before
// the sky draws again, and a card below the fold has its snow drawn too.
// It needs Chrome (see helpers/browser.mjs): with no browser the test is skipped on a developer's machine and FAILS where CI is set. Run: node --test tests/frontend
import assert from "node:assert/strict";
import test from "node:test";
import { findChrome, launch, serve, sleep } from "./helpers/browser.mjs";

const chrome = findChrome();
const SKIP = !chrome && !process.env.CI ? "no Chrome found (set CHROME_PATH)" : false;

async function snowing(browser, base, width, height) {
  await browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await browser.send("Page.navigate", { url: `${base}/tests/frontend/harness/index.html?home=0&sky=snow@-10&temp=-3&mm=2` });
  for (let i = 0; i < 300; i++) {
    await sleep(200);
    /* the harness ends its start by building the Showcase page and going to it, which closes any popup: wait for that */
    if (await browser.evaluate("!!(window.BOOTED && window.SKYS && SKYS.scene && window.VIEW === 'showcase')").catch(() => false)) return;
  }
  assert.fail("the harness did not start");
}

const run = async (fn) => {
  assert.ok(chrome, "CI needs Chrome or Chromium: this check must run, not be skipped");
  const server = await serve();
  const browser = await launch(chrome);
  try {
    await fn(browser, `http://127.0.0.1:${server.address().port}`);
  } finally {
    browser.close();
    server.closeAllConnections();
    server.close();
  }
};

test("a header button that is hidden takes its snow with it in the very next frame; the others keep theirs, on their buttons", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await snowing(browser, base, 1280, 800);
    const r = await browser.evaluate(`(async () => {
      const frame = () => new Promise((res) => requestAnimationFrame(res));
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      PREFS.hdr = "full"; hdrSize();
      go("showcase");
      const btn = document.getElementById("obtn");
      for (let i = 0; i < 60 && getComputedStyle(btn).display === "none"; i++) await wait(100);
      await wait(800);
      const hd = document.querySelector(".hdr"), hr = hd.getBoundingClientRect(), b = btn.getBoundingClientRect();
      const isPower = (o) => o && o.el === btn;
      const cap = SKYSF.caps.find((c) => isPower(c.o));
      if (!cap) return { error: "no snow pile on the power button" };
      /* a deep pile, short of full so that it sheds nothing; flakes passing in the air near the controls are left out of the picture, so what is seen there is only what lies on them */
      for (let i = 0; i < cap.n; i++) cap.h[i] = cap.lim[i] * 0.7;
      window.skyFrontDraw = () => {};
      await frame(); await frame();
      const lit = () => {
        const cv = SKYS.top, dpr = cv.width / cv.clientWidth, d = cv.getContext("2d").getImageData(Math.round((b.left - hr.left - 4) * dpr), Math.max(0, Math.round((b.top - hr.top - 12) * dpr)), Math.round((b.width + 8) * dpr), Math.round(20 * dpr)).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++;
        return n;
      };
      const before = lit();
      go("home");
      let frames = 0;
      while (getComputedStyle(btn).display !== "none" && frames < 600) { await frame(); frames++; }
      await frame();
      const after = lit();
      const left = ["caps", "runners", "specks", "landed", "sliders", "bursts"].reduce((n, k) => n + SKYSF[k].filter((x) => isPower(x.o)).length, 0);
      const others = SKYSF.caps.filter((c) => c.el && c.el.isConnected && !c.o.text).map((c) => {
        const e = c.el.getBoundingClientRect(), h = hd.getBoundingClientRect();
        return Math.abs(e.left + e.width / 2 - h.left - c.o.cx);
      });
      return { before, after, left, frames, others };
    })()`);
    assert.equal(r.error, undefined, r.error);
    assert.ok(r.before > 50, `the power button's snow was drawn before (${r.before} px)`);
    assert.equal(r.after, 0, "nothing is drawn where the hidden button was, one frame after it was hidden");
    assert.equal(r.left, 0, "nothing of it is kept");
    assert.ok(r.others.length >= 2 && r.others.every((d) => d < 1), `the other buttons' snow is on them (${r.others.map((d) => d.toFixed(1))})`);
  }));

test("in the weather popup the snow on the cards scrolls with them before the sky draws again, and a card below the fold has its snow drawn", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await snowing(browser, base, 1280, 800);
    const r = await browser.evaluate(`(async () => {
      const frame = () => new Promise((res) => requestAnimationFrame(res));
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const state = () => JSON.stringify({ sheet: !!document.querySelector(".sheet"), skies: Object.keys(SKYI), pin: !!document.querySelector(".wxpin"), caps: SKYI.pop ? SKYI.pop.sf.caps.length : -1 });
      showPopup("weather:weather.showcase_home", true);
      for (let i = 0; i < 150 && !(SKYI.pop && SKYI.pop.sf.caps.length > 3); i++) await wait(100);
      const t1 = state();
      await wait(600);
      if (!SKYI.pop) return { error: "the popup's sky did not start or stopped: " + t1 + " then " + state() };
      const sh = document.querySelector(".sheet"), cv = SKYI.pop.s.top, days = sh.querySelector(".wxdays");
      for (const c of SKYI.pop.sf.caps) c.h.set(c.lim);
      await frame(); await frame();
      /* the lowest card, below the fold: its snow is drawn on the canvas, at its top */
      const low = [...sh.querySelectorAll(".wxgrid .gb")].pop(), dpr = cv.width / cv.clientWidth;
      const lowTop = low.getBoundingClientRect().top - cv.getBoundingClientRect().top, lowLeft = low.getBoundingClientRect().left - cv.getBoundingClientRect().left;
      const d = cv.getContext("2d").getImageData(Math.round(lowLeft * dpr), Math.max(0, Math.round((lowTop - 8) * dpr)), Math.round(low.offsetWidth * dpr), Math.round(10 * dpr)).data;
      let lowLit = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 60) lowLit++;
      /* what the snow layer held, for the message of a failure */
      const shapes = SKYI.pop.s.shapes || [], cap = SKYI.pop.sf.caps.find((c) => c.o && c.o.el === low), all = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let lit = 0;
      for (let i = 3; i < all.length; i += 4) if (all[i] > 60) lit++;
      const seen = { caps: SKYI.pop.sf.caps.length, shapes: shapes.length, cap: cap ? { drawn: shapes.indexOf(cap.o) >= 0, deep: Math.max(...cap.h), lim: Math.max(...cap.lim), cy: Math.round(cap.o.cy), w: Math.round(cap.o.w) } : null,
        lowTop: Math.round(lowTop), lowLeft: Math.round(lowLeft), canvas: [cv.width, cv.height], dpr, skyH: SKYI.pop.s.h, lit, q: SKYI.pop.s.q };
      const below = low.getBoundingClientRect().top > sh.getBoundingClientRect().bottom;
      /* no more drawing: scroll, and see what moved */
      SKYI.pop.s.still = true;
      await frame(); await frame();
      const cv0 = cv.getBoundingClientRect().top, d0 = days.getBoundingClientRect().top;
      sh.scrollTop = 200;
      await frame(); await frame();
      return { lowLit, seen, below, cvH: cv.clientHeight, content: sh.scrollHeight, cardMoved: d0 - days.getBoundingClientRect().top, snowMoved: cv0 - cv.getBoundingClientRect().top };
    })()`);
    assert.equal(r.error, undefined, r.error);
    assert.ok(r.below, "the lowest card starts below the fold");
    assert.ok(r.lowLit > 50, `its snow is drawn (${r.lowLit} px; ${JSON.stringify(r.seen)})`);
    assert.ok(r.cvH >= r.content - 1, `the snow's canvas is as tall as the content (${r.cvH} of ${r.content})`);
    assert.ok(r.cardMoved > 100, "the popup scrolled");
    assert.equal(r.snowMoved, r.cardMoved, "the snow moved exactly as far as the cards, without being drawn again");
  }));
