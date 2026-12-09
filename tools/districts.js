#!/usr/bin/env node
// Districts in a room (js/roomDistricts.js; design.md, Room add-ons, Districts in a room): prints a
// room's districts from above, heights marked and stairs shown, then the shares of each height,
// each pit's depth against its draw, district count and stair kind over many seeds of that shape.
//
//   node tools/districts.js <seed> [--shape L|rect|T|plus] [--height 6] [--seeds 2000] [--pit 3]
//
// --pit n: in place of <seed>'s room, the first seed from <seed> on whose room has a pit n deep.
//
// The footprint is a stand-in drawn from the seed, sized as js/room.js's shapes are. Exits 1 if
// any seed in the run threw.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'planner.js', 'roomDistricts.js']);

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i < 0 ? dflt : args[i + 1]; };
const seed = Number(args[0]);
const shape = opt('shape', 'L');
const height = Number(opt('height', '6'));
const runs = Number(opt('seeds', '2000'));
const pitWanted = opt('pit', null) === null ? null : Number(opt('pit'));
if (!Number.isInteger(seed) || !['L', 'rect', 'T', 'plus'].includes(shape) || !Number.isInteger(height) || !Number.isInteger(runs) || (pitWanted !== null && ![1, 2, 3].includes(pitWanted))) {
	console.error('usage: node tools/districts.js <seed> [--shape L|rect|T|plus] [--height 6] [--seeds 2000] [--pit 1|2|3]');
	process.exit(1);
}

// A stand-in footprint for a shape, its size from the seed, in blocks: an outline as js/room.js's
// (w, d, has(x,y)), in the room's frame, sized as its shapes are (any number of blocks).
function footprint(shape, seed) {
	const r = new vox.Random.PseudoGenerator();
	r.seed(seed * 7919 + 13);	// not the districts' own sequence, which seeds with the seed itself
	let w, d, keep;
	if (shape == 'rect') { w = r.intRange(9, 22); d = r.intRange(9, 22); keep = () => true; }
	if (shape == 'L') { const a = r.intRange(6, 13), b = r.intRange(6, 13); w = a + r.intRange(6, 13); d = b + r.intRange(6, 13); keep = (x, y) => x < a || y >= d - b; }
	if (shape == 'T') { const a = 9, k = r.intRange(3, 9), st = r.intRange(3, 12); w = a + 2 * k; d = st + a; keep = (x, y) => y >= st || (x >= k && x < k + a); }
	if (shape == 'plus') { const a = 9, k = r.intRange(3, 9); w = d = a + 2 * k; keep = (x, y) => (x >= k && x < k + a) || (y >= k && y < k + a); }
	return { w, d, has: (x, y) => x >= 0 && y >= 0 && x < w && y < d && keep(x, y) };
}

// Two sockets (door spots, js/room.js: the floor's block inside the doorway): the entry, mid-south
// (the room's frame puts it there), and an exit mid-north.
function sockets(o) {
	const row = (y) => { const xs = []; for (let x = 0; x < o.w; x++) if (o.has(x, y)) xs.push(x); return xs; };
	const s = row(0), n = row(o.d - 1);
	return [{ x: s[s.length >> 1], y: 0, dir: 2 }, { x: n[n.length >> 1], y: o.d - 1, dir: 0 }];
}

// A room's plan, its sockets checked: each stands at its district's edge (a pit's outline is at 0).
function plan(s) {
	const c = footprint(shape, s), k = sockets(c);
	const p = vox.planDistricts(c, s, height, { sockets: k });
	for (const q of k) {
		const h = p.socketHeight(q.x, q.y, q.dir), dist = p.districts.find(d => d.blocks.some(e => e[0] == q.x && e[1] == q.y));
		if (h != dist.edge) throw new Error(`socket ${q.x},${q.y} is at ${h}, off its district's edge ${dist.edge}`);
	}
	if (p.districts.filter(d => d.floor).length != 1) throw new Error('no one district was forced to the room\'s floor');
	return { p: p, socks: k };
}

let shown = seed;
if (pitWanted !== null) {
	while (!plan(shown).p.districts.some(d => d.pit == pitWanted)) {
		shown += 1;
		if (shown > seed + 100000) throw new Error(`no ${shape} room from seed ${seed} on has a pit ${pitWanted} deep in 100000 seeds`);
	}
}
const { p: shownPlan, socks } = plan(shown);
console.log(`${shape} room, seed ${shown}, ${height} high: ${shownPlan.districts.length} districts${shownPlan.tries > 1 ? `, on attempt ${shownPlan.tries}` : ''}`);
console.log(shownPlan.text());
console.log('sockets: ' + socks.map(k => `block ${k.x},${k.y} ${['north', 'east', 'south', 'west'][k.dir]} at ${shownPlan.socketHeight(k.x, k.y, k.dir)}`).join('; '));
console.log('marks: . level, 1 2 3 raised, a b c sunken 1 2 3, arrows a stair\'s way up (north is up)\n');

const heights = {}, counts = {}, kinds = {}, pits = {};	// pits[drawn][got]: rimmed sunken draws, not forced to the floor
let districts = 0, broke = 0, retried = 0, rimmed = 0, plain = 0;
const t0 = Date.now();
for (let s = 1; s <= runs; s++) {
	let p;
	try { p = plan(s).p; }
	catch (e) { broke += 1; if (broke <= 3) console.log(`seed ${s}: ${e.message}`); continue; }
	if (p.tries > 1) retried += 1;
	counts[p.districts.length] = (counts[p.districts.length] || 0) + 1;
	for (const d of p.districts) {
		heights[d.height] = (heights[d.height] || 0) + 1; districts += 1;
		if (d.drawn < 0 && !d.floor) {
			if (!d.rimmed) { plain += 1; if (d.height != d.drawn) throw new Error(`seed ${s}: plain sunken district ${d.name} is at ${d.height}, not its drawn ${d.drawn}`); continue; }
			rimmed += 1;
			const g = pits[-d.drawn] = pits[-d.drawn] || {}; g[d.pit] = (g[d.pit] || 0) + 1;
		}
	}
	for (const st of p.stairs) kinds[st.kind] = (kinds[st.kind] || 0) + 1;
	for (const j of p.joins) if (typeof j.how == 'string') kinds[j.how] = (kinds[j.how] || 0) + 1;
}
const pct = (n, of) => (100 * n / of).toFixed(1).padStart(5) + '%';
const want = vox.DistrictHeightShares();
console.log(`over ${runs} ${shape} rooms (${Date.now() - t0} ms): heights of ${districts} districts, drawn against Poisson λ=${vox.DistrictLambda}`);
for (let h = -3; h <= 3; h++) console.log(`  ${(h > 0 ? '+' + h : String(h)).padStart(2)}  ${pct(heights[h] || 0, districts)}   (the draw: ${pct(want[h], 1)})`);
console.log(`  sunken draws (not forced to the floor): ${rimmed + plain}, rimmed ${pct(rimmed, rimmed + plain).trim()}, plain ${pct(plain, rimmed + plain).trim()} (each plain one at its drawn depth)`);
for (let k = 1; k <= 3; k++) {
	const g = pits[k] || {}, n = Object.values(g).reduce((a, b) => a + b, 0);
	console.log(`  rimmed, drew -${k} (${n}): ` + (n ? [0, 1, 2, 3].filter(j => j <= k).map(j => `${j ? 'pit ' + j : 'flat'} ${pct(g[j] || 0, n).trim()}`).join(', ') : 'none'));
}
console.log('  districts per room: ' + Object.keys(counts).sort().map(n => `${n}: ${pct(counts[n], runs - broke).trim()}`).join(', '));
console.log('  joins and stairs: ' + Object.keys(kinds).sort().map(k => `${k} ${kinds[k]}`).join(', '));
console.log(`  redrawn after a failed attempt: ${retried}; threw: ${broke}`);
process.exit(broke ? 1 : 0);
