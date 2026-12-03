#!/usr/bin/env node
// The blu laying out a whole ordinary dungeon, with 2D stand-ins for rooms (js/bluLayout.js;
// design.md, The room ↔ layout contract): prints each seed's plan from above, the rooms' offers and
// placements, the halls, every feedback adjustment, and the measures. No browser, no 3D.
//
//   node tools/blulayout.js <seed ...> [--plan crypt]   (default seed 1; plans: crypt sewer cistern cave mines)
//   node tools/blulayout.js --test [n]                   n seeds (default 50) of every plan; counts and breaks
//
// Exits 1 if any layout broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'story.js', 'bluLayout.js']);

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
		try { console.log(new vox.BluLayout(seed, planName).build().text()); }
		catch (e) { broke++; console.log(`seed ${seed} ${planName}: BROKE: ${e.message}`); }
		console.log();
	}
	process.exit(broke ? 1 : 0);
}

const t0 = Date.now();
let built = 0, broke = 0;
const totals = {};
for (const plan of Object.keys(vox.BluThemes)) {
	const t = totals[plan] = { built: 0, broke: 0, shifts: 0, deepest: 0, climbLonger: 0, pushed: 0, offSpine: 0, hallUnits: 0, turns: 0, stairs: 0, loggiaIn: 0, balconyIn: 0, loggias: 0, balconies: 0, lengths: [], over: [0, 0, 0], heights: [] };
	for (let seed = 1; seed <= testN; seed++) {
		try {
			const bl = new vox.BluLayout(seed, plan).build();
			built++; t.built++;
			const m = bl.measures;
			t.shifts += m.shifts; t.deepest = Math.min(t.deepest, m.deepest); t.hallUnits += m.hallUnits; t.turns += m.turns; t.stairs += m.stairs; t.loggiaIn += m.loggiaArrivals; t.balconyIn += m.balconyArrivals;
			t.climbLonger += m.climbLonger; t.pushed += m.pushed; t.offSpine += m.offSpine; t.lengths.push(...m.hallLengths);
			// Loggias and balconies (b24) over their lowest (b16: the minimum plus 0 to 2, by seed), and their heights.
			for (const room of bl.rooms) for (const s of room.spots) if (vox.BluUpTheWall(s)) { t.over[s.over]++; t.heights.push(s.height); if (s.kind == 'balcony') t.balconies++; else t.loggias++; }
		} catch (e) {
			broke++; t.broke++;
			console.log(`${plan} seed ${seed}: BROKE: ${e.message.split('\n')[0]}`);
		}
	}
	const n = t.built || 1;
	console.log(`${plan.padEnd(8)} ${t.built} built, ${t.broke} broke; per dungeon: rooms shifted ${(t.shifts / n).toFixed(2)}, deepest floor ${t.deepest}, laid longer for a climb ${(t.climbLonger / n).toFixed(2)}, to clear ${(t.pushed / n).toFixed(2)}, off the spine ${(t.offSpine / n).toFixed(2)}, hall units ${(t.hallUnits / n).toFixed(1)}, turns ${(t.turns / n).toFixed(1)}, stairs ${(t.stairs / n).toFixed(1)}, arrivals on a loggia ${(t.loggiaIn / n).toFixed(2)}, on a balcony ${(t.balconyIn / n).toFixed(2)}`);
	// Hall lengths between the rooms' walls, in blocks (u3; b11's were units: short 1 to 5, long 6 or more,
	// each drawn unit 3 blocks plus 0 to 2 more): none (0), short (1 to 17), long (18 or more).
	const L = t.lengths.sort((a, b) => a - b), pct = (f) => `${Math.round(100 * L.filter(f).length / (L.length || 1))}%`;
	if (L.length) console.log(`${''.padEnd(8)} halls (likes ${vox.BluThemes[plan].halls}): ${L.length}, none ${pct(x => x == 0)}, short ${pct(x => x >= 1 && x <= 17)}, long ${pct(x => x >= 18)}; median ${L[L.length >> 1]} blocks, longest ${L[L.length - 1]} blocks`);
	const H = t.heights, hist = {};
	for (const h of H) hist[h] = (hist[h] || 0) + 1;
	if (H.length) console.log(`${''.padEnd(8)} up the wall: ${H.length}, loggias ${t.loggias}, balconies ${t.balconies} (${Math.round(100 * t.balconies / H.length)}%); over their lowest +0 ${t.over[0]}, +1 ${t.over[1]}, +2 ${t.over[2]}; heights ${Object.keys(hist).sort((a, b) => a - b).map(h => `${h}:${hist[h]}`).join(' ')}`);
}
console.log(`${built} laid out, ${broke} broke, in ${Date.now() - t0} ms`);
process.exit(broke ? 1 : 0);
