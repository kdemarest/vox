#!/usr/bin/env node
// Checks vox's placeholders for community (js/community.js) against community's own files, and composes
// one area from a card's away place, to show what vox reads of its story and what not yet (design.md,
// "Community: the placeholders"; Ken, 12 Dec 2026).
//
//   node tools/community.js [--community=/sdcard/dev/community]
//
// Fails, naming what drifted, if community's kinds of area (canonCore.js, Canon.Core.dungeons, and cards.js's
// region), layers (canon.js, Canon.placeShape.layer), peoples (canonCore.js, lineages of kind 'people') or the
// shapes of a card's away place, things and foes (cards.js, place) differ from what js/community.js says.
const fs = require('fs');
const path = require('path');
const voxload = require('./voxload.js');

const arg = process.argv.slice(2).find(a => a.startsWith('--community='));
const dir = arg ? arg.slice(12) : path.join(__dirname, '..', '..', 'community');
const read = (f) => { const p = path.join(dir, f); if (!fs.existsSync(p)) throw new Error(`community.js: no ${p} (community's repo, ../community, or --community=)`); return fs.readFileSync(p, 'utf8'); };

// Community's ids, from its files.
const core = (() => {
	const Canon = {}, Module = { add: (id, fn) => fn() };
	new Function('Module', 'Canon', read('canonCore.js'))(Module, Canon);
	if (!Canon.Core || !Canon.Core.dungeons || !Canon.Core.lineages) throw new Error('community.js: canonCore.js set no Canon.Core.dungeons or lineages');
	return Canon.Core;
})();
const layerDoc = /layer:\s*\['text', 'its layer: ([^']+)'\]/.exec(read('canon.js'));
if (!layerDoc) throw new Error('community.js: canon.js has no Canon.placeShape.layer as "its layer: a, b, c" (its shape changed: read it, then this)');
const cards = read('cards.js');
const keysOf = (re, what) => { const m = re.exec(cards); if (!m) throw new Error(`community.js: cards.js has no ${what} (its place() changed: read it, then this)`); return [...m[1].matchAll(/(?:^|, )(\w+)(?=[:,]|$)/g)].map(k => k[1]).sort().join(','); };
// A shape's fields in canon.js (Canon.<name> = { field: [...], ... }).
const shapeKeys = (name) => { const m = new RegExp(`Canon\\.${name} = \\{([\\s\\S]*?)\\n\\};`).exec(read('canon.js')); if (!m) throw new Error(`community.js: canon.js has no Canon.${name}`); return [...m[1].matchAll(/^\t(\w+):/gm)].map(k => k[1]).sort().join(','); };
const theirs = {
	kinds: core.dungeons.map(d => d.id).concat(/"region" for a hub/.test(read('canon.js')) ? ['region'] : []),
	regionKinds: (() => { const m = /Canon\.regionKinds = \{([\s\S]*?)\n\};/.exec(read('canon.js')); if (!m) throw new Error('community.js: canon.js has no Canon.regionKinds = { ... }'); return [...m[1].matchAll(/^\t(\w+):/gm)].map(k => k[1]); })(),
	letsOntoOf: (() => { const m = /Canon\.regionKinds = \{([\s\S]*?)\n\};/.exec(read('canon.js')); const out = {}; for (const l of m[1].matchAll(/^\t(\w+):.*?letsOnto: \[([^\]]*)\]/gm)) out[l[1]] = l[2].split(',').map(w => w.trim().replace(/'/g, '')); return out; })(),
	// The world's places that are regions (canonWorld.js): { id, name, regionKind }.
	regionPlaces: [...read('canonWorld.js').matchAll(/"id": "(\w+)",\s*"name": "([^"]*)"[^{}]*?"areaKind": "region",\s*"regionKind": "(\w+)"/g)].map(m => ({ id: m[1], name: m[2], areaKind: 'region', regionKind: m[3] })),
	letsOnto: (() => { const m = /Canon\.regionKinds = \{([\s\S]*?)\n\};/.exec(read('canon.js')); return [...new Set([...m[1].matchAll(/letsOnto: \[([^\]]*)\]/g)].flatMap(l => l[1].split(',').map(w => w.trim().replace(/'/g, ''))))]; })(),
	layers: layerDoc[1].split(/, /),
	peoples: core.lineages.filter(l => l.kind === 'people').map(l => l.id),
	away: keysOf(/return \{ (hint, area: id, [^}]*)\}/, 'away place returned for a place of the world'),
	things: keysOf(/\(\{ (is: x\.is, .*?) \}\)/, 'thing built from its type'),
	areaStory: shapeKeys('areaStoryShape'),
	thingStory: shapeKeys('thingStoryShape'),
	foes: keysOf(/\(\{ (role, .*?) \}\)/, 'foe built from its type'),
};

const vox = voxload(['utilities.js', 'dataPieces.js', 'classical.js', 'oilLights.js', 'story.js', 'levels.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'gates.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'finish.js', 'organizers.js', 'organizeMine.js', 'cavern.js', 'organizeRegion.js']);
const C = vox.Community;
// What vox's placeholders take of each shape (js/community.js): an away place whole; a thing's is and with
// (its at is the area itself, its town the town's: not an area's); a foe's role (at likewise).
const ours = {
	kinds: Object.keys(C.Kinds), regionKinds: Object.keys(C.RegionKinds), layers: C.Layers, peoples: Object.keys(C.Peoples),
	away: 'area,hint,kind,name,region', things: 'at,is,town,with', foes: 'at,role',
	areaStory: 'area,kind,name,shows', thingStory: 'is,name',
};

let drift = [];
for (const k of ['kinds', 'regionKinds', 'layers', 'peoples']) {
	const a = new Set(theirs[k]), b = new Set(ours[k]);
	const missing = [...a].filter(x => !b.has(x)), extra = [...b].filter(x => !a.has(x));
	if (missing.length || extra.length) drift.push(`${k}: community has ${missing.join(', ') || 'nothing'} vox lacks; vox has ${extra.join(', ') || 'nothing'} community lacks`);
	else console.log(`${k}: the same (${theirs[k].join(', ')})`);
}
for (const k of ['away', 'things', 'foes', 'areaStory', 'thingStory']) {
	if (theirs[k] !== ours[k]) drift.push(`${k}: community's fields are ${theirs[k]}, vox's placeholders take ${ours[k]}`);
	else console.log(`${k}: the same fields (${theirs[k]})`);
}

// The kinds of Area community's regions let onto, and which vox builds (informational: a word vox lacks is
// an area it can't make yet, not drift). A town vox builds, but as no dungeon kind (js/town.js).
const made = (w) => w == 'town' || C.kindOf(w), builds = theirs.letsOnto.filter(made), lacks = theirs.letsOnto.filter(w => !made(w));
console.log(`regions let onto: vox builds ${builds.join(', ')}; not yet ${lacks.join(', ')}`);

// Each kind of region vox builds: which of the kinds of Area community says it lets onto its gates lead to.
for (const k of Object.keys(C.RegionKinds).filter(k => C.RegionKinds[k].built)) {
	const lo = theirs.letsOntoOf[k];
	if (!lo) { drift.push(`regionKinds: community's ${k} has no letsOnto`); continue; }
	const gates = vox.RegionShapes[k].gates.letsOnto, leads = (w) => w == 'town' ? gates.includes('town') : !!(C.kindOf(w) && gates.includes(C.kindOf(w).areaKind));
	console.log(`${k} (built): its gates lead to ${lo.filter(leads).join(', ')}; not yet ${lo.filter(w => !leads(w)).join(', ')}`);
}
// A world place that is a region of a kind vox builds, composed from it (Community.regionSpecOf).
const place = theirs.regionPlaces.find(p => C.RegionKinds[p.regionKind] && C.RegionKinds[p.regionKind].built);
if (!place) drift.push(`no world place in canonWorld.js is a region of a kind vox builds (${theirs.regionPlaces.map(p => p.id + ': ' + p.regionKind).join(', ') || 'none found: its shape changed?'})`);
else {
	const rs = C.regionSpecOf(place, { layer: null, people: null, things: [], foes: [] });
	const rc = vox.Compose.area({ organizer: 'region', areaKind: rs.plan, regionKind: rs.regionKind, seed: rs.seed, level: rs.level, story: rs.story }, { lookAnyway: true });
	console.log(`
the world place ${place.id} (${place.name}, a ${place.regionKind}) as vox's spec: ${rs.kind} ${rs.plan} seed ${rs.seed}
  ${rc.organizer.text().split('\n').slice(-3).join('\n  ')}`);
	if (rc.carving.problems) drift.push(`the region made from ${place.id} is broken: ${rc.carving.problems}`);
}

// One card's away place, a new area whose kind and name the town's story wrote, composed with its story.
const away = { hint: 'its lair', area: 'area3a', kind: null, region: 'stairCamps', name: null };
const written = { area: 'area3a', name: 'the Drowned Chapel', kind: 'crypt', shows: 'A chapel half under black water, its bell rope cut.' };
const spec = C.specOf(away, written, { layer: 'the inhabited deep', people: { builders: 'humans', dwellers: 'goblins' }, things: [{ is: 'the stolen thing', name: 'the chalice the priest wants back', with: null }], foes: [{ role: 'the defiler' }] });
const comp = vox.Compose.area({ organizer: 'blu', areaKind: spec.plan, seed: spec.seed, level: spec.level, story: spec.story }, { lookAnyway: true });
console.log(`\na card's away place ${JSON.stringify(away)}\n  as vox's spec: ${spec.kind} ${spec.plan} seed ${spec.seed}\n  ${comp.text().split('\n').pop().trim()}`);
for (const [bad, w, why] of [[{ ...away, kind: 'region' }, null, 'a region'], [away, null, 'a kind not yet written'], [away, { ...written, kind: 'slave pits' }, 'a kind in words vox has no row for']]) {
	try { C.specOf(bad, w, { layer: null, people: null, things: [], foes: [] }); drift.push(`specOf took ${why} without a word`); }
	catch (e) { console.log(`  ${why}: ${e.message}`); }
}

if (drift.length) { console.log('\nDRIFT (js/community.js against community\'s files):\n  ' + drift.join('\n  ')); process.exit(1); }
console.log('\nno drift');
