#!/usr/bin/env node
// Builds Massives (js/massive.js, the blueprint's first Organizer) and prints each one's summary,
// its walk check's result and, with --plan, its floor plan from above.
//
//   node tools/massive.js [seed ...] [--plan] [--theme=crypt] [--districts=maze,water,strip | --combos]
//     seeds 1..5 by default; composed as the game does (js/organizeMassive.js: the cavern volume, the space
//     planner's stairs, the Finish). --districts: the three spaces round the hub asked for (MassiveDistricts),
//     else the seed draws them; --combos: every combination of three, each with every seed given.
//
// Exits 1 if any failed its walk check or broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'dataPieces.js', 'classical.js', 'oilLights.js', 'story.js', 'purposes.js', 'room.js', 'dress.js', 'carve.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'finish.js', 'organizers.js', 'massive.js', 'cavern.js', 'organizeMassive.js']);

const args = process.argv.slice(2);
const showPlan = args.includes('--plan');
if (args.some(a => a.startsWith('--gen='))) throw new Error('massive.js: --gen was retired with the old composition (M7, 9 Dec 2026): every Massive is composed (js/compose.js)');
const themeArg = args.find(a => a.startsWith('--theme='));
const theme = themeArg ? themeArg.slice(8) : 'crypt';
const seeds = args.filter(a => !a.startsWith('--')).map(Number);
const districtsArg = args.find(a => a.startsWith('--districts='));
if (seeds.some(s => !Number.isInteger(s))) { console.error('usage: node tools/massive.js [seed ...] [--plan] [--theme=crypt]'); process.exit(1); }
if (!seeds.length) seeds.push(1, 2, 3, 4, 5);

// The runs: each seed, with the districts asked for, or with every combination of three (--combos).
const names = Object.keys(vox.MassiveDistricts), combos = [];
for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) for (let c = b + 1; c < names.length; c++) combos.push([names[a], names[b], names[c]]);
const runs = args.includes('--combos') ? combos.flatMap(d => seeds.map(seed => ({ seed, districts: d })))
	: seeds.map(seed => ({ seed, districts: districtsArg ? districtsArg.slice(12).split(',') : undefined }));

let failed = 0;
for (const { seed, districts } of runs) {
	let blu;
	const spec = Object.assign({ organizer: 'massive', areaKind: theme, seed }, districts ? { districts } : {});
	try { blu = vox.Compose.area(spec, { lookAnyway: true }).organizer; }
	catch (e) { failed += 1; console.log(`Massive seed ${seed}${districts ? ' (' + districts.join(', ') + ')' : ''}: BROKE: ${e.stack}`); continue; }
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
console.log(`${runs.length - failed} of ${runs.length} passed`);
process.exit(failed ? 1 : 0);
