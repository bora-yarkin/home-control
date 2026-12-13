/* The page header: weather, people, lights, clock, greeting and its settings. */

/* Header items: weather, who is home, lights on, or any sensor reading. The list, size and greeting are edited in Settings, Names and header. */
var HCOND = {
  sunny: [_T("sky_sunny"), "bright"],
  "clear-night": [_T("sky_clear"), "moon"],
  cloudy: [_T("sky_cloudy"), "info"],
  partlycloudy: [_T("sky_partly_cloudy"), "info"],
  rainy: [_T("sky_rain"), "drop"],
  pouring: [_T("sky_heavy_rain"), "drop"],
  "lightning-rainy": [_T("sky_storm"), "drop"],
  lightning: [_T("sky_storm"), "info"],
  snowy: [_T("sky_snow"), "info"],
  "snowy-rainy": [_T("sky_sleet"), "drop"],
  fog: [_T("sky_fog"), "info"],
  hail: [_T("sky_hail"), "drop"],
  windy: [_T("sky_windy"), "info"],
  "windy-variant": [_T("sky_windy"), "info"],
  exceptional: [_T("sky_alert"), "info"],
};

function firstWeather() {
  var h = H();
  if (!h) return "";
  var ks = Object.keys(h.states).filter(function (k) {
    return k.indexOf("weather.") === 0;
  });
  return ks[0] || "";
}

function hdrItem(it) {
  if (it.k === "weather") {
    var id = it.id || firstWeather();
    if (!id || !S(id)) return null;
    var c = HCOND[V_(id)] || [cap(String(V_(id)).replace(/[-_]/g, " ")), "info"],
      a = A(id),
      t = typeof a.temperature === "number" ? Math.round(a.temperature) + "°" : "";
    return { i: c[1], t: (t ? t + " · " : "") + c[0] };
  }
  if (it.k === "people") {
    var h = H();
    if (!h) return null;
    var ps = Object.keys(h.states).filter(function (k) {
      return k.indexOf("person.") === 0;
    });
    if (!ps.length) return null;
    var home = ps
      .filter(function (k) {
        return h.states[k].state === "home";
      })
      .map(function (k) {
        return String(A(k).friendly_name || k).split(" ")[0];
      });
    return {
      i: "home",
      t:
        home.length === ps.length
          ? _T("everyone_home")
          : home.length
            ? home.length <= 2
              ? _T("home_2", { x: home.join(", ") })
              : _T("people_home", { x: home.length })
            : _T("nobody_home"),
    };
  }
  if (it.k === "lights") {
    var n = countOn(lightUnits(allLights()));
    return { i: "lights", t: n ? _T("lights_on", { x: n }) : _T("lights_off") };
  }
  if (it.k === "alerts") return alertList().length ? { i: "alert", t: alertText() } : null;
  if (it.k === "entity") {
    if (!it.id || !S(it.id)) return null;
    return { i: sensorIcon(it.id), t: (it.l || entName(it.id)) + " " + readText(it.id) };
  }
  return null;
}

function greeting() {
  var h = new Date().getHours(),
    u = H() && H().user && H().user.name;
  return (
    (h < 5
      ? _T("good_night")
      : h < 12
        ? _T("good_morning")
        : h < 18
          ? _T("good_afternoon")
          : _T("good_evening")) + (u ? ", " + String(u).split(" ")[0] : "")
  );
}

var HDRC = [];

/* The clock is shown unless it is turned off. */
function hdrClockShown(mt) {
  return mt.clock !== false;
}

/* An item is shown unless it has been turned off. */
function hdrShown(it) {
  return it.show !== false;
}

/* The status tiles of the open page (its own list, set in the header's settings: decision D-27) as a row of the header. The row changes with the page, and a page with no status tiles keeps the short header. It is independent of the page's own Status
   section, whose tiles are devices. */
var HSTF = [];

/* Builds the row for the open page; without force it keeps the row when the page and its tiles are the same. */
/* The header's height slides whenever it changes, whatever the cause: the status row coming or going, a room name that fits on one line or needs two. A caller takes the height the header has (hdrBegin: any slide in progress is ended, so the next measure is the natural height), changes the header, then hdrGlide eases from the old height to the new one, clipped by the header, while the page below follows. */
function hdrBegin(hd) {
  hd = hd || document.querySelector(".hdr");
  if (!hd) return 0;
  var from = hd.getBoundingClientRect().height;
  /* ended now, not when the browser gets round to saying so: what follows must find the row that was going already gone */
  if (hd._hdone) hd._hdone();
  return from;
}

function hdrGlide(hd, from) {
  hd = hd || document.querySelector(".hdr");
  if (!hd) return;
  var closing = hd._hclose,
    opening = hd._hopen;
  hd._hclose = hd._hopen = null;
  /* a status row that is going away stays in place while the header closes over it, but is not part of the height it closes to */
  if (closing) closing.style.display = "none";
  var to = hd.getBoundingClientRect().height;
  if (closing) closing.style.display = "";
  var drop = function () {
    if (closing) hdrStatusDrop(closing);
  };
  if (!from || Math.abs(from - to) < 1 || !hd.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    drop();
    return;
  }
  /* The end state is held (fill) until the row that went is removed: without that the header would be drawn once at its old height again, showing the top of the row for a moment. The row fades with the slide, in as the header opens and out as it closes. */
  var opt = { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" },
    a = hd.animate([{ height: from + "px" }, { height: to + "px" }], opt),
    row = closing || opening,
    fade = row && row.animate ? row.animate([{ opacity: closing ? 1 : 0 }, { opacity: closing ? 0 : 1 }], opt) : null;
  hd._hslide = a;
  var done = function () {
    a.onfinish = a.oncancel = null;
    if (hd._hdone === done) hd._hdone = null;
    if (hd._hslide === a) hd._hslide = null;
    drop();
    a.cancel();
    if (fade) fade.cancel();
  };
  hd._hdone = done;
  a.onfinish = a.oncancel = done;
}

/* The status row of a page: a row under the header's text, in the header, whose tiles are the page's own. */
function hdrStatusDrop(box) {
  HSTF.forEach(function (f) {
    var i = LIVE.indexOf(f);
    if (i >= 0) LIVE.splice(i, 1);
  });
  HSTF = [];
  if (box) box.remove();
}

/* Sets the status row for page `key` (the open page, or the one that is coming). With `from` (a height taken by hdrBegin) the caller glides afterwards; without it this does the whole thing, for a change in the tiles or the alerts alone. */
function hdrStatusSync(force, key, from) {
  var hd = document.querySelector(".hdr");
  if (!hd) return;
  key = key || (PG ? PG.key : VIEW);
  var tiles = statShown(key),
    on = tiles.length > 0,
    sig = on ? key + "|" + JSON.stringify(tiles) : "";
  if (!force && hd._hstSig === sig) return;
  var alone = from === undefined,
    first = hd._hstSig === undefined;
  if (alone) from = first ? 0 : hdrBegin(hd);
  hd._hstSig = sig;
  var box = hd.querySelector("#hst");
  if (!on) {
    if (box) hd._hclose = box;
    if (alone) hdrGlide(hd, from);
    return;
  }
  var mine = [],
    prev = CUR,
    g;
  CUR = mine;
  try {
    g = statGrid(key);
  } finally {
    CUR = prev;
  }
  if (!g) return;
  hd._hclose = null;
  HSTF.forEach(function (f) {
    var i = LIVE.indexOf(f);
    if (i >= 0) LIVE.splice(i, 1);
  });
  HSTF = [];
  if (!box) {
    box = mk("div", "hstat");
    box.id = "hst";
    hd.appendChild(box);
    hd._hopen = box;
  }
  box.innerHTML = "";
  var inner = mk("div", "hstin");
  inner.appendChild(g);
  box.appendChild(inner);
  mine.forEach(function (f) {
    LIVE.push(f);
    HSTF.push(f);
    f();
  });
  if (alone) hdrGlide(hd, from);
}

function hdrBuild() {
  var box = document.getElementById("hch"),
    mt = UI.meta || {},
    hd = document.querySelector(".hdr");
  if (!box || !hd) return;
  hd.classList.toggle("greet", !!mt.greet);
  box.innerHTML = "";
  HDRC = [];
  (mt.hdr || []).forEach(function (it) {
    var el = mk("div", "hchip", "<span></span><span></span>");
    box.appendChild(el);
    if (it.k === "alerts") alertsTap(el);
    if (it.k === "weather") weatherTap(el, it);
    HDRC.push({ it: it, el: el, ic: "", txt: "" });
  });
  hdrLive();
}

/* The hourly forecast of the sky's weather entity, kept while the sky shows it: this hour's amount says how hard it rains or snows (decision D-66). */
var HSKYF = { id: "", stop: null, list: null };

function hdrSkyForecast(id) {
  if (HSKYF.id === id) return HSKYF.list;
  if (HSKYF.stop) HSKYF.stop();
  HSKYF = { id: id, stop: null, list: null };
  if (id && wxOffers(id, "hourly"))
    HSKYF.stop = wxForecast(id, "hourly", function (list) {
      if (HSKYF.id !== id) return;
      HSKYF.list = list;
      hdrSky();
    });
  return HSKYF.list;
}

/* The header's backdrop is the sky over the house (sky.js): the weather entity's readings (weather.js), lit by the height of the sun as Home Assistant's sun says, else by the clock. A page with a room picture keeps the picture. Mine, in Appearance, turns it off. */
/* The header's text on the sky is made of glass (decision D-71): two SVG filters, one for the big clock and title, one for the small date and label, that the stylesheet puts on them while the sky shows. From the letters' own shape each makes a rounded bevel, lit from the top left so its edges catch the light, a soft bright rim, a see-through body the sky shows through, and a shadow outside the letters that lifts them off the sky. Added to the page once. */
function hdrGlass() {
  if (document.getElementById("hcglass")) return;
  function filter(id, o) {
    return (
      '<filter id="' + id + '" x="-10%" y="-25%" width="120%" height="150%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="' + o.shadow + '"/><feOffset dy="' + o.drop + '"/>' +
      '<feComponentTransfer><feFuncA type="linear" slope="' + o.shade + '"/></feComponentTransfer>' +
      '<feComposite in2="SourceAlpha" operator="out" result="shadow"/>' +
      '<feFlood flood-color="#fff" flood-opacity="' + o.body + '"/><feComposite in2="SourceAlpha" operator="in" result="body"/>' +
      '<feMorphology in="SourceAlpha" operator="erode" radius="' + o.rim + '" result="inner"/>' +
      '<feComposite in="SourceAlpha" in2="inner" operator="out"/><feGaussianBlur stdDeviation="' + o.rim / 2 + '"/>' +
      '<feComposite in2="SourceAlpha" operator="in" result="edge"/>' +
      '<feFlood flood-color="#fff" flood-opacity="' + o.edge + '"/><feComposite in2="edge" operator="in" result="rim"/>' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="' + o.bevel + '" result="bump"/>' +
      '<feSpecularLighting in="bump" surfaceScale="' + o.depth + '" specularConstant="1" specularExponent="' + o.shine + '" lighting-color="#fff">' +
      '<feDistantLight azimuth="225" elevation="40"/></feSpecularLighting>' +
      '<feGaussianBlur stdDeviation="' + o.soft + '"/><feComposite in2="SourceAlpha" operator="in" result="light"/>' +
      '<feMerge><feMergeNode in="shadow"/><feMergeNode in="body"/><feMergeNode in="rim"/><feMergeNode in="light"/></feMerge></filter>'
    );
  }
  var defs = document.createElement("div");
  defs.setAttribute("aria-hidden", "true");
  defs.innerHTML =
    '<svg width="0" height="0" style="position:absolute;width:0;height:0">' +
    filter("hcglass", { shadow: 10, drop: 3, shade: 0.18, body: 0.5, rim: 1.6, edge: 0.85, bevel: 1.8, depth: 2.5, shine: 14, soft: 0.6 }) +
    filter("hcglass-s", { shadow: 4, drop: 1, shade: 0.25, body: 0.9, rim: 0.7, edge: 0.6, bevel: 0.7, depth: 1.2, shine: 12, soft: 0.3 }) +
    "</svg>";
  document.body.appendChild(defs.firstChild);
}

function hdrSky() {
  var hd = document.querySelector(".hdr");
  if (!hd) return;
  var sky = hd.querySelector(".hsky"),
    w = firstWeather(),
    known = !!(w && S(w) && WXCOND[V_(w)]),
    show = known && PREFS.sky !== false && ((UI && UI.meta) || {}).sky !== false && !document.body.classList.contains("rwall");
  if (!show) {
    hdrSkyForecast("");
    if (sky) sky.classList.remove("on");
    skyStop();
    return;
  }
  var m = wxModel(w, hdrSkyForecast(w), Date.now());
  if (!sky) {
    sky = mk("div", "hsky");
    hd.insertBefore(sky, hd.firstChild);
  }
  var sun = S("sun.sun") ? A("sun.sun") : null,
    now = new Date(),
    hour = now.getHours() + now.getMinutes() / 60,
    elev = sun && typeof sun.elevation === "number" ? sun.elevation : 55 * Math.sin((Math.PI * (hour - 6)) / 12);
  if (V_(w) === "clear-night") elev = Math.min(elev, -10);
  sky.classList.add("on");
  hdrGlass();
  skyShow(sky, { m: m, elev: elev });
}

function hdrLive() {
  roomOffSync();
  hdrSky();
  var mt = UI.meta || {},
    eb = document.querySelector(".eyebrow");
  if (eb && mt.greet) {
    var g = greeting();
    if (eb.textContent !== g) eb.textContent = g;
    eb.style.display = "";
  }
  var any = false;
  HDRC.forEach(function (c) {
    var r = hdrShown(c.it) && hdrItem(c.it);
    if (!r) {
      c.el.style.display = "none";
      return;
    }
    any = true;
    c.el.style.display = "";
    if (r.i !== c.ic) {
      c.ic = r.i;
      c.el.firstChild.innerHTML = svg(r.i);
    }
    if (r.t !== c.txt) {
      c.txt = r.t;
      c.el.lastChild.textContent = r.t;
    }
  });
  var hc = document.getElementById("hch");
  if (hc) hc.style.display = any ? "" : "none";
  hdrStatusSync(false);
}

var HLAB = {
  weather: _T("weather"),
  people: _T("people_at_home"),
  lights: _T("lights_on_2"),
  alerts: _T("attention"),
  entity: _T("a_sensor_reading"),
};

/* The page whose status tiles the header settings list: the one that was open when they were. */
var HSTPAGE = "";

/* The status tiles of one page, as a row of the header (each its own tile, edited like the others); the page is chosen here, since each has its own. */
function hdrStatusBlock(box, redraw) {
  var pages = ["home"].concat(
      UI.rooms.map(function (r) {
        return r.id;
      })
    ),
    pg = pages.indexOf(HSTPAGE) >= 0 ? HSTPAGE : pages.indexOf(VIEW) >= 0 ? VIEW : "home",
    l = (UI.stat[pg] = UI.stat[pg] || []);
  box.appendChild(sep(_T("status_tiles_in_the_header"), "thermo"));
  box.appendChild(hintRow(_T("status_tiles_in_the_header_hint")));
  var rows = [];
  l.forEach(function (t, i) {
    /* a tile is named by its label and its reading now, not by an entity id (decision D-58) */
    var p = pill(t.k === "alerts" ? "alert" : "thermo", t.l, {
      sub: function () {
        return t.k === "alerts" ? _T("only_while_something_needs_attention") : entName(t.id) + " · " + entVal(t.id);
      },
      tap: function () {
        showPopup("manage-stat-tile:" + pg + ":" + i, true);
      },
    });
    box.appendChild(p);
    rows.push(p);
  });
  makeSortable(box, rows, function (f, to) {
    l.splice(to, 0, l.splice(f, 1)[0]);
    uiChanged();
    redraw();
  });
  if (l.length < 6)
    box.appendChild(
      pill("plus", _T("add_status_tile"), {
        tap: function () {
          addStatTile(pg);
        },
      })
    );
  if (l.length < 6 && !l.some(function (t) { return t.k === "alerts"; }))
    box.appendChild(
      pill("plus", _T("add_attention"), {
        tap: function () {
          l.push({ k: "alerts", l: _T("attention") });
          uiChanged();
          redraw();
        },
      })
    );
  /* the tiles of another page, without going to it: last, since a page's own come first */
  box.appendChild(
    dropRow(
      _T("hdr_other_page"),
      pages,
      function () {
        return pg;
      },
      function (v) {
        HSTPAGE = v;
        redraw();
      },
      "home",
      function (v) {
        return v === "home" ? UI.meta.homeTab || _T("home") : (roomById(v) || { name: v }).name;
      }
    )
  );
}

function hdrPage(box, m) {
  m.hdr = m.hdr || [];
  function draw() {
    box.appendChild(
      pill("bright", _T("greeting"), {
        on: function () {
          return !!m.greet;
        },
        sub: function () {
          return m.greet ? _T("shown_instead_of_the_line_above_the_") : _T("off");
        },
        tap: function () {
          m.greet = !m.greet;
          if (!m.greet) {
            var eb = document.querySelector(".eyebrow");
            if (eb) eb.textContent = m.eyebrow;
          }
          uiChanged();
          redrawBox(box, draw);
        },
      })
    );
    box.appendChild(
      pill("bright", _T("weather_sky"), {
        on: function () {
          return m.sky !== false;
        },
        sub: function () {
          return m.sky !== false ? _T("the_sky_behind_the_header_for_everyone") : _T("off");
        },
        tap: function () {
          m.sky = m.sky === false;
          uiChanged();
          redrawBox(box, draw);
        },
      })
    );
    hdrStatusBlock(box, function () {
      redrawBox(box, draw);
    });
    box.appendChild(sep(_T("header_items"), "home"));
    var rows = [];
    m.hdr.forEach(function (it, i) {
      var r = hdrItem(it) || { i: it.k === "alerts" ? "alert" : "info", t: HLAB[it.k] },
        p = pill(r.i, r.t, {
          sub: function () {
            return HLAB[it.k] + (hdrShown(it) ? "" : " · " + _T("hidden_lower"));
          },
          tap: function () {
            showPopup("manage-hitem:" + i, true);
          },
        });
      box.appendChild(p);
      rows.push(p);
    });
    makeSortable(box, rows, function (f, to) {
      m.hdr.splice(to, 0, m.hdr.splice(f, 1)[0]);
      uiChanged();
      redrawBox(box, draw);
    });
    if (!m.hdr.length) {
      box.appendChild(hintRow(_T("nothing_here_yet_add_weather_who_is_")));
    }
    if (m.hdr.length < 4) {
      ["weather", "people", "lights", "alerts", "entity"].forEach(function (k) {
        if (
          k !== "entity" &&
          m.hdr.some(function (x) {
            return x.k === k;
          })
        )
          return;
        box.appendChild(
          pill("plus", _T("add") + " " + HLAB[k].toLowerCase(), {
            tap: function () {
              if (k === "entity") {
                pickEntity(
                  _T("choose_a_sensor"),
                  ["sensor", "binary_sensor", "number", "input_number", "counter"],
                  null,
                  function (id) {
                    m.hdr.push({
                      k: "entity",
                      id: id,
                      l: (A(id).friendly_name || id).slice(0, 24),
                    });
                    uiChanged();
                  }
                );
              } else {
                m.hdr.push({ k: k });
                uiChanged();
                redrawBox(box, draw);
              }
            },
          })
        );
      });
    }
  }
  redrawBox(box, draw);
}

function hitemPage(b, i) {
  var m = UI.meta,
    it = (m.hdr || [])[i];
  if (!it) return;
  var box = mk("div");
  b.appendChild(box);
  function draw() {
    box.appendChild(
      pill(hdrShown(it) ? "eye" : "eyeoff", _T("show_in_header"), {
        on: function () {
          return hdrShown(it);
        },
        sub: function () {
          return hdrShown(it) ? _T("shown") : _T("hidden");
        },
        tap: function () {
          it.show = !hdrShown(it);
          uiChanged();
          redrawBox(box, draw);
        },
      })
    );
    if (it.k === "entity" || it.k === "weather") {
      box.appendChild(
        textRow(
          "edit",
          _T("label"),
          it.l || "",
          function (v) {
            if (v) it.l = v.slice(0, 24);
            else delete it.l;
            uiChanged();
          },
          24
        )
      );
      box.appendChild(
        pill(
          it.k === "weather" ? "bright" : sensorIcon(it.id),
          it.id ? entName(it.id) : _T("first_weather_entity"),
          {
            sub: function () {
              return _T("tap_to_choose_another");
            },
            tap: function () {
              pickEntity(
                _T("choose_an_entity"),
                it.k === "weather"
                  ? ["weather"]
                  : ["sensor", "binary_sensor", "number", "input_number", "counter"],
                null,
                function (id) {
                  it.id = id;
                  uiChanged();
                }
              );
            },
          }
        )
      );
      if (it.k === "weather" && it.id)
        box.appendChild(
          pill("restart", _T("use_the_first_weather_entity"), {
            tap: function () {
              delete it.id;
              uiChanged();
              redrawBox(box, draw);
            },
          })
        );
    }
    box.appendChild(
      pill("trash", _T("remove_from_header"), {
        tap: function () {
          m.hdr.splice(i, 1);
          uiChanged();
          popBack();
        },
      })
    );
  }
  redrawBox(box, draw);
}

/* While editing, the header is editable in place: a pen on the title, or a tap on the header, opens its settings. */
function hdrEdit() {
  var hd = document.querySelector(".hdr"),
    pen = document.getElementById("hpen"),
    on = document.body.classList.contains("editing");
  if (!hd) return;
  if (!on) {
    if (pen) pen.remove();
    return;
  }
  if (!hd._edBound) {
    hd._edBound = 1;
    hd.addEventListener("click", function (e) {
      if (!document.body.classList.contains("editing") || e.target.closest(".hb")) return;
      hdrOpen();
    });
  }
  if (!pen) {
    pen = mk("div", "rnd pane", svg("edit"));
    pen.id = "hpen";
    pen.setAttribute("role", "button");
    pen.tabIndex = 0;
    pen.setAttribute("aria-label", _T("edit_the_header"));
    pen.addEventListener("click", function (e) {
      e.stopPropagation();
      hdrOpen();
    });
    pen.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        hdrOpen();
      }
    });
    document.querySelector(".trow").appendChild(pen);
  }
}

function hdrOpen() {
  showPopup(VIEW === "home" ? "manage-names" : "manage-header:" + VIEW, true);
}

function roomHeaderPage(b, rid) {
  var r = roomById(rid);
  if (!r) return;
  b.appendChild(
    textRow(
      "home",
      _T("room_name"),
      r.name,
      function (v) {
        if (v) {
          r.name = v;
          uiChanged();
        }
      },
      40
    )
  );
  b.appendChild(
    pill("edit", _T("room_details"), {
      sub: function () {
        return _T("name_icon_area_and_picture");
      },
      tap: function () {
        showPopup("manage-details:" + rid, true);
      },
    })
  );
  b.appendChild(hintRow(_T("the_greeting_and_items_are_shared_by_every_page")));
  var hb = mk("div");
  b.appendChild(hb);
  hdrPage(hb, UI.meta);
}
