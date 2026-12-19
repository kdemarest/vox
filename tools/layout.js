#!/usr/bin/env node
// Prints vox dungeons layer by layer, with no browser and no 3D (design.md): the story
// (js/story.js), the layout of rooms and halls laid out by the blu (js/bluLayout.js), each
// room's interior (js/room.js), its dressing (js/dress.js), and the blocks (js/carve.js), walked
// by the player's rules.
// map.html draws them from above; index.html is the game.
//
//   node tools/layout.js [seed ...] [--plan crypt]   each seed's story, layout and rooms (default: 1 2 3);
//                                                    plans: crypt, sewer, cistern, cave, deephall (StoryPlans, js/story.js)
//   node tools/layout.js [seed ...] --rooms           and each room drawn in text, in its own frame:
//                                                    # wall, . floor, : raised, / stair, + path,
//                                                    O column, D dais, = balcony above, I pilaster, d door,
//                                                    v chasm, ~ pool
//   node tools/layout.js [seed ...] --blocks          and the blocks, sealed, lit and walked
//   node tools/layout.js [seed ...] --dilapidated     the dungeon fallen into ruin (StoryPlans, js/story.js)
//   node tools/layout.js [seed ...] --traps <level>   the theme's level of traps: none, low, medium, high (js/traps.js, Traps.chance)
//   node tools/layout.js [seed ...] --chasm --river   --blocks with a chasm and a river, whatever the seed rolls
//                                                    (--no-chasm, --no-river: without; else as the seed rolls)
//   Every dungeon is laid out by the blu (js/bluLayout.js: the straight spine, real rooms with their
//   districts, halls as pieces (js/hall.js) with their add-ons, the chasm and the river cut into its
//   blocks), the only layout since 3 Dec 2026 (u2: the old grid layout, --layout old, was deleted).
//   node tools/layout.js --test [count]              builds count seeds (default 10, a spot test; 100 before
//                                                    calling a step done) of each of five crypt shapes and each
//                                                    other theme, every one with a chasm and a river, and says how
//                                                    many pass the walk check, the failures by cause, and each
//                                                    one's hall add-ons, traps placed, rooms' districts (counts,
//                                                    heights, pits, stairs, doors by height), chasms and rivers;
//                                                    then breaks them on purpose to show the checks catch each break
//                                                    (on every core, holding Termux's wake lock meanwhile)
//
// Exits 1 if anything fails.

const voxload = require('./voxload.js');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'dress.js', 'carve.js', 'hall.js', 'decor.js', 'rift.js', 'river.js', 'itemKinds.js', 'traps.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js']);

const args = process.argv.slice(2);
let planName = 'crypt';
let test = false, drawRooms = false, blocks = false, ruined = false, trapLevel = null;
const said = {};	// --chasm, --river (or --no-): said, not rolled (js/carve.js); the test always builds both
const nums = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') planName = args[++i];
	else if (args[i] === '--test') test = true;
	else if (args[i] === '--rooms') drawRooms = true;
	else if (args[i] === '--blocks') blocks = true;
	else if (args[i] === '--dilapidated') ruined = true;
	else if (args[i] === '--traps') trapLevel = args[++i];
	else if (args[i] === '--layout') throw new Error('layout.js: --layout: the old grid layout was deleted on 3 Dec 2026 (u2); every dungeon is laid out by the blu');
	else if (/^--(no-)?(chasm|river)$/.test(args[i])) { const m = args[i].match(/^--(no-)?(chasm|river)$/); said[m[2]] = !m[1]; }
	else if (/^-?\d+$/.test(args[i])) nums.push(parseInt(args[i], 10));
	else throw new Error(`layout.js: unknown argument "${args[i]}"`);
}
const storyPlan = Object.assign({}, vox.StoryPlans[planName], ruined ? { dilapidated: true } : {}, trapLevel !== null ? { traps: trapLevel } : {});
const layoutPlan = vox.LayoutPlans[planName];
if (!storyPlan || !layoutPlan) throw new Error(`layout.js: plan "${planName}" must be in both StoryPlans (js/story.js) and LayoutPlans (js/bluLayout.js)`);

// The blu lays out the story with real rooms (js/bluLayout.js, asLayout), in the old grid layout's shape.
const lay = (seed, sp = storyPlan, lp = layoutPlan) => vox.layDungeon(new vox.Story(seed, sp, vox.Tables.forArea({ organizer: 'blu', areaKind: lp.name, seed, depth: vox.Depths.play })).build(), lp.name);
const dungeon = (seed, sp = storyPlan, lp = layoutPlan) => { const i = new vox.Interiors(lay(seed, sp, lp)).build(); new vox.Dressing(i).build(); return i; };
// The test builds every dungeon with both meta features (js/carve.js rolls each for a fifth of
// dungeons in the game), so they are always tested; the break tests build without them, unless a
// break needs the chasm, so a river doesn't carry the walk check round what they break.
const both = { chasm: true, river: true }, neither = { chasm: false, river: false };
// Composed, as the game does (js/compose.js): the same story, layout, rooms and dressing as dungeon's, then the Finish.
const carve = (seed, sp = storyPlan, lp = layoutPlan, meta = both) => vox.Compose.area({ organizer: 'blu', areaKind: lp.name, seed, depth: vox.Depths.play, storyPlan: sp }, meta).carving;

if (!test) {
	for (const seed of nums.length ? nums : [1, 2, 3]) {
		const rooms = dungeon(seed);
		const layout = rooms.layout;
		console.log(layout.story.text());
		console.log(layout.text());
		console.log(rooms.text());
		console.log(rooms.dressed.text());
		if (blocks) console.log(carve(seed, storyPlan, layoutPlan, said).text());
		if (drawRooms) {
			for (const id in layout.rooms) {
				console.log(`\n  ${id} (${layout.rooms[id].plan.text})`);
				for (const row of rooms.ascii(layout.rooms[id])) console.log('    ' + row);
			}
		}
		console.log();
	}
	process.exit(0);
}

const count = nums[0] || 10;	// a spot test by default; --test 100 before calling a step done (Ken, 29 Nov 2026)

// The test holds Termux's wake lock while it runs, and lets it go when done (Ken, 29 Nov 2026). Battery
// Unrestricted doesn't keep the CPU awake with the screen off: a full run once took 10 minutes for 3
// minutes of work. Letting go also drops a wake lock Ken held himself; he agreed to that.
// Off Termux there is no wake lock to take, and none needed.
if (isMainThread && process.env.TERMUX_VERSION) {
	const { spawnSync } = require('child_process');
	const wake = (cmd) => {
		const r = spawnSync(cmd, [], { encoding: 'utf8' });
		if (r.error || r.status !== 0) throw new Error(`layout.js: ${cmd} failed (${r.error ? r.error.message : 'exit ' + r.status + ' ' + r.stderr}) (termux-tools)`);
	};
	wake('termux-wake-lock');
	process.on('exit', () => wake('termux-wake-unlock'));
}
// Each shape: a story plan and the layout plan its theme lays out with.
const shapes = {
	crypt: [storyPlan, layoutPlan],
	long: [Object.assign({}, storyPlan, { pacing: 'EEMERMEHRH', keyLocks: 3, treasureSpurs: 2 }), layoutPlan],
	short: [Object.assign({}, storyPlan, { pacing: 'MH', keyLocks: 1 }), layoutPlan],
	deep: [Object.assign({}, storyPlan, { pacing: 'EEEEEEEEH', descend: 100, climb: 0 }), layoutPlan],
	ruined: [Object.assign({}, storyPlan, { pacing: 'EMRMH', keyLocks: 2, treasureSpurs: 1, dilapidated: true }), layoutPlan],
};
// The blu's themes, those LayoutPlans has (js/bluLayout.js): the mines are organizeMine's since 10 Dec 2026, checked by
// tools/mine.js, and a theme the blu lays out has a story plan, or it's a loud error.
const bluThemes = Object.keys(vox.LayoutPlans);
for (const theme of bluThemes) if (!vox.StoryPlans[theme]) throw new Error(`layout.js: LayoutPlans.${theme} has no StoryPlans.${theme} (js/story.js)`);
for (const theme of bluThemes) if (theme !== planName) shapes[theme] = [vox.StoryPlans[theme], vox.LayoutPlans[theme]];
// One seed of one shape, built and summed up: what the test reports of it.
const runSeed = (name, seed) => {
	const [shape, lp] = shapes[name];
	try {
		const t0 = Date.now();
		const carving = carve(seed, shape, lp);
		const ms = Date.now() - t0;	// the whole area composed (its layers no longer time themselves)
		const rooms = carving.interiors;
		const layout = rooms.layout;
		const r = { name, seed, backtracks: layout.backtracks, homeHall: layout.halls[layout.story.home.hall.id].line.length, ms, kinds: {}, purposes: {}, held: {}, dropped: {} };
		const tally = (o, k) => { o[k] = (o[k] || 0) + 1; };
		for (const id in layout.rooms) {
			const room = layout.rooms[id];
			tally(r.kinds, room.plan.program.shape + (room.plan.program.recipe ? ' ' + room.plan.program.recipe : ''));
			tally(r.purposes, room.plan.program.purpose);
			for (const t of room.inside.taken) tally(r.held, t.feature);
			for (const d of room.inside.dropped) tally(r.dropped, d.feature);
		}
		// The chasm and the river (js/rift.js, js/river.js): the rooms each crosses, and the river's end.
		r.meta = { chasmRooms: carving.rift ? carving.rift.rooms.length : 0, vined: carving.rift ? carving.rift.vined.length : 0, riverRooms: carving.river && carving.river.stats ? carving.river.stats.rooms.length : 0, rv: carving.river && carving.river.stats && carving.river.stats.rv ? 1 : 0 };
		// The hall pieces (js/hall.js): their add-ons by kind, and the traps placed, by kind.
		{
			r.addons = {}; r.traps = {};
			for (const id in carving.hallPieces) for (const a of carving.hallPieces[id].addons) tally(r.addons, a.kind);
			for (const t of carving.trapSites) tally(r.traps, t.kind + (/^S?H\d+'s /.test(t.why) ? ' (hall piece)' : ''));	// a hall piece's sites say their hall first (js/traps.js, pieceSites)
			// Its rooms' districts (js/roomDistricts.js; migration step 3): rooms with them and without
			// (a plan with levels of its own), districts by height, sunken ones by kind, stairs by kind,
			// doors by height, and the redraws a defining feature asked for.
			// Flat rooms get districts by chance (their theme's times their floor area's): those that rolled
			// none are counted apart from those with levels of their own, with each flat room's area and chance.
			r.dist = { rooms: 0, plain: 0, chanceless: 0, districts: 0, heights: {}, sunk: {}, stairs: {}, doors: {}, redraws: 0, chances: [] };
			for (const id in layout.rooms) {
				const room = layout.rooms[id], ds = room.plan.districts;
				const offer = layout.bluLayout.rooms.find((o) => o.id == id);
				if (offer.flat) r.dist.chances.push([offer.area, offer.districtChance, offer.districted]);
				if (!ds) { if (offer.flat) r.dist.chanceless++; else r.dist.plain++; continue; }
				r.dist.rooms++;
				for (const s of ds.districts) {
					r.dist.districts++;
					tally(r.dist.heights, s.height);
					if (s.height < 0 || s.rimmed) tally(r.dist.sunk, s.pit ? 'pit ' + s.pit : s.rimmed ? 'rimmed, too small to sink' : 'plain');
				}
				for (const st of ds.stairs) tally(r.dist.stairs, st.kind);
				for (const d of room.doors) tally(r.dist.doors, d.height);
				r.dist.redraws += offer.districtDraws - 1;
			}
		}
		return r;
	} catch (e) {
		return { name, seed, error: e.message };
	}
};

// The seeds are built on every core at once (Ken, 30 Nov 2026: the full run took 8 minutes on one
// core): each worker is this file again, building the seeds it is sent, the next as soon as it is
// free. A seed builds the same wherever it is built, so the report is the same as one core's.
if (!isMainThread) {
	parentPort.on('message', (job) => parentPort.postMessage(runSeed(job.name, job.seed)));
}
else {
	(async () => {
		const tAll = Date.now();
		const jobs = [];
		for (const name of Object.keys(shapes)) for (let seed = 1; seed <= count; seed++) jobs.push({ name, seed });
		const results = {};
		// availableParallelism, not cpus(): Android hides /proc/stat, so cpus() is empty there.
		const cores = Math.min(require('os').availableParallelism(), jobs.length);
		if (!(cores >= 1)) throw new Error(`layout.js: no cores to build on (os.availableParallelism() is ${require('os').availableParallelism()})`);
		await new Promise((resolve, reject) => {
			let next = 0, done = 0;
			for (let w = 0; w < cores; w++) {
				const worker = new Worker(__filename, { argv: args });
				const send = () => { if (next < jobs.length) worker.postMessage(jobs[next++]); else worker.terminate(); };
				worker.on('message', (r) => { results[r.name + ' ' + r.seed] = r; send(); if (++done === jobs.length) resolve(); });
				worker.on('error', (e) => reject(new Error(`layout.js: a test worker died: ${e.stack || e.message}`)));
				send();
			}
		});
		let failed = 0;
		const held = {}, dropped = {}, kinds = {}, purposes = {};
		const add = (to, from) => { for (const k in from) to[k] = (to[k] || 0) + from[k]; };
		for (const name of Object.keys(shapes)) {
			let backtracks = 0, homeHall = 0, worst = 0, worstSeed = 0, ms = [], work = 0;
			const addons = {}, traps = {};	// the hall pieces'
			const dist = { rooms: 0, plain: 0, chanceless: 0, districts: 0, heights: {}, sunk: {}, stairs: {}, doors: {}, redraws: 0, chances: [] };	// the rooms' districts
			const meta = { chasmRooms: 0, vined: 0, riverRooms: 0, rv: 0 };	// the chasm's and the river's
			for (let seed = 1; seed <= count; seed++) {
				const r = results[name + ' ' + seed];
				if (r.error) {
					failed++;
					console.log(`FAILED ${name} seed ${seed}: ${r.error}`);
					continue;
				}
				backtracks += r.backtracks;
				homeHall += r.homeHall;
				if (r.ms > worst) { worst = r.ms; worstSeed = seed; }
				ms.push(r.ms);
				work += r.ms;
				add(kinds, r.kinds); add(purposes, r.purposes); add(held, r.held); add(dropped, r.dropped);
				add(addons, r.addons); add(traps, r.traps); add(meta, r.meta);
				for (const k of ['rooms', 'plain', 'chanceless', 'districts', 'redraws']) dist[k] += r.dist[k];
				dist.chances.push(...r.dist.chances);
				for (const k of ['heights', 'sunk', 'stairs', 'doors']) add(dist[k], r.dist[k]);
			}
			ms.sort((a, b) => a - b);
			console.log(`${name}: ${count} seeds, ${work} ms of work (median ${ms[ms.length >> 1]} ms, worst ${worst} ms, seed ${worstSeed}); ${backtracks} steps backed up in all; the way home's spur ${(homeHall / ms.length).toFixed(1)} blocks long on average`);
			console.log(`  chasm: ${meta.chasmRooms} rooms crossed (${(meta.chasmRooms / Math.max(1, ms.length)).toFixed(1)} a dungeon), ${meta.vined} columns of vines; river: ${meta.riverRooms} rooms crossed (${(meta.riverRooms / Math.max(1, ms.length)).toFixed(1)} a dungeon), RV at its end in ${meta.rv} of ${ms.length}`);
			console.log(`  hall pieces' add-ons: ${['alcoves', 'stub', 'loggia', 'balcony'].map((k) => `${k} ${addons[k] || 0}`).join(', ')}; traps placed: ${Object.entries(traps).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`);
			{
				const byKey = (o) => Object.entries(o).sort((a, b) => Number(a[0]) - Number(b[0]) || a[0].localeCompare(b[0])).map(([k, n]) => `${Number(k) > 0 ? '+' + k : k} ${n}`).join(', ');
				const all = dist.rooms + dist.chanceless + dist.plain;
				console.log(`  districts: ${dist.districts} in ${dist.rooms} of ${all} rooms, ${Math.round(100 * dist.rooms / Math.max(1, all))}% (${(dist.districts / Math.max(1, dist.rooms)).toFixed(1)} a room; ${dist.chanceless} flat rooms rolled none; ${dist.plain} rooms with levels of their own have none); heights ${byKey(dist.heights)}`);
				// The flat rooms' chance by floor area (blocks): rooms, mean chance and the share districted, a band at a time.
				const bands = [[0, 36], [37, 72], [73, 108], [109, 144], [145, 199], [200, 1e9]].map(([lo, hi]) => {
					const in_ = dist.chances.filter(([a]) => a >= lo && a <= hi);
					if (!in_.length) return null;
					const mean = in_.reduce((t, [, c]) => t + c, 0) / in_.length, got = in_.filter(([, , d]) => d).length;
					return `${hi > 1e8 ? lo + '+' : lo + '-' + hi} ${in_.length} rooms chance ${mean.toFixed(2)} got ${got}`;
				}).filter((b) => b);
				console.log(`    flat rooms by floor area: ${bands.join('; ')}`);
				console.log(`    sunken: ${byKey(dist.sunk)}; stairs: ${byKey(dist.stairs)}; doors by height: ${byKey(dist.doors)}; redrawn for a defining feature ${dist.redraws}`);
			}
		}
		console.log(`${jobs.length} dungeons in ${((Date.now() - tAll) / 1000).toFixed(1)} s on ${cores} cores`);
		console.log('rooms by shape and recipe: ' + Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', '));
		console.log('features held: ' + Object.entries(held).map(([k, n]) => `${k} ${n}`).join(', ') + '; dropped: ' + Object.entries(dropped).map(([k, n]) => `${k} ${n}`).join(', '));
		console.log('rooms by purpose: ' + Object.entries(purposes).map(([k, n]) => `${k} ${n}`).join(', '));
		for (const theme of bluThemes) {
			const twice = [0, 1].map(() => carve(42, vox.StoryPlans[theme], vox.LayoutPlans[theme], { lookAnyway: true }).text().replace(/\d+ ms/g, ''));	// a failed walk check is the other tests' to report; this only compares
			if (twice[0] !== twice[1]) { failed++; console.log(`NOT DETERMINISTIC: ${theme} seed 42 built two ways`); }
		}
		console.log('the same seed builds the same way, in every theme');
		// How many pass, and the failures by cause (the first line of each error, numbers taken out).
		const causes = {};
		for (const r of Object.values(results)) if (r.error) { const c = r.error.split('\n').slice(0, 2).join(' / ').replace(/-?\d+/g, 'N'); (causes[c] = causes[c] || []).push(`${r.name} ${r.seed}`); }
		console.log(`${jobs.length - failed} of ${jobs.length} pass`);
		for (const [c, list] of Object.entries(causes)) console.log(`  ${list.length}× ${c} (${list.join(', ')})`);
		runBreaks(failed);
	})().catch((e) => { console.error(e.stack); process.exit(1); });
}

// The breaks, once the seeds are built: each must make a check throw, naming the problem.
function runBreaks(failed) {
// Breaks: each must make a check throw, naming the problem.
const room = (l, id) => l.rooms[id];
// The layout's breaks, on the blu's layout (BluDungeon.check, js/bluLayout.js): the old grid layout's
// six (deleted in u2, 3 Dec 2026), each made on the blu's shape of the same thing.
const longHall = (l) => { const h = Object.values(l.halls).find((h) => h.line.length >= 9); if (!h) throw new Error('no hall of 9 blocks or more to break'); return h; };
const layoutBreaks = {
	'the way home\'s spur gone': (l) => { delete l.halls[l.story.home.hall.id]; delete l.rooms[l.story.home.end.id]; },
	'two rooms overlapping': (l) => { const r = room(l, l.story.mainRooms[1].id), e = room(l, l.story.entry.id); r.rects = e.rects.map((q) => q.slice()); r.has = e.has; r.z0 = e.z0; r.feet = e.feet; },
	'a hall with a gap': (l) => { longHall(l).line.splice(4, 1); },
	'a room at the wrong level': (l) => { const r = room(l, l.story.mainRooms[2].id); r.feet += 3; r.z0 += 1; },
	'a hall missing its door': (l) => { room(l, l.story.mainRooms[1].id).doors = []; },
	// The climax moved to just beside a hall's middle block, across it, at its floor (a 3 by 3 floor: the
	// blu's short halls leave no room for a whole room there that wouldn't land on another first; its
	// rects, design.md, Rooms in blocks), its middle 4 blocks across from the hall's: a block of rock.
	'a room moved beside a hall': (l) => {
		const r = room(l, l.story.climax.id), h = longHall(l), k = h.line.length >> 1, p = h.line[k], q = h.line[k - 1];
		const ax = q.y - p.y, ay = p.x - q.x;	// across the hall, a block
		const mx = p.x + 4 * ax, my = p.y + 4 * ay;
		r.rects = [[mx - 1, my - 1, mx + 2, my + 2]];
		r.has = (x, y) => x >= mx - 1 && x < mx + 2 && y >= my - 1 && y < my + 2;
		r.z0 = Math.floor(p.feet / 3); r.feet = p.feet;
	},
};
const interiorBreaks = {
	'a column on the path': (i) => { const r = room(i.layout, i.layout.story.mainRooms[1].id); const k = Object.keys(r.inside.path)[1]; r.inside.blocked[k] = true; },
	'half a mirrored pair': (i) => { for (const id in i.layout.rooms) { const t = i.layout.rooms[id].inside.taken.find((t) => t.feature === 'pilasters'); if (t) { t.sites.pop(); return; } } throw new Error('no pilasters to break'); },
	'a defining feature missing': (i) => { const r = room(i.layout, i.layout.story.climax.id); r.inside.taken = r.inside.taken.filter((t) => t.feature !== 'dais'); },
	// A block of floor off the path raised 3 (js/room.js, inside.floor): no one steps up to it.
	'floor cut off': (i) => { const r = room(i.layout, i.layout.story.climax.id), o = r.plan.outline; let at = null; for (const [x0, y0, x1, y1] of o.rects) for (let y = y0; y < y1 && !at; y++) for (let x = x0; x < x1 && !at; x++) if (!r.inside.path[x + ',' + y] && !r.inside.blocked[x + ',' + y]) at = [x, y]; const f = r.inside.floor.feet; r.inside.floor = Object.assign({}, r.inside.floor, { feet: (x, y) => f(x, y) + (x === at[0] && y === at[1] ? 3 : 0) }); },
};
const dressingBreaks = {
	'a treasure with no chest': (i) => { room(i.layout, i.layout.story.climax.id).dress.loot = []; },
	'a niche in a door': (i) => { for (const id in i.layout.rooms) { const r = i.layout.rooms[id], n = r.dress.niches[0]; if (n) { const d = r.inside.doors[0]; n.blocks = [[d.ix, d.iy]]; n.d = d.dir; return; } } throw new Error('no niche to break'); },
};
// Block breaks: a hole in the seal, a spur's hall walled up (a main hall would be too, but the
// spur's room is reached only by it), and the way home's teleporter and the way to town walled up.
const blockBreaks = {
	'the way home\'s teleporter walled up': (c) => { for (const [x, y, z] of c.home.blocks) c.grid.set(x, y, z, vox.Mat.WALL); },
	'the way to town walled up': (c) => { for (const [x, y, z] of c.townDoor.blocks) c.grid.set(x, y, z, vox.Mat.WALL); },
	'a hole in the seal': (c) => { const g = c.grid; g.forEach((x, y, z, m, i) => { if (m === vox.Mat.WALL && !c.holed && g.get(x, y, z + 1) === vox.Mat.WALL && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.get(x + dx, y + dy, z) === vox.Mat.OPEN)) { g.mat[i] = vox.Mat.VOID; c.holed = true; } }); },
	'a chasm one can\'t climb out of': (c) => { const g = c.grid; let n = 0; g.forEach((x, y, z, m, i) => { if (m === vox.Mat.CLIMB || m === vox.Mat.CLIMB_GLOW) { g.mat[i] = vox.Mat.WALL; n++; } }); if (!n) throw new Error('no climbable rock to break'); },
	'a hall pit with no rubble to climb out by': (c) => {
		let n = 0;
		for (const id in c.hallPieces) {
			const h = c.hallPieces[id];	// js/hall.js: its bays, each a pit's rows across 3
			for (const b of h.bays) if (b.form.pit) for (const r of b.rows) for (let o = -1; o <= 1; o++) {
				const [x, y] = h.at(r, 0, o), feet = h.line[r].feet;
				for (let z = feet - 4; z < feet; z++) if (c.grid.get(x, y, z) === vox.Mat.RUBBLE) { c.grid.set(x, y, z, vox.Mat.OPEN); n++; }
			}
		}
		if (!n) throw new Error('no hall pit to break');
	},
	'a spur walled up': (c) => { const p = c.layout.halls[c.story.beats.find((b) => b.kind === 'hall' && b.role === 'spur').id].line; const u = p[p.length >> 1]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let z = -1; z < 7; z++) if (c.grid.get(u.x + i, u.y + j, u.feet + z) === vox.Mat.OPEN) c.grid.set(u.x + i, u.y + j, u.feet + z, vox.Mat.WALL); },
};
let caught = 0, breaks = 0;
const tryBreak = (name, built, breakIt, check) => {
	breaks++;
	breakIt(built);
	try {
		check(built);
		console.log(`NOT CAUGHT: ${name}`);
	} catch (e) {
		caught++;
		console.log(`caught ${name}: ${e.message.split('\n')[1].trim()}${e.message.split('\n').length > 2 ? ' (and more)' : ''}`);
	}
};
for (const [name, breakIt] of Object.entries(layoutBreaks)) tryBreak(name, lay(7), breakIt, (l) => l.check());
// Seed 7, but a break that needs something seed 7 may lack (pilasters, a niche, a stair) takes the
// first seed that has it: seed 7 lost its pilasters with the ledges (1 Dec 2026) and its niches
// when seeding was scrambled (3 Dec 2026), and any layer's change can move them. None in 50 seeds
// is itself a failure.
const firstSeed = (what, has) => { for (const s of [7, ...Array.from({ length: 50 }, (_, k) => k + 1).filter((s) => s !== 7)]) if (has(dungeon(s))) return s; throw new Error(`no crypt seed in 1..50 has ${what} to break`); };
const needs = {
	'half a mirrored pair': ['pilasters', (i) => Object.values(i.layout.rooms).some((r) => r.inside.taken.some((t) => t.feature === 'pilasters'))],
	'a niche in a door': ['a niche', (i) => Object.values(i.layout.rooms).some((r) => r.dress.niches[0] && r.inside.doors[0])],
};
const seedFor = (name) => needs[name] ? firstSeed(...needs[name]) : 7;
for (const [name, breakIt] of Object.entries(interiorBreaks)) tryBreak(name, dungeon(seedFor(name)), breakIt, (i) => i.check());
for (const [name, breakIt] of Object.entries(dressingBreaks)) tryBreak(name, dungeon(seedFor(name)), breakIt, (i) => i.dressed.check());
// The chasm and pit breaks take the first seed that has one (a change to any layer moves
// them); the rest break seed 7. None in 50 seeds is itself a failure.
// A hall pit takes a Deep Halls seed: the blu's crypt halls are too short for one (none in 50 seeds).
const firstWith = (what, has, meta, theme = planName) => { for (let s = 1; s <= 50; s++) { const c = carve(s, theme === planName ? storyPlan : vox.StoryPlans[theme], vox.LayoutPlans[theme], meta); if (has(c)) return c; } throw new Error(`no ${theme} seed in 1..50 has ${what} to break`); };
const withChasm = () => firstWith('a chasm', (c) => c.chasms.length > 0, { chasm: true, river: false });
const withPit = () => firstWith('a hall pit', (c) => Object.values(c.hallPieces).some((h) => h.bays.some((b) => b.form.pit)), neither, 'deephall');
for (const [name, breakIt] of Object.entries(blockBreaks)) tryBreak(name, /chasm/.test(name) ? withChasm() : /pit/.test(name) ? withPit() : carve(7, storyPlan, layoutPlan, neither), breakIt, (c) => c.check());
if (failed || caught !== breaks) process.exit(1);
}
