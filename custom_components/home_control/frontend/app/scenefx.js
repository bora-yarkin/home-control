/* A scene's effect (decision D-78). When a scene plays on a lights master or a page, the lights there that the scene leaves out and that list the effect
   play it: Hue's "Arctic aurora" in a room with a Govee strip starts the strip's Aurora. The effect is the one whose name the scene's name contains (whole
   words, the longest match), unless the administrator chose one, or none, for the scene in the master's three dots: `cfg.sfx` keeps that choice by the
   scene's key (the id of a scene made here, the entity id of another), an effect name or "" for none. An auto scene sets every light of the place, so
   for it the lights that list the effect are the ones it leaves out: they play the effect and the others get its colours. */

/* The words of a text, for matching: lower case, accents and the Turkish dotless i folded, everything that is not a letter or a digit a gap. */
function sfxWords(text) {
  return (
    String(text || "")
      .toLowerCase()
      .replace(/ı/g, "i")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]+/g) || []
  );
}

/* The effects a light lists, without the entries that mean no effect. */
function sfxListOf(id) {
  var list = A(id).effect_list;
  return Array.isArray(list)
    ? list.filter(function (n) {
        var w = String(n).toLowerCase();
        return typeof n === "string" && w !== "off" && w !== "none";
      })
    : [];
}

/* The light's own spelling of an effect name, or null when it does not list it. */
function sfxSpelling(id, name) {
  var want = String(name).toLowerCase();
  return (
    sfxListOf(id).filter(function (n) {
      return n.toLowerCase() === want;
    })[0] || null
  );
}

/* The effect a scene name asks for among the effects of these lights: the one whose name or label is a run of the scene's words, the longest such
   name winning (Arctic aurora: Aurora; Spring blossom on a light with Spring and Blossom: the longer). null when none is. */
function sfxMatch(sceneName, lights) {
  var words = " " + sfxWords(sceneName).join(" ") + " ",
    best = null,
    bestLen = 0;
  lights.forEach(function (id) {
    sfxListOf(id).forEach(function (n) {
      [n, lpFxLabel(n)].forEach(function (text) {
        var w = sfxWords(text).join(" ");
        if (w && w.length > bestLen && words.indexOf(" " + w + " ") >= 0) {
          best = n;
          bestLen = w.length;
        }
      });
    });
  });
  return best;
}

/* The effect a scene plays on these lights: the administrator's choice when there is one ("" is none), else the match of its name. */
function sfxFor(key, sceneName, lights) {
  var set = ((STORE.cfg || {}).sfx || {})[key];
  if (typeof set === "string") return set || null;
  return sfxMatch(sceneName, lights);
}

/* Of the lights of a place, the ones that play the effect: a light (a group too, such as Govee's ceiling light) that lists it, and a light inside the
   place's groups that lists it when its group does not. Returns { ids: [unit ids], covered: { individual id: 1 } }. */
function sfxTakers(effect, place) {
  var ids = [],
    covered = {};
  if (!effect) return { ids: ids, covered: covered };
  function take(id) {
    if (covered[id] || !sfxSpelling(id, effect)) return;
    ids.push(id);
    covered[id] = 1;
    lightIndividuals([id]).forEach(function (x) {
      covered[x] = 1;
    });
  }
  place.forEach(take);
  lightIndividuals(place).forEach(take);
  return { ids: ids, covered: covered };
}

/* Starts the effect on these lights, each told it in its own spelling. */
function sfxStart(effect, ids) {
  var by = {};
  ids.forEach(function (id) {
    var n = sfxSpelling(id, effect);
    if (n) (by[n] = by[n] || []).push(id);
  });
  Object.keys(by).forEach(function (n) {
    call("light", "turn_on", { entity_id: by[n], effect: n });
  });
}

/* After a scene that sets some lights has started: the lights of the place it leaves out play its effect. `sceneLights` are the lights the scene sets. */
function sfxFollow(key, sceneName, sceneLights, place) {
  var inScene = {};
  lightIndividuals(sceneLights || []).forEach(function (x) {
    inScene[x] = 1;
  });
  (sceneLights || []).forEach(function (x) {
    inScene[x] = 1;
  });
  var left = (place || []).filter(function (id) {
    return (
      dom(id) === "light" &&
      !inScene[id] &&
      !lightIndividuals([id]).some(function (x) {
        return inScene[x];
      })
    );
  });
  var effect = sfxFor(key, sceneName, left),
    takers = sfxTakers(effect, left);
  if (takers.ids.length) sfxStart(effect, takers.ids);
}

/* The lights a scene entity sets: a plugin's scene says them (Hue's), Home Assistant's scenes list them in `entity_id`. */
function sfxEntityLights(id) {
  var kind = pluginSceneKind(id),
    own = kind && kind.lights ? kind.lights(id) : A(id).entity_id;
  return Array.isArray(own) ? own : [];
}

/* The lights a classic scene sets: its light steps, and the lights of the scenes it runs. */
function sfxClassicLights(sc) {
  var out = [];
  (sc.acts || []).forEach(function (a) {
    if (!a.id) return;
    if (dom(a.id) === "light") out.push(a.id);
    else if (dom(a.id) === "scene") out = out.concat(sfxEntityLights(a.id));
  });
  return out;
}

/* The master's three dots: which effect the scene plays on the lights it leaves out. */
function sfxChoose(key, sceneName, place, redraw) {
  var set = ((STORE.cfg || {}).sfx || {})[key],
    matched = sfxMatch(sceneName, place),
    names = [],
    seen = {};
  place.concat(lightIndividuals(place)).forEach(function (id) {
    sfxListOf(id).forEach(function (n) {
      if (!seen[n.toLowerCase()]) {
        seen[n.toLowerCase()] = 1;
        names.push(n);
      }
    });
  });
  function save(v) {
    STORE.cfg = STORE.cfg || {};
    var m = STORE.cfg.sfx || {};
    if (v === undefined) delete m[key];
    else m[key] = v;
    STORE.cfg.sfx = m;
    storeSave();
    if (redraw) redraw();
  }
  var now = typeof set === "string" ? (set ? lpFxLabel(set) : _T("scene_effect_none")) : matched ? lpFxLabel(matched) : _T("scene_effect_none");
  askSheet(
    _T("scene_effect") + " · " + now,
    [
      {
        label: matched ? _T("scene_effect_matched", { x: lpFxLabel(matched) }) : _T("scene_effect_no_match"),
        fn: function () {
          save(undefined);
        },
      },
      {
        label: _T("scene_effect_none"),
        fn: function () {
          save("");
        },
      },
    ].concat(
      names.map(function (n) {
        return {
          label: lpFxLabel(n),
          fn: function () {
            save(n);
          },
        };
      })
    )
  );
}
