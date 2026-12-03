# SPDX-License-Identifier: GPL-3.0-or-later
"""The Hue Plus pages Home Control serves are what scripts/build_hueplus.py builds from frontend/hueplus/src, and every source is in the build."""

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _builder():
    spec = importlib.util.spec_from_file_location("build_hueplus", ROOT / "scripts" / "build_hueplus.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_hueplus_js_is_built_from_the_sources():
    built = (ROOT / "custom_components" / "home_control" / "frontend" / "hueplus.js").read_text(encoding="utf-8")
    assert built == _builder().build(), "hueplus.js is out of date: run scripts/build_hueplus.py"


def test_every_source_file_is_part_of_the_build():
    sources = {p.name for p in (ROOT / "frontend" / "hueplus" / "src").glob("*.js")}
    assert sources == set(_builder().ORDER)
