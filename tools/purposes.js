// Prints what is around one in vox's spaces, as JSON, for community's people to know their environs (community's
// tools/environs.js; HANDOFF-environs.md, Wanted 1, 18 Dec 2026: Ken, "this must be drawn from vox's data, never
// guessed"). vox keeps the tables (js/purposes.js, Purposes; js/story.js, StoryPlans; js/dress.js, DressThemes and
// StubKinds; js/organizeMine.js, MineParts; js/traps.js; js/town.js) and the list of what loads them.
//
//   node tools/purposes.js     one line: { purposes, names, venues, homes, dungeons, traps }
//
// purposes: { <purpose>: { tags, envelopes, what, must, props, kinds, rows, lives, features, stubs, by, stall, sleeps } }, every
//   purpose of every area: a dungeon's rooms, a town's venues (each a purpose of its id, js/townVenues.js) and homes,
//   the Massive's districts. From its dress (js/dress.js reads it):
//     must      what a room of it always holds, one each: e.g. [ 'double bed', 'BED', 'TABLE', ... ]
//     props     { prop: weight }: what stands along its free walls, picked by weight (more weight, more of it)
//     kinds     the creatures that stand in a dungeon room of it, in place of its theme's (dungeons.<d>.kinds)
//     rows      a crop it is planted in rows of (a garden's MUSHROOM)
//     lives     what lives in it whatever the theme: { kind, n: [ least, most ] } (a pasture's chickens)
//   features    what its room is built around (room.defining, always; room.want, when it fits): a dais, a pool
//   stubs       the side rooms it may have: { kind: { weight, props } } (StubKinds: a vestry's racks and urns)
//   by          a theme's own version of it, in place of the whole: { <theme>: the same fields } (a cistern's shrine)
//   stall       where it stands, if not a space of its own: { in: 'market', kind: 'trader' }, a stall of the market; its
//               must and props are the stall's (the visiting traders' caravans)
//   sleeps      a home's: { n, more, each }: its must sleeps n; a household past n adds a more for each each more of
//               them (a house: 4, and a bunk bed for each 2 past that). Give a home's household's size, and add them.
//   Names: a name in capitals is one of vox's blocks (BED, TABLE, BONEPILE); one in lower case a piece built of
//   blocks (double bed, hearth). names says what people call each: { BONEPILE: 'bone pile', 'double bed': 'double bed' }.
// names: every name the purposes use, and what people call it (js/dress.js, Props: name).
// venues: { <community's venue id>: where it is }: { purpose } (a purpose of that name, above), { gate, dungeon } (its
//   workers go beyond the town's gate to that dungeon, dungeons.<dungeon>: the miners to the mines), or { none: why }
//   (no place in a cavern town, or one of community's fake venues, out and about).
// homes: which purpose a home is, and by what: by its household's size, nothing else (js/town.js, homesFor).
// dungeons: { <community's dungeon id>: { theme, called, purposes: { role: { purpose: weight } }, kinds, boss,
//   swimmers, traps, ... } }: each of community's Canon.Core.dungeons, as vox's StoryPlans theme builds it. A room's
//   role: entry (where one comes in), E, M, H (easy, middling, hard rooms along the way), R (a rest room, with loot),
//   climax (the boss's), key and treasure (a side way's end holding a key, or treasure), home (the way home's foyer).
//   Each role's purposes by weight. kinds: the creatures standing in its rooms (a purpose's own kinds instead, where
//   it has them); boss: the climax's; swimmers: what lives in its water. The mines are dug and dwelt by their state
//   (states: working, unsanctioned, kobold, abandoned, ancient; share, % of mines), and a flooded level's (flooded).
// traps: what traps are, and where they go: halls, stairs and doorways, never a room's own purpose.
const voxload = require('./voxload.js');

const FILES = [ 'utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js',
	'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js',
	'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'organizeMine.js', 'cavern.js', 'organizeRegion.js',
	'organizePlaceholder.js', 'townVenues.js', 'town.js', 'happenings.js', 'dataBlocks.js', 'perf.js', 'tactics.js', 'entities.js' ];

const vox = voxload( FILES );
const need = (name) => { if( !vox[name] ) throw new Error( 'purposes: vox exports no '+name+' (its module is in FILES?)' ); return vox[name]; };
const Purposes = need( 'Purposes' ), StoryPlans = need( 'StoryPlans' ), DressThemes = need( 'DressThemes' ), StubKinds = need( 'StubKinds' );
const MineParts = need( 'MineParts' ), TrapKinds = need( 'TrapKinds' ), TownKinds = need( 'TownKinds' );
const Props = need( 'Props' ), DistrictKinds = need( 'DistrictKinds' ), TownVenues = need( 'TownVenues' );

// A purpose's parts, or a theme's version of them (by).
const stubsOf = (room) => {
	if( !room || !room.stubs ) return {};
	const out = {};
	for( const k in room.stubs.kinds ) {
		if( !StubKinds[k] ) throw new Error( 'purposes: a stub kind '+k+' that StubKinds (js/dress.js) hasn\'t' );
		out[k] = { weight: room.stubs.kinds[k], props: StubKinds[k].props };
	}
	return out;
};
const partsOf = (room,dress) => {
	const d = dress || {};
	return {
		must: d.must || [], props: d.props || {}, kinds: d.kinds || null, rows: d.rows || null, lives: d.lives || null,
		features: room ? ( room.defining || [] ).concat( room.want || [] ) : [], stubs: stubsOf( room ),
	};
};
const purposes = {};
for( const name in Purposes.table ) {
	const p = Purposes.table[name];
	let out = Object.assign( { tags: p.tags, envelopes: p.envelopes, what: p.what || null }, partsOf( p.room, p.dress ) );
	if( p.stall ) {	// a stall of the market (js/roomDistricts.js, DistrictKinds), furnished as that is
		const k = DistrictKinds[p.stall];
		if( !k ) throw new Error( 'purposes: Purposes.'+name+'.stall is '+p.stall+', no kind of DistrictKinds (js/roomDistricts.js)' );
		out = Object.assign( out, partsOf( null, k.dress ), { stall: { in: 'market', kind: p.stall } } );
	}
	if( p.dress && p.dress.sleeps ) out.sleeps = p.dress.sleeps;
	if( p.by ) {
		out.by = {};
		for( const theme in p.by ) out.by[theme] = partsOf( p.by[theme].room || p.room, p.by[theme].dress || p.dress );
	}
	purposes[name] = out;
}

// What people call each name the purposes use (Props: a block's name, a piece's its own).
const names = {};
const named = (n) => {
	if( !Props[n] ) throw new Error( 'purposes: '+n+', which a purpose names, is no prop (js/dress.js, Props)' );
	names[n] = Props[n].name;
};
for( const name in purposes ) {
	const all = [ purposes[name] ].concat( Object.values( purposes[name].by || {} ) );
	for( const o of all ) {
		o.must.forEach( named );
		Object.keys( o.props ).forEach( named );
		if( o.rows ) named( o.rows );
		for( const k in o.stubs ) Object.keys( o.stubs[k].props ).forEach( named );
	}
	if( purposes[name].sleeps ) named( purposes[name].sleeps.more );
}

// Where each of community's venues is (js/townVenues.js, form): its purpose; beyond a gate; or nowhere, and why.
const Gates = { mines: 'mines' };	// a gate's plan to community's dungeon id (Themes, below)
const venues = {};
for( const id in TownVenues ) {
	const v = TownVenues[id];
	if( v.form === null ) venues[id] = { none: 'not in a cavern town: it has no river or lake' };
	else if( v.form == 'none' ) venues[id] = { none: 'no place of its own: one of community\'s fake venues, out and about' };
	else if( v.form == 'gate' ) {
		if( !Gates[v.gate] ) throw new Error( 'purposes: TownVenues.'+id+' works beyond the '+v.gate+' gate, which Gates (tools/purposes.js) doesn\'t name a dungeon for' );
		venues[id] = { gate: v.gate, dungeon: Gates[v.gate] };
	}
	else {
		if( !purposes[id] ) throw new Error( 'purposes: TownVenues.'+id+' (form '+v.form+') has no purpose of its id (js/purposes.js)' );
		venues[id] = { purpose: id };
	}
}

// Homes: a household's size picks its home (js/town.js, homesFor and the households): no fortune, nothing else.
for( const k of [ 'shack', 'house', 'mansion' ] ) if( !TownKinds[k] || !TownKinds[k].holds ) throw new Error( 'purposes: TownKinds.'+k+' holds no one (js/town.js)' );
const homes = {
	rule: 'a home holds one household, and its size picks it: a shack holds '+TownKinds.shack.holds+' (two adults), a house '+TownKinds.house.holds+' (two adults and their children), a mansion '+TownKinds.mansion.holds+' (the ruler\'s or a noble\'s: a family of four and two servants). The first mansion is the palace, the ruler\'s; a second (a quarter of towns) an estate, a noble\'s. Their purposes are those: shack, house, palace, estate.',
	bigger: 'a household bigger than its home holds keeps that home, which keeps its size: a house furnished for it, a '+purposes.house.sleeps.more+' for each '+purposes.house.sleeps.each+' past '+purposes.house.sleeps.n+' (purposes.house.sleeps; Ken, 18 Dec 2026)',
	byHousehold: { shack: 'shack', house: 'house', ruler: 'palace', noble: 'estate' },
	holds: { shack: TownKinds.shack.holds, house: TownKinds.house.holds, palace: TownKinds.mansion.holds, estate: TownKinds.mansion.holds },
};

// Community's dungeon ids (community/canonCore.js, Canon.Core.dungeons) to vox's themes (StoryPlans).
const Themes = { crypt: 'crypt', sewer: 'sewer', cistern: 'cistern', cave: 'cave', deepHalls: 'deephall', mines: 'mines' };
const dungeons = {};
for( const id in Themes ) {
	const plan = StoryPlans[Themes[id]];
	if( !plan ) throw new Error( 'purposes: no StoryPlans.'+Themes[id]+' for community\'s '+id );
	const o = { theme: plan.name, called: plan.called, purposes: plan.purposes, traps: plan.traps === null ? 'each kind\'s own rate' : plan.traps };
	const d = DressThemes[plan.name];
	if( d ) Object.assign( o, { kinds: d.kinds, boss: d.boss, swimmers: d.swimmers ? d.swimmers.kinds : [] } );
	else {
		// The mines are dug, not dressed by theme: who is in them is their state's (MineStates, Dwellers).
		if( plan.organizer != 'mine' ) throw new Error( 'purposes: StoryPlans.'+plan.name+' has no DressThemes row and isn\'t dug' );
		const { MineStates, Dwellers } = MineParts;
		o.states = {};
		for( const s in MineStates ) {
			const st = MineStates[s], dw = Dwellers[st.dwellers];
			o.states[s] = { share: st.share, dwellers: st.dwellers, kinds: Object.keys( dw.kinds ), peaceful: dw.peaceful, lit: st.lit, traps: st.traps };
		}
		o.flooded = { kinds: Object.keys( Dwellers.drowned.kinds ) };
		o.traps = 'by its state (states.<s>.traps)';
	}
	dungeons[id] = o;
}

const traps = {
	kinds: Object.keys( TrapKinds ),
	where: 'in a dungeon\'s halls, at its stairs and doorways, never in its first room or the halls off it: a trap is the way\'s, not a room\'s, so no purpose holds one',
	levels: 'a dungeon\'s traps: none, low (10% of each kind\'s sites), medium (30%), high (70%), or each kind\'s own rate',
};

for( const id in venues ) if( venues[id].dungeon && !dungeons[ venues[id].dungeon ] ) throw new Error( 'purposes: venues.'+id+' names the dungeon '+venues[id].dungeon+', not one of dungeons' );

process.stdout.write( JSON.stringify( { purposes, names, venues, homes, dungeons, traps } )+'\n' );
