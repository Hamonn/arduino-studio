#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PORT="${PORT:-4173}"
if ! [[ "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1024 || PORT > 65535 )); then
  echo "PORT must be a number between 1024 and 65535 (got: $PORT)." >&2
  exit 2
fi
# Serve with Cache-Control: no-cache so the browser revalidates every module after an update.
exec python - "$PORT" <<'PY'
import errno, functools, http.server, sys

port = int(sys.argv[1])

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

try:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Handler, directory="dist"))
except OSError as error:
    if error.errno != errno.EADDRINUSE:
        raise
    print(f"Port {port} is already in use, probably by another Arduino Studio server.", file=sys.stderr)
    print(f"Open http://localhost:{port} if it is already running, stop that server,", file=sys.stderr)
    print(f"or start on another port: PORT={port + 1} bash run.sh", file=sys.stderr)
    sys.exit(1)

print(f"Arduino Studio: http://localhost:{port}\nPress Ctrl+C to stop.", flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nStopped.")
PY
