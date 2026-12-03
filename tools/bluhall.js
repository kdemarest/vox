#!/usr/bin/env node
// Builds halls as pieces from stand-in routes (js/bluHall.js, the blu's step 2; design.md,
// Blueprint) and prints each: its summary, its spots and trap sites, a plan from above, a long
// section unrolled along its middle, and a slice through each floor's walking space.
//
//   node tools/bluhall.js <seed> [--theme X]   X: crypt, sewer, cistern, cave, mines (default: crypt,
//                                              and cave for the natural route)
//   node tools/bluhall.js --test [n]           builds every route in every theme, worked and natural,
//                                              for seeds 1..n (default 20); prints only failures
//
// Exits 1 if any broke.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'story.js', 'room.js', 'dress.js', 'carve.js', 'bluHall.js']);
const { Mat, MatName, isOpen } = vox.CarveParts;

const args = process.argv.slice(2);
const themeAt = args.indexOf('--theme');
const theme = themeAt >= 0 ? args[themeAt + 1] : null;
const testAt = args.indexOf('--test');
const usage = 'usage: node tools/bluhall.js <seed> [--theme X] | --test [n]';

// A route from moves (N E S W, a unit each) out of unit 0,0: its ends face into the rooms, the
// first back against the first move, the last on along the last.
const Way = { N: 0, E: 1, S: 2, W: 3 };
const Step = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function route(id, moves, feet0, feet1, extra) {
	const units = [{ x: 0, y: 0 }];
	for (const m of moves) { const [dx, dy] = Step[Way[m]], p = units[units.length - 1]; units.push({ x: p.x + dx, y: p.y + dy }); }
	const first = Way[moves[0]], last = Way[moves[moves.length - 1]];
	return Object.assign({ id, units, ends: [{ into: (first + 2) % 4, feet: feet0, room: 'R1' }, { into: last, feet: feet1, room: 'R2' }] }, extra);
}
const Routes = [
	{ name: 'straight', worked: true, route: route('straight', 'EEEEEEE', 0, 0) },
	{ name: 'turning', worked: true, route: route('turning', 'EEENNNEE', 0, 0) },
	{ name: 'climbing 7 (after a room placed 4 lower)', worked: true, route: route('climbing', 'EEEEEENNN', 0, 7) },
	// Steep: 12 blocks in five straight units, so two stairs run in a row and a landing is 2 (h5, h8).
	{ name: 'steep, climbing 12 in a short straight', worked: true, route: route('steep', 'EEEEEE', 0, 12) },
	{ name: 'long natural, falling 4', worked: false, route: route('natural', 'EEEENNEEEESSEEE', 0, -4, { role: 'spur' }) },
	// A long straight hall that insists on a loggia, a balcony, a stub and alcoves (BluHall's want):
	// each kind shows on every seed, its variety by the seed.
	{ name: 'add-ons (a loggia, a balcony, a stub, alcoves)', worked: true, route: route('addons', 'EEEEEEEEEEEEEEEEEEEEEEEEEEEEEE', 0, 0), want: { loggia: true, balcony: true, stub: true, alcoves: true } },
];

const Char = { VOID: ' ', OPEN: '.', FLOOR: ',', WALL: '#', CEILING: '-', STEP: '/', COLUMN: 'O', CAPITAL: 'o', WATER: '~', ARCH: 'T', BRIDGE: '=', RUBBLE: '%',
	SLAB: '_', BONES: 'b', SKULL: 'b', SHROUD: 'b', CANDLE: '*', SCONCE: '*', TORCH: '*', BRAZIER: '*', FLAME: '*', SPENT: '+', COLD: '+', FLOOR_TORCH: '!' };
const ch = (m) => Char[MatName[m]] || '?';
const Height = '0123456789abcdefghijklmnopqrstuvwxyz';

function show(h) {
	const p = h.piece, a = p.at, u = h.units, f = h.forms;
	const count = (k) => f.filter(x => x[k] && (!Array.isArray(x[k]) || x[k].length)).length;
	const lines = [];
	lines.push(`${h.id} (${h.theme}, ${h.kind}): ${u.length} units, ${u[0].feet} to ${u[u.length - 1].feet} blocks in ${h.stairs} stairs [${u.filter(x => x.rise).map(x => x.rise).join(' ')}], flights ${h.flights.join(' ') || '-'}, holds up to ${h.capacity}; piece ${p.w}×${p.d}×${p.h} at (${a.x},${a.y},${a.z})`);
	const sz = h.size;
	lines.push(`  clear width ${sz.width ? sz.width.join('..') : '-'}, height ${sz.height ? sz.height.join('..') : '-'}; forms: ${['wide', 'colonnade', 'tall', 'arch', 'set', 'pit', 'water', 'rough'].map(k => `${k} ${count(k)}`).join(', ')}`);
	lines.push(`  ${h.dress.lights.length} lights, ${h.niches.length} niches, ${h.dress.crawls.length} squeezes, ${h.posts.length - h.postsLeft} timber posts, ${h.sealed} sealed, ${h.walked} places walked${h.unlit.length ? '; unlit: ' + h.unlit.join('; ') : ''}`);
	for (const ad of h.addons) lines.push(`  ${ad.kind} at unit ${ad.unit}, facing ${ad.sides.map(x => 'NESW'[x]).join(' and ')}: ${ad.what}; reach (${ad.reach})`);
	for (const dc of h.decor) lines.push(`  decor site ${dc.site}: unit ${dc.unit} at (${dc.at}): ${dc.why}`);
	for (const s of h.spots) lines.push(`  spot ${s.end}: into ${s.room} facing ${'NESW'[s.into]}, feet ${s.feet}, ${s.rough ? 'rough opening' : 'doorway with lips and lintel'}${s.main ? ', main' : ''}, landing ${s.landing}, door at (${s.door}), ${s.frame.length} frame blocks`);
	for (const t of h.traps) {
		if (!t.plates && !t.nozzle && !t.button) throw new Error(`bluhall.js: ${h.id}'s trap site ${t.site} has no plates, nozzle or button (js/bluHall.js, trapSites)`);
		const where = t.plates ? `plates ${t.plates.map(b => '(' + b + ')').join(' ')}` : t.nozzle ? `nozzle (${t.nozzle}) facing (${t.face})` : `button (${t.button}), walls (${t.walls[0]}) or (${t.walls[1]})`;
		lines.push(`  trap site ${t.site} [${t.kinds.join(', ')}]: ${t.why}: ${where}`);
	}
	// Marks over the plan: doors, niches and trap sites.
	const mark = new Map(), put = (x, y, c) => mark.set(x + ',' + y, c);
	for (const s of h.spots) put(s.door[0], s.door[1], 'D');
	for (let x = 0; x < p.w; x++) for (let y = 0; y < p.d; y++) for (let z = 0; z < p.h; z++) {
		const name = MatName[p.get(x, y, z)];
		if (name.startsWith('LADDER_')) put(x, y, 'L');
		else if (name == 'DOOR' || name.startsWith('PLAIN_DOOR')) put(x, y, 'd');
	}
	for (const n of h.niches) for (const b of n.blocks) put(b[0], b[1], 'n');
	for (const t of h.traps) {
		if (t.plates) for (const b of t.plates) put(b[0], b[1], 'g');
		if (t.nozzle) put(t.nozzle[0], t.nozzle[1], 'f');
		if (t.button) { put(t.button[0], t.button[1], 's'); for (const b of t.walls) put(b[0], b[1], 'S'); }
	}
	const stand = (x, y, z) => isOpen(p.get(x, y, z)) && z > 0 && !isOpen(p.get(x, y, z - 1));
	const base = Math.min(...u.map(x => x.feet)) - a.z - 2;	// a pit's floor reads 0
	lines.push(`  plan (north up; floor height from ${base + a.z}: 0-9a-z; ~ water, O column, # rock, D door, n niche, L ladder, d stub's door; trap sites: g gout plate, f shooter nozzle, s spear button, S spear wall):`);
	for (let y = p.d - 1; y >= 0; y--) {
		let row = '';
		for (let x = 0; x < p.w; x++) {
			if (mark.has(x + ',' + y)) { row += mark.get(x + ',' + y); continue; }
			let top = -1, any = false, column = false;
			for (let z = 0; z < p.h; z++) {
				const m = p.get(x, y, z);
				if (m != Mat.VOID) any = true;
				if (m == Mat.COLUMN) column = true;
				if (stand(x, y, z)) top = z;
			}
			row += column ? 'O' : top >= 0 ? (p.get(x, y, top) == Mat.WATER ? '~' : Height[top - base] || '?') : any ? '#' : ' ';
		}
		lines.push('    ' + row.replace(/\s+$/, ''));
	}
	// The long section: each unit's three blocks along its middle line, the way one walks it.
	const cols = [];
	u.forEach((q, k) => {
		const din = k ? h.dirOf(k) : (h.route.ends[0].into + 2) % 4, dout = k < u.length - 1 ? h.dirOf(k + 1) : h.route.ends[1].into;
		const mx = q.x * 3 + 1 - a.x, my = q.y * 3 + 1 - a.y, I = Step[din], O = Step[dout];
		cols.push([mx - I[0], my - I[1]], [mx, my], [mx + O[0], my + O[1]]);
	});
	let lo = p.h, hi = 0;
	for (const [x, y] of cols) for (let z = 0; z < p.h; z++) if (p.get(x, y, z) != Mat.VOID) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
	lines.push(`  long section along its middle, start to end (z ${hi + a.z} down to ${lo + a.z}; . air, , floor, - ceiling, # wall, / step, T arch or timber, = bridge, % rubble, ~ water, * light, ! floor torch):`);
	for (let z = hi; z >= lo; z--) lines.push('    ' + cols.map(([x, y]) => ch(p.get(x, y, z))).join(''));
	// A slice through each floor's walking space, a block over its feet.
	const balconies = h.addons.filter(x => x.kind == 'loggia' || x.kind == 'balcony').map(x => x.reach[2] + a.z);
	for (const feet of [...new Set(u.filter(q => !q.rise).map(q => q.feet).concat(balconies))].sort((x, y) => x - y)) {
		const z = feet + 1 - a.z;
		lines.push(`  slice at z ${feet + 1} (a block over feet ${feet}; b bones in a niche, O column, * light):`);
		for (let y = p.d - 1; y >= 0; y--) {
			let row = '';
			for (let x = 0; x < p.w; x++) row += ch(p.get(x, y, z));
			if (row.trim()) lines.push('    ' + row.replace(/\s+$/, ''));
		}
	}
	return lines.join('\n');
}

const build = (r, seed, th) => new vox.BluHall(r.route, { theme: th, seed, worked: r.worked, want: r.want }).build();

if (testAt >= 0) {
	const n = Number(args[testAt + 1] || 20);
	if (!Number.isInteger(n)) { console.error(usage); process.exit(1); }
	let built = 0, broke = 0;
	const kinds = {};	// each add-on variety, and how many built
	const tally = (k) => { kinds[k] = (kinds[k] || 0) + 1; };
	const landings = {}, flights = {}, doorways = {};	// each climbing hall's doorway landings (h8), each flight's stair units in a row (h5), doorways by kinds (h6)
	const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
	for (let seed = 1; seed <= n; seed++) for (const th of Object.keys(vox.DressThemes)) for (const r of Routes) for (const worked of [true, false]) {
		try {
			// On odd seeds the far room is of the other kind than the hall, so both of h6's mixes are built.
			const ends = [r.route.ends[0], Object.assign({}, r.route.ends[1], seed % 2 ? { natural: worked } : {})];
			const h = build({ route: Object.assign({}, r.route, { ends }), worked, want: r.want }, seed, th); built++;
			for (const s of h.spots) {
				if (h.stairs) add(landings, s.landing >= 5 ? '5+' : String(s.landing));
				add(doorways, `${worked ? 'worked' : 'natural'} hall, ${s.natural ? 'natural' : 'worked'} room: ${s.rough ? 'rough' : 'framed'}`);
			}
			for (const f of h.flights) add(flights, f);
			for (const ad of h.addons) {
				if (ad.kind == 'alcoves') tally('alcoves: ' + ad.what.split(',')[0]);
				if (ad.kind == 'stub') { tally('stub: ' + ad.join + (ad.join == 'doorway' ? ' ' + ad.what.match(/(\d) across/)[1] + ' across' : '')); if (ad.passage) tally('stub: after a passage'); }
				if (ad.kind == 'loggia' || ad.kind == 'balcony') { tally(ad.kind + ': ' + (ad.access == 'ladder' ? 'ladder' : `stair ${ad.stairWidth} wide, ${ad.shape}`)); tally(`${ad.kind}, all`); if (!r.want) tally(`${ad.kind}, by chance (not insisted on)`); }
			}
		}
		catch (e) { broke++; console.log(`seed ${seed} ${th} ${r.name} ${worked ? 'worked' : 'natural'}: ${e.message}`); }
	}
	console.log(Object.keys(kinds).sort().map(k => `  ${k}: ${kinds[k]}`).join('\n'));
	const line = (o) => Object.keys(o).sort().map(k => `${k}: ${o[k]}`).join(', ');
	console.log(`  landings, level blocks past a doorway before the first step, in halls that climb (h8): ${line(landings)}`);
	console.log(`  flights, stair units in a row (h5): ${line(flights)}`);
	console.log(`  doorways (h6): ${line(doorways)}`);
	console.log(`${built} built, ${broke} broke`);
	process.exit(broke ? 1 : 0);
}

const seed = Number(args.find((x, i) => !x.startsWith('--') && (themeAt < 0 || i != themeAt + 1)));
if (!Number.isInteger(seed)) { console.error(usage); process.exit(1); }
let broke = 0;
for (const r of Routes) {
	const th = theme || (r.worked ? 'crypt' : 'cave');
	console.log(`== ${r.name}`);
	try { console.log(show(build(r, seed, th))); }
	catch (e) { broke++; console.log(`BROKE: ${e.stack}`); }
	console.log('');
}
process.exit(broke ? 1 : 0);
