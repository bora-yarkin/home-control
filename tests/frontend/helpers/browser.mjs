// SPDX-License-Identifier: GPL-3.0-or-later
// Chrome driven over its DevTools protocol with Node's own http and WebSocket (no dependency), for the tests that need a real browser: the harness served from the repository, a page opened at a width,
// and `evaluate` to run code in it. It is not a test itself. Set CHROME_PATH when Chrome is not found; the tests that use it are skipped on a developer's machine without a browser and fail where CI is set.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function findChrome() {
  const named = process.env.CHROME_PATH ? [process.env.CHROME_PATH] : [];
  const fixed = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const c of [...named, ...fixed]) if (existsSync(c)) return c;
  for (const n of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const r = spawnSync("which", [n], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

/* The repository, as files, on a port of its own. */
export function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
    if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

export async function launch(chrome) {
  const dir = mkdtempSync(path.join(tmpdir(), "hc-audit-"));
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "about:blank"];
  if (process.env.CI) args.unshift("--no-sandbox");
  /* its own process group, so that Chrome and its helper processes are all stopped at the end */
  const proc = spawn(chrome, args, { stdio: "ignore", detached: true });
  let port = null;
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100);
    const f = path.join(dir, "DevToolsActivePort");
    if (existsSync(f)) port = Number(readFileSync(f, "utf8").split("\n")[0]);
  }
  assert.ok(port, "Chrome did not start");
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = list.find((t) => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      waiting.set(n, (msg) => (msg.error ? reject(new Error(method + ": " + msg.error.message)) : resolve(msg.result)));
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error("page: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  const close = () => {
    ws.close();
    try {
      process.kill(-proc.pid, "SIGKILL");
    } catch {
      proc.kill("SIGKILL");
    }
    rmSync(dir, { recursive: true, force: true });
  };
  return { send, evaluate, close };
}

/* The harness, opened at a width, with the Showcase page built and its start finished. `?home=0` leaves out a snapshot of the developer's own home (tests/frontend/harness/local/), which CI
   never has, so a test sees the same invented home everywhere. The harness ends its start by going to the Showcase page: a test that goes to another page earlier is sent back there. */
export async function open(browser, base, width, height) {
  await browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await browser.send("Page.navigate", { url: `${base}/tests/frontend/harness/index.html?home=0` });
  for (let i = 0; i < 300; i++) {
    await sleep(200);
    const ready = await browser.evaluate("!!(window.BOOTED && window.UI && UI.rooms.some((r) => r.id === 'showcase') && window.auditSurfaces && window.go && window.VIEW === 'showcase')").catch(() => false);
    if (ready) return;
  }
  assert.fail("the harness did not start");
}

/* A screenshot of a part of the page (CSS px), read back pixel by pixel: `px(x, y)` is the darkest of red, green and blue at a pixel of the picture, which is `dpr` times the size of the part. A PNG of 8-bit RGB or RGBA, as Chrome makes, decoded with Node's zlib. */
export async function screenshot(browser, clip) {
  const shot = await browser.send("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } });
  const buf = Buffer.from(shot.data, "base64"),
    idat = [];
  let at = 8,
    w = 0,
    h = 0,
    bpp = 4;
  while (at < buf.length) {
    const len = buf.readUInt32BE(at),
      type = buf.toString("ascii", at + 4, at + 8),
      body = buf.subarray(at + 8, at + 8 + len);
    if (type === "IHDR") {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      assert.equal(body[8], 8, "an 8-bit picture");
      bpp = body[9] === 6 ? 4 : 3;
    }
    if (type === "IDAT") idat.push(body);
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)),
    stride = w * bpp,
    out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0,
        b = y ? out[(y - 1) * stride + x] : 0,
        c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0,
        p = a + b - c;
      const pred = filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : filter === 4 ? (Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c) : 0;
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + pred) & 255;
    }
  }
  return { w, h, dpr: w / clip.width, px: (x, y) => Math.min(out[(y * w + x) * bpp], out[(y * w + x) * bpp + 1], out[(y * w + x) * bpp + 2]) };
}
