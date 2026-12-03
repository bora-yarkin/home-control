# SPDX-License-Identifier: GPL-3.0-or-later
"""The one place Home Control names a plus integration's pages that it carries itself (decision D-51).

Hue Plus has no frontend of its own: the pages that manage its bridge (Settings, scenes, areas, the Spotify sync) are built into Home Control
(``frontend/hueplus.js``) and are loaded for administrators only while that integration is loaded. This is the sole exception to "no code names a brand"
(``tests/live/test_boundary.py``), and it is a table: the key is the integration's domain, the value the script under Home Control's own static path.
"""

from ..const import URL_BASE

BUILT_IN_MENUS = {"hue_plus": f"{URL_BASE}/hueplus.js"}
