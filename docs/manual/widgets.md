# Widgets

Add item → Widgets. Tap a widget in the editor to set it up. Some come in several sizes, and a section is four columns wide.

| Widget | Shows |
|---|---|
| Attention | Anything that needs a look |
| At a glance | How many things are on, open or running |
| Rooms | Links to every page |
| On now | What's running and where |
| Climate overview | Temperature and humidity by room |
| Pinned | Up to twelve favourites |
| Linked section | A section from another page, edited in one place |
| Security, Cameras, Energy and usage | Overviews built from your entities. Energy can show cost |
| Note | Your own text |
| Chart | History of up to eight series, 6 hours to 30 days, with lines at your limits |
| Value tile | Any state or attribute of any entity, with a format and limits |
| List | Rows from a list or object an entity publishes (containers, jobs, problems) |
| Clock and weather, Now playing, Camera snapshot, Vacuum | Big tiles for one thing each |
| Power ring, Sensor sparkline | One value against a maximum, or with its recent curve |
| Agenda, To-do | Next calendar events, and a list you can tick off and add to |
| Folder | Up to twelve devices and scenes behind one tile, or every one whose id starts the same way |
| Stack | Up to five widgets you swipe between |
| Popup | A button that opens your own popup, or one tile per entity that each open it |
| Action button | A button that runs any Home Assistant action |
| Template text | Text from a Home Assistant template |
| Lights master | See [lights and scenes](lights-and-scenes.md) |

## Popup

Name the widget, then use Add to the popup in its settings. It offers the same things as a page, including other popups. Tap an item in the list to change or remove it, and drag to reorder. The row shows how many items it holds and how many are on. Removing the widget removes its contents.

## Action button

Choose the action, what it acts on and any details (there's a JSON box for the rest), and whether it should ask first. You'll find the same choice anywhere a button's action is picked, including remotes and tap, hold and double tap.

Actions that run programs, restart or stop the system, or delete data can only be run by administrators, and always ask. Unlocking, disarming, installing updates, removing and reloading always ask too. Your access rules apply to any entity the action names. Users who aren't administrators can't run actions aimed at a floor, a label or everything.

## Template text

Shows whatever a Home Assistant template returns, for example `{{ states('sensor.name') }} W`, and updates on its own.

## Readings: values, formats and limits

The Value tile, Power ring, Sensor sparkline, a sensor shown as a tile and each series of a Chart are readings. In their settings:

- **Entity** and **What is read**: the state, or any attribute, also one inside a list or an object (for example `disks.0.used_percent`).
- **Format**: as it is, a size in bytes, a speed in bytes per second, a duration in seconds, a time shown as "5 min ago", or a percentage. With *As it is* you can set the unit and the decimals.
- **Limits and alerts** (folded until you open it): a warning limit (amber) and a problem limit (red), above or below; states that count as a problem; *Stale after*, which marks data that has not been updated for that long, using Home Assistant's update time or a time attribute you choose; and *Show problems in Attention*.

Only problems, warnings, stale data and missing data are coloured.

## List

Choose the entity and the list (or object) to show. Each item is a row: choose which of its fields is the row's name, its value and the line under the name, how the value is written, how many rows show and whether the list hides itself when empty. Under *Problem rows* a rule marks rows red (a field is, is not, is above or is below a value), and those rows can go to Attention.

## Repeating a popup

In a Popup's settings, *Repeat for many entities* asks you to pick one of the entities. The popup then becomes one tile for every entity whose id starts the same way (you can edit the start, keep only entities that have a certain attribute, and switch off single entities). Each tile shows the entity's name and state, and up to two values of it you choose; states you list are problems or warnings.

The tiles are in order of name until you move them: while editing the page, drag a tile by its handle (or focus the handle and use the arrow keys). Entities that appear later come after the tiles you placed, by name.

Build the popup's contents once. A widget inside it can read **This tile's entity**, or **A related entity**: one whose id is the tile's plus an ending, such as a machine's `_cpu` sensor. Every tile opens the popup filled in with its own entity.

A Folder can be filled the same way: every switch, light, scene or script whose id starts with a text.

## Values in a note or a state text

*Insert a value* puts the current state or an attribute of any entity into a note, a state text or an alert's text, and keeps it up to date. You don't have to type the entity id.
