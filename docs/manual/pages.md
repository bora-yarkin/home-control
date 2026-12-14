# Pages and sections

## Pages and rooms

![A room page](../images/room.png)

There's a Home page and one page per room. In the editor, Page settings covers the name, icon, picture, which Home Assistant area the page stands for, how many columns it has, and hiding or deleting it. You can also add and reorder rooms from the editor.

## Sections

A page is made of sections. A section has a name and an icon and holds devices, widgets, lights masters and scenes in whatever order you like.

Add section creates one (room pages suggest a few), and Reorder sections moves them between columns. In a section's settings you can change its width on wide screens, show items as a list or a grid, hide it, or only show it under certain conditions.

## Columns

A page can have one to four columns. Screens narrower than 760 px show one, unless *Two columns on a phone* is on in Appearance (only for you).

## Copying

In the editor, a device's or widget's settings have *Copy to a section*: any section, on any page, this one included. A section's settings have *Duplicate this section* (on the same page) and *Copy to another page* (added at the end of that page). A copy is independent: its widgets get ids of their own, and a Popup widget takes a copy of its popup along.

## Showing a section only sometimes

You can give a section conditions: a device's state (is, or is not), a sensor above or below a number, days of the week, a time window, daylight or dark, sunrise time, whether anyone is home, or which user is looking. All of them have to be true. While you're editing, the section always shows. Devices and widgets have the same list under Customize.

*Add a condition* opens a new condition: choose what has to be true and tap the checkmark. Nothing is added until you do. A condition can read any entity, either its state or one of its attributes, and for a state it offers what the entity has been in the last day.

## The header

*Header size* in Appearance is *Automatic* (compact on a phone and on a short landscape screen such as a wall tablet), *Full* or *Compact*. The compact header is one line with the title and the buttons, and the chips in a row that scrolls sideways.

Tap the header in the editor to choose the greeting, the line above the title and the clock. You can add up to four header items (weather, who's home, number of lights on, Attention, or any entity) and a weather sky behind it all, which each person can turn off.

Tapping the weather item opens the weather: the temperature and the sky now, today's high and low, the next 24 hours (swipe sideways), the next 5 days (today and five more) with the rain or snow expected and each day's low and high, and the details your weather service gives (humidity, dew point, pressure, wind and where it comes from, cloud cover, UV index, visibility). The weather sky moves behind it, and snow settles on its cards, its round buttons and its temperature, starting afresh each time you open it.

The weather sky follows what your weather service reports, not only its one-word condition: how much of the sky is cloud (so the sun can shine while it rains, or hide behind thick cloud), how strong the wind is and where it comes from (rain and snow slant with it, clouds race, and on a dry windy day dust and dry leaves blow past), how hard it rains or snows this hour, and fog. Rain runs down the header's buttons and drips off them; snow that lands on them, and on the clock's digits, stays and piles up, and melts when it is warmer than freezing. While the sky shows, the clock and the title are made of glass.

Each page can also have up to six status tiles in its header, such as a temperature or air quality reading. One of them can be an Attention tile that only appears when something needs it. These are separate from the Status section, which is an ordinary section that shows sensors as tiles.

## Attention

The Attention widget lists low batteries, vacuum problems, and cameras, locks, air conditioners or lights that are unavailable. When there's nothing to report it hides, and so does a section left empty by that. You choose what counts in the widget's settings.
