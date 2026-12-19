#!/usr/bin/env node
// Builds regions (js/organizeRegion.js; design.md, "The region") and prints each one's summary, the
// composition's (what the Finish ran and left out, and why), its walk check's result and, with --plan,
// its plan from above.
//
//   node tools/region.js [seed ...] [--plan] [--kind=subterraneanValley] [--theme=cave] [--chain=N ...]
//     seeds 1..3 by default; --chain=N, the region at place N along the atlas's chain (js/atlas.js), its seed the
//     atlas's; the theme is the kind's own (RegionShapes: theme) unless given. On the plan: # rock, G a gate's
//     teleporter, g its mouth, @ the arrival, b a bowl, * a candle, and 0-9 the ground's feet (a hump's high).
//
// Exits 1 if any failed its walk check or broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'cavern.js', 'organizeRegion.js', 'organizePlaceholder.js']);

const args = process.argv.slice(2);
for (const a of args) if (!/^\d+$/.test(a) && a != '--plan' && !a.startsWith('--kind=') && !a.startsWith('--theme=') && !a.startsWith('--chain=')) throw new Error(`region.js: unknown argument ${a}`);
const arg = (name) => { const a = args.find(x => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null; };
const kind = arg('kind') || 'subterraneanValley';
if (!vox.RegionShapes[kind]) throw new Error(`region.js: no region of kind ${kind} (RegionShapes: ${Object.keys(vox.RegionShapes).join(', ')})`);
const theme = arg('theme') || vox.RegionShapes[kind].theme;
const seeds = args.filter(a => /^\d+$/.test(a)).map(Number);
const chains = args.filter(a => a.startsWith('--chain=')).map(a => Number(a.slice(8)));
if (!seeds.length && !chains.length) seeds.push(1, 2, 3);
const specs = seeds.map(seed => ({ seed })).concat(chains.map(chain => ({ seed: vox.Atlas.region(chain).seed, chain })));

const { Mat } = vox.CarveParts;
const plan = (o) => {
	const g = o.carving.grid, lines = [], sp = o.carving.spawn;
	for (let y = g.y0 + g.sy - 1; y >= g.y0; --y) {
		let row = '';
		for (let x = g.x0; x < g.x0 + g.sx; ++x) {
			let ch = '#';
			for (let z = g.z0; z < g.z0 + g.sz; ++z) if (g.get(x, y, z) == Mat.BRIDGE) ch = '=';
			for (let z = g.z0; z < g.z0 + g.sz && ch == '#'; ++z) {
				const m = g.get(x, y, z);
				if (m == Mat.TELEPORT) { ch = 'G'; break; }
				if (m == Mat.BOWL) { ch = 'b'; break; }
				if (m == Mat.CANDLE) { ch = '*'; break; }
				if (m == Mat.BRIDGE) { ch = '='; break; }
				if (m == Mat.WATER) { ch = '~'; break; }
				if (vox.CarveParts.isOpen(m)) { ch = g.look[g.index(x, y, z)] == 1 ? 'g' : String(Math.min(9, Math.max(0, z))); break; }
			}
			if (x == sp[0] && y == sp[1]) ch = '@';
			row += ch;
		}
		lines.push(row);
	}
	return lines.join('\n');
};

let failed = 0;
for (const { seed, chain } of specs) {
	let comp;
	try { comp = vox.Compose.area(Object.assign({ organizer: 'region', areaKind: theme, regionKind: kind, seed, depth: vox.Depths.play }, chain !== undefined ? { chain } : {}), { lookAnyway: true }); }
	catch (e) { failed += 1; console.log(`region ${kind} seed ${seed}: BROKE: ${e.stack}`); continue; }
	console.log(comp.organizer.text());
	console.log(comp.text());
	if (args.includes('--plan')) console.log(plan(comp.organizer));
	if (comp.carving.problems) failed += 1;
}
console.log(`${specs.length - failed} of ${specs.length} passed`);
process.exit(failed ? 1 : 0);
