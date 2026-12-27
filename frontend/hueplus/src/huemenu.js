/* The Hue Plus menu in Settings, laid out like the settings of the Hue app: a big heading, labelled groups of flat rows (icon, name, value, arrow), tiles for lights,
 checklists for a choice, and a few buttons at the end. Everything shown comes from Hue Plus: its entities and what `hue_plus.get_resources` asks the bridge.
 hueplus.js keeps what the area editor needs (hpShown, hpLoad, hpDo, hpName, the bridge-area import); this file only draws the menu pages. */

/* What the bridge said, by kind of resource. Everything the menu shows is read once, when the menu opens (one loading screen); after that every page draws at once from here.
   The edits of a device are not written here but kept as a draft (hmdraft.js) until that device is saved. */
var HM = {};
var HM_KINDS = ["accessories", "scenes", "rooms", "zones", "entertainment_areas", "motion_areas", "automations", "apps", "bridge", "devices", "home_and_away", "controls", "supported_resources"];
var HM_READY = false;
var HM_READING = null;

/* The one read. Every page that needs the data waits for the same answer. */
function hmRead() {
  HM_READING = hueplus.resources(HM_KINDS).then(
    function (r) {
      HM_KINDS.forEach(function (k) {
        HM[k] = (r || {})[k];
      });
      HM_READY = true;
      HM_READING = null;
    },
    function (e) {
      HM_READING = null;
      throw e;
    }
  );
  return HM_READING;
}

function hmReady() {
  if (HM_READY) return Promise.resolve();
  return HM_READING || hmRead();
}

/* Whether the bridge has a kind of resource, by its own list (a Hue Bridge v2 has no motion areas). A bridge that lists nothing is taken to have it. */
function hmSupports(kind) {
  var kinds = HM.supported_resources || [];
  return !kinds.length || kinds.indexOf(kind) >= 0;
}

/* A page that draws from HM by itself (its rows read it when they refresh) only needs the data to be there. */
function hmEnsure() {
  hmReady().then(refresh, function () {});
}

/* The menu belongs to the popup it was opened in: a popup opened later reads the bridge again and starts with no drafts. */
var HM_SHEET = null;

function hmSession() {
  if (HM_SHEET === currentSheet()) return;
  HM_SHEET = currentSheet();
  /* A host that is all Hue (Hue Plus's own panel) keeps what it read, so a page is drawn at once; it is read again behind the page, which then shows what changed. */
  if (HC.keepsBridgeData && HM_READY) {
    hmdClear();
    if (!HM_READING) hmRead().then(refresh, function () {});
    return;
  }
  HM = {};
  HM_READY = false;
  HM_READING = null;
  hmdClear();
}

function hmList(kind) {
  var v = HM[kind];
  return Array.isArray(v) ? v : [];
}

function hmMotionAreas() {
  return (HM.motion_areas && HM.motion_areas.areas) || [];
}

/* ---- the pieces ---- */

function hmBox(b) {
  b.classList.add("hm");
  /* the page that is being drawn is the one a DONE row (HC.onDone, hueapp.js) belongs to */
  HP_DONE_PAGE = { body: b, fn: null, row: null };
  hmSession();
}

/* The big heading under the popup's title bar: an icon, a name and, when given, a second line. `name` may be a function (read again whenever the page refreshes). */
function hmTitle(icon, name, sub) {
  var t = mk("div", "hm-title", "<span class='hm-bigi'>" + svg(icon) + "</span><span class='hm-tt'><b></b><i></i></span>");
  if (!icon) t.removeChild(t.firstChild);
  var nm = t.querySelector("b"),
    sb = t.querySelector("i");
  t.refresh = function () {
    nm.textContent = typeof name === "function" ? name() : name;
    var s = typeof sub === "function" ? sub() : sub;
    sb.textContent = s || "";
    sb.style.display = s ? "" : "none";
  };
  reg(t.refresh);
  return t;
}

function hmLabel(text) {
  return mk("div", "hm-label").appendChild(document.createTextNode(text)).parentNode;
}

function hmGroup(rows) {
  var g = mk("div", "hm-group");
  rows.forEach(function (r) {
    if (r) g.appendChild(r);
  });
  return g;
}

/* One row. o: icon, title, sub, val (text or function), tap (a popup key or a function), toggle {get, set}, check (function), danger.
   An arrow shows when a tap opens another page (a popup key); a toggle or a tick shows at the end of the row. */
function hmRow(o) {
  var key = typeof o.tap === "string" ? o.tap : null,
    r = mk("div", "hm-row" + (o.tap || o.toggle ? " tap" : "") + (o.danger ? " danger" : "") + (o.stack ? " stack" : "") + (o.blue ? " blueic" : "") + (o.chev ? " keepchev" : "") + (o.radio ? " radio" : "") + (o.radioend ? " radioend" : ""));
  r.innerHTML =
    (o.ldisc ? "<span class='hm-ldisc'></span>" : "") +
    (o.icon ? "<span class='hm-i'>" + svg(o.icon) + "</span>" : "") +
    "<span class='hm-t'><span class='hm-n'></span><span class='hm-s'></span></span><span class='hm-v'></span>" +
    (o.disc ? "<span class='hm-disc'></span>" : "") +
    (o.toggle ? "<span class='hm-sw'><i></i></span>" : "") +
    (o.check ? "<span class='hm-ck'>" + svg("check") + "</span>" : "") +
    (key ? "<span class='hm-c'>" + svg("chev") + "</span>" : "");
  var nm = r.querySelector(".hm-n"),
    sb = r.querySelector(".hm-s"),
    vl = r.querySelector(".hm-v");
  if (o.disc) r.querySelector(".hm-disc").style.background = o.disc;
  if (o.ldisc) r.querySelector(".hm-ldisc").style.background = o.ldisc;
  /* a round dark picture at the end of the row (what a choice does), as the app draws them */
  var edisc = null;
  if (o.endicon) {
    edisc = mk("span", "hm-edisc");
    var icon = typeof o.endicon === "function" ? o.endicon() : o.endicon;
    edisc.innerHTML = svg(icon);
    r.appendChild(edisc);
  }
  if (o.tap || o.toggle) {
    r.setAttribute("role", o.toggle ? "switch" : o.check ? "radio" : "button");
    r.tabIndex = 0;
    var act = function () {
      if (o.toggle) o.toggle.set();
      else if (key) showPopup(key, true);
      else o.tap();
    };
    r.addEventListener("click", act);
    r.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        act();
      }
    });
  }
  r.refresh = function () {
    nm.textContent = typeof o.title === "function" ? o.title() : o.title;
    var s = typeof o.sub === "function" ? o.sub() : o.sub;
    sb.textContent = s || "";
    sb.style.display = s ? "" : "none";
    if (edisc && typeof o.endicon === "function") {
      var icon = o.endicon();
      edisc.innerHTML = svg(icon);
    }
    var v = typeof o.val === "function" ? o.val() : o.val;
    vl.textContent = v === undefined || v === null ? "" : v;
    if (o.toggle) {
      var on = !!o.toggle.get();
      r.classList.toggle("on", on);
      r.setAttribute("aria-checked", on ? "true" : "false");
    }
    if (o.check) {
      var ck = !!o.check();
      r.classList.toggle("checked", ck);
      r.setAttribute("aria-checked", ck ? "true" : "false");
    }
    if (o.good) r.classList.toggle("good", !!o.good());
  };
  reg(r.refresh);
  return r;
}

/* A line of information: what it is above, what it says below. Not pressable. */
function hmInfo(label, value, good) {
  return hmRow({
    title: label,
    sub: value,
    good: good,
    stack: true,
  });
}

/* kind: "primary" (the accent colour), "ghost" or "danger" (red outline). */
function hmButton(text, kind, fn) {
  var b = mk("button", "hm-btn " + (kind || "ghost"));
  b.type = "button";
  b.textContent = text;
  b.addEventListener("click", fn);
  return b;
}

function hmActions(buttons) {
  var a = mk("div", "hm-actions");
  buttons.forEach(function (b) {
    if (b) a.appendChild(b);
  });
  return a;
}

/* An information box. */
/* A note that something was not tried on a real bridge: the Hue app's clone leaves it out. */
function hmExperimental(key) {
  return HC.hueApp ? document.createComment("") : hmCallout(_T(key));
}

function hmCallout(text) {
  var n = mk("div", "hm-note", "<span class='hm-ni'>" + svg("info") + "</span><span class='hm-nt'></span>");
  n.querySelector(".hm-nt").textContent = text;
  return n;
}

/* A short list of choices on one line (for a few numbers of minutes). */
function hmChips(options, cur, set, fmt) {
  var box = mk("div", "hm-chips");
  options.forEach(function (o) {
    var c = mk("button", "hm-chip");
    c.type = "button";
    c.textContent = fmt ? fmt(o) : String(o);
    c.addEventListener("click", function () {
      set(o);
      refresh();
    });
    c.refresh = function () {
      c.classList.toggle("on", cur() === o);
    };
    reg(c.refresh);
    box.appendChild(c);
  });
  return box;
}

/* Draws a page from what was read when the menu opened, at once; the first page of a menu waits for that read and says so. `again()` reads the page's kinds once more and draws it again,
   for the pages whose buttons act at once (a routine, an app, an area) and so change what the bridge holds. */
function hmLoad(b, kinds, draw) {
  var box = mk("div");
  b.appendChild(box);
  function failed() {
    box.innerHTML = "";
    box.appendChild(hmCallout(_T("couldn_t_read_the_hue_bridge")));
  }
  function show() {
    box.innerHTML = "";
    draw(box, HM, ask);
    refresh();
  }
  function ask() {
    hueplus.resources(kinds).then(function (r) {
      kinds.forEach(function (k) {
        HM[k] = (r || {})[k];
      });
      show();
    }, failed);
  }
  if (HM_READY) show();
  else {
    box.appendChild(hmCallout(_T("loading")));
    hmReady().then(show, failed);
  }
  return box;
}

function hmUpdateText(id) {
  var s = V_(id);
  if (s === "on") return _T("update_available") + (A(id).latest_version ? " · " + A(id).latest_version : "");
  return s === "off" ? _T("up_to_date") : "";
}

function hmBridgeId() {
  var E = hpBridgeEnts(),
    e = E.zigbee_channel && H().entities[E.zigbee_channel],
    uid = (e && e.unique_id) || "";
  return uid.replace(/_zigbee_channel$/, "").toUpperCase();
}

/* ---- the edits of one device: shown from its draft, sent to the bridge when that device is saved ---- */

/* The setting of a light as the bridge holds it: its entity says (the power-on behaviour is a select entity of its own). */
function hmLightActual(id, field) {
  if (field === "powerup") {
    var X = hueplus.forLight(H(), id);
    return X.powerup ? V_(X.powerup) : "";
  }
  return A(id)["hue_" + field];
}

/* What a light's page shows: the draft's value, else what was just saved, else what the light says. */
function hmLightValue(id, field) {
  return hmdValue(hmdKey("light", id), field, hmLightActual(id, field));
}

function hmAccessory(id) {
  return hmList("accessories").filter(function (x) {
    return x.id === id;
  })[0];
}

function hmMotionArea1(id) {
  return hmMotionAreas().filter(function (x) {
    return x.id === id;
  })[0];
}

function hmEntArea(id) {
  return hmList("entertainment_areas").filter(function (x) {
    return x.id === id;
  })[0];
}

/* What an entertainment area does when a sync stops, and who streams for it, as the area has them: {end_state, scene} and {mode, light}. A draft holds the same shapes. */
function hmAreaEnd(x) {
  return hmdValue(hmdKey("area", x.id), "end", { end_state: x.end_state || "last_state" });
}

function hmAreaPerf(x) {
  return hmdValue(hmdKey("area", x.id), "performance", { mode: x.performance === "manual" ? "manual" : "auto", light: x.performance_light || null });
}

/* Puts one record read again from the bridge in place of the one held, and leaves every other device as it was. A failed read is no failure of the save: the held record has been updated by hand. */
function hmReread(kind, id) {
  return hueplus.resources([kind]).then(
    function (r) {
      var fresh = (r || {})[kind],
        list = kind === "motion_areas" ? (fresh || {}).areas : fresh,
        mine = Array.isArray(list) && list.filter(function (y) { return y.id === id; })[0],
        swap = function (held) {
          return held.map(function (x) {
            return x.id === id ? mine : x;
          });
        };
      if (!mine) return;
      if (kind === "motion_areas") HM.motion_areas = fresh; /* the areas, their candidates and the sensitivity services move together */
      else HM[kind] = swap(hmList(kind));
    },
    function () {}
  );
}

function hmSaveLight(id, ch) {
  var fields = {},
    X = hueplus.forLight(H(), id),
    job = Promise.resolve();
  ["function", "gradient_orientation", "gradient_order"].forEach(function (f) {
    if (ch[f] !== undefined) fields[f] = ch[f];
  });
  if (Object.keys(fields).length) job = hpCall("hue_plus", "configure_light", Object.assign({ light: A(id).hue_light_id }, fields));
  if (ch.powerup !== undefined && X.powerup)
    job = job.then(function () {
      return hpCall("select", "select_option", { entity_id: X.powerup, option: ch.powerup });
    });
  return job;
}

/* A switch is saved press by press: each press that was changed is one call to the bridge. */
function hmSaveSwitch(id, ch) {
  var x = hmAccessory(id),
    job = Promise.resolve();
  Object.keys(ch).forEach(function (field) {
    var st = ch[field],
      shortChange = ch[field.split("|")[0] + "|short"];
    /* a long press staged before the button was made to brighten or dim has no place any more: the bridge gives such a button none */
    if (field.split("|")[1] === "long" && shortChange && (shortChange.what.action === "dim_up" || shortChange.what.action === "dim_down")) return;
    job = job
      .then(function () {
        return hpCall("hue_plus", "configure_button", Object.assign({ accessory: st.k.acc, button: st.k.n, press: st.k.press }, st.what));
      })
      .then(function () {
        var p = field.split("|"),
          f = HM_PRESSES.filter(function (y) { return y[0] === p[1]; })[0][2];
        if (x) {
          x.actions = x.actions || {};
          (x.actions[p[0]] = x.actions[p[0]] || {})[f] = hmSpecFrom(st.what);
        }
      });
  });
  return job.then(function () {
    return hmReread("accessories", id);
  });
}

function hmSaveMotion(id, ch) {
  var body = { area: id };
  ["enabled", "name", "sensitivity"].forEach(function (f) {
    if (ch[f] !== undefined) body[f] = ch[f];
  });
  if (ch.lights !== undefined) body.lights = ch.lights;
  return hpCall("hue_plus", "set_motion_area", body).then(function () {
    return hmReread("motion_areas", id);
  });
}

/* An entertainment area: what happens when a sync stops, and who streams. */
function hmSaveArea(id, ch) {
  var x = hmEntArea(id),
    job = Promise.resolve();
  if (ch.end)
    job = hpCall("hue_plus", "set_streaming_end_state", ch.end.scene ? { area: id, end_state: "scene", scene: ch.end.scene } : { area: id, end_state: ch.end.end_state }).then(function () {
      if (x) x.end_state = ch.end.end_state;
    });
  if (ch.performance)
    job = job
      .then(function () {
        return hpCall(
          "hue_plus",
          "update_entertainment_area",
          ch.performance.mode === "manual" ? { area: id, performance: "manual", performance_light: ch.performance.light } : { area: id, performance: "auto" }
        );
      })
      .then(function () {
        if (x) {
          x.performance = ch.performance.mode;
          x.performance_light = ch.performance.mode === "manual" ? ch.performance.light : null;
        }
      });
  return job.then(function () {
    return hmReread("entertainment_areas", id);
  });
}

/* Sends one device's draft to the bridge. Resolves true when it all went through (the draft is then gone), false when something did not, and the draft stays so it can be saved again. */
function hmSaveDraft(key) {
  var kind = key.split(":")[0],
    id = key.slice(kind.length + 1),
    ch = hmdChanges(key),
    job =
      kind === "light" ? hmSaveLight(id, ch) : kind === "acc" ? hmSaveSwitch(id, ch) : kind === "marea" ? hmSaveMotion(id, ch) : kind === "area" ? hmSaveArea(id, ch) : Promise.resolve();
  return job.then(
    function () {
      hmdSaved(key);
      refresh();
      return true;
    },
    function () {
      return false;
    }
  );
}

/* What the checkmark and the "Unsaved changes" question do: send the device, and when it went through go on to `leave`. */
function hmSaveThen(key, leave) {
  if (!hmdDirty(key)) {
    setPopGuard(null);
    leave();
    return true;
  }
  return hmSaveDraft(key).then(function (ok) {
    if (ok) {
      toast(_T("hm_saved_to_the_bridge"));
      setPopGuard(null);
      leave();
    }
    return ok;
  });
}

/* A device of the menu is saved like everything else that is saved (guardUnsaved): a checkmark next to the close button, and closing with changes that are not saved asks. The pages that only choose
   one setting of the device are inner: going back from them to the device does not ask. */
function hmGuard(key, inner) {
  guardUnsaved({
    inner: !!inner,
    dirty: function () {
      return hmdDirty(key);
    },
    save: function (leave) {
      return hmSaveThen(key, leave);
    },
    discard: function () {
      hmdDiscard(key);
    },
  });
}

/* ---- the first page ---- */

function hmUpdatesDue() {
  return hueplus.updates(H()).filter(function (u) {
    return V_(u) === "on";
  }).length;
}

/* ---- devices: lights and switches ---- */

/* ---- the settings of one light ---- */

var HM_FUNCTIONS = ["decorative", "functional", "mixed"];
var HM_POWER = ["safety", "last_on_state", "powerfail"];

function hmLight(b, id) {
  hmBox(b);
  hmGuard(hmdKey("light", id));
  var X = hueplus.forLight(H(), id),
    hue = A(id).hue_light_id,
    a = function () {
      return A(id);
    },
    area = H().entities && H().entities[id] && H().entities[id].area_id,
    minutes = 15;
  var title = hmTitle(hpArchetypeIcon(hmLightType(id)) || "lamp", hpName(id), function () {
    return V_(id) === "unavailable" ? _T("hm_unreachable") : "";
  });
  b.appendChild(title);
  /* The pencil by the name: its name and type (the Hue app's Edit name and type). */
  if (hue && hueplus.has(H(), "set_name")) {
    var pen = mk("button", "hm-pen", svg("edit"));
    pen.type = "button";
    pen.setAttribute("aria-label", _T("app_edit_name_and_type"));
    pen.addEventListener("click", function () {
      delete HPRENAME[id];
      showPopup("app-rename:" + id, true);
    });
    title.appendChild(pen);
  }
  if (area && H().areas && H().areas[area])
    b.appendChild(hmGroup([hmRow({ icon: "home", title: _T("hm_room"), val: H().areas[area].name })]));
  var general = [];
  if (a().hue_function)
    general.push(
      hmRow({
        title: _T("hm_function"),
        sub: _T("hm_how_you_use_this_light"),
        val: function () {
          return _T("fn_" + hmLightValue(id, "function"));
        },
        tap: "hue-fn:" + id,
      })
    );
  if (X.powerup)
    general.push(
      hmRow({
        title: _T("hm_power_on"),
        sub: _T("hm_light_behavior_at_power_on"),
        val: function () {
          return _T("hm_pw_" + hmLightValue(id, "powerup"));
        },
        tap: "hue-pw:" + id,
      })
    );
  if (a().hue_gradient_orientation && a().hue_gradient_orientation_configurable)
    general.push(
      hmRow({
        title: _T("mounting_direction"),
        val: function () {
          return _T("hm_" + hmLightValue(id, "gradient_orientation"));
        },
        tap: "hue-or:" + id,
      })
    );
  if (a().hue_gradient_order && a().hue_gradient_order_configurable)
    general.push(
      hmRow({
        title: _T("segment_order"),
        val: function () {
          return _T("hm_" + hmLightValue(id, "gradient_order"));
        },
        tap: "hue-od:" + id,
      })
    );
  if (general.length) {
    b.appendChild(hmLabel(_T("hm_general")));
    b.appendChild(hmGroup(general));
  }
  if (a().hue_function || a().hue_gradient_order) b.appendChild(hmExperimental("experimental_not_yet_tried_on_a_real_bridge"));
  if (!HC.hueApp) b.appendChild(hmCallout(_T("hm_edit_many_hint")));
  /* Support: the device's details are a page of their own, as in the Hue app. */
  b.appendChild(hmLabel(_T("app_support")));
  b.appendChild(hmGroup([hmRow({ icon: "info", title: _T("hm_device_info"), tap: "app-devinfo:" + id })]));
  if (!HC.hueApp) {
    b.appendChild(hmLabel(_T("hm_timed_effects")));
    b.appendChild(hmChips([5, 15, 30, 60], function () { return minutes; }, function (v) { minutes = v; }, function (v) { return v + " " + _T("hm_min"); }));
    b.appendChild(
      hmGroup(
        [
          ["sunrise", "bright"],
          ["sunset", "moon"],
          ["no_effect", "stop"],
        ].map(function (x) {
          return hmRow({
            icon: x[1],
            title: _T("hp_" + x[0]),
            tap: function () {
              call("hue_plus", "timed_effect", { light: hue, effect: x[0], duration: minutes * 60 });
            },
          });
        })
      )
    );
  }
  b.appendChild(
    hmActions([
      X.identify
        ? hmButton(_T("identify"), "ghost", function () {
            call("button", "press", { entity_id: X.identify });
          })
        : null,
      hmButton(_T("hm_delete"), "danger", function () {
        hmRemoveDevice(null, id);
      }),
    ])
  );
}

/* Takes a light or an accessory off the bridge, after asking. The device must be reset before it can be added again. */
function hmRemoveDevice(device, entity) {
  confirmDlg(_T("hm_remove_this_device"), function () {
    /* a light goes by its own id (lights of different rooms can have one name); an accessory by its device's id */
    var what = entity && A(entity).hue_light_id ? { light: A(entity).hue_light_id } : { device: device };
    hpCall("hue_plus", "remove_device", Object.assign({ confirm: true }, what)).then(
      function () {
        HM_READY = false;
        closeLayer();
        hmEnsure();
      },
      function () {
        toast(_T("hm_couldn_t_remove_the_device"));
      }
    );
  });
}

/* ---- a choice, shown as a checklist (like the Hue app's "Power on") ---- */

/* kind -> the light setting it picks (a field of the light's draft, see hmLightValue) and how to list and describe the choices. The page key is "<kind>:<light>". */
var HM_PICKS = {
  "hue-fn": {
    field: "function",
    title: "hm_function",
    options: function () {
      return HM_FUNCTIONS;
    },
    name: function (v) {
      return _T("fn_" + v);
    },
    sub: function (v) {
      return _T("hm_fn_" + v);
    },
  },
  "hue-pw": {
    field: "powerup",
    title: "hm_power_on",
    options: function (id) {
      var X = hueplus.forLight(H(), id);
      return X.powerup ? (A(X.powerup).options || HM_POWER) : HM_POWER;
    },
    name: function (v) {
      return _T("hm_pw_" + v);
    },
    sub: function (v) {
      return _T("hm_pw_" + v + "_sub");
    },
    tip: "hm_pw_tip",
    icon: function (v) {
      return { safety: "bright", last_on_state: "undo", powerfail: "i_bolt", custom: "rec" }[v] || "i_bolt";
    },
  },
  "hue-or": {
    field: "gradient_orientation",
    title: "mounting_direction",
    options: function () {
      return ["horizontal", "vertical"];
    },
    name: function (v) {
      return _T("hm_" + v);
    },
  },
  "hue-od": {
    field: "gradient_order",
    title: "segment_order",
    options: function () {
      return ["forward", "reversed"];
    },
    name: function (v) {
      return _T("hm_" + v);
    },
  },
};

function hmPick(kind) {
  return function (b, id) {
    hmBox(b);
    var cfg = HM_PICKS[kind],
      key = hmdKey("light", id);
    hmGuard(key, true);
    if (cfg.tip) b.appendChild(mk("div", "pintro")).textContent = _T(cfg.tip);
    b.appendChild(
      hmGroup(
        cfg.options(id).map(function (v) {
          var row = hmRow({
            icon: cfg.icon ? cfg.icon(v) : null,
            title: cfg.name(v),
            sub: cfg.sub ? cfg.sub(v) : "",
            check: function () {
              return hmLightValue(id, cfg.field) === v;
            },
            tap: function () {
              hmdStage(key, cfg.field, v, hmLightActual(id, cfg.field));
              popBack();
            },
          });
          if (cfg.icon) row.classList.add("discic");
          /* the Hue app draws its warm white and the custom colour as gold discs, the other choices as black ones */
          if (v === "safety" || v === "custom") row.classList.add("goldic");
          return row;
        })
      )
    );
  };
}

/* ---- the bridge ---- */

function hmBridge(b) {
  hmBox(b);
  hmEnsure();
  var E = hpBridgeEnts();
  var btitle = hmTitle("plug", function () {
    return (HM.bridge && HM.bridge.name) || _T("hue_bridge");
  });
  b.appendChild(btitle);
  /* The name is changed with the pencil by it, as in the Hue app. */
  var bpen = mk("button", "hm-pen", svg("edit"));
  bpen.type = "button";
  bpen.setAttribute("aria-label", _T("hw_name"));
  bpen.addEventListener("click", function () {
    showPopup("hue-bname", true);
  });
  btitle.appendChild(bpen);
  b.appendChild(hmLabel(_T("hm_info")));
  b.appendChild(
    hmGroup([
      hmInfo(
        _T("hm_status"),
        function () {
          return E.firmware && V_(E.firmware) !== "unavailable" ? _T("hm_connected") : _T("hm_unreachable");
        },
        function () {
          return E.firmware && V_(E.firmware) !== "unavailable";
        }
      ),
      hmInfo(_T("hm_id"), hmBridgeId),
      E.bridge_update
        ? hmInfo(_T("hm_software"), function () {
            return A(E.bridge_update).installed_version || "";
          })
        : null,
      HM.bridge && HM.bridge.ip_address
        ? hmInfo(_T("app_ip_address"), function () {
            return HM.bridge.ip_address;
          })
        : null,
    ])
  );
  b.appendChild(hmLabel(_T("hm_settings")));
  b.appendChild(
    hmGroup([
      E.zigbee_channel
        ? hmRow({
            title: _T("zigbee_channel"),
            val: function () {
              return V_(E.zigbee_channel);
            },
            tap: "hue-zch",
          })
        : null,
      hmRow({
        title: _T("hrw_home_location"),
        val: function () {
          return HM.home_and_away && HM.home_and_away.configured ? _T("set_up") : _T("not_set_up");
        },
        tap: hrwSetHomeLocation,
      }),
      hmRow({
        title: _T("hm_time_zone"),
        val: function () {
          return (HM.bridge && HM.bridge.time_zone) || "";
        },
      }),
      E.service_internet
        ? hmRow({
            title: _T("internet"),
            val: function () {
              return isOn(E.service_internet) ? _T("on_2") : _T("off");
            },
          })
        : null,
      E.home_and_away
        ? hmRow({
            title: _T("home_and_away"),
            val: function () {
              return V_(E.home_and_away) === "configured" ? _T("set_up") : _T("not_set_up");
            },
          })
        : null,
      hmRow({
        title: _T("matter"),
        val: function () {
          return E.matter_fabrics ? V_(E.matter_fabrics) + " / " + (A(E.matter_fabrics).max_fabrics || "–") : "";
        },
        tap: "hue-matter",
      }),
      hmRow({
        title: _T("hm_applications"),
        val: function () {
          return E.authorized_apps ? V_(E.authorized_apps) : "";
        },
        tap: "hue-apps",
      }),
    ])
  );
  b.appendChild(
    hmActions([
      E.search
        ? hmButton(_T("search_for_new_devices"), "primary", function () {
            call("button", "press", { entity_id: E.search });
          })
        : null,
    ])
  );
}

/* ---- software update ---- */

/* ---- smart home (Matter) and applications ---- */

function hmApps(b) {
  hmBox(b);
  hmLoad(b, ["apps"], function (box, r, again) {
    var list = r.apps || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (a) {
            return hmRow({
              icon: "lock",
              title: a.name || a.id,
              sub: a.last_used ? _T("hm_last_used") + " " + String(a.last_used).slice(0, 10) : "",
              tap: function () {
                confirmDlg(_T("take_this_app_s_access_away_it_can_no_longer_use_the_bridge"), function () {
                  hpDo(again, "revoke_app", { app: a.id, confirm: true });
                });
              },
            });
          })
        )
      );
    box.appendChild(hmCallout(_T("hm_tap_an_app_to_remove_its_access")));
  });
}

/* ---- routines and automations ---- */

function hmRoutines(b) {
  hmBox(b);
  hmLoad(b, ["automations"], function (box, r) {
    var list = r.automations || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "clock",
              title: x.name,
              sub: x.script || "",
              val: x.enabled ? _T("on_2") : _T("off"),
              tap: hpAutoPage(x),
            });
          })
        )
      );
    box.appendChild(hmGroup([hmRow({ icon: "plus", title: _T("hw_new_automation"), tap: "hue-newauto" })]));
  });
}

/* ---- entertainment areas ---- */

/* What the lights do when a sync stops, as the app draws it: what the lights keep or do, then the app's own scenes (Defaults, Light recipes) as round tiles. A scene tile stands for the scene of that name in the area's rooms; with none, its tile is dimmed. */
var HM_END_KEEP = [
  ["pause", "end_pause", "i_minus", "#0c0d11"],
  ["off", "end_off", "i_off", "#0c0d11"],
  ["last_state", "end_last_state", "undo", "#0c0d11"],
];

var HM_END_SCENES = [
  ["hm_end_defaults", [["bright", "end_n_bright", "bright", "linear-gradient(#fff3dd,#fdd57b)"], ["dimmed", "end_n_dimmed", "bright", "linear-gradient(#bf9037,#754b23)"], ["nightlight", "end_n_nightlight", "moon", "linear-gradient(#cd4617,#8a3a23)"]]],
  [
    "hm_end_recipes",
    [
      ["relax", "end_n_relax", "moon", "linear-gradient(#f6b444,#ffd96a)"],
      ["read", "end_n_read", "note", "linear-gradient(#f8efaa,#f8d67f)"],
      ["concentrate", "end_n_concentrate", "target", "linear-gradient(#cff4fa,#94d7dd)"],
      ["energize", "end_n_energize", "bright", "linear-gradient(#7abcca,#96dce4)"],
    ],
  ],
];

/* The scene of the area's rooms that has an app scene's name: the one with most of the area's lights. */
function hmEndSceneOf(x, scenes, name) {
  var mine = hpAreaLights(x).map(function (l) {
      return l.light;
    }),
    best = null,
    score = -1;
  scenes.forEach(function (s) {
    if (!s.group_id || String(s.name || "").toLowerCase() !== name) return;
    var n = (s.lights || []).filter(function (l) {
      return mine.indexOf(l) >= 0;
    }).length;
    if (n > score) {
      best = s;
      score = n;
    }
  });
  return best;
}

function hmEndTile(label, icon, fill, tap) {
  var t = mk("button", "hm-etile" + (tap ? "" : " none"), "<span class='hm-etdisc'></span><b></b>");
  t.type = "button";
  t.querySelector(".hm-etdisc").style.background = fill;
  t.querySelector(".hm-etdisc").innerHTML = svg(icon);
  t.querySelector("b").textContent = label;
  if (tap) t.addEventListener("click", tap);
  else t.disabled = true;
  return t;
}

function hmEnd(b, id) {
  hmBox(b);
  hmGuard(hmdKey("area", id), true);
  hmLoad(b, ["entertainment_areas", "scenes"], function (box, r) {
    var x = hmEntArea(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var scenes = r.scenes || [],
      chosen = [],
      ask = mk("p", "hm-eask");
    ask.appendChild(document.createTextNode(_T("hm_end_ask_1")));
    ask.appendChild(mk("b", "")).textContent = _T("hm_end_ask_2");
    ask.appendChild(document.createTextNode(_T("hm_end_ask_3")));
    box.appendChild(ask);
    /* the tile that stands for what the area does now is the white one */
    function paint() {
      chosen.forEach(function (c) {
        c.tile.classList.toggle("on", c.is(hmAreaEnd(x)));
      });
    }
    function add(grid, label, icon, fill, is, value) {
      var tile = hmEndTile(
        label,
        icon,
        fill,
        value &&
          function () {
            hmdStage(hmdKey("area", id), "end", value, { end_state: x.end_state || "last_state" });
            paint();
          }
      );
      chosen.push({ tile: tile, is: is });
      grid.appendChild(tile);
    }
    function section(title) {
      box.appendChild(mk("div", "hm-esec")).textContent = _T(title);
      var grid = mk("div", "hm-egrid");
      box.appendChild(grid);
      return grid;
    }
    function addScenes(grid, list) {
      list.forEach(function (k) {
        var s = hmEndSceneOf(x, scenes, k[0]);
        add(
          grid,
          _T(k[1]),
          k[2],
          k[3],
          function (now) {
            return !!s && now.end_state === "scene" && now.scene === s.id;
          },
          s && { end_state: "scene", scene: s.id, name: _T(k[1]) }
        );
      });
    }
    /* the app puts the three ways of ending and the three Defaults scenes under one heading */
    var defaults = section("hm_end_defaults");
    HM_END_KEEP.forEach(function (k) {
      add(
        defaults,
        _T(k[1]),
        k[2],
        k[3],
        function (now) {
          return now.end_state === k[0];
        },
        { end_state: k[0] }
      );
    });
    addScenes(defaults, HM_END_SCENES[0][1]);
    addScenes(section("hm_end_recipes"), HM_END_SCENES[1][1]);
    paint();
  });
}

/* Who streams for an area: the bridge picks (auto), or one light of the area does (manual). Staged like the rest. */
function hmPerf(b, id) {
  hmBox(b);
  hmGuard(hmdKey("area", id), true);
  hmLoad(b, ["entertainment_areas"], function (box) {
    var x = hmEntArea(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var set = function (mode, light) {
      hmdStage(hmdKey("area", id), "performance", { mode: mode, light: light || null }, { mode: x.performance === "manual" ? "manual" : "auto", light: x.performance_light || null });
      popBack();
    };
    box.appendChild(
      hmGroup(
        [
          hmRow({
            title: _T("hm_auto"),
            sub: _T("hm_the_bridge_picks"),
            check: function () {
              return hmAreaPerf(x).mode !== "manual";
            },
            tap: function () {
              set("auto");
            },
          }),
        ].concat(
          (x.lights || [])
            .filter(function (l) {
              return l.light_id;
            })
            .map(function (l) {
              return hmRow({
                title: l.name || l.light_id,
                sub: _T("hm_this_light_streams"),
                check: function () {
                  var p = hmAreaPerf(x);
                  return p.mode === "manual" && p.light === l.light_id;
                },
                tap: function () {
                  set("manual", l.light_id);
                },
              });
            })
        )
      )
    );
    box.appendChild(hmExperimental("experimental_not_yet_tried_on_a_real_bridge"));
  });
}

/* ---- MotionAware areas ---- */

function hmMotion(b) {
  hmBox(b);
  hmLoad(b, ["motion_areas"], function (box, r) {
    var list = (r.motion_areas || {}).areas || [];
    if (list.length)
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "motion",
              title: x.name || x.id,
              val: x.enabled ? _T("on_2") : _T("off"),
              tap: "hue-marea:" + x.id,
            });
          })
        )
      );
    else box.appendChild(hmCallout(_T("no_motion_areas")));
    box.appendChild(
      hmGroup([
        hmRow({
          icon: "plus",
          title: _T("hmw_create_area"),
          tap: hmwStart,
        }),
      ])
    );
  });
}

/* ---- switches ---- */

function hmSwitches(b) {
  hmBox(b);
  hmLoad(b, ["accessories"], function (box, r) {
    var list = r.accessories || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "cog",
              title: x.name,
              sub: cntS((x.buttons || []).length, _T("hm_button"), _T("hm_buttons")) + (x.dials ? " · " + cntS(x.dials, _T("hm_dial"), _T("hm_dials")) : ""),
              tap: "hue-switch:" + x.id,
            });
          })
        )
      );
  });
}

/* What a press does, from the way the bridge writes it: "brighten", "dim", "off", "nothing", "scene", "cycle" or "time" (a kind this menu shows but cannot write yet). */
function hmPressKind(spec) {
  if (!spec) return "nothing";
  if (spec.recall_single_extended) return "scene";
  if (spec.scene_cycle_extended) return "cycle";
  if (spec.time_based_extended) return "time";
  return { dim_up: "brighten", dim_down: "dim", all_off: "off", home_off: "homeoff" }[spec.action] || "nothing";
}

/* The scene ids a press recalls, in order. */
function hmPressScenes(spec) {
  var cfg = spec && (spec.recall_single_extended || spec.scene_cycle_extended || spec.time_based_extended);
  if (!cfg) return [];
  var slots = spec.scene_cycle_extended ? cfg.slots || [] : spec.time_based_extended ? (cfg.slots || []).map(function (s) { return s.actions || []; }) : [cfg.actions || []];
  return slots
    .map(function (slot) {
      var a = (slot[0] || {}).action || {};
      return a.recall && a.recall.rid;
    })
    .filter(Boolean);
}

function hmPressWithOff(spec) {
  var cfg = spec && (spec.recall_single_extended || spec.scene_cycle_extended || spec.time_based_extended);
  return !!(cfg && cfg.with_off && cfg.with_off.enabled);
}

var HM_PRESSES = [
  ["short", "hm_press", "on_short_release"],
  ["long", "hm_long_press", "on_long_press"],
];

/* The accessory, button and press a button page is about, from the page key "<accessory>|<button number>|<press>|<slot>". */
function hmBtnKey(id) {
  var p = String(id).split("|");
  return { acc: p[0], n: Number(p[1]), press: p[2] || "short", slot: p[3] === undefined ? -1 : Number(p[3]) };
}

/* What the short press of a button does: the staged choice if the switch has one (the bridge's way of writing it, see hmSpecFrom), else what the bridge holds. */
function hmShortSpec(acc, btn) {
  var staged = hmdStaged(hmdKey("acc", acc.id), btn.id + "|short");
  return staged ? hmSpecFrom(staged.what) : ((acc.actions || {})[btn.id] || {}).on_short_release;
}

/* A button that brightens or dims repeats it while it is held, and the bridge gives it no long press of its own. */
function hmHoldRepeats(acc, btn) {
  var kind = hmPressKind(hmShortSpec(acc, btn));
  return kind === "brighten" || kind === "dim";
}

/* What a press does: the staged choice if the switch has one, else what the bridge holds. A held brighten or dim button does what its short press does. */
function hmPressSpec(acc, btn, press) {
  if (press === "long" && hmHoldRepeats(acc, btn)) return hmShortSpec(acc, btn);
  var staged = hmdStaged(hmdKey("acc", acc.id), btn.id + "|" + press);
  if (staged) return hmSpecFrom(staged.what);
  return ((acc.actions || {})[btn.id] || {})[HM_PRESSES.filter(function (x) { return x[0] === press; })[0][2]];
}

/* The press a page is about is read again whenever it is asked for, so it shows a choice staged since the page was drawn. */
function hmBtnFind(r, k) {
  var acc = (r.accessories || []).filter(function (x) {
      return x.id === k.acc;
    })[0],
    btn = acc && (acc.buttons || []).filter(function (b) {
      return b.number === k.n;
    })[0];
  return { acc: acc, btn: btn, spec: acc && btn ? hmPressSpec(acc, btn, k.press) : null };
}

function hmSceneName(r, id) {
  var s = (r.scenes || []).filter(function (x) {
    return x.id === id;
  })[0];
  return s ? s.name : _T("hm_unknown_scene");
}

/* What the bridge calls the rooms and zones a button acts on, and the scenes that belong to them (a button recalls scenes of its own room). */
function hmBtnTargets(r, acc, btn) {
  var ids = ((acc.targets || {})[btn.id] || []).slice(),
    names = {};
  (r.rooms || []).concat(r.zones || []).forEach(function (g) {
    names[g.id] = g.name;
  });
  return {
    ids: ids,
    name: ids
      .map(function (i) {
        return names[i] || _T("hm_the_whole_home");
      })
      .join(", "),
  };
}

function hmBtnScenes(r, targets) {
  return (r.scenes || []).filter(function (s) {
    return !targets.ids.length || targets.ids.indexOf(s.group_id) >= 0;
  });
}

function hmPressSummary(r, spec) {
  var kind = hmPressKind(spec),
    names = hmPressScenes(spec).map(function (id) {
      return hmSceneName(r, id);
    });
  if (kind === "scene") return _T("hm_single_scene") + (names[0] ? " · " + names[0] : "");
  if (kind === "cycle") return _T("hm_scene_cycle") + " · " + cntS(names.length, _T("hm_scene"), _T("hm_scenes"));
  if (kind === "time") return _T("hm_time_based_light") + " · " + cntS(names.length, _T("hm_time"), _T("hm_times"));
  return _T("hm_kind_" + kind);
}

/* Stages what a press does, in what configure_button is given. It is sent when the switch is saved (hmSaveSwitch). */
function hmStagePress(k, f, what) {
  hmdStage(hmdKey("acc", k.acc), f.btn.id + "|" + k.press, { k: { acc: k.acc, n: k.n, press: k.press }, what: what });
}

var HM_CHOICES = [
  ["hm_lights_turn_on", [["time", "time_based", "hm_time_based_light"], ["cycle", "scene_cycle", "hm_scene_cycle"], ["scene", "scene", "hm_single_scene"]]],
  ["hm_lights_brighten_or_dim", [["brighten", "dim_up", "hm_brighten"], ["dim", "dim_down", "hm_dim"]]],
  ["hm_lights_turn_off", [["off", "all_off", "hm_lights_off"], ["homeoff", "home_off", "hm_entire_home_off"]]],
  ["hm_nothing_happens", [["nothing", "do_nothing", "hm_do_nothing"]]],
];

/* Show preview of the scene choice: a scene that is chosen plays in its room at once. */
var HM_PREVIEW = false;

/* A cycle of scenes: the order is the order of the presses. The draft is kept here and written when it is saved, since a cycle needs at least two scenes. */
var HM_CYCLE = null;

/* One place of a cycle: which scene it is, and moving or removing it. A new place (one past the end) only asks for the scene. */
function hmCycleSlot(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", String(id).split("|")[0]), true);
  var parts = String(id).split("|"),
    slot = Number(parts.pop()),
    key = parts.join("|"),
    d = HM_CYCLE;
  if (!d || d.id !== key) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var isNew = slot >= d.scenes.length,
    back = function () {
      popBack();
    };
  b.appendChild(
    hmGroup(
      d.pool.map(function (s) {
        return hmRow({
          icon: "scene",
          title: s.name,
          check: function () {
            return d.scenes[slot] === s.id;
          },
          tap: function () {
            d.scenes[slot] = s.id;
            back();
          },
        });
      })
    )
  );
  if (!isNew) {
    var moves = [];
    if (slot > 0)
      moves.push(
        hmRow({
          icon: "up",
          title: _T("hm_move_earlier"),
          tap: function () {
            d.scenes.splice(slot - 1, 0, d.scenes.splice(slot, 1)[0]);
            back();
          },
        })
      );
    if (slot < d.scenes.length - 1)
      moves.push(
        hmRow({
          icon: "down",
          title: _T("hm_move_later"),
          tap: function () {
            d.scenes.splice(slot + 1, 0, d.scenes.splice(slot, 1)[0]);
            back();
          },
        })
      );
    moves.push(
      hmRow({
        icon: "trash",
        title: _T("hm_remove_from_the_cycle"),
        danger: true,
        tap: function () {
          d.scenes.splice(slot, 1);
          back();
        },
      })
    );
    b.appendChild(hmLabel(_T("hm_order")));
    b.appendChild(hmGroup(moves));
  }
}

/* The times of a time-based light as {time: "07:00", scene} items, in the order of the day. */
function hmTimeSlots(spec) {
  return (((spec || {}).time_based_extended || {}).slots || []).map(function (s) {
    var a = ((s.actions || [])[0] || {}).action || {};
    return {
      time: String((s.start_time || {}).hour).padStart(2, "0") + ":" + String((s.start_time || {}).minute).padStart(2, "0"),
      scene: a.recall && a.recall.rid,
    };
  });
}

/* The schedule the Hue app starts with: these scenes of the button's room, by name. */
var HM_DEFAULT_TIMES = [["07:00", "Energize"], ["10:00", "Concentrate"], ["17:00", "Read"], ["20:00", "Relax"], ["23:00", "Nightlight"]];

function hmDefaultTimes(pool) {
  var out = [];
  HM_DEFAULT_TIMES.forEach(function (d) {
    var s = pool.filter(function (x) {
      return String(x.name).toLowerCase() === d[1].toLowerCase();
    })[0];
    if (s) out.push({ time: d[0], scene: s.id });
  });
  return out.length === HM_DEFAULT_TIMES.length ? out : [];
}

var HM_TIME = null;

function hmTimeSort(d) {
  d.slots.sort(function (a, b) {
    return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
  });
}

function hmTimePage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var pool = hmBtnScenes(r, hmBtnTargets(r, f.acc, f.btn));
    if (!HM_TIME || HM_TIME.id !== id) {
      var cfg = (f.spec && f.spec.time_based_extended) || {},
        own = hmTimeSlots(f.spec);
      HM_TIME = {
        id: id,
        slots: own.length ? own : hmDefaultTimes(pool),
        with_off: hmPressWithOff(f.spec),
        timeout: (cfg.repeat_timeout && cfg.repeat_timeout.seconds) || 3,
      };
    }
    HM_TIME.names = r;
    HM_TIME.pool = pool;
    var d = HM_TIME;
    box.appendChild(hmLabel(_T("hm_behavior")));
    box.appendChild(
      hmGroup(
        d.slots.map(function (s, i) {
          return hmRow({ icon: "clock", title: s.time, val: hmSceneName(r, s.scene), tap: "hue-tslot:" + id + "|" + i });
        })
      )
    );
    if (d.slots.length < 10)
      box.appendChild(hmGroup([hmRow({ icon: "plus", title: _T("hm_add_a_time"), tap: "hue-tslot:" + id + "|" + d.slots.length })]));
    var def = hmDefaultTimes(pool);
    if (def.length)
      box.appendChild(
        hmGroup([
          hmRow({
            icon: "restart",
            title: _T("hm_use_the_default_schedule"),
            sub: _T("hm_the_hue_apps_own_times"),
            tap: function () {
              d.slots = def.slice();
              refresh();
              showPopup("hue-time:" + id, false);
            },
          }),
        ])
      );
    box.appendChild(hmLabel(_T("hm_advanced")));
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("hm_smart_on_off"),
          toggle: {
            get: function () {
              return d.with_off;
            },
            set: function () {
              d.with_off = !d.with_off;
              refresh();
            },
          },
        }),
      ])
    );
    box.appendChild(hmChips([2, 3, 5, 10], function () { return d.timeout; }, function (v) { d.timeout = v; }, function (v) { return v + " " + _T("hm_sec"); }));
    box.appendChild(hmCallout(_T("hm_time_based_note")));
    box.appendChild(
      hmActions([
        hmButton(_T("hm_done"), "primary", function () {
          if (d.slots.length < 2) {
            toast(_T("hm_a_time_based_light_needs_two_times"));
            return;
          }
          var seen = {};
          for (var i = 0; i < d.slots.length; i++) {
            if (seen[d.slots[i].time]) {
              toast(_T("hm_two_times_cannot_be_the_same"));
              return;
            }
            seen[d.slots[i].time] = 1;
          }
          hmStagePress(k, f, {
            action: "time_based",
            slots: d.slots.map(function (s) {
              return { time: s.time, scene: s.scene };
            }),
            with_off: d.with_off,
            repeat_timeout: d.timeout,
          });
          HM_TIME = null;
          popBack();
          popBack();
        }),
      ])
    );
  });
}

/* One time of a time-based light: the time (a time input) and the scene, and removing it. */
function hmTimeSlot(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", String(id).split("|")[0]), true);
  var parts = String(id).split("|"),
    slot = Number(parts.pop()),
    key = parts.join("|"),
    d = HM_TIME;
  if (!d || d.id !== key) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var isNew = slot >= d.slots.length,
    cur = isNew ? { time: "12:00", scene: (d.pool[0] || {}).id } : d.slots[slot];
  var inp = mk("input", "hm-time");
  inp.type = "time";
  inp.value = cur.time;
  inp.setAttribute("aria-label", _T("hm_time"));
  b.appendChild(hmLabel(_T("hm_time")));
  b.appendChild(hmGroup([(function () { var w = mk("div", "hm-row"); w.appendChild(inp); return w; })()]));
  b.appendChild(hmLabel(_T("hm_scene")));
  b.appendChild(
    hmGroup(
      d.pool.map(function (s) {
        return hmRow({
          icon: "scene",
          title: s.name,
          check: function () {
            return cur.scene === s.id;
          },
          tap: function () {
            cur.scene = s.id;
            refresh();
          },
        });
      })
    )
  );
  var actions = [
    hmButton(_T("hm_done"), "primary", function () {
      if (!/^\d\d:\d\d$/.test(inp.value)) {
        toast(_T("hm_pick_a_time"));
        return;
      }
      if (!cur.scene) {
        toast(_T("hm_pick_a_scene"));
        return;
      }
      cur.time = inp.value;
      if (isNew) d.slots.push(cur);
      hmTimeSort(d);
      popBack();
    }),
  ];
  if (!isNew)
    actions.push(
      hmButton(_T("hm_remove_this_time"), "danger", function () {
        d.slots.splice(slot, 1);
        popBack();
      })
    );
  b.appendChild(hmActions(actions));
}

/* ---- the pages ---- */

HP_PAGES["hue-fn"] = ["hm_function", "lamp", hmPick("hue-fn")];
HP_PAGES["hue-pw"] = ["hm_power_on", "power", hmPick("hue-pw")];
HP_PAGES["hue-or"] = ["mounting_direction", "axis", hmPick("hue-or")];
HP_PAGES["hue-od"] = ["segment_order", "swap", hmPick("hue-od")];
HP_PAGES["hue-switches"] = ["hm_switches", "cog", hmSwitches];
HP_PAGES["hue-time"] = ["hm_time_based_light", "clock", hmTimePage];
HP_PAGES["hue-tslot"] = ["hm_time_title", "clock", hmTimeSlot];
HP_PAGES["hue-cslot"] = ["hm_scene_title", "scene", hmCycleSlot];
HP_PAGES["hue-apps"] = ["hm_applications", "lock", hmApps];
HP_PAGES["hue-routines"] = ["routines_and_automations", "clock", hmRoutines];
HP_PAGES["hue-end"] = ["hm_when_sync_stops", "target", hmEnd];
HP_PAGES["hue-perf"] = ["hm_performance", "target", hmPerf];
HP_PAGES["hue-motion"] = ["hm_motionaware_areas", "motion", hmMotion];

/* ---- a light's name and type, its device info (the Hue app's Light settings), and the lights a button acts on ---- */

/* The icon types of the bridge (a light's archetype) in the groups the Hue app lists them under, each with the icon drawn for it here. */
var HP_ARCHETYPES = [
  ["app_type_table", "i_table", ["table_shade", "flexible_lamp", "table_wash"]],
  ["app_type_floor", "i_floor", ["floor_shade", "floor_lantern", "bollard"]],
  ["app_type_pendant", "i_pendant", ["pendant_round", "pendant_long", "pendant_spot"]],
  ["app_type_ceiling", "i_ceiling", ["ceiling_round", "ceiling_square", "ceiling_horizontal", "ceiling_tube", "recessed_ceiling", "single_spot", "double_spot"]],
  ["app_type_wall", "i_bulb", ["wall_shade", "wall_lantern", "wall_spot", "wall_washer", "up_and_down", "up_and_down_up", "up_and_down_down"]],
  ["app_type_outdoor", "i_bulb", ["ground_spot", "recessed_floor", "flood_bulb", "string_light"]],
  ["app_type_hue", "i_strip", ["hue_lightstrip", "hue_lightstrip_tv", "hue_lightstrip_pc", "hue_play", "hue_play_wallwasher", "hue_tube", "hue_signe", "hue_go", "hue_iris", "hue_bloom", "hue_centris", "twilight"]],
  ["app_type_bulbs", "i_bulb", ["classic_bulb", "sultan_bulb", "spot_bulb", "candle_bulb", "luster_bulb", "vintage_bulb", "vintage_candle_bulb", "edison_bulb", "ellipse_bulb", "triangle_bulb", "small_globe_bulb", "large_globe_bulb"]],
  ["app_type_other", "plug", ["plug", "christmas_tree"]],
];

/* The icon type of a light as far as this page knows it (the Hue panel keeps the bridge's lights list; elsewhere it is not known until read). */
function hmLightType(id) {
  return window.HueHost && window.HueHost.lightType ? window.HueHost.lightType(id) : null;
}

/* What the Hue app draws for a type of its own, where the group's icon is not the one: the Hue Play is a bar, the Iris a tilted bowl, the flexible lamp has an arm, the tube is a tube. */
var HP_ARCHETYPE_ICON = {
  hue_play: "i_bar",
  hue_play_wallwasher: "i_bar",
  hue_tube: "i_tube",
  hue_iris: "i_iris",
  hue_bloom: "i_iris",
  hue_go: "i_iris",
  hue_centris: "i_iris",
  flexible_lamp: "i_desk",
};

function hpArchetypeIcon(type) {
  if (HP_ARCHETYPE_ICON[type]) return HP_ARCHETYPE_ICON[type];
  var found = HP_ARCHETYPES.filter(function (g) {
    return g[2].indexOf(type) >= 0;
  })[0];
  return found ? found[1] : null;
}

function hpDeviceInfoRows(id) {
  var a = function () {
      return A(id);
    },
    X = hueplus.forLight(H(), id),
    rows = [];
  if (a().hue_min_brightness !== undefined)
    rows.push(
      hmRow({
        title: _T("lowest_brightness"),
        val: function () {
          return Math.round(a().hue_min_brightness * 100) / 100 + "%";
        },
      })
    );
  if (X.update)
    rows.push(
      hmRow({
        title: _T("firmware"),
        sub: function () {
          return A(X.update).installed_version || "";
        },
        val: function () {
          return hmUpdateText(X.update);
        },
        tap:
          V_(X.update) === "on"
            ? function () {
                confirmDlg(_T("install_this_update"), function () {
                  call("update", "install", { entity_id: X.update });
                });
              }
            : null,
      })
    );
  return rows;
}

/* Device info, as the app lists it: device type, manufacturer, model, MAC address, hardware platform version and software, from what Home Assistant knows of the device; then the light's lowest
 brightness and its firmware update, which Hue Plus adds. */
function hpDeviceInfoPage(b, id) {
  hmBox(b);
  var ent = H().entities && H().entities[id],
    dev = ent && H().devices ? H().devices[ent.device_id] : null,
    rows = [];
  function row(title, value) {
    if (value) rows.push(hmRow({ title: title, sub: String(value), stack: true }));
  }
  /* What the bridge says of the device (it knows more than Home Assistant's device record), and Home Assistant's record where the bridge says nothing. */
  var hue = A(id).hue_light_id,
    group = mk("div");
  b.appendChild(group);
  function draw(bridge) {
    rows = [];
    var mac = dev
      ? (dev.connections || []).filter(function (c) {
          return c[0] === "zigbee" || c[0] === "mac";
        })[0]
      : null;
    bridge = bridge || {};
    row(_T("app_device_type"), bridge.model || (dev && dev.model));
    row(_T("app_manufacturer"), bridge.manufacturer || (dev && dev.manufacturer));
    row(_T("app_model"), bridge.model_id || (dev && dev.model_id));
    row(_T("app_mac_address"), bridge.mac || (mac ? mac[1] : ""));
    row(_T("app_hardware_version"), bridge.hardware || (dev && dev.hw_version));
    row(_T("app_software"), bridge.firmware || (dev && dev.sw_version));
    group.textContent = "";
    if (rows.length) group.appendChild(hmGroup(rows));
  }
  draw(null);
  if (hue)
    hueplus.resources(["devices"]).then(function (r) {
      draw(
        ((r && r.devices) || []).filter(function (x) {
          return (x.lights || []).indexOf(hue) >= 0;
        })[0]
      );
    }, function () {});
  var extra = hpDeviceInfoRows(id);
  if (extra.length) b.appendChild(hmGroup(extra));
}

/* The pencil by the light's name: its name and its icon type, as the app's "Edit name and type" (its edit name and type screen): the icon, the name in a field, and the types in their groups. DONE
 writes both to the bridge. */
var HPRENAME = {};

function hpRenamePage(b, id) {
  hmBox(b);
  hpRoot(b).classList.add("shortpg");
  var hue = A(id).hue_light_id,
    device = hmList("controls")
      .concat(hmList("accessories"))
      .filter(function (x) {
        return x.id === id;
      })[0],
    st = HPRENAME[id] || (HPRENAME[id] = { name: device ? device.name : hpName(id), type: null, read: false }),
    big = mk("div", "rnbig");
  function paintBig() {
    var icon = device ? hpdvIcon(device) : hpArchetypeIcon(st.type) || "lamp";
    big.innerHTML = svg(icon);
  }
  /* the light's type now, from the bridge */
  if (!st.read && hue)
    hueplus.resources(["lights"]).then(function (r) {
      var l = ((r && r.lights) || []).filter(function (x) {
        return x.id === hue;
      })[0];
      st.read = true;
      if (l && !st.type) {
        st.type = l.archetype;
        paintBig();
        Array.prototype.forEach.call(b.querySelectorAll(".rntype"), function (t) {
          t.classList.toggle("on", t.dataset.type === st.type);
        });
      }
    }, function () {});
  paintBig();
  b.appendChild(big);
  var field = mk("input", "rnname");
  field.type = "text";
  field.maxLength = 32;
  field.value = st.name;
  field.setAttribute("aria-label", _T("app_name"));
  field.addEventListener("input", function () {
    st.name = field.value;
  });
  b.appendChild(field);
  (device ? [] : HP_ARCHETYPES).forEach(function (g) {
    b.appendChild(hmLabel(_T(g[0])));
    var grid = mk("div", "rngrid");
    g[2].forEach(function (type) {
      var t = mk("button", "rntype" + (st.type === type ? " on" : ""), "<span class='ic'></span><b></b>");
      t.type = "button";
      t.dataset.type = type;
      var icon = g[1];
      t.querySelector(".ic").innerHTML = svg(icon);
      t.querySelector("b").textContent = _T("app_arch_" + type);
      t.addEventListener("click", function () {
        st.type = type;
        Array.prototype.forEach.call(b.querySelectorAll(".rntype.on"), function (x) {
          x.classList.remove("on");
        });
        t.classList.add("on");
        paintBig();
      });
      grid.appendChild(t);
    });
    b.appendChild(grid);
  });
  HC.onDone = function () {
    var name = String(st.name || "").trim();
    if (!name) {
      toast(_T("app_name_needed"));
      return;
    }
    var data = { resource: device ? "device" : "light", id: device ? id : hue, name: name };
    if (st.type && !device) data.archetype = st.type;
    hpCall("hue_plus", "set_name", data).then(
      function () {
        delete HPRENAME[id];
        if (window.HueHost && window.HueHost.onRenamed) window.HueHost.onRenamed();
        popBack();
      },
      function () {
        toast(_T("hm_the_bridge_did_not_accept_this"));
      }
    );
  };
}

/* The lights a button acts on (the app's Edit lights): My entire home, or rooms and zones, each whole or by single lights, chosen in the picker the app has (huepicker.js). DONE writes it to the bridge; what the button's presses do stays. */
function hpButtonLightsPage(b, id) {
  hmBox(b);
  hmLoad(b, ["accessories", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var groups = hpkGroups(r),
      state = hpkStateOf(((f.acc.where || {})[f.btn.id]) || [], groups),
      pick = mk("div");
    var bname = typeof window.hpButtonLook === "function" ? window.hpButtonLook(f.acc, f.btn).name.toLowerCase() : _T("hpk_this_button");
    var hint = mkHint(_T("hpk_select_lights_for") + " ");
    var bold = mk("b");
    bold.textContent = bname;
    hint.appendChild(bold);
    hint.appendChild(document.createTextNode("."));
    box.appendChild(hint);
    box.appendChild(pick);
    hpkPicker(pick, { groups: groups, state: state });
    /* DONE is in the bar of the page, as in the app. */
    HC.onDone = function () {
      var targets = hpkTargets(state, groups);
      if (!targets.length) {
        toast(_T("hpk_choose_lights"));
        return;
      }
      hpCall("hue_plus", "set_button_lights", { accessory: f.acc.id, button: f.btn.number, targets: targets }).then(function () {
        return hmReread("accessories", f.acc.id).then(function () {
          popBack();
        });
      }, function () {});
    };
  });
}

HP_PAGES["app-devinfo"] = ["hm_device_info", "info", hpDeviceInfoPage];
HP_PAGES["app-rename"] = ["app_edit_name_and_type", "edit", hpRenamePage];
HP_PAGES["app-btnlights"] = ["app_selected_lights", "home", hpButtonLightsPage];
