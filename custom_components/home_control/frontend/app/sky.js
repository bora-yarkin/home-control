/* The sky behind the header (decision D-66): the weather's readings drawn on canvases, not a picture per condition. This file holds the scene (what the readings mean for the sky), its colours, the sun, the moon, the stars, lightning and the loop; the clouds and the fog are in skyclouds.js, what falls and blows (rain, snow, hail, dust, leaves) in skyfall.js, and what lands on the controls (drops that run down, snow that piles up and melts) in skysurface.js.
   The engine draws on a host: a layer behind (the sky), a canvas in front (what is on and in front of the controls) and the shapes things land on, found by a selector inside the host's element. The header is the host today (skyShow); a whole-page background or a screensaver can be another one. */

var SKYRAMP = [
  [-18, [4, 7, 16], [10, 20, 42]],
  [-6, [14, 22, 50], [52, 48, 86]],
  [0, [36, 58, 108], [226, 140, 92]],
  [8, [58, 104, 166], [240, 178, 124]],
  [25, [63, 124, 196], [156, 198, 234]],
  [60, [47, 111, 190], [143, 192, 234]],
];

/* Random numbers for the noise, the same on every visit, and a shuffled order of 0 to 255 to mix the lattice. */
var SKYN = (function () {
  var t = [],
    s = 12345;
  for (var i = 0; i < 4096; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    t.push(s / 0x7fffffff);
  }
  return t;
})();

var SKYP = (function () {
  var p = [],
    s = 777;
  for (var i = 0; i < 256; i++) p.push(i);
  for (var j = 255; j > 0; j--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    var k = s % (j + 1),
      x = p[j];
    p[j] = p[k];
    p[k] = x;
  }
  return p;
})();

/* The state of one sky. The engine can draw several (the header's, the weather popup's): each has its own state, its particles (skyfall.js), what lies on its controls (skysurface.js) and its clouds (skyclouds.js), and skyUse makes one of them the one SKYS, SKYF, SKYSF and SKYCS name while it is drawn. */
function skyNewState() {
  return { host: null, cv: null, top: null, last: 0, lastTop: 0, t: 0, tt: 0, dt: 0, cloudsIn: 0, scene: null, w: 0, h: 0, stage: 0, q: 1, cost: 0, stars: [], shoot: null, shootAt: 5, strikes: [], strikeAt: 2, sheet: null, flash: 0, shapes: [], shapesAt: 0, still: false };
}

/* The skies shown now, by name ("hdr" the header's, "pop" the weather popup's), and the one loop that draws them. */
var SKYI = {},
  SKYRAF = 0;

/* Where the sky's own (0, 0) is on the canvas being drawn, in CSS px: 0 for the sky itself; on the canvas of what lies on the controls, where the host's corner is on it (it differs on a popup, whose canvas scrolls with its content). Every absolute transform on a sky canvas starts from it (skyBase). */
var SKYO = { x: 0, y: 0 };

function skyBase(g, dpr) {
  g.setTransform(dpr, 0, 0, dpr, SKYO.x * dpr, SKYO.y * dpr);
}

/* The sky measures its controls again as soon as its host changes (a button shown or hidden, a chip's text, a digit of the clock, a popup's content loading, the host's size), so what lies on them moves with them in the very frame they move (decision D-72); changes to its own layers do not count. Twice a second it measures them anyway. */
function skyWatch(hd) {
  var st = SKYS;
  if (st.watchEl === hd) return;
  skyUnwatch();
  st.watchEl = hd;
  function stale() {
    st.shapesStale = true;
  }
  if (typeof MutationObserver === "function") {
    st.watch = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var t = list[i].target;
        if (t.nodeType !== 1) t = t.parentElement;
        if (t && !(t.closest && t.closest(".hsky, .hskytop, .wxpin, .wxfront"))) return stale();
      }
    });
    st.watch.observe(hd, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["style", "class", "hidden", "aria-label", "title"] });
  }
  if (typeof ResizeObserver === "function") {
    st.resize = new ResizeObserver(stale);
    st.resize.observe(hd);
  }
  /* what moves by an animation or a transition changes no element: a popup's content rises 10 px into place as it opens (.sheet>div:last-child>*, "rise"). While anything in the host moves its place or size, the controls are measured every frame (skyMoving, D-75). Fades, colours, endless shimmers and the sky's own layers do not move controls. */
  var moving = new Map(),
    shifts = /transform|translate|scale|top|left|right|bottom|inset|margin|padding|height|width/;
  function own(el) {
    return !el || el.nodeType !== 1 || (el.closest && el.closest(".hsky, .hskytop, .wxpin, .wxfront"));
  }
  function begin(e) {
    var el = e.target;
    if (own(el)) return;
    if (e.type === "transitionrun" ? !shifts.test(e.propertyName) : getComputedStyle(el).animationIterationCount === "infinite") return;
    moving.set(el, (moving.get(el) || 0) + 1);
    stale();
  }
  function end(e) {
    var n = moving.get(e.target);
    if (n === undefined) return;
    if (n > 1) moving.set(e.target, n - 1);
    else moving.delete(e.target);
    stale();
  }
  st.moving = moving;
  st.movers = [
    ["animationstart", begin],
    ["transitionrun", begin],
    ["animationend", end],
    ["animationcancel", end],
    ["transitionend", end],
    ["transitioncancel", end],
  ];
  st.movers.forEach(function (m) {
    hd.addEventListener(m[0], m[1]);
  });
}

/* Whether something in the host is moving now; an element that left the page mid-way no longer counts. */
function skyMoving() {
  var m = SKYS.moving;
  if (!m || !m.size) return false;
  m.forEach(function (n, el) {
    if (!el.isConnected) m.delete(el);
  });
  return m.size > 0;
}

function skyUnwatch() {
  if (SKYS.watch) SKYS.watch.disconnect();
  if (SKYS.resize) SKYS.resize.disconnect();
  if (SKYS.movers && SKYS.watchEl)
    SKYS.movers.forEach(function (m) {
      SKYS.watchEl.removeEventListener(m[0], m[1]);
    });
  SKYS.movers = SKYS.moving = null;
  SKYS.watch = SKYS.resize = SKYS.watchEl = null;
}

function skyInstance(key) {
  if (SKYI[key]) return SKYI[key];
  /* another sky (the weather popup's) shows the header's weather: it starts with the clouds the header has made (decision D-73) */
  var cs = key !== "hdr" && SKYI.hdr ? skyCloudsCopy(SKYI.hdr.cs) : {},
    s = skyNewState();
  /* clouds the header has brought in are in from the first frame (D-75) */
  if (Object.keys(cs).length && SKYI.hdr.s.cloudsIn >= 1) s.cloudsIn = 1;
  return (SKYI[key] = { key: key, s: s, f: skyFallState(), sf: skySurfaceState(), cs: cs });
}

function skyUse(inst) {
  SKYS = inst.s;
  SKYF = inst.f;
  SKYSF = inst.sf;
  SKYCS = inst.cs;
}

var SKYS = {
  host: null,
  cv: null,
  top: null,
  last: 0,
  lastTop: 0,
  t: 0,
  tt: 0,
  dt: 0,
  scene: null,
  w: 0,
  h: 0,
  stage: 0,
  q: 1,
  cost: 0,
  stars: [],
  shoot: null,
  shootAt: 5,
  strikes: [],
  strikeAt: 2,
  sheet: null,
  flash: 0,
  shapes: [],
  shapesAt: 0,
};

function skyMix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function skyClamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function skySmooth(a, b, v) {
  var t = skyClamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function skyRgb(c, a) {
  return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + a + ")";
}

/* Value noise in two dimensions, for what moves every frame (turbulence, twinkling). */
function skyNoise(x, y) {
  var xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi,
    u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf);
  function r(a, b) {
    return SKYN[(a & 63) * 64 + (b & 63)];
  }
  return r(xi, yi) * (1 - u) * (1 - v) + r(xi + 1, yi) * u * (1 - v) + r(xi, yi + 1) * (1 - u) * v + r(xi + 1, yi + 1) * u * v;
}

/* Value noise in three dimensions that repeats every `per` units across, so a strip of cloud joins up with itself as it scrolls; the third dimension lets a cloud change shape slowly. */
function skyPNoise(x, y, z, per) {
  var xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z),
    xf = x - xi,
    yf = y - yi,
    zf = z - zi,
    u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf),
    w = zf * zf * (3 - 2 * zf),
    x0 = ((xi % per) + per) % per,
    x1 = (x0 + 1) % per;
  function r(a, b, c) {
    return SKYN[(SKYP[(SKYP[(SKYP[a & 255] + b) & 255] + c) & 255] * 16 + ((a + b * 3 + c * 7) & 15)) & 4095];
  }
  var y1 = yi + 1,
    z1 = zi + 1,
    a = r(x0, yi, zi) * (1 - u) + r(x1, yi, zi) * u,
    b = r(x0, y1, zi) * (1 - u) + r(x1, y1, zi) * u,
    c = r(x0, yi, z1) * (1 - u) + r(x1, yi, z1) * u,
    d = r(x0, y1, z1) * (1 - u) + r(x1, y1, z1) * u;
  return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w;
}

/* Several octaves of it, each twice as fine; `oct` octaves, still repeating every `per` units across. */
function skyFbm(x, y, z, per, oct) {
  var s = 0,
    amp = 0.5,
    tot = 0,
    f = 1;
  for (var i = 0; i < oct; i++) {
    s += amp * skyPNoise(x * f + i * 17.3, y * f + i * 9.1, z * f, per * f);
    tot += amp;
    amp *= 0.5;
    f *= 2;
  }
  return s / tot;
}

/* What the readings mean for the sky (decision D-66). Every part is its own number, so any mix can be drawn: sun with rain, snow under a thin cloud, a cloudy day with or without wind.
   cloud: how much of the sky is covered; dark: how dark the cloud's base is (heavy rain and storms are dark, snow clouds pale); sunVis: how much of the sun's disc shows through; rays: how strongly its rays break through gaps; dir and lateral: which way and how much the wind blows across the header; windPx: how fast the near clouds and particles move across (px a second); wisps, dust, leaves: what shows the wind on a dry day. */
function skyScene(m, elev) {
  var temp = m.temp === null || m.temp === undefined ? (m.snow > 0 ? -1 : 8) : m.temp,
    wet = m.rain + m.hail,
    falls = wet + m.snow,
    cloud = Math.max(m.cloud, falls > 0 ? 0.25 : 0),
    dir = m.drift < 0 ? -1 : 1,
    lateral = Math.max(Math.abs(m.drift), 0.35),
    wind = m.wind,
    p = {
      cloud: cloud,
      dark: skyClamp(0.12 * cloud + 0.55 * skySmooth(0, 8, wet) + 0.2 * skySmooth(0, 3, m.snow) + (m.storm ? 0.3 : 0), 0, 0.92),
      sunVis: (1 - 0.97 * skySmooth(0.72, 0.97, cloud)) * (1 - 0.8 * m.fog),
      rays: (0.35 + 0.65 * skySmooth(0.12, 0.4, cloud) * (1 - skySmooth(0.62, 0.85, cloud))) * (1 - skySmooth(0.75, 0.95, cloud)) * (1 - m.fog),
      fog: m.fog,
      rain: m.rain,
      snow: m.snow,
      hail: m.hail,
      storm: m.storm,
      wind: wind,
      gust: Math.max(wind, m.gust),
      dir: dir,
      lateral: lateral,
      windPx: (3 + wind * 14) * lateral,
      wisps: Math.max(m.cond === "partlycloudy" || m.cond === "windy-variant" ? 0.35 : 0, skySmooth(5, 13, wind)) * (1 - skySmooth(0.8, 0.96, cloud)) * (1 - m.fog),
      dust: skySmooth(6, 14, wind) * (falls > 0.05 ? 0 : 1) * (1 - m.fog),
      leaves: skySmooth(6, 13, wind) * (m.snow > 0 ? 0 : 1) * (wet > 6 ? 0.4 : 1) * (1 - 0.6 * m.fog),
      temp: temp,
      since: m.since || null,
    };
  return p;
}

/* The sky's top and bottom colour for a sun this high: greyed by cloud, darkened by a dark cloud base, whitened by fog; an overcast night glows a little from the lights of the town below. */
function skyColours(elev, p) {
  var e = skyClamp(elev, -18, 60),
    i = 1;
  while (i < SKYRAMP.length - 1 && e > SKYRAMP[i][0]) i++;
  var a = SKYRAMP[i - 1],
    b = SKYRAMP[i],
    t = skyClamp((e - a[0]) / (b[0] - a[0]), 0, 1),
    top = skyMix(a[1], b[1], t),
    bot = skyMix(a[2], b[2], t),
    lum = 0.25 + 0.75 * skySmooth(-8, 22, e),
    shade = 1 - 0.6 * p.dark,
    grey = skySmooth(0.3, 1, p.cloud) * 0.92,
    night = skySmooth(-2, -10, e);
  top = skyMix(top, [100 * lum * shade, 108 * lum * shade, 120 * lum * shade], grey);
  bot = skyMix(bot, [150 * lum * shade, 158 * lum * shade, 168 * lum * shade], grey);
  if (night > 0 && p.cloud > 0.5) bot = skyMix(bot, p.snow > 0 ? [84, 74, 84] : [62, 48, 44], night * skySmooth(0.5, 1, p.cloud) * (p.snow > 0 ? 0.6 : 0.5));
  if (p.fog > 0) {
    var fl = 0.2 + 0.8 * skySmooth(-8, 22, e);
    top = skyMix(top, [168 * fl, 175 * fl, 184 * fl], 0.85 * p.fog);
    bot = skyMix(bot, [206 * fl, 211 * fl, 216 * fl], 0.9 * p.fog);
  }
  return [top, bot];
}

/* The sun sits in the top of the host (at most its first 150 pixels), however tall it is. */
function skySun(elev, w, h) {
  var hs = Math.min(h, 150);
  return { x: w * 0.62, y: hs * (0.86 - (skyClamp(elev, 0, 50) / 50) * 0.56), hs: hs };
}

function skyStars(w, h) {
  var n = Math.round((w * h) / 2600);
  SKYS.stars = [];
  for (var i = 0; i < n; i++) SKYS.stars.push({ x: Math.random() * w, y: Math.random() * h * 0.8, r: 0.4 + Math.random() * 0.9, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.6 });
}

/* The sun: a wash of its light over the sky, a corona, a bright disc, and two sets of tapered rays that turn in opposite directions, each growing and shrinking on its own beat. `rays` is how strong they are (they break through broken cloud, and an overcast sky has none). */
function skySunDraw(g, sun, h, vis, warm, rays) {
  var core = skyMix([255, 238, 160], [255, 160, 70], warm),
    corona = skyMix([255, 190, 55], [255, 105, 35], warm),
    beam = skyMix(core, corona, 0.55),
    r0 = Math.max(7, h * 0.085),
    W = g.canvas.width,
    H = g.canvas.height,
    wash = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, W * 0.5),
    bloom = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, h * 1.7);
  /* the light of the sun colours the sky around it; laid over the sky, not added to it, or a blue sky would only turn white */
  g.globalCompositeOperation = "source-over";
  wash.addColorStop(0, skyRgb(corona, 0.3 * vis));
  wash.addColorStop(0.45, skyRgb(corona, 0.1 * vis));
  wash.addColorStop(1, skyRgb(corona, 0));
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  bloom.addColorStop(0, skyRgb(corona, 0.5 * vis));
  bloom.addColorStop(0.3, skyRgb(corona, 0.24 * vis));
  bloom.addColorStop(1, skyRgb(corona, 0));
  g.fillStyle = bloom;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  if (rays > 0.02)
    [
      { n: 14, dir: 1, speed: 0.07, reach: 1.9, half: 0.062, a: 0.5 },
      { n: 9, dir: -1, speed: 0.05, reach: 1.35, half: 0.04, a: 0.4 },
    ].forEach(function (set, si) {
      for (var i = 0; i < set.n; i++) {
        var ang = SKYS.t * set.speed * set.dir + (i * 6.2832) / set.n + si * 0.2,
          pulse = 0.5 + 0.5 * Math.sin(SKYS.t * (0.55 + 0.11 * i) + i * 1.9),
          len = h * set.reach * (0.3 + 0.7 * pulse) * (0.7 + 0.5 * rays),
          tx = sun.x + Math.cos(ang) * len,
          ty = sun.y + Math.sin(ang) * len,
          rg = g.createLinearGradient(sun.x, sun.y, tx, ty);
        rg.addColorStop(0, skyRgb(beam, set.a * vis * rays * (0.55 + 0.45 * pulse)));
        rg.addColorStop(1, skyRgb(corona, 0));
        g.fillStyle = rg;
        g.beginPath();
        g.moveTo(sun.x + Math.cos(ang - set.half) * r0, sun.y + Math.sin(ang - set.half) * r0);
        g.lineTo(tx, ty);
        g.lineTo(sun.x + Math.cos(ang + set.half) * r0, sun.y + Math.sin(ang + set.half) * r0);
        g.closePath();
        g.fill();
      }
    });
  var pulseAll = 0.92 + 0.08 * Math.sin(SKYS.t * 1.3),
    glow = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, h * 0.45 * pulseAll);
  glow.addColorStop(0, skyRgb([255, 236, 150], vis));
  glow.addColorStop(0.25, skyRgb(core, 0.7 * vis));
  glow.addColorStop(1, skyRgb(corona, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = skyRgb([255, 250, 214], vis);
  g.beginPath();
  g.arc(sun.x, sun.y, r0, 0, 6.2832);
  g.fill();
}

/* The moon, dimmed by cloud and fog. */
function skyMoonDraw(g, w, h, mv) {
  var mx = w * 0.62,
    my = Math.min(h, 150) * 0.5,
    m1 = g.createRadialGradient(mx, my, 0, mx, my, h * 0.6);
  m1.addColorStop(0, "rgba(170,190,240," + 0.2 * mv + ")");
  m1.addColorStop(1, "rgba(170,190,240,0)");
  g.fillStyle = m1;
  g.fillRect(0, 0, w, h);
  var m2 = g.createRadialGradient(mx - 3, my - 3, 1, mx, my, 11);
  m2.addColorStop(0, "rgba(246,247,250," + mv + ")");
  m2.addColorStop(1, "rgba(196,204,222," + mv + ")");
  g.fillStyle = m2;
  g.beginPath();
  g.arc(mx, my, 11, 0, 6.2832);
  g.fill();
  g.fillStyle = "rgba(150,160,185," + 0.35 * mv + ")";
  [
    [-3, -2, 3],
    [3, 3, 2.4],
    [2, -5, 1.6],
    [-5, 4, 1.8],
  ].forEach(function (c) {
    g.beginPath();
    g.arc(mx + c[0], my + c[1], c[2], 0, 6.2832);
    g.fill();
  });
}

/* A meteor now and then on a clear night. */
function skyShooting(g, w, h, ds, amount) {
  SKYS.shootAt -= ds;
  if (!SKYS.shoot && SKYS.shootAt <= 0 && amount > 0.5) {
    var ang = 0.35 + Math.random() * 0.3;
    SKYS.shoot = { x: w * (0.1 + Math.random() * 0.6), y: Math.random() * h * 0.35, vx: Math.cos(ang) * 330, vy: Math.sin(ang) * 330, life: 0 };
    SKYS.shootAt = 7 + Math.random() * 14;
  }
  var m = SKYS.shoot;
  if (!m) return;
  m.life += ds;
  m.x += m.vx * ds;
  m.y += m.vy * ds;
  var a = Math.max(0, 1 - m.life / 0.9) * amount,
    tx = m.x - m.vx * 0.12,
    ty = m.y - m.vy * 0.12,
    sg = g.createLinearGradient(m.x, m.y, tx, ty);
  sg.addColorStop(0, "rgba(255,255,255," + a + ")");
  sg.addColorStop(1, "rgba(255,255,255,0)");
  g.strokeStyle = sg;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(m.x, m.y);
  g.lineTo(tx, ty);
  g.stroke();
  if (a <= 0) SKYS.shoot = null;
}

/* Lightning forks: a path from a to b broken at its middle and pushed sideways, again and again, with branches that leave it downward. Fills out with lines of points, the main one first. */
function skyBoltPath(x0, y0, x1, y1, spread, out, width) {
  var pts = [
    [x0, y0],
    [x1, y1],
  ];
  for (var pass = 0; pass < 5; pass++) {
    var next = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1],
        b = pts[i];
      next.push([(a[0] + b[0]) / 2 + (Math.random() - 0.5) * spread, (a[1] + b[1]) / 2 + (Math.random() - 0.5) * spread * 0.4]);
      next.push(b);
    }
    pts = next;
    spread *= 0.55;
  }
  out.push({ pts: pts, w: width });
  if (width > 0.9)
    for (var k = 3; k < pts.length - 3; k += 4 + Math.floor(Math.random() * 6))
      if (Math.random() < 0.55) {
        var q = pts[k],
          dir = Math.random() < 0.5 ? -1 : 1;
        skyBoltPath(q[0], q[1], q[0] + dir * (14 + Math.random() * 40), q[1] + (y1 - q[1]) * (0.5 + Math.random() * 0.6), 16, out, width * 0.5);
      }
}

/* A strike: a forked bolt that flickers (strong, gone, strong again, fading) over about a third of a second and lights the cloud. */
function skyStrike(w, h) {
  var x = w * (0.28 + Math.random() * 0.68),
    lines = [];
  skyBoltPath(x, -6, x + (Math.random() - 0.5) * 60, h + 4, 34, lines, 2.4);
  return { lines: lines, x: x, age: 0 };
}

function skyStrikeLevel(age) {
  if (age < 0.05) return 1;
  if (age < 0.1) return 0.2;
  if (age < 0.17) return 0.95;
  if (age < 0.3) return 0.6 * (1 - (age - 0.17) / 0.13);
  return 0;
}

function skyStrikes(g, w, h, ds, p) {
  SKYS.flash = 0;
  if (!p.storm) {
    SKYS.strikes = [];
    SKYS.sheet = null;
    return;
  }
  SKYS.strikeAt -= ds;
  if (SKYS.strikeAt <= 0) {
    SKYS.strikes.push(skyStrike(w, h));
    SKYS.strikeAt = Math.random() < 0.4 ? 0.12 + Math.random() * 0.25 : 2.5 + Math.random() * 5;
  }
  if (!SKYS.sheet && Math.random() < ds * 0.5) SKYS.sheet = { x: w * Math.random(), age: 0 };
  SKYS.strikes = SKYS.strikes.filter(function (s) {
    s.age += ds;
    s.lv = skyStrikeLevel(s.age);
    SKYS.flash = Math.max(SKYS.flash, s.lv);
    return s.age <= 0.3;
  });
  var sh = SKYS.sheet;
  if (sh) {
    sh.age += ds;
    var lvl = Math.max(0, Math.sin(sh.age * 22)) * (1 - sh.age / 0.45);
    if (sh.age > 0.45) SKYS.sheet = null;
    else if (lvl > 0.02) {
      var sg = g.createRadialGradient(sh.x, h * 0.2, 0, sh.x, h * 0.2, h * 1.2);
      sg.addColorStop(0, "rgba(190,205,250," + lvl * 0.4 + ")");
      sg.addColorStop(1, "rgba(190,205,250,0)");
      g.globalCompositeOperation = "lighter";
      g.fillStyle = sg;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      SKYS.flash = Math.max(SKYS.flash, lvl * 0.5);
    }
  }
  /* the whole sky brightens first, then the bolts are drawn over it, white at the core with a blue glow */
  if (SKYS.flash > 0) {
    g.fillStyle = "rgba(225,232,255," + SKYS.flash * 0.2 + ")";
    g.fillRect(0, 0, w, h);
  }
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  SKYS.strikes.forEach(function (s) {
    if (s.lv <= 0.01) return;
    var gl = g.createRadialGradient(s.x, 0, 0, s.x, 0, h * 1.5);
    gl.addColorStop(0, "rgba(200,215,255," + s.lv * 0.5 + ")");
    gl.addColorStop(1, "rgba(200,215,255,0)");
    g.globalCompositeOperation = "lighter";
    g.fillStyle = gl;
    g.fillRect(0, 0, w, h);
    s.lines.forEach(function (l) {
      [
        [l.w * 5, "120,160,255", 0.3, 0],
        [l.w * 1.8, "210,225,255", 0.9, 10],
        [l.w * 0.8, "255,255,255", 1, 0],
      ].forEach(function (pass) {
        g.strokeStyle = "rgba(" + pass[1] + "," + Math.min(1, s.lv * pass[2]) + ")";
        g.lineWidth = pass[0];
        g.shadowColor = "rgba(140,180,255," + s.lv + ")";
        g.shadowBlur = pass[3] * 1.6;
        g.beginPath();
        l.pts.forEach(function (q, i) {
          if (i) g.lineTo(q[0], q[1]);
          else g.moveTo(q[0], q[1]);
        });
        g.stroke();
      });
    });
    g.globalCompositeOperation = "source-over";
  });
  g.restore();
}

/* The shapes things land on: the host's buttons, chips and tiles as rounded shapes (a stadium: two half circles and a straight middle, a circle when it is as wide as it is high, a flat top with rounded corners when it is taller than its radius), in the canvas's own coordinates. */
function skyShapes() {
  var host = SKYS.host,
    out = [];
  if (!host || !host.el) return out;
  var hr = host.el.getBoundingClientRect(),
    count = {};
  if (host.sel)
    [].forEach.call(host.el.querySelectorAll(host.sel), function (el) {
      var r = el.getBoundingClientRect(),
        cs = getComputedStyle(el);
      /* what a popup has scrolled out of view is measured too: it keeps its snow (skysurface.js) */
      if (r.width < 8 || r.height < 8 || cs.display === "none" || cs.visibility === "hidden") return;
      var half = Math.min(r.width, r.height) / 2,
        rad = cs.borderTopLeftRadius.indexOf("%") >= 0 ? half : Math.min(half, parseFloat(cs.borderTopLeftRadius) || 0),
        /* what the control is, so a redrawn header finds the same control again (and not the one that slid into its place): its name, else its kind and which of that kind it is */
        kind = String(el.className || "").split(" ")[0],
        name = el.getAttribute("aria-label") || el.getAttribute("title");
      count[kind] = (count[kind] || 0) + 1;
      out.push({ el: el, key: name ? "n:" + name : kind + "#" + count[kind], cx: r.left - hr.left + r.width / 2, cy: r.top - hr.top + r.height / 2, w: r.width, h: r.height, r: Math.max(1, rad) });
    });
  if (host.text)
    [].forEach.call(host.el.querySelectorAll(host.text), function (el, i) {
      var o = skyTextShape(el, hr);
      if (o) {
        o.key = "t:" + (el.id || i);
        out.push(o);
      }
    });
  return out;
}

/* Lines of text already measured, by their text, font, size and place. */
var SKYTEXT = { keys: [], map: {} };

/* A line of text as a shape snow can settle on (decision D-71): the text drawn in the element's own font on a canvas of its size, and for each pixel column the top and the bottom of its ink. Measured again only when the text, its font or its box changes. */
function skyTextShape(el, hr) {
  var text = el.textContent;
  if (!text || !text.trim()) return null;
  var range = document.createRange();
  range.selectNodeContents(el);
  var rr = range.getBoundingClientRect(),
    cs = getComputedStyle(el);
  if (rr.width < 4 || rr.height < 4 || cs.display === "none" || cs.visibility === "hidden") return null;
  var font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily,
    key = [text, font, cs.letterSpacing, Math.round(rr.width), Math.round(rr.height)].join("|"),
    prof = SKYTEXT.map[key];
  if (!prof) {
    /* drawn at twice the size, so the top of the ink is known to half a pixel: snow rests on it, not a pixel above it (D-73) */
    var S = 2,
      W = Math.ceil(rr.width) + 4,
      H = Math.ceil(rr.height) + 4,
      cv = document.createElement("canvas"),
      g;
    cv.width = W * S;
    cv.height = H * S;
    g = cv.getContext("2d");
    g.setTransform(S, 0, 0, S, 0, 0);
    g.fillStyle = "#000";
    /* each character where the browser put it, in its own font: the page's digits are tabular (each in a box of one width) and its letters spaced, which a canvas does not do, so a line drawn whole and stretched to width puts characters a few pixels left of where they are (D-73) */
    var walk = document.createTreeWalker(el, 4),
      one = document.createRange(),
      node;
    while ((node = walk.nextNode())) {
      var ps = getComputedStyle(node.parentElement),
        gap = parseFloat(ps.letterSpacing) || 0;
      g.font = ps.fontStyle + " " + ps.fontWeight + " " + ps.fontSize + " " + ps.fontFamily;
      for (var i = 0; i < node.data.length; ) {
        var n = node.data.codePointAt(i) > 0xffff ? 2 : 1,
          ch = node.data.substr(i, n);
        one.setStart(node, i);
        one.setEnd(node, i + n);
        i += n;
        var b = one.getBoundingClientRect();
        if (!ch.trim() || b.width <= 0) continue;
        var m = g.measureText(ch),
          asc = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || b.height * 0.8,
          desc = m.fontBoundingBoxDescent || m.actualBoundingBoxDescent || b.height * 0.2;
        g.fillText(ch, b.left - rr.left + 2 + (b.width - gap - m.width) / 2, b.top - rr.top + 2 + (b.height - (asc + desc)) / 2 + asc);
      }
    }
    var d = g.getImageData(0, 0, W * S, H * S).data,
      top = new Float32Array(W),
      bot = new Float32Array(W);
    for (var x = 0; x < W; x++) {
      top[x] = -1;
      bot[x] = -1;
      for (var sx = x * S; sx < (x + 1) * S; sx++)
        for (var y = 0; y < H * S; y++)
          if (d[(y * W * S + sx) * 4 + 3] > 110) {
            if (top[x] < 0 || y / S < top[x]) top[x] = y / S;
            bot[x] = Math.max(bot[x], y / S);
          }
    }
    prof = SKYTEXT.map[key] = { w: W, top: top, bot: bot };
    SKYTEXT.keys.push(key);
    if (SKYTEXT.keys.length > 24) delete SKYTEXT.map[SKYTEXT.keys.shift()];
  }
  var x0 = rr.left - hr.left - 2,
    y0 = rr.top - hr.top - 2;
  return { el: el, text: prof, x0: x0, y0: y0, cx: x0 + prof.w / 2, cy: y0 + (rr.height + 4) / 2, w: prof.w, h: rr.height + 4, r: 1 };
}

/* The shapes, measured again every half second, or at once when the host says they moved (a popup that scrolls). */
function skyShapesFresh(now) {
  if (SKYS.shapesStale || now >= SKYS.shapesAt) {
    SKYS.shapes = skyShapes();
    SKYS.shapesAt = now + 0.5;
    SKYS.shapesStale = false;
  }
}

/* The height the sky is drawn at, at least (px). */
var SKYH_MIN = 320;

/* Draws the sky behind: colours, stars, the moon or the sun, clouds, fog, what falls behind the controls, lightning. About 30 times a second. */
function skyDraw() {
  var cv = SKYS.cv,
    sc = SKYS.scene;
  if (!cv || !sc) return;
  var t0 = window.performance ? performance.now() : 0,
    dpr = Math.min(window.devicePixelRatio || 1, 2),
    w = cv.clientWidth,
    /* the sky is drawn at one height, taller than the header ever is (it only grows if the header does), and the header shows as much of it as it is tall: a header that opens or shuts reveals or hides sky instead of stretching it */
    h = Math.max(SKYS.stage || 0, SKYH_MIN, cv.parentNode.clientHeight);
  if (!w || !cv.parentNode.clientHeight) return;
  SKYS.stage = h;
  cv.style.height = h + "px";
  /* the canvas in front is as tall as the sky, except on a host that scrolls, where it is as tall as the content (skyScrollBox) */
  if (SKYS.top && !(SKYS.host && SKYS.host.scroll)) SKYS.top.style.height = h + "px";
  if (w !== SKYS.w || h !== SKYS.h) {
    SKYS.w = w;
    SKYS.h = h;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    skyStars(w, h);
    SKYS.shapesAt = 0;
  }
  var p = sc.p,
    g = cv.getContext("2d"),
    cols = skyColours(sc.elev, p),
    ds = skyClamp(SKYS.dt || 0, 0, 0.05);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  var gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, skyRgb(cols[0], 1));
  gr.addColorStop(1, skyRgb(cols[1], 1));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);

  var night = skySmooth(-2, -9, sc.elev),
    veil = (1 - skySmooth(0.55, 0.95, p.cloud)) * (1 - p.fog);
  if (night > 0.02 && veil > 0.05)
    SKYS.stars.forEach(function (s) {
      var tw = 0.6 + 0.4 * Math.sin(SKYS.t * s.sp + s.ph);
      g.fillStyle = "rgba(255,255,255," + night * veil * tw * 0.85 + ")";
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, 6.2832);
      g.fill();
    });
  skyShooting(g, w, h, ds, night * veil);

  var sun = skySun(sc.elev, w, h),
    sunUp = skySmooth(-5, 3, sc.elev);
  if (sunUp > 0 && p.sunVis > 0.01) skySunDraw(g, sun, sun.hs, sunUp * p.sunVis, 1 - skySmooth(3, 28, sc.elev), p.rays);
  if (sc.elev < -2) skyMoonDraw(g, w, h, skySmooth(-2, -8, sc.elev) * (1 - 0.85 * skySmooth(0.5, 0.95, p.cloud)) * (1 - 0.7 * p.fog));

  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "low";
  skyCloudsDraw(g, sc, w, h, ds, sun);
  /* fog fades everything behind it; what falls is drawn after, the far particles fainter in it */
  skyFogDraw(g, sc, w, h, ds, sun);
  skyFallDraw(g, sc, w, h, ds);
  skyStrikes(g, w, h, ds, p);
  if (window.performance) skyCost(performance.now() - t0);
}

/* How much is drawn: when a frame of the sky takes long (a slow wall tablet), fewer particles; when it is quick again, more. */
function skyCost(ms) {
  SKYS.cost = SKYS.cost ? SKYS.cost * 0.92 + ms * 0.08 : ms;
  if (SKYS.cost > 9) SKYS.q = Math.max(0.15, SKYS.q - 0.01);
  else if (SKYS.cost < 5) SKYS.q = Math.min(1, SKYS.q + 0.005);
}

/* One frame of every sky shown: the sky behind about 30 times a second, what is on and in front of the controls at every frame. A sky whose canvas has left the page is forgotten; while the wall screen has its sky (it covers the whole page), every other waits under it, else while the weather popup has its sky, the header's waits under it. */
function skyFrame(now) {
  SKYRAF = 0;
  Object.keys(SKYI).forEach(function (k) {
    var s = SKYI[k].s;
    if (!s.cv || !s.cv.isConnected) skyStop(k);
  });
  var over = SKYI.wall ? "wall" : SKYI.pop ? "pop" : "",
    any = false;
  Object.keys(SKYI).forEach(function (k) {
    var inst = SKYI[k],
      s = inst.s;
    if (s.still) return;
    any = true;
    if (over && k !== over) return;
    skyUse(inst);
    if (now - s.last >= 32) {
      s.dt = s.last ? Math.min((now - s.last) / 1000, 0.1) : 0;
      s.last = now;
      s.t += s.dt;
      skyDraw();
    }
    var dt = s.lastTop ? Math.min((now - s.lastTop) / 1000, 0.05) : 0;
    s.lastTop = now;
    s.tt += dt;
    skyDrawTop(dt);
  });
  if (any) SKYRAF = requestAnimationFrame(skyFrame);
}

/* Ends a sky (the header's when no name is given): its drops and front canvas go; the loop stops when no sky is left. */
function skyStop(key) {
  var inst = SKYI[key || "hdr"];
  if (!inst) return;
  skyUse(inst);
  skySurfaceReset();
  skyUnwatch();
  if (SKYS.top) SKYS.top.remove();
  SKYS.top = null;
  SKYS.cv = null;
  delete SKYI[inst.key];
  if (!Object.keys(SKYI).length && SKYRAF) {
    cancelAnimationFrame(SKYRAF);
    SKYRAF = 0;
  }
}

/* Shows a sky for a scene { m: the weather model (weather.js), elev: the sun's height } on a layer; it moves while it is shown and stands still with reduced motion.
   o.key names the sky ("hdr" by default); o.el is its host element (the layer's parent by default), o.sel the controls in it that things land on (the header's buttons, chips and tiles by default, "" none) and o.text the lines of text that snow settles on (the header's clock by default); o.front is the box the canvas of what lies on the controls goes in (the host by default); o.scroll says the host scrolls and o.front is inside its content, as tall as it is made (a popup): what lies on the cards is drawn there and scrolls with them; o.fresh says the snow on its controls starts from nothing instead of from what would have settled since the snow began (the weather popup, each time it opens: D-74). */
function skyShow(layer, scene, o) {
  o = o || {};
  skyUse(skyInstance(o.key || "hdr"));
  var cv = layer.querySelector("canvas");
  if (!cv) {
    cv = document.createElement("canvas");
    layer.appendChild(cv);
  }
  var hd = o.el || layer.parentNode;
  SKYS.host = { el: hd, sel: o.sel === undefined ? ".rnd, .hchip, .gb" : o.sel, text: o.text === undefined ? "#clk" : o.text, scroll: !!o.scroll, fresh: !!o.fresh };
  skyWatch(hd);
  if (!SKYS.top || !SKYS.top.isConnected) {
    SKYS.top = document.createElement("canvas");
    SKYS.top.className = "hskytop";
    (o.front || hd).appendChild(SKYS.top);
  }
  var p = skyScene(scene.m, scene.elev);
  SKYS.scene = { p: p, elev: scene.elev, m: scene.m };
  SKYS.cv = cv;
  /* the brighter the sky, the stronger the scrim behind the text */
  var cols = skyColours(scene.elev, p),
    lum = (cols[0][0] + cols[0][1] + cols[0][2] + cols[1][0] + cols[1][1] + cols[1][2]) / (6 * 255);
  layer.style.setProperty("--scrim", (0.04 + 0.24 * skyClamp(lum * 1.4, 0, 1)).toFixed(2));
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  SKYS.still = !!still;
  if (still) {
    skyDraw();
    skyDrawTop(0);
  } else if (!SKYRAF) SKYRAF = requestAnimationFrame(skyFrame);
}
