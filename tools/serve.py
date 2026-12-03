#!/usr/bin/env python3
"""Serves vox at http://127.0.0.1:<port>/ (default 8093) with caching off, so a reload always
gets the files as they are now (a plain static server let the browser keep a stale js/ file).
Started and stopped by tools/serve.sh."""
import base64
import functools
import http.server
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


# Where the page's shots go (POST /shot/<name>): js/play.js, throwShots, sends three of each throw
# (Ken, 3 Dec 2026: "make screenshots when I do it so that you can see it not work"), for Claude to read.
SHOTS = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'vox-shots')
SHOT_NAME = re.compile(r'^[a-z0-9-]{1,60}\.(jpg|json)$')


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        name = self.path[len('/shot/'):] if self.path.startswith('/shot/') else ''
        if not SHOT_NAME.match(name):
            self.send_error(404, 'POST only to /shot/<name>.jpg or .json, not ' + self.path)
            return
        n = int(self.headers.get('Content-Length', 0))
        if n > 8_000_000:
            self.send_error(413, 'a shot over 8 MB')
            return
        body = self.rfile.read(n)
        if name.endswith('.jpg'):
            if not body.startswith(b'data:image/jpeg;base64,'):
                self.send_error(400, 'a .jpg shot is sent as a data:image/jpeg;base64 URL')
                return
            body = base64.b64decode(body[len(b'data:image/jpeg;base64,'):])
        os.makedirs(SHOTS, exist_ok=True)
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(body)
        self.send_response(204)
        self.end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8093
handler = functools.partial(NoCache, directory=ROOT)
http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
