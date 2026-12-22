/* Foundation: first-paint theme, safe areas, access to Home Assistant data, sending commands, offline state, and small helpers every other file uses. */

/* Runs before anything is drawn so the page never shows the wrong theme first: a saved light theme adds the class and the accent colour is set at once. */
(function () {
  var p = deviceGet("db_prefs", {}),
    light =
      p.theme === "light" ||
      (p.theme === "auto" && !!window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
  if (light) document.body.classList.add("light");
  document.documentElement.style.setProperty(
    "--acc",
    /^#[0-9a-f]{6}$/.test(p.accHex) ? p.accHex : "hsl(" + (typeof p.accH === "number" ? p.accH : 174) + ",82%," + (light ? 46 : 62) + "%)"
  );
})();

(function () {
  var d = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
  Object.defineProperty(Node.prototype, "textContent", {
    configurable: true,
    get: d.get,
    set: function (v) {
      var t = String(v);
      if (this.nodeType === 1) {
        var c = this.firstChild;
        if (c && c.nodeType === 3 && !c.nextSibling && c.data === t) return;
        if (!c && t === "") return;
      }
      d.set.call(this, v);
    },
  });
})();

var VIEW = window.HA.route.get() || "home";

/* This device's own storage. The browser can refuse it (private windows, a full quota) and the page works without it, so a failed read is "nothing stored" and a failed write is dropped. Values are kept as JSON. */
function deviceGet(key, fallback) {
  try {
    var raw = localStorage.getItem(key);
    var v = raw === null ? null : JSON.parse(raw);
    return v === null ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

function deviceSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

/* Keeps a drag with the element that started it. The browser refuses when the pointer has already gone (a quick lift), and then there is nothing to keep. */
function capturePointer(el, e) {
  if (!e || e.pointerId === undefined) return;
  try {
    el.setPointerCapture(e.pointerId);
  } catch (x) {}
}

/* Runs each live update on its own so that one that fails does not stop the others. A failure is written to the console once per message, not on every refresh. */
var UPDATE_FAILURES = {};
function runUpdates(list, what) {
  list.forEach(function (f) {
    try {
      f();
    } catch (e) {
      var key = what + ": " + (e && e.message);
      if (UPDATE_FAILURES[key]) return;
      UPDATE_FAILURES[key] = true;
      console.error("Home Control: " + what + " failed", e);
    }
  });
}

var LIVE = [],
  SLIVE = [],
  CUR = LIVE,
  dragging = 0,
  DRAGAT = 0,
  MENU = null,
  STACK = [],
  CURRENT = null,
  SHEET = null;

function reg(f) {
  CUR.push(f);
}

function H() {
  return window.HA.hass();
}

/* Lights that exist only in the dashboard (see vlights.js): read before Home Assistant's own. */
var VLIGHT = {};

function S(id) {
  if (VLIGHT[id]) return VLIGHT[id];
  var h = H();
  return h ? h.states[id] : undefined;
}

function A(id) {
  var s = S(id);
  return (s && s.attributes) || {};
}

/* What a command is about to do is drawn at once, not when each device reports back: ten lights turned off together answer one after another (each integration in its own time), and the page used to change one row at a time. The state is kept only until Home Assistant reports the target or any other change, or for OPT_MS, so a command that fails never leaves a wrong state on the page. */
var OPT = {},
  OPT_MS = 4000,
  OPT_DOM = { light: 1, switch: 1, fan: 1, input_boolean: 1 },
  OPT_PAINT = 0;

function V_(id) {
  var s = S(id),
    v = s ? s.state : "unavailable",
    o = OPT[id];
  if (!o) return v;
  if (v === o.to || v !== o.from || Date.now() > o.until) {
    delete OPT[id];
    return v;
  }
  return o.to;
}

/* The brightness (0-255) of a light that is on. A light switched on a moment ago has none until it reports: the one the command asked for, or full. */
function briNow(id) {
  var b = A(id).brightness;
  if (b) return b;
  var o = OPT[id];
  return o && o.to === "on" ? o.bri || 255 : 0;
}

function optStart(d, s, data) {
  if (!OPT_DOM[d] || (s !== "turn_on" && s !== "turn_off" && s !== "toggle")) return;
  entIds(data).forEach(function (id) {
    var cur = S(id) && S(id).state;
    if (cur !== "on" && cur !== "off") return;
    var to = s === "toggle" ? (cur === "on" ? "off" : "on") : s === "turn_on" ? "on" : "off";
    if (to === cur) return;
    OPT[id] = {
      from: cur,
      to: to,
      until: Date.now() + OPT_MS,
      bri: data && data.brightness_pct ? Math.round(data.brightness_pct * 2.55) : 0,
    };
  });
  if (!OPT_PAINT)
    OPT_PAINT = requestAnimationFrame(function () {
      OPT_PAINT = 0;
      refresh();
    });
}

function optDrop(data) {
  entIds(data).forEach(function (id) {
    delete OPT[id];
  });
}

var CMDERR = 0,
  VERSEQ = {},
  VER_DOM = { light: 1, switch: 1, fan: 1, input_boolean: 1, humidifier: 1 };

function cmdFail(s, e) {
  var now = Date.now();
  if (now - CMDERR < 2500) return;
  CMDERR = now;
  var m = (e && (e.message || (e.body && e.body.message))) || "";
  var what = String(s).replace(/_/g, " ");
  toast(m ? _T("command_failed_why", { x: what, why: String(m).slice(0, 70) }) : _T("command_failed", { x: what }));
}

function entName(id) {
  return A(id).friendly_name || id;
}

function verifyCmd(d, s, data) {
  var ids = entIds(data);
  if (ids.length !== 1 || !VER_DOM[d] || (s !== "turn_on" && s !== "turn_off" && s !== "toggle"))
    return;
  var id = ids[0],
    before = V_(id),
    seq = (VERSEQ[id] || 0) + 1;
  VERSEQ[id] = seq;
  if (before === "unavailable") {
    toast(_T("is_unavailable", { x: entName(id) }));
    return;
  }
  setTimeout(function () {
    if (VERSEQ[id] !== seq) return;
    var now = V_(id),
      ok = s === "turn_on" ? now === "on" : s === "turn_off" ? now === "off" : now !== before;
    if (now === "unavailable") toast(_T("is_unavailable", { x: entName(id) }));
    else if (!ok) toast(_T("didn_t_respond", { x: entName(id) }));
  }, 6000);
}

/* While the connection to Home Assistant is down a command would be lost silently, so say so and keep the controls from pretending. Commands wait a few seconds for it (holdCmd); the banners wait BANNER_AFTER ms, because a connection that comes back at once (a phone waking up) is not worth a warning. */
var OFFLINE = false,
  BANNER_AFTER = 1500,
  DOWNSEEN = 0;

function offlineBanner() {
  if (!OFFLINE || document.getElementById("offline")) return;
  var b = mk("div", "offline pane");
  b.id = "offline";
  b.setAttribute("role", "status");
  b.textContent = _T("connection_to_home_assistant_lost_co");
  document.body.appendChild(b);
}

function offlineSet(v) {
  if (OFFLINE === v) return;
  OFFLINE = v;
  if (v) {
    setTimeout(offlineBanner, BANNER_AFTER);
    return;
  }
  var b = document.getElementById("offline");
  if (b) {
    b.remove();
    toast(_T("connected_again"));
  }
  refresh();
  holdFlush();
}

/* Roadmap P7-2, the owner's choice: a command given while the connection is coming back (opening the app, a phone waking up) is held for
   HOLD_MS and sent once it is back, instead of being refused. Only the latest command per device is kept, so two taps on a light while waiting
   send the second. A command that waits longer is dropped, and the page says it was not sent. */
var HELD = {},
  HOLD_MS = 10000;

function holdKey(d, s, data) {
  var ids = entIds(data).slice().sort();
  return ids.length ? ids.join(",") : d + "." + s + ":" + JSON.stringify(data || {});
}

function holdCmd(d, s, data) {
  var k = holdKey(d, s, data),
    first = !Object.keys(HELD).length;
  HELD[k] = { d: d, s: s, data: data, at: Date.now() };
  if (first) toast(_T("held_until_connected"));
  setTimeout(function () {
    var c = HELD[k];
    if (!c || Date.now() - c.at < HOLD_MS) return;
    delete HELD[k];
    toast(_T("not_connected_to_home_assistant"));
  }, HOLD_MS + 50);
}

function holdFlush() {
  var now = Date.now(),
    cmds = HELD;
  HELD = {};
  Object.keys(cmds).forEach(function (k) {
    var c = cmds[k];
    if (now - c.at <= HOLD_MS) callRaw(c.d, c.s, c.data);
  });
}

function offlineInit() {
  var h = H();
  if (!h) return;
  HA.onConnection(
    function () {
      offlineSet(true);
    },
    function () {
      offlineSet(false);
    }
  );
  if (h.connected === false) offlineSet(true);
}

function callRaw(d, s, data) {
  if (d === "light") {
    data = vlightDispatch(s, data);
    if (!data) return Promise.resolve();
  }
  var h = H();
  if (!h) {
    toast(_T("can_t_reach_home_assistant"));
    return;
  }
  if (OFFLINE) {
    holdCmd(d, s, data);
    return;
  }
  var p;
  try {
    p = h.callService(d, s, data);
  } catch (e) {
    cmdFail(s, e);
    return;
  }
  if (p && p.catch)
    p.catch(function (e) {
      optDrop(data);
      cmdFail(s, e);
    });
  verifyCmd(d, s, data);
  optStart(d, s, data);
  return p;
}

/* When the page has been told the connection is lost but Home Assistant has reported it connected for a few seconds, the "back" was missed (a new connection object, a dropped event); the page believes what Home Assistant reports. */
var CONNOK = 0;

function connCheck() {
  var h = H(),
    down = !h || h.connected === false;
  if (!down) DOWNSEEN = 0;
  else if (!DOWNSEEN) DOWNSEEN = Date.now();
  document.body.classList.toggle("off", down && Date.now() - DOWNSEEN >= BANNER_AFTER);
  if (OFFLINE && h && h.connected === true) {
    if (!CONNOK) CONNOK = Date.now();
    else if (Date.now() - CONNOK > 3000) {
      CONNOK = 0;
      offlineSet(false);
    }
  } else CONNOK = 0;
  if (!OFFLINE && h && h.connected === false) offlineSet(true);
}

function entIds(data) {
  var e = data && data.entity_id;
  return Array.isArray(e) ? e : typeof e === "string" && e ? [e] : [];
}

function call(d, s, data) {
  /* an entity whose item or type asks first (app/customize.js) */
  if (!ASKED && entIds(data).some(asksFirst)) {
    confirmDlg(_T("are_you_sure"), function () {
      callAsked(d, s, data);
    });
    return;
  }
  gate(entIds(data), function () {
    callRaw(d, s, data);
    if (d === "vacuum" && data && data.entity_id) vacKick(data.entity_id);
  });
}

var ASKED = false;

/* A call the person has already confirmed. */
function callAsked(d, s, data) {
  ASKED = true;
  try {
    call(d, s, data);
  } finally {
    ASKED = false;
  }
}

/* Commands that follow a finger (sliders, the colour circle): one at a time for each light, and only the latest position waits, so a drag never builds up a queue of commands in the light's integration that the next tap would have to wait behind. */
var LIVEQ = {};

function callLive(key, d, s, data) {
  var q = LIVEQ[key] || (LIVEQ[key] = { busy: false, next: null });
  q.next = [d, s, data];
  if (q.busy) return;
  q.busy = true;
  (function run() {
    var n = q.next;
    q.next = null;
    if (!n) {
      q.busy = false;
      return;
    }
    var p = null;
    gate(entIds(n[2]), function () {
      p = callRaw(n[0], n[1], n[2]);
    });
    /* A command that takes more than two seconds no longer holds up the next one. */
    Promise.race([
      Promise.resolve(p).catch(function () {}),
      new Promise(function (res) {
        setTimeout(res, 2000);
      }),
    ]).then(run);
  })();
}

/* An action the user has just confirmed in a dialog of its own: the access rule that asks "are you sure?" counts that answer, so one tap on Confirm is enough. View-only and hidden devices stay blocked. */
function callConfirmed(d, s, data) {
  entIds(data).forEach(function (id) {
    var m = modeOf(id);
    if (m.mode === "confirm") APPROVED[m.key] = 1;
  });
  callAsked(d, s, data);
}

function dom(id) {
  return id.split(".")[0];
}

function toggleEnt(id) {
  var d = dom(id);
  if (d === "light" && V_(id) === "off" && lightDefault(id)) {
    lightOn(id);
    return;
  }
  if (d === "climate") {
    acPower(id, V_(id) === "off");
    return;
  }
  if (canSwitch(id, true) && canSwitch(id, false)) {
    call(d, "toggle", { entity_id: id });
    return;
  }
  /* A device with only one of the two commands gets that one; one that cannot be switched the other way, or at all, opens its popup. */
  var cover = d === "cover",
    on = cover ? ["open", "opening"].indexOf(V_(id)) < 0 : V_(id) === "off";
  if (canSwitch(id, on)) call(d, cover ? (on ? "open_cover" : "close_cover") : on ? "turn_on" : "turn_off", { entity_id: id });
  else showPopup("dev:" + id, true);
}

function mk(t, c, h) {
  var e = document.createElement(t);
  if (c) e.className = c;
  if (h !== undefined) e.innerHTML = h;
  return e;
}

/* A state or mode as an entity reports it ("docked", "heat cool"), in the dashboard's language where it has the word; any other text is only given a capital. */
function valueWord(s) {
  if (typeof STR !== "object" || !/^[a-z0-9_ -]{1,30}$/.test(s)) return "";
  return STR["val_" + s.replace(/[ -]/g, "_")] || "";
}

function cap(s) {
  s = String(s);
  var word = valueWord(s);
  if (word) return word;
  /* a state with no word of its own ("long_wind") is read as words */
  if (/^[a-z0-9]+(_[a-z0-9]+)+$/.test(s)) s = s.replace(/_/g, " ");
  return s.charAt(0).toLocaleUpperCase(globalThis.HC_LANG) + s.slice(1);
}

function isOn(id) {
  var s = V_(id);
  return s === "on";
}

function mediaOn(id) {
  var s = V_(id);
  return ["on", "playing", "paused", "buffering"].indexOf(s) >= 0;
}

function pop(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
  setTimeout(function () {
    el.classList.remove("pop");
  }, 420);
}

function ago(id) {
  var s = S(id);
  if (!s || !s.last_changed) return "";
  var m = Math.max(0, Math.round((Date.now() - Date.parse(s.last_changed)) / 60000));
  if (isNaN(m)) return "";
  if (m < 1) return _T("just_now");
  if (m < 60) return _T("min_ago", { x: m });
  var h = Math.floor(m / 60);
  if (h < 24) return _T("h_ago", { x: h });
  var d = Math.floor(h / 24);
  return d === 1 ? _T("ago_yesterday") : _T("d_ago", { x: d });
}

function stAgo(id) {
  var st = V_(id);
  if (st === "unavailable" || st === "unknown") return _T("unavailable");
  var a = ago(id);
  if (!a) return _T(st === "on" ? "turned_on" : "turned_off");
  return _T(st === "on" ? "turned_on_when" : "turned_off_when", { when: a });
}

function roomOf(id) {
  var r = UIOWN[id];
  if (r && TITLES[r]) return TITLES[r];
  return VIEW !== "home" ? TITLES[VIEW] : "";
}

function toast(m) {
  var t = mk("div", "toast pane");
  t.setAttribute("role", "status");
  t.textContent = m;
  document.body.appendChild(t);
  requestAnimationFrame(function () {
    t.classList.add("in");
  });
  setTimeout(function () {
    t.classList.remove("in");
    setTimeout(function () {
      t.remove();
    }, 300);
  }, 1700);
}

function ago2(iso) {
  var m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (isNaN(m)) return "";
  if (m < 1) return _T("just_now");
  if (m < 60) return _T("min_ago", { x: m });
  var h = Math.floor(m / 60);
  if (h < 24) return _T("h_ago", { x: h });
  var d = Math.floor(h / 24);
  return d === 1 ? _T("ago_yesterday") : _T("d_ago", { x: d });
}
