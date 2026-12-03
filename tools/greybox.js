#!/usr/bin/env node
// Greyboxes of the blu's step 3 prototype (js/greybox.js over js/bluLayout.js): builds each seed's
// layout in blocks, as index.html?frame=greybox&seed=N&plan=crypt does, and prints the prototype's
// plan, the conversion's notes and the walk check's result.
//
//   node tools/greybox.js [seed ...] [--plan crypt]   seeds 1..5 by default
//   node tools/greybox.js --brief [seed ...]           one line a seed: passed, or its first problem
//
// Exits 1 if any broke or failed its walk check.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'story.js', 'room.js', 'dress.js', 'carve.js', 'rift.js', 'river.js', 'bluLayout.js', 'greybox.js']);

const args = process.argv.slice(2);
let plan = 'crypt', brief = false;
const seeds = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') plan = args[++i];
	else if (args[i] === '--brief') brief = true;
	else if (/^-?\d+$/.test(args[i])) seeds.push(parseInt(args[i], 10));
	else throw new Error(`greybox.js: unknown argument "${args[i]}"`);
}
if (!seeds.length) seeds.push(1, 2, 3, 4, 5);

let failed = 0;
for (const seed of seeds) {
	let gb;
	try { gb = new vox.Greybox(seed, plan).build({ lookAnyway: true }); }
	catch (e) { failed += 1; console.log(`greybox ${plan} ${seed}: BROKE: ${e.stack}`); continue; }
	const c = gb.carving;
	if (c.problems) failed += 1;
	if (brief) {
		const m = gb.blu.measures;
		console.log(`greybox ${plan} ${seed}: ${c.problems ? 'FAILED: ' + c.problems.split('\n').slice(1, 3).map(s => s.trim()).join('; ') : 'passed'} (rooms shifted ${m.shifts}, deepest floor ${m.deepest}, arrivals on a loggia ${m.loggiaArrivals}, on a balcony ${m.balconyArrivals}, longest hall ${m.hallMax} blocks, ${gb.ms} ms)${gb.notes.length ? ' notes: ' + gb.notes.join('; ') : ''}`);
	}
	else console.log(gb.text() + '\n');
}
console.log(`${seeds.length - failed} of ${seeds.length} passed`);
process.exit(failed ? 1 : 0);
