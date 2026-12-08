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

/* One light of the list: ticking it chooses it for the actions; its switch says right away whether it is on or off during a sync. */
function hsaLightRow(areaId, light) {
  var row = hmRow({
    title: hpName(light),
    sub: function () {
      return hsaSays(hsaStepOfLight(hsaStepsOf(areaId), light));
    },
    tap: function () {
      HSA.picked[light] = !HSA.picked[light];
      refresh();
    },
  });
  var pick = mk("span", "sa-pick", svg("check")),
    sw = mk("span", "hm-sw sa-sw", "<i></i>");
  row.insertBefore(pick, row.firstChild);
  row.appendChild(sw);
  row.setAttribute("role", "checkbox");
  sw.setAttribute("role", "switch");
  sw.setAttribute("aria-label", hpName(light));
  sw.tabIndex = 0;
  function onNow() {
    var step = hsaStepOfLight(hsaStepsOf(areaId), light);
    return step ? step.kind !== "off" : V_(light) === "on";
  }
  function flip(e) {
    e.stopPropagation();
    e.preventDefault();
    hsaSave(areaId, hsaMerge(hsaStepsOf(areaId), [{ kind: onNow() ? "off" : "on", lights: [light] }]));
  }
  sw.addEventListener("click", flip);
  sw.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") flip(e);
  });
  function paint() {
    var step = hsaStepOfLight(hsaStepsOf(areaId), light),
      picked = !!HSA.picked[light],
      on = onNow();
    row.classList.toggle("sa-sel", picked);
    row.setAttribute("aria-checked", picked ? "true" : "false");
    row.classList.toggle("on", on);
    /* a light that is left as it is shows what it is now, faded */
    row.classList.toggle("sa-left", !step);
    sw.setAttribute("aria-checked", on ? "true" : "false");
  }
  reg(paint);
  paint();
  return row;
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
      body = mk("div"),
      drawn = null;
    box.appendChild(hmCallout(_T("sa_about")));
    box.appendChild(body);
    function shown() {
      var steps = hsaStepsOf(id);
      return all.filter(function (l) {
        return HSA.others || !Object.keys(rooms).length || rooms[hsaRoomOf(l)] || hsaStepOfLight(steps, l);
      });
    }
    function draw() {
      var lights = shown(),
        sig = lights.join();
      if (sig === drawn) return;
      drawn = sig;
      body.innerHTML = "";
      if (!lights.length) body.appendChild(hmCallout(_T("nothing_found")));
      var every = hmRow({
        title: _T("sa_choose_all"),
        tap: function () {
          var on = hsaPicked().length < lights.length;
          lights.forEach(function (l) {
            HSA.picked[l] = on;
          });
          refresh();
        },
        val: function () {
          var n = hsaPicked().length;
          return n ? String(n) : "";
        },
      });
      body.appendChild(hmGroup([every]));
      var acts = hmGroup(
        [
          ["leave", "minus", "sa_do_leave"],
          ["off", "power", "sa_do_off"],
          ["on", "lamp", "sa_do_on"],
          ["color", "palette", "sa_do_colour"],
          ["scene", "palette", "sa_do_scene"],
          ["live", "palette", "sa_do_live"],
        ].map(function (k) {
          return hmRow({
            icon: k[1],
            title: _T(k[2]),
            tap: function () {
              hsaDo(id, k[0]);
            },
          });
        })
      );
      acts.classList.add("sa-acts");
      body.appendChild(acts);
      var show = function () {
        acts.style.display = hsaPicked().length ? "" : "none";
      };
      reg(show);
      show();
      if (lights.length)
        body.appendChild(
          hmGroup(
            lights.map(function (l) {
              return hsaLightRow(id, l);
            })
          )
        );
      if (!HSA.others && lights.length < all.length)
        body.appendChild(
          hmGroup([
            hmRow({
              title: _T("sa_other_rooms"),
              tap: function () {
                HSA.others = true;
                refresh();
              },
            }),
          ])
        );
    }
    draw();
    reg(draw);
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
function hsaDo(areaId, kind) {
  var lights = hsaPicked();
  if (!lights.length) return toast(_T("add_at_least_one_light"));
  if (kind === "scene" || kind === "live") return showPopup((kind === "scene" ? "app-syncscene:" : "app-synclive:") + areaId, true);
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

function hsaPickList(b, rows) {
  hmBox(b);
  if (!rows.length) b.appendChild(hmCallout(_T("nothing_found")));
  else b.appendChild(hmGroup(rows));
}

/* A scene for the chosen lights. A scene sets all of its own lights, so those of them that are listed take it too, and are put back with the rest. */
function hsaScenePage(b, id) {
  var scenes = Object.keys(H().states).filter(function (e) {
    return e.indexOf("scene.") === 0;
  });
  scenes.sort(function (x, y) {
    return hpName(x).localeCompare(hpName(y));
  });
  hsaPickList(
    b,
    scenes.map(function (e) {
      return hmRow({
        icon: "palette",
        title: hpName(e),
        tap: function () {
          var area = hmEntArea(id),
            free = area ? hsaCandidates(area) : [],
            own = Array.isArray(A(e).entity_id) ? A(e).entity_id : typeof hpSceneLights === "function" ? hpSceneLights(e) : [],
            lights = hsaPicked();
          own.forEach(function (l) {
            if (free.indexOf(l) >= 0 && lights.indexOf(l) < 0) lights.push(l);
          });
          if (!lights.length) return;
          HSA.picked = {};
          hsaSave(id, hsaMerge(hsaStepsOf(id), [{ kind: "scene", scene: e, lights: lights }]));
          popBack();
        },
      });
    })
  );
}

/* A live scene played on the chosen lights. */
function hsaLivePage(b, id) {
  hsaPickList(
    b,
    Object.keys(HSA.live || {}).map(function (sid) {
      return hmRow({
        icon: "palette",
        title: HSA.live[sid],
        tap: function () {
          var lights = hsaPicked();
          if (!lights.length) return;
          HSA.picked = {};
          hsaSave(id, hsaMerge(hsaStepsOf(id), [{ kind: "live", scene_id: sid, lights: lights }]));
          popBack();
        },
      });
    })
  );
}

HP_PAGES["app-syncact"] = ["sa_title", "target", hsaPage];
HP_PAGES["app-syncscene"] = ["sa_do_scene", "palette", hsaScenePage];
HP_PAGES["app-synclive"] = ["sa_do_live", "palette", hsaLivePage];
