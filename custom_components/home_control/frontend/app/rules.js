/* Show rules: a section appears only while conditions hold. */

/* Show rules: a section can appear only while an entity is (or is not) in a given state. While editing it always shows, marked. */
var STATEOPT = {
  light: ["on", "off"],
  switch: ["on", "off"],
  input_boolean: ["on", "off"],
  binary_sensor: ["on", "off"],
  fan: ["on", "off"],
  person: ["home", "not_home"],
  device_tracker: ["home", "not_home"],
  media_player: ["playing", "paused", "idle", "off"],
  climate: ["off", "heat", "cool", "auto"],
  vacuum: ["cleaning", "docked", "returning", "paused", "error"],
  cover: ["open", "closed"],
  lock: ["locked", "unlocked"],
  sun: ["above_horizon", "below_horizon"],
  alarm_control_panel: ["disarmed", "armed_home", "armed_away", "triggered"],
};

/* A section shows only while every condition of its list holds (a saved device rule is its first condition, decision D-56). */
function ruleOk(s) {
  return !(s.and || []).some(function (c) {
    return !ruleEvalCond(c);
  });
}

function minsOf(t) {
  var p = String(t).split(":");
  return +p[0] * 60 + +p[1];
}

var RULE_DAYS = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/* Minutes since midnight and weekday (Monday = 0) of a moment in Home Assistant's time zone, so rules mean the same on a phone abroad as on the wall panel. */
function haClock(date) {
  var tz = H() && H().config && H().config.time_zone,
    parts;
  try {
    parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz || undefined,
      hourCycle: "h23",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
    }).formatToParts(date);
  } catch (e) {
    return { m: date.getHours() * 60 + date.getMinutes(), dow: (date.getDay() + 6) % 7 };
  }
  var p = {};
  parts.forEach(function (x) {
    p[x.type] = x.value;
  });
  return { m: (+p.hour % 24) * 60 + +p.minute, dow: RULE_DAYS[p.weekday] };
}

function ruleEvalCond(c) {
  var clock = haClock(new Date()),
    m = clock.m;
  if (c.c === "days") return !!c.days[clock.dow];
  if (c.c === "between") {
    var f = minsOf(c.from),
      t = minsOf(c.to);
    return f <= t ? m >= f && m < t : m >= f || m < t;
  }
  if (c.c === "home") {
    var P = persons();
    return c.v === "someone"
      ? P.some(function (id) {
          return V_(id) === "home";
        })
      : c.v === "nobody"
        ? !P.some(function (id) {
            return V_(id) === "home";
          })
        : V_(c.v) === "home";
  }
  if (c.c === "sun") return V_("sun.sun") === (c.v === "dark" ? "below_horizon" : "above_horizon");
  if (c.c === "sunrise") {
    var r = new Date(A("sun.sun").next_rising);
    if (isNaN(r)) return false;
    /* Before sunrise this is today's; after it, tomorrow's, which differs by a minute or two. */
    var rm = haClock(r).m;
    return c.op === "after" ? rm > minsOf(c.at) : rm < minsOf(c.at);
  }
  if (c.c === "users") {
    var me = H() && H().user ? H().user.id : "";
    return !c.ids.length || c.ids.indexOf(me) >= 0;
  }
  if (c.c === "state") return (condValue(c) === c.is) !== !!c.not;
  if (c.c === "sensor") {
    var x = parseFloat(condValue(c));
    if (!isFinite(x)) return false;
    return c.op === "above" ? x > c.val : c.op === "below" ? x < c.val : x >= c.val && x <= c.val2;
  }
  return false;
}

/* Rules that depend on the clock or on states are checked again while a page is open, so a section appears and disappears by itself. */
function ruleSig(scope) {
  return secOrder(scope)
    .map(function (s) {
      /* an item shown only while something holds draws the page again as well */
      var items = (s.devs || [])
        .map(function (d) {
          return d.when ? (itemShown(d) ? "1" : "0") : "";
        })
        .join("");
      return (s.hide ? "h" : ruleOk(s) ? "1" : "0") + items;
    })
    .join("");
}

var RULESIG = {};

/* Checked on every refresh: when a section's show rule starts or stops holding, the page is brought up to date. */
function ruleTick() {
  var scope = VIEW !== "home" && UIROOM[VIEW] ? "room:" + VIEW : "home";
  if (editing() || RULESIG[scope] === undefined) return;
  var sig = ruleSig(scope);
  if (sig !== RULESIG[scope]) {
    RULESIG[scope] = sig;
    LIVEPATCH_WAITING = true;
  }
}

function ruleStateText(v) {
  return cap(String(v).replace(/_/g, " "));
}

/* While editing, a hidden section stays on the page, dimmed and tagged, so it can be shown again from where it is. */
function hideMark(el) {
  el.classList.add("sec-hid");
  var h = el.querySelector(".sec-h");
  if (h) {
    var t = mk("span", "edtag2");
    t.textContent = _T("hidden");
    h.appendChild(t);
  }
}

function ruleMark(el) {
  el.classList.add("ed-rule");
  var h = el.querySelector(":scope>.sec-h");
  if (h) {
    var t = mk("span", "edtag2");
    t.textContent = _T("hidden_by_rule");
    h.appendChild(t);
  }
}

/* A section's conditions: one list, as a device has (decision D-56). While editing, the section always shows. */
function ruleControls(box, e, save, redraw, key) {
  ruleMore(box, e, save, key);
  if ((e.and || []).length) box.appendChild(hintRow(_T("while_editing_the_section_always_sho")));
}

function ruleMore(box, e, save, key) {
  box.appendChild(sep(_T("show_only_when"), "clock"));
  (e.and || []).forEach(function (c, i) {
    box.appendChild(
      pill("clock", condText(c), {
        sub: function () {
          return _T("all_of_these_must_be_true");
        },
        tap: function () {
          showPopup("sec-cond:" + key + ":" + i, true);
        },
      })
    );
  });
  if ((e.and || []).length < 8)
    box.appendChild(
      pill("plus", _T("add_a_condition"), {
        sub: function () {
          return (e.and || []).length ? "" : _T("cond_always");
        },
        tap: function () {
          condDraft({
            onSave: function (c) {
              (e.and = e.and || []).push(c);
              save();
            },
          });
        },
      })
    );
}

function secCondPage(b, id) {
  var q = id.split(":"),
    e = secById(q[0], q[1]),
    i = +q[2];
  if (!e || !e.and || !e.and[i]) return;
  condBody(
    b,
    e.and[i],
    function () {
      setSecOrder(scopeKey(q[0]), secOrder(scopeKey(q[0])));
      uiChanged();
    },
    function (box) {
      box.appendChild(
        pill("trash", _T("remove_this_condition"), {
          tap: function () {
            e.and.splice(i, 1);
            if (!e.and.length) delete e.and;
            uiChanged();
            popBack();
          },
        })
      );
    },
    true
  );
}
