#!/usr/bin/env node
// The caves' formations' check (js/formations.js; Ken, 13 Dec 2026: flowstone, cave bacon, rimstone... "if you use the XY
// location you can probably still get a nice deterministic result"). Builds each dungeon twice, with the formations and
// without (the Finish's options.formations false), and checks:
//   - it built, and walked, with them (the Finish walks again after them: a broken walk throws);
//   - nothing else changed: the spawn, the waypoints, the trap sites, the decor, the dress, and every block but theirs;
//   - every block they set was open air;
//   - built again, they are the same (their places come from the cells' places, not from draws);
//   - a theme with none (CarvePalettes' formations null) has none.
// Then says how many of each it laid, in how many dungeons.
//
// The caverns round towns, Massives and regions too (--organizer; Ken, 13 Dec 2026, d2), timing the step.
//
//   node tools/formations.js [--organizer blu|town|massive|region] [--plan cave|crypt|...|all] [--seeds n] [--from n]
'use strict';
const voxload = require('./voxload.js');
const vox = voxload(["utilities.js", "madeLooks.js", "dataPieces.js", "classical.js", "formations.js", "oilLights.js", "story.js", "depths.js", "updates.js", "purposes.js", "tables.js", "room.js", "planner.js", "roomDistricts.js", "bluLayout.js", "dress.js", "carve.js", "hall.js", "decor.js", "rift.js", "river.js", "itemKinds.js", "traps.js", "community.js", "compose.js", "spaceKinds.js", "frost.js", "cast.js", "finish.js", "organizers.js", "clock.js", "sun.js", "gates.js", "atlas.js", "townVenues.js", "happenings.js", "town.js", "pit.js", "cavern.js", "standingRoom.js", "organizeTown.js", "massive.js", "organizeMassive.js", "organizeRegion.js", "organizePlaceholder.js"]);

const args = process.argv.slice(2);
let plans = ['cave', 'crypt', 'cistern', 'sewer', 'deephall'], seeds = 12, from = 1, organizer = 'blu';
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') { const p = args[++i]; plans = p === 'all' ? plans : [p]; }
	else if (args[i] === '--seeds') seeds = parseInt(args[++i], 10);
	else if (args[i] === '--from') from = parseInt(args[++i], 10);
	else if (args[i] === '--organizer') organizer = args[++i];
	else throw new Error(`formations.js: unknown argument "${args[i]}"`);
}
const { Mat, MatName } = vox.CarveParts;
const build = (plan, seed, formations) => {
	if (organizer === 'region') return vox.Compose.area({ organizer, areaKind: plan, regionKind: Object.keys(vox.RegionShapes)[0], seed, depth: vox.Depths.play }, { formations }).carving;
	if (organizer !== 'blu') return vox.Compose.area({ organizer, areaKind: plan, seed, depth: vox.Depths.play }, { formations }).carving;
	const sp = vox.StoryPlans[plan], lp = vox.LayoutPlans[plan];
	if (!sp || !lp) throw new Error(`formations.js: plan ${plan} must be in StoryPlans and LayoutPlans`);
	return vox.Compose.area({ organizer: 'blu', areaKind: lp.name, seed, depth: vox.Depths.play, storyPlan: sp }, { formations }).carving;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let built = 0, failed = 0;
const laid = {}, inDungeons = {};
for (const plan of plans) for (let seed = from; seed < from + seeds; ++seed) {
	const tag = `${plan} ${seed}`;
	let a, b, again;
	let ms;
	try { b = build(plan, seed, false); let t = Date.now(); a = build(plan, seed, true); ms = Date.now() - t; again = build(plan, seed, true); }
	catch (e) { console.log(`FAILED ${tag}: ${e.message}`); ++failed; continue; }
	const problems = [];
	for (const k of ['spawn', 'waypoints', 'trapSites']) if (!same(a[k], b[k])) problems.push(`its ${k} moved`);
	if (!same(a.decor && a.decor.placed, b.decor && b.decor.placed)) problems.push('its decor changed');	// a town has none (its skips)
	if (!same(a.classical && a.classical.placed, b.classical && b.classical.placed)) problems.push('its dress changed');
	if (!same(a.formations.placed, again.formations.placed)) problems.push('built again, its formations differ');
	const mine = new Set();
	for (const p of a.formations.placed) for (const [x, y, z] of p.at) mine.add(a.grid.index(x, y, z));
	const ga = a.grid.mat, gb = b.grid.mat;
	for (let n = 0; n < ga.length; ++n) {
		if (ga[n] === gb[n]) continue;
		if (!mine.has(n)) { problems.push(`a block not theirs changed (grid index ${n}: ${MatName[gb[n]]} to ${MatName[ga[n]]})`); break; }
		if (gb[n] !== Mat.OPEN) { problems.push(`a formation set over ${MatName[gb[n]]} (grid index ${n})`); break; }
	}
	if (!a.palette.formations.rooms && !a.palette.formations.cavern && a.formations.placed.length) problems.push(`a theme with no formations, yet ${a.formations.placed.length} laid`);
	if (problems.length) { console.log(`FAILED ${tag}: ${problems.join('; ')}`); ++failed; continue; }
	++built;
	const kinds = new Set();
	for (const p of a.formations.placed) { laid[p.kind] = (laid[p.kind] || 0) + 1; kinds.add(p.kind); }
	const sites = a.kit.caverns.reduce((n, cv) => n + cv.columns.length, 0) + a.kit.rooms.filter(r => r.natural).reduce((n, r) => n + Object.keys(r.columns).length, 0);
	console.log(`${tag}: ${a.formations.placed.length} formations from ${sites} columns; built in ${ms} ms with them (${a.formations.ms} ms theirs)`);
	for (const k of kinds) inDungeons[k] = (inDungeons[k] || 0) + 1;
}
console.log(`${built} built, ${failed} failed`);
for (const k in vox.Formations) console.log(`  ${k.padEnd(12)} ${String(laid[k] || 0).padStart(5)}  in ${inDungeons[k] || 0}`);
process.exit(failed ? 1 : 0);
