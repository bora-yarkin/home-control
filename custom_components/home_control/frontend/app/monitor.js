/* Readings, lists and repeated tiles (decision D-54): what the reading widgets show of any entity (its state, or an attribute anywhere inside it), how a value is formatted, when it is a warning, a problem or stale, and the widgets built on that: the Value tile and the List. A popup or folder can repeat for every entity whose id starts with a text; inside such a popup `@` is the tile's entity and `@<suffix>` the entity whose id is the tile's plus the suffix. Everything here only reads: nothing calls a service. Sensor values are untrusted: they are written as text, never as markup, and lists and texts are capped. */

/* A reading is plain data, kept on a widget's settings (wx) or on a sensor tile (d.rd):
   id (an entity, or @ / @suffix inside a repeated popup), at (an attribute path: "disks.0.used_percent"), u (unit), dp (decimals 0-3), f (format),
   w and p (the warning and the problem limit), lo (1: the limits are lower limits), bad (states that are a problem), st (stale after so many seconds),
   ts (an attribute that holds the time of the data, instead of Home Assistant's own update time), att (1: problems go to Attention). */
var RDFMT = ["", "bytes", "bps", "dur", "ago", "pct"],
  RDSEG = "[A-Za-z0-9_ -]{1,60}",
  RDPATH = new RegExp("^" + RDSEG + "(\\." + RDSEG + "){0,4}$"),
  RDREF = /^@[a-z0-9_]{0,40}$/,
  RDSTALE = [0, 120, 180, 300, 600, 1800, 3600, 21600, 86400],
  RDMAX_TEXT = 120,
  LIST_MAX = 50,
  /* the narrowest a repeated tile is drawn */
  REP_TILE_W = 230,
  /* the entity of the repeated tile whose popup is being drawn (or checked for Attention) */
  REP = null;

/* ---- Home Assistant's clock ----
   The browser's clock may be wrong (a phone set by hand). The offset is the smallest gap seen between the browser's clock and the update time of a reading that
   has just changed while the page watched it; before any has changed, the smallest gap over every entity, which is the newest of them. */
var HA_SKEW = null,
  HA_SKEW_AT = 0,
  HA_SEEN = {};

function haSkew() {
  if (HA_SKEW !== null && Date.now() - HA_SKEW_AT < 600000) return HA_SKEW;
  var h = H(),
    best = null;
  if (h && h.states)
    Object.keys(h.states).forEach(function (id) {
      var t = Date.parse(h.states[id].last_updated);
      if (isFinite(t) && (best === null || Date.now() - t < best)) best = Date.now() - t;
    });
  /* a guess until a watched reading changes (haSeen): it can only make ages shorter by as long as the newest update is old, never longer */
  HA_SKEW = best === null ? 0 : best;
  HA_SKEW_AT = Date.now();
  return HA_SKEW;
}

/* A reading's entity changed while the page was open: how far the browser's clock is from Home Assistant's is that gap or less. */
function haSeen(id, updatedMs) {
  if (!isFinite(updatedMs) || HA_SEEN[id] === updatedMs) return;
  var first = HA_SEEN[id] === undefined;
  HA_SEEN[id] = updatedMs;
  if (first) return;
  var gap = Date.now() - updatedMs;
  if (HA_SKEW === null || HA_SKEW_AT === 0 || gap < HA_SKEW || Date.now() - HA_SKEW_AT >= 600000) {
    HA_SKEW = gap;
    HA_SKEW_AT = Date.now();
  }
}

/* Now, by Home Assistant's clock, in milliseconds. */
function haNow() {
  return Date.now() - haSkew();
}

/* ---- what a reading reads ---- */
function rdRefOk(id) {
  return typeof id === "string" && (ENTRE.test(id) || RDREF.test(id));
}

/* The entity a reference names now: itself, or inside a repeated popup the tile's entity with the suffix. */
function rdId(id) {
  if (typeof id !== "string" || !id) return "";
  if (id.charAt(0) !== "@") return id;
  return REP ? REP + id.slice(1) : "";
}

/* A value inside an attribute: "disks.0.used_percent". Only own properties are read. */
function rdPath(obj, path) {
  if (!path) return obj;
  var cur = obj;
  String(path)
    .split(".")
    .forEach(function (k) {
      if (cur === null || cur === undefined) return;
      if (Array.isArray(cur)) cur = /^\d{1,4}$/.test(k) ? cur[+k] : undefined;
      else if (typeof cur === "object") cur = Object.prototype.hasOwnProperty.call(cur, k) ? cur[k] : undefined;
      else cur = undefined;
    });
  return cur;
}

/* The settings of a reading, checked: only what is valid is kept, into `o`. */
function rdClean(x, o) {
  x = x && typeof x === "object" ? x : {};
  o = o || {};
  var num = function (v) {
    var n = Number(v);
    return v !== "" && v !== null && v !== undefined && isFinite(n) && Math.abs(n) <= 1e15 ? n : null;
  };
  if (typeof x.at === "string" && RDPATH.test(x.at)) o.at = x.at;
  if (typeof x.u === "string" && x.u.trim() && x.u.length <= 10 && !/[<>]/.test(x.u)) o.u = x.u;
  if (x.dp === 0 || x.dp === 1 || x.dp === 2 || x.dp === 3) o.dp = x.dp;
  if (RDFMT.indexOf(x.f) > 0) o.f = x.f;
  if (num(x.w) !== null) o.w = num(x.w);
  if (num(x.p) !== null) o.p = num(x.p);
  if (x.lo && (o.w !== undefined || o.p !== undefined)) o.lo = 1;
  var bad = (Array.isArray(x.bad) ? x.bad : []).filter(function (s, i, a) {
    return typeof s === "string" && s.length > 0 && s.length <= 40 && !/[<>]/.test(s) && a.indexOf(s) === i;
  });
  if (bad.length) o.bad = bad.slice(0, 8);
  var st = Math.round(Number(x.st));
  if (isFinite(st) && st >= 30 && st <= 604800) o.st = st;
  if (o.st && typeof x.ts === "string" && RDPATH.test(x.ts)) o.ts = x.ts;
  if (x.att) o.att = 1;
  var vn = vnClean(x.vn);
  if (vn) o.vn = vn;
  /* a fill bar under the value: the value that fills it */
  if (num(x.bar) !== null && x.bar > 0) o.bar = num(x.bar);
  return o;
}

/* Names for values (decision D-59): what a value is called on the dashboard ("vzdump" reads "Nightly backup", "passed" reads "Healthy"). At most 60, each a text of up to 40 characters named by up to 32. */
function vnClean(m) {
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  var o = {},
    n = 0;
  Object.keys(m).forEach(function (k) {
    var v = m[k];
    if (n < 60 && k.length > 0 && k.length <= 40 && !/[<>]/.test(k) && typeof v === "string" && v.trim() && v.length <= 32 && !/[<>]/.test(v)) {
      o[k] = v.trim();
      n++;
    }
  });
  return n ? o : null;
}

/* The name a value has been given, or null. */
function vnOf(vn, v) {
  if (!vn || v === undefined || v === null || typeof v === "object") return null;
  var k = String(v);
  return Object.prototype.hasOwnProperty.call(vn, k) ? vn[k] : null;
}

/* How full a bar is (0 to 1) for a value, or null when it is not a number. */
function barFrac(v, max) {
  var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!isFinite(n) || !(max > 0)) return null;
  return Math.max(0, Math.min(1, n / max));
}

/* A thin fill bar, coloured as the status it is in. */
function barEl() {
  var b = mk("div", "monbar", "<i></i>");
  b.set = function (f, cls) {
    b.style.visibility = f === null ? "hidden" : "";
    b.firstChild.style.width = Math.round((f || 0) * 1000) / 10 + "%";
    b.classList.remove("mon-p", "mon-w");
    if (cls) b.classList.add(cls);
  };
  return b;
}

/* The raw value a reading reads now: undefined when there is none. */
function rdRaw(r, id) {
  id = id || rdId(r.id);
  var s = id ? S(id) : null;
  if (!s) return undefined;
  if (!r.at) return V_(id);
  return rdPath(s.attributes || {}, r.at);
}

/* A time in milliseconds from a value that is one: Unix seconds, milliseconds or an ISO text. */
function rdTime(v) {
  if (typeof v === "number" && isFinite(v)) return v > 1e11 ? v : v * 1000;
  if (typeof v === "string" && v) {
    if (/^\d{9,13}(\.\d+)?$/.test(v)) return rdTime(Number(v));
    var t = Date.parse(v);
    return isFinite(t) ? t : null;
  }
  return null;
}

/* How old the data of a reading is, in seconds, by Home Assistant's clock; null when it cannot be told. */
function rdAge(r, id) {
  var s = S(id);
  if (!s) return null;
  var lu = Date.parse(s.last_updated);
  haSeen(id, lu);
  var t = r.ts ? rdTime(rdPath(s.attributes || {}, r.ts)) : lu;
  if (!t) return null;
  return Math.max(0, Math.round((haNow() - t) / 1000));
}

/* What a reading is now: k is "none" (no such entity), "off" (unavailable or unknown), "empty" (the entity is there, the value it reads is not), "bad", "warn" or "ok"; stale holds the age in seconds when it is older than allowed. */
function rdStatus(r, id) {
  id = id || rdId(r.id);
  var out = { k: "ok", v: undefined, stale: 0 };
  if (!id || !S(id)) {
    out.k = "none";
    return out;
  }
  var st = V_(id),
    down = st === "unavailable" || st === "unknown";
  out.v = rdRaw(r, id);
  if (down) {
    out.k = "off";
    if (r.at) out.v = undefined;
  } else if (out.v === undefined || out.v === null || out.v === "") {
    /* the entity is there but this value is not (an attribute that is empty for now): a dash, not "offline" */
    out.k = "empty";
    out.v = undefined;
  } else {
    var txt = typeof out.v === "object" ? "" : String(out.v),
      n = typeof out.v === "number" ? out.v : txt.trim() !== "" ? Number(txt) : NaN;
    if (r.bad && r.bad.indexOf(txt) >= 0) out.k = "bad";
    else if (isFinite(n)) {
      var past = function (lim) {
        return lim !== undefined && (r.lo ? n <= lim : n >= lim);
      };
      if (past(r.p)) out.k = "bad";
      else if (past(r.w)) out.k = "warn";
    }
  }
  if (r.st) {
    var age = rdAge(r, id);
    if (age !== null && age > r.st) out.stale = age;
  }
  return out;
}

/* ---- formatting ---- */
function fmtBytes(n) {
  var u = ["B", "KB", "MB", "GB", "TB", "PB"],
    i = 0,
    neg = n < 0;
  n = Math.abs(n);
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return (neg ? "-" : "") + (n >= 100 || i === 0 ? Math.round(n) : Math.round(n * 10) / 10) + " " + u[i];
}

function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  var d = Math.floor(sec / 86400),
    h = Math.floor((sec % 86400) / 3600),
    m = Math.floor((sec % 3600) / 60);
  if (d) return h ? _T("mon_dur_d", { d: d, h: h }) : _T("mon_dur_dd", { d: d });
  if (h) return m ? _T("mon_dur_h", { h: h, m: m }) : _T("mon_dur_hh", { h: h });
  if (m) return _T("mon_dur_m", { m: m });
  return _T("mon_dur_s", { s: sec });
}

/* "5 min ago" by Home Assistant's clock; a time to come reads "in 5 min". */
function fmtAgo(ms) {
  var diff = Math.round((haNow() - ms) / 1000),
    a = Math.abs(diff);
  if (a < 45) return _T("just_now");
  var t = fmtDur(a < 3600 ? Math.round(a / 60) * 60 : a < 86400 ? Math.round(a / 3600) * 3600 : Math.round(a / 86400) * 86400);
  return diff >= 0 ? _T("mon_ago", { x: t }) : _T("mon_in", { x: t });
}

function fmtDp(n, dp) {
  if (dp !== undefined) return n.toFixed(dp);
  return String(Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100);
}

/* The text of a value as a reading formats it. `unitOf` is the entity's own unit, used when the reading reads the state and names none. */
function rdFormat(r, v, unitOf) {
  if (v === undefined || v === null || v === "") return "–";
  var named = vnOf(r.vn, v);
  if (named !== null) return named;
  var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (r.f === "ago") {
    var t = rdTime(v);
    return t ? fmtAgo(t) : "–";
  }
  if (isFinite(n) && typeof v !== "boolean") {
    if (r.f === "bytes") return fmtBytes(n);
    if (r.f === "bps") return _T("mon_per_s", { x: fmtBytes(n) });
    if (r.f === "dur") return fmtDur(n);
    if (r.f === "pct") return fmtDp(n, r.dp === undefined ? 0 : r.dp) + "%";
    var u = r.u || unitOf || "";
    return fmtDp(n, r.dp) + (u ? (/^(%|°C|°F|°)$/.test(u) ? "" : " ") + u : "");
  }
  if (typeof v === "boolean") return v ? _T("mon_yes") : _T("mon_no");
  if (Array.isArray(v)) return _T("mon_n_items", { n: v.length });
  if (typeof v === "object") return _T("mon_n_items", { n: Object.keys(v).length });
  var s = String(v).slice(0, RDMAX_TEXT);
  return cap(s) + (r.u ? " " + r.u : "");
}

/* The text a reading shows now: its value, "Offline", or a dash. */
function rdText(r, id, status) {
  id = id || rdId(r.id);
  var s = status || rdStatus(r, id);
  if (s.k === "none" || s.k === "empty") return "–";
  if (s.k === "off") return _T("offline");
  return rdFormat(r, s.v, r.at ? "" : A(id).unit_of_measurement);
}

/* The class a tile or row takes for a status: only problems, warnings, stale and missing data are coloured. */
function rdClass(s) {
  return s.k === "bad" ? "mon-p" : s.k === "warn" ? "mon-w" : s.k === "off" || s.k === "none" ? "off" : s.stale ? "mon-s" : "";
}

/* The line that says a reading is old: "Stale · 12 min". */
function rdStaleText(s) {
  return s.stale ? _T("mon_stale_for", { x: fmtDur(s.stale) }) : "";
}

/* A dropdown row whose choices may include "nothing" (""): the dashboard's dropdown shows an empty value as a dash, so "nothing" travels as its own value and the
   person sees its words (State, As it is, None). */
var OPT_NONE = "$none";
function optRow(label, opts, cur, pick, icon, fmt) {
  return dropRow(
    label,
    opts.map(function (v) {
      return v === "" ? OPT_NONE : v;
    }),
    function () {
      var c = cur();
      return c === "" || c === undefined || c === null ? OPT_NONE : c;
    },
    function (v) {
      pick(v === OPT_NONE ? "" : v);
    },
    icon,
    function (v) {
      v = v === OPT_NONE ? "" : v;
      return fmt ? fmt(v) : cap(v);
    }
  );
}

/* ---- choosing what is read ---- */
/* Every path inside an entity's attributes that holds a value, up to three levels deep and the first item of a list. `want` picks "value" (numbers, texts, yes/no), "list" (lists and objects) or "any". */
function rdPaths(attrs, want) {
  var out = [];
  function walk(v, path, depth) {
    if (out.length >= 150) return;
    var isList = Array.isArray(v) || (v && typeof v === "object");
    if (path && (want === "any" || (want === "list" ? isList : !isList))) out.push(path);
    if (!isList || depth >= 3) return;
    if (Array.isArray(v)) {
      if (v.length && want !== "list") walk(v[0], path + ".0", depth + 1);
      return;
    }
    Object.keys(v).forEach(function (k) {
      if (!new RegExp("^" + RDSEG + "$").test(k)) return;
      if (!path && ["friendly_name", "icon", "entity_picture", "supported_features"].indexOf(k) >= 0) return;
      walk(v[k], path ? path + "." + k : k, depth + 1);
    });
  }
  walk(attrs || {}, "", 0);
  return out;
}

/* The entity a reading's settings show values of: inside a repeated popup, the first entity it repeats for. */
function rdSample(id, rep) {
  if (typeof id === "string" && id.charAt(0) === "@") {
    var first = rep ? repMatches(rep)[0] : "";
    return first ? first + id.slice(1) : "";
  }
  return id || "";
}

/* The repeat of the popup a device sits in, when that popup repeats; else null. */
function repOfDev(d) {
  var pages = ["home"].concat(Object.keys(UIROOM || {})),
    found = null;
  pages.forEach(function (p) {
    if (found) return;
    var arr = secOrder(scopeKey(p));
    arr.forEach(function (s) {
      if (found || !s.of || (s.devs || []).indexOf(d) < 0) return;
      arr.forEach(function (x) {
        (x.devs || []).forEach(function (w) {
          if (!found && w.kind === "widget" && w.w === "popup" && w.wid === s.of && w.wx && w.wx.rep) found = w.wx.rep;
        });
      });
    });
  });
  return found;
}

/* The row that chooses a reading's entity. In a repeated popup it offers the tile's own entity and a related one first. */
function rdEntityRow(box, r, save, o) {
  var rep = o.rep || null,
    label = o.label || _T("mon_entity");
  box.appendChild(
    pill(o.icon || "info", label, {
      sub: function () {
        if (!r.id) return _T("tap_to_choose");
        if (r.id === "@") return _T("mon_this_tile");
        if (r.id.charAt(0) === "@") return _T("mon_related", { x: r.id.slice(1) });
        return entName(r.id) + " · " + r.id;
      },
      tap: function () {
        function other() {
          pickEntity(label, o.doms || allDomains(), null, function (id) {
            r.id = id;
            delete r.at;
            save();
          });
        }
        if (!rep) return other();
        askSheet(label, [
          {
            label: _T("mon_this_tile"),
            fn: function () {
              r.id = "@";
              save();
            },
          },
          {
            label: _T("mon_related_pick"),
            fn: function () {
              repRelatedPick(rep, function (suffix) {
                r.id = "@" + suffix;
                delete r.at;
                save();
              });
            },
          },
          { label: _T("mon_another_entity"), fn: other },
        ]);
      },
    })
  );
}

/* The entities whose id is the first tile's entity plus something: their suffixes, to choose one. */
function repRelatedPick(rep, cb) {
  var first = repMatches(rep)[0];
  if (!first) {
    toast(_T("mon_no_match_yet"));
    return;
  }
  var list = Object.keys(H().states)
    .filter(function (id) {
      return id !== first && id.indexOf(first) === 0 && /^[a-z0-9_]{1,40}$/.test(id.slice(first.length));
    })
    .slice(0, 40);
  if (!list.length) {
    toast(_T("mon_no_related"));
    return;
  }
  askSheet(
    _T("mon_related_pick"),
    list.map(function (id) {
      return {
        label: entName(id) + " (" + id.slice(first.length) + ")",
        fn: function () {
          cb(id.slice(first.length));
        },
      };
    })
  );
}

/* What is read: the state, or one of the attribute paths of the entity. */
function rdAttrRow(box, r, save, sample, want) {
  var paths = rdPaths(A(sample), want || "value");
  if (r.at && paths.indexOf(r.at) < 0) paths.unshift(r.at);
  box.appendChild(
    optRow(
      _T("cond_reads"),
      want === "list" ? paths : [""].concat(paths),
      function () {
        return r.at || "";
      },
      function (v) {
        if (v) r.at = v;
        else delete r.at;
        save();
      },
      "info",
      function (v) {
        if (!v) return _T("state");
        var now = rdPath(A(sample), v),
          show = now === undefined || now === null ? "" : typeof now === "object" ? _T("mon_n_items", { n: Array.isArray(now) ? now.length : Object.keys(now).length }) : String(now).slice(0, 24);
        return v + (show ? " · " + show : "");
      }
    )
  );
}

/* How a value is written: format, unit and decimals. */
function rdFormatRows(box, r, save) {
  box.appendChild(
    optRow(
      _T("mon_format"),
      RDFMT,
      function () {
        return r.f || "";
      },
      function (v) {
        if (v) r.f = v;
        else delete r.f;
        save();
      },
      "tune",
      function (v) {
        return _T("mon_fmt_" + (v || "auto"));
      }
    )
  );
  if (!r.f || r.f === "pct")
    box.appendChild(
      seg(
        [
          ["", _T("mon_dp_auto")],
          ["0", "0"],
          ["1", "0.0"],
          ["2", "0.00"],
        ],
        r.dp === undefined ? "" : String(r.dp),
        function (v) {
          if (v === "") delete r.dp;
          else r.dp = +v;
          save();
        }
      )
    );
  if (!r.f)
    box.appendChild(
      textRow("edit", _T("mon_unit"), r.u || "", function (v) {
        if (v.trim()) r.u = v.trim().slice(0, 10);
        else delete r.u;
        save();
      }, 10)
    );
}

/* A fold of a settings page with an icon, so its words line up with the rows around it, which all have one. */
function iconFold(box, key, title, count, icon, build) {
  foldBlock(box, key, title, count, build);
  var heads = box.querySelectorAll(".ap-fold"),
    head = heads[heads.length - 1];
  if (head) head.insertAdjacentHTML("afterbegin", ic(icon));
}

/* A number field that keeps its name beside the value (a placeholder alone disappears once something is typed). */
function limitRow(label, val, fn) {
  var w = numRow("tune", label, val, fn, -1e15, 1e15),
    k = mk("span", "sqk");
  k.textContent = label;
  w.insertBefore(k, w.querySelector("input"));
  return w;
}

/* Limits, problem states, staleness and Attention: folded, since most readings need none of it. */
function rdLimitRows(box, r, save, sample, key) {
  var count = ["w", "p", "bad", "st", "att"].filter(function (k) {
    return r[k] !== undefined;
  }).length;
  iconFold(box, "rdlim:" + key, _T("mon_limits"), count ? _T("mon_n_set", { n: count }) : _T("off"), "alert", function (b) {
    b.appendChild(hintRow(_T("mon_limits_hint")));
    b.appendChild(
      seg(
        [
          ["", _T("mon_above")],
          ["1", _T("mon_below")],
        ],
        r.lo ? "1" : "",
        function (v) {
          if (v) r.lo = 1;
          else delete r.lo;
          save();
        }
      )
    );
    [
      ["w", _T("mon_warn_at")],
      ["p", _T("mon_problem_at")],
    ].forEach(function (x) {
      b.appendChild(
        limitRow(x[1], r[x[0]], function (v) {
          if (v === null) delete r[x[0]];
          else r[x[0]] = v;
          if (r.w === undefined && r.p === undefined) delete r.lo;
          save();
        })
      );
    });
    b.appendChild(sep(_T("mon_bad_states"), "alert"));
    (r.bad || []).forEach(function (s, i) {
      b.appendChild(
        pill("alert", cap(s), {
          sub: function () {
            return _T("tap_to_remove");
          },
          tap: function () {
            r.bad.splice(i, 1);
            if (!r.bad.length) delete r.bad;
            save();
          },
        })
      );
    });
    if ((r.bad || []).length < 8)
      b.appendChild(
        pill("plus", _T("mon_add_bad_state"), {
          tap: function () {
            valueChoices(sample, r.at, function (list) {
              var have = r.bad || [];
              askSheet(
                _T("mon_add_bad_state"),
                list
                  .filter(function (v) {
                    return have.indexOf(v) < 0;
                  })
                  .slice(0, 20)
                  .map(function (v) {
                    return {
                      label: cap(v),
                      fn: function () {
                        (r.bad = r.bad || []).push(v);
                        save();
                      },
                    };
                  })
                  .concat([
                    {
                      label: _T("mon_type_a_state"),
                      fn: function () {
                        textAsk(_T("mon_type_a_state"), "", 40, function (v) {
                          if (!v || /[<>]/.test(v)) return;
                          (r.bad = r.bad || []).push(v);
                          save();
                        });
                      },
                    },
                  ])
              );
            });
          },
        })
      );
    b.appendChild(sep(_T("mon_stale"), "clock"));
    b.appendChild(
      optRow(
        _T("mon_stale_after"),
        RDSTALE,
        function () {
          return r.st || 0;
        },
        function (v) {
          if (v) r.st = v;
          else {
            delete r.st;
            delete r.ts;
          }
          save();
        },
        "clock",
        function (v) {
          return v ? fmtDur(v) : _T("off");
        }
      )
    );
    if (r.st) {
      var times = rdPaths(A(sample), "value").filter(function (p) {
        var v = rdPath(A(sample), p);
        return (typeof v === "number" && v > 1e9 && v < 1e13) || (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v));
      });
      if (r.ts && times.indexOf(r.ts) < 0) times.unshift(r.ts);
      b.appendChild(
        optRow(
          _T("mon_time_from"),
          [""].concat(times),
          function () {
            return r.ts || "";
          },
          function (v) {
            if (v) r.ts = v;
            else delete r.ts;
            save();
          },
          "clock",
          function (v) {
            return v || _T("mon_time_ha");
          }
        )
      );
    }
    b.appendChild(sep(_T("attention"), "alert"));
    b.appendChild(
      pill("alert", _T("mon_to_attention"), {
        on: function () {
          return !!r.att;
        },
        sub: function () {
          return _T("mon_to_attention_sub");
        },
        tap: function () {
          if (r.att) delete r.att;
          else r.att = 1;
          save();
        },
      })
    );
  });
}

/* A fill bar's full value: empty for no bar. */
function barRow(box, r, save) {
  box.appendChild(
    limitRow(_T("mon_bar_full"), r.bar, function (v) {
      if (v && v > 0) r.bar = v;
      else delete r.bar;
      save();
    })
  );
}

/* Names for values: each value a person has named, and adding one from the values the entity has had (or typed). `list` gives the values to offer. */
function vnRows(box, r, save, key, list) {
  var n = r.vn ? Object.keys(r.vn).length : 0;
  iconFold(box, "vn:" + key, _T("mon_value_names"), n ? String(n) : _T("off"), "edit", function (b) {
    b.appendChild(hintRow(_T("mon_value_names_hint")));
    Object.keys(r.vn || {}).forEach(function (k) {
      b.appendChild(
        optionNameRow(k, r.vn[k], function (v) {
          if (v.trim()) r.vn[k] = v.trim().slice(0, 32);
          else delete r.vn[k];
          if (!Object.keys(r.vn).length) delete r.vn;
          save();
        })
      );
    });
    if (n < 60)
      b.appendChild(
        pill("plus", _T("mon_name_a_value"), {
          tap: function () {
            list(function (vals) {
              function named(v) {
                textAsk(_T("mon_name_for", { x: v }), "", 32, function (t) {
                  if (!t) return;
                  (r.vn = r.vn || {})[v] = t;
                  save();
                });
              }
              askSheet(
                _T("mon_name_a_value"),
                vals
                  .filter(function (v) {
                    return !r.vn || !Object.prototype.hasOwnProperty.call(r.vn, v);
                  })
                  .slice(0, 20)
                  .map(function (v) {
                    return {
                      label: v,
                      fn: function () {
                        named(v);
                      },
                    };
                  })
                  .concat([
                    {
                      label: _T("mon_type_a_state"),
                      fn: function () {
                        textAsk(_T("mon_type_a_state"), "", 40, function (v) {
                          if (v && !/[<>]/.test(v)) named(v);
                        });
                      },
                    },
                  ])
              );
            });
          },
        })
      );
  });
}

/* Everything a reading has, as rows of a settings page. `o`: {entity: false when the entity is fixed (a sensor tile), doms, rep, key}. */
function rdSettings(box, r, save, o) {
  o = o || {};
  if (o.entity !== false) rdEntityRow(box, r, save, { rep: o.rep, doms: o.doms, label: _T("mon_entity"), icon: "info" });
  var sample = rdSample(o.entity === false ? o.id : r.id, o.rep);
  if (!sample) return;
  rdAttrRow(box, r, save, sample, "value");
  rdFormatRows(box, r, save);
  barRow(box, r, save);
  vnRows(box, r, save, o.key || "x", function (cb) {
    valueChoices(sample, r.at, cb);
  });
  rdLimitRows(box, r, save, sample, o.key || "x");
}

/* The values a reading has had (the last day) and has now, for choosing a state: what Home Assistant's history says, newest first. */
var KNOWN = {};
function valueChoices(id, at, cb) {
  var now = id && S(id) ? (at ? rdPath(A(id), at) : V_(id)) : undefined,
    base = [];
  if (now !== undefined && now !== null && typeof now !== "object") base.push(String(now));
  if (id && !at) base = base.concat(stateOptions(id));
  var key = id + "|" + (at || "");
  function done(more) {
    cb(
      base.concat(more || []).filter(function (v, i, a) {
        return v && v.length <= 40 && a.indexOf(v) === i;
      })
    );
  }
  if (!id || at) return done();
  if (KNOWN[key]) return done(KNOWN[key]);
  var end = new Date();
  HA.history({
    start_time: new Date(end.getTime() - 86400000).toISOString(),
    end_time: end.toISOString(),
    entity_ids: [id],
    minimal_response: true,
    no_attributes: true,
  })
    .then(function (res) {
      var seen = [];
      ((res && res[id]) || []).slice(-200).reverse().forEach(function (p) {
        var s = p.s !== undefined ? p.s : p.state;
        if (typeof s === "string" && seen.indexOf(s) < 0 && seen.length < 20) seen.push(s);
      });
      KNOWN[key] = seen;
      done(seen);
    })
    .catch(function () {
      done();
    });
}

/* A short text typed in a bottom sheet. */
function textAsk(title, val, max, cb) {
  bottomSheet(function (box, close) {
    box.appendChild(mk("div", "as-t")).textContent = title;
    var w = mk("div", "as-t"),
      i = mk("input");
    i.type = "text";
    i.value = val || "";
    i.maxLength = max;
    w.appendChild(i);
    box.appendChild(w);
    var ok = mk("div", "as-b");
    ok.setAttribute("role", "button");
    ok.textContent = _T("ok");
    ok.addEventListener("click", function () {
      close();
      cb(i.value.trim());
    });
    box.appendChild(ok);
    var no = mk("div", "as-b cancel");
    no.setAttribute("role", "button");
    no.textContent = _T("cancel");
    no.addEventListener("click", close);
    box.appendChild(no);
    setTimeout(function () {
      i.focus();
    }, 380);
  });
}

/* ---- the value picker (decision D-55): {entity} or {entity:attribute} for a note or a state text ---- */
function valueToken(cb, rep) {
  function forEntity(id, ref) {
    var paths = rdPaths(A(id), "value").slice(0, 30);
    if (!paths.length) return cb("{" + ref + "}");
    askSheet(
      entName(id),
      [
        {
          label: _T("state") + " · " + String(V_(id)).slice(0, 24),
          fn: function () {
            cb("{" + ref + "}");
          },
        },
      ].concat(
        paths.map(function (p) {
          var v = rdPath(A(id), p);
          return {
            label: p + " · " + String(v === null || v === undefined ? "–" : v).slice(0, 24),
            fn: function () {
              cb("{" + ref + ":" + p + "}");
            },
          };
        })
      )
    );
  }
  function pick() {
    pickEntity(_T("mon_insert_value"), allDomains(), null, function (id) {
      setTimeout(function () {
        forEntity(id, id);
      }, 300);
    });
  }
  var first = rep ? repMatches(rep)[0] : "";
  if (!first) return pick();
  askSheet(_T("mon_insert_value"), [
    {
      label: _T("mon_this_tile"),
      fn: function () {
        forEntity(first, "@");
      },
    },
    { label: _T("mon_another_entity"), fn: pick },
  ]);
}

/* A row under a text field that inserts a value token at its end. */
function insertValueRow(getText, setText, rep) {
  return pill("plus", _T("mon_insert_value"), {
    sub: function () {
      return _T("mon_insert_value_sub");
    },
    tap: function () {
      valueToken(function (tok) {
        setText((getText() || "") + tok);
      }, rep);
    },
  });
}

/* ---- the Value tile ---- */
function rdTile(r, name, onTap) {
  var id = rdId(r.id),
    t = wxTile("monv", onTap),
    v = mk("b"),
    nm = mk("span"),
    sub = mk("i", "monst");
  nm.textContent = name;
  t.appendChild(v);
  var bar = r.bar ? barEl() : null;
  if (bar) t.appendChild(bar);
  t.appendChild(nm);
  t.appendChild(sub);
  function up() {
    var s = rdStatus(r, id);
    v.textContent = rdText(r, id, s);
    sub.textContent = rdStaleText(s);
    t.classList.remove("mon-p", "mon-w", "mon-s", "off");
    var c = rdClass(s);
    if (c) t.classList.add(c);
    if (bar) bar.set(s.k === "ok" || s.k === "warn" || s.k === "bad" ? barFrac(s.v, r.bar) : null, c);
  }
  up();
  reg(up);
  if (r.st) wxEvery(t, 30000, up);
  return t;
}

registerWidget("value", {
  title: _T("mon_value_tile"),
  icon: "info",
  desc: _T("mon_value_tile_desc"),
  sizes: ["xs", "s"],
  size: "xs",
  clean: function (x) {
    var o = {};
    if (rdRefOk(x.id)) o.id = x.id;
    return rdClean(x, o);
  },
  draw: function (d, x, ed) {
    if (!x.id) return ed ? pill("info", _T("mon_choose_entity"), {}) : null;
    var id = rdId(x.id);
    if (id && !wxVisible(id)) return null;
    return rdTile(x, d.name);
  },
  settings: function (box, d, save) {
    rdSettings(box, d.wx, save, { rep: repOfDev(d), key: d.wid });
  },
});

/* ---- the List widget ----
   wx: id, at (the list or object), nm / vl / sb (the field of an item shown as its name, its value and the line under it: "$key" is an object's key,
   "$value" an item that is not an object), f, u, dp (how the value is written), max (rows), he (1: hidden when empty),
   pf, po, pv (the rule that makes a row a problem: field, "is" / "not" / "above" / "below", value), att. */
var LISTOPS = ["is", "not", "above", "below"],
  LISTFIELD = /^(\$key|\$value|[A-Za-z0-9_ -]{1,60}(\.[A-Za-z0-9_ -]{1,60}){0,2})$/;

function listClean(x) {
  var o = {};
  if (rdRefOk(x.id)) o.id = x.id;
  if (typeof x.at === "string" && RDPATH.test(x.at)) o.at = x.at;
  ["nm", "vl", "sb"].forEach(function (k) {
    if (typeof x[k] === "string" && LISTFIELD.test(x[k])) o[k] = x[k];
  });
  if (RDFMT.indexOf(x.f) > 0) o.f = x.f;
  if (typeof x.u === "string" && x.u.trim() && x.u.length <= 10 && !/[<>]/.test(x.u)) o.u = x.u;
  if (x.dp === 0 || x.dp === 1 || x.dp === 2 || x.dp === 3) o.dp = x.dp;
  var mx = Math.round(Number(x.max));
  if (isFinite(mx) && mx >= 1 && mx <= LIST_MAX) o.max = mx;
  if (x.he) o.he = 1;
  if (typeof x.pf === "string" && LISTFIELD.test(x.pf) && LISTOPS.indexOf(x.po) >= 0 && typeof x.pv === "string" && x.pv.length <= 40 && !/[<>]/.test(x.pv)) {
    o.pf = x.pf;
    o.po = x.po;
    o.pv = x.pv;
  }
  if (x.att) o.att = 1;
  var vn = vnClean(x.vn);
  if (vn) o.vn = vn;
  var bar = Number(x.bar);
  if (x.bar !== undefined && isFinite(bar) && bar > 0 && bar <= 1e15) o.bar = bar;
  return o;
}

/* The items of a list reading now: [{key, item}], capped. A list of texts, a list of objects and an object (its entries) all work; anything else is no items. */
function listItems(x, id) {
  var v = rdRaw({ at: x.at }, id);
  if (Array.isArray(v))
    return v.slice(0, 500).map(function (it, i) {
      return { key: String(i), item: it };
    });
  if (v && typeof v === "object")
    return Object.keys(v)
      .slice(0, 500)
      .map(function (k) {
        return { key: k, item: v[k] };
      });
  return [];
}

function listField(row, f) {
  if (!f) return undefined;
  if (f === "$key") return row.key;
  if (f === "$value") return row.item && typeof row.item === "object" ? undefined : row.item;
  return row.item && typeof row.item === "object" ? rdPath(row.item, f) : undefined;
}

/* Whether a row is a problem by the list's rule. */
function listBad(x, row) {
  if (!x.pf) return false;
  var v = listField(row, x.pf),
    s = v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v),
    n = Number(s),
    lim = Number(x.pv);
  if (x.po === "is") return s === x.pv;
  if (x.po === "not") return s !== x.pv;
  if (!isFinite(n) || s === "" || !isFinite(lim)) return false;
  return x.po === "above" ? n > lim : n < lim;
}

/* A field of an item as text: the name and the line under it are plain, the value as the list formats it. */
function listText(v, vn) {
  if (v === undefined || v === null || v === "") return "";
  var named = vnOf(vn, v);
  if (named !== null) return named;
  if (typeof v === "object")
    return Array.isArray(v)
      ? v
          .map(function (x) {
            return listText(x, vn);
          })
          .filter(Boolean)
          .join(", ")
          .slice(0, RDMAX_TEXT)
      : _T("mon_n_items", { n: Object.keys(v).length });
  if (typeof v === "boolean") return v ? _T("mon_yes") : _T("mon_no");
  return String(v).slice(0, RDMAX_TEXT);
}

/* The default fields: the name is the first text field, or the key; the value the first number. */
function listGuess(x, rows) {
  var first = rows.filter(function (r) {
      return r.item && typeof r.item === "object" && !Array.isArray(r.item);
    })[0],
    keys = first ? Object.keys(first.item) : [];
  var nm = x.nm || (first ? keys.filter(function (k) { return typeof first.item[k] === "string"; })[0] || "$key" : rows.length && typeof rows[0].item !== "object" ? "$value" : "$key"),
    vl = x.vl || (first ? keys.filter(function (k) { return typeof first.item[k] === "number"; })[0] || "" : rows.length && typeof rows[0].item !== "object" && nm !== "$value" ? "$value" : "");
  return { nm: nm, vl: vl };
}

function listDraw(d, x, ed) {
  var id = rdId(x.id);
  if (!x.id || !x.at) return ed ? pill("drag", _T("mon_choose_list"), {}) : null;
  if (id && !wxVisible(id)) return null;
  var w = wxCard(d, d.icon || "drag"),
    holder = mk("div", "wrap");
  w.card.classList.add("monl");
  w.body.appendChild(holder);
  var key = null;
  function build() {
    var rows = listItems(x, id),
      g = listGuess(x, rows),
      max = x.max || 10,
      sig = JSON.stringify([rows.length, rows.slice(0, max)]).slice(0, 20000) + "|" + (S(id) ? V_(id) : "");
    var sec = w.card.closest ? w.card.closest(".wgt") : null;
    if (x.he && !ed) w.card.style.display = rows.length ? "" : "none";
    if (sec && x.he && !ed) sec.style.display = rows.length ? "" : "none";
    if (sig === key) return;
    key = sig;
    holder.innerHTML = "";
    if (!S(id)) {
      holder.appendChild(hintRow(_T("mon_not_found")));
      return;
    }
    if (!rows.length) {
      holder.appendChild(hintRow(_T("mon_list_empty")));
      return;
    }
    var bad = 0;
    rows.slice(0, max).forEach(function (row) {
      var r = mk("div", "mrow", "<span class='mk'><b></b><i></i></span><span class='mv'></span>"),
        isBad = listBad(x, row);
      if (isBad) {
        r.classList.add("mon-p");
        bad++;
      }
      r.querySelector("b").textContent = listText(listField(row, g.nm), x.vn) || "–";
      var sub = listText(listField(row, x.sb), x.vn);
      r.querySelector("i").textContent = sub;
      if (!sub) r.querySelector("i").remove();
      var v = listField(row, g.vl);
      r.querySelector(".mv").textContent = g.vl ? (typeof v === "object" && v !== null ? listText(v, x.vn) : rdFormat(x, v, "")) : "";
      if (x.bar && g.vl) {
        var b = barEl();
        b.set(barFrac(v, x.bar), isBad ? "mon-p" : "");
        r.querySelector(".mk").appendChild(b);
      }
      holder.appendChild(r);
    });
    if (rows.length > max) holder.appendChild(hintRow(_T("mon_n_more", { n: rows.length - max })));
  }
  reg(build);
  build();
  return w.card;
}

/* The fields of the items of a list, for choosing what each row shows. */
function listFields(x, id) {
  var rows = listItems(x, id),
    out = [];
  rows.slice(0, 5).forEach(function (r) {
    if (r.item && typeof r.item === "object" && !Array.isArray(r.item))
      rdPaths(r.item, "value").forEach(function (p) {
        if (out.indexOf(p) < 0 && LISTFIELD.test(p) && out.length < 60) out.push(p);
      });
  });
  var isObj = rows.length && rows[0].item && typeof rows[0].item === "object";
  return ["$key"].concat(isObj ? [] : ["$value"]).concat(out);
}

function listSettings(box, d, save) {
  var x = d.wx,
    rep = repOfDev(d);
  rdEntityRow(box, x, save, { rep: rep, label: _T("mon_entity"), icon: "drag" });
  var sample = rdSample(x.id, rep);
  if (!sample) return;
  rdAttrRow(box, x, save, sample, "list");
  if (!x.at) return;
  var fields = listFields(x, sample),
    fname = function (f) {
      return f === "$key" ? _T("mon_f_key") : f === "$value" ? _T("mon_f_value") : f;
    };
  [
    ["nm", _T("mon_row_name"), false],
    ["vl", _T("mon_row_value"), true],
    ["sb", _T("mon_row_sub"), true],
  ].forEach(function (k) {
    box.appendChild(
      optRow(
        k[1],
        (k[2] ? [""] : []).concat(fields),
        function () {
          return x[k[0]] || (k[2] ? "" : listGuess(x, listItems(x, sample)).nm);
        },
        function (v) {
          if (v) x[k[0]] = v;
          else delete x[k[0]];
          save();
        },
        "drag",
        function (v) {
          return v ? fname(v) : _T("mon_none");
        }
      )
    );
  });
  rdFormatRows(box, x, save);
  barRow(box, x, save);
  vnRows(box, x, save, "l" + d.wid, function (cb) {
    var seen = [];
    listItems(x, sample)
      .slice(0, 50)
      .forEach(function (r) {
        [x.nm || listGuess(x, [r]).nm, x.vl, x.sb].forEach(function (f) {
          var v = listField(r, f);
          if (v !== undefined && v !== null && typeof v !== "object" && seen.indexOf(String(v)) < 0 && String(v).length <= 40) seen.push(String(v));
        });
      });
    cb(seen);
  });
  box.appendChild(
    optRow(
      _T("mon_rows"),
      [3, 5, 10, 20, 30, 50],
      function () {
        return x.max || 10;
      },
      function (v) {
        if (v === 10) delete x.max;
        else x.max = v;
        save();
      },
      "drag",
      String
    )
  );
  box.appendChild(flagPill("eye", _T("mon_hide_empty"), x, "he", function (on) {
    return on ? _T("on_cap") : _T("off");
  }));
  var count = x.pf ? 1 : 0;
  iconFold(box, "lstlim:" + d.wid, _T("mon_row_problem"), count ? _T("mon_n_set", { n: 1 }) : _T("off"), "alert", function (b) {
    b.appendChild(hintRow(_T("mon_row_problem_hint")));
    b.appendChild(
      optRow(
        _T("mon_field"),
        [""].concat(fields),
        function () {
          return x.pf || "";
        },
        function (v) {
          if (v) {
            x.pf = v;
            x.po = x.po || "is";
            x.pv = x.pv || "";
          } else {
            delete x.pf;
            delete x.po;
            delete x.pv;
          }
          save();
        },
        "alert",
        function (v) {
          return v ? fname(v) : _T("off");
        }
      )
    );
    if (!x.pf) return;
    b.appendChild(
      seg(
        LISTOPS.map(function (op) {
          return [op, _T("mon_op_" + op)];
        }),
        x.po,
        function (v) {
          x.po = v;
          save();
        }
      )
    );
    b.appendChild(
      textRow("edit", _T("value"), x.pv || "", function (v) {
        x.pv = v.slice(0, 40);
        save();
      }, 40)
    );
    b.appendChild(
      pill("alert", _T("mon_to_attention"), {
        on: function () {
          return !!x.att;
        },
        sub: function () {
          return _T("mon_to_attention_sub");
        },
        tap: function () {
          if (x.att) delete x.att;
          else x.att = 1;
          save();
        },
      })
    );
  });
}

registerWidget("list", {
  title: _T("mon_list"),
  icon: "drag",
  desc: _T("mon_list_desc"),
  sizes: ["m", "l"],
  size: "m",
  clean: listClean,
  draw: listDraw,
  settings: listSettings,
});

/* ---- repeating (decision D-54) ----
   rep: pre (the start of the entity ids), has (only entities with this attribute), ex (entities left out), nm (an attribute that names a tile),
   s1 and s2 (two readings shown on a tile: attribute paths with their format), bad and warn (states that are a problem or a warning), att,
   ord (the order a person dragged the tiles into while editing; entities not in it follow by name). */
var REPPRE = /^[a-z_]+\.[a-z0-9_]{0,60}$/;

function repClean(r) {
  if (!r || typeof r !== "object" || typeof r.pre !== "string" || !REPPRE.test(r.pre)) return null;
  var o = { pre: r.pre },
    strs = function (a, re) {
      return (Array.isArray(a) ? a : []).filter(function (s, i, all) {
        return typeof s === "string" && re.test(s) && all.indexOf(s) === i;
      });
    };
  if (typeof r.has === "string" && RDPATH.test(r.has)) o.has = r.has;
  var ex = strs(r.ex, ENTRE).slice(0, 40);
  if (ex.length) o.ex = ex;
  /* only ids the repeat can still match: a changed start drops the old order */
  var ord = strs(r.ord, ENTRE)
    .filter(function (id) {
      return id.indexOf(o.pre) === 0;
    })
    .slice(0, 60);
  if (ord.length) o.ord = ord;
  if (typeof r.nm === "string" && RDPATH.test(r.nm)) o.nm = r.nm;
  ["s1", "s2"].forEach(function (k) {
    if (r[k] && typeof r[k] === "object" && typeof r[k].at === "string" && RDPATH.test(r[k].at)) {
      var s = rdClean(r[k], { at: r[k].at });
      delete s.att;
      delete s.st;
      delete s.ts;
      /* a short word before the value ("CPU 12%") */
      if (typeof r[k].l === "string" && r[k].l.trim() && r[k].l.length <= 16 && !/[<>]/.test(r[k].l)) s.l = r[k].l.trim();
      delete s.vn;
      o[k] = s;
    }
  });
  var bad = strs(r.bad, /^[^<>]{1,40}$/).slice(0, 8),
    warn = strs(r.warn, /^[^<>]{1,40}$/).slice(0, 8);
  if (bad.length) o.bad = bad;
  if (warn.length) o.warn = warn;
  var st = Math.round(Number(r.st));
  if (isFinite(st) && st >= 30 && st <= 604800) o.st = st;
  if (r.att) o.att = 1;
  /* names for the states of the tiles ("online" reads "Running") */
  var vn = vnClean(r.vn);
  if (vn) o.vn = vn;
  return o;
}

/* The entities a repeat is for now: those of its saved order first, in that order, then the others by name. Ids that are another entity's id plus a suffix are left out when that other entity matches too (sensor.x_cpu beside sensor.x), so only the main entities get tiles. */
function repMatches(rep) {
  var h = H();
  if (!rep || !h || !h.states) return [];
  var ids = Object.keys(h.states).filter(function (id) {
    if (id.indexOf(rep.pre) !== 0 || (rep.ex && rep.ex.indexOf(id) >= 0)) return false;
    return !rep.has || rdPath(h.states[id].attributes || {}, rep.has) !== undefined;
  });
  if (!rep.has)
    ids = ids.filter(function (id) {
      return !ids.some(function (o) {
        return o !== id && id.indexOf(o + "_") === 0;
      });
    });
  var ord = Array.isArray(rep.ord) ? rep.ord : [],
    place = function (id) {
      var i = ord.indexOf(id);
      return i < 0 ? ord.length : i;
    };
  return ids
    .sort(function (a, b) {
      return place(a) - place(b) || repName(rep, a).localeCompare(repName(rep, b));
    })
    .slice(0, 60);
}

function repName(rep, id) {
  var n = rep.nm ? rdPath(A(id), rep.nm) : null,
    named = vnOf(rep.vn, n);
  if (named !== null) return named;
  return typeof n === "string" && n ? n.slice(0, 40) : entName(id);
}

/* What a tile of a repeat is now. */
function repStatus(rep, id) {
  var s = rdStatus({ bad: rep.bad, st: rep.st }, id);
  if (s.k === "ok" && rep.warn && rep.warn.indexOf(String(V_(id))) >= 0) s.k = "warn";
  return s;
}

/* How many columns n tiles take in a row this wide: as many as fit, spread evenly over the rows. */
function repCols(n, width) {
  var max = Math.max(1, Math.floor((width + 10) / (REP_TILE_W + 10))),
    rows = Math.ceil(n / max);
  return Math.ceil(n / rows);
}

/* The tiles of a repeating Popup widget: one per entity, each opening the popup filled in with it. While the page is edited each tile has a grip, and the order it is dragged into is saved as `ord`. */
function repTiles(d, scope, ed) {
  var rep = d.wx.rep,
    box = mk("div", "wgt w-m monrep"),
    grid = mk("div", "glance"),
    key = null;
  box.appendChild(grid);
  /* balanced columns that fill the row: as many as fit at REP_TILE_W pixels, then spread evenly over the rows (10 tiles are two rows of 5, not 8 and 2) */
  function fit() {
    var n = grid.children.length,
      width = grid.clientWidth;
    if (!n || !width) return;
    var cols = "repeat(" + repCols(n, width) + ", minmax(0, 1fr))";
    if (grid.style.gridTemplateColumns !== cols) grid.style.gridTemplateColumns = cols;
  }
  /* on a resize, and on every update of the page (a section that did not change keeps its element, and these updates are the ones that reach it) */
  if (typeof ResizeObserver === "function") new ResizeObserver(fit).observe(grid);
  reg(fit);
  function build() {
    var ids = repMatches(rep),
      sig = ids.join(","),
      drawn = [],
      tiles = [];
    if (sig === key) return;
    key = sig;
    grid.innerHTML = "";
    if (!ids.length) {
      grid.appendChild(pill("info", _T("mon_no_match"), {
        sub: function () {
          return rep.pre + "…";
        },
      }));
      return;
    }
    ids.forEach(function (id) {
      if (!wxVisible(id)) return;
      var t = mk("div", "gb pane monr"),
        top = mk("div", "mrt", ic(d.icon || "apps") + "<span class='mrn'></span>"),
        st = mk("b"),
        sub = mk("i", "monst"),
        bars = {};
      top.querySelector(".mrn").textContent = repName(rep, id);
      t.appendChild(top);
      t.appendChild(st);
      /* a line with a bar is its own row: its word, the bar and the value */
      ["s1", "s2"].forEach(function (k) {
        if (!rep[k] || !rep[k].bar) return;
        var row = mk("div", "mbrow", "<span></span><span class='mbv'></span>"),
          b = barEl();
        row.firstChild.textContent = rep[k].l || "";
        row.insertBefore(b, row.lastChild);
        bars[k] = { row: row, bar: b };
        t.appendChild(row);
      });
      t.appendChild(sub);
      t.setAttribute("role", "button");
      t.addEventListener("click", function () {
        showPopup("wpop:" + scope + ":" + d.wid + ":" + id, true);
      });
      function up() {
        var s = repStatus(rep, id),
          bits = [];
        st.textContent = s.k === "none" ? "–" : svOk(id) ? vnOf(rep.vn, V_(id)) || cap(V_(id)) : _T("offline");
        ["s1", "s2"].forEach(function (k) {
          if (!rep[k]) return;
          var v = s.k === "off" ? undefined : rdPath(A(id), rep[k].at),
            has = v !== undefined && v !== null && v !== "";
          if (bars[k]) {
            bars[k].row.style.display = has ? "" : "none";
            bars[k].row.lastChild.textContent = has ? rdFormat(rep[k], v, "") : "";
            bars[k].bar.set(has ? barFrac(v, rep[k].bar) : null, rdClass(rdStatus(Object.assign({}, rep[k], { id: id }), id)));
            return;
          }
          if (has) bits.push((rep[k].l ? rep[k].l + " " : "") + rdFormat(rep[k], v, ""));
        });
        if (s.stale) bits.unshift(rdStaleText(s));
        sub.textContent = bits.join(" · ");
        t.classList.remove("mon-p", "mon-w", "mon-s", "off");
        var c = rdClass(s);
        if (c) t.classList.add(c);
      }
      up();
      reg(up);
      grid.appendChild(t);
      tiles.push(t);
      drawn.push(id);
    });
    /* the drawn tiles move among themselves; a tile hidden by its show-only-when keeps its place in the order */
    if (ed)
      edSort(tiles, function (f, t) {
        var full = ids.slice();
        edReorder(full, drawn, f, t);
        rep.ord = full;
        uiChanged();
      });
    fit();
  }
  reg(build);
  build();
  return box;
}

/* A repeat's settings: what it matches (with the entities it finds now), what a tile shows and what is a problem. */
function repSettings(box, d, save, onlyMatch) {
  var rep = d.wx.rep;
  box.appendChild(sep(_T("mon_repeat"), "apps"));
  box.appendChild(hintRow(_T("mon_repeat_hint")));
  box.appendChild(
    pill("apps", _T("mon_repeat_for"), {
      on: function () {
        return !!d.wx.rep;
      },
      sub: function () {
        return rep ? _T("mon_repeat_n", { n: repMatches(rep).length }) : _T("off");
      },
      tap: function () {
        if (d.wx.rep) {
          delete d.wx.rep;
          save();
          return;
        }
        pickEntity(_T("mon_repeat_like"), allDomains(), null, function (id) {
          /* the start of the chosen entity's id, up to its last word: sensor.lab_server -> sensor.lab_ */
          var cut = id.lastIndexOf("_");
          d.wx.rep = { pre: cut > id.indexOf(".") ? id.slice(0, cut + 1) : id };
          save();
        });
      },
    })
  );
  if (!rep) return;
  box.appendChild(
    textRow("edit", _T("mon_repeat_pre"), rep.pre, function (v) {
      if (REPPRE.test(v.trim())) {
        rep.pre = v.trim();
        save();
      } else toast(_T("mon_repeat_pre_bad"));
    }, 60)
  );
  var ids = repMatches(rep),
    first = ids[0] || "";
  if (first) {
    var paths = rdPaths(A(first), "any");
    box.appendChild(
      optRow(
        _T("mon_repeat_has"),
        [""].concat(paths),
        function () {
          return rep.has || "";
        },
        function (v) {
          if (v) rep.has = v;
          else delete rep.has;
          save();
        },
        "tune",
        function (v) {
          return v || _T("mon_repeat_has_any");
        }
      )
    );
  }
  iconFold(box, "repids:" + d.wid, _T("mon_repeat_found"), String(ids.length), "apps", function (b) {
    ids.concat(rep.ex || []).forEach(function (id) {
      var out = (rep.ex || []).indexOf(id) >= 0;
      b.appendChild(
        pill(sensorIcon(id), repName(rep, id), {
          on: function () {
            return !out;
          },
          sub: function () {
            return id;
          },
          tap: function () {
            if (out) rep.ex.splice(rep.ex.indexOf(id), 1);
            else (rep.ex = rep.ex || []).push(id);
            if (rep.ex && !rep.ex.length) delete rep.ex;
            save();
          },
        })
      );
    });
  });
  if (!first || onlyMatch) return;
  var vals = rdPaths(A(first), "value");
  box.appendChild(sep(_T("mon_tile_shows"), "info"));
  box.appendChild(
    optRow(
      _T("mon_tile_name"),
      [""].concat(vals),
      function () {
        return rep.nm || "";
      },
      function (v) {
        if (v) rep.nm = v;
        else delete rep.nm;
        save();
      },
      "edit",
      function (v) {
        return v || _T("mon_entity_name");
      }
    )
  );
  ["s1", "s2"].forEach(function (k, i) {
    box.appendChild(
      optRow(
        _T(i ? "mon_tile_line2" : "mon_tile_line1"),
        [""].concat(vals),
        function () {
          return rep[k] ? rep[k].at : "";
        },
        function (v) {
          if (v) rep[k] = Object.assign({}, rep[k] || {}, { at: v });
          else delete rep[k];
          save();
        },
        "info",
        function (v) {
          if (!v) return _T("mon_none");
          var now = rdPath(A(first), v);
          return v + (now !== undefined && now !== null && typeof now !== "object" ? " · " + String(now).slice(0, 20) : "");
        }
      )
    );
    if (rep[k]) {
      box.appendChild(
        textRow("edit", _T("mon_line_label"), rep[k].l || "", function (v) {
          if (v.trim()) rep[k].l = v.trim().slice(0, 16);
          else delete rep[k].l;
          save();
        }, 16)
      );
      rdFormatRows(box, rep[k], save);
      barRow(box, rep[k], save);
    }
  });
  vnRows(box, rep, save, "r" + d.wid, function (cb) {
    var seen = [];
    ids.forEach(function (id) {
      var v = String(V_(id));
      if (seen.indexOf(v) < 0) seen.push(v);
    });
    cb(seen);
  });
  iconFold(box, "replim:" + d.wid, _T("mon_limits"), rep.bad || rep.warn || rep.st || rep.att ? _T("on_cap") : _T("off"), "alert", function (b) {
    [
      ["bad", _T("mon_bad_states"), "alert"],
      ["warn", _T("mon_warn_states"), "info"],
    ].forEach(function (g) {
      b.appendChild(sep(g[1], g[2]));
      (rep[g[0]] || []).forEach(function (s, i) {
        b.appendChild(
          pill(g[2], cap(s), {
            sub: function () {
              return _T("tap_to_remove");
            },
            tap: function () {
              rep[g[0]].splice(i, 1);
              if (!rep[g[0]].length) delete rep[g[0]];
              save();
            },
          })
        );
      });
      b.appendChild(
        pill("plus", _T("mon_add_state"), {
          tap: function () {
            var seen = [];
            ids.forEach(function (id) {
              var v = String(V_(id));
              if (seen.indexOf(v) < 0) seen.push(v);
            });
            askSheet(
              g[1],
              seen
                .concat(stateOptions(first))
                .filter(function (v, i, a) {
                  return a.indexOf(v) === i && (rep[g[0]] || []).indexOf(v) < 0;
                })
                .slice(0, 20)
                .map(function (v) {
                  return {
                    label: cap(v),
                    fn: function () {
                      (rep[g[0]] = rep[g[0]] || []).push(v);
                      save();
                    },
                  };
                })
                .concat([
                  {
                    label: _T("mon_type_a_state"),
                    fn: function () {
                      textAsk(_T("mon_type_a_state"), "", 40, function (v) {
                        if (v && !/[<>]/.test(v)) {
                          (rep[g[0]] = rep[g[0]] || []).push(v);
                          save();
                        }
                      });
                    },
                  },
                ])
            );
          },
        })
      );
    });
    b.appendChild(sep(_T("mon_stale"), "clock"));
    b.appendChild(
      optRow(
        _T("mon_stale_after"),
        RDSTALE,
        function () {
          return rep.st || 0;
        },
        function (v) {
          if (v) rep.st = v;
          else delete rep.st;
          save();
        },
        "clock",
        function (v) {
          return v ? fmtDur(v) : _T("off");
        }
      )
    );
    b.appendChild(
      pill("alert", _T("mon_to_attention"), {
        on: function () {
          return !!rep.att;
        },
        sub: function () {
          return _T("mon_to_attention_sub");
        },
        tap: function () {
          if (rep.att) delete rep.att;
          else rep.att = 1;
          save();
        },
      })
    );
  });
}

/* ---- Attention (decision D-54): problems of the widgets that ask for it ---- */
function monAlertOf(name, s, text, every) {
  /* the Status widget's verdict counts problems; a warning (amber) is for Attention when a widget asks for it */
  if (s.k === "bad" || (s.k === "warn" && !every)) return [name + ": " + text, "", null];
  /* a reading that is offline because its machine is (a stopped guest's CPU) says so on its own tile; the verdict does not repeat it */
  if (s.k === "off" && !every) return [_T("is_offline", { x: name }), "", null];
  if (s.stale) return [_T("mon_alert_stale", { x: name }), rdStaleText(s), null];
  return null;
}

/* Every problem of a reading, list or repeat whose widget sends its problems to Attention, on any page and in any popup. With `page`, only that page's; with
   `every`, also of the widgets that do not send theirs to Attention (the Status widget sums up its own page). */
function monAlerts(page, every) {
  var out = [];
  if (typeof UIROOM !== "object" || typeof secOrder !== "function") return out;
  var pages = page ? [page] : ["home"].concat(Object.keys(UIROOM)),
    asks = function (x) {
      return every || !!x;
    },
    /* a reading the Status widget counts: one that has limits, problem states or a staleness to watch */
    watches = function (r) {
      return r.w !== undefined || r.p !== undefined || !!r.bad || !!r.st;
    };
  function goTo(p) {
    return function () {
      alertGo(p);
    };
  }
  function check(d, page) {
    if (d.hide || (d.when && !itemShown(d))) return;
    var x = d.kind === "widget" ? d.wx || {} : d.rd || null;
    if (!x) return;
    if (d.kind === "sensor" && d.rd && (d.rd.att || (every && watches(d.rd))) && wxVisible(d.id)) {
      var ss = rdStatus(d.rd, d.id),
        a1 = monAlertOf(d.name, ss, rdText(d.rd, d.id, ss), every && !d.rd.att);
      if (a1) out.push([a1[0], a1[1], goTo(page)]);
    }
    if (d.kind !== "widget") return;
    if ((d.w === "value" || d.w === "ring" || d.w === "sparkline") && (x.att || (every && watches(x))) && x.id && rdId(x.id) && wxVisible(rdId(x.id))) {
      var id = rdId(x.id),
        s = rdStatus(x, id),
        a = monAlertOf(REP ? repName({}, REP) + " · " + d.name : d.name, s, rdText(x, id, s), every && !x.att);
      if (a && s.k !== "none") out.push([a[0], a[1], goTo(page)]);
    }
    if (d.w === "list" && asks(x.att) && x.pf && rdId(x.id) && wxVisible(rdId(x.id))) {
      var lid = rdId(x.id),
        g = null,
        bad = listItems(x, lid).filter(function (r) {
          return listBad(x, r);
        });
      if (bad.length) {
        g = listGuess(x, bad);
        var who = (REP ? repName({}, REP) + " · " : "") + d.name;
        out.push([
          bad.length === 1 ? _T("mon_alert_row", { x: who }) : _T("mon_alert_rows", { x: who, n: bad.length }),
          bad
            .slice(0, 3)
            .map(function (r) {
              return listText(listField(r, g.nm), x.vn);
            })
            .join(" · "),
          goTo(page),
        ]);
      }
    }
    if (d.w === "popup" && x.rep && asks(x.rep.att))
      repMatches(x.rep).filter(wxVisible).forEach(function (id) {
        var s = repStatus(x.rep, id),
          a = monAlertOf(repName(x.rep, id), s, svOk(id) ? vnOf(x.rep.vn, V_(id)) || cap(V_(id)) : _T("offline"));
        if (a) out.push([a[0], a[1], goTo(page)]);
      });
  }
  pages.forEach(function (p) {
    var arr = secOrder(scopeKey(p));
    arr.forEach(function (s) {
      if (s.hide || (!s.of && !ruleOk(s))) return;
      var owner = null;
      if (s.of)
        arr.forEach(function (x) {
          (x.devs || []).forEach(function (w) {
            if (w.kind === "widget" && w.w === "popup" && w.wid === s.of) owner = w;
          });
        });
      var reps = owner && owner.wx && owner.wx.rep ? repMatches(owner.wx.rep).filter(wxVisible) : [null];
      reps.forEach(function (ent) {
        var was = REP;
        REP = ent;
        try {
          (s.devs || []).forEach(function (d) {
            check(d, p);
          });
        } finally {
          REP = was;
        }
      });
    });
  });
  return out.slice(0, 30);
}

/* ---- the Status widget (decision D-59): one verdict for a page ----
   "No problems", or how many problems and which, in words: the problems of the widgets on its page (whether or not they go to
   Attention) and, optionally, a list of sentences an entity publishes (wx.id, wx.at). */
function statusLines(x, page) {
  var lines = monAlerts(page, true).map(function (a) {
    return a[0] + (a[1] ? " · " + a[1] : "");
  });
  if (x.id && x.at) {
    var id = rdId(x.id);
    if (id && wxVisible(id))
      listItems(x, id).forEach(function (r) {
        var t = listText(r.item, x.vn);
        if (t && lines.indexOf(t) < 0) lines.push(t);
      });
  }
  return lines;
}

/* Since when each problem of a page has been shown (decision D-63): the first time a screen saw it, kept on that screen across reloads and forgotten
   once the problem is gone. A screen that was closed when a problem began says when it was opened. Keyed by the problem's first part, so a detail
   that changes (a count, a value) does not reset it. */
function statusSince(page, lines, now) {
  var all = deviceGet("mon_seen", {}) || {},
    seen = all[page] || {},
    keep = {};
  lines.forEach(function (t) {
    var k = t.split(" · ")[0];
    keep[k] = seen[k] || now;
  });
  all[page] = keep;
  if (JSON.stringify(seen) !== JSON.stringify(keep)) deviceSet("mon_seen", all);
  return keep;
}

function sinceText(ms, now) {
  var d = new Date(ms),
    today = new Date(now).toDateString() === d.toDateString(),
    hm = tfmt(d, { hour: "2-digit", minute: "2-digit" });
  return _T("mon_since", { x: today ? hm : d.toLocaleDateString(LOC(), { weekday: "short" }) + " " + hm });
}

registerWidget("status", {
  title: _T("mon_status"),
  icon: "check",
  desc: _T("mon_status_desc"),
  sizes: ["m"],
  size: "m",
  clean: function (x) {
    var o = {};
    if (rdRefOk(x.id) && typeof x.at === "string" && RDPATH.test(x.at)) {
      o.id = x.id;
      o.at = x.at;
    }
    var vn = vnClean(x.vn);
    if (vn) o.vn = vn;
    return o;
  },
  draw: function (d, x) {
    var page = secKey(),
      c = mk("div", "monstat pane", "<div class='mst'><b></b><div class='msl'></div><i class='msu'></i></div>"),
      okIc = mk("span", "ic", svg("check")),
      badIc = mk("span", "ic", svg("alert")),
      key = null;
    c.insertBefore(badIc, c.firstChild);
    c.insertBefore(okIc, c.firstChild);
    function up() {
      var lines = statusLines(x, page),
        sig = lines.join("|");
      if (sig === key) return;
      key = sig;
      c.classList.toggle("mon-w", lines.length > 0);
      okIc.style.display = lines.length ? "none" : "";
      badIc.style.display = lines.length ? "" : "none";
      c.querySelector("b").textContent = !lines.length ? _T("mon_all_fine") : lines.length === 1 ? _T("mon_one_look") : _T("mon_n_look", { n: lines.length });
      var box = c.querySelector(".msl"),
        now = Date.now(),
        since = statusSince(page, lines, now);
      box.innerHTML = "";
      lines.slice(0, 4).forEach(function (t) {
        box.appendChild(mk("div")).textContent = t + " · " + sinceText(since[t.split(" · ")[0]], now);
      });
      if (lines.length > 4) box.appendChild(mk("div", "more")).textContent = _T("mon_n_more", { n: lines.length - 4 });
    }
    /* how fresh the data is, when the widget reads an entity: the page is live, and this says so */
    function fresh() {
      var id = x.id ? rdId(x.id) : "",
        age = id && S(id) ? rdAge({}, id) : null;
      c.querySelector(".msu").textContent = age === null ? "" : _T("mon_updated", { x: age < 45 ? _T("just_now") : fmtAgo(haNow() - age * 1000) });
    }
    up();
    fresh();
    reg(up);
    reg(fresh);
    wxEvery(c, 10000, fresh);
    return c;
  },
  settings: function (box, d, save) {
    box.appendChild(hintRow(_T("mon_status_hint")));
    var x = d.wx;
    rdEntityRow(box, x, function () {
      if (!x.id) delete x.at;
      save();
    }, { label: _T("mon_status_more"), icon: "drag" });
    if (x.id) rdAttrRow(box, x, save, rdSample(x.id, null), "list");
  },
});

