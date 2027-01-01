/* A pretend Home Assistant for the panel: states, registries, services and the websocket commands the adapter uses.
   All names and ids are invented. Nothing leaves the page; saved settings live in memory. */

import { kitStates, kitEntities, kitDevices, kitReact } from "./kit.js";
import { showcaseStates, showcaseEntities, showcaseDevices } from "./showcase.js";
import { monStates, monHistory } from "./monitorfixture.js";

const BRIDGE = "bridgeuid00000000000000000000000000";
const BOX = "boxuid0000000000000000000000000000";

function state(entity_id, value, attributes = {}) {
  const now = new Date().toISOString();
  return [entity_id, { entity_id, state: String(value), attributes, last_changed: now, last_updated: now, context: {} }];
}

/* Devices that have a battery (invented): Home Assistant's device ids are 32 hex digits, which the dashboard checks. */
const BATTERY_DEVICES = [
  ["1".repeat(32), "BILRESA remote", "Desk Remote", "living"],
  ["2".repeat(32), "Window sensor", null, null],
  ["3".repeat(32), "Door sensor with a long name that needs two lines", null, "living"],
];

function reg(entity_id, platform, unique_id, device_id, extra = {}) {
  return { entity_id, platform, unique_id, device_id, area_id: null, disabled_by: null, entity_category: null, ...extra };
}

/* The effects catalogues Home Control would offer: Hue Plus's (from its real declaration) and, once "imported", a file. `?effects=0` has none. */
let imported = null;
function effectSources() {
  if (new URLSearchParams(location.search).get("effects") === "0") return Promise.resolve([]);
  return fetch(new URL("effects-fixture.json", import.meta.url)).then((r) => r.json()).then((f) => (imported ? [f.hue, imported] : [f.hue]));
}
function importEffects(content) {
  let data;
  try {
    data = typeof content === "string" ? JSON.parse(content) : content;
  } catch (err) {
    return Promise.resolve({ ok: false, problems: ["the file is not valid JSON: " + err.message] });
  }
  if (!data || data.schema !== 1) return Promise.resolve({ ok: false, problems: ["schema: must be 1", "effects[0].speeed: is not a field of this syntax (check the spelling)"] });
  return fetch(new URL("effects-fixture.json", import.meta.url)).then((r) => r.json()).then((f) => {
    imported = f.file;
    return { ok: true, id: f.file.id, name: f.file.name, effects: f.file.effects.length };
  });
}

/* `home` is the snapshot of a real home (export-home.js, tests/frontend/harness/local/home.json): its states, registries, saved dashboard and plugin answers are added to the invented ones, and the real ones win. */
// What a light reports after `light.turn_on`: the brightness it was given (or was at), and the colour or white temperature it was told, which also sets its mode.
function lightChange(data, was) {
  const out = { brightness: data.brightness_pct ? Math.round(data.brightness_pct * 2.55) : data.brightness || (data.brightness_pct === 0 ? 0 : was.brightness || 255) };
  if (data.color_temp_kelvin) Object.assign(out, { color_mode: "color_temp", color_temp_kelvin: data.color_temp_kelvin });
  else if (data.hs_color) Object.assign(out, { color_mode: "hs", hs_color: data.hs_color });
  else if (data.xy_color) Object.assign(out, { color_mode: "xy", xy_color: data.xy_color });
  if (data.effect) out.effect = data.effect;
  return out;
}

export function makeHass(query, home = null) {
  const withSync = query.get("sync") !== "0";
  const withBox = query.get("box") !== "0";
  // The Showcase page (showcase.js) is part of the harness; ?showcase=0 leaves it out.
  const withShowcase = query.get("showcase") !== "0";
  const withKit = query.get("kit") === "1" || withShowcase;
  // ?many=1: nine white lights of one room at different temperatures, for the wheel that opens a group as a circle of its lights.
  const manyKelvin = query.get("many") === "1" ? [2403, 2702, 3558, 2403, 2702, 3558, 2403, 2702, 3558] : [];
  const states = Object.fromEntries([
    state("light.desk_lamp", "on", { friendly_name: "Desk lamp", brightness: 180, supported_color_modes: ["xy", "color_temp"], color_mode: "xy", xy_color: [0.4, 0.4], effect_list: ["off", "candle", "prism"], hue_light_id: "light-1", hue_function: "mixed", hue_min_brightness: 0.2, hue_gamut: "C" }),
    state("light.shelf_strip", "off", { friendly_name: "Shelf strip", supported_color_modes: ["xy"], hue_light_id: "light-2", hue_function: "decorative", hue_gradient_orientation: "horizontal", hue_gradient_orientation_configurable: true, hue_gradient_order: "forward", hue_gradient_order_configurable: true }),
    state("light.ceiling_plain", "on", { friendly_name: "Ceiling (not Hue)", brightness: 255, supported_color_modes: ["brightness"] }),
    // The Hue lights of a room: the room's own group light (its scenes play on it), a zoned gradient light, and the room's Hue scenes. The "Scene" select says which is on.
    state("light.living_room", "on", { friendly_name: "Living room", brightness: 150, is_hue_group: true, hue_type: "room", entity_id: ["light.desk_lamp", "light.shelf_strip"], color_mode: "xy", xy_color: [0.3, 0.3] }),
    state("light.gradient_tube", "on", {
      friendly_name: "Gradient tube", supported_color_modes: ["xy"], color_mode: "xy", brightness: 200, xy_color: [0.2, 0.3], hue_light_id: "light-3",
      entity_id: ["light.gradient_tube_zone_1", "light.gradient_tube_zone_2", "light.gradient_tube_zone_3"], zone_colors: [[0.6, 0.35], [0.3, 0.5], [0.15, 0.1]],
      gradient_mode: "interpolated_palette", gradient_modes: ["interpolated_palette", "interpolated_palette_mirrored", "random_pixelated", "segmented_palette"],
    }),
    ...manyKelvin.map((k, i) => state(`light.many_${i + 1}`, "on", { friendly_name: `White ${i + 1}`, brightness: 200, supported_color_modes: ["color_temp"], color_mode: "color_temp", color_temp_kelvin: k, min_color_temp_kelvin: 2202, max_color_temp_kelvin: 6535 })),
    ...[1, 2, 3].map((n) => state(`light.gradient_tube_zone_${n}`, "on", { friendly_name: `Gradient tube zone ${n}`, supported_color_modes: ["xy"], color_mode: "xy", brightness: 200, xy_color: [0.2, 0.3] })),
    // A Samsung TV (samsungtv_smart): its sources are apps and inputs; the remote entity belongs to the same device.
    state("media_player.living_tv", "on", { friendly_name: "Living TV", source: "YouTube", source_list: ["TV", "HDMI", "YouTube", "Netflix", "Spotify - Music and Podcasts"], supported_features: 24509 }),
    state("remote.living_tv", "on", { friendly_name: "Living TV" }),
    // The TV's screen brightness is its Backlight (a Samsung's Brightness number is the black level); the remote's brightness button sets it, never the room's lights.
    state("number.living_tv_backlight", "25", { friendly_name: "Living TV Backlight", min: 0, max: 50, step: 1 }),
    state("number.living_tv_brightness", "0", { friendly_name: "Living TV Brightness", min: -50, max: 50, step: 1 }),
    // A door station with an intercom: the call indicator says idle, ringing or call in progress and names where its audio is.
    state("camera.door_station", "idle", { friendly_name: "Door station", entity_picture: "/none" }),
    state("sensor.door_call_status", "idle", { friendly_name: "Call status", options: ["idle", "ringing", "call in progress"], listen_path: "/api/test_intercom/listen/e/s", talk_path: "/api/test_intercom/talk/e/s" }),
    state("button.door_answer", "unknown", { friendly_name: "Answer call" }),
    state("button.door_hang_up", "unknown", { friendly_name: "Hang up call" }),
    state("lock.door_front", "locked", { friendly_name: "Front door" }),
    state("scene.living_room_arctic_aurora", "unknown", { friendly_name: "Living room Arctic aurora", name: "Arctic aurora", is_dynamic: true, group_name: "Living room", group_type: "room", speed: 0.5, brightness: 200 }),
    state("scene.living_room_reading", "unknown", { friendly_name: "Living room Reading", name: "Reading", is_dynamic: false, group_name: "Living room", group_type: "room" }),
    // A Hue zone of the same name as the room, and one more zone: their scenes are in the area of their device, as the room's are.
    state("scene.living_room_zone_cosy", "unknown", { friendly_name: "Living room Cosy", name: "Cosy", is_dynamic: false, group_name: "Living room", group_type: "zone" }),
    state("scene.living_room_zone_reading", "unknown", { friendly_name: "Living room Reading", name: "Reading", is_dynamic: false, group_name: "Living room", group_type: "zone" }),
    state("scene.shelf_zone_bright", "unknown", { friendly_name: "Shelf Bright", name: "Bright", is_dynamic: false, group_name: "Shelf", group_type: "zone" }),
    state("select.living_room_scene", "Reading", { friendly_name: "Scene", options: ["Arctic aurora", "Reading"] }),
    // Home Control's own integration plays live scenes for every light; its sensor lists what is running.
    state("binary_sensor.desk_remote_reachable", "on", { friendly_name: "Desk Remote Reachable", device_class: "connectivity" }),
    state("binary_sensor.window_remote_reachable", "off", { friendly_name: "Window Remote Reachable", device_class: "connectivity" }),
    state("sensor.desk_remote_battery", "80", { friendly_name: "Desk Remote Battery", device_class: "battery", unit_of_measurement: "%" }),
    state("binary_sensor.desk_remote_battery_low", "off", { friendly_name: "Desk Remote Battery low", device_class: "battery" }),
    state("sensor.window_sensor_battery", "12", { friendly_name: "Window sensor Battery", device_class: "battery", unit_of_measurement: "%" }),
    state("binary_sensor.door_sensor_battery_low", "on", { friendly_name: "Door sensor Battery low", device_class: "battery" }),
    state("sensor.home_control_live_scenes", "0", { friendly_name: "Live scenes", sessions: {}, saved_scenes: 0, saved_areas: 0 }),
    ...(withSync
      ? [
          state("switch.hue_spotify_sync", "off", { friendly_name: "Hue Spotify sync" }),
          state("number.hue_spotify_sync_sync_brightness", "80", { friendly_name: "Brightness", min: 1, max: 100, step: 1 }),
          state("switch.bridge_automatic_updates", "on", { friendly_name: "Automatic updates" }),
          state("select.desk_lamp_power_on", "powerfail", { friendly_name: "Power-on behavior", options: ["safety", "powerfail", "last_on_state"] }),
          state("button.desk_lamp_identify", "unknown", { friendly_name: "Identify" }),
          state("button.bridge_search_for_new_devices", "unknown", { friendly_name: "Search for new devices" }),
          state("sensor.bridge_zigbee_channel", "25", { friendly_name: "Zigbee channel", extended_pan_id: "fake-pan" }),
          state("sensor.bridge_matter_fabrics", "1", { friendly_name: "Matter fabrics", max_fabrics: 16, has_qr_code: true, fabrics: [{ id: "f1", label: "Home", vendor: "Apple", status: "paired" }] }),
          state("sensor.bridge_authorized_apps", "2", { friendly_name: "Authorized apps", apps: [{ id: "a1", name: "Hue app" }, { id: "a2", name: "Home Assistant" }] }),
          state("sensor.bridge_home_and_away", "configured", { friendly_name: "Home and Away" }),
          state("sensor.bridge_firmware", "1976154040", { friendly_name: "Firmware" }),
          state("update.bridge_firmware", "off", { friendly_name: "Bridge firmware", installed_version: "1976154040", latest_version: "1976154040" }),
          state("update.desk_lamp_firmware", "on", { friendly_name: "Desk lamp firmware", installed_version: "1.1", latest_version: "1.2" }),
          state("sensor.bridge_tv_area", "inactive", { friendly_name: "TV area", type: "screen", end_state: "last_state", area_id: "area-1", lights: [] }),
        ]
      : []),
    ...(withKit ? kitStates() : []),
    ...(withShowcase ? showcaseStates() : []),
    ...(withShowcase ? monStates() : []),
    ...(withBox
      ? [
          state("switch.living_room_box_sync", "on", { friendly_name: "Living room box" }),
          state("select.living_room_box_mode", "video", { friendly_name: "Mode", options: ["video", "game", "music", "passthrough", "powersave"] }),
          state("select.living_room_box_hdmi_input", "Console", { friendly_name: "HDMI input", options: ["Console", "TV box", "input3", "input4"] }),
          state("select.living_room_box_intensity", "high", { friendly_name: "Intensity", options: ["subtle", "moderate", "high", "intense"] }),
          state("number.living_room_box_brightness", "120", { friendly_name: "Brightness", min: 0, max: 200, step: 1 }),
          state("binary_sensor.living_room_box_hdmi_signal", "on", { friendly_name: "HDMI signal" }),
        ]
      : []),
  ]);

  const entities = [
    reg("light.desk_lamp", "hue_plus", "light-1", "dev-lamp", { area_id: "living" }),
    reg("light.shelf_strip", "hue_plus", "light-2", "dev-strip"),
    reg("light.ceiling_plain", "other", "plain-1", "dev-plain", { area_id: "living" }),
    reg("binary_sensor.tv_area_streaming", "hue_plus", "area-1", "dev-lamp"),
    reg("sensor.home_control_live_scenes", "home_control", "entry1_live_scenes", "dev-home-control"),
    reg("binary_sensor.desk_remote_reachable", "fast_matter_switch", "fast_matter_switch-reachable-1", BATTERY_DEVICES[0][0], { entity_category: "diagnostic" }),
    reg("binary_sensor.window_remote_reachable", "fast_matter_switch", "fast_matter_switch-reachable-2", BATTERY_DEVICES[1][0], { entity_category: "diagnostic" }),
    reg("sensor.desk_remote_battery", "test", "bat-1", BATTERY_DEVICES[0][0], { entity_category: "diagnostic" }),
    reg("binary_sensor.desk_remote_battery_low", "test", "bat-1-low", BATTERY_DEVICES[0][0], { entity_category: "diagnostic" }),
    reg("sensor.window_sensor_battery", "test", "bat-2", BATTERY_DEVICES[1][0], { entity_category: "diagnostic" }),
    reg("binary_sensor.door_sensor_battery_low", "test", "bat-3", BATTERY_DEVICES[2][0], { entity_category: "diagnostic" }),
    reg("light.living_room", "hue_plus", "group-1", "dev-living-group", { area_id: "living" }),
    reg("light.gradient_tube", "hue_plus", "light-3", "dev-tube", { area_id: "living" }),
    ...manyKelvin.map((_, i) => reg(`light.many_${i + 1}`, "other", `many-${i + 1}`, `dev-many-${i + 1}`, { area_id: "living" })),
    ...[1, 2, 3].map((n) => reg(`light.gradient_tube_zone_${n}`, "hue_plus", `light-3_zone_${n}`, "dev-tube", { area_id: "living" })),
    reg("media_player.living_tv", "samsungtv_smart", "tv-1", "dev-tv", { area_id: "living" }),
    reg("remote.living_tv", "samsungtv_smart", "tv-1-remote", "dev-tv", { area_id: "living" }),
    reg("number.living_tv_backlight", "samsungtv_smart", "tv-1-backlight", "dev-tv", { area_id: "living", original_name: "Backlight" }),
    reg("number.living_tv_brightness", "samsungtv_smart", "tv-1-brightness", "dev-tv", { area_id: "living", original_name: "Brightness" }),
    reg("camera.door_station", "test_intercom", "door-cam", "dev-door", { area_id: "living" }),
    reg("sensor.door_call_status", "test_intercom", "door-call", "dev-door", { area_id: "living" }),
    reg("button.door_answer", "test_intercom", "door-answer", "dev-door", { area_id: "living" }),
    reg("button.door_hang_up", "test_intercom", "door-hangup", "dev-door", { area_id: "living" }),
    reg("lock.door_front", "test_intercom", "door-lock", "dev-door", { area_id: "living" }),
    reg("scene.living_room_arctic_aurora", "hue_plus", "scene-1", "dev-living-group", { area_id: "living" }),
    reg("scene.living_room_reading", "hue", "scene-2", "dev-living-group", { area_id: "living" }),
    reg("scene.living_room_zone_cosy", "hue_plus", "scene-3z", "dev-living-group", {}),
    reg("scene.living_room_zone_reading", "hue_plus", "scene-5z", "dev-living-group", {}),
    reg("scene.shelf_zone_bright", "hue_plus", "scene-4z", "dev-living-group", {}),
    reg("select.living_room_scene", "hue_plus", "group-1_scene", "dev-living-group", { area_id: "living" }),
    ...(withSync
      ? [
          reg("switch.hue_spotify_sync", "hue_plus", `${BRIDGE}_sync_sync`, "dev-spotify"),
          reg("number.hue_spotify_sync_sync_brightness", "hue_plus", `${BRIDGE}_sync_brightness`, "dev-spotify"),
          reg("switch.bridge_automatic_updates", "hue_plus", `${BRIDGE}_auto_update`, "dev-bridge"),
          reg("button.bridge_search_for_new_devices", "hue_plus", `${BRIDGE}_search`, "dev-bridge"),
          reg("select.desk_lamp_power_on", "hue_plus", `${BRIDGE}_powerup_light-1`, "dev-lamp"),
          reg("button.desk_lamp_identify", "hue_plus", `${BRIDGE}_identify_light-1`, "dev-lamp"),
          reg("sensor.bridge_zigbee_channel", "hue_plus", `${BRIDGE}_zigbee_channel`, "dev-bridge", { entity_category: "diagnostic" }),
          reg("sensor.bridge_matter_fabrics", "hue_plus", `${BRIDGE}_matter_fabrics`, "dev-bridge", { entity_category: "diagnostic" }),
          reg("sensor.bridge_authorized_apps", "hue_plus", `${BRIDGE}_authorized_apps`, "dev-bridge", { entity_category: "diagnostic" }),
          reg("sensor.bridge_home_and_away", "hue_plus", `${BRIDGE}_home_and_away`, "dev-bridge", { entity_category: "diagnostic" }),
          reg("sensor.bridge_firmware", "hue_plus", `${BRIDGE}_firmware`, "dev-bridge", { entity_category: "diagnostic" }),
          reg("update.bridge_firmware", "hue_plus", `${BRIDGE}_bridge_update`, "dev-bridge"),
          reg("update.desk_lamp_firmware", "hue_plus", "lamp_update", "dev-lamp"),
          reg("sensor.bridge_tv_area", "hue_plus", `${BRIDGE}_area_area-1`, "dev-bridge"),
        ]
      : []),
    ...(withKit ? kitEntities(reg) : []),
    ...(withShowcase ? showcaseEntities(reg) : []),
    ...(withBox
      ? [
          reg("switch.living_room_box_sync", "hue_plus", `${BOX}_syncbox_sync`, "dev-box"),
          reg("select.living_room_box_mode", "hue_plus", `${BOX}_syncbox_mode`, "dev-box"),
          reg("select.living_room_box_hdmi_input", "hue_plus", `${BOX}_syncbox_source`, "dev-box"),
          reg("select.living_room_box_intensity", "hue_plus", `${BOX}_syncbox_intensity`, "dev-box"),
          reg("number.living_room_box_brightness", "hue_plus", `${BOX}_syncbox_brightness`, "dev-box"),
          reg("binary_sensor.living_room_box_hdmi_signal", "hue_plus", `${BOX}_syncbox_hdmi_signal`, "dev-box"),
        ]
      : []),
  ];
  const devices = [
    ["dev-lamp", "Desk lamp"], ["dev-strip", "Shelf strip"], ["dev-plain", "Ceiling (not Hue)"],
    ["dev-bridge", "Hue Bridge"], ["dev-living-group", "Living room"], ["dev-tube", "Gradient tube"], ["dev-spotify", "Hue Spotify sync"], ["dev-box", "Living room box"], ["dev-tv", "Living TV"], ["dev-door", "Door station"],
  ].map(([id, name]) => ({ id, name, area_id: null, manufacturer: "Invented", model: "Test" }));
  if (withKit) devices.push(...kitDevices);
  if (withShowcase) devices.push(...showcaseDevices);
  devices.push(...BATTERY_DEVICES.map(([id, name, byUser, area]) => ({ id, name, name_by_user: byUser, area_id: area, manufacturer: "Invented", model: "Test" })));

  if (home) {
    for (const st of home.states) states[st.entity_id] = st;
    const have = new Set(entities.map((e) => e.entity_id));
    entities.push(...(home.entities || []).filter((e) => !have.has(e.entity_id)));
    const haveDevices = new Set(devices.map((d) => d.id));
    devices.push(...(home.devices || []).filter((d) => !haveDevices.has(d.id)));
  }
  const groups = {};
  const stored = { user: {}, system: {} };
  /* The wall devices (decision D-79), in memory only: what home_control/wall_* answer, and the subscription that sends the list on every change. */
  const wall = { devices: [], subs: new Set() };
  const wallList = () => ({ devices: wall.devices.map((d) => ({ ...d, settings: { ...d.settings } })) });
  const wallPush = () => wall.subs.forEach((cb) => cb(wallList()));
  const wallFind = (id) => wall.devices.find((d) => d.id === id);
  /* the chosen language outlives the reload that applies it, as an account's would */
  const kept = sessionStorage.getItem("harness_language");
  if (kept !== null) stored.user.home_control_language = kept;
  if (home) {
    for (const [key, value] of Object.entries(home.system || {})) if (value !== null) stored.system[key] = value;
    for (const [key, value] of Object.entries(home.userData || {})) if (value !== null) stored.user[key] = value;
  }
  const syncRules = {};
  const calls = [];
  let todoItems = [{ uid: "t1", summary: "Milk", status: "needs_action" }, { uid: "t2", summary: "Bread", status: "needs_action" }, { uid: "t3", summary: "Coffee beans", status: "needs_action" }, { uid: "t4", summary: "Already bought", status: "completed" }];
  const dayAt = (days, h) => new Date(Date.now() + days * 86400000 + h * 3600000).toISOString();
  const calendarEvents = [
    { summary: "Dentist", start: { dateTime: dayAt(0, 3) }, end: { dateTime: dayAt(0, 4) } },
    { summary: "Parents' visit", start: { date: dayAt(2, 0).slice(0, 10) }, end: { date: dayAt(3, 0).slice(0, 10) } },
    { summary: "Bins out", start: { dateTime: dayAt(4, 1) }, end: { dateTime: dayAt(4, 2) } },
  ];
  window.__calls = calls;
  const listeners = {};
  const resources = {
    automations: [
      { id: "auto-1", name: "Wake up", enabled: true, script: "Basic wake up routine", status: "running" },
      { id: "auto-2", name: "Evening timer", enabled: false, script: "Timers", status: "disabled", state: { timer_state: "started" }, configuration: { duration: { minutes: 25 }, what: [{ group: { rid: "room-1", rtype: "room" }, recall: { rid: "scene-2", rtype: "scene" } }], where: [{ group: { rid: "room-1", rtype: "room" } }] } },
      { id: "auto-3", name: "Hallway lights", enabled: true, script: "Motion Sensor", status: "running", configuration: { source: { rid: "ma-1", rtype: "motion_area_configuration" }, where: [{ group: { rid: "room-1", rtype: "room" } }], when: { timeslots: [{ start_time: { type: "time", time: { hour: 7, minute: 0 } }, on_motion: { recall_single: [{ action: { recall: { rid: "scene-4", rtype: "scene" } } }] }, on_no_motion: { after: { minutes: 10 }, recall_single: [{ action: "all_off" }] } }, { start_time: { type: "time", time: { hour: 23, minute: 0 } }, on_motion: { recall_single: [{ action: { recall: { rid: "scene-3", rtype: "scene" } } }] } }] } } },
    ],
    rooms: [{ id: "room-1", name: "Living room", children: [{ id: "dev-lamp", name: "Desk lamp" }, { id: "dev-strip", name: "Shelf strip" }, { id: "dev-floor", name: "Floor lamp" }, { id: "dev-ceiling", name: "Ceiling light" }], lights: ["light-1", "light-2", "light-3", "light-4"] }],
    devices: [["dev-lamp", "Desk lamp"], ["dev-strip", "Shelf strip"], ["dev-floor", "Floor lamp"], ["dev-ceiling", "Ceiling light"]].map(([id, name]) => ({ id, name, model: "Hue color lamp", services: ["light", "motion_area_candidate"] })),
    zones: [{ id: "zone-1", name: "Desk area", children: [], lights: ["light-1"] }], smart_scenes: [], scenes: [{ id: "scene-1", name: "Movie", group_id: "room-1", group_type: "room", lights: ["light-1", "light-2"] }, { id: "scene-2", name: "Relax", group_id: "room-1", group_type: "room", lights: ["light-1", "light-2", "light-3"] }, { id: "scene-3", name: "Nightlight", group_id: "room-1", group_type: "room", lights: ["light-2"] }, { id: "scene-4", name: "Concentrate", group_id: "room-1", group_type: "room", lights: ["light-1"] }, { id: "scene-5", name: "Read", group_id: "room-1", group_type: "room", lights: ["light-1"] }],
    entertainment_areas: [
      {
        id: "area-1", name: "TV", type: "screen", end_state: "last_state", performance: "auto", performance_light: null,
        lights: [
          { light_id: "light-1", name: "Desk lamp", x: -0.6, y: -1, z: 0.4, balance: 1 },
          { light_id: "light-2", name: "Shelf strip", x: 0.5, y: 0.9, z: -0.2, balance: 1.5 },
        ],
      },
    ],
    motion_areas: {
      candidates: ["dev-lamp", "dev-strip", "dev-floor", "dev-ceiling"].map((owner, i) => ({ id: "cand-" + i, owner: { rid: owner, rtype: "device" }, capabilities: ["sensor", "collector", "sync"] })),
      areas: [{ id: "ma-1", name: "Hallway", group: { rid: "room-1", rtype: "room" }, participants: ["cand-0", "cand-1", "cand-2"].map((rid) => ({ resource: { rid, rtype: "motion_area_candidate" } })), services: [{ rid: "cv-1", rtype: "convenience_area_motion" }, { rid: "sec-1", rtype: "security_area_motion" }], health: "healthy", enabled: true }],
      services: [{ id: "cv-1", enabled: true, sensitivity: { sensitivity: 1, sensitivity_max: 2 } }],
    },
    apps: [{ id: "a1", name: "Hue app", last_used: "2026-11-04T21:00:00" }, { id: "a2", name: "Home Assistant", last_used: "2026-11-05T01:12:00" }],
    accessories: [
      {
        id: "acc-1", name: "Desk dimmer", dials: 0, automation_id: "auto-1",
        buttons: [{ id: "b1", number: 1, last_event: "short_release" }, { id: "b2", number: 2, last_event: null }, { id: "b3", number: 3, last_event: null }, { id: "b4", number: 4, last_event: "long_release" }],
        actions: {
          b1: { on_short_release: { action: "dim_up" }, on_long_press: { action: "dim_up" } },
          b2: {
            on_short_release: { recall_single_extended: { actions: [{ action: { recall: { rid: "scene-1", rtype: "scene" } } }], with_off: { enabled: true } } },
            on_long_press: { action: "do_nothing" },
          },
          b3: { on_short_release: { action: "dim_down" }, on_long_press: { action: "home_off" } },
          b4: {
            on_short_release: {
              scene_cycle_extended: {
                repeat_timeout: { seconds: 3 },
                slots: ["scene-1", "scene-2", "scene-3"].map((rid) => [{ action: { recall: { rid, rtype: "scene" } } }]),
                with_off: { enabled: true },
              },
            },
            on_long_press: {
              time_based_extended: {
                repeat_timeout: { seconds: 3 },
                slots: [["scene-1", 7, 0], ["scene-2", 20, 0], ["scene-3", 23, 0]].map(([rid, hour, minute]) => ({ actions: [{ action: { recall: { rid, rtype: "scene" } } }], start_time: { hour, minute } })),
                with_off: { enabled: false },
              },
            },
          },
        },
        targets: { b1: ["room-1"], b2: ["room-1"], b3: ["room-1"], b4: ["room-1"] },
      },
      { id: "acc-2", name: "Door tap switch", dials: 1, automation_id: null, buttons: [{ id: "b5", number: 1, last_event: null }], actions: {}, targets: {} },
    ],
    bridge: { name: "Hue Bridge Pro", time_zone: "Europe/Istanbul", internet: "connected" },
    home_and_away: { configured: true, clients: [] },
  };

  // `?play=1` puts the lights of the page in the three states a tile shows besides plain on and off, so each can be looked at without a real home: every third light a sync plays on (its mode is "streaming"), then lights that play a live scene (the Arctic aurora is switched on in its room, and every light says it plays a palette), then lights that hold one colour. The first lights are left off for a tile with nothing playing.
  if (query.get("play") === "1") {
    const leaves = Object.keys(states).filter((id) => id.startsWith("light.") && !states[id].attributes.is_hue_group && states[id].state !== "unavailable").sort();
    // The sides, zones and parts of one lamp (Light L, Light R, Strip Zone 2) are one tile, so they take the same state.
    const lamp = (id) => String(states[id].attributes.friendly_name || id).replace(/\s+(L|R|Top|Bottom|Front|Back|Zone\s*\d+|\d+)$/i, "").toLowerCase();
    const lamps = [...new Set(leaves.map(lamp))];
    leaves.forEach((id) => {
      const a = states[id].attributes;
      const mode = lamps.indexOf(lamp(id)) % 3;
      states[id] = {
        ...states[id],
        state: "on",
        attributes: {
          ...a,
          brightness: [255, 190, 130][mode],
          effect: "off",
          dynamics: mode === 1 ? "dynamic_palette" : "none",
          ...(mode === 0 ? { mode: "streaming" } : {}),
        },
      };
    });
    if (states["select.living_room_scene"]) states["select.living_room_scene"] = { ...states["select.living_room_scene"], state: "Arctic aurora" };
  }

  // What the Siri and HomeKit page changes: the entities on the pretend HomeKit Bridge's list, and the entities of published live scenes.
  const sharing = { made: query.get("bridge") !== "none", published: {}, types: {}, tv: {}, accessories: [], exposed: new Set(Object.keys(states).filter((id) => id.startsWith("scene.")).slice(0, 2)) };

  // Weather forecasts (weather/subscribe_forecast, decisions D-65 and D-66): invented from the entity's own readings, sent at once and again when the sky control calls
  // hass.pushForecast(). hass.setHourPrecipitation(mm) sets this hour's amount, which the sky reads as how hard it falls.
  const forecastSubs = new Set();
  let hourPrecip = null;
  function forecastFor(id, type) {
    const s = states[id];
    if (!s) return null;
    const a = s.attributes || {};
    const t0 = typeof a.temperature === "number" ? a.temperature : 12;
    const wind = typeof a.wind_speed === "number" ? a.wind_speed : 9;
    const now = new Date();
    if (type === "hourly") {
      const start = new Date(now);
      start.setMinutes(0, 0, 0);
      return Array.from({ length: 24 }, (_, i) => ({
        datetime: new Date(start.getTime() + i * 3600000).toISOString(),
        condition: i < 3 ? s.state : ["cloudy", "partlycloudy", "rainy", "sunny"][i % 4],
        temperature: Math.round((t0 + 3 * Math.sin((i - 4) / 4)) * 10) / 10,
        precipitation: i === 0 && hourPrecip !== null ? hourPrecip : i % 4 === 2 ? 0.8 : 0,
        wind_speed: wind,
        wind_bearing: typeof a.wind_bearing === "number" ? a.wind_bearing : 250,
      }));
    }
    const conds = ["partlycloudy", "rainy", "cloudy", "snowy", "sunny", "pouring", "partlycloudy", "lightning-rainy", "fog", "sunny"];
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    return Array.from({ length: 10 }, (_, i) => {
      const c = i === 0 ? s.state : conds[i];
      const wet = /rain|pour|snow|lightning/.test(c);
      return {
        datetime: new Date(day.getTime() + i * 86400000).toISOString(),
        condition: c,
        temperature: Math.round(t0 + 4 + 3 * Math.sin(i / 2)),
        templow: Math.round(t0 - 3 + 2 * Math.cos(i / 3)),
        precipitation: wet ? Math.round((1 + (i % 3) * 2.3) * 10) / 10 : 0,
        precipitation_probability: wet ? 40 + (i % 4) * 15 : i % 3 ? 10 : 0,
        wind_speed: Math.round(wind + (i % 5) * 3),
        wind_bearing: (200 + i * 30) % 360,
        humidity: 60 + (i % 4) * 8,
      };
    });
  }

  const connection = {
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); },
    subscribeEvents() { return Promise.resolve(() => {}); },
    subscribeMessage(callback, msg) {
      /* a template is answered with its text, {{ states('x') }} filled in */
      if (msg.type === "render_template") setTimeout(() => callback(/\{%\s*bad/.test(msg.template) ? { error: "TemplateSyntaxError", level: "ERROR" } : { result: msg.template.replace(/\{\{\s*states\('([^']+)'\)\s*\}\}/g, (all, id) => (states[id] ? states[id].state : "unknown")) }), 20);
      if (msg.type.startsWith("frontend/subscribe_")) callback({ value: stored[msg.type.includes("system") ? "system" : "user"][msg.key] });
      if (msg.type === "home_control/wall_subscribe") {
        wall.subs.add(callback);
        setTimeout(() => wall.subs.has(callback) && callback(wallList()), 0);
        return Promise.resolve(() => wall.subs.delete(callback));
      }
      if (msg.type === "weather/subscribe_forecast") {
        if (!states[msg.entity_id] || !msg.entity_id.startsWith("weather.")) return Promise.reject({ code: "invalid_entity_id", message: "Weather entity not found" });
        const sub = { msg, callback };
        forecastSubs.add(sub);
        setTimeout(() => forecastSubs.has(sub) && callback({ type: msg.forecast_type, forecast: forecastFor(msg.entity_id, msg.forecast_type) }), 30);
        return Promise.resolve(() => forecastSubs.delete(sub));
      }
      return Promise.resolve(() => {});
    },
    sendMessagePromise(msg) {
      switch (msg.type) {
        case "config/entity_registry/list": return Promise.resolve(entities.concat(Object.entries(groups).map(([entry, g]) => reg(g.entity_id, "group", entry, null, { config_entry_id: entry }))));
        case "config/entity_registry/get": {
          const g = Object.entries(groups).filter(([, x]) => x.entity_id === msg.entity_id)[0];
          if (g) return Promise.resolve({ entity_id: msg.entity_id, platform: "group", config_entry_id: g[0] });
          const e = entities.filter((x) => x.entity_id === msg.entity_id)[0];
          return e ? Promise.resolve({ ...e, config_entry_id: null }) : Promise.reject({ code: "not_found", message: "Entity not found" });
        }
        case "config/entity_registry/update": return Promise.resolve({ entity_entry: { entity_id: msg.entity_id } });
        case "config_entries/update": return Promise.resolve({});
        case "config/device_registry/list": return Promise.resolve(devices);
        case "config/area_registry/list": return Promise.resolve([{ area_id: "living", name: "Living room", floor_id: null }, ...((home && home.areas) || [])]);
        case "config/floor_registry/list": return Promise.resolve((home && home.floors) || []);
        case "frontend/get_user_data": return Promise.resolve({ value: stored.user[msg.key] ?? null });
        case "frontend/get_system_data": return Promise.resolve({ value: query.has("fresh") && msg.key === "dashboard" && !stored.saved ? null : stored.system[msg.key] ?? null });
        case "frontend/set_user_data":
          stored.user[msg.key] = msg.value;
          if (msg.key === "home_control_language") sessionStorage.setItem("harness_language", msg.value);
          return Promise.resolve();
        case "frontend/set_system_data": stored.system[msg.key] = msg.value; if (msg.key === "dashboard") stored.saved = true; return Promise.resolve();
        case "config/auth/list": return Promise.resolve([]);
        case "history/history_during_period": return Promise.resolve(monHistory(msg) || {});
        case "todo/item/list": return Promise.resolve({ items: todoItems.map((i) => ({ ...i })) });
        case "logbook/get_events": return Promise.resolve([]);
        case "home_control/effects": return home && home.effects ? Promise.resolve(home.effects) : effectSources().then((sources) => ({ sources }));
        case "home_control/plugins": return home && home.plugins ? Promise.resolve(home.plugins) : Promise.resolve({ plugins: withSync ? [{ id: "hue_plus", name: "Hue Plus", menu: "/home_control_static/hueplus.js", version: "harness" }] : [] });
        case "home_control/effects_import": return importEffects(msg.content);
        case "home_control/wall_devices": return Promise.resolve(wallList());
        case "home_control/wall_register": {
          let d = wallFind(msg.device_id);
          if (!d) wall.devices.push((d = { id: msg.device_id, name: msg.name, kind: msg.kind, os_hint: msg.os_hint, settings: { ...(msg.seed || {}), on: false } }));
          d.last_seen = new Date().toISOString();
          wallPush();
          return Promise.resolve({});
        }
        case "home_control/wall_set": {
          const d = wallFind(msg.device_id);
          if (!d) return Promise.reject({ code: "not_found", message: "No such wall device" });
          if (msg.name) d.name = msg.name;
          if (msg.settings) d.settings = { ...d.settings, ...msg.settings };
          wallPush();
          return Promise.resolve({ device: wallList().devices.find((x) => x.id === d.id) });
        }
        case "home_control/wall_remove": wall.devices = wall.devices.filter((d) => d.id !== msg.device_id); wallPush(); return Promise.resolve({});
        case "home_control/wall_restore": wall.devices = (msg.devices || []).map((d) => ({ ...d })); wallPush(); return Promise.resolve(wallList());
        // Sharing scenes (the Siri and HomeKit page): a HomeKit Bridge whose list the page changes, and the entities of published live scenes.
        case "home_control/published": return Promise.resolve({ scenes: { ...sharing.published } });
        case "home_control/publish": {
          if (!msg.publish) {
            const gone = sharing.published[msg.scene_id];
            delete sharing.published[msg.scene_id];
            if (gone) { sharing.exposed.delete(gone); delete states[gone]; hass.states = { ...states }; }
            return Promise.resolve({ entity_id: null });
          }
          const id = "scene." + msg.scene_id.replace(/[^a-z0-9_]/g, "_");
          sharing.published[msg.scene_id] = id;
          states[id] = { entity_id: id, state: "unknown", attributes: { friendly_name: msg.scene_id, scene_id: msg.scene_id, live: true }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), context: { id: "pub" } };
          hass.states = { ...states };
          return Promise.resolve({ entity_id: id });
        }
        case "home_control/homekit":
          return Promise.resolve({
            bridges: sharing.made
              ? [
                  {
                    entry_id: "hk1",
                    title: "HASS Bridge",
                    editable: true,
                    exposed: Object.fromEntries(msg.entity_ids.map((id) => [id, sharing.exposed.has(id)])),
                    types: { ...sharing.types },
                    listed: [...sharing.exposed],
                    carries_own_accessories: true,
                    // ?bridge=new shows a bridge that is not paired yet, with a code and no picture (the real one gives a picture of Home Assistant's own).
                    pairing: query.get("bridge") === "new" ? { running: true, paired: false, pin: "031-45-154", qr: null } : { running: true, paired: true, pin: null, qr: null },
                  },
                ]
              : [],
          });
        // What the integration makes for the Home app (?made=0 answers as one from before it, which does not know the commands).
        case "home_control/homekit_accessories": return query.get("made") === "0" ? Promise.reject({ code: "unknown_command" }) : Promise.resolve({ items: sharing.accessories.map((m) => ({ ...m })) });
        case "home_control/homekit_accessory_make": {
          const n = sharing.accessories.length + 1;
          const domain = msg.kind === "number" ? "light" : "switch";
          const made = { id: "acc" + n, kind: msg.kind, name: msg.name, source: msg.source || "", area: msg.area || "", keep_on: !!msg.keep_on, entity_id: domain + ".made_" + n, room: msg.area || ((entities.find((e) => e.entity_id === msg.source) || {}).area_id || ""), found: true };
          sharing.accessories.push(made);
          sharing.exposed.add(made.entity_id);
          sharing.exposed.delete(msg.source);
          states[made.entity_id] = { entity_id: made.entity_id, state: "off", attributes: { friendly_name: msg.name }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), context: { id: "made" } };
          entities.push(reg(made.entity_id, "home_control", made.id, null, { area_id: made.room || null, hidden_by: "integration" }));
          hass.states = { ...states };
          return Promise.resolve({ id: made.id, items: sharing.accessories.map((m) => ({ ...m })) });
        }
        case "home_control/homekit_accessory_change": {
          const made = sharing.accessories.find((m) => m.id === msg.accessory_id);
          if (msg.name !== undefined) made.name = msg.name;
          if (msg.keep_on !== undefined) made.keep_on = msg.keep_on;
          return Promise.resolve({ items: sharing.accessories.map((m) => ({ ...m })) });
        }
        case "home_control/homekit_accessory_delete": {
          const made = sharing.accessories.find((m) => m.id === msg.accessory_id);
          sharing.accessories = sharing.accessories.filter((m) => m !== made);
          sharing.exposed.delete(made.entity_id);
          return Promise.resolve({ items: sharing.accessories.map((m) => ({ ...m })) });
        }
        case "home_control/homekit_create": sharing.made = true; sharing.exposed.clear(); return Promise.resolve({ entry_id: "hk1" });
        case "home_control/tv_home": return Promise.resolve({ calls: { ...sharing.tv } });
        case "home_control/tv_home_set": if (msg.call) sharing.tv[msg.entity_id] = msg.call; else delete sharing.tv[msg.entity_id]; return Promise.resolve({ calls: { ...sharing.tv } });
        case "home_control/homekit_expose": {
          if (!/^(alarm_control_panel|binary_sensor|climate|cover|fan|humidifier|input_boolean|light|lock|media_player|scene|script|sensor|switch|vacuum|valve|water_heater)\./.test(msg.entity_id)) return Promise.reject({ code: "not_supported", message: msg.entity_id + " cannot be shared with HomeKit from here" });
          if (msg.expose) sharing.exposed.add(msg.entity_id); else sharing.exposed.delete(msg.entity_id);
          if (msg.expose && msg.accessory_type) sharing.types[msg.entity_id] = msg.accessory_type; else delete sharing.types[msg.entity_id];
          return Promise.resolve({ changed: true });
        }
        case "home_control/effects_delete": imported = null; return Promise.resolve({ ok: true });
        case "home_control/sync_actions": return Promise.resolve({ rules: syncRules });
        case "home_control/sync_actions_set": {
          if (msg.steps.length) syncRules[msg.trigger] = msg.steps; else delete syncRules[msg.trigger];
          return Promise.resolve({ rules: syncRules });
        }
        case "call_service": {
          calls.push({ domain: msg.domain, service: msg.service, data: msg.service_data, response: true });
          if (msg.domain === "hue_plus" && msg.service === "get_resources") return Promise.resolve({ response: (home && home.hueResources) || resources });

          if (msg.domain === "hue_plus" && msg.service === "import_hue_scene")
            return Promise.resolve({
              response: {
                name: "Arctic aurora", live: true, speed: 0.55, brightness: 200, lights: ["light.desk_lamp", "light.shelf_strip"],
                palette: [{ xy: [0.2072, 0.4525], b: 100 }, { xy: [0.1868, 0.3328], b: 100 }, { xy: [0.1541, 0.0844], b: 100 }],
                states: [{ entity_id: "light.desk_lamp", on: true, brightness: 143, k: 2237 }, { entity_id: "light.shelf_strip", on: false }],
              },
            });
          if (msg.domain === "home_control" && msg.service === "get_library") return Promise.resolve({ response: (home && home.library) || { scenes: [], areas: [], presets: [] } });
          return Promise.resolve({ response: {} });
        }
        default: return Promise.resolve(null);
      }
    },
  };

  // `?latency=150` makes every websocket answer arrive 150 ms late, the way a phone on a slow connection gets them.
  const latency = Number(query.get("latency")) || 0;
  if (latency) {
    const answer = connection.sendMessagePromise;
    connection.sendMessagePromise = (msg) => new Promise((resolve, reject) => setTimeout(() => answer(msg).then(resolve, reject), latency));
  }

  const hass = {
    states,
    services: {
      light: { turn_on: {}, turn_off: {} }, switch: { turn_on: {}, turn_off: {} }, select: { select_option: {} },
      number: { set_value: {} }, button: { press: {} }, scene: { turn_on: {} },  update: { install: {} },
      /* the Home Assistant app on an invented wall tablet: wall mode's brightness commands go to it (and are recorded in __calls) */
      notify: { mobile_app_harness_tablet: {} },
      ...(withSync ? { hue_plus: Object.fromEntries(["get_resources", "set_effect", "set_style", "configure_light", "timed_effect", "signal", "create_routine", "configure_button", "set_streaming_end_state", "stream_colors", "stop_streaming", "trigger_automation", "set_motion_area", "create_motion_area", "set_motion_area_lights", "delete_motion_area", "update_routine", "update_automation", "delete_automation", "set_auto_update", "check_for_update", "install_bridge_update", "set_zigbee_channel", "search_for_devices", "remove_matter_fabric", "revoke_app", "update_entertainment_area", "import_hue_scene", "create_scene", "update_scene", "delete_scene", "create_daily_smart_scene", "set_name"].map((s) => [s, {}])) } : {}),
      home_control: Object.fromEntries(["scene_start", "scene_update", "scene_freeze", "scene_play", "scene_stop", "scene_save", "scene_delete", "area_save", "area_delete", "locate_light", "get_library"].map((s) => [s, {}])),
    },
    config: { unit_system: { temperature: "°C" }, time_zone: "UTC", language: "en", components: [], ...(home ? { ...home.config, components: [] } : {}) },
    user: { id: "u1", name: "Test user", is_admin: query.get("user") !== "guest", is_owner: true },
    locale: query.get("lang") ? { language: query.get("lang"), time_format: "24" } : home && home.locale ? home.locale : { language: "en", time_format: "24" },
    connected: true,
    connection,
    callService(domain, service, data) {
      calls.push({ domain, service, data });
      // The to-do list and the calendar of the Showcase page keep what is added, checked and removed.
      if (domain === "todo" && service === "add_item") todoItems.push({ uid: "t" + (todoItems.length + 10), summary: data.item, status: "needs_action" });
      if (domain === "todo" && service === "update_item") todoItems.forEach((i) => i.uid === data.item && (data.status && (i.status = data.status), data.rename && (i.summary = data.rename)));
      if (domain === "todo" && service === "remove_item") todoItems = todoItems.filter((i) => ![].concat(data.item).includes(i.uid));
      if (domain === "calendar" && service === "create_event") calendarEvents.push({ summary: data.summary, start: data.start_date ? { date: data.start_date } : { dateTime: new Date(data.start_date_time.replace(" ", "T")).toISOString() }, end: {} });
      if (domain === "hue_plus" && service === "set_motion_area" && data.enabled === true) {
        const area = resources.motion_areas.areas.filter((x) => x.id === data.area)[0];
        if (area) area.health = "healthy";
      }
      if (domain === "hue_plus" && service === "create_motion_area")
        resources.motion_areas.areas.push({ id: "ma-" + (resources.motion_areas.areas.length + 1), name: data.name, group: { rid: data.group, rtype: "room" }, participants: [], services: [], health: "not_running", enabled: true });
      // The few states a click should visibly change, so a control can be checked.
      const id = data && data.entity_id;
      const target = typeof id === "string" ? states[id] : null;
      if (target && domain === "switch") target.state = service === "turn_on" ? "on" : service === "turn_off" ? "off" : target.state === "on" ? "off" : "on";
      if (domain === "button" && id === "button.door_answer") states["sensor.door_call_status"] = { ...states["sensor.door_call_status"], state: "call in progress" };
      if (domain === "button" && id === "button.door_hang_up") states["sensor.door_call_status"] = { ...states["sensor.door_call_status"], state: "idle" };
      // A lock follows its commands (a moment later, and it locks itself again after a few seconds), so a slide to unlock can be seen to finish.
      if (target && domain === "lock" && (service === "unlock" || service === "lock")) {
        const set = (state) => () => {
          states[id] = { ...states[id], state };
          hass.states = { ...states };
          document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
        };
        setTimeout(set(service === "unlock" ? "unlocked" : "locked"), 400);
        if (service === "unlock") setTimeout(set("locked"), 7000);
      }
      kitReact(states, domain, service, id, (e, v, a = {}) => (states[e] = { ...states[e], state: String(v), attributes: { ...states[e].attributes, ...a } }));
      if (target && domain === "media_player" && service === "select_source") target.attributes = { ...target.attributes, source: data.source };
      if (target && domain === "media_player" && service === "volume_set") target.attributes = { ...target.attributes, volume_level: data.volume_level };
      // On the Showcase, a command to a remote says where it went, so a remote master's keys can be followed by eye.
      const sent = [].concat(id || data?.config_entry_id || []).join(" ");
      if (/showcase/.test(sent) && ((domain === "remote" && service === "send_command") || domain === "apple_tv" || (domain === "media_player" && /play|volume_mute|turn_/.test(service))))
        window.toast && window.toast(sent.replace(/^(remote|media_player)\./, "") + " ← " + (data.command || data.media_content_id || data.text || service));
      // `?lag=300` makes each light answer a light command 300 ms after the one before it, the way separate integrations do.
      const lag = Number(new URLSearchParams(location.search).get("lag"));
      if (domain === "light" && (service === "turn_on" || service === "turn_off")) {
        // A group helper (a light that lists its lights) passes the command on to them, as the real ones do.
        const members = (e) => (Array.isArray(states[e]?.attributes?.entity_id) ? [e, ...states[e].attributes.entity_id] : [e]);
        [...new Set([].concat(id || []).flatMap(members))].forEach((lid, i) => {
          if (!states[lid]) return;
          setTimeout(() => {
            states[lid] = { ...states[lid], state: service === "turn_on" ? "on" : "off", attributes: { ...states[lid].attributes, ...(service === "turn_on" ? lightChange(data, states[lid].attributes) : {}) } };
            hass.states = { ...states };
            document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
          }, lag * (i + 1));
        });
      }
      if (target && domain === "select" && service === "select_option") target.state = data.option;
      if (target && domain === "number" && service === "set_value") target.state = String(data.value);
      hass.states = { ...states };
      document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
      return Promise.resolve();
    },
    // Home Assistant's "Group" helper of the type light: its configuration and options flows, enough to make, change and delete one.
    callApi(method, path, body) {
      if (/^calendars\//.test(path)) return Promise.resolve(calendarEvents.slice().sort((a, b) => String(a.start.dateTime || a.start.date).localeCompare(String(b.start.dateTime || b.start.date))));
      const flowPath = /^config\/config_entries\/(flow|options\/flow)(?:\/(.+))?$/.exec(path);
      if (flowPath) {
        const options = flowPath[1] === "options/flow";
        const id = flowPath[2];
        if (method === "DELETE") return Promise.resolve({});
        if (!id) {
          if (options) {
            const g = groups[body.handler];
            if (!g) return Promise.reject({ message: "Unknown entry" });
            return Promise.resolve({ type: "form", flow_id: "of-" + body.handler, step_id: "light", data_schema: [
              { name: "entities", type: "select", description: { suggested_value: g.entities } },
              { name: "hide_members", type: "boolean", default: false, description: { suggested_value: g.hide_members } },
              { name: "all", type: "boolean", default: false, description: { suggested_value: g.all } },
            ] });
          }
          return Promise.resolve({ type: "menu", flow_id: "f-1", step_id: "user", menu_options: ["light", "switch"] });
        }
        if (options) {
          const g = groups[id.replace("of-", "")];
          if (!body.entities || !body.entities.length) return Promise.resolve({ type: "form", errors: { base: "At least one light" } });
          Object.assign(g, { entities: body.entities, hide_members: !!body.hide_members, all: !!body.all });
          states[g.entity_id] = { ...states[g.entity_id], state: "on", attributes: { ...states[g.entity_id].attributes, entity_id: g.entities } };
          hass.states = { ...states };
          document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
          return Promise.resolve({ type: "create_entry" });
        }
        if (body.next_step_id) return Promise.resolve({ type: "form", flow_id: id, step_id: body.next_step_id });
        if (!body.name || !body.entities || !body.entities.length) return Promise.resolve({ type: "form", errors: { base: "A name and lights are needed" } });
        const entry = "entry" + (Object.keys(groups).length + 1);
        const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
        const entity_id = "light." + slug;
        groups[entry] = { entity_id, name: body.name, entities: body.entities, hide_members: !!body.hide_members, all: !!body.all };
        states[entity_id] = { entity_id, state: "on", attributes: { friendly_name: body.name, entity_id: body.entities, supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 200 }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), context: {} };
        hass.states = { ...states };
        document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
        return Promise.resolve({ type: "create_entry", result: { entry_id: entry } });
      }
      const entryPath = /^config\/config_entries\/entry\/(.+)$/.exec(path);
      if (entryPath && method === "DELETE") {
        const g = groups[entryPath[1]];
        if (g) {
          delete states[g.entity_id];
          delete groups[entryPath[1]];
          hass.states = { ...states };
          document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
        }
        return Promise.resolve({ require_restart: false });
      }
      return Promise.resolve({});
    },
    // The forecasts again, to everyone subscribed (after the sky control changed a reading); how many subscriptions are open.
    pushForecast() {
      forecastSubs.forEach((sub) => sub.callback({ type: sub.msg.forecast_type, forecast: forecastFor(sub.msg.entity_id, sub.msg.forecast_type) }));
    },
    setHourPrecipitation(mm) {
      hourPrecip = mm;
      hass.pushForecast();
    },
    forecastSubscriptions() {
      return forecastSubs.size;
    },
    // Sets a state (and merges attributes) in the harness's own states, so a later service call does not put the old one back.
    setState(id, state, attributes = {}) {
      states[id] = { ...states[id], ...(state === null ? {} : { state }), attributes: { ...states[id].attributes, ...attributes } };
      hass.states = { ...states };
      document.querySelector("dashboard-panel") && (document.querySelector("dashboard-panel").hass = hass);
    },
  };
  if (home && home.services) hass.services = { ...hass.services, ...home.services };
  return hass;
}
