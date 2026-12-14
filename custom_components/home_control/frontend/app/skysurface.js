/* What lands on the controls (decision D-66), drawn on the canvas in front of them at every frame.
   Rain that lands sprays a little and runs down the control as a bead that leaves a wet track; at the control's lowest edge it gathers into a hanging drop that swells, stretches its neck and lets go as a round falling drop with a small one behind it.
   Snow piles up on a control's top, deeper where it is flat and thin where it curves away; it melts above 0 °C at a pace set by the temperature, the sun and the rain, so it can build and melt at once when it snows above freezing, and melting snow drips. Hail bounces off. */

/* What lies on the controls of one sky (sky.js keeps one of these for each sky it shows). */
function skySurfaceState() {
  return { caps: [], runners: [], bursts: [], specks: [], landed: [], sliders: [], falling: [], hail: [], shapes: null, fell: 0, rate: 0 };
}

var SKYSF = skySurfaceState();

/* ---- the shapes (rounded rectangles: a chip is a stadium, a round button a circle) ---- */

/* A shape is a rounded rectangle (a button, chip, tile, card) or a line of text (o.text: for each pixel column the top and bottom of its letters' ink, -1 where there is none), such as the clock, whose letters snow settles on. */
/* The column of a text shape at x: column i is the pixel from x0 + i to x0 + i + 1 (D-73); -1 where there is no ink. */
function skyTextAt(o, x) {
  var i = Math.floor(x - o.x0);
  return i >= 0 && i < o.text.w && o.text.top[i] >= 0 ? i : -1;
}

function skyInside(o, x, y) {
  if (o.text) {
    var i = skyTextAt(o, x);
    return i >= 0 && y >= o.y0 + o.text.top[i] && y <= o.y0 + o.text.bot[i];
  }
  var dx = Math.max(0, Math.abs(x - o.cx) - (o.w / 2 - o.r)),
    dy = Math.max(0, Math.abs(y - o.cy) - (o.h / 2 - o.r));
  return dx * dx + dy * dy <= o.r * o.r;
}

/* The top edge of a shape at x, how steep it is there (slope, 0 flat) and which way it falls (dy, the change of y with x: positive where it falls to the right); null outside it. */
function skyTopAt(o, x) {
  if (o.text) {
    var i = skyTextAt(o, x);
    if (i < 0) return null;
    var tp = o.text.top,
      l = i > 0 && tp[i - 1] >= 0 ? tp[i - 1] : tp[i] + 3,
      r = i < o.text.w - 1 && tp[i + 1] >= 0 ? tp[i + 1] : tp[i] + 3,
      d = (r - l) / 2;
    return { y: o.y0 + tp[i], slope: Math.abs(d), dy: d };
  }
  var dxc = x - o.cx,
    dx = Math.abs(dxc) - (o.w / 2 - o.r);
  if (dx <= 0) return { y: o.cy - o.h / 2, slope: 0, dy: 0 };
  if (dx >= o.r) return null;
  var s = Math.sqrt(o.r * o.r - dx * dx),
    sl = dx / Math.max(0.001, s);
  return { y: o.cy - o.h / 2 + o.r - s, slope: sl, dy: dxc > 0 ? sl : -sl };
}

function skyBottomAt(o, x) {
  if (o.text) {
    var i = skyTextAt(o, x);
    return i < 0 ? o.cy : o.y0 + o.text.bot[i];
  }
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
   Snow on a control is only the flakes that landed on it (decision D-67): a flake at the controls' depth that reaches a control's top stays where it hit, as a lump of its own size, so the snow builds where and when flakes happen to land. On a curve a flake often slides off; a pile too steep slumps onto its neighbours; warmth, the sun and rain melt it, slowly, as snow does.
   It is drawn as snow lying on a rail looks: a soft slab with a smooth, slightly domed top and rounded ends, bright on top, shading to blue-grey down its front, resting on a soft shadow, with a faint grain; a flake that has just landed shows for a moment on top before it settles in. */

/* How fast snow melts, in px a minute (with the warmth above 0 °C, the sun on it and rain: a full pile takes tens of minutes even on a mild day), and, for a page opened while it snows, about how fast it would have built. */
function skyCapRates(p, elev) {
  var sunHeat = skySmooth(2, 25, elev) * p.sunVis * (p.temp > -4 ? 1 : 0.25);
  return {
    accum: p.snow > 0 ? (0.6 + 2.2 * Math.min(p.snow, 3)) * (p.rain > 0 ? 0.5 : 1) : 0,
    melt: 0.08 * Math.max(0, p.temp) + 0.2 * sunHeat + 0.08 * Math.min(p.rain, 5) + (p.temp > 0 ? 0.02 : 0),
  };
}

/* How deep snow can lie on a control: a few pixels (decision D-69), a little more on a bigger one. */
function skyCapMax(o) {
  if (o.text) return Math.min(5, 1.5 + o.h * 0.06);
  return Math.min(6, 2 + o.h * 0.12, 1 + o.w * 0.14);
}

/* Where snow can stay on a cap's columns (one a pixel): flat 1, falling toward 0 as the edge curves down; and the most snow that can lie there, the shape a full pile takes: thickest in the middle, thinning toward and round the ends (a dome on a round button, a long low mound on a chip), a little uneven along it, differently on each control. */
function skyCapShape(c) {
  var o = c.o,
    max = skyCapMax(o),
    a = -1,
    b = -1,
    i;
  c.x0 = o.cx - o.w / 2;
  c.dx = o.w / c.n;
  if (!c.lim || c.lim.length !== c.n) c.lim = new Float32Array(c.n);
  for (i = 0; i < c.n; i++) {
    var t = skyTopAt(o, c.x0 + (i + 0.5) * c.dx);
    /* snow holds a good way round the ends (it wraps round them, thinning), less the steeper it gets */
    c.stick[i] = t ? skySmooth(1.8, 0.25, t.slope) : 0;
    c.lim[i] = 0;
  }
  /* each run of top that holds snow (a control's whole top; each letter of a text) has its own pile, thickest in its middle: a dome on a round button or a letter, a long low mound on a chip */
  for (i = 0; i < c.n; i++) {
    if (c.stick[i] <= 0.12) continue;
    a = i;
    while (i + 1 < c.n && c.stick[i + 1] > 0.12) i++;
    b = i;
    var mid = (a + b) / 2,
      half = Math.max(1, (b - a) / 2 + 0.5),
      pw = 2 + 1.5 * skyClamp((half - max * 2) / 40, 0, 1);
    for (var j = a; j <= b; j++) {
      var u = Math.abs(j - mid) / half;
      c.lim[j] = u >= 1 ? 0 : max * Math.pow(1 - Math.pow(u, pw), 1 / pw) * (0.9 + 0.2 * skyNoise(j * 0.1 + c.seed, 2.2));
    }
  }
  /* snow where nothing holds it any more (a digit of the clock changed) falls off */
  for (i = 0; i < c.n; i++)
    if (c.h[i] > c.lim[i] + 0.4) {
      if (Math.random() < 0.25) {
        var tx = c.x0 + (i + 0.5) * c.dx;
        skyDrop(o, tx, (skyTopAt(o, tx) || { y: o.cy - o.h / 2 }).y - c.h[i] * 0.5, (Math.random() - 0.5) * 20, Math.min(4, 1 + c.h[i] - c.lim[i]));
      }
      c.h[i] = c.lim[i];
    }
}

/* A flake's lump added where it landed: as wide as the flake, rounded, never deeper than snow can lie there. */
function skyCapDeposit(c, i, size) {
  var r = Math.max(1, size * 0.6),
    top = size * 0.35;
  for (var j = Math.max(0, Math.floor(i - r)); j <= Math.min(c.n - 1, Math.ceil(i + r)); j++) {
    var d = (j - i) / r;
    if (d * d < 1) c.h[j] = Math.min(c.lim[j], c.h[j] + top * Math.sqrt(1 - d * d));
  }
}

/* A new cap for a shape. If it has been snowing a while when the page opens, the snow that would lie there by now is dropped on it as flakes at random places. */
function skyCapNew(o, p, elev, now, fresh) {
  var n = Math.max(2, Math.round(o.w)),
    c = { el: o.el, key: o.key, o: o, n: n, h: new Float32Array(n), stick: new Float32Array(n), seed: Math.random() * 50 };
  skyCapShape(c);
  /* a page opened while it snows shows what would have settled since the snow began; a sky that starts over (the weather popup's, each time it opens: D-74) starts from nothing */
  if (p.snow > 0 && !fresh) {
    var r = skyCapRates(p, elev),
      mins = p.since ? Math.max(0, (now - p.since) / 60000) : 3,
      want = Math.max(0, r.accum - r.melt) * Math.min(mins, 240) * o.w * 0.5,
      got = 0;
    for (var k = 0; k < 4000 && got < want; k++) {
      var i = Math.floor(Math.random() * n),
        size = 2.4 + Math.random() * 2.6;
      if (Math.random() > c.stick[i]) continue;
      skyCapDeposit(c, i, size);
      got += size * size * 0.3;
    }
  }
  return c;
}

/* The shape a control is now: by its element, else (the header was redrawn) by its name and nearly its place. Null when it is gone. */
function skyShapeNow(old, shapes, taken) {
  var i, o;
  for (i = 0; i < shapes.length; i++) if (shapes[i].el === old.el && !taken[i]) return i;
  for (i = 0; i < shapes.length; i++) {
    o = shapes[i];
    if (!taken[i] && old.key && o.key === old.key && Math.abs(o.cx - old.cx) < 60 && Math.abs(o.cy - old.cy) < 30) return i;
  }
  return -1;
}

/* Keeps what lies on the controls with the controls: a control keeps its snow and its drops when it moves or the header is redrawn, and they go with it when it goes (a page without that button); a new control starts bare (or with the snow that has fallen meanwhile). */
function skyCapsSync(p, elev) {
  var shapes = SKYS.shapes || [];
  if (SKYSF.shapes === shapes) return;
  SKYSF.shapes = shapes;
  var taken = {},
    keep = [],
    moved = new Map();
  SKYSF.caps.forEach(function (c) {
    var i = skyShapeNow(c.o, shapes, taken);
    if (i < 0) return;
    taken[i] = true;
    var o = shapes[i];
    moved.set(c.o, o);
    if (Math.round(o.w) !== c.n) {
      var n = Math.max(2, Math.round(o.w)),
        h = new Float32Array(n);
      for (var j = 0; j < n; j++) h[j] = c.h[Math.min(c.n - 1, Math.floor((j * c.n) / n))];
      c.h = h;
      c.n = n;
      c.stick = new Float32Array(n);
    }
    c.el = o.el;
    c.key = o.key;
    c.o = o;
    skyCapShape(c);
    keep.push(c);
  });
  var now = Date.now();
  shapes.forEach(function (o, i) {
    if (!taken[i]) keep.push(skyCapNew(o, p, elev, now, !!(SKYS.host && SKYS.host.fresh)));
  });
  SKYSF.caps = keep;
  /* drops, their splashes and fresh flakes on a control move with it, and go with it */
  function follow(list) {
    return list.filter(function (r) {
      if (!r.o) return true;
      var o = moved.get(r.o);
      if (!o) {
        var i = skyShapeNow(r.o, shapes, {});
        o = i < 0 ? null : shapes[i];
      }
      if (!o) return false;
      var dx = o.cx - r.o.cx,
        dy = o.cy - r.o.cy;
      if (r.parts)
        r.parts.forEach(function (q) {
          q.x += dx;
          q.y += dy;
        });
      else {
        r.x += dx;
        r.y += dy;
      }
      if (r.trail)
        r.trail.forEach(function (q) {
          q[0] += dx;
          q[1] += dy;
        });
      r.o = o;
      return true;
    });
  }
  SKYSF.bursts = follow(SKYSF.bursts);
  SKYSF.runners = follow(SKYSF.runners);
  SKYSF.specks = follow(SKYSF.specks);
  SKYSF.landed = follow(SKYSF.landed);
  SKYSF.sliders = follow(SKYSF.sliders);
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

/* A flake reaches a control: it stays where it hit (true), showing for a moment before it settles in; on a curve it may slide off and fall on (false); where the pile is already full it does not stay but slides down the pile and over the edge (true: it is on the control now, sliding). */
function skyLandSnow(o, x, f) {
  var c = skyCapOf(o);
  if (!c) return false;
  var i = Math.round((x - c.x0) / c.dx - 0.5);
  if (i < 0 || i >= c.n || Math.random() > c.stick[i]) return false;
  var t = skyTopAt(o, x);
  if (c.lim[i] - c.h[i] < f.s * 0.2) {
    if (t && SKYSF.sliders.length < 40) SKYSF.sliders.push({ o: o, p: i, dir: skySlideDir(c, i), v: 4, s: f.s, x: x, y: t.y - c.h[i] });
    return true;
  }
  if (t && SKYSF.landed.length < 60) SKYSF.landed.push({ o: o, x: x, y: t.y - c.h[i], s: f.s, born: SKYS.tt });
  skyCapDeposit(c, i, f.s);
  SKYSF.fell += skyLumpVolume(f.s);
  return true;
}

/* ---- overflow ----
   A full pile does not grow: a flake that lands where it is full slides down the pile toward its lower side and over the edge, and now and then a chunk breaks off an end of a full pile (more often when it melts, as wet snow slides off). What falls drops with the weight of snow, and settles on a control below it if it lands on one. */

/* Which way a flake slides on a pile at column i: toward where the snow's surface is lower, else toward the nearer end. */
function skySlideDir(c, i) {
  var o = c.o,
    surf = function (j) {
      j = Math.max(0, Math.min(c.n - 1, j));
      var t = skyTopAt(o, c.x0 + (j + 0.5) * c.dx);
      return t ? t.y - c.h[j] : o.cy;
    },
    l = surf(i - 4),
    r = surf(i + 4);
  if (Math.abs(l - r) > 0.3) return l > r ? -1 : 1;
  return i < c.n / 2 ? -1 : 1;
}

/* A clump (or a grain) leaving a control: it falls from (x, y), moving sideways at vx. A clump is a few grains held together, which loosen as it falls. */
function skyDrop(o, x, y, vx, s) {
  if (SKYSF.falling.length >= 80) return;
  var grains = [];
  if (s > 2)
    for (var k = 0; k < 4 + Math.round(s); k++) {
      var a = Math.random() * 6.283,
        d = Math.random() * s * 0.4;
      grains.push([Math.cos(a) * d, Math.sin(a) * d, 0.5 + Math.random() * 0.7, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10]);
    }
  SKYSF.falling.push({ from: o, x: x, y: y, vx: vx, vy: -4 - Math.random() * 6, s: s, age: 0, ph: Math.random() * 6.28, grains: grains });
}

/* The flakes sliding off full piles: faster as they go, settling into a dip if they meet one, and over the edge where the pile ends or the top curves away. */
function skySlidersStep(g, ds) {
  var S = skySprites();
  SKYSF.sliders = SKYSF.sliders.filter(function (sl) {
    var c = skyCapOf(sl.o);
    if (!c) return false;
    sl.v = Math.min(70, sl.v + 45 * ds);
    sl.p += (sl.dir * sl.v * ds) / c.dx;
    var j = Math.round(sl.p),
      x = c.x0 + (sl.p + 0.5) * c.dx,
      t = j >= 0 && j < c.n ? skyTopAt(sl.o, x) : null;
    if (!t || c.stick[j] < 0.15 || c.h[j] < 0.3) {
      /* over the edge */
      skyDrop(sl.o, sl.x, sl.y, sl.dir * (sl.v * 0.7 + 8), sl.s);
      return false;
    }
    if (c.lim[j] - c.h[j] > sl.s * 0.35 && Math.random() < ds * 6) {
      /* a dip with room: it settles there */
      skyCapDeposit(c, j, sl.s);
      return false;
    }
    sl.x = x;
    sl.y = t.y - c.h[j];
    g.globalAlpha = 0.95;
    g.drawImage(S.flake[0], sl.x - sl.s / 2, sl.y - sl.s * 0.8, sl.s, sl.s);
    g.globalAlpha = 1;
    return true;
  });
}

/* A chunk breaks off an end of a pile: the outermost few pixels of snow at that end leave as a clump with a few loose grains. */
function skyCapShed(c, side) {
  var runs = [],
    a = -1;
  for (var q = 0; q <= c.n; q++) {
    var on = q < c.n && c.h[q] >= 0.8;
    if (on && a < 0) a = q;
    if (!on && a >= 0) {
      runs.push([a, q - 1]);
      a = -1;
    }
  }
  if (!runs.length) return false;
  /* a control's own end, or on a text a letter's: the outermost run on that side, or any letter */
  var run = c.o.text ? runs[Math.floor(Math.random() * runs.length)] : side < 0 ? runs[0] : runs[runs.length - 1],
    i = side < 0 ? run[0] : run[1],
    step = side < 0 ? 1 : -1;
  var width = 5 + Math.floor(Math.random() * 5),
    vol = 0,
    x = c.x0 + (i + 0.5) * c.dx,
    t = skyTopAt(c.o, x);
  if (!t) return false;
  var y = t.y - c.h[i] * 0.5;
  for (var k = 0; k < width; k++) {
    var j = i + k * step;
    if (j < 0 || j >= c.n) break;
    var take = c.h[j] * (0.9 - (k / width) * 0.5);
    c.h[j] -= take;
    vol += take;
  }
  var size = skyClamp(Math.sqrt(vol) * 1.6, 3, 8);
  skyDrop(c.o, x, y, side * (12 + Math.random() * 18), size);
  for (var g2 = 0; g2 < 2 + Math.floor(Math.random() * 3); g2++) skyDrop(c.o, x + (Math.random() - 0.5) * 3, y + (Math.random() - 0.5) * 2, side * (6 + Math.random() * 26), 1 + Math.random() * 0.8);
  return true;
}

/* How often a pile sheds a chunk, a second: only a nearly full pile; more while it snows and much more while it melts. */
function skyShedRate(c, p, melt) {
  var have = 0,
    full = 0;
  for (var i = 0; i < c.n; i++) {
    have += c.h[i];
    full += c.lim[i];
  }
  var fill = full > 0 ? have / full : 0;
  if (fill < 0.75) return 0;
  return skySmooth(0.75, 1, fill) * ((p.snow > 0 ? 0.05 : 0.012) + 0.1 * Math.min(1, melt / 0.3));
}

/* What falls off the controls: clumps and grains with the weight of snow, a little air slowing them; one that lands on another control may settle there. */
function skyFallingStep(g, ds) {
  var S = skySprites(),
    h = SKYS.h,
    bright = SKYS.scene ? 0.55 + 0.45 * skySmooth(-4, 20, SKYS.scene.elev) : 1;
  SKYSF.falling = SKYSF.falling.filter(function (f) {
    var ox = f.x,
      oy = f.y;
    f.age += ds;
    f.vy += 420 * ds;
    f.vx *= 1 - Math.min(1, 0.8 * ds);
    f.x += (f.vx + Math.sin(f.age * 7 + f.ph) * 6) * ds;
    f.y += f.vy * ds;
    if (f.y > h + 12) return false;
    if (f.age > 0.12 && f.s > 2) {
      var hit = skyHitShape(ox, oy, f.x, f.y);
      if (hit && hit[0] !== f.from && skyLandSnow(hit[0], hit[1], f)) return false;
    }
    /* as bright as the snow it came from; a clump's grains drift apart a little as it falls */
    var dim = 0.6 + 0.4 * bright;
    g.globalAlpha = dim;
    g.fillStyle = "rgb(242,247,255)";
    if (f.s > 2) {
      g.drawImage(S.flake[(f.ph * 10) % 10 | 0], f.x - f.s * 0.4, f.y - f.s * 0.4, f.s * 0.8, f.s * 0.8);
      g.beginPath();
      f.grains.forEach(function (q) {
        var gx = f.x + q[0] + q[3] * f.age,
          gy = f.y + q[1] + q[4] * f.age;
        g.moveTo(gx + q[2], gy);
        g.arc(gx, gy, q[2], 0, 6.2832);
      });
      g.fill();
    } else {
      g.beginPath();
      g.arc(f.x, f.y, f.s / 2, 0, 6.2832);
      g.fill();
    }
    g.globalAlpha = 1;
    return true;
  });
}

/* One step of every cap: melt, settle (fresh snow rounds off into its neighbours, so piles stay rounded and never deeper than the shape a full pile takes), and drip when melting. */
/* About how much snow one flake's lump adds (px²). */
function skyLumpVolume(size) {
  return size * size * 0.33;
}

/* How much snow settled on the controls in view since the last frame, per px of their width (px²); which controls are out of view. */
function skySettled(viewH) {
  var seen = 0;
  SKYSF.caps.forEach(function (c) {
    c.out = c.o.cy + c.o.h / 2 < 0 || c.o.cy - c.o.h / 2 > viewH;
    if (!c.out) seen += c.n;
  });
  SKYSF.rate = seen ? SKYSF.fell / seen : 0;
  SKYSF.fell = 0;
}

/* A control out of view (a popup scrolled it away) keeps its snow, and as much snow keeps settling on it as on the controls in view, in lumps at random places, so it is as snowy as the others when it comes back into view (decision D-71). */
function skyCapUnseen(c) {
  c.owe = (c.owe || 0) + SKYSF.rate * c.n;
  for (var k = 0; k < 40 && c.owe > 0; k++) {
    var i = Math.floor(Math.random() * c.n),
      size = 2.4 + Math.random() * 2.6;
    if (Math.random() < c.stick[i]) skyCapDeposit(c, i, size);
    c.owe -= skyLumpVolume(size);
  }
}

function skyCapsStep(ds, p, elev, viewH) {
  if (!ds) return;
  var r = skyCapRates(p, elev),
    down = (r.melt * ds) / 60,
    k = Math.min(0.5, ds * 1.2);
  skySettled(viewH);
  SKYSF.caps.forEach(function (c) {
    if (c.out) skyCapUnseen(c);
    var sum = 0,
      i;
    if (down > 0) for (i = 0; i < c.n; i++) c.h[i] = Math.max(0, c.h[i] - down);
    for (i = 1; i < c.n - 1; i++) c.h[i] = Math.min(c.lim[i], c.h[i] + ((c.h[i - 1] + c.h[i + 1]) / 2 - c.h[i]) * k);
    for (var j = 0; j < c.n; j++) sum += c.h[j];
    /* a full pile sheds a chunk now and then from one of its ends */
    if (Math.random() < ds * skyShedRate(c, p, r.melt)) skyCapShed(c, Math.random() < 0.5 ? -1 : 1);
    /* melting snow drips down the control's sides */
    if (!c.o.text && r.melt > 0.1 && sum / c.n > 0.4 && Math.random() < ds * 0.25 * Math.min(1, r.melt) && SKYSF.runners.length < 40) {
      var side = Math.random() < 0.5 ? -1 : 1,
        x = c.o.cx + side * (c.o.w / 2 - Math.min(c.o.r, c.o.w / 2) * 0.55),
        t = skyTopAt(c.o, x);
      if (t) skyRunner(c.o, x, t.y + 1.5, 0.45);
    }
  });
}

/* The depth of a cap as it is drawn. Snow settles toward the shape a full pile takes (thickest in the middle), so the drawn snow is that shape, as deep as the snow that has landed fills it, plus most of where the landed snow is deeper or thinner than that (smoothed over 11 px): uneven, as landed snow is, but never a tent of single lumps. */
function skyCapSmooth(c) {
  var n = c.n,
    out = c.sm && c.sm.length === n ? c.sm : (c.sm = new Float32Array(n)),
    w = [1, 2, 4, 6, 8, 9, 8, 6, 4, 2, 1];
  for (var i = 0; i < n; i++) {
    var s = 0,
      t = 0;
    for (var k = -5; k <= 5; k++) {
      var j = i + k;
      if (j < 0 || j >= n) continue;
      s += c.h[j] * w[k + 5];
      t += w[k + 5];
    }
    out[i] = s / t;
  }
  var have = 0,
    full = 0;
  for (var m = 0; m < n; m++) {
    have += c.h[m];
    full += c.lim[m];
  }
  var f = full > 0 ? Math.min(1, have / full) : 0;
  for (var q = 0; q < n; q++) out[q] = Math.max(0, Math.min(c.lim[q] * 1.15, c.lim[q] * f + 0.6 * (out[q] - c.lim[q] * f)));
  return out;
}

/* A number from 0 to 1 for a place in a cap: the same every time, so a grain keeps its place as the snow grows (no shimmer). */
function skyHash(seed, i, k) {
  var x = Math.sin(seed * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

/* A cap drawn, as fresh snow on a narrow top looks up close (decision D-69): fine grains, packed at the bottom and looser at the top so its edge is uneven, and here and there a fluffy clump of flakes sitting on it. The grains lie along the control's surface, out from it, so where the top curves down the snow follows the curve round, thinning. Bluish white, greyer when wet, dimmer at night; a grain or two sparkles in the sun. Drawn into its own picture only when it has changed. */
function skyCapDraw(g, c, bright, wet, sunlit) {
  var o = c.o,
    hs = skyCapSmooth(c),
    sum = 0,
    deep = 0;
  for (var i = 0; i < c.n; i++) {
    sum += hs[i];
    deep = Math.max(deep, hs[i]);
  }
  if (deep < 0.3) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2),
    /* the picture depends on the pile and the control's shape, not on where the control is: a popup that scrolls moves it without drawing it again */
    key = [Math.round(sum * 2), Math.round(bright * 20), Math.round(wet * 10), Math.round(o.w), Math.round(o.h), Math.round(o.r), o.text ? o.text.w : 0, dpr].join(","),
    pad = skyCapMax(o) + 6,
    ix = o.cx - o.w / 2 - pad,
    iy = o.cy - o.h / 2 - pad,
    iw = o.w + 2 * pad,
    ih = o.h / 2 + pad + 2;
  if (c.key2 !== key) {
    c.key2 = key;
    var cv = c.img || (c.img = document.createElement("canvas")),
      cg,
      S = skySprites(),
      dim = 0.6 + 0.4 * bright,
      clumps = [];
    cv.width = Math.ceil(iw * dpr);
    cv.height = Math.ceil(ih * dpr);
    cg = cv.getContext("2d");
    cg.setTransform(dpr, 0, 0, dpr, -ix * dpr, -iy * dpr);
    /* on a character the snow lies on its ink: a packed layer along its top, reaching into its soft edge, so no sky shows between the snow and the character (D-73); the grains lie on it */
    if (o.text) {
      cg.fillStyle = "rgb(238,244,255)";
      for (var b0 = 0; b0 < c.n; b0++) {
        var db = hs[b0];
        if (db < 0.3) continue;
        var bx = c.x0 + (b0 + 0.5) * c.dx,
          bt = skyTopAt(o, bx);
        if (!bt) continue;
        var band = Math.min(db, 1.2);
        cg.fillRect(bx - c.dx / 2, bt.y - band, c.dx, band + 1);
      }
    }
    for (var j = 0; j < c.n; j++) {
      var d = hs[j];
      if (d < 0.3) continue;
      var x = c.x0 + (j + 0.5) * c.dx,
        t = skyTopAt(o, x);
      if (!t) continue;
      /* the surface's outward direction here: straight up on a flat top, turning outward where it falls away */
      var len = Math.sqrt(t.dy * t.dy + 1),
        nx = t.dy / len,
        ny = -1 / len;
      var n = Math.round(d * 3);
      for (var k = 0; k < n; k++) {
        var f = Math.pow(skyHash(c.seed, j, k), 0.8),
          along = (skyHash(c.seed, j, k + 50) - 0.5) * 1.2,
          r = 0.5 + skyHash(c.seed, j, k + 100) * 0.7 * (1 - f * 0.4),
          a = (0.6 + skyHash(c.seed, j, k + 150) * 0.4) * (1 - f * 0.2) * dim,
          px = x + nx * (f * d + 0.2) - ny * along,
          py = t.y + ny * (f * d + 0.2) + nx * along,
          tint = skyHash(c.seed, j, k + 200);
        cg.fillStyle = "rgba(" + ((236 + tint * 19) | 0) + "," + ((243 + tint * 12) | 0) + ",255," + a + ")";
        cg.beginPath();
        cg.arc(px, py, r, 0, 6.2832);
        cg.fill();
      }
      if (d > 1.5 && skyHash(c.seed, j, 999) < 0.12) clumps.push([x + nx * d, t.y + ny * d, 2.5 + d * 0.8, (skyHash(c.seed, j, 998) * 10) | 0]);
    }
    clumps.forEach(function (q) {
      cg.globalAlpha = 0.9 * dim;
      cg.drawImage(S.flake[q[3]], q[0] - q[2] / 2, q[1] - q[2] * 0.35, q[2], q[2]);
    });
    cg.globalAlpha = 1;
    if (wet > 0) {
      cg.globalCompositeOperation = "source-atop";
      cg.fillStyle = "rgba(176,188,204," + 0.45 * wet + ")";
      cg.fillRect(ix, iy, iw, ih);
      cg.globalCompositeOperation = "source-over";
    }
    cg.setTransform(1, 0, 0, 1, 0, 0);
  }
  g.globalAlpha = 1 - 0.2 * wet;
  g.drawImage(c.img, ix, iy, iw, ih);
  g.globalAlpha = 1;
  if (sunlit && !wet)
    for (var s2 = 0; s2 < c.n; s2 += 4) {
      var tw = Math.sin(SKYS.tt * 2.6 + s2 * 1.7);
      if (tw < 0.9 || hs[s2] < 1) continue;
      var sx = c.x0 + (s2 + 0.5) * c.dx,
        st = skyTopAt(o, sx);
      if (!st) continue;
      g.fillStyle = "rgba(255,255,255," + (tw - 0.9) * 9 + ")";
      g.fillRect(sx - 0.5, st.y - hs[s2] * 0.8, 1, 1);
    }
}

/* Flakes that have just landed: each shows on top for a moment, then it has settled in. */
function skyLandedDraw(g, now) {
  var S = skySprites();
  SKYSF.landed = SKYSF.landed.filter(function (f) {
    var a = 1 - (now - f.born) / 0.8;
    if (a <= 0) return false;
    g.globalAlpha = a * 0.95;
    g.drawImage(S.flake[0], f.x - f.s / 2, f.y - f.s * 0.8, f.s, f.s);
    return true;
  });
  g.globalAlpha = 1;
}

/* ---- rain on the controls ---- */

/* A drop that lands on a control sprays a little; on snow it soaks in, otherwise it joins a bead running close by (which grows and speeds up) or starts one. */
function skyLandRain(o, x, y, p) {
  var spray = [];
  for (var i = 0; i < 3; i++) spray.push({ x: x, y: y, vx: (Math.random() - 0.5) * 60, vy: -(25 + Math.random() * 50) });
  SKYSF.bursts.push({ o: o, parts: spray, age: 0 });
  if (o.text || skyCapDepth(o, x) > 0.6) return;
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
        SKYSF.specks.push({ o: o, x: r.x + (Math.random() - 0.5) * 2, y: r.y - rad, r: 0.5 + Math.random() * 0.6, born: now });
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
        born.push({ o: null, x: r.x, y: cy, m: r.m * 0.2, v: 20, state: "fall", rad: rad * 0.35, trail: [] });
        SKYSF.specks.push({ o: o, x: r.x, y: r.y - 0.6, r: rad * 0.35, born: now });
        r.state = "fall";
        r.o = null;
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
  SKYSF.landed = [];
  SKYSF.sliders = [];
  SKYSF.falling = [];
  SKYF.fg = [];
  SKYF.leaves = [];
}

/* Draws what is on and in front of the controls: the snow on them, the drops, the hail that bounces, then the nearest snow and the leaves in front of everything. */
function skyDrawTop(ds) {
  var cv = SKYS.top,
    sc = SKYS.scene;
  if (!cv || !sc) return;
  var host = SKYS.host,
    dpr = Math.min(window.devicePixelRatio || 1, 2);
  /* on a host that scrolls the canvas is as tall as its content, so the browser scrolls what lies on the cards together with them (decision D-72) */
  if (host && host.scroll) skyScrollBox(host, cv.parentNode);
  var w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w || !h || !SKYS.h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  var g = cv.getContext("2d"),
    p = sc.p,
    bright = 0.55 + 0.45 * skySmooth(-4, 20, sc.elev),
    now = SKYS.tt;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  /* a host that changed or moved (a button hidden, a popup scrolled) is measured again before its snow is drawn, and the snow is drawn from where the host's corner is on the canvas, in the same frame */
  if (skyMoving()) SKYS.shapesStale = true;
  if (SKYS.shapesStale) skyShapesFresh(SKYS.t);
  var hr = host && host.el ? host.el.getBoundingClientRect() : null,
    cr = cv.getBoundingClientRect();
  SKYO.x = hr ? hr.left - cr.left : 0;
  SKYO.y = hr ? hr.top - cr.top : 0;
  skyBase(g, dpr);
  skyCapsSync(p, sc.elev);
  skyCapsStep(ds, p, sc.elev, SKYS.h);
  var wet = skySmooth(-0.5, 1.5, p.temp),
    sunlit = sc.elev > 2 && p.sunVis > 0.4;
  SKYSF.caps.forEach(function (c) {
    if (SKYS.shapes && SKYS.shapes.indexOf(c.o) >= 0) skyCapDraw(g, c, bright, wet, sunlit);
  });
  skyLandedDraw(g, now);
  skySlidersStep(g, ds);
  skyFallingStep(g, ds);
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
  SKYO.x = SKYO.y = 0;
}

/* The box of the canvas on a host that scrolls is made as tall as the host's content (its children, not counting the box itself, and its padding), so it neither stops short of the content nor keeps the content from getting shorter. */
function skyScrollBox(host, box) {
  var el = host.el,
    bottom = 0;
  for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (c !== box) bottom = Math.max(bottom, c.offsetTop + c.offsetHeight);
  if (host.pad === undefined) host.pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
  var full = Math.ceil(bottom + host.pad) + "px";
  if (box.style.height !== full) box.style.height = full;
}
