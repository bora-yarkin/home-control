/* A scene's effect (decision D-78). When a scene plays on a lights master or a page, the lights there that the scene leaves out and that list the effect
   play it: Hue's "Arctic aurora" in a room with a Govee strip starts the strip's Aurora. The effect is the one whose name the scene's name contains (whole
   words, the longest match), unless the administrator chose one, or none, for the scene in the master's three dots: `cfg.sfx` keeps that choice by the
   scene's key (the id of a scene made here, the entity id of another), an effect name, "" for none, or a list of up to four names of which each light
   plays the first it lists (a ceiling light's own smooth Aurora, a strip's Govee Aurora). An auto scene gives
   every light a still colour: it plays an effect only when the administrator chose one for it, on the lights that play it in the scene's colours (decision
   D-80). */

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

/* The effects the administrator chose for a scene, in the order a light picks from them; null when none is chosen, or None is. */
function sfxChosen(key) {
  var set = ((STORE.cfg || {}).sfx || {})[key];
  if (Array.isArray(set)) return set.length ? set : null;
  return set ? [set] : null;
}

/* The effects a scene plays on these lights: the administrator's choice when there is one ("" is none), else the match of its name. null when there is none. */
function sfxFor(key, sceneName, lights) {
  if (((STORE.cfg || {}).sfx || {})[key] !== undefined) return sfxChosen(key);
  var m = sfxMatch(sceneName, lights);
  return m ? [m] : null;
}

/* The light's own spelling of the first of the effects it lists, or null. */
function sfxPick(id, effects) {
  for (var i = 0; i < effects.length; i++) {
    var n = sfxSpelling(id, effects[i]);
    if (n) return n;
  }
  return null;
}

/* Of the lights of a place, the ones that play one of the effects: a light (a group too, such as Govee's ceiling light) that lists one, and a light
   inside the place's groups that lists one when its group does not. `pick` says which of them a light plays (sfxPick when left out). Returns { ids: [unit ids], covered: { individual id: 1 } }. */
function sfxTakers(effects, place, pick) {
  var ids = [],
    covered = {};
  if (!effects) return { ids: ids, covered: covered };
  function take(id) {
    if (covered[id] || !(pick || sfxPick)(id, effects)) return;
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

/* The catalogue that plays this effect on this light in chosen colours (its plus integration's set_effect, taking two or more), or null. */
function sfxColourSource(name, id) {
  return (
    FX.sources.filter(function (src) {
      return (src.set_effect_colors || 0) >= 2 && fxVaries(src, name, id);
    })[0] || null
  );
}

/* The light's own spelling of the first of the effects it plays in chosen colours, or null. */
function sfxColourPick(id, effects) {
  for (var i = 0; i < effects.length; i++) {
    var n = sfxSpelling(id, effects[i]);
    if (n && sfxColourSource(n, id)) return n;
  }
  return null;
}

/* Starts the effects on these lights: each the first it lists, in its own spelling and its own colours. */
function sfxStart(effects, ids) {
  var by = {};
  ids.forEach(function (id) {
    var n = sfxPick(id, effects);
    if (n) (by[n] = by[n] || []).push(id);
  });
  Object.keys(by).forEach(function (n) {
    call("light", "turn_on", { entity_id: by[n], effect: n });
  });
}

/* Starts the effects on these lights in a scene's colours ([[r, g, b]]): each the first its integration plays in chosen colours, with as many of them as
   the integration takes. */
function sfxStartColoured(effects, ids, colours) {
  var by = {};
  ids.forEach(function (id) {
    var n = sfxColourPick(id, effects);
    if (!n) return;
    var src = sfxColourSource(n, id),
      k = src.id + "\n" + n;
    (by[k] = by[k] || { src: src, name: n, ids: [] }).ids.push(id);
  });
  Object.keys(by).forEach(function (k) {
    var c = by[k];
    call(c.src.id, c.src.set_effect, { lights: c.ids, effect: c.name, rgb_colors: colours.slice(0, c.src.set_effect_colors) });
  });
}

/* An auto scene's colours as [r, g, b], in its order: a white as the colour it shows. */
function sfxAutoColours(sc) {
  return ((sc.auto && sc.auto.colors) || []).map(function (c) {
    return (c.k ? kelvinRgb(c.k) : hsv2rgb(c.h, c.s)).map(Math.round);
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
  var effects = sfxFor(key, sceneName, left),
    takers = sfxTakers(effects, left);
  if (takers.ids.length) sfxStart(effects, takers.ids);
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

/* The master's three dots: which effect the scene plays on the lights it leaves out. An auto scene (`auto`) matches none by its name and offers only the
   effects a light of the place plays in the scene's colours. */
function sfxChoose(key, sceneName, place, redraw, auto) {
  var set = ((STORE.cfg || {}).sfx || {})[key],
    matched = auto ? null : sfxMatch(sceneName, place),
    names = [],
    seen = {};
  place.concat(lightIndividuals(place)).forEach(function (id) {
    sfxListOf(id).forEach(function (n) {
      if (!seen[n.toLowerCase()] && (!auto || sfxColourSource(n, id))) {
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
  var chosen = Array.isArray(set) ? set : typeof set === "string" ? (set ? [set] : []) : matched ? [matched] : [],
    now = chosen.length ? chosen.map(lpFxLabel).join(" / ") : _T("scene_effect_none");
  askSheet(
    _T("scene_effect") + " · " + now,
    (auto ? [] : [
      {
        label: matched ? _T("scene_effect_matched", { x: lpFxLabel(matched) }) : _T("scene_effect_no_match"),
        fn: function () {
          save(undefined);
        },
      },
    ]).concat([
      {
        label: _T("scene_effect_none"),
        fn: function () {
          save("");
        },
      },
    ]).concat(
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
