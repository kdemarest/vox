#!/usr/bin/env node
// The blu laying out a whole ordinary dungeon, its rooms real (js/bluLayout.js; design.md, The room ↔
// layout contract): prints each seed's plan from above, the rooms' offers and placements, the halls,
// every feedback adjustment, and the measures. No browser, no 3D, no carving.
//
//   node tools/blulayout.js <seed ...> [--plan crypt]   (default seed 1; plans: crypt sewer cistern cave mines)
//   node tools/blulayout.js --test [n]                   n seeds (default 50) of every plan; counts and breaks
//
// Exits 1 if any layout broke.
const voxload = require('./voxload.js');
// The modules layout.js loads, the blu's whole dungeon (the dressing reads the pieces, the oil lights' hives, the formations...).
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'dress.js', 'carve.js', 'hall.js', 'decor.js', 'rift.js', 'river.js', 'itemKinds.js', 'traps.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js']);
// Each layout's story, with its area's tables (js/tables.js), at play's level.
const storyOf = (seed, plan) => new vox.Story(seed, vox.StoryPlans[plan], vox.Tables.forArea({ organizer: 'blu', areaKind: plan, seed, depth: vox.Depths.play })).build();

const args = process.argv.slice(2);
let planName = 'crypt';
let test = false;
let testN = 50;
const seeds = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') planName = args[++i];
	else if (args[i] === '--test') { test = true; if (/^\d+$/.test(args[i + 1] || '')) testN = parseInt(args[++i], 10); }
	else if (/^-?\d+$/.test(args[i])) seeds.push(parseInt(args[i], 10));
	else throw new Error(`blulayout.js: unknown argument "${args[i]}"`);
}

if (!test) {
	let broke = 0;
	for (const seed of seeds.length ? seeds : [1]) {
		try { console.log(new vox.BluLayout(seed, planName, { story: storyOf(seed, planName) }).build().text()); }
		catch (e) { broke++; console.log(`seed ${seed} ${planName}: BROKE: ${e.message}`); }
		console.log();
	}
	process.exit(broke ? 1 : 0);
}

const t0 = Date.now();
let built = 0, broke = 0;
const totals = {};
for (const plan of Object.keys(vox.BluThemes)) {
	const t = totals[plan] = { built: 0, broke: 0, shifts: 0, deepest: 0, climbLonger: 0, pushed: 0, offSpine: 0, hallBlocks: 0, turns: 0, stairs: 0, lengths: [] };
	for (let seed = 1; seed <= testN; seed++) {
		try {
			const bl = new vox.BluLayout(seed, plan, { story: storyOf(seed, plan) }).build();
			built++; t.built++;
			const m = bl.measures;
			t.shifts += m.shifts; t.deepest = Math.min(t.deepest, m.deepest); t.hallBlocks += m.hallBlocks; t.turns += m.turns; t.stairs += m.stairs;
			t.climbLonger += m.climbLonger; t.pushed += m.pushed; t.offSpine += m.offSpine; t.lengths.push(...m.hallLengths);
		} catch (e) {
			broke++; t.broke++;
			console.log(`${plan} seed ${seed}: BROKE: ${e.message.split('\n')[0]}`);
		}
	}
	const n = t.built || 1;
	console.log(`${plan.padEnd(8)} ${t.built} built, ${t.broke} broke; per dungeon: rooms shifted ${(t.shifts / n).toFixed(2)}, deepest floor ${t.deepest}, laid longer for a climb ${(t.climbLonger / n).toFixed(2)}, to clear ${(t.pushed / n).toFixed(2)}, off the spine ${(t.offSpine / n).toFixed(2)}, hall blocks ${(t.hallBlocks / n).toFixed(1)}, turns ${(t.turns / n).toFixed(1)}, steps ${(t.stairs / n).toFixed(1)}`);
	// Hall lengths between the rooms' walls, in blocks (u3; b11's were units: short 1 to 5, long 6 or more,
	// each drawn unit 3 blocks plus 0 to 2 more): none (0), short (1 to 17), long (18 or more).
	const L = t.lengths.sort((a, b) => a - b), pct = (f) => `${Math.round(100 * L.filter(f).length / (L.length || 1))}%`;
	if (L.length) console.log(`${''.padEnd(8)} halls (likes ${vox.BluThemes[plan].halls}): ${L.length}, none ${pct(x => x == 0)}, short ${pct(x => x >= 1 && x <= 17)}, long ${pct(x => x >= 18)}; median ${L[L.length >> 1]} blocks, longest ${L[L.length - 1]} blocks`);
}
console.log(`${built} laid out, ${broke} broke, in ${Date.now() - t0} ms`);
process.exit(broke ? 1 : 0);
