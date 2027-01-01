# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/). Versions follow [semantic versioning](https://semver.org/).

## [Unreleased]

## [0.60.0] - 2027-01-02

### Added

- Wall mode: the screen can go black when nobody is there by **any motion, occupancy or presence sensor** of Home Assistant, not only by the device's own camera. The Home Assistant app's *Camera motion* sensor works also where the browser gives no camera, as on a page without https; it comes first in the list on its own device.
- **Open the sidebar** at the top of the settings popup, for administrators and everyone else, where Home Assistant's sidebar is out of sight: on a phone, where a slide from the edge does not reach it, and in full screen.
- Wall mode: **Full screen**, for each device. Home Assistant's sidebar goes away on the dashboard and the wall screen alike, and the bar at the top takes the dashboard's colour, black with the wall screen. Both come back when it is switched off or the dashboard is left. In the Home Assistant app, *Hide status bar* in its Kiosk mode takes that bar away too.

### Changed

- Wall mode's page of a device has sections (What it shows, When, Brightness) and folds the rest away. A row that would do nothing on the device is not shown, and the page says why a camera cannot be used. *Home Assistant app* is now *Control the real screen brightness*, a switch that finds the device's app by itself.

### Fixed

- Wall mode darkened the whole dashboard, also while it was in use. The dark layer is now over the wall screen only.
- A device whose name has an apostrophe ("Robin's iPad") was not matched to its Home Assistant app: its name was shown as `robins_ipad`, and an iPad was sent Android's commands.
- A dropdown is as tall as its list when the screen has the room, and scrolls only when it does not. It was never taller than about seven rows, so a TV's last apps had to be scrolled to.

## [0.59.0] - 2027-01-01

### Added

- *Siri and HomeKit*: **a scene's switch can stay on while the scene plays**, for any scene: live scenes, auto scenes, scenes of steps, and scenes of any integration. It follows the scene also when it was started elsewhere, where the integration says which scene is the current one; otherwise it stays on until another scene starts or something the scene set changes. Switching it off turns the scene's lights off. Without the setting it lets go after a second, as before.
- **All lights off** as one switch in the Home app, for any light group or any room. It is on while the lights are all off.
- **Any number setting as a dimmer** in the Home app (`number` and `input_number`): a TV's backlight, a volume, a speed.

### Changed

- *Siri and HomeKit* is a new page: it lists only what is in the Home app, by room, with a search. Everything else is behind *Add to the Home app*, a list for each kind with its rooms folded. A tap on a row opens its settings and *Remove*.
- A scene added from now on is a switch that Home Control makes, hidden in Home Assistant. Scenes that are in the Home app already stay as they are until they are changed there.

## [0.58.1] - 2026-12-29

### Fixed

- Hue menu: a lighting schedule made in the Hue app that turns the lights off now shows *Off* as its choice when it is edited, and is saved as *Off*. It showed no choice before. Hue Plus 0.31.6 also keeps the fade set in the Hue app.

## [0.58.0] - 2026-12-28

### Added

- **Every scene is a Home Assistant scene.** Auto scenes, scenes of device steps and live scenes each have a `scene` entity in the Home Assistant area of their room (`scene.bedroom_arctic`), so automations, Assist, Siri and buttons can start them without the dashboard being open. The entities follow the dashboard: a new scene gets one, a renamed or moved one is updated, a deleted one goes. An area or a name you choose in Home Assistant is kept. The dashboard's own lists do not show them a second time.

### Changed

- *Siri and HomeKit*: a live scene no longer needs its Shortcuts switch, as it has an entity from the start. Entities that existed keep their entity id. Which scenes are on the HomeKit Bridge does not change, except on a bridge that shows every scene.
- A backup no longer holds a list of published live scenes; an older backup that has one is still restored.

## [0.57.0] - 2026-12-28

### Changed

- An auto scene gives every light a still colour. It no longer starts an effect because of its name. An effect chosen for it in its three dots plays only on lights that can play it in the scene's colours; the other lights get a still colour. Other scenes bring effects as before.

## [0.56.4] - 2026-12-28

### Fixed

- The line through the colours of a gradient light on the colour wheel goes the short way between two of them, as the light itself does with Hue Plus 0.31.5.

## [0.56.3] - 2026-12-27

### Fixed

- An auto scene in a lights master's Scenes tab can be edited: once played there, it has the pen and the three dots beside it, like the other scenes, until another scene is played there or the lights are off.

## [0.56.2] - 2026-12-27

### Fixed

- An auto scene with a list of effects no longer starts one in the effect's own colours on a light that can play a later one of the list in the scene's colours.

## [0.56.1] - 2026-12-27

### Fixed

- The Hue Plus menu no longer offers MotionAware areas on a bridge that has none (a Hue Bridge v2). On such a bridge the menu needs Hue Plus 0.31.2 or later; with an earlier one it says "Couldn't read the Hue bridge".

## [0.56.0] - 2026-12-23

### Added

- A chart of percentages can use the whole scale from 0 to 100% (Percentage scale in its settings), so its height reads as a share. Automatic, the scale around the values, stays the default.

### Fixed

- A Status widget stays on its page. It was removed whenever the dashboard was loaded again, taken for the status section of an old version.
- The Status widget has the same rounded corners as the other cards.

## [0.55.2] - 2026-12-23

### Fixed

- An air conditioner that has no on and off commands of its own can be switched with its icon, in its popup and from the search. It is switched by its mode: off, or the mode it was last used in, from Home Assistant's history. When that is not known, its popup opens to choose one. Before, Home Assistant refused the command.
- The icon of a Remote master switches its default device on and off; it opened the remote.
- A room's everything off includes the devices of its Remote masters (the default, the supplementary ones and the speakers), each with its switch in the button's settings, and switches off an air conditioner that only has modes. A device that has no off command no longer keeps the others of its kind on.
- A scene switches off an air conditioner that only has modes, and its everything else off no longer fails for all air conditioners because of one such unit.
- The devices of a Remote master can be steps of a scene, and a scene's everything else off includes them (speakers are left on, as before).
- A player, fan or cover is only given the on, off, open and close commands it has; tapping the icon of one that cannot be switched opens its popup, and a player without them (a camera's speaker) has no power button.

## [0.55.1] - 2026-12-23

### Fixed

- The icon and name of a light that can only be switched on and off sat 12 px too far to the right.

## [0.55.0] - 2026-12-21

Wall mode for each wall device: five screens, screen protection for OLED screens, brightness that follows the room and whoever is there, and presence from the device's own camera (decision D-79).

**After updating, wall mode is off on every device.** Switch it on again on each wall device, from that device: Settings → Wall mode → This device. Its first settings come from your account's earlier wall choices.

### Changed

- **Wall mode is set per device, not per account.** One account can be signed in on two wall tablets and a phone that never shows wall mode. Settings → Wall mode lists This device first, then the other wall devices with when they were last seen; tap one to change its settings. Settings is for administrators, as before: an administrator can change or remove any wall device from any device, a phone or the Home Assistant website included, and the change reaches the device at once. A device is listed only once wall mode has been switched on on it.
- **Screen protection on every screen**, on by default: the background is black wherever nothing is drawn, text and icons are grey (greyer at night), photos and the sky are dimmed, and the clock and forecast move to another of six places every four minutes and drift a few pixels each minute in between. It can be switched off per device, for an LCD.

### Added

- **Five wall screens**: *Clock*; *Weather*, the weather popup's live sky across the whole screen with a large clock, now, the next hours and the next days; *Photos*; *Photos + clock*; *Photos + clock + forecast*. A Photos screen without photos switched on shows the Clock; each device can pick its weather entity.
- **Brightness for a wall device**: *Automatic* follows the room's light (the Android app's light sensor, else the camera while presence is on, else the sun), or a level you set; *Maximum* caps both, so a dark room never gets a full-brightness screen. With the device's Home Assistant app linked on its page, Home Control sets the device's real brightness; without it, the page darkens itself. On Android, while wall mode is on, Home Control turns off Android's own automatic brightness and keeps the screen on, and gives both back when wall mode is switched off. On the iPad it uses the app's kiosk brightness command.
- **A brightness button on the wall screen** (off unless switched on): the light popup's brightness button and slider at the bottom right, moving a little within the corner. A tap on it does not close the wall screen; the brightness set holds until presence next changes, never above Maximum.
- **Presence** (off unless switched on): the device's front camera, read on the device, tells whether someone is close, somewhere in the room or nobody is there. Close gives the full level, someone further away a dimmer one that still follows the room, and nobody for *Turn off after* (a slider, 1 to 60 minutes) a black screen, over the dashboard too; a tap on it only wakes it. While someone is close the wall screen does not come over the dashboard. *Calibrate*, on the device itself: a big 10-second countdown to go where it should start, then 10 seconds walking slowly towards the device; walking again from another angle adds that angle. No picture is kept, sent or shown, and nothing about presence goes to Home Assistant. Without a camera, or when the app does not allow it, the device's page says why and the screen never goes black.
- **Backups hold the wall devices** and their settings, calibrations included. A wall device changes its own settings from the Home Assistant sign-in that added it (after signing out and in again on it, opening the dashboard there once with an administrator signed in ties it to the new sign-in), so nothing secret is kept on the device or in a backup.
- **pico.js** (face finder, MIT, by Nenad Markuš) and its face cascade are included in `frontend/vendor/` with their licence (`vendor/pico-LICENSE`), loaded only on a device with presence on.

Not yet tried on a real device: the camera inside the Home Assistant apps, the light sensor, the brightness commands and how far away the face finder counts someone as close.


### Fixed

- **The weather sky no longer shows a vertical line.** Each cloud and fog layer is one strip of texture repeated side by side; its pattern did not repeat exactly at the strip's width, and enlarging it stopped the smoothing at the strip's edge, so a hard vertical edge moved with the clouds wherever two copies met. The strips now repeat exactly and are enlarged across the join. This was in the header's sky, the weather popup and the wall's Weather screen.

## [0.54.0] - 2026-12-19

Scenes bring their effect, several colours for an effect, one Effects row per group, and remote buttons that show a switch's state.

### Changed

- **The Effects page has one row for each group**, with the effects of the group side by side, each followed by the versions of it that were kept (its colours and speed). An effect no longer has a row of its own with a Create tile: change an effect with its pencil, then Save it, Apply it once, or keep what was applied once as a new effect with the plus under the pencil.
- **The pencil of an effect shows only where a colour or speed chosen for it can be played**: not on an effect that plays only as it is, nor on lights whose integration takes neither.

### Fixed

- **An effect started in chosen colours on several lights skipped the ones that cannot take colours**: with no light picked, the Govee strip started nothing while the ceiling light took the colours. Each light now gets what it can play: the colours where its catalogue entry for that model takes them, the effect as it is elsewhere. A picked light, or a marker for several, still gets it alone.

### Added

- **A remote button can show the state of the switch it toggles** (Show its state, in the button's settings; off unless chosen): it is lit while the switch is on and says its state under the label. After a press it says *Turning on…* or *Turning off…* until the switch gets there, for two minutes at most. With a template switch a single button can toggle a whole setup and show whether it is on.
- **Several colours for an effect** where its plus integration takes them (`set_effect_colors` in its declaration, see `docs/plugin-api.md`): the colour page of the effect has a marker for each of the effect's own colours, like the Hue app's gradient picker. Drag a marker to change that colour, add one (up to as many as the integration takes) or remove the one picked; the effect plays in them when the finger is lifted, and its tile is drawn in them. Govee Ultimate takes five; Hue effects keep one colour, because the bridge takes one.
- **A scene brings its effect** (decision D-78): when a scene plays on a lights master or a page, the lights there that it leaves out play the effect its name contains, if they list it. Hue's *Arctic aurora* in a room with a Govee strip starts the strip's Aurora: whole words, any case or accent, the longest match, the effect's name or its label. An auto scene sets every light, so the lights that list its effect play that, in the scene's colours where their integration takes colours for it (Govee's strip flows in Arctic's blues), and the others get its colours. The scene's three dots in a master choose another effect or none, kept for everyone; the saved settings can also give a list, of which each light plays the first it has.
- **A classic scene can run a Hue scene** (or another integration's): the Add list has a section of them for the scene's room, and the scene starts as its tile does, with the speed and brightness saved for it. A Hue scene added before as an entity starts that way too.

## [0.53.0] - 2026-12-18

Larger effects catalogues, entries per light model, and effects that play only as they are (for Govee Ultimate's scenes).

### Changed

- **A catalogue of effects can hold 256 effects** (it was 64): a plus integration's catalogue and an imported effects file. Govee Ultimate's lights have 177: its own effects and Govee's scenes for the H60A6, and the H612F strip's scenes.

### Added

- **Plugins can use the dashboard's colour picker** (`ui.colorButton`): a row that opens the colour wheel, so a plugin's page offers no fixed set of colours of its own.
- **An effect in a catalogue can be for some models only** (`models`): two models whose effects share a name, such as Govee's Aurora on a ceiling light and on a strip, each get their own picture, colours and variants. A device with no model is matched by its model id.
- **An effect in a catalogue can play only as it is** (`fixed`): the light panel then offers no Create tile, colour or speed for it, for a light's built-in scenes that cannot be recoloured.

### Fixed

- **The brightness slider skipped lights while a Hue scene played**: a gradient light of the scene (a Hue light strip, the bed light) and the lights in the selection that are not in the scene (another brand's) kept their brightness. Both now follow the slider.
- **A light made of zones in a white was kept apart from lamps in the same white**, and its group's other light was left out of the selection: its zones report the white's colour tint, which the panel compared instead of the white the light reports.
- **A light's tile in the light panel grew wider than the others** when its effect's name was long; the name is now cut short with "…".
- **A tile showed the average brightness of a light's parts instead of the light's own**: a light made of zones (a gradient strip) and a light that plays effects its own lights do not list (Govee's ceiling light, a group of its centre panel and its ring) count as one light, at the brightness they were set to. Such a group plays its effects, with their colours and speeds, itself.
- **A plus integration's style button showed only on a light made of zones**: it now shows on any single light its style is for, and while one of that light's own lights is selected (Govee's ring painter on the ceiling light, its centre or its ring).

## [0.52.2] - 2026-12-14

The header's sky when the dashboard opens, and the snow in the weather popup as it opens (decisions D-75, D-76).

### Fixed

- **The header's sky built up in steps when the dashboard opened**: each layer of cloud appeared on its own and faded in over five seconds, and then jumped to full strength while a second copy of it faded in on top. The first clouds are now made three times as fast and come in together, all layers at once, within about half a second (about a second on a slow tablet). Fog banks come in with them.
- **Snow sat up to 10 pixels below the weather popup's cards while it opened**: the popup's content rises into place as it opens, and the snow did not follow it until it next measured the cards (half a second, longer on a slow tablet). While anything in the header or a popup moves by an animation, the snow now follows it every frame.

## [0.52.1] - 2026-12-14

The weather popup after the owner's first look at 0.52.0 (decisions D-73, D-74).

### Changed

- **Next 5 days**: the days are today and the five after it, six rows.
- The strip of the next 24 hours has as much space above the hours as below them, so it looks centred; the amount of rain or snow, when an hour has one, sits under its temperature as before.
- The popup's title sits further from its top edge, now that it has no bar around it.
- **Snow in the weather popup starts over each time it opens**: none at first, then what falls on it while it is open. Before, it opened with what would have settled since the snow began. The round icon by its title collects snow too.

### Fixed

- **The weather popup's sky built up in steps as it opened**, cloud layer after cloud layer, and opening it was slow on a tablet: the popup made its clouds from scratch a few rows a frame and faded each in over five seconds. It now starts with the clouds the header's sky has already made, whole from its first frame.
- **Snow on the clock's digits sat a few pixels to their left**, and the snow on the weather popup's temperature floated a pixel above the minus with a dark line between them. Snow on text is now placed over each character where the browser draws it and rests on its ink.

## [0.52.0] - 2026-12-13

Handles of the page editor (decision D-64); the weather popup (D-65, D-68); a sky that emulates the real weather (D-66 to D-72).

### Added

- **The weather popup**: tapping the header's weather item opens the weather as a weather app shows it: now (temperature, sky, today's high and low, feels like), the next 24 hours in a strip that scrolls sideways, the next 7 days with their rain or snow and their range of temperature, and the details your weather service gives (humidity, dew point, pressure, wind with its direction and gusts, cloud cover, UV index, visibility, ozone). The live weather sky runs behind the whole popup, its title sits on the sky without a bar, and snow settles on its cards and stays on them as you scroll. The header looks as before. Works with any weather integration.
- **Repeated tiles in your own order**: while editing a page, each tile of a repeated popup (a server, a drive) has a handle; drag it, or use the arrow keys on it. Tiles that appear later come after the ones you placed, by name.

### Changed

- **The weather sky emulates the real weather.** It reads the weather service's numbers, not only its one-word condition: cloud cover (the sun shines through broken cloud and its rays break through the gaps; thick cloud hides it), the wind's strength and direction (clouds race and stretch, rain and snow slant and swirl in gusts, and a dry windy day has high wisps, blowing dust and dry leaves), this hour's rain or snow from the hourly forecast (how hard it falls), fog, mist and the temperature. Cloud and fog look clearly different. Snow is a dense fall of soft flakes; flakes that land on the header's buttons and chips stay there and pile up as fresh snow does on a narrow top (fine grains with a few fluffy clumps, thickest in the middle, uneven, wrapping round the ends), slide off where it is too steep, overflow a full pile and fall off its ends (now and then a chunk breaks off, more often as it melts, and may land on a control below), and melt slowly above freezing, also while it is still snowing. Snow also settles on the clock's digits, and falls off a digit when it changes. While the sky shows, the clock and the title are bolder and made of glass (the sky shows through them, their rounded edges catch the light); the date and the line above the title are glass too, lighter. Snow and drops belong to their control and go with it when a page has no such button. Raindrops run down the controls, hang from their lower edge and fall off as round drops. Hail bounces. The sky costs less than before: on a slow tablet heavy snow draws about twice as many frames a second, and it draws fewer particles when a frame takes too long.

### Fixed

- **Snow and rain stayed in the air where a header button had been** (the power button, on a page without one) for up to half a second, and the snow on the other buttons followed them late. They now go with their button, and move with it, in the same frame.
- **In the weather popup the snow on the cards trailed behind them when scrolling.** It now scrolls with the cards, and the cards further down have their snow too.
- **A widget's handle was halfway down its right side**, over its values, its chart or a row of a list. Every widget now has its handle in its top-right corner, and a card keeps its content clear of it.
- **A repeated popup, a Stack and a Security or Cameras card let their handle drift** onto the middle of their section, where it looked like a second handle of another widget. Their handle is now in their own top-right corner, above what they hold.
- While editing, the frame of a repeated popup, a Stack and a Security or Cameras card has rounded corners like the cards around it, instead of square ones.

## [0.51.0] - 2026-12-12

Phones, wall tablets and editing (decision D-63).

### Added

- **Back closes what is open**, one step at a time: a menu, a question, a popup's previous page, then the popup. Before, Android's back gesture left the dashboard. Escape does the same on a computer.
- **A compact header** (Appearance, *Header size*): on a phone and a landscape wall tablet the header is one line with the title and buttons, and the chips scroll sideways. *Full* keeps the big header everywhere.
- **Two columns on a phone** (Appearance): sections side by side on a narrow screen.
- **Copy to a section** for any device or widget, and **Copy to another page** for a section. Copies are independent; a Popup widget takes its popup along.
- **Opens** (which popup a device opens: its own, or one of the page's Popup widgets) and **Scenes leave it as it is** (an air conditioner, fan or TV that a scene turning everything else off leaves alone) in a device's settings.
- **Commands wait for the connection**: a tap made while Home Assistant is reconnecting is sent once it is back (within 10 seconds, the latest per device) instead of being refused.
- A Status widget says **since when** each problem has been shown.
- Charts have a middle line with its value and a middle time.

### Changed

- On a phone every page fits in the bottom bar (up to eight), no text is smaller than 12 pixels, small widgets are two to a row, and a narrow chart picks its range from one button.
- *Add device* starts in the room's own area, and shows an entity id only where two names are the same.
- The remote's icon buttons have names for screen readers and under the pointer.
- The clock no longer breaks onto two lines on a tablet.
- "Customise" is spelt the same everywhere.

### Fixed

- **Chart lines bent backwards in time** where the stored history met the live points. Charts now draw a monotone curve, which never goes back in time or past a value.
- The light panel's gradient lines were drawn with the chart's curve since 0.50.0 (two functions had the same name); they have their own again, and a test now refuses two functions of one name.
- A light that only turns on and off (a smart plug Home Assistant shows as a light) had a brightness slider and read 0% while on. It has no slider, reads On or Off, and a tap switches it; holding still opens its popup.

## [0.50.0] - 2026-12-12

Monitoring with the dashboard's own widgets, and a dashboard that is easier to build by hand (decisions D-54 to D-62).

### Added

- **Monitoring with the dashboard's own widgets.** Nothing is specific to a kind of server or a brand: the widgets read whatever entities publish.
  - Every reading (Value tile, Power ring, Sensor sparkline, a sensor tile, each Chart series) can read an attribute, also inside a list or an object (`disks.0.used_percent`), with a format (bytes, bytes per second, a duration, "5 min ago", a percentage), a unit and decimals.
  - Optional limits: a warning (amber) and a problem (red) limit, above or below, states that count as a problem, and *Stale after*, measured by Home Assistant's own clock so a phone with a wrong clock does not show false stale data.
  - **Value tile**: any state or attribute as a tile.
  - **List**: rows from a list or object an entity publishes (containers, jobs, a problem list), with the fields chosen for name, value and the line under it, a row limit, *Hide when empty* and a rule that marks problem rows.
  - **A Popup can repeat**: one tile per entity whose id starts the same way, each opening the same popup filled in with its entity; widgets inside read *This tile's entity* or *A related entity* (`@`, `@_cpu`). A Folder can be filled the same way.
  - **Chart**: up to eight series, attributes among them, and dashed lines at the warning and problem limits.
  - **Attention**: a reading, list or repeat can send its problems to Attention; off until switched on for that widget, and one switch in the Attention widget turns them all off.
  - **Status**: the number of problems on its page in one line (*No problems*, *2 problems*) and which they are, from the page's widgets and, optionally, the sentences an entity publishes; it says when the data was last updated.
  - **Names for values**: a value can be shown in your own words (`vzdump` as *Nightly backup*), on readings, lists and repeated tiles, and a value can be drawn as a fill bar.
- **Charts**
  - Hovering shows the time and every line's value at that point; on a phone a tap does.
  - Ranges of 1 minute, 5 minutes, 30 minutes and 1 hour next to 6 hours, 24 hours, 7 days and 30 days. A chart adds the values it sees arrive while the page is open and redraws every 5 seconds when something changed, so the short ranges are live.
  - *Live values from*: a series can take its newest values from another entity or attribute, for sensors the recorder keeps only every few minutes.
  - *Series shown*: a chart of many series can draw only the busiest few, with *+5 more* in the legend.
  - The time axis starts where the data starts, lines are smooth averages, a chart can have a title, and a limit is a shaded band drawn only when a value comes near it.
- *Insert a value* in notes, state texts and alert texts puts in the current state or attribute of an entity; notes and state texts read attributes inside lists and objects.
- Widgets have the Customize page (show only when, icon colour, taps).
- A camera intercom's door sound address and a remote key's hold time (half a second to five) can be set on screen.
- The vacuum appliance's actions can be chosen from the list of Home Assistant's actions.

### Changed

- **Nothing is saved before you choose it.** *Add a condition*, *Add text when* and *Add an alert* open a new condition with a checkmark instead of saving a default one at once.
- **One condition list for sections and devices.** A section's "Always / Only when" rule is now the first condition of its list (with *is not*); saved dashboards are converted when they load and show the same. Up to eight conditions.
- A state to match offers the states the entity had in the last day.
- **Settings are regrouped**: Look, Pages and editing, Lights and scenes, Alerts and notifications, People and access, Data. Appearance says it is only for you, Colours and shape that it is for everyone.
- The header's status tiles show their reading instead of an entity id, and the tiles of another page are edited from the bottom of the list; the explanation is one line.
- An action's data as JSON is folded under *Advanced*, below the action's own fields.

## [0.49.1] - 2026-12-11

### Fixed

- **In a lights master, the brightness of a selected light changes that light alone.** Lights that look the same share a marker; setting the brightness of one of them split the marker, the selection fell back to the whole master, and the slider's last position was sent to every light. When Hue Plus's scene was playing, the slider also scaled the scene's other lights. With nothing selected the slider still sets all the lights.

## [0.49.0] - 2026-12-10

### Added

- **A settings popup can be made like Home Assistant's own.** In a Popup widget (or any section):
  - a number helper in *box* mode is typed in its row with its unit (a helper in *slider* mode keeps its slider);
  - a time helper (a time and no date) has its time in the row, set with the browser's time input, where it opened a second popup before;
  - a note shows live values: `{entity_id}` is the entity's value now (a time without seconds, a number without a trailing .0), `{entity_id|1=Low|2=High}` gives a word to chosen values, a line starting with `###` is a heading and `**words**` are bold. A note may now be 1000 characters.
- **The Hue pages are in Turkish.** The dashboard was fully Turkish but the Hue pages (888 texts) were English only: a plugin could add text for English only. `addStrings(texts, lang)` now adds a language's text (`addStrings(texts, "tr")`), and the Hue pages carry all their Turkish.
- **A smart plug's wattage on a status tile.** A switch, light or fan that measures its power gets its wattage beside its state (for example "Off · 0.0 W") when it is added as a header status tile.
- **Samsung WindFree air conditioners.** The WindFree modes (WindFree, WindFree sleep, long wind, smart, indirect and direct wind, dry comfort) have their words in English and Turkish; the extra entities of such a unit (mute once, odor controller, sound effect, auto clean, filter, energy saved, running time, current limit, alarm code) are found by the air conditioner's guided setup.

- **A scene can do everything a cinema or a bedtime needs.** A scene of the dashboard held lights, switches, fans, media players and an air conditioner's cool or heat, and nothing else. Its steps can now also be:
  - a script, a button or a Home Assistant scene that is run (an infrared projector or curtain command, for example);
  - a cover: open, close, stop or a position;
  - a media player's source and volume;
  - an air conditioner's every mode (auto, dry, fan only, heat/cool) with its preset (WindFree), fan and swing;
  - a list's choice and a number's value;
  - a wait of 1 to 300 seconds between steps (the dashboard has to stay open until the scene is done).

  A scene may have 40 steps, not 20. The editor offers all of these, and "Add another entity" finds a script or any device that is not on the page. A scene shows as on when what it sets is as it leaves it; a script or a button that is only run does not count.

### Changed

- A state with no word of its own (`some_new_mode`) is shown as words ("Some new mode") and not as the code, and an English dashboard uses the dashboard's words for a state too ("WindFree", not "Wind free").

## [0.48.1] - 2026-12-10

### Fixed

- The header changes of 0.48.0 (a second reading in any unit, the state of more kinds of entity) did not reach a browser or app that already had the dashboard, because the version that tells it to fetch the new files was not raised. It is now.

## [0.48.0] - 2026-12-10

### Added

- **A header tile shows a second reading in any unit, and the state of more kinds of entity.** A status tile of the header could add a second reading only as a percentage, and only a sensor could be its main entity. The second reading now has its own unit and decimals, set in the tile's settings (a battery beside a vacuum, a temperature beside an oven, a power beside a switch); a tile with no unit for it keeps showing a percentage. The main entity of a tile may be a climate, vacuum, switch, light, fan, media player, lock, cover or select as well as a sensor, and shows its state as words ("Offline" while it is unavailable).

## [0.47.1] - 2026-12-08

### Fixed

- The camera's settings had no space under *Microphone button* and *How to talk*, and their titles were smaller than the rows around them. The same dropdowns in a few other popups (conditions, glance values, notification rules, a light's scenes, a vacuum's suction) are spaced the same way now, and every full-width dropdown is titled like the rows around it. *Microphone button* comes first, then *How to talk*.

## [0.47.0] - 2026-12-08

### Added

- **How the camera's microphone button works** (the camera's settings, *How to talk*): *Hold to talk* uses the microphone only while the button is held (as before, and the default), *Tap to switch on and off* keeps it on until the next tap, *Both* does either (a short tap stays on, a longer press ends when let go). In every mode talking turns the camera's sound on, and closing the picture ends the talk.
- **When sync starts.** With Hue Plus installed, each entertainment area's settings (Settings → Hue Plus → Entertainment areas → the area) say what lights outside the area do while anything syncs on it: Spotify, a TV's app, a computer or a sync box. The page lists those lights (the area's rooms first, other rooms on request); each has a switch for on or off during the sync. Tapping lights selects them (or *Select all*) and a bar slides up to turn them off or on, set a colour or effect in the light popup, give them a scene or a live scene, or leave them as they are. Home Assistant runs them, with no dashboard open. When the sync stops the lights go back to how they were, except one you changed in the meantime. A drop of a few seconds does not end the sync.

### Removed

- A lights master with a sync tab no longer turns its other lights off by itself when the sync starts (and only while its popup was open). Use *When sync starts* instead.

### Fixed

- **Talking to a camera works in Home Assistant's mobile apps on a page without https.** It showed that https was needed although Home Assistant's own camera popup could talk there. The dashboard now uses the same way: the app sends the microphone to the camera itself. In a browser without https there is still no microphone.
- A light that a sync plays on is drawn as on everywhere: its tile and switch in the light popup, the master row and its count, and the switch of a plain light, even while the light itself says off. Switching it from there turns it off.

## [0.46.0] - 2026-12-04

### Changed

- **Home Control carries what it knows of Hue's lights.** The declaration Hue Plus used to ship (`home_control.json`: the commands per second the bridge takes, the effects that can be played with a colour, the effects catalogue, separating the zones of a gradient light, and that Hue Plus replaces the Hue integration) is now Home Control's own (`live/hue_plus.json`) and is used whenever Hue Plus is installed, whatever release of it. Reading a Hue scene to import it stays Hue Plus's: Home Control imports what its `import_hue_scene` action returns.

## [0.45.0] - 2026-12-04

### Changed

- **The Hue pages are part of Home Control.** The pages that manage a Hue bridge (the bridge's settings, lights, switches, MotionAware and entertainment areas, updates, Hue scenes, the Spotify sync and the Sync Box) used to be a script that the Hue Plus integration served. Hue Plus no longer has a frontend, so Home Control carries them (`frontend/hueplus.js`, built from `frontend/hueplus/src` by `scripts/build_hueplus.py`) and loads them for administrators only while Hue Plus is loaded. Without Hue Plus nothing of them is loaded. The plugin API for other integrations is unchanged.

## [0.44.1] - 2026-12-04

### Removed

- **The hidden microphone frame is gone.** It was meant to give a dashboard on plain `http` a microphone through a frame of Home Assistant's `https` address; it did not work. Talking to a camera or a door call on plain `http` now says it needs `https`, as a browser's own refusal does. The `/home_control_mic_frame` page and its code are deleted.

## [0.44.0] - 2026-12-04

### Changed

- **No code is written for one vacuum model any more.** The vacuum popup of a vacuum that is not an appliance is the generic one (battery and readings, Start, Pause, Dock, suction, the entities of its device); the room card, the map and the settings that were written for one Xiaomi model (`xiaomi_miot` actions and its room list, the `robot_vacuum_map` entities) are gone from `integrations.js` and `app/vacuum.js`. A map, rooms and cleaning settings are the vacuum appliance's, built from the entities a person chooses; its rooms are the map's own and follow the map when it changes. The room names of a vacuum are listed from its appliance's map. Integration code that is left works for many devices (TV remotes and typing for Samsung, Apple TV, Android TV and Vizio; Fast Matter switch's connectivity sensors).
- **Push to talk on a camera is automatic.** The microphone button appears on a camera when Home Assistant says it takes audio (`camera/capabilities`, `two_way_audio`), whatever its brand, and the camera's settings can force it On or switch it Off. The path through an integration's `talk_path` (Tapo Talk) is removed: Home Assistant now carries two-way audio itself.

## [0.43.2] - 2026-12-04

### Fixed

- **An air conditioner that cannot read the room uses a temperature reading you link to it.** One driven by infrared reports no room temperature, so the popup, the dial and the tile showed none even when a temperature sensor was linked under Readings on its set-up page. The room temperature is now the unit's own when it reports one, else the first linked temperature reading that has a number (a reading in the other unit is converted); with none, the line shows only the set temperature. The set-up page's Readings hint says so.

## [0.43.1] - 2026-12-04

### Fixed

- An air conditioner that reports no room temperature (one driven by infrared reports `null`) showed "null°C room" under its name in the popup, and its dial status line did the same. The room temperature is now shown only when the unit reports a number; otherwise the line shows just the set temperature.
- **A robot vacuum's rooms follow the vacuum.** After the vacuum's map was made again the popup showed no rooms (the dashboard dropped every room the vacuum had no name for) and a vacuum appliance kept the rooms typed in its set-up, with numbers that no longer matched: cleaning "Kitchen" sent the old room number. Now the popup lists every room the vacuum lists, with the name the vacuum gives it, else the map's, else "Room 3", and the appliance uses the map's own rooms when the map names any (a list typed in the set-up only supplies names for rooms the map does not name). What is written back to the vacuum is still its own name for a room, never a made-up label. Both popups follow the rooms while they are open: a room that comes (a door opened, a new map) is drawn, and a room that goes loses its tile and is no longer chosen for Start.
- **Rooms can be named.** The settings page of a vacuum (or a vacuum appliance), in "Names of the choices", lists its rooms with a field for your own name; the name is shown in the popup and wherever the room is listed.

## [0.43.0] - 2026-12-03

### Added

- **Names for the choices of any dropdown that takes its choices from a device.** On an item's settings page (Customize) a new section, "Names of the choices", lists every choice of the dropdowns of its entity, each with a field for your own name (up to 24 characters): an air conditioner's mode, fan speed, swing and preset; a fan's mode; a TV's apps and sound mode; a select's options; a robot vacuum's suction; a humidifier's, water heater's and siren's choices. The dropdowns, the air conditioner's dial and a remote's apps show your name; what is sent to Home Assistant is still the real choice, so nothing about the device changes. Leave a name empty for the default. This replaces renaming modes with a package or script.

## [0.42.0] - 2026-12-02

### Changed

- The white wheel, and the colour a white temperature shows in on a tile or marker, are the Hue app's (read off its screenshot), with a temperature placed on the wheel by its mirek as the app does, and a lit tile darkens from its top to its bottom as the app's does (calibrated on a tile of a light at 2700 K), instead of a physical blackbody colour, which was too orange.
- The harness applies a light's colour, white temperature and effect, and a group passes a command on to its lights, so the white wheel can be tried there.

## [0.41.0] - 2026-12-02

### Added

- **Press and hold a light tile** (in the lights panel) and it becomes a brightness slider until you let go, as in the Hue app: the tile shrinks a little when pressed, then shows a light fill from the bottom up to the level over the tile's colour darkened, with the percentage in a pill above it. Drag up or down to change the brightness of its lights; the fill stays put until the finger has moved a little and then trails it. On release the tile is as it was, and the release is not a tap.
- The harness shows the states a tile has besides on and off with `?play=1` (sync, a live scene, one colour).

### Changed

- Every light tile has the Hue app's separator above its switch, and the tile is a little taller (157 px, from 150) so the space between the brightness line and the separator is the same as the space between the separator and the switch. On a tile lit with a colour the panel under the separator is a shade darker than the colour.

## [0.40.0] - 2026-12-02

### Changed

- A light tile shows its colours as a gradient from the top left to the bottom right that moves across it: the colours of the scene that runs on its lights, the colours of its effect, or those of its lights when they differ.
- A light a sync plays on shows a plain tile with a white glow that breathes over its top part, every four seconds, copied from the Hue app (measured on a recording of it).

### Fixed

- An effect chosen in the scene lights editor is sent with the light's brightness, so an effect that dims a light by itself (candle) no longer does.

## [0.39.1] - 2026-12-01

### Fixed

- A light made of zones (a gradient light) offers effects in a colour of your choice again (*Create …*), and plays a coloured effect.
- Choosing an effect in the scene's lights editor keeps the light's brightness.
- Lights held still in a scene editor read *Static*, not *Dynamics*.

## [0.39.0] - 2026-12-01

### Added

- Plugin API: a plugin can give the dashboard the pictures its pages use (`registerIcons`).
- Plugin API: the lights editor can show a plugin's own buttons that change all its lights, and says when it was left without saving.

### Fixed

- Lights streamed to by a TV or computer sync app show that they are syncing, not only during Spotify sync (with Hue Plus).

## [0.38.0] - 2026-11-29

### Changed

- Picking another input or an app from the TV's list in the Remote master turns off the connected players on other inputs, after the TV has switched.

### Fixed

- The connected player's apps tile in the Remote master reads *Off* or *Home screen* instead of "-".
- Choosing an app there turns on the TV and the player if they are off, switches the input and then opens the app.

## [0.37.0] - 2026-11-29

### Added

- The Remote master shows the apps of a connected player (an Apple TV, say) next to the power button. Opening one also switches the TV to its input.

### Fixed

- Picking a connected player in the Remote master no longer loses the keyboard, channel, brightness and other buttons: the TV's remote stays, and the navigation buttons go to the player.

## [0.36.0] - 2026-11-28

### Changed

- The icons under *Colour by type* show each type's colour.
- Corners, size (of the rows) and spacing (between things) are separate sliders. A dashboard set to sharp, round, compact or roomy keeps about that look.
- Settings left alone are called *Default*, not *Normal*, *By type* or *As it comes*.

### Removed

- The *Rainbow* icon colour option. Set colours by type or per device instead; a dashboard that used it goes back to colours by type.

## [0.35.1] - 2026-11-27

### Changed

- The microphone page's script is read without a regular expression (a code scan finding). Nothing behaves differently.
- A plainer README and user manual, with new screenshots.

## [0.35.0] - 2026-11-27

### Added

- Appliance types are templates of blocks: add a temperature dial, cycle ring, progress bar, readings, Start and Stop or settings tiles to any appliance, each with entities of its own. Existing appliances look as before.

## [0.34.0] - 2026-11-27

### Added

- Any Home Assistant action on a remote button, a picture area, tap, hold and double tap; an *Action button* widget.
- A *Template text* widget.
- Conditions on any entity, its state or an attribute.
- *A whole device*: a popup made from a Home Assistant device.
- Added blocks under any device popup, with popups inside popups; order and visibility of an appliance popup's parts.
- *Customise Advanced settings*.
- Device files: share an appliance without your entity ids.

A dashboard that uses none of these looks and behaves as before.

## [0.33.2] - 2026-11-27

## [0.33.2] - 2026-11-27

### Fixed

- **Start** on a vacuum device's card called itself until the browser ran out of room, and could send nothing and stay on *Starting*.

## [0.33.1] - 2026-11-26

### Fixed

- **Stop and dock** on a robot vacuum appliance did nothing when a button or script was chosen for it (since 0.29.0).
- *Fill from the vacuum* took a water select ending in `_mode` for the mode.
- A robot vacuum appliance dropped choices with letters beyond English, brackets or `+`.
- *Customize* on a robot vacuum appliance: switching, Home Assistant's dialog, asking first and state texts now act on its vacuum.

### Changed

- A robot vacuum appliance no longer borrows one brand's names and icons for its choices: each setting can give its own (*Names shown*, *Icons*; `labels` and `icons` in a set-up file). Without them the robot's own words are shown.
- A robot vacuum appliance shows the robot's faults, keeps *Pause* and *Stop and dock* while a robot is slow to report a start, and uses no code that is tied to one brand.
- A setting's page lists its choices and can drop its select.

## [0.33.0] - 2026-11-26

### Added

- Controls for humidifiers, water heaters, alarm panels, valves, lawn mowers, sirens, updates, automations, texts, dates and times, notify, weather, events, people, groups and remotes; *More in Home Assistant* for anything else.
- Customize a device: icon colour, tap, hold and double tap, ask before operating, state text, visibility conditions; defaults by type.
- *Colours and shape* for the whole dashboard (also no colour, or rainbow), *My alerts*, any low-part percentage.
- A *Custom device* appliance, section preset files, widgets from plugins.
- Language setting; the dashboard follows Home Assistant's language, and a translation is one file.
- **Turkish**: the whole dashboard, common entity states and modes, and the integration's own Home Assistant screens.
- Media seek, shuffle, repeat, sound mode and grouping; fan direction; target humidity; opening a lock's door.

### Changed

- Every colour is chosen on the light popup's colour wheel or typed as a code; there are no fixed colour dots.
- Device types come from what entities report before their names.

### Fixed

- A thermostat that keeps two temperatures can set them; climate popups show only the modes the unit has.
- *More in Home Assistant* follows the Advanced settings switches: off for the dashboard or for a device, it is hidden there too.

## [0.32.0] - 2026-11-26

### Added

- **Popup widget** (decision D-40): a button that opens a popup of devices and widgets you choose.
- **Remote buttons** (decision D-41): hide any button of a ready-made TV remote, or give it a source from another integration, also keyboard, screen brightness and apps. In the TV's settings and in a Remote master.
- Typing on Vizio TVs (`vizio.send_text`).

### Changed

- A ready-made remote leaves out what its TV cannot do: mute or volume a running player says it lacks, an empty list of apps, and channel keys on Apple TV (unless you give them a source).

## [0.31.1] - 2026-11-26

### Fixed

- A robot vacuum appliance's *No-go zones* and *Virtual walls* rows said *Not set* although a zones source provided them. They now name the source, and their pages say it is used instead of an entity.

## [0.31.0] - 2026-11-26

### Added
- **Guided setup** (decision D-39): a new dashboard starts empty and is built step by step: rooms, lights, lights masters (from how many lights, and which lights also get a row), where scenes live, media players, other devices, header readings and the Home page. Also under *Settings → Guided setup*.
- A lights master can show **Home Assistant's own scenes** of its room (its sources).

### Changed
- The first run no longer puts every device of every area on the dashboard.

### Fixed
- 0.29.0 left the *Download backup file* button without any text.

## [0.30.2] - 2026-11-26

### Added
- The **Media** popup of *At a glance* lists the Remote masters and the remotes you built, by room.

### Fixed
- Tapping a popup's title or the now playing row again closed its dropdown and opened it straight away; a second tap now only closes it.
- A robot vacuum appliance's row was in the appliance colour; it is in the vacuum colour, as a vacuum's row is.

## [0.30.1] - 2026-11-26

### Changed
- *Add item → Remote* has one **Ready-made remote** button: choose any media player. The list of 0.30.0 left out players it did not recognise (a Mi Box, for one).

### Fixed
- A remote entity linked to a player in its settings was ignored by the player's remote and by the Remote master; it is used now, and gives the layout when the player's own integration has none. A player added without a remote is asked which one sends its keys.
- A built remote with the built-in look had a taller touchpad area than the built-in remotes on screens shorter than about 780 px.

## [0.30.0] - 2026-11-26

### Added
- **Add item → Remote** lists the ready-made remotes (Samsung, Apple TV, Android TV and the experimental ones) of the TVs that have one, the **Remote master** (no longer among the widgets), and *Build your own*.
- **A remote you build can look like the built-in ones:** the builder's *Look of the built-in remotes* gives a grid their buttons, spacing and touchpad.
- **A custom remote as a Remote master's default behaves like a built-in one:** its now playing part is the master's (once, with the apps menu when set), the speaker takes an empty cell beside Power, and typed text goes to the device on the screen.

## [0.29.1] - 2026-11-26

### Fixed
- *Settings → Devices → Advanced settings buttons on devices* has done nothing since 0.19.0. It now hides every Advanced settings button on the dashboard (device popups, the camera's cog, the vacuum appliance, the Remote master), for everyone, and is kept in backups; buttons are shown until you switch it off.
- A device's own *Advanced settings button* switch now holds on every page the device is on, and says when the whole dashboard has the buttons off.
- 0.29.0 made the name field beside an icon or type choice taller than it.

## [0.29.0] - 2026-11-26

### Added
- **User manual** (`docs/manual/`), opened from *Settings → User manual*, and an **AI setup guide** (`docs/ai-setup.md`): an assistant can build a whole dashboard from your Home Assistant as a file you restore.
- **Backups hold everything** (decision D-36): also your appearance, this device's dashboard settings, image-remote pictures, published scenes, TV Home keys and imported effect files.
- **Robot vacuum appliance, for any robot** (decision D-35, format in `docs/vacuum-appliance.md`): *No-go zones source* asks the vacuum for its zones with any action that answers (a script works for any robot); *Settings per room* can be switched off; an action can name what its answer must be, for integrations that report a refusal only there; `$room_numbers` sends the chosen rooms as numbers; and *Set-up file* saves and loads the whole set-up as readable JSON, to edit or have an AI write.
- **Everything the vacuum card does, for any robot, in the vacuum appliance:** the map's rooms are used when none are listed; *Fill from the vacuum* finds its battery, map, position and settings; the robot is asked its state before *Start* and not started over a run, and *Start* stays held until it is back; a *Stop and dock* button can be chosen; the fan speed is offered when there are no settings; *Advanced settings* (with the button switch) and start or dock from the row's icon. Appliance vacuums also count in *Attention*, *At a glance*, the robot popup, the vacuum widget, vacuum notifications and Siri and HomeKit.
- **The robot vacuum appliance looks and works like the vacuum card** (decision D-34), from entities you choose, with no integration of its own: the map scrolls and opens on the robot (*Robot position*), is drawn in your style (minimal colouring, room names, trail, no-go zones and walls), and the *Map* settings are in its set-up. A setting can be *only for single rooms*, give the numbers the vacuum knows its values by and a default; an action can run *once per room* with that room's words (`$room`, `$room_name`, `$room.<setting>`), as a Xiaomi saves each room's settings before cleaning. Choices keep the order you list. The status tile can be switched off.

### Changed
- **Restore** checks the file before replacing and says what it holds and would not accept, refuses files that are not a dashboard or come from a newer version, downloads what you have first, changes nothing if it cannot save, brings notification automations, live scenes, published scenes, TV Home keys and effect files into line, and reloads.

### Fixed
- A restore left the notification automations of rules that were gone running, and the live scenes it brought back unchanged in the integration.
- In the page editor, a scene's row stopped its section from updating.
- A robot vacuum appliance's map was shown at its full height and could not be scrolled.

## [0.28.2] - 2026-11-26

### Added
- **Robot vacuum appliance:** a word can stand inside a text of a Start action, for vacuums that take their rooms as one text, such as `{"room":$rooms}` (Xiaomi's room cleaning).

### Changed
- A room's own settings (the gear on a room tile) are offered only when a Start action sends them (`$room_settings`); before, they could be chosen and were then ignored.

## [0.28.1] - 2026-11-26

### Added
- The Remote master has the *Advanced settings button* switch: one for the whole master, and one on each device's page in it. A device whose button is switched off on its own page stays without it in the master, and the switch says why.

### Changed
- Appliance popups (the robot vacuum's too) no longer have a *Set up this appliance* button. An appliance is set up from the page editor: edit the page, tap the appliance, *Set up this device*.

## [0.28.0] - 2026-11-26

### Added
- **Robot vacuum appliance** (decision D-33; checked on the harness with an invented vacuum, no real robot started): a new appliance type, built like the others, for any brand, with the Xiaomi vacuum's card: map, readings as tiles, room tiles (several at once, each with its own settings behind the gear), your cleaning settings, *Start*, and Pause, Resume and Stop and dock while it works. In *Set up this appliance* you list the rooms, the settings and what *Start* does (your Home Assistant actions, with `$rooms`, `$room_settings`, `$vacuum`, `$vacuum_device` and `$set.<field>` filled in). The map is a camera or image, or a picture added with the remote builder whose touch areas pick rooms.

### Removed
- The automatic room card of 0.27.0 and its stored shapes, pictures and room settings (`vx.rooms[].s`, `.o`, `vx.pic`). A vacuum device shows the generic controls and its bound buttons again, as before 0.27.0; make a Robot vacuum appliance for rooms.

### Fixed
- A touch area on an appliance's picture could not be opened to change or remove it.

## [0.27.1] - 2026-11-26

### Fixed
- A robot vacuum's battery showed "–" (and was missing from the vacuum widget) when the vacuum reports it as a separate battery sensor instead of the `battery_level` attribute (Dyson, and Home Assistant's way now).

## [0.27.0] - 2026-11-26

### Added
- **Rooms for any robot vacuum** (decision D-32): a vacuum with room buttons bound to it, or one Home Assistant can clean by area, gets the card the Xiaomi vacuum has: the map first (tap a room on it), room tiles, the vacuum's modes as choices, *Start* (the chosen rooms, or all), Pause, Resume and Dock. Choosing a room starts nothing. Bound rooms are cleaned one at a time (a press of its button); areas use `vacuum.clean_area`, several at once. A bound room can have shapes on the map and settings of its own, and a drawn map picture can be used (`vx.rooms[].s`, `.o`, `vx.pic`; there is no editor for the shapes yet).
- Bound room buttons are no longer started by a single tap in the vacuum's popup.

## [0.26.0] - 2026-11-26

### Added
- **Remote master** (decision D-31; new, tried with demo devices and set up on one real home, its takeover not yet confirmed there; an older Home Control drops it from the dashboard), a widget like the lights master: one remote for a TV and what is plugged into it. In its settings you choose the default device, supplementary devices with the TV input each is on, and speakers. While the TV is on a device's input and the device is awake, the touchpad, back, home, settings, keyboard and play/pause go to that device, and power, volume, mute, channels and brightness stay with the TV. The popup's title is a dropdown of every device in it, each with its own remote. A speaker playing something else shows as a volume slider with its artwork and title. *Remember the device I pick* keeps the last device on that screen. Switching device changes the popup's content in place, each device with its *Advanced settings*, and the devices need not be on any page. A device can also be a **custom remote**: built in the master with the remote builder, or one already on a page. For takeover you mark which of its buttons are the arrows, OK, back, home, settings and play/pause (a five-way pad is used by itself). Each device has its own options in the master: name, icon, *Now playing* style, linked entities for its Advanced settings, and for a custom remote the player that gives its state.

### Fixed
- **Every lights master has its Scenes tab** (and the Sync tab when it is set). A master that was not a Section's own, such as one with lights chosen by hand, silently had no Scenes tab even with scenes made for it or sources chosen.
- **No more silently lost scenes.** Only the first 60 stored scenes were loaded, and the next save made the loss permanent. Every stored scene is now loaded; up to 200 scenes can be made, and the 201st is refused with a message. A master, a Section and a master's folder hold up to 200 scenes too (they were 40 and 80, also cut silently). *Scenes already lost this way are not brought back: restore them from a backup or History.*
- **No "Create" tile where a variant cannot be played.** The effects page offered a colour variant of every effect, also for lights whose colour and speed are never sent (effects imported from a file, for example). It is offered only where the selected lights can play it.

## [0.25.0] - 2026-11-25

### Changed
- **Auto scenes** (decision D-30) are made with the colour wheel of the light popups instead of ready-made swatches: the wheel and white temperature, up to ten colours added and removed with + and −, and each colour's own brightness. A new auto scene is tagged *auto scene*.
- An auto scene belongs to no room: it can be put in any number of rooms and lights masters, and changes only the lights of the one it is played from. It was run on the lights of the room it was made in.

## [0.24.3] - 2026-11-25

### Added
- *Attention* reports a lock that is offline (every lock of the home, also one that is on no page; *Lock offline* can be switched off in the Attention settings). The unavailable lights are named.
- The *Attention* chip and tile in the header open a popup with the details.

### Fixed
- The status row showed its top again for a moment after the header had closed over it. It now fades out with the header as it shrinks, and fades in as it opens.
- The header's status row did not line up with the title, chips and clock above it, and the rows of the History popup were laid out like the header (since 0.24.0): both came from one class name used for two things.

## [0.24.2] - 2026-11-25

### Fixed
- A Section's *Width* is kept when it holds something wide (the Cameras, Security or Energy Sections, a camera shown live): it was forced to the full width of the page. A width of one column up to the page's columns now applies to every Section.
- A Section's *Columns* now reaches the Sections that build their own tiles: *At a glance*, *Rooms*, *Climate overview*, *Cameras* and *Security* show the number of columns chosen (one column on a narrow screen), as the rows of a plain Section do.

## [0.24.1] - 2026-11-25

### Fixed
- The settings of an *Attention* tile in the header's status tiles did not open, so it could not be renamed or removed; they open now (label and *Remove tile*).
- The *Attention* header chip and tile showed different icons in the header's settings; both show the alert icon.

## [0.24.0] - 2026-11-25

### Added
- **Attention is a device** (decision D-29): it can be added to the header as a chip (the row of weather, people and lights) and as a tile of a page's own row (*Add attention* in the header's settings). It shows the one thing that needs attention, or how many, and is not shown when there is nothing; in a Section it hides itself, and the Section with it, in the same way.
- **Section width** (decision D-28): in a Section's settings, *Width* takes it one to four columns wide (up to the page's columns; the last is full width). It shrinks with the screen and is one column on a phone.

### Changed
- **Status tiles are in two independent places** (decision D-27): the header's status row is a page's own list of tiles, edited in the header's settings (*Status tiles in the header*), and the Status Section is a plain Section whose tiles are added like any device. The setting that chose between them is gone; dashboards are converted when they open (layout 8) and show what they showed.
- The header slides to its new height whenever it changes (a page with more or fewer status tiles, a room name that needs two lines instead of one), and the page follows it, instead of jumping, and the sky behind it is drawn at one height that the header reveals or clips, so it no longer stretches or jumps when the header opens or shuts.

## [0.23.0] - 2026-11-25

### Added
- **The HomeKit Bridge from the dashboard**, on the same page (*Siri and HomeKit*): *Make the HomeKit Bridge* when there is none (one bridge, made through Home Assistant's own form, starting with a list that shows nothing; if there is one it is used, and a bridge set up in configuration.yaml is left alone), its pairing code and picture until it is paired, and the dashboard's devices with a *HomeKit* switch each: lights, TVs and speakers, air conditioners (shown as a heater cooler), fans, air purifiers (shown as an air purifier), blinds, locks, switches and the sensors HomeKit has (temperature, humidity, light, air quality), plus *Add another entity* for anything else HomeKit can show. A TV also has *Info is Home*, on when the TV is added: Info on the Home app's remote then sends the TV's Home key (the key its remote has for Home; Samsung, Android TV, Apple TV, webOS, Roku, Sony Bravia, Philips, Vizio and Fire TV), also with the dashboard closed. Adding a TV or a lock lets the bridge carry such accessories (Home Assistant would pair them one by one). New websocket commands `home_control/homekit_create`, `tv_home` and `tv_home_set`, and `accessory_type` on `homekit_expose` (all administrator-only).
- **Siri and HomeKit** (*Settings*, Dashboard): one page with a row for every live scene, Hue scene, other scene and sync switch (Hue Plus's Spotify sync), each with two switches (administrators only). *HomeKit* puts the scene on the list of the HomeKit Bridge (the page names the bridge; the bridge restarts for a moment when its list changes, and a bridge set up in configuration.yaml is left alone). *Shortcuts* is whether the Home Assistant app can offer the scene to the Shortcuts app: a scene that already is an entity always can (tapping the switch shows its exact name and how to add it in Shortcuts); a live scene is kept by Home Control and gets a `scene` entity when you switch Shortcuts on (switching HomeKit on does it first). Unpublishing, or deleting the live scene, removes the entity and takes it off the bridge's list. Taking the last entity off leaves a list that shows nothing (never one that shows everything). Only what HomeKit has an accessory for can be put on the list (not cameras), and nothing else of the bridge's settings is changed. New websocket commands `home_control/published`, `publish`, `homekit`, `homekit_expose` (all administrator-only) and a `scene` platform.

### Changed
- **Widgets and sizes** (decision D-25): every section is now the plain Section. Note, Chart, Readings, Camera, Cameras, Security, Energy, Attention, On now, At a glance, Pinned, Rooms, Linked section, Status tiles and Climate overview are widgets or sizes of devices inside one and the lights master (a widget of its Section, with the same settings). A note and a chart are *widgets* (added from the new Widgets list in *Add section* and *Add device*), a sensor can be a tile (small or two columns wide) and a camera can be shown live (size *Large*); a Section is a grid of four columns. Existing dashboards are converted when they open (layout 7); nothing is lost.

### Added
- **Widgets for a home screen** (decision D-25): *Clock and weather*, *Now playing*, *Camera snapshot*, *Vacuum*, *Power ring*, *Sensor sparkline*, *Agenda*, *To-do*, *Folder* (up to twelve devices and scenes in a tile) and *Stack* (up to five widgets, swipe to change), from the *Widgets* list in *Add section* and *Add device*, each at the sizes it can take (*Size* in its settings). They are made of the dashboard's own parts (tiles, rows, round buttons, camera pictures), and you can edit in them: the *To-do* list adds, checks off and puts back items, and a pen in the widget's corner opens a popup for its items only (add, rename, remove; the widget's own settings stay in the page editor); the *Agenda* adds events; *Now playing* has previous, play and pause, and next; the *Vacuum* has Start, Pause and Dock; a *Note* is written where it is.

- **Scenes by Hue room and zone**: in the *Tags* of a lights master's scenes (and of a collection of scenes) each Hue room and zone is offered, named like *Hue · Zone · Robin's Bedroom* with its number of scenes. Ticking one takes in the scenes of that group only, so the scenes of a room and of the zones in it, which the single *Hue* choice brings together, can be told apart. With rooms ticked only their groups are offered. The *Siri and HomeKit* page has a heading for each Hue room and zone and names the group in each row, and in the master's scenes and in collections a scene that has a namesake in another group says which (" · Zone").

### Fixed
- The robot vacuum's mode, suction, water output and room buttons had a different colour each (every icon took the colour of what its picture meant). They now share one colour; the selected one stays in the accent colour.
- A renamed or deleted entity can be taken off the HomeKit Bridge's list (it could not be, because it no longer exists).

## [0.22.1] - 2026-11-24

### Changed
- **A room's icon is always the accent**: the lists of rooms, the room tiles of Home and the room popups no longer take a colour from the icon picked for the room (a door was green, a bed purple).
- **The header's power button is the size of search and settings** (it was 46 pixels while they were 38 to 42).
- **Every icon has a colour**: besides lights, climate, media and security, power and batteries are lime, cleaning teal, scenes and actions pink, appliances warm sand, blinds and garage doors sage, warnings orange and linked sections slate. Any other icon takes the dashboard accent. A blind, an appliance or a vacuum is coloured by what it is, whatever icon was picked for it, and the dropdown rows are coloured like the others. The icon circle itself knows its kind, so the settings popups, lists and pickers are coloured too (a Material Design icon is read word by word: *desk-lamp* is a lamp), and a delete row stays red.

## [0.22.0] - 2026-11-24

### Added
- **On now**, a section for the Home page (*Add section*, Overview): the players, air conditioners and fans that are on, each with the room it is in, and one row for the lights that names the rooms they are on in. Each row opens its device's popup. The section is hidden while nothing is on.
- **A media row that plays shows what plays**: the artwork in place of its icon, the title and artist under its name, and a play and pause button. A device whose *Now playing* is off shows none of it.
- **A sky behind the header**, painted on a canvas from the weather entity and the height of the sun (Home Assistant's sun; without one, the clock): the colours follow the sun's elevation from night through dawn and dusk to day. The sun is a bright disc with a corona and two sets of rays that turn in opposite directions while each ray grows and shrinks. The clouds are noise in two layers moving at different speeds, lit from the side the sun is on (cloudy is a bright broken cloud with blue between, fog is a milky haze with low wisps, no cloud). Rain lands on the header's buttons and chips, sprays, and runs down them in beads that fall from the lowest point; storms draw forked, flickering bolts and light the cloud; a clear night has stars, a moon and the odd meteor. The sun's light is laid over the sky in gold (orange near the horizon). No pictures. With a sky the header text is light in both themes, with a scrim as strong as the sky is bright, and the buttons and chips are outlines on the sky. It stands still with reduced motion, gives way to a room's picture, and *Weather sky* in Appearance turns it off.
- **Two header settings** (*Names and header*, shared by every page): *Weather sky* (on by default; off gives the plain header as before, and each person can still turn it off for themselves in Appearance) and *Status in the header* (off by default): the page's status tiles (a room's readings, or the Home page's climate tiles) become a row of pills in the header, the same pills as the weather and lights chips. The header grows by the row, the row changes with the page, and the page's own Status section is left out while the pills are there (not while editing, so they can be edited where they are). Rain also lands on those pills.

### Removed
- **The slim header**, with its settings (the header size of the page and *Header size (my account)* in Appearance). The header has one size; a saved page that said slim keeps the regular header.

### Changed
- **Rows have a colour by kind and state**: lights amber, climate and air blue (an air conditioner that heats, orange), media violet, security green. The icon always carries its kind's colour; a row that is on takes it as its tint instead of the one accent.
- **A section of four or more plain rows lays them out in as many columns as fit**, so a long list of switches does not run down the page.
- **The picture of a room is the backdrop of its header** (it filled the whole page before), fading into the page.
- **Type**: section names are small capitals above rows with firmer names, values and numbers, and a lighter clock.

## [0.21.0] - 2026-11-23

### Changed
- **A remote is used in its popup and built in the device's settings** (*Buttons*): the Use and Edit buttons tab is gone. The builder has a grid of up to 12 columns where each button has its own width and height, gaps, five-way pads, drag to reorder, and ready-made sets of keys for the integration behind a remote entity (Samsung TV, Apple TV, Android TV Remote, Roku, Sony Bravia, Philips, Vizio, Fire TV and LG webOS; the last six are built from their documentation and untested). A button presses an entity, sends a key to a remote entity, controls a media player, selects a source or presses an LG button; keys can repeat while held and have a colour. A picture remote has touch areas with the same actions. The grid also has a touchpad (swipe, tap and hold), the now-playing card (with the apps menu inside it or as a menu of its own), a source menu, a keyboard button for typing on the TV and a slider for a number (a bar, or the round button that opens the slider as on the light popup), so the dashboard's own Samsung remote can be rebuilt from its parts; a key can be held, and a power key can turn the TV on while it is off.
- **TVs without a native remote get one built from their integration's keys** (Roku, Sony Bravia, Philips, Vizio, Fire TV, LG webOS), marked experimental. Samsung, Apple TV and Android TV keep their own.
- **Appliances are more flexible**: up to 40 extra rows (any entity that can be read or set, drawn as the right control), each with an optional group heading, a choice of showing on the appliance's page or behind its Details line, and drag to reorder; a name for each slot (a projector's Program is its Source); a *Level or mode* slot; new types Coffee machine, Fridge and Projector (Type is a dropdown now); and a grid of buttons or a picture made with the remote builder, shown under the appliance (a projector's arrows and inputs).
- **A blind has its own popup**: the position slider when it can be set, open, stop and close, and the slats' slider or buttons; the row shows the position.

## [0.20.0] - 2026-11-23

### Changed
- **A device's settings are one page, not tabs**, and **every icon choice is the icon dropdown**: the icons that fit what it is are at the top of the dropdown under *Suggested*, then every icon (and your own SVGs); the separate row of icons is gone. The light group form is one page too.
- **Every settings popup has one layout** (the dashboard's own Settings excepted): Name and Icon side by side at the top, one block per topic under its own heading, where it sits, then the actions at the bottom in pairs with the dangerous one in red. Devices, sections, rooms, light groups, lights masters, appliances, remote buttons and status and climate tiles all follow it. The icon dropdown floats over the page like the other dropdowns.
- **A media player or a fan has a type you choose** (TV, Receiver or Speaker; Fan or Air purifier) in its settings, and the type decides its setup page. Before, the icon and the name decided; a device without a type gets one guessed once and keeps it.
- **The setup of an air conditioner lists climate entities**, and *Find automatically* links the helpers (switches, selects, numbers, scripts) of its device and the other climate entities named after it.
- **Hue scenes are tags of rooms**: *Rooms* lists only rooms (the pages of the dashboard, and areas of Home Assistant with Hue scenes that no page is set to), and *Tags* lists the tags of the scenes of the rooms ticked plus *Hue* when a ticked room has Hue scenes. Room counts include their Hue scenes. A scene list has a *New scene* button for admins.
- **The Advanced settings button of a device can be switched off per device again** (Behaviour, *What it is*).

### Changed
- **Scenes are part of a Section, not a kind of section** (layout 6): a Scenes section becomes a Section with its scenes (the ones made for it, the scenes of the *Rooms* and *Tags* it takes in, scene entities added to it, and a plugin's scenes). Adding scene entities from the + (type *Scenes*) adds scenes, not buttons, and *New scene* is the first entry there. Quick actions on Home are the Home page's scenes in a Section. A tag is *taken in* with one tap and *left out* with a second, in the same Tags dropdown; *None* clears a dropdown.

### Changed
- **Existing scenes are added to a lights master or a scenes section with dropdowns that take several ticks**: *Rooms* (the scenes made for each page, with how many it has) and *Tags* side by side, and *Leave out tags*. A master has a first dropdown for the areas of the scenes a plugin owns (Hue's): none chosen is the areas of its lights, *None* turns them off. "Every scene of this page" is now the page's own entry in *Rooms*; a scenes section as a source is gone (its scenes are those of its page).

## [0.19.0] - 2026-11-22

### Changed
- **Layout 5 (one-way):** the sections that held devices (Lights, Media, Climate, Controls, Sensors, Other devices, Devices) are one kind, **Section**, with the name and icon they had; Quick actions are Scenes. The layout converts when it loads and is saved at your next change; the Edit history can undo that save. A new Home page starts with Attention, At a glance, Rooms and Scenes; a new room page offers suggested sections from a Home Assistant room, or starts empty. Old-data conversions from before layout 4 are removed, so a layout older than 4 starts from the default pages.

### Added
- **Auto scenes**: a new kind of scene, up to ten colours each with a brightness. Played on a lights master (or a page's lights) it gives every light one of the colours at random, and playing it again gives them out again. Add one from the + of a scenes section or a master's scenes.
- **Scene tags**: admins can tag classic, live and auto scenes (a search box over the tags of the home, *Add the tag* when nothing matches; tags are lower case and shown only in settings). A lights master or a scenes section can take in the scenes with a tag, and leave out the tagged ones its sources would bring (for example a bathroom's scenes on a bedroom page). A tag no scene has is gone.
- **More than one lights master in a Lights section.** The section's own master stays as it is. A section can also hold lights masters of its own, each with the lights chosen for it, a name, power button, tab, scenes and sync: *Add a lights master* in the section's settings asks for a name and the lights and does not touch the section's lights or its own master. A bathroom master can be on the bedroom page without a Bathroom page.
- **Move or copy a master to another section**, from the master's settings: an automatic master is saved as manual with the lights it has, then goes to (or is copied into) the Lights section you choose. The lights of that section are not touched. Its scenes are shared, not copied.
- **The lights popup of At a glance has the lights of the lights masters too**, each light once, so the lights can be taken out of a room's section and the popup, its count and its alerts keep them. The tile's settings choose which masters are one row in the popup (the same row as on the page: slider, the icon that switches its lights, a tap that opens it); the lights of the others are listed one by one. A master can be listed under the room of the page it is on, or under the Home Assistant room of its lights.
- **Each light tile in a lights master has a second small line under its mode** with the brightness its lights run at and, for lights on a white, the temperature (averaged for a group).

### Fixed
- **A lights master does what the separate lights did.** The lights chosen for a master count as lights of the page (room counts, everything-off, conditions). A master can be hidden as a whole (*Visible* in its settings). Search finds *Name Master* and each of its lights as *Name Master · Light*, which switches only that light. The icon of a master is a stop button while any of its lights plays an effect or a sync. The row says how many lights are unavailable, and a tile says *Unavailable*. *Light groups* has a page in Settings and in the master's settings, to make and change groups.
- **Plugin wording and checks come from the plugin**: the scenes a plugin owns are a scene *source* and *kind* called `plugin` (stored `hue` becomes `plugin`, `hord` is `pord`), the words for them are the plugin's, and a light that stands for others is told by `registerGroupCheck` instead of a Hue attribute. A device's *Set up this device* row is the same for appliances, remotes and kits.
- **Old-data conversions removed**: layouts from before sections (v3), the shared pins/quick-action lists, the first form of a master's lights, and the one-time takeover of Hue Plus's saved scenes. A dashboard that is not at layout version 4 starts from the default pages. The Hue app's menu styles (`.hm-*`) moved to Hue Plus, which draws those pages.
- **Unused code removed**: three functions, a popup that repeated another, a list of settable kinds, and style rules nothing used.
- **Columns are one dropdown each**: a page has *Sections side by side* (Automatic, 1 to 4) and a section has *Columns* (Automatic, 1 to 4 columns of items inside it). The section's Full / Half width and the *Turn-all-off button* of a Lights section (and its button) are gone; a lights master has its own power button.
- **More cleanup of old settings.** Gone: the *Lights master settings* and master rows in a section's settings (the master's settings open from the master), the *Hidden sections* list of the page settings (the eye of a section shows or hides it), page *Export / Import*, *Automatic backups* (the change log keeps the history), *Check the layout*, *Separate colour and white* of a light, and *Keyboard and screen reader* (Tab and Enter now always work). *Edit this page* is called *Editor*. *About* shows the Home Control version (needs a Home Assistant restart to appear). A light in a master's list opens its settings (name, icon, which controls it shows).
- **A lights master is added from the + of a Lights section**: *Lights master* is the first item of the Lights list and asks for *Auto* (the section's own master, made from its lights and named All lights) or *Manual* (a name and lights of your choice). The *Lights master* switch and the *Add a lights master* row are gone from the section's settings; the master's settings have *Delete*.
- **Cleanup:** the *Colour wheel* setting and the old colour slider of the light popup are gone (the colour wheel is always used), and so is *Light colour in popups* (popups always fill with the light's colour), also in the At a glance lights settings. A section's *energy* options (price, currency) were unreachable because of a stray condition; they show again.
- **The lights of a master are one list, in auto and in manual**: each light with a grip to drag it, and, with *Show grouped lights as one light* on, a group is one row with a button that slides its lights open, which are ordered inside it (the lights row of the popup follows that order). With it off there is no button and every light is its own row. A manual master has the *Choose lights* button above the list, and a tap on a light edits its name and icon.
- **The settings of a lights master are a short page**: its name, then one row each for *Lights*, *Popup*, *Scenes* and *Where it shows* (each opens its own page), and right below them *Move or copy*, *Make it the section's own master* and *Delete*, instead of one long list.
- **A lights master that a section holds can hide its lights from the section** (as the section's own master can), and **can become the section's own master again** (*Make it the section's own master* in its settings), which can then be automatic once more. Deleting it is in the same settings.
- **On the white wheel a marker was not where its light's temperature is, and a light dropped at the cool end jumped back up.** The range of the wheel came from the first light, and a light group helper that does not know its lights' range says 1000 to 20000, which put every marker in the top third and sent a dropped marker back to a third of the way down once the light held at its own 6535. The range is now what every light can show (2237 to 6535 here).
- **The wheel was not the same on two screens that show the same lights.** Which lights share a marker was worked out when a popup opened and never again, so a phone and a computer showed four and six markers for the same lights. A panel the person has not changed by hand is now arranged from what the lights look like at the moment, on every screen, as when it opens: lights that stop looking alike come apart (the others that still look alike stay together), lights that come to look alike join. A change has to be there on two checks in a row, so a light crossing a limit for a moment does not shake the wheel. A panel where the person took lights out of a marker or joined them keeps their arrangement.
- **A marker of lights that run at different temperatures sat on the first of them.** It sits at their average now.
- **The dashboard drew itself, then drew itself again when Hue Plus's script had loaded**: for a moment it showed what is not there (the Hue sync, a light's scene), then took it away, and the lights' animations played again from the start, with the live values missing until the next update. The plugins' scripts are loaded together with the saved dashboard and the registries and the page is drawn once, when they are in (a plugin that takes more than 4 seconds is drawn in when it arrives, as before).
- **Lights that run differently were one marker on the wheel, and could not be separated by dragging.** Lights count as looking alike by their colour and brightness only, so a light on an effect (Fireplace) or in a live scene, whose colour happened to be close, was put in one marker with the others. A light on an effect, a moving palette and a still colour are told apart now.
- **The wheel did not follow lights that changed while the popup was open.** The markers moved, but which lights share a marker was worked out only when the popup opened, so after a scene was run or a light was changed somewhere else, lights that no longer looked alike stayed in one marker. They are taken apart as soon as they stop looking alike (only what the panel put together itself: a marker made by dropping a light on another stays).

## [0.17.2] - 2026-11-21

### Changed
- **The power button of a lights master's popup is in the place of the icon at the left of its title**, with the tint when its lights are on. Nothing is beside the close button but the settings button.

### Fixed
- **The gap between an opened group of the lights row and the tile after it was not the same for every group in Safari.** A rule that kept a group from being narrower than its content counted the width of the tile names, which are longer than the tiles, so a group with long names came out wider than its lights. The width said outright is used, so every gap is 10 pixels.

## [0.17.1] - 2026-11-21

### Fixed
- **The pen and the three dots of the scene that plays came out again when a folder of the Scenes page was opened** (or a tile moved). They stay where they are while the rows are made again.
- **A folder that opens slides the page down so it is in view**, by as much as it needs: a short folder that fits moves nothing, a tall one never goes above its own top.
- **The brightness slider of a light popup or a lights master set every light to the same level while a Hue scene played.** When the lights are the ones the active scene is on, a scene kind that has `dim` (Hue's) sets the brightness as a whole, so each light keeps its own level in the scene, as in the Hue app. Other lights get the plain brightness as before.

## [0.17.0] - 2026-11-21

### Fixed
- **Opening and closing a group in the lights row was jumpy.** The whole row was drawn again and the section's width was animated. Now only the section's clip and the tiles after it are moved, with the same timing (the edge of the reveal and the tile after it travel together), and nothing else in the row changes. Opening a group slides the row so the group and its lights are in view; closing one slides the row back with the rest when it was scrolled past its new end, instead of the browser pulling it in with a jump.
- **The last light of an opened group in the lights row was cut off, and the tile after it overlapped it, in Safari.** The section was spaced with `gap`, which Safari leaves out of its width. It is spaced with margins now, and its width is set outright to the width of its lights, so no browser can make it narrower.
- **Tapping a group in the lights row separated every light on the wheel** when all the lights ran alike. The wheel did not find the group in its one marker. A group, or a light of a group, is picked inside the marker that holds it now (the marker shows its icon) and nothing is separated.
- **The lights of the circle that opens on a marker made half a circle when there were few of them** (a fixed step apart). They are spread evenly round the whole circle now.
- **A light dropped on another marker of the light circle got a slightly different temperature** than the lights it joined: it took the colour its place on the wheel reads as, and markers are moved apart where they would overlap. It takes the marker's own colour or temperature now.
- **The name given to a lights master did not show in its popup** when another page had a Lights section of the same id: masters were found by the section id alone. They are now found by page and section.
- **A folder moved to the first place went back to the last** (dropped on the middle of a scene it was taken for a drop onto it and ignored). A folder is only reordered; a scene dropped on a scene or a folder makes or fills one.
- **Hiding a scene in one scenes section hid it in every section of the page.** The hidden Hue scenes were kept with the room. A section now keeps its own list: until its first change it uses the room's list as before, then its own.
- **Scenes added to a scenes section were added as devices.** The add popup has a *Scenes* type of its own (they were in *Controls*), and a scene chosen there for a scenes section becomes one of the section's scenes, drawn and opened as any scene is (a Hue scene opens its popup), with a trash that only takes it out of the section.

### Added
- **Still scenes in the Scenes page of a lights master have no stop icon**, and tapping one that is on switches the lights off (a scene that moves still stops).
- **Under the name of a light in the lights row: what it is doing.** The effect it runs (Candle), *Dynamics* when a scene's colours move on it (a live scene, or a Hue scene when Hue Plus says which lights it plays on), *Sync* when a sync plays on it (a plugin says so), *Dynamics* also when the bridge says the light plays a scene's colours, *Static* for one colour, *Mixed* for a group whose lights differ, and nothing while it is off.
- **A lights master with a sync tab switches off its lights that the sync does not play on** when the sync starts (a few seconds after it, when the sync says which lights it is on): they are not in its area.
- **A lights master can open on a tab of your choice** (*Opens on* in its settings: Default, Colour, White, Effects, Scenes or Sync). A tab it does not have leaves the default.
- **A lights master can show grouped lights as one light** (*Show grouped lights as one light* in its settings, off by default): a group is one light everywhere in its popup. Lights that look the same share a marker on the circle (a group counts as one of them), and the lights row has the group as one tile. Tapping a marker of several lists what it is made of, one level at a time: tapping a group in the list lists its lights, with a back button in the middle of the circle. Dragging a light out of a marker gives it a marker of its own, and the group it was in is opened where it stands; dropping it back on the marker makes the group whole again. A tap on a group of the lights row opens it beside its tile: its lights slide out to the right of it, the tiles after them slide along, and tapping it again (or the arrow between them, which has no background and spins back as it closes) closes it the same way. A group whose lights run at different colours or temperatures shows a gradient from its top left to its bottom right. Nothing is separated on the wheel by tapping, and a light taken out of a group on the wheel leaves the group as it is in the row. A group opens by itself, once, when its lights are not running alike. A group shows its own icon on its marker instead of the number of its lights. Tapping an entry never separates it: a light made of zones lists its zones like a group lists its lights, and a drag out of the circle needs a longer move than before. The lists change with the circle's closing and opening effects.
- **A lights master can hide its lights and its sync in its section** (*In the section* in its settings): only in the section, the master keeps them. Everything is shown again while the page is edited.
- **A lights master can control other lights than its section's.** In its settings, *Lights it controls*: *Auto* is what it was (the lights of its section, now also the ones hidden in the section), *Manual* is lights of your choice from the whole home; a tap on one opens the light's own settings popup (name, icon, options), the one a light of a section has.
- **The power button of a lights master can run a scene** (*Power button* in its settings): it runs the chosen scene when the lights are off and switches them off when they are on.
- **A settings button next to the power button** of a lights master's popup (administrators) opens its settings, over the popup.
- **A sync tab in a lights master's light popup**, when the master has it on and a plugin has a sync (Hue Plus's Spotify sync): the sync page takes the place of the colour wheel; the saved colours, the lights row and the brightness button slide shut or fade, and the tabs slide down to the bottom.
- **A power button next to the close button of a lights master's popup** switches every light of the master on or off.
- **A lights master's popup closes by sliding down only from its title**, so dragging on the wheel, the tiles or the scenes never closes it; its close button and a tap outside it still do.
- **A Scenes page in the light popup of a lights master** (the palette tab after Effects, with its own separator): the scenes as round tiles of their colours, each with what kind it is (Hue, live or classic scene) under its name, in four columns that scroll down and share the width of their row. A tile held and dropped on another makes a folder, which slides open under its row (the rows below slide down) and is named with its pen; tiles are reordered by dragging and the others make room as it moves. The scene that plays has a pen and three dots beside it. The + tile uses the scene maker of the scenes sections. The Scenes row at the bottom of the Effects page is gone.
- **The lights master has its own list of scenes**, independent of the scenes sections: the scenes made from its +, and sources chosen in its settings (*Scenes in the light popup*): the Hue scenes of its lights' areas, every classic and live scene of the page, and the scenes of each scenes section of the page. Removing a scenes section changes nothing in it.
- **The area's name is left out of scene names in a scenes section** ("Bathroom Dim" shows as "Dim"), for the page's area and for the area the section takes its scenes from; *Leave the area name out of scene names* in the section's settings turns it off.
- **A scenes section can take its scenes from another area** (*Scenes from* in the section's settings): the bathroom's scenes on the bedroom's page. The page's own area is the default.

## [0.16.1] - 2026-11-21

### Added
- **A scene editor can take lights out and add lights.** When the plugin that opens the editor lists lights that can be added (`candidates()` of `scenes.editLights`), each tile has a minus (one light always stays) and a plus tile lists the other lights to add. `onSave` also gets the lights the editor ends with.

## [0.16.0] - 2026-11-20

### Changed
- **The circle of separated lights opens and closes like the Hue app.** Measured from a 60 frames a second recording of the app, frame by frame: the circle grows from the middle in 11 frames with a slight overshoot, its lights pop in together 6 frames after it starts (each from a dot to a little over full size and back), and it closes in a single frame, after which the count drop of the group grows back with a bounce. The lights no longer appear one after the other. The drop of a selected light (the teardrop on the wheel) uses the same measured pop.
- **Joining lights, as in the Hue app.** Drop one light's drop on another and the joined lights stay where they were dropped, their count drop growing there (the same pop as every drop); they used to jump to the middle, play a ring and jump back to the real temperature. Nothing else is drawn.
- **A light that is off still opens its drop**: black, with the light's icon, over a black dot (tapping its tile, or the dot). Dragging it turns it on. Lights that are off also stay in the circle of separated lights (black) and no longer disappear from it. The drop of an off light was hidden before.
- **On the white wheel the lights start in a column in the middle** (their height is their temperature) instead of spread across; where several would sit on top of each other they are moved sideways. They can still be dragged anywhere.
- **No tile is lit when nothing is picked** (the lights of the master that are not in a group were lit by the master itself); picking a group or joined lights lights the tiles of their lights. A light set to a white temperature has the same tile colour as any other light at that temperature (a light made of zones used the slightly different colours of its zones).
- **A tap on a light inside the circle of separated lights only picks it**: its drop opens above it and bounces, and the circle stays as it was. Lights are separated by dragging them out, and then only the dragged light leaves (the others stay together). The plate and its lights are drawn in separate layers, so the lights on the left half no longer end up under the plate after the animation.
- **A light without an icon of its own takes the icon of its group** on the wheel and in the row of lights, so the lights of a group with a custom icon no longer show the plain bulb.
- **The row of lights shows every light, always.** Groups are their lights, a light made of zones is one tile (its zone colours as a gradient). The row no longer changes when lights are joined or separated on the wheel, and tapping a tile only shows the drop of that light on the wheel: nothing is separated until the drop is dragged, and then only that light is. The lights are in alphabetical order.
- **The lights master in the page editor.** It is shown while a page is edited (it was hidden) and opens its own settings: its name, whether it changes the whole room (both moved from the section's settings, where one row now leads to them), and the order of the lights, which can be dragged and set back to alphabetical.

## [0.15.1] - 2026-11-19

### Changed
- Code only, nothing to see: the popups are a table of definitions (`POPUP_DEFS`) instead of a 680-line chain of conditions; the settings of a device, the light group form and the add popup are built by one function for each part instead of one function each; the one-line explanation, the yes/no row, the labelled choice and the row of icon buttons are shared pieces (`hintRow`, `flagPill`, `segField`, `iconChoices`) used everywhere they were written out; 31 unused texts and one unused function are removed. The markup of the device popups is identical to before (compared tab by tab). The light popup was not touched. The frontend README has a table of the shared pieces and the harness README describes the layout audit.

## [0.15.0] - 2026-11-19

### Changed
- **Screensaver photos are a gallery.** Settings, Wall mode, Screensaver photos: *Upload a photo* (it is used at once), then every photo as a tile with a check that says whether the wall screen uses it. A photo can stay in the gallery without being used, so a tap on a tile switches it on or off and the trash button (after a question at the bottom) removes it. The heading counts the photos in use, and the settings line says "5 photos · 3 in use". Photos can still be added by address, one at a time, checked as they are entered. Which photos are off is saved with the list (`wallOff`).
- **Exporting and importing a page is done with files.** Page settings, *Export and import*: *Export this page* saves a `.json` file (named after the page and the time) with its sections, the scenes they list and their areas; *Import a page from a file* reads one, checks it (not a page, empty, broken, too large each say so), and asks at the bottom with what is in it ("Replace this page with the page in the file “Kitchen”? 5 sections, 2 scenes to add, 1 area to add. A backup of the dashboard is kept first.") before it replaces anything. It was a button that copied text to the clipboard and a box to paste it back into.
- The same two helpers (save a file, read a file) are used by the dashboard backup and the effects file; the effects example is downloaded as a file instead of being copied. An icon of your own is chosen as an SVG file (read, checked for a 24 by 24 drawing of paths and kept under the file's name) instead of typing a name and pasting path data. A wall photo address is entered one at a time and checked when entered, instead of a box of lines.

### Fixed
- The icon rows of a popup (the icon choices of a device, a light group) were 4px inset from the other rows; they line up. Every page, popup, device tab, dropdown and question was measured at phone and tablet width, dark and light, for corner radius, padding, alignment, equal tile heights, cut-off text and overlaps (a test-harness tool, `tests/frontend/harness/layout.js`); nothing else was off.
- The zones of a light strip were still offered as lights in the add popup (and in the list of new devices). A strip's main light lists only some of its zones (three of five), so the zones it did not list were missed. A zone is now also known by its unique id: a light whose unique id is another light's followed by `_zone_` and a number.

## [0.14.0] - 2026-11-19

### Added
- **Light groups.** On the lights list of an add popup the first entry, *Light group*, turns the lights you check into one group. The checkmark opens a *New light group* form (name, icon, the lights, hide its lights in Home Assistant, on when any or all are on); **nothing is made in Home Assistant until that form is saved with a name**, because the name chooses the light's entity id (a group named "Reading corner" is `light.reading_corner`). Saving makes Home Assistant's own Group helper (Settings, Devices and services, Helpers) through its configuration flow and puts the group on the page instead of its lights. The same form, with a checkmark that saves, is the settings of a group that exists (from the settings of any light that is a group): the name, lights and options are changed through the helper when it is saved, closing with changes asks, and Delete group (after a confirmation) deletes the helper; its lights stay. Renaming a group changes its name, not its entity id. A group not made by the helper (a Hue room) can be renamed and given an icon, but its lights cannot be changed here.

### Changed
- **Questions open at the bottom, all of them.** "Are you sure" (delete, remove, unlock, replace a page, give full access, ...) used to open as a dialog in the middle of the screen while "Unsaved changes" slid up from the bottom. Both are now the same bottom sheet, the TV's keyboard entry too, and the middle dialog style is gone. A confirmation that deletes or removes names its button for what it does (Delete) and shows it as a risk.
- **Device settings, in the same shape everywhere.** The settings of a device (and of a light group, the set-up of an appliance and of a TV or camera) open with the device as it will look on the page, so a change to its name or icon is seen at once. A device's settings are in tabs: **Look** (name, a few shorter names offered from the entity's own, a row of icons that fit the kind of device, then the whole icon list), **Options** (what is specific to the kind: lights' features, the media card, the thermostat dial, the vacuum map, the lock's slider, set-up), **Placement** (where it is: one tap on a section moves it; hide it in the app; remove it) and **More** (type, entity, advanced settings). Every change is made at once, with Undo.
- **Editing a page.** The toolbar is as it was (Undo, Add section, Reorder sections, Page settings, Done). Every section's heading has a + that adds to that section, and the dashed Add row stays only in a section that is empty. (A page-level Add was tried and removed: with several sections of one kind it could only guess which one.)
- **The add popup** has two dropdowns side by side instead of the row of type chips: *Type* (lights, switches, ... remote, appliance) and *Area* (every area of Home Assistant; all areas to begin with) to filter what is listed, a line under them and a line under the Light group entry. A light that stands for other lights (a group made in Home Assistant, or a Hue room or zone) has "Group" in its name: "Staircase Lower · Group". The zones of a light (a light strip's, a gradient tube's) are not offered as lights, since they are controlled from the popup of that light. Checks are kept when the type or the area changes.
- The add popup and the settings of a device or a light group open at full height, so changing tabs or the type does not change the size of the popup.
- **Lights, when turned on from the app:** *Last used* or *Custom*. Custom opens the light popup (wheel, brightness, white, effects) with a checkmark that saves what it shows, and opening Custom again shows the saved state; the light is put back as it was afterwards. The saved state is brightness, colour temperature or colour, and effect. The old brightness and kelvin choices still work until Custom is saved.
- The icon list of a device slides open and shut instead of jumping, the selected icon lines up with the others, and the tabs of a device popup slide in with the popup growing or shrinking to fit.
- The set-up of a TV or camera starts with *Find automatically*, with the count of what is linked.
- Every add popup of a page or a section (lights, switches, sensors, controls, cameras and the rest) is a checklist: check what to add, then the checkmark next to the close button adds it all at once, and closing with checks that were not saved asks. It was one tap, one device.

## [0.13.0] - 2026-11-16

### Fixed
- Dropdown menus with more than about eight entries could not be scrolled (a style that hides overflow won over the menu's own); they scroll now.
- Appliance (the generic oven, washer, dryer, dishwasher): Start stayed greyed out ("not available right now") for a button that had never been pressed, because a button reads `unknown` until its first press; and it hid the real reason (remote start off). Start is now reachable unless the button is unavailable, and the permission is checked first.
- Appliance: the list row showed the time left by matching English words in the state ("done", "none" and "inactive" counted as running; "preheating" and "washing" did not). A program is now under way when time is left or progress is between 0 and 100, whatever the appliance calls its state.
- Vacuum extras: the map of a camera or image entity (`/api/camera_proxy/...`) was never shown because only `https://` and `/local/` pictures were accepted; Start, Pause and Dock are dimmed and do nothing when the vacuum cannot do them; a reading bound under care values or modes is not also a chip in the header.
- Appliances and remotes made in the same millisecond got the same key and the layout dropped one.
- The entity picker for an appliance lists the entities of the devices already chosen first, and the editor says when a chosen entity no longer exists.

### Changed
- The appliance popups are made for the kind of appliance, and a device with many entities is a few groups, not a column of rows. An oven opens with a dial for its temperature (the temperature now as a dot on it, the state and the time left under the number); a washer, a dryer and a dishwasher with a ring that fills as the cycle goes (time left in the middle while it runs, the state when it does not); any other appliance with readings and a progress bar. Under it, in this order: a chip for an open door (a shut door says nothing), the Start button (Stop while a program runs), the settings as a grid of tiles (program, temperature, duration with minus and plus, five minutes a tap), and everything else the person added behind one line, "Details · N", where what can be set is a tile and what can only be read is one list. A door reads Open or Closed, in Home Assistant's own words when it has them. New slot: current temperature. A switch bound as Start or Stop is turned on or off, not toggled. The editor lists every slot in the order the type needs.
- The vacuum's modes and options are a grid of tiles and its care values one list of readings; the map of a vacuum belongs in its popup: a camera on the same device as a vacuum (or chosen as its map) is no longer a camera tile on a page, nor offered when adding a device, and the vacuum's popup shows it without any setup.
- A vacuum without a map integration offers suction (the fan speeds the vacuum lists).
- A remote's button can be set to ask first, for a door or a gate.

## [0.12.0] - 2026-11-16

### Fixed
- A page whose connection came back stayed "offline" for about three more seconds, with its "connection lost" banner, and refused commands meanwhile. The panel read Home Assistant's copy of the connection state at the moment the connection said it was ready, and that copy is updated a moment later; it now reads the connection itself.
- A save of the dashboard that failed because the connection was down said "only administrators can change" and was lost. It now says it is not saved, keeps the change and saves it when the connection is back.
- A start that lost a request (a weak connection) ended in a message with no way on. `version.json` is asked for again, a lost file of the application reloads the page up to three times, and after that there is a button.

### Changed
- Start and recovery are faster: the registries, the plugins, the saved dashboard and the person's choices are asked for together (three round trips became one), a changed entity is fetched by itself instead of loading the whole entity registry again, and a page that was away a minute or more remakes its connection at once instead of waiting two seconds for a ping.
- The last visit's registries and saved dashboard are kept on the device (under the user id) and the page is drawn from them at once; the real ones replace them in place. Nothing is saved over a copy: a save waits until the real saved dashboard has been read (decision D-21).
- Door call: the door's sound is played through Web Audio (started inside the tap that answers) instead of a media element, which a phone's browser dropped after about a second because the stream never ends. On an iPhone the page keeps a media session going so the ring/silent switch does not mute the door's sound, and uses the play-and-record audio session so the microphone keeps working.
- Talking from a dashboard on plain http (the phone app on a local address): the microphone is taken from a hidden frame of Home Assistant's own https address (`mic_frame.html`, served by its own view because Home Assistant forbids framing everywhere else), which records and passes the audio back; only a page on a private network address or on that host is answered. Needs an https external URL.

### Removed
- The Assist popup the dashboard opened where a page has no microphone.

## [0.11.0] - 2026-11-14

### Changed
- **Batteries are devices.** The Batteries popup, Settings, Batteries and the low-battery notification follow devices, not sensors: a device used to appear twice when it had a percentage sensor and a low flag. Each row says `Area · Device` (the name may take two lines), the battery percentage and a status (OK or Low). Devices with a battery that Home Assistant gains later are tracked, unless taken off the list; a device that was deleted and added again (a new device to Home Assistant) joins and its old self leaves, and the low-battery notification is brought to the new list. Settings, Batteries adds a device from a list of the devices that have a battery. The list from before (sensors) is not carried over: the popup starts empty, and a notification rule that chose sensors becomes "all tracked batteries".
- The low-battery notification names the device as `Area · Device`, watches a device by its percentage (or by its low flag when it has none, never both), and can be limited to chosen devices.
- **Remotes in the device-offline notification.** Fast Matter switch's Reachable sensors (new in its 0.6.0: the BILRESA remotes and other sleepy Matter devices) are watched by the same rule, on their own time: off for 15 minutes to 4 hours (30 minutes by default), apart from the time of the other devices. The toggle and the time are on the Device offline page; the message says `Area · Device is offline`.

## [0.10.0] - 2026-11-14

### Changed
- Light panel: tapping the tile of a light whose marker stands for several lights (lights that look the same and were joined, or a group that is not separated) no longer separates it. The marker is picked for that light: its drop shows the light's icon instead of the number, and brightness, colour, white and effects act on that light alone. Dragging the marker takes that light out and leaves the others together; tapping it again opens the group's circle as before.

### Added
- Area editor: a light made of zones (a bar) gets three choices above its direction and tilt sliders: lying flat or standing up, parallel or perpendicular to the back wall, cord at the left or the right.

## [0.9.10] - 2026-11-11

- Door call: the door's sound is requested again a few times after Answer, because the station may not report the call yet; the "nothing to listen to" message shows only after the last try.

## [0.9.9] - 2026-11-11

### Changed
- The door call popup is redone. Answer (green, with a handset) and Decline (red, with the handset put down) sit side by side; answering takes the call with sound both ways at once (the door is played, the microphone goes to the door), Decline turns into End call and grows to the full width as Answer fades away. The Talk and Listen buttons are gone: the mute button of the picture silences the door. The picture has no full screen and no settings button. The dashboard's slide to unlock is under the buttons, with some room below it so that it does not meet the phone's gesture at the bottom edge, and behaves as the dashboard's own lock row does: it slides while the door is locked, says "Unlocking…" with the handle back at the start as soon as it is slid, then "Unlocked" with the padlock open and the row tinted, and slides again once the door has locked itself; it is left out for a caller with nothing to unlock: a call indicator can say so with the attribute `can_unlock: false` (`docs/intercom-contract.md`). Nothing in it knows a brand.
- The test harness shows the popup with `?door=ringing`, `?door=call`, `?door=security-ringing` or `?door=security-call`.

## [0.9.8] - 2026-11-10

### Fixed
- The brightness button under Home on a Samsung TV's remote set the brightness of the lights in the TV's room; it now sets the TV's own screen brightness, which on a Samsung is its Backlight number (its Brightness number is the black level), shown on the TV's own scale, and does nothing while the TV is off.

## [0.9.7] - 2026-11-10

### Fixed
- In the light popup, the lights on the circle of a group sometimes sat behind the circle (the later ones, while they were still appearing); they are above it now.
- The lights editor (a scene being edited) opened and grouped the lights by how they were before the scene was played, so lights that now differ in temperature showed as one group. It waits until the lights have stopped changing before it opens.

### Added
- Plugin API: `registerSceneMaker` (a way of making a scene a plus integration offers in the new-scene popup), `scenes.editLights` (the light popup of several lights as an editor: the lights follow every change, the checkmark saves), and a `remove` hook of a scene kind (the trash of edit mode, after a question). Hue Plus uses them for Hue scenes (D-29 of Hue Plus).

## [0.9.6] - 2026-11-10

### Fixed
- A camera's push to talk did nothing for a camera whose talking is done by an integration (Tapo Talk): it now sends the microphone to the `talk_path` that integration publishes for the camera (`talk_cameras`), the same way a door call does, and says what to do on plain http.
- Answer and Reject of an intercom did nothing: a button that has never been pressed reads "unknown" in Home Assistant, which the dashboard took for "not available". Only "unavailable" holds a button back now.
- The "slide to unlock" shimmer ended in a cut-off pass and restarted early (it ran about one and three quarter times); it now moves by exactly one picture, so every pass is whole and the loop shows no jump.

### Changed
- Turning lights (and switches and fans) on or off draws the new state at once. Ten lights turned off together used to change one row at a time, each when its own integration reported back; the page now shows them all, and goes back to what Home Assistant says if it reports something else or nothing within four seconds.
- The "disconnected" banners wait one and a half seconds before they show, so a connection that comes back at once (a phone waking up) shows no warning.
- When the page comes back to the foreground, Home Assistant is sent a ping; a connection that does not answer within two seconds is closed and remade at once (a woken phone often holds a dead connection that the browser gives up on only after many seconds), and the page is drawn again immediately.

### Added
- Every camera shows a spinner in the middle until a picture is showing, which is the snapshot behind the video as soon as it has loaded or the first decoded frame of the video (not until the player's own checks for movement and brightness are done, which could take seconds more), and says "Still connecting…" after twelve seconds, so a slow camera (a building's door station) can be told from one that has given up.
- The unlock button on a camera and in a door call is a padlock whose shackle lifts and swings open, with a small spring, when the door is unlocked (a lock entity says it; a button counts for six seconds after it was pressed), and drops shut again.
- **Door calls.** When a camera's intercom rings, a popup with the camera, **Answer**, **End call**, **Unlock** and **Talk**/**Listen** opens by itself on every open dashboard, and when the dashboard is opened while the call is still going (a call's notification, when tapped, opens the dashboard). It works for everyone the camera's access rules allow, not only administrators. Answering starts the door's sound and the microphone; the microphone is sent to the integration's `talk_path` as 16 kHz PCM over a WebSocket, the door is played from its `listen_path`; both are read from the call indicator's attributes, so the popup knows no brand (`docs/intercom-contract.md`). On plain http, where a browser gives no microphone, Talk opens the phone app's own Assist when there is one. The notification an alert sends for a call indicator now carries the dashboard's address, which the phone apps open on a tap.
- Samsung TV remote: an **Apps** dropdown (the TV's source list: apps and inputs; it shows the one that is on) and the brightness button of the light popup in the empty place under Home, which sets the brightness of the lights in the TV's room. Where the dropdown sits follows the TV's Now playing setting: as the artwork or off, it is beside the power button; as the normal row, the Now playing row itself opens it (with a chevron) and the place beside power stays empty.

## [0.9.5] - 2026-11-08

### Fixed
- A classic scene imported from Hue listed every bulb on its own (each Play light, each lamp). A light group the room shows (Floor lamps, Hue Play, Ceiling lights) is now one light of the scene when the scene sets all its lights the same; lights set differently stay separate.

## [0.9.4] - 2026-11-08

### Fixed
- Deleting a scene from the list of existing scenes said "Scene deleted" but the scene stayed in the list until it was closed and opened again; the list is drawn again without it.

## [0.9.3] - 2026-11-08

### Fixed
- The trash on a scene in the page editor only took the scene off that page (the scene stayed saved, invisible), so nothing was deleted and its area could not be deleted. The trash now deletes the scene, after a question, from every page and from the saved scenes (a live scene is stopped and forgotten by the integration too); picking a scene again in the list is what takes it off one section. In that list a scene that is on no page has a trash too, to delete the scenes the old trash left behind.
- Deleting an area names every scene on a page that uses it; scenes on no page are named in a question and deleted with the area when you confirm.
- A static scene of a plugin (a Hue scene the bridge says does not play by itself, such as Desk light) was a live scene on the dashboard: a popup with speed controls. It is now used like a classic scene: a tap anywhere on its row switches it on or off, with no popup.

### Added
- A plugin can register a source of classic scenes (`registerSceneImport` with `classic: true`, whose `read` gives what each light is set to); the scene is made as *Save the lights as they are* does, from the scene's settings, not from the lights now. Hue Plus 0.12.0 offers it as *Import a classic scene from Hue*.

## [0.9.2] - 2026-11-08

### Fixed
- Segmented still changed colour in a short fade and then held it, which looked like a jump. A light now fades from one colour of the palette to the next across the whole segment (one command per segment, the fade as long as the segment, the next begins as it ends), with no colour of its own between the two.
- Linear still seemed to stop between fades: a bridge eases the start and end of every fade, so fades that only just overlapped showed a pause at each join. A fade now lasts twice the time to the light's next command, so the next command arrives while the light is moving at its fastest.

## [0.9.1] - 2026-11-07

### Fixed
- Segmented kept its colours exact but sent every change with no fade, so the lights jumped from one colour to the next. Segmented is about which colours are shown (each as it is, with no blended colours between two of them), not about how a change looks: every change is a smooth fade. The wording of the mode and of the `mode` field said the opposite and is corrected.
- Lights stopped between two colours (faded, rested, faded again) instead of moving without a break as in the bridge's own scenes. A fade now lasts as long as the light's own gap between commands (measured, since a hub takes only a few commands a second) plus a short overlap, so the next fade starts before the last one ends, in both Linear and Segmented. Someone changing a light is still noticed: a light is judged against the colours sent and the path between them.

## [0.9.0] - 2026-11-07

### Changed
- A live scene plays all the zones of a gradient light (a strip, a bed light) in order, as separate lights next to each other (decision D-19). A plus integration says how in `home_control.json` (`separate_zones`, `docs/plugin-api.md`); when some zones are unavailable (Hue's Linear and Mirrored styles blend two of the five) the scene calls it before it starts, so the light is in a style where every zone is its own, and the zones an area saved (3 in those styles) are completed to all five, evenly along the same length. Hue Plus 0.11.0 or later declares it; without it a strip is played as it was saved.
- The live scene maker works only with the scene, not with the lights (decision D-19). The colour wheel shows only the Colors light's markers and the transitions between them, never the lights' own colours; a light can be included or left out, given its own brightness and given an effect (No effect first), and nothing else. The brightness button sets the scene's brightness when Colors or nothing is selected and one light's own when a light is selected, and nothing is sent to the lights while you edit (the preview plays the scene). The effects page of the maker lists only the light's effects. Colours can no longer be joined to lights, and a scene saved from the maker no longer carries colours of its own for a light (a scene made before keeps them until it is saved again); brightness effects given to a light elsewhere are kept.
- A **Mode** button next to the brightness button (like a gradient light's Style) chooses how the colours follow each other: **Linear** (each blends into the next, as before) or **Segmented** (each colour is shown as it is, one after the other, with no colour in between, and changes as its segment begins, without a fade). `mode` is a field of `scene_start` and `scene_save`, and in segmented mode the wheel shows no transitions.

## [0.8.3] - 2026-11-07

### Fixed
- Previewing or saving a live scene in the maker failed with an error whenever a light reported an effect (every Hue light does, as "off"): the maker still called a list function on the effect-name check that became a pattern in 0.7.0. The effect a light shows is kept in the scene when it is one of the light's own effects, and "off" is not an effect.

## [0.8.2] - 2026-11-07

### Fixed
- A light fading up from off is no longer let go of at the start of a scene. A Hue light reports a brightness part way to the scene's (60 or 153 of 255) while it fades up, and the engine took that for someone else's change, so lights such as the ceiling light and a Hue Play bar dropped out in the first seconds and came back only when the colour check let them rejoin. A light that was off when its command was sent is now judged only after 10 seconds, whether it shows as off or as on.
- A change of brightness, range or speed made while a scene is frozen is shown (once; the scene still holds its colours), as the controls promise. It was ignored until the scene played again.

## [0.8.1] - 2026-11-07

### Fixed
- A light's own effect (Candle, Fire, ...) chosen for a gradient strip in a live scene is played on the strip, in the scene's colour. It was dropped when the scene started, and the strip's zones were given colours of their own instead (the area holds the zones, the look was for the strip). Now a look for a strip that names an effect its plus integration can play is for the strip as one light, standing where its zones stood, and its zones are left alone; any other look (brightness, colours, brightness effects) is given to each of its zones. A look for a light the scene does not have is still left out.
- A light that is off when a scene starts is switched on and kept. The engine counted a light that had not yet answered as switched off by someone else, which happened to the lights at the end of a long queue behind a hub's command rate (13 Hue lights take 1.6 seconds to send to), to a light that plays an effect, and to slow lights. A light that was off is now given 10 seconds from the moment its command is actually sent.
- A light playing its own effect is told again only when the scene's colour, brightness or speed has really changed (or after a minute), not every few seconds: a new colour can start the effect's animation again.

### Changed
- The zones of a strip now cover the palette between them (in proportion to the scene's Range) instead of by where they are in the room, so a strip a few centimetres long shows several clearly different colours (decision D-18).

## [0.8.0] - 2026-11-07

### Changed
- The rest of what was Hue-specific in the dashboard is Hue Plus's now, brought through the plugin API (decision D-17; Hue Plus 0.10.0 and later, install both together): Hue's scenes (their rows, popup with brightness, speed, play and freeze, the scene tiles of the light panel, and *Import as a live scene*), the Hue Spotify sync and the Hue Play HDMI Sync Box (their rows in the Lights section, popups, and the lights they play on), and the Style button of a gradient light. The dashboard keeps what a light made of zones is (any light that reports `zone_colors` and lists its zones in `entity_id`) and a scene import list for any source. Without Hue Plus a scene of the Hue integration is run like any scene and the sync switches are plain switches.
- The plugin API (still version 1, only added to) has hooks for these: `registerSceneKind`, `registerSceneImport`, `registerDeviceKind`, `registerPlayback`, `registerLightStyle`, `addStyles`, the dashboard's controls under `ui`, and a page title that can be a function. The page is drawn again when a plugin's script has loaded, so what it registers shows at once.

## [0.7.1] - 2026-11-07

### Fixed
- Saving a live scene from the dashboard failed ("not a valid option at 'fps'"): the dashboard sends the update rate with every save and the `scene_save` service did not take it (0.6.0 and 0.7.0). `scene_save` takes `fps` now, and a test checks that every key the dashboard sends is one the services take.

## [0.7.0] - 2026-11-07

### Added
- Effects catalogues (decision D-15): a light's effects can be described as data: their groups, labels, pictures or colours, how bright and how fast they start, how the speed maps to the light's own scale, and colour variants. One syntax (`docs/effects-file.md`, JSON) serves a plus integration, which ships its catalogue in `home_control.json` (Hue Plus: everything that was the dashboard's Hue table), and **Settings → Effects → Import an effects file**, where an administrator imports a file for lights of any brand, written by hand or with an AI's help. The file is checked before it is kept and every mistake is listed with where it is; a typo in a field name is an error, not ignored. A file never carries code (its only picture is a palette or an icon); a plus integration's own pictures are checked against a short list of drawing elements on both sides. Effects no catalogue knows are listed as the light reports them.
- The effects page calls the plus integration's own service for an effect with a colour or a speed, instead of Hue Plus's by name.

### Changed
- The Hue Plus menu in Settings, the bridge's entertainment areas in the area editor and Hue's texts are no longer in the dashboard: Hue Plus brings them in one script that Home Control loads for administrators, through a documented plugin API (`window.HomeControl`, version 1, `docs/plugin-api.md`) that any plus integration can use. The area editor calls a plugin's hooks for areas it owns; Settings and its search list the categories plugins register. With an older Hue Plus the Hue Plus category is not there (update Home Control and Hue Plus together).
- The dashboard no longer has Hue's effects, their groups, labels or pictures in its own code: they come from Hue Plus's catalogue (Home Control 0.7.0 and later with Hue Plus 0.9.0 and later; with an older Hue Plus the effects are listed as the lights report them).

### Fixed
- A light the colour check let go of is put back: it is watched for two minutes while its scene still has other lights, and rejoins as soon as it shows one of the scene's colours again. A light a person changed, or another scene took, is gone for good, and a scene whose every light was taken still ends at once.
- A gradient light's zones in a saved area get the unique id of their light at start even when Hue Plus has not loaded yet (Home Control can start first), so they keep working as the one light if Hue Plus is removed.
- A live scene no longer drops a light that is merely behind. The engine ended a light's part in a scene when it showed a colour far from what was sent last, once that was due. Hue reports a fade only when it ends, so on a fast palette a light still showed the colour of the command before, or, right after the scene started, the colour it had before; Hue Play bars and the desk light dropped out of Arctic aurora within seconds, in some runs. A light now has to be far from the colours of the last three commands and from its colour before the scene. Switching a light off, dimming it, or setting a colour that is nothing like the scene's still ends its part.

## [0.6.0]

### Added
- Lights that cannot fade by themselves (no transition support) are played with single commands at an update rate you choose, from 1 to 60 per second (it was 1 to 4, and not offered on the dashboard): the live scene editor has *Update rate (experimental)*, saved with the scene (default 2). Each update is one command, so a high rate loads the light's hub and is held to the rate it takes; the engine does this only for lights that cannot fade, and gives a light that can its own smooth fade as before. Marked experimental: it has not been tried on real lights.

### Changed
- Scenes and areas that were saved without the unique ids of their lights (everything taken over from Hue Plus) get them when Home Control starts, so they can be found again when an entity id is gone.

## [0.5.0]

### Changed
- Live scenes and areas are played by Home Control itself (frontend v233), for any light (decisions D-12 to D-14): the engine, the saved scenes and areas, the services (`home_control.scene_start`, `scene_save`, `area_save` and so on), the running-scenes sensor and the library read moved from Hue Plus into this integration. The dashboard talks only to these. Nothing on the dashboard looks or works differently with Hue Plus installed: Hue lights still play through the bridge, with their own effects.
- The first start takes over the scenes and areas Hue Plus saved (read only: Hue Plus's file is not changed) and keeps its own copy.
- A saved area light keeps the unique id of its light, and a gradient light's zone also that of its light, so scenes and areas keep working on the lights Home Assistant has left when a plus integration is removed.
- A plus integration declares itself in `home_control.json` and plays its lights' own effects through a service (decision D-13). Hue Plus is the first.
- Any light can be placed in an area, and the *Add a light* list offers every light; before, only Hue Plus's lights could be next to the Hue integration. Importing a Hue scene still needs Hue Plus.

### Removed
- The Scene engine integration as a partner: Home Control no longer looks for it.

## [0.4.6]

### Added
- The area editor can place any light of Home Assistant, not only the lights on the room's own page: *Add a light* under the tray lists every light that is not in the tray yet, from any room or none, with its area and a search, and each tap puts it in the area (a group adds its lights). Lights of other rooms that are in one of the room's sections were already in the tray (frontend v232).

## [0.4.5]

### Changed
- The Hue Plus menu in Settings reads the bridge once, when it opens, instead of on every page: one loading screen, then every page opens at once.
- The settings of a device in the Hue Plus menu (a light's function, power-on behaviour, mounting direction and segment order; what each press of a switch or dimmer does, including its time-based light and scene cycle; whether a MotionAware area is on; what an entertainment area does when a sync stops and who streams for it) are no longer sent to the bridge as soon as they are chosen. They are a draft of that device, and the checkmark in its header sends only that device. Pages that act at once (updates, routines, Matter, apps, showing a colour on an area) are unchanged.
- Everything that saves now looks and behaves the same: a checkmark next to the close button, no big Save button, and closing with changes that are not saved (the close button, back, tapping outside) asks *Unsaved changes: Save / Discard changes / Cancel*. This is the classic scene editor, the live scene maker, the area editor and the bridge's light placement, the light editor and the devices of the Hue Plus menu. The area editor and the light editor used to close without asking; the "Save scene", "Save area" and "Save to the bridge" buttons are gone (frontend v231).
- An air conditioner that is off is no longer greyed out in its popup (the temperature slider and dial keep their colour). It still cannot be changed while it is off: no pointer input, and the dial leaves the keyboard tab order and ignores the arrow keys (frontend v229).

## [0.4.4]

### Added
- Switches in the Hue Plus menu: a switch lists its buttons, a button has a press and a long press, and each press is chosen like in the Hue app: time-based light, scene cycle (scenes in order, seconds before it restarts, smart on/off), single scene, brighten, dim, lights off, entire home off or do nothing. Also Time-based light (the times and their scenes, the Hue app's own schedule in one tap) and Entire home off. Needs Hue Plus 0.6.0; experimental, not tried on a real dimmer (frontend v228).

## [0.4.3]

### Fixed
- Importing a Hue bridge's entertainment area into the area editor put every light in the wrong place (mirrored): the bridge and the editor count the room's depth the opposite way round. A light now stands where the Hue app shows it, in both directions.

### Changed
- The Hue Plus menu in Settings is redone to look and be organised like the settings of the Hue app: groups of flat rows (Devices, Bridges, MotionAware areas, Entertainment areas, Routines and automations, Smart home, Software update, Applications), lights as tiles, the set-up of a light, switches, checklists for a choice, and primary and delete buttons. Nothing else on the dashboard changes (frontend v226). A bridge's entertainment area can be edited in the placement editor directly: light placement writes to the bridge, with each light's brightness balance, and the performance (auto or one light) can be chosen. Needs Hue Plus 0.5.1.

## [0.4.2]

### Fixed
- The options of a dropdown (a select entity's options, a climate's modes, a light's kinds) were put into the page as HTML; a device that named an option with markup could run script in the dashboard. They are now shown as text. The other places that build HTML from strings were checked: they only use fixed text, numbers, icons and names set as text.
- The heading "Everything else" in the entity picker no longer shows a trailing colon (a text key was defined twice and the later one, meant for the access summary, won).

### Changed
- Removed two unused helpers and two duplicated text keys (frontend v224).

## [0.4.1]

- The camera intercom card has a Listen button that plays the door's audio during a call (frontend v223).
- Installation notes now describe the Marketplace that replaces HACS in Home Assistant 2026.11.

## [0.4.0]

Includes frontend v216 to v222 below (the connection notice, binary low batteries, remotes, appliances, image remotes, vacuum extras, intercom and push to talk, alerts for any entity, scenes with other brands, the whole-room master option). The 0.3.0 version number was never released; its changes are included here.

- Scenes with other brands (frontend v222): when Scene engine is installed, a live scene whose area has a light that is not Hue's is played by Scene engine (which hands the Hue lights to Hue Plus when that is installed too, so a mixed scene moves as one); a scene whose lights are all Hue's stays with Hue Plus. Starting, stopping, speed, range, brightness, play and freeze, the libraries and the area editor follow the owner; stopping the Hue half of a mixed scene stops the whole scene. Hue Plus's looks, brightness effects and native effects are not part of Scene engine's scenes.
- Appliances, brand independent (frontend v218): *Add device, Appliance* (oven, washer, dryer, dishwasher or other) makes a device whose popup is built from slots the administrator binds with the entity selector: state, program, temperature, duration, start, stop, progress, time left, door, remote-start permission, and free extra rows. A slot that is not bound is not shown; each control follows its entity's own kind (a select is a selector, a number a slider, a button a button). Start is disabled, with the reason, while a bound remote-start permission is off or the Start entity is unavailable; nothing says "started" because a command was sent. A time left reads from a timestamp or a duration.
- Date and time helpers (v218): an `input_datetime` is a row that opens the browser's own time or date input and sets the helper, instead of a sensor reading.
- The lights master can change the whole room (v218): a section option, off by default, makes the master's brightness reach every light of the section even those that are off; the default stays "the lights that are on".
- Image remotes (v219): a remote can be a picture of a real remote with touch areas over it. Upload the picture (PNG, JPEG or WebP, up to 5 MB, checked by its first bytes, kept under a name the server makes, served from `/home_control_remotes`) or point at a file under `/local/`. Tap the picture to add a touch area, drag to move, drag the corner to resize, choose a rectangle or an ellipse and the entity. In use the areas are invisible, glow briefly and run their entity; nothing says "sent" and an error shows only when a command fails.
- Vacuum extras, intercom, push to talk and scenes entity (v220): a vacuum can have a map picture from any camera or image entity (nothing is drawn over it), room buttons, modes and upkeep values; a camera can have answer, reject, unlock (the one chosen entity only, never a fallback) and a call indicator, with answer and reject shown only while it rings; a camera can have push to talk, a microphone button held while talking, which opens the microphone and a second WebRTC session and says plainly when the camera does not take audio or the microphone is blocked; a light can show a scenes select from another entity.
- Devices with no room in Home Assistant (v220) are listed first on the new-devices page under their own heading, and say that only the dashboard is changed when a room is chosen.
- Alerts for any entity (v221): a notification rule that watches any entity for any state (a washer finishing, a call coming in), with its own recipients, kept as a Home Assistant automation like the others.
## [0.3.0]

Includes the changes of frontend v213 to v217 below (zones left out of a new dashboard, a renamable lights master, everything off in a room, connection notice, binary low batteries, custom remotes).

- Custom remotes, part one (frontend v217): *Add device, Remote* makes a remote that shows as a normal row and opens a popup with a grid of buttons (3 columns by default; 2 to 6 per remote, and a button can take 2 columns). An administrator switches the popup to *Edit buttons* and uses a "+" tile: the entity selector (a script, button, input button, scene or switch), then the icon selector, a label, the width, the order and removal. A press runs the right service (script on, button press, scene on, switch toggle) and says nothing unless it fails or the entity is unavailable. Image remotes follow.
- Connection notice (frontend v216): a "connection lost" notice that stayed after Home Assistant reported the connection back is cleared once Home Assistant has said connected for 3 seconds, and the dashboard follows a new connection object.
- Low batteries that only say low (frontend v216): a battery binary sensor can be tracked; it shows Low or OK, counts in the batteries tile and is watched by the low-battery notification.
- Everything off in a room (frontend v215). A power button sits first in the header's group of buttons on every room's page that has something to switch off. It turns off every device on that room's pages (lights, media players, climate, fans, switches), stops live scenes on those lights and respects view-only and confirm settings. In the page editor, tapping it opens a list of those devices with a switch each; an administrator can switch one off to leave it as it is (an air purifier, say), and the choice is kept with the layout. The dashboard also keeps one script per room in Home Assistant, `script.home_control_<room id>_off`, built from the same list (it reads each script first and writes only what differs, and removes only a script that carries its mark), so an automation, a button or a voice assistant can run it.
## [0.2.1]

- A new dashboard no longer puts the zones of a gradient light on a page (frontend v213): the zone lights of a light made of colour zones (a Play gradient tube) are left out of the first layout and of the list of new devices; the main light is added and controls its zones, and a zone can still be added by hand.
- The lights master can be renamed (frontend v213): the section's settings have a name field under *Lights master*; the name is used for its row, its popup header and its light panel. Empty means "All lights".

## [0.2.0]

First public version. Changes since the private 0.1.0:

- Works next to Hue Plus when Hue Plus leaves the Hue integration alone (frontend v212). The panel leaves out an entity of the Hue integration only when a Hue Plus entity with the same unique id stands in for it (before, it left out every Hue entity as soon as Hue Plus had any), so lights, scenes and sensors Hue Plus does not cover stay. When Hue Plus says scenes are Hue-only, only Hue lights can be placed in an area. The setup screen says that nothing else on Home Assistant changes and how to make the dashboard the default (Profile, Default dashboard: a setting of each browser, which an integration cannot change).
- The loader no longer reads `version.json` itself when the panel gives no list of files (frontend v211). That was kept for browsers holding the old panel; Home Assistant has been restarted since, and the panel is registered with the new version, so every browser gets the new one. An old panel would now show the load-failure message instead.
- The sun of the brightness slider no longer flashes or shifts when the slider closes (frontend v210). The button was hidden while the slider was open and shown again 0.3 s after it closed, in step with the slider hiding, so on some frames both or neither were visible; and the slider's sun sat 1 px higher than the button's. The button now stays in place under the slider, which is hidden over it at the end of closing, and the two suns are drawn at the same spot.
- One drawing from saved data, and a fading brightness fill (frontend v209). The dashboard used to draw at once from a layout made up on the spot (one room per Home Assistant area) and a default start page, then redraw when the saved layout and the account's settings arrived. That showed the areas that are not rooms in the bar, a box saying some lights are unavailable (lights not yet placed on a page counted as missing), and sometimes the Home page before the chosen start page. It now waits for the saved layout and the account's settings and draws once; if nothing is saved yet it still starts from the made-up layout, and a saved layout that cannot be read is asked for again every 2 s. The header chips and the connection check run with each update instead of on 2 s timers. Closing the brightness slider fades the fill out with it instead of cutting it.
- Faster start (frontend v208): the panel used to ask for the stylesheet, the adapter, the camera file, the app's loader and then its 49 files one step after another, each step waiting on the one before and on the registries. It now reads `version.json`, which lists the files, and asks for everything at once; the files run in the same order as before, from what has already arrived while the registries load. Nothing about versions changes: `version.json` is still read fresh on every start and every file still carries `?v=`. The list of files moved from `dashboard-app.js` to `version.json`; an older panel (kept by browsers until Home Assistant is restarted) still works, as `dashboard-app.js` then reads the list itself. A `version.json` that cannot be read now stops the start with a message; before, the files were requested as version 0.
- Sync popups use the light popup's brightness button (frontend v207). On the Spotify sync, Style, Intensity, Colour and Brightness are all 76 px wide, as the slider's button is; the Hue Play HDMI sync box popup gets the same button and rising slider in place of its brightness bar (it shows the box's own 0 to 200 scale). The sun in the slider starts as light as the button and turns dark over the fill with a fade, instead of changing colour at once.
- The brightness slider of the light popup opens upward from its button (frontend v205): it is the button grown taller, with the same width, corners and bottom edge, instead of a pill that was scaled into place and stretched its corners. Closing shrinks it back the same way.
- Scenes are told apart by their icon (frontend v203): classic scenes keep the scene icon, live scenes get the sparkle (also the old palette default; an icon someone chose stays), and Hue scenes get the palette icon.
- Deleting moved into settings (frontend v201): sections and devices no longer have a trash button in edit mode; they are deleted from their settings popups (Delete this section, Remove from the room). Now playing, a media device's setting, now decides what the remote popup shows: nothing (Off), the title row (On, as before) or the artwork card; it no longer touches the subtitle under the device's name on the page.
- The white wheel has the same colours in every light popup (frontend v198). Its top was the colour of the lowest temperature among the popup's lights, so a master with a deep orange bulb showed a red wheel; a light's range now only decides where on the wheel it sits.
- Saved colours belong to the room (frontend v197). A colour or white temperature saved from one light is on the other lights of the room and on its lights master; each holds one colour or one temperature, and colours kept together are a scene (saved palettes and zone presets are gone). In the Saved section the + beside the pencil saves what the selected light, or the first light of a group, shows now; All saved, shown while removing, copies a colour from another room. What was saved per light moves to its room the first time a light popup is opened by an administrator. The old light presets page in a room's settings is gone, and so is the hold-a-preset-to-make-a-scene popup.
- Editor and lights rework (frontend v196). Sections can no longer be dragged on the page (it was unreliable); they are ordered in the Reorder sections popup, and devices still drag inside their sections. A TV's artwork card is now a Now playing setting: Off, On or Artwork card. The section settings popup no longer lists the section's widgets. A scenes section lists its scenes together (made here, live, then Hue's), and the Hue scenes can be reordered. The power button of a lights section is always there: it turns the lights off, or, when all are off, back on as they were. The light popup lost the colour and white swatches and the Temperature section; colours and white temperatures are saved in one section, Saved (the old Presets). The new scene popup can save the lights as they are now (brightness, colour or temperature, running effect) as a classic scene and opens the editor on it; a classic scene's light can keep an effect.
- Scene makers rewritten. A + button on every scenes section (administrators) asks classic or live. A live scene asks for its areas (one or more; their lights are the lights it can use), then opens the light popup with one more light, Colors: separate it into up to 10 colours, give each its colour and brightness (thin line between them, as on the bed light), join a colour to a light to give that light the colour, turn the lights on and off, set each light's brightness and effect on its own tabs; below come the scene's settings (colour source, direction, speed, colour spread, brightness), a preview on the lights, and saving. Scenes keep the areas they play in and the lights they leave off; Hue Plus is given an area of the scene's own. Leaving a maker with changes asks Save or Discard. The old live scene editor and its pages are gone.
- Classic scenes: tapping a light opens the dashboard's light popup (wheel, separate a group, effects) with a tick that keeps it in the scene; the keep brightness and colour choices are gone. Devices slide open instead of jumping. A scene can start a live scene as one of its devices. Leaving with changes asks Save or Discard.
- Cleanup (frontend v187): workarounds replaced by their causes. The bottom bar's selection pill follows the selected item's size (it was placed after a 60 and a 400 millisecond guess); the safe areas of a phone are worked out by CSS, which keeps them current (a script re-measured them after 0.6 and 1.8 seconds); a page refresh asked for during a drag waits for the drag to end (it was retried every half second); a change to the Hue bridge reloads its list when the bridge has answered (it waited 900 milliseconds). A live update that fails is reported once in the browser console instead of being swallowed. This device's saved settings and the keeping of a drag with its element each have one helper instead of about twenty copies.
- With Hue Plus installed the dashboard shows nothing from the Hue integration: its entities are left out of the registry the dashboard reads, so each Hue scene, light and sensor appears once. Hue Plus's scenes are driven as Hue scenes (speed, brightness, running state) with `hue_plus.activate_scene`.
- New scene asks what kind first: fixed settings (lights, AC, TV at set levels) or colours and effects. A live scene can take its colours from a palette or a rainbow, carry up to four brightness effects (pulse, flicker, sparkle, lightning), give single lights their own colours, brightness, effects or the light's own effect (experimental), and switch other devices on or off when it starts. Needs Hue Plus with the live scene parts.
- Live scenes and areas: the dashboard no longer deletes or overwrites what Hue Plus holds. It writes what an administrator saves, deletes what they delete, and creates what Hue Plus lacks. Before, opening the dashboard deleted every scene and area made in Hue Plus that the dashboard did not know.
- Guided device setup: a TV's remote and a camera's stream, pan/tilt, privacy and detection entities are found by themselves or chosen from a searchable list; Advanced settings include them.
- Dashboard packaged as an integration: serves its files and registers its panel.
