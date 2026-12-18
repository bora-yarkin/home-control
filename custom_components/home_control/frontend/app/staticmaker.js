/* Classic scenes: fixed settings of devices, and live scenes to start, run from the browser. The editor lists what the scene does. A light opens the light popup of the dashboard (the colour wheel, groups separated into single lights, effects) and a tick keeps what it shows; the other devices open in place. */

var SCD = null;

/* `start` (optional) is what a new scene begins with, as when it is made from the lights as they are now; it counts as not saved. */
function staticOpen(room, sc, target, start) {
  var empty = { id: "", name: "", room: room, others: "keep", acts: [] },
    draft = sc ? JSON.parse(JSON.stringify(sc)) : Object.assign(empty, start || {});
  SCD = { room: room, isNew: !sc, target: target || null, draft: draft, open: {}, saved: staticSnapshot(sc ? draft : { others: "keep", acts: [] }) };
  showPopup("scene-edit", true);
}

/* What the editor compares to know whether there is anything to lose. */
function staticSnapshot(d) {
  return JSON.stringify({ name: String(d.name || "").trim(), icon: d.icon || "", others: d.others, acts: d.acts, tags: d.tags || [] });
}

function staticDirty() {
  return !!SCD && staticSnapshot(SCD.draft) !== SCD.saved;
}

/* A name and an icon for a device of a scene: the room's own, or else what the light is called. */
function staticInfo(id) {
  var own = roomDevs(SCD.room).filter(function (x) {
    return x.id === id;
  })[0];
  if (own) return own;
  var n = LNAME[id] || [entName(id), dom(id) === "light" ? "light" : sceneStepIcon(dom(id))];
  return { id: id, name: n[0], icon: n[1], type: dom(id) };
}

function staticSummary(a) {
  if (a.live) {
    var sc = sceneById(a.live);
    return sc ? _T("live_scene") : _T("scene_missing");
  }
  if (a.wait) return _T("sc_wait_sub", { n: a.wait });
  var dm = dom(a.id);
  if (dm === "climate") {
    if (!a.mode || a.mode === "off") return _T("off");
    var cp = [cap(a.mode)];
    if (a.mode === "cool" || a.mode === "heat") cp.push((a.temp || defTemp(a.id)) + TEMPU());
    else if (a.temp) cp.push(a.temp + TEMPU());
    ["pre", "fan", "sw", "swh"].forEach(function (k) {
      if (a[k]) cp.push(cap(a[k]));
    });
    return cp.join(" · ");
  }
  if (SCENE_RUN_DOMS.indexOf(dm) >= 0) return _T("sc_runs");
  if (dm === "cover") return a.cov === "pos" ? a.pos + "%" : _T("sc_cov_" + (a.cov || "open"));
  if (dm === "select" || dm === "input_select") return a.opt;
  if (dm === "number" || dm === "input_number") return a.val + (A(a.id).unit_of_measurement ? " " + A(a.id).unit_of_measurement : "");
  if (a.on === false) return _T("off");
  if (dm === "media_player") {
    var mp = [_T("on_2")];
    if (a.src) mp.push(a.src);
    if (typeof a.vol === "number") mp.push(a.vol + "%");
    return mp.join(" · ");
  }
  if (dm !== "light") return _T("on_2");
  var p = [_T("on_2")];
  if (a.bri) p.push(a.bri + "%");
  if (a.fx) p.push(cap(String(a.fx).replace(/_/g, " ")));
  else if (a.col) p.push(a.col.k ? a.col.k + " K" : _T("colour"));
  return p.join(" · ");
}

function staticRemoveButton(a, redraw) {
  var x = mk("div", "rnd pane sm", svg("close"));
  x.setAttribute("aria-label", _T("remove_device"));
  x.addEventListener("click", function (e) {
    e.stopPropagation();
    var i = SCD.draft.acts.indexOf(a);
    if (i >= 0) SCD.draft.acts.splice(i, 1);
    redraw();
  });
  return x;
}

/* The lights an act stands for: the light, and every light a group of it is made of. */
function staticLightFamily(id) {
  var out = [id];
  lightMembers(id).forEach(function (m) {
    out = out.concat(staticLightFamily(m));
  });
  return out;
}

/* What the light popup returned replaces the acts of that light and of the lights it is made of. */
function staticSetLightActs(rootId, acts) {
  var drop = {},
    kept = [],
    at = -1;
  staticLightFamily(rootId).forEach(function (id) {
    drop[id] = 1;
  });
  SCD.draft.acts.forEach(function (a) {
    if (a.id && drop[a.id]) {
      if (at < 0) at = kept.length;
    } else kept.push(a);
  });
  if (at < 0) at = kept.length;
  SCD.draft.acts = kept.slice(0, at).concat(acts, kept.slice(at));
}

function staticOpenLight(id, redraw) {
  /* the editor is drawn again when the popup closes, whichever way it closes */
  var info = staticInfo(id);
  openLightEditor({
    id: id,
    name: info.name,
    icon: info.icon,
    onTick: function (acts) {
      staticSetLightActs(id, acts);
    },
    after: redraw,
  });
}

/* A list of choices where the first is "leave it as it is": a value, or "" for none. The list is what the device offers, and the choice already made when the device does not say (it is off). */
var SCENE_LEAVE = "~leave";

function staticChoice(body, label, icon, offered, cur, pick) {
  var opts = [SCENE_LEAVE].concat(offered || []);
  if (cur && opts.indexOf(cur) < 0) opts.push(cur);
  if (opts.length < 2) return;
  body.appendChild(
    dropRow(
      label,
      opts,
      function () {
        return cur || SCENE_LEAVE;
      },
      function (v) {
        cur = v === SCENE_LEAVE ? "" : v;
        pick(cur);
      },
      icon,
      function (v) {
        return v === SCENE_LEAVE ? _T("leave_as_is") : cap(v);
      }
    )
  );
}

/* An air conditioner: its mode (with the temperature where the mode has one), then what it offers beyond that: preset, fan, swing. */
function staticFillClimate(body, a, fill) {
  var a0 = A(a.id),
    modes = (a0.hvac_modes || []).filter(function (m) {
      return SCENE_HVAC.indexOf(m) >= 0;
    });
  if (!modes.length) modes = ["off", "cool", "heat"];
  if (modes.indexOf("off") < 0) modes.unshift("off");
  if (a.mode && modes.indexOf(a.mode) < 0) modes.push(a.mode);
  var pick = function (v) {
    a.mode = v;
    if (v === "off") ["temp", "pre", "fan", "sw", "swh"].forEach(function (k) {
      delete a[k];
    });
    else if (!a.temp && (v === "cool" || v === "heat")) a.temp = defTemp(a.id);
    fill();
  };
  if (modes.length <= 4)
    body.appendChild(
      seg(
        modes.map(function (m) {
          return [m, cap(m)];
        }),
        a.mode || "off",
        pick
      )
    );
  else
    body.appendChild(dropRow(_T("mode"), modes, function () { return a.mode || "off"; }, pick, "ac", function (v) { return cap(v); }));
  if (a.mode === "cool" || a.mode === "heat" || a.mode === "auto")
    body.appendChild(
      sliderRow({
        icon: "thermo",
        name: _T("temperature"),
        min: a0.min_temp || 16,
        max: a0.max_temp || 30,
        step: 1,
        get: function () {
          return a.temp || defTemp(a.id);
        },
        fmt: function (v) {
          return v + TEMPU();
        },
        commit: function (v) {
          a.temp = v;
        },
      })
    );
  if (!a.mode || a.mode === "off") return;
  [
    ["preset_modes", "pre", "preset"],
    ["fan_modes", "fan", "fan"],
    ["swing_modes", "sw", "swing"],
    ["swing_horizontal_modes", "swh", "swing_horizontal"],
  ].forEach(function (k) {
    staticChoice(body, _T(k[2]), "ac", a0[k[0]], a[k[1]], function (v) {
      if (v) a[k[1]] = v;
      else delete a[k[1]];
    });
  });
}

/* A media player that is switched on: the source it takes, and the volume it is set to, each only when chosen. */
function staticFillMedia(body, a, fill) {
  var a0 = A(a.id);
  staticChoice(body, _T("sc_source"), "tv", a0.source_list, a.src, function (v) {
    if (v) a.src = v;
    else delete a.src;
  });
  body.appendChild(
    pill("tune", _T("sc_set_volume"), {
      on: function () {
        return typeof a.vol === "number";
      },
      sub: function () {
        return typeof a.vol === "number" ? _T("sc_volume_set") : _T("leave_as_is");
      },
      tap: function () {
        if (typeof a.vol === "number") delete a.vol;
        else a.vol = typeof a0.volume_level === "number" ? Math.round(a0.volume_level * 100) : 20;
        fill();
      },
    })
  );
  if (typeof a.vol === "number")
    body.appendChild(
      sliderRow({
        icon: "tune",
        name: _T("sc_volume"),
        min: 0,
        max: 100,
        step: 1,
        get: function () {
          return a.vol;
        },
        fmt: function (v) {
          return v + "%";
        },
        commit: function (v) {
          a.vol = v;
        },
      })
    );
}

/* A cover: open, close, stop, or a position. */
function staticFillCover(body, a, fill) {
  body.appendChild(
    dropRow(
      _T("sc_cover"),
      ["open", "close", "stop", "pos"],
      function () {
        return a.cov || "open";
      },
      function (v) {
        a.cov = v;
        if (v === "pos" && typeof a.pos !== "number") a.pos = typeof A(a.id).current_position === "number" ? A(a.id).current_position : 50;
        fill();
      },
      "tune",
      function (v) {
        return _T("sc_cov_" + v);
      }
    )
  );
  if (a.cov === "pos")
    body.appendChild(
      sliderRow({
        icon: "tune",
        name: _T("sc_cov_pos"),
        min: 0,
        max: 100,
        step: 1,
        get: function () {
          return a.pos;
        },
        fmt: function (v) {
          return v + "%";
        },
        commit: function (v) {
          a.pos = v;
        },
      })
    );
}

/* A list (select, input_select): the choice the scene makes. */
function staticFillSelect(body, a) {
  var opts = (A(a.id).options || []).slice();
  if (a.opt && opts.indexOf(a.opt) < 0) opts.push(a.opt);
  body.appendChild(
    dropRow(
      _T("sc_option"),
      opts,
      function () {
        return a.opt;
      },
      function (v) {
        a.opt = v;
      },
      "tune",
      function (v) {
        return v;
      }
    )
  );
}

/* A number (number, input_number): the value the scene sets, within what the entity allows. */
function staticFillNumber(body, a) {
  var a0 = A(a.id),
    min = isFinite(Number(a0.min)) ? Number(a0.min) : 0,
    max = isFinite(Number(a0.max)) ? Number(a0.max) : 100;
  body.appendChild(
    sliderRow({
      icon: "tune",
      name: _T("sc_value"),
      min: min,
      max: max,
      step: Number(a0.step) > 0 ? Number(a0.step) : 1,
      get: function () {
        return Math.max(min, Math.min(max, a.val));
      },
      fmt: function (v) {
        return v + (a0.unit_of_measurement ? " " + a0.unit_of_measurement : "");
      },
      commit: function (v) {
        a.val = v;
      },
    })
  );
}

/* A wait between two steps: the seconds typed in the row. */
function staticWaitRow(a, redraw) {
  var inp = mk("input", "fld-in");
  inp.type = "number";
  inp.inputMode = "numeric";
  inp.min = 1;
  inp.max = SCENE_WAIT_MAX;
  inp.step = 1;
  inp.value = a.wait;
  inp.setAttribute("aria-label", _T("sc_wait"));
  var row = fieldRow("clock", _T("sc_wait"), inp, "s");
  inp.addEventListener("change", function () {
    var v = boxValue(inp.value, 1, SCENE_WAIT_MAX, 1);
    a.wait = v === null ? a.wait : v;
    inp.value = a.wait;
  });
  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter") inp.blur();
  });
  row.appendChild(staticRemoveButton(a, redraw));
  return row;
}

/* A row whose settings slide open and shut in place. */
function staticSlideRow(a, info, redraw) {
  var w = mk("div", "dev"),
    slide = mk("div", "dslide"),
    inner = mk("div", "dinner"),
    body = mk("div", "dbody"),
    key = a.id;
  inner.appendChild(body);
  slide.appendChild(inner);
  var head = pill(info.icon, info.name, {
    sub: function () {
      return staticSummary(a);
    },
    tap: function () {
      SCD.open[key] = !SCD.open[key];
      w.classList.toggle("openc", !!SCD.open[key]);
    },
  });
  head.appendChild(staticRemoveButton(a, redraw));
  head.appendChild(mk("span", "chv", svg("chev")));
  w.appendChild(head);
  w.appendChild(slide);
  w.classList.toggle("openc", !!SCD.open[key]);
  function fill() {
    body.innerHTML = "";
    var dm = dom(a.id);
    if (dm === "climate") return staticFillClimate(body, a, fill);
    if (dm === "cover") return staticFillCover(body, a, fill);
    if (dm === "select" || dm === "input_select") return staticFillSelect(body, a);
    if (dm === "number" || dm === "input_number") return staticFillNumber(body, a);
    body.appendChild(
      seg(
        [
          ["on", _T("on_2")],
          ["off", _T("off")],
        ],
        a.on === false ? "off" : "on",
        function (v) {
          a.on = v === "on";
          if (!a.on) {
            delete a.src;
            delete a.vol;
          }
          fill();
        }
      )
    );
    if (dm === "media_player" && a.on !== false) staticFillMedia(body, a, fill);
  }
  fill();
  return w;
}

function staticDeviceRow(a, redraw) {
  if (a.wait) return staticWaitRow(a, redraw);
  if (a.id && SCENE_RUN_DOMS.indexOf(dom(a.id)) >= 0) {
    var run = staticInfo(a.id),
      rr = pill(run.icon, run.name, {
        sub: function () {
          return staticSummary(a);
        },
        tap: function () {},
      });
    rr.appendChild(staticRemoveButton(a, redraw));
    return rr;
  }
  if (a.live) {
    var sc = sceneById(a.live),
      r = pill(sc ? liveIcon(sc) : SCENE_ICON_LIVE, sc ? sc.name : _T("scene_missing"), {
        sub: function () {
          return staticSummary(a);
        },
        tap: function () {},
      });
    r.appendChild(staticRemoveButton(a, redraw));
    return r;
  }
  var info = staticInfo(a.id);
  if (dom(a.id) === "light") {
    var row = pill(info.icon, info.name, {
      sub: function () {
        return staticSummary(a);
      },
      tap: function () {
        staticOpenLight(a.id, redraw);
      },
    });
    row.appendChild(staticRemoveButton(a, redraw));
    return row;
  }
  return staticSlideRow(a, info, redraw);
}

function sceneEditor(b) {
  var d = SCD.draft,
    w = mk("div", "sqw pane", svg("scene")),
    inp = mk("input", "sq");
  inp.type = "text";
  inp.maxLength = 40;
  inp.placeholder = SCD.room === "home" ? _T("quick_action_name") : _T("scene_name");
  inp.value = d.name;
  inp.addEventListener("input", function () {
    d.name = inp.value;
  });
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(
    iconPick(QAICONS, d.icon || "scene", function (n) {
      d.icon = n;
    })
  );
  var box = mk("div");
  b.appendChild(box);
  function draw() {
    guardUnsaved({ dirty: staticDirty, save: staticSave, done: closeSheet });
    var prev = CUR;
    SLIVE.length = 0;
    CUR = SLIVE;
    box.innerHTML = "";
    box.appendChild(sep(_T("devices_2"), "plug"));
    d.acts.forEach(function (a) {
      box.appendChild(staticDeviceRow(a, draw));
    });
    box.appendChild(
      pill("plus", _T("add_device"), {
        tap: function () {
          showPopup("scene-pick", true);
        },
      })
    );
    if (ISADMIN) {
      box.appendChild(sep(_T("auto_tags"), "tune"));
      box.appendChild(sceneTagsRow(d));
    }
    box.appendChild(sep(SCD.room === "home" ? _T("everything_else_in_the_home") : _T("everything_else_in_this_room"), "power"));
    box.appendChild(
      seg(
        [
          ["keep", _T("leave_as_is")],
          ["lights", _T("lights_off")],
          ["all", _T("all_off")],
        ],
        d.others,
        function (v) {
          d.others = v;
          draw();
        }
      )
    );
    box.appendChild(
      mkHint(
        d.others === "all"
          ? _T("turns_off_the_other_lights_tvs_fans_", { x: (SCD.room === "home" ? _T("in_the_home") : _T("in_this_room")) })
          : d.others === "lights"
            ? _T("turns_off_every_other_light", { x: (SCD.room === "home" ? _T("in_the_home") : _T("in_this_room")) })
            : _T("devices_not_listed_above_are_not_tou")
      )
    );
    if (!SCD.isNew)
      box.appendChild(
        pill("trash", _T("delete_scene"), {
          tap: function () {
            confirmDlg(_T("delete_named_q", { x: d.name }), staticDelete, _T("delete_word"));
          },
        })
      );
    CUR = prev;
    refresh();
  }
  SCD.redraw = draw;
  draw();
}

/* Saves the scene and goes on to `leave`. A scene that cannot be saved says why and stays open. */
function staticSave(leave) {
  var d = SCD.draft,
    name = String(d.name || "").trim();
  if (!name) {
    toast(_T("give_the_scene_a_name"));
    return false;
  }
  if (!d.acts.length && d.others === "keep") {
    toast(_T("add_a_device_or_choose_what_else_to_"));
    return false;
  }
  var sc = cleanScene({
    id: d.id || "s" + Date.now().toString(36),
    name: name,
    room: SCD.room,
    icon: d.icon,
    others: d.others,
    acts: d.acts,
    tags: d.tags,
  });
  if (!sc) {
    toast(_T("couldn_t_save_this_scene"));
    return false;
  }
  if (!sceneFits(sc.id)) return false;
  STORE.scenes = STORE.scenes.filter(function (x) {
    return x.id !== sc.id;
  });
  STORE.scenes.push(sc);
  if (SCD.isNew && SCD.target) {
    sceneTargetAdd(SCD.target, sc.id);
  }
  SCD.saved = staticSnapshot(d);
  uiChanged();
  toast(_T("scene_saved"));
  POPGUARD = null;
  leave();
  return true;
}

function staticDelete() {
  var id = SCD.draft.id;
  STORE.scenes = STORE.scenes.filter(function (x) {
    return x.id !== id;
  });
  pruneSceneRefs();
  uiChanged();
  toast(_T("scene_deleted"));
  POPGUARD = null;
  closeSheet();
}

/* Adding a device, a live scene or a plugin's scene (Hue's) to the scene. */
function scenePick(b) {
  /* coming back from the list of every entity: the step is made, go on to the editor */
  if (SCD.pickDone) {
    SCD.pickDone = false;
    popBack();
    return;
  }
  var have = {},
    liveHave = {};
  SCD.draft.acts.forEach(function (a) {
    if (a.live) liveHave[a.live] = 1;
    else if (a.id) have[a.id] = 1;
  });
  var list = sceneStepDevs(SCD.room).filter(function (x) {
    return !have[x.id];
  });
  if (!list.length) b.appendChild(pill("info", _T("every_device_in_this_room_is_already"), {}));
  list.forEach(function (x) {
    b.appendChild(
      pill(x.icon, x.name, {
        tap: function () {
          var a = sceneNewStep(x.id);
          if (!a) return;
          SCD.draft.acts.push(a);
          var isLight = x.type === "light";
          if (!isLight) SCD.open[x.id] = true;
          popBack();
          if (isLight) staticOpenLight(x.id, SCD.redraw);
        },
      })
    );
  });
  b.appendChild(sep(_T("sc_more"), "plus"));
  b.appendChild(
    pill("plus", _T("sc_add_entity"), {
      sub: function () {
        return _T("sc_add_entity_sub");
      },
      tap: function () {
        pickEntity(
          _T("choose_an_entity"),
          SCENE_STEP_DOMS,
          null,
          function (id) {
            var a = sceneNewStep(id);
            if (!a || have[id]) return;
            SCD.draft.acts.push(a);
            SCD.open[id] = true;
            SCD.pickDone = true;
          },
          function (id) {
            return !!have[id];
          }
        );
      },
    })
  );
  b.appendChild(
    pill("clock", _T("sc_add_wait"), {
      sub: function () {
        return _T("sc_add_wait_sub");
      },
      tap: function () {
        SCD.draft.acts.push({ wait: 5 });
        popBack();
      },
    })
  );
  var lives = STORE.scenes.filter(function (sc) {
    return sc.live && sceneAllowed(sc) && !liveHave[sc.id] && sc.id !== SCD.draft.id;
  });
  if (lives.length) b.appendChild(sep(_T("live_scenes"), SCENE_ICON_LIVE));
  lives.forEach(function (sc) {
    b.appendChild(
      pill(liveIcon(sc), sc.name, {
        sub: function () {
          return TITLES[sc.room] || "";
        },
        tap: function () {
          SCD.draft.acts.push({ live: sc.id });
          popBack();
        },
      })
    );
  });
  /* The scenes a plugin owns (Hue's) in the scene's room, or in every group for the home: run as their own tiles start them. */
  var plugged = (
    SCD.room === "home"
      ? sceneGroups().reduce(function (acc, g) {
          return acc.concat(g.ids);
        }, [])
      : sceneRoomHueIds("page:" + SCD.room)
  ).filter(function (id, i, all) {
    return !have[id] && all.indexOf(id) === i;
  });
  if (plugged.length) b.appendChild(sep(_T("scene_plugin_scenes"), "palette"));
  plugged.forEach(function (id) {
    var kind = pluginSceneKind(id),
      g = sceneGroupOf(id);
    b.appendChild(
      pill((kind && kind.icon) || "palette", A(id).friendly_name || id, {
        sub: function () {
          return g ? g.name : "";
        },
        tap: function () {
          SCD.draft.acts.push({ id: id, run: 1 });
          popBack();
        },
      })
    );
  });
}
