#!/usr/bin/env node
// Builds pits (js/pit.js, the pit Organizer; design.md, The pit) as index.html?frame=pit&seed=N
// does: the story, the pit's layout round its shaft, the interiors, the dressing and the carving,
// which cuts the shaft. Prints each one's levels and halls and its walk check's result; with
// --plan, each level's plan from above, a character a block.
//
//   node tools/pit.js [seed ...] [--plan] [--theme=crypt]   seeds 1..5 by default
//
// Exits 1 if any failed its walk check or broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'dress.js', 'carve.js', 'hall.js', 'decor.js', 'rift.js', 'river.js', 'itemKinds.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js']);

const args = process.argv.slice(2);
const showPlan = args.includes('--plan');
const themeArg = args.find(a => a.startsWith('--theme='));
const theme = themeArg ? themeArg.slice(8) : 'crypt';
const seeds = args.filter(a => !a.startsWith('--')).map(Number);
if (seeds.some(s => !Number.isInteger(s))) { console.error('usage: node tools/pit.js [seed ...] [--plan] [--theme=crypt]'); process.exit(1); }
if (!seeds.length) seeds.push(1, 2, 3, 4, 5);

const key = 'key: O the shaft, . the ring, a room by its id\'s first letter (lower case: a spur\'s end), # a hall of the level, + a hall passing through it. North is up.';
let failed = 0;
for (const seed of seeds) {
	let pit, carving;
	try {
		const comp = vox.Compose.area({ organizer: 'pit', areaKind: theme, seed, depth: vox.Depths.play }, { lookAnyway: true });	// composed, as the game does (js/compose.js)
		pit = comp.organizer.pit;
		carving = comp.carving;
	}
	catch (e) { failed += 1; console.log(`Pit seed ${seed}: BROKE: ${e.stack}`); continue; }
	console.log(pit.text());
	console.log(`  ${carving.oilText()}`);
	console.log(`  carved in ${carving.ms} ms; walk check: ${carving.problems ? 'FAILED: ' + carving.problems : 'passed'}`);
	if (showPlan) { console.log(key); for (let k = 0; k < pit.levels.length; k++) console.log(pit.levelPlan(k)); }
	if (carving.problems) failed += 1;
}
console.log(`${seeds.length - failed} of ${seeds.length} passed`);
process.exit(failed ? 1 : 0);
