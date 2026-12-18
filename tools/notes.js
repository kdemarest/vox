#!/usr/bin/env node
// Ken's notes for Claude, made with the game's Notes button (js/notes.js; tools/serve.py, POST /note), kept in
// notes/notes.jsonl, their shots in notes/shots/. When Ken says "check notes" (vox/CLAUDE.md), Claude runs this,
// follows each open note up, and marks it done with what was done.
//
//   node tools/notes.js                         the open notes, each with its context
//   node tools/notes.js --all                   every note, done ones too, with what was done
//   node tools/notes.js --shot <id>             its shot to /sdcard/Download/preview.png (Ken's place for images)
//   node tools/notes.js --done <id> "<what>"    marks it done, saying what was done (appended: the file is never rewritten)
//
// The file is append-only: a note's line { id, status: 'open', text, shot, context }, and later lines
// { id, status: 'done', at, what } close it.
'use strict';
const fs = require('fs');
const path = require('path');

const VOX = path.join(__dirname, '..');
const FILE = path.join(VOX, 'notes', 'notes.jsonl');
const PREVIEW = '/sdcard/Download/preview.png';

const args = process.argv.slice(2);
if (!fs.existsSync(FILE)) { console.log(`no notes yet (${FILE} doesn't exist: the game's Notes button makes it)`); process.exit(0); }
const lines = fs.readFileSync(FILE, 'utf8').split('\n').filter(l => l.trim());
const notes = new Map();
lines.forEach((l, k) => {
	let r;
	try { r = JSON.parse(l); } catch (e) { throw new Error(`${FILE}, line ${k + 1}, is not JSON: ${e.message}`); }
	if (r.status === 'open') { if (notes.has(r.id)) throw new Error(`${FILE}: two notes are ${r.id}`); notes.set(r.id, Object.assign(r, { done: null })); }
	else if (r.status === 'done') { const n = notes.get(r.id); if (!n) throw new Error(`${FILE}, line ${k + 1}: ${r.id} is done, but no note is ${r.id}`); n.done = r; }
	else throw new Error(`${FILE}, line ${k + 1}: status ${r.status}, not open or done`);
});
const need = (id) => { const n = notes.get(id); if (!n) throw new Error(`no note ${id} (${[...notes.keys()].join(', ') || 'none'})`); return n; };

if (args[0] === '--done') {
	const [, id, what] = args;
	if (!id || !what) throw new Error('usage: node tools/notes.js --done <id> "<what was done>"');
	const n = need(id);
	if (n.done) throw new Error(`${id} is done already (${n.done.at}: ${n.done.what})`);
	fs.appendFileSync(FILE, JSON.stringify({ id, status: 'done', at: new Date().toISOString(), what }) + '\n');
	console.log(`${id} marked done: ${what}`);
	process.exit(0);
}
if (args[0] === '--shot') {
	const n = need(args[1]);
	if (!n.shot) throw new Error(`${n.id} has no shot (no frame drew before it was saved)`);
	require('child_process').execFileSync('magick', [path.join(VOX, n.shot), PREVIEW]);
	console.log(`${n.id}'s shot is in ${PREVIEW}`);
	process.exit(0);
}
if (args.length && args[0] !== '--all') throw new Error(`unknown arguments ${args.join(' ')}: see the header of tools/notes.js`);

const show = [...notes.values()].filter(n => args[0] === '--all' || !n.done);
if (!show.length) { console.log(`no open notes (${notes.size} in all, every one done)`); process.exit(0); }
for (const n of show) {
	const c = n.context, s = c.area.spec;
	const look = c.lookingAt;
	console.log(`${n.id} ${n.done ? 'DONE' : 'OPEN'}  "${n.text}"`);
	console.log(`  when:     ${c.at} (game: ${c.gameTime}); code ${c.code}`);
	console.log(`  area:     ${c.area.name}${s ? ` (${s.kind} ${s.placeholder || s.plan} seed ${s.seed}, depth ${s.depth}${s.regionKind ? ', ' + s.regionKind : ''})` : ''}${c.area.address ? `  /dev/index.html?${c.area.address}` : ''}`);
	console.log(`  where:    ${c.where.room}, block ${c.where.block.join(',')} (world ${c.where.world.join(',')}), ${c.where.posture}, yaw ${c.where.facing.yaw} pitch ${c.where.facing.pitch}`);
	console.log(`  looking:  ${look.what}${look.world ? ` at world ${look.world.join(',')} (carving ${look.carving.join(',')}, ${look.room})` : ''}${look.distance !== undefined ? `, ${look.distance} m` : ''}`);
	console.log(`  carrying: ${c.carrying.hand ? c.carrying.hand.name + (c.carrying.hand.count > 1 ? ' ×' + c.carrying.hand.count : '') : 'nothing'} in hand; pack: ${c.carrying.pack.map(t => t.name + (t.count > 1 ? ' ×' + t.count : '')).join(', ') || 'empty'}; hp ${c.hp}`);
	console.log(`  near:     ${c.entitiesNear.map(m => `${m.name ? m.name + ' the ' : ''}${m.kind} ${m.distance} m${m.sameRoom ? ' (in the room)' : ''}${m.angry ? ', angry' : ''}`).join('; ') || 'no entities within 16 m'}`);
	console.log(`  shot:     ${n.shot ? path.join(VOX, n.shot) + `  (node tools/notes.js --shot ${n.id})` : 'none'}`);
	if (n.done) console.log(`  done:     ${n.done.at}: ${n.done.what}`);
	console.log('');
}
