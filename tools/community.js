#!/usr/bin/env node
// Checks vox's placeholders for community (js/community.js) against community's own files, and composes
// one area from a card's away place, to show what vox reads of its story and what not yet (design.md,
// "Community: the placeholders"; Ken, 12 Dec 2026).
//
//   node tools/community.js [--community=/sdcard/dev/community] [--contract]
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

const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'organizeMine.js', 'cavern.js', 'organizeRegion.js', 'organizePlaceholder.js', 'townVenues.js', 'happenings.js', 'verbContract.js', 'verbs.js', 'activities.js', 'itemKinds.js']);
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
	// What a region's gates lead to (GateLeads, js/organizeRegion.js): its town, and each dungeon's plans.
	const gates = Object.values(vox.GateLeads).flatMap(l => l.to.kind == 'town' ? ['town'] : l.to.kind == 'dungeon' ? l.to.plans : []), leads = (w) => w == 'town' ? gates.includes('town') : !!(C.kindOf(w) && gates.includes(C.kindOf(w).areaKind));
	console.log(`${k} (built): its gates lead to ${lo.filter(leads).join(', ')}; not yet ${lo.filter(w => !leads(w)).join(', ')}`);
}
// A world place that is a region of a kind vox builds, composed from it (Community.regionSpecOf).
const place = theirs.regionPlaces.find(p => C.RegionKinds[p.regionKind] && C.RegionKinds[p.regionKind].built);
if (!place) drift.push(`no world place in canonWorld.js is a region of a kind vox builds (${theirs.regionPlaces.map(p => p.id + ': ' + p.regionKind).join(', ') || 'none found: its shape changed?'})`);
else {
	const rs = C.regionSpecOf(place, { layer: null, people: null, things: [], foes: [] });
	const rc = vox.Compose.area({ organizer: 'region', areaKind: rs.plan, regionKind: rs.regionKind, seed: rs.seed, depth: rs.depth, story: rs.story }, { lookAnyway: true });
	console.log(`
the world place ${place.id} (${place.name}, a ${place.regionKind}) as vox's spec: ${rs.kind} ${rs.plan} seed ${rs.seed}
  ${rc.organizer.text().split('\n').slice(-3).join('\n  ')}`);
	if (rc.carving.problems) drift.push(`the region made from ${place.id} is broken: ${rc.carving.problems}`);
}

// One card's away place, a new area whose kind and name the town's story wrote, composed with its story.
const away = { hint: 'its lair', area: 'area3a', kind: null, region: 'stairCamps', name: null };
const written = { area: 'area3a', name: 'the Drowned Chapel', kind: 'crypt', shows: 'A chapel half under black water, its bell rope cut.' };
const spec = C.specOf(away, written, { layer: 'the inhabited deep', people: { builders: 'humans', dwellers: 'goblins' }, things: [{ is: 'the stolen thing', name: 'the chalice the priest wants back', with: null }], foes: [{ role: 'the defiler' }] });
const comp = vox.Compose.area({ organizer: 'blu', areaKind: spec.plan, seed: spec.seed, depth: spec.depth, story: spec.story }, { lookAnyway: true });
console.log(`\na card's away place ${JSON.stringify(away)}\n  as vox's spec: ${spec.kind} ${spec.plan} seed ${spec.seed}\n  ${comp.text().split('\n').pop().trim()}`);
for (const [bad, w, why] of [[{ ...away, kind: 'region' }, null, 'a region'], [away, null, 'a kind not yet written'], [away, { ...written, kind: 'slave pits' }, 'a kind in words vox has no row for']]) {
	try { C.specOf(bad, w, { layer: null, people: null, things: [], foes: [] }); drift.push(`specOf took ${why} without a word`); }
	catch (e) { console.log(`  ${why}: ${e.message}`); }
}

// ---- The inventory (Ken, 13 Dec 2026: "make placeholders for everything that Community is ready to assert
// exists"; design.md, "Community: the placeholders", the inventory): every name community's model says exists,
// and what vox has for it: real (vox makes it its own way), a stand-in (vox makes a placeholder, marked so), named
// (a row of vox's says it isn't made yet, and why: nothing stands in), or missing (no row: a name vox has never
// heard of). Community's model is loaded as its own tools load it (community/tools/model.js), read only. A
// category whose vox table isn't built yet is listed with the step that builds it (design.md, the placeholder
// plan, S1 to S7). Missing names in a category vox has a table for fail the check, as drift does.
const cm = require(path.join(dir, 'tools', 'model.js')).load({ production: true });
const cv = (expr) => require('vm').runInContext(expr, cm);
const Inventory = [];
// One category: theirs, community's names; status(name) of vox's: [ 'real' | 'stand-in' | 'named', why ] or null (missing).
const category = (name, theirs, status, table) => Inventory.push({ name, theirs: [...new Set(theirs)], status, table });
const notBuilt = () => () => null;	// a category vox has no table for yet: all missing (Steps says which step builds it)
const kindStatus = (w) => w == 'town' ? ['real', 'js/town.js'] : C.PlaceholderKinds[w] ? ['stand-in', 'a placeholder (js/organizePlaceholder.js)'] : !C.kindOf(w) ? null : C.kindOf(w).areaKind ? ['real', C.kindOf(w).areaKind] : ['named', C.kindOf(w).notYet];
category('area kinds', theirs.kinds.concat(theirs.letsOnto), kindStatus, 'Community.Kinds');
category('region kinds', theirs.regionKinds, (k) => !C.RegionKinds[k] ? null : C.RegionKinds[k].built ? ['real', 'RegionShapes.' + k] : C.RegionKinds[k].placeholder ? ['stand-in', 'a placeholder (js/organizePlaceholder.js)'] : ['named', C.RegionKinds[k].notYet], 'Community.RegionKinds');
// Each placeholder composed and walked, as the game makes it (js/organizePlaceholder.js); a region's doors lead where community's letsOnto says.
{
	const made = [];
	const one = (o, what) => {
		const pc = vox.Compose.area(Object.assign({ organizer: 'placeholder', seed: 1, depth: vox.Depths.play }, o), { lookAnyway: true });
		if (pc.carving.problems) drift.push(`the placeholder for ${what} is broken: ${pc.carving.problems.split('\n')[0]}`);
		else made.push(what);
	};
	for (const w in C.PlaceholderKinds) one({ areaKind: C.PlaceholderKinds[w].borrows, placeholder: w }, w);
	for (const k in C.RegionKinds) {
		const ph = C.RegionKinds[k].placeholder;
		if (!ph) continue;
		if (JSON.stringify(ph.letsOnto) != JSON.stringify(theirs.letsOntoOf[k])) drift.push(`regionKinds: ${k}'s placeholder lets onto ${ph.letsOnto.join(', ')}; community's onto ${(theirs.letsOntoOf[k] || []).join(', ')} (js/community.js, RegionKinds)`);
		one({ areaKind: ph.borrows, regionKind: k }, k);
	}
	console.log(`  placeholders composed and walked: ${made.join(', ')}`);
}
category('peoples', theirs.peoples, (k) => !C.Peoples[k] ? null : C.Peoples[k].style ? ['real', 'style ' + C.Peoples[k].style] : ['named', C.Peoples[k].notYet], 'Community.Peoples');
const TV = vox.TownVenues;
category('venues', cv('Object.keys(VenueTypeHash)'), (k) => !TV[k] ? null : TV[k].form ? ['real', TV[k].form] : ['named', 'not in a cavern town (js/townVenues.js, form null)'], 'TownVenues');
const voxJobs = new Set(Object.values(TV).flatMap(v => Object.keys(v.jobs || {})));
category('jobs', cv('Object.keys(JobTypeHash)'), (k) => voxJobs.has(k) ? ['real', 'a venue\'s job'] : null, 'TownVenues (jobs)');
category('lineages', cv('Canon.Core.lineages.map(l => l.id)'), notBuilt('S7'), null);
category('verbs', cv('Object.keys(Verbs.hash)'), (k) => { const v = vox.Verbs.Rows[k]; return !v ? null : v.does == 'placeholder' ? ['stand-in', v.why] : ['real', v.does]; }, 'Verbs (js/verbs.js)');
const A = vox.Activity;
category('activities', cv('Object.keys(Routine.activityHash)'), (k) => !A.Activities[k] ? null : ['real', 'a placeholder\'s look (bounce and word), at ' + (A.Activities[k].at || 'anywhere')], 'Activity.Activities (js/activities.js)');
category('activity places', cv('Object.keys(Routine.placeHash)'), (k) => !A.Places[k] ? null : k == 'kin' ? ['stand-in', 'home: vox\'s towns keep no kin yet'] : ['real', 'a district of the town'], 'Activity.Places (js/activities.js)');
category('routines', cv('Object.keys(Routine.Data)'), (k) => A.Routines[k] ? ['real', 'copied'] : null, 'Activity.Routines (js/activities.js)');
// The routines are copied whole (js/activities.js): each package, its activity's place and each job's routine must
// match community's, or the check fails naming the difference.
{
	const strip = (p) => JSON.stringify(Object.fromEntries(['if', 'unless', 'from', 'to', 'do', 'at'].filter(k => p[k] !== undefined).map(k => [k, p[k]])));
	for (const k of cv('Object.keys(Routine.Data)')) {
		if (!A.Routines[k]) continue;
		const theirs = cv(`Routine.Data[${JSON.stringify(k)}]`).map(strip), ours = A.Routines[k].map(strip);
		if (theirs.join() != ours.join()) drift.push(`routines: ${k} differs from community's (js/activities.js, Routines): theirs ${theirs.join(' ')}; vox's ${ours.join(' ')}`);
	}
	const theirJobs = cv('JSON.stringify(Object.fromEntries(Object.entries(Routine.forJob)))');
	if (theirJobs != JSON.stringify(A.RoutineForJob)) drift.push(`routines: RoutineForJob differs from community's Routine.forJob: theirs ${theirJobs}`);
	const theirPlaces = cv('JSON.stringify(Object.fromEntries(Object.entries(Routine.activityHash).map(([k, a]) => [k, a.at])))');
	if (theirPlaces != JSON.stringify(A.ActivityPlaces)) drift.push(`routines: ActivityPlaces differs from community's activityHash places: theirs ${theirPlaces}`);
}
const Steps = { lineages: 'S7: entity kinds, each of a lineage, with borrowed shapes' };
console.log('\nINVENTORY (community\'s names, and what vox has for each):');
const missing = [];
for (const c of Inventory) {
	const by = { real: [], 'stand-in': [], named: [], missing: [] };
	for (const n of c.theirs) { const st = c.status(n); by[st ? st[0] : 'missing'].push(n); }
	const counts = Object.keys(by).filter(k => by[k].length).map(k => by[k].length + ' ' + k).join(', ');
	console.log(`  ${c.name} (${c.theirs.length}): ${counts}${c.table ? '' : '; vox has no table yet (' + Steps[c.name] + ')'}`);
	if (by['stand-in'].length) console.log(`    stand-ins: ${by['stand-in'].join(', ')}`);
	if (by.named.length) console.log(`    named, not made: ${by.named.join(', ')}`);
	if (by.missing.length) console.log(`    missing: ${by.missing.join(', ')}`);
	if (c.table && by.missing.length) missing.push(`${c.name}: no row in ${c.table} for ${by.missing.join(', ')}`);
}
// The verbs' contract (Ken, 13 Dec 2026: vox's verbs "adhere to whatever verb standard Community is creating"):
// community's verbs, each its kind, summary, arguments (id, type, optional), refusals and callers, copied into
// js/verbContract.js, which js/verbs.js is checked against as it loads. --contract writes it; otherwise a copy
// that differs from community's is drift.
const contract = JSON.parse(cv('JSON.stringify(Object.fromEntries(Object.entries(Verbs.hash).map(([k, v]) => [k, { kind: v.kind, summary: v.summary, args: (v.args || []).map(a => ({ id: a.id, type: a.type, optional: !!a.optional })), refuses: v.refuses || [], callers: v.callers }])))'));
const contractFile = path.join(__dirname, '..', 'js', 'verbContract.js');
const contractText = `Module.add('verbContract',function() {

	// Community's verbs (community/verbs.js, Verbs.hash), copied by node tools/community.js --contract: what vox's
	// verbs (js/verbs.js) adhere to, by name, kind and arguments (Ken, 13 Dec 2026). Not written by hand: run the
	// tool again when community's verbs change (it fails, naming the difference, until then).
	let VerbContract = ${JSON.stringify(contract, null, '\t').replace(/\n/g, '\n\t')};

	return { VerbContract: VerbContract };
});
`;
if (process.argv.includes('--contract')) { fs.writeFileSync(contractFile, contractText); console.log(`\nwrote ${contractFile}: ${Object.keys(contract).length} verbs`); }
else if (!fs.existsSync(contractFile) || fs.readFileSync(contractFile, 'utf8') !== contractText) drift.push('verbs: js/verbContract.js differs from community\'s verbs (node tools/community.js --contract writes it again; then js/verbs.js answers any change)');
console.log('  ' + vox.Verbs.text());
// Item kinds (js/itemKinds.js, S4; Ken, 18 Dec 2026, x1-x4): vox holds the master table. A kind community proposed in
// its itemKinds.json that vox hasn't taken in (as a placeholder row) is drift, and so are community's broad classes
// (tools/things.js, USES) differing from vox's ItemUses.
{
	const proposed = JSON.parse(fs.readFileSync(path.join(dir, 'itemKinds.json'), 'utf8'));
	if (!Array.isArray(proposed)) throw new Error(`community.js: ${path.join(dir, 'itemKinds.json')} isn't a list of item kinds`);
	const thingsText = fs.readFileSync(path.join(dir, 'tools', 'things.js'), 'utf8');
	const usesM = thingsText.match(/const USES = (\[[^\]]*\]);/);
	if (!usesM) throw new Error('community.js: no `const USES = [...]` in community\'s tools/things.js: where did its broad classes go?');
	const uses = JSON.parse(usesM[1]);
	if (JSON.stringify(uses) !== JSON.stringify(vox.ItemUses)) drift.push(`item kinds: vox's ItemUses (js/itemKinds.js) differs from community's USES (tools/things.js): theirs ${JSON.stringify(uses)}`);
	const untaken = proposed.filter(k => !vox.ItemKinds[k.id]).map(k => k.id);
	if (untaken.length) drift.push(`item kinds: community proposed ${untaken.join(', ')} (itemKinds.json), not taken into js/itemKinds.js: add each as a row, placeholder: true, with its by and said`);
	const kinds = Object.values(vox.ItemKinds);
	// The placeholders' looks (S5, tools/make.js): each one carried wants a sprite, each standing a piece, till the maker makes it.
	const lookless = kinds.filter(k => k.placeholder && ((k.carried && !vox.MadeLooks.sprites[k.id]) || (k.stands && !vox.MadeLooks.pieces[k.id]))).map(k => k.id);
	console.log(`  looks: ${Object.keys(vox.MadeLooks.sprites).length} sprites and ${Object.keys(vox.MadeLooks.pieces).length} pieces made (js/madeLooks.js); ${lookless.length ? 'wanted for ' + lookless.join(', ') + ': node tools/make.js --run makes them' : 'none wanted'}`);
	console.log(`  item kinds: ${kinds.length} in vox (${kinds.filter(k => k.carried).length} carried, ${kinds.filter(k => k.stands).length} built, ${kinds.filter(k => k.placeholder).length} community's placeholders); community proposed ${proposed.length}, ${untaken.length} not taken in`);
}
drift.push(...missing);

if (drift.length) { console.log('\nDRIFT (js/community.js against community\'s files):\n  ' + drift.join('\n  ')); process.exit(1); }
console.log('\nno drift');
