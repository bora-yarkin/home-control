/* What falls and blows across the sky (decision D-66): rain, snow, sleet, hail, blowing dust and dry leaves, moved by the wind and by gusts that sweep across downwind. How much falls follows the reading (mm an hour); the depth of each particle (z, 0 far to 1 near) sets its size, speed and brightness.
   Rain is streaks that slant with the wind. Snow is flakes: far ones fine specks, nearer ones soft uneven clumps that tumble and flutter, the nearest large and out of focus, drawn in front of the controls. Leaves tumble in front of the controls on a windy dry day. What reaches a control is handed to skysurface.js. */

/* The particles of one sky (sky.js keeps one of these for each sky it shows). */
function skyFallState() {
  return { drops: [], flakes: [], specks: [], hail: [], dust: [], splashes: [], fg: [], leaves: [], gusts: [], gustAt: 1, leafAt: 0 };
}

var SKYF = skyFallState(),
  SKYSPR = null;

/* ---- wind ---- */

/* Gusts: a stronger wind that sweeps across the header downwind every few seconds, as strong as the reported gusts are above the wind. */
function skyGusts(p, w, ds) {
  SKYF.gustAt -= ds;
  var extra = p.gust - p.wind;
  if (SKYF.gustAt <= 0 && extra > 0.5) {
    SKYF.gusts.push({ x: p.dir > 0 ? -320 : w + 320, amp: extra * (0.5 + Math.random() * 0.5), width: 240 + Math.random() * 280, v: (240 + p.windPx * 1.3) * p.dir });
    SKYF.gustAt = 2 + Math.random() * (9 - 6 * skySmooth(3, 15, p.wind));
  }
  SKYF.gusts = SKYF.gusts.filter(function (g) {
    g.x += g.v * ds;
    return g.x > -420 && g.x < w + 420;
  });
}

/* The wind across the header at x, in px a second (positive is to the right): the steady wind and any gust passing. */
function skyWindAt(p, x) {
  var e = 0;
  for (var i = 0; i < SKYF.gusts.length; i++) {
    var g = SKYF.gusts[i],
      d = (x - g.x) / g.width;
    e += g.amp * Math.exp(-d * d * 2.5);
  }
  return p.dir * (3 + (p.wind + e) * 14) * p.lateral;
}

/* How many particles of a kind for this much falling, on this area, at this quality. */
function skyCount(perArea, w, h) {
  return Math.round(perArea * ((w * h) / 100000) * SKYS.q);
}

/* ---- sprites (drawn once) ---- */

function skyRand(seed) {
  var s = seed * 9973 + 17;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/* A snowflake as it looks falling past at this size: a soft white speck with no outline, a little uneven, solid in the middle and fading at its edge (crystals are never seen at this size). 48 px across, drawn a few pixels wide; wet snow is greyer and clearer. */
function skyFlake(seed, wet) {
  var cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    rnd = skyRand(seed + 50),
    c = wet ? "214,223,233" : "255,255,255",
    lobes = 2 + Math.floor(rnd() * 3);
  cv.width = cv.height = 48;
  for (var i = 0; i < lobes; i++) {
    var a = rnd() * 6.283,
      d = i ? 2 + rnd() * 2.5 : 0,
      x = 24 + Math.cos(a) * d,
      y = 24 + Math.sin(a) * d,
      r = i ? 8 + rnd() * 3 : 11 + rnd() * 2,
      gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(" + c + "," + (wet ? 0.7 : 1) + ")");
    gr.addColorStop(0.45, "rgba(" + c + "," + (wet ? 0.55 : 0.85) + ")");
    gr.addColorStop(0.8, "rgba(" + c + "," + (wet ? 0.2 : 0.3) + ")");
    gr.addColorStop(1, "rgba(" + c + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 6.283);
    g.fill();
  }
  return cv;
}

/* A flake so near it is out of focus: a fluffy, uneven mass of soft lumps, brighter in places, like a small soft cloud. 64 px across. */
function skyBlot(seed) {
  var cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    rnd = skyRand(seed + 90),
    n = 8 + Math.floor(rnd() * 6);
  cv.width = cv.height = 64;
  for (var i = 0; i < n; i++) {
    var a = rnd() * 6.283,
      d = rnd() * 13,
      x = 32 + Math.cos(a) * d,
      y = 32 + Math.sin(a) * d * 0.8,
      r = 6 + rnd() * 9,
      k = 0.35 + rnd() * 0.35,
      gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255," + k + ")");
    gr.addColorStop(0.55, "rgba(255,255,255," + k * 0.6 + ")");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 6.283);
    g.fill();
  }
  return cv;
}

/* A dry leaf, 40 px long, pointing right: an oval, a lobed oak-like one or a five-pointed maple-like one, in browns, ochres and rusts, with its midrib; and its paler back. */
var SKYLEAFC = [
  [139, 90, 43],
  [181, 118, 47],
  [160, 64, 32],
  [196, 154, 62],
  [118, 84, 52],
  [172, 136, 70],
];

function skyLeaf(seed, back) {
  var cv = document.createElement("canvas"),
    g = cv.getContext("2d"),
    rnd = skyRand(seed + 140),
    col = SKYLEAFC[seed % SKYLEAFC.length],
    shape = seed % 3;
  cv.width = cv.height = 40;
  g.translate(20, 20);
  g.beginPath();
  if (shape === 0) {
    g.moveTo(-16, 0);
    g.bezierCurveTo(-8, -10, 8, -9, 16, 0);
    g.bezierCurveTo(8, 9, -8, 10, -16, 0);
  } else if (shape === 1) {
    g.moveTo(-16, 0);
    for (var i = 0; i <= 4; i++) g.quadraticCurveTo(-12 + i * 7, -9 - (i % 2) * 2, -9 + i * 7, -5 + (i === 4 ? 5 : 0));
    for (var j = 4; j >= 0; j--) g.quadraticCurveTo(-12 + j * 7, 9 + (j % 2) * 2, -16 + j * 7, j ? 5 : 0);
  } else {
    var pts = 5;
    for (var k = 0; k <= pts * 2; k++) {
      var a = Math.PI + (k / (pts * 2)) * Math.PI * 2,
        r = k % 2 ? 7 : 15;
      g.lineTo(Math.cos(a) * r * 0.95 + 2, Math.sin(a) * r);
    }
  }
  g.closePath();
  var c = back ? skyMix(col, [210, 190, 150], 0.35) : col,
    gr = g.createLinearGradient(0, -10, 0, 10);
  gr.addColorStop(0, skyRgb(skyMix(c, [255, 255, 255], 0.15), 1));
  gr.addColorStop(1, skyRgb(skyMix(c, [0, 0, 0], 0.2), 1));
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = skyRgb(skyMix(c, [40, 25, 10], 0.45), 0.8);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-19, 0);
  g.lineTo(13, 0);
  g.stroke();
  g.lineWidth = 0.6;
  for (var v = -10; v < 10; v += 6) {
    g.beginPath();
    g.moveTo(v, 0);
    g.lineTo(v + 5, -5 - rnd() * 2);
    g.moveTo(v, 0);
    g.lineTo(v + 5, 5 + rnd() * 2);
    g.stroke();
  }
  return cv;
}

function skySprites() {
  if (SKYSPR) return SKYSPR;
  var s = { flake: [], wet: [], blot: [], leaf: [], leafBack: [] };
  for (var i = 0; i < 10; i++) s.flake.push(skyFlake(i, false));
  for (var k = 0; k < 4; k++) s.wet.push(skyFlake(k + 20, true));
  for (var b = 0; b < 4; b++) s.blot.push(skyBlot(b));
  for (var l = 0; l < 6; l++) {
    s.leaf.push(skyLeaf(l, false));
    s.leafBack.push(skyLeaf(l, true));
  }
  return (SKYSPR = s);
}

/* ---- rain ---- */

function skyDropNew(w, h, p, top) {
  var z = Math.random(),
    m = Math.abs(p.windPx) * 1.6 + 40;
  return { x: -m + Math.random() * (w + 2 * m), y: top ? -30 - Math.random() * 40 : Math.random() * h, z: z };
}

/* Rain: streaks, longer and brighter near, slanted by the wind where they are, lit warm when the sun shows. Drops in the plane of the controls land on them. */
function skyRain(g, p, w, h, ds, bright, sunlit) {
  var want = p.rain > 0 ? skyCount(Math.min(300, 30 + 70 * Math.log2(1 + p.rain)), w, h) : 0,
    list = SKYF.drops,
    small = 0.55 + 0.45 * skySmooth(0.3, 2.5, p.rain);
  while (list.length < want) list.push(skyDropNew(w, h, p, false));
  if (list.length > want) list.length = want;
  if (!list.length) return;
  var buckets = [[], [], [], []];
  for (var i = 0; i < list.length; i++) {
    var d = list[i],
      v = (430 + d.z * 620) * small,
      vx = skyClamp(skyWindAt(p, d.x) / 95, -1.6, 1.6) * v,
      ox = d.x,
      oy = d.y;
    d.y += v * ds;
    d.x += vx * ds;
    var hit = d.z > 0.35 ? skyHitShape(ox, oy, d.x, d.y) : null;
    if (hit) skyLandRain(hit[0], hit[1], hit[2], p);
    if (hit || d.y > h + 6) {
      if (!hit && d.z > 0.5 && SKYF.splashes.length < 70 && d.x > 0 && d.x < w) skySplash(d.x, h - 1, d.z);
      list[i] = skyDropNew(w, h, p, true);
      continue;
    }
    if (d.x < -60 || d.x > w + 60) {
      list[i] = skyDropNew(w, h, p, true);
      continue;
    }
    var len = (7 + d.z * 18) * small,
      k = len / v;
    buckets[Math.min(3, Math.floor(d.z * 4))].push(d.x, d.y, d.x - vx * k, d.y - len);
  }
  g.lineCap = "round";
  var tint = sunlit ? [255, 246, 226] : [206, 220, 244];
  buckets.forEach(function (b, bi) {
    if (!b.length) return;
    var zc = (bi + 0.5) / 4;
    g.strokeStyle = skyRgb(tint, Math.min(0.85, (0.12 + zc * 0.38) * bright * (1 - 0.55 * p.fog * (1 - zc)) * (sunlit ? 1.35 : 1) + SKYS.flash * 0.3));
    g.lineWidth = (0.55 + zc * 0.95) * (0.7 + 0.3 * small);
    g.beginPath();
    for (var j = 0; j < b.length; j += 4) {
      g.moveTo(b[j], b[j + 1]);
      g.lineTo(b[j + 2], b[j + 3]);
    }
    g.stroke();
  });
}

/* A drop that reaches the ground (the bottom of the header): a small crown and a ring. */
function skySplash(x, y, z) {
  SKYF.splashes.push({
    age: 0,
    x: x,
    y: y,
    z: z,
    parts: [0, 1, 2, 3].map(function () {
      return { x: x, y: y, vx: (Math.random() - 0.5) * 70, vy: -(40 + Math.random() * 80) };
    }),
  });
}

function skySplashes(g, ds, bright) {
  SKYF.splashes = SKYF.splashes.filter(function (sp) {
    sp.age += ds;
    if (sp.age > 0.38) return false;
    var a = (1 - sp.age / 0.38) * 0.55 * bright;
    g.fillStyle = "rgba(210,224,246," + a + ")";
    sp.parts.forEach(function (q) {
      q.vy += 560 * ds;
      q.x += q.vx * ds;
      q.y += q.vy * ds;
      g.beginPath();
      g.arc(q.x, q.y, 0.6 + sp.z * 0.5, 0, 6.2832);
      g.fill();
    });
    g.strokeStyle = "rgba(210,224,246," + a * 0.6 + ")";
    g.lineWidth = 0.6;
    g.beginPath();
    g.ellipse(sp.x, sp.y, 1 + sp.age * 28, 0.6 + sp.age * 4, 0, 0, 6.2832);
    g.stroke();
    return true;
  });
}

/* ---- snow ---- */

/* How much snow of each kind for this much snowfall: fine specks and flakes per 100 000 px², near flakes per 800 px of width. */
function skySnowAmounts(mm) {
  var k = Math.log2(1 + mm * 2);
  return mm > 0 ? { specks: Math.min(900, 160 + 220 * k), flakes: Math.min(420, 60 + 90 * k), near: Math.min(14, 2 + 2 * k) } : { specks: 0, flakes: 0, near: 0 };
}

/* A new flake. kind 0: a fine speck far away; 1: a flake nearer, in the plane of the controls; 2: one so near it is out of focus. */
function skyFlakeNew(w, h, p, top, kind) {
  var z = kind === 2 ? 0.9 + Math.random() * 0.1 : kind === 1 ? 0.4 + Math.random() * 0.48 : Math.random() * 0.4,
    m = Math.abs(p.windPx) * 3 + 30;
  return {
    x: -m + Math.random() * (w + 2 * m),
    y: top ? -20 - Math.random() * 40 : Math.random() * h,
    z: z,
    k: Math.floor(Math.random() * 10),
    s: kind === 2 ? 10 + Math.random() * 12 : kind === 1 ? 2 + (z - 0.4) * 5 + Math.random() * 1.4 : 0.7 + z * 1.8 + Math.random() * 0.5,
    a: kind === 0 ? 0.3 + Math.random() * 0.6 : 0.8 + Math.random() * 0.2,
    flip: Math.random() * 6.283,
    vf: 1 + Math.random() * 3,
    ph: Math.random() * 6.283,
    fq: 0.8 + Math.random() * 1.4,
    amp: 5 + Math.random() * 12,
    fall: 0.8 + Math.random() * 0.4,
    vx: 0,
    vy: 0,
  };
}

/* One step of a flake: its fall, the wind where it is (gusts move all flakes together), and its own sway, each flake on its own beat (a shared swirl would bunch flakes into streams with holes between). */
function skyFlakeStep(f, p, ds, w, h, wet) {
  var wind = skyWindAt(p, f.x) * (0.45 + 0.55 * f.z),
    gusty = 1 + Math.abs(p.windPx) / 60,
    fall = (16 + f.z * 52) * f.fall * (wet ? 1.9 : 1);
  f.vx = wind + (Math.sin(SKYS.t * f.fq + f.ph) * f.amp + Math.sin(SKYS.t * f.fq * 2.3 + f.ph * 1.7) * f.amp * 0.35) * (wet ? 0.4 : 1) * gusty;
  f.vy = fall * (1 + 0.15 * Math.sin(SKYS.t * f.fq * 1.3 + f.ph * 2.1));
  f.x += f.vx * ds;
  f.y += f.vy * ds;
  f.flip += f.vf * ds;
}

/* Puts a flake that left back in play: one that fell out at the bottom starts again at the top; one blown out at a side comes in at the other. */
function skyFlakeWrap(f, p, w, h) {
  var m = Math.abs(p.windPx) * 3 + 40;
  if (f.x < -m) f.x += w + 2 * m;
  else if (f.x > w + m) f.x -= w + 2 * m;
  return f.y > h + 40;
}

/* A flake drawn `f.s` px wide (`span` is how wide its shape is in its sprite): round and soft, turned slowly so its uneven edge changes. */
function skyFlakeDraw(g, f, spr, dpr, span) {
  var sc = f.s / span,
    c = Math.cos(f.flip * 0.3) * sc,
    sn = Math.sin(f.flip * 0.3) * sc;
  g.setTransform(dpr * c, dpr * sn, -dpr * sn, dpr * c, dpr * f.x, dpr * f.y);
  g.drawImage(spr, -spr.width / 2, -spr.height / 2);
}

/* Snow (and the snow of sleet) behind the controls: a veil that greys the air, a dense field of fine specks of every brightness drawn as short soft streaks, and nearer flakes, soft and bright, that settle on the controls. */
function skySnow(g, p, w, h, ds, bright, dpr) {
  var amount = p.snow,
    n = skySnowAmounts(amount),
    wantS = skyCount(n.specks, w, h),
    wantF = skyCount(n.flakes, w, h),
    specks = SKYF.specks,
    list = SKYF.flakes,
    wet = p.rain > 0 && amount > 0,
    S = skySprites();
  while (specks.length < wantS) specks.push(skyFlakeNew(w, h, p, false, 0));
  if (specks.length > wantS) specks.length = wantS;
  while (list.length < wantF) list.push(skyFlakeNew(w, h, p, false, 1));
  if (list.length > wantF) list.length = wantF;
  if (!list.length && !specks.length) return;
  var veil = g.createLinearGradient(0, 0, 0, h),
    vc = skyMix([120, 132, 156], [226, 231, 238], bright),
    va = 0.05 + 0.13 * skySmooth(0.2, 4, amount),
    tint = skyRgb(skyMix([150, 168, 200], [255, 255, 255], bright), 1);
  veil.addColorStop(0, skyRgb(vc, va * 0.6));
  veil.addColorStop(1, skyRgb(vc, va));
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);
  /* the specks, in three bins of brightness, each a soft round dot (a faint halo, then the dot) */
  var bins = [[], [], []];
  for (var i = 0; i < specks.length; i++) {
    var q = specks[i];
    skyFlakeStep(q, p, ds, w, h, wet);
    if (skyFlakeWrap(q, p, w, h)) {
      specks[i] = q = skyFlakeNew(w, h, p, true, 0);
      continue;
    }
    bins[Math.min(2, Math.floor(q.a * 3.3))].push(q);
  }
  g.fillStyle = tint;
  bins.forEach(function (b, bi) {
    if (!b.length) return;
    [
      [1.8, 0.12],
      [1, 0.38 + bi * 0.24],
    ].forEach(function (pass) {
      g.globalAlpha = pass[1] * (1 - 0.5 * p.fog);
      g.beginPath();
      b.forEach(function (q) {
        var r = (q.s / 2) * pass[0];
        g.moveTo(q.x + r, q.y);
        g.arc(q.x, q.y, r, 0, 6.2832);
      });
      g.fill();
    });
  });
  /* the nearer flakes */
  for (var j = 0; j < list.length; j++) {
    var f = list[j],
      oy = f.y,
      ox = f.x;
    skyFlakeStep(f, p, ds, w, h, wet);
    /* a flake near the controls' depth that comes down on one lands on it about one time in three (and stays, or slides off a curve and falls on); the rest pass in front of it or behind, so a card below another still gets its share (decision D-71) */
    var hit = f.z > 0.45 && f.z < 0.85 ? skyHitShape(ox, oy, f.x, f.y) : null;
    if (hit && hit[0].key !== f.pass) {
      var o = hit[0];
      if (!skyInside(o, ox, oy + skyCapDepth(o, ox)) && Math.random() < 0.35 && skyLandSnow(o, hit[1], f)) {
        list[j] = skyFlakeNew(w, h, p, true, 1);
        continue;
      }
      f.pass = o.key;
    }
    if (skyFlakeWrap(f, p, w, h)) {
      list[j] = skyFlakeNew(w, h, p, true, 1);
      continue;
    }
    g.globalAlpha = f.a * (1 - 0.5 * p.fog * (1 - f.z));
    skyFlakeDraw(g, f, wet ? S.wet[f.k % 4] : S.flake[f.k], dpr, 26);
  }
  g.globalAlpha = 1;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* ---- hail ---- */

function skyHail(g, p, w, h, ds, bright) {
  var want = p.hail > 0 ? skyCount(Math.min(160, 40 + 40 * Math.log2(1 + p.hail)), w, h) : 0,
    list = SKYF.hail;
  while (list.length < want) list.push({ x: Math.random() * w, y: Math.random() * h, z: Math.random(), r: 0.9 + Math.random() * 1.6 });
  if (list.length > want) list.length = want;
  g.fillStyle = "rgba(236,242,250," + 0.8 * bright + ")";
  for (var i = 0; i < list.length; i++) {
    var d = list[i],
      v = 520 + d.z * 520,
      vx = skyClamp(skyWindAt(p, d.x) / 130, -1, 1) * v,
      ox = d.x,
      oy = d.y;
    d.y += v * ds;
    d.x += vx * ds;
    var hit = d.z > 0.35 ? skyHitShape(ox, oy, d.x, d.y) : null;
    if (hit || d.y > h + 4 || d.x < -30 || d.x > w + 30) {
      if (hit) skyBounceHail(hit[1], hit[2], d.r, vx);
      list[i] = { x: Math.random() * w, y: -10 - Math.random() * 30, z: Math.random(), r: d.r };
      continue;
    }
    g.beginPath();
    g.ellipse(d.x, d.y, d.r, d.r * 1.6, 0, 0, 6.2832);
    g.fill();
  }
}

/* ---- dust ---- */

/* Fine dust blown across on a windy dry day, brighter where the sun lights it. */
function skyDust(g, p, w, h, ds, sunlit) {
  var want = p.dust > 0.02 ? skyCount(110 * p.dust, w, h) : 0,
    list = SKYF.dust;
  while (list.length < want) list.push({ x: Math.random() * w, y: Math.random() * h, s: 0.5 + Math.random() * 1.1, a: 0.1 + Math.random() * 0.25, ph: Math.random() * 6.28 });
  if (list.length > want) list.length = want;
  g.fillStyle = sunlit ? "rgb(255,236,200)" : "rgb(200,194,182)";
  for (var i = 0; i < list.length; i++) {
    var d = list[i];
    d.x += (skyWindAt(p, d.x) * 1.25 + (skyNoise(d.x * 0.01, d.y * 0.01 + SKYS.t * 0.4) - 0.5) * 60) * ds;
    d.y += Math.sin(SKYS.t * 1.3 + d.ph) * 10 * ds;
    if (d.x > w + 10) d.x -= w + 20;
    else if (d.x < -10) d.x += w + 20;
    g.globalAlpha = d.a * p.dust;
    g.fillRect(d.x, d.y, d.s * 2.4, d.s * 0.7);
  }
  g.globalAlpha = 1;
}

/* Everything that falls or blows behind the controls, in the order of depth that matters: dust, hail, rain, snow, then the splashes on the ground. */
function skyFallDraw(g, sc, w, h, ds) {
  var p = sc.p,
    dpr = Math.min(window.devicePixelRatio || 1, 2),
    bright = 0.55 + 0.45 * skySmooth(-4, 20, sc.elev),
    sunlit = sc.elev > 2 && p.sunVis > 0.4;
  skyGusts(p, w, ds);
  skyShapesFresh(SKYS.t);
  skyDust(g, p, w, h, ds, sunlit);
  skyHail(g, p, w, h, ds, bright);
  skyRain(g, p, w, h, ds, bright, sunlit);
  skySnow(g, p, w, h, ds, bright, dpr);
  skySplashes(g, ds, bright);
}

/* ---- in front of the controls ---- */

/* The nearest snow (large, soft, out of focus) and the leaves, drawn in front of the controls at every frame. */
function skyFrontDraw(g, ds, dpr) {
  var sc = SKYS.scene;
  if (!sc) return;
  var p = sc.p,
    w = SKYS.w,
    h = SKYS.h,
    S = skySprites(),
    bright = 0.55 + 0.45 * skySmooth(-4, 20, sc.elev);
  /* snow: the flakes so near they are out of focus */
  var want = p.snow > 0 && !(p.rain > 0) ? Math.round(skySnowAmounts(p.snow).near * (w / 800) * SKYS.q) : 0;
  while (SKYF.fg.length < want) SKYF.fg.push(skyFlakeNew(w, h, p, false, 2));
  if (SKYF.fg.length > want) SKYF.fg.length = want;
  SKYF.fg.forEach(function (f, i) {
    skyFlakeStep(f, p, ds, w, h, false);
    if (skyFlakeWrap(f, p, w, h)) SKYF.fg[i] = f = skyFlakeNew(w, h, p, true, 2);
    g.globalAlpha = 0.6 * bright;
    skyFlakeDraw(g, f, S.blot[f.k % 4], dpr, 50);
  });
  /* leaves: blown in from the side the wind comes from, tumbling and turning, lifted and dropped by the gusts */
  SKYF.leafAt -= ds;
  var rate = p.leaves * (0.25 + 0.9 * skySmooth(8, 18, p.wind)),
    most = Math.round(3 + 8 * p.leaves);
  if (rate > 0.01 && SKYF.leafAt <= 0 && SKYF.leaves.length < most) {
    SKYF.leaves.push({
      x: p.dir > 0 ? -24 : w + 24,
      y: h * (0.05 + Math.random() * 0.8),
      vx: skyWindAt(p, 0) * 0.7,
      vy: 0,
      rot: Math.random() * 6.283,
      vr: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 3),
      flip: Math.random() * 6.283,
      vf: 3 + Math.random() * 6,
      size: 9 + Math.random() * 7,
      k: Math.floor(Math.random() * 6),
      ph: Math.random() * 6.283,
    });
    SKYF.leafAt = (0.4 + Math.random() * 1.6) / rate;
  }
  SKYF.leaves = SKYF.leaves.filter(function (l) {
    var wx = skyWindAt(p, l.x) * 1.05;
    l.vx += (wx - l.vx) * Math.min(1, ds * 1.6);
    l.vy += (24 - l.vy) * Math.min(1, ds * 0.9) - Math.sin(SKYS.tt * 1.7 + l.ph) * 55 * ds * skySmooth(4, 14, p.wind);
    l.x += l.vx * ds;
    l.y += l.vy * ds;
    l.rot += l.vr * ds * (0.6 + 0.4 * skySmooth(5, 15, p.wind));
    l.flip += l.vf * ds;
    if (l.y > h + 30 || l.y < -60 || (p.dir > 0 ? l.x > w + 40 : l.x < -40)) return false;
    var c = Math.cos(l.rot),
      s = Math.sin(l.rot),
      f = Math.cos(l.flip),
      k = l.size / 32;
    g.globalAlpha = 0.95 * bright;
    g.setTransform(dpr * c * k, dpr * s * k, -dpr * s * k * f, dpr * c * k * f, dpr * l.x, dpr * l.y);
    g.drawImage(f >= 0 ? S.leaf[l.k] : S.leafBack[l.k], -20, -20);
    return true;
  });
  g.globalAlpha = 1;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
