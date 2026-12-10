# SPDX-License-Identifier: GPL-3.0-or-later
"""Builds custom_components/home_control/frontend/hueplus.js, the Hue Plus pages Home Control loads for administrators when the Hue Plus integration
is loaded, from the sources in frontend/hueplus/src (not shipped), in the order they need.

Run from the repository root:  python3 scripts/build_hueplus.py
`tests/test_hueplus_built.py` fails when the built file is not what this writes.
"""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "frontend" / "hueplus" / "src"
BUILT = ROOT / "custom_components" / "home_control" / "frontend" / "hueplus.js"
ORDER = (
    "logo.js",
    "prologue.js",
    "strings.js",
    "strings_tr.js",
    "huecss.js",
    "hueappcss.js",
    "adapter.js",
    "hmdraft.js",
    "hueplus.js",
    "huemenu.js",
    "hueapp.js",
    "huesortable.js",
    "huesettings.js",
    "huesyncact.js",
    "hueswitch.js",
    "huedevice.js",
    "huecontact.js",
    "huecycle.js",
    "huelightpage.js",
    "hueauto.js",
    "hueroot.js",
    "huepicker.js",
    "huewizard.js",
    "hueedit.js",
    "humotion.js",
    "huerooms.js",
    "huesync.js",
    "huescenes.js",
    "huenewscene.js",
    "huestyle.js",
    "epilogue.js",
)


def build() -> str:
    return "".join((SOURCES / name).read_text(encoding="utf-8").rstrip("\n") + "\n\n" for name in ORDER).rstrip("\n") + "\n"


if __name__ == "__main__":
    BUILT.write_text(build(), encoding="utf-8")
    print("hueplus.js:", len(build().splitlines()), "lines")
