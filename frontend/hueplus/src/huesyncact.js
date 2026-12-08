/* ---- What the other lights do while a sync plays on an entertainment area (decision D-53) ----
 A page of the area's settings: steps of four kinds (lights off, a colour set in the light popup, a scene, a live scene) that Home Control runs when the area starts being
 streamed to, by any app or box, and undoes when it stops. The area's binary sensor (its unique id is the area's id) is what says it plays. */

var HSA = { rules: null, draft: null };

function hsaTrigger(areaId) {
  var all = H().entities || {};
  return (
    Object.keys(all).filter(function (id) {
      return id.indexOf("binary_sensor.") === 0 && all[id] && (all[id].platform === "hue_plus" || all[id].platform === "hue") && all[id].unique_id === areaId;
    })[0] || null
  );
}

/* The lights a step can act on: every light that is not one the area plays on, and not a group that has one of those in it. */
function hsaCandidates(area) {
  var inArea = {};
  hpAreaLights(area).forEach(function (l) {
    inArea[l.light] = 1;
  });
  var states = H().states;
  function plays(id, seen) {
    var a = A(id);
    if (a.hue_light_id && inArea[a.hue_light_id]) return true;
    seen[id] = 1;
    return (Array.isArray(a.entity_id) ? a.entity_id : []).some(function (m) {
      return !seen[m] && states[m] && plays(m, seen);
    });
  }
  return Object.keys(states)
    .filter(function (id) {
      return id.indexOf("light.") === 0 && (H().entities || {})[id] !== undefined && !plays(id, {});
    })
    .sort(function (x, y) {
      return hpName(x).localeCompare(hpName(y));
    });
}

function hsaNames(lights) {
  return lights.map(hpName).join(", ");
}

function hsaTitle(step) {
  if (step.kind === "off") return _T("sa_off");
  if (step.kind === "color") return _T("sa_colour");
  if (step.kind === "scene") return hpName(step.scene);
  return _T("sa_live") + (HSA.live && HSA.live[step.scene_id] ? " · " + HSA.live[step.scene_id] : "");
}

/* What the light popup says each light shows, as steps: the lights that are off together, and those with the same colour together. */
function hsaSteps(acts) {
  var off = [],
    colours = {},
    order = [];
  acts.forEach(function (a) {
    if (!a.on) return off.push(a.id);
    var s = { kind: "color" };
    if (typeof a.bri === "number") s.brightness = Math.max(1, Math.round(a.bri * 2.55));
    if (a.fx) s.effect = a.fx;
    else if (a.col && a.col.k) s.k = a.col.k;
    else if (a.col) s.hs = [a.col.h, a.col.s];
    if (s.brightness === undefined && !s.effect && !s.k && !s.hs) s.brightness = 255;
    var key = JSON.stringify(s);
    if (!colours[key]) {
      colours[key] = Object.assign(s, { lights: [] });
      order.push(key);
    }
    colours[key].lights.push(a.id);
  });
  return (off.length ? [{ kind: "off", lights: off }] : []).concat(
    order.map(function (k) {
      return colours[k];
    })
  );
}

/* The steps with `added` in place: a light is in one step only, so the new step takes its lights from the others (a scene or live scene step keeps its own list). */
function hsaMerge(steps, added) {
  var taken = {};
  added.forEach(function (s) {
    s.lights.forEach(function (l) {
      taken[l] = 1;
    });
  });
  return steps
    .map(function (s) {
      return Object.assign({}, s, {
        lights: s.lights.filter(function (l) {
          return !taken[l];
        }),
      });
    })
    .filter(function (s) {
      return s.lights.length;
    })
    .concat(added);
}

function hsaSave(areaId, steps) {
  var trigger = hsaTrigger(areaId);
  return syncActions.set(trigger, steps).then(
    function (rules) {
      HSA.rules = rules;
      refresh();
      return true;
    },
    function () {
      toast(_T("sa_not_saved"));
      return false;
    }
  );
}

function hsaStepsOf(areaId) {
  return (HSA.rules && HSA.rules[hsaTrigger(areaId)]) || [];
}

/* The page of an area's steps. */
function hsaPage(b, id) {
  hmBox(b);
  hmLoad(b, ["entertainment_areas"], function (box) {
    if (!hmEntArea(id) || !hsaTrigger(id)) {
      box.appendChild(hmCallout(_T("sa_needs_sensor")));
      return;
    }
    var list = mk("div"),
      drawn = null;
    box.appendChild(hmCallout(_T("sa_about")));
    box.appendChild(list);
    function draw() {
      var steps = hsaStepsOf(id),
        sig = JSON.stringify(steps) + JSON.stringify(HSA.live || {});
      if (sig === drawn) return;
      drawn = sig;
      list.innerHTML = "";
      if (!steps.length) return;
      list.appendChild(
        hmGroup(
          steps.map(function (step, i) {
            return hmRow({
              icon: step.kind === "off" ? "power" : step.kind === "color" ? "lamp" : "palette",
              title: hsaTitle(step),
              sub: hsaNames(step.lights),
              val: _T("app_remove"),
              tap: function () {
                confirmDlg(_T("sa_remove_step"), function () {
                  hsaSave(
                    id,
                    hsaStepsOf(id).filter(function (_, j) {
                      return j !== i;
                    })
                  );
                });
              },
            });
          })
        )
      );
    }
    box.appendChild(
      hmGroup(
        [
          ["off", "power", "sa_add_off"],
          ["color", "lamp", "sa_add_colour"],
          ["scene", "palette", "sa_add_scene"],
          ["live", "palette", "sa_add_live"],
        ].map(function (k) {
          return hmRow({
            icon: k[1],
            title: _T(k[2]),
            tap: function () {
              HSA.draft = { area: id, kind: k[0], lights: [], scene: null, scene_id: null };
              showPopup(k[0] === "scene" ? "app-syncscene:" + id : k[0] === "live" ? "app-synclive:" + id : "app-synclights:" + id, true);
            },
          });
        })
      )
    );
    reg(draw);
    syncActions.get().then(function (rules) {
      HSA.rules = rules;
      draw();
    });
    serviceResponse("home_control", "get_library", {}).then(function (r) {
      HSA.live = {};
      ((r && r.scenes) || []).forEach(function (s) {
        HSA.live[s.id] = s.name || s.id;
      });
      draw();
    });
  });
}

function hsaPick(b, rows) {
  hmBox(b);
  if (!rows.length) b.appendChild(hmCallout(_T("nothing_found")));
  else b.appendChild(hmGroup(rows));
}

function hsaScenePage(b, id) {
  var scenes = Object.keys(H().states).filter(function (e) {
    return e.indexOf("scene.") === 0;
  });
  scenes.sort(function (x, y) {
    return hpName(x).localeCompare(hpName(y));
  });
  hsaPick(
    b,
    scenes.map(function (e) {
      return hmRow({
        icon: "palette",
        title: hpName(e),
        tap: function () {
          HSA.draft.scene = e;
          /* what the scene says it changes, so that it can be put back; the next page lets that be corrected */
          var own = Array.isArray(A(e).entity_id) ? A(e).entity_id : typeof hpSceneLights === "function" ? hpSceneLights(e) : [];
          HSA.draft.lights = own.filter(function (l) {
            return String(l).indexOf("light.") === 0;
          });
          showPopup("app-synclights:" + id, true);
        },
      });
    })
  );
}

function hsaLivePage(b, id) {
  hsaPick(
    b,
    Object.keys(HSA.live || {}).map(function (sid) {
      return hmRow({
        icon: "palette",
        title: HSA.live[sid],
        tap: function () {
          HSA.draft.scene_id = sid;
          showPopup("app-synclights:" + id, true);
        },
      });
    })
  );
}

/* The lights of the step being made, ticked in a list, then kept (a colour first opens the light popup on them). */
function hsaLightsPage(b, id) {
  hmBox(b);
  hmLoad(b, ["entertainment_areas"], function (box) {
    var draft = HSA.draft,
      area = hmEntArea(id);
    if (!draft || draft.area !== id || !area) return box.appendChild(hmCallout(_T("nothing_found")));
    if (draft.kind === "scene") box.appendChild(hmCallout(_T("sa_scene_lights")));
    box.appendChild(
      hmGroup(
        hsaCandidates(area).map(function (e) {
          return hmRow({
            icon: "lamp",
            title: hpName(e),
            check: function () {
              return draft.lights.indexOf(e) >= 0;
            },
            tap: function () {
              var at = draft.lights.indexOf(e);
              if (at < 0) draft.lights.push(e);
              else draft.lights.splice(at, 1);
              refresh();
            },
          });
        })
      )
    );
    box.appendChild(
      hmActions([
        hmButton(_T("sa_done"), "primary", function () {
          if (!draft.lights.length) return toast(_T("add_at_least_one_light"));
          hsaFinish(draft);
        }),
      ])
    );
  });
}

function hsaFinish(draft) {
  var id = draft.area,
    back = function () {
      showPopup("app-syncact:" + id);
    };
  if (draft.kind === "color") {
    var lights = draft.lights.slice(),
      was = lights.map(function (e) {
        var a = A(e);
        return { id: e, on: V_(e) === "on", brightness: a.brightness, hs: a.hs_color, k: a.color_mode === "color_temp" ? a.color_temp_kelvin : null };
      }),
      /* the popup sets the real lights while it is open, so they are put back to how they were once the step is kept */
      restore = function () {
        was.forEach(function (s) {
          if (!s.on) return call("light", "turn_off", { entity_id: s.id });
          var d = { entity_id: s.id };
          if (s.brightness) d.brightness = s.brightness;
          if (s.k) d.color_temp_kelvin = s.k;
          else if (s.hs) d.hs_color = s.hs;
          call("light", "turn_on", d);
        });
      };
    editLights({
      name: _T("sa_colour"),
      icon: "lamp",
      lights: lights,
      onSave: function (acts) {
        return hsaSave(id, hsaMerge(hsaStepsOf(id), hsaSteps(acts))).then(function (ok) {
          if (ok) restore();
          return ok;
        });
      },
      after: back,
    });
    return;
  }
  var step = { kind: draft.kind, lights: draft.lights.slice() };
  if (draft.kind === "scene") step.scene = draft.scene;
  if (draft.kind === "live") step.scene_id = draft.scene_id;
  hsaSave(id, hsaMerge(hsaStepsOf(id), [step])).then(function (ok) {
    if (ok) back();
  });
}

HP_PAGES["app-syncact"] = ["sa_title", "target", hsaPage];
HP_PAGES["app-syncscene"] = ["sa_add_scene", "palette", hsaScenePage];
HP_PAGES["app-synclive"] = ["sa_add_live", "palette", hsaLivePage];
HP_PAGES["app-synclights"] = ["sa_lights", "lamp", hsaLightsPage];
