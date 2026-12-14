#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
printf 'Arduino Studio: http://localhost:4173\nPress Ctrl+C to stop.\n'
# Serve with Cache-Control: no-cache so the browser revalidates every module after an update.
exec python -c '
import functools, http.server
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1", 4173), functools.partial(Handler, directory="dist")).serve_forever()
'
