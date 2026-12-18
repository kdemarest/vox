#!/usr/bin/env python3
"""Serves vox at http://127.0.0.1:<port>/ (default 8093). Started and stopped by tools/serve.sh.

Two ways in (Ken, 9 Dec 2026: the game plays only what's published, tools/publish.sh):
- /index.html (and /): Ken's game, the published snapshot named by LATEST, redirected to
  /v/<id>/index.html; everything under /v/<id>/ is that snapshot's, cached for good (its path
  changes with each publish, so old and new files never mix), but its page: an older snapshot's
  page is redirected to the newest (?stay keeps it), and never cached.
- /dev/...: the working files, caching off, as they are now: Test Boxes (tools/box.js), the walk
  check (tools/walk.js). Any other path (/map.html, /js/...) is the working files too.
GET <...>/version answers for the page asking: a snapshot's, the newest published; the working
files', their newest change (js/reloadOnReturn.js)."""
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


# The page's errors (POST /error, index.html's voxReportError: { message, stack, page, area, standing, at }): each
# appended to logs/errors.jsonl, with the code it ran (code: a snapshot's id, or 'dev'); one from a page that isn't
# a Test Box (?box=) also written alone, readable, to logs/_lastErr.log (Ken, 10 Dec 2026: "of course there should
# be a lasterror log ... make it diagnosable"). tools/errors.js prints the latest.
ERRORS = os.path.join(ROOT, 'logs', 'errors.jsonl')
LAST_ERROR = os.path.join(ROOT, 'logs', '_lastErr.log')


# Ken's notes for Claude (POST /note, js/notes.js: { text, context, shot }; Ken, 13 Dec 2026: "then I can come back
# in here and say check notes"): each appended to notes/notes.jsonl, its shot to notes/shots/<id>.jpg, both in the
# repo (Claude follows them up: tools/notes.js). An id is n1, n2...: one more than the most there.
NOTES = os.path.join(ROOT, 'notes', 'notes.jsonl')
NOTE_SHOTS = os.path.join(ROOT, 'notes', 'shots')


# What the page is made of (GET /version): the newest change among them is the code's version.
# js/reloadOnReturn.js asks each time the game is returned to, and reloads if it changed (Ken, 8 Dec
# 2026: "when I return to the game I wanted to Auto reload if the source code is changed").
SOURCES = ['index.html', 'js', 'style', 'media']

# The published snapshots (tools/publish.sh): VOX_PUBLISHED, or ~/.cache/vox/published; LATEST names the newest.
PUBLISHED = os.environ.get('VOX_PUBLISHED') or os.path.join(os.path.expanduser('~'), '.cache', 'vox', 'published')
SNAPSHOT = re.compile(r'^/v/([0-9]{8}-[0-9]{6})(/.*)?$')


# An error report (POST /error's, with its code) as text: what, then where and when, then its stack.
def error_text(e):
    return '\n'.join([
        e['message'],
        '',
        'When:     ' + str(e.get('at')),
        'Code:     ' + ('published snapshot ' + e['code'] if e['code'] != 'dev' else 'the working files (/dev/)'),
        'Page:     ' + e['page'],
        'Area:     ' + json.dumps(e.get('area')),
        'Standing: ' + json.dumps(e.get('standing')),
        '',
        e.get('stack') or '(no stack: what was thrown wasn\'t an Error)',
    ]) + '\n'


def latest():
    path = os.path.join(PUBLISHED, 'LATEST')
    if not os.path.exists(path):
        return None
    with open(path) as f:
        name = f.read().strip()
    if not os.path.isdir(os.path.join(PUBLISHED, name)):
        raise FileNotFoundError('tools/serve.py: ' + path + ' names ' + name + ', which is not in ' + PUBLISHED)
    return name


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
    return {'version': str(newest), 'mode': 'dev', 'file': os.path.relpath(which, ROOT), 'age': time.time() - newest / 1e9}


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        p = self.path.split('?')[0]
        snap = SNAPSHOT.match(p)
        # A snapshot's files are cached for good, but not its page: asked again, it's sent on to the newest (do_GET).
        page = snap and (snap.group(2) or '/') in ('/', '/index.html')
        self.send_header('Cache-Control', 'public, max-age=31536000, immutable' if snap and not page and not p.endswith('/version') else 'no-store')
        super().end_headers()

    # A path to a file: a snapshot's under /v/<id>/, the working files' under /dev/ and anywhere else.
    def translate_path(self, path):
        p = path.split('?')[0].split('#')[0]
        snap = SNAPSHOT.match(p)
        # Set each request: a kept-alive connection's handler serves several.
        self.directory = os.path.join(PUBLISHED, snap.group(1)) if snap else ROOT
        if snap:
            return super().translate_path(snap.group(2) or '/')
        if p == '/dev' or p.startswith('/dev/'):
            return super().translate_path(p[len('/dev'):] or '/')
        return super().translate_path(path)

    def do_GET(self):
        p, _, query = self.path.partition('?')
        snap = SNAPSHOT.match(p)
        if p in ('/', '/index.html') or ( snap and not os.path.isdir(os.path.join(PUBLISHED, snap.group(1))) ):
            self.to_latest(query)
            return
        # An older snapshot's page, opened again (a tab left on it, a link to it): to the newest. A page that crashes as
        # it loads never reaches its own move (js/reloadOnReturn.js), and a reload kept loading the old code (Ken, 13 Dec
        # 2026: "still crashing", on snapshot 20261213-143023, its depth bug fixed two publishes later). ?stay keeps one.
        if snap and (snap.group(2) or '/') in ('/', '/index.html') and snap.group(1) != latest() and 'stay' not in query.split('&'):
            self.to_latest('&'.join(q for q in query.split('&') if q))
            return
        if p.endswith('/version'):
            self.answer(self.published(snap.group(1)) if snap else version())
            return
        super().do_GET()

    # Ken's game: to the newest snapshot, its query kept; none published yet, a page that says what to run.
    def to_latest(self, query):
        name = latest()
        if name is None:
            body = ('<!DOCTYPE html><title>vox: nothing published</title><p style="font: 20px sans-serif">vox: nothing is published yet. '
                    'Run <code>bash tools/publish.sh</code> in vox (' + PUBLISHED + ' has no LATEST). The working files are at <a href="/dev/index.html">/dev/index.html</a>.</p>').encode()
            self.send_response(503)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(302)
        self.send_header('Location', '/v/' + name + '/index.html' + ('?' + query if query else ''))
        self.send_header('Content-Length', '0')
        self.end_headers()

    # A snapshot's /version: the newest published, which the page moves to if it isn't its own.
    def published(self, mine):
        name = latest()
        if name is None:
            raise FileNotFoundError('tools/serve.py: a page of snapshot ' + mine + ' asked /version, and ' + PUBLISHED + ' has no LATEST')
        return {'version': name, 'mode': 'published', 'mine': mine}

    def answer(self, value):
        body = json.dumps(value).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path == '/lag':
            self.lag()
            return
        if self.path == '/error':
            self.error()
            return
        if self.path == '/note':
            self.note()
            return
        name = self.path[len('/shot/'):] if self.path.startswith('/shot/') else ''
        if not SHOT_NAME.match(name):
            self.send_error(404, 'POST only to /lag, /error, /note or /shot/<name>.jpg or .json, not ' + self.path)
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


    def error(self):
        n = int(self.headers.get('Content-Length', 0))
        if n > 200_000:
            self.send_error(413, 'an error report over 200 KB')
            return
        try:
            e = json.loads(self.rfile.read(n))
        except ValueError as x:
            self.send_error(400, 'the error report is not JSON: ' + str(x))
            return
        if not isinstance(e, dict) or not isinstance(e.get('message'), str) or not isinstance(e.get('page'), str):
            self.send_error(400, 'the error report is { message, stack, page, area, at }')
            return
        snap = SNAPSHOT.match(e['page'].split('?')[0].rsplit('/', 1)[0] + '/')
        e['code'] = snap.group(1) if snap else 'dev'
        os.makedirs(os.path.dirname(ERRORS), exist_ok=True)
        with open(ERRORS, 'a') as f:
            f.write(json.dumps(e, separators=(',', ':')) + '\n')
        if 'box=' not in e['page']:
            with open(LAST_ERROR, 'w') as f:
                f.write(error_text(e))
        self.send_response(204)
        self.end_headers()

    def note(self):
        n = int(self.headers.get('Content-Length', 0))
        if n > 8_000_000:
            self.send_error(413, 'a note over 8 MB')
            return
        try:
            sent = json.loads(self.rfile.read(n))
        except ValueError as x:
            self.send_error(400, 'the note is not JSON: ' + str(x))
            return
        if not isinstance(sent, dict) or not isinstance(sent.get('text'), str) or not sent['text'].strip() or not isinstance(sent.get('context'), dict):
            self.send_error(400, 'a note is { text, context, shot }')
            return
        shot = sent.get('shot')
        if shot is not None and (not isinstance(shot, str) or not shot.startswith('data:image/jpeg;base64,')):
            self.send_error(400, 'a note\'s shot is a data:image/jpeg;base64 URL, or null')
            return
        os.makedirs(NOTE_SHOTS, exist_ok=True)
        most = 0
        if os.path.exists(NOTES):
            with open(NOTES) as f:
                for line in f:
                    m = re.match(r'\{"id":"n(\d+)"', line)
                    if m:
                        most = max(most, int(m.group(1)))
        nid = 'n' + str(most + 1)
        shot_file = None
        if shot:
            shot_file = 'notes/shots/' + nid + '.jpg'
            with open(os.path.join(ROOT, shot_file), 'wb') as f:
                f.write(base64.b64decode(shot[len('data:image/jpeg;base64,'):]))
        rec = {'id': nid, 'status': 'open', 'text': sent['text'].strip(), 'shot': shot_file, 'context': sent['context']}
        with open(NOTES, 'a') as f:
            f.write(json.dumps(rec, separators=(',', ':')) + '\n')
        self.answer({'id': nid})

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
