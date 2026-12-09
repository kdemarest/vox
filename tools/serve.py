#!/usr/bin/env python3
"""Serves vox at http://127.0.0.1:<port>/ (default 8093) with caching off, so a reload always
gets the files as they are now (a plain static server let the browser keep a stale js/ file).
Started and stopped by tools/serve.sh."""
import base64
import functools
import http.server
import json
import os
import re
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


# Where the page's shots go (POST /shot/<name>): js/play.js, throwShots, sends three of each throw
# (Ken, 3 Dec 2026: "make screenshots when I do it so that you can see it not work"), for Claude to read.
SHOTS = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'vox-shots')
SHOT_NAME = re.compile(r'^[a-z0-9-]{1,60}\.(jpg|json)$')


# The lag log (POST /lag): js/perf.js sends the frames before each big lag, { lags: [...], dropped }; each
# lag is appended to logs/lag.jsonl, one JSON line (Ken, 9 Dec 2026: "so we can look at it later"; read by
# tools/lag.js). logs/ is kept out of git.
LAGS = os.path.join(ROOT, 'logs', 'lag.jsonl')


# What the page is made of (GET /version): the newest change among them is the code's version.
# js/reloadOnReturn.js asks each time the game is returned to, and reloads if it changed (Ken, 8 Dec
# 2026: "when I return to the game I wanted to Auto reload if the source code is changed").
SOURCES = ['index.html', 'js', 'style', 'media']


def version():
    newest, which = 0, None
    for src in SOURCES:
        top = os.path.join(ROOT, src)
        if not os.path.exists(top):
            raise FileNotFoundError('tools/serve.py: SOURCES names ' + src + ', which is not in ' + os.path.abspath(ROOT))
        walk = [(top, [], [''])] if os.path.isfile(top) else os.walk(top)
        for d, _, files in walk:
            for f in files:
                path = os.path.join(d, f) if f else d
                m = os.stat(path).st_mtime_ns
                if m > newest:
                    newest, which = m, path
    return {'version': str(newest), 'file': os.path.relpath(which, ROOT), 'age': time.time() - newest / 1e9}


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if self.path.split('?')[0] != '/version':
            super().do_GET()
            return
        body = json.dumps(version()).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path == '/lag':
            self.lag()
            return
        name = self.path[len('/shot/'):] if self.path.startswith('/shot/') else ''
        if not SHOT_NAME.match(name):
            self.send_error(404, 'POST only to /lag or /shot/<name>.jpg or .json, not ' + self.path)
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


    def lag(self):
        n = int(self.headers.get('Content-Length', 0))
        if n > 2_000_000:
            self.send_error(413, 'a lag log over 2 MB')
            return
        try:
            sent = json.loads(self.rfile.read(n))
        except ValueError as e:
            self.send_error(400, 'the lag log is not JSON: ' + str(e))
            return
        if not isinstance(sent, dict) or not isinstance(sent.get('lags'), list):
            self.send_error(400, 'the lag log is { lags: [...], dropped }')
            return
        os.makedirs(os.path.dirname(LAGS), exist_ok=True)
        with open(LAGS, 'a') as f:
            for lag in sent['lags']:
                f.write(json.dumps(lag, separators=(',', ':')) + '\n')
            if sent.get('dropped'):
                f.write(json.dumps({'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'dropped': sent['dropped']}) + '\n')
        self.send_response(204)
        self.end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8093
handler = functools.partial(NoCache, directory=ROOT)
http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
