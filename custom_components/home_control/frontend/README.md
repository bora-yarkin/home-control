# Dashboard panel

A Home Assistant custom panel (`panel_custom`, `embed_iframe: true`). It shows and controls the home; it does not replace
Home Assistant. Anything that Home Assistant does well (automations, helpers, groups, templates) stays there.

## Files

| File | What it is |
| --- | --- |
| `dashboard-panel.js` | The panel element Home Assistant loads. Reads `version.json` (asked again up to three times when a request is lost), requests every file at once, runs them in order, passes `hass` on. The registries start loading as soon as the adapter has run, while the application's files run; the application waits for them itself. |
| `ha-adapter.js` | The only code that talks to Home Assistant. No other file sends a websocket message, calls a REST path or reads the connection; everything else calls `window.HA`. It loads the four registries, keeps them current (a changed entity is fetched by itself, the small registries are loaded again), keeps the copy of them for the next visit (see *Copies on this device*) and decides what to do when a page comes back after being away. |
| `camera-stream.js` | Live camera playback: WebRTC, then HLS, with black-picture and stall recovery (`HA.camera`), push to talk to a camera (`CameraTalk`) and the microphone sent to a door call (`IntercomTalk`). |
| `dashboard-app.js` | The entry of the application. It runs the files below, in the order of `files` in `version.json`. |
| `app/*.js` | The application, split by feature (`lights.js`, `vacuum.js`, `editor.js`, ...). They share one global scope and run in the order of `files` in `version.json`; the first line of each file says what it holds. `app/main.js` is last and starts the app. They reach Home Assistant only through `window.HA` and integration specifics only through `window.Integrations`. |
| `app/lighteditor.js` | The light popup as part of an editor: opens the dashboard's own light popup (colour wheel, groups separated into single lights, effects) as a layer; its checkmark keeps what the lights show in the scene, and closing after a change asks whether to keep it or put the lights back. Used by the classic scene editor. |
| `app/scenetab.js` | The Scenes page of a lights master's light popup (the palette tab after Effects): the section's own scenes (made from its +, `scn`) and the sources it chose (`msrc`), as round tiles in two rows, folders made by dropping a tile on another (`mf`), the order (`mtop`), and the pen and three dots of the scene that plays. Hue Plus's room view has the same folders. |
| `app/mastersettings.js` | What a lights master can be set to: the lights it controls (automatic, or chosen for it with a name and icon each), what its power button does (the lights, or a scene) and the sync tab; the pages that choose them. |
| `app/lightsmasters.js` | More than one lights master in a lights section (`masters` on the section: holders of the settings of a master, found by their own id), the page that makes one (a name and the lights, the section is not touched), moving and copying a master to another section (an automatic one is saved as manual with the lights it had), and the At a glance lights popup that lists the lights of the rooms and of the masters, each once, with the masters chosen in its settings as rows and the room a master is under (its page's, or the Home Assistant room of its lights). |
| `app/scenenew.js` | Making a scene: the + of a scenes section (administrators), the question classic or live, the areas of a live scene, and `guardUnsaved`, the one rule for everything that saves (see *Saving*). |
| `app/staticmaker.js` | Classic scenes: the editor (a light opens the light popup, other devices slide open in place, live scenes can be added), saving, deleting. |
| `app/vlights.js` | Lights that exist only in the dashboard: the Colors light of the live scene maker and its colours (up to 10), which answer to the light popup like a light made of zones. `core.js` reads them before Home Assistant's states and `callRaw` gives them the commands meant for them. |
| `app/livemaker.js` | The live scene maker: the light popup with the Colors light, the lights of the chosen areas, the effects and settings of the whole scene, preview and saving. `livescenes.js` keeps playing, sharing with Hue Plus and the scene's popup. |
| `app/sharing.js` | Settings, Siri and HomeKit: a row for every scene (live, Hue, classic) and sync switch with a HomeKit and a Shortcuts switch (decision D-23), and the page that says how to find a scene in the Shortcuts app. Administrators only. |
| `app/homekit.js` | The devices half of the Siri and HomeKit page (decision D-24): the HomeKit Bridge (making it, pairing it), what each device is shown as, the devices on the bridge and a TV's Home key. |
| `app/monitor.js` | Readings, lists and repeated tiles (decision D-54): what a reading widget reads of any entity (its state or an attribute path), its format, warning and problem limits and staleness (measured by Home Assistant's clock, `haNow`), the Value tile and List widgets, the repeat of a Popup or Folder (`@` is the tile's entity inside it), the problems that go to Attention (`monAlerts`) and the value picker of notes and state texts. Only reads; entity text is drawn as text. |
| `app/weather.js` | The weather (decisions D-65, D-66): a weather entity's readings in fixed units (°C, m/s, mm an hour, km) with what a service does not report taken from its condition (`wxModel`), its forecasts while something shows them (`wxForecast`, one subscription shared by its users), and the words and icons of conditions. Any weather integration. |
| `app/weatherpop.js` | The weather popup the header's weather item opens (D-65, D-68): now, the next 24 hours, today and the next 5 days with their range, the details the entity gives, the service's attribution, and the sky behind it all (starting with the header's clouds, D-73), with snow settling on its cards (D-71). |
| `app/sky.js`, `app/skyclouds.js`, `app/skyfall.js`, `app/skysurface.js` | The sky behind the header (D-66), an emulation of the weather's readings: the scene and its colours, the sun, the moon, the stars, lightning and the loop (`sky.js`); clouds and fog, textures made a few rows a frame (the first ones faster, brought in together: D-75) and moved by the wind (`skyclouds.js`); rain, snow, hail, dust and leaves, moved by the wind and its gusts (`skyfall.js`); what lands on the controls, drops that run down and fall, snow made only of the flakes that landed and drawn as grains with a few clumps that wrap round the controls, overflowing full piles and falling off, melting, kept on controls scrolled out of view, on a canvas that scrolls with a popup's content (`skysurface.js`). It draws on a host, which it watches so that it measures the controls again in the frame they change (D-72) (`SKYS.host`: the element, the selector of the controls things land on, the selector of the lines of text snow settles on, measured from their letters' ink (D-71)) and can draw several skies with one loop (`SKYI`: the header's, the weather popup's; `skyUse` makes one the current state), so a page background could be another one. It draws fewer particles when a frame takes too long. |
| `app/doorcall.js` | Door calls: the popup of a ringing intercom (camera, answer, end, unlock, talk, listen), opened by itself and when the dashboard is opened during a call, and the audio it uses (`docs/intercom-contract.md`). |
| `app/kinds.js` | Guided setup of a device that has other entities (a TV's remote, a camera's second stream, pan/tilt, privacy and detection entities): finds them by itself, offers a searchable list for the rest, keeps the links with the device, and says whether a TV gets the full or the basic remote. Add a kind of device in `DEVSETUP`. |
| `app/presence.js` | Wall mode's presence (decision D-79), only while presence is on for this device: the front camera read on the device at 4 small grey frames a second, movement and faces (pico.js) turned into close, in the room or nobody (`PRESENCE`), the room's brightness from the camera, and the walking calibration's full-screen countdown. Frames are examined and dropped: nothing from the camera is kept, sent or shown, and it calls no `HA` function. Without a camera it never says nobody. |
| `integrations.js` | Everything that is specific to one integration (samsungtv_smart, samsungtv, vizio, apple_tv, androidtv_remote, and the platforms that report whether a sleepy device answers); robot vacuums have no code here: the vacuum appliance is built from the entities a person chooses. It draws nothing and reads nothing from the page. |
| `dashboard.css` | Styles. |
| `mdi/` | Material Design Icons 7.4.47 (Apache 2.0, see `mdi/LICENSE.txt`): `index.json` is the list the icon picker searches, `a.json` to `z.json` hold the drawing paths by first letter. Same data as the npm package `@mdi/svg@7.4.47`. Nothing is fetched from the internet or from Home Assistant's own files. |
| `vendor/hls.min.js` | hls.js 1.5.13, loaded only when HLS is needed. Same bytes as cdnjs (`sha512-bqtMkEqGSOPPb8qbYSd9gHwR7C5mgmN+Z5Uaquvhana/U9H3zppGvlLV9HOdM7eYHF/GzzhS1lOGzCMhUvYcjQ==`, source map comment removed). |
| `vendor/pico.js`, `vendor/facefinder` | pico.js (face finder) and its face cascade, by Nenad Markuš, MIT (see `vendor/pico-LICENSE`); loaded by `app/presence.js` only when presence is on. `pico.js` from github.com/nenadmarkus/picojs at commit `afffa50ec4134a47005f2cbf8112eaa69f65f37e`, sha256 `785b981cc79e5fa3f7557dc3fa7773629d7529994d7627de41b77d8687649309`; `facefinder` from github.com/nenadmarkus/pico `rnt/cascades/facefinder` at commit `7d550c78b2c31a4e1dfc5bcdfe9da013297b5cc8`, sha256 `d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd`. Both unchanged. |
| `version.json` | `{"version": N, "files": [...], "languages": {...}}`. `languages` names the language packs; `app/strings.js` and the pack are loaded by the panel before everything else. Raise N after changing any other file. `files` lists the files `dashboard-app.js` runs, in order; the panel requests them all together with the stylesheet while the registries load. |

## Building blocks: change one place, every popup follows

Popups are made of a few shared pieces. A popup that needs one of these uses it and does not make its own; a change to the piece changes every popup that has it. Search these names before writing a new element.

| Piece (file) | Makes |
| --- | --- |
| `POPUP_DEFS` (`popups.js`) | Which popup opens for which key: one entry per popup, a function of the key's id that gives `{ title, icon, build(body) }`. A new popup is a new entry, opened with `showPopup(key)`. Keys of plugins are in `PLUGIN_PAGES`. |
| `pill`, `sel`/`selectTile`, `seg`, `sep`, `hintRow`, `rbtn` (`widgets.js`) | The row (icon, name, line under it, value, check or switch), the dropdown tile and its menu, the segmented choice, the heading line, the grey explanation, the round button. |
| `flagPill`, `segField`, `iconChoices` (`widgets.js`) | A row that switches one yes/no setting of an object, a segmented choice with its explanation, a row of round icon buttons. |
| `numberTile`, `toggleTile`, `pressTile`, `settingTile`, `readingsList`, `entityGroups`, `foldBlock` (`controls.js`) | Any entity as a compact tile or reading: the way to show many entities without a column of rows. |
| `bottomSheet`, `askSheet`, `confirmDlg` (`widgets.js`) | Every question: at the bottom of the screen, the same sheet everywhere. |
| `guardUnsaved` (`scenenew.js`) | The one rule for a form that saves: the checkmark, and Save / Discard when it is closed with changes. |
| `condDraft` (`conditions.js`) | A new condition (of a section, an item, a "text when" or an alert) as a draft: nothing is saved until its checkmark (decision D-55). |
| `rdSettings`, `rdStatus`, `rdText`, `optRow`, `limitRow`, `iconFold`, `insertValueRow` (`monitor.js`) | A reading's settings and what it is now; a dropdown whose "nothing" has words; a number with its name beside it; a fold that lines up with the rows around it; the row that inserts a value token. |
| `servicePick` (`actions.js`) | Choosing one Home Assistant action from the searchable list where only its name is kept. |
| `redrawBox`, `swapContent` (`manage.js`) | Draw a popup's content again, with or without the slide. |
| `iconPick` (`icons.js`), `textRow` (`manage.js`), `dropRow` (`appearance.js`), `entRow` (`devices.js`), `pickEntity` (`widgets.js`) | The icon list, the name field, a dropdown row, a read-only line, the entity picker. |
| `registerWidget`, `widgetDef`, `sizeOf`, `widgetRow` (`widgetkinds.js`), `homewidgets.js` | A widget is a device of kind `widget` with a type and settings (`wx`); the type, registered here, says what it is, its sizes, how its settings are checked, drawn and edited. A Section is a grid of four columns (`xs` 1, `s` 2, `m` and `l` 4). The overviews, the lights master and the home screen widgets are types. |
| `app/remotemaster.js` | The Remote master widget (D-31): one remote for a TV, what is plugged into it and speakers |
| `devManage` and the `dev*Tab` functions (`manage.js`) | A device's settings: one function for each tab (Look, Options, Placement, More) and one for each kind's options. A new kind's options are one more function called from `devOptionsTab`. |

The light popup (`lightpanel.js`) is a design of its own (the `lp-*` rules) and is changed on its own.

To see that a change left every popup as it was, the test harness (`tests/frontend/harness`, see its README) measures them: `auditSurfaces` for radius, padding, alignment and overlaps, `snapshotSurfaces` to compare the markup of two versions of the code.

## Updating

1. Edit the file(s).
2. Raise `version` in `version.json`. Every file, including the ones `dashboard-app.js` loads, is requested as `file?v=N`, and `version.json` itself is fetched with a unique
   address each time, so browsers and Cloudflare never serve an old file.
3. Reload the panel.

To add a file, put it in `app/` and add it to `files` in `version.json` (a test fails when the two differ); no change to the panel configuration is needed.

`dashboard-panel.js` is requested by Home Assistant itself with the `?v=` from `panel_custom` in `configuration.yaml`.
Only a change to this one file needs that number raised (and a Home Assistant restart).

## Copies on this device (decision D-21)

Two copies of the last visit are kept in the browser's local storage, under the user id, so that a page is drawn at once and the real data replaces them in place:

| Key | What | Written | Not used when |
| --- | --- | --- | --- |
| `home_control_registry_v1` (`ha-adapter.js`) | the registries as the page reads them, and what the plus integrations replace | once the four registries have come from Home Assistant, then a few seconds after the last change | another user, another version, more than 30 days old, not readable, no signed-in user |
| `home_control_layout_v1` (`app/store.js`) | the saved dashboard | when the real one is read, and after each save that succeeded | another user, not a dashboard (`v` is not 1), no signed-in user |

Nothing is saved on top of a copy: `storeSave` waits until the real saved dashboard has been read (`STORE_NET`), and a save that failed because the connection was down (`HA.isTransportError`) is made again when it is back. A new dashboard starts empty, and only once Home Assistant has answered the registries (`HA.registriesLoaded()`), which the guided setup (`app/setup.js`) reads. A browser that refuses storage starts as before. `db_prefs` (the person's choices) is the same kind of copy and was there before.

## When a page comes back

The adapter reads the connection's own state (`connection.connected`), not Home Assistant's copy `hass.connected`, which is updated a moment after the connection says "ready". A page that was hidden for a minute or more remakes its connection at once (Home Assistant closes the connection of a page that does not answer its pings, every 55 seconds); a shorter absence asks a ping first and remakes the connection when none is answered within two seconds.

## What it needs from Home Assistant

A plus integration can declare in `home_control.json` that its entities replace another integration's (`replaces`; Hue Plus: `["hue"]`). `ha-adapter.js` then leaves an entity of the replaced integration out of the registry it hands to the panel when an enabled entity of the plus integration with the same domain and unique id stands in for it (`withoutReplaced`); one it has no entity for stays. This holds whether the plus integration hid and renamed the original entities or left them alone and ended its own in `_plus`. Home Control tells the adapter what each integration replaces (`home_control/plugins`); if it cannot, nothing is left out.

If an update to Home Assistant breaks the panel, these are the only places to look, and every one is used only from
`ha-adapter.js`.

From the `hass` object that Home Assistant gives a custom panel: `states`, `services`, `config`, `user`, `locale`,
`connected`, `callService`, `callApi` (the REST paths below) and `connection` (`sendMessagePromise`, `subscribeMessage`,
`subscribeEvents`, `addEventListener`, `ping`, `reconnect`). `ping` and `reconnect(true)` are used when the page comes back (a connection that does not answer a ping within two seconds is remade at once instead of waiting for the browser to give up on it).

Websocket commands:

- `config/entity_registry/list`, `config/device_registry/list`, `config/area_registry/list`, `config/floor_registry/list`
- `config/entity_registry/get_entries` (`entity_ids`; answers an object with the entry, or `null` for an entity that no longer exists): a changed entity is read with it instead of loading the whole entity registry again. An event that does not name its entity, a failed answer and a burst of more than 200 entities are answered with a full load, and so is every reconnect (the events of that time were missed).
- events `entity_registry_updated`, `device_registry_updated`, `area_registry_updated`, `floor_registry_updated`
- `frontend/get_user_data`, `frontend/set_user_data`, `frontend/get_system_data`, `frontend/set_system_data`, `frontend/subscribe_system_data` (dashboard changes made by anyone arrive as they happen and are applied to the open page in place; nothing reloads or rebuilds the page)
- `history/history_during_period`, `logbook/get_events`, `recorder/statistics_during_period`
- `config/auth/list` (administrators only)
- `camera/webrtc/get_client_config`, `camera/webrtc/offer`, `camera/webrtc/candidate`, `camera/stream`
- `auth/sign_path` (a camera intercom's Listen button plays the stream at `ix.listen` from an address signed for a minute)
- `call_service` with `return_response` (`HA.serviceResponse`; the vacuum appliance's no-go zones, see `docs/vacuum-appliance.md`)
- `camera/capabilities` (`HA.camera.capabilities`: whether a camera takes the microphone, `two_way_audio`)

REST: `POST` and `DELETE` `config/automation/config/<id>` (notification rules; the same call the automation editor makes) and `config/script/config/<id>` (the room-off scripts, see below),
`/api/camera_proxy/<entity>?token=` (snapshot behind the live picture), and the configuration flows of the Group helper (`config/config_entries/flow`, `.../options/flow`, `DELETE config/config_entries/entry/<id>`) with the websocket commands `config/entity_registry/get` and `config_entries/update`: administrators make, change, rename and delete a light group (`HA.lightGroups`, used by `app/lightgroups.js` and the add popup `app/addpopup.js`; decision D-22).

What the adapter offers the rest of the panel: `HA.hass()` (a plain-data view of Home Assistant plus `callService`, not the `hass` object itself), `HA.data.get/set`, `HA.history`,
`HA.logbook`, `HA.statistics`, `HA.users`, `HA.entityRegistry`, `HA.serviceResponse`, `HA.onConnection`, `HA.camera.*`,
`HA.route`, `HA.automations`, `HA.lightGroups`.

Services called: `light`, `switch`, `fan`, `climate`, `cover`, `lock`, `siren`, `vacuum`, `media_player`, `remote`, `scene`,
`number`, `select`, `button`, `homeassistant.update_entity`.

## Integration-specific parts (`integrations.js`)

When an integration changes a service or an attribute, fix it in this file only.

- **samsungtv_smart**: `media_player.play_media` with type `send_text` (typing on the TV). The built-in `samsungtv` has none,
  so the keyboard button only shows for `samsungtv_smart` entities.
- **apple_tv**: `apple_tv.set_keyboard_text`.
- **androidtv_remote**: only the remote layout; commands go out as `remote.send_command`.

## Live scenes (Home Control's own integration)

Live scenes and areas are played by Home Control's integration for every light (`live/`, decision D-12); the panel keeps no engine of its own.

- **Services:** `home_control.scene_start`, `scene_update`, `scene_freeze`, `scene_play`, `scene_stop`, `scene_save`, `scene_delete`, `area_save`,
  `area_delete`, `locate_light` ("identify" on the area editor) and `get_library`. Running scenes are shown from `sensor.home_control_live_scenes`,
  which the panel finds through its integration.
- **Plus integrations (decision D-13):** a brand's plus integration (Hue Plus) declares itself in `home_control.json` and plays its own lights' own
  effects through a service of its own. Without one, every light is played through `light.turn_on`.
- **Lights that cannot fade:** a light with no transition support is given single commands at the scene's *Update rate (experimental)* (1 to 60 per second, default 2); a light that can fade gets its own smooth fade.
- **Importing a scene** from another system (*Import a live scene*) is a source a plugin registers (`registerSceneImport`): Hue Plus reads Hue's scenes from
  the bridge. Without a source the dashboard does not offer it. Nothing else about live scenes needs a plugin.

## The address bar

The panel runs in a frame that Home Assistant owns. The current page is kept in the `#` part of Home Assistant's address using
`window.parent` (`HA.route`). If the parent is not reachable it falls back to `sessionStorage`.

## Stored data

Pages, rooms and devices are in Home Assistant system data `dashboard`; per-user options in user data `dashboard_prefs`.
Local preferences use `localStorage` keys beginning `db_` and `dh_`.

## Saving

Everything that has something to save looks and behaves the same: the classic scene editor, the live scene maker, the area editor (and the bridge's light placement), the light editor and a device of the Hue Plus menu. Its popup has a **checkmark next to the close button**; the checkmark saves and goes on (the popup closes for the scene editors, one page back for the rest). Closing it in any way (the close button, the back arrow, tapping outside) after a change asks *Unsaved changes: Save / Discard changes / Cancel*, and *Save* is the checkmark. There is no other Save button. An editor registers with `guardUnsaved({dirty, save(leave), discard, done, inner})` (`scenenew.js`), which also puts the checkmark in the header (`popupCheck` in `popups.js`): `save` returns `false` when it cannot save (it says why and the editor stays open), or a promise of whether it did (the bridge). `inner` marks a page that is one step of a larger edit; it asks on closing but not on the way back.

## Plugins (`app/pluginapi.js`, `docs/plugin-api.md`)

A plus integration adds pages to the dashboard through the plugin API (`window.HomeControl`, version 1), documented in `docs/plugin-api.md`. Home Control loads the script a loaded
integration names under `menu` in its `home_control.json`, for administrators only, from that integration's own static folder. The script registers its pages (`PLUGIN_PAGES`), a category in
Settings (`PLUGIN_SETTINGS`), its texts and, for areas it owns, the hooks the area editor calls (`PLUGIN_AREA`: an import row, actions, the lights, saving, per-light rows). Hue Plus is the first:
its menu (the Settings category *Hue Plus*), the entertainment areas of the bridge and their placement, and their texts are Home Control's own (`frontend/hueplus/src` at the repository root, built into `frontend/hueplus.js` by `scripts/build_hueplus.py`; loaded only while Hue Plus is loaded, decision D-51),
not here. Hue's scenes (their rows, popup and tiles in the light panel, and importing one), the Spotify sync and the Hue Play HDMI Sync Box (rows of the Lights section and their popups,
and what plays on a light) and the style button of a gradient light are Hue Plus's too, through `registerSceneKind`, `registerSceneImport`, `registerDeviceKind`, `registerPlayback` and `registerLightStyle`
(the dashboard asks `pluginSceneKind`, `pluginDeviceKind`, `pluginPlays` and `pluginStyle` when it draws); a plugin that registers after the page was drawn makes the page draw again. What a *light made of zones* is
(a light that reports `zone_colors` and lists its zone lights in `entity_id`: its markers, its place in an area and in a live scene) is the dashboard's, for any brand; only the choice of Hue's gradient styles is Hue Plus's. Everything that saves still looks and behaves the same: a checkmark next to the close button, and closing with changes that are not saved asks (`guardUnsaved`).

## Trying a change

`tests/frontend/harness/` runs the real panel against a pretend Home Assistant that writes nothing; see its README.

## Everything off in a room (`app/roomoff.js`)

A round power button sits first in the header's group of buttons (before search and settings) on every room's page that has something to switch off. It turns off every device on that room's pages (lights, media players, climate, fans, switches; hidden devices are left out; a light group and its lights count once), stops live scenes on those lights, and respects each person's view-only and confirm settings like a scene does.

The dashboard also keeps one script per room in Home Assistant, `script.home_control_<room id>_off` (the room id is the one in the dashboard's layout, for example `r_living_room`), built from the same list, so an automation, a physical button or a voice assistant can run it. An administrator's dashboard writes the scripts when it starts and 3 seconds after any layout change: it reads each script first and writes only what differs, creates a missing one, and removes the script of a room that is gone or empty, but only one whose description carries the dashboard's mark (`home_control_room_off`). Edit the room's devices in the dashboard, not the script: changes made to the script are overwritten.

## Popups and questions

- **Questions and short entries are one bottom sheet** (`bottomSheet`, `askSheet`, `confirmDlg` in `app/widgets.js`): "Are you sure", "Unsaved changes" and the TV's keyboard slide up from the bottom, with the choices as full-width buttons and Cancel last. Nothing opens in the middle of the screen; there is no dialog style for it. `confirmDlg(text, fn, label)`: a `label` (Delete, Remove) names the button for what it does and shows it as a risk.
- **Two ways to save, and only two.** A popup that edits one thing as a whole (a scene, an area, a light in a scene, a new group, the group's settings, the add checklist) changes a draft: a checkmark next to the close button saves it, and closing with changes asks Save or Discard changes (`guardUnsaved` in `app/scenenew.js`). Settings of a device or a section change at once and say Saved with Undo.
- Opening one popup from another stacks it (a back arrow); a popup opened over another and closed returns to it (`LAYERS`).

