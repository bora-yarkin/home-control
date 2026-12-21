// SPDX-License-Identifier: GPL-3.0-or-later
// Wall mode presence on a device (decision D-79): the front camera read at 4 small grey frames a second, faces from pico.js, the presence states
// reported, the calibration screen's countdown and recording, and the camera that is refused, missing or stops: then presence is "not available"
// and never says nobody, so the screen never goes black for a missing camera. Nothing from the camera leaves the module: no HA call, no request but the
// face finder's own files, nothing shown. With a pretend camera, canvas and pico; one test runs the vendored pico.js and its cascade.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const FRONT = new URL("../../custom_components/home_control/frontend/", import.meta.url);
const APP = new URL("app/", FRONT);
const plain = (value) => JSON.parse(JSON.stringify(value));
const flush = () => new Promise((resolve) => setImmediate(resolve));

const SETTINGS = { presence: true, off_after: 300, calib: null };
const W = 160;
const H = 120;

/* A pretend element: enough of the DOM for presence.js and its calibration layer. */
function element(tag, log) {
  const e = {
    tag,
    className: "",
    children: [],
    listeners: {},
    parent: null,
    _text: "",
    get textContent() {
      return this._text;
    },
    set textContent(v) {
      this._text = String(v);
      log.push([this.className, this._text]);
    },
    set innerHTML(v) {
      this._text = String(v);
    },
    appendChild(c) {
      c.parent = this;
      this.children.push(c);
      return c;
    },
    removeChild(c) {
      this.children = this.children.filter((x) => x !== c);
      c.parent = null;
    },
    remove() {
      if (this.parent) this.parent.removeChild(this);
    },
    addEventListener(n, fn) {
      this.listeners[n] = fn;
    },
    removeEventListener(n) {
      delete this.listeners[n];
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    find(cls) {
      if (this.className === cls) return this;
      for (const c of this.children) {
        const f = c.find && c.find(cls);
        if (f) return f;
      }
      return null;
    },
  };
  return e;
}

/* presence.js on a pretend device. camera: "ok", or the name of the error getUserMedia fails with, or "none" for no mediaDevices at all.
   The test sets page.grey (a number or a Uint8Array of 160×120) and page.faces ([[row, col, size, score]] in pixels) for the frames to come. */
function device({ camera = "ok", picoLoads = true, cascadeLoads = true, realPico = false, strict = true } = {}) {
  const clock = { t: 1_000_000 };
  const timers = new Map();
  let timerId = 0;
  const later = (fn, ms, repeat) => {
    timerId += 1;
    timers.set(timerId, { fn, at: clock.t + Math.max(0, ms || 0), every: repeat ? Math.max(1, ms || 0) : 0 });
    return timerId;
  };
  const cancel = (id) => timers.delete(id);
  /* runs the timers due up to `ms` from now, in order of their time */
  const advance = (ms) => {
    const end = clock.t + ms;
    for (;;) {
      let next = null;
      for (const [id, tm] of timers) if (tm.at <= end && (!next || tm.at < next[1].at)) next = [id, tm];
      if (!next) break;
      const [id, tm] = next;
      /* a page that was frozen does not run the missed intervals afterwards, only the next one */
      clock.t = Math.max(clock.t, tm.at);
      if (tm.every) tm.at = clock.t + tm.every;
      else timers.delete(id);
      tm.fn();
    }
    clock.t = end;
  };

  const log = [];
  const created = [];
  const body = element("body", log);
  const head = element("head", log);
  const tracks = [];
  const requests = [];
  const constraints = [];
  const page = { grey: 100, faces: [], frames: 0, picoCalls: [], unpacked: null };
  const docListeners = {};
  const rgbaCache = new Map();

  const fakePico = {
    unpack_cascade(bytes) {
      page.unpacked = bytes;
      return () => -1;
    },
    run_cascade(image, classify, params) {
      page.picoCalls.push({ nrows: image.nrows, ncols: image.ncols, ldim: image.ldim, size: image.pixels.length, params: plain(params) });
      return page.faces.map((f) => f.slice());
    },
    cluster_detections(dets) {
      return dets;
    },
  };

  const sandbox = {
    console,
    Date: class extends Date {
      static now() {
        return clock.t;
      }
    },
    setTimeout: (fn, ms) => later(fn, ms, false),
    setInterval: (fn, ms) => later(fn, ms, true),
    clearTimeout: cancel,
    clearInterval: cancel,
    _T: (key) => key,
    appFile: (name) => "https://ha.example/home_control_static/" + name + "?v=7",
    fetch: (url, init) => {
      requests.push([url, init]);
      if (!cascadeLoads) return Promise.resolve({ ok: false, status: 404 });
      const bytes = realPico ? readFileSync(new URL("vendor/facefinder", FRONT)) : Buffer.from([1, 2, 3, 4]);
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
      return Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(buf) });
    },
  };
  if (strict) {
    /* the module must not touch Home Assistant at all, nor any other way out of the page */
    const touched = [];
    const deny = new Proxy({}, { get: (o, k) => (touched.push(String(k)), undefined), has: (o, k) => (touched.push(String(k)), false) });
    sandbox.HA = deny;
    page.touched = touched;
  }
  const mkVideo = () => {
    const v = element("video", log);
    v.readyState = 4;
    v.play = () => Promise.resolve();
    v.pause = () => {};
    return v;
  };
  sandbox.document = {
    hidden: false,
    body,
    head,
    createElement: (tag) => {
      const e = tag === "video" ? mkVideo() : element(tag, log);
      created.push(e);
      if (tag === "canvas") {
        e.getContext = () => ({
          drawImage: (src, x, y, w, h) => {
            page.frames += 1;
            page.drawn = [src.tag, x, y, w, h];
          },
          getImageData: (x, y, w, h) => {
            /* the same plain grey is made once: hours of frames are simulated */
            const cached = typeof page.grey === "number" && rgbaCache.get(page.grey);
            if (cached) return { data: cached };
            const data = new Uint8ClampedArray(w * h * 4);
            if (typeof page.grey === "number") rgbaCache.set(page.grey, data);
            for (let i = 0; i < w * h; i++) {
              const g = typeof page.grey === "number" ? page.grey : page.grey[i];
              data[i * 4] = g;
              data[i * 4 + 1] = g;
              data[i * 4 + 2] = g;
              data[i * 4 + 3] = 255;
            }
            return { data };
          },
        });
      }
      return e;
    },
    addEventListener: (n, fn) => (docListeners[n] = fn),
    removeEventListener: (n) => delete docListeners[n],
  };
  /* a script added to the head is "loaded": the pretend pico appears, or the vendored file runs */
  head.appendChild = (s) => {
    head.children.push(s);
    queueMicrotask(() => {
      if (!picoLoads) return s.onerror && s.onerror();
      if (realPico) vm.runInContext(readFileSync(new URL("vendor/pico.js", FRONT), "utf8"), sandbox);
      else sandbox.pico = fakePico;
      s.onload && s.onload();
    });
    return s;
  };
  if (camera !== "none")
    sandbox.navigator = {
      mediaDevices: {
        getUserMedia: (c) => {
          constraints.push(plain(c));
          if (camera !== "ok") return Promise.reject(Object.assign(new Error(camera), { name: camera }));
          const track = { kind: "video", readyState: "live", muted: false, stopped: false, onended: null };
          track.stop = () => {
            track.stopped = true;
            track.readyState = "ended";
          };
          tracks.push(track);
          /* each call gives a stream of its own */
          return Promise.resolve({ getTracks: () => [track], getVideoTracks: () => [track] });
        },
      },
    };
  else sandbox.navigator = {};
  vm.createContext(sandbox);
  sandbox.window = sandbox;
  vm.runInContext(readFileSync(new URL("core.js", APP), "utf8").match(/function mk\(t, c, h\) \{[\s\S]*?\n\}/)[0], sandbox);
  vm.runInContext(readFileSync(new URL("presence.js", APP), "utf8"), sandbox);
  return { sandbox, clock, timers, advance, page, tracks, requests, constraints, created, body, head, log, docListeners };
}

const states = (d) => {
  const seen = [];
  return { seen, onChange: (s) => seen.push(s) };
};
const still = (d) => (d.page.faces = []);
const moving = (d) => (d.page.grey = d.page.grey === 100 ? 200 : 100);

test("the presence module calls no HA function", async () => {
  const d = device();
  const s = states();
  await d.sandbox.presenceStart(SETTINGS, s.onChange);
  d.page.faces = [[60, 80, 40, 100]];
  d.advance(2000);
  d.sandbox.presenceCalibrate(SETTINGS, () => {});
  d.advance(25000);
  d.sandbox.presenceStop();
  assert.deepEqual(d.page.touched, []);
  assert.doesNotMatch(readFileSync(new URL("presence.js", APP), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), /\bHA\b/);
});

test("no frame leaves the function: only numbers and states come out, and only the face finder's files are asked for", async () => {
  /* no XMLHttpRequest, WebSocket, localStorage, sessionStorage or indexedDB in this sandbox: using any would throw */
  const d = device();
  const s = states();
  await d.sandbox.presenceStart(SETTINGS, s.onChange);
  assert.deepEqual(d.constraints, [{ video: { facingMode: "user", width: 320, height: 240 }, audio: false }]);
  d.advance(250);
  d.page.faces = [[60, 80, 40, 100]];
  d.advance(1000);
  for (let i = 0; i < 8; i++) {
    moving(d);
    d.advance(250);
  }
  d.sandbox.presenceStop();
  assert.deepEqual(
    d.requests.map(([u, init]) => [u, init]),
    [["https://ha.example/home_control_static/vendor/facefinder?v=7", undefined]],
  );
  assert.deepEqual(d.head.children.map((x) => x.src), ["https://ha.example/home_control_static/vendor/pico.js?v=7"]);
  const P = d.sandbox.PRESENCE;
  assert.deepEqual(Object.keys(P).sort(), ["available", "luma", "reason", "state"]);
  assert.ok(s.seen.every((x) => typeof x === "string"));
  /* the video and the canvas are never put on the page */
  const shown = (e) => [e].concat(...e.children.map(shown));
  const onPage = shown(d.body).concat(shown(d.head));
  assert.ok(!onPage.some((e) => e.tag === "video" || e.tag === "canvas"));
  assert.ok(d.created.some((e) => e.tag === "video") && d.created.some((e) => e.tag === "canvas"));
});

test("frames are 160×120 grey at 4 a second: luma, movement and faces make the states", async () => {
  const d = device();
  const s = states();
  await d.sandbox.presenceStart(SETTINGS, s.onChange);
  const P = d.sandbox.PRESENCE;
  assert.equal(P.available, false, "not until a frame was read");
  d.advance(1000);
  assert.equal(d.page.frames, 4);
  assert.deepEqual(d.page.drawn, ["video", 0, 0, W, H]);
  assert.equal(P.available, true);
  assert.equal(P.reason, "");
  assert.equal(P.luma, 100);
  assert.equal(P.state, "room");
  assert.deepEqual(d.page.picoCalls[0], { nrows: H, ncols: W, ldim: W, size: W * H, params: d.page.picoCalls[0].params });
  /* a face 40 px wide is 0.25 of the frame: close, after two frames */
  d.page.faces = [[60, 80, 40, 100]];
  d.advance(250);
  assert.equal(P.state, "room");
  d.advance(250);
  assert.equal(P.state, "close");
  /* a weak detection is not a face */
  d.page.faces = [[60, 80, 40, 1]];
  d.advance(10000);
  assert.equal(P.state, "room");
  /* nothing for off_after: nobody */
  d.advance(300000);
  assert.equal(P.state, "nobody");
  moving(d);
  d.advance(250);
  assert.equal(P.state, "room");
  assert.deepEqual(s.seen, ["close", "room", "nobody", "room"]);
  d.sandbox.presenceStop();
});

test("permission refused, no camera, no camera support or face finder not loaded: not available, and never nobody", async () => {
  for (const [opts, reason] of [
    [{ camera: "NotAllowedError" }, "denied"],
    [{ camera: "NotFoundError" }, "no_camera"],
    [{ camera: "none" }, "unsupported"],
    [{ picoLoads: false }, "load"],
    [{ cascadeLoads: false }, "load"],
  ]) {
    const d = device(opts);
    const s = states();
    await d.sandbox.presenceStart(SETTINGS, s.onChange);
    await flush();
    const P = d.sandbox.PRESENCE;
    assert.equal(P.available, false, reason);
    assert.equal(P.reason, reason);
    assert.equal(P.luma, null);
    d.advance(2 * 3600 * 1000);
    assert.notEqual(P.state, "nobody", reason);
    assert.ok(!s.seen.includes("nobody"), reason);
    assert.ok(d.tracks.every((t) => t.stopped), reason + ": a camera that was opened is closed again");
    assert.equal(d.timers.size, 0, reason);
    assert.equal(typeof d.sandbox.presenceReasonText(reason), "string");
    assert.notEqual(d.sandbox.presenceReasonText(reason), "");
  }
});

test("the camera ending mid-way: not available, the state stays what it was, never black", async () => {
  const d = device();
  const s = states();
  await d.sandbox.presenceStart(SETTINGS, s.onChange);
  d.page.faces = [[60, 80, 40, 100]];
  d.advance(1000);
  const P = d.sandbox.PRESENCE;
  assert.equal(P.state, "close");
  d.tracks[0].onended();
  assert.equal(P.available, false);
  assert.equal(P.reason, "ended");
  assert.equal(P.state, "close");
  const frames = d.page.frames;
  d.advance(2 * 3600 * 1000);
  assert.equal(P.state, "close");
  assert.equal(d.page.frames, frames, "no frame is read any more");
  assert.equal(d.timers.size, 0);

  /* ended while it said nobody: back to the room, the screen comes on */
  const n = device();
  const ns = states();
  await n.sandbox.presenceStart(SETTINGS, ns.onChange);
  n.advance(301000);
  assert.equal(n.sandbox.PRESENCE.state, "nobody");
  n.tracks[0].onended();
  assert.equal(n.sandbox.PRESENCE.state, "room");
  assert.deepEqual(ns.seen, ["nobody", "room"]);
});

test("a page in the background or a muted camera is not available for a while, and coming back does not count the time away", async () => {
  const d = device();
  const s = states();
  await d.sandbox.presenceStart(SETTINGS, s.onChange);
  d.advance(1000);
  const P = d.sandbox.PRESENCE;
  assert.equal(P.state, "room");
  d.sandbox.document.hidden = true;
  d.advance(250);
  assert.equal(P.available, false);
  assert.equal(P.reason, "paused");
  d.advance(3600 * 1000);
  assert.equal(P.state, "room");
  d.sandbox.document.hidden = false;
  d.advance(250);
  assert.equal(P.available, true);
  assert.equal(P.state, "room", "an hour away is not an hour of nobody");
  d.advance(299000);
  assert.equal(P.state, "room");
  d.advance(1500);
  assert.equal(P.state, "nobody");
  moving(d);
  d.advance(250);
  d.tracks[0].muted = true;
  d.advance(250);
  assert.equal(P.available, false);
  d.tracks[0].muted = false;
  d.advance(250);
  assert.equal(P.available, true);
  /* no picture yet is not a pause: nothing to say, and still never nobody */
  const video = d.created.find((e) => e.tag === "video");
  video.readyState = 1;
  d.advance(3600 * 1000);
  assert.equal(P.available, false);
  assert.equal(P.reason, "");
  assert.notEqual(P.state, "nobody");
  video.readyState = 4;
  d.advance(250);
  assert.equal(P.available, true);

  /* the whole page frozen (an app sent to the background stops its timers): the gap is not counted either */
  const f = device();
  const fs = states();
  await f.sandbox.presenceStart(SETTINGS, fs.onChange);
  f.advance(1000);
  f.clock.t += 3600 * 1000;
  f.advance(250);
  assert.equal(f.sandbox.PRESENCE.state, "room");
  f.advance(299000);
  assert.equal(f.sandbox.PRESENCE.state, "room");
  assert.deepEqual(fs.seen, []);
});

test("stop ends every track and timer; starting twice opens one camera", async () => {
  const d = device();
  const first = states();
  const second = states();
  const a = d.sandbox.presenceStart(SETTINGS, first.onChange);
  const b = d.sandbox.presenceStart({ ...SETTINGS, off_after: 600 }, second.onChange);
  await a;
  await b;
  assert.equal(d.constraints.length, 1);
  d.advance(301000);
  assert.equal(d.sandbox.PRESENCE.state, "room", "the later settings are used: 600 s");
  d.advance(300000);
  assert.deepEqual(first.seen, []);
  assert.deepEqual(second.seen, ["nobody"], "the later callback is used");
  d.sandbox.presenceStop();
  assert.ok(d.tracks.every((t) => t.stopped));
  assert.equal(d.timers.size, 0);
  const P = d.sandbox.PRESENCE;
  assert.equal(P.available, false);
  assert.equal(P.luma, null);
  assert.equal(P.state, "room");
  const video = d.created.find((e) => e.tag === "video");
  assert.equal(video.srcObject, null);

  /* stopped while the camera is still being opened: it is closed as soon as it arrives */
  const e = device();
  const p = e.sandbox.presenceStart(SETTINGS, () => {});
  e.sandbox.presenceStop();
  await p;
  await flush();
  assert.equal(e.tracks.length, 1);
  assert.ok(e.tracks[0].stopped);
  assert.equal(e.timers.size, 0);
  assert.equal(e.sandbox.PRESENCE.available, false);

  /* and it can be started again */
  await e.sandbox.presenceStart(SETTINGS, () => {});
  e.advance(500);
  assert.equal(e.sandbox.PRESENCE.available, true);
  assert.equal(e.tracks.length, 2);
  e.sandbox.presenceStop();
});

test("calibration shows 10 then 10 seconds and returns the computed calibration", async () => {
  const d = device();
  await d.sandbox.presenceStart(SETTINGS, () => {});
  d.advance(500);
  let result = "not yet";
  const previous = { min: 0.2, x0: 0.1, x1: 0.2, y0: 0.5, y1: 0.55, at: "2026-12-20T10:00:00.000Z" };
  d.sandbox.presenceCalibrate({ ...SETTINGS, calib: previous }, (c) => (result = c));
  const layer = d.body.find("wallcal");
  assert.ok(layer, "a full-screen layer on the page");
  const number = () => layer.find("wallcal-n").textContent;
  const words = () => layer.find("wallcal-t").textContent;
  assert.equal(number(), "10");
  assert.equal(words(), "wallcal_start");
  /* faces during the countdown are not recorded */
  d.page.faces = [[10, 10, 100, 100]];
  const counted = [];
  for (let i = 0; i < 10; i++) {
    counted.push(number());
    d.advance(1000);
  }
  assert.deepEqual(counted, ["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"]);
  assert.equal(number(), "10");
  assert.equal(words(), "wallcal_walk");
  /* the first 2 s: a small face in the middle; then bigger ones further right */
  d.page.faces = [[60, 80, 10, 100]];
  const recorded = [];
  for (let i = 0; i < 10; i++) {
    recorded.push(number());
    if (i === 2) d.page.faces = [[60, 120, 30, 100], [60, 40, 12, 100]];
    d.advance(1000);
  }
  assert.deepEqual(recorded, ["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"]);
  assert.equal(words(), "wallcal_done");
  assert.equal(result, "not yet", "the result shows before the layer closes");
  d.advance(3000);
  assert.equal(d.body.find("wallcal"), null, "the layer is gone");
  const c = plain(result);
  /* the biggest face of each frame: 10 px (0.0625) at x 0.5 for the first 2 s, then 30 px at x 0.75 */
  assert.equal(c.min, 0.0625);
  assert.deepEqual([c.x0, c.x1, c.y0, c.y1], [0.1, 0.75, 0.5, 0.55]);
  assert.ok(typeof c.at === "string" && c.at !== previous.at);
  assert.ok(!d.created.filter((e) => e.tag === "video" || e.tag === "canvas").some((e) => e.parent), "no picture on the layer");
  assert.ok(d.tracks.every((t) => !t.stopped), "presence that was on stays on");
  d.sandbox.presenceStop();
});

test("a calibration that saw no face returns null; one without presence on opens the camera only for itself; a tap cancels", async () => {
  const d = device();
  let result = "not yet";
  d.sandbox.presenceCalibrate(SETTINGS, (c) => (result = c));
  await flush();
  await flush();
  assert.equal(d.tracks.length, 1, "the camera is opened for the calibration");
  d.advance(20000);
  assert.equal(d.body.find("wallcal").find("wallcal-t").textContent, "wallcal_no_face");
  d.advance(3000);
  assert.equal(result, null);
  assert.ok(d.tracks[0].stopped, "and closed after it");
  assert.equal(d.timers.size, 0);

  /* wall mode's presence started during the calibration keeps the camera afterwards */
  const w = device();
  const ws = states();
  w.sandbox.presenceCalibrate(SETTINGS, () => {});
  await flush();
  w.sandbox.presenceStart(SETTINGS, ws.onChange);
  w.advance(23000);
  assert.equal(w.body.find("wallcal"), null);
  assert.ok(!w.tracks[0].stopped);
  assert.equal(w.sandbox.PRESENCE.available, true);
  w.sandbox.presenceStop();

  /* a tap during the countdown cancels: null, the layer is gone, the camera closed */
  const t = device();
  let tapped = "not yet";
  t.sandbox.presenceCalibrate(SETTINGS, (c) => (tapped = c));
  await flush();
  await flush();
  t.advance(3000);
  const layer = t.body.find("wallcal");
  layer.listeners.click({ stopPropagation() {}, preventDefault() {} });
  assert.equal(tapped, null);
  assert.equal(t.body.find("wallcal"), null);
  assert.ok(t.tracks[0].stopped);
  assert.equal(t.timers.size, 0);

  /* no camera: it says so at once instead of counting down for nothing */
  const n = device({ camera: "NotAllowedError" });
  let refused = "not yet";
  n.sandbox.presenceCalibrate(SETTINGS, (c) => (refused = c));
  await flush();
  await flush();
  n.advance(1000);
  assert.equal(n.body.find("wallcal").find("wallcal-t").textContent, "presence_cam_denied");
  n.advance(3000);
  assert.equal(refused, null);
  assert.equal(n.timers.size, 0);
});

test("the vendored pico.js and facefinder load and find nothing in a blank frame", async () => {
  const d = device({ realPico: true });
  await d.sandbox.presenceStart(SETTINGS, () => {});
  d.page.grey = 128;
  d.advance(1000);
  assert.equal(typeof d.sandbox.pico.run_cascade, "function");
  assert.equal(d.sandbox.PRESENCE.available, true);
  assert.equal(d.sandbox.PRESENCE.state, "room");
  d.sandbox.presenceStop();

  /* the cascade is given as unsigned bytes; pico.js makes its tests signed itself, so the answers are the same as from signed bytes */
  const sandbox = vm.createContext({ console });
  vm.runInContext(readFileSync(new URL("vendor/pico.js", FRONT), "utf8"), sandbox);
  const file = readFileSync(new URL("vendor/facefinder", FRONT));
  const signed = sandbox.pico.unpack_cascade(new Int8Array(file.buffer, file.byteOffset, file.length));
  const unsigned = sandbox.pico.unpack_cascade(new Uint8Array(file.buffer, file.byteOffset, file.length));
  const pixels = new Uint8Array(W * H);
  let seed = 7;
  for (let i = 0; i < pixels.length; i++) pixels[i] = (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 255;
  for (const [r, c, s] of [[60, 80, 40], [30, 30, 20], [70, 100, 60], [50, 50, 12]])
    assert.equal(unsigned(r, c, s, pixels, W), signed(r, c, s, pixels, W));
});

test("a camera that ended or failed can be started again; one that was refused or is missing is not asked again", async () => {
  /* ended: the track's own end, or found ended by a frame */
  for (const end of ["onended", "frame"]) {
    const d = device();
    const s = states();
    await d.sandbox.presenceStart(SETTINGS, s.onChange);
    d.advance(500);
    if (end === "onended") d.tracks[0].onended();
    else d.tracks[0].readyState = "ended";
    d.advance(250);
    const P = d.sandbox.PRESENCE;
    assert.equal(P.available, false, end);
    assert.equal(P.reason, "ended", end);
    await d.sandbox.presenceStart(SETTINGS, s.onChange);
    await flush();
    d.advance(500);
    assert.equal(d.constraints.length, 2, end + ": the camera is opened again");
    assert.equal(P.available, true, end);
    assert.ok(d.tracks[0].stopped, end + ": the old one is closed");
    assert.equal(d.timers.size, 1, end + ": one frame timer");
    d.sandbox.presenceStop();
  }
  /* the face finder failed to load: tried again, and loaded this time */
  const l = device({ picoLoads: false });
  await l.sandbox.presenceStart(SETTINGS, () => {});
  await flush();
  assert.equal(l.sandbox.PRESENCE.reason, "load");
  await l.sandbox.presenceStart(SETTINGS, () => {});
  await flush();
  assert.equal(l.constraints.length, 2);
  /* refused or missing: a start only takes the new settings */
  for (const camera of ["NotAllowedError", "NotFoundError"]) {
    const d = device({ camera });
    await d.sandbox.presenceStart(SETTINGS, () => {});
    await flush();
    await d.sandbox.presenceStart(SETTINGS, () => {});
    await flush();
    assert.equal(d.constraints.length, 1, camera);
  }
  /* running, or paused in the background: one camera */
  const r = device();
  await r.sandbox.presenceStart(SETTINGS, () => {});
  r.advance(500);
  r.sandbox.document.hidden = true;
  r.advance(250);
  assert.equal(r.sandbox.PRESENCE.reason, "paused");
  await r.sandbox.presenceStart(SETTINGS, () => {});
  await flush();
  assert.equal(r.constraints.length, 1, "a paused camera is still open: not opened twice");
});
