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
	// steps that read the kit's sites (niches, oil, decor, traps, the classical dress: Sites, K4) leave out
	// an area none of whose rooms or halls gives them (a town's spaces are built and open); the ways home and to town need the
	// story's home and entry; the spawn is the organizer's own where no space is the entry (a town's
	// arrival, a box's player).
	//
	// options (all optional, each a choice the page or a tool makes, not a value read):
	//   lookAnyway  a failed walk check doesn't throw but is kept in carving.problems (the game plays it, to look)
	//   chasm, river  true or false: has one or not, whatever the seed rolls (?chasm=1, ?river=0)
	//   classical   false: no classical dress (tools/classical.js compares)
	//   formations  false: no caves' formations (tools/formations.js compares)
	//   spacing     a whole number of blocks the lighting pass spaces lights by, in place of the theme's; 0, none taken (?spacing=)

	let Options = [ 'lookAnyway', 'chasm', 'river', 'classical', 'formations', 'spacing' ];

	// Left out where no room or hall gives the kit its sites (Sites; design.md, Kits, K4).
	let sited = (what) => (comp) => comp.connectors.some( x => x.sites ) || comp.spaces.some( s => s.sites && s.envelope == 'carved' ) ? null : 'no room or hall gives sites: '+what;
	let role = (r,what) => (comp) => comp.role(r).length ? null : 'no space is the '+r+': '+what;
	// Left out where the area's plan (StoryPlans, js/story.js) asks for none of a feature (K5). Its field is
	// genuinely optional: most plans ask for no feature, and say nothing of it.
	let planned = (field,what) => (comp) => comp.literal() ? 'the area\'s volume is literal: no '+what : comp.carving.story.plan[field] ? null : 'its plan asks for no '+what+' (StoryPlans\' '+field+')';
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
		// The river's air (Ken, 18 Dec 2026, o1): air vents where its water is more than half a breath from air, once the
		// chasm is cut too (Carving.airRiver). A river that found no way (river.none) has no water of its own.
		if( c.river && !c.river.none ) c.river.vents = c.airRiver( c.river, c.kit.doorways.flatMap( d => d.cols ) );
		// The organizer's own cut (the pit's shaft, js/pit.js), into the finished blocks as the others: one at most,
		// as the carving keeps one (organized; none for an ordinary dungeon).
		let own = comp.cuts.filter( x => x.way == 'own' );
		if( own.length > 1 ) throw new Error( 'Finish: '+own.length+' cuts of an organizer\'s own ('+own.map( x => x.id ).join(', ')+'); the carving keeps one (organized)' );
		c.organized = own.length ? ( own[0].made = own[0].own( c ) ) : null;
	};

	// The walk (Carving.walkAll): held to the walk check (comp.walk 'check'), or walked only, for the
	// entities' Nav ('walk': a Test Box, carving.walked). Notables walking can't get to and back from are
	// moved, or bridged to (Carving.check).
	// What the organizer found wrong as it organized (comp.problems: a town's lanes) is held to with it,
	// all under the organizer's title (comp.brokenTitle); with none (a dungeon's), the walk check's own
	// message is the whole of it.
	let walk = (c,comp,options) => {
		if( comp.walk == 'walk' ) { c.walked = c.walkAll(); return; }
		let w = c.walked = c.walkAll(), failed = null;	// kept: where the cast may stand (js/cast.js)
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
	// The caves' formations (js/formations.js; Ken, 13 Dec 2026), after the dress, the same way: all passable, so the walk
	// is the same, and checked again to prove it.
	let formations = (c,comp,options) => {
		c.formations = null;
		if( options.formations === false ) return 'options.formations is false';	// tools/formations.js, to compare without them
		let t0 = Date.now();
		// What ran before them: a step its organizer skips (its skips: a town's traps, decor and dress) laid nothing.
		let ran = (step,field) => {
			if( comp.skipped.some( s => s.step == step ) ) return null;
			if( !c[field] ) throw new Error( 'Finish: the '+step+' step ran but left no carving.'+field+' (the formations come after it)' );
			return c[field];
		};
		let traps = ran( 'traps', 'trapSites' ), decor = ran( 'decor', 'decor' ), classical = comp.skipped.some( s => s.step == 'classical' ) ? null : c.classical;
		c.formations = Decor.formations( c, traps || [], ( decor ? decor.placed : [] ).concat( classical ? classical.placed : [] ) );
		c.formations.ms = Date.now() - t0;	// tools/formations.js says it (Ken, 13 Dec 2026: whether a town's cavern's sites are too many)
		if( c.formations.placed.length ) {
			try { c.check( c.walkAll() ); }
			catch( e ) {
				let msg = 'Carving: the caves\' formations (js/formations.js) broke the walk check: '+e.message;
				if( !options.lookAnyway ) throw new Error( msg );
				c.problems = msg;
			}
		}
		return null;
	};
	// The lighting pass (Ken, 16 Dec 2026: "what if we did a lighting post pass, and simply removed any light that was
	// within two blocks of another light"; notes n12–n14, rooms far too bright): once every light is laid, the strongest
	// first (js/carve.js, ThinLights' rank; then the grid's order), each light within the theme's spacing (RoomThemes'
	// lighting.spacing, js/room.js) of one kept, in every direction (the larger of its distances across, along and up),
	// is taken away, leaving what its row says (a light's own near, if its row says, in place of the spacing). Only the lights laid count (ThinLights, and the classical niche's candle:
	// js/classical.js, ClassicalThins). carving.lightsThinned: [ { at: [x,y,z], mat, by: [x,y,z] the one kept } ].
	let spaceLights = (c,comp,options) => {
		let theirs = c.lighting.spacing, spacing = options.spacing === undefined ? theirs : options.spacing;	// options.spacing: optional, a page's or tool's choice
		if( !Number.isInteger( theirs ) || theirs < 0 ) throw new Error( 'Finish: the theme\'s lighting.spacing is '+theirs+', not a whole number of blocks (js/room.js, RoomThemes)' );
		if( !Number.isInteger( spacing ) || spacing < 0 ) throw new Error( 'Finish: options.spacing is '+spacing+', not a whole number of blocks' );
		let { Mat, MatName, ThinLights } = CarveParts, g = c.grid, rows = new Map();
		let mat = (name,where) => { if( Mat[name] === undefined ) throw new Error( 'Finish: '+where+' names '+name+', no material (js/carve.js, Mat)' ); return Mat[name]; };
		for( let [name,row] of Object.entries( ThinLights ).concat( Object.entries( ClassicalThins ) ) ) {
			let where = 'the light '+name+' (ThinLights or ClassicalThins)';
			if( row.near !== undefined && ( !Number.isInteger( row.near ) || row.near < 0 ) ) throw new Error( 'Finish: '+where+' has near '+row.near+', not a whole number of blocks' );
			rows.set( mat( name, where ), { rank: row.rank, leaves: mat( row.leaves, where ), over: row.over ? { mat: mat( row.over.mat, where ), leaves: mat( row.over.leaves, where ) } : null,	// over: optional, as ThinLights says
				near: row.near === undefined ? spacing : Math.min( row.near, spacing ) } );	// near: optional, the spacing; never more than it

		}
		let found = [];
		for( let i=0 ; i<g.mat.length ; ++i ) { let r = rows.get( g.mat[i] ); if( r ) found.push( { i, r } ); }
		found.sort( (a,b) => b.r.rank - a.r.rank || a.i - b.i );
		let cell = spacing+1, kept = new Map(), key = (x,y,z) => x+','+y+','+z;
		c.lightsThinned = [];
		for( let { i, r } of found ) {
			let [x,y,z] = g.coords(i), bx = Math.floor(x/cell), by = Math.floor(y/cell), bz = Math.floor(z/cell), near = null;
			for( let dx=-1 ; dx<=1 && !near ; ++dx ) for( let dy=-1 ; dy<=1 && !near ; ++dy ) for( let dz=-1 ; dz<=1 && !near ; ++dz ) {
				for( let q of kept.get( key( bx+dx, by+dy, bz+dz ) ) || [] ) {	// an empty bucket: none kept there
					if( Math.max( Math.abs(q[0]-x), Math.abs(q[1]-y), Math.abs(q[2]-z) ) <= r.near ) { near = q; break; }
				}
			}
			if( !near ) {
				let k = key( bx, by, bz );
				if( !kept.has(k) ) kept.set( k, [] );
				kept.get(k).push( [x,y,z] );
				continue;
			}
			if( r.over ) {
				if( !g.has(x,y,z+1) || g.get(x,y,z+1) != r.over.mat ) throw new Error( 'Finish: the lighting pass takes the '+MatName[g.mat[i]]+' at ('+x+','+y+','+z+'), but over it is '+( g.has(x,y,z+1) ? MatName[g.get(x,y,z+1)] : 'the grid\'s edge' )+', not its '+MatName[r.over.mat] );
				g.set( x, y, z+1, r.over.leaves );
			}
			c.lightsThinned.push( { at: [x,y,z], mat: MatName[g.mat[i]], by: near } );
			g.mat[i] = r.leaves;
		}
		return null;
	};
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
	// The sites the kit steps read (design.md, Kits, K4), whatever organized the area: each carved space's
	// that gives sites (its rooms), each connector's that gives them (its halls: a blu's halls, a mine's
	// tunnels), and each doorway's door site (K3). The steps read these, never an organizer's own layout,
	// so a new organizer gets the traps, the oil and the decor by giving its sites. SiteNames is the
	// contract: what each site is; a step reading one its organizer didn't give is a loud error naming it.
	// Each is read when first asked (after the cuts, which may move them: the chasm's pull), then kept.
	// All in the grid's blocks.
	let SiteNames = {
		room: {
			columns:	'its floor\'s columns, by local "x,y": { x, y (the grid\'s), feet, top, and the blu\'s floor, stair, stub }',
			doorMids:	'its doorways\' middle columns, [x,y] each (K2)',
			standIn:	'where one stands in it, [x,y,feet] (K2)',
			facing:		'the way on from it, a Compass step (K2: the entry\'s)',
			enteredAt:	'where one comes in to it (K2: the home\'s)',
			stairs:		'its own flights of stairs, each { cols: [[x,y]...], feet: the floor it climbs from } (a fire gout at its foot)',
			purpose:	'what it is for (js/purposes.js): its lamps, its hives',
			natural:	'true where no one made it (a cave\'s): no lamps hung where the theme hangs them in every worked room',
			worked:		'true where people dressed its stone (js/room.js, program.worked): the obelisks, the moulding, the classical dress',
			ledges:		'its balconies and loggias, each { kind, front: [[x,y,feet]...] } (a pair of lamps over its front row\'s ends)',
			pillars:	'its free-standing columns (built: a capital at its foot, the column\'s shaft over it), each { x, y, feet, bx, by: local, the seed\'s key } (a ladder up one)',
			feet:		'its floor\'s height (its moulding\'s band over it)',
			wallHigh:	'how high its walls are, from its floor (its moulding under its ceiling)',
			features:	'what is built in it, each { feature (columns, pilasters, dais, chasm...), sites: [{ blocks: [[bx,by] local]... }] } (js/room.js, inside.taken: the classical dress)',
			ceiling:	'its ceiling\'s kind (js/room.js, program.ceiling: the classical dress\'s coffers)',
		},
		hall: {
			ends:		'{ from, to }: the spaces it runs from and to, as the story walks it',
			traps:		'its trap sites: [{ site, why, kinds: [TrapKinds\' names], and plates, or nozzle and face, or button and walls }] (js/hall.js, trapSites)',
			turns:		'where it opens into another\'s side: [{ door: [x,y], into: a Compass index, feet, room }] (a fireball shooter in the far wall)',
			run:		'its floor along its way: { cols: [{ x, y, feet, top, i: its block along line }...], line: [{ rise: a step there }...] } (the oil\'s seeps)',
			ledges:		'its balconies and loggias, as a room\'s',
			worked:		'true where people dressed its stone (js/dress.js, hallWorked: the classical dress)',
			piece:		'its piece (js/hall.js, Hall): its bays and its at(), for the classical dress (a blu\'s hall\'s; read only in a classical theme)',
		},
		// A cavern's (its volume's sites; Ken, 13 Dec 2026, d2: "the giant cave around a town or a massive is natural"):
		// the rock no one built, and the ground on it, round and between the spaces that stand in it. Only the steps that
		// read caverns take them (the formations, so far); the rest read rooms and halls.
		cavern: {
			own:		'(x,y,z) => true where the block is the cavern\'s own (its rock: wall, roof, ground), not anything built in it (Cavern.groundSites, js/cavern.js)',
			columns:	'every open block with a solid one under it, in order: [{ x, y, feet }...] (in a building too: what grows needs the cavern\'s own rock beside it)',
			wild:		'how much of its theme\'s shares grows in it, 0..1 (a town\'s folk knock down most of what grows where they live)',
		},
		// A doorway's (its connector's site, K3): its of ({ hall, room, cols, blocks, into, feet, rough, main }), and
		// mainPath, on the story's main path (the obelisks, the cistern's door lamps); worked, into a worked room.
		doorway: {
			mainPath:	'true where its hall is on the story\'s main path',
			worked:		'true where the room it leads into is worked',
		},
	};
	class Sites {
		constructor(comp) {
			let one = (r) => { let s = comp.role(r); if( s.length > 1 ) throw new Error( 'Finish: '+s.length+' spaces are the '+r+' ('+s.map( x => x.id ).join(', ')+'), not one at most' ); return s.length ? s[0].id : null; };
			this.entry = one( 'entry' );	// null: no space is (a town's, a box's)
			this.home = one( 'home' );		// null: no space is (a mine's: its story has none)
			this.rooms = comp.spaces.filter( s => s.envelope == 'carved' && s.sites ).map( s => this.view( s, 'room' ) );
			this.halls = comp.connectors.filter( x => x.sites ).map( x => this.view( x, 'hall' ) );
			this.caverns = comp.volumes.filter( v => v.sites ).map( v => this.view( v, 'cavern' ) );
			this.comp = comp;
		}
		// Read when first asked, as the cuts may have moved them (the chasm's pull).
		get doorways() {
			if( !this.doorways_ ) this.doorways_ = doorways( this.comp ).map( x => {
				for( let name in SiteNames.doorway ) if( typeof x.site[name] != 'boolean' ) throw new Error( 'Finish: the doorway '+x.id+'\'s site has no '+name+' ('+SiteNames.doorway[name]+'): its organizer gives it (design.md, Kits, K4)' );
				return Object.assign( {}, x.site.of, { mainPath: x.site.mainPath, worked: x.site.worked } );
			} );
			return this.doorways_;
		}
		view(rec,kind) {
			let out = { id: rec.id, role: rec.role === undefined ? null : rec.role }, kept = {};	// a connector has no role
			for( let name in SiteNames[kind] ) Object.defineProperty( out, name, { get() {
				if( !( name in kept ) ) {
					let f = rec.sites[name];
					if( typeof f != 'function' ) throw new Error( 'Finish: the '+kind+' '+rec.id+' gives no site '+name+' ('+SiteNames[kind][name]+'): its organizer gives it, for the kit steps (design.md, Kits, K4)' );
					kept[name] = f();
				}
				return kept[name];
			} } );
			return out;
		}
	}

	// The steps, in order (each says why it comes where it does). kit: a step every organizer's area should
	// have, which one skips only saying why (its skips; design.md, Kits, k2).
	let FinishSteps = [
		{ name: 'seal', skip: literal( 'nothing is sealed but as it was laid' ), run: (c,comp) => { c.seal(); if( comp.pieces().length ) c.sealed += c.roomsSealed; } },	// the pieces sealed some themselves (Carving.buildRoom)
		// Rock no open block touches, emptied (as the layers' grid holds only sealed rock): a cavern's masses
		// are built solid (the Massive's hub, its raised districts, the wall's fill), and it is never seen.
		{ name: 'hollow', skip: (comp) => areaVolume( comp ).kind == 'cavern' ? null : 'the area\'s volume is no cavern: only a cavern\'s masses are built solid', run: (c) => { c.hollowed = hollow( c.grid ); } },
		{ name: 'niches', kit: true, skip: sited( 'the niches are the rooms\' and halls\' (fillNiches)' ), run: (c) => c.fillNiches() },
		{ name: 'locks', kit: true, skip: (comp) => comp.connectors.some( x => x.kind == 'hall' ) ? null : 'no hall to lock (lockDoors: the story\'s locks are on halls\' doorways)', run: (c) => c.lockDoors() },
		{ name: 'cuts', skip: literal( 'no cut crosses it' ), run: cuts },
		// The features any area's data switches on (design.md, Kits, K5): after the cuts, so none is cut
		// open, and before the organizer's own dress, so none lands on a prop or a lantern. A volume's flood
		// (Volume.flood), a lift (its connector), sealed chambers and a gate (its plan's chambers and gate).
		{ name: 'flood', skip: (comp) => comp.literal() ? 'the area\'s volume is literal: nothing floods' : comp.volumes.some( v => v.flood ) ? null : 'no volume floods (Volume.flood)',
			run: (c,comp) => { let keep = c.kit.doorways.flatMap( d => d.cols ); c.floods = comp.volumes.filter( v => v.flood ).map( v => c.flood( v, c.kit.halls, keep, c.river && c.river.opened ? c.river.opened : [] ) ); } },	// no river, or none cut (river.none): nothing spared
		{ name: 'lift', skip: (comp) => comp.literal() ? 'the area\'s volume is literal: no lift is cut' : comp.connectors.some( x => x.kind == 'lift' ) ? null : 'no lift (a connector of kind lift)', run: (c,comp) => {
			let lifts = comp.connectors.filter( x => x.kind == 'lift' );
			if( lifts.length > 1 ) throw new Error( 'Finish: '+lifts.length+' lifts ('+lifts.map( x => x.id ).join(', ')+'); the game runs one an area (js/play.js, liftFrame)' );
			if( !lifts[0].site ) throw new Error( 'Finish: the lift '+lifts[0].id+' has no site (Carving.cutLift)' );
			c.cutLift( lifts[0].site, c.floods );
		} },
		{ name: 'chambers', skip: planned( 'chambers', 'sealed chambers' ), run: (c) => c.sealChambers( c.story.plan.chambers, c.kit.halls, c.story.rng( 'chambers' ) ) },
		{ name: 'gate', skip: planned( 'gate', 'a gate' ), run: (c) => c.hangGate( c.kit ) },
		// The organizer's own dress (a mine's rock, timber, lanterns, props and dwellers: js/organizeMine.js),
		// once the features are in; an organizer that dresses its spaces as it builds them has none.
		{ name: 'dress', skip: (comp) => typeof comp.organizer.dress == 'function' ? null : 'its organizer dresses its spaces as it builds them', run: (c,comp) => comp.organizer.dress( c, comp ) },
		// A cavern's wall lights high over its ground (Volume.wallLightsUpTo; Ken, 16 Dec 2026: "remove all the wall lighting on
		// town cave walls and massive cave walls, higher than about 8 blocks"): after the dress, so none laid by any is missed,
		// and before the lights cut away, so only those on the cavern's own rock are judged.
		{ name: 'high wall lights', skip: (comp) => comp.literal() ? 'the area\'s volume is literal: its lights are as said' : comp.volumes.some( v => v.wallLightsUpTo !== undefined ) ? null : 'no volume limits its wall lights\' height (Volume.wallLightsUpTo)', run: (c,comp) => {
			c.highWallLightsDropped = 0;
			for( let v of comp.volumes ) {
				if( v.wallLightsUpTo === undefined ) continue;	// genuinely optional: most volumes keep every light
				let cav = c.kit.caverns.find( k => k.id == v.id );
				if( !cav ) throw new Error( 'Finish: volume '+v.id+' limits its wall lights\' height but gives no cavern sites (Volume.sites; SiteNames\' cavern)' );
				if( !v.box ) throw new Error( 'Finish: volume '+v.id+' limits its wall lights\' height but has no box to look in' );
				c.highWallLightsDropped += c.dropHighWallLights( v.box, cav.own, v.wallLightsUpTo, v.id );
			}
		} },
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
		{ name: 'oil', kit: true, skip: sited( 'the oil keeps to the halls\' runs and the rooms\' floors (layOil)' ), run: (c) => { c.oil = c.layOil(); } },
		{ name: 'way home', kit: true, skip: role( 'home', 'the way home\'s teleporter is in its wall (homeDoor)' ), run: (c,comp) => {
			c.homeDoor( comp.role('home')[0] );
			let entry = comp.role('entry');
			if( entry.length != 1 ) throw new Error( 'Finish: the way home leads to the entry, but '+entry.length+' spaces are the entry' );
			comp.connector( { id: 'the way home', kind: 'teleporter', joins: [ comp.role('home')[0].id, entry[0].id ], envelope: null, lock: null, piece: null, source: c.home } );
		} },
		// By envelope: a door hangs in a doorway into a carved space (hangDoors: a worked room's, by the
		// theme's doorFrequency); a built space's stays open, 3 wide and 3 high, for entities up to 2.8 tall (js/town.js).
		{ name: 'doors', kit: true, skip: (comp) => doorways( comp ).length ? null
			: comp.connectors.some( x => x.kind == 'doorway' ) ? 'no doorway into a carved space: a built space\'s stays open, 3 wide and 3 high (js/town.js)' : 'no doorway to hang a door in', run: (c,comp) => c.hangDoors( doorways( comp ).map( x => x.site ) ) },
		{ name: 'decor', kit: true, skip: sited( 'the decor stands by the rooms\' doorways, walls and pillars (Decor.place)' ), run: (c) => { c.decor = Decor.place( c ); } },
		// The cold's (js/frost.js), in any area below freezing: after the oil (its pitch sets) and the decor (its
		// moulding runs where an icicle would hang), before the walk, which walks on the ice.
		{ name: 'frost', skip: (comp) => comp.literal() ? 'the area\'s volume is literal: nothing freezes' : Frost.skip( comp.tables.conditions ), run: (c,comp) => { Frost.run( c, comp ); } },
		{ name: 'half steps', skip: literal( 'its steps are as said' ), run: (c) => c.halfSteps() },
		// The way to town first, then the spawn before it (Ken, 14 Dec 2026: "when I start in a dungeon, I should probably just
		// be on this side of the blue teleporter, and I should probably be facing the exit door of the room").
		{ name: 'way to town', kit: true, skip: role( 'entry', 'the way to town is in the entry\'s wall (cutTownDoor)' ), run: (c,comp) => {
			c.cutTownDoor( comp.role('entry')[0] );
			comp.connector( { id: 'the way to town', kind: 'teleporter', joins: [ comp.role('entry')[0].id, 'area:town' ], envelope: null, lock: null, piece: null, source: c.townDoor } );
		} },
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
		// Gouges in a cavern's walls (Volume.gouges; Gouges, js/cavern.js), after the dress and the spawn (so nothing is laid in
		// them, and their floors join the walk check's places), before the walk: each one walks to up its vine.
		{ name: 'gouges', skip: (comp) => comp.literal() ? 'the area\'s volume is literal: nothing is dug' : comp.volumes.some( v => v.gouges ) ? null : 'no volume asks for gouges (Volume.gouges)', run: (c,comp) => {
			c.gouges = [];
			for( let v of comp.volumes ) {
				if( !v.gouges ) continue;	// genuinely optional: most volumes ask for none
				let cav = c.kit.caverns.find( k => k.id == v.id );
				if( !cav ) throw new Error( 'Finish: volume '+v.id+' asks for gouges but gives no cavern sites (Volume.sites; SiteNames\' cavern)' );
				c.gouges.push( ...c.gouge( v.gouges, cav, c.story.rng( 'gouges '+v.id ), v.id ) );
			}
			for( let o of c.gouges ) c.waypoints.push( { at: o.at, what: o.id+', up its vine' } );
		} },
		{ name: 'walk', skip: null, run: walk },
		// The walk again at each swing of Balgur's breath that freezes or thaws what the area's own warmth doesn't
		// (js/frost.js, otherSwings; Ken, 13 Dec 2026, d1): play settles the ice to the hour (js/settle.js), so
		// the area must walk frozen and thawed alike. Then back to its own warmth.
		{ name: 'walk the day', skip: (comp) => {
			let f = comp.carving.frost;
			if( !f ) return 'nothing freezes in it';
			if( comp.walk != 'check' ) return 'its walk isn\'t held to the check';
			return Frost.otherSwings( f ).length ? null : 'its ice is the same at every hour';
		}, run: (c,comp,options) => {
			for( let swing of Frost.otherSwings( c.frost ) ) {
				Frost.settleGrid( c, swing );
				try { c.check( c.walkAll() ); }
				catch( e ) {
					let msg = 'Carving: at the breath\'s '+( swing > 0 ? '+' : '' )+swing+' °F (js/depths.js, Breath), its ice '+( swing > 0 ? 'thawed' : 'frozen' )+', the walk check fails: '+e.message;
					if( !options.lookAnyway ) throw new Error( msg );
					c.problems = ( c.problems ? c.problems+'\n' : '' )+msg;
				}
				finally { Frost.settleGrid( c, 0 ); }
			}
		} },
		// The commission's named ones, each in a space its filter picks (js/cast.js; Ken, 13 Dec 2026).
		{ name: 'cast', skip: (comp) => comp.spec.cast === undefined || !comp.spec.cast.length ? 'its commission named no one' : null, run: (c,comp) => { Cast.place( c, comp ); } },
		{ name: 'traps', kit: true, skip: sited( 'the traps\' rules place them by the halls\' and rooms\' sites (Traps.sites)' ), run: (c) => { c.trapSites = Traps.sites( c ); } },
		{ name: 'classical', kit: true, skip: sited( 'the classical dress keeps to the rooms\' and halls\' sites (Decor.dress)' ), run: classical },
		{ name: 'formations', kit: true, skip: (comp) => comp.volumes.some( v => v.sites ) ? null : sited( 'the formations keep to natural rooms\' and caverns\' sites (Decor.formations)' )( comp ), run: formations },
		// The lighting pass, once every light is laid (the classical dress's niches' candles and the formations' too).
		{ name: 'light spacing', kit: true, skip: (comp) => comp.literal() ? 'the area\'s volume is literal: its lights are as said' : comp.carving.lighting ? null : 'the area has no theme\'s lighting (Carving.lighting: js/room.js, RoomThemes) to space its lights by', run: spaceLights },
		{ name: 'wall lights', skip: literal( 'its lights are as said' ), run: (c) => c.checkWallLights() },	// every light on a wall has its wall
	];

	let Finish = {
		steps: FinishSteps,
		SiteNames: SiteNames,
		run(comp,options) {
			for( let k in options ) if( !Options.includes(k) ) throw new Error( 'Finish: option '+k+' is not one of '+Options.join(', ') );
			comp.carving.kit = new Sites( comp );	// what the kit steps read (K4)
			comp.carving.beyond = areaVolume( comp ).beyond;	// what the world holds where nothing was built (Carving.toWorld)
			// What the feature steps make (K5): none, where they don't run (the game reads them all).
			Object.assign( comp.carving, { floods: [], lift: null, chambers: [], gasPockets: [], gate: null, frost: null, cast: [], lightsThinned: [] } );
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
