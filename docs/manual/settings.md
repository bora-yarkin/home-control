# Settings

Tap the gear in the header. There's a search box.

| Group | Entry | What it's for |
|---|---|---|
| Look | Appearance | Theme, accent colour, larger display, start page, header size, two columns on a phone, weather sky, time format. Only for you |
| | Wall mode | For a wall tablet: a clock or photos when idle, dimmed at night |
| | Colours and shape | Icon colours, corners, size and spacing. For everyone |
| Pages and editing | Editor | Edit the current page (administrators also have a pencil in the header) |
| | Guided setup | [Build pages step by step](getting-started.md#the-first-run-guided-setup) |
| | Defaults by type | What a tap does for each type of device |
| | Devices | New devices, unused devices, Advanced settings buttons |
| Lights and scenes | Light groups | Home Assistant light groups |
| | Areas | Light positions for live scenes |
| | Effects | Effect catalogues and imports |
| | Siri and HomeKit | Publish live scenes as `scene` entities and choose what HomeKit gets |
| Alerts and notifications | My alerts | Your own lines in Attention |
| | Notifications | Low battery, offline, vacuum trouble and your own alerts, made as automations (`dashboard_n_…`) |
| People and access | Users and access | Full access, view only, ask first or hidden, per room or device |
| Data | Activity | What your devices have been doing |
| | Backup and about | [Backup](backup.md), change log, versions, diagnostics |

Help → User manual opens this manual.

## Language

Settings → Appearance → Language follows Home Assistant or a language you pick for your account. English and Turkish are included. Names you've saved aren't translated.

To add a language, create `frontend/app/lang/<code>.js` that sets `LANGS["<code>"] = {...}` using the keys in `app/strings.js`, and add its name under `languages` in `frontend/version.json`. Missing keys show in English, and a test makes sure listed languages are complete.

## Colours and shape

Settings → Colours and shape changes icon colours by type (or turns them off), and has sliders for corner roundness, row size and spacing, for everyone. Accent colour is personal and lives under Appearance.

## My alerts

Add your own lines to Attention, shown while a condition is true. Nothing is added until you tap the checkmark, and the text can hold current values (*Insert a value*). Widgets can send their own problems to Attention too (see [widgets](widgets.md#readings-values-formats-and-limits)); the Attention widget's settings switch all of those off at once. The level at which a worn part counts as low is under Notifications.

## Users

Only administrators can change the dashboard. Access rules only apply inside this dashboard. They aren't Home Assistant permissions, so a user can still reach things elsewhere in Home Assistant.
