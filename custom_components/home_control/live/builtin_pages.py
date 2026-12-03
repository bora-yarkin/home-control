# SPDX-License-Identifier: GPL-3.0-or-later
"""The one place Home Control names a plus integration that it carries itself (decision D-51).

Hue Plus has no frontend and no declaration file: Home Control carries both. The pages that manage its bridge (Settings, scenes, areas, the Spotify sync) are built
into Home Control (``frontend/hueplus.js``) and loaded for administrators only while the integration is loaded, and what Home Control knows of Hue's lights (the
commands per second the bridge takes, the effects that can be played with a colour, the effects catalogue, how to separate the zones of a gradient light, which
integration it replaces) is the declaration ``hue_plus.json`` next to this file, in the syntax of ``providers.py``. This is the sole exception to "no code names a
brand" (``tests/live/test_boundary.py``): a table keyed by the integration's domain.
"""

from pathlib import Path

from ..const import URL_BASE

BUILT_IN_MENUS = {"hue_plus": f"{URL_BASE}/hueplus.js"}
BUILT_IN_DECLARATIONS = {"hue_plus": Path(__file__).parent / "hue_plus.json"}
