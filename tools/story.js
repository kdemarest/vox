#!/usr/bin/env node
// Prints the story of vox dungeons (js/story.js; design.md, 1. Story): the main path, its spurs,
// keys and locks, and the way home (a spur off the climax), checked. No browser, no 3D.
//
//   node tools/story.js [seed ...] [--plan crypt]   the story of each seed (default: 1 2 3)
//   node tools/story.js --test                      checks many seeds, then breaks stories on
//                                                   purpose to show the check catches each break
//
// Exits 1 if any story fails its check.

const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js']);
// A story carries its area's tables (js/tables.js), which it doesn't read: these stand at play's level.
const tablesOf = (seed) => vox.Tables.forArea({ organizer: 'story', areaKind: planName, seed, depth: vox.Depths.play });

const args = process.argv.slice(2);
let planName = 'crypt';
let test = false;
const seeds = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') planName = args[++i];
	else if (args[i] === '--test') test = true;
	else if (/^-?\d+$/.test(args[i])) seeds.push(parseInt(args[i], 10));
	else throw new Error(`story.js: unknown argument "${args[i]}"`);
}
const plan = vox.StoryPlans[planName];
if (!plan) throw new Error(`story.js: no plan "${planName}" in StoryPlans (js/story.js); there are: ${Object.keys(vox.StoryPlans).join(', ')}`);

if (!test) {
	for (const seed of seeds.length ? seeds : [1, 2, 3]) {
		console.log(new vox.Story(seed, plan, tablesOf(seed)).build().text());
		console.log();
	}
	process.exit(0);
}

// --test: many seeds, and several plans' shapes, must all build and pass.
let built = 0;
const t0 = Date.now();
const shapes = [
	plan,
	Object.assign({}, plan, { pacing: 'EEMERMEHRH', keyLocks: 3, treasureSpurs: 2 }),
	Object.assign({}, plan, { pacing: 'MH', keyLocks: 1 }),
	Object.assign({}, plan, { pacing: 'EEEEEEEEH', descend: 100, climb: 0 }),	// down all the way: the climax's depth has no limit (Ken, 3 Dec 2026, l2)
];
for (const shape of shapes) {
	for (let seed = 1; seed <= 500; seed++) {
		new vox.Story(seed, shape, tablesOf(seed)).build();
		built++;
	}
}
// Determinism: the same seed tells the same story.
const a = new vox.Story(42, plan, tablesOf(42)).build().text(), b = new vox.Story(42, plan, tablesOf(42)).build().text();
if (a !== b) throw new Error('seed 42 told two different stories');
console.log(`${built} stories built and checked in ${Date.now() - t0} ms; the same seed tells the same story`);

// Breaks: each must make check() throw, naming the problem.
const breaks = {
	'the key behind its own lock': (s) => {
		const kl = s.keyLocks[0];
		const keyRoom = s.byId[kl.keyIn];
		keyRoom.holds = keyRoom.holds.filter((h) => h !== 'key:' + kl.id);
		const behind = s.main[s.main.indexOf(s.byId[kl.hall]) + 1];
		behind.holds.push('key:' + kl.id);
	},
	'a lock with no key': (s) => { for (const b of s.beats) b.holds = b.holds.filter((h) => !h.startsWith('key:')); },
	'the way home off the entry, not the climax': (s) => { s.doors.find((d) => d.b === s.home.hall.id).a = s.entry.id; },
	'no way home': (s) => { s.home.end.holds = []; },
	'a hall that rises too far': (s) => { s.climax.level += 5; },
	'a room cut off': (s) => { s.doors.splice(s.doors.findIndex((d) => d.b === s.climax.id), 1); },
};
let caught = 0;
for (const [name, breakIt] of Object.entries(breaks)) {
	const story = new vox.Story(7, plan, tablesOf(7)).build();
	breakIt(story);
	try {
		story.check();
		console.log(`NOT CAUGHT: ${name}`);
	} catch (e) {
		caught++;
		console.log(`caught ${name}: ${e.message.split('\n').slice(1).join('; ').trim()}`);
	}
}
if (caught !== Object.keys(breaks).length) process.exit(1);
