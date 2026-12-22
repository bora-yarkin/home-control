/* Widgets (decision D-25). A page is plain Sections, and what a Section holds is devices and widgets. A widget is a device of kind "widget" with a type (w) and the settings of that
   type (wx); the type, registered here, owns everything about it: its name and icon, the sizes it can take, how its settings are checked, how it is drawn and how it is edited.
   Sizes are as on a phone's home screen: a Section is a grid of four columns, xs is one column, s two, m and l the full width (l taller). A device that is not a widget is a row, and
   a few can take another size: a sensor a tile (xs, s), a camera its live picture (l). */

var WIDGETS = {},
  WSIZES = ["xs", "s", "m", "l"],
  WCOLS = { xs: 1, s: 2, m: 4, l: 4 },
  DEVSIZES = { sensor: ["xs", "s"], number: ["xs", "s"], select: ["xs", "s"], camera: ["l"] },
  WIDRE = /^[a-z][a-z0-9_]{1,14}$/;

/* Adds a widget type: { title, icon, desc, sizes, size, clean(wx) -> wx, draw(d, wx, editing) -> element or null, settings(box, d, save) }. */
function registerWidget(w, def) {
  /* A widget that is an overview built as a section of its own (def.section) is drawn, next to other things in a Section, as a sub-section. */
  if (def.section && !def.draw)
    def.draw = function (d) {
      var el = def.section(d);
      return el ? cardStack([{ el: el }]) : null;
    };
  WIDGETS[w] = def;
}

function widgetDef(w) {
  return typeof w === "string" && Object.prototype.hasOwnProperty.call(WIDGETS, w) ? WIDGETS[w] : null;
}

function widgetNewId(taken) {
  var id;
  do id = "w" + Math.random().toString(36).slice(2, 7);
  while (taken && taken.indexOf(id) >= 0);
  return id;
}

/* The sizes a device or widget can take, besides the row a device is by default. */
function sizesOf(d) {
  if (d.kind === "widget") {
    var f = widgetDef(d.w);
    return f ? f.sizes : [];
  }
  return DEVSIZES[d.kind] || [];
}

/* The size it is shown at: the one saved when its kind allows it, else the widget's own, else a row. */
function sizeOf(d) {
  var ok = sizesOf(d);
  if (ok.indexOf(d.sz) >= 0) return d.sz;
  return d.kind === "widget" && widgetDef(d.w) ? widgetDef(d.w).size : "row";
}

/* A device with its checked fields so far in c: a widget's type, settings and id, then the size (only when it is not the default). */
function cleanWidgetDev(d, c) {
  var f = widgetDef(d.w);
  /* A plugin's widget ("x_..."): kept as it is where its plugin has not loaded (it loads for administrators only), and simply not drawn. */
  if (c.kind === "widget" && !f && typeof d.w === "string" && /^x_[a-z0-9_]{1,20}$/.test(d.w) && !c.id) {
    var kept = d.wx && typeof d.wx === "object" ? JSON.stringify(d.wx) : "{}";
    if (kept.length > 2000 || typeof d.wid !== "string" || !WIDRE.test(d.wid)) return false;
    c.w = d.w;
    c.wid = d.wid;
    c.wx = JSON.parse(kept);
    return true;
  }
  if (c.kind === "widget") {
    if (!f || c.id) return false;
    c.w = d.w;
    /* a widget that is named by its id (a lights master) is dropped when the id is not valid; any other is given one */
    if (typeof d.wid === "string" && WIDRE.test(d.wid)) c.wid = d.wid;
    else if (f.idRequired) return false;
    else c.wid = widgetNewId();
    c.wx = f.clean(d.wx && typeof d.wx === "object" ? d.wx : {}, c.wid) || {};
    if (f.sizes.indexOf(d.sz) >= 0 && d.sz !== f.size) c.sz = d.sz;
  } else if (c.id && sizesOf(c).indexOf(d.sz) >= 0) c.sz = d.sz;
  return true;
}

/* A new widget of a type, with the settings that type starts with. */
function newWidgetDev(w) {
  var f = widgetDef(w);
  return { kind: "widget", id: "", w: w, wid: widgetNewId(), name: f.title.slice(0, 40), icon: f.icon, wx: f.clean({}) };
}

function widgetRow(d, ed) {
  var f = widgetDef(d.w),
    el = f && f.draw(d, d.wx || {}, !!ed),
    z = sizeOf(d);
  if (!el) return null;
  /* a widget that is a row of the Section (the lights master) sits in it like any other row */
  if (z !== "row") el.classList.add("wgt", "w-" + z);
  return el;
}

/* Whether a Section needs the full width of the page: it holds a widget or a live camera that is as wide as the page. */
function secIsWide(s) {
  return (s.devs || []).some(function (d) {
    var f = d.kind === "widget" ? widgetDef(d.w) : null,
      z = sizeOf(d);
    return !d.hide && (f && f.wide ? f.wide(d) : z === "m" || z === "l");
  });
}

/* The widget a Section holds when it holds nothing else: such a Section is drawn as the widget's own section (the overviews), so a page looks as it always did. */
function widgetAlone(s) {
  var d = s.devs || [],
    f = d.length === 1 && d[0].kind === "widget" ? widgetDef(d[0].w) : null;
  return f && f.section ? d[0] : null;
}

/* A plain Section holding one new widget, named and iconned as the widget is. */
function widgetSection(id, w) {
  var f = widgetDef(w);
  return { id: id, k: "devs", hide: false, t: f.title.slice(0, 40), i: f.icon, devs: [newWidgetDev(w)] };
}

/* The widget with this id in a section of a page. */
function widgetOfSection(scopeId, secId, wid) {
  var s = secById(scopeId, secId);
  return (
    ((s && s.devs) || []).filter(function (d) {
      return d.kind === "widget" && d.wid === wid;
    })[0] || null
  );
}

/* The settings every sized device or widget has: its size (a widget may have only one, and then none is offered). */
function sizeSettings(box, d, redraw) {
  var ok = sizesOf(d);
  if (d.kind === "widget" ? ok.length < 2 : !ok.length) return;
  var all = d.kind === "widget" ? ok : ["row"].concat(ok);
  box.appendChild(
    dropRow(
      _T("size"),
      all,
      function () {
        return sizeOf(d);
      },
      function (v) {
        if (v === "row" || (d.kind === "widget" && v === widgetDef(d.w).size)) delete d.sz;
        else d.sz = v;
        uiChanged();
        redraw();
      },
      "tune",
      function (v) {
        return _T("size_" + v);
      }
    )
  );
}

function widgetSettings(c) {
  var f = widgetDef(c.d.w);
  if (!f || !f.settings) return;
  c.box.appendChild(sep(f.title, f.icon));
  f.settings(c.box, c.d, function () {
    uiChanged();
    c.redraw();
  });
}

/* Note: free text. */
/* A note's text: a line that starts with ### is a heading, **words** are bold, a blank line starts a new paragraph. {entity_id} shows that entity's value as it is now, and {entity_id|1=Low|2=High} words
   chosen values (a value with no word is shown as it is). Written out as text nodes only, never as markup. */
/* {entity_id}, {entity_id:attribute.path} (decision D-55), with words per value after | */
var NOTE_REF = /\{([a-z_]+\.[a-z0-9_]+)(?::([A-Za-z0-9_ -]{1,60}(?:\.[A-Za-z0-9_ -]{1,60}){0,4}))?(?:!(bytes|bps|dur|ago|pct))?((?:\|[^|{}=]+=[^|{}]*)*)\}/g,
  NOTE_HAS = new RegExp(NOTE_REF.source);

/* The pieces of a line: [{b, t}] with the bold ones marked. */
function notePieces(ln) {
  return ln.split(/\*\*(.+?)\*\*/).map(function (t, i) {
    return { b: i % 2 === 1, t: t };
  });
}

/* The blocks of a note: [{h: heading, lines: [pieces]}]. A line that starts with ### is a heading of its own, a blank line ends a paragraph, and the lines between are one paragraph. */
function noteBlocks(txt) {
  var out = [],
    para = null;
  String(txt || "")
    .replace(/\r/g, "")
    .split("\n")
    .forEach(function (ln) {
      if (!ln.trim()) {
        para = null;
      } else if (/^###\s+/.test(ln)) {
        out.push({ h: true, lines: [notePieces(ln.replace(/^###\s+/, ""))] });
        para = null;
      } else {
        if (!para) out.push((para = { h: false, lines: [] }));
        para.lines.push(notePieces(ln));
      }
    });
  return out;
}

/* The text of a note piece now: each {entity_id} is its value, a time without seconds, a number without a trailing .0, any other state in the dashboard's words; unavailable is a dash. */
function noteSubst(t) {
  return t.replace(NOTE_REF, function (m, id, at, fmt, words) {
    if (!svOk(id)) return "–";
    if (at) {
      var av = typeof rdPath === "function" ? rdPath(A(id), at) : A(id)[at];
      if (av === undefined || av === null || av === "") return "–";
    }
    /* !ago, !bytes, !dur ... write the value as a reading would (decision D-59) */
    if (fmt && !words && typeof rdFormat === "function") return rdFormat({ f: fmt }, at ? av : V_(id), "");
    if (at && !words) return typeof rdFormat === "function" ? rdFormat({}, av, "") : String(av);
    var raw = String(at ? av : V_(id)).trim(),
      num = Number(raw),
      key = raw !== "" && isFinite(num) ? String(num) : raw,
      map = {};
    words
      .split("|")
      .slice(1)
      .forEach(function (w) {
        var k = w.slice(0, w.indexOf("=")),
          kn = Number(k);
        map[k !== "" && isFinite(kn) ? String(kn) : k] = w.slice(w.indexOf("=") + 1);
      });
    if (Object.prototype.hasOwnProperty.call(map, key)) return map[key];
    if (dom(id) === "input_datetime" && A(id).has_time && !A(id).has_date) return raw.slice(0, 5);
    return raw !== "" && isFinite(num) ? String(Number(num.toFixed(2))) : cap(raw);
  });
}

/* A note drawn into `c`: its blocks as paragraphs and headings, the values in them kept up to date. */
function noteDraw(c, txt) {
  var live = [];
  noteBlocks(txt).forEach(function (b) {
    var el = mk("div", b.h ? "noteh" : "notep");
    b.lines.forEach(function (line, li) {
      if (li) el.appendChild(document.createElement("br"));
      line.forEach(function (piece) {
        var n = document.createElement(piece.b ? "strong" : "span");
        n.textContent = noteSubst(piece.t);
        el.appendChild(n);
        if (NOTE_HAS.test(piece.t)) live.push([n, piece.t]);
      });
    });
    c.appendChild(el);
  });
  if (live.length)
    reg(function () {
      live.forEach(function (x) {
        var t = noteSubst(x[1]);
        if (x[0].textContent !== t) x[0].textContent = t;
      });
    });
}

registerWidget("note", {
  title: _T("note"),
  icon: "info",
  desc: _T("free_text"),
  sizes: ["s", "m", "l"],
  size: "m",
  clean: function (x) {
    return { txt: typeof x.txt === "string" ? x.txt.slice(0, 1000) : "" };
  },
  draw: function (d, x, ed) {
    var txt = (x.txt || "").trim();
    if (!txt && !ed) return null;
    var c = mk("div", "notec pane");
    /* in a repeated popup {@...} is the tile's entity (decision D-54): named once, as the note is drawn */
    if (txt) noteDraw(c, typeof REP === "string" && REP ? x.txt.replace(/\{@([a-z0-9_]{0,40})/g, "{" + REP + "$1") : x.txt);
    else {
      c.textContent = _T("empty_note_open_this_widget_s_setti");
      c.classList.add("dim");
    }
    /* an administrator writes it where it is (while the page is edited a tap opens the widget's settings instead) */
    if (ISADMIN && !ed) {
      c.classList.add("tapedit");
      c.addEventListener("click", function () {
        textDlg(_T("write_a_note"), x.txt || "", _T("save"), function (v) {
          x.txt = v.trim().slice(0, 1000);
          uiChanged();
        }, 6);
      });
    }
    return c;
  },
  settings: function (box, d, save) {
    box.appendChild(
      areaRow(
        _T("write_a_note"),
        d.wx.txt || "",
        function (v) {
          d.wx.txt = v.slice(0, 1000);
          save();
        },
        1000
      )
    );
    box.appendChild(
      insertValueRow(
        function () {
          return d.wx.txt || "";
        },
        function (v) {
          d.wx.txt = v.slice(0, 1000);
          save();
        },
        typeof repOfDev === "function" ? repOfDev(d) : null
      )
    );
    box.appendChild(hintRow(_T("note_text_hint")));
  },
});

/* Chart: the history of up to four sensors, drawn from Home Assistant's recorder. */
registerWidget("chart", {
  title: _T("chart"),
  icon: "thermo",
  desc: _T("history_of_up_to_four_sensors"),
  sizes: ["m", "l"],
  size: "m",
  /* Up to eight series, each an entity (or @ in a repeated popup) and optionally an attribute, with its own unit and format; w and p are lines at a warning and a problem limit (decision D-54). */
  clean: function (x) {
    var ds = [];
    (Array.isArray(x.ds) ? x.ds : []).forEach(function (s) {
      if (
        ds.length < 8 &&
        s &&
        (typeof rdRefOk === "function" ? rdRefOk(s.id) : typeof s.id === "string" && ENTRE.test(s.id)) &&
        typeof s.name === "string" &&
        s.name &&
        s.name.length <= 40 &&
        ds.every(function (y) {
          return y.id !== s.id || (y.at || "") !== (s.at || "");
        })
      ) {
        var o = { id: s.id, name: s.name };
        if (typeof rdClean === "function") {
          var r = rdClean(s, {});
          ["at", "u", "f", "dp"].forEach(function (k) {
            if (r[k] !== undefined) o[k] = r[k];
          });
          /* live values from another source, drawn after the recorded history (decision D-60) */
          if (s.lv && typeof s.lv === "object" && rdRefOk(s.lv.id)) {
            o.lv = { id: s.lv.id };
            if (typeof s.lv.at === "string" && RDPATH.test(s.lv.at)) o.lv.at = s.lv.at;
          }
        }
        ds.push(o);
      }
    });
    var o = { ds: ds };
    if (CHH[x.r]) o.r = x.r;
    /* draw only the busiest few series (decision D-61) */
    var top = Math.round(Number(x.top));
    if (top >= 1 && top <= 7) o.top = top;
    /* percentages on the whole 0 to 100 scale */
    if (x.fs) o.fs = 1;
    ["w", "p"].forEach(function (k) {
      var n = Number(x[k]);
      if (x[k] !== "" && x[k] !== null && x[k] !== undefined && isFinite(n) && Math.abs(n) <= 1e15) o[k] = n;
    });
    return o;
  },
  draw: function (d, x, ed) {
    if (!x.ds.length) {
      if (!ed) return null;
      return pill("info", _T("no_sensors_yet"), {
        sub: function () {
          return _T("add_one_or_more_sensors_to_draw_a_ch");
        },
      });
    }
    var ds = x.ds
      .map(function (s) {
        var o = Object.assign({}, s, { id: typeof rdId === "function" ? rdId(s.id) : s.id });
        if (s.lv) o.lv = { id: rdId(s.lv.id), at: s.lv.at };
        return o;
      })
      .filter(function (s) {
        return s.id && S(s.id);
      });
    if (!ds.length) return ed ? pill("info", _T("mon_not_found"), {}) : null;
    var lims = [];
    if (x.w !== undefined) lims.push({ v: x.w, k: "w" });
    if (x.p !== undefined) lims.push({ v: x.p, k: "p" });
    /* the range picked on a repeated popup is kept for that entity's chart */
    return chartCard(d.wid + (typeof REP === "string" && REP ? "_" + REP.replace(/[^a-z0-9]/g, "") : ""), ds, x.r, lims, d.name && d.name !== _T("chart") ? d.name : "", x.top || 0, !!x.fs);
  },
  settings: function (box, d, save) {
    var rep = typeof repOfDev === "function" ? repOfDev(d) : null;
    var rngNames = {
      "1m": _T("mon_1_minute"),
      "5m": _T("mon_5_minutes"),
      "30m": _T("mon_30_minutes"),
      "1h": _T("mon_1_hour"),
      "6h": _T("6_hours"),
      "24h": _T("24_hours"),
      "7d": _T("7_days"),
      "30d": _T("30_days"),
    };
    box.appendChild(
      dropRow(
        _T("time_range"),
        CH_RANGES,
        function () {
          return d.wx.r || "24h";
        },
        function (v) {
          d.wx.r = v;
          delete CHR[d.wid];
          save();
        },
        "clock",
        function (v) {
          return rngNames[v];
        }
      )
    );
    d.wx.ds.forEach(function (s, i) {
      box.appendChild(
        pill("thermo", s.name, {
          sub: function () {
            return (s.id.charAt(0) === "@" ? (s.id === "@" ? _T("mon_this_tile") : _T("mon_related", { x: s.id.slice(1) })) : s.id) + (s.at ? " · " + s.at : "");
          },
          tap: function () {
            showPopup("chart-series:" + chartKey(d) + ":" + i, true);
          },
        })
      );
    });
    if (d.wx.ds.length < 8)
      box.appendChild(
        pill("plus", _T("add_a_sensor"), {
          tap: function () {
            var add = function (id) {
              var sample = typeof rdSample === "function" ? rdSample(id, rep) : id;
              d.wx.ds.push({ id: id, name: ((sample && A(sample).friendly_name) || id).slice(0, 40) });
              save();
            };
            if (!rep) {
              pickEntity(_T("add_a_sensor"), allDomains(), null, add);
              return;
            }
            askSheet(_T("add_a_sensor"), [
              {
                label: _T("mon_this_tile"),
                fn: function () {
                  add("@");
                },
              },
              {
                label: _T("mon_related_pick"),
                fn: function () {
                  repRelatedPick(rep, function (suffix) {
                    add("@" + suffix);
                  });
                },
              },
              {
                label: _T("mon_another_entity"),
                fn: function () {
                  pickEntity(_T("add_a_sensor"), allDomains(), null, add);
                },
              },
            ]);
          },
        })
      );
    if (d.wx.ds.length > 1)
      box.appendChild(
        dropRow(
          _T("mon_chart_top"),
          [0, 1, 2, 3, 4, 5],
          function () {
            return d.wx.top || 0;
          },
          function (v) {
            if (v) d.wx.top = v;
            else delete d.wx.top;
            save();
          },
          "thermo",
          function (v) {
            return v ? _T("mon_chart_top_n", { n: v }) : _T("mon_chart_top_all");
          }
        )
      );
    box.appendChild(
      dropRow(
        _T("mon_chart_scale"),
        [0, 1],
        function () {
          return d.wx.fs ? 1 : 0;
        },
        function (v) {
          if (v) d.wx.fs = 1;
          else delete d.wx.fs;
          save();
        },
        "tune",
        function (v) {
          return v ? _T("mon_chart_scale_full") : _T("mon_chart_scale_auto");
        }
      )
    );
    box.appendChild(sep(_T("mon_limit_lines"), "tune"));
    [
      ["w", _T("mon_warn_at")],
      ["p", _T("mon_problem_at")],
    ].forEach(function (k) {
      box.appendChild(
        limitRow(k[1], d.wx[k[0]], function (v) {
          if (v === null) delete d.wx[k[0]];
          else d.wx[k[0]] = v;
          save();
        })
      );
    });
  },
});

/* A chart's place, to open the settings of one of its series: "page~section~widget". */
function chartKey(d) {
  var found = "";
  ["home"].concat(Object.keys(UIROOM || {})).forEach(function (p) {
    secOrder(scopeKey(p)).forEach(function (s) {
      if (!found && (s.devs || []).indexOf(d) >= 0) found = p + "~" + s.id + "~" + d.wid;
    });
  });
  return found;
}

/* One series of a chart: its name, what it reads and how it is written. `key` is "page~section~widget:index". */
function chartSeriesPage(b, key) {
  var q = key.split(":"),
    at = q[0].split("~"),
    d = widgetOfSection(at[0], at[1], at[2]),
    s = d && d.wx.ds[+q[1]];
  if (!s) return;
  var box = mk("div"),
    rep = typeof repOfDev === "function" ? repOfDev(d) : null;
  b.appendChild(box);
  function save() {
    uiChanged();
    redrawBox(box, draw);
  }
  function draw() {
    box.appendChild(
      textRow("edit", _T("act_name"), s.name, function (v) {
        if (v.trim()) {
          s.name = v.trim().slice(0, 40);
          uiChanged();
        }
      }, 40)
    );
    var sample = rdSample(s.id, rep);
    if (sample) {
      rdAttrRow(box, s, save, sample, "value");
      rdFormatRows(box, s, save);
      if (s.at) box.appendChild(hintRow(_T("mon_attr_history_day")));
    }
    /* live values from another entity or attribute, for a sensor the recorder keeps only now and then (decision D-60) */
    box.appendChild(sep(_T("mon_live_from"), "play"));
    box.appendChild(hintRow(_T("mon_live_from_hint")));
    var lv = (s.lv = s.lv || {});
    rdEntityRow(box, lv, function () {
      if (!lv.id) delete s.lv;
      save();
    }, { rep: rep, label: _T("mon_live_from"), icon: "play" });
    var lsample = lv.id ? rdSample(lv.id, rep) : "";
    if (lsample) rdAttrRow(box, lv, save, lsample, "value");
    if (!lv.id) delete s.lv;
    box.appendChild(
      pill("trash", _T("remove_word"), {
        tap: function () {
          d.wx.ds.splice(+q[1], 1);
          uiChanged();
          popBack();
        },
      })
    );
  }
  draw();
}

/* Security, Energy and Cameras: overviews built from the home's own entities (drawn in security.js and camera.js). */
registerWidget("security", {
  title: _T("security"),
  icon: "lock",
  desc: _T("locks_alarms_doors_and_windows"),
  sizes: ["m"],
  size: "m",
  clean: function () {
    return {};
  },
  draw: function () {
    return cardStack(securityList());
  },
});

registerWidget("cameras", {
  title: _T("cameras"),
  icon: "cam",
  desc: _T("all_cameras_in_one_grid"),
  sizes: ["m"],
  size: "m",
  clean: function () {
    return {};
  },
  draw: function () {
    return cardStack(cameraList());
  },
});

registerWidget("energy", {
  title: _T("energy_and_usage"),
  icon: "plug",
  desc: _T("power_now_and_usage_over_the_week"),
  sizes: ["m"],
  size: "m",
  clean: function (x) {
    var o = {},
      pr = Number(x.price);
    if (isFinite(pr) && pr > 0 && pr <= 1000) o.price = pr;
    if (typeof x.cur === "string" && x.cur && x.cur.length <= 4) o.cur = x.cur;
    return o;
  },
  draw: function (d, x) {
    return cardStack(energyList(x));
  },
  settings: function (box, d, save) {
    box.appendChild(
      numRow(
        "plug",
        _T("price_per_kwh_empty_hides_the_cost"),
        d.wx.price,
        function (v) {
          if (v && v > 0) d.wx.price = Math.round(v * 10000) / 10000;
          else delete d.wx.price;
          save();
        },
        0,
        1000
      )
    );
    box.appendChild(
      textRow(
        "edit",
        _T("currency_symbol"),
        d.wx.cur || "",
        function (v) {
          if (v) d.wx.cur = v.slice(0, 4);
          else delete d.wx.cur;
          save();
        },
        4
      )
    );
  },
});

/* The overviews: each is built as a section of its own (alerts, rooms, glance ...), and is the whole of a Section made for it. */
function overview(w, title, icon, desc, build, extra) {
  registerWidget(
    w,
    Object.assign(
      {
        title: title,
        icon: icon,
        desc: desc,
        sizes: ["s", "m"],
        size: "m",
        clean: function () {
          return {};
        },
        section: build,
      },
      extra || {}
    )
  );
}

registerWidget("alerts", {
  title: _T("attention"),
  icon: "alert",
  desc: _T("things_that_need_attention"),
  sizes: ["m"],
  size: "m",
  noStack: true,
  clean: function () {
    return {};
  },
  draw: function (d, wx, ed) {
    return alertsDevice(ed);
  },
  settings: function (box) {
    [
      ["battery", _T("low_batteries"), "battery"],
      ["vacuum", _T("robot_vacuum_needs_attention"), "vac"],
      ["camera", _T("camera_offline"), "cam"],
      ["lock", _T("lock_offline"), "lock"],
      ["climate", _T("air_conditioner_offline"), "ac"],
      ["lights", _T("light_unavailable"), "lights"],
      ["monitor", _T("mon_alerts_widgets"), "info"],
    ].forEach(function (a) {
      box.appendChild(
        pill(a[2], a[1], {
          on: function () {
            return alertOn(a[0]);
          },
          tap: function () {
            var off = ((STORE.cfg && STORE.cfg.alertOff) || []).slice(),
              i = off.indexOf(a[0]);
            if (i >= 0) off.splice(i, 1);
            else off.push(a[0]);
            STORE.cfg = cleanCfg(Object.assign({}, STORE.cfg, { alertOff: off }));
            storeChanged();
            refresh();
          },
        })
      );
    });
  },
});

overview("rooms", _T("rooms"), "home", _T("links_to_every_page"), function () {
  return secRooms();
}, { size: "s" });

overview("now", _T("on_now"), "power", _T("what_is_running_right_now_and_where"), function () {
  return secNow();
}, { size: "s" });

overview("chips", _T("climate_overview"), "thermo", _T("temperature_and_humidity_at_a_glance"), function () {
  return homeStatus();
}, { sizes: ["m"] });

/* At a glance: which tiles, in what order, and the tiles made by hand; kept on the widget (app/glance.js reads them from the page's first one). */
overview(
  "glance",
  _T("at_a_glance"),
  "home",
  _T("counts_of_what_is_on_open_or_running"),
  function () {
    return secGlance();
  },
  {
    size: "s",
    clean: function (x) {
      var o = {},
        gl = cleanGlance(x.gl);
      if (gl) o.gl = gl;
      return o;
    },
  }
);

/* Pinned: the favourite devices and scenes (at most 12), and how many columns they take. */
overview(
  "pinned",
  _T("pinned"),
  "pin",
  _T("your_favourite_devices"),
  function (d) {
    return pinsSection(d);
  },
  {
    sizes: ["m"],
    clean: function (x) {
      var o = { pins: cleanPins(x.pins) };
      if (layCols(x.lay)) o.lay = x.lay;
      return o;
    },
    settings: function (box, d, save) {
      box.appendChild(
        pill("pin", _T("pinned_items"), {
          sub: function () {
            return d.wx.pins.length + " / 12";
          },
          tap: function () {
            var s = hostSection(d);
            showPopup("pick-pin:" + secKey() + ":" + s.id + ":" + d.wid, true);
          },
        })
      );
      box.appendChild(
        dropRow(
          _T("columns"),
          ["auto", "list", "grid2", "grid3", "grid4"],
          function () {
            return d.wx.lay || "auto";
          },
          function (v) {
            if (v === "auto") delete d.wx.lay;
            else d.wx.lay = v;
            save();
          },
          "tune",
          function (v) {
            return v === "auto" ? _T("automatic") : String(layCols(v));
          }
        )
      );
    },
  }
);

/* Linked section: shows a section of another page, so it is edited once and appears wherever it is linked. */
overview(
  "link",
  _T("linked_section"),
  "swap",
  _T("shows_a_section_from_another_page"),
  function (d) {
    return linkSection(d);
  },
  {
    sizes: ["m"],
    wide: function (d) {
      var r = linkTarget(d);
      return !!r && secIsWide(r);
    },
    clean: function (x) {
      return typeof x.ref === "string" && /^[a-z0-9_-]{1,24}:[a-z][a-z0-9_]{1,14}$/.test(x.ref) ? { ref: x.ref } : {};
    },
    settings: function (box, d, save) {
      var q = (d.wx.ref || "").split(":"),
        ls = d.wx.ref ? secById(q[0], q[1]) : null,
        host = hostSection(d);
      box.appendChild(
        pill("swap", ls ? secName(ls) : _T("no_section_chosen"), {
          sub: function () {
            return ls ? (TITLES[q[0]] || q[0]) + " · " + _T("tap_to_choose_another_2") : _T("tap_to_choose");
          },
          tap: function () {
            showPopup("sec-link:" + secKey() + ":" + host.id + ":" + d.wid, true);
          },
        })
      );
      if (ls)
        box.appendChild(
          pill("plus", _T("make_an_independent_copy"), {
            sub: function () {
              return _T("stops_following_the_original_section");
            },
            tap: function () {
              var c = JSON.parse(JSON.stringify(ls)),
                order = secOrder(CURSCOPE);
              c.id = newSecId(order);
              (c.devs || []).forEach(function (x) {
                if (x.kind === "widget") x.wid = widgetNewId();
              });
              order[order.indexOf(host)] = c;
              setSecOrder(CURSCOPE, order);
              uiChanged();
              popBack();
            },
          })
        );
    },
  }
);

/* ---- Lights master ----
   One light that controls the lights of its Section (an automatic master: the Section's own, `own`) or the lights chosen for it (a manual one). Its settings are the widget's (cleanMaster in model.js, edited in
   app/mastersettings.js); a Section can hold several. The master is named "page~id" with the widget's id, which for the Section's own master is the Section's id. */

function masterWidgets(s) {
  return (s.devs || []).filter(function (d) {
    return d.kind === "widget" && d.w === "lmaster" && d.wx;
  });
}

/* A master's settings as the code that works on masters wants them: the widget's own settings object, with the lights of its Section as `devs` (an automatic master has no lights of its own) and, for the Section's own master,
   `k` (what the scenes page asks a section for). Both are only a view of the Section, never saved. */
function masterView(host, d) {
  var x = d.wx;
  Object.defineProperty(x, "devs", { get: function () { return host.devs; }, configurable: true, enumerable: false });
  if (x.own) Object.defineProperty(x, "k", { value: "devs", configurable: true, enumerable: false, writable: true });
  return x;
}

/* The master of a page by its id, with the section that holds it: { host, widget, view }, or null. */
function masterFind(scope, id) {
  var list = secOrder(scopeKey(scope));
  for (var i = 0; i < list.length; i++) {
    var w = masterWidgets(list[i]).filter(function (d) {
      return d.wid === id;
    })[0];
    if (w) return { host: list[i], widget: w, view: masterView(list[i], w) };
  }
  return null;
}

function masterById(scope, id) {
  var f = masterFind(scope, id);
  return f && f.view;
}

/* The widget of an automatic master a Section made from its own lights has, or null. */
function ownMasterWidget(s) {
  return (
    masterWidgets(s).filter(function (d) {
      return d.wx.own;
    })[0] || null
  );
}

registerWidget("lmaster", {
  title: _T("lights_master"),
  icon: "lights",
  desc: _T("lm_add_item_sub"),
  sizes: [],
  size: "row",
  idRequired: true,
  clean: function (x, wid) {
    return cleanMaster(x, wid);
  },
  draw: function (d, x, ed) {
    var host = CURSEC,
      m = masterView(host, d),
      ids = masterLightIds(m),
      /* the Section's own master needs two lights (it is a row of the Section); another one is shown with one while the page is edited */
      shown = x.own ? ids.length > 1 : ids.length > (ed ? 0 : 1);
    if (!shown || (!ed && x.mhide)) return null;
    return lightsMasterRow(secKey() + "~" + d.wid, ids, x.mn, x.mall, x.mo, masterMeta(m));
  },
  edit: function (d) {
    showPopup("lmaster-edit:" + secKey() + ":" + d.wid, true);
  },
});
