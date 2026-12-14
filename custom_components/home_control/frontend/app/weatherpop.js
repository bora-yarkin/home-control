/* The weather popup (decisions D-65, D-68, D-71): the header's weather item opens it. What it is now, the details the entity gives, the next 7 days and the service's attribution; the daily forecast is subscribed to only while the popup is open. Any weather integration; entity text is drawn as text. */

POPUP_DEFS["weather"] = function (id) {
  return {
    title: _T("wx_title"),
    icon: "bright",
    build: function (b) {
      wxPopup(b, id);
    },
  };
};

/* The header's weather item opens the popup of its entity (not while the page is edited); the item looks as it did. */
function weatherTap(el, it) {
  el.classList.add("tap");
  el.setAttribute("role", "button");
  el.setAttribute("tabindex", "0");
  function open(ev) {
    if (editing()) return;
    var id = it.id || firstWeather();
    if (!id || !S(id)) return;
    ev.preventDefault();
    ev.stopPropagation();
    showPopup("weather:" + id, false);
  }
  el.addEventListener("click", open);
  el.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" || ev.key === " ") open(ev);
  });
}

/* A number in the dashboard's language ("12,5" in Turkish), without thousands separators (a pressure reads 1016 hPa). */
function wxFmt(v, digits) {
  return Number(v).toLocaleString(LOC(), { maximumFractionDigits: digits === undefined ? 1 : digits, useGrouping: false });
}

function wxPct(v) {
  return (Number(v) / 100).toLocaleString(LOC(), { style: "percent", maximumFractionDigits: 0 });
}

function wxDeg(v) {
  return Math.round(Number(v)) + "°";
}

/* The details of now, each only when the entity gives it: [name, value, line under it]. */
function wxDetails(id) {
  var a = A(id) || {},
    out = [],
    n = function (k) {
      return wxNum(a[k]);
    },
    unit = function (k) {
      var u = wxUnit(id, k);
      return u ? " " + u : "";
    };
  if (n("humidity") !== null) out.push([_T("wx_humidity"), wxPct(n("humidity"))]);
  if (n("dew_point") !== null) out.push([_T("wx_dew"), wxDeg(n("dew_point"))]);
  if (n("pressure") !== null) out.push([_T("wx_pressure"), wxFmt(n("pressure"), 0) + unit("pressure_unit")]);
  if (n("wind_speed") !== null) {
    var b = wxBearing(a.wind_bearing);
    out.push([
      _T("wx_wind"),
      wxFmt(n("wind_speed"), 0) + unit("wind_speed_unit") + (b === null ? "" : " " + wxCompass(b)),
      n("wind_gust_speed") !== null ? _T("wx_gusts", { x: wxFmt(n("wind_gust_speed"), 0) + unit("wind_speed_unit") }) : "",
    ]);
  }
  if (n("cloud_coverage") !== null) out.push([_T("wx_clouds"), wxPct(n("cloud_coverage"))]);
  if (n("uv_index") !== null) out.push([_T("wx_uv"), wxFmt(n("uv_index"), 0) + " · " + wxUvWord(n("uv_index"))]);
  if (n("visibility") !== null) out.push([_T("wx_visibility"), wxFmt(n("visibility")) + unit("visibility_unit")]);
  if (n("ozone") !== null) out.push([_T("wx_ozone"), wxFmt(n("ozone"), 0)]);
  return out;
}

/* The next days of a daily forecast: today and the 5 after it (6 at most, the owner's choice: D-73), each with its low and high placed on the week's range (0 to 1). */
function wxDays(list, now) {
  var start = new Date(now === undefined ? Date.now() : now);
  start.setHours(0, 0, 0, 0);
  var days = (Array.isArray(list) ? list : [])
    .filter(function (f) {
      var t = f && Date.parse(f.datetime);
      return isFinite(t) && t >= start.getTime() - 3600000 && wxNum(f.temperature) !== null;
    })
    .slice(0, 6)
    .map(function (f) {
      var hi = wxNum(f.temperature),
        lo = wxNum(f.templow);
      return { f: f, t: Date.parse(f.datetime), hi: hi, lo: lo === null ? hi : Math.min(lo, hi) };
    });
  var min = Math.min.apply(null, days.map(function (d) { return d.lo; })),
    max = Math.max.apply(null, days.map(function (d) { return d.hi; })),
    span = max - min || 1;
  days.forEach(function (d) {
    d.from = wxClamp((d.lo - min) / span, 0, 1);
    d.to = wxClamp((d.hi - min) / span, 0, 1);
  });
  return days;
}

function wxDayName(t, now) {
  var d = new Date(t),
    n = new Date(now === undefined ? Date.now() : now);
  if (d.toDateString() === n.toDateString()) return _T("wx_today");
  return d.toLocaleDateString(LOC(), { weekday: "short" });
}

/* The next hours of an hourly forecast, from the hour now: at most 24. */
function wxHours(list, now) {
  var from = (now === undefined ? Date.now() : now) - 3600000;
  return (Array.isArray(list) ? list : [])
    .filter(function (f) {
      var t = f && Date.parse(f.datetime);
      return isFinite(t) && t > from && wxNum(f.temperature) !== null;
    })
    .slice(0, 24);
}

/* The sky of the popup: the header's sky, behind the whole popup (its own sky in sky.js, "pop"), pinned to the top of the popup while its content scrolls, as tall as the popup is. What settles on its cards and falls off them is on a layer above the content and part of it, as tall as the content, so it scrolls with the cards (decisions D-71, D-72). */
function wxPopupSky(sh) {
  var pin = mk("div", "wxpin"),
    layer = mk("div", "wxsky"),
    front = mk("div", "wxfront");
  pin.appendChild(layer);
  sh.insertBefore(front, sh.firstChild);
  sh.insertBefore(pin, sh.firstChild);
  sh.classList.add("wxsheet");
  function size() {
    layer.style.height = sh.clientHeight + "px";
  }
  size();
  var ro = typeof ResizeObserver === "function" ? new ResizeObserver(size) : null;
  if (ro) ro.observe(sh);
  /* the cards move as the popup scrolls: their snow moves with them */
  sh.addEventListener("scroll", function () {
    if (SKYI.pop) SKYI.pop.s.shapesStale = true;
  });
  return {
    layer: layer,
    show: function (m, elev) {
      if (!m || PREFS.sky === false) {
        layer.classList.remove("on");
        skyStop("pop");
        return;
      }
      layer.classList.add("on");
      /* snow settles on the cards, the round buttons and the icon by the title, and the temperature; each opening starts with none (D-74) */
      skyShow(layer, { m: m, elev: elev }, { key: "pop", el: sh, sel: ".wxhours, .wxdays, .wxgrid .gb, .sh-h .rnd, .sh-t .ic", text: ".wxnt b", front: front, scroll: true, fresh: true });
    },
    stop: function () {
      if (ro) ro.disconnect();
      skyStop("pop");
    },
  };
}

function wxSunElev(cond) {
  var sun = S("sun.sun") ? A("sun.sun") : null,
    now = new Date(),
    hour = now.getHours() + now.getMinutes() / 60,
    elev = sun && typeof sun.elevation === "number" ? sun.elevation : 55 * Math.sin((Math.PI * (hour - 6)) / 12);
  return cond === "clear-night" ? Math.min(elev, -10) : elev;
}

function wxPopup(b, id) {
  var nowBox = mk("div", "wxnow"),
    hoursSep = sep(_T("wx_hours"), "clock"),
    hours = mk("div", "wxhours pane"),
    days = mk("div", "wxdays pane"),
    grid = mk("div", "grid3 wxgrid"),
    src = mk("div", "wxsrc"),
    key = null,
    daily = null,
    hourly = null,
    sky = b.parentNode ? wxPopupSky(b.parentNode) : null;
  b.appendChild(nowBox);
  b.appendChild(hoursSep);
  b.appendChild(hours);
  b.appendChild(sep(_T("wx_days"), "clock"));
  b.appendChild(days);
  b.appendChild(sep(_T("wx_details"), "info"));
  b.appendChild(grid);
  b.appendChild(src);

  function paintNow() {
    var st = S(id);
    if (!st) return;
    var sig = JSON.stringify([st.state, st.attributes, daily && daily[0], hourly && hourly[0], S("sun.sun") && V_("sun.sun")]);
    if (sig === key) return;
    key = sig;
    var a = st.attributes || {},
      night = S("sun.sun") ? V_("sun.sun") === "below_horizon" : false,
      today = daily && wxDays(daily)[0],
      t = wxNum(a.temperature),
      feels = wxNum(a.apparent_temperature);
    nowBox.innerHTML = "";
    var txt = mk("div", "wxnt", "<b></b><span class='wxc'></span><span class='wxs'></span>");
    txt.querySelector("b").textContent = t === null ? "–" : wxDeg(t);
    txt.querySelector(".wxc").textContent = wxWord(st.state);
    var bits = [];
    if (today && today.lo !== today.hi) bits.push(_T("wx_high_low", { h: wxDeg(today.hi), l: wxDeg(today.lo) }));
    if (feels !== null) bits.push(_T("wx_feels", { x: wxDeg(feels) }));
    txt.querySelector(".wxs").textContent = bits.join(" · ");
    nowBox.appendChild(txt);
    nowBox.appendChild(wxIcon(st.state, night));
    grid.innerHTML = "";
    wxDetails(id).forEach(function (r) {
      var tile = mk("div", "gb pane", "<b></b><span></span>");
      tile.firstChild.textContent = r[1];
      tile.lastChild.textContent = r[0];
      if (r[2]) tile.appendChild(mk("i", "wxsub")).textContent = r[2];
      grid.appendChild(tile);
    });
    grid.style.display = grid.children.length ? "" : "none";
    grid.previousSibling.style.display = grid.children.length ? "" : "none";
    src.textContent = typeof a.attribution === "string" ? a.attribution.slice(0, 200) : "";
    if (sky) sky.show(wxModel(id, hourly, Date.now()), wxSunElev(st.state));
  }

  /* the next 24 hours, a strip that scrolls sideways: the hour, its sky, the temperature, and the chance (or amount) of rain or snow when there is any */
  function paintHours(list, err) {
    hours.innerHTML = "";
    if (err || !list) {
      hours.appendChild(hintRow(_T(err ? "wx_failed" : "wx_loading")));
      return;
    }
    var rows = wxHours(list),
      pu = wxUnit(id, "precipitation_unit");
    if (!rows.length) {
      hours.appendChild(hintRow(_T("wx_no_hourly")));
      return;
    }
    rows.forEach(function (f, i) {
      var c = mk("div", "wxh", "<span class='wxht'></span><span class='wxhic'></span><b></b><span class='wxhp'></span>"),
        pp = wxNum(f.precipitation_probability),
        mm = wxNum(f.precipitation),
        night = f.is_daytime === false || f.condition === "clear-night";
      c.querySelector(".wxht").textContent = i === 0 ? _T("wx_now") : tfmt(new Date(f.datetime), { hour: "numeric" });
      c.querySelector(".wxhic").appendChild(wxIcon(f.condition, night));
      c.querySelector("b").textContent = wxDeg(wxNum(f.temperature));
      c.querySelector(".wxhp").textContent = pp !== null && pp > 0 ? wxPct(pp) : mm !== null && mm > 0 ? wxFmt(mm) + (pu ? " " + pu : "") : "";
      hours.appendChild(c);
    });
  }

  function paintDays(list, err) {
    days.innerHTML = "";
    if (err || !list) {
      days.appendChild(hintRow(_T(err ? "wx_failed" : "wx_loading")));
      return;
    }
    var rows = wxDays(list),
      pu = wxUnit(id, "precipitation_unit");
    if (!rows.length) {
      days.appendChild(hintRow(_T("wx_no_daily")));
      return;
    }
    rows.forEach(function (d) {
      var r = mk("div", "wxday", "<span class='wxdn'></span><span class='wxdi'></span><span class='wxdp'></span><span class='wxlo'></span><span class='wxbar'><i></i></span><span class='wxhi'></span>"),
        p = wxNum(d.f.precipitation),
        pp = wxNum(d.f.precipitation_probability),
        wet = [];
      r.querySelector(".wxdn").textContent = wxDayName(d.t);
      r.querySelector(".wxdi").appendChild(wxIcon(d.f.condition, false));
      if (p !== null && p > 0) wet.push(wxFmt(p) + (pu ? " " + pu : ""));
      if (pp !== null && pp > 0) wet.push(wxPct(pp));
      r.querySelector(".wxdp").textContent = wet.join(" · ");
      r.querySelector(".wxlo").textContent = wxDeg(d.lo);
      r.querySelector(".wxhi").textContent = wxDeg(d.hi);
      var bar = r.querySelector(".wxbar i");
      bar.style.left = (d.from * 100).toFixed(1) + "%";
      bar.style.width = Math.max(4, (d.to - d.from) * 100).toFixed(1) + "%";
      days.appendChild(r);
    });
  }

  var stops = [];
  if (wxOffers(id, "hourly")) {
    paintHours(null);
    stops.push(
      wxForecast(id, "hourly", function (list, err) {
        hourly = list;
        paintHours(list, err);
        key = null;
        paintNow();
      })
    );
  } else {
    hoursSep.style.display = "none";
    hours.style.display = "none";
  }
  if (wxOffers(id, "daily")) {
    paintDays(null);
    stops.push(
      wxForecast(id, "daily", function (list, err) {
        daily = list;
        paintDays(list, err);
        key = null;
        paintNow();
      })
    );
  } else days.appendChild(hintRow(_T("wx_no_daily")));
  paintNow();
  reg(paintNow);
  /* the forecasts and the sky end when the popup closes or another one opens in its place */
  STOPS.sheet = function () {
    stops.forEach(function (f) {
      f();
    });
    if (sky) sky.stop();
  };
}
