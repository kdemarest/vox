#!/usr/bin/env node
// The Town, stage 1 (js/town.js; design.md, Towns and Areas): builds each seed's town as
// index.html?frame=town&seed=N&plan=crypt does, prints it from above in ASCII (north up; the key is
// under the map) with each district's kind and size, and checks that the lanes reach everything and
// that the carving's walk check passes. A town with a magic sun (js/sun.js) is checked on its
// council's schedule (council.sunHours: 8 hours of night unless it decides otherwise, s2) at
// midnight, dawn (half an hour into the hoist, 06:30), noon and dusk (half way down, 21:30): the
// sun's height, and the light it adds to the plaza's floor under it and to the arrival's: none at
// midnight, the most at noon, by its model (SunModels): a very small town's the little sun (30%),
// every other's the town sun (80%), its light the thresholds' scale (sunScale: 0.375 and 1).
// Stage 2 (js/townVenues.js, community's venues): each town's venues, households and buildings are
// printed, and checked (venueCheck): 20 residents, every adult at work, the venues every town has,
// every building's doorway open 3 wide and 3 high under a lintel with headroom inside, every stand-in.
//
//   node tools/town.js [seed ...] [--plan crypt]   seeds 1..3 by default
//   node tools/town.js --brief [seed ...]          one line a seed, no map
//
// Exits 1 if any broke or failed a check.
const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'dataBlocks.js', 'clock.js', 'sun.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js', 'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'townVenues.js', 'happenings.js', 'town.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js', 'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'cavern.js', 'standingRoom.js', 'organizeTown.js']);

const args = process.argv.slice(2);
let plan = 'crypt', brief = false, depth = null;
const seeds = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--plan') plan = args[++i];
	else if (args[i] === '--brief') brief = true;
	else if (args[i] === '--depth') depth = parseInt(args[++i], 10);	// the depth the town stands at (js/depths.js); play's if left out
	else if (args[i].startsWith('--gen=')) throw new Error('town.js: --gen was retired with the old composition (M7, 9 Dec 2026): every town is composed (js/compose.js)');
	else if (/^-?\d+$/.test(args[i])) seeds.push(parseInt(args[i], 10));
	else throw new Error(`town.js: unknown argument "${args[i]}"`);
}
if (!seeds.length) seeds.push(1, 2, 3);

// The key, the venues' letters from their kinds (js/townVenues.js).
const venueKey = Object.keys(vox.TownKinds).filter(k => vox.TownKinds[k].venue || vox.TownKinds[k].place).map(k => `${vox.TownKinds[k].letter} ${vox.TownKinds[k].name}`).join(', ');
const key = 'key: # cavern wall, . lanes and yards (a very small town\'s bare rock), = path, " its verge (grass), P plaza, M market (its stalls, placed districts: 1: 1×2, 2: 2×3, 3: 3×5), G gardens, L empty lot, S shack, H house, X mansion (the palace, an estate), I inn (the tavern; the traders lodge there), each its room\'s size, ' + venueKey + ' (buildings lower case), + a doorway, % a stand-in, & a piece, @ arrival, T a gate (a blue teleporter to a dungeon)';
// Stage 2's checks (js/townVenues.js; js/town.js, venuesRoll, doorsPlan, roomsLay): 20 residents, every
// adult at work, the venues every town has, each building's doorway open 3 wide and 3 high under a
// lintel with headroom inside, each stand-in a STAND_IN block and each piece its blocks. problems: what's wrong.
function venueCheck(town) {
    const problems = [], g = town.carving.grid, M = vox.Mat;
    const people = town.households.reduce((a, h) => a + h.people.length, 0);
    if (people !== 20) problems.push(`${people} residents, not 20`);
    for (const h of town.households) for (const p of h.people) {
        if (!p.job) problems.push(`someone in ${h.home.id} has no job`);
        else if (p.job !== 'child' && p.job !== 'domestic' && !p.venue) problems.push(`the ${p.job} in ${h.home.id} works nowhere`);
    }
    const have = new Set(town.venues.map(v => v.type.id));
    for (const id of ['palace', 'tavern', 'barracks', 'trainingGrounds', 'well']) if (!have.has(id)) problems.push(`no ${id}`);
    if (!town.park) problems.push('no park');
    for (const d of town.districts) {
        if (!d.k.shell) continue;
        for (const [x, y] of d.door.cells) {
            for (let z = d.feet; z < d.feet + 3; z++) if (g.get(x, y, z) !== M.OPEN) problems.push(`${d.id}'s doorway at (${x},${y},${z}) isn't open`);
            const lintel = g.get(x, y, d.feet + 3);
            if (lintel !== M.WALL && lintel !== M.CEILING && lintel !== M.VOID) problems.push(`${d.id}'s doorway at (${x},${y}) has no lintel`);
        }
        const [sx, sy, sz] = d.standAt;
        for (let z = sz; z < sz + 4; z++) if (g.get(sx, sy, z) !== M.OPEN) problems.push(`inside ${d.id} at (${sx},${sy}) the headroom ends at ${z}`);
    }
    for (const s of town.standIns) if (g.get(...s.at) !== M.STAND_IN) problems.push(`${s.id}'s stand-in for the ${s.what} isn't a STAND_IN block`);
    // Each piece (js/dataPieces.js) its blocks, each cell its own, turned the way it faces.
    for (const s of town.pieces) {
        const piece = vox.TownPieces[s.piece] || (s.piece === vox.KeptHive.key ? vox.KeptHive : null);	// the park's kept hives (js/oilLights.js)
        if (!piece) { problems.push(`${s.id}'s ${s.what} is the piece ${s.piece}, neither a town piece nor the kept hive`); continue; }
        piece.cells.forEach((cell, k) => {
            const name = cell.blocks[piece.symmetric ? 'FRONT' : s.side];
            if (g.get(...s.cells[k]) !== M[name]) problems.push(`${s.id}'s ${s.what} at (${s.cells[k]}) isn't ${name}`);
        });
    }
    return problems;
}
// Where the town's lights burn (Ken, 17 Dec 2026: "inside of towns yes we want no fire vents"): every block of its grid
// as its look resolves it (a mix, each of its blocks), a family of pieces by each side's block; one that burns (fire:
// js/dataBlocks.js) is a problem, named with how many and where the first is.
function lampsCheck(town) {
    const g = town.carving.grid, looks = town.carving.looks, burns = {};
    const fires = (name) => {
        const fam = vox.OilBlocks[name] || vox.FacingBlocks[name];
        const blocks = fam ? ['FRONT', 'BACK', 'LEFT', 'RIGHT'].map(s => fam[s]) : [name];
        return blocks.some(b => { if (!vox.BlockType[b]) throw new Error(`lampsCheck: no block ${b} (from ${name})`); return !!vox.BlockType[b].fire; });
    };
    for (let j = 0; j < g.mat.length; j++) {
        const m = vox.CarveParts.MatName[g.mat[j]];
        if (m === 'VOID' || m === 'OPEN') continue;
        const want = looks[g.look[j]][m];
        if (want === undefined) throw new Error(`lampsCheck: look ${g.look[j]} gives ${m} no block`);
        for (const name of typeof want === 'string' ? [want] : Array.isArray(want) ? want.map(([b]) => typeof b === 'string' ? b : b.name) : Object.keys(want)) if (fires(name)) { burns[name] = burns[name] || { n: 0, at: j }; burns[name].n += 1; }
    }
    return Object.entries(burns).map(([name, b]) => `${b.n} of ${name}, the first at cell ${b.at}`);
}
// The times a town's sun is checked at, by its schedule h.
const sunTimes = (h) => [['midnight', 0], ['dawn', h.rise + (h.up - h.rise) / 2], ['noon', 12], ['dusk', h.lower + (h.down - h.lower) / 2]];
// The sun's height and its light under it and at the arrival at each time (sunState, sunLightAt);
// problems: what's wrong.
function sunCheck(town) {
	const s = town.sun, h = s.hours, at = {}, problems = [];
	if (h !== town.council.sunHours) problems.push('the sun\'s schedule isn\'t its council\'s (council.sunHours)');
	const night = 24 - h.down + h.rise;
	const model = town.small ? 'little sun' : 'town sun';
	if (s.model !== model) problems.push(`the ${s.model}, not the ${model} a ${town.small ? 'very small town' : 'town of lanes'} gets`);
	const k = vox.sunScale(s.model);
	if (night !== 8) problems.push(`${night} hours of night, not the council's default 8 (s2)`);
	for (const [name, hours] of sunTimes(h)) {
		const st = vox.sunState(hours, h, {});
		const sun = { x: s.x, y: s.y, z: s.low + (s.high - s.low) * st.height, strength: st.strength * k };
		at[name] = { height: st.height, z: sun.z, under: vox.sunLightAt(sun, s.x, s.y, 0, 0, 0, 1), arrival: vox.sunLightAt(sun, town.spawnAt[0] + 0.5, town.spawnAt[1] + 0.5, 0, 0, 0, 1) };
	}
	if (at.midnight.height !== 0 || at.midnight.under !== 0 || at.midnight.arrival !== 0) problems.push('at midnight the sun is up or gives light');
	if (at.noon.height !== 1 || !(at.noon.under > 0.7 * k)) problems.push(`at noon the plaza under the ${s.model} gets ${at.noon.under.toFixed(2)}, not over ${(0.7 * k).toFixed(2)}`);
	if (!(at.noon.arrival > 0.1 * k)) problems.push(`at noon the arrival gets ${at.noon.arrival.toFixed(2)}, not over ${(0.1 * k).toFixed(2)}`);
	if (!(at.noon.under > at.dawn.under && at.dawn.under > 0) || Math.abs(at.dawn.under - at.dusk.under) > 1e-9) problems.push('the light doesn\'t rise from dawn to noon, or dusk isn\'t as dawn');
	return { at, problems, night };
}

// A house keeps its size, furnished for its household (Ken, 18 Dec 2026, v3; js/dress.js, Dressing.mustOf): built as the
// town builds one (js/town.js, roomsPlan), for households of 4, 6 and 8, it holds no bunk bed, one and two. problems: what's wrong.
function bunksCheck(town) {
	const problems = [], sl = town.tables.purpose('house').dress.sleeps;
	for (const n of [4, 6, 8]) {
		const want = Math.max(0, Math.ceil((n - sl.n) / sl.each));
		let room;
		try { room = vox.StandingRoom.build(vox.StandingRoom.plan({ purpose: 'house', envelope: 'built', theme: town.plan, builders: town.style, seed: 7, tables: town.tables, household: n })); }
		catch (e) { problems.push(`a house for ${n} broke: ${e.message}`); continue; }
		const got = room.pieces.filter(q => q.what === sl.more).length;
		if (got !== want) problems.push(`a house for ${n} has ${got} ${sl.more}s, not ${want}`);
	}
	return problems;
}

let failed = 0, bunks = null;
for (const seed of seeds) {
	let town;
	try { town = vox.Compose.area({ organizer: 'town', areaKind: plan, seed, depth: depth === null ? vox.Depths.play : depth }, { lookAnyway: true }).organizer; }
	catch (e) { failed += 1; console.log(`town ${plan} ${seed}: BROKE: ${e.stack}`); continue; }
	const c = town.carving;
	const sun = town.sun ? sunCheck(town) : null;
	const venues = venueCheck(town), lamps = lampsCheck(town);
	if (bunks === null) {	// once a run: the house's growth doesn't depend on the seed
		bunks = bunksCheck(town);
		if (bunks.length) failed += 1;
		console.log(`houses for big households (bunks check): ${bunks.length ? 'FAILED: ' + bunks.join('; ') : 'passed: for 4, 6 and 8, none, one and two bunk beds'}`);
	}
	if (c.problems || (sun && sun.problems.length) || venues.length || lamps.length) failed += 1;
	console.log(`town ${plan} ${seed}: lamps check: ${lamps.length ? 'FAILED: ' + lamps.join('; ') : 'passed: nothing in it burns'}`);
	const venuesBrief = venues.length ? 'venues FAILED: ' + venues.join('; ') : `${town.districts.filter(d => d.k.shell).length} buildings, ${town.pieces.length} pieces, ${town.standIns.length} stand-ins, ${town.venues.length} venues`;
	const sunBrief = !sun ? 'no sun' : sun.problems.length ? 'sun FAILED: ' + sun.problems.join('; ') : `${town.sun.model} up to ${town.sun.high}, ${sun.night} hours of night, noon light ${sun.at.noon.under.toFixed(2)} under it, ${sun.at.noon.arrival.toFixed(2)} at the arrival`;
	if (brief) {
		const n = (k) => town.districts.filter(d => d.kind === k).length;
		// The style (TownOrganizer.styleRoll): a dwarven town's buildings cut into the wall, its terraces' heights and stairs.
		const styleBrief = town.style == 'human' ? 'human; ' : `${town.style}: ${town.districts.filter(d => d.intoWall).length} in the wall, terraces ${town.terraceList.filter(t => t.rise).map(t => t.rise).join(' ') || 'none'}, ${town.planner ? town.planner.stairs.length : 0} stairs; `;
		console.log(`town ${plan} ${seed}: ${c.problems ? 'FAILED: ' + c.problems.split('\n').slice(1, 3).map(s => s.trim()).join('; ') : 'passed'} (${town.W}×${town.D}, ${n('plaza')} plaza, market ${town.market.w}×${town.market.h} with ${town.market.room.places.length} stalls, ${n('mansion')}X ${n('house')}H ${n('shack')}S for ${town.people} people, an inn for ${town.lodged} traders, ${n('gardens')} gardens, ${n('lot')} lots; ${town.districts.length} districts, ${town.small ? 'very small: paths' : 'lanes'}; ${venuesBrief}; ${sunBrief}; ${styleBrief}${town.attempt + 1} tries, ${town.ms} ms)`);
	}
	else {
		const lines = !sun ? [] : ['  the sun\'s light on the floor (js/sun.js): ' + sunTimes(town.sun.hours).map(([name, hours]) => `${name} ${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.round(hours % 1 * 60)).padStart(2, '0')} height ${sun.at[name].height.toFixed(2)} (z ${sun.at[name].z.toFixed(1)}), ${sun.at[name].under.toFixed(2)} under it, ${sun.at[name].arrival.toFixed(2)} at the arrival`).join('; '), '  sun check: ' + (sun.problems.length ? 'FAILED: ' + sun.problems.join('; ') : 'passed')];
		lines.push('  venue check (stage 2): ' + (venues.length ? 'FAILED: ' + venues.join('; ') : 'passed: 20 residents, every adult at work; a palace, tavern, barracks with training grounds, well and park; every doorway open 3 wide and 3 high under a lintel, headroom of 4 inside; every stand-in a STAND_IN block, every piece its blocks'));
		console.log(town.map() + '\n' + key + '\n' + town.text() + '\n' + lines.map(l => l + '\n').join(''));
	}
}
console.log(`${seeds.length - failed} of ${seeds.length} passed`);
process.exit(failed ? 1 : 0);
