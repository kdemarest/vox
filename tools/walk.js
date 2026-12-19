#!/usr/bin/env node
// STALE (Ken, 18 Dec 2026, o2): its route is WalkTest's own steps (js/walkTest.js, 3 Dec), which predate half steps, doors
// and lifts; it fails crypt seeds 1 to 3 that the game's walk check (js/carve.js, walkAll) passes. Not in the test
// picker's checks (tools/testPicker.js). Kept to drive a body by hand; for a verdict, read the walk check's.
//
// Walks vox's dungeon end to end in Ocular, for one or more seeds (Ken, 29 Nov 2026: the path must
// be walkable). The layers' dungeon (index.html's default) is walked through its waypoints: each
// main room in turn to the climax, then home to the start by the teleporter in the climax's spur room; its balconies' tops
// count as unreached, since nothing climbs to them yet. ?maker=wright's is walked to its far end. For each seed it loads the page, surveys the dungeon (js/walkTest.js: its open
// space, the cells one can stand in, how many walking reaches, where walking stops, and any leak in
// the rock seal), then walks the route to its farthest point with the body's own physics.
//
//   bash tools/serve.sh            (vox's server; PORT=8094 to pick another port)
//   runOcular
//   node tools/walk.js [seed ...]  [--plan crypt] [--port 8093] [--no-walk] [--chasm]   (plans: crypt, sewer, cistern, cave, mines)
//
// The dungeon is laid out by the blu, the only layout since 3 Dec 2026 (u2: --layout old went with the old grid layout).
// --chasm walks instead down into the seed's first chasm (Carving.chasms), to its floor, and home: in
// by the rim (falling off it) and out by climbing its side (js/body.js).
//   bash tools/serve.sh stop; runOcular stop
//
// Exits 1 if a seed leaks, or its walk gets stuck.

const { execFileSync } = require('child_process');
const path = require('path');

const args = process.argv.slice(2);
let port = 8093;
let walk = true;
let chasm = false;
let plan = 'crypt';
const seeds = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--port') port = parseInt(args[++i], 10);
	else if (args[i] === '--plan') plan = args[++i];
	else if (args[i] === '--no-walk') walk = false;
	else if (args[i] === '--chasm') chasm = true;
	else if (args[i] === '--layout') throw new Error('walk.js: --layout: the old grid layout was deleted on 3 Dec 2026 (u2); every dungeon is the blu\'s');
	else if (/^\d+$/.test(args[i])) seeds.push(parseInt(args[i], 10));
	else throw new Error(`walk.js: unknown argument "${args[i]}"`);
}
if (!seeds.length) seeds.push(1, 2, 3);

const drive = path.join(__dirname, '..', '..', 'lens', 'drive.js');
const env = Object.assign({}, process.env, { OCULAR_PAGE: 'vox-walk' });
const run = (...a) => execFileSync('node', [drive, ...a], { env, encoding: 'utf8', timeout: 400000 }).trim();
const js = (expr) => JSON.parse(run('js', expr));

let failed = false;
for (const seed of seeds) {
	run('open', `http://127.0.0.1:${port}/dev/index.html?seed=${seed}&plan=${plan}`);
	run('wait', 'window.player && player.body.onGround', '60');
	const errors = js('document.getElementById("voxErrors").innerText');
	const survey = js('JSON.stringify(new WalkTest(player.body).survey(player.body.world))');
	const s = JSON.parse(survey);
	const rises = {};
	for (const f of s.frontier) rises[f.rise] = (rises[f.rise] || 0) + 1;
	let line = `seed ${seed}: ${s.reached}/${s.standable} standable cells reached on foot`;
	if (s.frontier.length) line += `; unreached beyond rises of ${Object.entries(rises).map(([r, n]) => `${r} (${n}x)`).join(', ')}`;
	if (s.leak) { line += `; LEAK: open space escapes the dungeon at ${s.leak}`; failed = true; }
	if (errors) { line += `; page errors: ${errors}`; failed = true; }
	if (walk) {
		// The layers' dungeon walks its own waypoints: down the main path, home by the way home's teleporter.
		if (chasm && !js('window.carving ? carving.chasms.length : 0')) throw new Error(`walk.js: seed ${seed} (${plan}) has no chasm; tools/layout.js's report counts them`);
		const through = chasm ? 'let c = carving.chasms[0]; let through = [ carving.worldPos([c[0],c[1],c[2]]), carving.worldPos(carving.spawn) ];'
			: 'let through = window.carving ? carving.waypoints.slice(1).map(w=>carving.worldPos(w.at)) : null;';
		run('js', 'window.walkResult=null; ' + through + ' new WalkTest(player.body).run({sprint:true, through:through}).then(r=>walkResult=r, e=>walkResult={error:e.message}); 1');
		run('wait', 'window.walkResult', '300');
		const w = JSON.parse(js('JSON.stringify(walkResult)'));
		if (w.error) { line += `; walk failed: ${w.error}`; failed = true; }
		else if (w.stuck) { line += `; walk STUCK at step ${w.stuck.step}/${w.steps - 1}: at ${w.stuck.at}, wanted ${w.stuck.want}`; failed = true; }
		else line += `; walked ${w.steps - 1} steps from ${w.start} to ${w.end} in ${(w.ms / 1000).toFixed(1)} s`;
	}
	console.log(line);
}
process.exit(failed ? 1 : 0);
