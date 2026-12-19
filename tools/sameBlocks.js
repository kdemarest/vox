#!/usr/bin/env node
// Whether the areas compose to the same blocks as before (design.md, Kits: the area kit for every
// organizer, K2–K5): each move of a Finish step to the composition's records must leave the dungeons
// that already had it block for block the same. Hashes each area's blocks (its grid's materials and
// looks, the carving's spawn, waypoints and ways home and to town, and the traps', oil's, decor's and dress's places) for seeds 1..N of each plan and organizer.
//   node tools/sameBlocks.js --save [N]    hash them and keep the hashes (tools/.sameBlocks.json, untracked)
//   node tools/sameBlocks.js [N]           hash them again and name every area that changed
const fs = require('fs'), path = require('path'), crypto = require('crypto');
process.chdir(__dirname);
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'clock.js', 'sun.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'townVenues.js', 'happenings.js', 'town.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'cavern.js', 'organizeTown.js', 'massive.js', 'standingRoom.js', 'organizeMassive.js', 'organizeMine.js', 'organizeRegion.js', 'organizePlaceholder.js']);
const args = process.argv.slice(2), save = args.includes('--save');
for (const a of args) if (a != '--save' && !/^\d+$/.test(a)) throw new Error(`sameBlocks.js: unknown argument ${a}`);
const N = +(args.find(a => /^\d+$/.test(a)) || 5);
const file = path.join(__dirname, '.sameBlocks.json');
const areas = [];
for (const plan of ['crypt', 'sewer', 'cistern', 'cave', 'deephall']) areas.push({ organizer: 'blu', areaKind: plan });
areas.push({ organizer: 'pit', areaKind: 'crypt' }, { organizer: 'town', areaKind: 'crypt' }, { organizer: 'massive', areaKind: 'crypt' }, { organizer: 'mine', areaKind: 'mines' });
const hashes = {};
for (const a of areas) for (let seed = 1; seed <= N; ++seed) {
	const key = `${a.organizer} ${a.areaKind} ${seed}`;
	let c;
	try { c = vox.Compose.area(Object.assign({ seed, depth: vox.Depths.play }, a), { lookAnyway: true }).carving; }
	catch (e) { hashes[key] = 'threw: ' + e.message.slice(0, 120); continue; }
	const h = crypto.createHash('sha1');
	// Each block's material by name, so materials added to the list (a new piece) don't move the hashes of areas that don't use them.
	const names = vox.CarveParts.MatName, mat = c.grid.mat;
	for (let i = 0; i < mat.length; i += 65536) h.update(Array.from(mat.subarray(i, i + 65536), m => names[m]).join(','));
	if (c.grid.look) h.update(Buffer.from(c.grid.look.buffer));
	h.update(JSON.stringify([c.spawn || null, c.spawnYaw === undefined ? null : c.spawnYaw, c.waypoints || null, c.townDoor || null, c.home || null]));	// genuinely optional: a town has no way home
	// And what the kit steps placed that isn't in the blocks, or is but should be named (K4): the traps' sites, the oil's, the decor's and the dress's places.
	h.update(JSON.stringify([c.trapSites || null, c.oil || null, c.decor ? c.decor.placed : null, c.classical ? c.classical.placed : null]));	// genuinely optional: an area whose step didn't run has none
	hashes[key] = h.digest('hex');
}
if (save) { fs.writeFileSync(file, JSON.stringify(hashes, null, 1)); console.log(`sameBlocks: kept ${Object.keys(hashes).length} areas' hashes in ${file}`); process.exit(0); }
if (!fs.existsSync(file)) throw new Error(`sameBlocks.js: no ${file}: run it with --save first, before the change`);
const was = JSON.parse(fs.readFileSync(file, 'utf8'));
const changed = Object.keys(hashes).filter(k => was[k] !== undefined && was[k] !== hashes[k]);
const missing = Object.keys(hashes).filter(k => was[k] === undefined);
for (const k of changed) console.log(`changed: ${k}${hashes[k].startsWith('threw') ? ' (' + hashes[k] + ')' : ''}`);
if (missing.length) console.log(`not kept before: ${missing.join(', ')}`);
console.log(`sameBlocks: ${Object.keys(hashes).length - changed.length - missing.length} of ${Object.keys(hashes).length} areas the same`);
process.exit(changed.length ? 1 : 0);
