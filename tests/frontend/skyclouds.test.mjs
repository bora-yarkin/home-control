// SPDX-License-Identifier: GPL-3.0-or-later
// The cloud and fog strips of the sky (decision D-66) are repeated side by side across the header, the weather popup and the wall screen, and the wind moves them, so where one
// strip ends the next must carry on: a strip whose last column does not join its first shows a hard vertical edge that runs across the sky with the clouds.
// The canvas here is a small stand-in that keeps pixels and draws an image scaled with bilinear smoothing, clamped at the image's own edges, as a browser does.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (f) => readFileSync(new URL(f, APP), "utf8");

/* A canvas that keeps its pixels (premultiplied, as a browser keeps them) and draws images with bilinear smoothing; outside the image a pixel is its nearest edge pixel. */
function canvas() {
  let width = 0,
    height = 0,
    px = new Float64Array(0);
  const c = {
    get width() {
      return width;
    },
    set width(v) {
      width = v;
      px = new Float64Array(width * height * 4);
    },
    get height() {
      return height;
    },
    set height(v) {
      height = v;
      px = new Float64Array(width * height * 4);
    },
    alphaAt: (x, y) => Math.round(px[(y * width + x) * 4 + 3] * 255),
    sample(u, v) {
      const x0 = Math.floor(u),
        y0 = Math.floor(v),
        fx = u - x0,
        fy = v - y0,
        at = (x, y, k) => px[(Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4 + k];
      return [0, 1, 2, 3].map((k) => (at(x0, y0, k) * (1 - fx) + at(x0 + 1, y0, k) * fx) * (1 - fy) + (at(x0, y0 + 1, k) * (1 - fx) + at(x0 + 1, y0 + 1, k) * fx) * fy);
    },
    getContext: () => ({
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData(id, dx, dy) {
        for (let y = 0; y < id.height; y++)
          for (let x = 0; x < id.width; x++) {
            const s = (y * id.width + x) * 4,
              d = ((y + dy) * width + x + dx) * 4,
              a = id.data[s + 3] / 255;
            for (let k = 0; k < 3; k++) px[d + k] = (id.data[s + k] / 255) * a;
            px[d + 3] = a;
          }
      },
      drawImage(img, ...a) {
        const [sx, sy, sw, sh, dx, dy, dw, dh] =
          a.length === 8 ? a : a.length === 4 ? [0, 0, img.width, img.height, ...a] : [0, 0, img.width, img.height, a[0], a[1], img.width, img.height];
        for (let y = Math.max(0, Math.ceil(dy - 0.5)); y < Math.min(height, dy + dh - 0.5); y++)
          for (let x = Math.max(0, Math.ceil(dx - 0.5)); x < Math.min(width, dx + dw - 0.5); x++) {
            const s = img.sample(sx + ((x + 0.5 - dx) / dw) * sw - 0.5, sy + ((y + 0.5 - dy) / dh) * sh - 0.5),
              d = (y * width + x) * 4;
            for (let k = 0; k < 4; k++) px[d + k] = s[k] + px[d + k] * (1 - s[3]);
          }
      },
    }),
  };
  return c;
}

/* How much steeper the join of two copies of an image laid side by side is than the steepest step between two neighbouring columns inside the image on the same row, in alpha levels, at its worst row. */
function joinExcess(c) {
  let worst = 0,
    row = -1;
  for (let y = 0; y < c.height; y++) {
    let inside = 0;
    for (let x = 1; x < c.width; x++) inside = Math.max(inside, Math.abs(c.alphaAt(x, y) - c.alphaAt(x - 1, y)));
    const excess = Math.abs(c.alphaAt(0, y) - c.alphaAt(c.width - 1, y)) - inside;
    if (excess > worst) [worst, row] = [excess, y];
  }
  return { worst, row };
}

function engine() {
  const sandbox = { Math, Object, Infinity, window: {}, document: { createElement: canvas } };
  vm.createContext(sandbox);
  vm.runInContext(read("sky.js"), sandbox);
  vm.runInContext(read("skyclouds.js"), sandbox);
  return sandbox;
}

const base = { temp: 12, rain: 0, hail: 0, snow: 0, cloud: 0.45, drift: 0.6, wind: 3, gust: 4, fog: 0, storm: false, cond: "partlycloudy" };
const WEATHER = {
  "partly cloudy": base,
  cloudy: { ...base, cond: "cloudy", cloud: 0.95 },
  fog: { ...base, cond: "fog", cloud: 0.7, fog: 1 },
  windy: { ...base, cond: "windy", cloud: 0.3, wind: 12, gust: 16 },
};

test("every cloud and fog strip repeats exactly across its width: the column after its last is its first", () => {
  const sky = engine();
  for (const [weather, m] of Object.entries(WEATHER)) {
    sky.__m = m;
    const worst = vm.runInContext(
      `(function () {
        var p = skyScene(__m, 30), out = {};
        Object.keys(SKYCL).forEach(function (name) {
          var L = SKYCL[name], light = skyCloudLight(30, p.dark), diff = 0;
          for (var z = 0; z < 3; z++)
            for (var y = 0; y < L.th; y++) {
              var a = skyCloudPixel(L, 0, y, 5 + z * 7.3, p, light) || [0, 0, 0, 0],
                b = skyCloudPixel(L, L.tw, y, 5 + z * 7.3, p, light) || [0, 0, 0, 0];
              diff = Math.max(diff, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]) / 255, Math.abs(a[2] - b[2]) / 255, Math.abs(a[3] - b[3]) / 255);
            }
          out[name] = diff;
        });
        return out;
      })()`,
      sky,
    );
    for (const [name, diff] of Object.entries(worst)) assert.ok(diff < 1e-6, `${weather}, ${name}: the strip's next repeat starts ${diff.toFixed(3)} away from where it starts`);
  }
});

test("a strip as made (a few rows a frame) and as shown (scaled up to the sky) joins the next copy of itself without a visible step", () => {
  const sky = engine(),
    seen = new Set();
  for (const [weather, m] of Object.entries(WEATHER)) {
    sky.__m = m;
    /* the layers this weather has, each made as the sky makes it */
    for (const name of vm.runInContext("skyCloudWanted(skyScene(__m, 30))", sky)) {
      if (seen.has(name)) continue;
      seen.add(name);
      sky.__name = name;
      const strip = vm.runInContext(
        `(function () {
          var L = SKYCL[__name], p = skyScene(__m, 30), job = skyCloudJob(L, 11.4, "");
          while (!skyCloudWork(L, job, p, 30, 4000));
          return job.cv;
        })()`,
        sky,
      );
      const made = joinExcess(strip);
      assert.ok(made.worst <= 2, `${weather}, ${name}: at row ${made.row} the join of two copies of the strip is ${made.worst} alpha levels steeper than any step inside it`);
      /* shown on a wall screen: about six and a half times its size */
      sky.__strip = strip;
      const big = vm.runInContext("skyCloudBig({ cv: __strip }, __strip.width * 6.5, __strip.height * 6.5)", sky);
      const shown = joinExcess(big);
      assert.ok(shown.worst <= 2, `${weather}, ${name}: scaled up, at row ${shown.row} the join of two copies is ${shown.worst} alpha levels steeper than any step inside it`);
    }
  }
});
