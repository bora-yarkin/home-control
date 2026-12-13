/* What lands on the controls (decision D-66), drawn on the canvas in front of them at every frame.
   Rain that lands sprays a little and runs down the control as a bead that leaves a wet track; at the control's lowest edge it gathers into a hanging drop that swells, stretches its neck and lets go as a round falling drop with a small one behind it.
   Snow piles up on a control's top, deeper where it is flat and thin where it curves away; it melts above 0 °C at a pace set by the temperature, the sun and the rain, so it can build and melt at once when it snows above freezing, and melting snow drips. Hail bounces off. */

var SKYSF = { caps: [], runners: [], bursts: [], specks: [], hail: [], shapes: null };

/* ---- the shapes (rounded rectangles: a chip is a stadium, a round button a circle) ---- */

function skyInside(o, x, y) {
  var dx = Math.max(0, Math.abs(x - o.cx) - (o.w / 2 - o.r)),
    dy = Math.max(0, Math.abs(y - o.cy) - (o.h / 2 - o.r));
  return dx * dx + dy * dy <= o.r * o.r;
}

/* The top edge of a shape at x and how steep it is there (0 flat); null outside it. */
function skyTopAt(o, x) {
  var dx = Math.abs(x - o.cx) - (o.w / 2 - o.r);
  if (dx <= 0) return { y: o.cy - o.h / 2, slope: 0 };
  if (dx >= o.r) return null;
  var s = Math.sqrt(o.r * o.r - dx * dx);
  return { y: o.cy - o.h / 2 + o.r - s, slope: dx / Math.max(0.001, s) };
}

function skyBottomAt(o, x) {
  var t = skyTopAt(o, x);
  return t ? o.cy + (o.cy - t.y) : o.cy;
}

/* Half the width of a shape at a height. */
function skyHalfWidth(o, y) {
  var dy = Math.abs(y - o.cy) - (o.h / 2 - o.r);
  if (dy <= 0) return o.w / 2;
  return o.w / 2 - o.r + Math.sqrt(Math.max(0, o.r * o.r - dy * dy));
}

/* The first shape a particle entered (or the snow on it) on its way from (x0, y0) to (x1, y1): [shape, x, y], or null. */
function skyHitShape(x0, y0, x1, y1) {
  var shapes = SKYS.shapes;
  if (!shapes || !shapes.length) return null;
  for (var j = 0; j < shapes.length; j++) {
    var o = shapes[j];
    if (Math.max(y0, y1) < o.cy - o.h / 2 - 10 || Math.min(y0, y1) > o.cy + o.h / 2 || Math.max(x0, x1) < o.cx - o.w / 2 || Math.min(x0, x1) > o.cx + o.w / 2) continue;
    var steps = Math.max(1, Math.ceil(Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0)) / 5));
    for (var s = 1; s <= steps; s++) {
      var tx = x0 + ((x1 - x0) * s) / steps,
        ty = y0 + ((y1 - y0) * s) / steps;
      if (skyInside(o, tx, ty + skyCapDepth(o, tx))) return [o, tx, ty];
    }
  }
  return null;
}

/* ---- snow on the controls ----
   Snow on a control is only the flakes that landed on it: a flake at the controls' depth that reaches a control's top stays where it hit, as a lump of its own size, so the snow builds where and when flakes happen to land. On a curve a flake often slides off; a pile too steep slumps onto its neighbours; warmth, the sun and rain melt it. */

/* How fast snow melts, in px a minute: with the warmth above 0 °C, the sun on it and rain; and, for a page opened while it snows, about how fast it would have built. */
function skyCapRates(p, elev) {
  var sunHeat = skySmooth(2, 25, elev) * p.sunVis * (p.temp > -4 ? 1 : 0.25);
  return {
    accum: p.snow > 0 ? (0.6 + 2.2 * Math.min(p.snow, 3)) * (p.rain > 0 ? 0.5 : 1) : 0,
    melt: 1.1 * Math.max(0, p.temp) + 1.8 * sunHeat + 0.9 * Math.min(p.rain, 5) + (p.temp > 0 ? 0.2 : 0),
  };
}

/* How deep snow can lie on a control: a few pixels, a little more on a bigger one. */
function skyCapMax(o) {
  return Math.min(6, 2.5 + o.h * 0.1);
}

/* Where snow can stay on a cap's columns (one a pixel): flat 1, falling to 0 where the edge curves down; and how deep it can lie there: a pile on a narrow top is a dome, no deeper than its distance from the nearer end allows (it slides off the ends). */
function skyCapShape(c) {
  var o = c.o,
    max = skyCapMax(o);
  c.x0 = o.cx - o.w / 2;
  c.dx = o.w / c.n;
  if (!c.lim || c.lim.length !== c.n) c.lim = new Float32Array(c.n);
  for (var i = 0; i < c.n; i++) {
    var x = c.x0 + (i + 0.5) * c.dx,
      t = skyTopAt(o, x),
      end = Math.min(x - c.x0, c.x0 + o.w - x);
    c.stick[i] = t ? skySmooth(0.7, 0.1, t.slope) : 0;
    /* even a full pile stays lumpy: its limit varies a little along it, differently on each control */
    c.lim[i] = Math.min(max, 0.13 * end) * c.stick[i] * (0.8 + 0.4 * skyNoise(i * 0.35 + c.seed, 2.2));
  }
}

/* A flake's lump added where it landed: as wide as the flake, rounded, never deeper than snow can lie there. */
function skyCapDeposit(c, i, size) {
  var r = Math.max(1, size * 0.6),
    top = size * 0.45;
  for (var j = Math.max(0, Math.floor(i - r)); j <= Math.min(c.n - 1, Math.ceil(i + r)); j++) {
    var d = (j - i) / r;
    if (d * d < 1) c.h[j] = Math.min(c.lim[j], c.h[j] + top * Math.sqrt(1 - d * d));
  }
}

/* A new cap for a shape. If it has been snowing a while when the page opens, the snow that would lie there by now is dropped on it as flakes at random places, so it looks as landed snow does. */
function skyCapNew(o, p, elev, now) {
  var n = Math.max(2, Math.round(o.w)),
    c = { el: o.el, o: o, n: n, h: new Float32Array(n), stick: new Float32Array(n), seed: Math.random() * 50, seen: SKYS.tt };
  skyCapShape(c);
  if (p.snow > 0) {
    var r = skyCapRates(p, elev),
      mins = p.since ? Math.max(0, (now - p.since) / 60000) : 3,
      want = Math.max(0, r.accum - r.melt) * Math.min(mins, 240) * o.w * 0.5,
      got = 0;
    for (var k = 0; k < 3000 && got < want; k++) {
      var i = Math.floor(Math.random() * n),
        size = 2.4 + Math.random() * 2.6;
      if (Math.random() > c.stick[i]) continue;
      skyCapDeposit(c, i, size);
      got += size * size * 0.35;
    }
  }
  return c;
}

/* Keeps a cap for every shape: the same control keeps its snow, found again by its element or by its place when the header was redrawn; a control that is wider or narrower now keeps its snow spread over its new width. */
function skyCapsSync(p, elev) {
  var shapes = SKYS.shapes || [];
  if (SKYSF.shapes === shapes) return;
  SKYSF.shapes = shapes;
  var now = Date.now();
  shapes.forEach(function (o) {
    var c = null;
    for (var i = 0; i < SKYSF.caps.length && !c; i++) {
      var k = SKYSF.caps[i];
      if (k.el === o.el || (Math.abs(k.o.cx - o.cx) < 8 && Math.abs(k.o.cy - o.cy) < 8 && Math.abs(k.o.w - o.w) < 30)) c = k;
    }
    if (!c) {
      SKYSF.caps.push(skyCapNew(o, p, elev, now));
      return;
    }
    var n = Math.max(2, Math.round(o.w));
    if (n !== c.n) {
      var h = new Float32Array(n);
      for (var j = 0; j < n; j++) h[j] = c.h[Math.min(c.n - 1, Math.floor((j * c.n) / n))];
      c.h = h;
      c.n = n;
      c.stick = new Float32Array(n);
    }
    c.el = o.el;
    c.o = o;
    c.seen = SKYS.tt;
    skyCapShape(c);
  });
  /* the snow of a control gone for a minute is forgotten */
  SKYSF.caps = SKYSF.caps.filter(function (c) {
    return SKYS.tt - c.seen < 60;
  });
}

function skyCapOf(o) {
  for (var i = 0; i < SKYSF.caps.length; i++) if (SKYSF.caps[i].o === o) return SKYSF.caps[i];
  return null;
}

/* How deep the snow on a shape is at x. */
function skyCapDepth(o, x) {
  var c = skyCapOf(o);
  if (!c) return 0;
  var i = Math.floor((x - c.x0) / c.dx);
  return i >= 0 && i < c.n ? c.h[i] : 0;
}

/* A flake reaches a control: it stays where it hit (true), or on a curve it may slide off and fall on (false). */
function skyLandSnow(o, x, f) {
  var c = skyCapOf(o);
  if (!c) return false;
  var i = Math.round((x - c.x0) / c.dx - 0.5);
  if (i < 0 || i >= c.n || Math.random() > c.stick[i]) return false;
  skyCapDeposit(c, i, f.s);
  return true;
}

/* One step of every cap: melt, slump where a pile is steeper than fresh snow stands (about 35°, so lumps stay rounded mounds), and drip when melting. */
function skyCapsStep(ds, p, elev) {
  if (!ds) return;
  var r = skyCapRates(p, elev),
    down = (r.melt * ds) / 60;
  SKYSF.caps.forEach(function (c) {
    var sum = 0;
    if (down > 0) for (var i = 0; i < c.n; i++) c.h[i] = Math.max(0, c.h[i] - down);
    /* fresh snow settles: a lump's top rounds off slowly into its neighbours */
    var k = Math.min(0.5, ds * 0.6);
    for (var m = 1; m < c.n - 1; m++) c.h[m] = Math.min(c.lim[m], c.h[m] + ((c.h[m - 1] + c.h[m + 1]) / 2 - c.h[m]) * k);
    for (var j = 0; j < c.n - 1; j++) {
      var d = c.h[j] - c.h[j + 1];
      if (Math.abs(d) > 0.7) {
        var move = (Math.abs(d) - 0.7) * 0.5 * (d > 0 ? 1 : -1);
        c.h[j] = Math.min(c.lim[j], c.h[j] - move);
        c.h[j + 1] = Math.min(c.lim[j + 1], c.h[j + 1] + move);
      }
      sum += c.h[j];
    }
    /* melting snow drips down the control's sides */
    if (r.melt > 0.3 && sum / c.n > 0.4 && Math.random() < ds * 0.35 * Math.min(1, r.melt / 3) && SKYSF.runners.length < 40) {
      var side = Math.random() < 0.5 ? -1 : 1,
        x = c.o.cx + side * (c.o.w / 2 - Math.min(c.o.r, c.o.w / 2) * 0.55),
        t = skyTopAt(c.o, x);
      if (t) skyRunner(c.o, x, t.y + 1.5, 0.45);
    }
  });
}

/* A soft white lump, drawn once: what settled snow is made of at this size. */
var SKYLUMP = null;

function skyLumpSprite() {
  if (SKYLUMP) return SKYLUMP;
  var cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  cv.width = cv.height = 32;
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.55, "rgba(255,255,255,0.95)");
  gr.addColorStop(0.8, "rgba(255,255,255,0.5)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return (SKYLUMP = cv);
}

/* A cap: settled snow along the control's top, a soft mound made of many small lumps (so its top is uneven, its edge soft), bright on top and a little blue lower down where it shades itself, with a soft shadow where it rests. Drawn into its own picture only when it has changed; wet snow is greyer and clearer, at night it takes the night's blue; it sparkles in the sun. */
function skyCapDraw(g, c, bright, wet, sunlit) {
  var o = c.o,
    pts = [],
    deep = 0,
    sum = 0;
  for (var i = 0; i < c.n; i++) {
    var x = c.x0 + (i + 0.5) * c.dx,
      t = skyTopAt(o, x),
      hh = c.h[i];
    if (!t) continue;
    pts.push([x, t.y, hh < 0.35 ? 0 : hh, i]);
    deep = Math.max(deep, hh);
    sum += hh;
  }
  if (pts.length < 2 || deep < 0.3) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2),
    key = [Math.round(sum * 3), Math.round(bright * 20), Math.round(wet * 10), Math.round(o.cx), Math.round(o.cy), dpr].join(","),
    top = o.cy - o.h / 2,
    ix = o.cx - o.w / 2 - 6,
    iy = top - 12,
    iw = o.w + 12,
    ih = Math.min(o.h, o.r) + 16;
  if (c.key !== key) {
    c.key = key;
    var cv = c.img || (c.img = document.createElement("canvas")),
      cg;
    cv.width = Math.ceil(iw * dpr);
    cv.height = Math.ceil(ih * dpr);
    cg = cv.getContext("2d");
    cg.setTransform(dpr, 0, 0, dpr, -ix * dpr, -iy * dpr);
    /* the soft shadow where it rests */
    cg.strokeStyle = "rgba(10,20,40,0.2)";
    cg.lineWidth = 1.6;
    cg.beginPath();
    pts.forEach(function (q, k) {
      if (q[2] > 0.9) {
        if (k && pts[k - 1][2] > 0.9) cg.lineTo(q[0], q[1] + 1);
        else cg.moveTo(q[0], q[1] + 1);
      }
    });
    cg.stroke();
    /* the body of the snow, then the lumps on it that make its top */
    cg.fillStyle = "rgb(255,255,255)";
    cg.beginPath();
    cg.moveTo(pts[0][0], pts[0][1]);
    pts.forEach(function (q) {
      cg.lineTo(q[0], q[1] - q[2] * 0.85);
    });
    for (var k = pts.length - 1; k >= 0; k--) cg.lineTo(pts[k][0], pts[k][1] + (pts[k][2] > 0 ? 0.5 : 0));
    cg.closePath();
    cg.fill();
    var lump = skyLumpSprite();
    pts.forEach(function (q) {
      if (q[2] < 0.6) return;
      var r = 1.2 + Math.min(q[2], 4) * 0.5,
        cy = q[1] - q[2] + r;
      cg.drawImage(lump, q[0] - r, cy - r, r * 2, r * 2);
    });
    /* shade: a little blue toward the bottom; the night's blue; wet snow greyer */
    cg.globalCompositeOperation = "source-atop";
    var sh = cg.createLinearGradient(0, top - deep, 0, top + 2);
    sh.addColorStop(0, "rgba(160,182,214,0)");
    sh.addColorStop(1, "rgba(168,188,218,0.25)");
    cg.fillStyle = sh;
    cg.fillRect(ix, iy, iw, ih);
    if (bright < 1) {
      cg.fillStyle = "rgba(170,186,216," + (1 - bright) * 0.35 + ")";
      cg.fillRect(ix, iy, iw, ih);
    }
    if (wet > 0) {
      cg.fillStyle = "rgba(176,188,204," + 0.4 * wet + ")";
      cg.fillRect(ix, iy, iw, ih);
    }
    cg.globalCompositeOperation = "source-over";
    cg.setTransform(1, 0, 0, 1, 0, 0);
  }
  g.globalAlpha = 1 - 0.22 * wet;
  g.drawImage(c.img, ix, iy, iw, ih);
  g.globalAlpha = 1;
  if (sunlit && !wet)
    for (var s2 = 0; s2 < pts.length; s2 += 4) {
      var tw = Math.sin(SKYS.tt * 2.6 + pts[s2][3] * 1.7);
      if (tw < 0.9 || pts[s2][2] < 1) continue;
      g.fillStyle = "rgba(255,255,255," + (tw - 0.9) * 9 + ")";
      g.fillRect(pts[s2][0] - 0.5, pts[s2][1] - pts[s2][2] + 0.8, 1, 1);
    }
}

/* ---- rain on the controls ---- */

/* A drop that lands on a control sprays a little; on snow it soaks in, otherwise it joins a bead running close by (which grows and speeds up) or starts one. */
function skyLandRain(o, x, y, p) {
  var spray = [];
  for (var i = 0; i < 3; i++) spray.push({ x: x, y: y, vx: (Math.random() - 0.5) * 60, vy: -(25 + Math.random() * 50) });
  SKYSF.bursts.push({ parts: spray, age: 0 });
  if (skyCapDepth(o, x) > 0.6) return;
  for (var j = 0; j < SKYSF.runners.length; j++) {
    var r = SKYSF.runners[j];
    if (r.o === o && r.state !== "fall" && Math.abs(r.x - x) < 9 && Math.abs(r.y - y) < 14) {
      r.m = Math.min(r.m + 0.35, 4);
      return;
    }
  }
  if (SKYSF.runners.length < 40 && Math.random() < 0.28 + 0.06 * Math.min(p.rain, 5)) skyRunner(o, x, y, 0.5 + Math.random() * 0.6);
}

function skyRunner(o, x, y, m) {
  var hw = skyHalfWidth(o, y) || 1;
  SKYSF.runners.push({ o: o, f: skyClamp((x - o.cx) / hw, -0.92, 0.92), x: x, y: y, m: m, v: 4, state: "run", k: 0, trail: [], ph: Math.random() * 6.28, last: y });
}

/* Water on glass, inside the current clip, around a centre: nearly clear, darker along its upper edge where it bends the dark, a bright crescent of light gathered at its lower edge, and a small sharp highlight. */
function skyWater(g, x, y, rad, a) {
  g.fillStyle = "rgba(235,244,255," + 0.1 * a + ")";
  g.fillRect(x - rad * 3, y - rad * 4, rad * 6, rad * 6);
  var rim = g.createRadialGradient(x + rad * 0.15, y + rad * 0.25, rad * 0.45, x, y, rad * 1.05);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(5,10,25," + 0.42 * a + ")");
  g.fillStyle = rim;
  g.fillRect(x - rad * 3, y - rad * 4, rad * 6, rad * 6);
  var light = g.createRadialGradient(x + rad * 0.2, y + rad * 0.55, 0, x + rad * 0.2, y + rad * 0.55, rad * 0.95);
  light.addColorStop(0, "rgba(255,255,255," + 0.6 * a + ")");
  light.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = light;
  g.fillRect(x - rad * 3, y - rad * 4, rad * 6, rad * 6);
}

function skyGlint(g, x, y, rad, a) {
  g.fillStyle = "rgba(255,255,255," + 0.9 * a + ")";
  g.beginPath();
  g.ellipse(x - rad * 0.32, y - rad * 0.38, Math.max(0.5, rad * 0.22), Math.max(0.6, rad * 0.3), -0.5, 0, 6.2832);
  g.fill();
}

/* A bead on a control: round, or while it runs a teardrop drawn out to a point above it (taper is how long the point is). */
function skyBead(g, x, y, rad, taper, a) {
  g.save();
  g.beginPath();
  if (taper > 0.05) {
    g.moveTo(x, y - rad * (1 + taper));
    g.quadraticCurveTo(x + rad * 0.95, y - rad * 0.55, x + rad, y);
    g.arc(x, y, rad, 0, Math.PI, false);
    g.quadraticCurveTo(x - rad * 0.95, y - rad * 0.55, x, y - rad * (1 + taper));
  } else g.arc(x, y, rad, 0, 6.2832);
  g.clip();
  skyWater(g, x, y, rad, a);
  g.restore();
  skyGlint(g, x, y, rad, a);
}

/* A drop hanging from a control's lower edge at y: a neck from the edge that narrows as the drop swells and sinks below it (k from 0 to 1). */
function skyPendant(g, x, y, rad, k, a) {
  var br = rad * (1 + 0.3 * k),
    neck = br * (0.8 - 0.55 * k),
    cy = y + br * (0.25 + 1.05 * k);
  g.save();
  g.beginPath();
  g.moveTo(x - neck, y - 0.5);
  g.quadraticCurveTo(x - neck * 0.9, cy - br * 0.7, x - br, cy);
  g.arc(x, cy, br, Math.PI, 0, true);
  g.quadraticCurveTo(x + neck * 0.9, cy - br * 0.7, x + neck, y - 0.5);
  g.closePath();
  g.clip();
  skyWater(g, x, cy, br, a);
  g.restore();
  skyGlint(g, x, cy, br, a);
}

/* A falling drop: round, with a faint streak of its motion above it. */
function skyFalling(g, x, y, rad, v, a) {
  var len = Math.min(16, v * 0.022);
  if (len > 1.5) {
    var st = g.createLinearGradient(x, y - rad, x, y - rad - len);
    st.addColorStop(0, "rgba(225,238,255," + 0.32 * a + ")");
    st.addColorStop(1, "rgba(225,238,255,0)");
    g.strokeStyle = st;
    g.lineWidth = rad * 1.1;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x, y - rad);
    g.lineTo(x, y - rad - len);
    g.stroke();
  }
  skyBead(g, x, y, rad, 0, a);
}

/* The beads: a bead runs down at a speed set by its size, following the curve of the control, leaving a wet track that dries and now and then a tiny drop that stays; two that meet become one; at the lowest edge it hangs, swells and lets go. */
function skyRunners(g, ds) {
  var now = SKYS.tt,
    h = SKYS.h;
  for (var i = 0; i < SKYSF.runners.length; i++)
    for (var j = i + 1; j < SKYSF.runners.length; j++) {
      var p = SKYSF.runners[i],
        q = SKYSF.runners[j];
      if (!p.dead && !q.dead && p.state !== "fall" && q.state !== "fall" && p.o === q.o && Math.abs(p.x - q.x) < 4 && Math.abs(p.y - q.y) < 5) {
        var big = p.m >= q.m ? p : q,
          small = big === p ? q : p;
        big.m = Math.min(big.m + small.m * 0.8, 4);
        big.v += 8;
        small.dead = true;
      }
    }
  var born = [];
  SKYSF.runners = SKYSF.runners.filter(function (r) {
    if (r.dead) return false;
    var o = r.o,
      rad = 1.2 + r.m * 0.75;
    if (r.state === "run") {
      var vt = 12 + r.m * 34 + 10 * Math.sin(now * 2.3 + r.ph);
      r.v += (vt - r.v) * Math.min(1, ds * 3);
      r.y += r.v * ds;
      r.x = o.cx + r.f * skyHalfWidth(o, r.y);
      var bottom = skyBottomAt(o, r.x);
      if (r.y >= bottom - rad * 0.4) {
        r.y = bottom;
        r.state = "hang";
      }
      if (r.y - r.last > 7 && r.v > 28 && Math.random() < 0.12) {
        SKYSF.specks.push({ x: r.x + (Math.random() - 0.5) * 2, y: r.y - rad, r: 0.5 + Math.random() * 0.6, born: now });
        r.last = r.y;
        r.m = Math.max(0.35, r.m - 0.05);
      }
    } else if (r.state === "hang") {
      r.k = Math.min(1, r.k + ds / (0.55 / (0.6 + r.m * 0.4)));
      r.x = o.cx + r.f * skyHalfWidth(o, r.y - 0.5);
      r.y = skyBottomAt(o, r.x);
      if (r.k >= 1) {
        /* it lets go: a round drop falls, a small one follows it, and a little water stays on the edge */
        var br = rad * 1.3,
          cy = r.y + br * 1.3;
        born.push({ o: o, x: r.x, y: cy, m: r.m * 0.2, v: 20, state: "fall", rad: rad * 0.35, trail: [] });
        SKYSF.specks.push({ x: r.x, y: r.y - 0.6, r: rad * 0.35, born: now });
        r.state = "fall";
        r.y = cy;
        r.rad = br * 0.95;
        r.v = 45;
      }
    } else {
      r.v += 900 * ds;
      r.y += r.v * ds;
    }
    var last = r.trail[r.trail.length - 1];
    if (r.state === "run" && (!last || Math.abs(r.y - last[1]) > 1.2 || Math.abs(r.x - last[0]) > 1.2)) r.trail.push([r.x, r.y, now]);
    while (r.trail.length && now - r.trail[0][2] > 1.1) r.trail.shift();
    if (r.y > h + 10) return false;
    /* the track it leaves: a wet band, widest just behind the bead, narrowing and drying toward its start */
    var n = r.trail.length;
    g.lineCap = "butt";
    for (var t = 1; t < n; t++) {
      var age = 1 - (now - r.trail[t][2]) / 1.1,
        wide = Math.max(0.5, rad * 0.8 * (t / n));
      g.strokeStyle = "rgba(225,238,255," + age * 0.11 + ")";
      g.lineWidth = wide * 1.6;
      g.beginPath();
      g.moveTo(r.trail[t - 1][0], r.trail[t - 1][1]);
      g.lineTo(r.trail[t][0], r.trail[t][1]);
      g.stroke();
    }
    if (r.state === "run") skyBead(g, r.x, r.y, rad, skyClamp(r.v / 60, 0, 0.7), 1);
    else if (r.state === "hang") skyPendant(g, r.x, r.y, rad, r.k, 1);
    else skyFalling(g, r.x, r.y, r.rad || rad, r.v, 1);
    return true;
  });
  SKYSF.runners = SKYSF.runners.concat(born);
}

/* ---- hail on the controls ---- */

function skyBounceHail(x, y, r, vx) {
  if (SKYSF.hail.length < 40) SKYSF.hail.push({ x: x, y: y - 1, vx: vx * 0.25 + (Math.random() - 0.5) * 90, vy: -(120 + Math.random() * 120), r: r, n: 0 });
}

function skyHailTop(g, ds, bright) {
  g.fillStyle = "rgba(236,242,250," + 0.9 * bright + ")";
  SKYSF.hail = SKYSF.hail.filter(function (b) {
    b.vy += 900 * ds;
    b.x += b.vx * ds;
    b.y += b.vy * ds;
    var o = null;
    for (var i = 0; i < (SKYS.shapes || []).length && !o; i++) if (b.vy > 0 && skyInside(SKYS.shapes[i], b.x, b.y + b.r)) o = SKYS.shapes[i];
    if (o) {
      b.n++;
      b.vy = -b.vy * 0.35;
      b.y -= 1;
    }
    if (b.y > SKYS.h + 6 || b.n > 2) return false;
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, 6.2832);
    g.fill();
    return true;
  });
}

/* ---- the canvas in front ---- */

function skySurfaceReset() {
  SKYSF.runners = [];
  SKYSF.bursts = [];
  SKYSF.specks = [];
  SKYSF.hail = [];
  SKYF.fg = [];
  SKYF.leaves = [];
}

/* Draws what is on and in front of the controls: the snow on them, the drops, the hail that bounces, then the nearest snow and the leaves in front of everything. */
function skyDrawTop(ds) {
  var cv = SKYS.top,
    sc = SKYS.scene;
  if (!cv || !sc) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2),
    w = SKYS.w,
    h = SKYS.h;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  var g = cv.getContext("2d"),
    p = sc.p,
    bright = 0.55 + 0.45 * skySmooth(-4, 20, sc.elev),
    now = SKYS.tt;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  skyCapsSync(p, sc.elev);
  skyCapsStep(ds, p, sc.elev);
  var wet = skySmooth(-0.5, 1.5, p.temp),
    sunlit = sc.elev > 2 && p.sunVis > 0.4;
  SKYSF.caps.forEach(function (c) {
    if (SKYS.shapes && SKYS.shapes.indexOf(c.o) >= 0) skyCapDraw(g, c, bright, wet, sunlit);
  });
  SKYSF.bursts = SKYSF.bursts.filter(function (b) {
    b.age += ds;
    if (b.age > 0.4) return false;
    g.fillStyle = "rgba(225,238,255," + (1 - b.age / 0.4) * 0.7 + ")";
    b.parts.forEach(function (q) {
      q.vy += 420 * ds;
      q.x += q.vx * ds;
      q.y += q.vy * ds;
      g.beginPath();
      g.arc(q.x, q.y, 0.8, 0, 6.2832);
      g.fill();
    });
    return true;
  });
  SKYSF.specks = SKYSF.specks.filter(function (k) {
    var a = 1 - (now - k.born) / 2.2;
    if (a <= 0) return false;
    skyBead(g, k.x, k.y, k.r + 0.5, 0, Math.min(1, a * 1.4));
    return true;
  });
  skyRunners(g, ds);
  skyHailTop(g, ds, bright);
  skyFrontDraw(g, ds, dpr);
}
