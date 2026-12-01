#!/usr/bin/env node
// Prints vox dungeons layer by layer, with no browser and no 3D (design.md): the story
// (js/story.js), the layout of rooms and halls on the grid of 3-block units (js/layout.js), each
// room's interior (js/room.js), its dressing (js/dress.js), and the blocks (js/carve.js), walked
// by the player's rules.
// map.html draws them from above; index.html is the game.
//
//   node tools/layout.js [seed ...] [--plan crypt]   each seed's story, layout and rooms (default: 1 2 3);
//                                                    plans: crypt, sewer, cistern, cave (StoryPlans, js/story.js)
//   node tools/layout.js [seed ...] --rooms           and each room drawn in text, in its own frame:
//                                                    # wall, . floor, : raised, / stair, + path,
//                                                    O column, D dais, = balcony above, I pilaster, d door,
//                                                    v chasm, ~ pool
//   node tools/layout.js [seed ...] --blocks          and the blocks, sealed, lit and walked
//   node tools/layout.js [seed ...] --dilapidated     the dungeon fallen into ruin (StoryPlans, js/story.js)
//   node tools/layout.js --test [count]              builds count seeds (default 10, a spot test; 100 before
//                                                    calling a step done) in each of five crypt shapes and
//                                                    each other theme, then breaks
//                                                    them on purpose to show the checks catch each break
//                                                    (on every core, holding Termux's wake lock meanwhile)
//
// Exits 1 if anything fails.

const voxload = require('./voxload.js');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const vox = voxload(['utilities.js', 'story.js', 'room.js', 'layout.js', 'dress.js', 'carve.js', 'rift.js', 'river.js']);

const args = process.argv.slice(2);
let planName = 'crypt';
let test = false, drawRooms = false, blocks = false, ruined = false;
const nums = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') planName = args[++i];
	else if (args[i] === '--test') test = true;
	else if (args[i] === '--rooms') drawRooms = true;
	else if (args[i] === '--blocks') blocks = true;
	else if (args[i] === '--dilapidated') ruined = true;
	else if (/^-?\d+$/.test(args[i])) nums.push(parseInt(args[i], 10));
	else throw new Error(`layout.js: unknown argument "${args[i]}"`);
}
const storyPlan = ruined ? Object.assign({}, vox.StoryPlans[planName], { dilapidated: true }) : vox.StoryPlans[planName];
const layoutPlan = vox.LayoutPlans[planName];
if (!storyPlan || !layoutPlan) throw new Error(`layout.js: plan "${planName}" must be in both StoryPlans (js/story.js) and LayoutPlans (js/layout.js)`);

const lay = (seed, sp = storyPlan, lp = layoutPlan) => new vox.Layout(new vox.Story(seed, sp).build(), lp).build();
const dungeon = (seed, sp = storyPlan, lp = layoutPlan) => { const i = new vox.Interiors(lay(seed, sp, lp)).build(); new vox.Dressing(i).build(); return i; };
// The test builds every dungeon with both meta features (js/carve.js rolls each for a fifth of
// dungeons in the game), so they are always tested; the break tests build without them, unless a
// break needs the chasm, so a river doesn't carry the walk check round what they break.
const both = { chasm: true, river: true }, neither = { chasm: false, river: false };
const carve = (seed, sp = storyPlan, lp = layoutPlan, meta = both) => new vox.Carving(dungeon(seed, sp, lp)).build(meta);

if (!test) {
	for (const seed of nums.length ? nums : [1, 2, 3]) {
		const rooms = dungeon(seed);
		const layout = rooms.layout;
		console.log(layout.story.text());
		console.log(layout.text());
		console.log(rooms.text());
		console.log(rooms.dressed.text());
		if (blocks) console.log(new vox.Carving(rooms).build().text());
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
for (const theme of Object.keys(vox.StoryPlans)) if (theme !== planName) shapes[theme] = [vox.StoryPlans[theme], vox.LayoutPlans[theme]];
// One seed of one shape, built and summed up: what the test reports of it.
const runSeed = (name, seed) => {
	const [shape, lp] = shapes[name];
	try {
		const carving = carve(seed, shape, lp);
		const rooms = carving.interiors;
		const layout = rooms.layout;
		const r = { name, seed, backtracks: layout.backtracks, noLoopBack: !!layout.noLoopBack, loopBack: 0, ms: layout.ms + rooms.ms + carving.ms, blockMs: carving.ms, kinds: {}, purposes: {}, held: {}, dropped: {} };
		if (!layout.noLoopBack) r.loopBack = layout.halls[layout.story.loopBack.id].path.length;
		const tally = (o, k) => { o[k] = (o[k] || 0) + 1; };
		for (const id in layout.rooms) {
			const room = layout.rooms[id];
			tally(r.kinds, room.plan.program.shape + (room.plan.program.recipe ? ' ' + room.plan.program.recipe : ''));
			tally(r.purposes, room.plan.program.purpose);
			for (const t of room.inside.taken) tally(r.held, t.feature);
			for (const d of room.inside.dropped) tally(r.dropped, d.feature);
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
			let backtracks = 0, loopBack = 0, noLoopBack = [], worst = 0, worstSeed = 0, ms = [], blockMs = 0, work = 0;
			for (let seed = 1; seed <= count; seed++) {
				const r = results[name + ' ' + seed];
				if (r.error) {
					failed++;
					console.log(`FAILED ${name} seed ${seed}: ${r.error}`);
					continue;
				}
				backtracks += r.backtracks;
				if (r.noLoopBack) noLoopBack.push(seed);
				else loopBack += r.loopBack;
				blockMs += r.blockMs;
				if (r.ms > worst) { worst = r.ms; worstSeed = seed; }
				ms.push(r.ms);
				work += r.ms;
				add(kinds, r.kinds); add(purposes, r.purposes); add(held, r.held); add(dropped, r.dropped);
			}
			ms.sort((a, b) => a - b);
			console.log(`${name}: ${count} seeds, ${work} ms of work (median ${ms[ms.length >> 1]} ms, worst ${worst} ms, seed ${worstSeed}); ${backtracks} steps backed up in all; loop back ${(loopBack / (ms.length - noLoopBack.length)).toFixed(1)}u long on average; blocks ${Math.round(blockMs / ms.length)} ms each`);
			// Built without a loop back, for Ken to look at (Ken, 30 Nov 2026): not a failure.
			if (noLoopBack.length) console.log(`  NO LOOP BACK in ${noLoopBack.length}: seeds ${noLoopBack.join(', ')} (map.html?seed=N&plan=...)`);
		}
		console.log(`${jobs.length} dungeons in ${((Date.now() - tAll) / 1000).toFixed(1)} s on ${cores} cores`);
		console.log('rooms by shape and recipe: ' + Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', '));
		console.log('features held: ' + Object.entries(held).map(([k, n]) => `${k} ${n}`).join(', ') + '; dropped: ' + Object.entries(dropped).map(([k, n]) => `${k} ${n}`).join(', '));
		console.log('rooms by purpose: ' + Object.entries(purposes).map(([k, n]) => `${k} ${n}`).join(', '));
		for (const theme of Object.keys(vox.StoryPlans)) {
			const twice = [0, 1].map(() => new vox.Carving(dungeon(42, vox.StoryPlans[theme], vox.LayoutPlans[theme])).build({ lookAnyway: true }).text().replace(/\d+ ms/g, ''));	// a failed walk check is the other tests' to report; this only compares
			if (twice[0] !== twice[1]) { failed++; console.log(`NOT DETERMINISTIC: ${theme} seed 42 built two ways`); }
		}
		console.log('the same seed builds the same way, in every theme');
		runBreaks(failed);
	})().catch((e) => { console.error(e.stack); process.exit(1); });
}

// The breaks, once the seeds are built: each must make a check throw, naming the problem.
function runBreaks(failed) {
// Breaks: each must make a check throw, naming the problem.
const room = (l, id) => l.rooms[id];
const layoutBreaks = {
	'a loop back gone without saying so': (l) => { l.undo({ owners: [l.story.loopBack.id] }); },
	'two rooms overlapping': (l) => { const r = room(l, l.story.mainRooms[1].id), e = room(l, l.story.entry.id); r.cells = e.cells.slice(); r.z0 = e.z0; },
	'a hall with a gap': (l) => { l.halls[l.story.main[1].id].path.splice(1, 1); },
	'a room at the wrong level': (l) => { room(l, l.story.mainRooms[2].id).z0 += 1; },
	'a hall missing its door': (l) => { room(l, l.story.mainRooms[1].id).doors = []; },
	'a room moved beside a hall': (l) => { const r = room(l, l.story.climax.id), p = l.halls[l.story.main[1].id].path[2]; const c = r.cells[0]; r.cells = r.cells.map((q) => ({ x: q.x - c.x + p.x + 1, y: q.y - c.y + p.y, floor: q.floor })); r.z0 = p.z; },
};
const interiorBreaks = {
	'a column on the path': (i) => { const r = room(i.layout, i.layout.story.mainRooms[1].id); const k = Object.keys(r.inside.path)[1]; r.inside.blocked[k] = true; },
	'half a mirrored pair': (i) => { for (const id in i.layout.rooms) { const t = i.layout.rooms[id].inside.taken.find((t) => t.feature === 'pilasters'); if (t) { t.sites.pop(); return; } } throw new Error('no pilasters to break'); },
	'a defining feature missing': (i) => { const r = room(i.layout, i.layout.story.climax.id); r.inside.taken = r.inside.taken.filter((t) => t.feature !== 'dais'); },
	'floor cut off': (i) => { const r = room(i.layout, i.layout.story.climax.id); const k = Object.keys(r.inside.at).find((k) => !r.inside.path[k] && !r.inside.blocked[k]); const c = r.inside.at[k]; r.inside.at[k] = { x: c.x, y: c.y, floor: c.floor + 3 }; },
};
const dressingBreaks = {
	'a treasure with no chest': (i) => { room(i.layout, i.layout.story.climax.id).dress.loot = []; },
	'a niche in a door': (i) => { for (const id in i.layout.rooms) { const r = i.layout.rooms[id], n = r.dress.niches[0]; if (n) { const d = r.inside.doors[0]; n.cells = [[d.x, d.y, 0]]; n.d = d.dir; return; } } throw new Error('no niche to break'); },
	'a hall widened on a stair': (i) => { for (const id in i.layout.halls) { const h = i.layout.halls[id], n = h.path.findIndex((p) => p.stair); if (n > 0) { h.dress.forms[n].wide = [0]; return; } } throw new Error('no stair to break'); },
};
// Block breaks: a hole in the seal, and a spur's hall walled up (a main hall has the loop back round it).
const blockBreaks = {
	'a hole in the seal': (c) => { const g = c.grid; g.forEach((x, y, z, m, i) => { if (m === vox.Mat.WALL && !c.holed && g.get(x, y, z + 1) === vox.Mat.WALL && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.get(x + dx, y + dy, z) === vox.Mat.OPEN)) { g.mat[i] = vox.Mat.VOID; c.holed = true; } }); },
	'a chasm one can\'t climb out of': (c) => { const g = c.grid; let n = 0; g.forEach((x, y, z, m, i) => { if (m === vox.Mat.CLIMB || m === vox.Mat.CLIMB_GLOW) { g.mat[i] = vox.Mat.WALL; n++; } }); if (!n) throw new Error('no climbable rock to break'); },
	'a hall pit with no rubble to climb out by': (c) => {
		let n = 0;
		for (const id in c.layout.halls) {
			const h = c.layout.halls[id];
			h.dress.forms.forEach((f, k) => { if (!f.pit) return; const p = h.path[k]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (c.grid.get(p.x * 3 + i, p.y * 3 + j, p.z * 3 - 2) === vox.Mat.RUBBLE) { c.grid.set(p.x * 3 + i, p.y * 3 + j, p.z * 3 - 2, vox.Mat.OPEN); n++; } });
		}
		if (!n) throw new Error('no hall pit to break');
	},
	'a spur walled up': (c) => { const p = c.layout.halls[c.story.beats.find((b) => b.kind === 'hall' && b.role === 'spur').id].path; const u = p[p.length >> 1]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let z = 0; z < 6; z++) if (c.grid.get(u.x * 3 + i, u.y * 3 + j, u.z * 3 + z) === vox.Mat.OPEN) c.grid.set(u.x * 3 + i, u.y * 3 + j, u.z * 3 + z, vox.Mat.WALL); },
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
// Seed 7, but for a break that needs pilasters: the first seed whose rooms have some (seed 7's
// lost them with the ledges, 1 Dec 2026).
const hasPilasters = (i) => Object.values(i.layout.rooms).some((r) => r.inside.taken.some((t) => t.feature === 'pilasters'));
const pilasterSeed = [7, 1, 2, 3, 4, 5, 6, 8, 9, 10].find((s) => hasPilasters(dungeon(s)));
for (const [name, breakIt] of Object.entries(interiorBreaks)) tryBreak(name, dungeon(name === 'half a mirrored pair' ? pilasterSeed : 7), breakIt, (i) => i.check());
for (const [name, breakIt] of Object.entries(dressingBreaks)) tryBreak(name, dungeon(7), breakIt, (i) => i.dressed.check());
// The chasm and pit breaks take the first crypt seed that has one (a change to any layer moves
// them); the rest break seed 7. None in 50 seeds is itself a failure.
const firstWith = (what, has, meta) => { for (let s = 1; s <= 50; s++) { const c = carve(s, storyPlan, layoutPlan, meta); if (has(c)) return c; } throw new Error(`no crypt seed in 1..50 has ${what} to break`); };
const withChasm = () => firstWith('a chasm', (c) => c.chasms.length > 0, { chasm: true, river: false });
const withPit = () => firstWith('a hall pit', (c) => Object.values(c.layout.halls).some((h) => h.dress.forms.some((f) => f.pit)), neither);
for (const [name, breakIt] of Object.entries(blockBreaks)) tryBreak(name, /chasm/.test(name) ? withChasm() : /pit/.test(name) ? withPit() : carve(7, storyPlan, layoutPlan, neither), breakIt, (c) => c.check());
if (failed || caught !== breaks) process.exit(1);
}
