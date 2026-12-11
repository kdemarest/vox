Module.add('finish',function() {

	// The Finish (design.md, Words; Ken, 7 Dec 2026): the one sequence every area runs once its spaces
	// are built, whatever organized it (js/compose.js): the seal, the niches, the locks, the cuts, the
	// oil, the ways home and to town, the doors, the decor, the half steps, the spawn, the walk check,
	// the traps, the classical dress.
	//
	// Each step works on the records (js/compose.js: the spaces, connectors, volumes and cuts) and the
	// blocks (comp.carving), and says when it has nothing to work on: skip(comp, options) gives why
	// it's left out, or null; it is left out, and why is kept (comp.skipped, in comp.text()), never
	// silently. A step's run(carving, comp, options) does it; one that returns a string was left out
	// after all, for that reason.
	//
	// M1 (9 Dec 2026): the steps were the old carving's finishing steps (Carving.finish), in its order,
	// and the old and new compositions built the same dungeon block for block; the swap (M7, 9 Dec 2026)
	// deleted the old, and the steps are the Finish's alone. M2 (9 Dec 2026): towns run it too. What decides a step there: a literal volume (a
	// Test Box's) takes no step that changes blocks; doors hang only in doorways into carved spaces; the
	// steps that work on pieces' records (niches, oil, decor, traps, the classical dress, the wall lights)
	// leave out an area of none (a town's spaces are built and open); the ways home and to town need the
	// story's home and entry; the spawn is the organizer's own where no space is the entry (a town's
	// arrival, a box's player).
	//
	// options (all optional, each a choice the page or a tool makes, not a value read):
	//   lookAnyway  a failed walk check doesn't throw but is kept in carving.problems (the game plays it, to look)
	//   chasm, river  true or false: has one or not, whatever the seed rolls (?chasm=1, ?river=0)
	//   classical   false: no classical dress (tools/classical.js compares)

	let Options = [ 'lookAnyway', 'chasm', 'river', 'classical' ];

	// Left out where no space is one of the layers' rooms (Composition.pieces): what the step works on
	// (doorways, lights, niches, halls' floors, sites) is theirs.
	let pieces = (what) => (comp) => comp.pieces().length ? null : 'none of the layers\' rooms: '+what;
	let role = (r,what) => (comp) => comp.role(r).length ? null : 'no space is the '+r+': '+what;
	// Left out where the area's volume is literal (Volume.literal: a Test Box's blocks are exactly as said).
	let literal = (what) => (comp) => comp.literal() ? 'the area\'s volume is literal: '+what : null;

	// The area's own volume: the one in no other (one only).
	let areaVolume = (comp) => {
		let top = comp.volumes.filter( v => v.parent === null );
		if( top.length != 1 ) throw new Error( 'Finish: '+top.length+' volumes are in no other ('+top.map( v => v.id ).join(', ')+'), not 1: the area\'s own' );
		return top[0];
	};

	// The chasm and the river (Ken, 1 Dec 2026: each in a fifth of dungeons, by the seed; options.chasm
	// and .river say instead), where the area's volume lets them cross: the river cut first, the chasm
	// (Pull, js/rift.js) after it; then the organizer's own cuts (the pit's shaft). One rolled where the
	// volume lets none cross isn't cut, and the carving says so (leftOut); one asked for there is a loud
	// error, since it can't be had.
	let cuts = (c,comp,options) => {
		if( options.chasm === 'A' ) throw new Error( 'Finish: chasm Method A (?chasm=A) was deleted on 3 Dec 2026 (u6); the chasm is Method B, the line its far side is pulled apart along (js/rift.js, Pull): ask for ?chasm=1 (or ?chasm=B)' );
		let roll = c.story.rng( 'meta' ), CutChance = CarveParts.CutChance;
		let has = { chasm: roll.intRange( 0, 100 ) < CutChance.chasm };
		has.river = roll.intRange( 0, 100 ) < CutChance.river;
		for( let k of [ 'chasm', 'river' ] ) if( options[k] !== undefined ) has[k] = !!options[k];	// optional: said, not rolled
		let area = areaVolume( comp );
		let barred = [ 'chasm', 'river' ].filter( k => !area.crossedBy(k) );
		let asked = barred.filter( k => options[k] );
		if( asked.length ) throw new Error( 'Finish: '+asked.map( k => 'a '+k ).join(' and ')+' asked for (?chasm=, ?river=; options.chasm, options.river), but the area\'s volume '+area.id+' lets none cross'+( area.cuts.why ? ' ('+area.cuts.why+')' : '' )+': leave them out (?chasm=0&river=0)' );
		let rolledOut = barred.filter( k => has[k] );
		c.leftOut = rolledOut.length ? rolledOut.map( k => 'a '+k ).join(' and ')+' rolled, not cut: the area\'s volume '+area.id+' lets none cross'+( area.cuts.why ? ' ('+area.cuts.why+')' : '' ) : null;
		for( let k of barred ) has[k] = false;
		let crossing = (k) => comp.volumes.filter( v => v.crossedBy(k) ).map( v => v.id );
		c.pull = null;
		c.rift = null;
		// The river is cut first, the chasm after it (Pull): the river never runs in a chasm that isn't cut yet.
		let river = has.river ? new River( c ).prepare( false ) : null;
		c.river = river ? river.cut() : null;
		if( c.river ) comp.cut( { id: 'the river', kind: 'river', way: area.crossedBy('river'), crosses: crossing('river'), made: c.river } );
		if( has.chasm ) {
			c.rift = new Pull( c ).cut( river && river.leads );
			comp.cut( { id: 'the chasm', kind: 'chasm', way: area.crossedBy('chasm'), crosses: crossing('chasm'), made: c.rift } );
		}
		// The organizer's own cut (the pit's shaft, js/pit.js), into the finished blocks as the others: one at most,
		// as the carving keeps one (organized; none for an ordinary dungeon).
		let own = comp.cuts.filter( x => x.way == 'own' );
		if( own.length > 1 ) throw new Error( 'Finish: '+own.length+' cuts of an organizer\'s own ('+own.map( x => x.id ).join(', ')+'); the carving keeps one (organized)' );
		c.organized = own.length ? ( own[0].made = own[0].own( c ) ) : null;
	};

	// The walk (Carving.walkAll): held to the walk check (comp.walk 'check'), or walked only, for the
	// monsters' Nav ('walk': a Test Box, carving.walked). Notables walking can't get to and back from are
	// moved, or bridged to (Carving.check).
	// What the organizer found wrong as it organized (comp.problems: a town's lanes) is held to with it,
	// all under the organizer's title (comp.brokenTitle); with none (a dungeon's), the walk check's own
	// message is the whole of it.
	let walk = (c,comp,options) => {
		if( comp.walk == 'walk' ) { c.walked = c.walkAll(); return; }
		let w = c.walkAll(), failed = null;
		try { c.check( w ); }
		catch( e ) { failed = e; }
		if( !comp.brokenTitle ) {
			if( comp.problems.length ) throw new Error( 'Finish: organizer '+comp.spec.organizer+' found problems ('+comp.problems.join('; ')+') but gave no title for them (comp.brokenTitle)' );
			c.problems = failed ? failed.message : null;
			if( failed && !options.lookAnyway ) throw failed;
			return;
		}
		let problems = comp.problems.concat( failed ? [ failed.message ] : [] );
		c.problems = problems.length ? comp.brokenTitle+':\n  '+problems.join('\n  ') : null;
		if( c.problems && !options.lookAnyway ) throw new Error( c.problems );
	};

	// The classical dress (js/classical.js; Ken, 6 Dec 2026: never interfering with generation): last of
	// all, kept off the spawn, the waypoints and the traps (Decor.dress); then the walk again, and a
	// dress that broke it is a loud error (kept in problems with lookAnyway).
	let classical = (c,comp,options) => {
		c.classical = null;
		if( options.classical === false ) return 'options.classical is false';
		c.classical = Decor.dress( c, c.trapSites );
		if( c.classical.placed.length ) {
			try { c.check( c.walkAll() ); }
			catch( e ) {
				let msg = 'Carving: the classical dress (js/classical.js) broke the walk check: '+e.message;
				if( !options.lookAnyway ) throw new Error( msg );
				c.problems = msg;
			}
		}
		return null;
	};

	// Rock (WALL, FLOOR, CEILING) no open block touches, of the 26 round it, or on the grid's edge: VOID
	// (the Massive's carve, js/massive.js). How many.
	let hollow = (g) => {
		let Mat = CarveParts.Mat, isOpen = CarveParts.isOpen, mat = g.mat, sx = g.sx, sy = g.sy, sz = g.sz, near = [];
		for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near.push( (dx*sy + dy)*sz + dz );
		let gone = [], i = 0;
		for( let x=0 ; x<sx ; ++x ) for( let y=0 ; y<sy ; ++y ) for( let z=0 ; z<sz ; ++z, ++i ) {
			let m = mat[i];
			if( m != Mat.WALL && m != Mat.FLOOR && m != Mat.CEILING ) continue;
			if( x == 0 || y == 0 || z == 0 || x == sx-1 || y == sy-1 || z == sz-1 || !near.some( o => isOpen( mat[i+o] ) ) ) gone.push(i);
		}
		for( let k of gone ) mat[k] = Mat.VOID;
		return gone.length;
	};

	// The doorways a door may hang in (design.md, Kits, K3): into a carved space, each with its site (Carving.hangDoors).
	let doorways = (comp) => comp.connectors.filter( x => {
		if( x.kind != 'doorway' || !x.joins.some( j => comp.byId[j] && comp.byId[j].envelope == 'carved' ) ) return false;
		if( !x.site ) throw new Error( 'Finish: the doorway '+x.id+' into a carved space has no site for its door (Carving.hangDoors; design.md, Kits, K3)' );
		return true;
	} );
	// The steps, in order (each says why it comes where it does). kit: a step every organizer's area should
	// have, which one skips only saying why (its skips; design.md, Kits, k2).
	let FinishSteps = [
		{ name: 'seal', skip: literal( 'nothing is sealed but as it was laid' ), run: (c,comp) => { c.seal(); if( comp.pieces().length ) c.sealed += c.roomsSealed; } },	// the pieces sealed some themselves (Carving.buildRoom)
		// Rock no open block touches, emptied (as the layers' grid holds only sealed rock): a cavern's masses
		// are built solid (the Massive's hub, its raised districts, the wall's fill), and it is never seen.
		{ name: 'hollow', skip: (comp) => areaVolume( comp ).kind == 'cavern' ? null : 'the area\'s volume is no cavern: only a cavern\'s masses are built solid', run: (c) => { c.hollowed = hollow( c.grid ); } },
		{ name: 'niches', kit: true, skip: pieces( 'the niches are the pieces\' (fillNiches)' ), run: (c) => c.fillNiches() },
		{ name: 'locks', kit: true, skip: (comp) => comp.connectors.some( x => x.kind == 'hall' ) ? null : 'no hall to lock (lockDoors: the story\'s locks are on halls\' doorways)', run: (c) => c.lockDoors() },
		{ name: 'cuts', skip: literal( 'no cut crosses it' ), run: cuts },
		// A wall light left with no wall: a cut, or a piece laid over another's wall (a dungeon's, uncut: sewer
		// 2's font), or a font set out in the open (a Massive's landing). By the area's volume (wallLights):
		// dropped, or hung in mid air as a lantern (Ken, 6 Dec 2026: "just put them in mid air").
		{ name: 'lights cut away', skip: literal( 'its lights are as said' ), run: (c,comp) => {
			if( areaVolume( comp ).wallLights == 'drop' ) { c.lightsCutAway = c.dropLightsCutAway(); return null; }
			let g = c.grid, Mat = CarveParts.Mat;
			c.lanternsHung = 0;
			for( let i=0 ; i<g.mat.length ; ++i ) if( g.mat[i] == Mat.FONT_LARGE && !c.wallSide( ...g.coords(i) ) ) { g.mat[i] = Mat.LANTERN_HUNG; ++c.lanternsHung; }
			return null;
		} },
		{ name: 'oil', kit: true, skip: pieces( 'the oil keeps to the pieces\' walls and floors (layOil)' ), run: (c) => { c.oil = c.layOil(); } },
		{ name: 'way home', kit: true, skip: role( 'home', 'the way home\'s teleporter is in its wall (homeDoor)' ), run: (c,comp) => {
			c.homeDoor( comp.role('home')[0] );
			let entry = comp.role('entry');
			if( entry.length != 1 ) throw new Error( 'Finish: the way home leads to the entry, but '+entry.length+' spaces are the entry' );
			comp.connector( { id: 'the way home', kind: 'teleporter', joins: [ comp.role('home')[0].id, entry[0].id ], envelope: null, lock: null, piece: null, source: c.home } );
		} },
		// By envelope: a door hangs in a doorway into a carved space (hangDoors: a worked room's, by the
		// theme's doorFrequency); a built space's stays open, 3 wide and 3 high, for monsters up to 2.8 tall (js/town.js).
		{ name: 'doors', kit: true, skip: (comp) => doorways( comp ).length ? null
			: comp.connectors.some( x => x.kind == 'doorway' ) ? 'no doorway into a carved space: a built space\'s stays open, 3 wide and 3 high (js/town.js)' : 'no doorway to hang a door in', run: (c,comp) => c.hangDoors( doorways( comp ).map( x => x.site ) ) },
		{ name: 'decor', kit: true, skip: pieces( 'the decor stands by the pieces\' doorways and walls (Decor.place)' ), run: (c) => { c.decor = Decor.place( c ); } },
		{ name: 'half steps', skip: literal( 'its steps are as said' ), run: (c) => c.halfSteps() },
		{ name: 'spawn', kit: true, skip: (comp) => {
			if( comp.role('entry').length ) return null;
			if( !comp.carving.spawn ) throw new Error( 'Finish: no space is the entry, to spawn in, and the organizer '+comp.spec.organizer+' set no spawn of its own' );
			return 'no space is the entry: the organizer set the spawn';
		}, run: (c,comp) => {
			let entry = comp.role('entry');
			if( entry.length != 1 ) throw new Error( 'Finish: the spawn is in the entry, but '+entry.length+' spaces are the entry' );
			let o = comp.organizer;
			if( typeof o.waypoints != 'function' ) throw new Error( 'Finish: organizer '+comp.spec.organizer+' has no waypoints(carving, comp): the walk check\'s places past the spawn (design.md, Kits, K2)' );
			c.spawnIn( entry[0], () => o.waypoints( c, comp ) );
		} },
		{ name: 'way to town', kit: true, skip: role( 'entry', 'the way to town is in the entry\'s wall (cutTownDoor)' ), run: (c,comp) => {
			c.cutTownDoor( comp.role('entry')[0] );
			comp.connector( { id: 'the way to town', kind: 'teleporter', joins: [ comp.role('entry')[0].id, 'area:town' ], envelope: null, lock: null, piece: null, source: c.townDoor } );
		} },
		{ name: 'walk', skip: null, run: walk },
		{ name: 'traps', kit: true, skip: pieces( 'the traps\' rules place them by the pieces\' doorways, floors and walls (Traps.sites)' ), run: (c) => { c.trapSites = Traps.sites( c ); } },
		{ name: 'classical', kit: true, skip: pieces( 'the classical dress is the pieces\' (Decor.dress)' ), run: classical },
		{ name: 'wall lights', skip: literal( 'its lights are as said' ), run: (c) => c.checkWallLights() },	// every light on a wall has its wall
	];

	let Finish = {
		steps: FinishSteps,
		run(comp,options) {
			for( let k in options ) if( !Options.includes(k) ) throw new Error( 'Finish: option '+k+' is not one of '+Options.join(', ') );
			for( let step of FinishSteps ) {
				let why = step.skip ? step.skip( comp, options ) : null;
				// A kit step skipped for want of what the organizer didn't make (design.md, Kits, k2): the
				// organizer says why that's right for it (its skips), or it's a loud error, so a new organizer
				// can't quietly go without one. A literal volume (a Test Box's) changes no blocks: none apply.
				if( why && step.kit && !comp.literal() ) {
					let o = comp.organizer, said = o.skips && o.skips[step.name];
					if( !said ) throw new Error( 'Finish: organizer '+comp.spec.organizer+' ('+o.constructor.name+') skips the step '+step.name+' ('+why+') without saying why that\'s right for it: list it in its skips, with the reason, or make it what the step needs (design.md, Kits, k2)' );
					why += '; the organizer: '+said;
				}
				if( !why ) why = step.run( comp.carving, comp, options );
				if( why ) comp.skipped.push( { step: step.name, why: why } );
				else comp.ran.push( step.name );
			}
			return comp;
		},
	};

	return {
		Finish: Finish,
	};
});
