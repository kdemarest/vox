// What tools/samehash.js hashes of a built dungeon: what the game gets of it (the
// world's blocks: material, look, flow, cut, floor; the markers and key items, the spawn, the lights,
// niches, doorways, doors, decor, waypoints and trap sites), each part on its own and the blocks'
// material by x slice, so a difference says what and where. And the test's configurations, as
// tools/layout.js --test builds them: five crypt shapes and the other themes.
const crypto = require('crypto');

const h = (data) => crypto.createHash('sha1').update(data).digest('hex').slice(0, 16);

// c: a built Carving (js/carve.js). { parts, slices, x0 }.
const hashCarving = (c) => {
	const g = c.grid, parts = {};
	parts.frame = h(JSON.stringify([g.x0, g.y0, g.z0, g.sx, g.sy, g.sz]));
	for (const k of ['look', 'flow', 'cut', 'floor']) parts[k] = h(Buffer.from(g[k].buffer));
	const slab = g.sy * g.sz, mat = Buffer.from(g.mat.buffer);	// the grid is x-major (BlockGrid.index)
	const slices = [];
	for (let x = 0; x < g.sx; x++) slices.push(h(mat.subarray(x * slab, (x + 1) * slab)));
	for (const k of ['palette', 'looks', 'lights', 'lightsOut', 'floorVents', 'unlit', 'niches', 'doorways', 'doors', 'home', 'hung', 'decor', 'spawn', 'spawnYaw', 'waypoints', 'townDoor', 'trapSites', 'problems'])
		parts[k] = h(JSON.stringify(c[k] === undefined ? null : c[k]));
	parts.markers = h(JSON.stringify(c.markers()));
	parts.keyItems = h(JSON.stringify(c.keyItems()));
	return { parts, slices, x0: g.x0 };
};

// What two hashings differ in: [] if nothing.
const diffHashes = (a, b) => {
	const what = Object.keys(a.parts).filter((p) => a.parts[p] !== b.parts[p]);
	if (a.slices.length === b.slices.length && a.x0 === b.x0) {
		const xs = [];
		a.slices.forEach((s, x) => { if (s !== b.slices[x]) xs.push(a.x0 + x); });
		if (xs.length) what.push(`blocks at x ${xs[0]}..${xs[xs.length - 1]} (${xs.length} slices)`);
	} else what.push('blocks (the grid changed size)');
	return what;
};

// The test's configurations by name: [story plan, area kind].
const dungeonConfigs = (vox) => {
	const crypt = vox.StoryPlans.crypt;
	const configs = {
		crypt: [crypt, 'crypt'],
		long: [Object.assign({}, crypt, { pacing: 'EEMERMEHRH', keyLocks: 3, treasureSpurs: 2 }), 'crypt'],
		short: [Object.assign({}, crypt, { pacing: 'MH', keyLocks: 1 }), 'crypt'],
		deep: [Object.assign({}, crypt, { pacing: 'EEEEEEEEH', descend: 100, climb: 0 }), 'crypt'],
		ruined: [Object.assign({}, crypt, { pacing: 'EMRMH', keyLocks: 2, treasureSpurs: 1, dilapidated: true }), 'crypt'],
	};
	for (const theme of Object.keys(vox.StoryPlans)) if (theme !== 'crypt') configs[theme] = [vox.StoryPlans[theme], theme];
	return configs;
};

module.exports = { h, hashCarving, diffHashes, dungeonConfigs };
