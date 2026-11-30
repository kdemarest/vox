#!/usr/bin/env python3
"""Serves vox at http://127.0.0.1:<port>/ (default 8093) with caching off, so a reload always
gets the files as they are now (a plain static server let the browser keep a stale js/ file).
Started and stopped by tools/serve.sh."""
import functools
import http.server
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8093
handler = functools.partial(NoCache, directory=ROOT)
http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
