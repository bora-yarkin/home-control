
  /* Registration with the dashboard. */
  HC.addStrings(PLUGIN_STRINGS);
  HC.addStrings(PLUGIN_STRINGS_TR, "tr");
  /* the dashboard draws the picture in a page's top bar itself, so it is told the ones only this plugin has */
  if (HC.registerIcons) HC.registerIcons(HP_EXTRA_ICONS);
  Object.keys(HP_PAGES).forEach(function (key) {
    HC.registerPage(key, HP_PAGES[key][0], HP_PAGES[key][1], HP_PAGES[key][2]);
  });
  HC.registerSettings({
    id: "hue",
    title: "hue_plus",
    icon: "lights",
    page: "stg-hue",
    sub: function () {
      return _T("firmware_zigbee_matter_and_apps");
    },
    visible: hpShown,
    keywords: "hue plus bridge firmware updates zigbee matter routines automations entertainment motion lights",
  });
  /* The Spotify sync and the Hue Play HDMI Sync Box: rows of the Lights section that look like lights, their popups, and what plays on a light. */
  HC.addStyles(HUE_PLUS_CSS);
  HC.addStyles(HUE_NEW_CSS);
  HC.registerPage("hsync", "spotify_sync", "syncring", function (body, id) {
    hsyncPopup(body, id);
  });
  HC.registerPage("hsbox", "hue_play_hdmi_sync_box", "syncring", function (body, id) {
    hsboxPopup(body, id);
  });
  Object.keys(HS_PICK).forEach(function (key) {
    HC.registerPage(key, HS_PICK[key][0], HS_PICK[key][1], HS_PICK[key][2]);
  });
  HC.registerDeviceKind({
    match: function (id) {
      return HUESYNC.isSync(H(), id);
    },
    pop: "hsync",
    icon: "syncring",
    search: "light",
    /* a lights master can show it as a tab of its light popup */
    sync: true,
    row: hsyncRow,
  });
  HC.registerDeviceKind({
    match: function (id) {
      return HUESYNCBOX.isBox(H(), id);
    },
    pop: "hsbox",
    icon: "syncring",
    search: "light",
    row: hsboxRow,
  });
  /* A Hue room or zone is a light that stands for other lights. */
  HC.registerGroupCheck(function (id) {
    return !!(HC.attrs(id) || {}).is_hue_group;
  });
  HC.registerPlayback({
    plays: function (id) {
      var sw = lightSyncPlays(id);
      if (!sw && lightStreaming(id))
        return {
          entity: "",
          label: _T("dv_syncing"),
          pct: function () {
            return Math.round((A(id).brightness || 0) / 2.55);
          },
        };
      return sw
        ? {
            entity: sw,
            label: _T("spotify_sync"),
            pct: function () {
              return hsyncPct(sw);
            },
          }
        : null;
    },
  });

  /* Hue's scenes: the room's scene rows, their popup, the scene tiles of the light panel, and importing one as a live scene. */
  HC.registerPage(
    "hue-scene",
    function (id) {
      return A(id.split("~")[0]).name || A(id.split("~")[0]).friendly_name || _T("scenes");
    },
    "palette",
    function (body, id) {
      var q = id.split("~");
      hueScenePopup(body, q[0], q[1] ? roomById(q[1]) : null);
    }
  );
  HC.registerSceneKind({
    match: function (id) {
      return HUESCENES.isHue(H(), id);
    },
    icon: "palette",
    popup: "hue-scene",
    active: function (id) {
      return HUESCENES.active(H(), id);
    },
    toggle: hueSceneToggle,
    remove: hueSceneRemove,
    start: hueSceneStart,
    dynamic: function (id) {
      return A(id).is_dynamic !== false;
    },
    /* the lights it plays on (what a light says it is doing: Dynamics) */
    lights: function (id) {
      var own = hpSceneLights(id);
      if (own.length) return own;
      /* The bridge's list of the scene's lights is read later than the page is drawn: until then the scene is taken to play on the lights of its room. */
      var grp = HUESCENES.group(H(), id);
      return grp ? HUESCENES.roomLights(H(), grp) : [];
    },
    dim: hueSceneDim,
    palette: hueScenePalette,
  });
  /* The Hue app's "Add a scene", in the new-scene popup of a scenes section. */
  HC.registerPage("hue-pick-lights", "hn_choose_your_lights", "palette", function (body) {
    hueLightsPage(body);
  });
  HC.registerPage("hue-add-scene", "hn_add_a_scene", "palette", function (body) {
    hueAddScenePage(body);
  });
  HC.registerPage("hue-scene-name", "hn_name_your_scene", "palette", function (body) {
    hueNamePage(body);
  });
  HC.registerPage("hue-all-day", "hn_all_day_scene", "clock", function (body) {
    hueAllDayPage(body);
  });
  HC.registerPage("hue-photo", "hn_from_photo", "cam", function (body) {
    huePhotoPage(body);
  });
  HC.registerSceneMaker({
    id: "hue",
    title: "hn_hue_scene",
    sub: "hn_hue_scene_sub",
    icon: "palette",
    available: function () {
      return hueplus.has(H(), "create_scene") && hueGroups().length > 0;
    },
    start: hueStartMaker,
  });
  HC.registerSceneImport({
    id: "hue",
    title: "import_a_live_scene_from_hue",
    sub: "copies_its_colours_and_speed",
    unavailable: "importing_a_hue_scene_needs_hue_plus",
    empty: "no_hue_scenes_found",
    failed: "couldn_t_read_that_scene_from_the_hue_bridge",
    available: hueImportable,
    list: function () {
      return hueLiveScenes().map(function (id) {
        return { id: id, name: A(id).name || id, group: A(id).group_name || "" };
      });
    },
    read: function (id) {
      return serviceResponse("hue_plus", "import_hue_scene", { entity_id: id });
    },
  });

  /* Importing a static scene: a classic scene with what the bridge sets each of its lights to, as "save the lights as they are" makes from the lights now. */
  HC.registerSceneImport({
    id: "hue-classic",
    classic: true,
    title: "import_a_classic_scene_from_hue",
    sub: "copies_what_it_sets_each_light_to",
    unavailable: "importing_a_hue_scene_needs_hue_plus",
    empty: "no_static_hue_scenes_found",
    failed: "couldn_t_read_that_scene_from_the_hue_bridge",
    available: hueImportable,
    list: function () {
      return hueStaticScenes().map(function (id) {
        return { id: id, name: A(id).name || id, group: A(id).group_name || "" };
      });
    },
    read: function (id) {
      return serviceResponse("hue_plus", "import_hue_scene", { entity_id: id }).then(function (r) {
        return { name: r.name, lights: r.states };
      });
    },
  });

  /* The styles of a Hue light made of zones. */
  HC.registerLightStyle({
    applies: hueStyleApplies,
    blends: hueStyleBlends,
    icon: function (id) {
      return lpStyleIcon(A(id).gradient_mode);
    },
    popup: lpStylePopup,
  });

  HC.registerAreaHooks("hue_plus", {
    importRow: hpAreaImport,
    actions: hpAreaActions,
    lights: hpBridgeLights,
    save: hpSaveBridge,
    /* What the area editor shows for each light of an area on the bridge: how bright it is next to the others. */
    lightRows: function () {
      return [
        {
          field: "balance",
          label: "hm_brightness_balance",
          min: 0.2,
          max: 2,
          step: 0.1,
          def: 1,
          round: function (v) {
            return Math.round(v * 10) / 10;
          },
          fmt: function (v) {
            return v.toFixed(1) + "×";
          },
        },
      ];
    },
  });
})();
