#!/usr/bin/env node
// The lag log, read (Ken, 9 Dec 2026: "when big lag is detected, we flag appropriate parts of the performance
// log for write to a lag log, so we can look at it later"): logs/lag.jsonl, which the vox server
// (tools/serve.py, POST /lag) appends to from the game (js/perf.js). For each big lag: when, how long the
// gap was, how much of it the game's own work took (the culprit frame's: the last before the gap) and how
// much was outside it (the GPU, a garbage collection, the browser), the culprit's sections, slowest first,
// its counts, the heap, and the browser's long tasks. Then, over them all, where the lag frames' time went,
// section by section.
//
//   node tools/lag.js              the last 10 lags, then the sums over all
//   node tools/lag.js --last 30    the last 30
//   node tools/lag.js --sums       only the sums
//   node tools/lag.js --clear      empties the log (after a fix, to see what's left)

const fs = require('fs');
const path = require('path');

const LOG = path.join(__dirname, '..', 'logs', 'lag.jsonl');
const args = process.argv.slice(2);
if (args.includes('--clear')) {
	fs.writeFileSync(LOG, '');
	console.log('lag log emptied: ' + LOG);
	process.exit(0);
}
if (!fs.existsSync(LOG)) {
	console.error('No lag log at ' + LOG + ': the game writes it through the vox server (tools/serve.py, POST /lag), restarted since 9 Dec 2026 (tools/serve.sh stop, then tools/serve.sh), once a frame lags badly.');
	process.exit(1);
}
const lastAt = args.indexOf('--last');
const last = lastAt >= 0 ? Number(args[lastAt + 1]) : 10;
if (!(last >= 0)) throw new Error('lag.js: --last needs a number, not ' + args[lastAt + 1]);

const lines = fs.readFileSync(LOG, 'utf8').split('\n').filter(l => l.trim());
const lags = [], dropped = [];
lines.forEach((l, i) => {
	let o;
	try { o = JSON.parse(l); } catch (e) { throw new Error('lag.js: line ' + (i + 1) + ' of ' + LOG + ' is not JSON: ' + e.message); }
	if (o.dropped) dropped.push(o); else lags.push(o);
});

const top = (ms, n) => Object.entries(ms).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + v).join(', ');
const show = (o) => Object.entries(o).map(([k, v]) => k + ' ' + (typeof v == 'object' ? JSON.stringify(v) : v)).join(', ');

if (!args.includes('--sums')) {
	for (const g of lags.slice(-last)) {
		const c = g.frames[g.frames.length - 1];
		console.log(g.at + '  gap ' + g.gap + ' ms (frame ' + g.period + '): work ' + c.work + ', outside it ' + g.outside + (c.heap ? ', heap ' + c.heap + ' MB' : ''));
		console.log('   culprit: ' + (top(c.ms, 8) || 'no section marked'));
		if (Object.keys(c.n).length) console.log('   counts: ' + show(c.n));
		const heaps = g.frames.map(f => f.heap).filter(h => h);
		for (let k = 1; k < heaps.length; ++k) if (heaps[k] < heaps[k - 1] - 1) { console.log('   heap fell ' + Math.round(heaps[k - 1] - heaps[k]) + ' MB a few frames before: a garbage collection'); break; }
		if (g.longTasks && g.longTasks.length) console.log('   long tasks: ' + g.longTasks.map(t => t.ms + ' ms (' + t.name + ')').join(', '));
		if (g.state) console.log('   state: ' + show(g.state));
		console.log('   before it, work: ' + g.frames.slice(0, -1).map(f => f.work).join(' '));
	}
}

// The sums: over every lag's culprit, each section's ms, and how many lags were mostly outside the game's work.
const sums = {}, worst = {};
let outside = 0, gapAll = 0;
for (const g of lags) {
	const c = g.frames[g.frames.length - 1];
	gapAll += g.gap;
	if (g.outside > c.work) outside += 1;
	for (const [k, v] of Object.entries(c.ms)) { sums[k] = (sums[k] || 0) + v; worst[k] = Math.max(worst[k] || 0, v); }
}
console.log('\n' + lags.length + ' big lags' + (dropped.length ? ' (' + dropped.reduce((a, d) => a + d.dropped, 0) + ' more not sent)' : '') + ', ' + Math.round(gapAll) + ' ms of gaps; ' + outside + ' of them mostly outside the game\'s work (GPU, garbage collection, the browser)');
for (const [k, v] of Object.entries(sums).sort((a, b) => b[1] - a[1])) console.log('   ' + k.padEnd(18) + String(Math.round(v)).padStart(7) + ' ms   worst ' + worst[k]);
