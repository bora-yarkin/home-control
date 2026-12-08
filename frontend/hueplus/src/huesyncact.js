/* ---- What the other lights do while a sync plays on an entertainment area (decision D-53) ----
 A page of the area's settings: the lights that are not part of the area, each with what it does (left as it is, off, on, a colour set in the light popup, a scene, a live scene).
 One light, several or all of them are chosen and given the same thing. Home Control runs it when the area starts being streamed to, by any app or box, and undoes it when it stops. The area's binary sensor (its unique id is the area's id) is what says it plays. */

var HSA = { rules: null, live: null, area: null, picked: {}, others: false };

function hsaTrigger(areaId) {
  var all = H().entities || {};
  return (
    Object.keys(all).filter(function (id) {
      return id.indexOf("binary_sensor.") === 0 && all[id] && (all[id].platform === "hue_plus" || all[id].platform === "hue") && all[id].unique_id === areaId;
    })[0] || null
  );
}

/* The lights that can be given something: every single light that is not one the area plays on. Groups (rooms, zones, helper groups) and the parts of a gradient light are left out: their lights, or the whole light, are here. */
function hsaCandidates(area) {
  var inArea = {};
  hpAreaLights(area).forEach(function (l) {
    inArea[l.light] = 1;
  });
  var all = H().entities || {};
  return Object.keys(H().states)
    .filter(function (id) {
      var e = all[id],
        a = A(id);
      if (id.indexOf("light.") !== 0 || !e) return false;
      if (a.is_hue_group || e.platform === "group" || /_zones?(_\d+)?$/.test(e.unique_id || "")) return false;
      return !(a.hue_light_id && inArea[a.hue_light_id]);
    })
    .sort(function (x, y) {
      return hpName(x).localeCompare(hpName(y));
    });
}

/* The room of a light: its own, else its device's. */
function hsaRoomOf(id) {
  var e = (H().entities || {})[id] || {},
    d = e.device_id ? (H().devices || {})[e.device_id] : null;
  return e.area_id || (d && d.area_id) || null;
}

/* The rooms the area's own lights are in: what the page lists at first. */
function hsaRooms(area) {
  var inArea = {},
    rooms = {};
  hpAreaLights(area).forEach(function (l) {
    inArea[l.light] = 1;
  });
  Object.keys(H().states).forEach(function (id) {
    var hue = id.indexOf("light.") === 0 && A(id).hue_light_id;
    if (hue && inArea[hue] && hsaRoomOf(id)) rooms[hsaRoomOf(id)] = 1;
  });
  return rooms;
}

function hsaStepsOf(areaId) {
  return (HSA.rules && HSA.rules[hsaTrigger(areaId)]) || [];
}

/* The step that has a light, or null: the light is left as it is. */
function hsaStepOfLight(steps, light) {
  return (
    steps.filter(function (s) {
      return s.lights.indexOf(light) >= 0;
    })[0] || null
  );
}

function hsaSays(step) {
  if (!step) return _T("sa_leave");
  if (step.kind === "off") return _T("sa_off");
  if (step.kind === "on") return _T("sa_on");
  if (step.kind === "color") return _T("sa_colour") + (step.effect ? " · " + step.effect : step.k ? " · " + step.k + " K" : "");
  if (step.kind === "scene") return _T("sa_scene") + " · " + hpName(step.scene);
  return _T("sa_live") + (HSA.live && HSA.live[step.scene_id] ? " · " + HSA.live[step.scene_id] : "");
}

/* What the light popup says each light shows, as steps: the lights that are off together, and those with the same colour together. */
function hsaSteps(acts) {
  return acts.reduce(function (steps, a) {
    if (!a.on) return hsaMerge(steps, [{ kind: "off", lights: [a.id] }]);
    var s = { kind: "color" };
    if (typeof a.bri === "number") s.brightness = Math.max(1, Math.round(a.bri * 2.55));
    if (a.fx) s.effect = a.fx;
    else if (a.col && a.col.k) s.k = a.col.k;
    else if (a.col) s.hs = [a.col.h, a.col.s];
    if (s.brightness === undefined && !s.effect && !s.k && !s.hs) s.kind = "on";
    s.lights = [a.id];
    return hsaMerge(steps, [s]);
  }, []);
}

/* What a step does, whatever lights it has: steps that do the same are one. */
function hsaWhat(step) {
  var what = Object.assign({}, step);
  delete what.lights;
  return JSON.stringify(what, Object.keys(what).sort());
}

/* The steps with `added` in place. A light is in one step only, so it is taken from the others; steps that do the same are put together. */
function hsaMerge(steps, added) {
  var out = steps.map(function (s) {
    return Object.assign({}, s, { lights: s.lights.slice() });
  });
  added.forEach(function (step) {
    out.forEach(function (s) {
      s.lights = s.lights.filter(function (l) {
        return step.lights.indexOf(l) < 0;
      });
    });
    var same = out.filter(function (s) {
      return hsaWhat(s) === hsaWhat(step);
    })[0];
    if (same) same.lights = same.lights.concat(step.lights);
    else out.push(Object.assign({}, step, { lights: step.lights.slice() }));
  });
  return out.filter(function (s) {
    return s.lights.length;
  });
}

/* The steps with these lights left as they are. */
function hsaWithout(steps, lights) {
  return steps
    .map(function (s) {
      return Object.assign({}, s, {
        lights: s.lights.filter(function (l) {
          return lights.indexOf(l) < 0;
        }),
      });
    })
    .filter(function (s) {
      return s.lights.length;
    });
}

function hsaSave(areaId, steps) {
  /* shown at once; put back if Home Assistant refuses */
  var trigger = hsaTrigger(areaId),
    before = HSA.rules;
  HSA.rules = Object.assign({}, HSA.rules);
  HSA.rules[trigger] = steps;
  refresh();
  return syncActions.set(trigger, steps).then(
    function (rules) {
      HSA.rules = rules;
      refresh();
      return true;
    },
    function () {
      HSA.rules = before;
      refresh();
      toast(_T("sa_not_saved"));
      return false;
    }
  );
}

function hsaPicked() {
  return Object.keys(HSA.picked).filter(function (id) {
    return HSA.picked[id];
  });
}

/* One light of the list: a tap chooses it (its icon turns into a tick); its switch says right away whether it is on or off during a sync. */
function hsaLightRow(areaId, light) {
  var row = mk("div", "sa-row", "<span class='sa-ic'><span class='sa-lamp'>" + svg("lamp") + "</span><span class='sa-tick'>" + svg("check") + "</span></span><span class='sa-tx'><b></b><i></i></span><span class='sa-sw'><i></i></span>"),
    name = row.querySelector(".sa-tx b"),
    says = row.querySelector(".sa-tx i"),
    sw = row.querySelector(".sa-sw");
  row.setAttribute("role", "checkbox");
  row.tabIndex = 0;
  sw.setAttribute("role", "switch");
  sw.setAttribute("aria-label", hpName(light));
  sw.tabIndex = 0;
  function onNow() {
    var step = hsaStepOfLight(hsaStepsOf(areaId), light);
    return step ? step.kind !== "off" : V_(light) === "on";
  }
  function press(el, fn) {
    el.addEventListener("click", fn);
    el.addEventListener("keydown", function (e) {
      if (e.target === el && (e.key === "Enter" || e.key === " ")) fn(e);
    });
  }
  press(row, function (e) {
    e.preventDefault();
    HSA.picked[light] = !HSA.picked[light];
    refresh();
  });
  press(sw, function (e) {
    e.stopPropagation();
    e.preventDefault();
    hsaSave(areaId, hsaMerge(hsaStepsOf(areaId), [{ kind: onNow() ? "off" : "on", lights: [light] }]));
  });
  function paint() {
    var step = hsaStepOfLight(hsaStepsOf(areaId), light),
      picked = !!HSA.picked[light],
      on = onNow();
    name.textContent = hpName(light);
    says.textContent = hsaSays(step);
    row.classList.toggle("picked", picked);
    row.setAttribute("aria-checked", picked ? "true" : "false");
    row.classList.toggle("on", on);
    row.classList.toggle("set", !!step);
    sw.setAttribute("aria-checked", on ? "true" : "false");
  }
  reg(paint);
  paint();
  return row;
}

/* The actions for the chosen lights: a bar that slides up while any light is chosen. A scene or live scene is picked from a menu that opens from the bar. */
function hsaBar(areaId) {
  var wrap = mk("div", "sa-barwrap"),
    bar = mk("div", "sa-bar");
  [
    ["off", "power", "sa_do_off"],
    ["on", "lamp", "sa_do_on"],
    ["color", "palette", "sa_do_colour"],
    ["scene", "scene", "sa_do_scene"],
    ["live", "play", "sa_do_live"],
    ["leave", "minus", "sa_do_leave"],
  ].forEach(function (k) {
    var b = mk("button", "sa-act", "<span>" + svg(k[1]) + "</span><i></i>");
    b.type = "button";
    b.querySelector("i").textContent = _T(k[2]);
    b.addEventListener("click", function () {
      hsaDo(areaId, k[0], bar);
    });
    bar.appendChild(b);
  });
  wrap.appendChild(bar);
  var show = function () {
    var any = hsaPicked().length > 0;
    wrap.classList.toggle("open", any);
    wrap.inert = !any;
  };
  reg(show);
  show();
  return wrap;
}

/* The page of an area: its other lights. */
function hsaPage(b, id) {
  hmBox(b);
  if (HSA.area !== id) {
    HSA.area = id;
    HSA.picked = {};
    HSA.others = false;
  }
  hmLoad(b, ["entertainment_areas"], function (box) {
    var area = hmEntArea(id);
    if (!area || !hsaTrigger(id)) {
      box.appendChild(hmCallout(_T("sa_needs_sensor")));
      return;
    }
    var all = hsaCandidates(area),
      rooms = hsaRooms(area),
      head = mk("div", "sa-head", "<span></span><button type='button'></button>"),
      pickAll = head.querySelector("button"),
      list = mk("div", "sa-list"),
      more = mk("button", "sa-more"),
      rows = {};
    box.appendChild(hmCallout(_T("sa_about")));
    box.appendChild(head);
    box.appendChild(list);
    more.type = "button";
    more.textContent = _T("sa_other_rooms");
    more.addEventListener("click", function () {
      HSA.others = true;
      refresh();
    });
    box.appendChild(more);
    box.appendChild(hsaBar(id));
    function shown() {
      var steps = hsaStepsOf(id);
      return all.filter(function (l) {
        return HSA.others || !Object.keys(rooms).length || rooms[hsaRoomOf(l)] || hsaStepOfLight(steps, l);
      });
    }
    pickAll.addEventListener("click", function () {
      var lights = shown(),
        on = hsaPicked().length < lights.length;
      lights.forEach(function (l) {
        HSA.picked[l] = on;
      });
      refresh();
    });
    function draw() {
      var lights = shown(),
        n = hsaPicked().length,
        added = 0;
      head.querySelector("span").textContent = n ? _T("sa_chosen") + " " + n : _T("hm_lights_label");
      pickAll.textContent = _T(n && n >= lights.length ? "sa_choose_none" : "sa_choose_all");
      more.style.display = !HSA.others && lights.length < all.length ? "" : "none";
      var first = !Object.keys(rows).length;
      lights.forEach(function (l, i) {
        if (rows[l]) return;
        rows[l] = hsaLightRow(id, l);
        /* lights that join the list slide in, one after the other */
        if (!first) {
          rows[l].classList.add("enter");
          rows[l].style.animationDelay = added++ * 40 + "ms";
        }
        var after = lights.slice(i + 1).filter(function (x) {
          return rows[x] && rows[x].parentNode;
        })[0];
        list.insertBefore(rows[l], after ? rows[after] : null);
      });
    }
    reg(draw);
    draw();
    syncActions.get().then(function (rules) {
      HSA.rules = rules;
      refresh();
    });
    serviceResponse("home_control", "get_library", {}).then(function (r) {
      HSA.live = {};
      ((r && r.scenes) || []).forEach(function (s) {
        HSA.live[s.id] = s.name || s.id;
      });
      refresh();
    });
  });
}

/* Gives the chosen lights one thing to do. */
function hsaDo(areaId, kind, anchor) {
  var lights = hsaPicked();
  if (!lights.length) return;
  if (kind === "scene") return hsaSceneMenu(areaId, anchor);
  if (kind === "live") return hsaLiveMenu(areaId, anchor);
  if (kind === "color") return hsaColour(areaId, lights);
  HSA.picked = {};
  hsaSave(areaId, kind === "leave" ? hsaWithout(hsaStepsOf(areaId), lights) : hsaMerge(hsaStepsOf(areaId), [{ kind: kind, lights: lights }]));
}

/* The chosen lights set in the light popup; what each shows when the checkmark is pressed is what it will do. */
function hsaColour(areaId, lights) {
  var was = lights.map(function (e) {
    var a = A(e);
    return { id: e, on: V_(e) === "on", brightness: a.brightness, hs: a.hs_color, k: a.color_mode === "color_temp" ? a.color_temp_kelvin : null };
  });
  /* the popup sets the real lights while it is open, so they are put back to how they were once this is kept */
  function restore() {
    was.forEach(function (s) {
      if (!s.on) return call("light", "turn_off", { entity_id: s.id });
      var d = { entity_id: s.id };
      if (s.brightness) d.brightness = s.brightness;
      if (s.k) d.color_temp_kelvin = s.k;
      else if (s.hs) d.hs_color = s.hs;
      call("light", "turn_on", d);
    });
  }
  editLights({
    name: _T("sa_colour"),
    icon: "lamp",
    lights: lights,
    onSave: function (acts) {
      HSA.picked = {};
      return hsaSave(areaId, hsaMerge(hsaStepsOf(areaId), hsaSteps(acts))).then(function (ok) {
        if (ok) restore();
        return ok;
      });
    },
    after: function () {
      showPopup("app-syncact:" + areaId);
    },
  });
}

/* A scene for the chosen lights. A scene sets all of its own lights, so those of them that are listed take it too, and are put back with the rest. */
function hsaSceneMenu(areaId, anchor) {
  var scenes = Object.keys(H().states).filter(function (e) {
    return e.indexOf("scene.") === 0;
  });
  if (!scenes.length) return toast(_T("nothing_found"));
  scenes.sort(function (x, y) {
    return hpName(x).localeCompare(hpName(y));
  });
  openMenu(
    anchor,
    scenes,
    null,
    function (e) {
      var area = hmEntArea(areaId),
        free = area ? hsaCandidates(area) : [],
        own = Array.isArray(A(e).entity_id) ? A(e).entity_id : typeof hpSceneLights === "function" ? hpSceneLights(e) : [],
        lights = hsaPicked();
      own.forEach(function (l) {
        if (free.indexOf(l) >= 0 && lights.indexOf(l) < 0) lights.push(l);
      });
      if (!lights.length) return;
      HSA.picked = {};
      hsaSave(areaId, hsaMerge(hsaStepsOf(areaId), [{ kind: "scene", scene: e, lights: lights }]));
    },
    hpName
  );
}

/* A live scene played on the chosen lights. */
function hsaLiveMenu(areaId, anchor) {
  var ids = Object.keys(HSA.live || {});
  if (!ids.length) return toast(_T("sa_no_live"));
  openMenu(
    anchor,
    ids,
    null,
    function (sid) {
      var lights = hsaPicked();
      if (!lights.length) return;
      HSA.picked = {};
      hsaSave(areaId, hsaMerge(hsaStepsOf(areaId), [{ kind: "live", scene_id: sid, lights: lights }]));
    },
    function (sid) {
      return HSA.live[sid];
    }
  );
}

HP_PAGES["app-syncact"] = ["sa_title", "target", hsaPage];
