#!/usr/bin/env node
// Proves a change built exactly the same dungeons (design.md, Rooms in blocks, step 2: the readers
// move to the room plan in blocks, and every seed must build what it did before). Builds each seed of
// each of the test's configurations (tools/layout.js --test's: five crypt shapes and the other
// themes), chasm and river as each seed rolls them, and hashes what the game gets of it: the world's
// blocks (material, style, flow, cut, floor), the markers and key items, the spawn, the lights,
// niches, doorways, doors, decor, waypoints and trap sites. Nothing else: no text, no break tests.
//
//   node tools/samehash.js save [--seeds 40] [--name base]    builds and keeps the hashes (~/.cache/vox/)
//   node tools/samehash.js check [--seeds 10] [--name base]   builds again and compares: "identical", or
//                                                            each dungeon that differs and in what
//
// check builds the first n of the seeds saved (n at most as many as were saved). Each part is hashed
// on its own, and the blocks' material by x slice, so a difference says what and where. A dungeon
// that throws is a difference too, with its error. Ken's budget (4 Dec 2026): a minute for the save
// and for the full check, so the default save is 40 seeds of each configuration (360 dungeons, about
// 45 s; 50 seeds took 46 to 62 s, too close).
//
// Exits 1 if anything differs.

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const args = process.argv.slice(2);
const mode = args[0];
if (mode !== 'save' && mode !== 'check') throw new Error('samehash.js: say save or check first (node tools/samehash.js save|check [--seeds n] [--name base])');
let seeds = null, name = 'base';
for (let i = 1; i < args.length; i++) {
	if (args[i] === '--seeds') seeds = parseInt(args[++i], 10);
	else if (args[i] === '--name') name = args[++i];
	else throw new Error(`samehash.js: unknown argument "${args[i]}"`);
}
if (seeds !== null && !(seeds > 0)) throw new Error('samehash.js: --seeds needs a count over 0');
const file = path.join(os.homedir(), '.cache', 'vox', `samehash-${name}.json`);

const h = (data) => crypto.createHash('sha1').update(data).digest('hex').slice(0, 16);

// A worker builds and hashes the dungeons it is sent; the main thread deals them out and compares.
const worker = () => {
	const voxload = require('./voxload.js');
	const vox = voxload(['utilities.js', 'dataPieces.js', 'classical.js', 'oilLights.js', 'story.js', 'room.js', 'roomDistricts.js', 'bluLayout.js', 'dress.js', 'carve.js', 'hall.js', 'decor.js', 'rift.js', 'river.js', 'traps.js']);
	// The test's configurations, as tools/layout.js --test builds them (its shapes).
	const crypt = vox.StoryPlans.crypt;
	const configs = {
		crypt: [crypt, 'crypt'],
		long: [Object.assign({}, crypt, { pacing: 'EEMERMEHRH', keyLocks: 3, treasureSpurs: 2 }), 'crypt'],
		short: [Object.assign({}, crypt, { pacing: 'MH', keyLocks: 1 }), 'crypt'],
		deep: [Object.assign({}, crypt, { pacing: 'EEEEEEEEH', descend: 100, climb: 0 }), 'crypt'],
		ruined: [Object.assign({}, crypt, { pacing: 'EMRMH', keyLocks: 2, treasureSpurs: 1, dilapidated: true }), 'crypt'],
	};
	for (const theme of Object.keys(vox.StoryPlans)) if (theme !== 'crypt') configs[theme] = [vox.StoryPlans[theme], theme];
	if (workerData.list) { parentPort.postMessage(Object.keys(configs)); return; }
	const run = (config, seed) => {
		const [sp, lp] = configs[config];
		try {
			const i = new vox.Interiors(vox.layDungeon(new vox.Story(seed, sp).build(), vox.LayoutPlans[lp].name)).build();
			new vox.Dressing(i).build();
			const c = new vox.Carving(i).build();
			const g = c.grid, parts = {};
			parts.frame = h(JSON.stringify([g.x0, g.y0, g.z0, g.sx, g.sy, g.sz]));
			for (const k of ['style', 'flow', 'cut', 'floor']) parts[k] = h(Buffer.from(g[k].buffer));
			const slab = g.sy * g.sz, mat = Buffer.from(g.mat.buffer);	// the grid is x-major (BlockGrid.index)
			const slices = [];
			for (let x = 0; x < g.sx; x++) slices.push(h(mat.subarray(x * slab, (x + 1) * slab)));
			for (const k of ['palette', 'styles', 'lights', 'lightsOut', 'floorVents', 'unlit', 'niches', 'doorways', 'doors', 'home', 'hung', 'decor', 'spawn', 'spawnYaw', 'waypoints', 'townDoor', 'trapSites', 'problems'])
				parts[k] = h(JSON.stringify(c[k] === undefined ? null : c[k]));
			parts.markers = h(JSON.stringify(c.markers()));
			parts.keyItems = h(JSON.stringify(c.keyItems()));
			// What it covered: rooms by shape and recipe, features taken, districts, the chasm and the river.
			const cover = {};
			const tally = (k) => { cover[k] = (cover[k] || 0) + 1; };
			for (const id in i.layout.rooms) {
				const room = i.layout.rooms[id], p = room.plan;
				tally('shape ' + p.program.shape + (p.program.recipe ? ' ' + p.program.recipe : ''));
				for (const t of room.inside.taken) tally('feature ' + t.feature);
				if (p.districts) tally('rooms with districts');
			}
			if (c.rift) tally('chasm');
			if (c.river) tally('river');
			return { config, seed, parts, slices, x0: g.x0, cover };
		} catch (e) {
			return { config, seed, error: String(e && e.stack || e).split('\n').slice(0, 3).join(' | ') };
		}
	};
	parentPort.on('message', (job) => parentPort.postMessage(run(job.config, job.seed)));
};

const main = () => {
	// Holds Termux's wake lock while it runs, as tools/layout.js --test does (Battery Unrestricted doesn't
	// keep the CPU awake with the screen off).
	if (process.env.TERMUX_VERSION) {
		const { spawnSync } = require('child_process');
		const wake = (cmd) => {
			const r = spawnSync(cmd, [], { encoding: 'utf8' });
			if (r.error || r.status !== 0) throw new Error(`samehash.js: ${cmd} failed (${r.error ? r.error.message : 'exit ' + r.status + ' ' + r.stderr}) (termux-tools)`);
		};
		wake('termux-wake-lock');
		process.on('exit', () => wake('termux-wake-unlock'));
	}

	const t0 = Date.now();
	const configNames = () => new Promise((resolve, reject) => {
		const w = new Worker(__filename, { argv: args, workerData: { list: true } });
		w.once('message', (names) => { resolve(names); w.terminate(); });
		w.once('error', reject);
	});

	(async () => {
		let saved = null, count = seeds || 40;
		if (mode === 'check') {
			if (!fs.existsSync(file)) throw new Error(`samehash.js: no hashes saved at ${file}; run node tools/samehash.js save first`);
			saved = JSON.parse(fs.readFileSync(file, 'utf8'));
			count = Math.min(seeds || 10, saved.seeds);
		}
		const names = saved ? saved.configs : await configNames();
		const jobs = [];
		for (let seed = 1; seed <= count; seed++) for (const config of names) jobs.push({ config, seed });
		const results = {};
		// availableParallelism, not cpus(): Android hides /proc/stat, so cpus() is empty there (tools/layout.js).
		const n = Math.min(os.availableParallelism(), jobs.length);
		let next = 0;
		await Promise.all(Array.from({ length: n }, () => new Promise((resolve, reject) => {
			const w = new Worker(__filename, { argv: args, workerData: {} });
			const send = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); resolve(); } };
			w.on('message', (r) => { results[r.config + ' ' + r.seed] = r; send(); });
			w.on('error', reject);
			send();
		})));
		const secs = ((Date.now() - t0) / 1000).toFixed(1);
		const cover = {};
		let errors = 0;
		for (const k in results) {
			const r = results[k];
			if (r.error) { errors++; continue; }
			for (const c in r.cover) cover[c] = (cover[c] || 0) + r.cover[c];
		}
		const coverText = Object.keys(cover).sort().map((k) => `${k} ${cover[k]}`).join(', ');
		if (mode === 'save') {
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, JSON.stringify({ seeds: count, configs: names, made: new Date().toISOString(), results }));
			console.log(`saved ${jobs.length} dungeons (${count} seeds of ${names.join(', ')}) in ${secs} s to ${file}${errors ? `; ${errors} threw (saved as such)` : ''}`);
			console.log(`covered: ${coverText}`);
			return;
		}
		const diffs = [];
		for (const job of jobs) {
			const k = job.config + ' ' + job.seed, a = saved.results[k], b = results[k];
			if (!a) throw new Error(`samehash.js: ${k} isn't among the saved (${file})`);
			if (a.error || b.error) {
				const said = (r) => r.error && r.error.split(' | ')[0];	// its message, not where in the code (line numbers move)
				if (said(a) !== said(b)) diffs.push(`${k}: ${a.error ? 'threw before: ' + a.error : 'built before'}; ${b.error ? 'throws now: ' + b.error : 'builds now'}`);
				continue;
			}
			const what = Object.keys(a.parts).filter((p) => a.parts[p] !== b.parts[p]);
			if (a.slices.length === b.slices.length && a.x0 === b.x0) {
				const xs = [];
				a.slices.forEach((s, x) => { if (s !== b.slices[x]) xs.push(a.x0 + x); });
				if (xs.length) what.push(`blocks at x ${xs[0]}..${xs[xs.length - 1]} (${xs.length} slices)`);
			} else what.push('blocks (the grid changed size)');
			if (what.length) diffs.push(`${k}: ${what.join(', ')}`);
		}
		console.log(diffs.length ? `${diffs.length} of ${jobs.length} dungeons differ (${secs} s):\n  ${diffs.join('\n  ')}` : `identical: ${jobs.length} dungeons (${count} seeds of ${names.length} configurations) in ${secs} s`);
		console.log(`covered: ${coverText}`);
		if (diffs.length) process.exitCode = 1;
	})().catch((e) => { console.error(e); process.exit(1); });
};

if (isMainThread) main();
else worker();
