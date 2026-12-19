#!/usr/bin/env node
// The classical dress's check (js/classical.js; Ken, 6 Dec 2026: "as you build each, figure a placement
// algorithm and test it. try to keep these from ever interfering with normal generation"). Builds each
// dungeon twice, with the dress and without (the Finish's options.classical false), and checks:
//   - it built, and walked, with the dress (the Finish walks again after it: a broken walk throws);
//   - nothing generation placed moved: the spawn, the waypoints, the town door, the way home, the
//     decor, the trap sites, and every block but the dress's own the same as without it;
//   - every block the dress set was open air, the structure (a wall, a ceiling, a column's) or a decor
//     block it dresses (the moulding), as its kind says;
//   - a theme that isn't classical has none.
// Then says, per kind, how many it laid and why it laid none where it didn't.
//
//   node tools/classical.js [--plan crypt|cistern|sewer|cave|mines|all] [--seeds n] [--from n] [--where kind[:why]] [--plain]
//     --where kind: for each dungeon, the world block (as a tap shows it) of the first of that kind
//     laid (whose why has why in it, if given), and why (for the dropdown's entries, js/overview.js).
//     --plain: no chasm and no river, as the dropdown's entries load (chasm=0&river=0); else each
//     dungeon rolls them as the game does.
'use strict';
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'dress.js', 'carve.js', 'hall.js', 'decor.js', 'rift.js', 'river.js', 'itemKinds.js', 'traps.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js']);

const args = process.argv.slice(2);
let plans = ['crypt', 'cistern', 'sewer', 'cave', 'deephall'], seeds = 12, from = 1, where = null, plain = false;
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') { const p = args[++i]; plans = p === 'all' ? plans : [p]; }
	else if (args[i] === '--seeds') seeds = parseInt(args[++i], 10);
	else if (args[i] === '--from') from = parseInt(args[++i], 10);
	else if (args[i] === '--where') where = args[++i].split(':');
	else if (args[i] === '--plain') plain = true;
	else throw new Error(`classical.js: unknown argument "${args[i]}"`);
}

const { Mat, MatName } = vox.CarveParts;
const build = (plan, seed, classical) => {
	const sp = vox.StoryPlans[plan], lp = vox.LayoutPlans[plan];
	if (!sp || !lp) throw new Error(`classical.js: plan ${plan} must be in StoryPlans and LayoutPlans`);
	return vox.Compose.area({ organizer: 'blu', areaKind: lp.name, seed, depth: vox.Depths.play, storyPlan: sp }, Object.assign({ classical: classical }, plain ? { chasm: false, river: false } : {})).carving;	// composed (js/compose.js)
};
// What the dress may set over: open air, the structure, and the decor it dresses.
const over = new Set(['OPEN', 'WALL', 'CEILING', 'COLUMN', 'CAPITAL', 'ARCH'].map(n => Mat[n]));
for (const n of MatName) if (/^MOULDING_/.test(n)) over.add(Mat[n]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let built = 0, failed = 0;
const laid = {}, skipped = {}, inDungeons = {};
const t0 = Date.now();
let msWith = 0, msWithout = 0;
for (const plan of plans) {
	for (let seed = from; seed < from + seeds; ++seed) {
		const tag = `${plan} ${seed}`;
		let a, b;
		try {
			let t = Date.now(); b = build(plan, seed, false); msWithout += Date.now() - t;
			t = Date.now(); a = build(plan, seed, true); msWith += Date.now() - t;
		}
		catch (e) { console.log(`FAILED ${tag}: ${e.message}`); ++failed; continue; }
		const problems = [];
		for (const k of ['spawn', 'waypoints', 'trapSites']) if (!same(a[k], b[k])) problems.push(`its ${k} moved`);
		for (const k of ['townDoor', 'home']) if (!same(a[k] && a[k].at, b[k] && b[k].at)) problems.push(`its ${k} moved`);
		if (!same(a.decor.placed, b.decor.placed)) problems.push('its decor changed');
		const mine = new Set();
		for (const p of a.classical.placed) for (const [x, y, z] of p.at) mine.add(a.grid.index(x, y, z));
		const ga = a.grid.mat, gb = b.grid.mat;
		if (ga.length !== gb.length) problems.push('its grid is another size');
		else for (let n = 0; n < ga.length; ++n) {
			if (ga[n] === gb[n]) continue;
			if (!mine.has(n)) { problems.push(`a block not the dress's changed (grid index ${n}: ${MatName[gb[n]]} to ${MatName[ga[n]]})`); break; }
			if (!over.has(gb[n])) { problems.push(`the dress set a block over ${MatName[gb[n]]} (grid index ${n}, now ${MatName[ga[n]]})`); break; }
		}
		if (!a.palette.classical && a.classical.placed.length) problems.push(`not a classical theme, yet ${a.classical.placed.length} laid`);
		if (problems.length) { console.log(`FAILED ${tag}: ${problems.join('; ')}`); ++failed; continue; }
		++built;
		const kinds = new Set();
		for (const p of a.classical.placed) {
			const k = vox.ClassicalKinds[p.kind];
			laid[p.kind] = (laid[p.kind] || 0) + (k.whole ? 1 : p.at.length);
			kinds.add(p.kind);
		}
		for (const k of kinds) inDungeons[k] = (inDungeons[k] || 0) + 1;
		for (const w in a.classical.skipped) skipped[w] = (skipped[w] || 0) + a.classical.skipped[w];
		if (where) {
			const ps = a.classical.placed.filter(q => q.kind === where[0] && (!where[1] || q.why.includes(where[1])));
			if (ps.length) console.log(`${tag}: ${ps.length}; ${ps[0].why} at (${a.worldPos(ps[0].at[0]).join(',')})`);
		}
	}
}
const n = built + failed;
console.log(`\n${built} of ${n} built with the dress, nothing else moved (${plans.join(', ')}; seeds ${from} to ${from + seeds - 1}); ${(msWith / Math.max(1, n)).toFixed(0)} ms a dungeon with it, ${(msWithout / Math.max(1, n)).toFixed(0)} without; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log('laid (blocks for a band, pieces for the rest; in how many dungeons):');
for (const k in vox.ClassicalKinds) console.log(`  ${k.padEnd(12)} ${String(laid[k] || 0).padStart(6)}  in ${inDungeons[k] || 0}`);
console.log('not laid:');
for (const w of Object.keys(skipped).sort((p, q) => skipped[q] - skipped[p])) console.log(`  ${String(skipped[w]).padStart(6)}  ${w}`);
if (failed) process.exitCode = 1;
