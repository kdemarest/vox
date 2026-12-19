#!/usr/bin/env node
// Digs mines (js/organizeMine.js; Ken, 9–10 Dec 2026) and prints each one's summary, its walk check's
// result and, with --plan, each level's plan from above.
//
//   node tools/mine.js [seed ...] [--plan] [--purpose=gold|salt] [--state=working|unsanctioned|kobold|abandoned|ancient]
//     seeds 1..5 by default; composed as the game does (the Finish's walk check); purpose and state
//     drawn from the seed unless said
//
// Exits 1 if any failed its walk check or broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'organizeMine.js']);

const args = process.argv.slice(2);
const showPlan = args.includes('--plan');
const opt = (name) => { const a = args.find(x => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : undefined; };
const purpose = opt('purpose'), state = opt('state'), depth = opt('depth') === undefined ? vox.Depths.play : parseInt(opt('depth'), 10);	// depth: the depth it stands at (js/depths.js); play's if left out
for (const a of args) if (a.startsWith('--') && !['--plan'].includes(a) && !a.startsWith('--purpose=') && !a.startsWith('--state=') && !a.startsWith('--depth=')) throw new Error(`mine.js: unknown argument ${a}`);
const seeds = args.filter(a => !a.startsWith('--')).map(Number);
if (seeds.some(s => !Number.isInteger(s))) { console.error('usage: node tools/mine.js [seed ...] [--plan] [--purpose=gold|salt] [--state=...]'); process.exit(1); }
if (!seeds.length) seeds.push(1, 2, 3, 4, 5);

let failed = 0;
for (const seed of seeds) {
	const spec = { organizer: 'mine', areaKind: 'mines', seed, depth };
	if (purpose) spec.purpose = purpose;	// optional: else the seed's
	if (state) spec.state = state;
	let comp;
	try { comp = vox.Compose.area(spec, { lookAnyway: true }); }
	catch (e) { failed += 1; console.log(`Mine seed ${seed}: BROKE: ${e.stack}`); continue; }
	console.log(comp.organizer.text());
	if (showPlan) console.log(comp.organizer.floorPlan());
	if (comp.carving.problems) failed += 1;
}
console.log(`${seeds.length - failed} of ${seeds.length} passed`);
process.exit(failed ? 1 : 0);
