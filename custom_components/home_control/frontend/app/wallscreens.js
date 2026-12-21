/* The wall screens (decision D-79): screen protection (where the content stands and how dim it is drawn, as pure functions of the time) and the five
   screens drawn into the wall layer. wall.js decides when the wall screen shows and calls wallBuild. */

/* ---- screen protection ---- */

/* The six places the content stands in turn (top left, top right, bottom right, bottom left, top centre, bottom centre): each is used as often as the
   others, so no pixel is lit in one place for hours. */
var WALL_SPOTS = ["tl", "tr", "br", "bl", "tc", "bc"];
var WALL_MOVE_MS = 240000;
var WALL_DRIFT_MS = 60000;

/* Where each spot puts the content, as fractions of the free space across and down. */
var WALL_SPOT_AT = { tl: [0, 0], tr: [1, 0], br: [1, 1], bl: [0, 1], tc: [0.5, 0], bc: [0.5, 1] };

/* The brightness button's four places, in px from the bottom-right corner (towards the inside of the screen), all within 24 px of it. */
var WALL_BUTTON_OFFSETS = [
  { x: 0, y: 0 },
  { x: -18, y: -6 },
  { x: -6, y: -18 },
  { x: -16, y: -16 },
];

/* A whole number's remainder that is never negative, so a clock before 1970 still picks a place. */
function wallMod(n, m) {
  return ((n % m) + m) % m;
}

/* The spot the content stands at, at time t (ms): the next of the six every 4 minutes. */
function wallSpotAt(t) {
  return WALL_SPOTS[wallMod(Math.floor(t / WALL_MOVE_MS), WALL_SPOTS.length)];
}

/* The few pixels the content drifts by between moves: a new place every minute, never the last one, within ±12 px each way. Stepping by 7 and 11
   through the 25 places of each axis visits them all and never stays. */
function wallDriftAt(t) {
  var m = Math.floor(t / WALL_DRIFT_MS);
  return { x: wallMod(m * 7, 25) - 12, y: wallMod(m * 11 + 8, 25) - 12 };
}

/* Where the brightness button sits, from its place in the bottom-right corner: one of four, changing every 4 minutes. */
function wallButtonOffsetAt(t) {
  var o = WALL_BUTTON_OFFSETS[wallMod(Math.floor(t / WALL_MOVE_MS), WALL_BUTTON_OFFSETS.length)];
  return { x: o.x, y: o.y };
}

/* How dim the wall is drawn: the colour of text and icons (never white), the most a photo shows (opacity) and the sky's brightness; darker at night. */
function wallGreys(night) {
  return night ? { text: "#6e6e6e", photo: 0.35, sky: 0.7 } : { text: "#9a9a9a", photo: 0.55, sky: 0.7 };
}

/* ---- the screens ---- */

/* Where each photo zooms towards while it shows (a slow pan and zoom, so no edge of a photo stays put): one of four, the next every 30 s. */
var WALL_PAN = ["20% 30%", "80% 70%", "75% 25%", "25% 75%"];

/* Whether a weather entity is there and says something: one that was deleted, or is unavailable or unknown, cannot draw a screen. */
function wallWeatherOk(id) {
  var st = id ? S(id) : null;
  return !!(st && st.state !== "unavailable" && st.state !== "unknown");
}

/* The weather entity the wall shows: the device's choice while it works, else the first weather entity that works, else none. (firstWeather gives the
   first one even when it is unavailable, so the list is read here.) */
function wallWeatherId(settings) {
  var chosen = settings && settings.weather;
  if (chosen && wallWeatherOk(chosen)) return chosen;
  var h = H(),
    ids = h && h.states ? Object.keys(h.states) : [];
  for (var i = 0; i < ids.length; i++) if (ids[i].indexOf("weather.") === 0 && wallWeatherOk(ids[i])) return ids[i];
  return null;
}

/* The screen drawn: the device's choice, unless what it needs is missing. A photo screen with no photos on is the clock; the weather screen with no
   weather is the clock; photos with the forecast and no weather are photos with the clock. */
function wallScreenFor(settings, photosOn, weatherId) {
  var s = settings && WALL_SCREENS.indexOf(settings.screen) >= 0 ? settings.screen : "clock";
  if (s.indexOf("photos") === 0 && !(photosOn > 0)) return "clock";
  if (s === "weather" && !weatherId) return "clock";
  if (s === "photos_clock_forecast" && !weatherId) return "photos_clock";
  return s;
}

/* A new element of a tag and classes, added at the end of a parent. */
function wallAdd(parent, tag, cls) {
  return parent.appendChild(mk(tag, cls));
}

/* A clock's text split into the time and the AM/PM word that a 12-hour clock puts before or after it ("10:35 PM", "오후 10:35"), so the
   large time stays on one line and the word is drawn small beside it. A 24-hour clock has no word. */
function wallClockParts(text) {
  var m = /^([^0-9]*?)\s*([0-9][0-9:.\s]*[0-9])\s*([^0-9]*)$/.exec(String(text));
  if (!m) return { time: String(text), period: "" };
  return { time: m[2], period: (m[1] + " " + m[3]).trim() };
}

/* A text set only when it changes, so the sky does not measure the screen again for nothing. */
function wallText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

/* Draws a screen (from wallScreenFor) into the wall layer `el`: the photos or the sky behind, and the block with the clock, the date and the weather in
   front, which screen protection moves among the spots and draws grey. The forecasts are wanted only while the screen shows. tick(now) is called every
   second by wall.js; stop() ends the sky, the forecasts and the photo timer, and nothing is drawn after it. */
function wallBuild(el, screen, settings) {
  var protect = !settings || settings.protect !== false,
    wid = screen === "clock" || screen === "weather" || screen === "photos_clock_forecast" ? wallWeatherId(settings) : null,
    photos = screen.indexOf("photos") === 0 ? wallActive() : [],
    parts = {},
    fc = { daily: null, hourly: null, n: 0 },
    shown = {},
    stops = [],
    photoTimer = 0,
    stopped = false,
    lastNow = null,
    box = null,
    main = null;

  el.classList.add("wall-" + screen);
  el.classList.toggle("wall-protect", protect);
  if (photos.length) {
    parts.ph = wallAdd(el, "div", "wall-ph");
    parts.img = wallAdd(parts.ph, "img");
    parts.img.alt = "";
  }
  if (screen === "weather") parts.sky = wallAdd(el, "div", "wall-sky");
  if (screen !== "photos") {
    box = wallAdd(wallAdd(el, "div", "wall-stage"), "div", "wall-c");
    main = wallAdd(box, "div", "wall-main");
    var timeRow = wallAdd(main, "div", "wall-tr");
    parts.time = wallAdd(timeRow, "div", "wall-t");
    parts.ap = wallAdd(timeRow, "div", "wall-ap");
    parts.date = wallAdd(main, "div", "wall-d");
  }
  if (screen === "clock") parts.line = wallAdd(main, "div", "wall-w");
  if (screen === "weather") {
    parts.now = wallAdd(main, "div", "wall-now");
    var fx = wallAdd(box, "div", "wall-fx");
    if (wxOffers(wid, "hourly")) parts.hours = wallAdd(fx, "div", "wall-card wall-hours");
    if (wxOffers(wid, "daily")) parts.days = wallAdd(fx, "div", "wall-card wall-days");
    /* what settles on the cards is drawn above everything */
    parts.front = wallAdd(el, "div", "wall-front");
  }
  if (screen === "photos_clock_forecast") parts.strip = wallAdd(box, "div", "wall-card wall-fc");
  ["hours", "days", "strip"].forEach(function (k) {
    if (parts[k]) parts[k].hidden = true;
  });

  /* a forecast (daily, hourly) wanted while the screen shows, shared with anything else that shows it (wxForecast) */
  function want(type) {
    if (!wid || !wxOffers(wid, type)) return;
    stops.push(
      wxForecast(wid, type, function (list) {
        if (stopped) return;
        fc[type] = list;
        fc.n++;
        paintWeather(lastNow === null ? Date.now() : lastNow);
      })
    );
  }

  /* text and photos grey (greyer at night) and the sky darker, with protection; without it the wall keeps its own colours */
  function shade(night) {
    if (!protect || shown.night === night) return;
    shown.night = night;
    var g = wallGreys(night);
    el.style.setProperty("--wall-ink", g.text);
    el.style.setProperty("--wall-photo", String(g.photo));
    if (parts.sky) parts.sky.style.filter = parts.front.style.filter = "brightness(" + g.sky + ")";
  }

  /* the block at its spot, by fractions of the free space (the place across the screen less the block's own size), plus the minute's drift; without
     protection in the middle, still */
  function place(now) {
    var spot = protect ? wallSpotAt(now) : "",
      at = protect ? WALL_SPOT_AT[spot] : [0.5, 0.5],
      d = protect ? wallDriftAt(now) : { x: 0, y: 0 },
      key = spot + ":" + d.x + "," + d.y;
    if (shown.place === key) return;
    shown.place = key;
    box.dataset.spot = spot;
    box.style.left = at[0] * 100 + "%";
    box.style.top = at[1] * 100 + "%";
    box.style.transform = "translate(calc(" + -at[0] * 100 + "% + " + d.x + "px), calc(" + -at[1] * 100 + "% + " + d.y + "px))";
  }

  /* a photo every 30 s: the one shown fades out (still zooming), then the next one is put in from its start, zooming towards the next point, and fades
     in once it has loaded. With protection a single photo goes through the same every 30 s, so its zoom keeps moving; without it, it stays still. */
  function photo(now) {
    var step = Math.floor(now / 30000),
      i = wallMod(step, photos.length),
      key = protect ? step : i,
      img = parts.img,
      first = shown.photo === undefined;
    if (shown.photo === key) return;
    shown.photo = key;
    img.classList.add("out");
    clearTimeout(photoTimer);
    photoTimer = setTimeout(
      function () {
        img.classList.remove("in", "out");
        /* the zoom starts again from nothing for the next photo: the browser takes the reset before the photo comes in */
        void img.offsetWidth;
        img.onload = function () {
          if (!stopped) img.classList.add("in");
        };
        img.style.transformOrigin = WALL_PAN[wallMod(step, WALL_PAN.length)];
        img.src = photos[i];
      },
      first ? 0 : 1500
    );
  }

  /* now, as in the weather popup: the temperature, the condition, today's high and low, how it feels, and its icon */
  function paintNow(st, now) {
    var nb = parts.now;
    nb.textContent = "";
    if (!st) return;
    var a = st.attributes || {},
      t = wxNum(a.temperature),
      feels = wxNum(a.apparent_temperature),
      today = fc.daily && wxDays(fc.daily, now)[0],
      txt = wallAdd(nb, "div", "wxnt"),
      bits = [];
    wallAdd(txt, "b").textContent = t === null ? "–" : wxDeg(t);
    wallAdd(txt, "span", "wxc").textContent = wxWord(st.state);
    if (today && today.lo !== today.hi) bits.push(_T("wx_high_low", { h: wxDeg(today.hi), l: wxDeg(today.lo) }));
    if (feels !== null) bits.push(_T("wx_feels", { x: wxDeg(feels) }));
    wallAdd(txt, "span", "wxs").textContent = bits.join(" · ");
    nb.appendChild(wxIcon(st.state, isNight()));
  }

  /* the next hours as in the weather popup: the hour, its sky, the temperature, and the chance or amount of rain or snow when there is any */
  function paintHours(now) {
    var rows = wxHours(fc.hourly, now).slice(0, 8),
      pu = wxUnit(wid, "precipitation_unit");
    parts.hours.textContent = "";
    parts.hours.hidden = !rows.length;
    rows.forEach(function (f, i) {
      var c = wallAdd(parts.hours, "div", "wxh"),
        pp = wxNum(f.precipitation_probability),
        mm = wxNum(f.precipitation),
        night = f.is_daytime === false || f.condition === "clear-night";
      wallAdd(c, "span", "wxht").textContent = i === 0 ? _T("wx_now") : tfmt(new Date(f.datetime), { hour: "numeric" });
      wallAdd(c, "span", "wxhic").appendChild(wxIcon(f.condition, night));
      wallAdd(c, "b").textContent = wxDeg(wxNum(f.temperature));
      wallAdd(c, "span", "wxhp").textContent = pp !== null && pp > 0 ? wxPct(pp) : mm !== null && mm > 0 ? wxFmt(mm) + (pu ? " " + pu : "") : "";
    });
  }

  /* the next days as in the weather popup: the day, its sky, rain, the low, the week's range and the high */
  function paintDays(now) {
    var rows = wxDays(fc.daily, now),
      pu = wxUnit(wid, "precipitation_unit");
    parts.days.textContent = "";
    parts.days.hidden = !rows.length;
    rows.forEach(function (d) {
      var r = wallAdd(parts.days, "div", "wxday"),
        p = wxNum(d.f.precipitation),
        pp = wxNum(d.f.precipitation_probability),
        wet = [];
      if (p !== null && p > 0) wet.push(wxFmt(p) + (pu ? " " + pu : ""));
      if (pp !== null && pp > 0) wet.push(wxPct(pp));
      wallAdd(r, "span", "wxdn").textContent = wxDayName(d.t, now);
      wallAdd(r, "span", "wxdi").appendChild(wxIcon(d.f.condition, false));
      wallAdd(r, "span", "wxdp").textContent = wet.join(" · ");
      wallAdd(r, "span", "wxlo").textContent = wxDeg(d.lo);
      var bar = wallAdd(wallAdd(r, "span", "wxbar"), "i");
      bar.style.left = (d.from * 100).toFixed(1) + "%";
      bar.style.width = Math.max(4, (d.to - d.from) * 100).toFixed(1) + "%";
      wallAdd(r, "span", "wxhi").textContent = wxDeg(d.hi);
    });
  }

  /* the small strip beside the clock: the temperature now, then the next four days with their sky, high and low */
  function paintStrip(st, now) {
    var strip = parts.strip;
    strip.textContent = "";
    strip.hidden = !st;
    if (!st) return;
    var t = wxNum((st.attributes || {}).temperature),
      cur = wallAdd(strip, "div", "wall-fd wall-fnow"),
      today = new Date(now).toDateString();
    wallAdd(cur, "span").textContent = _T("wx_now");
    cur.appendChild(wxIcon(st.state, isNight()));
    wallAdd(cur, "b").textContent = t === null ? "–" : wxDeg(t);
    wxDays(fc.daily, now)
      .filter(function (d) {
        return new Date(d.t).toDateString() !== today;
      })
      .slice(0, 4)
      .forEach(function (d) {
        var c = wallAdd(strip, "div", "wall-fd");
        wallAdd(c, "span").textContent = wxDayName(d.t, now);
        c.appendChild(wxIcon(d.f.condition, false));
        wallAdd(c, "b").textContent = wxDeg(d.hi);
        wallAdd(c, "span", "wall-lo").textContent = wxDeg(d.lo);
      });
  }

  /* the live sky across the screen, as in the weather popup but under its own key; none when the sky is switched off or the weather says nothing */
  function paintSky(st, now) {
    var m = st ? wxModel(wid, fc.hourly, now) : null,
      meta = (typeof UI === "object" && UI && UI.meta) || {};
    if (!m || PREFS.sky === false || meta.sky === false) {
      parts.sky.classList.remove("on");
      skyStop("wall");
      return;
    }
    parts.sky.classList.add("on");
    skyShow(parts.sky, { m: m, elev: wxSunElev(st.state) }, { key: "wall", el: el, sel: ".wall-card", text: ".wall-t", front: parts.front });
  }

  /* everything that comes from the weather, drawn again only when the entity, a forecast, the hour or the sun has changed */
  function paintWeather(now) {
    var st = wallWeatherOk(wid) ? S(wid) : null,
      sig = JSON.stringify([st && st.state, st && st.attributes, fc.n, Math.floor(now / 3600000), new Date(now).toDateString(), V_("sun.sun")]);
    if (sig === shown.weather) return;
    shown.weather = sig;
    if (parts.line) {
      var t = st ? wxNum((st.attributes || {}).temperature) : null;
      wallText(parts.line, t === null ? "" : wxDeg(t) + " · " + wxWord(st.state));
    }
    if (parts.now) paintNow(st, now);
    if (parts.hours) paintHours(now);
    if (parts.days) paintDays(now);
    if (parts.strip) paintStrip(st, now);
    if (parts.sky) paintSky(st, now);
  }

  /* the screen at time `now` (ms): the greys, the clock, the spot, the photo and the weather */
  function tick(now) {
    if (stopped) return;
    lastNow = now;
    var d = new Date(now);
    shade(!!isNight());
    if (parts.time) {
      var clock = wallClockParts(tfmt(d, { hour: "numeric", minute: "2-digit" }));
      wallText(parts.time, clock.time);
      wallText(parts.ap, clock.period);
      parts.ap.hidden = !clock.period;
      wallText(parts.date, d.toLocaleDateString(LOC(), { weekday: "long", day: "numeric", month: "long" }));
    }
    if (box) place(now);
    if (photos.length) photo(now);
    if (wid) paintWeather(now);
  }

  if (screen === "weather") {
    want("hourly");
    want("daily");
  } else if (screen === "photos_clock_forecast") want("daily");
  tick(Date.now());

  return {
    tick: tick,
    stop: function () {
      if (stopped) return;
      stopped = true;
      clearTimeout(photoTimer);
      stops.forEach(function (f) {
        f();
      });
      if (parts.sky) skyStop("wall");
    },
  };
}
