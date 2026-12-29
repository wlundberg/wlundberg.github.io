"""Serve the checked-out site to Playwright on loopback only."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[2]
handler = partial(SimpleHTTPRequestHandler, directory=root)
# Both browsers load scripts, fonts and images in parallel. The default queue
# of five on some Python versions can reset those connections on macOS.
ThreadingHTTPServer.request_queue_size = 128
with ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), handler) as server:
    server.serve_forever()
