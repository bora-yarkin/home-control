/* Hue scenes (the scene entities of the Hue integration and of Hue Plus): playing one live at a speed, freezing it, its popup, reading its colours from the bridge to
 import it as a live scene, and the room's scenes in the light panel. A scene kind and a scene import source registered with the dashboard (see epilogue.js). */

var HUESCENES = {
 /* Philips Hue: a scene entity says nothing about being on, but the room has a "Scene" select entity (same device) whose state is the name of the scene that is on. */
 /* Hue Plus runs the Hue integration's scenes itself (platform hue_plus), with the same attributes, and its own activate_scene service. */
 isHue:function(h,id){var e=h.entities[id];return id.indexOf("scene.")===0&&!!e&&(e.platform==="hue"||e.platform==="hue_plus")},
 /* The light that stands for the whole room of a Hue scene: the Hue group light on the same device. Its "dynamics" attribute says whether a live scene is playing. */
 group:function(h,id){
  var e=h.entities[id];
  if(!e||!e.device_id)return null;
  return Object.keys(h.states).filter(function(k){var x=h.entities[k];return k.indexOf("light.")===0&&x&&x.device_id===e.device_id&&h.states[k].attributes.is_hue_group})[0]||null;
 },
 /* The service call that starts a scene live, at a speed (0 to 100) and brightness (1 to 255). It is the only way to change a scene's speed; dynamic:false does not stop a live scene. */
 start:function(h,id,speed,brightness){
  return[h.entities[id].platform==="hue_plus"?"hue_plus":"hue","activate_scene",{entity_id:id,dynamic:true,speed:Math.max(0,Math.min(100,Math.round(speed))),brightness:Math.max(1,Math.min(255,Math.round(brightness)))}];
 },
 /* The Hue app sets a scene's speed in 12 steps. The service takes 0 to 100, so step 1 is 0 and step 12 is 100. */
 speedSteps:12,
 stepToSpeed:function(step){return Math.round((step-1)/(this.speedSteps-1)*100)},
 speedToStep:function(speed){return Math.max(1,Math.min(this.speedSteps,Math.round(speed/100*(this.speedSteps-1))+1))},
 /* The lights of a room's group light: the members it lists, or else the lights its "lights" attribute names (Hue Plus's group lists their names, not entities). */
 roomLights:function(h,grp){
  var a=h.states[grp]&&h.states[grp].attributes;
  if(!a)return[];
  if((a.entity_id||[]).length)return a.entity_id;
  var names=(a.lights||[]).map(function(n){return String(n).trim().toLowerCase()});
  return Object.keys(h.states).filter(function(k){
   var e=h.entities[k],x=h.states[k].attributes;
   return k.indexOf("light.")===0&&e&&(e.platform==="hue"||e.platform==="hue_plus")&&!x.is_hue_group&&names.indexOf(String(x.friendly_name).trim().toLowerCase())>=0;
  });
 },
 /* Each Hue light reports "dynamic_palette" in its dynamics attribute while a live scene plays on it (an off light keeps the word). */
 playing:function(h,grp){
  return !!grp&&HUESCENES.roomLights(h,grp).some(function(m){var s=h.states[m];return s&&s.state==="on"&&s.attributes.dynamics==="dynamic_palette"});
 },
 /* Freezing a live scene: every light that is on is told the colour and brightness it shows right now, as a plain command. Hue then stops animating it. Returns service calls as [domain, service, data]. */
 freeze:function(h,grp){
  var out=[];
  (h.states[grp].attributes.entity_id||[]).forEach(function(m){
   var s=h.states[m];
   if(!s||s.state!=="on")return;
   var a=s.attributes,d={entity_id:m,transition:0};
   if(a.brightness)d.brightness=a.brightness;
   if(a.color_mode==="color_temp"&&a.color_temp_kelvin)d.color_temp_kelvin=a.color_temp_kelvin;
   else if(a.xy_color)d.xy_color=a.xy_color;
   else if(a.hs_color)d.hs_color=a.hs_color;
   out.push(["light","turn_on",d]);
  });
  return out;
 },
 active:function(h,id){
  var nm=h.states[id]&&h.states[id].attributes.name,e=h.entities[id];
  if(!nm||!e||(e.platform!=="hue"&&e.platform!=="hue_plus")||!e.device_id)return false;
  return Object.keys(h.states).some(function(k){
   var se=h.entities[k];
   return k.indexOf("select.")===0&&se&&se.platform===e.platform&&se.device_id===e.device_id&&(h.states[k].attributes.options||[]).indexOf(nm)>=0&&h.states[k].state===nm;
  });
 }
};

/* The Hue live scenes of the home: the ones that can be imported, by room. */
function hueLiveScenes() {
  var h = H();
  return Object.keys(h.states)
    .filter(function (id) {
      return HUESCENES.isHue(h, id) && A(id).is_dynamic !== false;
    })
    .sort(function (x, y) {
      return (
        String(A(x).group_name || "").localeCompare(String(A(y).group_name || "")) ||
        String(A(x).name || x).localeCompare(String(A(y).name || y))
      );
    });
}

/* The Hue static scenes of the home (the bridge says a scene does not play by itself): the ones that can be imported as classic scenes, by room. */
function hueStaticScenes() {
  var h = H();
  return Object.keys(h.states)
    .filter(function (id) {
      return HUESCENES.isHue(h, id) && A(id).is_dynamic === false;
    })
    .sort(function (x, y) {
      return (
        String(A(x).group_name || "").localeCompare(String(A(y).group_name || "")) ||
        String(A(x).name || x).localeCompare(String(A(y).name || y))
      );
    });
}

/* Reading a Hue scene from the bridge, to import it, is a service of Hue Plus. */
function hueImportable() {
  var s = H().services;
  return !!(s && s.hue_plus && s.hue_plus.import_hue_scene);
}

/* The colours of a Hue scene, read once from the bridge, as CSS colours for the light panel's scene tiles. */
var LP_SCENEPAL = {};

function hueScenePalette(id, done) {
  if (LP_SCENEPAL[id]) return done(LP_SCENEPAL[id]);
  if (!hueImportable()) return;
  serviceResponse("hue_plus", "import_hue_scene", { entity_id: id })
    .then(function (r) {
      if (!r || !r.palette || !r.palette.length) return;
      LP_SCENEPAL[id] = r.palette.map(function (c) {
        return cssRgb(c.k ? kelvinRgb(c.k) : liveXyRgb(c.xy[0], c.xy[1]));
      });
      done(LP_SCENEPAL[id]);
    })
    .catch(function () {});
}

/* Speed and brightness a Hue scene is started with, kept on this device. */
/* The speed and the brightness a scene starts with: the ones set here for it (kept on this device, only what was set), else the scene's own as the bridge has them (what the Hue app set). */
function hueSceneSet(id) {
  var s = deviceGet("db_hsd_" + id, {});
  return {
    speed: typeof s.speed === "number" ? s.speed : Math.round((A(id).speed || 0.5) * 100),
    bri: typeof s.bri === "number" ? s.bri : HSLEVELS[id] ? Math.round(HSLEVELS[id].avg) : Math.round((A(id).brightness || 255) / 2.55),
  };
}

/* Keeps what was changed (`part`: { bri } or { speed }) and nothing else, so a value that was never set here keeps following the scene's own. */
function hueSceneSave(id, part) {
  var s = deviceGet("db_hsd_" + id, {});
  deviceSet("db_hsd_" + id, Object.assign({}, s, part));
}

/* The room's Hue group light of the scene that was frozen last, so the Freeze button can show it. */
var HFROZEN = {};

/* The level of a light that the scene has at `own` percent when the scene's overall brightness, which is `avg` as the scene has it, is set to `v`: below it every light is scaled down in proportion,
   above it every light moves toward 100% in proportion to the way it has left, so the overall brightness is `v` and 100% is every light at 100% (the Hue app: 36% to 54% takes a light at 84% to 89%, 36% to 20% takes it to 47%). */
function hueSceneLevel(own, avg, v) {
  var pct = v <= avg ? (own * v) / avg : own + ((100 - own) * (v - avg)) / Math.max(1, 100 - avg);
  return Math.max(1, Math.min(100, Math.round(pct)));
}

/* What the bridge has each light of a Hue scene at ({ entity: 0..255 }) and the average of the lit ones in percent, read once: the scene's own levels, which the Hue app's brightness slider scales. */
var HSLEVELS = {};

function hueSceneLevels(id, then) {
  if (HSLEVELS[id]) return then(HSLEVELS[id]);
  if (!hueImportable()) return;
  serviceResponse("hue_plus", "import_hue_scene", { entity_id: id })
    .then(function (r) {
      var map = {},
        sum = 0,
        n = 0;
      ((r && r.states) || []).forEach(function (x) {
        if (x.on && x.brightness) {
          map[x.entity_id] = x.brightness;
          sum += x.brightness / 2.55;
          n++;
        }
      });
      if (!n) return;
      HSLEVELS[id] = { map: map, avg: sum / n };
      then(HSLEVELS[id]);
    })
    .catch(function () {});
}

/* Starts the scene live at its own speed. It keeps its own levels, as the Hue app starts it: the lights are not given one brightness. One set here is applied by scaling those levels. */
function hueSceneStart(id, keep) {
  var st = hueSceneSet(id),
    grp = HUESCENES.group(H(), id),
    set = deviceGet("db_hsd_" + id, {}),
    /* a scene that plays on while its speed is changed keeps the overall brightness it has */
    now = keep && grp && V_(grp) === "on" ? lpAvgPct(HUESCENES.roomLights(H(), grp)) : typeof set.bri === "number" ? set.bri : 0;
  if (grp) {
    delete HFROZEN[grp];
    liveStopOn([grp]);
  }
  var c = HUESCENES.start(H(), id, st.speed, 255);
  delete c[2].brightness;
  call(c[0], c[1], c[2]);
  if (now) hueSceneLevels(id, function (lv) {
    if (Math.abs(now - lv.avg) >= 1) setTimeout(function () { hueSceneDim(id, now, true); }, 1500);
  });
}

/* The average brightness in percent of the lights of a list that are on. */
function lpAvgPct(ids) {
  var on = ids.filter(function (e) {
    return V_(e) === "on";
  });
  return on.length
    ? on.reduce(function (t, e) {
        return t + (A(e).brightness || 0) / 2.55;
      }, 0) / on.length
    : 0;
}

/* Sets a Hue scene's overall brightness the way the Hue app does: every light of the scene is scaled by the same factor from the level the scene gives it (the bed light at 84% and the
   rest at 26% stay 84:26), up to the most a light can do. Setting one brightness on the room would put every light at the same level, and recalling the scene with a brightness does that too.
   `only`, when given, lists the lights to set: the scene's other lights are left as they are. The lights keep playing a live scene. A frozen scene is no longer the scene, so it gets a plain brightness. `now` sends at once, else only the latest value is sent while a slider moves. */
function hueSceneDim(id, v, now, only) {
  var grp = HUESCENES.group(H(), id);
  if (!grp || V_(grp) !== "on") return;
  if (HFROZEN[grp] === id) {
    var plain = { entity_id: grp, brightness_pct: v };
    return now ? call("light", "turn_on", plain) : callLive(grp, "light", "turn_on", plain);
  }
  hueSceneLevels(id, function (lv) {
    var by = {};
    Object.keys(lv.map).forEach(function (e) {
      if (V_(e) !== "on" || (only && only.indexOf(e) < 0)) return;
      var pct = hueSceneLevel(lv.map[e] / 2.55, lv.avg, v);
      (by[pct] = by[pct] || []).push(e);
    });
    hueSceneDimSend(
      id,
      Object.keys(by).map(function (pct) {
        return { entity_id: by[pct], brightness_pct: +pct };
      })
    );
  });
}

/* The commands of one position of the slider are sent together, one position at a time for the scene, and only the latest waits: a command for each level of a light kept apart from the next would
   send every position the finger passed, so the lights would go up and down through all of them before they settled. */
var HSDIMQ = {};

function hueSceneDimSend(id, plan) {
  var q = HSDIMQ[id] || (HSDIMQ[id] = { busy: false, next: null });
  q.next = plan;
  if (q.busy) return;
  q.busy = true;
  (function run() {
    var n = q.next;
    q.next = null;
    if (!n) {
      q.busy = false;
      return;
    }
    var ps = [];
    gate(
      n.reduce(function (all, d) {
        return all.concat(d.entity_id);
      }, []),
      function () {
        n.forEach(function (d) {
          ps.push(Promise.resolve(callRaw("light", "turn_on", d)).catch(function () {}));
        });
      }
    );
    Promise.race([
      Promise.all(ps),
      new Promise(function (res) {
        setTimeout(res, 2000);
      }),
    ]).then(run);
  })();
}

/* Freezes the scene where it is: the lights keep the colours they show now. */
function hueSceneFreeze(id) {
  var grp = HUESCENES.group(H(), id);
  if (!grp || V_(grp) !== "on") return;
  HUESCENES.freeze(H(), grp).forEach(function (c) {
    call(c[0], c[1], c[2]);
  });
  HFROZEN[grp] = id;
}

/* A static scene is switched on as a classic scene is: it sets its lights, with no speed. */
function hueSceneToggle(id) {
  var grp = HUESCENES.group(H(), id);
  if (HUESCENES.active(H(), id)) {
    if (grp) call("light", "turn_off", { entity_id: grp });
  } else if (A(id).is_dynamic === false) call("scene", "turn_on", { entity_id: id });
  else hueSceneStart(id);
}

/* The lights a scene has: the lights of its own room or zone, each with its room (lights of different rooms can have one name), a tick for the ones in the scene. */
function hueSceneLightsPage(b, key) {
  var sid = String(key).split("~")[0],
    uid = hueSceneUid(sid),
    box = mk("div"),
    chosen = {},
    all = [];
  b.appendChild(box);
  box.appendChild(mkHint(_T("loading")));
  hueplus.resources(["scenes", "rooms", "zones"]).then(
    function (r) {
      var s = ((r || {}).scenes || []).filter(function (x) {
          return x.id === uid;
        })[0],
        group = s && ((s.group_type === "zone" ? r.zones : r.rooms) || []).filter(function (g) {
          return g.id === s.group_id;
        })[0];
      box.innerHTML = "";
      if (!s || !group) {
        box.appendChild(mkHint(_T("nothing_found")));
        return;
      }
      var roomOf = {};
      (r.rooms || []).forEach(function (g) {
        (g.lights || []).forEach(function (l) {
          roomOf[l] = g.name;
        });
      });
      all = group.light_items || [];
      (s.lights || []).forEach(function (l) {
        chosen[l] = true;
      });
      box.appendChild(mkHint(_T("hn_scene_lights_hint")));
      box.appendChild(
        pill("light", _T("hn_all_lights"), {
          check: function () {
            return all.every(function (l) {
              return chosen[l.id];
            });
          },
          tap: function () {
            var every = all.every(function (l) {
              return chosen[l.id];
            });
            all.forEach(function (l) {
              chosen[l.id] = !every;
            });
            refresh();
          },
        })
      );
      all.forEach(function (l) {
        box.appendChild(
          pill("light", l.name, {
            sub: function () {
              return roomOf[l.id] || "";
            },
            check: function () {
              return !!chosen[l.id];
            },
            tap: function () {
              chosen[l.id] = !chosen[l.id];
              refresh();
            },
          })
        );
      });
      function save() {
        var wanted = all
          .filter(function (l) {
            return chosen[l.id];
          })
          .map(function (l) {
            return l.id;
          });
        if (!wanted.length) {
          toast(_T("hn_a_scene_needs_a_light"));
          return;
        }
        Promise.resolve(callRaw("hue_plus", "update_scene", { scene: uid, lights: wanted })).then(
          function () {
            toast(_T("hn_the_scene_has_these_lights"));
            /* a host that keeps the bridge's scenes (the Hue Plus panel) reads them again */
            if (window.HueHost && window.HueHost.onSceneChanged) window.HueHost.onSceneChanged();
            popBack();
          },
          function () {
            toast(_T("hn_couldn_t_save_the_scene"));
          }
        );
      }
      /* the panel has DONE in the bar of the page; Home Control has a row at the end */
      if (typeof HC !== "undefined" && HC.keepsBridgeData) HC.onDone = save;
      else box.appendChild(pill("check", _T("hn_save"), { tap: save }));
    },
    function () {
      box.innerHTML = "";
      box.appendChild(mkHint(_T("couldn_t_read_the_hue_bridge")));
    }
  );
}

/* The brightness and speed of a Hue scene and playing it live: what anyone can do with a Hue scene. A still scene has only what a classic scene has. */
function hueScenePlayPopup(b, id) {
  var P = HUESCENES,
    stat = A(id).is_dynamic === false;
  hueSceneLevels(id, function () {});
  function grp() {
    return P.group(H(), id);
  }
  function playing() {
    return P.active(H(), id) && P.playing(H(), grp());
  }
  function live() {
    var g = grp();
    return P.active(H(), id) && !!g && V_(g) === "on";
  }
  if (!stat) {
    b.appendChild(
      sliderRow({
        icon: "bright",
        name: _T("brightness"),
        min: 1,
        max: 100,
        step: 1,
        get: function () {
          var g = grp();
          return g && V_(g) === "on" ? Math.max(1, Math.round((A(g).brightness || 0) / 2.55)) : hueSceneSet(id).bri;
        },
        fmt: function (v) {
          return v + "%";
        },
        on: function () {
          return P.active(H(), id);
        },
        live: function (v) {
          if (live()) hueSceneDim(id, v, false);
        },
        commit: function (v) {
          hueSceneSave(id, { bri: v });
          if (live()) hueSceneDim(id, v, true);
        },
      })
    );
    b.appendChild(
      sliderRow({
        icon: "tune",
        name: _T("speed"),
        min: 1,
        max: P.speedSteps,
        step: 1,
        get: function () {
          return P.speedToStep(hueSceneSet(id).speed);
        },
        fmt: function (v) {
          return v + " / " + P.speedSteps;
        },
        on: function () {
          return P.active(H(), id);
        },
        commit: function (v) {
          var speed = P.stepToSpeed(v);
          hueSceneSave(id, { speed: speed });
          /* the speed is also the one the scene starts with on the bridge (and in the Hue app) */
          if (isAdmin() && hueplus.has(H(), "update_scene"))
            callRaw("hue_plus", "update_scene", { scene: hueSceneUid(id), speed: speed / 100 });
          if (playing()) hueSceneStart(id, true);
        },
      })
    );
    var g2 = mk("div", "gridl g2");
    g2.appendChild(
      pill("play", _T("play"), {
        on: playing,
        tap: function () {
          hueSceneStart(id);
        },
      })
    );
    g2.appendChild(
      pill("pause", _T("freeze"), {
        on: function () {
          var g = grp();
          return !!g && HFROZEN[g] === id && V_(g) === "on" && !P.playing(H(), g);
        },
        tap: function () {
          hueSceneFreeze(id);
        },
      })
    );
    b.appendChild(g2);
  }
}

/* What Home Control adds under a scene's popup: importing it as a scene of the dashboard, changing the lights of a still scene, hiding it from the room. */
function hueSceneExtras(b, id, room) {
  var P = HUESCENES,
    stat = A(id).is_dynamic === false;
  function grp() {
    return P.group(H(), id);
  }
  function playing() {
    return P.active(H(), id) && P.playing(H(), grp());
  }
  if (isAdmin() && hueImportable())
    b.appendChild(
      pill(stat ? "scene" : "palette", _T(stat ? "import_as_a_classic_scene" : "import_as_a_live_scene"), {
        sub: function () {
          return _T(stat ? "a_copy_you_can_edit_with_the_lights_as_it_sets_them" : "a_copy_you_can_edit_and_place_on_your_lights");
        },
        tap: function () {
          importLiveScene(stat ? "hue-classic" : "hue", id);
        },
      })
    );
  if (isEditing() && room)
    b.appendChild(
      pill("eye", sceneEntHidden(room, id) ? _T("show_this_scene") : _T("hide_this_scene"), {
        sub: function () {
          return sceneEntHidden(room, id) ? _T("hidden") : _T("visible");
        },
        tap: function () {
          sceneEntSetHidden(room, id, !sceneEntHidden(room, id));
          closeSheet();
        },
      })
    );
}

/* The popup of a Hue scene: its brightness and speed and playing it. An administrator also has Edit scene, the panel's scene settings page (name, auto-play, lights, Colors, Reset scene, Delete), and what Home Control adds. */
function hueScenePopup(b, id, room) {
  if (isAdmin() && hueplus.has(H(), "update_scene")) {
    hueScenePlayPopup(b, id);
    b.appendChild(
      pill("edit", _T("app_edit_scene"), {
        sub: function () {
          return _T("app_edit_scene_sub");
        },
        tap: function () {
          showPopup("app-scene:" + id + "~", true);
        },
      })
    );
    hueSceneExtras(b, id, room);
    return;
  }
  hueScenePlayPopup(b, id);
}

/* The page of the lights a scene has (the loaded file stands alone in the tests, which have no pages). */
if (typeof HP_PAGES !== "undefined") HP_PAGES["hue-scene-lights"] = ["hn_scene_lights", "light", hueSceneLightsPage];
