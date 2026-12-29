/* The outline of the Hue wordmark (a trademark of Signify, used to name the product the pages are for), given to the pages for the Hue button of a switch. */
var HUE_LOGO_PATH = "M140.996 642.255H188.335V551.582H140.996V642.255ZM313.16 642.255H360.499V551.582H313.16V642.255ZM569.33 551.582C568.878 562.284 566.62 571.646 562.617 579.383C558.071 588.203 551.297 595.037 542.492 599.718C533.717 604.384 522.067 606.763 507.827 606.763C493.618 606.763 481.968 604.384 473.178 599.718C464.372 595.037 457.599 588.203 453.053 579.383C449.065 571.646 446.807 562.284 446.325 551.582H398.927C399.122 570.818 403.126 587.601 410.833 601.464C418.75 615.658 430.852 626.887 446.807 634.789C462.792 642.722 483.323 646.741 507.827 646.741C532.347 646.741 552.878 642.722 568.878 634.789C584.833 626.887 596.92 615.658 604.822 601.464C612.544 587.601 616.548 570.818 616.759 551.582H569.33ZM398.927 514.554H446.25V429.706H398.927V514.554ZM569.435 514.554H616.774V429.706H569.435V514.554ZM704.21 513.034C713.407 482.268 742.126 463.152 779.184 463.152C820.065 463.152 848.197 488.695 851.78 513.38L852.186 516.195H703.277L704.21 513.034ZM660.74 515.502L660.62 516.165H640.059C639.081 521.719 638.569 527.393 638.569 533.038C638.569 538.682 639.081 544.372 640.059 549.941H659.596L659.702 550.634C666.731 608.117 715.725 646.741 781.623 646.741C839.512 646.741 875.502 615.703 889.018 588.76L849.763 574.476C836.201 595.714 810.778 608.388 781.623 608.388C739.974 608.388 708.756 585.825 702.118 550.905L701.938 549.941L895.867 549.64V533.309C895.867 469.895 848.89 425.612 781.623 425.612C719.443 425.612 670.855 461.737 660.74 515.502ZM140.996 379.117V514.554H190.653C197.757 485.082 219.944 468.856 253.178 468.856C284.185 468.856 304.731 485.082 311.143 514.554H360.032C355.697 458.847 321.439 425.612 268.291 425.612C235.838 425.612 207.225 437.247 189.749 457.552L188.319 459.223V351.18C169.143 356.117 152.375 366.006 140.996 379.117Z";

/* Hue Plus in the dashboard: its pages in Settings (the bridge, lights, switches, MotionAware areas, entertainment areas, updates and more), the entertainment areas in the
 area editor, and the Hue effects page's data. They are built into Home Control (decision D-51) and loaded for administrators only when the Hue Plus integration is
 loaded; they use the dashboard only through `window.HomeControl` (the plugin API, version 1) and Hue Plus only through its entities and actions.
 Built by scripts/build_hueplus.py from frontend/hueplus/src; edit those files, not this one. */
(function () {
  var HC = window.HomeControl;
  if (!HC || HC.version !== 1) return; /* a dashboard that has no plugin API, or another version of it */

  /* The dashboard's functions, under the names the sources use. */
  var H = HC.hass,
    A = HC.attrs,
    V_ = HC.state,
    isOn = HC.isOn,
    reg = HC.registry,
    call = HC.call,
    callRaw = HC.callRaw,
    toggleEnt = HC.toggle,
    toast = HC.toast,
    refresh = HC.refresh,
    mk = HC.el,
    svg = hpIcon,
    pill = HC.row,
    cntS = HC.count,
    confirmDlg = HC.confirm,
    showPopup = HC.open,
    popBack = HC.back,
    closeLayer = HC.closeLayer,
    guardUnsaved = HC.guard,
    _T = HC.t,
    eaRoomLights = HC.areas.roomLights,
    eaClamp = HC.areas.clamp,
    eaIdentifyOff = HC.areas.identifyOff,
    attachSlide = HC.ui.attachSlide,
    briControl = HC.ui.briControl,
    callLive = HC.ui.callLive,
    cap = HC.ui.cap,
    closeSheet = HC.ui.closeSheet,
    cssRgb = HC.ui.cssRgb,
    cssToRgb = HC.ui.cssToRgb,
    deviceGet = HC.ui.deviceGet,
    deviceSet = HC.ui.deviceSet,
    dom = HC.ui.dom,
    dropRow = HC.ui.dropRow,
    ic = HC.ui.ic,
    inkRow = HC.ui.inkRow,
    kelvinRgb = HC.ui.kelvinRgb,
    lightMembers = HC.ui.lightMembers,
    liveStopOn = HC.ui.liveStopOn,
    liveXyRgb = HC.ui.liveXyRgb,
    pinPop = HC.ui.pinPop,
    pop = HC.ui.pop,
    sep = HC.ui.sep,
    sliderRow = HC.ui.sliderRow,
    switchPill = HC.ui.switchPill,
    roomById = HC.room,
    serviceResponse = HC.serviceResponse,
    sceneEntHidden = HC.scenes.hidden,
    sceneEntSetHidden = HC.scenes.setHidden,
    importLiveScene = HC.scenes.importFrom,
    editLights = HC.scenes.editLights,
    syncActions = HC.syncActions,
    openMenu = HC.ui.openMenu;

  /* An icon: this plugin's own when Home Control has none of that name, else the dashboard's. */
  function hpIcon(name) {
    var extra = HP_EXTRA_ICONS[name];
    if (!extra) return HC.icon(name);
    return extra.indexOf("<!--f-->") === 0 ? "<svg class='fl' viewBox='0 0 24 24'>" + extra.slice(8) + "</svg>" : "<svg viewBox='0 0 24 24'>" + extra + "</svg>";
  }

  /* What the dashboard keeps in variables is read when it is needed. */
  function isAdmin() {
    return HC.isAdmin;
  }
  function isEditing() {
    return HC.editing();
  }
  function pageFill() {
    return HC.ui.pageFill;
  }
  function currentSheet() {
    return HC.sheet;
  }
  function setPopGuard(value) {
    HC.popGuard = value;
  }
  function areaEditor() {
    return HC.areas.editor;
  }
  function rebuildArea() {
    HC.areas.rebuild();
  }
  function openArea(room, area, seed) {
    return HC.areas.open(room, area, seed);
  }
  function openExternalArea(plugin, draft, extra) {
    return HC.areas.openExternal(plugin, draft, extra);
  }

/* The text of this plugin's pages (the dashboard adds it to its own table when the plugin starts). */

var PLUGIN_STRINGS = {
  "hc_sensors": "Sensors",
  "dv_syncing": "Syncing",
  "hrw_icon": "Icon",
  "hrw_a_living_room": "Living room",
  "hrw_a_bedroom": "Bedroom",
  "hrw_a_kitchen": "Kitchen",
  "hrw_a_dining": "Dining",
  "hrw_a_bathroom": "Bathroom",
  "hrw_a_office": "Office",
  "hrw_a_kids_bedroom": "Kids bedroom",
  "hrw_a_guest_room": "Guest room",
  "hrw_a_nursery": "Nursery",
  "hrw_a_hallway": "Hallway",
  "hrw_a_front_door": "Front door",
  "hrw_a_staircase": "Staircase",
  "hrw_a_toilet": "Toilet",
  "hrw_a_lounge": "Lounge",
  "hrw_a_tv": "TV",
  "hrw_a_recreation": "Recreation",
  "hrw_a_man_cave": "Man cave",
  "hrw_a_computer": "Computer",
  "hrw_a_studio": "Studio",
  "hrw_a_music": "Music",
  "hrw_a_reading": "Reading",
  "hrw_a_gym": "Gym",
  "hrw_a_closet": "Closet",
  "hrw_a_storage": "Storage",
  "hrw_a_laundry_room": "Laundry room",
  "hrw_a_garage": "Garage",
  "hrw_a_driveway": "Driveway",
  "hrw_a_carport": "Carport",
  "hrw_a_garden": "Garden",
  "hrw_a_terrace": "Terrace",
  "hrw_a_balcony": "Balcony",
  "hrw_a_porch": "Porch",
  "hrw_a_barbecue": "Barbecue",
  "hrw_a_pool": "Pool",
  "hrw_a_home": "Home",
  "hrw_a_downstairs": "Downstairs",
  "hrw_a_upstairs": "Upstairs",
  "hrw_a_top_floor": "Top floor",
  "hrw_a_attic": "Attic",
  "hrw_a_other": "Other",
  "ct_opened": "Sensor opened",
  "ct_closed": "Sensor closed",
  "ct_open_hint": "Set the behavior you want to occur when the Contact sensor opens",
  "ct_open_hint_bold": "Contact sensor opens",
  "ct_what_next": "What happens next?",
  "ct_after_set_time": "After set time",
  "ct_after": "After\u2026",
  "ct_minute": "minute",
  "ct_minutes": "minutes",
  "ct_open_timeout": "Open state time-out",
  "ct_duration": "Duration",
  "ct_disabled": "Disabled",
  "ct_timeout_hint_bold": "Sensor closed",
  "ct_timeout_hint": "Set a time-out behavior if the sensor is placed on something that may occasionally stay open. After this duration of time, the lights will go to the Sensor closed setting.",
  "ct_my_scenes": "My scenes",
  "ct_suggestions": "Suggestions",
  "ct_bright": "Bright",
  "ct_last_on_state": "Last on state",
  "ct_entire_zone": "Entire Zone",
  "ct_set_in_app": "This sensor's automation has settings this page does not know, so it is left as it is. Change it in the Hue app.",
  "dv_device": "Device",
  "dv_readings": "Readings",
  "dv_battery": "Battery",
  "dv_on": "On",
  "dv_off": "Off",
  "dv_open": "Open",
  "dv_closed": "Closed",
  "dv_motion": "Motion",
  "dv_no_motion": "No motion",
  "dv_tampered": "Tampered",
  "dv_not_tampered": "Not tampered",
  "dv_unreachable": "Not reachable",
  "dv_t_contact": "Contact",
  "dv_t_tamper": "Tamper",
  "dv_t_motion": "Motion",
  "dv_t_camera_motion": "Camera motion",
  "dv_t_temperature": "Temperature",
  "dv_t_light_level": "Light level",
  "dv_t_button": "Button",
  "dv_t_relative_rotary": "Dial",
  "app_k_contact": "Contact sensors",
  "app_k_accessory": "Switches",
  "scene_kind_plugin": "Hue scene",
  "scene_source_plugin": "Hue scenes of these lights' areas",
  "scene_source_plugin_sub": "Scenes made on the bridge",
  "hn_add_a_scene_hint": "Browse, customize, or create scenes to save to this Room",
  "hn_choose_your_lights": "Choose your lights",
  "hn_zones": "Zones",
  "hn_rooms": "Rooms",
  "hn_choose_hint": "Choose a room or zone. A scene sets every light of it; in the light popup you can set any light you want dark to off. For only some lights, make a zone of them.",
  "hn_choose_a_room": "Choose a room or zone",
  "hn_couldn_t_read_the_hue_bridge": "Couldn’t read the Hue bridge",
  "hn_hue_scene": "Hue scene",
  "hn_hue_scene_sub": "Made on the bridge, as in the Hue app",
  "hn_no_hue_room": "Hue Plus has no room or zone to make a scene in.",
  "hn_add_a_scene": "Add a scene",
  "hn_custom_scene": "Custom scene",
  "hn_custom_scene_sub": "Set the lights, then save",
  "hn_save_current": "Save current settings",
  "hn_save_current_sub": "The lights as they are now",
  "hn_all_day": "All-day scene",
  "hn_all_day_sub": "Scenes by time of day",
  "hn_from_photo": "Color palette from photo",
  "hn_from_photo_sub": "Colours taken from a picture",
  "hn_name_your_scene": "Name your scene",
  "hn_name_of_the_scene": "Name of the scene",
  "hn_next": "Next",
  "hn_give_it_a_name": "Give the scene a name",
  "hn_scene_saved": "Scene saved: ",
  "hn_couldn_t_save_the_scene": "Couldn’t save the scene to the bridge",
  "hn_no_hue_lights_here": "There are no Hue lights here to make a scene of",
  "hn_make_a_scene_first": "Make a scene for this room first: an all-day scene uses scenes of the room",
  "hn_all_day_scene": "All-day scene",
  "hn_all_day_hint": "Each time starts its scene and keeps it until the next time.",
  "hn_pick_a_day": "Pick at least one day",
  "hn_save": "Save",
  "hn_day_sun": "S",
  "hn_day_mon": "M",
  "hn_day_tue": "T",
  "hn_day_wed": "W",
  "hn_day_thu": "T",
  "hn_day_fri": "F",
  "hn_day_sat": "S",
  "hn_photo_hint": "Pick a photo: its colours go to the lights, and you can change them before saving.",
  "hn_choose_a_photo": "Choose a photo",
  "hn_use_these_colours": "Use these colours",
  "hn_no_colours_in_that_photo": "No colours found in that photo",
  "hn_couldn_t_open_that_photo": "Couldn’t open that photo",
  "hn_change_the_lights": "Change the lights",
  "hn_change_the_lights_sub": "Set them in the light popup, then save to the bridge",
  "hn_rename": "Rename",
  "hn_delete_scene": "Delete scene",
  "hn_scene_deleted": "Scene deleted from the bridge",
  "a_copy_you_can_edit_and_place_on_your_lights": "A copy you can edit and place on your lights",
  "a_copy_you_can_edit_with_the_lights_as_it_sets_them": "A copy you can edit, with the lights as the scene sets them",
  "an_entertainment_area_of_the_bridge": "An entertainment area of the bridge",
  "automatic_update_time": "Automatic update time",
  "automatic_updates": "Automatic updates",
  "check_for_an_update": "Check for an update",
  "copies_its_colours_and_speed": "Copies its colours and speed",
  "copies_what_it_sets_each_light_to": "Copies what it sets each light to",
  "couldn_t_read_that_scene_from_the_hue_bridge": "Couldn’t read that scene from the Hue bridge",
  "couldn_t_read_the_hue_bridge": "Couldn’t read the Hue bridge",
  "delete_this_motion_area": "Delete this motion area from the bridge?",
  "delete_this_routine_from_the_bridge": "Delete this routine from the bridge?",
  "disconnect_this_matter_app_from_the_bridge": "Disconnect this Matter app from the bridge?",
  "end_last_state": "Last on state",
  "end_off": "Off",
  "end_pause": "Pause on last light",
  "end_n_bright": "Bright",
  "end_n_dimmed": "Dimmed",
  "end_n_nightlight": "Nightlight",
  "end_n_relax": "Relax",
  "end_n_read": "Read",
  "end_n_concentrate": "Concentrate",
  "end_n_energize": "Energize",
  "end_row_last_state": "Last on",
  "end_row_pause": "Pause",
  "end_row_off": "Off",
  "end_row_scene": "Scene",
  "entertainment_area": "Entertainment area",
  "entertainment_areas": "Entertainment areas",
  "experimental_not_yet_tried_on_a_real_bridge": "Experimental: not yet tried on a real bridge",
  "experimental_only_the_last_state_has_been_seen_on_a_real_bridge": "Experimental: only “last state” has been seen on a real bridge",
  "fn_decorative": "For decoration",
  "fn_functional": "Everyday light",
  "fn_mixed": "Both",
  "hdmi_input": "HDMI input",
  "hdmi_signal": "HDMI signal",
  "hide_this_scene": "Hide this scene",
  "hm_a_cycle_needs_two_scenes": "A cycle needs at least two scenes",
  "hm_a_time_based_light_needs_two_times": "A time-based light needs at least two times",
  "hm_add_a_scene": "Add a scene",
  "hm_add_a_time": "Add a time",
  "hm_advanced": "Advanced",
  "hm_applications": "Applications",
  "hm_auto": "Auto",
  "hm_behavior": "Behavior",
  "hm_bridges": "Bridges",
  "hm_brighten": "Brighten",
  "hm_brighten_sub": "Your lights will brighten incrementally each time you press the button",
  "hm_brightness_balance": "Brightness balance",
  "hm_button": "button",
  "hm_button_label": "Button",
  "hm_buttons": "Buttons",
  "hm_connected": "Connected",
  "hm_cycle_timeout_note": "If this many seconds pass between presses, the next press starts the cycle again.",
  "hm_delete": "Delete",
  "hm_device_info": "Device info",
  "hm_devices": "Devices",
  "hm_dial": "dial",
  "hm_dials": "dials",
  "hm_dim": "Dim",
  "hm_dim_sub": "Your lights will dim incrementally each time you press the button until minimum brightness is reached",
  "hm_do_nothing": "Do nothing",
  "hm_do_nothing_sub": "The press does nothing",
  "hm_done": "Done",
  "hm_eighth": "Eighth",
  "hm_enabled": "Enabled",
  "hm_end_ask_1": "What should the lights do when you ",
  "hm_end_ask_2": "stop syncing",
  "hm_end_ask_3": " with entertainment?",
  "hm_end_defaults": "Defaults",
  "hm_end_recipes": "Light recipes",
  "hm_entire_home_off": "Entire home off",
  "hm_entire_home_off_sub": "All lights in your home turn off",
  "hm_everything_is_up_to_date": "Everything is up to date",
  "hm_experimental_buttons": "Experimental: changing a button writes to the bridge's automation of this switch and has not been tried on a real dimmer.",
  "hm_fifth": "Fifth",
  "hm_first": "First",
  "hm_fn_decorative": "Accent and mood lighting",
  "hm_fn_functional": "Lighting you rely on to see",
  "hm_fn_mixed": "Both",
  "hm_forward": "Forward",
  "hm_fourth": "Fourth",
  "hm_function": "Function",
  "hm_general": "General",
  "hm_horizontal": "Horizontal",
  "hm_how_you_use_this_light": "How you use this light",
  "hm_id": "ID",
  "hm_in_this_home": "In this home",
  "hm_info": "Info",
  "hm_kind_brighten": "Brighten",
  "hm_kind_cycle": "Scene cycle",
  "hm_kind_dim": "Dim",
  "hm_kind_nothing": "Nothing",
  "hm_kind_off": "Lights off",
  "hm_kind_scene": "Single scene",
  "hm_kind_time": "Time-based light",
  "hm_last_press": "Last press",
  "hm_last_used": "Last used",
  "hm_light": "light",
  "hm_light_behavior_at_power_on": "Light behavior at power on",
  "hm_light_placement": "Light placement",
  "hm_lights": "lights",
  "hm_lights_and_smart_plugs": "Lights & smart plugs",
  "hm_lights_brighten_or_dim": "Lights brighten or dim",
  "hm_lights_label": "Lights",
  "hm_lights_off": "Lights off",
  "hm_lights_off_sub": "The lights turn off",
  "hm_lights_turn_off": "Lights turn off",
  "hm_lights_turn_on": "Lights turn on",
  "hm_linked_to_hue": "Linked to Hue",
  "hm_long_press": "Long press",
  "hm_manual": "Manual",
  "hm_matter_and_linked_apps": "Matter and linked apps",
  "hm_matter_pairing_code_note": "To add the bridge to another app you need a Matter pairing code. Hue Plus cannot make one yet: use the Hue app, Settings, Smart home.",
  "hm_min": "min",
  "hm_motionaware_areas": "MotionAware areas",
  "hm_move_earlier": "Move earlier",
  "hm_move_later": "Move later",
  "hm_ninth": "Ninth",
  "hm_nothing_happens": "Nothing happens",
  "hm_nothing_set": "Nothing set",
  "hm_order": "Order",
  "hm_performance": "Performance",
  "sa_title": "When sync starts",
  "sa_about": "Choose what the lights outside this area do while anything syncs on it. When the sync stops they go back to how they were.",
  "sa_needs_sensor": "This needs the Devices module of Hue Plus: its sensor says when the area is being synced.",
  "sa_leave": "Left as it is",
  "sa_off": "Off",
  "sa_on": "On",
  "sa_colour": "Colour",
  "sa_scene": "Scene",
  "sa_live": "Live scene",
  "sa_choose_all": "Select all",
  "sa_choose_none": "Select none",
  "sa_chosen": "Selected",
  "sa_no_live": "There are no live scenes yet",
  "sa_other_rooms": "Show lights of other rooms",
  "sa_do_leave": "Leave",
  "sa_do_off": "Off",
  "sa_do_on": "On",
  "sa_do_colour": "Colour",
  "sa_do_scene": "Scene",
  "sa_do_live": "Live",
  "sa_not_saved": "Couldn't save",
  "hm_pick_a_scene": "Pick a scene",
  "hm_pick_a_time": "Pick a time",
  "hm_power_on": "Power on",
  "hm_press": "Press",
  "hm_press_set": "press set",
  "hm_press_word": "press",
  "hm_presses_set": "presses set",
  "hm_pw_tip": "Tip: Select what the light should do when powered on by a classic light switch or after a power outage.",
  "hm_pw_custom": "Custom",
  "hm_pw_custom_sub": "Choose color and brightness",
  "hm_pw_last_on_state": "Last on",
  "hm_pw_last_on_state_sub": "Last-used color and brightness",
  "hm_pw_powerfail": "Power loss recovery",
  "hm_pw_powerfail_sub": "Stays off or turns back on",
  "hm_pw_safety": "Default",
  "hm_pw_safety_sub": "Warm white, full brightness",
  "hm_remove_from_the_cycle": "Remove from the cycle",
  "hm_remove_this_time": "Remove this time",
  "hm_reversed": "Reversed",
  "hm_room": "Room",
  "hm_saved_to_the_bridge": "Saved to the bridge",
  "hm_scene": "scene",
  "hm_scene_cycle": "Scene cycle",
  "hm_scene_cycle_sub": "Your lights will cycle through selected scenes each time you press the button",
  "hm_scenes": "scenes",
  "hm_sec": "s",
  "hm_second": "Second",
  "hm_selected_lights": "Selected lights",
  "hm_settings": "Settings",
  "hm_seventh": "Seventh",
  "hm_single_scene": "Single scene",
  "hm_single_scene_sub": "Your lights will always display the same scene when you press the button",
  "hm_sixth": "Sixth",
  "hm_smart_home": "Smart home",
  "hm_smart_on_off": "Smart on/off",
  "hm_smart_on_off_note": "With smart on/off the button turns the lights on and off. Pressing again within the time before the cycle restarts goes to the next scene; after the last scene the next press turns the lights off.",
  "hm_software": "Software",
  "hm_software_update": "Software update",
  "hm_status": "Status",
  "hm_switch": "switch",
  "hm_switch_one": "Switch",
  "hm_switches": "Switches",
  "hm_switches_n": "switches",
  "hm_tap_an_app_to_remove_its_access": "Tap an app to take its access to the bridge away.",
  "hm_tenth": "Tenth",
  "hm_the_bridge_did_not_accept_this": "The bridge did not accept this",
  "hm_the_bridge_picks": "The bridge picks which light streams",
  "hm_the_hue_apps_own_times": "The Hue app's own times: Energize, Concentrate, Read, Relax, Nightlight",
  "hm_the_whole_home": "Entire home",
  "hpk_my_entire_home": "My entire home",
  "hpk_entire_room": "Entire Room selected",
  "hpk_entire_zone": "Entire Zone selected",
  "hpk_select_lights_for": "Select the Rooms, Zones, or lights that you want to control with the",
  "hpk_this_button": "button",
  "hpk_choose_lights": "Choose the lights",
  "hpk_recommended": "Recommended",
  "hpk_of": "of",
  "hpk_lights_selected": "lights selected",
  "hpk_select_lights_for_automation": "Select the Rooms, Zones, or lights that this automation should control.",
  "hm_third": "Third",
  "hm_this_area_is_on_the_bridge": "The bridge's own area: saving writes it to the bridge",
  "hm_this_light_streams": "This light streams for the area",
  "hm_time": "time",
  "hm_time_title": "Time",
  "hm_scene_title": "Scene",
  "hm_time_based_light": "Time-based light",
  "hm_time_based_light_sub": "Your lights will mimic natural light based on the time of day or a custom schedule",
  "hm_time_based_note": "The lights show the scene of the latest time that has passed. Pressing again within the time before it restarts goes to the next one.",
  "hm_time_zone": "Time zone",
  "hm_timed_effects": "Timed effects",
  "hm_times": "times",
  "hm_two_times_cannot_be_the_same": "Two times cannot be the same",
  "hm_unknown_scene": "A scene that is gone",
  "hm_unreachable": "Not reachable",
  "hm_updates_are_installed_at_this_time": "Updates are installed automatically at this time.",
  "hm_use_the_default_schedule": "Use the default schedule",
  "hm_vertical": "Vertical",
  "hm_what_the_buttons_do_note": "What the buttons do is set in the Hue app. Here you see which presses have something to do.",
  "hm_when_sync_stops": "When sync stops",
  "hm_where_the_lights_are_in_the_room": "Where the lights are in the room",
  "hp_no_effect": "Stop it",
  "hp_sunrise": "Start a sunrise",
  "hp_sunset": "Start a sunset",
  "hue_bridge": "Hue bridge",
  "hue_light": "Hue light",
  "hue_lights": "Hue lights",
  "hue_play_hdmi_sync_box": "Hue Play HDMI Sync Box",
  "identify": "Identify",
  "import_a_classic_scene_from_hue": "Import a classic scene from Hue",
  "import_a_live_scene_from_hue": "Import a live scene from Hue",
  "import_as_a_classic_scene": "Import as a classic scene",
  "import_as_a_live_scene": "Import as a live scene",
  "import_from_the_hue_bridge": "Import from the Hue bridge",
  "importing_a_hue_scene_needs_hue_plus": "Importing a Hue scene needs Hue Plus",
  "install_this_update": "Install this update?",
  "intensity": "Intensity",
  "internet": "Internet",
  "light_delay": "Light delay",
  "light_setup": "Light setup",
  "linear": "Linear",
  "lowest_brightness": "Lowest brightness",
  "matter": "Matter",
  "mirrored": "Mirrored",
  "motion_area": "Motion area",
  "motion_areas": "Motion areas",
  "mounting_direction": "Mounting direction",
  "no_hue_lights_in_this_area": "No Hue lights in this area",
  "no_hue_scenes_found": "No Hue scenes found",
  "no_motion_areas": "No motion areas",
  "no_static_hue_scenes_found": "No static Hue scenes found",
  "none_of_its_lights_are_in_this_room": "None of its lights are in this room",
  "not_set_up": "Not set up",
  "nothing_connected": "Nothing connected",
  "orientation": "Orientation",
  "playing_on": "Playing on",
  "read_from_the_hue_bridge": "Read from the Hue bridge",
  "routine": "Routine",
  "routines_and_automations": "Routines and automations",
  "scattered": "Scattered",
  "search_for_new_devices": "Search for new devices",
  "segment_order": "Segment order",
  "segmented": "Segmented",
  "send_to_the_hue_bridge": "Send to the Hue bridge",
  "sent_to_the_hue_bridge": "Sent to the Hue bridge",
  "set_up": "Set up",
  "show_red_for_5_seconds": "Show red for 5 seconds",
  "show_this_scene": "Show this scene",
  "spotify_sync": "Spotify sync",
  "stay_here": "stay here",
  "stop_streaming": "Stop streaming",
  "sync": "Sync",
  "take_this_app_s_access_away_it_can_no_longer_use_the_bridge": "Take this app’s access away? It can no longer use the bridge.",
  "takes_the_positions_of_its_lights": "Takes the positions of its lights",
  "turn_the_colours_around": "Turn the colours around",
  "up_to_date": "Up to date",
  "update_available": "Update available",
  "update_available_2": "update available",
  "updates_available": "updates available",
  "zones": "zones",
  "hw_new_automation": "New automation",
  "hw_what_kind_of_automation": "What kind of automation do you want to create?",
  "hw_what_kind_of_automation_sub": "Start with some quick and easy templates.",
  "hw_wake_up": "Wake up with light",
  "hw_wake_up_sub": "Gradually brighten selected lights in the morning.",
  "hw_go_to_sleep": "Go to sleep",
  "hw_go_to_sleep_sub": "Let selected lights slowly dim until they turn off.",
  "hw_coming_home": "Coming home",
  "hw_coming_home_sub": "Set your lights to turn on automatically when you near your house.",
  "hw_leaving_home": "Leaving home",
  "hw_leaving_home_sub": "Set your lights to turn off automatically when you leave your house.",
  "hw_timer": "Timer",
  "hw_timer_sub": "Signal the end of a set amount of time with light.",
  "hw_lighting_schedule": "Lighting schedule",
  "hw_lighting_schedule_sub": "Automate your lights to go on, off, or to a certain scene throughout the day.",
  "hw_choose_your_settings": "Choose your settings",
  "hw_when_do_you_want_to_wake_up": "When do you want to wake up?",
  "hw_when_do_you_want_to_go_to_sleep": "When do you want to go to sleep?",
  "hw_when_do_you_want_to_schedule": "When do you want to schedule this automation?",
  "hw_start_at": "Start at",
  "hw_end_at": "End at",
  "hw_fade_duration": "Fade duration",
  "hw_repeat": "Repeat",
  "hw_extra_options": "Extra options",
  "hw_randomize_times": "Randomize times",
  "hw_randomize_times_hint": "The times shift by up to this long.",
  "hw_no": "No",
  "hw_h": "h",
  "hw_hours": "hours",
  "hw_day_monday": "M",
  "hw_day_tuesday": "T",
  "hw_day_wednesday": "W",
  "hw_day_thursday": "T",
  "hw_day_friday": "F",
  "hw_day_saturday": "S",
  "hw_day_sunday": "S",
  "hw_day_long_monday": "Monday",
  "hw_day_long_tuesday": "Tuesday",
  "hw_day_long_wednesday": "Wednesday",
  "hw_day_long_thursday": "Thursday",
  "hw_day_long_friday": "Friday",
  "hw_day_long_saturday": "Saturday",
  "hw_day_long_sunday": "Sunday",
  "hw_style": "Style",
  "hw_style_sunrise": "Sunrise",
  "hw_style_sunset": "Sunset",
  "hw_style_basic_up": "Transition to bright",
  "hw_style_basic_down": "Transition to dark",
  "hw_sunrise_hint": "Sunrise is recommended for gradient lights.",
  "hw_sunset_hint": "Sunset is recommended for gradient lights.",
  "hw_maximum_brightness": "Maximum brightness",
  "hw_turn_lights_off": "Turn lights off",
  "hw_turn_lights_off_hint": "The lights switch off this long after the wake-up ends.",
  "hw_end_with": "End with",
  "hw_lights_off": "Lights off",
  "hw_what_should_your_lights_do": "What should your lights do?",
  "hw_no_scenes_here": "This room or zone has no scenes.",
  "hw_how_long_should_your_timer_last": "How long should your timer last?",
  "hw_a_timer_needs_a_minute": "A timer lasts at least a minute",
  "hw_choose_a_day": "Choose at least one day",
  "hw_name_your_automation": "Name your automation",
  "hw_name": "Name",
  "hw_give_it_a_name": "Give it a name",
  "hw_save": "Save",
  "hw_edit_settings": "Edit settings",
  "hw_edit_automation": "Edit automation",
  "hw_clear": "Clear",
  "hw_lights_will_start": "Lights will start brightening at",
  "hw_with_a_fade_duration_of": "with a fade duration of",
  "hw_fade_for": "FADE FOR",
  "hw_minutes_word": "minutes",
  "hw_start_at_upper": "START AT",
  "hw_edit_lights": "Edit lights",
  "hw_when_label": "Time",
  "hw_choose": "Choose",
  "hw_couldn_t_save_the_automation": "Couldn’t save the automation to the bridge",
  "hm_motionaware_area": "MotionAware area",
  "hmw_create_a_motionaware_area": "Create a MotionAware area",
  "hmw_intro_1": "Turn your devices into motion sensors. By selecting 3 or 4 devices in a room, you can create a MotionAware area.",
  "hmw_intro_2": "This area can be customized to control lights and other devices on your bridge. The MotionAware area can easily be deleted from its settings.",
  "hmw_create_area": "Create area",
  "hmw_before_you_choose_devices": "Before you choose devices…",
  "hmw_tip1_1": "High-traffic areas such as doorways, seating areas, and paths that people usually move through should be within the MotionAware area.",
  "hmw_tip2_1": "Ideally, devices should be 1–7 metres (3–23 feet) apart and at varying heights (for example a ceiling light, a floor lamp and a table lamp).",
  "hmw_tip2_2": "Devices should not be separated by a wall or in a straight line, and must remain powered for the MotionAware area to detect you properly.",
  "hmw_tip3_1": "MotionAware areas should create a shape that covers as much of the space as possible, from the floor to the ceiling.",
  "hmw_tip3_2": "This shape is where motion will be detected.",
  "hmw_where_are_the_lights": "Where are the lights that you want to detect motion?",
  "hmw_device_selected": "device selected",
  "hmw_devices_selected": "devices selected",
  "hmw_choose_what_it_does": "Choose what your area does",
  "hmw_name_hint": "Be specific! The name you choose is the one you’ll see in notifications and in the app. You can always change it later.",
  "hmw_where_hint": "MotionAware areas require at least 3 devices. Outdoor spaces are not recommended.",
  "hmw_where_hint_2": "Some of your devices may not be currently compatible with Hue MotionAware™, e.g. they have outdated software.",
  "hmw_available_device": "available device",
  "hmw_available_devices": "available devices",
  "hmw_needs_three": "This room has fewer than three compatible devices",
  "hmw_choose_devices": "Choose devices",
  "hmw_choose_devices_hint": "Your MotionAware area can use 3 or 4 devices. Only compatible devices are listed here.",
  "hmw_three_or_four": "Choose three or four devices",
  "hmw_name_your_area": "Name your MotionAware area",
  "hmw_couldn_t_create_the_area": "Couldn’t create the area on the bridge",
  "hmw_area_created": "Area created",
  "hmw_area_created_sub": "Now you’ll choose what happens when your MotionAware area detects something.",
  "hmw_which_lights": "Which lights should turn on when motion is detected?",
  "hmw_which_lights_hint": "You can select up to three rooms or one zone.",
  "hmw_three_rooms": "Up to three rooms, or one zone",
  "hmw_success": "Success! Your MotionAware area is ready to use",
  "hmw_default_settings": "Your MotionAware area will have these default settings. You can adjust them later in Settings, MotionAware areas, or customize them now.",
  "hmw_no_default_scenes": "These rooms don’t have the scenes Concentrate, Read and Nightlight, so choose the times and scenes yourself.",
  "hmw_customize": "Customize",
  "hmw_add_a_time": "Add at least one time",
  "hmw_control_lights": "Control lights",
  "hmw_control_lights_hint": "From each time, motion turns the lights on with its scene. After the minutes without motion, the lights switch off.",
  "hmw_lights_off_after": "Lights off after no motion for",
  "hmw_stay_on": "Stay on",
  "hmw_couldn_t_save": "Couldn’t save to the bridge",
  "hmw_health_healthy": "Healthy",
  "hmw_health_unhealthy": "Unhealthy",
  "hmw_health_degraded": "Degraded",
  "hmw_health_recovering": "Recovering",
  "hmw_health_unrecoverable": "Unrecoverable",
  "hmw_health_not_running": "Not running",
  "hmw_health_unknown": "Unknown",
  "hmw_name": "Name",
  "hmw_what_it_does": "What it does",
  "hmw_nothing_set": "Nothing set",
  "hmw_time_n": "time",
  "hmw_times_n": "times",
  "hmw_general_settings": "General settings",
  "hmw_motion_sensitive_devices": "Motion-sensitive devices",
  "hmw_motion_sensitivity": "Motion sensitivity",
  "hmw_daylight_settings": "Daylight settings",
  "hmw_disabled": "Disabled",
  "hmw_low": "Low",
  "hmw_medium": "Medium",
  "hmw_high": "High",
  "hmw_level": "Level",
  "hw_name_wake_up": "Wake up",
  "hw_name_go_to_sleep": "Go to sleep",
  "hw_name_coming_home": "Coming home",
  "hw_name_leaving_home": "Leaving home",
  "hw_name_timer": "Timer",
  "hw_name_schedule": "Lighting schedule",
  "hm_remove_this_device": "Remove this device from the bridge? It has to be reset before it can be added again.",
  "hm_couldn_t_remove_the_device": "Couldn’t remove the device from the bridge",
  "hm_delete_this_entertainment_area": "Delete this entertainment area from the bridge?",
  "hrw_rooms_and_zones": "Rooms and zones",
  "hrw_create_a_room": "Create a room",
  "hrw_create_a_zone": "Create a zone",
  "hrw_new_room": "New room",
  "hrw_new_zone": "New zone",
  "hrw_lights": "Lights",
  "hrw_devices": "Devices",
  "hrw_delete_this_room": "Delete this room from the bridge? Its devices stay on the bridge, without a room.",
  "hrw_delete_this_zone": "Delete this zone from the bridge?",
  "hrw_couldn_t_save": "Couldn’t save to the bridge",
  "hrw_zigbee_hint": "Every light and accessory has to find the bridge again after the channel changes, and some may not.",
  "hrw_keeps_clear_of_wifi": "Keeps clear of Wi-Fi",
  "hrw_change_the_zigbee_channel": "Change the Zigbee channel? Every light and accessory has to find the bridge again, and some may not.",
  "hmw_leave_the_area": "Leave the area",
  "hmw_leave_hint": "Let’s calibrate your MotionAware area. Make sure nobody, including pets, is in the area during the 20 seconds it will take to calibrate.",
  "hmw_calibrating_area": "Calibrating area…",
  "hmw_calibrating_hint": "This sets the baseline signal strength for MotionAware to detect motion accurately.",
  "hmw_second_to_go": "second to go",
  "hmw_seconds_to_go": "seconds to go",
  "hmw_almost_done": "Almost done…",
  "hmw_calibration_didn_t_finish": "The bridge didn’t finish calibrating. Check that the devices are powered, then try again.",
  "hmw_try_again": "Try again",
  "hw_mimic_presence": "Mimic presence",
  "hw_mimic_presence_sub": "Set your lights to turn on and off to make it look like you’re home.",
  "hw_name_mimic_presence": "Mimic presence",
  "hw_one_only": "An automation of this type already exists on this bridge. You can edit it to change the behavior.",
  "hw_select_a_time": "Select a time",
  "hw_start_hint_1": "You can always start the automation by tapping the play button next to it in the Automations tab.",
  "hw_start_hint_2": "You can also start it automatically at a certain time, or manually by programming a switch in ",
  "hw_mimic_intro_text": "Set your lights to turn on and off to make it look like you're home when you're away. Lights are switched at a default schedule, which is based on the room types you choose for this automation.",
  "hw_how_should_go_to_sleep_start": "How should Go to sleep start?",
  "hw_at_a_certain_time": "At a certain time",
  "hw_with_a_button_press": "With a button press",
  "hw_when_should_your_lights_turn_on": "When should your lights turn on?",
  "hw_always": "Always",
  "hw_always_sub": "Your lights will turn on every time you come home.",
  "hw_at_night": "At night",
  "hw_at_night_sub": "Your lights will turn on when the sun is down.",
  "hw_when_should_your_lights_turn_on_active": "When should your lights turn on when the automation is active?",
  "hw_all_day": "All day",
  "hw_all_day_sub": "Your lights will turn on and off during both day and night.",
  "hw_only_when_its_dark": "Only when it’s dark",
  "hw_only_when_its_dark_sub": "Your lights will turn on and off between sunset and sunrise.",
  "hw_this_is_how_your_automation_works": "This is how your automation works",
  "hw_mimic_presence_explanation": "Based on the rooms you selected, your lights will turn on and off to different scenes. They’ll mimic the activities that would be expected in those types of rooms. You can leave all your other automations turned on. Rooms that were not selected will turn off.",
  "hw_where": "Where",
  "hw_when": "When",
  "hw_do_nothing": "Do nothing",
  "hw_end_turn_off": "Lights off",
  "hw_end_minimum_brightness": "Dimmed lights",
  "hw_end_nightlight": "Warm nightlight",
  "hw_on": "On",
  "hw_off": "Off",
  "hw_custom": "Custom",
  "hw_no_end_time": "No end time",
  "hw_at_a_specific_time": "At a specific time",
  "hw_sunrise": "Sunrise",
  "hw_sunset": "Sunset",
  "hw_start": "Start",
  "hw_stop": "Stop",
  "hw_running": "Running now",
  "hmw_before": "before",
  "hmw_after": "after",
  "hmw_no_lights": "No lights",
  "hmw_starts": "Starts",
  "hmw_shifted_by": "Shifted by (minutes)",
  "hmw_dont_trigger_lights": "Don’t trigger lights",
  "hmw_very_low": "Very low",
  "hmw_very_high": "Very high",
  "hmw_sunrise_sunset": "Sunrise/Sunset",
  "hmw_start_triggering": "Start triggering lights",
  "hmw_stop_triggering": "Stop triggering lights",
  "hmw_when_x": "When",
  "hmw_add_a_time_with_a_scene": "Add a time that triggers a scene first",
  "hmw_four_areas": "A bridge takes up to four MotionAware areas",
  "hmw_in_use": "In use",
  "hmw_in_use_hint": "A device can be in one MotionAware area only",
  "hmw_what_should_your_area_do": "What should your MotionAware area do?",
  "hmw_control_lights_sub": "Your lights will turn on and off when motion is detected.",
  "hmw_choice_footer": "You can always adjust what your MotionAware area controls in Settings, MotionAware areas.",
  "hmw_daylight_hint": "MotionAware areas don’t measure daylight, so they can use sunrise and sunset to decide when to trigger lights. Sunrise/Sunset replaces the times between sunrise and sunset with one that starts at sunset and one at sunrise that triggers no lights.",
  "hw_sun_needs_home_location": "Sunrise and sunset need the bridge to know where home is. Set it in Settings, Hue Plus, Bridges, Home location.",
  "hrw_home_location": "Home location",
  "hrw_set_the_home_location": "Set the bridge’s home location to Home Assistant’s home location? The bridge uses it for sunrise and sunset, and for Coming home and Leaving home.",
  "hrw_home_location_set": "The bridge knows where home is",
  "hrw_no_home_location_in_home_assistant": "Home Assistant has no home location set",
  "app_sync": "Sync",
  "app_settings": "Settings",
  "app_tabs": "Tabs",
  "app_where_add_devices": "Where do you want to add devices?",
  "app_add_devices_to": "Add devices to",
  "app_add_devices_text": "Switch the new light or switch on, then search for it. It appears in the Lights and Switches lists when the bridge has found it.",
  "app_create_new_room": "Create new Room",
  "app_searching": "Searching for new devices",
  "app_link_an_app": "Link an app",
  "app_what_to_link": "What do you want to link to your Hue system?",
  "app_other_apps": "Other apps",
  "app_link_another_app": "Link another app to your Hue Bridge",
  "app_rename": "Rename",
  "app_name": "Name",
  "app_add_a_light": "Add a light",
  "app_remove": "Remove",
  "app_balancer": "Brightness balancer",
  "app_default": "Default",
  "app_custom": "Custom",
  "app_location": "Location",
  "app_height": "Height",
  "app_edit": "Edit",
  "app_color": "Color",
  "app_automatic": "Automatic",
  "app_what": "What",
  "app_where": "Where",
  "app_which_area": "Which Entertainment area do you want to use?",
  "app_entertainment_area": "Entertainment area",
  "give_the_area_a_name": "Give the area a name",
  "add_at_least_one_light": "Add at least one light",
  "app_new_area": "New entertainment area",
  "app_area_type": "Area type",
  "app_area_screen": "TV or screen",
  "app_area_monitor": "Computer monitor",
  "app_area_music": "Music",
  "app_area_3dspace": "Room",
  "app_area_other": "Other",
  "app_create": "Create",
  "app_lights_on": "lights on",
  "app_light_on": "light on",
  "app_of": "of",
  "app_no_rooms": "No Hue rooms or zones found. Check that Hue Plus has its bridge and lights modules switched on.",
  "app_edit_room": "Edit room",
  "app_edit_zone": "Edit zone",
  "app_edit_the_lights": "Edit the lights",
  "app_light_panel": "Light colour and brightness",
  "app_light_settings": "Light settings",
  "app_bridge_settings": "Bridge settings",
  "app_support": "Support",
  "app_new_folder": "New folder",
  "app_group_name": "Group name",
  "app_drag_to_order": "Drag items to set preferred order.",
  "app_switch_settings": "Switch settings",
  "app_room": "Room",
  "app_button_controls": "Button controls…",
  "app_press_all_lights": "All Lights",
  "app_control_with_pre": "What do you want to control with the ",
  "app_control_with_post": "?",
  "app_lights_sub": "Time-based light, scene cycle, single scene, or lights off",
  "app_selected_lights": "Selected lights",
  "app_save_first_scene": "Save your first scene",
  "app_save_first_scene_sub": "Scenes are colour and brightness settings for your lights. Tap + to add one.",
  "app_rooms": "Rooms",
  "app_orientation_setup": "Orientation setup",
  "app_orientation_question": "How is your “{name}” positioned in relation to the speakers?",
  "app_lying_flat": "Lying flat",
  "app_standing_up": "Standing up",
  "app_parallel": "Parallel",
  "app_perpendicular": "Perpendicular",
  "app_cord_at_left": "Cord at left",
  "app_cord_at_right": "Cord at right",
  "app_type_table": "Table",
  "app_type_floor": "Floor",
  "app_type_pendant": "Pendant",
  "app_type_ceiling": "Ceiling",
  "app_type_wall": "Wall",
  "app_type_outdoor": "Outdoor",
  "app_type_hue": "Hue",
  "app_type_bulbs": "Bulbs",
  "app_type_other": "Other",
  "app_edit_name_and_type": "Edit name and type",
  "app_name": "Name",
  "app_name_needed": "Give it a name",
  "app_device_type": "Device type",
  "app_manufacturer": "Manufacturer",
  "app_model": "Model",
  "app_mac_address": "MAC address",
  "app_hardware_version": "Hardware Platform Version",
  "app_software": "Software",
  "app_arch_table_shade": "Traditional lamp",
  "app_arch_flexible_lamp": "Desk lamp",
  "app_arch_table_wash": "Table wash",
  "app_arch_floor_shade": "Traditional floor lamp",
  "app_arch_floor_lantern": "Floor lantern",
  "app_arch_bollard": "Bollard",
  "app_arch_pendant_round": "Round pendant",
  "app_arch_pendant_long": "Long pendant",
  "app_arch_pendant_spot": "Pendant spot",
  "app_arch_ceiling_round": "Round ceiling",
  "app_arch_ceiling_square": "Square ceiling",
  "app_arch_ceiling_horizontal": "Horizontal ceiling",
  "app_arch_ceiling_tube": "Ceiling tube",
  "app_arch_recessed_ceiling": "Recessed ceiling",
  "app_arch_single_spot": "Single spot",
  "app_arch_double_spot": "Double spot",
  "app_arch_wall_shade": "Wall shade",
  "app_arch_wall_lantern": "Wall lantern",
  "app_arch_wall_spot": "Wall spot",
  "app_arch_wall_washer": "Wall washer",
  "app_arch_up_and_down": "Up and down",
  "app_arch_up_and_down_up": "Up light",
  "app_arch_up_and_down_down": "Down light",
  "app_arch_ground_spot": "Ground spot",
  "app_arch_recessed_floor": "Recessed floor",
  "app_arch_flood_bulb": "Flood bulb",
  "app_arch_string_light": "String light",
  "app_arch_hue_lightstrip": "Lightstrip",
  "app_arch_hue_lightstrip_tv": "TV lightstrip",
  "app_arch_hue_lightstrip_pc": "PC lightstrip",
  "app_arch_hue_play": "Play",
  "app_arch_hue_play_wallwasher": "Play wall washer",
  "app_arch_hue_tube": "Gradient tube",
  "app_arch_hue_signe": "Signe",
  "app_arch_hue_go": "Go",
  "app_arch_hue_iris": "Iris",
  "app_arch_hue_bloom": "Bloom",
  "app_arch_hue_centris": "Centris",
  "app_arch_twilight": "Twilight",
  "app_arch_classic_bulb": "Classic bulb",
  "app_arch_sultan_bulb": "Sultan bulb",
  "app_arch_spot_bulb": "Spot bulb",
  "app_arch_candle_bulb": "Candle bulb",
  "app_arch_luster_bulb": "Luster bulb",
  "app_arch_vintage_bulb": "Vintage bulb",
  "app_arch_vintage_candle_bulb": "Vintage candle bulb",
  "app_arch_edison_bulb": "Edison bulb",
  "app_arch_ellipse_bulb": "Ellipse bulb",
  "app_arch_triangle_bulb": "Triangle bulb",
  "app_arch_small_globe_bulb": "Small globe bulb",
  "app_arch_large_globe_bulb": "Large globe bulb",
  "app_arch_plug": "Plug",
  "app_arch_christmas_tree": "Christmas tree",
  "app_select_all": "Select all",
  "app_edit": "Edit",
  "app_deselect": "Deselect",
  "app_rearrange": "Rearrange",
  "app_move_to": "Move to",
  "app_hold_and_drag": "Hold a tile and drag it to its new place",
  "app_sort_by_name": "Sort by name",
  "app_choose_one": "Choose one thing to edit",
  "app_not_for_this": "Not for what is chosen",
  "app_matter_controller": "Matter controller",
  "app_entire_room": "Entire Room",
  "app_btn_onoff": "On/Off button",
  "app_btn_brighten": "Brighten button",
  "app_btn_dim": "Dim button",
  "app_btn_hue": "Hue button",
  "app_set_what_happens": "Set what should happen when you ",
  "app_the_button": "the",
  "app_bright": "Bright",
  "app_off": "Off",
  "app_show_preview": "Show preview",
  "app_show_preview_sub": "When a scene is selected",
  "app_suggestions": "Suggestions",
  "app_disabled": "Disabled",
  "app_enabled": "Enabled",
  "app_smart_1": "Enabling smart on/off allows this button to turn the lights ",
  "app_smart_on_and_off": "on and off",
  "app_smart_2": ". Disabling this setting will mean this button ",
  "app_smart_only_on": "only turns the lights on",
  "app_smart_3": "If this feature is enabled, you can cycle through your chosen scenes in Time-based light or Scene cycle by pressing the button multiple times. Make sure there are no more than three seconds between each press. After three seconds, the button will turn off the lights.",
  "app_k_wake_up": "Wake up",
  "app_folder_lights": "Lights",
  "app_folder_defaults": "Defaults",
  "app_change_dynamic_speed": "Change dynamic speed",
  "app_slow": "Slow",
  "app_medium": "Medium",
  "app_fast": "Fast",
  "hmw_until": "Until",
  "app_edit_area": "Edit area",
  "app_ip_address": "IP address",
  "app_speed": "Speed",
  "app_default_in_brackets": "(Default)",
  "app_speed_text": "Drag to change the default speed at which your lights cycle through the colors of the scene.",
  "more_than_one_area_has_this_name": "More than one area on the bridge has this name: rename one of them first",
  "hn_scene_lights_sub": "Which lights the scene has",
  "hn_scene_lights_hint": "The lights of this scene's room or zone. The scene has the ticked ones; one that is added plays a color of the scene.",
  "hn_all_lights": "All lights",
  "hn_a_scene_needs_a_light": "A scene needs at least one light",
  "hn_the_scene_has_these_lights": "The scene has these lights now",
  "hn_scene_lights": "Scene lights",
  "hn_scene_settings": "Scene settings",
  "hn_colors_sub": "In another order",
  "hn_colors_done": "The colors are given out again",
  "hn_reset_sub": "In its own order",
  "hn_reset_question": "Reset this scene?",
  "hn_reset_done": "The scene is reset",
  "app_colors": "Colors",
  "app_scene_look": "Colors and effects",
  "app_scene_look_sub": "Colour wheel, white and effects for each light",
  "app_scene_look_opening": "Opening…",
  "app_reset_scene": "Reset scene",
  "app_scene_brightness": "Scene brightness",
  "app_dynamic_scene": "Dynamic scene",
  "app_dynamic_speed": "Dynamic speed",
  "app_auto_play": "Auto-play",
  "app_auto_play_sub": "Set dynamic as default",
  "app_edit_scene": "Edit scene",
  "app_edit_scene_sub": "Name, lights, colors, auto-play",
  "app_every_day": "Every day",
  "app_weekdays": "Weekdays",
  "app_every": "Every ",
  "app_fold": "Fold",
  "app_all_lights": "All lights",
  "app_my_scenes": "My scenes",
  "app_controls": "Controls",
  "app_add": "Add",
  "app_more": "More",
  "app_delete_room": "Delete room",
  "app_delete_zone": "Delete zone",
  "app_add_scene": "Add scene",
  "app_add_devices": "Add devices",
  "app_add_automation": "Add automation",
  "app_add_motionaware": "Add MotionAware area",
  "app_hidden": "Hidden",
  "hm_edit_many_hint": "You can edit multiple lights at once by selecting them all in the Room/Zone while in edit mode.",
  "app_hide_room": "Hide room",
  "app_show_room": "Show room",
  "app_hide_zone": "Hide zone",
  "app_show_zone": "Show zone",
  "app_tap_to_add": "Tap the item you want to add to ",
  "app_music": "Music",
  "app_tv_and_games": "TV and games",
  "app_no_spotify_sync": "The Spotify sync is off. Switch on its module in the Hue Plus options.",
  "app_no_sync_box": "No Hue Play HDMI Sync Box is set up. Add one with Hue Plus in Home Assistant's Devices and services.",
  "app_no_entertainment_areas": "The bridge has no entertainment areas.",
};

/* The Turkish text of this plugin's pages: every key of strings.js (the dashboard adds it to its Turkish pack when the plugin starts). */

var PLUGIN_STRINGS_TR = {
  "hc_sensors": "Algılayıcılar",
  "dv_syncing": "Senkronize ediyor",
  "hrw_icon": "Simge",
  "hrw_a_living_room": "Oturma odası",
  "hrw_a_bedroom": "Yatak odası",
  "hrw_a_kitchen": "Mutfak",
  "hrw_a_dining": "Yemek odası",
  "hrw_a_bathroom": "Banyo",
  "hrw_a_office": "Ofis",
  "hrw_a_kids_bedroom": "Çocuk odası",
  "hrw_a_guest_room": "Misafir odası",
  "hrw_a_nursery": "Bebek odası",
  "hrw_a_hallway": "Koridor",
  "hrw_a_front_door": "Ön kapı",
  "hrw_a_staircase": "Merdiven",
  "hrw_a_toilet": "Tuvalet",
  "hrw_a_lounge": "Salon",
  "hrw_a_tv": "TV",
  "hrw_a_recreation": "Dinlenme alanı",
  "hrw_a_man_cave": "Erkek mağarası",
  "hrw_a_computer": "Bilgisayar",
  "hrw_a_studio": "Stüdyo",
  "hrw_a_music": "Müzik",
  "hrw_a_reading": "Okuma",
  "hrw_a_gym": "Spor salonu",
  "hrw_a_closet": "Giysi odası",
  "hrw_a_storage": "Depo",
  "hrw_a_laundry_room": "Çamaşır odası",
  "hrw_a_garage": "Garaj",
  "hrw_a_driveway": "Garaj yolu",
  "hrw_a_carport": "Açık garaj",
  "hrw_a_garden": "Bahçe",
  "hrw_a_terrace": "Teras",
  "hrw_a_balcony": "Balkon",
  "hrw_a_porch": "Sundurma",
  "hrw_a_barbecue": "Mangal alanı",
  "hrw_a_pool": "Havuz",
  "hrw_a_home": "Ev",
  "hrw_a_downstairs": "Alt kat",
  "hrw_a_upstairs": "Üst kat",
  "hrw_a_top_floor": "En üst kat",
  "hrw_a_attic": "Çatı katı",
  "hrw_a_other": "Diğer",
  "ct_opened": "Algılayıcı açıldı",
  "ct_closed": "Algılayıcı kapandı",
  "ct_open_hint": "Temas algılayıcısı açıldığında olmasını istediğiniz davranışı ayarlayın",
  "ct_open_hint_bold": "Temas algılayıcısı açılır",
  "ct_what_next": "Sonra ne olsun?",
  "ct_after_set_time": "Ayarlı süreden sonra",
  "ct_after": "Sonra…",
  "ct_minute": "dakika",
  "ct_minutes": "dakika",
  "ct_open_timeout": "Açık durum zaman aşımı",
  "ct_duration": "Süre",
  "ct_disabled": "Kapalı",
  "ct_timeout_hint_bold": "Algılayıcı kapandı",
  "ct_timeout_hint": "Algılayıcı ara sıra açık kalabilecek bir şeyin üzerindeyse bir zaman aşımı davranışı ayarlayın. Bu süre dolunca ışıklar Algılayıcı kapandı ayarına geçer.",
  "ct_my_scenes": "Sahnelerim",
  "ct_suggestions": "Öneriler",
  "ct_bright": "Parlak",
  "ct_last_on_state": "Son açık durum",
  "ct_entire_zone": "Tüm bölge",
  "ct_set_in_app": "Bu algılayıcının otomasyonunda bu sayfanın bilmediği ayarlar var, bu yüzden olduğu gibi bırakıldı. Hue uygulamasında değiştirin.",
  "dv_device": "Cihaz",
  "dv_readings": "Ölçümler",
  "dv_battery": "Pil",
  "dv_on": "Açık",
  "dv_off": "Kapalı",
  "dv_open": "Açık",
  "dv_closed": "Kapalı",
  "dv_motion": "Hareket",
  "dv_no_motion": "Hareket yok",
  "dv_tampered": "Kurcalandı",
  "dv_not_tampered": "Kurcalanmadı",
  "dv_unreachable": "Erişilemiyor",
  "dv_t_contact": "Temas",
  "dv_t_tamper": "Kurcalama",
  "dv_t_motion": "Hareket",
  "dv_t_camera_motion": "Kamera hareketi",
  "dv_t_temperature": "Sıcaklık",
  "dv_t_light_level": "Işık seviyesi",
  "dv_t_button": "Düğme",
  "dv_t_relative_rotary": "Kadran",
  "app_k_contact": "Temas algılayıcıları",
  "app_k_accessory": "Anahtarlar",
  "scene_kind_plugin": "Hue sahnesi",
  "scene_source_plugin": "Bu ışıkların alanlarındaki Hue sahneleri",
  "scene_source_plugin_sub": "Köprüde yapılmış sahneler",
  "hn_add_a_scene_hint": "Bu odaya kaydedilecek sahnelere göz atın, özelleştirin veya oluşturun",
  "hn_choose_your_lights": "Işıklarınızı seçin",
  "hn_zones": "Bölgeler",
  "hn_rooms": "Odalar",
  "hn_choose_hint": "Bir oda veya bölge seçin. Sahne, içindeki her ışığı ayarlar; ışık penceresinde karanlık kalmasını istediğiniz ışığı kapalıya alabilirsiniz. Yalnızca bazı ışıklar için onlardan bir bölge oluşturun.",
  "hn_choose_a_room": "Bir oda veya bölge seçin",
  "hn_couldn_t_read_the_hue_bridge": "Hue köprüsü okunamadı",
  "hn_hue_scene": "Hue sahnesi",
  "hn_hue_scene_sub": "Hue uygulamasındaki gibi köprüde yapılır",
  "hn_no_hue_room": "Hue Plus'ta sahne yapılacak bir oda veya bölge yok.",
  "hn_add_a_scene": "Sahne ekle",
  "hn_custom_scene": "Özel sahne",
  "hn_custom_scene_sub": "Işıkları ayarlayın, sonra kaydedin",
  "hn_save_current": "Mevcut ayarları kaydet",
  "hn_save_current_sub": "Işıklar şu an nasılsa öyle",
  "hn_all_day": "Tüm gün sahnesi",
  "hn_all_day_sub": "Günün saatine göre sahneler",
  "hn_from_photo": "Fotoğraftan renk paleti",
  "hn_from_photo_sub": "Bir resimden alınan renkler",
  "hn_name_your_scene": "Sahnenize ad verin",
  "hn_name_of_the_scene": "Sahnenin adı",
  "hn_next": "İleri",
  "hn_give_it_a_name": "Sahneye bir ad verin",
  "hn_scene_saved": "Sahne kaydedildi: ",
  "hn_couldn_t_save_the_scene": "Sahne köprüye kaydedilemedi",
  "hn_no_hue_lights_here": "Burada sahne yapılacak Hue ışığı yok",
  "hn_make_a_scene_first": "Önce bu oda için bir sahne yapın: tüm gün sahnesi odanın sahnelerini kullanır",
  "hn_all_day_scene": "Tüm gün sahnesi",
  "hn_all_day_hint": "Her saat kendi sahnesini başlatır ve bir sonraki saate kadar tutar.",
  "hn_pick_a_day": "En az bir gün seçin",
  "hn_save": "Kaydet",
  "hn_day_sun": "P",
  "hn_day_mon": "P",
  "hn_day_tue": "S",
  "hn_day_wed": "Ç",
  "hn_day_thu": "P",
  "hn_day_fri": "C",
  "hn_day_sat": "C",
  "hn_photo_hint": "Bir fotoğraf seçin: renkleri ışıklara gider ve kaydetmeden önce değiştirebilirsiniz.",
  "hn_choose_a_photo": "Fotoğraf seç",
  "hn_use_these_colours": "Bu renkleri kullan",
  "hn_no_colours_in_that_photo": "Bu fotoğrafta renk bulunamadı",
  "hn_couldn_t_open_that_photo": "Fotoğraf açılamadı",
  "hn_change_the_lights": "Işıkları değiştir",
  "hn_change_the_lights_sub": "Işık penceresinde ayarlayın, sonra köprüye kaydedin",
  "hn_rename": "Yeniden adlandır",
  "hn_delete_scene": "Sahneyi sil",
  "hn_scene_deleted": "Sahne köprüden silindi",
  "a_copy_you_can_edit_and_place_on_your_lights": "Düzenleyip ışıklarınıza yerleştirebileceğiniz bir kopya",
  "a_copy_you_can_edit_with_the_lights_as_it_sets_them": "Işıkları sahnenin ayarladığı gibi olan, düzenleyebileceğiniz bir kopya",
  "an_entertainment_area_of_the_bridge": "Köprünün bir eğlence alanı",
  "automatic_update_time": "Otomatik güncelleme saati",
  "automatic_updates": "Otomatik güncellemeler",
  "check_for_an_update": "Güncelleme ara",
  "copies_its_colours_and_speed": "Renklerini ve hızını kopyalar",
  "copies_what_it_sets_each_light_to": "Her ışığa ayarladığını kopyalar",
  "couldn_t_read_that_scene_from_the_hue_bridge": "Bu sahne Hue köprüsünden okunamadı",
  "couldn_t_read_the_hue_bridge": "Hue köprüsü okunamadı",
  "delete_this_motion_area": "Bu hareket alanı köprüden silinsin mi?",
  "delete_this_routine_from_the_bridge": "Bu rutin köprüden silinsin mi?",
  "disconnect_this_matter_app_from_the_bridge": "Bu Matter uygulamasının köprüyle bağlantısı kesilsin mi?",
  "end_last_state": "Son açık durum",
  "end_off": "Kapalı",
  "end_pause": "Son ışıkta duraklat",
  "end_n_bright": "Parlak",
  "end_n_dimmed": "Kısık",
  "end_n_nightlight": "Gece lambası",
  "end_n_relax": "Rahatla",
  "end_n_read": "Oku",
  "end_n_concentrate": "Odaklan",
  "end_n_energize": "Enerji ver",
  "end_row_last_state": "Son açık",
  "end_row_pause": "Duraklat",
  "end_row_off": "Kapalı",
  "end_row_scene": "Sahne",
  "entertainment_area": "Eğlence alanı",
  "entertainment_areas": "Eğlence alanları",
  "experimental_not_yet_tried_on_a_real_bridge": "Deneysel: henüz gerçek bir köprüde denenmedi",
  "experimental_only_the_last_state_has_been_seen_on_a_real_bridge": "Deneysel: gerçek bir köprüde yalnızca “son durum” görüldü",
  "fn_decorative": "Dekorasyon için",
  "fn_functional": "Günlük ışık",
  "fn_mixed": "İkisi de",
  "hdmi_input": "HDMI girişi",
  "hdmi_signal": "HDMI sinyali",
  "hide_this_scene": "Bu sahneyi gizle",
  "hm_a_cycle_needs_two_scenes": "Bir döngü için en az iki sahne gerekir",
  "hm_a_time_based_light_needs_two_times": "Saate bağlı bir ışık için en az iki saat gerekir",
  "hm_add_a_scene": "Sahne ekle",
  "hm_add_a_time": "Saat ekle",
  "hm_advanced": "Gelişmiş",
  "hm_applications": "Uygulamalar",
  "hm_auto": "Otomatik",
  "hm_behavior": "Davranış",
  "hm_bridges": "Köprüler",
  "hm_brighten": "Parlaklığı artır",
  "hm_brighten_sub": "Düğmeye her bastığınızda ışıklarınız kademeli olarak parlar",
  "hm_brightness_balance": "Parlaklık dengesi",
  "hm_button": "düğme",
  "hm_button_label": "Düğme",
  "hm_buttons": "Düğmeler",
  "hm_connected": "Bağlı",
  "hm_cycle_timeout_note": "Basışlar arasında bu kadar saniye geçerse bir sonraki basış döngüyü baştan başlatır.",
  "hm_delete": "Sil",
  "hm_device_info": "Cihaz bilgisi",
  "hm_devices": "Cihazlar",
  "hm_dial": "kadran",
  "hm_dials": "kadran",
  "hm_dim": "Parlaklığı azalt",
  "hm_dim_sub": "Düğmeye her bastığınızda ışıklarınız en düşük parlaklığa ulaşana kadar kademeli olarak kısılır",
  "hm_do_nothing": "Hiçbir şey yapma",
  "hm_do_nothing_sub": "Basış hiçbir şey yapmaz",
  "hm_done": "Bitti",
  "hm_eighth": "Sekizinci",
  "hm_enabled": "Açık",
  "hm_end_ask_1": "Eğlence ile ",
  "hm_end_ask_2": "senkronu durdurduğunuzda",
  "hm_end_ask_3": " ışıklar ne yapsın?",
  "hm_end_defaults": "Varsayılanlar",
  "hm_end_recipes": "Işık tarifleri",
  "hm_entire_home_off": "Tüm evi kapat",
  "hm_entire_home_off_sub": "Evinizdeki tüm ışıklar kapanır",
  "hm_everything_is_up_to_date": "Her şey güncel",
  "hm_experimental_buttons": "Deneysel: bir düğmeyi değiştirmek bu anahtarın köprüdeki otomasyonuna yazar ve gerçek bir dimmer üzerinde denenmedi.",
  "hm_fifth": "Beşinci",
  "hm_first": "Birinci",
  "hm_fn_decorative": "Vurgu ve ortam aydınlatması",
  "hm_fn_functional": "Görmek için güvendiğiniz aydınlatma",
  "hm_fn_mixed": "İkisi de",
  "hm_forward": "İleri",
  "hm_fourth": "Dördüncü",
  "hm_function": "İşlev",
  "hm_general": "Genel",
  "hm_horizontal": "Yatay",
  "hm_how_you_use_this_light": "Bu ışığı nasıl kullanıyorsunuz",
  "hm_id": "Kimlik",
  "hm_in_this_home": "Bu evde",
  "hm_info": "Bilgi",
  "hm_kind_brighten": "Parlaklığı artır",
  "hm_kind_cycle": "Sahne döngüsü",
  "hm_kind_dim": "Parlaklığı azalt",
  "hm_kind_nothing": "Hiçbir şey",
  "hm_kind_off": "Işıkları kapat",
  "hm_kind_scene": "Tek sahne",
  "hm_kind_time": "Saate bağlı ışık",
  "hm_last_press": "Son basış",
  "hm_last_used": "Son kullanım",
  "hm_light": "ışık",
  "hm_light_behavior_at_power_on": "Güç verildiğinde ışık davranışı",
  "hm_light_placement": "Işık yerleşimi",
  "hm_lights": "ışık",
  "hm_lights_and_smart_plugs": "Işıklar ve akıllı prizler",
  "hm_lights_brighten_or_dim": "Işıklar parlar veya kısılır",
  "hm_lights_label": "Işıklar",
  "hm_lights_off": "Işıklar kapalı",
  "hm_lights_off_sub": "Işıklar kapanır",
  "hm_lights_turn_off": "Işıklar kapanır",
  "hm_lights_turn_on": "Işıklar açılır",
  "hm_linked_to_hue": "Hue'ya bağlı",
  "hm_long_press": "Uzun basış",
  "hm_manual": "Elle",
  "hm_matter_and_linked_apps": "Matter ve bağlı uygulamalar",
  "hm_matter_pairing_code_note": "Köprüyü başka bir uygulamaya eklemek için bir Matter eşleştirme kodu gerekir. Hue Plus henüz kod üretemiyor: Hue uygulamasında Ayarlar, Akıllı ev bölümünü kullanın.",
  "hm_min": "dk",
  "hm_motionaware_areas": "MotionAware alanları",
  "hm_move_earlier": "Öne al",
  "hm_move_later": "Sona al",
  "hm_ninth": "Dokuzuncu",
  "hm_nothing_happens": "Hiçbir şey olmaz",
  "hm_nothing_set": "Hiçbir şey ayarlı değil",
  "hm_order": "Sıra",
  "hm_performance": "Performans",
  "sa_title": "Senkron başladığında",
  "sa_about": "Herhangi bir şey bu alanda senkronize olurken alanın dışındaki ışıkların ne yapacağını seçin. Senkron durunca ışıklar eski hallerine döner.",
  "sa_needs_sensor": "Bunun için Hue Plus'ın Cihazlar modülü gerekir: algılayıcısı alanın ne zaman senkronize edildiğini söyler.",
  "sa_leave": "Olduğu gibi bırakıldı",
  "sa_off": "Kapalı",
  "sa_on": "Açık",
  "sa_colour": "Renk",
  "sa_scene": "Sahne",
  "sa_live": "Canlı sahne",
  "sa_choose_all": "Tümünü seç",
  "sa_choose_none": "Hiçbirini seçme",
  "sa_chosen": "Seçilen",
  "sa_no_live": "Henüz canlı sahne yok",
  "sa_other_rooms": "Diğer odaların ışıklarını göster",
  "sa_do_leave": "Bırak",
  "sa_do_off": "Kapat",
  "sa_do_on": "Aç",
  "sa_do_colour": "Renk",
  "sa_do_scene": "Sahne",
  "sa_do_live": "Canlı",
  "sa_not_saved": "Kaydedilemedi",
  "hm_pick_a_scene": "Bir sahne seçin",
  "hm_pick_a_time": "Bir saat seçin",
  "hm_power_on": "Güç verildiğinde",
  "hm_press": "Basış",
  "hm_press_set": "basış ayarlı",
  "hm_press_word": "basış",
  "hm_presses_set": "basış ayarlı",
  "hm_pw_tip": "İpucu: Işık klasik bir ışık anahtarıyla veya elektrik kesintisinden sonra güç aldığında ne yapacağını seçin.",
  "hm_pw_custom": "Özel",
  "hm_pw_custom_sub": "Renk ve parlaklığı seçin",
  "hm_pw_last_on_state": "Son açık durum",
  "hm_pw_last_on_state_sub": "En son kullanılan renk ve parlaklık",
  "hm_pw_powerfail": "Elektrik kesintisinden kurtarma",
  "hm_pw_powerfail_sub": "Kapalı kalır veya yeniden açılır",
  "hm_pw_safety": "Varsayılan",
  "hm_pw_safety_sub": "Sıcak beyaz, tam parlaklık",
  "hm_remove_from_the_cycle": "Döngüden çıkar",
  "hm_remove_this_time": "Bu saati kaldır",
  "hm_reversed": "Ters",
  "hm_room": "Oda",
  "hm_saved_to_the_bridge": "Köprüye kaydedildi",
  "hm_scene": "sahne",
  "hm_scene_cycle": "Sahne döngüsü",
  "hm_scene_cycle_sub": "Düğmeye her bastığınızda ışıklarınız seçilen sahneler arasında döner",
  "hm_scenes": "sahne",
  "hm_sec": "sn",
  "hm_second": "İkinci",
  "hm_selected_lights": "Seçilen ışıklar",
  "hm_settings": "Ayarlar",
  "hm_seventh": "Yedinci",
  "hm_single_scene": "Tek sahne",
  "hm_single_scene_sub": "Düğmeye bastığınızda ışıklarınız her zaman aynı sahneyi gösterir",
  "hm_sixth": "Altıncı",
  "hm_smart_home": "Akıllı ev",
  "hm_smart_on_off": "Akıllı aç/kapat",
  "hm_smart_on_off_note": "Akıllı aç/kapat ile düğme ışıkları açar ve kapatır. Döngü yeniden başlamadan önceki süre içinde tekrar basmak bir sonraki sahneye geçer; son sahneden sonraki basış ışıkları kapatır.",
  "hm_software": "Yazılım",
  "hm_software_update": "Yazılım güncellemesi",
  "hm_status": "Durum",
  "hm_switch": "anahtar",
  "hm_switch_one": "Anahtar",
  "hm_switches": "Anahtarlar",
  "hm_switches_n": "anahtar",
  "hm_tap_an_app_to_remove_its_access": "Bir uygulamaya dokunarak köprüye erişimini kaldırın.",
  "hm_tenth": "Onuncu",
  "hm_the_bridge_did_not_accept_this": "Köprü bunu kabul etmedi",
  "hm_the_bridge_picks": "Hangi ışığın yayın yapacağını köprü seçer",
  "hm_the_hue_apps_own_times": "Hue uygulamasının kendi saatleri: Enerji ver, Odaklan, Oku, Rahatla, Gece lambası",
  "hm_the_whole_home": "Tüm ev",
  "hpk_my_entire_home": "Tüm evim",
  "hpk_entire_room": "Tüm oda seçildi",
  "hpk_entire_zone": "Tüm bölge seçildi",
  "hpk_select_lights_for": "Şununla kontrol etmek istediğiniz odaları, bölgeleri veya ışıkları seçin:",
  "hpk_this_button": "düğme",
  "hpk_choose_lights": "Işıkları seçin",
  "hpk_recommended": "Önerilen",
  "hpk_of": "/",
  "hpk_lights_selected": "ışık seçildi",
  "hpk_select_lights_for_automation": "Bu otomasyonun kontrol edeceği odaları, bölgeleri veya ışıkları seçin.",
  "hm_third": "Üçüncü",
  "hm_this_area_is_on_the_bridge": "Köprünün kendi alanı: kaydetmek köprüye yazar",
  "hm_this_light_streams": "Bu ışık alan için yayın yapar",
  "hm_time": "saat",
  "hm_time_title": "Saat",
  "hm_scene_title": "Sahne",
  "hm_time_based_light": "Saate bağlı ışık",
  "hm_time_based_light_sub": "Işıklarınız günün saatine veya özel bir programa göre doğal ışığı taklit eder",
  "hm_time_based_note": "Işıklar, geçmiş en son saatin sahnesini gösterir. Yeniden başlamadan önceki süre içinde tekrar basmak bir sonrakine geçer.",
  "hm_time_zone": "Saat dilimi",
  "hm_timed_effects": "Zamanlı efektler",
  "hm_times": "saat",
  "hm_two_times_cannot_be_the_same": "İki saat aynı olamaz",
  "hm_unknown_scene": "Silinmiş bir sahne",
  "hm_unreachable": "Erişilemiyor",
  "hm_updates_are_installed_at_this_time": "Güncellemeler bu saatte otomatik olarak yüklenir.",
  "hm_use_the_default_schedule": "Varsayılan programı kullan",
  "hm_vertical": "Dikey",
  "hm_what_the_buttons_do_note": "Düğmelerin ne yaptığı Hue uygulamasında ayarlanır. Burada hangi basışların bir işi olduğunu görürsünüz.",
  "hm_when_sync_stops": "Senkron durduğunda",
  "hm_where_the_lights_are_in_the_room": "Işıkların odadaki yeri",
  "hp_no_effect": "Durdur",
  "hp_sunrise": "Gün doğumunu başlat",
  "hp_sunset": "Gün batımını başlat",
  "hue_bridge": "Hue köprüsü",
  "hue_light": "Hue ışığı",
  "hue_lights": "Hue ışıkları",
  "hue_play_hdmi_sync_box": "Hue Play HDMI Sync Box",
  "identify": "Tanımla",
  "import_a_classic_scene_from_hue": "Hue'dan klasik bir sahne içe aktar",
  "import_a_live_scene_from_hue": "Hue'dan canlı bir sahne içe aktar",
  "import_as_a_classic_scene": "Klasik sahne olarak içe aktar",
  "import_as_a_live_scene": "Canlı sahne olarak içe aktar",
  "import_from_the_hue_bridge": "Hue köprüsünden içe aktar",
  "importing_a_hue_scene_needs_hue_plus": "Hue sahnesini içe aktarmak için Hue Plus gerekir",
  "install_this_update": "Bu güncelleme yüklensin mi?",
  "intensity": "Yoğunluk",
  "internet": "İnternet",
  "light_delay": "Işık gecikmesi",
  "light_setup": "Işık kurulumu",
  "linear": "Doğrusal",
  "lowest_brightness": "En düşük parlaklık",
  "matter": "Matter",
  "mirrored": "Yansıtılmış",
  "motion_area": "Hareket alanı",
  "motion_areas": "Hareket alanları",
  "mounting_direction": "Montaj yönü",
  "no_hue_lights_in_this_area": "Bu alanda Hue ışığı yok",
  "no_hue_scenes_found": "Hue sahnesi bulunamadı",
  "no_motion_areas": "Hareket alanı yok",
  "no_static_hue_scenes_found": "Sabit Hue sahnesi bulunamadı",
  "none_of_its_lights_are_in_this_room": "Işıklarının hiçbiri bu odada değil",
  "not_set_up": "Kurulmadı",
  "nothing_connected": "Hiçbir şey bağlı değil",
  "orientation": "Yön",
  "playing_on": "Şurada çalıyor:",
  "read_from_the_hue_bridge": "Hue köprüsünden okundu",
  "routine": "Rutin",
  "routines_and_automations": "Rutinler ve otomasyonlar",
  "scattered": "Dağınık",
  "search_for_new_devices": "Yeni cihaz ara",
  "segment_order": "Segment sırası",
  "segmented": "Segmentli",
  "send_to_the_hue_bridge": "Hue köprüsüne gönder",
  "sent_to_the_hue_bridge": "Hue köprüsüne gönderildi",
  "set_up": "Kur",
  "show_red_for_5_seconds": "5 saniye kırmızı göster",
  "show_this_scene": "Bu sahneyi göster",
  "spotify_sync": "Spotify senkronu",
  "stay_here": "burada kal",
  "stop_streaming": "Yayını durdur",
  "sync": "Senkron",
  "take_this_app_s_access_away_it_can_no_longer_use_the_bridge": "Bu uygulamanın erişimi kaldırılsın mı? Artık köprüyü kullanamaz.",
  "takes_the_positions_of_its_lights": "Işıklarının konumlarını alır",
  "turn_the_colours_around": "Renkleri ters çevir",
  "up_to_date": "Güncel",
  "update_available": "Güncelleme var",
  "update_available_2": "güncelleme var",
  "updates_available": "güncelleme var",
  "zones": "bölge",
  "hw_new_automation": "Yeni otomasyon",
  "hw_what_kind_of_automation": "Ne tür bir otomasyon oluşturmak istiyorsunuz?",
  "hw_what_kind_of_automation_sub": "Hızlı ve kolay şablonlarla başlayın.",
  "hw_wake_up": "Işıkla uyan",
  "hw_wake_up_sub": "Sabahları seçilen ışıkları kademeli olarak parlat.",
  "hw_go_to_sleep": "Uykuya dal",
  "hw_go_to_sleep_sub": "Seçilen ışıkların yavaşça kısılıp kapanmasını sağla.",
  "hw_coming_home": "Eve geliş",
  "hw_coming_home_sub": "Eve yaklaştığınızda ışıklarınızın otomatik açılmasını ayarlayın.",
  "hw_leaving_home": "Evden çıkış",
  "hw_leaving_home_sub": "Evden çıktığınızda ışıklarınızın otomatik kapanmasını ayarlayın.",
  "hw_timer": "Zamanlayıcı",
  "hw_timer_sub": "Belirli bir sürenin bittiğini ışıkla bildirin.",
  "hw_lighting_schedule": "Aydınlatma programı",
  "hw_lighting_schedule_sub": "Işıklarınızın gün boyunca açılmasını, kapanmasını veya belirli bir sahneye geçmesini otomatikleştirin.",
  "hw_choose_your_settings": "Ayarlarınızı seçin",
  "hw_when_do_you_want_to_wake_up": "Ne zaman uyanmak istiyorsunuz?",
  "hw_when_do_you_want_to_go_to_sleep": "Ne zaman uyumak istiyorsunuz?",
  "hw_when_do_you_want_to_schedule": "Bu otomasyonu ne zaman çalıştırmak istiyorsunuz?",
  "hw_start_at": "Başlangıç",
  "hw_end_at": "Bitiş",
  "hw_fade_duration": "Geçiş süresi",
  "hw_repeat": "Tekrarla",
  "hw_extra_options": "Ek seçenekler",
  "hw_randomize_times": "Saatleri rastgele kaydır",
  "hw_randomize_times_hint": "Saatler en fazla bu kadar kayar.",
  "hw_no": "Hayır",
  "hw_h": "sa",
  "hw_hours": "saat",
  "hw_day_monday": "P",
  "hw_day_tuesday": "S",
  "hw_day_wednesday": "Ç",
  "hw_day_thursday": "P",
  "hw_day_friday": "C",
  "hw_day_saturday": "C",
  "hw_day_sunday": "P",
  "hw_day_long_monday": "Pazartesi",
  "hw_day_long_tuesday": "Salı",
  "hw_day_long_wednesday": "Çarşamba",
  "hw_day_long_thursday": "Perşembe",
  "hw_day_long_friday": "Cuma",
  "hw_day_long_saturday": "Cumartesi",
  "hw_day_long_sunday": "Pazar",
  "hw_style": "Stil",
  "hw_style_sunrise": "Gün doğumu",
  "hw_style_sunset": "Gün batımı",
  "hw_style_basic_up": "Parlağa geçiş",
  "hw_style_basic_down": "Karanlığa geçiş",
  "hw_sunrise_hint": "Gradyan ışıklar için gün doğumu önerilir.",
  "hw_sunset_hint": "Gradyan ışıklar için gün batımı önerilir.",
  "hw_maximum_brightness": "En yüksek parlaklık",
  "hw_turn_lights_off": "Işıkları kapat",
  "hw_turn_lights_off_hint": "Işıklar uyanma bittikten bu kadar süre sonra kapanır.",
  "hw_end_with": "Şununla bitir",
  "hw_lights_off": "Işıklar kapalı",
  "hw_what_should_your_lights_do": "Işıklarınız ne yapsın?",
  "hw_no_scenes_here": "Bu oda veya bölgede sahne yok.",
  "hw_how_long_should_your_timer_last": "Zamanlayıcınız ne kadar sürsün?",
  "hw_a_timer_needs_a_minute": "Bir zamanlayıcı en az bir dakika sürer",
  "hw_choose_a_day": "En az bir gün seçin",
  "hw_name_your_automation": "Otomasyonunuza ad verin",
  "hw_name": "Ad",
  "hw_give_it_a_name": "Bir ad verin",
  "hw_save": "Kaydet",
  "hw_edit_settings": "Ayarları düzenle",
  "hw_edit_automation": "Otomasyonu düzenle",
  "hw_clear": "Temizle",
  "hw_lights_will_start": "Işıklar şu saatte parlamaya başlayacak:",
  "hw_with_a_fade_duration_of": "geçiş süresi:",
  "hw_fade_for": "GEÇİŞ SÜRESİ",
  "hw_minutes_word": "dakika",
  "hw_start_at_upper": "BAŞLANGIÇ",
  "hw_edit_lights": "Işıkları düzenle",
  "hw_when_label": "Saat",
  "hw_choose": "Seç",
  "hw_couldn_t_save_the_automation": "Otomasyon köprüye kaydedilemedi",
  "hm_motionaware_area": "MotionAware alanı",
  "hmw_create_a_motionaware_area": "MotionAware alanı oluşturun",
  "hmw_intro_1": "Cihazlarınızı hareket algılayıcısına dönüştürün. Bir odada 3 veya 4 cihaz seçerek MotionAware alanı oluşturabilirsiniz.",
  "hmw_intro_2": "Bu alan, köprünüzdeki ışıkları ve diğer cihazları kontrol edecek şekilde özelleştirilebilir. MotionAware alanı ayarlarından kolayca silinebilir.",
  "hmw_create_area": "Alan oluştur",
  "hmw_before_you_choose_devices": "Cihazları seçmeden önce…",
  "hmw_tip1_1": "Kapı girişleri, oturma alanları ve insanların genellikle geçtiği yollar gibi yoğun geçiş alanları MotionAware alanının içinde olmalıdır.",
  "hmw_tip2_1": "İdeal olarak cihazlar birbirinden 1–7 metre (3–23 fit) uzakta ve farklı yüksekliklerde olmalıdır (örneğin bir tavan lambası, bir lambader ve bir masa lambası).",
  "hmw_tip2_2": "Cihazlar bir duvarla ayrılmamalı veya düz bir çizgide olmamalı, MotionAware alanının sizi doğru algılayabilmesi için sürekli güç almalıdır.",
  "hmw_tip3_1": "MotionAware alanları, zeminden tavana kadar mekanın mümkün olduğunca çoğunu kapsayan bir şekil oluşturmalıdır.",
  "hmw_tip3_2": "Hareket bu şeklin içinde algılanır.",
  "hmw_where_are_the_lights": "Hareketi algılamasını istediğiniz ışıklar nerede?",
  "hmw_device_selected": "cihaz seçildi",
  "hmw_devices_selected": "cihaz seçildi",
  "hmw_choose_what_it_does": "Alanınızın ne yapacağını seçin",
  "hmw_name_hint": "Açık olun! Seçtiğiniz ad bildirimlerde ve uygulamada göreceğiniz addır. Daha sonra istediğiniz zaman değiştirebilirsiniz.",
  "hmw_where_hint": "MotionAware alanları için en az 3 cihaz gerekir. Açık hava alanları önerilmez.",
  "hmw_where_hint_2": "Bazı cihazlarınız Hue MotionAware™ ile şu anda uyumlu olmayabilir, örneğin yazılımları eskidir.",
  "hmw_available_device": "kullanılabilir cihaz",
  "hmw_available_devices": "kullanılabilir cihaz",
  "hmw_needs_three": "Bu odada üçten az uyumlu cihaz var",
  "hmw_choose_devices": "Cihazları seçin",
  "hmw_choose_devices_hint": "MotionAware alanınız 3 veya 4 cihaz kullanabilir. Burada yalnızca uyumlu cihazlar listelenir.",
  "hmw_three_or_four": "Üç veya dört cihaz seçin",
  "hmw_name_your_area": "MotionAware alanınıza ad verin",
  "hmw_couldn_t_create_the_area": "Alan köprüde oluşturulamadı",
  "hmw_area_created": "Alan oluşturuldu",
  "hmw_area_created_sub": "Şimdi MotionAware alanınız bir şey algıladığında ne olacağını seçeceksiniz.",
  "hmw_which_lights": "Hareket algılandığında hangi ışıklar açılsın?",
  "hmw_which_lights_hint": "En fazla üç oda veya bir bölge seçebilirsiniz.",
  "hmw_three_rooms": "En fazla üç oda veya bir bölge",
  "hmw_success": "Tamam! MotionAware alanınız kullanıma hazır",
  "hmw_default_settings": "MotionAware alanınız bu varsayılan ayarlara sahip olacak. Bunları daha sonra Ayarlar, MotionAware alanları bölümünden değiştirebilir veya şimdi özelleştirebilirsiniz.",
  "hmw_no_default_scenes": "Bu odalarda Odaklan, Oku ve Gece lambası sahneleri yok, bu yüzden saatleri ve sahneleri kendiniz seçin.",
  "hmw_customize": "Özelleştir",
  "hmw_add_a_time": "En az bir saat ekleyin",
  "hmw_control_lights": "Işıkları kontrol et",
  "hmw_control_lights_hint": "Her saatten itibaren hareket, ışıkları kendi sahnesiyle açar. Hareketsiz geçen dakikalardan sonra ışıklar kapanır.",
  "hmw_lights_off_after": "Hareket olmadan şu süre sonra ışıkları kapat:",
  "hmw_stay_on": "Açık kalsın",
  "hmw_couldn_t_save": "Köprüye kaydedilemedi",
  "hmw_health_healthy": "Sağlıklı",
  "hmw_health_unhealthy": "Sağlıksız",
  "hmw_health_degraded": "Bozulmuş",
  "hmw_health_recovering": "Toparlanıyor",
  "hmw_health_unrecoverable": "Kurtarılamaz",
  "hmw_health_not_running": "Çalışmıyor",
  "hmw_health_unknown": "Bilinmiyor",
  "hmw_name": "Ad",
  "hmw_what_it_does": "Ne yapar",
  "hmw_nothing_set": "Hiçbir şey ayarlı değil",
  "hmw_time_n": "saat",
  "hmw_times_n": "saat",
  "hmw_general_settings": "Genel ayarlar",
  "hmw_motion_sensitive_devices": "Harekete duyarlı cihazlar",
  "hmw_motion_sensitivity": "Hareket hassasiyeti",
  "hmw_daylight_settings": "Gün ışığı ayarları",
  "hmw_disabled": "Kapalı",
  "hmw_low": "Düşük",
  "hmw_medium": "Orta",
  "hmw_high": "Yüksek",
  "hmw_level": "Seviye",
  "hw_name_wake_up": "Uyanış",
  "hw_name_go_to_sleep": "Uykuya dalış",
  "hw_name_coming_home": "Eve geliş",
  "hw_name_leaving_home": "Evden çıkış",
  "hw_name_timer": "Zamanlayıcı",
  "hw_name_schedule": "Aydınlatma programı",
  "hm_remove_this_device": "Bu cihaz köprüden kaldırılsın mı? Yeniden eklenebilmesi için sıfırlanması gerekir.",
  "hm_couldn_t_remove_the_device": "Cihaz köprüden kaldırılamadı",
  "hm_delete_this_entertainment_area": "Bu eğlence alanı köprüden silinsin mi?",
  "hrw_rooms_and_zones": "Odalar ve bölgeler",
  "hrw_create_a_room": "Oda oluştur",
  "hrw_create_a_zone": "Bölge oluştur",
  "hrw_new_room": "Yeni oda",
  "hrw_new_zone": "Yeni bölge",
  "hrw_lights": "Işıklar",
  "hrw_devices": "Cihazlar",
  "hrw_delete_this_room": "Bu oda köprüden silinsin mi? Cihazları odasız olarak köprüde kalır.",
  "hrw_delete_this_zone": "Bu bölge köprüden silinsin mi?",
  "hrw_couldn_t_save": "Köprüye kaydedilemedi",
  "hrw_zigbee_hint": "Kanal değiştikten sonra her ışık ve aksesuarın köprüyü yeniden bulması gerekir ve bazıları bulamayabilir.",
  "hrw_keeps_clear_of_wifi": "Wi-Fi ile çakışmaz",
  "hrw_change_the_zigbee_channel": "Zigbee kanalı değiştirilsin mi? Her ışık ve aksesuarın köprüyü yeniden bulması gerekir ve bazıları bulamayabilir.",
  "hmw_leave_the_area": "Alandan çıkın",
  "hmw_leave_hint": "MotionAware alanınızı kalibre edelim. Kalibrasyonun süreceği 20 saniye boyunca evcil hayvanlar dahil kimsenin alanda olmadığından emin olun.",
  "hmw_calibrating_area": "Alan kalibre ediliyor…",
  "hmw_calibrating_hint": "Bu, MotionAware'in hareketi doğru algılaması için temel sinyal gücünü ayarlar.",
  "hmw_second_to_go": "saniye kaldı",
  "hmw_seconds_to_go": "saniye kaldı",
  "hmw_almost_done": "Neredeyse bitti…",
  "hmw_calibration_didn_t_finish": "Köprü kalibrasyonu bitirmedi. Cihazların güç aldığını kontrol edin, sonra tekrar deneyin.",
  "hmw_try_again": "Tekrar dene",
  "hw_mimic_presence": "Varlığı taklit et",
  "hw_mimic_presence_sub": "Evdeymişsiniz gibi görünmesi için ışıklarınızın açılıp kapanmasını ayarlayın.",
  "hw_name_mimic_presence": "Varlığı taklit et",
  "hw_one_only": "Bu köprüde bu türden bir otomasyon zaten var. Davranışı değiştirmek için onu düzenleyebilirsiniz.",
  "hw_select_a_time": "Bir saat seçin",
  "hw_start_hint_1": "Otomasyonu, Otomasyonlar sekmesinde yanındaki oynat düğmesine dokunarak her zaman başlatabilirsiniz.",
  "hw_start_hint_2": "Ayrıca belirli bir saatte otomatik olarak veya bir anahtarı programlayarak elle de başlatabilirsiniz: ",
  "hw_mimic_intro_text": "Evden uzaktayken evdeymişsiniz gibi görünmesi için ışıklarınızın açılıp kapanmasını ayarlayın. Işıklar, bu otomasyon için seçtiğiniz oda türlerine dayanan varsayılan bir programa göre açılıp kapanır.",
  "hw_how_should_go_to_sleep_start": "Uykuya dalış nasıl başlasın?",
  "hw_at_a_certain_time": "Belirli bir saatte",
  "hw_with_a_button_press": "Bir düğmeye basarak",
  "hw_when_should_your_lights_turn_on": "Işıklarınız ne zaman açılsın?",
  "hw_always": "Her zaman",
  "hw_always_sub": "Işıklarınız eve her geldiğinizde açılır.",
  "hw_at_night": "Geceleri",
  "hw_at_night_sub": "Işıklarınız güneş battığında açılır.",
  "hw_when_should_your_lights_turn_on_active": "Otomasyon etkinken ışıklarınız ne zaman açılsın?",
  "hw_all_day": "Tüm gün",
  "hw_all_day_sub": "Işıklarınız hem gündüz hem gece açılıp kapanır.",
  "hw_only_when_its_dark": "Yalnızca hava karanlıkken",
  "hw_only_when_its_dark_sub": "Işıklarınız gün batımı ile gün doğumu arasında açılıp kapanır.",
  "hw_this_is_how_your_automation_works": "Otomasyonunuz şöyle çalışır",
  "hw_mimic_presence_explanation": "Seçtiğiniz odalara göre ışıklarınız farklı sahnelerle açılıp kapanır. Bu tür odalarda beklenecek etkinlikleri taklit ederler. Diğer tüm otomasyonlarınızı açık bırakabilirsiniz. Seçilmeyen odalar kapanır.",
  "hw_where": "Nerede",
  "hw_when": "Ne zaman",
  "hw_do_nothing": "Hiçbir şey yapma",
  "hw_end_turn_off": "Işıklar kapalı",
  "hw_end_minimum_brightness": "Kısık ışıklar",
  "hw_end_nightlight": "Sıcak gece lambası",
  "hw_on": "Açık",
  "hw_off": "Kapalı",
  "hw_custom": "Özel",
  "hw_no_end_time": "Bitiş saati yok",
  "hw_at_a_specific_time": "Belirli bir saatte",
  "hw_sunrise": "Gün doğumu",
  "hw_sunset": "Gün batımı",
  "hw_start": "Başlat",
  "hw_stop": "Durdur",
  "hw_running": "Şu an çalışıyor",
  "hmw_before": "önce",
  "hmw_after": "sonra",
  "hmw_no_lights": "Işık yok",
  "hmw_starts": "Başlar",
  "hmw_shifted_by": "Kaydırma (dakika)",
  "hmw_dont_trigger_lights": "Işıkları tetikleme",
  "hmw_very_low": "Çok düşük",
  "hmw_very_high": "Çok yüksek",
  "hmw_sunrise_sunset": "Gün doğumu/Gün batımı",
  "hmw_start_triggering": "Işıkları tetiklemeye başla",
  "hmw_stop_triggering": "Işıkları tetiklemeyi bırak",
  "hmw_when_x": "Ne zaman",
  "hmw_add_a_time_with_a_scene": "Önce bir sahneyi tetikleyen bir saat ekleyin",
  "hmw_four_areas": "Bir köprü en fazla dört MotionAware alanı alır",
  "hmw_in_use": "Kullanımda",
  "hmw_in_use_hint": "Bir cihaz yalnızca bir MotionAware alanında olabilir",
  "hmw_what_should_your_area_do": "MotionAware alanınız ne yapsın?",
  "hmw_control_lights_sub": "Hareket algılandığında ışıklarınız açılıp kapanır.",
  "hmw_choice_footer": "MotionAware alanınızın neyi kontrol ettiğini Ayarlar, MotionAware alanları bölümünden her zaman değiştirebilirsiniz.",
  "hmw_daylight_hint": "MotionAware alanları gün ışığını ölçmez, bu yüzden ışıkları ne zaman tetikleyeceğine karar vermek için gün doğumu ve gün batımını kullanabilir. Gün doğumu/Gün batımı, gün doğumu ile gün batımı arasındaki saatlerin yerine gün batımında başlayan ve gün doğumunda başlayıp ışık tetiklemeyen iki saat koyar.",
  "hw_sun_needs_home_location": "Gün doğumu ve gün batımı için köprünün evin nerede olduğunu bilmesi gerekir. Ayarlar, Hue Plus, Köprüler, Ev konumu bölümünden ayarlayın.",
  "hrw_home_location": "Ev konumu",
  "hrw_set_the_home_location": "Köprünün ev konumu Home Assistant'ın ev konumuna ayarlansın mı? Köprü bunu gün doğumu ve gün batımı ile Eve geliş ve Evden çıkış için kullanır.",
  "hrw_home_location_set": "Köprü evin nerede olduğunu biliyor",
  "hrw_no_home_location_in_home_assistant": "Home Assistant'ta ev konumu ayarlı değil",
  "app_sync": "Senkron",
  "app_settings": "Ayarlar",
  "app_tabs": "Sekmeler",
  "app_where_add_devices": "Cihazları nereye eklemek istiyorsunuz?",
  "app_add_devices_to": "Cihazları şuraya ekle:",
  "app_add_devices_text": "Yeni ışığı veya anahtarı açın, sonra arayın. Köprü bulduğunda Işıklar ve Anahtarlar listelerinde görünür.",
  "app_create_new_room": "Yeni oda oluştur",
  "app_searching": "Yeni cihazlar aranıyor",
  "app_link_an_app": "Uygulama bağla",
  "app_what_to_link": "Hue sisteminize neyi bağlamak istiyorsunuz?",
  "app_other_apps": "Diğer uygulamalar",
  "app_link_another_app": "Hue köprünüze başka bir uygulama bağlayın",
  "app_rename": "Yeniden adlandır",
  "app_name": "Ad",
  "app_add_a_light": "Işık ekle",
  "app_remove": "Kaldır",
  "app_balancer": "Parlaklık dengeleyici",
  "app_default": "Varsayılan",
  "app_custom": "Özel",
  "app_location": "Konum",
  "app_height": "Yükseklik",
  "app_edit": "Düzenle",
  "app_color": "Renk",
  "app_automatic": "Otomatik",
  "app_what": "Ne",
  "app_where": "Nerede",
  "app_which_area": "Hangi eğlence alanını kullanmak istiyorsunuz?",
  "app_entertainment_area": "Eğlence alanı",
  "give_the_area_a_name": "Alana bir ad verin",
  "add_at_least_one_light": "En az bir ışık ekleyin",
  "app_new_area": "Yeni eğlence alanı",
  "app_area_type": "Alan türü",
  "app_area_screen": "TV veya ekran",
  "app_area_monitor": "Bilgisayar monitörü",
  "app_area_music": "Müzik",
  "app_area_3dspace": "Oda",
  "app_area_other": "Diğer",
  "app_create": "Oluştur",
  "app_lights_on": "ışık açık",
  "app_light_on": "ışık açık",
  "app_of": "/",
  "app_no_rooms": "Hue odası veya bölgesi bulunamadı. Hue Plus'ın köprü ve ışıklar modüllerinin açık olduğundan emin olun.",
  "app_edit_room": "Odayı düzenle",
  "app_edit_zone": "Bölgeyi düzenle",
  "app_edit_the_lights": "Işıkları düzenle",
  "app_light_panel": "Işık rengi ve parlaklığı",
  "app_light_settings": "Işık ayarları",
  "app_bridge_settings": "Köprü ayarları",
  "app_support": "Destek",
  "app_new_folder": "Yeni klasör",
  "app_group_name": "Grup adı",
  "app_drag_to_order": "Tercih ettiğiniz sırayı ayarlamak için öğeleri sürükleyin.",
  "app_switch_settings": "Anahtar ayarları",
  "app_room": "Oda",
  "app_button_controls": "Düğme kontrolleri…",
  "app_press_all_lights": "Tüm ışıklar",
  "app_control_with_pre": "Şununla neyi kontrol etmek istiyorsunuz: ",
  "app_control_with_post": "?",
  "app_lights_sub": "Saate bağlı ışık, sahne döngüsü, tek sahne veya ışıkları kapat",
  "app_selected_lights": "Seçilen ışıklar",
  "app_save_first_scene": "İlk sahnenizi kaydedin",
  "app_save_first_scene_sub": "Sahneler, ışıklarınızın renk ve parlaklık ayarlarıdır. Eklemek için + düğmesine dokunun.",
  "app_rooms": "Odalar",
  "app_orientation_setup": "Yön ayarı",
  "app_orientation_question": "“{name}” hoparlörlere göre nasıl konumlandırıldı?",
  "app_lying_flat": "Yatık",
  "app_standing_up": "Dik",
  "app_parallel": "Paralel",
  "app_perpendicular": "Dik açılı",
  "app_cord_at_left": "Kablo solda",
  "app_cord_at_right": "Kablo sağda",
  "app_type_table": "Masa",
  "app_type_floor": "Zemin",
  "app_type_pendant": "Sarkıt",
  "app_type_ceiling": "Tavan",
  "app_type_wall": "Duvar",
  "app_type_outdoor": "Dış mekan",
  "app_type_hue": "Hue",
  "app_type_bulbs": "Ampuller",
  "app_type_other": "Diğer",
  "app_edit_name_and_type": "Adı ve türü düzenle",
  "app_name_needed": "Bir ad verin",
  "app_device_type": "Cihaz türü",
  "app_manufacturer": "Üretici",
  "app_model": "Model",
  "app_mac_address": "MAC adresi",
  "app_hardware_version": "Donanım platformu sürümü",
  "app_software": "Yazılım",
  "app_arch_table_shade": "Klasik abajur",
  "app_arch_flexible_lamp": "Masa lambası",
  "app_arch_table_wash": "Masa aydınlatması",
  "app_arch_floor_shade": "Klasik lambader",
  "app_arch_floor_lantern": "Zemin fener",
  "app_arch_bollard": "Bahçe direği",
  "app_arch_pendant_round": "Yuvarlak sarkıt",
  "app_arch_pendant_long": "Uzun sarkıt",
  "app_arch_pendant_spot": "Sarkıt spot",
  "app_arch_ceiling_round": "Yuvarlak tavan",
  "app_arch_ceiling_square": "Kare tavan",
  "app_arch_ceiling_horizontal": "Yatay tavan",
  "app_arch_ceiling_tube": "Tavan tüpü",
  "app_arch_recessed_ceiling": "Gömme tavan",
  "app_arch_single_spot": "Tekli spot",
  "app_arch_double_spot": "Çiftli spot",
  "app_arch_wall_shade": "Duvar abajuru",
  "app_arch_wall_lantern": "Duvar feneri",
  "app_arch_wall_spot": "Duvar spotu",
  "app_arch_wall_washer": "Duvar yıkayıcı",
  "app_arch_up_and_down": "Yukarı ve aşağı",
  "app_arch_up_and_down_up": "Yukarı ışık",
  "app_arch_up_and_down_down": "Aşağı ışık",
  "app_arch_ground_spot": "Zemin spotu",
  "app_arch_recessed_floor": "Gömme zemin",
  "app_arch_flood_bulb": "Projektör ampulü",
  "app_arch_string_light": "Işık zinciri",
  "app_arch_hue_lightstrip": "Işık şeridi",
  "app_arch_hue_lightstrip_tv": "TV ışık şeridi",
  "app_arch_hue_lightstrip_pc": "PC ışık şeridi",
  "app_arch_hue_play": "Play",
  "app_arch_hue_play_wallwasher": "Play duvar yıkayıcı",
  "app_arch_hue_tube": "Gradyan tüp",
  "app_arch_hue_signe": "Signe",
  "app_arch_hue_go": "Go",
  "app_arch_hue_iris": "Iris",
  "app_arch_hue_bloom": "Bloom",
  "app_arch_hue_centris": "Centris",
  "app_arch_twilight": "Alacakaranlık",
  "app_arch_classic_bulb": "Klasik ampul",
  "app_arch_sultan_bulb": "Sultan ampul",
  "app_arch_spot_bulb": "Spot ampul",
  "app_arch_candle_bulb": "Mum ampul",
  "app_arch_luster_bulb": "Avize ampulü",
  "app_arch_vintage_bulb": "Vintage ampul",
  "app_arch_vintage_candle_bulb": "Vintage mum ampul",
  "app_arch_edison_bulb": "Edison ampul",
  "app_arch_ellipse_bulb": "Elips ampul",
  "app_arch_triangle_bulb": "Üçgen ampul",
  "app_arch_small_globe_bulb": "Küçük küre ampul",
  "app_arch_large_globe_bulb": "Büyük küre ampul",
  "app_arch_plug": "Priz",
  "app_arch_christmas_tree": "Yılbaşı ağacı",
  "app_select_all": "Tümünü seç",
  "app_deselect": "Seçimi kaldır",
  "app_rearrange": "Yeniden düzenle",
  "app_move_to": "Şuraya taşı",
  "app_hold_and_drag": "Bir kutucuğu basılı tutup yeni yerine sürükleyin",
  "app_sort_by_name": "Ada göre sırala",
  "app_choose_one": "Düzenlemek için tek bir şey seçin",
  "app_not_for_this": "Seçilen şey için değil",
  "app_matter_controller": "Matter denetleyicisi",
  "app_entire_room": "Tüm oda",
  "app_btn_onoff": "Aç/Kapat düğmesi",
  "app_btn_brighten": "Parlaklığı artır düğmesi",
  "app_btn_dim": "Parlaklığı azalt düğmesi",
  "app_btn_hue": "Hue düğmesi",
  "app_set_what_happens": "Şu durumda ne olacağını ayarlayın: ",
  "app_the_button": "şu düğmeye",
  "app_bright": "Parlak",
  "app_off": "Kapalı",
  "app_show_preview": "Önizlemeyi göster",
  "app_show_preview_sub": "Bir sahne seçildiğinde",
  "app_suggestions": "Öneriler",
  "app_disabled": "Kapalı",
  "app_enabled": "Açık",
  "app_smart_1": "Akıllı aç/kapat açıkken bu düğme ışıkları ",
  "app_smart_on_and_off": "açıp kapatabilir",
  "app_smart_2": ". Bu ayarı kapatırsanız bu düğme ",
  "app_smart_only_on": "yalnızca ışıkları açar",
  "app_smart_3": "Bu özellik açıksa Saate bağlı ışık veya Sahne döngüsündeki seçtiğiniz sahneler arasında düğmeye birkaç kez basarak geçiş yapabilirsiniz. Her basış arasında üç saniyeden fazla olmamasına dikkat edin. Üç saniyeden sonra düğme ışıkları kapatır.",
  "app_k_wake_up": "Uyanış",
  "app_folder_lights": "Işıklar",
  "app_folder_defaults": "Varsayılanlar",
  "app_change_dynamic_speed": "Dinamik hızı değiştir",
  "app_slow": "Yavaş",
  "app_medium": "Orta",
  "app_fast": "Hızlı",
  "hmw_until": "Şuna kadar",
  "app_edit_area": "Alanı düzenle",
  "app_ip_address": "IP adresi",
  "app_speed": "Hız",
  "app_default_in_brackets": "(Varsayılan)",
  "app_speed_text": "Işıklarınızın sahnenin renkleri arasında döndüğü varsayılan hızı değiştirmek için sürükleyin.",
  "more_than_one_area_has_this_name": "Köprüde birden fazla alanın adı bu: önce birini yeniden adlandırın",
  "hn_scene_lights_sub": "Sahnede hangi ışıklar var",
  "hn_scene_lights_hint": "Bu sahnenin odasındaki veya bölgesindeki ışıklar. Sahnede işaretli olanlar bulunur; sonradan eklenen bir ışık sahnenin bir rengini oynatır.",
  "hn_all_lights": "Tüm ışıklar",
  "hn_a_scene_needs_a_light": "Bir sahne için en az bir ışık gerekir",
  "hn_the_scene_has_these_lights": "Sahnede şu an bu ışıklar var",
  "hn_scene_lights": "Sahne ışıkları",
  "hn_scene_settings": "Sahne ayarları",
  "hn_colors_sub": "Başka bir sırayla",
  "hn_colors_done": "Renkler yeniden dağıtıldı",
  "hn_reset_sub": "Kendi sırasıyla",
  "hn_reset_question": "Bu sahne sıfırlansın mı?",
  "hn_reset_done": "Sahne sıfırlandı",
  "app_colors": "Renkler",
  "app_scene_look": "Renkler ve efektler",
  "app_scene_look_sub": "Her ışık için renk çarkı, beyaz ve efektler",
  "app_scene_look_opening": "Açılıyor…",
  "app_reset_scene": "Sahneyi sıfırla",
  "app_scene_brightness": "Sahne parlaklığı",
  "app_dynamic_scene": "Dinamik sahne",
  "app_dynamic_speed": "Dinamik hız",
  "app_auto_play": "Otomatik oynat",
  "app_auto_play_sub": "Dinamiği varsayılan yap",
  "app_edit_scene": "Sahneyi düzenle",
  "app_edit_scene_sub": "Ad, ışıklar, renkler, otomatik oynatma",
  "app_every_day": "Her gün",
  "app_weekdays": "Hafta içi",
  "app_every": "Her ",
  "app_fold": "Katla",
  "app_all_lights": "Tüm ışıklar",
  "app_my_scenes": "Sahnelerim",
  "app_controls": "Kontroller",
  "app_add": "Ekle",
  "app_more": "Daha fazla",
  "app_delete_room": "Odayı sil",
  "app_delete_zone": "Bölgeyi sil",
  "app_add_scene": "Sahne ekle",
  "app_add_devices": "Cihaz ekle",
  "app_add_automation": "Otomasyon ekle",
  "app_add_motionaware": "MotionAware alanı ekle",
  "app_hidden": "Gizli",
  "hm_edit_many_hint": "Düzenleme modundayken Oda/Bölgedeki tüm ışıkları seçerek birden fazla ışığı aynı anda düzenleyebilirsiniz.",
  "app_hide_room": "Odayı gizle",
  "app_show_room": "Odayı göster",
  "app_hide_zone": "Bölgeyi gizle",
  "app_show_zone": "Bölgeyi göster",
  "app_tap_to_add": "Şuraya eklemek istediğiniz öğeye dokunun: ",
  "app_music": "Müzik",
  "app_tv_and_games": "TV ve oyunlar",
  "app_no_spotify_sync": "Spotify senkronu kapalı. Hue Plus seçeneklerinden modülünü açın.",
  "app_no_sync_box": "Hue Play HDMI Sync Box kurulu değil. Home Assistant'ın Cihazlar ve hizmetler bölümünden Hue Plus ile ekleyin.",
  "app_no_entertainment_areas": "Köprüde eğlence alanı yok."
};

/* The styles of the Spotify sync and sync box popups, added to the dashboard's page by the plugin (the dashboard's own styles are for its own parts). */
var HUE_PLUS_CSS = ".hs-now{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:4px 0 var(--sp)}\n.hs-art{width:min(62%,248px);aspect-ratio:1;border-radius:var(--r-m);background:var(--f-raise);border:1px solid var(--f-line);overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--ink2);position:relative}\n.hs-art svg{width:44px;height:44px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}\n.hs-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}\n.hs-art.has-art svg{visibility:hidden}\n.hs-st{margin-top:12px;font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--ink2)}\n.hs-tt{font-size:19px;font-weight:600;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}\n.hs-sub{font-size:var(--fs-m);color:var(--ink2);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hs-set{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--sp-s);margin:var(--sp) 0}\n.hs-set.one{grid-template-columns:minmax(0,1fr)}\n.hs-col{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}\n.hs-cap{font-size:var(--fs-xs);letter-spacing:.08em;text-transform:uppercase;color:var(--ink2);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}\n.hs-tile{display:flex;align-items:center;justify-content:center;width:76px;height:50px;border-radius:25px;box-sizing:border-box;background:var(--f-card);border:1px solid var(--f-line);color:var(--ink);cursor:pointer;min-width:0;transition:background .2s}\n.hs-tile:active{background:var(--f-line)}\n.hs-tile.hs-grad{border-color:transparent}\n.hs-i{display:flex;align-items:center;justify-content:center}\n.hs-i svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n\n.hs-now,.hs-bar,.hs>.pill,.hs-col{transition:opacity .25s}\n.hs.bri-open .hs-now,.hs.bri-open .hs-bar,.hs.bri-open>.pill,.hs.bri-open .hs-col:not(:last-child){opacity:.25;pointer-events:none}\n.hs-bar{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:var(--sp);padding:14px 12px;margin:var(--sp) 0;border-radius:var(--r-l)}\n.hs-side{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;text-align:center}\n.hs-btn{cursor:pointer}\n.hs-nm{font-size:var(--fs-s);color:var(--ink);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hs-go{width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--f-raise);border:2px solid var(--f-line2);color:var(--ink);cursor:pointer;transition:background .2s,border-color .2s}\n.hs-go svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n.hs-go.on{background:color-mix(in srgb,var(--acc) 40%,var(--f-raise));border-color:var(--acc)}\n.hs-go.on svg{animation:hs-spin 14s linear infinite}\n@keyframes hs-spin{to{transform:rotate(360deg)}}\n@media(prefers-reduced-motion:reduce){.hs-go.on svg{animation:none}}\n.hs-tile:focus-visible,.hs-go:focus-visible,.hs-btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}\n.hs-off{opacity:.5;pointer-events:none}\n.hs-sw{width:54px;height:16px;border-radius:999px;flex:none;margin-left:auto;border:1px solid var(--f-line2)}\n.hs-sw+.ck{margin-left:10px}\n.lp-mode.hs-m svg{fill:none}";

/* The Hue app's menu pages (.hm): rows, groups, switches, buttons, tiles, in the dashboard's colours. They are this plugin's own styles. */
HUE_PLUS_CSS += "\n.hm .hm-title{display:flex;align-items:center;gap:14px;padding:4px 6px 12px}\n.hm .hm-bigi{width:48px;height:48px;border-radius:15px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--f-raise)}\n.hm .hm-bigi svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n.hm .hm-tt{min-width:0}\n.hm .hm-tt b{display:block;font-size:26px;font-weight:700;line-height:1.12;overflow-wrap:anywhere}\n.hm .hm-tt i{display:block;font-style:normal;font-size:var(--fs-m);color:var(--ink2);margin-top:3px}\n.hm .hm-label{font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--ink2);padding:16px 8px 8px}\n.hm .hm-group{background:var(--f-card);border:1px solid var(--f-line);border-radius:var(--r-m);overflow:hidden;margin-bottom:var(--sp)}\n.hm .hm-row{display:flex;align-items:center;gap:14px;min-height:62px;padding:10px 16px;transition:background .2s}\n.hm .hm-row+.hm-row{border-top:1px solid var(--f-line)}\n.hm .hm-row.tap{cursor:pointer;user-select:none}\n.hm .hm-row.tap:hover{background:var(--f-raise)}\n.hm .hm-row.tap:active{background:var(--f-line)}\n.hm .hm-row:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}\n.hm .hm-i{width:28px;height:28px;display:flex;align-items:center;justify-content:center;flex:none;color:var(--ink)}\n.hm .hm-i svg,.hm .hm-c svg,.hm .hm-ck svg,.hm .hm-ni svg,.hm .hm-ti svg,.hm .hm-gear svg{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n.hm .hm-i svg{width:24px;height:24px}\n.hm .hm-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}\n.hm .hm-n{font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hm .hm-s{font-size:var(--fs-s);color:var(--ink2);overflow-wrap:anywhere}\n.hm .hm-v{font-size:var(--fs-m);color:var(--ink2);white-space:nowrap;font-variant-numeric:tabular-nums}\n.hm .hm-c{width:20px;height:20px;flex:none;color:var(--ink2);display:flex;align-items:center}\n.hm .hm-c svg{width:18px;height:18px;transform:rotate(-90deg)}\n.hm .hm-row.stack{min-height:58px}\n.hm .hm-row.stack .hm-n{font-size:var(--fs-m);font-weight:600}\n.hm .hm-row.stack .hm-s{font-size:var(--fs-m)}\n.hm .hm-row.good .hm-s{color:#4ad07a}\n.hm .hm-row.danger .hm-n{color:#ff6b62}\n.hm .hm-ck{width:22px;height:22px;flex:none;color:var(--acc);opacity:0;transition:opacity .2s}\n.hm .hm-ck svg{width:22px;height:22px;stroke-width:2.2}\n.hm .hm-row.checked .hm-ck,.hm .hm-row.good .hm-ck{opacity:1}\n.hm .hm-row.good .hm-ck{color:#4ad07a}\n.hm .hm-sw{width:48px;height:28px;border-radius:14px;flex:none;background:var(--f-line2);position:relative;transition:background .2s}\n.hm .hm-sw i{position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s}\n.hm .hm-row.on .hm-sw{background:var(--acc)}\n.hm .hm-row.on .hm-sw i{transform:translateX(20px)}\n.hm .hm-note{display:flex;align-items:flex-start;gap:12px;padding:13px 16px;margin:var(--sp) 0;border-radius:var(--r-row);font-size:var(--fs-m);line-height:1.4;color:var(--ink2);background:color-mix(in srgb,var(--acc) 9%,var(--f-card));border:1px solid color-mix(in srgb,var(--acc) 32%,transparent)}\n.hm .hm-ni{width:20px;height:20px;flex:none;color:var(--acc);margin-top:1px}\n.hm .hm-ni svg{width:20px;height:20px}\n.hm .hm-actions{display:flex;flex-direction:column;align-items:center;gap:10px;padding:20px 0 6px}\n.hm .hm-btn{min-width:min(260px,100%);padding:13px 28px;border-radius:999px;border:1px solid transparent;font:inherit;font-size:var(--fs-l);font-weight:600;cursor:pointer;color:var(--ink);transition:transform .1s,filter .2s}\n.hm .hm-btn:active{transform:scale(.97)}\n.hm .hm-btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}\n.hm .hm-btn.primary{background:var(--acc);color:var(--ckfg,#0e1013)}\n.hm .hm-btn.ghost{background:var(--f-raise);border-color:var(--f-line2)}\n.hm .hm-btn.danger{background:transparent;color:#ff6b62;border:1.5px solid #e5484d}\n.hm .hm-chips{display:flex;gap:8px;margin:0 0 var(--sp)}\n.hm .hm-chip{flex:1;padding:10px 0;border-radius:999px;border:1px solid var(--f-line2);background:var(--f-card);color:var(--ink);font:inherit;font-size:var(--fs-m);font-weight:600;cursor:pointer;transition:background .2s,color .2s}\n.hm .hm-chip.on{background:var(--acc);color:var(--ckfg,#0e1013);border-color:transparent}\n.hm .hm-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--sp)}\n.hm .hm-tile{position:relative;min-height:116px;padding:14px;border-radius:var(--r-m);display:flex;flex-direction:column;justify-content:flex-end;gap:2px;background:var(--f-card);border:1px solid var(--f-line);cursor:pointer;user-select:none;transition:background .25s,border-color .25s}\n.hm .hm-tile b{font-size:var(--fs-l);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hm .hm-tile i{font-style:normal;font-size:var(--fs-s);color:var(--ink2)}\n.hm .hm-ti{position:absolute;left:14px;top:14px;width:30px;height:30px;color:var(--ink2)}\n.hm .hm-ti svg{width:28px;height:28px}\n.hm .hm-tile.on{background:color-mix(in srgb,#ffc15a 20%,var(--f-card));border-color:color-mix(in srgb,#ffc15a 60%,transparent)}\n.hm .hm-tile.on .hm-ti{color:#ffc15a}\n.hm .hm-gear{position:absolute;right:10px;top:10px;width:36px;height:36px;border-radius:50%;border:0;background:transparent;color:var(--ink2);display:flex;align-items:center;justify-content:center;cursor:pointer}\n.hm .hm-gear:hover{background:var(--f-raise)}\n.hm .hm-gear svg{width:20px;height:20px}\n.hm .hm-time{flex:1;min-height:44px;padding:8px 12px;border-radius:var(--r-row);border:1px solid var(--f-line2);background:var(--f-raise);color:var(--ink);font:inherit;font-size:var(--fs-l);font-variant-numeric:tabular-nums}\n.hm .hm-time:focus-visible{outline:2px solid var(--acc);outline-offset:1px}\n";
HUE_PLUS_CSS += "\n/* Edit name and type */\n.hm-title{position:relative}\n.hm-title .hm-pen{position:absolute;right:16px;bottom:10px;width:30px;height:30px;border:0;border-radius:50%;background:var(--f-raise,#3a3b3e);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}\n.hm-title .hm-pen svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2}\n.rnbig{display:flex;justify-content:center;padding:18px 0 10px}\n.rnbig svg{width:44px;height:44px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}\n.rnname{display:block;box-sizing:border-box;width:calc(100% - 22px);margin:8px 11px 4px;padding:13px 12px;border:0;border-radius:8px;background:var(--f-raise,#3a3b3e);color:inherit;font:inherit;font-size:14px}\n.rngrid{display:grid;grid-template-columns:repeat(3,1fr);background:var(--f-card,#25262a);margin:0 0 6px;border-radius:var(--r-row,0)}\n.rntype{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 4px 14px;border:0;background:none;color:inherit;cursor:pointer;font:inherit}\n.rntype .ic{width:38px;height:38px;border-radius:50%;background:var(--f-line2,#4a4b50);display:flex;align-items:center;justify-content:center}\n.rntype .ic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.rntype b{font-size:11px;font-weight:500;text-align:center}\n.rntype.on .ic{background:#fff;color:#1b1c20}\n";

HUE_PLUS_CSS += "\n/* The lights picker (huepicker.js), drawn as the Hue app draws \"Choose your lights\" and \"Edit lights\": full-width rows in a group, a round check on the left, a round chevron button on the right, and tiles with a darker strip for the check. */\n.hpk-list{background:var(--f-raise,var(--tile,#26272b));margin:0 0 var(--sp,10px);border-radius:0}\n.hpk-row{position:relative}\n.hpk-row+.hpk-row:before{content:\"\";position:absolute;left:68px;right:0;top:0;height:1px;background:var(--f-line,rgba(255,255,255,.08))}\n.hpk-head{display:flex;align-items:center;gap:16px;padding:12px 16px;cursor:pointer;min-height:64px;box-sizing:border-box}\n.hpk-row.dim .hpk-head{opacity:.5}\n.hpk-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}\n.hpk-n{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hpk-s{font-size:10px;color:var(--ink2,#9a9ca3)}\n.hpk-s:empty{display:none}\n.hpk-ck{flex:none;width:22px;height:22px;box-sizing:border-box;border-radius:50%;border:2px solid var(--ink2,#5d5f66);display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer}\n.hpk-ck svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}\n.hpk-ck.on{background:var(--acc,#2f6bff);border-color:var(--acc,#2f6bff)}\n.hpk-ck.part{background:var(--acc,#2f6bff);border-color:var(--acc,#2f6bff)}\n.hpk-ck.part:after{content:\"\";width:10px;height:2.5px;border-radius:2px;background:#fff}\n.hpk-chev{flex:none;width:30px;height:30px;border-radius:50%;background:var(--f-line2,rgba(255,255,255,.14));color:#fff;display:flex;align-items:center;justify-content:center;transition:transform .25s}\n.hpk-chev svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}\n.hpk-row.open .hpk-chev{transform:rotate(180deg)}\n.hpk-tiles{display:flex;gap:12px;overflow-x:auto;padding:4px 16px 18px 68px;scrollbar-width:none}\n.hpk-tiles::-webkit-scrollbar{display:none}\n.hpk-tile{flex:none;width:116px;height:160px;box-sizing:border-box;border-radius:16px;background:rgba(255,255,255,.09);overflow:hidden;display:flex;flex-direction:column;cursor:pointer}\n.hpk-top{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:8px 6px 4px;min-height:0}\n.hpk-ic{display:flex}\n.hpk-ic svg{width:32px;height:32px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n.hpk-tile b{font-size:11px;font-weight:500;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hpk-rec{font-size:10px;color:#7ed321;margin-top:-3px}\n.hpk-strip{flex:none;height:56px;background:rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center}\n";
HUE_PLUS_CSS += "\n/* Edit automation (hueedit.js), drawn from the app's screen */\n.hwe-head{position:relative;padding-bottom:8px}\n.hwe-head .hm-title{padding-right:64px}\n.hwe-head .hm-title b,.hwe-head .hm-tt b{font-size:34px;line-height:1.1;font-weight:700}\n.hwe-pen{position:absolute;right:16px;top:50%;margin-top:-17px;width:34px;height:34px;border:0;border-radius:50%;background:var(--f-line2,rgba(255,255,255,.14));color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}\n.hwe-pen svg{width:17px;height:17px;fill:currentColor;stroke:none}\n.hwe-lh{position:relative;display:flex;align-items:center;justify-content:space-between;padding:22px 16px 10px;font-size:17px;font-weight:600}\n.hwe-lh .hwe-pen{position:static;margin:0}\n.hwe-wheel{position:relative;display:flex;justify-content:center;gap:34px;height:150px;overflow:hidden}\n.hwe-band{position:absolute;left:8px;right:8px;top:60px;height:30px;border-radius:10px;background:var(--f-line2,rgba(255,255,255,.12));pointer-events:none}\n.hwe-col{position:relative;z-index:1;width:70px;height:150px;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;padding:60px 0}\n.hwe-col::-webkit-scrollbar{display:none}\n.hwe-opt{height:30px;line-height:30px;text-align:center;font-size:18px;font-variant-numeric:tabular-nums;scroll-snap-align:center;opacity:.45}\n.hwe-days{display:flex;justify-content:space-between;padding:6px 16px 16px}\n.hwe-day{width:27px;height:27px;border:0;border-radius:50%;background:var(--f-line2,rgba(255,255,255,.14));color:#fff;font-size:14px;font-weight:600;cursor:pointer}\n.hwe-day.on{background:var(--acc,#2f6bff)}\n.hwe-day:disabled{opacity:.4;cursor:default}\n.hwe-fade{display:flex;justify-content:space-between;padding:18px 16px 4px}\n.hwe-fl span,.hwe-fr span{display:block;font-size:12px;letter-spacing:.12em;color:var(--ink2,#9a9ca3)}\n.hwe-fl b,.hwe-fr b{display:block;font-size:20px;font-weight:600}\n.hwe-fr{text-align:center}\n.hwe-slider{padding:14px 16px 18px}\n.hwe-track{position:relative;height:6px;border-radius:3px;background:rgba(255,255,255,.22);touch-action:none;margin:14px 0 8px;cursor:pointer}\n.hwe-fill{position:absolute;top:0;bottom:0;right:0;border-radius:3px;background:linear-gradient(90deg,#2a4a9a,var(--acc,#2f6bff))}\n.hwe-thumb{position:absolute;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.4)}\n.hwe-ticks{display:flex;justify-content:space-between;font-size:14px;color:var(--ink2,#9a9ca3);padding-top:8px}\n";
HUE_PLUS_CSS += "\n.hwe-lcard{background:var(--f-raise,var(--tile,#232428));padding-bottom:18px}\n.hwe-lcard .selroom{margin:0 16px}\n.hwe-lh{padding:20px 16px 12px}\n.hwe-wheel+.hm-row{border-top:1px solid var(--f-line,rgba(255,255,255,.08))}\n.hwe-col{box-sizing:border-box}\n.hwe-opt{transform-origin:center;transition:opacity .1s}\n";
HUE_PLUS_CSS += "\n.hwe-fade{display:grid;grid-template-columns:1fr 1fr;text-align:center;padding:18px 16px 4px}\n.hwe-fl,.hwe-fr{text-align:center}\n.hwe-track{height:8px;border-radius:4px}\n.hwe-fill{border-radius:4px}\n.hwe-thumb{width:18px;height:18px;margin:-9px 0 0 -9px}\n";
HUE_PLUS_CSS += "\n/* Wizard pages, as the app draws them: cards with rounded corners, a small Next */\n.pg.wizpg .hm .hm-group,.pg.wizpg .hpk-list{margin-left:16px;margin-right:16px;border-radius:14px;overflow:hidden}\n.pg.wizpg .hm .hm-actions .hm-btn{min-width:72px;padding:8px 20px;font-size:10px}\n.pg.wizpg .hm .hm-actions{padding:14px 0}\n.pg.wizpg .hm .hm-title+.hm-group{margin-top:40px}\n.hm-disc{flex:none;width:46px;height:46px;box-shadow:0 2px 6px rgba(0,0,0,.35);border-radius:50%;margin-left:8px}\n.hwe-fill2{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:linear-gradient(90deg,#2a4a9a,var(--acc,#2f6bff))}\n.hw-field{position:relative;margin:0 16px;border:1.5px solid rgba(255,255,255,.45);border-radius:6px;background:var(--f-raise,#2a2b30);padding:20px 44px 8px 12px}\n.hw-flabel{position:absolute;left:12px;top:6px;font-size:8px;font-weight:600;letter-spacing:.06em;color:var(--ink2,#9a9ca3)}\n.hw-input{width:100%;border:0;background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:500;outline:none;padding:0}\n.hw-clear{position:absolute;right:10px;top:50%;margin-top:-12px;width:24px;height:24px;border:0;background:none;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center}\n.hw-clear svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}\n";
HUE_PLUS_CSS += "\n/* Pieces the pages of this plugin draw in the Hue app's way (round pictures at the ends of rows, round marks for a choice, cards, tiles, wheel labels) */\n.hm-row.discic .hm-i{width:44px;height:44px;border-radius:50%;background:#0d0e10;box-shadow:0 2px 5px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;margin-right:2px}\n.hm-row.discic .hm-i svg{width:20px;height:20px}\n.hm .hm-row.keepchev .hm-c{display:flex!important}\n.hm .hm-row.good .hm-ck{width:22px;height:22px;border-radius:50%;background:#7fcc5c;color:#1c1d21;align-items:center;justify-content:center}\n.hm .hm-row.good .hm-ck svg{width:13px;height:13px;stroke-width:2.6}\n.hm .hm-row.radio .hm-ck{order:-1;opacity:1;width:24px;height:24px;margin-right:14px;border-radius:50%;border:2px solid #6c6d74;align-items:center;justify-content:center;display:flex}\n.hm .hm-row.radio .hm-ck svg{width:13px;height:13px;opacity:0;stroke:#fff;stroke-width:3}\n.hm .hm-row.radio.checked .hm-ck{background:#2f6bff;border-color:#2f6bff;color:#fff}\n.hm .hm-row.radio.checked .hm-ck svg{opacity:1}\n.hm-group.cards{background:none!important;box-shadow:none;margin-left:16px;margin-right:16px;overflow:visible;border-radius:0}\n.hm-group.cards .hm-row{background:var(--f-raise,#26272b);border-radius:14px;margin-bottom:12px;min-height:78px}\n.hm-group.cards .hm-row:before{display:none}\n.hm-group.cards .hm-ck{display:none}\n.hm-edisc{flex:none;width:36px;height:36px;border-radius:50%;background:#0d0e10;display:flex;align-items:center;justify-content:center;margin-left:8px}\n.hm-edisc svg{width:18px;height:18px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round}\n.mwcard{margin:8px 16px;border-radius:14px;background:var(--f-raise,#26272b);overflow:hidden}\n.mwc-h{padding:14px 16px 4px}.mwc-h b{display:block;font-size:12px;font-weight:600}.mwc-h i{display:block;font-style:normal;font-size:10px;color:var(--ink2)}\n.mwtiles{padding:12px 12px 14px!important}\n.mwtiles .hpk-tile{width:100px;height:130px}\n.hwe-wheel.dur{position:relative}\n.hwe-wheel.dur:before,.hwe-wheel.dur:after{position:absolute;top:50%;margin-top:-7px;font-size:10px;font-weight:600;z-index:2;pointer-events:none}\n.hwe-wheel.dur:before{content:attr(data-h);left:calc(50% - 52px + 20px)}\n.hwe-wheel.dur:after{content:attr(data-m);left:calc(50% + 52px + 20px)}\n.hm-ldisc{flex:none;width:46px;height:46px;border-radius:50%;margin-right:12px}\n";
HUE_PLUS_CSS += "/* When sync stops (huemenu.js hmEnd), drawn from the app's screen: the question, two headings and round-picture tiles, the chosen one white */\n.hm-eask{margin:30px 16px 22px;font-size:16px;line-height:1.4;color:var(--ink2)}\n.hm-eask b{color:var(--ink);font-weight:600}\n.hm-esec{margin:26px 16px 12px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink2)}\n.hm-egrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 12px}\n.hm-etile{border:0;border-radius:13px;background:#313236;color:#fff;height:110px;display:flex;flex-direction:column;align-items:center;padding:12px 4px 0;font:inherit;font-size:11.5px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25)}\n.hm-etile b{font-weight:500;margin-top:14px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.hm-etile.on{background:linear-gradient(#fefefe,#969696);color:#1b1c20}\n.hm-etile.none{opacity:.4;cursor:default}\n.hm-etdisc{width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center}\n.hm-etdisc svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\n.hm-edisc.box{width:40px;height:40px;border-radius:10px}\n";
HUE_PLUS_CSS += "\nsvg.fl{fill:currentColor!important;stroke:none!important}\n";
HUE_PLUS_CSS += "\n.hm-row.discic.goldic .hm-i{background:#f6d98a;color:#fff}\n.hm-row.discic.goldic:last-child .hm-i svg{opacity:0}\n";
HUE_PLUS_CSS += "\n.hw-cards{display:flex;flex-direction:column;gap:12px;padding:6px 16px 24px}\n.hw-card{position:relative;min-height:158px;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;padding:16px;cursor:pointer;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.3)}\n.hw-card::before{content:\"\";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.28) 0%,rgba(0,0,0,.7) 100%)}\n.hw-card b{position:relative;font-size:19px;font-weight:600}\n.hw-card i{position:relative;font-style:normal;font-size:13.5px;color:rgba(255,255,255,.82);margin-top:3px}\n";
HUE_PLUS_CSS += "\n.hm-egrid2{grid-template-columns:repeat(auto-fill,102px)}\n.hm-egrid2 .hm-etile{height:120px}\n";
HUE_PLUS_CSS += "\n.hm .hm-bigi{width:40px;height:40px;border-radius:0;background:none}\n.hm .hm-bigi svg{width:38px;height:38px}\n.hm .hm-row.good .hm-ck{background:#7cc245;color:#fff;border-radius:50%;width:26px;height:26px;padding:5px;opacity:1}\n";
HUE_PLUS_CSS += "\n.hm .hm-row.radio.radioend .hm-ck{order:9;margin:0 0 0 14px}\n";
HUE_PLUS_CSS += "\n.sa-head{display:flex;align-items:center;justify-content:space-between;padding:6px 8px 8px}\n.sa-head span{font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--ink2)}\n.sa-head button,.sa-more{border:0;background:none;color:var(--acc);font:inherit;font-size:var(--fs-m);font-weight:600;cursor:pointer;padding:6px 4px}\n.sa-more{display:block;margin:2px auto var(--sp)}\n.sa-list{display:flex;flex-direction:column;gap:6px;margin-bottom:var(--sp)}\n.sa-row{display:flex;align-items:center;gap:14px;min-height:62px;padding:10px 14px;border-radius:var(--r-row);background:var(--f-card);border:1px solid var(--f-line);cursor:pointer;user-select:none;transition:background .22s,border-color .22s,transform .12s}\n.sa-row:active{transform:scale(.99)}\n.sa-row.picked{background:color-mix(in srgb,var(--acc) 14%,var(--f-card));border-color:color-mix(in srgb,var(--acc) 60%,transparent)}\n.sa-row:focus-visible,.sa-sw:focus-visible,.sa-act:focus-visible{outline:2px solid var(--acc);outline-offset:2px}\n.sa-row.enter{animation:saIn .32s cubic-bezier(.2,.9,.3,1) both}\n.sa-ic{position:relative;width:38px;height:38px;flex:none;border-radius:50%;background:var(--f-raise);transition:background .22s}\n.sa-ic>span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:opacity .2s,transform .26s cubic-bezier(.2,1.4,.4,1)}\n.sa-ic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.sa-tick{opacity:0;transform:scale(.4);color:#fff}\n.sa-row.picked .sa-ic{background:var(--acc)}\n.sa-row.picked .sa-tick{opacity:1;transform:scale(1)}\n.sa-row.picked .sa-lamp{opacity:0;transform:scale(.4)}\n.sa-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}\n.sa-tx b{font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sa-tx i{font-style:normal;font-size:var(--fs-s);color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sa-row.set .sa-tx i{color:var(--acc)}\n.sa-sw{width:48px;height:28px;flex:none;border-radius:14px;background:var(--f-line2);position:relative;transition:background .22s,opacity .22s;opacity:.35}\n.sa-sw i{position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .24s cubic-bezier(.2,.9,.3,1)}\n.sa-row.set .sa-sw{opacity:1}\n.sa-row.on .sa-sw{background:var(--acc)}\n.sa-row.on .sa-sw i{transform:translateX(20px)}\n.sa-barwrap{position:sticky;bottom:0;z-index:3;transform:translateY(120%);opacity:0;pointer-events:none;height:0;transition:transform .3s cubic-bezier(.2,.9,.3,1),opacity .2s,height .3s cubic-bezier(.2,.9,.3,1)}\n.sa-barwrap.open{transform:none;opacity:1;pointer-events:auto;height:84px}\n.sa-bar{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:8px 6px;border-radius:var(--r-m);background:var(--f-raise);border:1px solid var(--f-line2);box-shadow:0 8px 24px rgba(0,0,0,.4)}\n.sa-act{display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;color:var(--ink);font:inherit;cursor:pointer;padding:4px 0;border-radius:var(--r-row);transition:background .2s,transform .12s}\n.sa-act:hover{background:var(--f-line)}\n.sa-act:active{transform:scale(.94)}\n.sa-act span{width:36px;height:36px;border-radius:50%;background:var(--f-card);display:flex;align-items:center;justify-content:center}\n.sa-act svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.sa-act i{font-style:normal;font-size:var(--fs-xs);color:var(--ink2)}\n@keyframes saIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}\n@media(prefers-reduced-motion:reduce){.sa-row,.sa-ic,.sa-ic>span,.sa-sw,.sa-sw i,.sa-barwrap{transition:none!important;animation:none!important}}\n";

/* The pieces of the panel's pages, drawn in Home Control's own theme (its raised surfaces, thin lines, rounded rows and accent). They apply inside Home Control's popup only (`.sheet`): the panel draws the same pages in the Hue
 app's way with its own style sheet. */
HUE_PLUS_CSS += "\n/* the pages of the panel, in Home Control's theme */\n" +
  ".sheet .rbt{width:34px;height:34px;border-radius:50%;border:1px solid var(--f-line2);background:var(--f-raise);color:var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0}\n" +
  ".sheet .rbt svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}\n" +
  ".sheet .rbt.blue{background:var(--acc);border-color:transparent;color:#03140f}\n" +
  ".sheet .disc{display:block;width:100%;height:100%;border-radius:50%;background:#f9d27a;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}\n" +
  ".sheet .disc.dark{display:flex;align-items:center;justify-content:center;background:var(--f-raise);color:var(--ink)}\n" +
  ".sheet .disc.dark svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round}\n" +
  ".sheet .empty{color:var(--ink2);text-align:center;padding:30px 12px;font-size:var(--fs-l)}\n" +
  ".sheet .lbrow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:var(--sp-head)}\n" +
  ".sheet .lbrow .hm-label{flex:1;margin:0}\n" +
  ".sheet .lbtitle{flex:1;font-size:var(--fs-l);font-weight:600}\n" +
  ".sheet .pintro{padding:6px 6px 10px;font-size:var(--fs-m);line-height:1.5;color:var(--ink2)}\n" +
  ".sheet .pintro b{color:var(--ink);font-weight:600}\n" +
  ".sheet .pintro.small{font-size:var(--fs-s)}\n" +
  ".sheet .hm-row .rend{flex:none;display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;margin-left:6px}\n" +
  ".sheet .hm-row .rend .disc{width:40px;height:40px}\n" +
  ".sheet .hm-row .rend.ico{background:var(--f-raise);border:1px solid var(--f-line2);color:var(--ink)}\n" +
  ".sheet .hm-row .rend.ico svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9}\n" +
  ".sheet .hm .hm-row.nochev .hm-c{display:none}\n" +
  /* a switch: its name with its picture, the buttons as tiles, the lights it acts on */
  ".sheet .swhead{display:flex;align-items:center;gap:14px;padding:4px 16px 14px}\n" +
  ".sheet .swhead .ic{flex:none}\n" +
  ".sheet .swhead .ic svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.8}\n" +
  ".sheet .swhead .nm{flex:1;font-size:22px;font-weight:700;line-height:1.15;overflow-wrap:anywhere}\n" +
  ".sheet .btiles{display:flex;gap:10px;overflow-x:auto;padding:4px 0 14px;scrollbar-width:none}\n" +
  ".sheet .btiles::-webkit-scrollbar{display:none}\n" +
  ".sheet .btile{flex:1 1 0;min-width:76px;height:104px;border-radius:var(--r-s);background:var(--f-raise);border:1px solid var(--f-line2);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:16px;gap:12px;cursor:pointer}\n"
  + ".sheet .btile.wordmark .ic svg{width:34px;height:34px;stroke:none}\n" +
  ".sheet .btile.sel{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc)}\n" +
  /* the headings, their round buttons and the rows without a card share the inset of the text in the cards */
  ".sheet .swhead~.lbrow,.sheet .swhead~div .lbrow{padding:0 16px;margin-left:0;margin-right:0}\n" +
  ".sheet .swhead~.hm-label,.sheet .swhead~div .hm-label{padding-left:16px;margin-left:0}\n" +
  ".sheet .swhead~.hm-row,.sheet .swhead~div>.hm-row{padding-left:16px;padding-right:16px}\n" +
  ".sheet .btile .ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}\n" +
  ".sheet .btile b{font-size:var(--fs-s);font-weight:500;text-align:center;padding:0 6px}\n" +
  ".sheet .hm-row.busy{pointer-events:none}\n" +
  ".sheet .hm-row.busy .hm-i{position:relative}\n" +
  ".sheet .hm-row.busy .hm-i svg{visibility:hidden}\n" +
  ".sheet .hm-row.busy .hm-i:after{content:'';position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;box-sizing:border-box;border-radius:50%;border:2px solid var(--f-line2);border-top-color:var(--ink);animation:hpbusy .8s linear infinite}\n" +
  "@keyframes hpbusy{to{transform:rotate(360deg)}}\n" +
  "@media(prefers-reduced-motion:reduce){.sheet .hm-row.busy .hm-i:after{animation:none}}\n" +
  ".sheet .hpk-list{margin:0 0 var(--sp);border-radius:var(--r-m);background:var(--f-raise);border:1px solid var(--f-line2);overflow:hidden}\n" +
  ".sheet .hpk-n{font-size:var(--fs-l);font-weight:500}\n" +
  ".sheet .hpk-s{font-size:var(--fs-s)}\n" +
  ".sheet .rnname{width:100%;margin:0 0 var(--sp);padding:16px;border:1px solid var(--f-line2);border-radius:var(--r-row);background:var(--f-raise);font-size:var(--fs-l)}\n" +
  ".sheet .selroom{display:flex;align-items:center;gap:12px;margin:0 0 var(--sp);padding:12px 14px;border-radius:var(--r-row);background:var(--f-raise);border:1px solid var(--f-line2)}\n" +
  ".sheet .selroom .ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8}\n" +
  ".sheet .selroom b{display:block;font-size:var(--fs-m);font-weight:600}\n" +
  ".sheet .selroom i{display:block;font-style:normal;font-size:var(--fs-s);color:var(--ink2)}\n" +
  /* scenes: round tiles with the colours of the scene, a scene's page */
  ".sheet .pgrid{display:flex;flex-wrap:wrap;gap:10px;padding:2px 0 var(--sp)}\n" +
  ".sheet .sitem{flex:none;width:calc(25% - 8px);min-width:74px;height:96px;border-radius:var(--r-row);background:var(--f-raise);border:1px solid var(--f-line2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:6px;cursor:pointer}\n" +
  ".sheet .sitem .dc{width:44px;height:44px}\n" +
  ".sheet .sitem.on{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc)}\n" +
  ".sheet .sitem b{font-size:var(--fs-s);font-weight:500;line-height:1.2;text-align:center;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}\n" +
  ".sheet .pgrid.scrows{display:block;overflow-x:auto;scrollbar-width:none}\n" +
  ".sheet .pgrid.scrows .scr{display:flex;align-items:center;gap:10px;width:max-content;margin-bottom:10px}\n" +
  ".sheet .pgrid.scrows .sitem{width:88px}\n" +
  ".sheet .scenepg{--bg:transparent}\n" +
  ".sheet .schead{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px;padding:18px 16px 16px;margin:0 0 var(--sp);border-radius:var(--r-m);background:linear-gradient(160deg,color-mix(in srgb,var(--sc1,#8a7a4a) 55%,transparent),color-mix(in srgb,var(--sc2,#2a2a2c) 45%,transparent) 70%,transparent)}\n" +
  ".sheet .schead .big{flex:0 0 100%;order:-1;width:46px;height:46px}\n" +
  ".sheet .schead .big .disc{width:46px;height:46px}\n" +
  ".sheet .schead .nm{flex:1;font-size:26px;font-weight:700;line-height:1.1;overflow-wrap:anywhere}\n" +
  ".sheet .lightsbar{margin:var(--sp-head)}\n" +
  ".sheet .colorsbtn,.sheet .resetbtn,.sheet .deletebtn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--f-line2);border-radius:999px;background:var(--f-raise);color:var(--ink);padding:10px 18px;font-size:var(--fs-m);font-weight:600;cursor:pointer}\n" +
  ".sheet .colorsbtn svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\n" +
  ".sheet .resetbtn,.sheet .deletebtn{display:flex;width:100%;margin:12px 0}\n" +
  ".sheet .deletebtn{border-color:#c0504e;color:#ff9b97}\n" +
  ".sheet .spsheet{padding:20px 16px 8px;text-align:center}\n" +
  ".sheet .spcap{display:block;font-size:var(--fs-xs);letter-spacing:.14em;color:var(--ink2)}\n" +
  ".sheet .spval{display:block;font-size:var(--fs-l);font-weight:600;margin:4px 0 20px}\n" +
  ".sheet .sptrack{position:relative;height:8px;border-radius:4px;background:var(--f-line2);margin:0 12px;touch-action:none;cursor:pointer}\n" +
  ".sheet .spfill{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--acc)}\n" +
  ".sheet .spthumb{position:absolute;top:50%;width:22px;height:22px;border-radius:50%;background:#fff;margin:-11px 0 0 -11px;box-shadow:0 1px 4px rgba(0,0,0,.4)}\n" +
  ".sheet .spticks{display:flex;justify-content:space-between;margin:12px 2px 0;font-size:var(--fs-xs);color:var(--ink2)}\n" +
  /* entertainment areas and what is chosen among lights */
  ".sheet .ltiles{display:flex;gap:10px;overflow-x:auto;padding:0 0 6px;scrollbar-width:none}\n" +
  ".sheet .ptile.sm{position:relative;flex:none;width:92px;height:108px;border-radius:var(--r-s);background:var(--f-raise);border:1px solid var(--f-line2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-size:var(--fs-s);text-align:center}\n" +
  ".sheet .ptile .ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8}\n" +
  ".sheet .ptile b{font-weight:500;padding:0 6px}\n" +
  ".sheet .ptile .minus{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);width:24px;height:24px;border-radius:50%;border:0;background:#d8353b;color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}\n" +
  ".sheet .ptile .minus svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.4}\n" +
  ".sheet .hm-group:empty{display:none}\n" +
  ".sheet .hm .hm-row.radio.checked .hm-ck{background:var(--acc);border-color:var(--acc)}\n" +
  ".sheet .hm-group.cards{border:0;margin:0 0 var(--sp)}\n" +
  ".sheet .hm-group.cards .hm-row{border-radius:var(--r-row)}\n" +
  ".sheet .hm-title .hm-pen{top:50%;bottom:auto;margin-top:-19px}\n" +
  ".sheet .hwe-head .hwe-pen{margin-top:-25px}\n" +
  ".sheet .hwe-lcard{background:none;padding:0}\n" +
  ".sheet .hwe-lcard .selroom{margin:0 0 var(--sp)}\n" +
  ".sheet .hwe-lh{padding:var(--sp) 6px}\n" +
  ".sheet .pgrid.links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));justify-items:stretch;gap:10px}\n" +
  ".sheet .pgrid.links .ptile{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px;border-radius:var(--r-row);background:var(--f-raise);border:1px solid var(--f-line2);text-align:center;font-size:var(--fs-s);cursor:pointer}\n" +
  ".sheet .pgrid.links .ptile .ic{width:36px;height:36px;border-radius:50%;background:var(--f-line2);display:flex;align-items:center;justify-content:center}\n" +
  ".sheet .pfield{margin:0 0 var(--sp)}\n" +
  ".sheet .pfield input{display:block;width:100%;box-sizing:border-box;padding:16px;border:1px solid var(--f-line2);border-radius:var(--r-row);background:var(--f-raise);color:inherit;font:inherit;font-size:var(--fs-l)}\n" +
  ".sheet .ptile.sm .minus{left:auto;right:4px;top:4px;bottom:auto;transform:none}\n" +
  /* automations: groups of cards */
  ".sheet .agroup{margin-top:var(--sp)}\n" +
  ".sheet .ahead{display:flex;align-items:center;gap:12px;padding:6px 4px 10px}\n" +
  ".sheet .ahead .ic svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7}\n" +
  ".sheet .ahead b{flex:1;font-size:var(--fs-m);font-weight:600}\n" +
  ".sheet .ahead i{font-style:normal;color:var(--ink2);font-size:var(--fs-s)}\n" +
  ".sheet .agroup.folded .acards{display:none}\n" +
  ".sheet .acards{display:flex;flex-direction:column;gap:var(--sp)}\n" +
  ".sheet .acard{display:flex;align-items:center;gap:12px;background:var(--f-raise);border:1px solid var(--f-line2);border-radius:var(--r-m);padding:14px 16px;cursor:pointer}\n" +
  ".sheet .acard .tx{flex:1;min-width:0}\n" +
  ".sheet .acard b{display:block;font-size:var(--fs-m);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n" +
  ".sheet .acard .tx i{display:block;font-style:normal;font-size:var(--fs-s);color:var(--ink2);margin-top:2px}\n" +
  /* time wheels (the time updates are installed) and the scene cycle's rows */
  ".sheet .wheels{position:relative;display:flex;justify-content:center;padding:6px 16px 10px;background:var(--f-raise)}\n" +
  ".sheet .wheels .band{position:absolute;left:16px;right:16px;top:50%;height:36px;margin-top:-12px;border-radius:10px;background:var(--f-line2);opacity:.6;pointer-events:none}\n" +
  ".sheet .wheel{position:relative;flex:1;height:180px;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;text-align:center}\n" +
  ".sheet .wheel::-webkit-scrollbar{display:none}\n" +
  ".sheet .wheel .pad{height:72px}\n" +
  ".sheet .wheel .wv{height:36px;line-height:36px;scroll-snap-align:center;font-size:17px;font-variant-numeric:tabular-nums}\n" +
  ".sheet .lifting{position:relative;z-index:60;box-shadow:0 10px 28px rgba(0,0,0,.45);filter:brightness(1.2);transition:none!important}\n" +
  ".sheet .hm-group.cyc .hm-row{touch-action:pan-y;user-select:none;-webkit-user-select:none}\n" +
  ".sheet .hm .hm-group.card{overflow:hidden}\n"
  + ".sheet .htabs{display:flex;gap:6px;padding:4px;margin:0 0 var(--sp);border-radius:var(--r-row);background:var(--f-raise);border:1px solid var(--f-line2)}\n"
  + ".sheet .htabb{flex:1;border:0;border-radius:calc(var(--r-row) - 4px);background:none;color:var(--ink2);padding:9px 6px;font-size:var(--fs-m);font-weight:600;cursor:pointer}\n"
  + ".sheet .htabb.on{background:var(--f-line2);color:var(--ink)}\n"
  + ".sheet .hd h1{display:none}\n"
  + ".sheet .hd .acts{display:flex;justify-content:flex-end;margin-bottom:var(--sp)}\n"
  + ".sheet button.tg{width:46px;height:28px;border-radius:14px;border:0;background:var(--f-line2);position:relative;cursor:pointer;flex:none;padding:0}\n"
  + ".sheet button.tg i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s}\n"
  + ".sheet button.tg.on{background:var(--acc)}\n"
  + ".sheet button.tg.on i{transform:translateX(18px)}\n";

/* What Hue Plus offers, read from Home Assistant's registry and states (so a page shows only what exists): the bridge's entities, the lights, what belongs to one light, the
 updates, and the bridge's own data (a service that answers). It was the dashboard's `Integrations.hueplus`; now it is this plugin's. */

var hueplus={
 /* The entities of the bridge, by what they are for. The registry's unique_id of one is "<bridge>_<key>"; the bridge id is read from the Zigbee
  channel sensor, which a bridge always has. Returns {key: entity_id}, or null when no bridge of Hue Plus has its bridge module on. */
 BRIDGE_KEYS:["auto_update","auto_update_time","check_update","search","zigbee_channel","matter_fabrics","authorized_apps","home_and_away","firmware","bridge_update","update_state","device_search","service_internet","service_remoteaccess"],
 bridge:function(h){
  var tail="_zigbee_channel",ids=Object.keys(h.entities||{}),uid=null;
  for(var i=0;i<ids.length&&!uid;i++){
   var e=h.entities[ids[i]];
   if(e.platform==="hue_plus"&&e.unique_id&&e.unique_id.length>tail.length&&e.unique_id.slice(-tail.length)===tail)uid=e.unique_id.slice(0,-tail.length);
  }
  if(!uid)return null;
  var out={};
  ids.forEach(function(id){
   var e=h.entities[id];
   if(e.platform!=="hue_plus"||!e.unique_id||e.unique_id.indexOf(uid+"_")!==0)return;
   var key=e.unique_id.slice(uid.length+1);
   if(hueplus.BRIDGE_KEYS.indexOf(key)>=0)out[key]=id;
  });
  return out;
 },
 /* The lights of Hue Plus (not rooms, zones or gradient zones): entity ids whose state carries the bridge's id of the light. */
 lights:function(h){
  return Object.keys(h.entities||{}).filter(function(id){
   var e=h.entities[id],s=h.states[id];
   return e.platform==="hue_plus"&&id.indexOf("light.")===0&&s&&s.attributes&&s.attributes.hue_light_id;
  });
 },
 /* What belongs to one light: its power-on select, identify button and firmware update (the registry's unique_id ends with the light's id, or with the id of its device for the update). */
 forLight:function(h,id){
  var hue=h.states[id]&&h.states[id].attributes.hue_light_id,out={};
  if(!hue)return out;
  Object.keys(h.entities||{}).forEach(function(k){
   var e=h.entities[k];
   if(e.platform!=="hue_plus"||!e.unique_id||e.device_id!==h.entities[id].device_id)return;
   if(e.unique_id.slice(-("_powerup_"+hue).length)==="_powerup_"+hue)out.powerup=k;
   else if(e.unique_id.slice(-("_identify_"+hue).length)==="_identify_"+hue)out.identify=k;
   else if(k.indexOf("update.")===0)out.update=k;
  });
  return out;
 },
 /* Firmware updates of Hue Plus's devices: update entity ids. */
 updates:function(h){
  return Object.keys(h.entities||{}).filter(function(id){return id.indexOf("update.")===0&&h.entities[id].platform==="hue_plus"});
 },
 /* What the bridge itself holds (lists of automations, entertainment areas, ...), asked for when a page opens. */
 resources:function(kinds){return window.HA.serviceResponse("hue_plus","get_resources",{kinds:kinds})},
 /* Whether the integration is installed and offers this service (its modules that are switched off register nothing extra, but the
  service list of Home Assistant only has what is loaded). */
 has:function(h,service){return !!(h&&h.services&&h.services.hue_plus&&h.services.hue_plus[service])}
};

/* The edits of the Hue Plus menu, kept as a draft for each device until they are saved to the bridge.
 A draft belongs to one device: a light, a switch (an accessory) or a MotionAware area. Changing a setting only changes its draft; Save on that device sends that device's
 changes to the bridge, and nothing else. Nothing in this file touches the page or the bridge: huemenu.js draws the drafts and sends them. */

/* key of a device -> {changes: {field: value}}. A key is "<kind>:<id>" (light, acc, marea). */
var HMD = {};

/* What a device was just saved with, key -> {field: {value, until}}. A light tells its new setting a moment after the bridge took it; until it does, the page keeps
 showing what was saved instead of going back to the old value. */
var HMD_SAVED = {};
var HMD_SAVED_MS = 15000;

function hmdKey(kind, id) {
  return kind + ":" + id;
}

/* Stages `value` for a field. A value equal to `actual` (when it is known) is the same as no change, so the draft is dropped when nothing is left in it. */
function hmdStage(key, field, value, actual) {
  var d = HMD[key] || (HMD[key] = { changes: {} });
  if (actual !== undefined && JSON.stringify(actual) === JSON.stringify(value)) delete d.changes[field];
  else d.changes[field] = value;
  if (!Object.keys(d.changes).length) delete HMD[key];
}

/* What a page shows for a field: the staged value, else what was just saved and is not confirmed yet, else `actual`. */
function hmdValue(key, field, actual) {
  var d = HMD[key];
  if (d && Object.prototype.hasOwnProperty.call(d.changes, field)) return d.changes[field];
  var s = (HMD_SAVED[key] || {})[field];
  if (s) {
    if (JSON.stringify(s.value) === JSON.stringify(actual) || Date.now() > s.until) {
      delete HMD_SAVED[key][field];
      return actual;
    }
    return s.value;
  }
  return actual;
}

function hmdStaged(key, field) {
  var d = HMD[key];
  return d && Object.prototype.hasOwnProperty.call(d.changes, field) ? d.changes[field] : undefined;
}

function hmdDirty(key) {
  return !!HMD[key];
}

function hmdChanges(key) {
  return Object.assign({}, (HMD[key] || {}).changes);
}

function hmdDiscard(key) {
  delete HMD[key];
}

/* The draft is saved: it goes, and what it held is remembered until the device shows it. */
function hmdSaved(key) {
  var d = HMD[key],
    seen = (HMD_SAVED[key] = HMD_SAVED[key] || {});
  Object.keys((d || {}).changes || {}).forEach(function (f) {
    seen[f] = { value: d.changes[f], until: Date.now() + HMD_SAVED_MS };
  });
  delete HMD[key];
}

function hmdClear() {
  HMD = {};
  HMD_SAVED = {};
}

/* A press the way the bridge writes it, from what configure_button is given: the shapes the page reads (hmPressKind, hmPressScenes, hmTimeSlots) work on both, so a staged press
 and a press read from the bridge are drawn by the same code. `what` is {action, scene, scenes, slots, with_off, repeat_timeout} as huemenu.js builds it. */
function hmSpecFrom(what) {
  var recall = function (id) {
      return { action: { recall: { rid: id, rtype: "scene" } } };
    },
    off = { enabled: !!what.with_off },
    timeout = { seconds: what.repeat_timeout || 3 };
  if (what.action === "scene") return { recall_single_extended: { actions: [recall(what.scene)], with_off: off } };
  if (what.action === "scene_cycle")
    return {
      scene_cycle_extended: {
        repeat_timeout: timeout,
        slots: (what.scenes || []).map(function (id) {
          return [recall(id)];
        }),
        with_off: off,
      },
    };
  if (what.action === "time_based")
    return {
      time_based_extended: {
        repeat_timeout: timeout,
        slots: (what.slots || []).map(function (s) {
          var t = String(s.time).split(":");
          return { actions: [recall(s.scene)], start_time: { hour: Number(t[0]), minute: Number(t[1]) } };
        }),
        with_off: off,
      },
    };
  return { action: { dim_up: "dim_up", dim_down: "dim_down", all_off: "all_off", home_off: "home_off" }[what.action] || "do_nothing" };
}

/* What the Hue Plus menu and the dashboard's areas share: whether Hue Plus is there, asking the bridge for what it holds, and the exchange of areas with the bridge. The menu pages themselves are in huemenu.js. */

var HP_ICON = "lights";

/* The pages: key -> [title, icon, builder(b, id)]. A key may carry an id after a colon ("hue-light:light.desk_lamp"). huemenu.js adds the menu's own pages. */
var HP_PAGES = {
  "hue-import": ["import_from_the_hue_bridge", "target", hpImportList],
  "hue-read": ["read_from_the_hue_bridge", "target", hpReadList],
};

function hpShown() {
  return hueplus.has(H(), "get_resources") && !!hueplus.bridge(H());
}

function hpBridgeEnts() {
  return hueplus.bridge(H()) || {};
}

function hpNote(text) {
  return pill("info", text, {});
}

/* The element a page may put its look on: in the panel the page's own frame (which the panel clears for the next page), in Home Control the page's body (the dashboard's popup is shared by the pages that follow). */
function hpRoot(b) {
  return window.HueHost && b.parentNode ? b.parentNode : b;
}

function hpName(id) {
  return A(id).friendly_name || id;
}

/* Draws what the bridge says into a box, after asking for it; a failed or empty answer says so instead of leaving the page blank. `again()` asks once more (after a change). */
function hpLoad(b, kinds, draw) {
  var box = mk("div");
  b.appendChild(box);
  function ask() {
    box.innerHTML = "";
    box.appendChild(hpNote(_T("loading")));
    hueplus.resources(kinds).then(
      function (r) {
        box.innerHTML = "";
        draw(box, r || {}, ask);
      },
      function () {
        box.innerHTML = "";
        box.appendChild(hpNote(_T("couldn_t_read_the_hue_bridge")));
      }
    );
  }
  ask();
  return box;
}

/* A service call that says whether it went through: a promise that rejects when it was not sent (callRaw gives nothing back when Home Assistant cannot be reached) or failed. callRaw tells the user of both itself. */
function hpCall(domain, service, data) {
  var p = callRaw(domain, service, data);
  return p ? Promise.resolve(p) : Promise.reject(new Error("not sent"));
}

/* A change to the bridge, then the list is read again. The service finishes when the bridge has answered, so the list is read after the change succeeded or failed, never before. */
function hpDo(again, service, data) {
  var done = callRaw("hue_plus", service, data);
  Promise.resolve(done).then(again, again);
}

/* ---- the dashboard's areas and the bridge's entertainment areas ----
 The dashboard's areas hold any light, Hue or not, and work without Hue Plus. When it is installed they can exchange their Hue lights and positions with the
 bridge's entertainment areas: nothing below runs, or is shown, without it. */

/* The bridge and the area editor count y the other way round. The bridge's y runs from the left corner of the room (-1) to the back corner (1), as the Hue app draws it; the editor's
 runs from the back corner (-1) to the left corner (1). x and the height are the same. A light is turned over with this on its way in and on its way out, so it stands where the Hue app shows it. */
function hpFlip(y) {
  return y ? -y : 0;
}

/* The room (else a zone) a light is in, by the bridge's own id of the light: two lights can have the same name in different rooms, so a list of lights says which room each is in. */
function hpRoomOfHueLight(hue) {
  if (!hue) return null;
  /* the rooms are read from the bridge once, when a page first asks which room a light is in; the page is drawn again when they are in */
  if (typeof HM_READY !== "undefined" && !HM_READY && !HM_READING) hmEnsure();
  function within(kind) {
    return ((HM && HM[kind]) || []).filter(function (g) {
      return (g.lights || []).indexOf(hue) >= 0;
    })[0];
  }
  return within("rooms") || within("zones") || null;
}

function hpRoomOfLight(id) {
  return hpRoomOfHueLight(A(id).hue_light_id);
}

/* "Ceiling light · Living room". */
function hpLightLabel(name, hue) {
  var room = hpRoomOfHueLight(hue);
  return room ? name + " · " + room.name : name;
}

function hpEntityLabel(id) {
  return hpLightLabel(hpName(id), A(id).hue_light_id);
}

function hpHueId(entity) {
  return A(entity).hue_light_id || null;
}

function hpEntityOf(hueId) {
  return (
    hueplus.lights(H()).filter(function (id) {
      return hpHueId(id) === hueId;
    })[0] || null
  );
}

/* Rows at the end of the area editor: send this area's Hue lights to the bridge, or take positions from a bridge area. */
function hpAreaActions(box, draft) {
  if (!hpShown() || !isAdmin()) return;
  var hue = draft.lights.filter(function (l) {
    return hpHueId(l.id);
  });
  box.appendChild(
    pill("target", _T("send_to_the_hue_bridge"), {
      sub: function () {
        var other = draft.lights.length - hue.length;
        return cntS(hue.length, _T("hue_light"), _T("hue_lights")) + (other ? " · " + other + " " + _T("stay_here") : "");
      },
      tap: function () {
        hpSendArea(draft);
      },
    })
  );
  box.appendChild(
    pill("restart", _T("read_from_the_hue_bridge"), {
      sub: function () {
        return _T("takes_the_positions_of_its_lights");
      },
      tap: function () {
        showPopup("hue-read", true);
      },
    })
  );
}

/* The bridge's area of the same name is changed, or one is made. Only the area's Hue lights go: the others stay on the dashboard. */
function hpSendArea(draft) {
  var name = String(draft.name || "").trim(),
    lights = draft.lights
      .filter(function (l) {
        return hpHueId(l.id);
      })
      .map(function (l) {
        return { light: hpHueId(l.id), x: l.x, y: hpFlip(l.y), z: l.z };
      });
  if (!name) {
    toast(_T("give_the_area_a_name"));
    return;
  }
  if (!lights.length) {
    toast(_T("no_hue_lights_in_this_area"));
    return;
  }
  hueplus.resources(["entertainment_areas"]).then(
    function (r) {
      var named = ((r && r.entertainment_areas) || []).filter(function (a) {
          return String(a.name).toLowerCase() === name.toLowerCase();
        }),
        found = named[0];
      /* more than one area with this name: which one is meant cannot be guessed, so none is changed */
      if (named.length > 1) {
        toast(_T("more_than_one_area_has_this_name"));
        return;
      }
      if (found) call("hue_plus", "update_entertainment_area", { area: found.id, lights: lights });
      else call("hue_plus", "create_entertainment_area", { name: name, area_type: "other", lights: lights });
      toast(_T("sent_to_the_hue_bridge"));
    },
    function () {
      toast(_T("couldn_t_read_the_hue_bridge"));
    }
  );
}

/* A bridge area's lights as dashboard lights {id, x, y, z}: those Home Assistant has, and (when `only` is given) that belong to it. */
function hpAreaLightsOf(area, only) {
  var out = [];
  (area.lights || []).forEach(function (l) {
    var id = hpEntityOf(l.light_id);
    if (!id || (only && !only[id])) return;
    out.push({ id: id, x: eaClamp(l.x || 0), y: eaClamp(hpFlip(l.y || 0)), z: eaClamp(l.z || 0) });
  });
  return out;
}

function hpBridgeAreas(b, draw) {
  hpLoad(b, ["entertainment_areas"], function (box, r) {
    var list = r.entertainment_areas || [];
    if (!list.length) box.appendChild(hpNote(_T("nothing_found")));
    list.forEach(function (a) {
      draw(box, a);
    });
  });
}

/* In a room's list of areas: a new area made from one of the bridge. It opens in the editor, so nothing is saved until the user says so. */
function hpAreaImport(box, room) {
  if (!hpShown() || !isAdmin()) return;
  box.appendChild(
    pill("plus", _T("import_from_the_hue_bridge"), {
      sub: function () {
        return _T("an_entertainment_area_of_the_bridge");
      },
      tap: function () {
        showPopup("hue-import:" + room, true);
      },
    })
  );
}

function hpImportList(b, room) {
  var here = {};
  eaRoomLights(room).forEach(function (l) {
    here[l.id] = 1;
  });
  hpBridgeAreas(b, function (box, a) {
    var lights = hpAreaLightsOf(a, here);
    box.appendChild(
      pill("target", a.name, {
        sub: function () {
          return cntS(lights.length, _T("light"), _T("lights")) + " " + _T("in_this_room");
        },
        tap: function () {
          if (!lights.length) {
            toast(_T("none_of_its_lights_are_in_this_room"));
            return;
          }
          closeLayer();
          openArea(room, null, { id: "", name: a.name, room: room, lights: lights, dummies: [] });
        },
      })
    );
  });
}

/* In the area editor: the positions of a bridge area's lights, for the lights of this room. */
function hpReadList(b) {
  hpBridgeAreas(b, function (box, a) {
    box.appendChild(
      pill("target", a.name, {
        sub: function () {
          return cntS((a.lights || []).length, _T("light"), _T("lights"));
        },
        tap: function () {
          var have = {};
          eaRoomLights(areaEditor().room).forEach(function (l) {
            have[l.id] = 1;
          });
          areaEditor().draft.lights.forEach(function (l) {
            have[l.id] = 1;
          });
          var got = hpAreaLightsOf(a, have);
          if (!got.length) {
            toast(_T("none_of_its_lights_are_in_this_room"));
            return;
          }
          got.forEach(function (g) {
            var mine = areaEditor().draft.lights.filter(function (l) {
              return l.id === g.id;
            })[0];
            if (mine) {
              mine.x = g.x;
              mine.y = g.y;
              mine.z = g.z;
            } else areaEditor().draft.lights.push(g);
          });
          closeLayer();
          rebuildArea();
        },
      })
    );
  });
}

/* ---- editing an entertainment area on the bridge itself ----
 The placement editor opens on the bridge's area, not on one of the dashboard's: its lights are the Hue lights, what is saved goes to the bridge, and the dashboard's own areas do not change. */

/* The editor's draft of a bridge area. A light of the area that Home Assistant has no entity for cannot be moved here; it is kept as it is (`kept`) and sent back with the others. */
function hpBridgeDraft(area) {
  var lights = [],
    kept = [];
  (area.lights || []).forEach(function (l) {
    var id = hpEntityOf(l.light_id);
    if (id) lights.push(hpBarOf(l, { id: id, x: eaClamp(l.x || 0), y: eaClamp(hpFlip(l.y || 0)), z: eaClamp(l.z || 0), balance: l.balance }));
    else kept.push({ light: l.light_id, x: l.x, y: l.y, z: l.z, balance: l.balance });
  });
  return { id: area.id, name: area.name, room: "", lights: lights, dummies: [], kept: kept };
}

/* A light the bridge holds several positions for (a strip, a tube: its ends, or more along it) is a bar in the editor: its middle, the way it points (a, around; p, up) and its length, worked out
 from the first and last position. `n` is how many positions the bridge has, for writing them back. */
function hpBarOf(l, light) {
  var ps = (l.positions || []).filter(function (p) {
    return p && typeof p.x === "number";
  });
  if (ps.length < 2) return light;
  var a = ps[0],
    b = ps[ps.length - 1],
    dx = b.x - a.x,
    dy = hpFlip(b.y) - hpFlip(a.y),
    dz = b.z - a.z,
    len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  light.n = ps.length;
  if (len < 0.05) return light;
  light.x = eaClamp((a.x + b.x) / 2);
  light.y = eaClamp((hpFlip(a.y) + hpFlip(b.y)) / 2);
  light.z = eaClamp((a.z + b.z) / 2);
  light.a = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
  light.p = Math.round((Math.atan2(dz, Math.sqrt(dx * dx + dy * dy)) * 180) / Math.PI);
  light.len = Math.round(len * 100) / 100;
  return light;
}

/* The positions of a bar for the bridge: `n` of them, evenly from one end to the other (the bridge's y, which runs the other way). Nothing for a light with one position. */
function hpBarPositions(light) {
  if (!(light.n > 1) || !light.len) return null;
  var a = ((light.a || 0) * Math.PI) / 180,
    p = ((light.p || 0) * Math.PI) / 180,
    out = [];
  for (var i = 0; i < light.n; i++) {
    var t = (i / (light.n - 1) - 0.5) * light.len;
    out.push({
      x: eaClamp(light.x + t * Math.cos(a) * Math.cos(p)),
      y: hpFlip(eaClamp(light.y + t * Math.sin(a) * Math.cos(p))),
      z: eaClamp(light.z + t * Math.sin(p)),
    });
  }
  return out;
}

function hpEditOnBridge(area, after) {
  openExternalArea("hue_plus", hpBridgeDraft(area), { id: area.id, after: after || null, note: _T("hm_this_area_is_on_the_bridge") });
}

/* The lights that can be put in a bridge area: the Hue Plus lights (the ones Hue lights, not groups). */
function hpBridgeLights() {
  return hueplus.lights(H()).map(function (id) {
    return { id: id, name: hpEntityLabel(id), icon: hpHueLightIcon(A(id).hue_light_id) };
  });
}

/* Saves the area to the bridge and goes on to `leave`. Gives back false when it cannot be saved (no name, no light), else a promise of whether the bridge took it. */
function hpSaveBridge(leave) {
  var d = areaEditor().draft,
    name = String(d.name || "").trim();
  if (!name) {
    toast(_T("give_the_area_a_name"));
    return false;
  }
  var lights = d.kept
    .concat(
      d.lights.map(function (l) {
        var every = hpBarPositions(l),
          first = every ? every[0] : { x: l.x, y: hpFlip(l.y), z: l.z };
        return { light: hpHueId(l.id), x: first.x, y: first.y, z: first.z, positions: every, balance: l.balance };
      })
    )
    .map(function (l) {
      var o = { light: l.light, x: l.x, y: l.y, z: l.z };
      if (l.positions) o.positions = l.positions;
      if (typeof l.balance === "number") o.balance = l.balance;
      return o;
    });
  if (!lights.length) {
    toast(_T("add_at_least_one_light"));
    return false;
  }
  var after = areaEditor().external.after;
  return hpCall("hue_plus", "update_entertainment_area", { area: areaEditor().external.id, name: name, lights: lights }).then(
    function () {
      toast(_T("hm_saved_to_the_bridge"));
      eaIdentifyOff();
      areaEditor().saved = JSON.stringify(areaEditor().draft);
      if (after) after();
      setPopGuard(null);
      leave();
      return true;
    },
    function () {
      toast(_T("hm_the_bridge_did_not_accept_this"));
      return false;
    }
  );
}

/* The Hue Plus menu in Settings, laid out like the settings of the Hue app: a big heading, labelled groups of flat rows (icon, name, value, arrow), tiles for lights,
 checklists for a choice, and a few buttons at the end. Everything shown comes from Hue Plus: its entities and what `hue_plus.get_resources` asks the bridge.
 hueplus.js keeps what the area editor needs (hpShown, hpLoad, hpDo, hpName, the bridge-area import); this file only draws the menu pages. */

/* What the bridge said, by kind of resource. Everything the menu shows is read once, when the menu opens (one loading screen); after that every page draws at once from here.
   The edits of a device are not written here but kept as a draft (hmdraft.js) until that device is saved. */
var HM = {};
var HM_KINDS = ["accessories", "scenes", "rooms", "zones", "entertainment_areas", "motion_areas", "automations", "apps", "bridge", "devices", "home_and_away", "controls", "supported_resources"];
var HM_READY = false;
var HM_READING = null;

/* The one read. Every page that needs the data waits for the same answer. */
function hmRead() {
  HM_READING = hueplus.resources(HM_KINDS).then(
    function (r) {
      HM_KINDS.forEach(function (k) {
        HM[k] = (r || {})[k];
      });
      HM_READY = true;
      HM_READING = null;
    },
    function (e) {
      HM_READING = null;
      throw e;
    }
  );
  return HM_READING;
}

function hmReady() {
  if (HM_READY) return Promise.resolve();
  return HM_READING || hmRead();
}

/* Whether the bridge has a kind of resource, by its own list (a Hue Bridge v2 has no motion areas). A bridge that lists nothing is taken to have it. */
function hmSupports(kind) {
  var kinds = HM.supported_resources || [];
  return !kinds.length || kinds.indexOf(kind) >= 0;
}

/* A page that draws from HM by itself (its rows read it when they refresh) only needs the data to be there. */
function hmEnsure() {
  hmReady().then(refresh, function () {});
}

/* The menu belongs to the popup it was opened in: a popup opened later reads the bridge again and starts with no drafts. */
var HM_SHEET = null;

function hmSession() {
  if (HM_SHEET === currentSheet()) return;
  HM_SHEET = currentSheet();
  /* A host that is all Hue (Hue Plus's own panel) keeps what it read, so a page is drawn at once; it is read again behind the page, which then shows what changed. */
  if (HC.keepsBridgeData && HM_READY) {
    hmdClear();
    if (!HM_READING) hmRead().then(refresh, function () {});
    return;
  }
  HM = {};
  HM_READY = false;
  HM_READING = null;
  hmdClear();
}

function hmList(kind) {
  var v = HM[kind];
  return Array.isArray(v) ? v : [];
}

function hmMotionAreas() {
  return (HM.motion_areas && HM.motion_areas.areas) || [];
}

/* ---- the pieces ---- */

function hmBox(b) {
  b.classList.add("hm");
  /* the page that is being drawn is the one a DONE row (HC.onDone, hueapp.js) belongs to */
  HP_DONE_PAGE = { body: b, fn: null, row: null };
  hmSession();
}

/* The big heading under the popup's title bar: an icon, a name and, when given, a second line. `name` may be a function (read again whenever the page refreshes). */
function hmTitle(icon, name, sub) {
  var t = mk("div", "hm-title", "<span class='hm-bigi'>" + svg(icon) + "</span><span class='hm-tt'><b></b><i></i></span>");
  if (!icon) t.removeChild(t.firstChild);
  var nm = t.querySelector("b"),
    sb = t.querySelector("i");
  t.refresh = function () {
    nm.textContent = typeof name === "function" ? name() : name;
    var s = typeof sub === "function" ? sub() : sub;
    sb.textContent = s || "";
    sb.style.display = s ? "" : "none";
  };
  reg(t.refresh);
  return t;
}

function hmLabel(text) {
  return mk("div", "hm-label").appendChild(document.createTextNode(text)).parentNode;
}

function hmGroup(rows) {
  var g = mk("div", "hm-group");
  rows.forEach(function (r) {
    if (r) g.appendChild(r);
  });
  return g;
}

/* One row. o: icon, title, sub, val (text or function), tap (a popup key or a function), toggle {get, set}, check (function), danger.
   An arrow shows when a tap opens another page (a popup key); a toggle or a tick shows at the end of the row. */
function hmRow(o) {
  var key = typeof o.tap === "string" ? o.tap : null,
    r = mk("div", "hm-row" + (o.tap || o.toggle ? " tap" : "") + (o.danger ? " danger" : "") + (o.stack ? " stack" : "") + (o.blue ? " blueic" : "") + (o.chev ? " keepchev" : "") + (o.radio ? " radio" : "") + (o.radioend ? " radioend" : ""));
  r.innerHTML =
    (o.ldisc ? "<span class='hm-ldisc'></span>" : "") +
    (o.icon ? "<span class='hm-i'>" + svg(o.icon) + "</span>" : "") +
    "<span class='hm-t'><span class='hm-n'></span><span class='hm-s'></span></span><span class='hm-v'></span>" +
    (o.disc ? "<span class='hm-disc'></span>" : "") +
    (o.toggle ? "<span class='hm-sw'><i></i></span>" : "") +
    (o.check ? "<span class='hm-ck'>" + svg("check") + "</span>" : "") +
    (key ? "<span class='hm-c'>" + svg("chev") + "</span>" : "");
  var nm = r.querySelector(".hm-n"),
    sb = r.querySelector(".hm-s"),
    vl = r.querySelector(".hm-v");
  if (o.disc) r.querySelector(".hm-disc").style.background = o.disc;
  if (o.ldisc) r.querySelector(".hm-ldisc").style.background = o.ldisc;
  /* a round dark picture at the end of the row (what a choice does), as the app draws them */
  var edisc = null;
  if (o.endicon) {
    edisc = mk("span", "hm-edisc");
    var icon = typeof o.endicon === "function" ? o.endicon() : o.endicon;
    edisc.innerHTML = svg(icon);
    r.appendChild(edisc);
  }
  if (o.tap || o.toggle) {
    r.setAttribute("role", o.toggle ? "switch" : o.check ? "radio" : "button");
    r.tabIndex = 0;
    var act = function () {
      if (o.toggle) o.toggle.set();
      else if (key) showPopup(key, true);
      else o.tap();
    };
    r.addEventListener("click", act);
    r.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        act();
      }
    });
  }
  r.refresh = function () {
    nm.textContent = typeof o.title === "function" ? o.title() : o.title;
    var s = typeof o.sub === "function" ? o.sub() : o.sub;
    sb.textContent = s || "";
    sb.style.display = s ? "" : "none";
    if (edisc && typeof o.endicon === "function") {
      var icon = o.endicon();
      edisc.innerHTML = svg(icon);
    }
    var v = typeof o.val === "function" ? o.val() : o.val;
    vl.textContent = v === undefined || v === null ? "" : v;
    if (o.toggle) {
      var on = !!o.toggle.get();
      r.classList.toggle("on", on);
      r.setAttribute("aria-checked", on ? "true" : "false");
    }
    if (o.check) {
      var ck = !!o.check();
      r.classList.toggle("checked", ck);
      r.setAttribute("aria-checked", ck ? "true" : "false");
    }
    if (o.good) r.classList.toggle("good", !!o.good());
  };
  reg(r.refresh);
  return r;
}

/* A line of information: what it is above, what it says below. Not pressable. */
function hmInfo(label, value, good) {
  return hmRow({
    title: label,
    sub: value,
    good: good,
    stack: true,
  });
}

/* kind: "primary" (the accent colour), "ghost" or "danger" (red outline). */
function hmButton(text, kind, fn) {
  var b = mk("button", "hm-btn " + (kind || "ghost"));
  b.type = "button";
  b.textContent = text;
  b.addEventListener("click", fn);
  return b;
}

function hmActions(buttons) {
  var a = mk("div", "hm-actions");
  buttons.forEach(function (b) {
    if (b) a.appendChild(b);
  });
  return a;
}

/* An information box. */
/* A note that something was not tried on a real bridge: the Hue app's clone leaves it out. */
function hmExperimental(key) {
  return HC.hueApp ? document.createComment("") : hmCallout(_T(key));
}

function hmCallout(text) {
  var n = mk("div", "hm-note", "<span class='hm-ni'>" + svg("info") + "</span><span class='hm-nt'></span>");
  n.querySelector(".hm-nt").textContent = text;
  return n;
}

/* A short list of choices on one line (for a few numbers of minutes). */
function hmChips(options, cur, set, fmt) {
  var box = mk("div", "hm-chips");
  options.forEach(function (o) {
    var c = mk("button", "hm-chip");
    c.type = "button";
    c.textContent = fmt ? fmt(o) : String(o);
    c.addEventListener("click", function () {
      set(o);
      refresh();
    });
    c.refresh = function () {
      c.classList.toggle("on", cur() === o);
    };
    reg(c.refresh);
    box.appendChild(c);
  });
  return box;
}

/* Draws a page from what was read when the menu opened, at once; the first page of a menu waits for that read and says so. `again()` reads the page's kinds once more and draws it again,
   for the pages whose buttons act at once (a routine, an app, an area) and so change what the bridge holds. */
function hmLoad(b, kinds, draw) {
  var box = mk("div");
  b.appendChild(box);
  function failed() {
    box.innerHTML = "";
    box.appendChild(hmCallout(_T("couldn_t_read_the_hue_bridge")));
  }
  function show() {
    box.innerHTML = "";
    draw(box, HM, ask);
    refresh();
  }
  function ask() {
    hueplus.resources(kinds).then(function (r) {
      kinds.forEach(function (k) {
        HM[k] = (r || {})[k];
      });
      show();
    }, failed);
  }
  if (HM_READY) show();
  else {
    box.appendChild(hmCallout(_T("loading")));
    hmReady().then(show, failed);
  }
  return box;
}

function hmUpdateText(id) {
  var s = V_(id);
  if (s === "on") return _T("update_available") + (A(id).latest_version ? " · " + A(id).latest_version : "");
  return s === "off" ? _T("up_to_date") : "";
}

function hmBridgeId() {
  var E = hpBridgeEnts(),
    e = E.zigbee_channel && H().entities[E.zigbee_channel],
    uid = (e && e.unique_id) || "";
  return uid.replace(/_zigbee_channel$/, "").toUpperCase();
}

/* ---- the edits of one device: shown from its draft, sent to the bridge when that device is saved ---- */

/* The setting of a light as the bridge holds it: its entity says (the power-on behaviour is a select entity of its own). */
function hmLightActual(id, field) {
  if (field === "powerup") {
    var X = hueplus.forLight(H(), id);
    return X.powerup ? V_(X.powerup) : "";
  }
  return A(id)["hue_" + field];
}

/* What a light's page shows: the draft's value, else what was just saved, else what the light says. */
function hmLightValue(id, field) {
  return hmdValue(hmdKey("light", id), field, hmLightActual(id, field));
}

function hmAccessory(id) {
  return hmList("accessories").filter(function (x) {
    return x.id === id;
  })[0];
}

function hmMotionArea1(id) {
  return hmMotionAreas().filter(function (x) {
    return x.id === id;
  })[0];
}

function hmEntArea(id) {
  return hmList("entertainment_areas").filter(function (x) {
    return x.id === id;
  })[0];
}

/* What an entertainment area does when a sync stops, and who streams for it, as the area has them: {end_state, scene} and {mode, light}. A draft holds the same shapes. */
function hmAreaEnd(x) {
  return hmdValue(hmdKey("area", x.id), "end", { end_state: x.end_state || "last_state" });
}

function hmAreaPerf(x) {
  return hmdValue(hmdKey("area", x.id), "performance", { mode: x.performance === "manual" ? "manual" : "auto", light: x.performance_light || null });
}

/* Puts one record read again from the bridge in place of the one held, and leaves every other device as it was. A failed read is no failure of the save: the held record has been updated by hand. */
function hmReread(kind, id) {
  return hueplus.resources([kind]).then(
    function (r) {
      var fresh = (r || {})[kind],
        list = kind === "motion_areas" ? (fresh || {}).areas : fresh,
        mine = Array.isArray(list) && list.filter(function (y) { return y.id === id; })[0],
        swap = function (held) {
          return held.map(function (x) {
            return x.id === id ? mine : x;
          });
        };
      if (!mine) return;
      if (kind === "motion_areas") HM.motion_areas = fresh; /* the areas, their candidates and the sensitivity services move together */
      else HM[kind] = swap(hmList(kind));
    },
    function () {}
  );
}

function hmSaveLight(id, ch) {
  var fields = {},
    X = hueplus.forLight(H(), id),
    job = Promise.resolve();
  ["function", "gradient_orientation", "gradient_order"].forEach(function (f) {
    if (ch[f] !== undefined) fields[f] = ch[f];
  });
  if (Object.keys(fields).length) job = hpCall("hue_plus", "configure_light", Object.assign({ light: A(id).hue_light_id }, fields));
  if (ch.powerup !== undefined && X.powerup)
    job = job.then(function () {
      return hpCall("select", "select_option", { entity_id: X.powerup, option: ch.powerup });
    });
  return job;
}

/* A switch is saved press by press: each press that was changed is one call to the bridge. */
function hmSaveSwitch(id, ch) {
  var x = hmAccessory(id),
    job = Promise.resolve();
  Object.keys(ch).forEach(function (field) {
    var st = ch[field],
      shortChange = ch[field.split("|")[0] + "|short"];
    /* a long press staged before the button was made to brighten or dim has no place any more: the bridge gives such a button none */
    if (field.split("|")[1] === "long" && shortChange && (shortChange.what.action === "dim_up" || shortChange.what.action === "dim_down")) return;
    job = job
      .then(function () {
        return hpCall("hue_plus", "configure_button", Object.assign({ accessory: st.k.acc, button: st.k.n, press: st.k.press }, st.what));
      })
      .then(function () {
        var p = field.split("|"),
          f = HM_PRESSES.filter(function (y) { return y[0] === p[1]; })[0][2];
        if (x) {
          x.actions = x.actions || {};
          (x.actions[p[0]] = x.actions[p[0]] || {})[f] = hmSpecFrom(st.what);
        }
      });
  });
  return job.then(function () {
    return hmReread("accessories", id);
  });
}

function hmSaveMotion(id, ch) {
  var body = { area: id };
  ["enabled", "name", "sensitivity"].forEach(function (f) {
    if (ch[f] !== undefined) body[f] = ch[f];
  });
  if (ch.lights !== undefined) body.lights = ch.lights;
  return hpCall("hue_plus", "set_motion_area", body).then(function () {
    return hmReread("motion_areas", id);
  });
}

/* An entertainment area: what happens when a sync stops, and who streams. */
function hmSaveArea(id, ch) {
  var x = hmEntArea(id),
    job = Promise.resolve();
  if (ch.end)
    job = hpCall("hue_plus", "set_streaming_end_state", ch.end.scene ? { area: id, end_state: "scene", scene: ch.end.scene } : { area: id, end_state: ch.end.end_state }).then(function () {
      if (x) x.end_state = ch.end.end_state;
    });
  if (ch.performance)
    job = job
      .then(function () {
        return hpCall(
          "hue_plus",
          "update_entertainment_area",
          ch.performance.mode === "manual" ? { area: id, performance: "manual", performance_light: ch.performance.light } : { area: id, performance: "auto" }
        );
      })
      .then(function () {
        if (x) {
          x.performance = ch.performance.mode;
          x.performance_light = ch.performance.mode === "manual" ? ch.performance.light : null;
        }
      });
  return job.then(function () {
    return hmReread("entertainment_areas", id);
  });
}

/* Sends one device's draft to the bridge. Resolves true when it all went through (the draft is then gone), false when something did not, and the draft stays so it can be saved again. */
function hmSaveDraft(key) {
  var kind = key.split(":")[0],
    id = key.slice(kind.length + 1),
    ch = hmdChanges(key),
    job =
      kind === "light" ? hmSaveLight(id, ch) : kind === "acc" ? hmSaveSwitch(id, ch) : kind === "marea" ? hmSaveMotion(id, ch) : kind === "area" ? hmSaveArea(id, ch) : Promise.resolve();
  return job.then(
    function () {
      hmdSaved(key);
      refresh();
      return true;
    },
    function () {
      return false;
    }
  );
}

/* What the checkmark and the "Unsaved changes" question do: send the device, and when it went through go on to `leave`. */
function hmSaveThen(key, leave) {
  if (!hmdDirty(key)) {
    setPopGuard(null);
    leave();
    return true;
  }
  return hmSaveDraft(key).then(function (ok) {
    if (ok) {
      toast(_T("hm_saved_to_the_bridge"));
      setPopGuard(null);
      leave();
    }
    return ok;
  });
}

/* A device of the menu is saved like everything else that is saved (guardUnsaved): a checkmark next to the close button, and closing with changes that are not saved asks. The pages that only choose
   one setting of the device are inner: going back from them to the device does not ask. */
function hmGuard(key, inner) {
  guardUnsaved({
    inner: !!inner,
    dirty: function () {
      return hmdDirty(key);
    },
    save: function (leave) {
      return hmSaveThen(key, leave);
    },
    discard: function () {
      hmdDiscard(key);
    },
  });
}

/* ---- the first page ---- */

function hmUpdatesDue() {
  return hueplus.updates(H()).filter(function (u) {
    return V_(u) === "on";
  }).length;
}

/* ---- devices: lights and switches ---- */

/* ---- the settings of one light ---- */

var HM_FUNCTIONS = ["decorative", "functional", "mixed"];
var HM_POWER = ["safety", "last_on_state", "powerfail"];

function hmLight(b, id) {
  hmBox(b);
  hmGuard(hmdKey("light", id));
  var X = hueplus.forLight(H(), id),
    hue = A(id).hue_light_id,
    a = function () {
      return A(id);
    },
    area = H().entities && H().entities[id] && H().entities[id].area_id,
    minutes = 15;
  var title = hmTitle(hpArchetypeIcon(hmLightType(id)) || "lamp", hpName(id), function () {
    return V_(id) === "unavailable" ? _T("hm_unreachable") : "";
  });
  b.appendChild(title);
  /* The pencil by the name: its name and type (the Hue app's Edit name and type). */
  if (hue && hueplus.has(H(), "set_name")) {
    var pen = mk("button", "hm-pen", svg("edit"));
    pen.type = "button";
    pen.setAttribute("aria-label", _T("app_edit_name_and_type"));
    pen.addEventListener("click", function () {
      delete HPRENAME[id];
      showPopup("app-rename:" + id, true);
    });
    title.appendChild(pen);
  }
  if (area && H().areas && H().areas[area])
    b.appendChild(hmGroup([hmRow({ icon: "home", title: _T("hm_room"), val: H().areas[area].name })]));
  var general = [];
  if (a().hue_function)
    general.push(
      hmRow({
        title: _T("hm_function"),
        sub: _T("hm_how_you_use_this_light"),
        val: function () {
          return _T("fn_" + hmLightValue(id, "function"));
        },
        tap: "hue-fn:" + id,
      })
    );
  if (X.powerup)
    general.push(
      hmRow({
        title: _T("hm_power_on"),
        sub: _T("hm_light_behavior_at_power_on"),
        val: function () {
          return _T("hm_pw_" + hmLightValue(id, "powerup"));
        },
        tap: "hue-pw:" + id,
      })
    );
  if (a().hue_gradient_orientation && a().hue_gradient_orientation_configurable)
    general.push(
      hmRow({
        title: _T("mounting_direction"),
        val: function () {
          return _T("hm_" + hmLightValue(id, "gradient_orientation"));
        },
        tap: "hue-or:" + id,
      })
    );
  if (a().hue_gradient_order && a().hue_gradient_order_configurable)
    general.push(
      hmRow({
        title: _T("segment_order"),
        val: function () {
          return _T("hm_" + hmLightValue(id, "gradient_order"));
        },
        tap: "hue-od:" + id,
      })
    );
  if (general.length) {
    b.appendChild(hmLabel(_T("hm_general")));
    b.appendChild(hmGroup(general));
  }
  if (a().hue_function || a().hue_gradient_order) b.appendChild(hmExperimental("experimental_not_yet_tried_on_a_real_bridge"));
  if (!HC.hueApp) b.appendChild(hmCallout(_T("hm_edit_many_hint")));
  /* Support: the device's details are a page of their own, as in the Hue app. */
  b.appendChild(hmLabel(_T("app_support")));
  b.appendChild(hmGroup([hmRow({ icon: "info", title: _T("hm_device_info"), tap: "app-devinfo:" + id })]));
  if (!HC.hueApp) {
    b.appendChild(hmLabel(_T("hm_timed_effects")));
    b.appendChild(hmChips([5, 15, 30, 60], function () { return minutes; }, function (v) { minutes = v; }, function (v) { return v + " " + _T("hm_min"); }));
    b.appendChild(
      hmGroup(
        [
          ["sunrise", "bright"],
          ["sunset", "moon"],
          ["no_effect", "stop"],
        ].map(function (x) {
          return hmRow({
            icon: x[1],
            title: _T("hp_" + x[0]),
            tap: function () {
              call("hue_plus", "timed_effect", { light: hue, effect: x[0], duration: minutes * 60 });
            },
          });
        })
      )
    );
  }
  b.appendChild(
    hmActions([
      X.identify
        ? hmButton(_T("identify"), "ghost", function () {
            call("button", "press", { entity_id: X.identify });
          })
        : null,
      hmButton(_T("hm_delete"), "danger", function () {
        hmRemoveDevice(null, id);
      }),
    ])
  );
}

/* Takes a light or an accessory off the bridge, after asking. The device must be reset before it can be added again. */
function hmRemoveDevice(device, entity) {
  confirmDlg(_T("hm_remove_this_device"), function () {
    /* a light goes by its own id (lights of different rooms can have one name); an accessory by its device's id */
    var what = entity && A(entity).hue_light_id ? { light: A(entity).hue_light_id } : { device: device };
    hpCall("hue_plus", "remove_device", Object.assign({ confirm: true }, what)).then(
      function () {
        HM_READY = false;
        closeLayer();
        hmEnsure();
      },
      function () {
        toast(_T("hm_couldn_t_remove_the_device"));
      }
    );
  });
}

/* ---- a choice, shown as a checklist (like the Hue app's "Power on") ---- */

/* kind -> the light setting it picks (a field of the light's draft, see hmLightValue) and how to list and describe the choices. The page key is "<kind>:<light>". */
var HM_PICKS = {
  "hue-fn": {
    field: "function",
    title: "hm_function",
    options: function () {
      return HM_FUNCTIONS;
    },
    name: function (v) {
      return _T("fn_" + v);
    },
    sub: function (v) {
      return _T("hm_fn_" + v);
    },
  },
  "hue-pw": {
    field: "powerup",
    title: "hm_power_on",
    options: function (id) {
      var X = hueplus.forLight(H(), id);
      return X.powerup ? (A(X.powerup).options || HM_POWER) : HM_POWER;
    },
    name: function (v) {
      return _T("hm_pw_" + v);
    },
    sub: function (v) {
      return _T("hm_pw_" + v + "_sub");
    },
    tip: "hm_pw_tip",
    icon: function (v) {
      return { safety: "bright", last_on_state: "undo", powerfail: "i_bolt", custom: "rec" }[v] || "i_bolt";
    },
  },
  "hue-or": {
    field: "gradient_orientation",
    title: "mounting_direction",
    options: function () {
      return ["horizontal", "vertical"];
    },
    name: function (v) {
      return _T("hm_" + v);
    },
  },
  "hue-od": {
    field: "gradient_order",
    title: "segment_order",
    options: function () {
      return ["forward", "reversed"];
    },
    name: function (v) {
      return _T("hm_" + v);
    },
  },
};

function hmPick(kind) {
  return function (b, id) {
    hmBox(b);
    var cfg = HM_PICKS[kind],
      key = hmdKey("light", id);
    hmGuard(key, true);
    if (cfg.tip) b.appendChild(mk("div", "pintro")).textContent = _T(cfg.tip);
    b.appendChild(
      hmGroup(
        cfg.options(id).map(function (v) {
          var row = hmRow({
            icon: cfg.icon ? cfg.icon(v) : null,
            title: cfg.name(v),
            sub: cfg.sub ? cfg.sub(v) : "",
            check: function () {
              return hmLightValue(id, cfg.field) === v;
            },
            tap: function () {
              hmdStage(key, cfg.field, v, hmLightActual(id, cfg.field));
              popBack();
            },
          });
          if (cfg.icon) row.classList.add("discic");
          /* the Hue app draws its warm white and the custom colour as gold discs, the other choices as black ones */
          if (v === "safety" || v === "custom") row.classList.add("goldic");
          return row;
        })
      )
    );
  };
}

/* ---- the bridge ---- */

function hmBridge(b) {
  hmBox(b);
  hmEnsure();
  var E = hpBridgeEnts();
  var btitle = hmTitle("plug", function () {
    return (HM.bridge && HM.bridge.name) || _T("hue_bridge");
  });
  b.appendChild(btitle);
  /* The name is changed with the pencil by it, as in the Hue app. */
  var bpen = mk("button", "hm-pen", svg("edit"));
  bpen.type = "button";
  bpen.setAttribute("aria-label", _T("hw_name"));
  bpen.addEventListener("click", function () {
    showPopup("hue-bname", true);
  });
  btitle.appendChild(bpen);
  b.appendChild(hmLabel(_T("hm_info")));
  b.appendChild(
    hmGroup([
      hmInfo(
        _T("hm_status"),
        function () {
          return E.firmware && V_(E.firmware) !== "unavailable" ? _T("hm_connected") : _T("hm_unreachable");
        },
        function () {
          return E.firmware && V_(E.firmware) !== "unavailable";
        }
      ),
      hmInfo(_T("hm_id"), hmBridgeId),
      E.bridge_update
        ? hmInfo(_T("hm_software"), function () {
            return A(E.bridge_update).installed_version || "";
          })
        : null,
      HM.bridge && HM.bridge.ip_address
        ? hmInfo(_T("app_ip_address"), function () {
            return HM.bridge.ip_address;
          })
        : null,
    ])
  );
  b.appendChild(hmLabel(_T("hm_settings")));
  b.appendChild(
    hmGroup([
      E.zigbee_channel
        ? hmRow({
            title: _T("zigbee_channel"),
            val: function () {
              return V_(E.zigbee_channel);
            },
            tap: "hue-zch",
          })
        : null,
      hmRow({
        title: _T("hrw_home_location"),
        val: function () {
          return HM.home_and_away && HM.home_and_away.configured ? _T("set_up") : _T("not_set_up");
        },
        tap: hrwSetHomeLocation,
      }),
      hmRow({
        title: _T("hm_time_zone"),
        val: function () {
          return (HM.bridge && HM.bridge.time_zone) || "";
        },
      }),
      E.service_internet
        ? hmRow({
            title: _T("internet"),
            val: function () {
              return isOn(E.service_internet) ? _T("on_2") : _T("off");
            },
          })
        : null,
      E.home_and_away
        ? hmRow({
            title: _T("home_and_away"),
            val: function () {
              return V_(E.home_and_away) === "configured" ? _T("set_up") : _T("not_set_up");
            },
          })
        : null,
      hmRow({
        title: _T("matter"),
        val: function () {
          return E.matter_fabrics ? V_(E.matter_fabrics) + " / " + (A(E.matter_fabrics).max_fabrics || "–") : "";
        },
        tap: "hue-matter",
      }),
      hmRow({
        title: _T("hm_applications"),
        val: function () {
          return E.authorized_apps ? V_(E.authorized_apps) : "";
        },
        tap: "hue-apps",
      }),
    ])
  );
  b.appendChild(
    hmActions([
      E.search
        ? hmButton(_T("search_for_new_devices"), "primary", function () {
            call("button", "press", { entity_id: E.search });
          })
        : null,
    ])
  );
}

/* ---- software update ---- */

/* ---- smart home (Matter) and applications ---- */

function hmApps(b) {
  hmBox(b);
  hmLoad(b, ["apps"], function (box, r, again) {
    var list = r.apps || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (a) {
            return hmRow({
              icon: "lock",
              title: a.name || a.id,
              sub: a.last_used ? _T("hm_last_used") + " " + String(a.last_used).slice(0, 10) : "",
              tap: function () {
                confirmDlg(_T("take_this_app_s_access_away_it_can_no_longer_use_the_bridge"), function () {
                  hpDo(again, "revoke_app", { app: a.id, confirm: true });
                });
              },
            });
          })
        )
      );
    box.appendChild(hmCallout(_T("hm_tap_an_app_to_remove_its_access")));
  });
}

/* ---- routines and automations ---- */

function hmRoutines(b) {
  hmBox(b);
  hmLoad(b, ["automations"], function (box, r) {
    var list = r.automations || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "clock",
              title: x.name,
              sub: x.script || "",
              val: x.enabled ? _T("on_2") : _T("off"),
              tap: hpAutoPage(x),
            });
          })
        )
      );
    box.appendChild(hmGroup([hmRow({ icon: "plus", title: _T("hw_new_automation"), tap: "hue-newauto" })]));
  });
}

/* ---- entertainment areas ---- */

/* What the lights do when a sync stops, as the app draws it: what the lights keep or do, then the app's own scenes (Defaults, Light recipes) as round tiles. A scene tile stands for the scene of that name in the area's rooms; with none, its tile is dimmed. */
var HM_END_KEEP = [
  ["pause", "end_pause", "i_minus", "#0c0d11"],
  ["off", "end_off", "i_off", "#0c0d11"],
  ["last_state", "end_last_state", "undo", "#0c0d11"],
];

var HM_END_SCENES = [
  ["hm_end_defaults", [["bright", "end_n_bright", "bright", "linear-gradient(#fff3dd,#fdd57b)"], ["dimmed", "end_n_dimmed", "bright", "linear-gradient(#bf9037,#754b23)"], ["nightlight", "end_n_nightlight", "moon", "linear-gradient(#cd4617,#8a3a23)"]]],
  [
    "hm_end_recipes",
    [
      ["relax", "end_n_relax", "moon", "linear-gradient(#f6b444,#ffd96a)"],
      ["read", "end_n_read", "note", "linear-gradient(#f8efaa,#f8d67f)"],
      ["concentrate", "end_n_concentrate", "target", "linear-gradient(#cff4fa,#94d7dd)"],
      ["energize", "end_n_energize", "bright", "linear-gradient(#7abcca,#96dce4)"],
    ],
  ],
];

/* The scene of the area's rooms that has an app scene's name: the one with most of the area's lights. */
function hmEndSceneOf(x, scenes, name) {
  var mine = hpAreaLights(x).map(function (l) {
      return l.light;
    }),
    best = null,
    score = -1;
  scenes.forEach(function (s) {
    if (!s.group_id || String(s.name || "").toLowerCase() !== name) return;
    var n = (s.lights || []).filter(function (l) {
      return mine.indexOf(l) >= 0;
    }).length;
    if (n > score) {
      best = s;
      score = n;
    }
  });
  return best;
}

function hmEndTile(label, icon, fill, tap) {
  var t = mk("button", "hm-etile" + (tap ? "" : " none"), "<span class='hm-etdisc'></span><b></b>");
  t.type = "button";
  t.querySelector(".hm-etdisc").style.background = fill;
  t.querySelector(".hm-etdisc").innerHTML = svg(icon);
  t.querySelector("b").textContent = label;
  if (tap) t.addEventListener("click", tap);
  else t.disabled = true;
  return t;
}

function hmEnd(b, id) {
  hmBox(b);
  hmGuard(hmdKey("area", id), true);
  hmLoad(b, ["entertainment_areas", "scenes"], function (box, r) {
    var x = hmEntArea(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var scenes = r.scenes || [],
      chosen = [],
      ask = mk("p", "hm-eask");
    ask.appendChild(document.createTextNode(_T("hm_end_ask_1")));
    ask.appendChild(mk("b", "")).textContent = _T("hm_end_ask_2");
    ask.appendChild(document.createTextNode(_T("hm_end_ask_3")));
    box.appendChild(ask);
    /* the tile that stands for what the area does now is the white one */
    function paint() {
      chosen.forEach(function (c) {
        c.tile.classList.toggle("on", c.is(hmAreaEnd(x)));
      });
    }
    function add(grid, label, icon, fill, is, value) {
      var tile = hmEndTile(
        label,
        icon,
        fill,
        value &&
          function () {
            hmdStage(hmdKey("area", id), "end", value, { end_state: x.end_state || "last_state" });
            paint();
          }
      );
      chosen.push({ tile: tile, is: is });
      grid.appendChild(tile);
    }
    function section(title) {
      box.appendChild(mk("div", "hm-esec")).textContent = _T(title);
      var grid = mk("div", "hm-egrid");
      box.appendChild(grid);
      return grid;
    }
    function addScenes(grid, list) {
      list.forEach(function (k) {
        var s = hmEndSceneOf(x, scenes, k[0]);
        add(
          grid,
          _T(k[1]),
          k[2],
          k[3],
          function (now) {
            return !!s && now.end_state === "scene" && now.scene === s.id;
          },
          s && { end_state: "scene", scene: s.id, name: _T(k[1]) }
        );
      });
    }
    /* the app puts the three ways of ending and the three Defaults scenes under one heading */
    var defaults = section("hm_end_defaults");
    HM_END_KEEP.forEach(function (k) {
      add(
        defaults,
        _T(k[1]),
        k[2],
        k[3],
        function (now) {
          return now.end_state === k[0];
        },
        { end_state: k[0] }
      );
    });
    addScenes(defaults, HM_END_SCENES[0][1]);
    addScenes(section("hm_end_recipes"), HM_END_SCENES[1][1]);
    paint();
  });
}

/* Who streams for an area: the bridge picks (auto), or one light of the area does (manual). Staged like the rest. */
function hmPerf(b, id) {
  hmBox(b);
  hmGuard(hmdKey("area", id), true);
  hmLoad(b, ["entertainment_areas"], function (box) {
    var x = hmEntArea(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var set = function (mode, light) {
      hmdStage(hmdKey("area", id), "performance", { mode: mode, light: light || null }, { mode: x.performance === "manual" ? "manual" : "auto", light: x.performance_light || null });
      popBack();
    };
    box.appendChild(
      hmGroup(
        [
          hmRow({
            title: _T("hm_auto"),
            sub: _T("hm_the_bridge_picks"),
            check: function () {
              return hmAreaPerf(x).mode !== "manual";
            },
            tap: function () {
              set("auto");
            },
          }),
        ].concat(
          (x.lights || [])
            .filter(function (l) {
              return l.light_id;
            })
            .map(function (l) {
              return hmRow({
                title: l.name || l.light_id,
                sub: _T("hm_this_light_streams"),
                check: function () {
                  var p = hmAreaPerf(x);
                  return p.mode === "manual" && p.light === l.light_id;
                },
                tap: function () {
                  set("manual", l.light_id);
                },
              });
            })
        )
      )
    );
    box.appendChild(hmExperimental("experimental_not_yet_tried_on_a_real_bridge"));
  });
}

/* ---- MotionAware areas ---- */

function hmMotion(b) {
  hmBox(b);
  hmLoad(b, ["motion_areas"], function (box, r) {
    var list = (r.motion_areas || {}).areas || [];
    if (list.length)
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "motion",
              title: x.name || x.id,
              val: x.enabled ? _T("on_2") : _T("off"),
              tap: "hue-marea:" + x.id,
            });
          })
        )
      );
    else box.appendChild(hmCallout(_T("no_motion_areas")));
    box.appendChild(
      hmGroup([
        hmRow({
          icon: "plus",
          title: _T("hmw_create_area"),
          tap: hmwStart,
        }),
      ])
    );
  });
}

/* ---- switches ---- */

function hmSwitches(b) {
  hmBox(b);
  hmLoad(b, ["accessories"], function (box, r) {
    var list = r.accessories || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hmRow({
              icon: "cog",
              title: x.name,
              sub: cntS((x.buttons || []).length, _T("hm_button"), _T("hm_buttons")) + (x.dials ? " · " + cntS(x.dials, _T("hm_dial"), _T("hm_dials")) : ""),
              tap: "hue-switch:" + x.id,
            });
          })
        )
      );
  });
}

/* What a press does, from the way the bridge writes it: "brighten", "dim", "off", "nothing", "scene", "cycle" or "time" (a kind this menu shows but cannot write yet). */
function hmPressKind(spec) {
  if (!spec) return "nothing";
  if (spec.recall_single_extended) return "scene";
  if (spec.scene_cycle_extended) return "cycle";
  if (spec.time_based_extended) return "time";
  return { dim_up: "brighten", dim_down: "dim", all_off: "off", home_off: "homeoff" }[spec.action] || "nothing";
}

/* The scene ids a press recalls, in order. */
function hmPressScenes(spec) {
  var cfg = spec && (spec.recall_single_extended || spec.scene_cycle_extended || spec.time_based_extended);
  if (!cfg) return [];
  var slots = spec.scene_cycle_extended ? cfg.slots || [] : spec.time_based_extended ? (cfg.slots || []).map(function (s) { return s.actions || []; }) : [cfg.actions || []];
  return slots
    .map(function (slot) {
      var a = (slot[0] || {}).action || {};
      return a.recall && a.recall.rid;
    })
    .filter(Boolean);
}

function hmPressWithOff(spec) {
  var cfg = spec && (spec.recall_single_extended || spec.scene_cycle_extended || spec.time_based_extended);
  return !!(cfg && cfg.with_off && cfg.with_off.enabled);
}

var HM_PRESSES = [
  ["short", "hm_press", "on_short_release"],
  ["long", "hm_long_press", "on_long_press"],
];

/* The accessory, button and press a button page is about, from the page key "<accessory>|<button number>|<press>|<slot>". */
function hmBtnKey(id) {
  var p = String(id).split("|");
  return { acc: p[0], n: Number(p[1]), press: p[2] || "short", slot: p[3] === undefined ? -1 : Number(p[3]) };
}

/* What the short press of a button does: the staged choice if the switch has one (the bridge's way of writing it, see hmSpecFrom), else what the bridge holds. */
function hmShortSpec(acc, btn) {
  var staged = hmdStaged(hmdKey("acc", acc.id), btn.id + "|short");
  return staged ? hmSpecFrom(staged.what) : ((acc.actions || {})[btn.id] || {}).on_short_release;
}

/* A button that brightens or dims repeats it while it is held, and the bridge gives it no long press of its own. */
function hmHoldRepeats(acc, btn) {
  var kind = hmPressKind(hmShortSpec(acc, btn));
  return kind === "brighten" || kind === "dim";
}

/* What a press does: the staged choice if the switch has one, else what the bridge holds. A held brighten or dim button does what its short press does. */
function hmPressSpec(acc, btn, press) {
  if (press === "long" && hmHoldRepeats(acc, btn)) return hmShortSpec(acc, btn);
  var staged = hmdStaged(hmdKey("acc", acc.id), btn.id + "|" + press);
  if (staged) return hmSpecFrom(staged.what);
  return ((acc.actions || {})[btn.id] || {})[HM_PRESSES.filter(function (x) { return x[0] === press; })[0][2]];
}

/* The press a page is about is read again whenever it is asked for, so it shows a choice staged since the page was drawn. */
function hmBtnFind(r, k) {
  var acc = (r.accessories || []).filter(function (x) {
      return x.id === k.acc;
    })[0],
    btn = acc && (acc.buttons || []).filter(function (b) {
      return b.number === k.n;
    })[0];
  return { acc: acc, btn: btn, spec: acc && btn ? hmPressSpec(acc, btn, k.press) : null };
}

function hmSceneName(r, id) {
  var s = (r.scenes || []).filter(function (x) {
    return x.id === id;
  })[0];
  return s ? s.name : _T("hm_unknown_scene");
}

/* What the bridge calls the rooms and zones a button acts on, and the scenes that belong to them (a button recalls scenes of its own room). */
function hmBtnTargets(r, acc, btn) {
  var ids = ((acc.targets || {})[btn.id] || []).slice(),
    names = {};
  (r.rooms || []).concat(r.zones || []).forEach(function (g) {
    names[g.id] = g.name;
  });
  return {
    ids: ids,
    name: ids
      .map(function (i) {
        return names[i] || _T("hm_the_whole_home");
      })
      .join(", "),
  };
}

function hmBtnScenes(r, targets) {
  return (r.scenes || []).filter(function (s) {
    return !targets.ids.length || targets.ids.indexOf(s.group_id) >= 0;
  });
}

function hmPressSummary(r, spec) {
  var kind = hmPressKind(spec),
    names = hmPressScenes(spec).map(function (id) {
      return hmSceneName(r, id);
    });
  if (kind === "scene") return _T("hm_single_scene") + (names[0] ? " · " + names[0] : "");
  if (kind === "cycle") return _T("hm_scene_cycle") + " · " + cntS(names.length, _T("hm_scene"), _T("hm_scenes"));
  if (kind === "time") return _T("hm_time_based_light") + " · " + cntS(names.length, _T("hm_time"), _T("hm_times"));
  return _T("hm_kind_" + kind);
}

/* Stages what a press does, in what configure_button is given. It is sent when the switch is saved (hmSaveSwitch). */
function hmStagePress(k, f, what) {
  hmdStage(hmdKey("acc", k.acc), f.btn.id + "|" + k.press, { k: { acc: k.acc, n: k.n, press: k.press }, what: what });
}

var HM_CHOICES = [
  ["hm_lights_turn_on", [["time", "time_based", "hm_time_based_light"], ["cycle", "scene_cycle", "hm_scene_cycle"], ["scene", "scene", "hm_single_scene"]]],
  ["hm_lights_brighten_or_dim", [["brighten", "dim_up", "hm_brighten"], ["dim", "dim_down", "hm_dim"]]],
  ["hm_lights_turn_off", [["off", "all_off", "hm_lights_off"], ["homeoff", "home_off", "hm_entire_home_off"]]],
  ["hm_nothing_happens", [["nothing", "do_nothing", "hm_do_nothing"]]],
];

/* Show preview of the scene choice: a scene that is chosen plays in its room at once. */
var HM_PREVIEW = false;

/* A cycle of scenes: the order is the order of the presses. The draft is kept here and written when it is saved, since a cycle needs at least two scenes. */
var HM_CYCLE = null;

/* One place of a cycle: which scene it is, and moving or removing it. A new place (one past the end) only asks for the scene. */
function hmCycleSlot(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", String(id).split("|")[0]), true);
  var parts = String(id).split("|"),
    slot = Number(parts.pop()),
    key = parts.join("|"),
    d = HM_CYCLE;
  if (!d || d.id !== key) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var isNew = slot >= d.scenes.length,
    back = function () {
      popBack();
    };
  b.appendChild(
    hmGroup(
      d.pool.map(function (s) {
        return hmRow({
          icon: "scene",
          title: s.name,
          check: function () {
            return d.scenes[slot] === s.id;
          },
          tap: function () {
            d.scenes[slot] = s.id;
            back();
          },
        });
      })
    )
  );
  if (!isNew) {
    var moves = [];
    if (slot > 0)
      moves.push(
        hmRow({
          icon: "up",
          title: _T("hm_move_earlier"),
          tap: function () {
            d.scenes.splice(slot - 1, 0, d.scenes.splice(slot, 1)[0]);
            back();
          },
        })
      );
    if (slot < d.scenes.length - 1)
      moves.push(
        hmRow({
          icon: "down",
          title: _T("hm_move_later"),
          tap: function () {
            d.scenes.splice(slot + 1, 0, d.scenes.splice(slot, 1)[0]);
            back();
          },
        })
      );
    moves.push(
      hmRow({
        icon: "trash",
        title: _T("hm_remove_from_the_cycle"),
        danger: true,
        tap: function () {
          d.scenes.splice(slot, 1);
          back();
        },
      })
    );
    b.appendChild(hmLabel(_T("hm_order")));
    b.appendChild(hmGroup(moves));
  }
}

/* The times of a time-based light as {time: "07:00", scene} items, in the order of the day. */
function hmTimeSlots(spec) {
  return (((spec || {}).time_based_extended || {}).slots || []).map(function (s) {
    var a = ((s.actions || [])[0] || {}).action || {};
    return {
      time: String((s.start_time || {}).hour).padStart(2, "0") + ":" + String((s.start_time || {}).minute).padStart(2, "0"),
      scene: a.recall && a.recall.rid,
    };
  });
}

/* The schedule the Hue app starts with: these scenes of the button's room, by name. */
var HM_DEFAULT_TIMES = [["07:00", "Energize"], ["10:00", "Concentrate"], ["17:00", "Read"], ["20:00", "Relax"], ["23:00", "Nightlight"]];

function hmDefaultTimes(pool) {
  var out = [];
  HM_DEFAULT_TIMES.forEach(function (d) {
    var s = pool.filter(function (x) {
      return String(x.name).toLowerCase() === d[1].toLowerCase();
    })[0];
    if (s) out.push({ time: d[0], scene: s.id });
  });
  return out.length === HM_DEFAULT_TIMES.length ? out : [];
}

var HM_TIME = null;

function hmTimeSort(d) {
  d.slots.sort(function (a, b) {
    return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
  });
}

function hmTimePage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var pool = hmBtnScenes(r, hmBtnTargets(r, f.acc, f.btn));
    if (!HM_TIME || HM_TIME.id !== id) {
      var cfg = (f.spec && f.spec.time_based_extended) || {},
        own = hmTimeSlots(f.spec);
      HM_TIME = {
        id: id,
        slots: own.length ? own : hmDefaultTimes(pool),
        with_off: hmPressWithOff(f.spec),
        timeout: (cfg.repeat_timeout && cfg.repeat_timeout.seconds) || 3,
      };
    }
    HM_TIME.names = r;
    HM_TIME.pool = pool;
    var d = HM_TIME;
    box.appendChild(hmLabel(_T("hm_behavior")));
    box.appendChild(
      hmGroup(
        d.slots.map(function (s, i) {
          return hmRow({ icon: "clock", title: s.time, val: hmSceneName(r, s.scene), tap: "hue-tslot:" + id + "|" + i });
        })
      )
    );
    if (d.slots.length < 10)
      box.appendChild(hmGroup([hmRow({ icon: "plus", title: _T("hm_add_a_time"), tap: "hue-tslot:" + id + "|" + d.slots.length })]));
    var def = hmDefaultTimes(pool);
    if (def.length)
      box.appendChild(
        hmGroup([
          hmRow({
            icon: "restart",
            title: _T("hm_use_the_default_schedule"),
            sub: _T("hm_the_hue_apps_own_times"),
            tap: function () {
              d.slots = def.slice();
              refresh();
              showPopup("hue-time:" + id, false);
            },
          }),
        ])
      );
    box.appendChild(hmLabel(_T("hm_advanced")));
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("hm_smart_on_off"),
          toggle: {
            get: function () {
              return d.with_off;
            },
            set: function () {
              d.with_off = !d.with_off;
              refresh();
            },
          },
        }),
      ])
    );
    box.appendChild(hmChips([2, 3, 5, 10], function () { return d.timeout; }, function (v) { d.timeout = v; }, function (v) { return v + " " + _T("hm_sec"); }));
    box.appendChild(hmCallout(_T("hm_time_based_note")));
    box.appendChild(
      hmActions([
        hmButton(_T("hm_done"), "primary", function () {
          if (d.slots.length < 2) {
            toast(_T("hm_a_time_based_light_needs_two_times"));
            return;
          }
          var seen = {};
          for (var i = 0; i < d.slots.length; i++) {
            if (seen[d.slots[i].time]) {
              toast(_T("hm_two_times_cannot_be_the_same"));
              return;
            }
            seen[d.slots[i].time] = 1;
          }
          hmStagePress(k, f, {
            action: "time_based",
            slots: d.slots.map(function (s) {
              return { time: s.time, scene: s.scene };
            }),
            with_off: d.with_off,
            repeat_timeout: d.timeout,
          });
          HM_TIME = null;
          popBack();
          popBack();
        }),
      ])
    );
  });
}

/* One time of a time-based light: the time (a time input) and the scene, and removing it. */
function hmTimeSlot(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", String(id).split("|")[0]), true);
  var parts = String(id).split("|"),
    slot = Number(parts.pop()),
    key = parts.join("|"),
    d = HM_TIME;
  if (!d || d.id !== key) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var isNew = slot >= d.slots.length,
    cur = isNew ? { time: "12:00", scene: (d.pool[0] || {}).id } : d.slots[slot];
  var inp = mk("input", "hm-time");
  inp.type = "time";
  inp.value = cur.time;
  inp.setAttribute("aria-label", _T("hm_time"));
  b.appendChild(hmLabel(_T("hm_time")));
  b.appendChild(hmGroup([(function () { var w = mk("div", "hm-row"); w.appendChild(inp); return w; })()]));
  b.appendChild(hmLabel(_T("hm_scene")));
  b.appendChild(
    hmGroup(
      d.pool.map(function (s) {
        return hmRow({
          icon: "scene",
          title: s.name,
          check: function () {
            return cur.scene === s.id;
          },
          tap: function () {
            cur.scene = s.id;
            refresh();
          },
        });
      })
    )
  );
  var actions = [
    hmButton(_T("hm_done"), "primary", function () {
      if (!/^\d\d:\d\d$/.test(inp.value)) {
        toast(_T("hm_pick_a_time"));
        return;
      }
      if (!cur.scene) {
        toast(_T("hm_pick_a_scene"));
        return;
      }
      cur.time = inp.value;
      if (isNew) d.slots.push(cur);
      hmTimeSort(d);
      popBack();
    }),
  ];
  if (!isNew)
    actions.push(
      hmButton(_T("hm_remove_this_time"), "danger", function () {
        d.slots.splice(slot, 1);
        popBack();
      })
    );
  b.appendChild(hmActions(actions));
}

/* ---- the pages ---- */

HP_PAGES["hue-fn"] = ["hm_function", "lamp", hmPick("hue-fn")];
HP_PAGES["hue-pw"] = ["hm_power_on", "power", hmPick("hue-pw")];
HP_PAGES["hue-or"] = ["mounting_direction", "axis", hmPick("hue-or")];
HP_PAGES["hue-od"] = ["segment_order", "swap", hmPick("hue-od")];
HP_PAGES["hue-switches"] = ["hm_switches", "cog", hmSwitches];
HP_PAGES["hue-time"] = ["hm_time_based_light", "clock", hmTimePage];
HP_PAGES["hue-tslot"] = ["hm_time_title", "clock", hmTimeSlot];
HP_PAGES["hue-cslot"] = ["hm_scene_title", "scene", hmCycleSlot];
HP_PAGES["hue-apps"] = ["hm_applications", "lock", hmApps];
HP_PAGES["hue-routines"] = ["routines_and_automations", "clock", hmRoutines];
HP_PAGES["hue-end"] = ["hm_when_sync_stops", "target", hmEnd];
HP_PAGES["hue-perf"] = ["hm_performance", "target", hmPerf];
HP_PAGES["hue-motion"] = ["hm_motionaware_areas", "motion", hmMotion];

/* ---- a light's name and type, its device info (the Hue app's Light settings), and the lights a button acts on ---- */

/* The icon types of the bridge (a light's archetype) in the groups the Hue app lists them under, each with the icon drawn for it here. */
var HP_ARCHETYPES = [
  ["app_type_table", "i_table", ["table_shade", "flexible_lamp", "table_wash"]],
  ["app_type_floor", "i_floor", ["floor_shade", "floor_lantern", "bollard"]],
  ["app_type_pendant", "i_pendant", ["pendant_round", "pendant_long", "pendant_spot"]],
  ["app_type_ceiling", "i_ceiling", ["ceiling_round", "ceiling_square", "ceiling_horizontal", "ceiling_tube", "recessed_ceiling", "single_spot", "double_spot"]],
  ["app_type_wall", "i_bulb", ["wall_shade", "wall_lantern", "wall_spot", "wall_washer", "up_and_down", "up_and_down_up", "up_and_down_down"]],
  ["app_type_outdoor", "i_bulb", ["ground_spot", "recessed_floor", "flood_bulb", "string_light"]],
  ["app_type_hue", "i_strip", ["hue_lightstrip", "hue_lightstrip_tv", "hue_lightstrip_pc", "hue_play", "hue_play_wallwasher", "hue_tube", "hue_signe", "hue_go", "hue_iris", "hue_bloom", "hue_centris", "twilight"]],
  ["app_type_bulbs", "i_bulb", ["classic_bulb", "sultan_bulb", "spot_bulb", "candle_bulb", "luster_bulb", "vintage_bulb", "vintage_candle_bulb", "edison_bulb", "ellipse_bulb", "triangle_bulb", "small_globe_bulb", "large_globe_bulb"]],
  ["app_type_other", "plug", ["plug", "christmas_tree"]],
];

/* The icon type of a light as far as this page knows it (the Hue panel keeps the bridge's lights list; elsewhere it is not known until read). */
function hmLightType(id) {
  return window.HueHost && window.HueHost.lightType ? window.HueHost.lightType(id) : null;
}

/* What the Hue app draws for a type of its own, where the group's icon is not the one: the Hue Play is a bar, the Iris a tilted bowl, the flexible lamp has an arm, the tube is a tube. */
var HP_ARCHETYPE_ICON = {
  hue_play: "i_bar",
  hue_play_wallwasher: "i_bar",
  hue_tube: "i_tube",
  hue_iris: "i_iris",
  hue_bloom: "i_iris",
  hue_go: "i_iris",
  hue_centris: "i_iris",
  flexible_lamp: "i_desk",
};

function hpArchetypeIcon(type) {
  if (HP_ARCHETYPE_ICON[type]) return HP_ARCHETYPE_ICON[type];
  var found = HP_ARCHETYPES.filter(function (g) {
    return g[2].indexOf(type) >= 0;
  })[0];
  return found ? found[1] : null;
}

function hpDeviceInfoRows(id) {
  var a = function () {
      return A(id);
    },
    X = hueplus.forLight(H(), id),
    rows = [];
  if (a().hue_min_brightness !== undefined)
    rows.push(
      hmRow({
        title: _T("lowest_brightness"),
        val: function () {
          return Math.round(a().hue_min_brightness * 100) / 100 + "%";
        },
      })
    );
  if (X.update)
    rows.push(
      hmRow({
        title: _T("firmware"),
        sub: function () {
          return A(X.update).installed_version || "";
        },
        val: function () {
          return hmUpdateText(X.update);
        },
        tap:
          V_(X.update) === "on"
            ? function () {
                confirmDlg(_T("install_this_update"), function () {
                  call("update", "install", { entity_id: X.update });
                });
              }
            : null,
      })
    );
  return rows;
}

/* Device info, as the app lists it: device type, manufacturer, model, MAC address, hardware platform version and software, from what Home Assistant knows of the device; then the light's lowest
 brightness and its firmware update, which Hue Plus adds. */
function hpDeviceInfoPage(b, id) {
  hmBox(b);
  var ent = H().entities && H().entities[id],
    dev = ent && H().devices ? H().devices[ent.device_id] : null,
    rows = [];
  function row(title, value) {
    if (value) rows.push(hmRow({ title: title, sub: String(value), stack: true }));
  }
  /* What the bridge says of the device (it knows more than Home Assistant's device record), and Home Assistant's record where the bridge says nothing. */
  var hue = A(id).hue_light_id,
    group = mk("div");
  b.appendChild(group);
  function draw(bridge) {
    rows = [];
    var mac = dev
      ? (dev.connections || []).filter(function (c) {
          return c[0] === "zigbee" || c[0] === "mac";
        })[0]
      : null;
    bridge = bridge || {};
    row(_T("app_device_type"), bridge.model || (dev && dev.model));
    row(_T("app_manufacturer"), bridge.manufacturer || (dev && dev.manufacturer));
    row(_T("app_model"), bridge.model_id || (dev && dev.model_id));
    row(_T("app_mac_address"), bridge.mac || (mac ? mac[1] : ""));
    row(_T("app_hardware_version"), bridge.hardware || (dev && dev.hw_version));
    row(_T("app_software"), bridge.firmware || (dev && dev.sw_version));
    group.textContent = "";
    if (rows.length) group.appendChild(hmGroup(rows));
  }
  draw(null);
  if (hue)
    hueplus.resources(["devices"]).then(function (r) {
      draw(
        ((r && r.devices) || []).filter(function (x) {
          return (x.lights || []).indexOf(hue) >= 0;
        })[0]
      );
    }, function () {});
  var extra = hpDeviceInfoRows(id);
  if (extra.length) b.appendChild(hmGroup(extra));
}

/* The pencil by the light's name: its name and its icon type, as the app's "Edit name and type" (its edit name and type screen): the icon, the name in a field, and the types in their groups. DONE
 writes both to the bridge. */
var HPRENAME = {};

function hpRenamePage(b, id) {
  hmBox(b);
  hpRoot(b).classList.add("shortpg");
  var hue = A(id).hue_light_id,
    device = hmList("controls")
      .concat(hmList("accessories"))
      .filter(function (x) {
        return x.id === id;
      })[0],
    st = HPRENAME[id] || (HPRENAME[id] = { name: device ? device.name : hpName(id), type: null, read: false }),
    big = mk("div", "rnbig");
  function paintBig() {
    var icon = device ? hpdvIcon(device) : hpArchetypeIcon(st.type) || "lamp";
    big.innerHTML = svg(icon);
  }
  /* the light's type now, from the bridge */
  if (!st.read && hue)
    hueplus.resources(["lights"]).then(function (r) {
      var l = ((r && r.lights) || []).filter(function (x) {
        return x.id === hue;
      })[0];
      st.read = true;
      if (l && !st.type) {
        st.type = l.archetype;
        paintBig();
        Array.prototype.forEach.call(b.querySelectorAll(".rntype"), function (t) {
          t.classList.toggle("on", t.dataset.type === st.type);
        });
      }
    }, function () {});
  paintBig();
  b.appendChild(big);
  var field = mk("input", "rnname");
  field.type = "text";
  field.maxLength = 32;
  field.value = st.name;
  field.setAttribute("aria-label", _T("app_name"));
  field.addEventListener("input", function () {
    st.name = field.value;
  });
  b.appendChild(field);
  (device ? [] : HP_ARCHETYPES).forEach(function (g) {
    b.appendChild(hmLabel(_T(g[0])));
    var grid = mk("div", "rngrid");
    g[2].forEach(function (type) {
      var t = mk("button", "rntype" + (st.type === type ? " on" : ""), "<span class='ic'></span><b></b>");
      t.type = "button";
      t.dataset.type = type;
      var icon = g[1];
      t.querySelector(".ic").innerHTML = svg(icon);
      t.querySelector("b").textContent = _T("app_arch_" + type);
      t.addEventListener("click", function () {
        st.type = type;
        Array.prototype.forEach.call(b.querySelectorAll(".rntype.on"), function (x) {
          x.classList.remove("on");
        });
        t.classList.add("on");
        paintBig();
      });
      grid.appendChild(t);
    });
    b.appendChild(grid);
  });
  HC.onDone = function () {
    var name = String(st.name || "").trim();
    if (!name) {
      toast(_T("app_name_needed"));
      return;
    }
    var data = { resource: device ? "device" : "light", id: device ? id : hue, name: name };
    if (st.type && !device) data.archetype = st.type;
    hpCall("hue_plus", "set_name", data).then(
      function () {
        delete HPRENAME[id];
        if (window.HueHost && window.HueHost.onRenamed) window.HueHost.onRenamed();
        popBack();
      },
      function () {
        toast(_T("hm_the_bridge_did_not_accept_this"));
      }
    );
  };
}

/* The lights a button acts on (the app's Edit lights): My entire home, or rooms and zones, each whole or by single lights, chosen in the picker the app has (huepicker.js). DONE writes it to the bridge; what the button's presses do stays. */
function hpButtonLightsPage(b, id) {
  hmBox(b);
  hmLoad(b, ["accessories", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var groups = hpkGroups(r),
      state = hpkStateOf(((f.acc.where || {})[f.btn.id]) || [], groups),
      pick = mk("div");
    var bname = typeof window.hpButtonLook === "function" ? window.hpButtonLook(f.acc, f.btn).name.toLowerCase() : _T("hpk_this_button");
    var hint = mkHint(_T("hpk_select_lights_for") + " ");
    var bold = mk("b");
    bold.textContent = bname;
    hint.appendChild(bold);
    hint.appendChild(document.createTextNode("."));
    box.appendChild(hint);
    box.appendChild(pick);
    hpkPicker(pick, { groups: groups, state: state });
    /* DONE is in the bar of the page, as in the app. */
    HC.onDone = function () {
      var targets = hpkTargets(state, groups);
      if (!targets.length) {
        toast(_T("hpk_choose_lights"));
        return;
      }
      hpCall("hue_plus", "set_button_lights", { accessory: f.acc.id, button: f.btn.number, targets: targets }).then(function () {
        return hmReread("accessories", f.acc.id).then(function () {
          popBack();
        });
      }, function () {});
    };
  });
}

HP_PAGES["app-devinfo"] = ["hm_device_info", "info", hpDeviceInfoPage];
HP_PAGES["app-rename"] = ["app_edit_name_and_type", "edit", hpRenamePage];
HP_PAGES["app-btnlights"] = ["app_selected_lights", "home", hpButtonLightsPage];

/* What the pages of the Hue dashboard panel share with Home Control's Hue Plus menu: small helpers (round buttons, switches, zoom), the icons only this plugin draws, the scenes the bridge has (colours, speed,
 auto-play) and a scene's settings page. The panel draws these pages in the Hue app's way and Home Control in its own theme (huecss.js and hueappcss.js style them); the pages are the same. */

/* Icons Home Control's set does not have (the panel's own table has them too: see HOST_ICONS in shell.js). */
var HP_EXTRA_ICONS = {
  /* sensors and the icons of rooms (the panel's table has the same ones) */
  contact: "<rect x='6' y='3' width='7' height='18' rx='1.5'/><circle cx='9.5' cy='8' r='1.6'/><rect x='15.5' y='3' width='3.5' height='6' rx='1'/>",
  kitchen: "<path d='M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z'/><path d='M3 10h18M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3'/>",
  dining: "<path d='M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 3c-2 0-3 3-3 6s1 4 3 4v8'/>",
  door: "<path d='M6 21V3h12v18'/><path d='M4 21h16'/><circle cx='14.5' cy='12' r='.9'/>",
  stairs: "<path d='M4 20h4v-4h4v-4h4V8h4'/>",
  tree: "<path d='M12 3l6 8h-3l4 5H5l4-5H6z'/><path d='M12 16v5'/>",
  car: "<path d='M4 16v-4l2-5h12l2 5v4z'/><path d='M4 12h16'/><circle cx='8' cy='17' r='1.6'/><circle cx='16' cy='17' r='1.6'/>",
  closet: "<rect x='5' y='3' width='14' height='18' rx='1'/><path d='M12 3v18M10 11v2M14 11v2'/>",
  computer: "<rect x='3' y='5' width='18' height='11' rx='1.5'/><path d='M9 20h6M12 16v4'/>",
  headphones: "<path d='M4 15v-3a8 8 0 0 1 16 0v3'/><rect x='3' y='14' width='4.5' height='7' rx='1.6'/><rect x='16.5' y='14' width='4.5' height='7' rx='1.6'/>",
  switch: "<rect x='7' y='2.5' width='10' height='19' rx='2.4'/><path d='M10 6.5h4M10 10h4M10 13.5h4M10 17h4'/>",
  shuffle: "<path d='M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5'/>",
  sunrise: "<path d='M12 4V2M4.9 7.9 3.5 6.5M19.1 7.9l1.4-1.4M2 17h3M19 17h3M7 17a5 5 0 0 1 10 0M3 21h18'/>",
  /* the buttons of a dimmer as the Hue app draws them: the Hue wordmark, a sun with rays to brighten and one with dots to dim */
  hue: "<g transform='scale(.030769) translate(-128 -109)' fill='currentColor' stroke='none'><path d='" + (typeof HUE_LOGO_PATH === "string" ? HUE_LOGO_PATH : "") + "'/></g>",
  btnbright: "<circle cx='12' cy='12' r='4.5' fill='currentColor' stroke='none'/><path d='M12 1.5v3.5M12 19v3.5M1.5 12H5M19 12h3.5M4.6 4.6l2.5 2.5M16.9 16.9l2.5 2.5M19.4 4.6l-2.5 2.5M7.1 16.9l-2.5 2.5'/>",
  btndim: "<circle cx='12' cy='12' r='4.5' fill='currentColor' stroke='none'/><path stroke-width='2.4' stroke-linecap='round' d='M12 3.5h.01M12 20.5h.01M3.5 12h.01M20.5 12h.01M6 6h.01M18 18h.01M18 6h.01M6 18h.01'/>",
  /* solid icons, as the Hue app draws them (they start with <!--f-->: drawn filled, svg.fl): the light types, the rooms, the controls */
  i_bar: "<!--f--><g transform='rotate(-20 12 12)'><path fill-rule='evenodd' d='M4.2 8.3h15.6a2.7 2.7 0 0 1 2.7 2.7v2a2.7 2.7 0 0 1-2.7 2.7H4.2A2.7 2.7 0 0 1 1.5 13v-2a2.7 2.7 0 0 1 2.7-2.7zM6.2 10.3h11.6v3.4H6.2z'/><rect x='1.5' y='8.3' width='4.2' height='7.4' rx='2' opacity='.55'/></g>",
  i_pendant: "<!--f--><rect x='11.2' y='2' width='1.6' height='5' rx='.8'/><path fill-rule='evenodd' d='M2.5 12.4C2.5 10.4 6.8 8.8 12 8.8s9.5 1.6 9.5 3.6v2.4c0 2-4.3 3.6-9.5 3.6s-9.5-1.6-9.5-3.6zM5.3 12.5c0 1 3 1.9 6.7 1.9s6.7-.9 6.7-1.9S15.7 10.6 12 10.6s-6.7.9-6.7 1.9z'/>",
  i_ceiling: "<!--f--><path d='M2.5 12.5a9.5 7.5 0 0 1 19 0z'/><rect x='2.5' y='13.8' width='19' height='2.4' rx='1.2'/>",
  i_strip: "<!--f--><path fill-rule='evenodd' d='M4 6.8h16a2.2 2.2 0 0 1 2.2 2.2v6a2.2 2.2 0 0 1-2.2 2.2H4A2.2 2.2 0 0 1 1.8 15V9A2.2 2.2 0 0 1 4 6.8zM4.2 9.2v5.6h15.6V9.2z'/><rect x='6' y='10.9' width='2.2' height='2.2' rx='.7'/><rect x='9.9' y='10.9' width='2.2' height='2.2' rx='.7'/><rect x='13.8' y='10.9' width='2.2' height='2.2' rx='.7'/>",
  i_tube: "<!--f--><path fill-rule='evenodd' d='M6 7.5h12a4.5 4.5 0 0 1 0 9H6a4.5 4.5 0 0 1 0-9zM6 9.8a2.2 2.2 0 0 0 0 4.4h12a2.2 2.2 0 0 0 0-4.4z'/>",
  i_iris: "<!--f--><path d='M3.6 12.6 14.6 4.8a8.6 8.6 0 0 1 4.6 11.4z'/><rect x='9' y='18.4' width='7.6' height='2.4' rx='1.2'/>",
  i_desk: "<!--f--><path d='M13.6 3.2l6.8 3.4-2.9 5.8-6.8-3.4z'/><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round' d='M8.5 19.6l3.2-6.6M8.5 19.6 6.6 13.8'/><rect x='4.5' y='19.2' width='9' height='2.4' rx='1.2'/>",
  i_floor: "<!--f--><path d='M7.3 2.5h9.4l-1.7 6.8H9z'/><rect x='11.1' y='9.3' width='1.8' height='10.2' rx='.9'/><rect x='7.3' y='19' width='9.4' height='2.5' rx='1.25'/>",
  i_table: "<!--f--><path d='M8.2 3.5h7.6l2 7.5H6.2z'/><rect x='11.1' y='11' width='1.8' height='6.5' rx='.9'/><rect x='7.5' y='17' width='9' height='2.5' rx='1.25'/>",
  i_bulb: "<!--f--><path d='M12 2.4a6.6 6.6 0 0 0-3.7 12.1V17h7.4v-2.5A6.6 6.6 0 0 0 12 2.4z'/><rect x='8.8' y='18.2' width='6.4' height='2.2' rx='1.1'/><rect x='10' y='21' width='4' height='1.4' rx='.7'/>",
  bed: "<!--f--><rect x='4.6' y='3.4' width='6.2' height='3.8' rx='1.2'/><rect x='13.2' y='3.4' width='6.2' height='3.8' rx='1.2'/><path d='M3.5 8.6h17A1.5 1.5 0 0 1 22 10.1V16H2v-5.9a1.5 1.5 0 0 1 1.5-1.5z'/><rect x='3.2' y='17.2' width='3.2' height='3.4' rx='1.2'/><rect x='17.6' y='17.2' width='3.2' height='3.4' rx='1.2'/>",
  bath: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round' d='M5.5 12V6.2a3 3 0 0 1 5.6-1.5'/><path d='M8.6 3.2l4.6 2.2-1.4 2.8-4.6-2.2z'/><path d='M2 12.6h20v1.6a5.4 5.4 0 0 1-5.4 5.4H7.4A5.4 5.4 0 0 1 2 14.2z'/><rect x='4.6' y='19.4' width='2.6' height='2.2' rx='1'/><rect x='16.8' y='19.4' width='2.6' height='2.2' rx='1'/>",
  sofa: "<!--f--><path d='M5 9.5A2.5 2.5 0 0 1 7.5 7h9A2.5 2.5 0 0 1 19 9.5V12H5z'/><path d='M2 12.4a1.9 1.9 0 0 1 3.8 0V13h12.4v-.6a1.9 1.9 0 0 1 3.8 0V18H2z'/><rect x='4' y='18.6' width='2.2' height='2' rx='1'/><rect x='17.8' y='18.6' width='2.2' height='2' rx='1'/>",
  home: "<!--f--><path d='M12 2.8 1.8 11.2h2.9V20h5.4v-5.6h3.8V20h5.4v-8.8h2.9z'/>",
  closet: "<!--f--><path fill-rule='evenodd' d='M5 3h14a1.2 1.2 0 0 1 1.2 1.2v15.6A1.2 1.2 0 0 1 19 21H5a1.2 1.2 0 0 1-1.2-1.2V4.2A1.2 1.2 0 0 1 5 3zm6 2.2H5.8v13.6H11zm2 0v13.6h5.2V5.2z'/><rect x='9' y='10.4' width='1.4' height='3.2' rx='.7'/><rect x='13.6' y='10.4' width='1.4' height='3.2' rx='.7'/><rect x='6' y='21.2' width='2' height='1.6' rx='.6'/><rect x='16' y='21.2' width='2' height='1.6' rx='.6'/>",
  contact: "<!--f--><path fill-rule='evenodd' d='M7.2 3h2.6A2.2 2.2 0 0 1 12 5.2v13.6A2.2 2.2 0 0 1 9.8 21H7.2A2.2 2.2 0 0 1 5 18.8V5.2A2.2 2.2 0 0 1 7.2 3zM8.5 7.1a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z'/><rect x='14' y='3' width='4.2' height='6.2' rx='1.6'/>",
  switch: "<!--f--><path fill-rule='evenodd' d='M9.2 2.5h5.6A2.7 2.7 0 0 1 17.5 5.2v13.6a2.7 2.7 0 0 1-2.7 2.7H9.2a2.7 2.7 0 0 1-2.7-2.7V5.2A2.7 2.7 0 0 1 9.2 2.5zM8.7 4.7v14.6h6.6V4.7z'/><rect x='9.6' y='6.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='9.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='12.2' width='4.8' height='1.5' rx='.7'/><rect x='9.6' y='15.2' width='4.8' height='1.5' rx='.7'/>",
  s_devices: "<!--f--><path d='M3.6 3.6A2.4 2.4 0 0 1 6 1.6h3a2.4 2.4 0 0 1 2.4 2L10.2 12H4.8z'/><rect x='4.6' y='13.2' width='6' height='2' rx='1'/><path fill-rule='evenodd' d='M14.2 11.2h5.6a2.2 2.2 0 0 1 2.2 2.2v5.4a2.2 2.2 0 0 1-2.2 2.2h-5.6A2.2 2.2 0 0 1 12 18.8v-5.4a2.2 2.2 0 0 1 2.2-2.2zM17 14a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 0 0 17 14z'/>",
  s_bridge: "<!--f--><path fill-rule='evenodd' d='M6.5 2.5h11A4 4 0 0 1 21.5 6.5v11a4 4 0 0 1-4 4h-11A4 4 0 0 1 2.5 17.5v-11A4 4 0 0 1 6.5 2.5zM12 9.3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9.4 5.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM14.6 5.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'/><circle cx='12' cy='13.3' r='1.7'/>",
  s_motion: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round' d='M3.4 10.2a9.4 9.4 0 0 1 17.2 0M6.5 12.2a5.9 5.9 0 0 1 11 0'/><path d='M9.3 11.6h5.4l-.7 3.1a2 2 0 0 1-.9 1.3V18h-2.2v-2a2 2 0 0 1-.9-1.3z'/><rect x='10' y='18.8' width='4' height='1.8' rx='.9'/>",
  s_sync: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round' d='M19.3 7.6A8.7 8.7 0 1 0 20.7 13'/><circle cx='12' cy='12' r='3.6'/>",
  s_smart: "<!--f--><path d='M12 2.2 2.5 9.4V21h19V9.4z'/><path style='fill:none;stroke:#25262a;stroke-width:1.8;stroke-linecap:round' d='M7.4 13.6a6.6 6.6 0 0 1 9.2 0M9.4 16a3.8 3.8 0 0 1 5.2 0'/><circle cx='12' cy='18.2' r='1.1' fill='#25262a'/>",
  s_update: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round' d='M20.4 11.6a8.4 8.4 0 1 1-3.1-6.3'/><path d='M2.4 13.2l1.4-5.6 4.8 3.4z'/>",
  s_puzzle: "<!--f--><path d='M9.6 3.4a2.4 2.4 0 0 1 4.8 0V5H19v4.4h-1.4a2.4 2.4 0 1 0 0 4.8H19V19h-4.4v-1.4a2.4 2.4 0 1 0-4.8 0V19H5v-4.6h1.4a2.4 2.4 0 1 0 0-4.8H5V5h4.6z'/>",
  i_huebulb: "<!--f--><path d='M8.2 2h7.6a1 1 0 0 1 1 1.1L15.9 12.4H8.1L7.2 3.1A1 1 0 0 1 8.2 2z'/><rect x='8.6' y='13.4' width='6.8' height='2.2' rx='1.1'/><path d='M9.4 16.8h5.2l-.5 2.6a2.1 2.1 0 0 1-2.1 1.7 2.1 2.1 0 0 1-2.1-1.7z'/>",
  headphones: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round' d='M4 15v-3a8 8 0 0 1 16 0v3'/><rect x='2.6' y='13.4' width='5' height='8' rx='2'/><rect x='16.4' y='13.4' width='5' height='8' rx='2'/>",
  lamp: "<!--f--><path d='M8.2 3.5h7.6l2 7.5H6.2z'/><rect x='11.1' y='11' width='1.8' height='6.5' rx='.9'/><rect x='7.5' y='17' width='9' height='2.5' rx='1.25'/>",
  i_palette: "<!--f--><path d='M12 2.5a9.5 9.5 0 1 0 0 19c1.5 0 2.3-1 2-2.1-.3-1 .2-1.9 1.4-1.9H18a3.5 3.5 0 0 0 3.5-3.5C21.5 6.5 17.3 2.5 12 2.5z'/><circle cx='7.4' cy='11.2' r='1.5' fill='#101114'/><circle cx='9.4' cy='6.9' r='1.5' fill='#101114'/><circle cx='14.6' cy='6.5' r='1.5' fill='#101114'/><circle cx='18' cy='10.2' r='1.5' fill='#101114'/>",
  i_bolt: "<!--f--><path d='M13.8 1.8 4.6 13.4h6.2L9.6 22.2l9.8-12.6h-6.4z'/>",
  i_off: "<!--f--><path style='fill:none;stroke:currentColor;stroke-width:2.8' d='M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8z'/><circle cx='12' cy='12' r='2.1'/>",
  i_minus: "<!--f--><rect x='4' y='9.6' width='16' height='4.8' rx='2.4'/>",
  i_sunrise: "<!--f--><path d='M5 17a7 7 0 0 1 14 0z'/><path style='fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round' d='M12 3v2.6M4.4 6.8l1.8 1.8M19.6 6.8l-1.8 1.8M2.5 13.2H5M19 13.2h2.5'/><rect x='3' y='18.6' width='18' height='2.3' rx='1.15'/>",
  i_pencil: "<!--f--><path d='M3.5 20.5l1.1-5L15.2 4.9l4 4L8.6 19.4zM16.6 3.5l1.2-1.2a1.6 1.6 0 0 1 2.3 0l1.6 1.6a1.6 1.6 0 0 1 0 2.3l-1.2 1.2z'/>",
  i_tick: "<!--f--><path d='M9.3 18.3 4.2 13.2 2.4 15l6.9 6.9L21.6 9.6 19.8 7.8z'/>",
  i_cam: "<!--f--><path fill-rule='evenodd' d='M8.6 3.5 7.3 5.5H4.5A2.5 2.5 0 0 0 2 8v9.5A2.5 2.5 0 0 0 4.5 20h15a2.5 2.5 0 0 0 2.5-2.5V8a2.5 2.5 0 0 0-2.5-2.5h-2.8l-1.3-2zM12 8.3a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z'/>",
  i_sunclock: "<!--f--><path d='M9.2 2h1.6v2.8H9.2zM2 10.2h2.8v1.6H2zM4.1 4.9 5.2 3.8l2 2-1.1 1.1zM15.3 3.8l1.1 1.1-2 2-1.1-1.1zM4.1 17.1l2-2 1.1 1.1-2 2z'/><path d='M10 6.5a4.2 4.2 0 0 0-1 8.3A6.6 6.6 0 0 1 14 7.4 4.2 4.2 0 0 0 10 6.5z'/><path fill-rule='evenodd' d='M16.5 10.5a5.6 5.6 0 1 0 0 11.2 5.6 5.6 0 0 0 0-11.2zM15.7 13h1.6v3.2l2 1.2-.8 1.3-2.8-1.7z'/>",
  i_swap: "<!--f--><path d='M4 8.3h12.3V5.4l5 4.4-5 4.4v-2.9H4zM20 15.7H7.7v-2.9l-5 4.4 5 4.4v-2.9H20z'/>",
  i_clock: "<!--f--><path fill-rule='evenodd' d='M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM10.9 6.4h2.2v5.1l3.3 2-1.1 1.8-4.4-2.6z'/>",
  i_moon: "<!--f--><path d='M20.6 14.6A9 9 0 1 1 9.4 3.4a7.2 7.2 0 0 0 11.2 11.2z'/>",
};

/* How much the browser has zoomed the page, when it reports what it measures (a rectangle, a pointer's place) in zoomed units while a style's px is not zoomed (Safari's page zoom): a measured length
 becomes a style's px by dividing by this. It is 1 where the two agree. */
function hpZoom() {
  var styled = parseFloat(getComputedStyle(document.body).width);
  return styled ? document.body.getBoundingClientRect().width / styled || 1 : 1;
}

/* A round button of the page's top: an icon, a label for the screen reader, and what it does. */
function hpRound(icon, label, fn) {
  var b = mk("button", "rbt", svg(icon));
  b.type = "button";
  b.setAttribute("aria-label", label);
  b.addEventListener("click", fn);
  return b;
}

function hpActive(el, open) {
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.addEventListener("click", open);
  el.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target === el) {
      e.preventDefault();
      open();
    }
  });
}

function hpToggle(label, get, set) {
  var t = mk("button", "tg", "<i></i>");
  t.type = "button";
  t.setAttribute("role", "switch");
  t.setAttribute("aria-label", label);
  t.addEventListener("click", function (e) {
    e.stopPropagation();
    set();
  });
  t.refresh = function () {
    var on = get();
    t.classList.toggle("on", on);
    t.setAttribute("aria-checked", on ? "true" : "false");
  };
  reg(t.refresh);
  return t;
}

/* The scenes of each bridge, as get_resources lists them (their colours, speed and auto-play), by the bridge's own id. */
var HPSC = { byId: {}, loaded: false, waiting: [] };

function hpSceneData(then) {
  if (HPSC.loaded) return then();
  HPSC.waiting.push(then);
  if (HPSC.waiting.length > 1) return;
  hmReady().then(
    function () {
      (HM.scenes || []).forEach(function (s) {
        HPSC.byId[s.id] = s;
      });
      HPSC.loaded = true;
      HPSC.waiting.splice(0).forEach(function (fn) {
        fn();
      });
    },
    function () {
      HPSC.waiting.splice(0);
    }
  );
}

function hpSceneInfo(sid) {
  return HPSC.byId[hueSceneUid(sid)] || {};
}

function hpIsDynamic(sid) {
  return A(sid).is_dynamic !== false;
}

function hpColourCss(c) {
  if (c.xy) return cssRgb(liveXyRgb(c.xy[0], c.xy[1]));
  if (c.mirek) return cssRgb(kelvinRgb(Math.round(1000000 / c.mirek)));
  return "#f9d27a";
}

/* The round tile of a scene: its colours as a disc. */
function hpDisc(sid) {
  var d = mk("span", "disc");
  function paint() {
    var cols = (hpSceneInfo(sid).colours || []).map(hpColourCss);
    d.style.background = !cols.length ? "#f9d27a" : cols.length === 1 ? cols[0] : "conic-gradient(" + cols.concat(cols[0]).join(",") + ")";
  }
  paint();
  hpSceneData(paint);
  return d;
}

function hpSpeedWord(step) {
  return step <= 3 ? _T("app_slow") : step <= 7 ? _T("app_medium") : _T("app_fast");
}

var HPSCN = {};

function hpScenePage(body, key) {
  var sid = String(key).split("~")[0],
    room = String(key).split("~")[1] || "",
    P = HUESCENES;
  if (!H().states[sid]) {
    body.appendChild(mk("div", "empty")).textContent = _T("nothing_found");
    return;
  }
  hmBox(body);
  var root = hpRoot(body);
  root.classList.add("scenepg");
  var cols = (hpSceneInfo(sid).colours || []).map(hpColourCss);
  root.style.setProperty("--sc1", cols[0] || "#8a7a4a");
  root.style.setProperty("--sc2", cols[1] || cols[0] || "#2a2a2c");
  root.style.setProperty("--sc3", cols[2] || cols[1] || cols[0] || "#2a2a2c");
  /* "Colors" and "Reset scene" show at once, as in the app: the bridge gives the colours to the lights without changing the scene; SAVE keeps what is shown, leaving puts the scene back. */
  function recolour(mode) {
    return serviceResponse("hue_plus", "preview_scene_colors", { scene: hueSceneUid(sid), mode: mode }).then(
      function (res) {
        draft.actions = res.actions;
        draft.changed = true;
        refresh();
      },
      function () {
        toast(_T("hm_the_bridge_did_not_accept_this"));
      }
    );
  }
  /* What is changed on this page is kept until SAVE, also while a page opened from it (the speed) is shown and this one is drawn again. */
  var dyn = hpIsDynamic(sid),
    draft = HPSCN[sid] || (HPSCN[sid] = {});
  var panel = !!window.HueHost,
    canEdit = isAdmin() && hueplus.has(H(), "update_scene");
  if (panel) {
    var head = mk("div", "schead", "<span class='big'></span><div class='nm'></div>");
    head.querySelector(".big").appendChild(hpDisc(sid));
    head.querySelector(".nm").textContent = A(sid).name || sid;
    if (canEdit)
      head.appendChild(
        hpRound("edit", _T("hn_rename"), function () {
          hueSceneRename(sid);
        })
      );
    body.appendChild(head);
  } else
    body.appendChild(
      hmGroup([
        hmRow({
          ldisc: cols[0] || "#8a7a4a",
          title: A(sid).name || sid,
          sub: canEdit ? _T("hn_rename") : "",
          tap: canEdit
            ? function () {
                hueSceneRename(sid);
              }
            : null,
        }),
      ])
    );
  var briRow = (
      sliderRow({
        icon: "bright",
        name: _T("app_scene_brightness"),
        min: 1,
        max: 100,
        step: 1,
        get: function () {
          var g = P.group(H(), sid);
          return g && V_(g) === "on" ? Math.max(1, Math.round((A(g).brightness || 0) / 2.55)) : hueSceneSet(sid).bri;
        },
        fmt: function (v) {
          return v + "%";
        },
        on: function () {
          return P.active(H(), sid);
        },
        live: function (v) {
          var g = P.group(H(), sid);
          if (g && P.active(H(), sid)) hueSceneDim(sid, v, false);
        },
        commit: function (v) {
          hueSceneSave(sid, { bri: v });
          var g = P.group(H(), sid);
          if (g && P.active(H(), sid)) hueSceneDim(sid, v, true);
        },
      })
  );
  if (panel) body.appendChild(hmGroup([briRow]));
  if (dyn)
    hmLoad(body, ["scenes"], function (box, r) {
      var s = (r.scenes || []).filter(function (x) {
        return x.id === hueSceneUid(sid);
      })[0];
      if (!s) return;
      if (!draft.read) {
        draft.read = true;
        draft.saved = typeof s.speed === "number" ? s.speed : 0.5;
        draft.speed = draft.saved;
        draft.auto = !!s.auto_dynamic;
      }
      box.appendChild(hmLabel(_T("app_dynamic_scene")));
      box.appendChild(
        hmGroup([
          panel
            ? hmRow({
                title: _T("app_dynamic_speed"),
                val: function () {
                  var step = P.speedToStep(Math.round(draft.speed * 100));
                  return step + " - " + hpSpeedWord(step);
                },
                tap: "app-speed:" + sid,
              })
            : null,
          hmRow({
            title: _T("app_auto_play"),
            sub: _T("app_auto_play_sub"),
            toggle: {
              get: function () {
                return draft.auto;
              },
              set: function () {
                draft.auto = !draft.auto;
                draft.changed = true;
                refresh();
              },
            },
          }),
        ])
      );
      guardUnsaved({
        dirty: function () {
          return !!draft.changed;
        },
        discard: function () {
          /* the lights show colours the scene does not have: it is shown again as it is kept */
          if (draft.actions && P.active(H(), sid)) hueSceneStart(sid, true);
          else if (draft.actions) call("scene", "turn_on", { entity_id: sid });
          delete HPSCN[sid];
        },
        save: function (leave) {
          var change = { scene: hueSceneUid(sid), speed: draft.speed, auto_dynamic: draft.auto };
          if (draft.actions) change.actions = draft.actions;
          return hpCall("hue_plus", "update_scene", change).then(
            function () {
              delete HPSCN[sid];
              HPSC.loaded = false;
              HPSC.byId = {};
              hpSceneData(function () {});
              leave();
              return true;
            },
            function () {
              toast(_T("hn_couldn_t_save_the_scene"));
              return false;
            }
          );
        },
      });
    });
  var lights = hpSceneLights(sid);
  if (!panel) {
    /* Home Control: the scene's own popup has playing, brightness and speed; this page has what changes the scene. */
    if (canEdit) {
      /* The editor opens only after the bridge is read and the scene is shown on its lights: the row says so meanwhile, and a second tap does nothing. */
      var opening = false,
        busy = function (on) {
          opening = on;
          look.classList.toggle("busy", on);
          look.setAttribute("aria-busy", on ? "true" : "false");
          look.refresh();
        },
        look = hmRow({
          icon: "palette",
          title: _T("app_scene_look"),
          sub: function () {
            return _T(opening ? "app_scene_look_opening" : "app_scene_look_sub");
          },
          tap: function () {
            if (opening) return;
            busy(true);
            var done = function () {
              busy(false);
            };
            hueSceneEdit(sid).then(done, done);
          },
        }),
        rows = [look];
      look.refresh();
      body.appendChild(hmGroup(rows));
    }
  } else if (lights.length || canEdit) {
    /* The Lights title has the Colors button of a moving scene: it gives the scene's colours out to the lights again, in another order (kept until SAVE). */
    var bar = mk("div", "lbrow lightsbar");
    var title = mk("div", "lbtitle");
    title.textContent = _T("lights");
    bar.appendChild(title);
    if (dyn && hueplus.has(H(), "preview_scene_colors")) {
      var shuffle = mk("button", "colorsbtn", svg("shuffle") + "<span></span>");
      shuffle.type = "button";
      shuffle.querySelector("span").textContent = _T("app_colors");
      shuffle.addEventListener("click", function () {
        recolour("shuffle");
      });
      bar.appendChild(shuffle);
    }
    if (canEdit)
      bar.appendChild(
        hpRound("edit", _T("hn_scene_lights"), function () {
          showPopup("hue-scene-lights:" + sid, true);
        })
      );
    body.appendChild(bar);
    var tiles = mk("div", "ltiles");
    lights.forEach(function (lid) {
      var tile = hpSceneTile(lid, room);
      /* a zone can have lights of several rooms, and two of them can be named alike: the tile says the room too */
      if (room && A(room).hue_type === "zone") tile.querySelector("b").textContent = hpEntityLabel(lid);
      tiles.appendChild(tile);
    });
    body.appendChild(tiles);
  }
  var tail = [];
  /* Reset scene: the palette is given out to the lights in its own order and at its own brightness again (kept until SAVE). */
  if (dyn && hueplus.has(H(), "update_scene")) {
    var reset = panel ? mk("button", "resetbtn") : null;
    var doReset = function () {
      recolour("reset");
    };
    if (panel) {
      reset.type = "button";
      reset.textContent = _T("app_reset_scene");
      reset.addEventListener("click", doReset);
      body.appendChild(reset);
    } else tail.push(hmRow({ icon: "palette", title: _T("app_reset_scene"), tap: doReset }));
  }
  if (isAdmin() && hueplus.has(H(), "delete_scene")) {
    var doDelete = function () {
      confirmDlg(_T("hn_delete_scene") + ": " + (A(sid).name || sid) + "?", function () {
        hueSceneRemove(sid).then(function () {
          delete HPSCN[sid];
          popBack();
        });
      });
    };
    if (panel) {
      var del = mk("button", "deletebtn");
      del.type = "button";
      del.textContent = _T("hn_delete_scene");
      del.addEventListener("click", doDelete);
      body.appendChild(del);
    } else tail.push(hmRow({ icon: "trash", title: _T("hn_delete_scene"), danger: true, tap: doDelete }));
  }
  if (tail.length) body.appendChild(hmGroup(tail));
}

/* The speed of a moving scene: a short sheet with the twelve steps of the app (kept on the scene's page until SAVE). */
function hpSpeedPage(body, sid) {
  hmBox(body);
  var st = HPSCN[sid],
    P = HUESCENES;
  if (!st || !st.read) {
    body.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  hpRoot(body).classList.add("shortpg");
  var box = mk("div", "spsheet"),
    cap = mk("span", "spcap"),
    val = mk("b", "spval"),
    track = mk("div", "sptrack", "<div class='spfill'></div><div class='spthumb'></div>"),
    ticks = mk("div", "spticks");
  cap.textContent = _T("app_speed").toUpperCase();
  for (var n = 1; n <= P.speedSteps; n++) ticks.appendChild(mk("i")).textContent = String(n);
  var note = mk("div", "pintro");
  note.textContent = _T("app_speed_text");
  box.appendChild(cap);
  box.appendChild(val);
  box.appendChild(track);
  box.appendChild(ticks);
  body.appendChild(box);
  body.appendChild(note);
  var thumb = track.querySelector(".spthumb"),
    fill = track.querySelector(".spfill");
  function step() {
    return P.speedToStep(Math.round(st.speed * 100));
  }
  function paint() {
    var at = (step() - 1) / (P.speedSteps - 1);
    thumb.style.left = at * 100 + "%";
    fill.style.width = at * 100 + "%";
    val.textContent = step() + " - " + hpSpeedWord(step()) + (step() === P.speedToStep(Math.round(st.saved * 100)) ? " " + _T("app_default_in_brackets") : "");
  }
  function from(e) {
    var r = track.getBoundingClientRect(),
      at = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      next = 1 + Math.round(at * (P.speedSteps - 1));
    st.speed = P.stepToSpeed(next) / 100;
    st.changed = true;
    paint();
  }
  track.addEventListener("pointerdown", function (e) {
    track.setPointerCapture(e.pointerId);
    from(e);
    track.onpointermove = from;
    track.onpointerup = track.onpointercancel = function () {
      track.onpointermove = null;
    };
  });
  paint();
  HC.onDone = function () {
    popBack();
  };
}

/* The lights a scene has, by the bridge's ids: the Hue Plus lights of the ids its actions name. */
function hpSceneLights(sid) {
  return (hpSceneInfo(sid).lights || [])
    .filter(Boolean)
    .map(hpEntityOf)
    .filter(Boolean);
}

/* A light of a scene: the panel's tile opens its light screen; Home Control's is a row that opens the light's own popup. */
function hpSceneTile(lid, room) {
  if (typeof hpLightTile === "function") return hpLightTile(lid, room);
  var where = hpRoomOfLight(lid);
  return pill("light", hpName(lid), {
    sub: function () {
      return where ? where.name : "";
    },
    tap: function () {
      showPopup("light:" + lid, true);
    },
  });
}

HP_PAGES["app-speed"] = ["app_dynamic_speed", "tune", hpSpeedPage];
HP_PAGES["app-scene"] = ["app_edit_scene", "scene", hpScenePage];

function hpSyncEntities(test) {
  var h = H();
  return Object.keys(h.states)
    .filter(function (id) {
      var e = h.entities[id];
      return test(h, id) && !(e && e.hidden);
    })
    .sort();
}

/* The panel's pages end with DONE or SAVE in the bar of the page (`HC.onDone = function`). Home Control's popups have no such button, so there the same function is a row at the end of the page (DONE keeps what the
 page holds, as it does in the panel). */
var HP_DONE_PAGE = null;

if (!window.HueHost)
  Object.defineProperty(HC, "onDone", {
    configurable: true,
    get: function () {
      return HP_DONE_PAGE && HP_DONE_PAGE.fn;
    },
    set: function (fn) {
      if (!HP_DONE_PAGE) return;
      HP_DONE_PAGE.fn = fn;
      if (HP_DONE_PAGE.row) HP_DONE_PAGE.row.remove();
      HP_DONE_PAGE.row = null;
      if (!fn) return;
      HP_DONE_PAGE.row = pill("check", _T("hm_done"), { tap: fn });
      HP_DONE_PAGE.row.classList.add("hp-done");
      HP_DONE_PAGE.body.appendChild(HP_DONE_PAGE.row);
    },
  });

/* Hold, then drag, to put things in another order, as the Hue app does for the scenes of a folder, the folders of a room and the presses of a cycle. The app keeps this order in the app, not on the bridge
 (the bridge has no place for it), so here it is kept on this device only, like the other choices the dashboard keeps for a device. */

/* The order kept for a list: ids in order. Anything the list has that is not in it goes last, in the order it came. */
function hpOrderGet(key) {
  var v = deviceGet("db_order_" + key, []);
  return Array.isArray(v) ? v : [];
}

function hpOrderSet(key, ids) {
  deviceSet("db_order_" + key, ids.slice(0, 200));
}

function hpOrdered(list, key, idOf) {
  var order = hpOrderGet(key);
  return list.slice().sort(function (a, b) {
    var x = order.indexOf(idOf(a)),
      y = order.indexOf(idOf(b));
    return (x < 0 ? 1e6 : x) - (y < 0 ? 1e6 : y);
  });
}

/* Makes the children of `box` that match `selector` movable: press and hold one for a moment, and it lifts; drag it over the others and they make room; let go and done(ids) is called with the new order
 (ids come from idOf(element)). A press that moves before the hold is a scroll or a tap, and is left alone. */
function hpSortable(box, selector, idOf, done, opts) {
  opts = opts || {};
  var HOLD = 380;
  box.addEventListener("pointerdown", function (e) {
    var el = e.target.closest(selector);
    if (!el || !box.contains(el) || e.button > 0) return;
    var timer = null,
      lifted = false,
      target = null,
      sx = e.clientX,
      sy = e.clientY,
      grab = null,
      endX = 0,
      endY = 0;
    function inside(node, x, y) {
      var r = node.getBoundingClientRect();
      return x > r.left && x < r.right && y > r.top && y < r.bottom;
    }
    function items() {
      return [].filter.call(box.children, function (c) {
        return c.matches(selector);
      });
    }
    function place(ev) {
      el.style.transform = "none";
      var base = el.getBoundingClientRect();
      var z = hpZoom();
      el.style.transform = "translate(" + (ev.clientX - grab.x - base.left) / z + "px," + (ev.clientY - grab.y - base.top) / z + "px) scale(1.03)";
    }
    function lift() {
      lifted = true;
      var r = el.getBoundingClientRect();
      grab = { x: sx - r.left, y: sy - r.top };
      el.classList.add("lifting");
      /* The tile is carried over the whole page, not only over its own row. */
      box.style.overflow = "visible";
      try {
        el.setPointerCapture(e.pointerId);
      } catch (x) {}
      if (navigator.vibrate) navigator.vibrate(12);
    }
    function move(ev) {
      if (!lifted) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 9) stop(false);
        return;
      }
      ev.preventDefault();
      target = null;
      items().forEach(function (other) {
        other.classList.remove("mergeable");
        if (other === el) return;
        var r = other.getBoundingClientRect(),
          inside = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom,
          middle =
            ev.clientX > r.left + r.width * 0.3 && ev.clientX < r.right - r.width * 0.3 && ev.clientY > r.top + r.height * 0.3 && ev.clientY < r.bottom - r.height * 0.3;
        /* The middle of another item is a drop onto it; its edges make room, as before. */
        if (opts.merge && middle) {
          target = other;
          other.classList.add("mergeable");
        } else if (inside && !(opts.merge && middle) && opts.live !== false) {
          var all = items();
          box.insertBefore(el, all.indexOf(other) > all.indexOf(el) ? other.nextSibling : other);
        }
      });
      place(ev);
    }
    /* The tile was carried over the others without them moving; where it is let go is its new place, and the tiles in between slide to theirs. */
    function dropAt(x, y) {
      var others = items().filter(function (o) {
          return o !== el;
        }),
        before = others.map(function (o) {
          return o.getBoundingClientRect();
        }),
        best = null,
        bestD = Infinity;
      others.forEach(function (o, i) {
        var r = before[i],
          d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) {
          bestD = d;
          best = { o: o, r: r };
        }
      });
      if (!best) return;
      var after = x > best.r.left + best.r.width / 2 && y > best.r.top - 1 ? best.o.nextSibling : best.o;
      if (y > best.r.bottom) after = best.o.nextSibling;
      box.insertBefore(el, after);
      others.forEach(function (o, i) {
        var r = o.getBoundingClientRect(),
          dx = (before[i].left - r.left) / hpZoom(),
          dy = (before[i].top - r.top) / hpZoom();
        if ((dx || dy) && o.animate) o.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }
    function stop(commit) {
      clearTimeout(timer);
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", cancel, true);
      if (lifted) {
        box.style.overflow = "";
        el.classList.remove("lifting");
        el.style.transform = "";
        /* The click that ends a drag is not a tap. */
        var eat = function (c) {
          c.stopPropagation();
          c.preventDefault();
        };
        box.addEventListener("click", eat, { capture: true, once: true });
        setTimeout(function () {
          box.removeEventListener("click", eat, true);
        }, 60);
        items().forEach(function (other) {
          other.classList.remove("mergeable");
        });
        if (commit && target && opts.merge) opts.merge(idOf(el), idOf(target));
        else if (commit && opts.outside && !inside(opts.bounds ? opts.bounds() : box, endX, endY)) opts.outside(idOf(el));
        else if (commit) {
          if (opts.live === false) dropAt(endX, endY);
          done(items().map(idOf));
        }
      }
    }
    function up(ev) {
      endX = ev.clientX;
      endY = ev.clientY;
      stop(true);
    }
    function cancel() {
      stop(false);
    }
    document.addEventListener("pointermove", move, { capture: true, passive: false });
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", cancel, true);
    timer = setTimeout(lift, HOLD);
  });
  box.addEventListener("contextmenu", function (e) {
    if (e.target.closest(selector)) e.preventDefault();
  });
}

/* The pages of the app's Settings, as the app draws them: the Settings list, Devices (and where devices are added), Lights, Software update with its time of day, Smart home and the apps that can be linked,
 Entertainment areas with their edit page, light placement and brightness balancer. They are the Hue Plus menu's pages (what is read and written is the same); only the page is the app's. */

/* A round blue button in the top bar of a page (the app's plus on a list). */
function hpBarPlus(b, label, fn) {
  var root = b.parentNode,
    bar = root && root.querySelector(".lbar");
  /* Home Control's popup has no bar for it: the same action is the first row of the page. */
  if (!bar) {
    b.appendChild(hmGroup([hmRow({ icon: "plus", title: label, tap: fn })]));
    return;
  }
  root.classList.add("plusbar");
  var plus = hpRound("plus", label, fn);
  plus.classList.add("blue");
  bar.appendChild(plus);
}

function hpCount(n) {
  return n === undefined || n === null ? "" : String(n);
}

/* ---- the Settings list ---- */

function hpSettingsTab(box) {
  var head = mk("div", "hd", "<h1></h1>");
  head.querySelector("h1").textContent = _T("app_settings");
  box.appendChild(head);
  var inner = mk("div");
  box.appendChild(inner);
  hmBox(inner);
  hmLoad(inner, HM_KINDS, function (list) {
    list.appendChild(hmLabel(_T("hm_in_this_home")));
    list.appendChild(
      hmGroup([
        hmRow({ icon: "s_devices", title: _T("hm_devices"), tap: "hue-devices" }),
        hmRow({ icon: "s_bridge", title: _T("hm_bridges"), tap: "app-bridges" }),
        hmSupports("motion_area_configuration") ? hmRow({ icon: "s_motion", title: _T("hm_motionaware_areas"), tap: "hue-motion" }) : null,
        hmRow({ icon: "s_sync", title: _T("entertainment_areas"), tap: "hue-ent" }),
        hmRow({ icon: "s_smart", title: _T("hm_smart_home"), tap: "hue-matter" }),
        hmRow({ icon: "s_update", title: _T("hm_software_update"), tap: "hue-updates" }),
      ])
    );
    list.appendChild(hmLabel(_T("hm_advanced")));
    list.appendChild(hmGroup([hmRow({ icon: "s_puzzle", title: _T("hm_applications"), tap: "hue-apps" })]));
  });
}

/* ---- Devices and adding devices ---- */

function hpDevicesPage(b) {
  hmBox(b);
  hmEnsure();
  var E = hpBridgeEnts();
  hpBarPlus(b, _T("app_add_devices"), function () {
    showPopup("app-adddev", true);
  });
  b.appendChild(
    hmGroup([
      hmRow({
        icon: "i_huebulb",
        title: _T("hm_lights_and_smart_plugs"),
        val: function () {
          return hpCount(hueplus.lights(H()).length);
        },
        tap: "hue-lights",
        chev: true,
      }),
      hmRow({
        icon: "switch",
        title: _T("hm_switches"),
        val: function () {
          return HM.accessories ? hpCount(hmList("accessories").length) : "";
        },
        tap: "hue-switches",
        chev: true,
      }),
      hmRow({
        icon: "s_motion",
        title: _T("hc_sensors"),
        val: function () {
          return HM.controls ? hpCount(hpdvSensors(HM).length) : "";
        },
        tap: "hue-sensors",
        chev: true,
      }),
    ])
  );
  if (E.search) b.dataset.search = "1";
}

/* Where do you want to add devices: the rooms of the bridge, and a new room. */
function hpAddDevicesWhere(b) {
  hmBox(b);
  hmLoad(b, ["rooms"], function (box, r) {
    box.appendChild(hmTitle("", _T("app_where_add_devices")));
    box.appendChild(hmLabel((HM.bridge && HM.bridge.name) || _T("hue_bridge")));
    var rows = (r.rooms || []).map(function (room) {
      return hpNoChev(hmRow({ icon: "bed", title: room.name, tap: "app-adddev2:" + encodeURIComponent(room.name) }));
    });
    rows.push(hpNoChev(hmRow({ icon: "plus", title: _T("app_create_new_room"), tap: "hue-group", blue: true })));
    var card = hmGroup(rows);
    card.classList.add("card");
    box.appendChild(card);
  });
}

/* Add devices to a room: the bridge searches for new lights and switches, which then appear in its rooms. */
function hpAddDevicesTo(b, id) {
  hmBox(b);
  var name = decodeURIComponent(id || ""),
    E = hpBridgeEnts();
  b.appendChild(hmTitle("", _T("app_add_devices_to") + " " + name, _T("app_add_devices_text")));
  b.appendChild(
    hmActions([
      E.search
        ? hmButton(_T("search_for_new_devices"), "primary", function () {
            call("button", "press", { entity_id: E.search });
            toast(_T("app_searching"));
          })
        : null,
    ])
  );
}

/* Lights and smart plugs: each one a row, a tap opens its settings. */
function hpLightsListPage(b) {
  hmBox(b);
  var list = hueplus.lights(H());
  if (!list.length) b.appendChild(hmCallout(_T("nothing_found")));
  b.appendChild(
    hmGroup(
      list.map(function (id) {
        return hmRow({
          icon: hpHueLightIcon(A(id).hue_light_id),
          title: hpName(id),
          sub: function () {
            var where = hpRoomOfLight(id);
            return where ? where.name : "";
          },
          val: function () {
            return V_(id) === "unavailable" ? _T("hm_unreachable") : "";
          },
          tap: "hue-light:" + id,
        });
      })
    )
  );
}

/* ---- Software update ---- */

/* A wheel of values to scroll to one: the centre row is the choice. */
function hpWheel(values, current, pick) {
  var wheel = mk("div", "wheel"),
    ROW = 36,
    timer = null;
  wheel.appendChild(mk("div", "pad"));
  values.forEach(function (v) {
    wheel.appendChild(mk("div", "wv")).textContent = String(v).length < 2 ? "0" + v : String(v);
  });
  wheel.appendChild(mk("div", "pad"));
  var at = Math.max(0, values.indexOf(current));
  requestAnimationFrame(function () {
    wheel.scrollTop = at * ROW;
  });
  wheel.addEventListener("scroll", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var i = Math.max(0, Math.min(values.length - 1, Math.round(wheel.scrollTop / ROW)));
      pick(values[i]);
    }, 140);
  });
  return wheel;
}

function hpUpdateTime(E) {
  var raw = String(V_(E.auto_update_time) || "00:00").split(":"),
    h = parseInt(raw[0], 10) || 0,
    m = parseInt(raw[1], 10) || 0,
    box = mk("div", "wheels"),
    hours = [],
    mins = [];
  for (var i = 0; i < 24; i++) hours.push(i);
  for (var j = 0; j < 60; j++) mins.push(j);
  var send = function () {
    call("time", "set_value", { entity_id: E.auto_update_time, time: (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":00" });
  };
  box.appendChild(mk("div", "band"));
  box.appendChild(
    hpWheel(hours, h, function (v) {
      if (v === h) return;
      h = v;
      send();
    })
  );
  box.appendChild(
    hpWheel(mins, m, function (v) {
      if (v === m) return;
      m = v;
      send();
    })
  );
  return box;
}

/* The picture of a device in the update list: the bridge's, or the type of the light of that name. */
function hpUpdateIcon(id) {
  var name = hpName(id).replace(/ (bridge )?firmware$/i, "");
  if (/bridge/i.test(hpName(id))) return "s_bridge";
  var light = hueplus.lights(H()).filter(function (l) {
    return hpName(l) === name;
  })[0];
  return light ? hpHueLightIcon(A(light).hue_light_id) : "i_bulb";
}

function hpUpdatesPage(b) {
  hmBox(b);
  var E = hpBridgeEnts(),
    list = hueplus.updates(H());
  var status = hmRow({
    title: function () {
      var n = hmUpdatesDue();
      return n ? cntS(n, _T("update_available_2"), _T("updates_available")) : _T("hm_everything_is_up_to_date");
    },
    good: function () {
      return !hmUpdatesDue();
    },
    check: function () {
      return !hmUpdatesDue();
    },
  });
  b.appendChild(hmGroup([status]));
  if (E.auto_update) {
    var auto = [
      hmRow({
        title: _T("automatic_updates"),
        toggle: {
          get: function () {
            return isOn(E.auto_update);
          },
          set: function () {
            toggleEnt(E.auto_update);
          },
        },
      }),
    ];
    var g = hmGroup(auto);
    if (E.auto_update_time) g.appendChild(hpUpdateTime(E));
    b.appendChild(g);
    if (E.auto_update_time) b.appendChild(mk("div", "pintro small")).textContent = _T("hm_updates_are_installed_at_this_time");
  }
  b.appendChild(hmLabel(_T("hm_devices")));
  if (!list.length) b.appendChild(hmCallout(_T("nothing_found")));
  b.appendChild(
    hmGroup(
      list.map(function (id) {
        return hmRow({
          icon: hpUpdateIcon(id),
          title: hpName(id).replace(/ (bridge )?firmware$/i, ""),
          sub: function () {
            return A(id).installed_version || "";
          },
          val: function () {
            return V_(id) === "on" ? hmUpdateText(id) : "";
          },
          tap: function () {
            if (V_(id) !== "on") return;
            confirmDlg(_T("install_this_update"), function () {
              call("update", "install", { entity_id: id });
            });
          },
        });
      })
    )
  );
  if (E.check_update)
    b.appendChild(
      hmActions([
        hmButton(_T("check_for_an_update"), "ghost", function () {
          call("button", "press", { entity_id: E.check_update });
        }),
      ])
    );
}

/* ---- Smart home ---- */

var HP_LINK_APPS = ["Apple Home", "Amazon Alexa", "Google Home", "Smart Things", "Sonos Voice Control"];

function hpSmartHomePage(b) {
  hmBox(b);
  var E = hpBridgeEnts(),
    f = (E.matter_fabrics && A(E.matter_fabrics).fabrics) || [];
  hpBarPlus(b, _T("app_link_an_app"), function () {
    showPopup("app-link", true);
  });
  b.appendChild(hmLabel(_T("hm_linked_to_hue")));
  if (!f.length) b.appendChild(hmCallout(_T("nothing_connected")));
  else
    b.appendChild(
      hmGroup(
        f.map(function (x) {
          return hmRow({
            icon: "home",
            title: x.label || x.vendor || _T("app_matter_controller"),
            sub: [x.vendor, x.status].filter(Boolean).join(" · "),
            tap: function () {
              confirmDlg(_T("disconnect_this_matter_app_from_the_bridge"), function () {
                call("hue_plus", "remove_matter_fabric", { fabric: x.id, confirm: true });
                popBack();
              });
            },
          });
        })
      )
    );
}

function hpLinkPage(b) {
  hmBox(b);
  b.appendChild(hmTitle("", _T("app_what_to_link")));
  var grid = mk("div", "pgrid links");
  HP_LINK_APPS.concat([_T("app_other_apps")]).forEach(function (name) {
    var t = mk("div", "ptile", "<span class='ic'></span><b></b>");
    t.querySelector(".ic").textContent = name.charAt(0);
    t.querySelector("b").textContent = name;
    hpActive(t, function () {
      showPopup("app-link2", true);
    });
    grid.appendChild(t);
  });
  b.appendChild(grid);
}

function hpLinkAnother(b) {
  hmBox(b);
  b.appendChild(hmTitle("", _T("app_link_another_app"), _T("hm_matter_pairing_code_note")));
}

/* ---- Entertainment areas ---- */

function hpAreasPage(b) {
  hmBox(b);
  hpBarPlus(b, _T("app_new_area"), function () {
    showPopup("app-newarea", true);
  });
  hmLoad(b, ["entertainment_areas"], function (box, r) {
    var list = r.entertainment_areas || [];
    if (!list.length) box.appendChild(hmCallout(_T("nothing_found")));
    else
      box.appendChild(
        hmGroup(
          list.map(function (x) {
            return hpNoChev(hmRow({ icon: "headphones", title: x.name, tap: "hue-area:" + x.id }));
          })
        )
      );
  });
}

var HP_AREA_TYPES = ["screen", "monitor", "music", "3dspace", "other"];

/* A new area: its name, what it is for, and the lights in it. The lights start in a row; Light placement on the area's page puts them where they are. */
function hpNewAreaPage(b) {
  hmBox(b);
  var picked = {},
    type = "other",
    name = mk("input", "sq pin");
  name.type = "text";
  name.maxLength = 32;
  name.placeholder = _T("app_name");
  b.appendChild(hmTitle("", _T("app_new_area")));
  var field = mk("div", "pfield");
  field.appendChild(name);
  b.appendChild(field);
  b.appendChild(hmLabel(_T("app_area_type")));
  b.appendChild(
    hmGroup(
      HP_AREA_TYPES.map(function (t) {
        return hmRow({
          title: _T("app_area_" + t),
          check: function () {
            return type === t;
          },
          tap: function () {
            type = t;
            refresh();
          },
        });
      })
    )
  );
  b.appendChild(hmLabel(_T("hm_lights_label")));
  var lights = hueplus.lights(H()).filter(hpHueId);
  b.appendChild(
    hmGroup(
      lights.map(function (e) {
        return hmRow({
          icon: "lamp",
          title: hpName(e),
          check: function () {
            return !!picked[e];
          },
          tap: function () {
            picked[e] = !picked[e];
            refresh();
          },
        });
      })
    )
  );
  b.appendChild(
    hmActions([
      hmButton(_T("app_create"), "primary", function () {
        var chosen = lights.filter(function (e) {
          return picked[e];
        });
        if (!name.value.trim()) {
          toast(_T("give_the_area_a_name"));
          return;
        }
        if (!chosen.length) {
          toast(_T("add_at_least_one_light"));
          return;
        }
        var step = chosen.length > 1 ? 1.6 / (chosen.length - 1) : 0;
        hpCall("hue_plus", "create_entertainment_area", {
          name: name.value.trim(),
          area_type: type,
          lights: chosen.map(function (e, i) {
            return { light: hpHueId(e), x: chosen.length > 1 ? -0.8 + i * step : 0, y: 0, z: 0 };
          }),
        }).then(
          function () {
            toast(_T("hm_saved_to_the_bridge"));
            HM_READY = false;
            popBack();
            hmEnsure();
          },
          function () {
            toast(_T("hm_the_bridge_did_not_accept_this"));
          }
        );
      }),
    ])
  );
}

/* What the area has for its lights: the draft when something was changed, else the bridge's. */
function hpAreaKey(id) {
  return hmdKey("area", id);
}

function hpAreaBase(x) {
  return (x.lights || []).map(function (l) {
    var o = { light: l.light_id, name: l.name || String(l.light_id), x: l.x || 0, y: l.y || 0, z: l.z || 0, balance: typeof l.balance === "number" ? l.balance : 1 };
    /* every position the bridge holds (the ends of a strip or tube) */
    if (Array.isArray(l.positions) && l.positions.length > 1) o.positions = l.positions;
    return o;
  });
}

function hpAreaLights(x) {
  return hmdValue(hpAreaKey(x.id), "lights", hpAreaBase(x));
}

function hpAreaName(x) {
  return hmdValue(hpAreaKey(x.id), "name", x.name);
}

function hpStageLights(x, lights) {
  hmdStage(hpAreaKey(x.id), "lights", lights, hpAreaBase(x));
}

/* The area's changes (its lights, their places, its name) go to the bridge with the rest of the area's draft. */
var hpSaveAreaRest = hmSaveArea;
hmSaveArea = function (id, ch) {
  var job = Promise.resolve();
  if (ch.lights || ch.name) {
    var data = { area: id };
    if (ch.name) data.name = ch.name;
    if (ch.lights)
      data.lights = ch.lights.map(function (l) {
        var item = { light: l.light, x: l.x, y: l.y, z: l.z, balance: l.balance };
        if (l.positions) item.positions = l.positions;
        return item;
      });
    job = hpCall("hue_plus", "update_entertainment_area", data);
  }
  var rest = Object.assign({}, ch);
  delete rest.lights;
  delete rest.name;
  return job.then(function () {
    return hpSaveAreaRest(id, rest);
  });
};

/* The row that says what the lights do when a sync stops: the choice in words and a dark square with its picture, as the app draws it. */
function hpEndRow(x, id) {
  var row = hmRow({
    title: _T("hm_when_sync_stops"),
    val: function () {
      var end = hmAreaEnd(x);
      return end.end_state === "scene" ? end.name || _T("end_row_scene") : _T("end_row_" + end.end_state);
    },
    /* the picture follows the choice, as the words do */
    endicon: function () {
      return { pause: "i_minus", off: "i_off", scene: "scene" }[hmAreaEnd(x).end_state] || "undo";
    },
    tap: "hue-end:" + id,
  });
  row.querySelector(".hm-edisc").classList.add("box");
  return row;
}

/* The icon of a light of the bridge by its type, when the panel has read the lights (the menu in Home Control has not). */
function hpHueLightIcon(hue) {
  var l = typeof HPLIGHTS !== "undefined" && HPLIGHTS ? HPLIGHTS.filter(function (x) {
    return x.id === hue;
  })[0] : null;
  return (l && hpArchetypeIcon(l.archetype)) || "i_bulb";
}

/* The edit page of an area, as the app draws it: its icon and name, its lights (each can be taken out, a blue plus adds one), then placement, brightness balance, what happens when the sync stops, performance and Delete. */
function hpAreaPage(b, id) {
  hmBox(b);
  hmGuard(hpAreaKey(id));
  hmLoad(b, ["entertainment_areas", "scenes"], function (box, r, again) {
    var x = hmEntArea(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var head = mk("div", "swhead named", "<span class='ic'></span><div class='nm'></div>"),
      pen = hpRound("edit", _T("app_rename"), function () {
        hpPrompt(_T("app_name"), hpAreaName(x), function (v) {
          hmdStage(hpAreaKey(id), "name", v, x.name);
          refresh();
        });
      });
    var icon = x.type === "screen" ? "tv" : "headphones";
    head.querySelector(".ic").innerHTML = svg(icon);
    head.appendChild(pen);
    box.appendChild(head);
    /* the lights are a lighter band of their own, as the app draws them, with a dark gap under it */
    var band = mk("div", "lband"),
      label = mk("div", "lbrow"),
      text = mk("div", "lbtitle"),
      add = hpRound("plus", _T("app_add_a_light"), function () {
        showPopup("app-areaadd:" + id, true);
      });
    add.classList.add("blue");
    text.textContent = _T("hm_lights_label");
    label.appendChild(text);
    label.appendChild(add);
    band.appendChild(label);
    var tiles = mk("div", "ltiles areal");
    band.appendChild(tiles);
    box.appendChild(band);
    function draw() {
      head.querySelector(".nm").textContent = hpAreaName(x);
      tiles.innerHTML = "";
      hpAreaLights(x).forEach(function (l) {
        var t = mk("div", "ptile sm", "<span class='ic'></span><b></b>"),
          minus = mk("button", "minus", svg("minus"));
        minus.type = "button";
        minus.setAttribute("aria-label", _T("app_remove"));
        var icon = hpHueLightIcon(l.light);
        t.querySelector(".ic").innerHTML = svg(icon);
        t.querySelector("b").textContent = hpLightLabel(l.name, l.light);
        minus.addEventListener("click", function () {
          var rest = hpAreaLights(x).filter(function (o) {
            return o.light !== l.light;
          });
          if (!rest.length) {
            toast(_T("add_at_least_one_light"));
            return;
          }
          hpStageLights(x, rest);
          draw();
        });
        t.appendChild(minus);
        tiles.appendChild(t);
      });
    }
    draw();
    reg(draw);
    box.appendChild(
      hmGroup([
        hpNoChev(
          hmRow({
            title: _T("hm_light_placement"),
            val: "",
            /* the panel places the lights in its own light frame; Home Control's area editor opens on the bridge's area */
            tap:
              typeof hpPlacePage === "function"
                ? "app-place:" + id
                : function () {
                    hpEditOnBridge(x, refresh);
                  },
          })
        ),
        hmRow({
          title: _T("app_balancer"),
          val: function () {
            return hpAreaLights(x).every(function (l) {
              return l.balance === 1;
            })
              ? _T("app_default")
              : _T("app_custom");
          },
          tap: "app-balance:" + id,
        }),
        hpEndRow(x, id),
        hmRow({
          title: _T("sa_title"),
          tap: "app-syncact:" + id,
        }),
        hmRow({
          title: _T("hm_performance"),
          val: function () {
            return hmAreaPerf(x).mode === "manual" ? _T("hm_manual") : _T("hm_auto");
          },
          tap: "hue-perf:" + id,
        }),
      ])
    );
    box.appendChild(
      hmActions([
        hmButton(_T("hm_delete"), "danger", function () {
          confirmDlg(_T("hm_delete_this_entertainment_area"), function () {
            hmdDiscard(hpAreaKey(id));
            call("hue_plus", "delete_entertainment_area", { area: id, confirm: true });
            HM_READY = false;
            closeSheet();
            hmEnsure();
          });
        }),
      ])
    );
  });
}

/* The lights that can still be added to an area. */
function hpAreaAddPage(b, id) {
  hmBox(b);
  hmGuard(hpAreaKey(id), true);
  hmLoad(b, ["entertainment_areas"], function (box) {
    var x = hmEntArea(id),
      have = hpAreaLights(x).map(function (l) {
        return l.light;
      }),
      free = hueplus.lights(H()).filter(function (e) {
        return hpHueId(e) && have.indexOf(hpHueId(e)) < 0;
      });
    if (!free.length) box.appendChild(hmCallout(_T("nothing_found")));
    box.appendChild(
      hmGroup(
        free.map(function (e) {
          return hmRow({
            icon: "lamp",
            title: hpEntityLabel(e),
            tap: function () {
              hpStageLights(x, hpAreaLights(x).concat([{ light: hpHueId(e), name: hpName(e), x: 0, y: 0, z: 0, balance: 1 }]));
              popBack();
            },
          });
        })
      )
    );
  });
}

/* Brightness balancer: how bright each light of the area is next to the others. */
function hpBalancePage(b, id) {
  hmBox(b);
  hmGuard(hpAreaKey(id), true);
  hmLoad(b, ["entertainment_areas"], function (box) {
    var x = hmEntArea(id);
    hpAreaLights(x).forEach(function (l) {
      box.appendChild(
        sliderRow({
          icon: "lamp",
          name: l.name,
          min: 0.2,
          max: 2,
          step: 0.1,
          get: function () {
            var cur = hpAreaLights(x).filter(function (o) {
              return o.light === l.light;
            })[0];
            return cur ? cur.balance : 1;
          },
          fmt: function (v) {
            return v.toFixed(1) + "×";
          },
          on: function () {
            return true;
          },
          commit: function (v) {
            hpStageLights(
              x,
              hpAreaLights(x).map(function (o) {
                return o.light === l.light ? Object.assign({}, o, { balance: Math.round(v * 10) / 10 }) : o;
              })
            );
            refresh();
          },
        })
      );
    });
  });
}

HP_PAGES["hue-devices"] = ["hm_devices", "lights", hpDevicesPage];
HP_PAGES["app-adddev"] = ["app_add_devices", "plus", hpAddDevicesWhere];
HP_PAGES["app-adddev2"] = ["app_add_devices", "plus", hpAddDevicesTo];
HP_PAGES["hue-lights"] = ["hm_lights_and_smart_plugs", "lamp", hpLightsListPage];
HP_PAGES["hue-updates"] = ["hm_software_update", "restart", hpUpdatesPage];
HP_PAGES["hue-matter"] = ["hm_smart_home", "scene", hpSmartHomePage];
HP_PAGES["app-link"] = ["hm_smart_home", "scene", hpLinkPage];
HP_PAGES["app-link2"] = ["hm_smart_home", "scene", hpLinkAnother];
HP_PAGES["hue-ent"] = ["entertainment_areas", "target", hpAreasPage];
HP_PAGES["hue-area"] = ["app_edit", "target", hpAreaPage];
HP_PAGES["app-areaadd"] = ["app_add_a_light", "plus", hpAreaAddPage];
HP_PAGES["app-balance"] = ["app_balancer", "tune", hpBalancePage];
HP_PAGES["app-newarea"] = ["app_new_area", "plus", hpNewAreaPage];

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

/* A switch and what its buttons do, laid out as the Hue app lays it out: Switch settings (the switch, its room, a tile for each button, what the selected button controls, its lights, what a press does, smart on/off),
 the Press page (the kind of press and what it acts on), the choice of kind, the scene to recall, and Smart on/off. What a press does is staged and written to the bridge when the switch is saved, with the same functions the
 Hue Plus menu uses (hmStagePress, hmSaveSwitch); only the pages are the app's. They replace the menu's pages of the same names in this panel. */

var HPSW = { sel: {} };

/* The tiles of the four buttons of a dimmer switch carry the app's names and pictures; any other switch has its buttons by number. */
function hpButtonLook(acc, btn) {
  var four = (acc.buttons || []).length === 4,
    look = four ? { 1: ["power", "app_btn_onoff"], 2: ["btnbright", "app_btn_brighten"], 3: ["btndim", "app_btn_dim"], 4: ["hue", "app_btn_hue"] }[btn.number] : null;
  return look ? { icon: look[0], name: _T(look[1]) } : { icon: "power", name: _T("hm_button_label") + " " + btn.number };
}

/* The name of the room or zone a device is in. */
function hpRoomOfDevice(r, id) {
  var found = null;
  (r.rooms || []).concat(r.zones || []).forEach(function (g) {
    if ((g.children || []).some(function (c) { return c.id === id; })) found = found || g;
  });
  return found;
}

/* A round tile with the picture of what a press recalls: the colours of a scene, or an icon on a dark disc. */
function hpDiscOf(colours) {
  var d = mk("span", "disc"),
    cols = (colours || []).map(hpColourCss);
  d.style.background = !cols.length ? "#f9d27a" : cols.length === 1 ? cols[0] : "conic-gradient(" + cols.concat(cols[0]).join(",") + ")";
  return d;
}

function hpKindIcon(kind) {
  return { time: "i_sunclock", cycle: "i_swap", scene: "i_palette", brighten: "btnbright", dim: "btndim", off: "i_off", homeoff: "i_off", nothing: "i_minus" }[kind] || "i_palette";
}

function hpKindTitle(kind) {
  return _T({ time: "hm_time_based_light", cycle: "hm_scene_cycle", scene: "hm_single_scene", brighten: "hm_brighten", dim: "hm_dim", off: "hm_lights_off", homeoff: "hm_entire_home_off", nothing: "hm_do_nothing" }[kind]);
}

/* The app has no arrow on a row that shows its value. */
function hpNoChev(row) {
  row.classList.add("nochev");
  return row;
}

/* A row whose end is a round picture, as the app's rows are. */
function hpDiscRow(o) {
  var row = hmRow({ title: o.title, sub: o.sub, val: o.val, tap: o.tap });
  var end = mk("span", "rend");
  if (o.disc) end.appendChild(o.disc);
  else if (o.icon) {
    end.classList.add("ico");
    end.innerHTML = svg(o.icon);
  }
  row.appendChild(end);
  row.classList.add("nochev");
  return row;
}

/* ---- Switch settings ---- */

function hpSwitchPage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", id));
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var x = (r.accessories || []).filter(function (y) {
      return y.id === id;
    })[0];
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var room = hpRoomOfDevice(r, id),
      buttons = x.buttons || [],
      selected = HPSW.sel[id] || (buttons[0] && buttons[0].number),
      head = mk("div", "swhead named", "<span class='ic'></span><div class='nm'></div>");
    head.querySelector(".ic").innerHTML = svg("switch");
    head.querySelector(".nm").textContent = x.name;
    if (hueplus.has(H(), "set_name"))
      head.appendChild(
        hpRound("edit", _T("app_edit_name_and_type"), function () {
          delete HPRENAME[id];
          showPopup("app-rename:" + id, true);
        })
      );
    box.appendChild(head);
    /* The room the switch is in: the row opens the room, where its devices are chosen (a switch moves by being added to another room). */
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("app_room"),
          val: room ? room.name : _T("hm_the_whole_home"),
          tap: room
            ? function () {
                hrwStart(room.type === "zone" ? "zone" : "room", room);
              }
            : null,
        }),
      ])
    );
    var tiles = mk("div", "btiles");
    buttons.forEach(function (btn) {
      var look = hpButtonLook(x, btn),
        t = mk("div", "btile" + (btn.number === selected ? " sel" : ""), "<span class='ic'></span><b></b>");
      t.querySelector(".ic").innerHTML = svg(look.icon);
      t.classList.toggle("wordmark", look.icon === "hue");
      t.querySelector("b").textContent = look.name;
      hpActive(t, function () {
        if (HPSW.sel[id] === btn.number) return;
        HPSW.sel[id] = btn.number;
        selected = btn.number;
        Array.prototype.forEach.call(tiles.children, function (other) {
          other.classList.toggle("sel", other === t);
        });
        draw();
        refresh();
      });
      tiles.appendChild(t);
    });
    box.appendChild(tiles);
    /* what the chosen button does, drawn again where it is: the page is not opened again */
    var part = mk("div");
    box.appendChild(part);
    function draw() {
    part.innerHTML = "";
    var btn = buttons.filter(function (y) {
      return y.number === selected;
    })[0];
    if (!btn) return;
    part.appendChild(
      hpDiscRow({
        title: _T("app_button_controls"),
        val: _T("lights"),
        icon: "i_huebulb",
        tap: "app-btnctl:" + x.id + "|" + btn.number,
      })
    );
    var t = hmBtnTargets(r, x, btn);
    /* "Selected lights" is a row with its pencil, and the room or zone as a tile under it. */
    var lights = mk("div", "lbrow"),
      selectable = hueplus.has(H(), "set_button_lights"),
      open = function () {
        showPopup("app-btnlights:" + x.id + "|" + btn.number, true);
      };
    var lt = mk("div", "lbtitle");
    lt.textContent = _T("app_selected_lights");
    lights.appendChild(lt);
    if (selectable) lights.appendChild(hpRound("edit", _T("app_selected_lights"), open));
    part.appendChild(lights);
    var sel = mk("div", "selroom", "<span class='ic'></span><div><b></b><i></i></div>");
    /* the tile shows the kind of room the button controls, as the app does (a bed for a bedroom) */
    var shown = (r.rooms || []).concat(r.zones || []).filter(function (g) {
        return g.id === t.ids[0];
      })[0] || room,
      icon = shown && (r.zones || []).indexOf(shown) >= 0 ? "target" : hrwIconOf(shown ? shown.archetype : "");
    sel.querySelector(".ic").innerHTML = svg(icon);
    sel.querySelector("b").textContent = t.name || (room ? room.name : _T("hm_the_whole_home"));
    sel.querySelector("i").textContent = _T("app_entire_room");
    part.appendChild(sel);
    part.appendChild(hmLabel(_T("hm_behavior")));
    part.appendChild(
      hmGroup(
        HM_PRESSES.map(function (p) {
          var spec = function () {
            return hmPressSpec(x, btn, p[0]);
          };
          var scenes = hmPressScenes(spec()).map(function (sid) {
            return (r.scenes || []).filter(function (s) {
              return s.id === sid;
            })[0];
          });
          return hpDiscRow({
            title: _T(p[1]),
            val: function () {
              var kind = hmPressKind(spec());
              return kind === "scene" ? _T("app_press_all_lights") : kind === "cycle" || kind === "time" ? hmPressSummary(r, spec()).replace(/^[^·]*· ?/, "") : hpKindTitle(kind);
            },
            disc: scenes[0] ? hpDiscOf(scenes[0].colours) : null,
            icon: scenes[0] ? null : hpKindIcon(hmPressKind(spec())),
            tap: p[0] === "long" && hmHoldRepeats(x, btn) ? null : "app-press:" + x.id + "|" + btn.number + "|" + p[0],
          });
        })
      )
    );
    }
    draw();
    box.appendChild(
      hmActions([
        hmButton(_T("hm_delete"), "danger", function () {
          hmRemoveDevice(x.id, null);
        }),
      ])
    );
  });
}

/* ---- the Press page: the kind, and what it acts on ---- */

function hpPressPage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var spec = function () {
        return hmPressSpec(f.acc, f.btn, k.press);
      },
      kind = function () {
        return hmPressKind(spec());
      },
      room = hpRoomOfDevice(r, f.acc.id);
    /* A press that is a cycle is the cycle's list itself, as in the app. */
    if (kind() === "cycle") {
      hpCycleDraw(box, r, id, k, f, 1);
      return;
    }
    box.appendChild(
      hmGroup([
        hpDiscRow({
          title: _T(HM_PRESSES.filter(function (p) { return p[0] === k.press; })[0][1]),
          val: function () {
            return hpKindTitle(kind());
          },
          icon: hpKindIcon(kind()),
          tap: "hue-press:" + id,
        }),
      ])
    );
    var k0 = kind();
    if (k0 === "scene" || k0 === "cycle" || k0 === "time") {
      box.appendChild(hmLabel(_T("hm_behavior")));
      var names = hmPressScenes(spec()).map(function (sid) {
          return (r.scenes || []).filter(function (s) {
            return s.id === sid;
          })[0];
        }),
        target = k0 === "scene" ? "hue-pick-scene:" : k0 === "cycle" ? "hue-cycle:" : "hue-time:";
      box.appendChild(
        hmGroup([
          hpDiscRow({
            title: room ? room.name : _T("hm_the_whole_home"),
            val: k0 === "scene" ? _T("app_press_all_lights") : hmPressSummary(r, spec()).replace(/^[^·]*· ?/, ""),
            disc: names[0] ? hpDiscOf(names[0].colours) : null,
            icon: names[0] ? null : "palette",
            tap: target + id,
          }),
        ])
      );
      box.appendChild(hmLabel(_T("hm_advanced")));
      box.appendChild(
        hmGroup([
          hpNoChev(
            hmRow({
              title: _T("hm_smart_on_off"),
              val: function () {
                return hmPressWithOff(spec()) ? _T("app_enabled") : _T("app_disabled");
              },
              tap: "app-smart:" + id,
            })
          ),
        ])
      );
    }
  });
}

/* ---- the kind of press ---- */

function hpPressKindPage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var kind = hmPressKind(f.spec),
      look = hpButtonLook(f.acc, f.btn),
      intro = mk("div", "pintro");
    intro.appendChild(document.createTextNode(_T("app_set_what_happens")));
    intro.appendChild(mk("b")).textContent = (k.press === "long" ? _T("hm_long_press") : _T("hm_press")).toLowerCase();
    intro.appendChild(document.createTextNode(" " + _T("app_the_button") + " "));
    intro.appendChild(mk("b")).textContent = look.name.toLowerCase();
    box.appendChild(intro);
    HM_CHOICES.forEach(function (group) {
      box.appendChild(hmLabel(_T(group[0])));
      box.appendChild(
        hmGroup(
          group[1].map(function (c) {
            var row = hmRow({
              title: _T(c[2]),
              sub: _T(c[2] + "_sub"),
              icon: hpKindIcon(c[0]),
              check: function () {
                return kind === c[0];
              },
              tap: function () {
                if (c[0] === "scene") showPopup("hue-pick-scene:" + id, true);
                else if (c[0] === "cycle") showPopup("hue-cycle:" + id, true);
                else if (c[0] === "time") showPopup("hue-time:" + id, true);
                else {
                  hmStagePress(k, f, { action: c[1] });
                  popBack();
                }
              },
            });
            row.classList.add("discic");
            return row;
          })
        )
      );
    });
  });
}

/* ---- the scene a press recalls: the room's scenes as round tiles, and what else a press can do ---- */

function hpPressScenePage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var targets = hmBtnTargets(r, f.acc, f.btn),
      scenes = hmBtnScenes(r, targets),
      current = hmPressScenes(f.spec)[0],
      preview = HPSW.preview === true,
      done = function () {
        popBack();
        popBack();
      };
    /* The room's name is the title of the page, as in the app. */
    var ttl = b.parentNode && b.parentNode.querySelector(".pbar .ttl");
    if (ttl) ttl.textContent = targets.name || _T("hm_the_whole_home");
    /* My scenes: the label with the blue plus that makes a new scene, then the scenes in two rows; the one chosen has its pencil beside it. */
    var bar = mk("div", "lbrow");
    bar.appendChild(hmLabel(_T("app_my_scenes")));
    if (hueplus.has(H(), "create_scene")) {
      var plus = hpRound("plus", _T("hn_add_a_scene"), function () {
        hueStartMaker("home");
      });
      plus.classList.add("blue");
      bar.appendChild(plus);
    }
    box.appendChild(bar);
    var grid = mk("div", "pgrid scrows"),
      rowsOf = [mk("div", "scr"), mk("div", "scr")];
    grid.appendChild(rowsOf[0]);
    grid.appendChild(rowsOf[1]);
    function entityOf(sceneId) {
      return Object.keys(H().entities).filter(function (e) {
        return H().entities[e].unique_id === sceneId;
      })[0];
    }
    scenes.forEach(function (sc, at) {
      var t = mk("div", "sitem" + (current === sc.id ? " on" : ""), "<span class='dc'></span><b></b>"),
        lane = rowsOf[at % 2];
      t.querySelector(".dc").appendChild(hpDiscOf(sc.colours));
      t.querySelector("b").textContent = sc.name;
      hpActive(t, function () {
        hmStagePress(k, f, { action: "scene", scene: sc.id, with_off: hmPressWithOff(f.spec) });
        var ent = entityOf(sc.id);
        if (preview && ent) call("scene", "turn_on", { entity_id: ent });
        done();
      });
      lane.appendChild(t);
      if (current === sc.id && entityOf(sc.id)) {
        var pen = hpRound("edit", _T("hn_rename"), function () {
          showPopup("app-scene:" + entityOf(sc.id) + "~", true);
        });
        pen.classList.add("scpen");
        lane.appendChild(pen);
      }
    });
    box.appendChild(grid);
    box.appendChild(hmLabel(_T("app_suggestions")));
    var sug = mk("div", "pgrid");
    var bright = scenes.filter(function (sc) {
      return /^bright$/i.test(sc.name);
    })[0];
    [
      bright ? ["bright", { action: "scene", scene: bright.id, with_off: hmPressWithOff(f.spec) }, "app_bright", "bright"] : null,
      ["off", { action: "all_off" }, "app_off", "target"],
      ["nothing", { action: "do_nothing" }, "hm_do_nothing", "minus"],
    ]
      .filter(Boolean)
      .forEach(function (c) {
        var t = mk("div", "sitem", "<span class='dc'></span><b></b>");
        t.querySelector(".dc").innerHTML = "<span class='disc dark'>" + svg(c[3]) + "</span>";
        t.querySelector("b").textContent = _T(c[2]);
        hpActive(t, function () {
          hmStagePress(k, f, c[1]);
          done();
        });
        sug.appendChild(t);
      });
    box.appendChild(sug);
    /* Show preview: with it on, a scene that is chosen plays in the room at once. */
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("app_show_preview"),
          sub: _T("app_show_preview_sub"),
          toggle: {
            get: function () {
              return HPSW.preview === true;
            },
            set: function () {
              HPSW.preview = !HPSW.preview;
              preview = HPSW.preview;
              refresh();
            },
          },
        }),
      ])
    );
  });
}

/* ---- Smart on/off ---- */

function hpSmartPage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var spec = function () {
      return hmPressSpec(f.acc, f.btn, k.press);
    };
    /* The text of the page, with the two parts the app writes in bold. */
    function paragraph(parts) {
      var p = mk("div", "pintro smart");
      parts.forEach(function (part, i) {
        var node = i % 2 ? mk("b") : document.createTextNode("");
        node.textContent = part;
        p.appendChild(node);
      });
      return p;
    }
    box.appendChild(paragraph([_T("app_smart_1"), _T("app_smart_on_and_off"), _T("app_smart_2"), _T("app_smart_only_on"), "."]));
    box.appendChild(paragraph([_T("app_smart_3")]));
    function choose(on) {
      var s = spec(),
        kind = hmPressKind(s),
        ids = hmPressScenes(s),
        seconds = ((s.scene_cycle_extended || s.time_based_extended || {}).repeat_timeout || {}).seconds || 3;
      if (kind !== "scene" && kind !== "cycle" && kind !== "time") return;
      hmStagePress(
        k,
        f,
        kind === "scene"
          ? { action: "scene", scene: ids[0], with_off: on }
          : kind === "cycle"
            ? { action: "scene_cycle", scenes: ids, with_off: on, repeat_timeout: seconds }
            : { action: "time_based", slots: hmTimeSlots(s), with_off: on, repeat_timeout: seconds }
      );
      refresh();
    }
    box.appendChild(
      hmGroup(
        [
          [false, "app_disabled"],
          [true, "app_enabled"],
        ].map(function (c) {
          return hmRow({
            title: _T(c[1]),
            check: function () {
              return hmPressWithOff(spec()) === c[0];
            },
            tap: function () {
              choose(c[0]);
            },
          });
        })
      )
    );
  });
}

HP_PAGES["hue-switch"] = ["app_switch_settings", "switch", hpSwitchPage];
HP_PAGES["hue-press"] = ["hm_press", "switch", hpPressKindPage];
HP_PAGES["hue-pick-scene"] = ["app_my_scenes", "palette", hpPressScenePage];
HP_PAGES["app-press"] = ["hm_press", "switch", hpPressPage];
HP_PAGES["app-smart"] = ["hm_smart_on_off", "switch", hpSmartPage];

/* What a button controls: the question with the button's name, and the kinds the app offers. A button of this bridge's switches controls lights; the Hue app's "Automations" (start or stop an automation) is not offered here yet. */
function hpButtonControlsPage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories"], function (box, r) {
    var k = hmBtnKey(id),
      acc = (r.accessories || []).filter(function (x) {
        return x.id === k.acc;
      })[0],
      btn = acc && (acc.buttons || []).filter(function (y) {
        return y.number === k.n;
      })[0];
    if (!btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var ask = mk("div", "pintro bigask"),
      name = mk("b");
    name.textContent = hpButtonLook(acc, btn).name.toLowerCase();
    ask.appendChild(document.createTextNode(_T("app_control_with_pre")));
    ask.appendChild(name);
    ask.appendChild(document.createTextNode(_T("app_control_with_post")));
    box.appendChild(ask);
    box.appendChild(hmLabel(_T("app_button_controls")));
    var row = hmRow({ icon: "i_huebulb", title: _T("lights"), sub: _T("app_lights_sub"), check: function () { return true; } });
    row.classList.add("discic");
    box.appendChild(hmGroup([row]));
  });
}

HP_PAGES["app-btnctl"] = ["app_button_controls", "lights", hpButtonControlsPage];

/* The bridge's devices that are not lights: contact and motion sensors, and whatever Hue adds next. Everything shown comes from the services each device reports (get_resources "controls"),
 so a new kind of device appears without new code: its types are listed by name, with a reading where hpdvValue knows how to say it. */

var HPDV_ICON = { contact: "contact", motion: "motion", camera_motion: "motion", convenience_area_motion: "motion", security_area_motion: "motion", temperature: "thermo", light_level: "bright", button: "switch", relative_rotary: "switch", tamper: "alert" };

/* The devices that are not lights and have no buttons or dial: sensors and what Hue adds next. */
function hpdvSensors(r) {
  var switches = {};
  (r.accessories || []).forEach(function (x) {
    switches[x.id] = true;
  });
  return (r.controls || []).filter(function (x) {
    return !switches[x.id];
  });
}

/* Settings, Devices, Sensors: listed as the switches are. */
function hpSensorsPage(b) {
  hmBox(b);
  hmLoad(b, ["controls", "accessories", "rooms", "zones"], function (box, r) {
    var list = hpdvSensors(r);
    if (!list.length) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    box.appendChild(
      hmGroup(
        list.map(function (x) {
          var room = hpRoomOfDevice(r, x.id);
          return hmRow({
            icon: "motion",
            title: x.name,
            sub: [room ? room.name : "", hpdvLine(x)].filter(Boolean).join(" · "),
            tap: "hue-device:" + x.id,
          });
        })
      )
    );
  });
}

function hpdvFind(r, id) {
  return (r.controls || []).filter(function (d) {
    return d.id === id;
  })[0];
}

/* What the device is mostly for: contact or motion when it has one, else its first service. */
function hpdvMain(d) {
  var order = ["contact", "motion", "camera_motion", "button"];
  for (var i = 0; i < order.length; i++) {
    var s = (d.services || []).filter(function (x) {
      return x.type === order[i];
    })[0];
    if (s) return s;
  }
  return (d.services || [])[0] || null;
}

/* The picture of a device: a switch for what has buttons, else by what it is mostly for. */
function hpdvIcon(d) {
  return d.buttons ? "switch" : HPDV_ICON[(hpdvMain(d) || {}).type] || "info";
}

function hpdvTypeName(type) {
  var key = "dv_t_" + type,
    text = _T(key);
  return text === key ? String(type).replace(/_/g, " ") : text;
}

function hpdvValue(s) {
  var v = s && s.value;
  if (v === null || v === undefined) return "";
  if (s.type === "contact") return _T(v === "contact" ? "dv_closed" : "dv_open");
  if (/motion$/.test(s.type)) return _T(v ? "dv_motion" : "dv_no_motion");
  if (s.type === "tamper") return _T(v === "tampered" ? "dv_tampered" : "dv_not_tampered");
  if (s.type === "temperature") return Math.round(v * 10) / 10 + " °C";
  /* the bridge's light level is 10000 * log10(lux) + 1 */
  if (s.type === "light_level") return Math.round(Math.pow(10, (v - 1) / 10000)) + " lx";
  return String(v).replace(/_/g, " ");
}

function hpdvTime(iso) {
  var t = Date.parse(iso || "");
  return t ? new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "";
}

/* "Nov 30, 11:24 - Closed", as under a tile in the Hue app. */
function hpdvLine(d) {
  var s = hpdvMain(d);
  if (d.reachable === false) return _T("dv_unreachable");
  return s ? [hpdvTime(s.changed), hpdvValue(s)].filter(Boolean).join(" - ") : "";
}

/* Switches a sense of a device on or off, shown at once and read again from the bridge if it refuses. */
function hpdvSwitch(s, d, again) {
  s.enabled = !s.enabled;
  hpDo(again, "set_sensor_enabled", { device: d.id, service: s.type, enabled: s.enabled });
  refresh();
}

/* A device's tile among a room's controls: its picture, a switch where it can be switched off, its name and what it last said. */
function hpdvTile(d) {
  var main = hpdvMain(d),
    c = mk("div", "ctile", "<div class='ctop'><span class='ic'></span></div><div><b></b><i></i></div>");
  var look = hpdvIcon(d);
  c.querySelector(".ic").innerHTML = svg(look);
  c.querySelector("b").textContent = d.name;
  c.querySelector("i").textContent = hpdvLine(d);
  c.dataset.acc = d.id;
  c.dataset.name = d.name;
  if (main && typeof main.enabled === "boolean" && isAdmin() && hueplus.has(H(), "set_sensor_enabled"))
    c.querySelector(".ctop").appendChild(
      hpToggle(
        d.name,
        function () {
          return main.enabled;
        },
        function () {
          hpdvSwitch(main, d);
        }
      )
    );
  hpActive(c, function () {
    showPopup("hue-device:" + d.id, true);
  });
  return c;
}

/* The bridge automations that are about a device. */
function hpdvAutomations(r, id) {
  return (r.automations || []).filter(function (a) {
    var c = a.configuration || {};
    return (c.device && c.device.rid === id) || (c.source && c.source.rid === id);
  });
}

function hpDevicePage(b, id) {
  hmBox(b);
  hmLoad(b, ["controls", "rooms", "zones", "automations", "scenes"], function (box, r, again) {
    var d = hpdvFind(r, id);
    if (!d) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var look = hpdvIcon(d),
      room = hpRoomOfDevice(r, id),
      head = mk("div", "swhead named", "<span class='ic'></span><div class='nm'></div>");
    head.querySelector(".ic").innerHTML = svg(look);
    head.querySelector(".nm").textContent = d.name;
    if (hueplus.has(H(), "set_name"))
      head.appendChild(
        hpRound("edit", _T("app_edit_name_and_type"), function () {
          delete HPRENAME[id];
          showPopup("app-rename:" + id, true);
        })
      );
    box.appendChild(head);
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("app_room"),
          val: room ? room.name : _T("hm_the_whole_home"),
          tap: room
            ? function () {
                hrwStart(room.type === "zone" ? "zone" : "room", room);
              }
            : null,
        }),
      ])
    );
    if (d.reachable === false) box.appendChild(hmCallout(_T("dv_unreachable")));
    var contact = (d.services || []).some(function (s) {
      return s.type === "contact";
    });
    if (contact) hpctSection(box, r, d);
    box.appendChild(hmLabel(_T("dv_readings")));
    box.appendChild(
      hmGroup(
        (d.services || [])
          .map(function (s) {
            var row = hmRow({ title: hpdvTypeName(s.type), sub: hpdvTime(s.changed), val: hpdvValue(s) || "-" });
            return row;
          })
          .concat(d.battery === null || d.battery === undefined ? [] : [hmRow({ title: _T("dv_battery"), val: d.battery + "%" })])
      )
    );
    var switchable = (d.services || []).filter(function (s) {
      return typeof s.enabled === "boolean";
    });
    if (switchable.length && hueplus.has(H(), "set_sensor_enabled"))
      box.appendChild(
        hmGroup(
          switchable.map(function (s) {
            return hmRow({
              title: hpdvTypeName(s.type) + ": " + _T("hm_enabled").toLowerCase(),
              toggle: {
                get: function () {
                  return s.enabled;
                },
                set: function () {
                  hpdvSwitch(s, d, again);
                },
              },
            });
          })
        )
      );
    /* a contact sensor's own automation is set above; it can be deleted here, and any other is listed */
    var autos = hpdvAutomations(r, id).filter(function (a) {
      return !(contact && a.script === HPCT_SCRIPT);
    });
    if (autos.length) {
      box.appendChild(hmLabel(_T("automations")));
      box.appendChild(
        hmGroup(
          autos.map(function (a) {
            return hmRow({
              title: a.name,
              sub: a.script || "",
              val: a.enabled ? _T("dv_on") : _T("dv_off"),
              tap: "hue-routine:" + a.id,
            });
          })
        )
      );
    }
    var own = contact
      ? hpdvAutomations(r, id).filter(function (a) {
          return a.script === HPCT_SCRIPT;
        })[0]
      : null;
    if (own && isAdmin() && hueplus.has(H(), "delete_automation"))
      box.appendChild(
        hmActions([
          hmButton(_T("hm_delete"), "danger", function () {
            confirmDlg(_T("delete_this_routine_from_the_bridge"), function () {
              delete HPCT[id];
              hpCall("hue_plus", "delete_automation", { automation: own.id, confirm: true }).then(function () {
                return hmReread("automations", own.id).then(popBack);
              }, function () {});
            });
          }),
        ])
      );
  });
}

HP_PAGES["hue-device"] = ["dv_device", "info", hpDevicePage];
HP_PAGES["hue-sensors"] = ["hc_sensors", "motion", hpSensorsPage];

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

/* A scene cycle, as the app lays it out: the kind of press on top, then BEHAVIOR with the presses in order (each with the picture of its scene, and a blue plus that adds one), a line saying the rows
 can be dragged, and ADVANCED. DONE keeps the cycle (it is staged and written when the switch is saved). The draft is the menu's (HM_CYCLE); only the page is the app's. */

function hpCyclePage(b, id) {
  hmBox(b);
  hmGuard(hmdKey("acc", hmBtnKey(id).acc), true);
  hmLoad(b, ["accessories", "scenes", "rooms", "zones"], function (box, r) {
    var k = hmBtnKey(id),
      f = hmBtnFind(r, k);
    if (!f.acc || !f.btn) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    hpCycleDraw(box, r, id, k, f, 2);
  });
}

/* The cycle's presses, drawn on the page of a press that already is a cycle (the Press page) and on the page the kind of press leads to; DONE goes back `pops` pages. */
function hpCycleDraw(box, r, id, k, f, pops) {
  {
    var scenes = hmBtnScenes(r, hmBtnTargets(r, f.acc, f.btn));
    if (!HM_CYCLE || HM_CYCLE.id !== id) {
      var cfg = (f.spec && f.spec.scene_cycle_extended) || {};
      HM_CYCLE = {
        id: id,
        scenes: hmPressScenes(f.spec).slice(),
        with_off: hmPressWithOff(f.spec),
        timeout: (cfg.repeat_timeout && cfg.repeat_timeout.seconds) || 3,
        names: r,
        pool: scenes,
      };
    }
    HM_CYCLE.names = r;
    HM_CYCLE.pool = scenes;
    HM_CYCLE.with_off = hmPressWithOff(f.spec);
    var d = HM_CYCLE,
      ords = ["hm_first", "hm_second", "hm_third", "hm_fourth", "hm_fifth", "hm_sixth", "hm_seventh", "hm_eighth", "hm_ninth", "hm_tenth"];
    HC.onDone = function () {
      if (d.scenes.length < 2) {
        toast(_T("hm_a_cycle_needs_two_scenes"));
        return;
      }
      hmStagePress(k, f, { action: "scene_cycle", scenes: d.scenes.slice(), with_off: d.with_off, repeat_timeout: d.timeout });
      HM_CYCLE = null;
      for (var n = 0; n < pops; n++) popBack();
    };
    box.appendChild(
      hmGroup([
        hpDiscRow({
          title: _T(HM_PRESSES.filter(function (p) { return p[0] === k.press; })[0][1]),
          val: _T("hm_scene_cycle"),
          icon: "swap",
          tap: "hue-press:" + id,
        }),
      ])
    );
    var label = mk("div", "lbrow"),
      text = hmLabel(_T("hm_behavior"));
    label.appendChild(text);
    if (d.scenes.length < 10) {
      var plus = hpRound("plus", _T("hm_add_a_scene"), function () {
        showPopup("hue-cslot:" + id + "|" + d.scenes.length, true);
      });
      plus.classList.add("blue");
      label.appendChild(plus);
    }
    box.appendChild(label);
    var list = mk("div", "hm-group cyc");
    d.scenes.forEach(function (sid, i) {
      var scene = (r.scenes || []).filter(function (s) {
        return s.id === sid;
      })[0];
      var row = hpDiscRow({
        title: _T(ords[i]) + " " + _T("hm_press_word"),
        val: scene ? scene.name : _T("hm_unknown_scene"),
        disc: hpDiscOf(scene && scene.colours),
        tap: "hue-cslot:" + id + "|" + i,
      });
      row.dataset.sid = sid;
      row.dataset.slot = String(i);
      list.appendChild(row);
    });
    box.appendChild(list);
    /* Hold a press and drag it to another place: the order of the presses is the order of the scenes. */
    hpSortable(
      list,
      ".hm-row",
      function (el) {
        return el.dataset.sid + "|" + el.dataset.slot;
      },
      function (ids) {
        d.scenes = ids.map(function (x) {
          return x.split("|")[0];
        });
        showPopup("hue-cycle:" + id, false);
      }
    );
    var hint = mk("div", "pintro small");
    hint.textContent = _T("app_drag_to_order");
    box.appendChild(hint);
    box.appendChild(hmLabel(_T("hm_advanced")));
    /* Smart on/off is its own page, as in the app. The cycle as it stands is staged first, so that page changes this cycle. */
    box.appendChild(
      hmGroup([
        hpNoChev(
          hmRow({
            title: _T("hm_smart_on_off"),
            val: function () {
              return d.with_off ? _T("app_enabled") : _T("app_disabled");
            },
            tap: function () {
              if (d.scenes.length < 2) {
                toast(_T("hm_a_cycle_needs_two_scenes"));
                return;
              }
              hmStagePress(k, f, { action: "scene_cycle", scenes: d.scenes.slice(), with_off: d.with_off, repeat_timeout: d.timeout });
              showPopup("app-smart:" + id, true);
            },
          })
        ),
      ])
    );
  }
}

HP_PAGES["hue-cycle"] = ["hm_scene_cycle", "swap", hpCyclePage];

/* A light's settings, as the app has them: the light and its name, the room it is in (the bridge's), General (function, power on, orientation), and Support, with the light's device info one tap away. What
 this adds to the app's page, Hue Plus's own timed effects, stays at the end. It is the menu's page (hmLight) with those parts changed, so what is edited and saved is the same. */

function hpLightSettings(b, id) {
  hmLight(b, id);
  var kids = [].slice.call(b.children);
  /* The room of the light comes from the bridge, as the app shows it. */
  var title = b.querySelector(".hm-title"),
    room = hpRoomOfLight(id);
  if (title && room && !b.querySelector(".hm-group .hm-i svg + *") && !kids.some(function (k) { return /^Room\b/.test(k.textContent || ""); })) {
    var g = hmGroup([hmRow({ title: _T("hm_room"), val: room.name })]);
    b.insertBefore(g, title.nextSibling);
  }
}

HP_PAGES["hue-light"] = ["app_light_settings", "lamp", hpLightSettings];

/* The Bridges list of the app: the bridge, and a tap opens its settings. (The menu's Bridges row goes straight to the settings.) */
function hpBridgesPage(b) {
  hmBox(b);
  hmEnsure();
  b.appendChild(
    hmGroup([
      hpNoChev(
        hmRow({
          icon: "s_bridge",
          title: function () {
            return (HM.bridge && HM.bridge.name) || _T("hue_bridge");
          },
          tap: "hue-bridge",
        })
      ),
    ])
  );
}

HP_PAGES["app-bridges"] = ["hm_bridges", "plug", hpBridgesPage];
HP_PAGES["hue-bridge"] = ["app_bridge_settings", "plug", hmBridge];

/* The Automations tab, as the Hue app draws it: a blue top, the title with a round plus, and the bridge's automations in a group for each kind (its icon, its name, how many, and a button that folds it), each automation a card with
 its time and name, the days it repeats, and a switch. A card opens the automation's own page (the Hue Plus menu's); the plus is the new-automation wizard. */

var HP_AUTO_KINDS = [
  ["wake_up", "app_k_wake_up", "i_sunrise"],
  ["go_to_sleep", "hw_go_to_sleep", "i_moon"],
  ["coming_home", "hw_coming_home", "home"],
  ["leaving_home", "hw_leaving_home", "leave"],
  ["mimic_presence", "hw_mimic_presence", "home"],
  ["timer", "hw_timer", "i_clock"],
  ["schedule", "hw_lighting_schedule", "i_clock"],
];

var HP_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
var HP_FOLDED = {};

/* The first value under `key` anywhere in what the bridge keeps for an automation. */
function hpDeep(node, key) {
  if (!node || typeof node !== "object") return undefined;
  if (node[key] !== undefined) return node[key];
  var names = Object.keys(node);
  for (var i = 0; i < names.length; i++) {
    var found = hpDeep(node[names[i]], key);
    if (found !== undefined) return found;
  }
  return undefined;
}

function hpPad(n) {
  return (n < 10 ? "0" : "") + n;
}

/* "06:00" from the automation's time point, when it has one. */
function hpAutoTime(x) {
  var t = hpDeep(x.configuration, "time_point");
  t = t && t.time;
  return t && typeof t.hour === "number" ? hpPad(t.hour) + ":" + hpPad(t.minute || 0) : "";
}

/* "Every Wednesday", "Every day", "Weekdays" from the days it repeats. */
function hpAutoDays(x) {
  var d = hpDeep(x.configuration, "recurrence_days");
  if (!Array.isArray(d) || !d.length) return "";
  var set = HP_DAYS.filter(function (n) {
    return d.indexOf(n) >= 0;
  });
  if (set.length === 7) return _T("app_every_day");
  if (set.length === 5 && set.indexOf("saturday") < 0 && set.indexOf("sunday") < 0) return _T("app_weekdays");
  return _T("app_every") + set
    .map(function (n) {
      return _T("hw_day_long_" + n);
    })
    .join(", ");
}

/* A switch's or sensor's automation is set on its device's page; any other on its own. */
function hpAutoPage(x) {
  var c = x.configuration || {},
    device = c.device && c.device.rid;
  if (device && c.buttons) return "hue-switch:" + device;
  if (device) return "hue-device:" + device;
  return "hue-routine:" + x.id;
}

function hpAutoCard(x, again) {
  var card = mk("div", "acard", "<div class='tx'><b></b><i></i></div>"),
    time = hpAutoTime(x);
  card.querySelector("b").textContent = (time ? time + " • " : "") + x.name;
  card.querySelector("i").textContent = hpAutoDays(x) || x.script || "";
  var tg = hpToggle(
    x.name,
    function () {
      return !!x.enabled;
    },
    function () {
      x.enabled = !x.enabled;
      hpDo(again, "update_automation", { automation: x.id, enabled: x.enabled });
      refresh();
    }
  );
  card.appendChild(tg);
  hpActive(card, function () {
    showPopup(hpAutoPage(x), true);
  });
  return card;
}

function hpAutomationsTab(box) {
  var head = mk("div", "hd", "<h1></h1><div class='acts'></div>");
  head.querySelector("h1").textContent = _T("automations");
  if (isAdmin()) head.querySelector(".acts").appendChild(hpRound("plus", _T("hw_new_automation"), function () {
    showPopup("hue-newauto", true);
  }));
  head.querySelector(".acts .rbt") && head.querySelector(".acts .rbt").classList.add("blue");
  box.appendChild(head);
  hmLoad(box, ["automations"], function (inner, r, again) {
    var list = (r.automations || []).filter(hwKindOf);
    if (!list.length) {
      inner.appendChild(mk("div", "empty")).textContent = _T("nothing_found");
      return;
    }
    /* Only the app's own kinds of automation are listed (above). What else the bridge keeps as a behaviour (a contact sensor's or a switch's settings, the light state after streaming) belongs to the device or the entertainment area it configures, and is on their pages. */
    var kinds = HP_AUTO_KINDS;
    kinds.forEach(function (k) {
      var mine = list.filter(function (x) {
        return hwKindOf(x) === k[0];
      });
      if (!mine.length) return;
      var g = mk("div", "agroup"),
        top = mk("div", "ahead", "<span class='ic'></span><b></b><i></i>"),
        fold = hpRound("chev", _T("app_fold"), function () {
          HP_FOLDED[k[0]] = !HP_FOLDED[k[0]];
          g.classList.toggle("folded", !!HP_FOLDED[k[0]]);
        });
      top.querySelector(".ic").innerHTML = svg(k[2]);
      top.querySelector("b").textContent = _T(k[1]);
      top.querySelector("i").textContent = String(mine.length);
      fold.classList.add("fold");
      top.appendChild(fold);
      g.classList.toggle("folded", !!HP_FOLDED[k[0]]);
      g.appendChild(top);
      var cards = mk("div", "acards");
      mine.forEach(function (x) {
        cards.appendChild(hpAutoCard(x, again));
      });
      g.appendChild(cards);
      inner.appendChild(g);
    });
  });
}

/* Home Control's Hue Plus menu, in the dashboard's Settings: the panel's Automations and Settings tabs (Home and the syncs are the dashboard's own: its lights, lights master, rows and popups), each drawn by the
 panel's own page builder in Home Control's theme. */

var HP_ROOT_TAB = "settings";

function hpRootTabs() {
  return [
    { id: "automations", title: _T("automations"), build: hpAutomationsTab },
    { id: "settings", title: _T("app_settings"), build: hpSettingsTab },
  ];
}

function hpRootPage(b) {
  hmBox(b);
  var bar = mk("div", "htabs"),
    body = mk("div", "htab"),
    buttons = {};
  function show(id) {
    HP_ROOT_TAB = id;
    body.innerHTML = "";
    hpRootTabs()
      .filter(function (t) {
        return t.id === id;
      })[0]
      .build(body);
    Object.keys(buttons).forEach(function (k) {
      buttons[k].classList.toggle("on", k === id);
      buttons[k].setAttribute("aria-pressed", k === id ? "true" : "false");
    });
    refresh();
  }
  hpRootTabs().forEach(function (t) {
    var button = mk("button", "htabb");
    button.type = "button";
    button.textContent = t.title;
    button.addEventListener("click", function () {
      show(t.id);
    });
    buttons[t.id] = button;
    bar.appendChild(button);
  });
  b.appendChild(bar);
  b.appendChild(body);
  show(HP_ROOT_TAB);
}

HP_PAGES["stg-hue"] = ["hue_plus", HP_ICON, hpRootPage];

/* The lights picker of the Hue app: "Choose your lights" and "Edit lights". My entire home is a row of its own, and the rooms and zones are rows with a round check on the left and a chevron on the right; the row opens to show
   its lights as tiles, each with a round check, so a room is chosen whole or by single lights. Used wherever the app asks for lights (a button's lights, an automation's lights).
   What is chosen is `state`: { home: boolean, picked: { <room or zone id>: [light ids] } }, and hpkTargets(state, groups) turns it into the `targets` the services take. */

/* The rooms and zones of what the menu read, each with its lights as { id, name, archetype }. A group the bridge answered without its lights (an older Hue Plus) has none and can only be chosen whole. */
function hpkGroups(r) {
  var out = [];
  [
    ["room", r.rooms],
    ["zone", r.zones],
  ].forEach(function (t) {
    (t[1] || []).forEach(function (g) {
      out.push({
        id: g.id,
        name: g.name,
        type: t[0],
        archetype: g.archetype,
        lights: g.light_items || (g.lights || []).map(function (id) {
          return { id: id, name: id, archetype: null };
        }),
        whole: !g.light_items && (g.lights || []).length > 0,
      });
    });
  });
  return out;
}

/* What the services take: the whole home, or one entry for each room or zone with a light chosen: the group alone when every light of it is chosen, else its chosen lights. */
function hpkTargets(state, groups) {
  if (state.home) return [{ group_type: "home" }];
  var out = [];
  groups.forEach(function (g) {
    var ids = state.picked[g.id] || [];
    if (!ids.length) return;
    var every = g.lights.every(function (l) {
      return ids.indexOf(l.id) >= 0;
    });
    out.push(every ? { group: g.name, group_type: g.type } : { group: g.name, group_type: g.type, lights: ids.map(function (id) {
      return (g.lights.filter(function (l) { return l.id === id; })[0] || {}).name || id;
    }) });
  });
  return out;
}

/* The state that matches what an automation or a button has now: its `where` as the bridge keeps it ([{group: {rid, rtype}, items: [{rid}]}]), with the lights of the rooms and zones to fill what a group alone means. */
function hpkStateOf(where, groups) {
  var st = { home: false, picked: {} };
  (where || []).forEach(function (w) {
    var rid = ((w || {}).group || {}).rid,
      type = ((w || {}).group || {}).rtype;
    if (type === "bridge_home") st.home = true;
    var g = groups.filter(function (x) {
      return x.id === rid;
    })[0];
    if (!g) return;
    st.picked[g.id] = (w.items || []).length
      ? w.items.map(function (i) {
          return i.rid;
        })
      : g.lights.map(function (l) {
          return l.id;
        });
  });
  return st;
}

/* Draws the picker into `box`. o = { groups, state, one: only one room or zone, whole (no single lights), change() }: `change` is called after every choice. */
function hpkPicker(box, o) {
  var open = {};
  function circle(on, partial) {
    var c = mk("span", "hpk-ck" + (on ? " on" : partial ? " part" : ""));
    if (on) c.innerHTML = svg("check");
    return c;
  }
  function chosen(g) {
    return o.state.home ? g.lights.length : (o.state.picked[g.id] || []).length;
  }
  function setHome() {
    o.state.home = !o.state.home;
    if (o.state.home) o.state.picked = {};
    done();
  }
  /* My entire home is every light of every room and zone chosen one by one the moment a single choice is made inside it. */
  function leaveHome() {
    if (!o.state.home) return;
    o.state.home = false;
    o.state.picked = {};
    o.groups.forEach(function (g) {
      if (g.type === "room") o.state.picked[g.id] = g.lights.map(function (l) {
        return l.id;
      });
    });
  }
  function setGroup(g) {
    leaveHome();
    var all = chosen(g) === g.lights.length && g.lights.length > 0;
    if (o.one) o.state.picked = {};
    o.state.picked[g.id] = all ? [] : g.lights.map(function (l) {
      return l.id;
    });
    if (!o.state.picked[g.id].length) delete o.state.picked[g.id];
    done();
  }
  function setLight(g, l) {
    leaveHome();
    var ids = (o.state.picked[g.id] || []).slice(),
      at = ids.indexOf(l.id);
    if (at >= 0) ids.splice(at, 1);
    else ids.push(l.id);
    if (ids.length) o.state.picked[g.id] = ids;
    else delete o.state.picked[g.id];
    done();
  }
  function done() {
    draw();
    if (o.change) o.change();
  }
  function sub(g) {
    var n = chosen(g);
    if (!n) return "";
    return n === g.lights.length ? _T("hpk_entire_" + g.type) : n + " " + _T("hpk_of") + " " + g.lights.length + " " + _T("hpk_lights_selected");
  }
  /* A light as a tile: its icon and name (and "Recommended" where the automation asks for it) over a darker strip with the round check. */
  function lightTile(g, l) {
    var on = o.state.home || (o.state.picked[g.id] || []).indexOf(l.id) >= 0,
      t = mk("div", "hpk-tile", "<div class='hpk-top'><span class='hpk-ic'></span><b></b></div><div class='hpk-strip'></div>"),
      icon = hpArchetypeIcon(l.archetype) || "lamp";
    t.querySelector(".hpk-ic").innerHTML = svg(icon);
    t.querySelector("b").textContent = l.name;
    if (o.recommend && o.recommend(l)) {
      var rec = mk("span", "hpk-rec");
      rec.textContent = _T("hpk_recommended");
      t.querySelector(".hpk-top").appendChild(rec);
    }
    t.querySelector(".hpk-strip").appendChild(circle(on, false));
    t.setAttribute("role", "checkbox");
    t.setAttribute("aria-checked", on ? "true" : "false");
    t.tabIndex = 0;
    t.addEventListener("click", function () {
      setLight(g, l);
    });
    return t;
  }
  function anyPicked() {
    return Object.keys(o.state.picked).some(function (k) {
      return o.state.picked[k].length;
    });
  }
  function groupRow(g) {
    var n = chosen(g),
      canOpen = !o.whole && !g.whole && g.lights.length > 0,
      row = mk("div", "hpk-row" + (open[g.id] ? " open" : "")),
      head = mk("div", "hpk-head", "<span class='hpk-t'><span class='hpk-n'></span><span class='hpk-s'></span></span>");
    head.querySelector(".hpk-n").textContent = g.name;
    head.querySelector(".hpk-s").textContent = sub(g);
    var ck = circle(n > 0 && n === g.lights.length, n > 0 && n < g.lights.length);
    ck.setAttribute("role", "checkbox");
    ck.setAttribute("aria-checked", n > 0 ? "true" : "false");
    ck.setAttribute("aria-label", g.name);
    ck.tabIndex = 0;
    ck.addEventListener("click", function (e) {
      e.stopPropagation();
      setGroup(g);
    });
    head.insertBefore(ck, head.firstChild);
    if (canOpen) {
      var chev = mk("span", "hpk-chev");
      chev.innerHTML = svg("chev");
      head.appendChild(chev);
    }
    head.addEventListener("click", function () {
      if (!canOpen) return setGroup(g);
      open[g.id] = !open[g.id];
      draw();
    });
    row.appendChild(head);
    if (canOpen && open[g.id]) {
      var tiles = mk("div", "hpk-tiles");
      g.lights.forEach(function (l) {
        tiles.appendChild(lightTile(g, l));
      });
      row.appendChild(tiles);
    }
    return row;
  }
  function draw() {
    box.innerHTML = "";
    if (!o.one) {
      var home = mk("div", "hpk-row" + (open.home ? " open" : "") + (!o.state.home && anyPicked() ? " dim" : "")),
        head = mk("div", "hpk-head", "<span class='hpk-t'><span class='hpk-n'></span></span>"),
        chev = mk("span", "hpk-chev");
      head.querySelector(".hpk-n").textContent = _T("hpk_my_entire_home");
      head.insertBefore(circle(o.state.home, false), head.firstChild);
      chev.innerHTML = svg("chev");
      head.appendChild(chev);
      head.firstChild.addEventListener("click", function (e) {
        e.stopPropagation();
        setHome();
      });
      head.addEventListener("click", function () {
        open.home = !open.home;
        draw();
      });
      home.appendChild(head);
      if (open.home) {
        var all = mk("div", "hpk-tiles");
        o.groups.forEach(function (g) {
          g.lights.forEach(function (l) {
            all.appendChild(lightTile(g, l));
          });
        });
        home.appendChild(all);
      }
      var homeList = mk("div", "hpk-list");
      homeList.appendChild(home);
      box.appendChild(homeList);
    }
    [
      ["room", "hn_rooms"],
      ["zone", "hn_zones"],
    ].forEach(function (t) {
      var list = o.groups.filter(function (g) {
        return g.type === t[0];
      });
      if (!list.length) return;
      box.appendChild(hmLabel(_T(t[1])));
      var wrap = mk("div", "hpk-list");
      list.forEach(function (g) {
        wrap.appendChild(groupRow(g));
      });
      box.appendChild(wrap);
    });
  }
  draw();
}

/* The Hue app's wizards in the Hue Plus menu: what the pages of one wizard share (the state in progress, a heading, Next, a name, a time, the days, a room or zone to choose) and the
 automation wizards ("What kind of automation do you want to create?": wake up, go to sleep, timer, lighting schedule, coming home, leaving home). The pieces are the menu's own (hmRow,
 hmGroup, hmButton, hmChips, sliderRow, the time input of the time-based light); this file only adds the order of the steps. MotionAware's wizard is in humotion.js. */

/* The wizard in progress: {kind, steps, depth, ...its answers}. Pages open from a row of the menu, so one page is pushed on the popup stack per step (depth) and Save goes back to where the wizard began. */
var HW = null;

function hwBegin(state) {
  HW = state;
  HW.depth = 0;
  HW.steps = HW.steps || [];
}

function hwPush(key) {
  if (HW) HW.depth++;
  showPopup(key, true);
}

/* Leaves the wizard: back to the page it began on. */
function hwLeave() {
  var n = HW ? HW.depth : 0;
  HW = null;
  for (var i = 0; i < n; i++) popBack();
}

/* Every page of a wizard starts here. Without a wizard in progress (a page opened again after a reload) it says nothing was found. */
function hwOpen(b, key) {
  hmBox(b);
  if (!HW) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return false;
  }
  if (key) HW.at = HW.steps.indexOf(key);
  return true;
}

/* The step after this one, or the end of the wizard. */
function hwAdvance() {
  var i = HW.at + 1;
  if (i < HW.steps.length) hwPush(HW.steps[i]);
  else HW.finish();
}

function hwNext(label, fn) {
  return hmActions([hmButton(label || _T("hn_next"), "primary", fn || hwAdvance)]);
}

function hwHint(b, text) {
  if (text) b.appendChild(mkHint(text));
}

/* Rooms and zones with their lights, from what the menu read. */
function hwGroups(r) {
  var out = [];
  [["room", r.rooms], ["zone", r.zones]].forEach(function (t) {
    (t[1] || []).forEach(function (g) {
      out.push({ id: g.id, name: g.name, type: t[0], lights: g.lights || [], children: g.children || [] });
    });
  });
  return out;
}

function hwGroupRows(box, groups, isOn, pick, radio) {
  [["room", "hn_rooms", "home"], ["zone", "hn_zones", "target"]].forEach(function (t) {
    var list = groups.filter(function (g) {
      return g.type === t[0];
    });
    if (!list.length) return;
    box.appendChild(hmLabel(_T(t[1])));
    box.appendChild(
      hmGroup(
        list.map(function (g) {
          return hmRow({
            icon: radio ? undefined : t[2],
            radio: !!radio,
            title: g.name,
            sub: cntS(g.lights.length, _T("hm_light"), _T("hm_lights")),
            check: function () {
              return isOn(g);
            },
            tap: function () {
              pick(g);
              refresh();
            },
          });
        })
      )
    );
  });
}

/* A time of day as a time input in a row (the same input the time-based light uses). `get()` and `set(value)` are "HH:MM". */
function hwTimeRow(title, get, set) {
  var row = mk("div", "hm-row"),
    label = mk("span", "hm-t"),
    inp = mk("input", "hm-time");
  label.appendChild(mk("span", "hm-n")).textContent = title;
  inp.type = "time";
  inp.value = get() || "";
  inp.setAttribute("aria-label", title);
  inp.addEventListener("input", function () {
    set(inp.value);
  });
  row.appendChild(label);
  row.appendChild(inp);
  return row;
}

var HW_WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/* The days of the week as seven buttons; `days` is the list of names that are on. */
function hwDays(days) {
  var box = mk("div", "hm-chips");
  HW_WEEK.forEach(function (d, i) {
    var c = mk("button", "hm-chip");
    c.type = "button";
    c.textContent = _T("hw_day_" + d);
    c.setAttribute("aria-label", _T("hw_day_long_" + d));
    c.addEventListener("click", function () {
      var at = days.indexOf(d);
      if (at >= 0) days.splice(at, 1);
      else days.push(d);
      refresh();
    });
    c.refresh = function () {
      c.classList.toggle("on", days.indexOf(d) >= 0);
    };
    reg(c.refresh);
    box.appendChild(c);
  });
  return box;
}

function hwMinutesText(n) {
  return n >= 60 && n % 60 === 0 ? n / 60 + " " + _T("hw_h") : n + " " + _T("hm_min");
}

/* A name asked for on its own page, as the Hue app does at the end of a wizard. */
function hwNamePage(b) {
  if (!hwOpen(b, "hue-wz-name")) return;
  b.appendChild(hmTitle(HW.icon || "edit", HW.nameHeading));
  if (HW.nameHint) hwHint(b, HW.nameHint);
  var w = mk("div", "hw-field"),
    lab = mk("span", "hw-flabel"),
    inp = mk("input", "hw-input"),
    clr = mk("button", "hw-clear");
  lab.textContent = _T("hw_name").toUpperCase();
  inp.type = "text";
  inp.maxLength = 32;
  inp.value = HW.name || "";
  inp.setAttribute("aria-label", _T("hw_name"));
  inp.addEventListener("input", function () {
    HW.name = inp.value;
  });
  clr.type = "button";
  clr.innerHTML = svg("close");
  clr.setAttribute("aria-label", _T("hw_clear"));
  clr.addEventListener("click", function () {
    inp.value = "";
    HW.name = "";
    inp.focus();
  });
  w.appendChild(lab);
  w.appendChild(inp);
  w.appendChild(clr);
  b.appendChild(w);
  b.appendChild(
    hwNext(HW.last === "hw_save" ? _T("hw_save") : _T("hn_next"), function () {
      HW.name = (inp.value || "").trim();
      if (!HW.name) {
        toast(_T("hw_give_it_a_name"));
        inp.focus();
        return;
      }
      if (HW.onName) HW.onName();
      else hwAdvance();
    })
  );
  setTimeout(function () {
    inp.focus();
  }, 150);
}

/* A short list of choices on its own page ("Style", "Turn lights off"): options [{value, title, sub}], get(), set(value). */
function hwPickPage(b) {
  if (!hwOpen(b)) return;
  var p = HW.pick;
  if (!p) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  /* the sheet is called what is chosen (Style, Fade duration...), and each choice can have its picture in front */
  var ttl = b.parentNode && b.parentNode.querySelector(".pbar .ttl");
  if (ttl && p.title) ttl.textContent = p.title;
  hpRoot(b).classList.add("shortpg");
  hwHint(b, p.hint);
  b.appendChild(
    hmGroup(
      p.options.map(function (o) {
        return hmRow({
          ldisc: o.disc,
          title: o.title,
          sub: o.sub,
          check: function () {
            return p.get() === o.value;
          },
          tap: function () {
            p.set(o.value);
            popBack();
          },
        });
      })
    )
  );
}

function hwChoose(pick) {
  HW.pick = pick;
  showPopup("hue-wz-pick", true);
}

/* ---- the automations: what kind ---- */

var HW_AUTOMATIONS = [
  { kind: "wake_up", icon: "bright", title: "hw_wake_up", sub: "hw_wake_up_sub", steps: ["hue-wz-lights", "hue-wz-when", "hue-wz-settings", "hue-wz-name"] },
  { kind: "go_to_sleep", icon: "moon", title: "hw_go_to_sleep", sub: "hw_go_to_sleep_sub", steps: ["hue-wz-lights", "hue-wz-start", "hue-wz-when", "hue-wz-settings", "hue-wz-name"] },
  { kind: "coming_home", icon: "home", title: "hw_coming_home", sub: "hw_coming_home_sub", steps: ["hue-wz-lights", "hue-wz-whenhome", "hue-wz-scene", "hue-wz-name"] },
  { kind: "leaving_home", icon: "home", title: "hw_leaving_home", sub: "hw_leaving_home_sub", steps: ["hue-wz-lights", "hue-wz-name"] },
  { kind: "mimic_presence", icon: "home", title: "hw_mimic_presence", sub: "hw_mimic_presence_sub", steps: ["hue-wz-mimicintro", "hue-wz-lights", "hue-wz-mimic", "hue-wz-summary"], one: "PM" },
  { kind: "timer", icon: "clock", title: "hw_timer", sub: "hw_timer_sub", steps: ["hue-wz-length", "hue-wz-lights", "hue-wz-scene", "hue-wz-name"] },
  { kind: "schedule", icon: "clock", title: "hw_lighting_schedule", sub: "hw_lighting_schedule_sub", steps: ["hue-wz-lights", "hue-wz-when", "hue-wz-scene", "hue-wz-name"] },
];

function hwAutomation(kind) {
  return HW_AUTOMATIONS.filter(function (a) {
    return a.kind === kind;
  })[0];
}

/* The bridge keeps one automation of some kinds (Mimic presence): the kind then opens the one there is. */
function hwExisting(a) {
  return a.one
    ? hmList("automations").filter(function (x) {
        return x.script === a.one;
      })[0]
    : null;
}

/* The colours of each kind's card: the app draws a picture there (a room at dusk, a car in a drive); here the card has the dusk's colours, darker at the foot where the name is. */
var HW_CARD_COLOURS = {
  wake_up: ["#4a3a45", "#a37a58"],
  go_to_sleep: ["#3a1f27", "#8c4a37"],
  coming_home: ["#2a3447", "#8a6a55"],
  leaving_home: ["#2b3140", "#6d5a55"],
  mimic_presence: ["#2f2a40", "#7a5a6a"],
  timer: ["#233342", "#4d7284"],
  schedule: ["#2a2f3a", "#5a6270"],
};

function hwNewAutomation(b) {
  hmBox(b);
  b.appendChild(hmTitle("", _T("hw_what_kind_of_automation")));
  hwHint(b, _T("hw_what_kind_of_automation_sub"));
  var cards = mk("div", "hw-cards");
  HW_AUTOMATIONS.forEach(function (a) {
    var have = hwExisting(a),
      colours = HW_CARD_COLOURS[a.kind] || ["#2a2f3a", "#5a6270"],
      card = mk("div", "hw-card", "<b></b><i></i>");
    card.style.background = "linear-gradient(180deg," + colours[1] + "," + colours[0] + ")";
    card.querySelector("b").textContent = _T(a.title);
    card.querySelector("i").textContent = have ? _T("hw_one_only") : _T(a.sub);
    hpActive(card, function () {
      hwStartAutomation(a.kind, have || null);
    });
    cards.appendChild(card);
  });
  b.appendChild(cards);
}

/* The answers of an automation wizard, from a routine on the bridge when it is being changed, else the Hue app's starting values. */
/* {hour, minute} as "HH:MM". */
function hwHhmm(t) {
  return String(t.hour).padStart(2, "0") + ":" + String(t.minute).padStart(2, "0");
}

function hwClock(point) {
  var t = (point && point.time_point && point.time_point.time) || {};
  return t.hour === undefined ? "" : String(t.hour).padStart(2, "0") + ":" + String(t.minute).padStart(2, "0");
}

/* A start or an end of a schedule: "time", "sunrise" or "sunset" (and "none" for an end that is not there). */
function hwPointType(point) {
  return point && point.time_point ? point.time_point.type : "none";
}

/* What the Hue app writes for "Off" in a lighting schedule: a preset of its own, the same on every bridge, not a scene of the room. */
var HW_OFF_PRESET = "caabcf9c-984b-4a2c-a97a-0ed61a299258";

function hwAutomationState(kind, x) {
  var a = hwAutomation(kind),
    c = (x && x.configuration) || {},
    when = c.when || {},
    point = (when.time_point || {}).time || {},
    ext = c.when_extended || {},
    between = (c.when_constrained || {}).type === "between" ? c.when_constrained : null,
    recall = ((c.what || [])[0] || {}).recall || {},
    firstAction = ((((c.what || [])[0] || {}).actions || [])[0] || {}).action || null,
    group = ((c.where || [])[0] || {}).group || {},
    st = {
      kind: kind,
      icon: a.icon,
      steps: a.steps.slice(),
      edit: x ? x.id : null,
      group: group.rid ? { id: group.rid, type: group.rtype } : null,
      where: c.where || null,
      name: x ? x.name : "",
      time: when.time_point ? String(point.hour).padStart(2, "0") + ":" + String(point.minute).padStart(2, "0") : hwClock(ext.start_at) || (kind === "wake_up" ? "07:00" : kind === "go_to_sleep" ? "22:00" : ""),
      startType: ext.start_at ? hwPointType(ext.start_at) : "time",
      until: hwClock(ext.end_at),
      untilType: ext.end_at ? hwPointType(ext.end_at) : "none",
      days: (when.recurrence_days || ext.recurrence_days || (!x && kind === "wake_up" ? HW_WEEK.slice(0, 5) : HW_WEEK)).slice(),
      repeat: !x || kind !== "wake_up" || !!when.recurrence_days,
      minutes: c.fade_in_duration ? c.fade_in_duration.seconds / 60 : c.fade_out_duration ? c.fade_out_duration.seconds / 60 : kind === "go_to_sleep" ? 15 : 30,
      brightness: c.end_brightness ? Math.round(c.end_brightness) : 100,
      style: c.style || (kind === "go_to_sleep" ? "sunset" : "sunrise"),
      endState: c.end_state || (kind === "mimic_presence" ? "do_nothing" : "turn_off"),
      mode: c.mode || "24h",
      excluded: c.excluded_lights || "turn_off",
      whenType: between ? "between" : (c.when_constrained || {}).type || "always",
      between: between,
      manual: kind === "go_to_sleep" && !!x && !x.enabled,
      offAfter: c.turn_lights_off_after ? c.turn_lights_off_after.minutes || Math.round(c.turn_lights_off_after.seconds / 60) : 0,
      randomize: (ext.randomization || {}).minutes || 0,
      scene: recall.rtype === "recipe" ? "" : recall.rid || "",
      action: recall.rid === HW_OFF_PRESET ? "off" : firstAction && firstAction.on ? (firstAction.on.on ? "on" : "off") : "scene",
      hours: c.duration ? Math.floor((c.duration.minutes || 0) / 60) : 0,
      mins: c.duration ? (c.duration.minutes || 0) % 60 : 1,
      finish: hwSaveAutomation,
      nameHeading: _T("hw_name_your_automation"),
      last: "hw_save",
    };
  if (!st.name) st.name = hwDefaultName(kind);
  if (kind === "go_to_sleep" && st.manual) st.steps = hwSleepSteps(true);
  return st;
}

/* Go to sleep that starts by hand has no time page: the bridge still wants a time, which is kept and never used. */
function hwSleepSteps(manual) {
  return manual ? ["hue-wz-lights", "hue-wz-start", "hue-wz-settings", "hue-wz-name"] : ["hue-wz-lights", "hue-wz-start", "hue-wz-when", "hue-wz-settings", "hue-wz-name"];
}

var hwSeen = null; /* the automations read when the wizard began, to number a default name */

function hwDefaultName(kind) {
  var base = _T("hw_name_" + kind),
    names = {};
  (hwSeen || []).forEach(function (x) {
    names[x.name] = 1;
  });
  if (!names[base]) return base;
  for (var i = 2; names[base + " " + i]; i++);
  return base + " " + i;
}

/* The page the wizard was chosen on (the list of kinds, or the routine being changed) is left with it: Save goes back to the list of automations. */
function hwStartAutomation(kind, x) {
  hwSeen = hmList("automations");
  hwBegin(hwAutomationState(kind, x));
  HW.depth = 1;
  hwPush(HW.steps[0]);
}

/* Automations that recall a scene are for one room or zone, since a scene belongs to one room; the others can be for My entire home or several rooms and zones, or single lights, as in the app. */
var HW_ONE_ROOM = ["timer", "schedule", "coming_home"];

/* Choose your lights: the app's picker (huepicker.js). */
function hwLightsPage(b) {
  if (!hwOpen(b, "hue-wz-lights")) return;
  hmLoad(b, ["rooms", "zones"], function (box, r) {
    var groups = hpkGroups(r),
      one = HW_ONE_ROOM.indexOf(HW.kind) >= 0;
    if (!HW.lights) HW.lights = HW.where ? hpkStateOf(HW.where, groups) : { home: false, picked: {} };
    if (one && (HW.lights.home || Object.keys(HW.lights.picked).length > 1)) HW.lights = { home: false, picked: {} };
    box.appendChild(hmTitle("lamp", _T("hn_choose_your_lights")));
    if (!groups.length) box.appendChild(hmCallout(_T("hn_no_hue_room")));
    var pick = mk("div");
    box.appendChild(pick);
    hpkPicker(pick, { groups: groups, state: HW.lights, one: one, whole: one });
    box.appendChild(
      hwNext(null, function () {
        var targets = hpkTargets(HW.lights, groups);
        if (!targets.length) {
          toast(_T("hn_choose_a_room"));
          return;
        }
        HW.targets = targets;
        HW.groups = groups;
        var first = groups.filter(function (g) {
          return (HW.lights.picked[g.id] || []).length;
        })[0];
        HW.group = first ? { id: first.id, type: first.type } : null;
        hwAdvance();
      })
    );
  });
}

/* Sunrise and sunset need the bridge to know where home is. */
function hwHasLocation() {
  return !!(HM.home_and_away && HM.home_and_away.configured);
}

var HW_POINTS = ["time", "sunrise", "sunset"];

function hwPointText(t) {
  return _T(t === "none" ? "hw_no_end_time" : t === "time" ? "hw_at_a_specific_time" : "hw_" + t);
}

/* What a start or an end says on its row: the time, sunrise or sunset, no end, or that no time is chosen yet. */
function hwPointValue(which) {
  var type = HW[which === "start" ? "startType" : "untilType"],
    time = HW[which === "start" ? "time" : "until"];
  if (type === "time") return /^\d\d:\d\d$/.test(time || "") ? time : _T("hw_select_a_time");
  return hwPointText(type);
}

/* A start or an end that is a time, sunrise, sunset (or, for an end, nothing): its row, which opens its sheet. */
function hwPointRow(title, which) {
  return hmRow({
    title: title,
    val: function () {
      return hwPointValue(which);
    },
    tap: "hue-wz-point:" + which,
  });
}

/* The sheet of a start or an end: the choices and, for a time, the wheels. */
function hwPointPage(b, which) {
  if (!hwOpen(b)) return;
  var key = which === "start" ? "startType" : "untilType",
    timeKey = which === "start" ? "time" : "until",
    ttl = b.parentNode && b.parentNode.querySelector(".pbar .ttl");
  if (ttl) ttl.textContent = _T(which === "start" ? "hw_start_at" : "hw_end_at");
  hpRoot(b).classList.add("shortpg");
  hwHint(b, hwHasLocation() ? "" : _T("hw_sun_needs_home_location"));
  b.appendChild(
    hmGroup(
      (which === "end" ? ["none"] : []).concat(HW_POINTS).map(function (t) {
        return hmRow({
          title: hwPointText(t),
          check: function () {
            return HW[key] === t;
          },
          tap: function () {
            if ((t === "sunrise" || t === "sunset") && !hwHasLocation()) {
              toast(_T("hw_sun_needs_home_location"));
              return;
            }
            HW[key] = t;
            if (t === "time" && !/^\d\d:\d\d$/.test(HW[timeKey] || "")) HW[timeKey] = "07:00";
            refresh();
            showPopup("hue-wz-point:" + which, false);
          },
        });
      })
    )
  );
  if (HW[key] === "time") {
    var card = mk("div", "hm-group");
    card.appendChild(
      hweWheel(
        function () {
          return HW[timeKey];
        },
        function (v) {
          HW[timeKey] = v;
        }
      )
    );
    b.appendChild(card);
  }
  HC.onDone = function () {
    popBack();
  };
}

/* The rows of "When": wake up, go to sleep and the schedule differ in what goes with the time. Shared by the wizard's page and the screen that edits an automation. */
function hwWhenRows(b) {
  var kind = HW.kind,
    schedule = kind === "schedule";
  if (schedule) {
    /* One card, as in the app: when it starts, when it ends and the days. */
    var card = hmGroup([hwPointRow(_T("hw_start_at"), "start"), hwPointRow(_T("hw_end_at"), "end")]);
    card.appendChild(hweDays());
    b.appendChild(card);
  } else b.appendChild(hmGroup([hwTimeRow(_T("time"), function () { return HW.time; }, function (v) { HW.time = v; })]));
  if (kind === "wake_up") {
    b.appendChild(hmLabel(_T("hw_fade_duration")));
    b.appendChild(hmChips([5, 10, 15, 20, 30, 45, 60], function () { return HW.minutes; }, function (v) { HW.minutes = v; }, hwMinutesText));
  }
  if (!schedule) {
    b.appendChild(hmLabel(_T("hw_repeat")));
    b.appendChild(hwDays(HW.days));
  }
  if (schedule) {
    b.appendChild(hmLabel(_T("hw_extra_options")));
    b.appendChild(
      hmGroup([
        hmRow({
          title: _T("hw_randomize_times"),
          val: function () {
            return HW.randomize ? hwMinutesText(HW.randomize) : _T("hw_no");
          },
          tap: function () {
            hwChoose({
              title: _T("hw_randomize_times"),
              hint: _T("hw_randomize_times_hint"),
              options: [0, 5, 10, 15, 30, 60].map(function (m) {
                return { value: m, title: m ? hwMinutesText(m) : _T("hw_no") };
              }),
              get: function () { return HW.randomize; },
              set: function (v) { HW.randomize = v; },
            });
          },
        }),
      ])
    );
  }
}

/* Whether the times and days are fit to save; says what is wrong. */
function hwWhenValid() {
  var schedule = HW.kind === "schedule";
  if ((!schedule || HW.startType === "time") && !/^\d\d:\d\d$/.test(HW.time)) {
    toast(_T("hm_pick_a_time"));
    return false;
  }
  if (schedule && HW.untilType === "time" && !/^\d\d:\d\d$/.test(HW.until)) {
    toast(_T("hm_pick_a_time"));
    return false;
  }
  if (schedule && HW.startType === "time" && HW.untilType === "time" && HW.until === HW.time) {
    toast(_T("hm_two_times_cannot_be_the_same"));
    return false;
  }
  if (!HW.days.length) {
    toast(_T("hw_choose_a_day"));
    return false;
  }
  return true;
}

/* When: wake up, go to sleep and the schedule differ in what goes with the time. */
function hwWhenPage(b) {
  if (!hwOpen(b, "hue-wz-when")) return;
  var kind = HW.kind;
  b.appendChild(hmTitle("clock", _T(kind === "wake_up" ? "hw_when_do_you_want_to_wake_up" : kind === "go_to_sleep" ? "hw_when_do_you_want_to_go_to_sleep" : "hw_when_do_you_want_to_schedule")));
  if (kind === "wake_up" || kind === "go_to_sleep") {
    hweTime(b, kind, true);
    hweRepeat(b, kind);
  } else hwWhenRows(b);
  b.appendChild(
    hwNext(null, function () {
      if (hwWhenValid()) hwAdvance();
    })
  );
}

/* A choice that is a card of its own with a round icon, as the app lays out "how should it start" and "when should it turn on". */
function hwCards(rows) {
  var g = hmGroup(rows);
  g.classList.add("cards");
  rows.forEach(function (r) {
    r.classList.add("discic");
  });
  return g;
}

/* The Mimic presence page that comes first: a house at night with a clock, what the automation does and a Next. */
function hwMimicIntroPage(b) {
  if (!hwOpen(b, "hue-wz-mimicintro")) return;
  var root = b.parentNode,
    bar = root && root.querySelector(".pbar");
  if (bar) {
    [].slice.call(bar.querySelectorAll(".mwart")).forEach(function (old) {
      old.remove();
    });
    bar.appendChild(
      mk(
        "div",
        "mwart house",
        "<svg viewBox='0 0 300 260' aria-hidden='true'><defs><linearGradient id='mhsk' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1d2c55'/><stop offset='1' stop-color='#3a3f68'/></linearGradient><clipPath id='mhcl'><circle cx='140' cy='125' r='118'/></clipPath></defs>" +
          "<circle cx='140' cy='125' r='118' fill='url(#mhsk)'/><g clip-path='url(#mhcl)'><rect x='0' y='190' width='300' height='80' fill='#16161f'/>" +
          "<polygon points='60,190 60,92 170,70 230,92 230,190' fill='#6f6a8d'/><polygon points='170,70 230,92 230,190 170,190' fill='#57537a'/><polygon points='60,92 170,70 170,190 60,190' fill='#8a86a6'/>" +
          "<rect x='78' y='100' width='36' height='34' fill='#9fe3f2'/><rect x='128' y='96' width='24' height='30' fill='#23233a'/><rect x='188' y='108' width='30' height='28' fill='#23233a'/><rect x='84' y='152' width='70' height='38' fill='#2a2a40'/><rect x='186' y='156' width='34' height='34' fill='#2a2a40'/></g>" +
          "<circle cx='226' cy='204' r='32' fill='#f4f4f4'/><path d='M226 204 L226 182 M226 204 L240 212' stroke='#222' stroke-width='3' stroke-linecap='round' fill='none'/></svg>"
      )
    );
    root.classList.add("artpg");
  }
  b.appendChild(hmTitle("home", _T("hw_mimic_presence")));
  hwHint(b, _T("hw_mimic_intro_text"));
  b.appendChild(hwNext());
}

/* "How should Go to sleep start?": at a time, or only by the play button. */
function hwStartPage(b) {
  if (!hwOpen(b, "hue-wz-start")) return;
  b.appendChild(hmTitle("moon", _T("hw_how_should_go_to_sleep_start")));
  hwHint(b, _T("hw_start_hint_1"));
  /* the second paragraph names the places of the app in bold */
  var way = mk("div", "notec pane dim");
  [_T("hw_start_hint_2"), _T("hm_settings"), " > ", _T("hm_devices"), " > ", _T("hm_switches"), "."].forEach(function (part, i) {
    var node = i === 1 || i === 3 || i === 5 ? mk("b") : document.createTextNode("");
    node.textContent = part;
    way.appendChild(node);
  });
  b.appendChild(way);
  function row(manual, icon, title, sub) {
    return hmRow({
      icon: icon,
      title: title,
      sub: sub,
      check: function () {
        return HW.manual === manual;
      },
      tap: function () {
        HW.manual = manual;
        HW.steps = hwSleepSteps(manual);
        hwAdvance();
      },
    });
  }
  b.appendChild(
    hwCards([
      row(false, "i_clock", _T("hw_at_a_certain_time")),
      row(true, "switch", _T("hw_with_a_button_press")),
    ])
  );
}

/* Coming home: every time, or only when the sun is down. */
function hwHomeWhenPage(b) {
  if (!hwOpen(b, "hue-wz-whenhome")) return;
  b.appendChild(hmTitle("home", _T("hw_when_should_your_lights_turn_on")));
  function row(type, icon, title, sub) {
    return hmRow({
      icon: icon,
      title: title,
      sub: sub,
      check: function () {
        return HW.whenType === type;
      },
      tap: function () {
        if (type === "nighttime" && !hwHasLocation()) {
          toast(_T("hw_sun_needs_home_location"));
          return;
        }
        HW.whenType = type;
        hwAdvance();
      },
    });
  }
  b.appendChild(
    hmGroup([
      row("always", "bright", _T("hw_always"), _T("hw_always_sub")),
      row("nighttime", "i_sunrise", _T("hw_at_night"), _T("hw_at_night_sub")),
    ])
  );
  if (!hwHasLocation()) b.appendChild(hmCallout(_T("hw_sun_needs_home_location")));
}

/* Mimic presence, step two: all day or only when it is dark. */
function hwMimicPage(b) {
  if (!hwOpen(b, "hue-wz-mimic")) return;
  b.appendChild(hmTitle("home", _T("hw_when_should_your_lights_turn_on_active")));
  function row(mode, icon, title, sub) {
    return hmRow({
      icon: icon,
      title: title,
      sub: sub,
      check: function () {
        return HW.mode === mode;
      },
      tap: function () {
        HW.mode = mode;
        if (HW.fromSummary) {
          HW.fromSummary = false;
          popBack();
        } else hwAdvance();
      },
    });
  }
  b.appendChild(
    hwCards([
      row("24h", "bright", _T("hw_all_day"), _T("hw_all_day_sub")),
      row("nighttime", "i_sunrise", _T("hw_only_when_its_dark"), _T("hw_only_when_its_dark_sub")),
    ])
  );
}

function hwGroupName() {
  if (HW.lights && HW.lights.home) return _T("hpk_my_entire_home");
  var names = (HW.groups || []).filter(function (g) {
    return (HW.lights.picked[g.id] || []).length;
  }).map(function (g) {
    return g.name;
  });
  if (names.length) return names.join(", ");
  var found = null;
  hwGroups({ rooms: hmList("rooms"), zones: hmList("zones") }).forEach(function (g) {
    if (HW.group && g.id === HW.group.id) found = g.name;
  });
  return found || "";
}

/* "This is how your automation works": where, when and what it ends with, then Save. */
function hwSummaryPage(b) {
  if (!hwOpen(b, "hue-wz-summary")) return;
  HW.fromSummary = false;
  b.appendChild(hmTitle("home", _T("hw_this_is_how_your_automation_works")));
  hwHint(b, _T("hw_mimic_presence_explanation"));
  b.appendChild(
    hmGroup([
      hmRow({ title: _T("hw_where"), val: hwGroupName }),
      hmRow({
        title: _T("hw_when"),
        endicon: "bright",
        val: function () {
          return _T(HW.mode === "24h" ? "hw_all_day" : "hw_only_when_its_dark");
        },
        tap: function () {
          HW.fromSummary = true;
          showPopup("hue-wz-mimic", true);
        },
      }),
      hmRow({
        title: _T("hw_end_with"),
        endicon: "minus",
        val: function () {
          return _T(HW.endState === "turn_off" ? "hw_lights_off" : "hw_do_nothing");
        },
        tap: function () {
          hwChoose({
            title: _T("hw_end_with"),
            options: ["do_nothing", "turn_off"].map(function (v) {
              return { value: v, title: _T(v === "turn_off" ? "hw_lights_off" : "hw_do_nothing") };
            }),
            get: function () {
              return HW.endState;
            },
            set: function (v) {
              HW.endState = v;
            },
          });
        },
      }),
    ])
  );
  b.appendChild(hwNext(_T("hw_save"), HW.finish));
}

function hwStyleText(style) {
  return _T(style === "basic" ? (HW.kind === "wake_up" ? "hw_style_basic_up" : "hw_style_basic_down") : "hw_style_" + style);
}

/* The rows of the settings of wake up and go to sleep: style, brightness or fade duration, and what happens at the end. */
function hwSettingsRows(b) {
  var wake = HW.kind === "wake_up",
    styles = wake ? ["sunrise", "basic"] : ["sunset", "basic"];
  var rows = [
    hmRow({
      disc: hwStyleDisc(HW.style),
      title: _T("hw_style"),
      val: function () {
        return hwStyleText(HW.style);
      },
      tap: function () {
        hwChoose({
          title: _T("hw_style"),
          hint: _T(wake ? "hw_sunrise_hint" : "hw_sunset_hint"),
          options: styles.map(function (v) {
            return { value: v, title: hwStyleText(v), disc: hwStyleDisc(v) };
          }),
          get: function () { return HW.style; },
          set: function (v) { HW.style = v; },
        });
      },
    }),
  ];
  if (!wake) {
    rows.push(
      hmRow({
        title: _T("hw_fade_duration"),
        val: function () {
          return hwMinutesText(HW.minutes);
        },
        tap: function () {
          hwChoose({
            options: [5, 10, 15, 20, 30, 45, 60].map(function (m) {
              return { value: m, title: hwMinutesText(m) };
            }),
            get: function () { return HW.minutes; },
            set: function (v) { HW.minutes = v; },
          });
        },
      }),
      hmRow({
        title: _T("hw_end_with"),
        val: function () {
          return _T("hw_end_" + HW.endState);
        },
        tap: function () {
          hwChoose({
            options: ["turn_off", "minimum_brightness", "nightlight"].map(function (v) {
              return { value: v, title: _T("hw_end_" + v) };
            }),
            get: function () {
              return HW.endState;
            },
            set: function (v) {
              HW.endState = v;
            },
          });
        },
      })
    );
  }
  if (wake) {
    /* the app has the three in one card: style, maximum brightness (a row that opens its slider) and when the lights go off */
    rows.push(
      hmRow({
        title: _T("hw_maximum_brightness"),
        val: function () {
          return HW.brightness + "%";
        },
        tap: function () {
          showPopup("hue-ed-bri", true);
        },
      }),
      hmRow({
        title: _T("hw_turn_lights_off"),
        val: function () {
          return HW.offAfter ? hwMinutesText(HW.offAfter) : _T("hw_no");
        },
        tap: function () {
          hwChoose({
            title: _T("hw_turn_lights_off"),
            hint: _T("hw_turn_lights_off_hint"),
            options: [0, 5, 10, 15, 30, 60].map(function (m) {
              return { value: m, title: m ? hwMinutesText(m) : _T("hw_no") };
            }),
            get: function () { return HW.offAfter; },
            set: function (v) { HW.offAfter = v; },
          });
        },
      })
    );
  }
  b.appendChild(hmGroup(rows));
}

/* The picture of a style the app puts at the end of its row: the sky of a sunrise or a sunset, or a plain light. */
function hwStyleDisc(style) {
  return style === "sunrise"
    ? "linear-gradient(180deg,#3d5fd3 0%,#e98a70 58%,#f6d6a8 100%)"
    : style === "sunset"
      ? "linear-gradient(180deg,#f2b05c 0%,#d4572a 60%,#3b2440 100%)"
      : "radial-gradient(circle,#fff6d6 0%,#e9c77a 100%)";
}

/* Settings of wake up and go to sleep. */
function hwSettingsPage(b) {
  if (!hwOpen(b, "hue-wz-settings")) return;
  b.appendChild(hmTitle("tune", _T("hw_choose_your_settings")));
  hwSettingsRows(b);
  b.appendChild(hwNext());
}

/* The scenes of the room or zone chosen, from what the menu read. A lighting schedule can also switch the lights on or off. */
function hwSceneRows(box, r) {
  var scenes = (r.scenes || []).filter(function (s) {
    return HW.group && s.group_id === HW.group.id;
  });
  if (HW.kind === "schedule")
    box.appendChild(
      hmGroup(
        [["on", "bright", "hw_on"], ["off", "power", "hw_off"]].map(function (t) {
          return hmRow({
            icon: t[1],
            title: _T(t[2]),
            check: function () {
              return HW.action === t[0];
            },
            tap: function () {
              HW.action = t[0];
              HW.scene = "";
              refresh();
            },
          });
        })
      )
    );
  if (HW.kind === "schedule") box.appendChild(hmLabel(_T("hw_custom")));
  if (!scenes.length) box.appendChild(hmCallout(_T("hw_no_scenes_here")));
  box.appendChild(
    hmGroup(
      scenes.map(function (s) {
        return hmRow({
          icon: "scene",
          title: s.name,
          check: function () {
            return HW.action === "scene" && HW.scene === s.id;
          },
          tap: function () {
            HW.action = "scene";
            HW.scene = s.id;
            refresh();
          },
        });
      })
    )
  );
}

function hwScenePage(b) {
  if (!hwOpen(b, "hue-wz-scene")) return;
  hmLoad(b, ["scenes"], function (box, r) {
    box.appendChild(hmTitle("scene", _T("hw_what_should_your_lights_do")));
    hwSceneRows(box, r);
    box.appendChild(
      hwNext(null, function () {
        if (HW.action === "scene" && !HW.scene) {
          toast(_T("hm_pick_a_scene"));
          return;
        }
        hwAdvance();
      })
    );
  });
}

/* The rows of a timer's length. */
function hwLengthRows(b) {
  /* The length is two wheels, hours and minutes, as the app has it: the time wheel with the length written as 00:01. */
  var card = mk("div", "hm-group"),
    pad = function (n) {
      return (n < 10 ? "0" : "") + n;
    },
    wheel = hweWheel(
      function () {
        return pad(HW.hours || 0) + ":" + pad(HW.mins || 0);
      },
      function (v) {
        var p = String(v).split(":");
        HW.hours = Number(p[0]);
        HW.mins = Number(p[1]);
      }
    );
  wheel.classList.add("dur");
  wheel.setAttribute("data-h", _T("hw_hours"));
  wheel.setAttribute("data-m", _T("hm_min"));
  card.appendChild(wheel);
  b.appendChild(card);
}

function hwLengthValid() {
  if (HW.hours * 60 + HW.mins < 1) {
    toast(_T("hw_a_timer_needs_a_minute"));
    return false;
  }
  return true;
}

function hwLengthPage(b) {
  if (!hwOpen(b, "hue-wz-length")) return;
  b.appendChild(hmTitle("clock", _T("hw_how_long_should_your_timer_last")));
  hwLengthRows(b);
  b.appendChild(
    hwNext(null, function () {
      if (hwLengthValid()) hwAdvance();
    })
  );
}

/* The call that makes (or changes) the routine, then back to the list of automations. */
function hwSaveAutomation(after) {
  var d = HW,
    pad = function (t) {
      return t + ":00";
    },
    body = { name: d.name };
  if (d.targets) body.targets = d.targets;
  else {
    body.group = d.group.id;
    body.group_type = d.group.type;
  }
  if (d.kind === "wake_up" || d.kind === "go_to_sleep" || d.kind === "schedule") {
    var timed = d.kind !== "schedule" || d.startType === "time";
    if (timed) body.time = pad(d.time);
    body.days = d.days.length === 7 ? [] : d.days;
  }
  if (d.kind === "wake_up") {
    if (d.repeat === false) body.repeat = false;
    body.minutes = d.minutes;
    body.end_brightness = d.brightness;
    body.style = d.style;
    if (d.offAfter) body.turn_off_after_minutes = d.offAfter;
  }
  if (d.kind === "go_to_sleep") {
    body.minutes = d.minutes;
    body.style = d.style;
    body.end_state = d.endState;
    body.enabled = !d.manual;
  }
  if (d.kind === "schedule") {
    body.start_type = d.startType;
    if (d.untilType !== "none") {
      body.until_type = d.untilType;
      if (d.untilType === "time") body.until = pad(d.until);
    }
    if (d.randomize) body.randomize_minutes = d.randomize;
    body.action = d.action;
  }
  if (d.kind === "mimic_presence") {
    body.mode = d.mode;
    body.end_state = d.endState;
    body.excluded_lights = d.excluded;
  }
  if (d.kind === "coming_home") {
    if (d.whenType === "between" && d.between) {
      body.time = pad(hwHhmm(d.between.start));
      body.until = pad(hwHhmm(d.between.end));
    } else body.when_type = d.whenType;
  }
  if (d.kind === "timer") body.minutes = d.hours * 60 + d.mins;
  if (d.kind === "timer" || d.kind === "coming_home" || (d.kind === "schedule" && d.action === "scene")) body.scene = d.scene;
  if (d.edit) body.automation = d.edit;
  else body.routine = d.kind;
  return hpCall("hue_plus", d.edit ? "update_routine" : "create_routine", body).then(
    function () {
      HM_READY = false;
      if (after) after();
      else hwLeave();
      hmEnsure();
      return true;
    },
    function () {
      toast(_T("hw_couldn_t_save_the_automation"));
      return false;
    }
  );
}

/* A routine made from one of the bridge's templates can be changed with the same pages it was made with. */
function hwEditable(x) {
  return !!x.script && ["Basic wake up routine", "Native Go To Sleep", "Timers", "Schedule", "Coming home", "Leaving home", "PM"].indexOf(x.script) >= 0;
}

/* The automations that have the app's play button: they start and stop by hand, whether or not they are switched on. */
function hwRunnable(x) {
  return ["Basic wake up routine", "Native Go To Sleep", "Timers", "PM"].indexOf(x.script) >= 0;
}

/* Whether it is running now, from the state the bridge keeps for it (gts_state, pm_state, ...). */
function hwRunText(x) {
  var st = x.state || {},
    running = Object.keys(st).some(function (k) {
      return /_state$/.test(k) && (st[k] === "started" || st[k] === "running");
    });
  return running ? _T("hw_running") : "";
}

function hwKindOf(x) {
  return { "Basic wake up routine": "wake_up", "Native Go To Sleep": "go_to_sleep", Timers: "timer", Schedule: "schedule", "Coming home": "coming_home", "Leaving home": "leaving_home", PM: "mimic_presence" }[x.script];
}

HP_PAGES["hue-newauto"] = ["hw_new_automation", "plus", hwNewAutomation];
HP_PAGES["hue-wz-lights"] = ["hn_choose_your_lights", "lamp", hwLightsPage];
HP_PAGES["hue-wz-when"] = ["hm_time_title", "clock", hwWhenPage];
HP_PAGES["hue-wz-settings"] = ["hw_choose_your_settings", "tune", hwSettingsPage];
HP_PAGES["hue-wz-start"] = ["hw_go_to_sleep", "moon", hwStartPage];
HP_PAGES["hue-wz-whenhome"] = ["hw_coming_home", "home", hwHomeWhenPage];
HP_PAGES["hue-wz-mimic"] = ["hw_mimic_presence", "home", hwMimicPage];
HP_PAGES["hue-wz-mimicintro"] = ["hw_mimic_presence", "home", hwMimicIntroPage];
HP_PAGES["hue-wz-summary"] = ["hw_mimic_presence", "home", hwSummaryPage];
HP_PAGES["hue-wz-scene"] = ["hm_scene_title", "scene", hwScenePage];
HP_PAGES["hue-wz-length"] = ["hw_timer", "clock", hwLengthPage];
HP_PAGES["hue-wz-name"] = ["hw_name_your_automation", "edit", hwNamePage];
HP_PAGES["hue-wz-point"] = ["hw_start_at", "clock", hwPointPage];
HP_PAGES["hue-wz-pick"] = ["hw_choose", "tune", hwPickPage];

/* Edit automation, as the Hue app has it: one screen with everything an automation has (its name, when, how long it fades, the days, the lights, the settings), and SAVE at the top; every row that
   needs a choice opens it over the screen and comes back. The rows are the wizard's (huewizard.js: hwWhenRows, hwSettingsRows, hwLengthRows, hwSceneRows) and the lights are the picker of the app
   (huepicker.js), so a new automation and an edited one are asked the same things. A kind this does not edit (one of the bridge's own, not made from a template) keeps its short page. */

/* What the screen has been changed from: the answers, without what only the wizard's pages use. */
function hweSnapshot() {
  return JSON.stringify(HW, function (key, value) {
    return ["depth", "at", "steps", "finish", "groups", "pick", "targets", "first", "editing"].indexOf(key) >= 0 || typeof value === "function" ? undefined : value;
  });
}

/* The name at the top, with a pencil that makes it a field. */
function hweHead(box) {
  var head = mk("div", "hwe-head"),
    title = hmTitle(HW.kind === "wake_up" && typeof HOST_ICONS !== "undefined" && HOST_ICONS.sunrise ? "sunrise" : HW.icon || "clock", HW.name),
    pen = mk("button", "hwe-pen");
  pen.type = "button";
  pen.setAttribute("aria-label", _T("hn_rename"));
  pen.innerHTML = svg("edit");
  pen.addEventListener("click", function () {
    var w = mk("div", "sqw pane"),
      inp = mk("input", "sq");
    inp.type = "text";
    inp.maxLength = 32;
    inp.value = HW.name || "";
    inp.setAttribute("aria-label", _T("hw_name"));
    inp.addEventListener("input", function () {
      HW.name = inp.value;
    });
    w.appendChild(inp);
    head.replaceWith(w);
    inp.focus();
    inp.select();
  });
  head.appendChild(title);
  head.appendChild(pen);
  box.appendChild(head);
}

/* How many lights the choice has. */
function hweLightCount(groups) {
  if (HW.lights.home) {
    var seen = {};
    groups.forEach(function (g) {
      g.lights.forEach(function (l) {
        seen[l.id] = 1;
      });
    });
    return Object.keys(seen).length;
  }
  var ids = {};
  Object.keys(HW.lights.picked).forEach(function (k) {
    HW.lights.picked[k].forEach(function (id) {
      ids[id] = 1;
    });
  });
  return Object.keys(ids).length;
}

/* The lights the automation is for, as the app draws them: "Selected lights" with a pencil that opens the picker over this screen, and a tile with the room's icon, its name and how many lights. */
function hweLights(box, groups) {
  var card = mk("div", "hwe-lcard"),
    head = mk("div", "hwe-lh", "<span></span>"),
    pen = mk("button", "hwe-pen");
  head.querySelector("span").textContent = _T("app_selected_lights");
  pen.type = "button";
  pen.setAttribute("aria-label", _T("hn_rename"));
  pen.innerHTML = svg("edit");
  function open() {
    showPopup("hue-ed-lights", true);
  }
  pen.addEventListener("click", open);
  head.appendChild(pen);
  card.appendChild(head);
  var tile = mk("div", "selroom", "<span class='ic'></span><div><b></b><i></i></div>"),
    first = groups.filter(function (g) {
      return (HW.lights.picked[g.id] || []).length;
    })[0],
    icon = HW.lights.home || !first ? "home" : first.type === "zone" ? "target" : hrwIconOf(first.archetype);
  tile.querySelector(".ic").innerHTML = svg(icon);
  tile.querySelector("b").textContent = hwGroupName() || _T("hn_choose_a_room");
  var n = hweLightCount(groups);
  tile.querySelector("i").textContent = n ? cntS(n, _T("hm_light"), _T("hm_lights")) : "";
  tile.setAttribute("role", "button");
  tile.tabIndex = 0;
  tile.addEventListener("click", open);
  tile.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  });
  card.appendChild(tile);
  box.appendChild(card);
}

/* The choice of lights, over the edit screen: the picker, and DONE puts the choice back on it. */
function hweLightsPage(b) {
  hmBox(b);
  if (!HW || !HW.groups) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var one = HW_ONE_ROOM.indexOf(HW.kind) >= 0,
    work = JSON.parse(JSON.stringify(HW.lights)),
    pick = mk("div");
  b.appendChild(pick);
  hpkPicker(pick, { groups: HW.groups, state: work, one: one, whole: one, recommend: hweRecommend });
  /* DONE is in the bar of the page, as in the app: it puts the choice back on the edit screen. */
  HC.onDone = function () {
    var targets = hpkTargets(work, HW.groups);
    if (!targets.length) {
      toast(_T("hpk_choose_lights"));
      return;
    }
    HW.lights = work;
    HW.targets = targets;
    var first = HW.groups.filter(function (g) {
      return (work.picked[g.id] || []).length;
    })[0];
    HW.group = first ? { id: first.id, type: first.type } : null;
    popBack();
    showPopup("hue-routine:" + HW.edit, false);
  };
}

/* Wake up and go to sleep are best on lights that can show a gradient (the app says so under them). */
function hweRecommend(light) {
  return (HW.kind === "wake_up" || HW.kind === "go_to_sleep") && /lightstrip|gradient/.test(String(light.archetype || ""));
}

/* When the lights are chosen again while the screen is open, the screen is drawn again with the choice. */
function hweChoice(box, title, options, get, set) {
  return hmGroup([
    hmRow({
      title: title,
      val: function () {
        var now = get(),
          found = options.filter(function (o) {
            return o.value === now;
          })[0];
        return found ? found.title : "";
      },
      tap: function () {
        hwChoose({
          options: options,
          get: get,
          set: function (v) {
            set(v);
          },
        });
      },
    }),
  ]);
}

/* The screen. */
function hwEditPage(b, id) {
  hmBox(b);
  hmLoad(b, ["automations", "rooms", "zones", "scenes"], function (box, r, again) {
    var x = (r.automations || []).filter(function (y) {
      return y.id === id;
    })[0];
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var kind = hwKindOf(x),
      groups = hpkGroups(r),
      editable = hwEditable(x);
    /* An automation this screen cannot set (a sensor's, or a kind the app added later) has its name, its switch and Delete, and no draft. */
    if (!editable) box.appendChild(hmTitle("clock", x.name, x.script || ""));
    else {
      /* Back from a page opened over this screen: the answers are the ones in progress, not the bridge's. */
      if (!(HW && HW.edit === x.id && HW.editing)) {
        hwBegin(hwAutomationState(kind, x));
        HW.depth = 1;
        HW.editing = true;
        HW.groups = groups;
        HW.lights = hpkStateOf(((x.configuration || {}).where) || [], groups);
        HW.targets = hpkTargets(HW.lights, groups);
        HW.first = hweSnapshot();
      }
      hweBody(box, r, kind, groups);
    }
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("hm_enabled"),
          toggle: {
            get: function () {
              return !!x.enabled;
            },
            set: function () {
              x.enabled = !x.enabled;
              hpDo(again, "update_automation", { automation: x.id, enabled: x.enabled });
            },
          },
        }),
      ])
    );
    if (hwRunnable(x))
      box.appendChild(
        hmGroup(
          [["start", "play", "hw_start"], ["stop", "stop", "hw_stop"]].map(function (t) {
            return hmRow({
              icon: t[1],
              title: _T(t[2]),
              sub: t[0] === "start" ? hwRunText(x) : "",
              tap: function () {
                hpDo(again, "trigger_automation", { automation: x.id, action: t[0] });
              },
            });
          })
        )
      );
    if (x.last_error) box.appendChild(hmCallout(x.last_error));
    box.appendChild(
      hmActions([
        hmButton(_T("hm_delete"), "danger", function () {
          confirmDlg(_T("delete_this_routine_from_the_bridge"), function () {
            call("hue_plus", "delete_automation", { automation: x.id, confirm: true });
            HW = null;
            closeLayer();
          });
        }),
      ])
    );
    if (editable)
      guardUnsaved({
        dirty: function () {
          return !!HW && hweSnapshot() !== HW.first;
        },
        save: function (leave) {
          return hweSave(leave);
        },
        discard: function () {
          HW = null;
        },
      });
  });
}

/* The time of day as the app has it: two wheels (hours and minutes) that turn under a band that marks the chosen time, and wrap round. */
function hweWheel(get, set) {
  var box = mk("div", "hwe-wheel"),
    band = mk("div", "hwe-band"),
    cols = [];
  function column(count, value, change) {
    var col = mk("div", "hwe-col"),
      timer = 0;
    /* a row is as high as the page draws it (the panel scales every length with the phone's width) */
    function ROW() {
      return col.children[0].offsetHeight || 40;
    }
    for (var rep = 0; rep < 3; rep++)
      for (var i = 0; i < count; i++) {
        var o = mk("div", "hwe-opt");
        o.textContent = (i < 10 ? "0" : "") + i;
        col.appendChild(o);
      }
    function go(v, smooth) {
      col.scrollTo({ top: (count + v) * ROW(), behavior: smooth ? "smooth" : "auto" });
      shade();
    }
    function shade() {
      var c = col.scrollTop / ROW(),
        first = Math.max(0, Math.floor(c) - 3),
        last = Math.min(col.children.length - 1, Math.ceil(c) + 3);
      for (var k = first; k <= last; k++) {
        var d = Math.abs(k - c),
          o = col.children[k];
        o.style.opacity = d < 0.5 ? "1" : d < 1.5 ? ".55" : ".25";
        o.style.transform = "scale(" + (d < 0.5 ? 1 : d < 1.5 ? 0.9 : 0.78) + ")";
      }
    }
    col.addEventListener("scroll", function () {
      shade();
      clearTimeout(timer);
      timer = setTimeout(function () {
        var at = Math.round(col.scrollTop / ROW()) % count;
        /* back to the middle copy, so the wheel never ends */
        col.scrollTo({ top: (count + at) * ROW(), behavior: "auto" });
        change(at);
      }, 90);
    });
    cols.push({ col: col, go: go, value: value });
    return col;
  }
  var parts = String(get() || "06:00").split(":");
  box.appendChild(band);
  box.appendChild(
    column(24, Number(parts[0]), function (h) {
      var m = String(get() || "06:00").split(":")[1];
      set((h < 10 ? "0" : "") + h + ":" + m);
    })
  );
  box.appendChild(
    column(60, Number(parts[1]), function (m) {
      var h = String(get() || "06:00").split(":")[0];
      set(h + ":" + (m < 10 ? "0" : "") + m);
    })
  );
  /* The wheels are put at the time once they are in the page. */
  var tries = 0;
  (function place() {
    if (!box.isConnected || box.clientHeight === 0) {
      if (tries++ < 30) setTimeout(place, 50);
      return;
    }
    var t = String(get() || "06:00").split(":");
    cols[0].go(Number(t[0]), false);
    cols[1].go(Number(t[1]), false);
  })();
  return box;
}

/* "05:30" from a time and a length in minutes before it. */
function hweMinus(time, minutes) {
  var p = String(time || "06:00").split(":"),
    at = (((Number(p[0]) * 60 + Number(p[1]) - minutes) % 1440) + 1440) % 1440,
    h = Math.floor(at / 60),
    m = at % 60;
  return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

/* The days, as the app draws them: S M T W T F S in round buttons, the chosen ones blue. */
function hweDays() {
  var order = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
    box = mk("div", "hwe-days");
  order.forEach(function (day) {
    var b = mk("button", "hwe-day");
    b.type = "button";
    b.textContent = _T("hw_day_long_" + day).charAt(0).toUpperCase();
    b.setAttribute("aria-label", _T("hw_day_long_" + day));
    b.addEventListener("click", function () {
      if (HW.repeat === false) return;
      var at = HW.days.indexOf(day);
      if (at >= 0) HW.days.splice(at, 1);
      else HW.days.push(day);
      refresh();
    });
    b.refresh = function () {
      var on = HW.days.indexOf(day) >= 0 && HW.repeat !== false;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.disabled = HW.repeat === false;
    };
    reg(b.refresh);
    b.refresh();
    box.appendChild(b);
  });
  return box;
}

/* The pieces of the screen: the time (wheels and the fade), Repeat and its days, the lights. */
function hweTime(box, kind, bare) {
  /* the wizard's page has no label over the wheels (the title says what they are), the edit screen has */
  if (!bare) box.appendChild(hmLabel(_T("hw_when_label")));
  var group = mk("div", "hm-group");
  group.appendChild(hweWheel(function () { return HW.time; }, function (v) { HW.time = v; refresh(); }));
  if (kind === "wake_up") {
    group.appendChild(
      hmRow({
        title: _T("hw_fade_duration"),
        val: function () {
          return hwMinutesText(HW.minutes);
        },
        tap: function () {
          showPopup("hue-ed-fade", true);
        },
      })
    );
  }
  box.appendChild(group);
  if (kind === "wake_up") {
    var note = mkHint("");
    note.refresh = function () {
      note.textContent = _T("hw_lights_will_start") + " " + hweMinus(HW.time, HW.minutes) + " " + _T("hw_with_a_fade_duration_of") + " " + HW.minutes + " " + _T("hw_minutes_word") + ".";
    };
    reg(note.refresh);
    note.refresh();
    box.appendChild(note);
  }
}

function hweRepeat(box, kind) {
  /* One card: the Repeat switch and the days. Only a wake-up can run once (the bridge takes it without days, tried 2026-11-20); the other kinds have the days alone. */
  var card = mk("div", "hm-group");
  if (kind === "wake_up")
    card.appendChild(
      hmRow({
        title: _T("hw_repeat"),
        toggle: {
          get: function () {
            return HW.repeat !== false;
          },
          set: function () {
            HW.repeat = HW.repeat === false;
            refresh();
          },
        },
      })
    );
  else card.appendChild(hmLabel(_T("hw_repeat")));
  card.appendChild(hweDays());
  box.appendChild(card);
}

/* The settings that belong to each kind, one under the other. */
function hweBody(box, r, kind, groups) {
  hweHead(box);
  if (kind === "wake_up" || kind === "go_to_sleep") {
    hweTime(box, kind);
    hweRepeat(box, kind);
  } else if (kind === "schedule") {
    box.appendChild(hmLabel(_T("hw_when_label")));
    hwWhenRows(box);
  }
  if (kind === "timer") {
    box.appendChild(hmLabel(_T("hw_how_long_should_your_timer_last")));
    hwLengthRows(box);
  }
  if (kind === "coming_home") {
    box.appendChild(
      hweChoice(
        box,
        _T("hw_when_should_your_lights_turn_on"),
        [
          { value: "always", title: _T("hw_always") },
          { value: "nighttime", title: _T("hw_at_night") },
        ],
        function () {
          return HW.whenType;
        },
        function (v) {
          if (v === "nighttime" && !hwHasLocation()) {
            toast(_T("hw_sun_needs_home_location"));
            return;
          }
          HW.whenType = v;
        }
      )
    );
  }
  if (kind === "mimic_presence") {
    box.appendChild(
      hweChoice(
        box,
        _T("hw_when_should_your_lights_turn_on_active"),
        [
          { value: "24h", title: _T("hw_all_day") },
          { value: "nighttime", title: _T("hw_only_when_its_dark") },
        ],
        function () {
          return HW.mode;
        },
        function (v) {
          HW.mode = v;
        }
      )
    );
  }
  hweLights(box, groups);
  if (kind === "wake_up" || kind === "go_to_sleep") {
    box.appendChild(hmLabel(_T("hw_choose_your_settings")));
    hwSettingsRows(box);
  }
  if (kind === "timer" || kind === "coming_home" || kind === "schedule") {
    box.appendChild(hmLabel(_T("hw_what_should_your_lights_do")));
    hwSceneRows(box, r);
  }
}

/* Fade duration: a page of its own over the screen, as the app opens it: how long, and when it starts because of it. */
function hweFadePage(b) {
  hmBox(b);
  /* as short as its content, up from the bottom of the screen, as the app has it */
  hpRoot(b).classList.add("shortpg");
  if (!HW) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var head = mk("div", "hwe-fade"),
    left = mk("div", "hwe-fl", "<span></span><b></b>"),
    right = mk("div", "hwe-fr", "<span></span><b></b>"),
    track = mk("div", "hwe-track", "<div class='hwe-fill'></div><div class='hwe-thumb'></div>"),
    ticks = mk("div", "hwe-ticks"),
    MAX = 60,
    STEP = 5;
  left.querySelector("span").textContent = _T("hw_fade_for");
  right.querySelector("span").textContent = _T("hw_start_at_upper");
  head.appendChild(left);
  head.appendChild(right);
  [60, 50, 40, 30, 20, 10, 0].forEach(function (n) {
    ticks.appendChild(mk("span")).textContent = String(n);
  });
  var wrap = mk("div", "hwe-slider");
  wrap.appendChild(track);
  wrap.appendChild(ticks);
  var group = mk("div", "hm-group");
  group.appendChild(head);
  group.appendChild(wrap);
  b.appendChild(group);
  var fill = track.querySelector(".hwe-fill"),
    thumb = track.querySelector(".hwe-thumb");
  function paint() {
    /* the scale runs from 60 on the left to 0 on the right, the blue is what is left of it */
    var at = 1 - HW.minutes / MAX;
    thumb.style.left = at * 100 + "%";
    fill.style.left = at * 100 + "%";
    left.querySelector("b").textContent = hwMinutesText(HW.minutes);
    right.querySelector("b").textContent = hweMinus(HW.time, HW.minutes);
  }
  function from(e) {
    var r = track.getBoundingClientRect(),
      x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      m = Math.max(STEP, Math.round(((1 - x) * MAX) / STEP) * STEP);
    HW.minutes = m;
    paint();
  }
  track.addEventListener("pointerdown", function (e) {
    track.setPointerCapture(e.pointerId);
    from(e);
    function move(ev) {
      from(ev);
    }
    function up() {
      track.removeEventListener("pointermove", move);
      track.removeEventListener("pointerup", up);
      track.removeEventListener("pointercancel", up);
    }
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", up);
    track.addEventListener("pointercancel", up);
  });
  paint();
  HC.onDone = function () {
    popBack();
  };
}

/* SAVE: checks what the kind needs, then writes it; on success the screen is left. */
function hweSave(leave) {
  var kind = HW.kind;
  if (!(HW.name || "").trim()) {
    toast(_T("hw_give_it_a_name"));
    return false;
  }
  if ((kind === "wake_up" || kind === "go_to_sleep" || kind === "schedule") && !hwWhenValid()) return false;
  if (kind === "timer" && !hwLengthValid()) return false;
  if ((kind === "timer" || kind === "coming_home" || kind === "schedule") && HW.action === "scene" && !HW.scene) {
    toast(_T("hm_pick_a_scene"));
    return false;
  }
  HW.name = HW.name.trim();
  return hwSaveAutomation(function () {
    HW = null;
    leave();
  });
}

HP_PAGES["hue-routine"] = ["hw_edit_automation", "clock", hwEditPage];
/* Maximum brightness: a short sheet with its slider, as the app opens it. */
function hweBriPage(b) {
  hmBox(b);
  if (!HW) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  hpRoot(b).classList.add("shortpg");
  var head = mk("div", "hwe-fade", "<div class='hwe-fl'><span></span><b></b></div><div></div>"),
    track = mk("div", "hwe-track", "<div class='hwe-fill2'></div><div class='hwe-thumb'></div>"),
    wrap = mk("div", "hwe-slider"),
    group = mk("div", "hm-group");
  head.querySelector("span").textContent = _T("hw_maximum_brightness").toUpperCase();
  wrap.appendChild(track);
  group.appendChild(head);
  group.appendChild(wrap);
  b.appendChild(group);
  var fill = track.querySelector(".hwe-fill2"),
    thumb = track.querySelector(".hwe-thumb");
  function paint() {
    var at = (HW.brightness - 1) / 99;
    thumb.style.left = at * 100 + "%";
    fill.style.width = at * 100 + "%";
    head.querySelector("b").textContent = HW.brightness + "%";
  }
  function from(e) {
    var r = track.getBoundingClientRect();
    HW.brightness = Math.max(1, Math.min(100, Math.round(1 + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 99)));
    paint();
  }
  track.addEventListener("pointerdown", function (e) {
    track.setPointerCapture(e.pointerId);
    from(e);
    track.onpointermove = from;
    track.onpointerup = track.onpointercancel = function () {
      track.onpointermove = null;
    };
  });
  paint();
  HC.onDone = function () {
    popBack();
  };
}

HP_PAGES["hue-ed-bri"] = ["hw_maximum_brightness", "bright", hweBriPage];
HP_PAGES["hue-ed-lights"] = ["hw_edit_lights", "lamp", hweLightsPage];
HP_PAGES["hue-ed-fade"] = ["hw_fade_duration", "clock", hweFadePage];

/* MotionAware areas as the Hue app has them: "Create a MotionAware area" (three pages of advice, the room, three or four devices, a name, then what the area does when it senses motion)
 and the area's own page (name, on or off, the times and scenes of "Control lights", the motion-sensitive devices, sensitivity and daylight). The steps use the wizard pieces of huewizard.js;
 the bridge's request for each is in docs/bridge-findings.md. */

/* The default times of the Hue app when it finishes the wizard: scenes of the room by name, with the minutes without motion before the lights go off. */
var HMW_DEFAULTS = [["07:00", "Concentrate", 10], ["17:00", "Read", 15], ["23:00", "Nightlight", 10]];

function hmwCandidates() {
  var owners = {};
  ((HM.motion_areas || {}).candidates || []).forEach(function (c) {
    owners[(c.owner || {}).rid] = c.id;
  });
  return owners;
}

/* The devices of a room that can take part in a MotionAware area. */
function hmwDevicesOf(group) {
  var owners = hmwCandidates();
  return group.children.filter(function (c) {
    return owners[c.id];
  });
}

/* The devices that already belong to an area: a device is in one area only. */
function hmwUsed() {
  var used = {};
  hmMotionAreas().forEach(function (x) {
    hmwOwners(x).forEach(function (d) {
      used[d] = true;
    });
  });
  return used;
}

/* The devices of a room that can still be chosen. */
function hmwFreeDevicesOf(group) {
  var used = hmwUsed();
  return hmwDevicesOf(group).filter(function (c) {
    return !used[c.id];
  });
}

var HMW_MAX_AREAS = 4;

function hmwStart() {
  if (hmMotionAreas().length >= HMW_MAX_AREAS) {
    toast(_T("hmw_four_areas"));
    return;
  }
  hwBegin({
    kind: "motion",
    icon: "motion",
    steps: ["hue-mw-intro", "hue-mw-tip1", "hue-mw-tip2", "hue-mw-tip3", "hue-mw-where", "hue-mw-devices", "hue-mw-leave", "hue-mw-calibrating", "hue-wz-name", "hue-mw-created", "hue-mw-choice", "hue-mw-groups", "hue-mw-done"],
    group: null,
    devices: {},
    name: _T("hm_motionaware_area"),
    nameHeading: _T("hmw_name_your_area"),
    nameHint: _T("hmw_name_hint"),
    finish: hmwSetLights,
    onName: hmwRename1,
    last: "hn_next",
    slots: [],
    groups: [],
    dark: null,
  });
  hwPush("hue-mw-intro");
}

/* A page of advice: a heading, the paragraphs, Next. */
/* The room of the MotionAware pages, drawn the way the Hue app draws it (a cut-away room with the devices as dots): the intro shows the shape one area covers, the tips show where motion is felt. */
function hmwArt(shape) {
  var art = mk(
    "div",
    "mwart " + shape,
    "<svg viewBox='0 28 300 200' aria-hidden='true'><defs><linearGradient id='mwfl' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#3c3b5c'/><stop offset='1' stop-color='#58567e'/></linearGradient><radialGradient id='mwht'><stop offset='0' stop-color='#ff8f4a'/><stop offset='.45' stop-color='#d9c55c'/><stop offset='1' stop-color='#5f8fe6' stop-opacity='0'/></radialGradient></defs>" +
      "<polygon points='28,160 150,222 272,160 150,98' fill='url(#mwfl)'/><polygon points='28,160 150,98 150,38 28,100' fill='#6a6888'/><polygon points='150,98 272,160 272,100 150,38' fill='#53507a'/>" +
      "<polygon points='60,143 86,130 86,80 60,93' fill='#6d6a8a'/><polygon points='182,66 240,95 240,112 182,83' fill='#23233a'/><polygon points='172,108 232,138 232,145 172,115' fill='#23233a'/>" +
      "<path d='M62 172 L108 196 L126 187 L80 163 Z M62 156 L80 163 L80 172 L62 165 Z' fill='#26263a'/>" +
      "<ellipse class='heat' cx='118' cy='186' rx='84' ry='30' fill='url(#mwht)' opacity='.9'/>" +
      "<path class='cone' d='M48 128 C80 80 150 40 118 52 C170 90 210 150 206 190 C150 214 90 190 48 128 Z' fill='none' stroke='#7fc4ff' stroke-width='1.4'/>" +
      "<polygon class='arrow' points='124,116 158,111 156,102 182,118 156,134 158,125 124,128' fill='#ff9a4d'/><g fill='#0d0d14'><circle cx='118' cy='52' r='4.5'/><circle cx='252' cy='84' r='4.5'/><circle cx='206' cy='190' r='4.5'/><circle cx='48' cy='128' r='4.5'/></g></svg>"
  );
  return art;
}

/* Puts the room into the blue top of the page. */
function hmwShowArt(b, shape) {
  var root = b.parentNode,
    bar = root && root.querySelector(".pbar");
  if (!bar) return;
  [].slice.call(bar.querySelectorAll(".mwart")).forEach(function (old) {
    old.remove();
  });
  bar.appendChild(hmwArt(shape));
  root.classList.add("artpg");
}

function hmwInfo(key, title, texts, label, next, shape) {
  return function (b) {
    if (!hwOpen(b, key)) return;
    if (shape) hmwShowArt(b, shape);
    b.appendChild(hmTitle("motion", _T(title)));
    texts.forEach(function (t) {
      hwHint(b, _T(t));
    });
    b.appendChild(hwNext(label ? _T(label) : null, next));
  };
}

function hmwWherePage(b) {
  if (!hwOpen(b, "hue-mw-where")) return;
  hmLoad(b, ["rooms", "zones", "motion_areas"], function (box, r) {
    box.appendChild(hmTitle("motion", _T("hmw_where_are_the_lights")));
    hwHint(box, _T("hmw_where_hint"));
    hwHint(box, _T("hmw_where_hint_2"));
    var rooms = hwGroups(r).filter(function (g) {
      return g.type === "room";
    });
    box.appendChild(hmLabel(_T("hn_rooms")));
    box.appendChild(
      hmGroup(
        rooms.map(function (g) {
          var n = hmwFreeDevicesOf(g).length;
          return hmRow({
            radio: true,
            title: g.name,
            sub: cntS(n, _T("hmw_available_device"), _T("hmw_available_devices")),
            check: function () {
              return !!HW.group && HW.group.id === g.id;
            },
            tap: function () {
              if (n < 3) {
                toast(_T("hmw_needs_three"));
                return;
              }
              if (!HW.group || HW.group.id !== g.id) {
                HW.group = g;
                HW.devices = {};
                hmwFreeDevicesOf(g)
                  .slice(0, 3)
                  .forEach(function (c) {
                    HW.devices[c.id] = true;
                  });
              }
              refresh();
            },
          });
        })
      )
    );
    box.appendChild(
      hwNext(null, function () {
        if (!HW.group) {
          toast(_T("hn_choose_a_room"));
          return;
        }
        hwAdvance();
      })
    );
  });
}

function hmwChosen() {
  return Object.keys(HW.devices).filter(function (k) {
    return HW.devices[k];
  });
}

function hmwDevicesPage(b) {
  if (!hwOpen(b, "hue-mw-devices")) return;
  hmLoad(b, ["rooms", "zones", "motion_areas"], function (box) {
    var list = hmwDevicesOf(HW.group),
      used = hmwUsed();
    box.appendChild(hmTitle("motion", _T("hmw_choose_devices")));
    hwHint(box, _T("hmw_choose_devices_hint"));
    /* The room's devices as tiles in a card of their own, each with its round check, as in the app. */
    var card = mk("div", "mwcard", "<div class='mwc-h'><b></b><i></i></div>"),
      tiles = mk("div", "hpk-tiles mwtiles");
    card.querySelector("b").textContent = HW.group.name;
    card.querySelector("i").textContent = cntS(hmwChosen().length, _T("hmw_device_selected"), _T("hmw_devices_selected"));
    list.forEach(function (c) {
      var tile = mk("div", "hpk-tile", "<div class='hpk-top'><span class='hpk-ic'></span><b></b></div><div class='hpk-strip'></div>"),
        on = !!HW.devices[c.id],
        mark = mk("span", "hpk-ck" + (on ? " on" : ""));
      if (on) mark.innerHTML = svg("check");
      var icon = hpHueLightIcon(c.id);
      tile.querySelector(".hpk-ic").innerHTML = svg(icon);
      tile.querySelector("b").textContent = c.name;
      tile.querySelector(".hpk-strip").appendChild(mark);
      tile.addEventListener("click", function () {
        if (used[c.id]) {
          toast(_T("hmw_in_use_hint"));
          return;
        }
        if (!HW.devices[c.id] && hmwChosen().length >= 4) {
          toast(_T("hmw_three_or_four"));
          return;
        }
        HW.devices[c.id] = !HW.devices[c.id];
        refresh();
      });
      tiles.appendChild(tile);
    });
    card.appendChild(tiles);
    box.appendChild(card);
    box.appendChild(
      hwNext(null, function () {
        var n = hmwChosen().length;
        if (n < 3 || n > 4) {
          toast(_T("hmw_three_or_four"));
          return;
        }
        hwAdvance();
      })
    );
  });
}

/* "Leave the area" was read: the area is made on the bridge with the name it will be called until it is named, and switched on, which calibrates it. Nobody may be in the room for about 20 seconds. */
function hmwStartCalibration() {
  var before = {};
  hmMotionAreas().forEach(function (x) {
    before[x.id] = 1;
  });
  var made = HW.areaId
    ? Promise.resolve()
    : hpCall("hue_plus", "create_motion_area", { name: HW.name, group: HW.group.id, group_type: "room", lights: hmwChosen() }).then(function () {
        return hueplus.resources(["motion_areas", "automations"]).then(function (r) {
          HM.motion_areas = r.motion_areas;
          HM.automations = r.automations;
          var area = ((r.motion_areas || {}).areas || []).filter(function (x) {
            return !before[x.id];
          })[0];
          if (!area) throw new Error("not found");
          HW.areaId = area.id;
        });
      });
  made
    .then(function () {
      return hpCall("hue_plus", "set_motion_area", { area: HW.areaId, enabled: true });
    })
    .then(
      function () {
        HW.calibrationStart = Date.now();
        hwPush("hue-mw-calibrating");
      },
      function () {
        toast(_T("hmw_couldn_t_create_the_area"));
      }
    );
}

/* The bridge calls the area healthy once its devices have measured the room. */
function hmwCalibrated(x) {
  return !!x && x.health === "healthy" && (x.participants || []).every(function (p) {
    return !p.status || p.status.health === "healthy";
  });
}

var HMW_CALIBRATION_SECONDS = 20;
var HMW_CALIBRATION_GIVE_UP_SECONDS = 120;

/* "Calibrating area…": a count down while the bridge is asked every two seconds; when the area is healthy the wizard goes on to the name. */
function hmwCalibratingPage(b) {
  if (!hwOpen(b, "hue-mw-calibrating")) return;
  hmwShowArt(b, "plain");
  b.appendChild(hmTitle("motion", _T("hmw_calibrating_area")));
  hwHint(b, _T("hmw_calibrating_hint"));
  var status = hmRow({
      title: function () {
        var left = HMW_CALIBRATION_SECONDS - Math.floor((Date.now() - HW.calibrationStart) / 1000);
        return left > 0 ? cntS(left, _T("hmw_second_to_go"), _T("hmw_seconds_to_go")) : _T("hmw_almost_done");
      },
    }),
    box = hmGroup([status]),
    stopped = false,
    timer = null;
  box.classList.add("calbar");
  b.appendChild(box);
  function leave() {
    stopped = true;
    clearInterval(timer);
  }
  function check() {
    if (stopped || !b.isConnected) return leave();
    refresh();
    if (Date.now() - HW.calibrationStart > HMW_CALIBRATION_GIVE_UP_SECONDS * 1000) {
      leave();
      b.appendChild(hmCallout(_T("hmw_calibration_didn_t_finish")));
      b.appendChild(
        hmActions([
          hmButton(_T("hmw_try_again"), "primary", function () {
            popBack();
          }),
        ])
      );
      return;
    }
    hueplus.resources(["motion_areas"]).then(function (r) {
      if (stopped) return;
      HM.motion_areas = r.motion_areas;
      var x = hmMotionArea1(HW.areaId);
      if (hmwCalibrated(x) && Date.now() - HW.calibrationStart > HMW_CALIBRATION_SECONDS * 1000 - 5000) {
        leave();
        HW.depth--;
        popBack();
        hwPush("hue-wz-name");
      }
    });
  }
  timer = setInterval(check, 2000);
}

/* The area exists and is calibrated: if it was given a name other than the one it was made with, it is renamed, then the wizard goes on. */
function hmwRename1() {
  var d = HW,
    area = hmMotionArea1(d.areaId);
  if (area && area.name === d.name) {
    hwAdvance();
    return;
  }
  hpCall("hue_plus", "set_motion_area", { area: d.areaId, name: d.name }).then(
    function () {
      if (area) area.name = d.name;
      hwAdvance();
    },
    function () {
      toast(_T("hmw_couldn_t_save"));
    }
  );
}

/* The scenes of the rooms (or the zone) the area controls, by name, for the Hue app's default times. */
function hmwDefaultSlots() {
  var scenes = hmList("scenes"),
    ids = HW.groups.map(function (g) {
      return g.id;
    }),
    here = scenes.filter(function (s) {
      return ids.indexOf(s.group_id) >= 0;
    }),
    out = [];
  HMW_DEFAULTS.forEach(function (d) {
    var s = here.filter(function (x) {
      return String(x.name).toLowerCase() === d[1].toLowerCase();
    })[0];
    if (s) out.push({ sun: null, offset: 0, time: d[0], scene: s.id, off: d[2] });
  });
  return out.length === HMW_DEFAULTS.length ? out : [];
}

/* "What should your MotionAware area do?": the app offers three; here the bridge can do the first (the other two are a sensor group, and alerts that are a Signify subscription). */
function hmwChoicePage(b) {
  if (!hwOpen(b, "hue-mw-choice")) return;
  b.appendChild(hmTitle("motion", _T("hmw_what_should_your_area_do")));
  b.appendChild(
    hmGroup([
      hmRow({
        icon: "lamp",
        radio: true,
        radioend: true,
        title: _T("hmw_control_lights"),
        sub: _T("hmw_control_lights_sub"),
        check: function () {
          return !!HW.controlLights;
        },
        tap: function () {
          HW.controlLights = true;
          refresh();
        },
      }),
    ])
  );
  hwHint(b, _T("hmw_choice_footer"));
  b.appendChild(
    hwNext(null, function () {
      if (!HW.controlLights) {
        toast(_T("hmw_choose_what_it_does"));
        return;
      }
      hwAdvance();
    })
  );
}

function hmwGroupsPage(b) {
  if (!hwOpen(b, "hue-mw-groups")) return;
  hmLoad(b, ["rooms", "zones", "scenes"], function (box, r) {
    if (!HW.groups.length) HW.groups = [{ id: HW.group.id, type: "room" }];
    var groups = hwGroups(r),
      has = function (g) {
        return HW.groups.some(function (x) {
          return x.id === g.id;
        });
      };
    box.appendChild(hmTitle("lamp", _T("hmw_which_lights")));
    hwHint(box, _T("hmw_which_lights_hint"));
    hwGroupRows(box, groups, has, function (g) {
      if (has(g)) {
        HW.groups = HW.groups.filter(function (x) {
          return x.id !== g.id;
        });
        return;
      }
      var zone = g.type === "zone" || HW.groups.some(function (x) { return x.type === "zone"; });
      if (zone) HW.groups = [{ id: g.id, type: g.type }];
      else if (HW.groups.length >= 3) toast(_T("hmw_three_rooms"));
      else HW.groups.push({ id: g.id, type: g.type });
 }, true);
    box.appendChild(
      hwNext(null, function () {
        if (!HW.groups.length) {
          toast(_T("hn_choose_a_room"));
          return;
        }
        HW.slots = hmwDefaultSlots();
        hwAdvance();
      })
    );
  });
}

/* "Success!": what the area will do, the Hue app's way of saying it, with Customize and Done. */
function hmwDonePage(b) {
  if (!hwOpen(b, "hue-mw-done")) return;
  b.appendChild(hmTitle("check", _T("hmw_success")));
  hwHint(b, _T("hmw_default_settings"));
  b.appendChild(hmwSlotRows(true));
  if (!HW.slots.length) b.appendChild(hmCallout(_T("hmw_no_default_scenes")));
  b.appendChild(
    hmActions([
      hmButton(_T("hmw_customize"), "ghost", function () {
        hmwOpenSlots(HW.areaId);
      }),
      hmButton(_T("hm_done"), "primary", function () {
        if (!HW.slots.length) {
          toast(_T("hmw_add_a_time"));
          return;
        }
        HW.finish();
      }),
    ])
  );
}

/* ---- what an area does: the times, as rows ---- */

function hmwSceneName(id) {
  var s = hmList("scenes").filter(function (x) {
    return x.id === id;
  })[0];
  return s ? s.name : "";
}

/* A slot starts at a time of day, or at sunrise or sunset shifted by some minutes. */
function hmwSunText(sun, offset) {
  var n = Math.abs(offset || 0);
  if (!n) return _T("hw_" + sun);
  return n + " " + _T("hm_min") + " " + _T(offset < 0 ? "hmw_before" : "hmw_after") + " " + _T("hw_" + sun).toLowerCase();
}

function hmwStartText(s) {
  return s.sun ? hmwSunText(s.sun, s.offset) : s.time;
}

/* Where a slot falls in the day, to put them in order (sunrise and sunset count as 06:00 and 18:00 here, as on the bridge's side). */
function hmwOrder(s) {
  if (!s.sun) return Number(s.time.slice(0, 2)) * 60 + Number(s.time.slice(3, 5));
  return (s.sun === "sunrise" ? 360 : 1080) + (s.offset || 0);
}

function hmwSorted() {
  return HW.slots.slice().sort(function (a, b) {
    return hmwOrder(a) - hmwOrder(b);
  });
}

/* One row for each time: from when to when, the scene (or no lights), the minutes without motion before the lights go off. `plain` rows are not pressable. */
/* The picture of a scene at the end of a row: its colours as a round swatch. */
function hmwSceneDisc(sceneId) {
  var scene = hmList("scenes").filter(function (x) {
      return x.id === sceneId;
    })[0],
    cols = ((scene && scene.colours) || []).map(function (c) {
      return typeof window.hpColourCss === "function" ? window.hpColourCss(c) : "#f9d27a";
    });
  return !cols.length ? "#f9d27a" : cols.length === 1 ? cols[0] : "conic-gradient(" + cols.concat(cols[0]).join(",") + ")";
}

function hmwSlotRows(plain) {
  var sorted = hmwSorted();
  return hmGroup(
    sorted.map(function (s, i) {
      var to = sorted[(i + 1) % sorted.length];
      return hmRow({
        icon: "clock",
        title: hmwStartText(s) + " – " + hmwStartText(to),
        sub: (s.scene ? hmwSceneName(s.scene) : _T("hmw_no_lights")) + (s.scene && s.off ? " · " + hwMinutesText(s.off) : ""),
        tap: plain
          ? null
          : function () {
              HW.edit = HW.slots.indexOf(s);
              showPopup("hue-mslot", true);
              HW.depth++;
            },
      });
    })
  );
}

/* The area's times from its automation on the bridge: the scene each time recalls and the minutes before the lights go off. */
function hmwAutomationOf(areaId) {
  return hmList("automations").filter(function (a) {
    return ((a.configuration || {}).source || {}).rid === areaId;
  })[0];
}

function hmwSlotsFrom(a) {
  return (((a.configuration || {}).when || {}).timeslots || []).map(function (t) {
    var start = t.start_time || {},
      tm = start.time || {},
      action = (((t.on_motion || {}).recall_single || [])[0] || {}).action,
      slot = {
        sun: start.type === "sunrise" || start.type === "sunset" ? start.type : null,
        offset: (start.offset || {}).minutes || 0,
        time: tm.hour === undefined ? "" : String(tm.hour).padStart(2, "0") + ":" + String(tm.minute).padStart(2, "0"),
        scene: (action && action.recall && action.recall.rid) || "",
        off: ((t.on_no_motion || {}).after || {}).minutes || 0,
      };
    return slot;
  });
}

function hmwStartSlots(areaId) {
  var a = hmwAutomationOf(areaId),
    c = (a && a.configuration) || {};
  hwBegin({
    kind: "mslots",
    icon: "clock",
    areaId: areaId,
    steps: [],
    groups: (c.where || []).length
      ? c.where.map(function (w) {
          return { id: w.group.rid, type: w.group.rtype };
        })
      : hmwDefaultGroup(areaId),
    slots: a ? hmwSlotsFrom(a) : [],
    dark: ((c.settings || {}).daylight_sensitivity || {}).dark_threshold,
    finish: hmwSetLights,
  });
}

/* The wizard's Customize opens the times it is holding. */
function hmwOpenSlots(areaId) {
  showPopup("hue-mslots:" + areaId, true);
  HW.depth++;
}

/* The page of the times. From an area's page it starts from what the bridge holds (the area page drops edits that were walked away from); from the wizard it shows the wizard's own. */
function hmwSlotsPage(b, id) {
  hmBox(b);
  hmLoad(b, ["scenes", "automations", "rooms", "zones"], function (box) {
    if (!HW || (HW.kind !== "motion" && !(HW.kind === "mslots" && HW.areaId === id))) {
      hmwStartSlots(id);
      HW.depth = 1;
    }
    box.appendChild(hmTitle("clock", _T("hmw_control_lights")));
    hwHint(box, _T("hmw_control_lights_hint"));
    box.appendChild(hmwSlotRows(false));
    if (HW.slots.length < 10)
      box.appendChild(
        hmGroup([
          hmRow({
            icon: "plus",
            title: _T("hm_add_a_time"),
            tap: function () {
              HW.edit = HW.slots.length;
              showPopup("hue-mslot", true);
              HW.depth++;
            },
          }),
        ])
      );
    box.appendChild(
      hmActions([
        hmButton(_T("hm_done"), "primary", function () {
          if (!HW.slots.length) {
            toast(_T("hmw_add_a_time"));
            return;
          }
          if (HW.kind === "mslots") HW.finish();
          else {
            HW.depth--;
            popBack();
          }
        }),
      ])
    );
  });
}

/* An area with no automation yet controls the lights of its own room. */
function hmwDefaultGroup(areaId) {
  var x = hmMotionArea1(areaId);
  return x && x.group ? [{ id: x.group.rid, type: x.group.rtype }] : [];
}

var HMW_OFFSETS = [-60, -30, -15, 0, 15, 30, 60];

function hmwSlotPage(b) {
  hmBox(b);
  if (!HW || HW.edit === undefined) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var isNew = HW.edit >= HW.slots.length,
    cur = isNew ? { sun: null, offset: 0, time: "12:00", scene: "", off: 10 } : Object.assign({}, HW.slots[HW.edit]),
    ids = HW.groups.map(function (g) {
      return g.id;
    }),
    scenes = hmList("scenes").filter(function (s) {
      return ids.indexOf(s.group_id) >= 0;
    });
  b.appendChild(hmLabel(_T("hmw_starts")));
  b.appendChild(
    hmGroup(
      [["", "hw_at_a_specific_time"], ["sunrise", "hw_sunrise"], ["sunset", "hw_sunset"]].map(function (t) {
        return hmRow({
          title: _T(t[1]),
          check: function () {
            return (cur.sun || "") === t[0];
          },
          tap: function () {
            if (t[0] && !hwHasLocation()) {
              toast(_T("hw_sun_needs_home_location"));
              return;
            }
            cur.sun = t[0] || null;
            refresh();
            hmwShowStart();
          },
        });
      })
    )
  );
  var timeBox = mk("div"),
    sunBox = mk("div");
  b.appendChild(timeBox);
  b.appendChild(sunBox);
  timeBox.appendChild(hmGroup([hwTimeRow(_T("time"), function () { return cur.time; }, function (v) { cur.time = v; })]));
  sunBox.appendChild(hmLabel(_T("hmw_shifted_by")));
  sunBox.appendChild(hmChips(HMW_OFFSETS, function () { return cur.offset; }, function (v) { cur.offset = v; }, function (v) { return v ? (v > 0 ? "+" : "−") + Math.abs(v) : "0"; }));
  function hmwShowStart() {
    timeBox.style.display = cur.sun ? "none" : "";
    sunBox.style.display = cur.sun ? "" : "none";
  }
  hmwShowStart();
  b.appendChild(hmLabel(_T("hm_scene")));
  b.appendChild(
    hmGroup(
      [{ id: "", name: _T("hmw_dont_trigger_lights") }].concat(scenes).map(function (s) {
        return hmRow({
          icon: s.id ? "scene" : "power",
          title: s.name,
          check: function () {
            return cur.scene === s.id;
          },
          tap: function () {
            cur.scene = s.id;
            refresh();
          },
        });
      })
    )
  );
  b.appendChild(hmLabel(_T("hmw_lights_off_after")));
  b.appendChild(hmChips([0, 5, 10, 15, 30, 60], function () { return cur.off; }, function (v) { cur.off = v; }, function (v) { return v ? hwMinutesText(v) : _T("hmw_stay_on"); }));
  var actions = [
    hmButton(_T("hm_done"), "primary", function () {
      if (!cur.sun && !/^\d\d:\d\d$/.test(cur.time)) {
        toast(_T("hm_pick_a_time"));
        return;
      }
      var clash = HW.slots.some(function (s, i) {
        return i !== HW.edit && hmwStartText(s) === hmwStartText(cur);
      });
      if (clash) {
        toast(_T("hm_two_times_cannot_be_the_same"));
        return;
      }
      if (isNew) HW.slots.push(cur);
      else HW.slots[HW.edit] = cur;
      HW.depth--;
      popBack();
    }),
  ];
  if (!isNew && HW.slots.length > 1)
    actions.push(
      hmButton(_T("hm_remove_this_time"), "danger", function () {
        HW.slots.splice(HW.edit, 1);
        HW.depth--;
        popBack();
      })
    );
  b.appendChild(hmActions(actions));
}

/* Writes what the area does to the bridge. At the end of the wizard it goes back to the list of areas; from an area's own page, back to the area. */
function hmwSetLights() {
  var d = HW,
    body = {
      area: d.areaId,
      groups: d.groups.map(function (g) {
        return g.id;
      }),
      slots: d.slots.map(function (s) {
        var slot = s.sun ? { sun: s.sun } : { time: s.time };
        if (s.sun && s.offset) slot.offset_minutes = s.offset;
        if (s.scene) slot.scene = s.scene;
        if (s.scene && s.off) slot.off_after_minutes = s.off;
        return slot;
      }),
    };
  if (d.dark !== null && d.dark !== undefined) body.dark_threshold = d.dark;
  hpCall("hue_plus", "set_motion_area_lights", body).then(
    function () {
      HM_READY = false;
      hwLeave();
      hmEnsure();
    },
    function () {
      toast(_T("hmw_couldn_t_save"));
    }
  );
}

/* ---- an area that exists ---- */

function hmwHealthText(x) {
  return _T("hmw_health_" + (x.health || "unknown"));
}

function hmwService(x) {
  var id = ((x.services || []).filter(function (s) { return s.rtype === "convenience_area_motion"; })[0] || {}).rid;
  return ((HM.motion_areas || {}).services || []).filter(function (s) { return s.id === id; })[0];
}

function hmMotionArea(b, id) {
  hmBox(b);
  hmGuard(hmdKey("marea", id));
  if (HW && HW.kind === "mslots") HW = null;
  HMW_DAY = null;
  var key = hmdKey("marea", id);
  hmLoad(b, ["motion_areas", "automations", "scenes", "rooms", "zones"], function (box) {
    var x = hmMotionArea1(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var name = function () {
        return hmdValue(key, "name", x.name || id);
      },
      enabled = function () {
        return hmdValue(key, "enabled", !!x.enabled);
      },
      svc = hmwService(x),
      level = function () {
        return hmdValue(key, "sensitivity", svc && svc.sensitivity ? svc.sensitivity.sensitivity : 0);
      },
      a = hmwAutomationOf(id);
    var title = hmTitle("motion", name),
      pen = mk("button", "hm-pen", svg("edit"));
    box.appendChild(title);
    /* The name is changed with the pencil by it, as in the Hue app. */
    pen.type = "button";
    pen.setAttribute("aria-label", _T("hmw_name"));
    pen.addEventListener("click", function () {
      showPopup("hue-mname:" + id, true);
    });
    title.appendChild(pen);
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("hm_enabled"),
          toggle: {
            get: enabled,
            set: function () {
              hmdStage(key, "enabled", !enabled(), !!x.enabled);
              refresh();
            },
          },
        }),
        hmInfo(_T("hm_status"), function () {
          return hmwHealthText(x);
        }),
      ])
    );
    /* What the area does: each time with the scene it recalls, a tap opens them to be changed. */
    var slots = a ? hmwSlotsFrom(a) : [];
    box.appendChild(
      hmGroup(
        slots.length
          ? slots.map(function (sl, i) {
              var to = slots[(i + 1) % slots.length];
              return hmRow({
                title: hmwStartText(sl),
                sub: _T("hmw_until") + " " + hmwStartText(to),
                val: (sl.scene ? hmwSceneName(sl.scene) : _T("hmw_no_lights")) + (sl.scene && sl.off ? " · " + hwMinutesText(sl.off) : ""),
                disc: sl.scene ? hmwSceneDisc(sl.scene) : null,
                tap: "hue-mslots:" + id,
              });
            })
          : [
              hmRow({
                icon: "lamp",
                title: _T("hmw_control_lights"),
                sub: _T("hmw_nothing_set"),
                tap: "hue-mslots:" + id,
              }),
            ]
      )
    );
    box.appendChild(hmLabel(_T("hmw_general_settings")));
    box.appendChild(
      hmGroup([
        hmRow({
          icon: "motion",
          title: _T("hmw_motion_sensitive_devices"),
          sub: function () {
            return cntS(hmdValue(key, "lights", hmwOwners(x)).length, _T("hm_light"), _T("hm_lights"));
          },
          tap: "hue-mdev:" + id,
        }),
        svc && svc.sensitivity
          ? hmRow({
              icon: "walk",
              title: _T("hmw_motion_sensitivity"),
              sub: function () {
                return hmwLevelText(level(), svc.sensitivity.sensitivity_max);
              },
              tap: "hue-msens:" + id,
            })
          : null,
        a
          ? hmRow({
              icon: "bright",
              title: _T("hmw_daylight_settings"),
              sub: hmwDaylightOn(hmwSlotsFrom(a)) ? _T("hmw_sunrise_sunset") : _T("hmw_disabled"),
              tap: "hue-mday:" + id,
            })
          : null,
      ])
    );
    box.appendChild(
      hmActions([
        hmButton(_T("hm_delete"), "danger", function () {
          confirmDlg(_T("delete_this_motion_area"), function () {
            hmdDiscard(key);
            call("hue_plus", "delete_motion_area", { area: x.id, confirm: true });
            HM_READY = false;
            closeLayer();
            hmEnsure();
          });
        }),
      ])
    );
  });
}

/* The levels the bridge offers are 0 to its maximum; five of them (the bridge it was tried on) are the app's Very low, Low, Medium, High and Very high. Two or three are low and high (and medium); other counts have no names of their own. */
function hmwLevelText(v, max) {
  if (max === 1) return [_T("hmw_low"), _T("hmw_high")][v];
  if (max === 2) return [_T("hmw_low"), _T("hmw_medium"), _T("hmw_high")][v];
  if (max === 4) return [_T("hmw_very_low"), _T("hmw_low"), _T("hmw_medium"), _T("hmw_high"), _T("hmw_very_high")][v];
  return _T("hmw_level") + " " + v;
}

function hmwRename(b, id) {
  hmBox(b);
  var key = hmdKey("marea", id),
    x = hmMotionArea1(id);
  hmGuard(key, true);
  if (!x) {
    b.appendChild(hmCallout(_T("nothing_found")));
    return;
  }
  var w = mk("div", "sqw pane"),
    inp = mk("input", "sq");
  inp.type = "text";
  inp.maxLength = 32;
  inp.value = hmdValue(key, "name", x.name || "");
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(
    hmActions([
      hmButton(_T("hm_done"), "primary", function () {
        var v = inp.value.trim();
        if (!v) {
          toast(_T("hw_give_it_a_name"));
          return;
        }
        hmdStage(key, "name", v, x.name);
        popBack();
      }),
    ])
  );
}

/* The devices of an area: the owners of its participants (the candidates are keyed by the device they belong to). */
function hmwOwners(x) {
  var owner = {};
  ((HM.motion_areas || {}).candidates || []).forEach(function (c) {
    owner[c.id] = (c.owner || {}).rid;
  });
  return (x.participants || []).map(function (p) {
    return owner[p.resource.rid];
  });
}

/* The devices an area can use: those of its room that the bridge offers, plus the ones it already has. */
function hmwEligible(x) {
  var owners = hmwCandidates(),
    room = hmList("rooms").filter(function (g) {
      return g.id === (x.group || {}).rid;
    })[0],
    have = hmwOwners(x),
    names = {};
  hmList("devices").forEach(function (d) {
    names[d.id] = d.name;
  });
  var ids = (room ? room.children.map(function (c) { return c.id; }) : Object.keys(owners)).filter(function (d) {
    return owners[d];
  });
  have.forEach(function (d) {
    if (ids.indexOf(d) < 0) ids.push(d);
  });
  return ids.map(function (d) {
    return { id: d, name: names[d] || d };
  });
}

/* Which devices the area has: three or four, chosen on this page and kept in the area's draft until it is saved. */
function hmwDevices(b, id) {
  hmBox(b);
  var key = hmdKey("marea", id);
  hmGuard(key, true);
  hmLoad(b, ["motion_areas", "devices", "rooms"], function (box) {
    var x = hmMotionArea1(id);
    if (!x) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var actual = hmwOwners(x).slice().sort(),
      chosen = hmdValue(key, "lights", actual).slice();
    hwHint(box, _T("hmw_choose_devices_hint"));
    box.appendChild(
      hmGroup(
        hmwEligible(x).map(function (c) {
          return hmRow({
            icon: "lamp",
            title: c.name,
            check: function () {
              return chosen.indexOf(c.id) >= 0;
            },
            tap: function () {
              var at = chosen.indexOf(c.id);
              if (at >= 0) chosen.splice(at, 1);
              else if (chosen.length >= 4) {
                toast(_T("hmw_three_or_four"));
                return;
              } else chosen.push(c.id);
              refresh();
            },
          });
        })
      )
    );
    box.appendChild(
      hmActions([
        hmButton(_T("hm_done"), "primary", function () {
          if (chosen.length < 3 || chosen.length > 4) {
            toast(_T("hmw_three_or_four"));
            return;
          }
          hmdStage(key, "lights", chosen.slice().sort(), actual);
          popBack();
        }),
      ])
    );
  });
}

function hmwSensitivity(b, id) {
  hmBox(b);
  var key = hmdKey("marea", id);
  hmGuard(key, true);
  hmLoad(b, ["motion_areas"], function (box) {
    var x = hmMotionArea1(id),
      svc = x && hmwService(x);
    if (!svc || !svc.sensitivity) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    var max = svc.sensitivity.sensitivity_max || 0,
      levels = [];
    for (var i = 0; i <= max; i++) levels.push(i);
    box.appendChild(
      hmGroup(
        levels.map(function (v) {
          return hmRow({
            title: hmwLevelText(v, max),
            check: function () {
              return hmdValue(key, "sensitivity", svc.sensitivity.sensitivity) === v;
            },
            tap: function () {
              hmdStage(key, "sensitivity", v, svc.sensitivity.sensitivity);
              popBack();
            },
          });
        })
      )
    );
  });
}

/* Whether the area is left dark by day: a time that starts at sunrise and triggers no lights. */
function hmwDaylightOn(slots) {
  return slots.some(function (s) {
    return s.sun === "sunrise" && !s.scene;
  });
}

/* Turns "only when it's dark" on or off in the times of the area. On: the times of the day (between sunrise and sunset) are replaced by one that starts at sunset with the scene the evening had,
   and a time that starts at sunrise and triggers no lights. Off: those two are removed. */
function hmwApplyDaylight(on, startOffset, stopOffset) {
  var timed = HW.slots.filter(function (s) {
    return !s.sun;
  });
  if (!on) {
    if (!timed.length) return false;
    HW.slots = timed;
    return true;
  }
  var sunrise = 360 + stopOffset,
    sunset = 1080 + startOffset,
    day = timed
      .filter(function (s) {
        return hmwOrder(s) > sunrise && hmwOrder(s) < sunset;
      })
      .sort(function (a, b) {
        return hmwOrder(a) - hmwOrder(b);
      }),
    rest = timed.filter(function (s) {
      return day.indexOf(s) < 0;
    }),
    basis = day.length ? day[day.length - 1] : rest.slice().sort(function (a, b) { return hmwOrder(a) - hmwOrder(b); })[0];
  if (!basis || !basis.scene) return false;
  HW.slots = rest.concat([
    { sun: "sunset", offset: startOffset, time: "", scene: basis.scene, off: basis.off },
    { sun: "sunrise", offset: stopOffset, time: "", scene: "", off: 0 },
  ]);
  return true;
}

/* The daylight choice being made, kept while a page that picks minutes is open on top of it; the area's page drops it. */
var HMW_DAY = null;

function hmwDaylight(b, id) {
  hmBox(b);
  hmLoad(b, ["automations", "scenes", "home_and_away"], function (box) {
    var a = hmwAutomationOf(id);
    if (!a) {
      box.appendChild(hmCallout(_T("nothing_found")));
      return;
    }
    if (!HMW_DAY || HMW_DAY.id !== id) {
      var slots = hmwSlotsFrom(a),
        sunsetSlot = slots.filter(function (s) { return s.sun === "sunset"; })[0],
        sunriseSlot = slots.filter(function (s) { return s.sun === "sunrise" && !s.scene; })[0];
      HMW_DAY = { id: id, st: { on: hmwDaylightOn(slots), start: sunsetSlot ? sunsetSlot.offset : 0, stop: sunriseSlot ? sunriseSlot.offset : 0 } };
    }
    var st = HMW_DAY.st;
    hwHint(box, _T("hmw_daylight_hint"));
    box.appendChild(
      hmGroup(
        [[false, "hmw_disabled"], [true, "hmw_sunrise_sunset"]].map(function (t) {
          return hmRow({
            title: _T(t[1]),
            check: function () {
              return st.on === t[0];
            },
            tap: function () {
              if (t[0] && !hwHasLocation()) {
                toast(_T("hw_sun_needs_home_location"));
                return;
              }
              st.on = t[0];
              refresh();
              show();
            },
          });
        })
      )
    );
    var more = mk("div");
    box.appendChild(more);
    function show() {
      more.innerHTML = "";
      if (!st.on) return;
      [["start", "hmw_start_triggering", "sunset"], ["stop", "hmw_stop_triggering", "sunrise"]].forEach(function (t) {
        more.appendChild(hmLabel(_T(t[1])));
        more.appendChild(
          hmGroup([
            hmRow({
              title: _T("hmw_when_x"),
              val: function () {
                return hmwSunText(t[2], st[t[0]]);
              },
              tap: function () {
                hmwPickOffset(st, t[0], t[2]);
              },
            }),
          ])
        );
      });
      refresh();
    }
    show();
    box.appendChild(
      hmActions([
        hmButton(_T("hm_done"), "primary", function () {
          hmwStartSlots(id);
          HW.depth = 1;
          if (!hmwApplyDaylight(st.on, st.start, st.stop)) {
            toast(_T("hmw_add_a_time_with_a_scene"));
            return;
          }
          HW.finish();
        }),
      ])
    );
  });
}

/* The minutes before or after sunrise or sunset, chosen on a page of their own. */
function hmwPickOffset(st, key, sun) {
  hwBegin({ kind: "pick-holder", steps: [], depth: 0 });
  hwChoose({
    options: HMW_OFFSETS.map(function (v) {
      return { value: v, title: hmwSunText(sun, v) };
    }),
    get: function () {
      return st[key];
    },
    set: function (v) {
      st[key] = v;
    },
  });
}

HP_PAGES["hue-mw-intro"] = ["hmw_create_a_motionaware_area", "motion", hmwInfo("hue-mw-intro", "hmw_create_a_motionaware_area", ["hmw_intro_1", "hmw_intro_2"], "hmw_create_area", null, "cone")];
HP_PAGES["hue-mw-tip1"] = ["hmw_before_you_choose_devices", "motion", hmwInfo("hue-mw-tip1", "hmw_before_you_choose_devices", ["hmw_tip1_1"], null, null, "heat")];
HP_PAGES["hue-mw-tip2"] = ["hmw_before_you_choose_devices", "motion", hmwInfo("hue-mw-tip2", "hmw_before_you_choose_devices", ["hmw_tip2_1", "hmw_tip2_2"], null, null, "heat")];
HP_PAGES["hue-mw-tip3"] = ["hmw_before_you_choose_devices", "motion", hmwInfo("hue-mw-tip3", "hmw_before_you_choose_devices", ["hmw_tip3_1", "hmw_tip3_2"], null, null, "heat")];
HP_PAGES["hue-mw-where"] = ["hmw_create_a_motionaware_area", "motion", hmwWherePage];
HP_PAGES["hue-mw-devices"] = ["hmw_choose_devices", "motion", hmwDevicesPage];
HP_PAGES["hue-mw-leave"] = ["hmw_leave_the_area", "motion", hmwInfo("hue-mw-leave", "hmw_leave_the_area", ["hmw_leave_hint"], null, hmwStartCalibration, "arrow")];
HP_PAGES["hue-mw-calibrating"] = ["hmw_calibrating_area", "motion", hmwCalibratingPage];
HP_PAGES["hue-mw-created"] = ["hmw_area_created", "motion", hmwInfo("hue-mw-created", "hmw_area_created", ["hmw_area_created_sub"], null, null, "cone")];
HP_PAGES["hue-mw-choice"] = ["hmw_what_should_your_area_do", "motion", hmwChoicePage];
HP_PAGES["hue-mw-groups"] = ["hmw_which_lights", "lamp", hmwGroupsPage];
HP_PAGES["hue-mw-done"] = ["hmw_success", "check", hmwDonePage];
HP_PAGES["hue-mslots"] = ["hmw_control_lights", "clock", hmwSlotsPage];
HP_PAGES["hue-mslot"] = ["hm_time_title", "clock", hmwSlotPage];
HP_PAGES["hue-mname"] = ["hmw_name", "edit", hmwRename];
HP_PAGES["hue-mdev"] = ["hmw_motion_sensitive_devices", "motion", hmwDevices];
HP_PAGES["hue-msens"] = ["hmw_motion_sensitivity", "walk", hmwSensitivity];
HP_PAGES["hue-mday"] = ["hmw_daylight_settings", "bright", hmwDaylight];
HP_PAGES["hue-marea"] = ["app_edit_area", "motion", hmMotionArea];

/* Rooms and zones, and the settings of the bridge itself that the Hue app lets you change: a room holds devices (a device is in one room), a zone holds lights (a light can be in several);
 the bridge's name and its Zigbee channel. The pages use the same pieces as the other wizards (huewizard.js). */

/* The devices a room can hold: every device of the bridge except the bridge itself. A zone can hold any light. */
function hrwMembers(type) {
  if (type === "zone")
    return hueplus.lights(H()).map(function (id) {
      return { id: A(id).hue_light_id, name: hpName(id) };
    });
  return hmList("devices")
    .filter(function (d) {
      return (d.services || []).indexOf("bridge") < 0;
    })
    .map(function (d) {
      return { id: d.id, name: d.name };
    });
}

function hrwStart(type, g) {
  var members = {};
  if (g)
    g.children.forEach(function (c) {
      members[c.id] = true;
    });
  hwBegin({ kind: "group", type: type, id: g ? g.id : null, name: g ? g.name : "", members: members, icon: type === "zone" ? "target" : "home" });
  HW.depth = 1;
  showPopup("hue-group", true);
}

function hrwList(b) {
  hmBox(b);
  hmLoad(b, ["rooms", "zones"], function (box, r) {
    var groups = hwGroups(r);
    [["room", "hn_rooms", "home", "hrw_create_a_room"], ["zone", "hn_zones", "target", "hrw_create_a_zone"]].forEach(function (t) {
      var list = groups.filter(function (g) {
        return g.type === t[0];
      });
      box.appendChild(hmLabel(_T(t[1])));
      box.appendChild(
        hmGroup(
          list
            .map(function (g) {
              return hmRow({
                icon: t[2],
                title: g.name,
                sub: cntS(g.lights.length, _T("hm_light"), _T("hm_lights")),
                tap: function () {
                  hrwStart(t[0], g);
                },
              });
            })
            .concat([
              hmRow({
                icon: "plus",
                title: _T(t[3]),
                tap: function () {
                  hrwStart(t[0], null);
                },
              }),
            ])
        )
      );
    });
  });
}

/* The icon types the bridge knows for a room or zone, each with the picture the panel draws for it. */
var HRW_ICONS = [
  ["living_room", "sofa"], ["bedroom", "bed"], ["kitchen", "kitchen"], ["dining", "dining"], ["bathroom", "drop"], ["office", "computer"], ["kids_bedroom", "bedsingle"], ["guest_room", "bed"],
  ["nursery", "bedsingle"], ["hallway", "door"], ["front_door", "door"], ["staircase", "stairs"], ["toilet", "drop"], ["lounge", "sofa"], ["tv", "tv"], ["recreation", "tv"], ["man_cave", "tv"],
  ["computer", "computer"], ["studio", "lamp"], ["music", "speaker"], ["reading", "lamp"], ["gym", "walk"], ["closet", "closet"], ["storage", "closet"], ["laundry_room", "drop"],
  ["garage", "car"], ["driveway", "car"], ["carport", "car"], ["garden", "tree"], ["terrace", "tree"], ["balcony", "tree"], ["porch", "tree"], ["barbecue", "tree"], ["pool", "drop"],
  ["home", "home"], ["downstairs", "stairs"], ["upstairs", "stairs"], ["top_floor", "stairs"], ["attic", "home"], ["other", "target"],
];

function hrwIconOf(archetype) {
  var hit = HRW_ICONS.filter(function (x) {
    return x[0] === archetype;
  })[0];
  return hit ? hit[1] : "home";
}

function hrwGroupNow() {
  return hmList(HW.type === "zone" ? "zones" : "rooms").filter(function (g) {
    return g.id === HW.id;
  })[0];
}

/* Choosing the icon: a tap writes it to the bridge. */
function hrwIconPage(b) {
  if (!HW || HW.kind !== "group" || !HW.id) return;
  hmBox(b);
  hmLoad(b, ["rooms", "zones"], function (box) {
    var now = hrwGroupNow(),
      grid = mk("div", "rngrid");
    HRW_ICONS.forEach(function (x) {
      var t = mk("button", "rntype" + (now && now.archetype === x[0] ? " on" : ""), "<span class='ic'></span><b></b>"),
        look = x[1];
      t.type = "button";
      t.querySelector(".ic").innerHTML = svg(look);
      t.querySelector("b").textContent = _T("hrw_a_" + x[0]);
      t.addEventListener("click", function () {
        hpCall("hue_plus", "set_name", { resource: HW.type, id: HW.id, name: now.name, archetype: x[0] }).then(
          function () {
            now.archetype = x[0];
            if (window.HueHost && window.HueHost.onRenamed) window.HueHost.onRenamed();
            popBack();
          },
          function () {
            toast(_T("hrw_couldn_t_save"));
          }
        );
      });
      grid.appendChild(t);
    });
    box.appendChild(grid);
  });
}

function hrwEditor(b) {
  if (!hwOpen(b) || HW.kind !== "group") return;
  var zone = HW.type === "zone";
  hmLoad(b, ["rooms", "zones", "devices"], function (box) {
    box.appendChild(
      hmTitle(HW.icon, function () {
        return HW.name || _T(zone ? "hrw_new_zone" : "hrw_new_room");
      })
    );
    box.appendChild(
      hmGroup([
        hmRow({
          title: _T("hw_name"),
          val: function () {
            return HW.name;
          },
          tap: "hue-gname",
        }),
        HW.id && hueplus.has(H(), "set_name")
          ? hmRow({
              title: _T("hrw_icon"),
              val: function () {
                var g = hrwGroupNow();
                return g && g.archetype ? _T("hrw_a_" + g.archetype) : "";
              },
              tap: "hue-gicon",
            })
          : null,
      ])
    );
    box.appendChild(hmLabel(_T(zone ? "hrw_lights" : "hrw_devices")));
    var members = hrwMembers(HW.type);
    if (!members.length) box.appendChild(hmCallout(_T("nothing_found")));
    box.appendChild(
      hmGroup(
        members.map(function (m) {
          return hmRow({
            icon: zone ? "lamp" : "cog",
            title: m.name,
            check: function () {
              return !!HW.members[m.id];
            },
            tap: function () {
              HW.members[m.id] = !HW.members[m.id];
              refresh();
            },
          });
        })
      )
    );
    var actions = [hmButton(_T("hw_save"), "primary", hrwSave)];
    if (HW.id)
      actions.push(
        hmButton(_T("hm_delete"), "danger", function () {
          confirmDlg(_T(zone ? "hrw_delete_this_zone" : "hrw_delete_this_room"), function () {
            var d = HW,
              body = { confirm: true };
            body[d.type] = d.id;
            hpCall("hue_plus", "delete_" + d.type, body).then(
              function () {
                HM_READY = false;
                hwLeave();
                hmEnsure();
              },
              function () {
                toast(_T("hrw_couldn_t_save"));
              }
            );
          });
        })
      );
    box.appendChild(hmActions(actions));
  });
}

function hrwSave() {
  var d = HW,
    chosen = Object.keys(d.members).filter(function (k) {
      return d.members[k];
    });
  if (!d.name.trim()) {
    toast(_T("hw_give_it_a_name"));
    return;
  }
  var body = { name: d.name.trim(), members: chosen };
  if (d.id) body[d.type] = d.id;
  hpCall("hue_plus", (d.id ? "update_" : "create_") + d.type, body).then(
    function () {
      HM_READY = false;
      hwLeave();
      hmEnsure();
    },
    function () {
      toast(_T("hrw_couldn_t_save"));
    }
  );
}

/* A name on its own page: for a room or zone it is kept in the wizard state, for the bridge it is sent when Done is pressed. */
function hrwNamePage(b) {
  if (!hwOpen(b) || HW.kind !== "group") return;
  var w = mk("div", "sqw pane"),
    inp = mk("input", "sq");
  inp.type = "text";
  inp.maxLength = 32;
  inp.value = HW.name;
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(
    hmActions([
      hmButton(_T("hm_done"), "primary", function () {
        var v = inp.value.trim();
        if (!v) {
          toast(_T("hw_give_it_a_name"));
          return;
        }
        HW.name = v;
        popBack();
      }),
    ])
  );
  setTimeout(function () {
    inp.focus();
  }, 150);
}

/* ---- the bridge: its name and Zigbee channel ---- */

function hrwBridgeName(b) {
  hmBox(b);
  var w = mk("div", "sqw pane"),
    inp = mk("input", "sq");
  inp.type = "text";
  inp.maxLength = 32;
  inp.value = (HM.bridge && HM.bridge.name) || "";
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(
    hmActions([
      hmButton(_T("hm_done"), "primary", function () {
        var v = inp.value.trim();
        if (!v) {
          toast(_T("hw_give_it_a_name"));
          return;
        }
        hpCall("hue_plus", "configure_bridge", { name: v }).then(
          function () {
            if (HM.bridge) HM.bridge.name = v;
            popBack();
          },
          function () {
            toast(_T("hrw_couldn_t_save"));
          }
        );
      }),
    ])
  );
  setTimeout(function () {
    inp.focus();
  }, 150);
}

/* The channels the bridge accepts; 11, 15, 20 and 25 are the ones that keep clear of Wi-Fi. */
var HRW_CHANNELS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];
var HRW_CLEAR = [11, 15, 20, 25];

function hrwZigbeeChannel(b) {
  hmBox(b);
  hmEnsure();
  var E = hpBridgeEnts(),
    cur = function () {
      return E.zigbee_channel ? Number(V_(E.zigbee_channel)) : 0;
    };
  hwHint(b, _T("hrw_zigbee_hint"));
  b.appendChild(
    hmGroup(
      HRW_CHANNELS.map(function (c) {
        return hmRow({
          title: String(c),
          sub: HRW_CLEAR.indexOf(c) >= 0 ? _T("hrw_keeps_clear_of_wifi") : "",
          check: function () {
            return cur() === c;
          },
          tap: function () {
            if (cur() === c) return;
            confirmDlg(_T("hrw_change_the_zigbee_channel"), function () {
              hpCall("hue_plus", "set_zigbee_channel", { channel: c, confirm: true }).then(
                function () {
                  popBack();
                },
                function () {
                  toast(_T("hrw_couldn_t_save"));
                }
              );
            });
          },
        });
      })
    )
  );
}

/* The bridge's home location, from Home Assistant's own, after asking: the bridge needs it for sunrise and sunset and for the automations that depend on where home is. */
function hrwSetHomeLocation() {
  var c = H().config || {};
  if (typeof c.latitude !== "number" || typeof c.longitude !== "number") {
    toast(_T("hrw_no_home_location_in_home_assistant"));
    return;
  }
  confirmDlg(_T("hrw_set_the_home_location"), function () {
    hpCall("hue_plus", "set_home_location", { latitude: c.latitude, longitude: c.longitude }).then(
      function () {
        toast(_T("hrw_home_location_set"));
        hueplus.resources(["home_and_away"]).then(function (r) {
          HM.home_and_away = r.home_and_away;
          refresh();
        });
      },
      function () {
        toast(_T("hrw_couldn_t_save"));
      }
    );
  });
}

HP_PAGES["hue-groups"] = ["hrw_rooms_and_zones", "home", hrwList];
HP_PAGES["hue-group"] = ["hrw_rooms_and_zones", "home", hrwEditor];
HP_PAGES["hue-gname"] = ["hw_name", "edit", hrwNamePage];
HP_PAGES["hue-gicon"] = ["hrw_icon", "home", hrwIconPage];
HP_PAGES["hue-bname"] = ["hw_name", "edit", hrwBridgeName];
HP_PAGES["hue-zch"] = ["zigbee_channel", "plug", hrwZigbeeChannel];

/* ---- Hue Spotify sync (the sync module of the Philips Hue Plus integration) ---- */

var HUESYNC = {
 /* What each of its entities is for. The registry's unique_id of an entity is "<bridge>_sync_<key>". */
 keys:["sync","now_playing","brightness","light_delay","intensity","palette","style","area"],
 keyOf:function(h,id){
  var e=h.entities[id];
  if(!e||e.platform!=="hue_plus"||!e.unique_id)return null;
  return HUESYNC.keys.filter(function(k){var tail="_sync_"+k;return e.unique_id.length>tail.length&&e.unique_id.slice(-tail.length)===tail})[0]||null;
 },
 /* The entities of the bridge that owns entity `id`, as {sync, now_playing, brightness, light_delay, intensity, palette, style, area}
  (a key is missing when that entity is disabled), or null when `id` is not a sync entity. */
 entities:function(h,id){
  var key=HUESYNC.keyOf(h,id);
  if(!key)return null;
  var uid=h.entities[id].unique_id,bridge=uid.slice(0,uid.length-key.length-6),out={};
  Object.keys(h.entities).forEach(function(k){
   var e=h.entities[k],kk=e.platform==="hue_plus"&&e.unique_id&&e.unique_id.indexOf(bridge+"_sync_")===0?HUESYNC.keyOf(h,k):null;
   if(kk&&e.unique_id===bridge+"_sync_"+kk)out[kk]=k;
  });
  return out.sync?out:null;
 },
 isSync:function(h,id){return HUESYNC.keyOf(h,id)==="sync"}
};

/* ---- Hue Play HDMI Sync Box (an entry of the Philips Hue Plus integration) ---- */

var HUESYNCBOX = {
 /* What each of its entities is for. The registry's unique_id of an entity is "<box>_syncbox_<key>". */
 keys:["sync","mode","source","intensity","brightness","hdmi_signal"],
 keyOf:function(h,id){
  var e=h.entities[id];
  if(!e||e.platform!=="hue_plus"||!e.unique_id)return null;
  var at=e.unique_id.indexOf("_syncbox_");
  if(at<0)return null;
  var key=e.unique_id.slice(at+9);
  return HUESYNCBOX.keys.indexOf(key)>=0?key:null;
 },
 /* The entities of the box that owns entity `id`, as {sync, mode, source, intensity, brightness, hdmi_signal}, or null when `id` is not
  an entity of a sync box (or the box has no sync switch). */
 entities:function(h,id){
  var key=HUESYNCBOX.keyOf(h,id);
  if(!key)return null;
  var uid=h.entities[id].unique_id,box=uid.slice(0,uid.indexOf("_syncbox_")),out={};
  Object.keys(h.entities).forEach(function(k){
   var e=h.entities[k],kk=e.platform==="hue_plus"&&e.unique_id&&e.unique_id.indexOf(box+"_syncbox_")===0?HUESYNCBOX.keyOf(h,k):null;
   if(kk&&e.unique_id===box+"_syncbox_"+kk)out[kk]=k;
  });
  return out.sync?out:null;
 },
 isBox:function(h,id){return HUESYNCBOX.keyOf(h,id)==="sync"}
};

/* Spotify sync (the sync module of the Philips Hue Plus integration, Hue's music sync): its row, which looks like a light, its popup, laid out like the Hue app's Sync tab (what plays, four settings, the area and the button that starts and stops the sync), and which lights it plays on. A setting opens a popup over the main one, as the effect settings do over the lights popup, so that popup stays as it is underneath. */

var HS_STYLE_ICON = { Classic: "eq", Pulse: "pulsebars" };
var HS_WAVE = { auto: "sparkle", subtle: "wave1", moderate: "wave2", high: "wave3", extreme: "wave4" };

/* The popups opened over the main one: key -> [title string, icon, builder]. */
var HS_PICK = {
  "hsync-style": ["style", "eq", hsStylePopup],
  "hsync-intensity": ["intensity", "wave3", hsIntensityPopup],
  "hsync-colour": ["colour", "palette", hsColourPopup],
  "hsync-area": ["area", "lights", hsAreaPopup],
  "hsync-delay": ["light_delay", "clock", hsDelayPopup],
};

function hsKnown(id) {
  var v = V_(id);
  return v !== "unknown" && v !== "unavailable" && v !== "";
}

function hsNumber(id) {
  return hsKnown(id) && !isNaN(Number(V_(id))) ? Number(V_(id)) : null;
}

/* The colours of a palette as a CSS gradient, or "" for a palette without colours (Auto). */
function hsGradient(rgbs) {
  return rgbs && rgbs.length
    ? "linear-gradient(90deg," +
        rgbs
          .map(function (c) {
            return "rgb(" + c.join(",") + ")";
          })
          .join(",") +
        ")"
    : "";
}

function hsPick(E, key, option) {
  call("select", "select_option", { entity_id: E[key], option: option });
  closeLayer();
}

function hsOpenLayer(key, id) {
  showPopup(key + ":" + id, false, true);
}

/* A control that is not a button element: it answers Enter and Space as a click does. */
function hsPress(el, fn) {
  el.tabIndex = 0;
  el.addEventListener("click", fn);
  el.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  });
}

/* ---- the row, and the lights it plays on ---- */

/* The Spotify sync as a row of the Lights section: it looks and works like a light. The bar is the brightness, the icon starts and stops the sync (while it runs the icon shows the stop button, as while an effect plays), a tap or a press and hold opens the popup. */
function hsyncRow(d) {
  var id = d.id,
    E = HUESYNC.entities(H(), id),
    pk = "hsync:" + id,
    icon = d.icon || "syncring";
  if (!E)
    return pill(icon, d.name, {
      tap: function () {
        showPopup(pk, true);
      },
    });
  var r = mk("div", "pill pane slide");
  r.innerHTML =
    "<div class='fill'></div>" +
    ic(icon) +
    "<span class='tx'><span class='nm'></span><span class='sb'></span></span><span class='vl'></span>";
  r.dataset.pin = JSON.stringify(pinPop(pk, id, d.name, icon));
  r.querySelector(".nm").textContent = d.name;
  var fill = r.querySelector(".fill"),
    vl = r.querySelector(".vl"),
    sb = r.querySelector(".sb"),
    drag = false,
    was = null,
    liveT = 0,
    liveAt = 0;
  function pct() {
    return isOn(id) ? hsNumber(E.brightness) || 0 : 0;
  }
  /* While dragging the brightness follows: at most one command every 150 ms, and the last position always arrives. */
  function sendLive(p) {
    var wait = liveAt + 150 - Date.now();
    clearTimeout(liveT);
    function go() {
      liveAt = Date.now();
      callLive("hs-bri", "number", "set_value", { entity_id: E.brightness, value: p });
    }
    if (wait <= 0) go();
    else liveT = setTimeout(go, wait);
  }
  attachSlide(r, {
    onMove: function (f) {
      drag = true;
      var p = Math.max(1, Math.round(f * 100));
      fill.style.width = p + "%";
      vl.textContent = p + "%";
      inkRow(r, r._ink, p);
      sendLive(p);
    },
    onCommit: function (f) {
      var p = Math.max(1, Math.round(f * 100));
      clearTimeout(liveT);
      call("number", "set_value", { entity_id: E.brightness, value: p });
      if (!isOn(id)) call("switch", "turn_on", { entity_id: id });
      setTimeout(function () {
        drag = false;
      }, 800);
    },
    onCancel: function () {
      drag = false;
    },
    onHold: function () {
      showPopup(pk, true);
    },
    onTap: function (t) {
      drag = false;
      if (t && t.closest(".ic")) call("switch", isOn(id) ? "turn_off" : "turn_on", { entity_id: id });
      else showPopup(pk, true);
    },
  });
  r.refresh = function () {
    var on = isOn(id),
      i = r.querySelector(".ic"),
      cc = on && pageFill();
    i.classList.toggle("fx", on);
    if (on && !i.querySelector(".ic-stop")) i.appendChild(mk("span", "ic-stop", "<i></i>"));
    r.classList.toggle("on", on);
    if (was !== null && on !== was) pop(r);
    was = on;
    r._ink = on ? cssToRgb(pageFill()) : null;
    sb.textContent = on && hsKnown(E.now_playing) ? V_(E.now_playing) : "";
    if (cc) {
      fill.style.background =
        "linear-gradient(180deg,color-mix(in srgb," + cc + " 88%,transparent),color-mix(in srgb," + cc + " 64%,transparent))";
      fill.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,.35)";
    } else {
      fill.style.background = "";
      fill.style.boxShadow = "";
    }
    if (drag) return;
    fill.style.width = pct() + "%";
    vl.textContent = on ? pct() + "%" : V_(id) === "unavailable" ? _T("unavailable") : _T("off");
    inkRow(r, r._ink, pct());
  };
  reg(r.refresh);
  return r;
}

/* The Hue ids of the lights each running Spotify sync plays on (the lights of its area): [{sw, rids}]. Every light row asks, so it is rebuilt at most every 400 ms. */
var HS_RUN = { at: 0, list: [] };

function hsRunning() {
  var now = Date.now();
  if (now - HS_RUN.at < 400) return HS_RUN.list;
  HS_RUN.at = now;
  HS_RUN.list = [];
  var h = H();
  Object.keys(h.entities || {}).forEach(function (k) {
    if (!HUESYNC.isSync(h, k) || !isOn(k)) return;
    var E = HUESYNC.entities(h, k);
    HS_RUN.list.push({ sw: k, rids: (E && E.area && A(E.area).light_ids) || [] });
  });
  return HS_RUN.list;
}

/* The id Hue knows a light by: a Hue light's own id, or the one a light made of zones (Hue gradient zones) is built on. */
function hsLightRid(id) {
  var e = (H().entities || {})[id];
  return A(id).hue_light_id || (e && e.platform === "hue" && dom(id) === "light" ? e.unique_id : null);
}

/* The Spotify sync switch that plays on light `id` (the light itself, or any member of a group), or "". */
function lightSyncPlays(id, seen) {
  var run = hsRunning();
  if (!run.length) return "";
  var rid = hsLightRid(id),
    hit = rid
      ? run.filter(function (x) {
          return x.rids.indexOf(rid) >= 0;
        })[0]
      : null;
  if (hit) return hit.sw;
  seen = seen || {};
  seen[id] = 1;
  var found = "";
  lightMembers(id).forEach(function (m) {
    if (!found && !seen[m]) found = lightSyncPlays(m, seen);
  });
  return found;
}

/* Whether anything streams to the light or to a light of it: the bridge says so for every source (a TV's sync app, the Hue Sync desktop app, a sync box, this integration). */
function lightStreaming(id, seen) {
  if (A(id).mode === "streaming") return true;
  seen = seen || {};
  seen[id] = 1;
  return (lightMembers(id) || []).some(function (m) {
    return !seen[m] && lightStreaming(m, seen);
  });
}

/* The brightness the Spotify sync `sw` plays at, for a light row that shows it. */
function hsyncPct(sw) {
  var E = HUESYNC.entities(H(), sw);
  return (E && hsNumber(E.brightness)) || 0;
}

/* ---- the popup ---- */

/* The cover comes from Spotify's own image servers; anything else is not shown. */
var HS_ART_OK = /^https:\/\/[a-z0-9.-]+\.scdn\.co\//;

function hsArt(box, url) {
  var want = url && HS_ART_OK.test(url) ? url : "";
  if (box.dataset.art === want) return;
  box.dataset.art = want;
  var img = box.querySelector("img");
  if (img) img.remove();
  box.classList.toggle("has-art", !!want);
  if (!want) return;
  img = mk("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", function () {
    img.remove();
    box.classList.remove("has-art");
  });
  img.src = want;
  box.appendChild(img);
}

function hsNow(E) {
  var box = mk("div", "hs-now"),
    art = mk("div", "hs-art", svg("note")),
    st = mk("div", "hs-st"),
    tt = mk("div", "hs-tt"),
    sub = mk("div", "hs-sub");
  [art, st, tt, sub].forEach(function (el) {
    box.appendChild(el);
  });
  reg(function () {
    var a = A(E.now_playing),
      has = hsKnown(E.now_playing);
    st.textContent =
      V_(E.sync) === "unavailable"
        ? _T("unavailable")
        : !has
          ? _T("nothing_playing")
          : a.is_playing === true
            ? _T("playing")
            : a.is_playing === false
              ? _T("paused")
              : "";
    tt.textContent = has ? V_(E.now_playing) : "";
    sub.textContent = has
      ? [(a.artists || []).join(", "), a.album].filter(Boolean).join(" • ")
      : "";
    tt.style.display = sub.style.display = has ? "" : "none";
    hsArt(art, has ? a.album_art_url : "");
  });
  return box;
}

/* One of the settings: a caption over a round-ended button that opens its popup. `paint(button, icon)` fills it and returns what it shows in words, for screen readers. */
function hsTile(caption, key, id, paint) {
  var col = mk("div", "hs-col"),
    t = mk("div", "hs-tile", "<span class='hs-i'></span>"),
    i = t.querySelector(".hs-i");
  col.appendChild(mk("div", "hs-cap")).textContent = caption;
  t.setAttribute("role", "button");
  hsPress(t, function () {
    hsOpenLayer(key, id);
  });
  reg(function () {
    var words = paint(t, i);
    t.setAttribute("aria-label", caption + ": " + words);
    t.title = words;
  });
  col.appendChild(t);
  return col;
}

/* Style, intensity and colour open a popup each; brightness is the button of the light popup, with its slider that rises from it. `root` is dimmed while that slider is open. */
function hsSettings(id, E, root) {
  var g = mk("div", "hs-set");
  g.appendChild(
    hsTile(_T("style"), "hsync-style", id, function (t, i) {
      var s = V_(E.style);
      i.innerHTML = svg(HS_STYLE_ICON[s] || "eq");
      return hsKnown(E.style) ? s : "–";
    })
  );
  g.appendChild(
    hsTile(_T("intensity"), "hsync-intensity", id, function (t, i) {
      var s = V_(E.intensity);
      i.innerHTML = svg(HS_WAVE[s] || "wave3");
      return hsKnown(E.intensity) ? cap(s) : "–";
    })
  );
  g.appendChild(
    hsTile(_T("colour"), "hsync-colour", id, function (t, i) {
      var s = V_(E.palette),
        grad = hsGradient((A(E.palette).colors || {})[s] || []);
      t.style.background = grad;
      t.classList.toggle("hs-grad", !!grad);
      i.innerHTML = grad ? "" : svg("sparkle");
      return hsKnown(E.palette) ? cap(s) : "–";
    })
  );
  var col = mk("div", "hs-col");
  col.appendChild(mk("div", "hs-cap")).textContent = _T("brightness");
  col.appendChild(
    briControl({
      pct: function () {
        return hsNumber(E.brightness) || 0;
      },
      lit: function () {
        return isOn(E.sync);
      },
      live: function (v) {
        callLive("hs-bri", "number", "set_value", { entity_id: E.brightness, value: Math.max(1, v) });
      },
      commit: function (v) {
        call("number", "set_value", { entity_id: E.brightness, value: Math.max(1, v) });
      },
      stage: function () {
        return root;
      },
    })
  );
  g.appendChild(col);
  return g;
}

/* The bar at the bottom, as in the Hue app: where the music plays, the button that starts and stops the sync, and the area. */
function hsBar(id, E) {
  var bar = mk("div", "hs-bar pane"),
    left = mk("div", "hs-side"),
    right = mk("div", "hs-side hs-btn"),
    go = mk("div", "hs-go", svg("syncring")),
    dev = mk("div", "hs-nm"),
    area = mk("div", "hs-nm");
  left.innerHTML = ic("speaker");
  left.appendChild(mk("div", "hs-cap")).textContent = _T("playing_on");
  left.appendChild(dev);
  right.innerHTML = ic("lights");
  right.appendChild(mk("div", "hs-cap")).textContent = _T("area");
  right.appendChild(area);
  right.setAttribute("role", "button");
  hsPress(right, function () {
    hsOpenLayer("hsync-area", id);
  });
  go.setAttribute("role", "switch");
  go.setAttribute("aria-label", _T("spotify_sync"));
  hsPress(go, function () {
    call("switch", isOn(E.sync) ? "turn_off" : "turn_on", { entity_id: E.sync });
  });
  var was = null;
  reg(function () {
    var on = isOn(E.sync);
    go.classList.toggle("on", on);
    go.setAttribute("aria-checked", on ? "true" : "false");
    if (was !== null && on !== was) pop(go);
    was = on;
    dev.textContent = A(E.now_playing).playback_device || "–";
    area.textContent = hsKnown(E.area) ? V_(E.area) : "–";
  });
  bar.appendChild(left);
  bar.appendChild(go);
  bar.appendChild(right);
  return bar;
}

function hsyncPopup(b, id) {
  var E = HUESYNC.entities(H(), id);
  if (!E) {
    b.appendChild(pill("info", _T("nothing_found"), {}));
    return;
  }
  var root = mk("div", "hs");
  b.appendChild(root);
  root.appendChild(hsNow(E));
  root.appendChild(hsSettings(id, E, root));
  root.appendChild(hsBar(id, E));
  if (E.light_delay)
    root.appendChild(
      pill("clock", _T("light_delay"), {
        val: function () {
          var n = hsNumber(E.light_delay);
          return n === null ? "–" : n + " s";
        },
        tap: function () {
          hsOpenLayer("hsync-delay", id);
        },
      })
    );
  reg(function () {
    root.classList.toggle("hs-off", V_(E.sync) === "unavailable");
  });
}

/* ---- the popups over the main one ---- */

function hsEnts(id) {
  return HUESYNC.entities(H(), id) || {};
}

function hsStylePopup(b, id) {
  var E = hsEnts(id),
    g = mk("div", "gridl g2 lp-modes"),
    tiles = {};
  (A(E.style).options || []).forEach(function (name) {
    var el = mk("div", "lp-mode hs-m", svg(HS_STYLE_ICON[name] || "eq"));
    el.appendChild(mk("div", "lp-mode-n")).textContent = name;
    el.setAttribute("role", "button");
    hsPress(el, function () {
      hsPick(E, "style", name);
    });
    tiles[name] = el;
    g.appendChild(el);
  });
  b.appendChild(g);
  reg(function () {
    Object.keys(tiles).forEach(function (name) {
      tiles[name].classList.toggle("picked", V_(E.style) === name);
    });
  });
}

/* One row for each option of a select entity, the chosen one checked; choosing sends it and closes this popup. */
function hsChoice(b, id, key, icon, label) {
  var E = hsEnts(id);
  (A(E[key]).options || []).forEach(function (name) {
    var row = pill(icon(name), label(name), {
      check: function () {
        return V_(E[key]) === name;
      },
      tap: function () {
        hsPick(E, key, name);
      },
    });
    b.appendChild(row);
    var grad = key === "palette" ? hsGradient((A(E.palette).colors || {})[name] || []) : "";
    if (grad) {
      var sw = mk("span", "hs-sw");
      sw.style.background = grad;
      row.insertBefore(sw, row.querySelector(".ck"));
    }
  });
}

function hsIntensityPopup(b, id) {
  hsChoice(
    b,
    id,
    "intensity",
    function (n) {
      return HS_WAVE[n] || "wave3";
    },
    cap
  );
}

function hsColourPopup(b, id) {
  hsChoice(
    b,
    id,
    "palette",
    function (n) {
      return n === "auto" ? "sparkle" : "palette";
    },
    cap
  );
}

function hsAreaPopup(b, id) {
  hsChoice(
    b,
    id,
    "area",
    function () {
      return "lights";
    },
    function (n) {
      return n;
    }
  );
}

function hsDelayPopup(b, id) {
  var E = hsEnts(id);
  b.appendChild(
    sliderRow({
      icon: "clock",
      name: _T("light_delay"),
      min: 0,
      max: 10,
      step: 1,
      off: "–",
      get: function () {
        return hsNumber(E.light_delay);
      },
      fmt: function (v) {
        return v + " s";
      },
      on: function () {
        return true;
      },
      commit: function (v) {
        call("number", "set_value", { entity_id: E.light_delay, value: v });
      },
    })
  );
}

/* Hue Play HDMI Sync Box (an entry of the Philips Hue Plus integration): its row, which looks like a light, and its popup. Built from the shared controls only. */

/* The brightness of the box runs from 0 to 200, where 100 is the normal brightness of the lights. */
var HB_MAX = 200;

function hbNumber(id) {
  var v = V_(id);
  return v !== "unknown" && v !== "unavailable" && v !== "" && !isNaN(Number(v)) ? Number(v) : null;
}

function hbBrightness(E, name, icon, onTap) {
  return sliderRow({
    onTap: onTap,
    name: name,
    icon: icon,
    min: 0,
    max: HB_MAX,
    step: 1,
    fmt: function (v) {
      return v + "%";
    },
    get: function () {
      return hbNumber(E.brightness);
    },
    on: function () {
      return isOn(E.sync);
    },
    live: function (v) {
      callLive("hb-bri", "number", "set_value", { entity_id: E.brightness, value: v });
    },
    commit: function (v) {
      call("number", "set_value", { entity_id: E.brightness, value: v });
    },
  });
}

/* The box as a row of the Lights section. The bar is the brightness, the icon starts and stops the sync, the rest of the row opens the popup. */
function hsboxRow(d) {
  var id = d.id,
    E = HUESYNCBOX.entities(H(), id),
    pk = "hsbox:" + id,
    icon = d.icon || "syncring";
  if (!E)
    return pill(icon, d.name, {
      tap: function () {
        showPopup(pk, true);
      },
    });
  var r = hbBrightness(E, d.name, icon, function (t) {
    if (t && t.closest && t.closest(".ic")) toggleEnt(id);
    else showPopup(pk, true);
  });
  r.dataset.pin = JSON.stringify(pinPop(pk, id, d.name, icon));
  return r;
}

function hsboxSelect(E, key, label, icon) {
  var t = dropRow(
    label,
    function () {
      return A(E[key]).options || [];
    },
    function () {
      return V_(E[key]);
    },
    function (v) {
      call("select", "select_option", { entity_id: E[key], option: v });
    },
    icon
  );
  return t;
}

/* The brightness of the box in the popup: the button of the light popup with the slider that rises from it, as on the Spotify sync. The slider is in percent of the box's range (0 to 200, where the middle is the normal brightness of the lights), and the number it shows is the box's own. */
function hbBrightnessButton(E, root) {
  var g = mk("div", "hs-set one"),
    col = mk("div", "hs-col");
  function toBox(v) {
    return Math.round((v * HB_MAX) / 100);
  }
  col.appendChild(mk("div", "hs-cap")).textContent = _T("brightness");
  col.appendChild(
    briControl({
      pct: function () {
        return Math.round(((hbNumber(E.brightness) || 0) * 100) / HB_MAX);
      },
      lit: function () {
        return isOn(E.sync);
      },
      fmt: function (v) {
        return toBox(v) + "%";
      },
      live: function (v) {
        callLive("hb-bri", "number", "set_value", { entity_id: E.brightness, value: toBox(v) });
      },
      commit: function (v) {
        call("number", "set_value", { entity_id: E.brightness, value: toBox(v) });
      },
      stage: function () {
        return root;
      },
    })
  );
  g.appendChild(col);
  return g;
}

function hsboxPopup(b, id) {
  var E = HUESYNCBOX.entities(H(), id);
  if (!E) {
    b.appendChild(pill("info", _T("nothing_found"), {}));
    return;
  }
  /* `hs` is what dims the rest of the popup while the brightness slider is open. */
  var root = mk("div", "hs");
  b.appendChild(root);
  root.appendChild(switchPill("syncring", _T("sync"), E.sync));
  root.appendChild(hsboxSelect(E, "mode", _T("mode"), "tv"));
  root.appendChild(hsboxSelect(E, "source", _T("hdmi_input"), "plug"));
  /* The box keeps an intensity for video, game and music only, so there is nothing to choose in the other modes. */
  var intensity = hsboxSelect(E, "intensity", _T("intensity"), "wave3");
  root.appendChild(intensity);
  reg(function () {
    intensity.style.display = V_(E.intensity) === "unavailable" ? "none" : "";
  });
  root.appendChild(hbBrightnessButton(E, root));
  root.appendChild(
    pill("tv", _T("hdmi_signal"), {
      val: function () {
        return isOn(E.hdmi_signal) ? _T("on_2") : _T("off");
      },
    })
  );
}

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

/* Making and changing Hue scenes from the dashboard's scenes section, the way the Hue app does ("Add a scene"): choose the room or zone, then a custom scene (the lights set
 in the dashboard's light popup, then saved), the current settings saved as a scene, an all-day scene (scenes by time of day) or a colour palette taken from a photo. Everything is written
 to the bridge (hue_plus.create_scene, update_scene, delete_scene, create_daily_smart_scene). Dynamic scenes cannot be made here: the Hue app only has them from its cloud gallery. */

/* g: the room or zone chosen {id, name, type, lights: [the bridge's light ids]}; sel: the bridge's light ids of it (a scene sets every light of its room or zone: the bridge refuses one that leaves a light out); data: what the bridge says about its rooms, zones and scenes. */
var HUENEW = { scope: "", g: null, sel: {}, mode: "", name: "", slots: [], days: [1, 1, 1, 1, 1, 1, 1], open: {}, target: "", data: null };

/* ---- what the bridge has ---- */

function hueLoadData() {
  return hueplus.resources(["rooms", "zones", "scenes"]).then(function (r) {
    var groups = (r.rooms || [])
      .map(function (g) {
        return { id: g.id, name: g.name, type: "room", lights: g.lights || [] };
      })
      .concat(
        (r.zones || []).map(function (g) {
          return { id: g.id, name: g.name, type: "zone", lights: g.lights || [] };
        })
      );
    HUENEW.data = { groups: groups, scenes: r.scenes || [] };
    return HUENEW.data;
  });
}

/* The Home Assistant light that stands for one of the bridge's lights. */
function hueLightEntity(lightId) {
  var h = H();
  return (
    hueplus.lights(h).filter(function (id) {
      return A(id).hue_light_id === lightId;
    })[0] || null
  );
}

function hueLightName(lightId) {
  var e = hueLightEntity(lightId);
  return e ? A(e).friendly_name || e : lightId;
}

function hueSelectedIds() {
  return Object.keys(HUENEW.sel).filter(function (id) {
    return HUENEW.sel[id];
  });
}

/* The entities of the lights chosen, to set in the light popup. */
function hueSelectedEntities() {
  return hueSelectedIds()
    .map(hueLightEntity)
    .filter(function (e) {
      return !!e;
    });
}

/* The room or zone of the page the scene is made from, if it is one of the bridge's: by its name (the Hue Plus light of a room carries the room's name). */
function hueGroupOfPage(scope) {
  var h = H(),
    room = scope && scope !== "home" ? roomById(scope) : null,
    groups = hueGroups().filter(function (k) {
      return room && room.area && h.entities[k].area_id === room.area;
    });
  if (groups.length !== 1 && room) {
    groups = hueGroups().filter(function (k) {
      return A(k).friendly_name === room.name;
    });
  }
  return groups.length === 1 ? A(groups[0]).friendly_name : null;
}

/* The Hue Plus lights that stand for a room or zone of the bridge. */
function hueGroups() {
  var h = H();
  return Object.keys(h.states).filter(function (k) {
    var e = h.entities[k];
    return k.indexOf("light.") === 0 && e && e.platform === "hue_plus" && h.states[k].attributes.is_hue_group;
  });
}

/* The bridge's own id of a scene entity (its unique id). */
function hueSceneUid(id) {
  var e = H().entities[id];
  return e && e.unique_id;
}

function mkHint(text) {
  var d = mk("div", "notec pane dim");
  d.textContent = text;
  return d;
}

/* ---- the start: the Hue app's "Add a scene" ---- */

function hueStartMaker(scope) {
  HUENEW = { scope: scope, g: null, sel: {}, mode: "", name: "", slots: [], days: [1, 1, 1, 1, 1, 1, 1], open: {}, target: "", data: null };
  hueLoadData().then(
    function () {
      showPopup("hue-add-scene", true);
    },
    function () {
      toast(_T("hn_couldn_t_read_the_hue_bridge"));
    }
  );
}

function hueAddScenePage(b) {
  var grid = mk("div", "gridl g2 nosub"),
    items = [
      ["i_pencil", "hn_custom_scene", "hn_custom_scene_sub", "custom"],
      ["i_tick", "hn_save_current", "hn_save_current_sub", "current"],
      ["i_clock", "hn_all_day", "hn_all_day_sub", "allday"],
      ["i_cam", "hn_from_photo", "hn_from_photo_sub", "photo"],
    ];
  /* the title and the line under it, as the app has them, then the ways to make a scene as tiles */
  if (b.parentNode && b.parentNode.querySelector && b.parentNode.querySelector(".pbar")) {
    var heading = mk("div", "addtitle");
    heading.textContent = _T("hn_add_a_scene");
    b.appendChild(heading);
  }
  b.appendChild(mkHint(_T("hn_add_a_scene_hint")));
  items.forEach(function (it) {
    grid.appendChild(
      pill(it[0], _T(it[1]), {
        sub: function () {
          return _T(it[2]);
        },
        tap: function () {
          hueChooseLights(it[3]);
        },
      })
    );
  });
  b.appendChild(grid);
}

/* ---- choose your lights: rooms and zones, each with its lights ---- */

/* Opens the choice for a way of making a scene. The room of the page is chosen, with all its lights, to begin with. */
function hueChooseLights(mode) {
  HUENEW.mode = mode;
  var name = hueGroupOfPage(HUENEW.scope),
    g = name
      ? HUENEW.data.groups.filter(function (x) {
          return x.name === name;
        })[0]
      : null;
  HUENEW.sel = {};
  HUENEW.g = null;
  if (g) hueSelectGroup(g);
  /* In the Hue Plus panel the scene is for the room the page is of ("save to this Room"), as in the Hue app, so it goes straight on. Home Control keeps the choice:
     the scene can be for any room or zone, whatever page it was started from. */
  if (g && typeof window !== "undefined" && window.HueHost) {
    hueAfterLights();
    return;
  }
  showPopup("hue-pick-lights", true);
}

function hueSelectGroup(g) {
  HUENEW.g = g;
  HUENEW.sel = {};
  g.lights.forEach(function (id) {
    HUENEW.sel[id] = true;
  });
}

function hueLightsPage(b) {
  var box = mk("div"),
    groups = HUENEW.data.groups;
  b.appendChild(box);
  function groupRow(g) {
    var wrap = mk("div"),
      row = pill(g.type === "zone" ? "target" : "home", g.name, {
        check: function () {
          return !!HUENEW.g && HUENEW.g.id === g.id;
        },
        sub: function () {
          return cntS(g.lights.length, _T("light"), _T("lights"));
        },
        tap: function () {
          hueSelectGroup(g);
          refresh();
        },
      }),
      chev = mk("span", "chev", svg("chev"));
    chev.addEventListener("click", function (e) {
      e.stopPropagation();
      HUENEW.open[g.id] = !HUENEW.open[g.id];
      draw();
    });
    row.appendChild(chev);
    wrap.appendChild(row);
    if (HUENEW.open[g.id]) {
      /* The lights of the room or zone, for information: the scene sets all of them (any one can be set to off in the light popup). */
      var grid = mk("div", "gridl g2");
      g.lights.forEach(function (id) {
        grid.appendChild(pill("light", hpLightLabel(hueLightName(id), id), {}));
      });
      wrap.appendChild(grid);
    }
    return wrap;
  }
  function draw() {
    box.innerHTML = "";
    box.appendChild(mkHint(_T("hn_choose_hint")));
    [["zone", "hn_zones"], ["room", "hn_rooms"]].forEach(function (t) {
      var list = groups.filter(function (g) {
        return g.type === t[0];
      });
      if (!list.length) return;
      box.appendChild(sep(_T(t[1]), t[0] === "zone" ? "target" : "home"));
      list.forEach(function (g) {
        box.appendChild(groupRow(g));
      });
    });
    if (!groups.length) box.appendChild(mkHint(_T("hn_no_hue_room")));
    box.appendChild(
      pill("check", _T("hn_next"), {
        tap: function () {
          if (!HUENEW.g) {
            toast(_T("hn_choose_a_room"));
            return;
          }
          hueAfterLights();
        },
      })
    );
  }
  draw();
}

function hueAfterLights() {
  var m = HUENEW.mode;
  if (m === "allday") hueStartAllDay();
  else if (m === "photo") showPopup("hue-photo", true);
  else hueAskName(m);
}

/* ---- a name ---- */

function hueAskName(mode) {
  HUENEW.mode = mode;
  showPopup("hue-scene-name", true);
}

function hueNamePage(b) {
  var w = mk("div", "sqw pane"),
    inp = mk("input", "sq");
  inp.type = "text";
  inp.maxLength = 32;
  inp.placeholder = _T("hn_name_of_the_scene");
  inp.value = HUENEW.name;
  inp.addEventListener("input", function () {
    HUENEW.name = inp.value;
  });
  w.appendChild(inp);
  b.appendChild(w);
  b.appendChild(
    pill("check", _T("hn_next"), {
      tap: function () {
        var name = (HUENEW.name || "").trim();
        if (!name) {
          toast(_T("hn_give_it_a_name"));
          inp.focus();
          return;
        }
        HUENEW.name = name;
        if (HUENEW.mode === "rename") hueRenameNow(name);
        else if (HUENEW.mode === "current") hueSaveCurrent();
        else hueOpenEditor();
      },
    })
  );
  setTimeout(function () {
    inp.focus();
  }, 150);
}

/* A scene of the room or zone chosen: what every one of its lights shows now, which is what the light popup has set. */
function hueCreate() {
  return callRaw("hue_plus", "create_scene", { name: HUENEW.name, group: HUENEW.g.id, group_type: HUENEW.g.type });
}

/* The lights as they are now, saved. */
function hueSaveCurrent() {
  Promise.resolve(hueCreate()).then(
    function () {
      toast(_T("hn_scene_saved") + HUENEW.name);
      closeSheet();
    },
    function () {
      toast(_T("hn_couldn_t_save_the_scene"));
    }
  );
}

/* The dashboard's light popup for the lights chosen: set them, press the checkmark, and what they show is the scene. */
function hueOpenEditor() {
  var lights = hueSelectedEntities();
  if (!lights.length) {
    toast(_T("hn_no_hue_lights_here"));
    return;
  }
  var name = HUENEW.name;
  editLights({
    name: name,
    icon: "palette",
    lights: lights,
    onSave: function () {
      return Promise.resolve(hueCreate()).then(
        function () {
          toast(_T("hn_scene_saved") + name);
          return true;
        },
        function () {
          toast(_T("hn_couldn_t_save_the_scene"));
          return false;
        }
      );
    },
    after: function () {
      closeSheet();
    },
  });
}

/* ---- all-day scene: scenes by time of day ---- */

/* The still scenes of the room or zone chosen (a moving scene cannot be a time slot of a smart scene made here). */
function hueRoomScenes() {
  var h = H(),
    g = HUENEW.g;
  return Object.keys(h.states)
    .filter(function (k) {
      return k.indexOf("scene.") === 0 && h.entities[k] && ["hue", "hue_plus"].indexOf(h.entities[k].platform) >= 0 && A(k).group_name === g.name && A(k).group_type === g.type && A(k).is_dynamic === false;
    })
    .sort(function (x, y) {
      return (A(x).name || x).localeCompare(A(y).name || y);
    });
}

function hueStartAllDay() {
  var scenes = hueRoomScenes();
  if (!scenes.length) {
    toast(_T("hn_make_a_scene_first"));
    return;
  }
  HUENEW.slots = [
    { time: "07:00", scene: scenes[0] },
    { time: "18:00", scene: scenes[scenes.length > 1 ? 1 : 0] },
  ];
  HUENEW.days = [1, 1, 1, 1, 1, 1, 1];
  HUENEW.name = "";
  HUENEW.mode = "allday";
  showPopup("hue-all-day", true);
}

/* The bridge's names of the days, in the order of the day buttons (Sunday first, as in the Hue app). */
var HUE_DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

var HUE_DAYS = ["hn_day_sun", "hn_day_mon", "hn_day_tue", "hn_day_wed", "hn_day_thu", "hn_day_fri", "hn_day_sat"];

function hueAllDayPage(b) {
  var box = mk("div");
  b.appendChild(box);
  var scenes = hueRoomScenes();
  function draw() {
    box.innerHTML = "";
    var w = mk("div", "sqw pane"),
      inp = mk("input", "sq");
    inp.type = "text";
    inp.maxLength = 32;
    inp.placeholder = _T("hn_name_of_the_scene");
    inp.value = HUENEW.name;
    inp.addEventListener("input", function () {
      HUENEW.name = inp.value;
    });
    w.appendChild(inp);
    box.appendChild(w);
    box.appendChild(mkHint(_T("hn_all_day_hint")));
    HUENEW.slots.forEach(function (s, i) {
      var r = mk("div", "pill pane hn-slot"),
        t = mk("input", "sq hn-time"),
        sel = mk("select", "hn-pick");
      t.type = "time";
      t.value = s.time;
      t.addEventListener("change", function () {
        if (t.value) s.time = t.value;
      });
      scenes.forEach(function (k) {
        var o = mk("option");
        o.value = k;
        o.textContent = A(k).name || k;
        if (k === s.scene) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () {
        s.scene = sel.value;
      });
      var rm = mk("div", "rnd pane sm", svg("close"));
      rm.addEventListener("click", function () {
        if (HUENEW.slots.length <= 1) return;
        HUENEW.slots.splice(i, 1);
        draw();
      });
      r.appendChild(t);
      r.appendChild(sel);
      r.appendChild(rm);
      box.appendChild(r);
    });
    box.appendChild(
      pill("plus", _T("hm_add_a_time"), {
        tap: function () {
          if (HUENEW.slots.length >= 8) return;
          HUENEW.slots.push({ time: "12:00", scene: scenes[0] });
          draw();
        },
      })
    );
    var days = mk("div", "hn-days");
    HUE_DAYS.forEach(function (key, i) {
      var d = mk("div", "rnd pane hn-day" + (HUENEW.days[i] ? " on" : ""));
      d.textContent = _T(key);
      d.setAttribute("role", "button");
      d.setAttribute("aria-pressed", HUENEW.days[i] ? "true" : "false");
      d.tabIndex = 0;
      var flip = function () {
        HUENEW.days[i] = HUENEW.days[i] ? 0 : 1;
        d.classList.toggle("on", !!HUENEW.days[i]);
        d.setAttribute("aria-pressed", HUENEW.days[i] ? "true" : "false");
      };
      d.addEventListener("click", flip);
      d.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          flip();
        }
      });
      days.appendChild(d);
    });
    box.appendChild(days);
    box.appendChild(
      pill("check", _T("hn_save"), {
        tap: function () {
          hueSaveAllDay();
        },
      })
    );
  }
  draw();
}

function hueSaveAllDay() {
  var name = (HUENEW.name || "").trim();
  if (!name) {
    toast(_T("hn_give_it_a_name"));
    return;
  }
  if (!HUENEW.days.some(Boolean)) {
    toast(_T("hn_pick_a_day"));
    return;
  }
  var slots = HUENEW.slots
    .slice()
    .sort(function (x, y) {
      return x.time.localeCompare(y.time);
    })
    .map(function (s) {
      return { time: s.time, scene: hueSceneUid(s.scene) };
    });
  serviceResponse("hue_plus", "create_daily_smart_scene", {
    name: name,
    group: HUENEW.g.id,
    group_type: HUENEW.g.type,
    slots: slots,
    days: HUENEW.days
      .map(function (on, i) {
        return on ? HUE_DAY_NAMES[i] : "";
      })
      .filter(Boolean),
  }).then(
    function () {
      toast(_T("hn_scene_saved") + name);
      closeSheet();
    },
    function () {
      toast(_T("hn_couldn_t_save_the_scene"));
    }
  );
}

/* ---- colour palette from a photo ---- */

/* k colours from the pixels (as [r,g,b]), by k-means; the most common first. A photo is shrunk first, so this is quick. */
function huePalette(pixels, k) {
  if (!pixels.length) return [];
  var centers = [];
  for (var i = 0; i < k; i++) centers.push(pixels[Math.floor(((i + 0.5) * pixels.length) / k)].slice());
  var groups;
  for (var step = 0; step < 8; step++) {
    groups = centers.map(function () {
      return [];
    });
    pixels.forEach(function (p) {
      var best = 0,
        bd = 1e12;
      centers.forEach(function (c, ci) {
        var d = (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]) + (p[2] - c[2]) * (p[2] - c[2]);
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      groups[best].push(p);
    });
    centers = centers.map(function (c, ci) {
      var g = groups[ci];
      if (!g.length) return c;
      return [0, 1, 2].map(function (x) {
        return Math.round(
          g.reduce(function (s, p) {
            return s + p[x];
          }, 0) / g.length
        );
      });
    });
  }
  return centers
    .map(function (c, ci) {
      return { c: c, n: groups[ci].length };
    })
    .filter(function (x) {
      return x.n > 0;
    })
    .sort(function (x, y) {
      return y.n - x.n;
    })
    .map(function (x) {
      return x.c;
    });
}

function huePhotoPixels(img) {
  var c = document.createElement("canvas"),
    scale = Math.min(1, 48 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  var ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  var d = ctx.getImageData(0, 0, c.width, c.height).data,
    out = [];
  for (var i = 0; i < d.length; i += 4) {
    var lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (d[i + 3] > 200 && lum > 25) out.push([d[i], d[i + 1], d[i + 2]]); /* near-black pixels would only make dark lights */
  }
  return out;
}

function huePhotoPage(b) {
  var lights = hueSelectedEntities(),
    sw = mk("div", "hn-swatches"),
    file = mk("input");
  file.type = "file";
  file.accept = "image/*";
  b.appendChild(mkHint(_T("hn_photo_hint")));
  b.appendChild(
    pill("cam", _T("hn_choose_a_photo"), {
      tap: function () {
        file.click();
      },
    })
  );
  b.appendChild(sw);
  file.addEventListener("change", function () {
    var f = file.files && file.files[0];
    if (!f) return;
    var img = new Image();
    img.onload = function () {
      var colors = huePalette(huePhotoPixels(img), Math.min(5, Math.max(2, lights.length)));
      URL.revokeObjectURL(img.src);
      if (!colors.length) {
        toast(_T("hn_no_colours_in_that_photo"));
        return;
      }
      sw.innerHTML = "";
      colors.forEach(function (c) {
        var s = mk("span", "hn-sw");
        s.style.background = "rgb(" + c.join(",") + ")";
        sw.appendChild(s);
      });
      /* Each light gets one of the colours, in turn; the lights show it at once. */
      lights.forEach(function (id, i) {
        callRaw("light", "turn_on", { entity_id: id, rgb_color: colors[i % colors.length], brightness: 255 });
      });
      b.appendChild(
        pill("check", _T("hn_use_these_colours"), {
          tap: function () {
            hueAskName("custom");
          },
        })
      );
    };
    img.onerror = function () {
      toast(_T("hn_couldn_t_open_that_photo"));
    };
    img.src = URL.createObjectURL(f);
  });
}

/* ---- changing a scene that exists ---- */

/* The scene's own room or zone is shown, then its lights are set as the scene has them, the light popup opens on all of them, and the checkmark records what they show as the scene. */
/* The colour wheel editor on the scene's own lights, with SAVE: no page to choose lights first (the editor's tiles pick which light the wheel sets). */
function hueSceneEdit(id) {
  var uid = hueSceneUid(id);
  if (!uid) {
    toast(_T("hn_no_hue_lights_here"));
    return Promise.resolve();
  }
  /* resolves when the editor is open, or when it was said why it cannot be */
  return hueLoadData().then(
    function (data) {
      var scene = data.scenes.filter(function (s) {
        return s.id === uid;
      })[0];
      var lights = ((scene && scene.lights) || []).map(hueLightEntity).filter(Boolean);
      if (!lights.length) {
        toast(_T("hn_no_hue_lights_here"));
        return;
      }
      var room = data.groups.filter(function (g) {
        return g.id === scene.group_id;
      })[0];
      return hueEditOpen(id, A(id).name || A(id).friendly_name || "", lights, room ? room.lights.map(hueLightEntity).filter(Boolean) : []);
    },
    function () {
      toast(_T("hn_couldn_t_read_the_hue_bridge"));
    }
  );
}

function hueEditOpen(id, name, lights, candidates) {
  var uid = hueSceneUid(id);
  if (!uid || !lights.length) {
    toast(_T("hn_no_hue_lights_here"));
    return Promise.resolve();
  }
  /* The scene is shown still while its lights are set: playing, its colours would move under the person's choices and be recorded as they pass. */
  var moving = A(id).is_dynamic !== false && HUESCENES.active(H(), id),
    shuffles = A(id).is_dynamic !== false && hueplus.has(H(), "preview_scene_colors");
  /* a plain recall of a scene that starts moving by itself plays it, so it is asked for still */
  if (hueplus.has(H(), "show_scene_still")) call("hue_plus", "show_scene_still", { scene: uid });
  else call("scene", "turn_on", { entity_id: id });
  var opened;
  var done = new Promise(function (resolve) {
    opened = resolve;
  });
  setTimeout(function () {
    opened();
    editLights({
      name: name,
      icon: "palette",
      lights: lights,
      candidates: function () {
        return candidates;
      },
      /* "Colors" of a moving scene, as in the app's editor: its colours are given out to these lights again, at once; the checkmark keeps them. */
      actions: shuffles
        ? [
            {
              icon: "shuffle",
              label: _T("app_colors"),
              run: function (now) {
                var ids = now.map(function (e) {
                  return A(e).hue_light_id;
                });
                return serviceResponse("hue_plus", "preview_scene_colors", { scene: uid, lights: ids }).catch(function (e) {
                  toast(_T("hm_the_bridge_did_not_accept_this"));
                  throw e;
                });
              },
            },
          ]
        : [],
      /* left without saving, a scene that was moving moves again */
      onCancel: function () {
        if (moving) hueSceneStart(id, true);
      },
      /* The lights the editor ends with are the scene's lights, each as it looks now. */
      onSave: function (acts, ended) {
        var ids = (ended || []).map(function (e) {
          return A(e).hue_light_id;
        });
        return Promise.resolve(callRaw("hue_plus", "update_scene", { scene: uid, record_current: true, lights: ids })).then(
          function () {
            if (moving) hueSceneStart(id, true);
            toast(_T("hn_scene_saved") + name);
            return true;
          },
          function () {
            toast(_T("hn_couldn_t_save_the_scene"));
            return false;
          }
        );
      },
    });
  }, 900);
  return done;
}

function hueSceneRename(id) {
  HUENEW.target = id;
  HUENEW.name = A(id).name || "";
  hueAskName("rename");
}

function hueRenameNow(name) {
  var uid = hueSceneUid(HUENEW.target);
  if (!uid) return;
  Promise.resolve(callRaw("hue_plus", "set_name", { resource: "scene", id: uid, name: name })).then(
    function () {
      toast(_T("hn_scene_saved") + name);
      closeSheet();
    },
    function () {
      toast(_T("hn_couldn_t_save_the_scene"));
    }
  );
}

/* Deleting a scene from the bridge, after a question; used by the trash of the section and by the scene's page. */
function hueSceneRemove(id) {
  var uid = hueSceneUid(id);
  if (!uid) return Promise.reject(new Error("no id"));
  return Promise.resolve(callRaw("hue_plus", "delete_scene", { scene: uid, confirm: true })).then(function () {
    toast(_T("hn_scene_deleted"));
  });
}

/* The styles of these pages. */
var HUE_NEW_CSS =
  ".hn-slot{display:flex;align-items:center;gap:10px;padding:8px 12px}\n.hn-time{width:auto;flex:none;background:transparent;color:inherit;border:0;font-size:var(--fs-m)}\n.hn-pick{flex:1;min-width:0;background:transparent;color:inherit;border:0;font-size:var(--fs-m)}\n.hn-days{display:flex;justify-content:space-between;gap:6px;margin:var(--sp) 0}\n.hn-day{width:40px;height:40px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-weight:600}\n.hn-days .hn-day.on{background:color-mix(in srgb,var(--acc) 55%,var(--f-card));border-color:var(--acc)}\n.hn-swatches{display:flex;gap:8px;margin:var(--sp) 0}\n.hn-sw{flex:1;height:40px;border-radius:var(--r-m);border:1px solid var(--f-line)}";

/* The styles of a Hue light made of zones (a gradient tube or strip), as in the Hue app: pins with a smooth blend (Linear, Mirrored) or colours of their own
 (Scattered, Segmented). The dashboard shows a Style button on a light panel when a registered light style applies to the light (see epilogue.js). */

/* Whether the light has styles to choose: Hue Plus lists them in the light's gradient_modes. */
function hueStyleApplies(id) {
  return !!A(id).gradient_modes;
}

/* Whether the zones are blended into a line (the Linear and Mirrored styles); in Scattered and Segmented every zone is a colour of its own. */
function hueStyleBlends(id) {
  var m = A(id).gradient_mode;
  return !m || m === "interpolated_palette" || m === "interpolated_palette_mirrored";
}

/* The styles of a light made of zones, as in the Hue app: pins with a smooth blend (Linear, Mirrored) or colours of their own (Scattered, Segmented). */
var LP_STYLES = [
  ["interpolated_palette", "linear", "<circle cx='5' cy='8' r='2.4'/><circle cx='12' cy='8' r='2.4'/><circle cx='19' cy='8' r='2.4'/><path d='M3 16h18'/>"],
  ["interpolated_palette_mirrored", "mirrored", "<circle cx='6' cy='8' r='2.4'/><circle cx='18' cy='8' r='2.4'/><path d='M12 3v16M3 16h18'/>"],
  ["random_pixelated", "scattered", "<circle cx='5' cy='11' r='2.4'/><circle cx='12' cy='6' r='2.4'/><circle cx='19' cy='12' r='2.4'/>"],
  ["segmented_palette", "segmented", "<circle cx='5' cy='8' r='2.4'/><circle cx='12' cy='8' r='2.4'/><circle cx='19' cy='8' r='2.4'/><path d='M3 16h4M10 16h4M17 16h4'/>"],
];

function lpStyleIcon(mode) {
  var s = LP_STYLES.filter(function (x) {
    return x[0] === mode;
  })[0];
  return "<svg viewBox='0 0 24 24'>" + (s ? s[2] : LP_STYLES[0][2]) + "</svg>";
}

/* The popup of the style button. Tapping a style changes the light at once; the orientation turns the zones around (Linear and Mirrored). */
function lpStylePopup(b, id) {
  var box = mk("div"),
    tiles = {};
  b.appendChild(sep(_T("mode"), "palette"));
  var g = mk("div", "gridl g2 lp-modes");
  LP_STYLES.forEach(function (s) {
    var el = mk("div", "lp-mode", "<svg viewBox='0 0 24 24'>" + s[2] + "</svg>");
    el.appendChild(mk("div", "lp-mode-n")).textContent = _T(s[1]);
    el.setAttribute("role", "button");
    el.addEventListener("click", function () {
      call("hue_plus", "set_style", { light: A(id).hue_light_id, style: s[1] });
    });
    tiles[s[0]] = el;
    g.appendChild(el);
  });
  b.appendChild(g);
  b.appendChild(box);
  function paint() {
    var mode = A(id).gradient_mode,
      offered = A(id).gradient_modes || [];
    Object.keys(tiles).forEach(function (k) {
      tiles[k].classList.toggle("picked", k === mode);
      tiles[k].style.display = offered.indexOf(k) < 0 ? "none" : "";
    });
    box.innerHTML = "";
    if (mode === "interpolated_palette" || mode === "interpolated_palette_mirrored") {
      box.appendChild(sep(_T("orientation"), "swap"));
      box.appendChild(
        pill("swap", _T("turn_the_colours_around"), {
          tap: function () {
            call("hue_plus", "set_style", { light: A(id).hue_light_id, flip: true });
          },
        })
      );
    }
  }
  paint();
  reg(function () {
    if (b.isConnected) paint();
  });
}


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
