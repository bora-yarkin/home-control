// SPDX-License-Identifier: GPL-3.0-or-later
// What lies on the controls (snow, drops) keeps to them in a real browser (decisions D-71, D-72): when the header's power button is hidden (another page), its snow and
// rain are gone in the very next frame; in the weather popup the snow on the cards is part of the scrolled content, so the browser scrolls it with the cards even before
// the sky draws again, and a card below the fold has its snow drawn too.
// It needs Chrome (see helpers/browser.mjs): with no browser the test is skipped on a developer's machine and FAILS where CI is set. Run: node --test tests/frontend
import assert from "node:assert/strict";
import test from "node:test";
import { findChrome, launch, screenshot, serve, sleep } from "./helpers/browser.mjs";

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
      /* the piles filled, then two draws of what lies on the cards: counted, not assumed from two frames (on a slow machine a frame can pass without the sky drawing, and the popup's piles start empty) */
      let draws = 0;
      const drawTop = window.skyDrawTop;
      window.skyDrawTop = function () {
        draws++;
        return drawTop.apply(this, arguments);
      };
      for (const c of SKYI.pop.sf.caps) c.h.set(c.lim);
      for (let i = 0; i < 60 && draws < 2; i++) await frame();
      window.skyDrawTop = drawTop;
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
      /* where snow is in the card's columns, if not at its top */
      const band = cv.getContext("2d").getImageData(Math.round(lowLeft * dpr), 0, Math.round(low.offsetWidth * dpr), cv.height).data, rows = [];
      for (let y = 0; y < cv.height; y++) {
        let n = 0;
        for (let x = 0; x < Math.round(low.offsetWidth * dpr); x++) if (band[(y * Math.round(low.offsetWidth * dpr) + x) * 4 + 3] > 60) n++;
        if (n > 20) rows.push(y);
      }
      const seen = { draws, caps: SKYI.pop.sf.caps.length, shapes: shapes.length, cap: cap ? { drawn: shapes.indexOf(cap.o) >= 0, deep: Math.max(...cap.h), lim: Math.max(...cap.lim), cy: Math.round(cap.o.cy), h: Math.round(cap.o.h), w: Math.round(cap.o.w) } : null,
        lowTop: Math.round(lowTop), lowH: low.offsetHeight, lowLeft: Math.round(lowLeft), canvas: [cv.width, cv.height], dpr, skyH: SKYI.pop.s.h, lit, q: SKYI.pop.s.q, snowRowsInCardColumns: rows.length ? [rows[0], rows[rows.length - 1], rows.length] : [] };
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

test("snow on the weather popup's temperature lies on its characters, with no sky between the snow and the ink", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await snowing(browser, base, 1280, 800);
    const r = await browser.evaluate(`(async () => {
      const frame = () => new Promise((res) => requestAnimationFrame(res));
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      showPopup("weather:weather.showcase_home", true);
      for (let i = 0; i < 150 && !(SKYI.pop && SKYI.pop.sf.caps.length > 3); i++) await wait(100);
      await wait(600);
      const el = document.querySelector(".wxnt b"), inst = SKYI.pop;
      const cap = inst && inst.sf.caps.find((c) => c.o && c.o.el === el);
      if (!cap) return { error: "no snow pile on the temperature" };
      for (let i = 0; i < cap.n; i++) cap.h[i] = cap.lim[i];
      await frame(); await frame();
      inst.s.still = true;
      await frame();
      /* for each column the pile is deep on: the canvas just above where the ink starts (a quarter pixel up) must be snow */
      const o = cap.o, cv = inst.s.top, dpr = cv.width / cv.clientWidth, cr = cv.getBoundingClientRect(), hr = inst.s.host.el.getBoundingClientRect(), g = cv.getContext("2d");
      const open = [];
      let cols = 0;
      for (let i = 0; i < o.text.w; i++) {
        const j = Math.floor((o.x0 + i + 0.5 - cap.x0) / cap.dx);
        if (o.text.top[i] < 0 || j < 1 || j >= cap.n - 1 || Math.min(cap.h[j - 1], cap.h[j], cap.h[j + 1]) < 1) continue;
        const x = Math.floor((hr.left + o.x0 + i + 0.5 - cr.left) * dpr), y = Math.floor((hr.top + o.y0 + o.text.top[i] - 0.25 - cr.top) * dpr);
        cols++;
        if (g.getImageData(x, y, 1, 1).data[3] < 120) open.push(i);
      }
      return { cols, open, text: el.textContent };
    })()`);
    assert.equal(r.error, undefined, r.error);
    assert.ok(r.cols > 20, `the pile covers the characters (${r.cols} columns of ${r.text})`);
    assert.ok(r.open.length <= r.cols * 0.03, `sky shows under the snow in ${r.open.length} of ${r.cols} columns (${r.open.join(", ")})`);
  }));

test("snow on text lies over each character where the browser draws it (the clock's tabular digits, the popup's temperature), not a few pixels to its left", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await snowing(browser, base, 1280, 800);
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await sleep(500);
    /* the runs of ink of a line of text: in its shape (where snow can lie), and in a screenshot of the page with no sky, no glass and a black ground */
    const runs = (on) => {
      const r = [];
      let s = -1;
      on.forEach((v, i) => {
        if (v && s < 0) s = i;
        if (!v && s >= 0) r.push([s, i - 1]), (s = -1);
      });
      if (s >= 0) r.push([s, on.length - 1]);
      return r;
    };
    for (const sel of ["#clk", ".wxnt b"]) {
      const r = await browser.evaluate(`(async () => {
        const wait = (ms) => new Promise((res) => setTimeout(res, ms));
        const sel = ${JSON.stringify(sel)}, pop = sel !== "#clk";
        if (pop) {
          showPopup("weather:weather.showcase_home", true);
          for (let i = 0; i < 100 && !(SKYI.pop && SKYI.pop.s.shapes.some((s) => s.text)); i++) await wait(100);
          /* the popup slides and scales in: measured while it moves, the text is drawn a few pixels from where its shape was taken (the sky's own endless animations are left running) */
          await Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})));
        }
        const inst = pop ? SKYI.pop : SKYI.hdr, el = document.querySelector(sel);
        inst.s.shapesStale = true;
        await wait(300);
        const o = inst && inst.s.shapes.find((s) => s.el === el);
        if (!o) return { error: "no shape for " + sel };
        const hr = inst.s.host.el.getBoundingClientRect();
        inst.s.still = true;
        document.querySelectorAll(".hsky, .hskytop, .wxpin, .wxfront").forEach((c) => (c.style.visibility = "hidden"));
        for (let e = el; e && e !== document.body; e = e.parentElement) Object.assign(e.style, { background: "#000", filter: "none", textShadow: "none" });
        return { text: el.textContent, x: hr.left + o.x0, y: hr.top + o.y0, h: o.h, shape: [...o.text.top].map((t) => t >= 0) };
      })()`);
      assert.equal(r.error, undefined, r.error);
      await sleep(200);
      const clip = { x: Math.floor(r.x), y: Math.floor(r.y), width: r.shape.length, height: Math.ceil(r.h) };
      const im = await screenshot(browser, clip);
      const drawn = r.shape.map((_, i) => {
        const px = Math.round((r.x + i + 0.5 - clip.x) * im.dpr);
        for (let y = 0; y < im.h; y++) if (px < im.w && im.px(px, y) > 128) return true;
        return false;
      });
      /* every column with ink in the shape has drawn ink within a pixel of it, and the other way round: a character placed a few pixels off fails on both of its edges (two neighbours a pixel apart may merge into one run, as Linux's fonts draw them) */
      const near = (on, i) => on[i] || on[i - 1] || on[i + 1];
      const stray = r.shape.map((v, i) => (v && !near(drawn, i)) || (drawn[i] && !near(r.shape, i))).flatMap((v, i) => (v ? [i] : []));
      assert.ok(drawn.some(Boolean) && r.shape.some(Boolean), `${sel}: ink in both`);
      assert.deepEqual(stray, [], `${sel} "${r.text}": ink in one and not within a pixel in the other at columns ${stray} (shape ${JSON.stringify(runs(r.shape))}, drawn ${JSON.stringify(runs(drawn))})`);
      if (sel === "#clk") await browser.evaluate(`(() => { document.querySelectorAll(".hsky, .hskytop").forEach((c) => (c.style.visibility = "")); SKYI.hdr.s.still = false; })()`);
    }
  }));

test("the weather popup's title icon collects snow, and a popup closed and opened again starts its snow over", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await snowing(browser, base, 1280, 800);
    const r = await browser.evaluate(`(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const frame = () => new Promise((res) => requestAnimationFrame(res));
      /* what each new pile holds the moment it is made, before any flake lands on it */
      const made = [], make = window.skyCapNew;
      window.skyCapNew = function () {
        const c = make.apply(this, arguments);
        made.push(c.h.reduce((a, b) => a + b, 0));
        return c;
      };
      const open = async () => {
        made.length = 0;
        showPopup("weather:weather.showcase_home", true);
        for (let i = 0; i < 150 && !(SKYI.pop && SKYI.pop.sf.caps.length > 3); i++) await wait(100);
        await frame();
        return made.slice();
      };
      const first = await open();
      const icon = document.querySelector(".wxsheet .sh-t .ic");
      const onIcon = !!SKYI.pop.sf.caps.find((c) => c.o && c.o.el === icon);
      for (const c of SKYI.pop.sf.caps) c.h.set(c.lim);
      closeSheet();
      for (let i = 0; i < 50 && SKYI.pop; i++) await wait(100);
      const gone = !SKYI.pop;
      const again = await open();
      /* the header's sky, for comparison: a page opened during this snowfall shows what has settled since it began */
      const header = SKYI.hdr.sf.caps.map((c) => c.h.reduce((a, b) => a + b, 0));
      window.skyCapNew = make;
      return { first, again, onIcon, gone, header };
    })()`);
    assert.ok(r.onIcon, "the round icon by the title has a pile of its own");
    assert.ok(r.first.length > 3 && r.first.every((v) => v === 0), `the popup's piles start with no snow (${r.first.map((v) => v.toFixed(0))})`);
    assert.ok(r.gone, "closing the popup ends its sky");
    assert.ok(r.again.length > 3 && r.again.every((v) => v === 0), `opened again, its piles start over (${r.again.map((v) => v.toFixed(0))})`);
    assert.ok(r.header.some((v) => v > 0), "the header's own snow is kept");
  }));

test("while the weather popup's content rises into place as it opens, the snow's idea of where each card is follows the card every frame", { timeout: 120000, skip: SKIP }, () =>
  run(async (browser, base) => {
    await snowing(browser, base, 1280, 800);
    const r = await browser.evaluate(`(async () => {
      const t0 = performance.now(), off = [];
      showPopup("weather:weather.showcase_home", true);
      const sh = document.querySelector(".sheet");
      /* after the sky has drawn in a frame: the card's top where the browser has it, against the shape the snow uses */
      const drawTop = window.skyDrawTop;
      window.skyDrawTop = function () {
        const out = drawTop.apply(this, arguments);
        const low = [...sh.querySelectorAll(".wxgrid .gb")].pop(), o = SKYI.pop && low && SKYI.pop.s.shapes.find((x) => x.el === low);
        if (o) off.push(Math.round(Math.abs(low.getBoundingClientRect().top - sh.getBoundingClientRect().top - (o.cy - o.h / 2)) * 10) / 10);
        return out;
      };
      await new Promise((res) => setTimeout(res, 600));
      window.skyDrawTop = drawTop;
      return { off, frames: off.length };
    })()`);
    assert.ok(r.frames > 5, `the sky drew while the popup opened (${r.frames} frames)`);
    assert.ok(Math.max(...r.off) <= 2, `the card's shape is within 2 px of the card in every frame (${r.off.join(", ")})`);
  }));
