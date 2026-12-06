#!/usr/bin/env node
// Builds Massives (js/massive.js, the blueprint's first Organizer) and prints each one's summary,
// its walk check's result and, with --plan, its floor plan from above.
//
//   node tools/massive.js [seed ...] [--plan] [--theme=crypt]   seeds 1..5 by default
//
// Exits 1 if any failed its walk check or broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'dataPieces.js', 'classical.js', 'oilLights.js', 'story.js', 'room.js', 'dress.js', 'carve.js', 'rift.js', 'river.js', 'massive.js']);

const args = process.argv.slice(2);
const showPlan = args.includes('--plan');
const themeArg = args.find(a => a.startsWith('--theme='));
const theme = themeArg ? themeArg.slice(8) : 'crypt';
const seeds = args.filter(a => !a.startsWith('--')).map(Number);
if (seeds.some(s => !Number.isInteger(s))) { console.error('usage: node tools/massive.js [seed ...] [--plan] [--theme=crypt]'); process.exit(1); }
if (!seeds.length) seeds.push(1, 2, 3, 4, 5);

let failed = 0;
for (const seed of seeds) {
	let blu;
	try { blu = new vox.Massive(seed, theme).build({ lookAnyway: true }); }
	catch (e) { failed += 1; console.log(`Massive seed ${seed}: BROKE: ${e.stack}`); continue; }
	console.log(blu.text());
	if (showPlan) console.log(blu.floorPlan());
	// The indirection and the flattening agree: blocks sampled across the grid resolve to what was flattened.
	const g = blu.carving.grid;
	let differ = 0;
	for (let k = 0; k < 2000; k++) {
		const x = g.x0 + Math.floor(Math.random() * g.sx), y = g.y0 + Math.floor(Math.random() * g.sy), z = g.z0 + Math.floor(Math.random() * g.sz);
		const r = blu.resolve(x, y, z), o = blu.owner[g.index(x, y, z)];
		if ((r ? blu.pieces.indexOf(r.piece) + 1 : 0) != o) differ += 1;
	}
	if (differ) { failed += 1; console.log(`  resolve and the flattened owners differ at ${differ} of 2000 blocks`); }
	if (blu.carving.problems) failed += 1;
}
console.log(`${seeds.length - failed} of ${seeds.length} passed`);
process.exit(failed ? 1 : 0);
