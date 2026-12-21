/* Clouds and fog of the sky (decision D-66). Each kind of cloud is a strip of texture made once from noise and lit from above, then moved across with the wind and stretched by it; a new strip is made a little at a time (a few rows a frame) when the weather or the light changes, or now and then so the clouds change shape, and it fades in over the old one.
   Fair-weather heaps sit in rows with flat bases and lit tops; an overcast sky is an even sheet; high wisps are thin and drawn out. Fog has no shape: it is a veil, thick and low, that fades everything behind it, with slow banks drifting through it and the sun a pale disc without rays. */

/* The strips: their size in texture pixels, the band of the sky they fill (fractions of its height, the top may start above it), how many noise cells repeat across (bigger is finer), and how fast they move compared with the wind. */
var SKYCL = {
  cirrus: { kind: "cirrus", tw: 512, th: 52, y0: -0.02, y1: 0.4, per: 7, speed: 1.8 },
  far: { kind: "cumulus", tw: 360, th: 84, y0: 0.0, y1: 0.58, per: 9, speed: 0.55 },
  near: { kind: "cumulus", tw: 384, th: 112, y0: 0.06, y1: 0.98, per: 5, speed: 1 },
  sheet: { kind: "stratus", tw: 256, th: 72, y0: -0.05, y1: 1.05, per: 4, speed: 0.6 },
  fog: { kind: "fog", tw: 288, th: 64, y0: 0.3, y1: 1.12, per: 3, speed: 0.22 },
};

var SKYCS = {};

/* The light a cloud has at this height of the sun: its lit side, its shaded side; an overcast or rain-dark base pulls both toward a dull grey. */
function skyCloudLight(elev, dark) {
  var day = skySmooth(-6, 12, elev),
    gold = (1 - skySmooth(3, 20, elev)) * skySmooth(-6, 2, elev),
    lit = skyMix([66, 74, 98], [255, 255, 255], day),
    shade = skyMix([30, 34, 48], [160, 170, 186], day);
  lit = skyMix(lit, [255, 196, 150], gold * 0.75);
  shade = skyMix(shade, [140, 110, 126], gold * 0.6);
  var dull = skyMix([30, 33, 42], [92, 98, 110], day);
  return { lit: skyMix(lit, skyMix(dull, lit, 0.55), dark), shade: skyMix(shade, dull, dark), day: day };
}

/* What a strip looks like now; a change of this makes a new strip. */
function skyCloudSig(L, p, elev) {
  var q = function (v, s) {
    return Math.round(v / s);
  };
  return [L.kind, q(p.cloud, 0.05), q(p.dark, 0.06), q(elev, 3), q(p.fog, 0.1)].join(",");
}

/* How many noise cells a strip has across for noise `k` times as fine as its own (coarser below 1): a whole number, so that noise too repeats exactly once across the strip and the strip's last column joins its first where it is repeated across the sky; scaling the strip's own `u` instead leaves a hard vertical edge at every join, which the wind moves across the sky. */
function skyCloudCells(L, k) {
  return Math.max(1, Math.round(L.per * k));
}

/* One pixel of a strip: [alpha 0 to 1, r, g, b]. Every noise across the strip repeats once across it (skyCloudCells). */
function skyCloudPixel(L, x, y, z, p, light) {
  var u = (x / L.tw) * L.per,
    n,
    v = (y / L.tw) * L.per,
    fy = y / L.th,
    den,
    a,
    col;
  if (L.kind === "cumulus") {
    /* a row of heaps: a flat base that wanders a little, billowing tops that fade out higher up */
    n = skyCloudCells(L, 0.7);
    var base = 0.8 + (skyPNoise((x / L.tw) * n, 3.1, z, n) - 0.5) * 0.12,
      env = skySmooth(0.05, 0.45, fy) * (1 - skySmooth(base - 0.04, base + 0.02, fy)),
      cover = skyClamp(p.cloud, 0, 1),
      th = 0.64 - cover * 0.4;
    den = skyFbm(u, v * 1.5, z, L.per, 5) * env;
    a = skySmooth(th, th + 0.16, den);
    if (a <= 0.003) return null;
    /* lit from above: more cloud just above a point shades it; the lower part of a heap is darker */
    var up1 = skyFbm(u, (v - 0.09) * 1.5, z, L.per, 3) * env,
      up2 = skyFbm(u + 0.06, (v - 0.22) * 1.5, z, L.per, 3) * env,
      sh = skyClamp((up1 - th) * 2.2 + (up2 - th) * 1.4, 0, 1) * 0.75 + skySmooth(base - 0.35, base, fy) * 0.35;
    col = skyMix(light.lit, light.shade, skyClamp(sh, 0, 1));
    return [a * (0.82 + 0.15 * cover), col[0], col[1], col[2]];
  }
  if (L.kind === "stratus") {
    /* an even grey sheet, mottled, darker underneath */
    n = skyCloudCells(L, 0.8);
    den = 0.5 + 0.5 * skyFbm((x / L.tw) * n, v * 2.6, z, n, 4);
    a = skySmooth(0.25, 0.62, den);
    col = skyMix(skyMix(light.lit, light.shade, 0.45), light.shade, skyClamp(0.25 + fy * 0.6 + (den - 0.6) * 0.8, 0, 1));
    return [a, col[0], col[1], col[2]];
  }
  if (L.kind === "cirrus") {
    /* thin streaks: the ridges of a noise drawn out across */
    n = skyCloudCells(L, 0.6);
    var r = 1 - Math.abs(2 * skyFbm((x / L.tw) * n, v * 7, z, n, 4) - 1);
    den = Math.pow(r, 5) * skySmooth(0, 0.3, fy) * (1 - skySmooth(0.7, 1, fy));
    if (den <= 0.01) return null;
    col = skyMix(light.lit, [255, 255, 255], 0.3 * light.day);
    return [den * 0.75, col[0], col[1], col[2]];
  }
  /* fog banks: soft, long and low */
  n = skyCloudCells(L, 0.7);
  den = skyFbm((x / L.tw) * n, v * 3.2, z, n, 3);
  a = skySmooth(0.32, 0.72, den) * skySmooth(0, 0.35, fy);
  if (a <= 0.003) return null;
  col = skyMix(light.lit, light.shade, 0.25);
  return [a, col[0], col[1], col[2]];
}

/* The clouds another sky has made, for a new sky of the same weather (the weather popup's, over the header's): its newest strips, shown at once where the other sky has them, so the new sky is whole from its first frame instead of making each strip a few rows a frame and fading it in (decision D-73). The strips are only read; each sky keeps its own state and makes its own next strips. */
function skyCloudsCopy(from) {
  var out = {};
  Object.keys(from || {}).forEach(function (name) {
    var S = from[name],
      strip = S && (S.done || S.cur);
    if (strip) out[name] = { cur: strip, next: null, done: null, fade: 1, ox: S.ox, z: S.z, at: 0 };
  });
  return out;
}

/* Makes up to `budget` pixels of a strip that is being made; true when it is done. */
function skyCloudWork(L, job, p, elev, budget) {
  var d = job.id.data,
    light = skyCloudLight(elev, L.kind === "fog" ? 0 : p.dark);
  while (budget > 0 && job.row < L.th) {
    for (var x = 0; x < L.tw; x++) {
      var px = skyCloudPixel(L, x, job.row, job.z, p, light),
        o = (job.row * L.tw + x) * 4;
      if (!px) {
        d[o + 3] = 0;
        continue;
      }
      d[o] = px[1];
      d[o + 1] = px[2];
      d[o + 2] = px[3];
      d[o + 3] = skyClamp(px[0], 0, 1) * 255;
    }
    job.row++;
    budget -= L.tw;
  }
  if (job.row < L.th) return false;
  job.cv.getContext("2d").putImageData(job.id, 0, 0);
  return true;
}

function skyCloudJob(L, z, sig) {
  var cv = document.createElement("canvas");
  cv.width = L.tw;
  cv.height = L.th;
  return { cv: cv, id: cv.getContext("2d").createImageData(L.tw, L.th), row: 0, z: z, sig: sig };
}

/* The strips of a layer: the one shown, the one being made, and how far the new one has faded in. A new strip is made when the weather or the light changes, or now and then so the clouds change shape, never while one is still fading in (it snapped the one before to full). The first strips of a sky are made three times as fast and shown at full strength as soon as they are made; the sky brings them in together (skyCloudsIn, decision D-75). A layer that appears later fades in from nothing. With reduced motion a strip is made at once. */
function skyCloudLayer(name, p, elev, budget) {
  var L = SKYCL[name],
    S = SKYCS[name] || (SKYCS[name] = { cur: null, next: null, fade: 0, ox: Math.random() * L.tw, z: Math.random() * 40, at: 0 }),
    sig = skyCloudSig(L, p, elev),
    first = !S.cur && !S.done && !(SKYS.cloudsIn >= 1);
  if (!S.next && !S.done && (!S.cur || S.cur.sig !== sig || SKYS.t - S.at > 28)) {
    if (S.cur && S.cur.sig === sig) S.z += 0.35;
    S.next = skyCloudJob(L, S.z, sig);
    S.at = SKYS.t;
  }
  if (S.next && skyCloudWork(L, S.next, p, elev, SKYS.still ? Infinity : first ? budget * 3 : budget * SKYS.q)) {
    if (first) S.cur = S.next;
    else {
      S.done = S.next;
      S.fade = SKYS.still ? 1 : 0;
    }
    S.next = null;
  }
  return S;
}

/* The layers the weather has: high wisps, two rows of heaps, the overcast sheet, fog banks. */
function skyCloudWanted(p) {
  var a = skyCloudAmounts(p),
    out = [];
  if (p.wisps > 0.01) out.push("cirrus");
  if (a.heaps > 0.01) out.push("far", "near");
  if (a.sheet > 0.01) out.push("sheet");
  if (p.fog > 0.01) out.push("fog");
  return out;
}

/* How much heaps and overcast sheet the sky has (fog hides the clouds above it). */
function skyCloudAmounts(p) {
  return { heaps: skySmooth(0.02, 0.12, p.cloud) * (1 - 0.92 * p.fog), sheet: skySmooth(0.62, 0.92, p.cloud) * (1 - 0.92 * p.fog) };
}

/* How far a sky's clouds have come in (0 to 1): nothing until every layer the weather has is made, then all of them together over half a second, so a page that opens shows its clouds at once instead of one layer after another (decision D-75). Once in, they stay in. */
function skyCloudsIn(want, ds) {
  if (!(SKYS.cloudsIn >= 1)) {
    var ready = want.every(function (n) {
      return SKYCS[n] && (SKYCS[n].cur || SKYCS[n].done);
    });
    SKYS.cloudsIn = ready ? (SKYS.still ? 1 : Math.min(1, (SKYS.cloudsIn || 0) + ds / 0.5)) : 0;
  }
  return SKYS.cloudsIn;
}

/* Draws one layer at its alpha, moved by the wind (`ox` in strip pixels) and stretched by it, repeated across the width. */
function skyCloudPaint(g, name, alpha, w, h, ds, p, stretch) {
  var L = SKYCL[name],
    S = SKYCS[name];
  if (!S || (!S.cur && !S.done) || alpha <= 0.01) return;
  var band = (L.y1 - L.y0) * h,
    s = band / L.th,
    dw = L.tw * s * stretch;
  /* moved with the wind: toward the side it blows to, so the strip's offset runs the other way */
  S.ox = (((S.ox - (p.windPx * L.speed * p.dir * ds) / (s * stretch)) % L.tw) + L.tw) % L.tw;
  if (S.done) {
    S.fade = Math.min(1, S.fade + ds / 5);
    if (S.fade >= 1) {
      S.cur = S.done;
      S.done = null;
    }
  }
  var x0 = -((S.ox * s * stretch) % dw),
    y0 = Math.round(L.y0 * h);
  [
    [S.cur, S.done ? 1 - S.fade : 1],
    [S.done, S.fade],
  ].forEach(function (part) {
    if (!part[0] || part[1] <= 0.01) return;
    var big = skyCloudBig(part[0], dw, band);
    g.globalAlpha = alpha * part[1];
    for (var x = x0; x < w; x += big.width) g.drawImage(big, Math.round(x), y0);
  });
  g.globalAlpha = 1;
}

/* A strip at the size it is shown (in CSS pixels; soft enough not to need the screen's own), made once when the strip or its size changes, so a frame only moves it: scaling a small strip up every frame is what a slow tablet cannot afford.
   It is scaled with the end of the strip before it and its start after it (skyCloudWrap), placed so that the strip's own columns fill the canvas: the smoothing at either end blends into the next copy, as it does everywhere inside, instead of stopping at the edge, which would leave a crease at every join. */
function skyCloudBig(part, dw, band) {
  var W = Math.max(1, Math.round(dw)),
    H = Math.max(1, Math.round(band));
  if (!part.big || part.big.width !== W || part.big.height !== H) {
    var c = part.big || (part.big = document.createElement("canvas")),
      g = c.getContext("2d"),
      wrap = skyCloudWrap(part),
      k = W / part.cv.width;
    c.width = W;
    c.height = H;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(wrap, -SKYWRAP * k, 0, wrap.width * k, H);
  }
  return part.big;
}

/* Columns of the next copy a strip is scaled with on each side: enough for the widest smoothing a browser uses (bicubic reads two). */
var SKYWRAP = 2;

/* The strip with its last SKYWRAP columns before it and its first after it, made once per strip. */
function skyCloudWrap(part) {
  if (part.wrap) return part.wrap;
  var s = part.cv,
    tw = s.width,
    th = s.height,
    c = (part.wrap = document.createElement("canvas")),
    g = c.getContext("2d");
  c.width = tw + 2 * SKYWRAP;
  c.height = th;
  g.drawImage(s, SKYWRAP, 0);
  g.drawImage(s, tw - SKYWRAP, 0, SKYWRAP, th, 0, 0, SKYWRAP, th);
  g.drawImage(s, 0, 0, SKYWRAP, th, tw + SKYWRAP, 0, SKYWRAP, th);
  return c;
}

/* The clouds: high wisps, two rows of heaps, and the overcast sheet, each as much as the weather has; where the sun hides behind cloud the cloud glows. */
function skyCloudsDraw(g, sc, w, h, ds, sun) {
  var p = sc.p,
    a = skyCloudAmounts(p),
    heaps = a.heaps,
    sheet = a.sheet,
    budget = 9000,
    want = skyCloudWanted(p);
  /* the fog banks are made here too (drawn in skyFogDraw), so they come in with the clouds */
  want.forEach(function (n) {
    skyCloudLayer(n, p, sc.elev, n === "fog" ? 3000 : budget / 3);
  });
  var into = skyCloudsIn(want, ds),
    stretch = 1 + p.wind / 26;
  if (into <= 0) return;
  skyCloudPaint(g, "cirrus", p.wisps * 0.6 * into, w, h, ds, p, 1 + p.wind / 22);
  skyCloudPaint(g, "sheet", sheet * into, w, h, ds, p, stretch);
  skyCloudPaint(g, "far", heaps * 0.85 * into, w, h, ds, p, stretch);
  skyCloudPaint(g, "near", heaps * into, w, h, ds, p, stretch);
  /* the sun behind cloud: a brighter patch, no disc */
  var up = skySmooth(-4, 6, sc.elev),
    hidden = up * (1 - p.sunVis) * skySmooth(0.4, 0.8, p.cloud) * (1 - 0.6 * p.fog) * into;
  if (hidden > 0.02) {
    var gl = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.hs * 1.4),
      c = skyMix([255, 250, 235], [255, 214, 170], 1 - skySmooth(3, 25, sc.elev));
    gl.addColorStop(0, skyRgb(c, 0.42 * hidden * (1 - 0.7 * p.dark)));
    gl.addColorStop(0.35, skyRgb(c, 0.16 * hidden * (1 - 0.7 * p.dark)));
    gl.addColorStop(1, skyRgb(c, 0));
    g.globalCompositeOperation = "lighter";
    g.fillStyle = gl;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  }
}

/* Fog: a veil over everything behind it, thicker toward the ground, with banks drifting slowly through it, and the sun a pale disc. Mist is the same, thinner. */
function skyFogDraw(g, sc, w, h, ds, sun) {
  var p = sc.p,
    f = p.fog;
  if (f <= 0.01) return;
  var lum = 0.22 + 0.78 * skySmooth(-8, 22, sc.elev),
    c0 = [196 * lum, 202 * lum, 208 * lum],
    c1 = [214 * lum, 218 * lum, 222 * lum],
    breathe = 0.5 + 0.5 * Math.sin(SKYS.t * 0.13),
    veil = g.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, skyRgb(c0, (0.32 + 0.05 * breathe) * f));
  veil.addColorStop(0.55, skyRgb(c1, (0.55 + 0.05 * breathe) * f));
  veil.addColorStop(1, skyRgb(c1, 0.82 * f));
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);
  /* its banks are made with the clouds (skyCloudsDraw) and come in with them */
  var calm = Object.assign({}, p, { windPx: 6 + p.windPx * 0.5 });
  skyCloudPaint(g, "fog", 0.85 * f * (SKYS.cloudsIn || 0), w, h, ds, calm, 1.3);
  var up = skySmooth(-4, 6, sc.elev) * (1 - 0.7 * skySmooth(0.5, 0.95, p.cloud));
  if (up > 0.02) {
    var r0 = Math.max(9, sun.hs * 0.1),
      d = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, r0 * 3.2);
    d.addColorStop(0, "rgba(255,252,240," + 0.55 * up * f + ")");
    d.addColorStop(0.32, "rgba(255,250,236," + 0.4 * up * f + ")");
    d.addColorStop(0.36, "rgba(255,248,232," + 0.12 * up * f + ")");
    d.addColorStop(1, "rgba(255,248,232,0)");
    g.fillStyle = d;
    g.fillRect(sun.x - r0 * 3.2, sun.y - r0 * 3.2, r0 * 6.4, r0 * 6.4);
  }
}
