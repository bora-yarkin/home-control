# SPDX-License-Identifier: GPL-3.0-or-later
"""Serves the repository for the harness. The panel loads about fifty files at once, which the plain `python3 -m http.server` (a queue of five
waiting connections) drops now and then; this one waits for many more. Run it from anywhere: python3 tests/frontend/harness/serve.py"""

import functools
import http.server
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]


# The paths a real box serves: Home Control's own static folder (which has the Hue pages it carries), and a folder kept out of the repository.
PLUGINS = {
    "/home_control_static/": ROOT / "custom_components" / "home_control" / "frontend",
    # A remote's picture kept out of the repository, for trying the picture layout: tests/frontend/harness/local/ is not tracked.
    "/local/": ROOT / "tests" / "frontend" / "harness" / "local",
}


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        for prefix, folder in PLUGINS.items():
            if path.startswith(prefix):
                return str(folder / path[len(prefix) :].split("?")[0])
        return super().translate_path(path)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(ROOT))
    print("http://localhost:8765/tests/frontend/harness/index.html")
    Server(("127.0.0.1", 8765), handler).serve_forever()
