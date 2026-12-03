/* The Contact Sensor automation, set as the Hue app sets it (its Sensor settings screens): the lights it acts on, what happens when the sensor opens and when it closes, closing or after a set
 time, and the time-out for something left open. What the bridge keeps (read from a bridge the app wrote to):
 {device, where: [{group}], when: {always: {on_open: {recall_single: [{action}]}, on_close: {recall_single: [{action}], timer?: {duration: {minutes}, type: "after_a_set_time" | "time_out_after"}}}}}
 where an action is a scene to recall, "all_off", "do_nothing" or "previous_state" (Last on state). Bright is a scene of that name, made when it is first chosen.
 An automation set up in any other way is left alone here: it is shown as set in the Hue app, so that saving never loses what this page does not know. */

var HPCT = {};
var HPCT_SCRIPT = "Contact Sensor";
var HPCT_AFTER = [1, 2, 5, 10, 30];
var HPCT_TIMEOUT = [0, 1, 2, 3, 4, 5, 10, 15, 20, 30, 45, 60];

function hpctKey(id) {
  return "contact:" + id;
}

/* What the editor holds for an automation's configuration; null when it has something the editor does not know. */
function hpctRead(conf) {
  var always = conf && conf.when && conf.when.always,
    open = always && always.on_open,
    close = always && always.on_close,
    where = (conf && conf.where) || [];
  function only(o, names) {
    return !!o && Object.keys(o).every(function (k) {
      return names.indexOf(k) >= 0;
    });
  }
  function single(part) {
    var list = part && part.recall_single;
    if (!list || list.length !== 1 || !only(list[0], ["action"])) return null;
    var a = list[0].action;
    if (a === "all_off" || a === "do_nothing" || a === "previous_state") return a;
    return a && a.recall && a.recall.rid ? a.recall.rid : null;
  }
  if (!only(conf && conf.when, ["always"]) || !only(always, ["on_open", "on_close"]) || !only(open, ["recall_single"]) || !only(close, ["recall_single", "timer"]) || where.length !== 1) return null;
  var d = {
    group: where[0].group.rid,
    kind: where[0].group.rtype,
    open: single(open),
    close: single(close),
    mode: "closed",
    after: 5,
    timeout: 0,
  };
  var t = close.timer;
  if (t) {
    var minutes = t.duration && t.duration.minutes;
    if (!minutes || !only(t.duration, ["minutes"])) return null;
    if (t.type === "after_a_set_time") {
      d.mode = "after";
      d.after = minutes;
    } else if (t.type === "time_out_after") d.timeout = minutes;
    else return null;
  }
  return d.open === null || d.close === null ? null : d;
}

function hpctAction(value) {
  return value === "all_off" || value === "do_nothing" || value === "previous_state" ? value : { recall: { rid: value, rtype: "scene" } };
}

/* The configuration to write: the one there was, with the parts the editor sets replaced. */
function hpctConfig(d, device, was) {
  var close = { recall_single: [{ action: hpctAction(d.close) }] };
  if (d.mode === "after") close.timer = { duration: { minutes: d.after }, type: "after_a_set_time" };
  else if (d.timeout) close.timer = { duration: { minutes: d.timeout }, type: "time_out_after" };
  return Object.assign({}, was || {}, {
    device: { rid: device, rtype: "device" },
    where: [{ group: { rid: d.group, rtype: d.kind } }],
    when: { always: { on_open: { recall_single: [{ action: hpctAction(d.open) }] }, on_close: close } },
  });
}

function hpctGroups(r) {
  return (r.rooms || [])
    .map(function (g) {
      return { id: g.id, kind: "room", name: g.name, lights: g.lights || [] };
    })
    .concat(
      (r.zones || []).map(function (g) {
        return { id: g.id, kind: "zone", name: g.name, lights: g.lights || [] };
      })
    );
}

function hpctGroup(r, id) {
  return hpctGroups(r).filter(function (g) {
    return g.id === id;
  })[0];
}

function hpctScenes(r, group) {
  return (r.scenes || []).filter(function (s) {
    return s.group_id === group;
  });
}

function hpctBright(r, group) {
  return hpctScenes(r, group).filter(function (s) {
    return s.name === "Bright";
  })[0];
}

function hpctActionName(r, value) {
  if (value === "all_off") return _T("dv_off");
  if (value === "do_nothing") return _T("hm_do_nothing");
  if (value === "previous_state") return _T("ct_last_on_state");
  if (value === "bright") return _T("ct_bright");
  var s = (r.scenes || []).filter(function (x) {
    return x.id === value;
  })[0];
  return s ? s.name : _T("hm_scene");
}

function hpctDisc(r, value) {
  var s = (r.scenes || []).filter(function (x) {
    return x.id === value;
  })[0];
  if (s) return { disc: hpDiscOf(s.colours) };
  return { icon: { all_off: "i_off", do_nothing: "i_minus", previous_state: "undo", bright: "bright" }[value] || "palette" };
}

function hpctRow(r, title, value, tap) {
  return hpDiscRow(Object.assign({ title: title, val: hpctActionName(r, value), tap: tap }, hpctDisc(r, value)));
}

/* The draft of a sensor's automation, started from the bridge's unless it holds changes. Null when the automation cannot be edited here. */
function hpctState(r, d) {
  var auto = hpdvAutomations(r, d.id).filter(function (a) {
      return a.script === HPCT_SCRIPT;
    })[0],
    held = HPCT[d.id];
  if (held && held.autoId === (auto ? auto.id : null) && JSON.stringify(held.draft) !== held.base) return held;
  var draft = null;
  if (auto) draft = hpctRead(auto.configuration);
  else {
    var room = hpRoomOfDevice(r, d.id) || hpctGroups(r)[0];
    if (room) {
      var group = hpctGroup(r, room.id),
        bright = hpctBright(r, group.id);
      draft = { group: group.id, kind: group.kind, open: bright ? bright.id : "bright", close: "all_off", mode: "closed", after: 5, timeout: 0 };
    }
  }
  if (!draft) {
    delete HPCT[d.id];
    return null;
  }
  return (HPCT[d.id] = { draft: draft, base: auto ? JSON.stringify(draft) : "", autoId: auto ? auto.id : null, was: auto ? auto.configuration : null, name: d.name });
}

/* The Bright scene of the group: the one there is, else made as the Hue app makes it (full brightness, 370 mirek where a light has white temperatures). */
function hpctEnsureBright(r, st) {
  if (st.draft.open !== "bright" && st.draft.close !== "bright") return Promise.resolve();
  function use(id) {
    if (st.draft.open === "bright") st.draft.open = id;
    if (st.draft.close === "bright") st.draft.close = id;
  }
  var there = hpctBright(r, st.draft.group);
  if (there) {
    use(there.id);
    return Promise.resolve();
  }
  var actions = (hpctGroup(r, st.draft.group).lights || []).map(function (lid) {
    var ent = hpEntityOf(lid),
      modes = (ent && A(ent).supported_color_modes) || [],
      action = { on: { on: true } };
    if (!(modes.length === 1 && modes[0] === "onoff")) action.dimming = { brightness: 100 };
    if (modes.indexOf("color_temp") >= 0) action.color_temperature = { mirek: 370 };
    return { target: { rid: lid, rtype: "light" }, action: action };
  });
  return serviceResponse("hue_plus", "create_scene", { name: "Bright", group: st.draft.group, group_type: st.draft.kind, actions: actions }).then(function (res) {
    use(res.id);
  });
}

function hpctSave(r, d) {
  var st = HPCT[d.id];
  return hpctEnsureBright(r, st)
    .then(function () {
      var configuration = hpctConfig(st.draft, d.id, st.was);
      return st.autoId
        ? hpCall("hue_plus", "update_automation", { automation: st.autoId, configuration: configuration })
        : hpCall("hue_plus", "create_automation", { template: HPCT_SCRIPT, name: d.name, configuration: configuration });
    })
    .then(
      function () {
        delete HPCT[d.id];
        return hmReread("automations", st.autoId);
      },
      function (e) {
        toast(_T("hm_the_bridge_did_not_accept_this"));
        throw e;
      }
    );
}

/* The panel keeps the pages under a choice as they were drawn: each says what it was drawn from, and one that comes back on top is drawn again when the draft has changed meanwhile (hpctResume,
 called by the panel). Home Control builds a page again when going back to it. */
var HPCT_DRAWN = {};

function hpctFollow(key, draft) {
  HPCT_DRAWN[key] = { draft: draft, as: JSON.stringify(draft) };
}

function hpctResume(key) {
  var page = HPCT_DRAWN[key];
  if (page && JSON.stringify(page.draft) !== page.as) showPopup(key, false);
}

/* The part of a contact sensor's page the Hue app calls its settings. */
function hpctSection(box, r, d) {
  var st = hpctState(r, d);
  if (!st) {
    box.appendChild(hmCallout(_T("ct_set_in_app")));
    return;
  }
  if (!isAdmin() || !hueplus.has(H(), "update_automation")) return;
  var draft = st.draft,
    group = hpctGroup(r, draft.group),
    title = mk("div", "lbrow"),
    name = mk("div", "lbtitle");
  name.textContent = _T("app_selected_lights");
  title.appendChild(name);
  title.appendChild(
    hpRound("edit", _T("app_selected_lights"), function () {
      showPopup("hue-ct-lights:" + d.id, true);
    })
  );
  box.appendChild(title);
  var sel = mk("div", "selroom", "<span class='ic'></span><div><b></b><i></i></div>");
  var look = group && group.kind === "zone" ? "target" : "home";
  sel.querySelector(".ic").innerHTML = svg(look);
  sel.querySelector("b").textContent = group ? group.name : _T("nothing_found");
  sel.querySelector("i").textContent = _T(group && group.kind === "zone" ? "ct_entire_zone" : "app_entire_room");
  box.appendChild(sel);
  box.appendChild(hmLabel(_T("hm_behavior")));
  box.appendChild(
    hmGroup([
      hpctRow(r, _T("ct_opened"), draft.open, "hue-ct-open:" + d.id),
      hpctRow(r, _T("ct_closed"), draft.close, "hue-ct-close:" + d.id),
    ])
  );
  guardUnsaved({
    inner: false,
    dirty: function () {
      return !!HPCT[d.id] && JSON.stringify(HPCT[d.id].draft) !== HPCT[d.id].base;
    },
    save: function (leave) {
      return hpctSave(r, d).then(leave, function () {});
    },
    discard: function () {
      delete HPCT[d.id];
    },
  });
  hpctFollow("hue-device:" + d.id, draft);
}

/* A page of the editor: it draws from the bridge's lists and the sensor's draft. */
function hpctPage(b, id, draw) {
  hmBox(b);
  hmLoad(b, ["controls", "rooms", "zones", "automations", "scenes"], function (box, r) {
    var d = hpdvFind(r, id),
      st = d && (HPCT[id] || hpctState(r, d));
    if (!st) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    draw(box, r, st.draft, d);
  });
}

/* A sentence with one phrase in bold, written as the app writes it: no box around it. */
function hpctText(key, boldKey, big) {
  var p = mk("div", big ? "pintro big" : "pintro small"),
    full = _T(key),
    bold = _T(boldKey),
    at = full.indexOf(bold);
  if (at < 0) {
    p.textContent = full;
    return p;
  }
  p.appendChild(document.createTextNode(full.slice(0, at)));
  p.appendChild(mk("b", "")).textContent = bold;
  p.appendChild(document.createTextNode(full.slice(at + bold.length)));
  return p;
}

function hpctChoice(title, on, pick) {
  return hmRow({ title: title, check: on, tap: pick });
}

function hpctLightsPage(b, id) {
  hpctPage(b, id, function (box, r, draft) {
    box.appendChild(
      hmGroup(
        hpctGroups(r).map(function (g) {
          return hpctChoice(
            g.name,
            function () {
              return draft.group === g.id;
            },
            function () {
              if (draft.group !== g.id) {
                /* a scene belongs to its own room or zone: what recalled one of the old lights recalls Bright of the new */
                var bright = hpctBright(r, g.id);
                ["open", "close"].forEach(function (k) {
                  if (["all_off", "do_nothing", "previous_state"].indexOf(draft[k]) < 0) draft[k] = bright ? bright.id : "bright";
                });
                draft.group = g.id;
                draft.kind = g.kind;
              }
              popBack();
            }
          );
        })
      )
    );
  });
}

function hpctOpenPage(b, id) {
  hpctPage(b, id, function (box, r, draft) {
    hpctFollow("hue-ct-open:" + id, draft);
    box.appendChild(hpctText("ct_open_hint", "ct_open_hint_bold", true));
    box.appendChild(hmLabel(_T("hm_behavior")));
    var group = hpctGroup(r, draft.group);
    box.appendChild(hmGroup([hpctRow(r, group ? group.name : "", draft.open, "hue-ct-act:" + id + "|open")]));
  });
}

function hpctMinutes(n) {
  return n + " " + _T(n === 1 ? "ct_minute" : "ct_minutes");
}

function hpctClosePage(b, id) {
  hpctPage(b, id, function (box, r, draft) {
    hpctFollow("hue-ct-close:" + id, draft);
    var group = hpctGroup(r, draft.group);
    box.appendChild(hmLabel(_T("ct_what_next")));
    box.appendChild(
      hmGroup([
        hpctChoice(
          _T("dv_closed"),
          function () {
            return draft.mode === "closed";
          },
          function () {
            draft.mode = "closed";
            showPopup("hue-ct-close:" + id, false);
          }
        ),
        hmRow({
          title: _T("ct_after_set_time"),
          val: draft.mode === "after" ? hpctMinutes(draft.after) : "",
          check: function () {
            return draft.mode === "after";
          },
          tap: function () {
            showPopup("hue-ct-after:" + id, true);
          },
        }),
      ])
    );
    box.appendChild(hmLabel(_T("hm_behavior")));
    box.appendChild(hmGroup([hpctRow(r, group ? group.name : "", draft.close, "hue-ct-act:" + id + "|close")]));
    if (draft.mode !== "closed") return;
    box.appendChild(hmLabel(_T("ct_open_timeout")));
    box.appendChild(hmGroup([hmRow({ title: _T("ct_duration"), val: draft.timeout ? hpctMinutes(draft.timeout) : _T("ct_disabled"), tap: "hue-ct-timeout:" + id })]));
    box.appendChild(hpctText("ct_timeout_hint", "ct_timeout_hint_bold", false));
  });
}

function hpctAfterPage(b, id) {
  hpctPage(b, id, function (box, r, draft) {
    box.appendChild(
      hmGroup(
        HPCT_AFTER.map(function (n) {
          return hpctChoice(
            hpctMinutes(n),
            function () {
              return draft.mode === "after" && draft.after === n;
            },
            function () {
              draft.mode = "after";
              draft.after = n;
              popBack();
            }
          );
        })
      )
    );
  });
}

function hpctTimeoutPage(b, id) {
  hpctPage(b, id, function (box, r, draft) {
    box.appendChild(
      hmGroup(
        HPCT_TIMEOUT.map(function (n) {
          return hpctChoice(
            n ? hpctMinutes(n) : _T("ct_disabled"),
            function () {
              return draft.timeout === n;
            },
            function () {
              draft.timeout = n;
              popBack();
            }
          );
        })
      )
    );
  });
}

function hpctActPage(b, key) {
  var p = String(key).split("|"),
    id = p[0],
    part = p[1] === "close" ? "close" : "open";
  hpctPage(b, id, function (box, r, draft) {
    /* what the sensor does is a tile, the chosen one white, as the app draws the choices of its lights */
    var grid;
    function tile(title, value) {
      var look = hpctDisc(r, value),
        t = hmEndTile(title, look.icon || "i_off", look.disc || (value === "bright" ? "linear-gradient(#fff3dd,#fdd57b)" : "#0c0d11"), function () {
          draft[part] = value;
          popBack();
        });
      if (look.disc) t.querySelector(".hm-etdisc").innerHTML = "";
      t.classList.toggle("on", draft[part] === value);
      grid.appendChild(t);
    }
    var scenes = hpctScenes(r, draft.group);
    if (scenes.length) {
      box.appendChild(hmLabel(_T("ct_my_scenes")));
      grid = mk("div", "hm-egrid hm-egrid2");
      scenes.forEach(function (s) {
        tile(s.name, s.id);
      });
      box.appendChild(grid);
    }
    box.appendChild(hmLabel(_T("ct_suggestions")));
    grid = mk("div", "hm-egrid hm-egrid2");
    if (!hpctBright(r, draft.group)) tile(_T("ct_bright"), "bright");
    tile(_T("dv_off"), "all_off");
    tile(_T("hm_do_nothing"), "do_nothing");
    tile(_T("ct_last_on_state"), "previous_state");
    box.appendChild(grid);
  });
}

HP_PAGES["hue-ct-lights"] = ["app_selected_lights", "home", hpctLightsPage];
HP_PAGES["hue-ct-open"] = ["ct_opened", "contact", hpctOpenPage];
HP_PAGES["hue-ct-close"] = ["ct_closed", "contact", hpctClosePage];
HP_PAGES["hue-ct-after"] = ["ct_after", "clock", hpctAfterPage];
HP_PAGES["hue-ct-timeout"] = ["ct_duration", "clock", hpctTimeoutPage];
HP_PAGES["hue-ct-act"] = ["hm_behavior", "palette", hpctActPage];
