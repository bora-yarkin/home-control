// SPDX-License-Identifier: GPL-3.0-or-later
// There is one header size. The slim header and its settings are gone, and a saved page that still says slim keeps the regular header. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/", import.meta.url);
const read = (path) => readFileSync(new URL(path, APP), "utf8");

test("a saved header that says slim is cleaned to a header with a clock and no size", () => {
  const sandbox = { _T: (k) => k, cleanHdr: () => [] };
  vm.createContext(sandbox);
  const model = read("app/model.js");
  const from = model.indexOf("function cleanMeta(");
  vm.runInContext(model.slice(from, model.indexOf("\n}\n", from) + 3), sandbox);
  const meta = JSON.parse(JSON.stringify(sandbox.cleanMeta({ size: "slim", clockSlim: true, clock: true })));
  assert.equal(meta.size, undefined);
  assert.equal(meta.clockSlim, undefined);
  assert.equal(meta.clock, true);
});

test("nothing of the slim header is left in the code, the style sheet or the settings", () => {
  for (const file of ["app/header.js", "app/appearance.js", "app/manage.js", "app/model.js", "app/settings.js", "app/strings.js", "dashboard.css"])
    assert.doesNotMatch(read(file), /slim|clockSlim/i, file);
});

test("the compact header is a choice of each person's own screen, compact by itself on a phone and a short landscape screen (decision D-63)", () => {
  const app = read("app/appearance.js");
  const body = { classList: { on: false, toggle(c, v) { if (c === "hcomp") this.on = v; } } };
  const sandbox = { PREFS: { hdr: "auto" }, window: { innerWidth: 375, innerHeight: 812 }, document: { body } };
  vm.createContext(sandbox);
  vm.runInContext(app.slice(app.indexOf("function hdrCompact("), app.indexOf("function initTheme(")), sandbox);
  const at = (w, h, hdr) => {
    Object.assign(sandbox.window, { innerWidth: w, innerHeight: h });
    sandbox.PREFS.hdr = hdr;
    sandbox.hdrSize();
    return body.classList.on;
  };
  assert.equal(at(375, 812, "auto"), true, "phone");
  assert.equal(at(1024, 768, "auto"), true, "landscape wall tablet");
  assert.equal(at(1440, 900, "auto"), false, "computer");
  assert.equal(at(375, 812, "full"), false, "full keeps the full header on a phone");
  assert.equal(at(1440, 900, "compact"), true);
  assert.doesNotMatch(read("app/model.js"), /PREFS\.hdr/, "it is not saved in the dashboard's layout, only in the person's appearance");
});

test("a page has the weather sky on, and there is no setting that turns the status row on or off", () => {
  const sandbox = { _T: (k) => k, cleanHdr: () => [] };
  vm.createContext(sandbox);
  const model = read("app/model.js");
  const from = model.indexOf("function cleanMeta(");
  vm.runInContext(model.slice(from, model.indexOf("\n}\n", from) + 3), sandbox);
  const clean = (m) => JSON.parse(JSON.stringify(sandbox.cleanMeta(m)));
  assert.equal(clean({}).sky, true);
  assert.equal(clean({ sky: false }).sky, false);
  assert.equal("hdrStatus" in clean({ hdrStatus: true }), false, "the setting is gone: the row is there when the page has tiles for it");
});

test("the status row of the header is the page's own list of tiles, shown whenever it has some, and nothing hides a section for it", () => {
  const header = read("app/header.js");
  assert.match(header, /g = statGrid\(key\)/);
  assert.match(header, /on = tiles\.length > 0/);
  assert.doesNotMatch(header, /hdrStatusOn|hdrStatus\b/);
  assert.doesNotMatch(read("app/sections.js"), /hdrStatusOn/, "a page's sections are never left out for the header");
  assert.match(header, /function hdrStatusBlock\(/, "its tiles are chosen in the header's settings, for the page picked there");
});

test("the header's height slides whenever it changes (a status row, a room name on two lines), starting with the page change, inside a header whose own row never changes layout", () => {
  const header = read("app/header.js");
  assert.match(header, /function hdrBegin\(hd\)/);
  assert.match(header, /function hdrGlide\(hd, from\)/);
  assert.match(header, /prefers-reduced-motion: reduce/);
  assert.match(header, /hd\.animate\(\[\{ height: from/);
  assert.match(header, /function hdrStatusSync\(force, key, from\)/);
  const pages = read("app/pages.js");
  assert.match(pages, /PG\.tt\.textContent = TITLES\[key\] \|\| TITLES\.home;\n  hdrStatusSync\(false, key, hFrom\);\n  hdrGlide\(hdOpen, hFrom\);/, "measured with the coming page's title and status row, when the page change begins");
  assert.match(pages, /hdrStatusSync\(true, undefined, hf\);\n  hdrGlide\(null, hf\)/, "and on any other redraw");
  const css = read("dashboard.css");
  assert.doesNotMatch(css, /\.hdr:has\(>\.hstat\)\{flex-wrap/, "adding the row must not re-wrap the title and buttons");
  assert.match(css, /\.hdrow\{display:flex/);
  assert.match(read("dashboard-panel.js"), /<div class="hdr pane"><div class="hdrow">/);
});

test("a status row that goes is removed before the header is drawn without the slide, and fades with it", () => {
  const header = read("app/header.js");
  assert.match(header, /fill: "forwards"/, "the end state is held until the row is gone, so it is never shown again for a frame");
  assert.match(header, /drop\(\);\n    a\.cancel\(\);/, "the row is removed first, then the slide let go");
  assert.match(header, /row\.animate\(\[\{ opacity: closing \? 1 : 0 \}, \{ opacity: closing \? 0 : 1 \}\], opt\)/);
  assert.match(header, /if \(hd\._hdone\) hd\._hdone\(\);/, "a new page change ends the running slide at once");
});
