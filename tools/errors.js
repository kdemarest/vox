#!/usr/bin/env node
// The page's errors, as vox's server kept them (tools/serve.py, POST /error; index.html, voxReportError): Ken,
// 10 Dec 2026, "of course there should be a lasterror log ... make it diagnosable".
//
//   node tools/errors.js            the latest from the game (not a Test Box): what, when, the code it ran
//                                   (a published snapshot, or the working files), the page, the area, where
//                                   one stood, and its stack
//   node tools/errors.js <n>        the latest n
//   node tools/errors.js --boxes    Test Boxes' too
//
// logs/errors.jsonl holds every one; logs/_lastErr.log the game's latest alone, as text.
'use strict';
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'logs', 'errors.jsonl');
const args = process.argv.slice(2);
const boxes = args.includes('--boxes');
const nums = args.filter(a => a != '--boxes');
for (const a of nums) if (!/^[0-9]+$/.test(a)) throw new Error('tools/errors.js: ' + a + ' is neither a count nor --boxes');
const want = nums.length ? +nums[0] : 1;

if (!fs.existsSync(FILE)) {
	console.log('vox: no errors recorded (' + FILE + ' isn\'t there: none sent since the server learned to keep them, 10 Dec 2026)');
	process.exit(0);
}
const all = fs.readFileSync(FILE, 'utf8').split('\n').filter(l => l).map((l, k) => {
	try { return JSON.parse(l); }
	catch (e) { throw new Error('tools/errors.js: ' + FILE + ' line ' + (k + 1) + ' is not JSON: ' + e.message); }
});
const list = all.filter(e => boxes || !/[?&]box=/.test(e.page));
if (!list.length) { console.log('vox: ' + all.length + ' errors recorded, all from Test Boxes (--boxes shows them)'); process.exit(0); }
const shown = list.slice(-want).reverse();
for (const e of shown) {
	console.log('=== ' + e.message);
	console.log('When:     ' + e.at);
	console.log('Code:     ' + (e.code == 'dev' ? 'the working files (/dev/)' : 'published snapshot ' + e.code));
	console.log('Page:     ' + e.page);
	console.log('Area:     ' + JSON.stringify(e.area));
	console.log('Standing: ' + JSON.stringify(e.standing));
	console.log(e.stack || '(no stack: what was thrown wasn\'t an Error)');
	console.log('');
}
console.log('(' + shown.length + ' of ' + list.length + (boxes ? '' : ' from the game') + '; ' + all.length + ' in all, in ' + FILE + ')');
