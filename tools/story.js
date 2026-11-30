#!/usr/bin/env node
// Prints the story of vox dungeons (js/story.js; design.md, 1. Story): the main path, its spurs,
// keys and locks, and the loop back, checked. No browser, no 3D.
//
//   node tools/story.js [seed ...] [--plan crypt]   the story of each seed (default: 1 2 3)
//   node tools/story.js --test                      checks many seeds, then breaks stories on
//                                                   purpose to show the check catches each break
//
// Exits 1 if any story fails its check.

const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'story.js']);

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
		console.log(new vox.Story(seed, plan).build().text());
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
	Object.assign({}, plan, { pacing: 'EEEEEEEEH', descend: 100, climb: 0 }),	// must still end within the loop back's reach
];
for (const shape of shapes) {
	for (let seed = 1; seed <= 500; seed++) {
		const story = new vox.Story(seed, shape).build();
		if (-story.climax.level > shape.shortcutRiseMax) throw new Error(`seed ${seed}: the climax is ${-story.climax.level} levels down, beyond the loop back's ${shape.shortcutRiseMax}`);
		built++;
	}
}
// Determinism: the same seed tells the same story.
const a = new vox.Story(42, plan).build().text(), b = new vox.Story(42, plan).build().text();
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
	'the loop back opening from the entry': (s) => { s.doors.find((d) => d.a === s.loopBack.id).oneWay = false; s.doors.find((d) => d.a === s.loopBack.id).a = s.entry.id; s.doors.find((d) => d.b === s.entry.id && d.a === s.entry.id).b = s.loopBack.id; },
	'a hall that rises too far': (s) => { s.climax.level += 5; },
	'a room cut off': (s) => { s.doors.splice(s.doors.findIndex((d) => d.b === s.climax.id), 1); },
};
let caught = 0;
for (const [name, breakIt] of Object.entries(breaks)) {
	const story = new vox.Story(7, plan).build();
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
