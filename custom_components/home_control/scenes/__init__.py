# SPDX-License-Identifier: GPL-3.0-or-later
"""The dashboard's scenes run by Home Assistant (decision D-81): what a scene does (``steps``, ``effects``), and what the dashboard holds (``dashboard``).

The dashboard plays its scenes in the browser; these modules do the same without one, for the ``scene`` entities. The rules are the dashboard's
(app/conditions.js, app/autoscenes.js, app/scenefx.js); ``tests/scene_cases.json`` holds cases both are checked against, so the two stay alike.
"""
