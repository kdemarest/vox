Module.add('bluHall',function() {

	// Halls built as pieces from a route: the blu's step 2 (design.md, Blueprint, the room ↔ layout
	// contract). The layout (js/bluLayout.js, step 3) routes a hall from one room's connection spot
	// to another's; this builds that hall complete in its own grid, a Piece (js/carve.js), for the
	// blu to place and compose as it does the rooms (step 1). Every hall of a blu dungeon is one
	// (migration step 2: js/carve.js, Carving.buildHallPiece, from the layout's hall);
	// `node tools/bluhall.js <seed> [--theme X]` builds stand-in routes and prints them.
	//
	// The strategy, which keeps one copy of each rule:
	//   - The hall's forms are today's own: Dressing.dressHall (js/dress.js) runs on the route as it
	//     would on a layout's hall, borrowed with a stand-in `this` whose grid answers from the route
	//     and its neighbours (route.near) instead of the dungeon's. So widenings, colonnades, raised
	//     ceilings, arches, timber sets, pits, water, lights, niches, rough walls and squeezes come
	//     out by the same tables (DressThemes) and the same code.
	//   - Each unit's form is carved by today's Carving.carveHallForm (js/carve.js), borrowed the
	//     same way, writing into this piece through an adapter that takes the dungeon's world blocks
	//     to the piece's local ones and lifts each unit to its floor (its feet, in blocks).
	//   - New here, since today's halls can't do them: elevations in blocks, not levels (a room placed
	//     lower leaves a hall to climb 7, design.md's example), so the stairs are planned here (planClimb),
	//     a stair unit rising 1 to 3 blocks, a step a block; and the ceiling over stairs and landings
	//     follows from the floor round each column (a block's ceiling 2 over the highest floor
	//     beside it), which gives today's stairCeiling and landing lift for full stairs and the
	//     same shape for partial ones.
	//   - Ported, small: the doorways (ported from the old layout's Carving.frameDoors, deleted in u2: the 1×2 door, its lips and lintel; rough
	//     corners into natural rooms), timber posts (timberPosts), the seal (sealArrays), and the
	//     trap sites of the kinds in js/traps.js (TrapKinds' sites), as data in the piece's blocks.
	//   - Its add-ons (Ken, 3 Dec 2026: "add alcoves to halls, sometimes in pairs or triplets,
	//     sometimes not. Halls are allowed to have stubs, with connectors of many types. a hall can even
	//     have a balcony, with an inset wall slot for a ladder, or a narrow stair."), new here: planned
	//     before the piece is sized (planAddOns), so the piece grows to hold them, and cut before the
	//     seal (carveAddOns). His ledge up the wall is of two kinds, as the rooms' (js/bluLayout.js;
	//     Ken, 3 Dec 2026, b24: "Both exist. So a balcony is partly inset, and loggia are fully
	//     inset"): a loggia, wholly in the wall, and a balcony, its front edge a block out over the
	//     hall's floor. Each holds three straight level units of the hall (its host and the two
	//     beside it), or where none has room two (alcoves, one: Spans, b28) on its side: no widening,
	//     swerve, niche, light, pit, water, colonnade, timber or squeeze there, and nothing of it
	//     within reach of the hall's other units, the rooms or the other add-ons (addOnFits).
	// It writes into nothing outside the piece and changes nothing in dress.js or carve.js.
	//
	//   new BluHall( route, { theme, seed, worked, ruined, want } ).build()
	//
	// route: what the layout returns for one hall, in its frame:
	//   id: the hall's id (H3);
	//   units: [ { x, y } ], the hall's path of units (u = 3 blocks), from the first room's spot to
	//     the second's: units[0] and the last are the units beside the rooms' spot units (one unit, a
	//     hall of none between two rooms wall to wall, is both, a doorway each side);
	//   ends: two, each { into, feet, room, natural }: into, the Compass facing from the end unit into
	//     its room; feet, the arrival height there (world blocks: the spot's floor, or its loggia's or balcony's);
	//     room, the room's id; natural (optional: the hall's own kind if not said), whether the room
	//     is natural, so its doorway is a rough opening of its rock;
	//   stretch: [ r0, r1 ] (optional: [0,0]): blocks each end unit reaches on past its 3 toward its
	//     room, level, so its doorway's row is that much further out (u3: rooms stand at any block, so a
	//     hall runs any number of blocks between its doorways; js/bluLayout.js);
	//   width: 3 or 5 (optional: 3), the blocks across it (design.md, Why sizes are fixed: 3 lets a body
	//     2.8 across by). A gallery of 5 has every level straight unit away from its ends (and the units
	//     beside them) widened both ways (a colonnade's, where its theme draws one); its stairs, turns,
	//     pits and ends stay 3, the promise;
	//   role: 'main' or 'spur' (optional: main), as the story's hall, for its lights and water rules;
	//   toward: the difficulty of the room it leads to (optional: M; a spur's sleepers are the theme's
	//     spurEnd's, so the carving gives it only for a main hall), for its niches' sleepers;
	//   near: [ [x,y] ] (optional): units others own near the hall (rooms, other halls), into which
	//     nothing of its widens. The spot units beyond its ends are always near.
	// opts: theme (DressThemes' name), seed, worked (true: made by people, false: a natural passage),
	//   ruined (optional: false), whether the dungeon is dilapidated; want (optional: each by its
	//   AddOnChance, BalconyShare): { alcoves, stub, loggia, balcony }, each true to insist on one (a loud
	//   error if none fits), false to have none, for stand-ins and tests; loggia and balcony both true
	//   make one of each.
	//
	// What it makes:
	//   piece: the Piece, its world placement in piece.at (no turns: the route is in the layout's frame);
	//   units: the route's units with their feet (blocks), rise (a stair's, signed; 0 level) and level;
	//   forms, dress: as js/dress.js decides them (dress.forms, lights, niches, crawls);
	//   spots: one per end: { end, room, into, unit, feet, natural (the room's), rough (a rough
	//     opening, no door to hang: the room or the hall natural, h6), main, landing (level blocks
	//     past the doorway before the first step, Infinity on a level hall; h8), door: [lx,ly,lz] the doorway's
	//     middle block at its feet, cols: its row's three local columns, frame: [[lx,ly,lz]] its lips
	//     and lintel (none for a rough one's open corners), beyond: the room's blocks past it that
	//     the hall leaves void (the room's socket) }; main: true, a main door (a hall meeting a room),
	//     the only kind a door's trap may go at (Ken, 3 Dec 2026, h8), as Carving.doorways' main;
	//   traps: the sites where traps can go, each { site, kinds, unit, why, ... }, in local blocks:
	//     'stair foot' (the fire gout's plates, the row in front of a flight's foot), 'turn' (the
	//     fireball shooter's nozzle in the wall ahead, facing back toward the hall's start), 'mid'
	//     (the wall spear's button and its two walls). Nothing is placed. Add-ons add 'alcove' (the
	//     shooter's nozzle in a 1-wide alcove's back wall, facing across). A stub's join and a
	//     loggia's or balcony's way up lead internally, so they offer none (Ken, 3 Dec 2026, h8: "only
	//     'main' doors are trap-eligible, not doors that lead internally"; a narrow stair up to a
	//     balcony never gets traps).
	//   addons: each { kind: 'alcoves' | 'stub' | 'loggia' | 'balcony', unit (its host), sides, what (its variety, in
	//     words), reach: [lx,ly,lz] a place in it the walk must reach, ... }; decor: the sites they offer
	//     for decor, each { site, unit, at: [lx,ly,lz], why }. Nothing is placed.
	//   capacity: the most blocks the route can climb or fall (BluHall.capacity).

	let U = 3;
	let Margin = 2;	// blocks round the hall's units in its grid: the wall's row, and a niche's rock behind it
	// Stair units in a row at most (Ken, 3 Dec 2026, h5: "if you need five consecutive stairs, fine,
	// but aim for fewer when space permits"): planClimb takes the fewest in a row the route allows.
	let FlightMost = 5;
	// Level blocks at least between a doorway and the first step (Ken, 3 Dec 2026, h8: "when possible,
	// a landing of 3 or 2 is strongly desirable between a door and stairs"): the end unit's two rows
	// past the doorway's, since an end is never a stair. Measured on each spot (landings); a loud
	// error below it. A loggia's or balcony's narrow stair has "a little latitude" by Ken's word, and has 2 to 4.
	let LandingLeast = 2;
	// The most stair units a straight run of L units holds with no more than R in a row.
	let holds = (L,R) => L - Math.floor( L/(R+1) );
	// Add-ons (design.md, Step 2, Add-ons): % of halls that try for each, worked and natural. Not Ken's
	// numbers; a first guess (h9). A ledge is up the wall: a loggia, or a balcony BalconyShare in 100
	// where one fits (ledgeAt), as the rooms' (js/bluLayout.js, BalconyShare; a first guess, b24).
	let AddOnChance = { alcoves: { worked: 45, natural: 30 }, stub: { worked: 25, natural: 20 }, ledge: { worked: 12, natural: 8 } };
	let BalconyShare = 40;
	let Wants = [ 'alcoves', 'stub', 'loggia', 'balcony' ];	// opts.want's kinds
	let WantAgain = 4;	// more passes over the hosts for an add-on opts.want insists on, each drawing anew
	// A balcony's edge keeps the hall's own headroom under it: at least this many open blocks.
	let UnderEdge = U;
	// The stretches of straight level units each kind of add-on may hold, longest first (Ken, 3 Dec
	// 2026, b28, agreed: "(a) alcoves fit a single unit, (b) add-ons sit on a 2-unit stretch", so
	// crypt and cistern, with their short halls, get add-ons too). A stretch of two or one is tried
	// only where none of three has room. An add-on's blocks stay within its stretch's rows, less a
	// row at each end, which the next unit's swerve or widening may reach: of three units, rows -3
	// to 3 of the host's middle; of two (the host and the next), 0 to 3; of one, its middle row.
	let Spans = { alcoves: [ 3, 2, 1 ], stub: [ 3, 2 ], loggia: [ 3, 2 ], balcony: [ 3, 2 ] };
	// A ladder's material by the side its wall is on (js/carve.js, RungSides: LADDER_LEFT's wall is x-).
	let LadderOn = (C) => 'LADDER_'+( C.x > 0 ? 'RIGHT' : C.x < 0 ? 'LEFT' : C.y > 0 ? 'BACK' : 'FRONT' );

	let loaded = false;	// checked once: asked in every dirOf
	let parts = () => {
		if( loaded ) return CarveParts;
		for( let name of [ 'CarveParts', 'Carving', 'Dressing', 'DressThemes', 'RoomThemes', 'LightMoods', 'mixSeed', 'Random' ] ) {
			if( typeof window[name] === 'undefined' ) throw new Error( 'BluHall: needs '+name+' loaded first (js/carve.js, js/dress.js, js/room.js, js/story.js, js/utilities.js)' );
		}
		loaded = true;
		return CarveParts;
	};
	let rng = (...p) => { let g = new Random.PseudoGenerator(); g.seed( mixSeed( ...p ) ); return g; };
	// How far along a stair (0, 1, 2) a block at (i,j) in its unit is, climbing toward dir (as js/carve.js).
	let along = (i,j,dir) => dir==0 ? j : dir==1 ? i : dir==2 ? 2-j : 2-i;

	class BluHall {
		constructor(route,opts) {
			let { Compass } = parts();
			if( !route || !route.id ) throw new Error( 'BluHall: a route needs an id' );
			let id = route.id;
			if( !opts || !DressThemes[opts.theme] ) throw new Error( 'BluHall '+id+': theme '+(opts && opts.theme)+' is not one of '+Object.keys(DressThemes).join(', ')+' (DressThemes, js/dress.js)' );
			if( !Number.isInteger( opts.seed ) ) throw new Error( 'BluHall '+id+': seed '+opts.seed+' is not a whole number' );
			if( typeof opts.worked != 'boolean' ) throw new Error( 'BluHall '+id+': worked is '+opts.worked+', not true or false' );
			let units = route.units;
			// One unit is a hall of none (js/bluLayout.js: two rooms wall to wall, the rock unit between
			// them): both its doorways in that unit, one each side.
			if( !Array.isArray(units) || units.length < 1 ) throw new Error( 'BluHall '+id+': needs at least one unit, beside both rooms' );
			let seen = new Set();
			units.forEach( (u,k) => {
				if( !Number.isInteger(u.x) || !Number.isInteger(u.y) ) throw new Error( 'BluHall '+id+': unit '+k+' is at ('+u.x+','+u.y+'), not whole units' );
				if( seen.has( u.x+','+u.y ) ) throw new Error( 'BluHall '+id+': unit '+k+' at ('+u.x+','+u.y+') is on the route twice' );
				seen.add( u.x+','+u.y );
				if( k && Math.abs( u.x-units[k-1].x ) + Math.abs( u.y-units[k-1].y ) != 1 ) throw new Error( 'BluHall '+id+': unit '+k+' at ('+u.x+','+u.y+') is not beside unit '+(k-1) );
			} );
			if( !Array.isArray(route.ends) || route.ends.length != 2 ) throw new Error( 'BluHall '+id+': needs two ends, one at each room' );
			route.ends.forEach( (e,i) => {
				let u = units[ i ? units.length-1 : 0 ], C = Compass[e.into];
				if( !C ) throw new Error( 'BluHall '+id+': end '+i+' faces '+e.into+', not a Compass facing 0..3' );
				if( !Number.isInteger( e.feet ) ) throw new Error( 'BluHall '+id+': end '+i+' arrives at '+e.feet+', not whole blocks' );
				if( !e.room ) throw new Error( 'BluHall '+id+': end '+i+' names no room' );
				if( seen.has( (u.x+C.x)+','+(u.y+C.y) ) ) throw new Error( 'BluHall '+id+': end '+i+' faces into its own unit at ('+(u.x+C.x)+','+(u.y+C.y)+'), not a room' );
			} );
			if( units.length == 1 && route.ends[0].into == route.ends[1].into ) throw new Error( 'BluHall '+id+': a hall of one unit has both its ends facing '+route.ends[0].into+': its doorways would be one' );
			// Optional (the stand-ins' routes): end units of 3 blocks, and a hall 3 wide.
			let stretch = route.stretch === undefined ? [0,0] : route.stretch;
			if( !Array.isArray(stretch) || stretch.length != 2 || !stretch.every( r => Number.isInteger(r) && r >= 0 ) ) throw new Error( 'BluHall '+id+': stretch '+JSON.stringify(route.stretch)+' is not two whole blocks, 0 or more' );
			let width = route.width === undefined ? U : route.width;
			if( width != U && width != 5 ) throw new Error( 'BluHall '+id+': width '+route.width+'; a hall is 3 wide, or a gallery 5 (design.md, Why sizes are fixed)' );
			Object.assign( this, { id: id, route: route, theme: opts.theme, seed: opts.seed, worked: opts.worked, ruined: !!opts.ruined } );	// ruined optional: a tidy dungeon
			this.kind = opts.worked ? 'worked' : 'natural';
			this.want = opts.want || {};	// optional: every add-on by its chance
				for( let k in this.want ) if( !Wants.includes(k) || typeof this.want[k] != 'boolean' ) throw new Error( 'BluHall '+id+': want.'+k+' = '+this.want[k]+'; want takes '+Wants.join(', ')+', each true or false' );
			this.units = units.map( u => ({ x: u.x, y: u.y }) );
			this.stretch = stretch.slice();
			this.width = width;
		}

		build() {
			this.planClimb();
			this.dressIt();
			this.planAddOns();
			this.carve();
			this.landings();
			this.trapSites();
			this.walk();
			return this;
		}

		// The block columns of the end units' stretch (route.stretch), in the layout's frame: [x, y, k (the
		// end unit), i, j (the end row's column it stands past, in that unit)], r blocks on past its row
		// against its room; a hall of one unit has both, opposite ways.
		stretchCols() {
			let { Compass } = parts(), out = [], n = this.units.length;
			this.route.ends.forEach( (e,end) => {
				let k = end ? n-1 : 0, p = this.units[k], C = Compass[e.into], r = this.stretch[end];
				for( let a=0 ; a<U ; ++a ) {
					let i = C.x > 0 ? U-1 : C.x < 0 ? 0 : a, j = C.y > 0 ? U-1 : C.y < 0 ? 0 : a;
					for( let t=1 ; t<=r ; ++t ) out.push( [ p.x*U+i + C.x*t, p.y*U+j + C.y*t, k, i, j ] );
				}
			} );
			return out;
		}

		// The way the route runs into unit k from unit k-1, a Compass facing.
		dirOf(k) {
			let { Compass } = parts(), p = this.units[k], q = this.units[k-1];
			return Compass.findIndex( c => c.x == p.x-q.x && c.y == p.y-q.y );
		}

		// The units a stair can take, as runs of straight units in a row (the way in is the way out):
		// never an end (a doorway stands on level floor, and the end unit is the flight's landing),
		// never a turn. [ [k, k+1, ...], ... ], in order.
		straights() {
			let n = this.units.length, out = [], run = null;
			for( let k=1 ; k<=n-2 ; ++k ) {
				if( this.dirOf(k) == this.dirOf(k+1) ) { if( !run ) out.push( run = [] ); run.push( k ); }
				else run = null;
			}
			return out;
		}

		// The most stair units the route holds with at most R in a row.
		holding(R) { return this.straights().reduce( (sum,s) => sum + holds( s.length, R ), 0 ); }

		// The most blocks this route can climb or fall: every stair a full unit's rise, FlightMost in a
		// row at most. The layout asks it before settling (design.md, the contract's step 4: too
		// short, lengthen it).
		get capacity() { return this.holding( FlightMost ) * U; }

		// Where m stair units go (h5, h8): the fewest in a row the route allows (1, then 2, up to
		// FlightMost), and at that, the units beside the end units left level where they can be, so a
		// doorway has 5 blocks of landing, not 2. The stairs are shared among the straight runs by what
		// each holds, and in each run cut into as many flights as fit with a level unit between, the
		// level units spread before, between and after them; the seed shifts both shares. Returns the
		// set of stair units, and sets this.flightMost (the longest run it allowed).
		// The straight runs, less the units beside the end units when landed (1 opens a run, n-2 ends one).
		runsFor(landed) {
			let n = this.units.length;
			return this.straights().map( s => landed ? s.filter( k => k != 1 && k != n-2 ) : s ).filter( s => s.length );
		}
		placeStairs(m,rand) {
			let u = rand.floatRange( 0, 1 ), v = rand.floatRange( 0, 1 );
			let share = (total,parts,i) => Math.floor( (i+1)*total/parts + u ) - Math.floor( i*total/parts + u );	// parts summing to total, by the seed
			for( let R=1 ; R<=FlightMost ; ++R ) for( let landed of [ true, false ] ) {
				let ss = this.runsFor( landed );
				let caps = ss.map( s => holds( s.length, R ) ), total = caps.reduce( (a,b) => a+b, 0 );
				if( total < m ) continue;
				let at = new Set(), before = 0;
				ss.forEach( (s,i) => {
					let q = Math.floor( (before+caps[i])*m/total + u ) - Math.floor( before*m/total + u );
					before += caps[i];
					if( !q ) return;
					let L = s.length, r = Math.min( q, L-q+1 ), extra = L-q-(r-1);	// flights, and the level units beyond one between each two
					let k = 0;
					for( let f=0 ; f<r ; ++f ) {
						k += share( extra, r+1, f ) + ( f ? 1 : 0 );
						let size = Math.floor( (f+1)*q/r + v ) - Math.floor( f*q/r + v );
						for( let j=0 ; j<size ; ++j ) at.add( s[k++] );
					}
				} );
				if( at.size != m || [...at].some( k => k === undefined ) ) throw new Error( 'BluHall '+this.id+': placed '+at.size+' stair units of '+m+' (placeStairs)' );
				this.flightMost = R;
				return at;
			}
			throw new Error( 'BluHall '+this.id+': no '+m+' stair units fit, '+FlightMost+' in a row at most (planClimb should have said so)' );
		}

		// The stairs: how many, where, and how much each rises. A worked hall climbs in full stairs (3
		// a unit) and puts what's left in one more; a natural one spreads it over more, smaller climbs
		// (2 or less a unit) where it has room without stairs in a row. Placed by placeStairs. Sets
		// each unit's feet (its floor's height, a stair's after it, in blocks), rise and level (a
		// count of stairs, the dressing's levels).
		planClimb() {
			let units = this.units, ends = this.route.ends, n = units.length;
			let dz = ends[1].feet - ends[0].feet, climb = Math.abs(dz), sign = Math.sign(dz);
			let most = this.holding( FlightMost ), need = Math.ceil( climb/U );
			if( need > most ) throw new Error( 'BluHall '+this.id+': too short to climb '+dz+' blocks from '+ends[0].room+' to '+ends[1].room+': it needs '+need+' stair units and its straight units hold '+most+' ('+most*U+' blocks, '+FlightMost+' in a row at most); the layout must lengthen it (design.md, the room ↔ layout contract, Settle)' );
			let single = this.runsFor( true ).reduce( (sum,s) => sum + holds( s.length, 1 ), 0 );	// stairs that fit one at a time, the doorways' landings kept
			let want = this.worked ? need : Math.max( need, Math.min( single, Math.ceil( climb/2 ) ) );
			let rand = rng( this.seed, this.theme, 'bluHall', this.id, 'climb' );
			let at = want ? this.placeStairs( want, rand ) : new Set();
			if( !want ) this.flightMost = 0;
			let rises = [];
			if( this.worked ) { for( let left=climb ; left > 0 ; left -= U ) rises.push( Math.min( U, left ) ); }
			else for( let i=0 ; i<want ; ++i ) rises.push( Math.floor( climb/want ) + ( i < climb % want ? 1 : 0 ) );
			let feet = ends[0].feet, level = 0, s = 0;
			units.forEach( (p,k) => {
				p.rise = at.has(k) ? sign*rises[s++] : 0;
				if( p.rise ) { feet += p.rise; level += sign; }
				Object.assign( p, { feet: feet, level: level } );
			} );
			if( feet != ends[1].feet ) throw new Error( 'BluHall '+this.id+': its stairs arrive at '+feet+', not '+ends[1].feet );
			this.stairs = s;
		}

		// The hall's forms, lights, niches, roughness and squeezes, by js/dress.js's own dressHall,
		// run on this route with a stand-in Dressing: its grid says a unit is someone's when it's
		// this hall's own (at its level) or near (any level), so nothing widens into them.
		dressIt() {
			let name = this.theme, ends = this.route.ends, { Compass } = parts();
			let roomTheme = RoomThemes[name];
			if( !roomTheme || !roomTheme.lighting ) throw new Error( 'BluHall '+this.id+': RoomThemes.'+name+' has no lighting (js/room.js)' );
			let base = LightMoods[roomTheme.lighting.mood];
			if( !base ) throw new Error( 'BluHall '+this.id+': RoomThemes.'+name+'.lighting.mood is '+roomTheme.lighting.mood+', not a LightMoods name (js/room.js)' );
			// The theme's dressing, but the hall's kind as given, and no trap markers: those are placing,
			// and this offers sites instead (trapSites).
			let t = DressThemes[name];
			let halls = Object.assign( {}, t.halls, { worked: this.worked }, this.worked ? {} : { colonnade: 0 } );	// a natural passage has no built colonnade (hallWorked's rule)
			let theme = Object.assign( {}, t, { halls: halls, traps: { entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 } } );
			let path = this.units.map( p => ({ x: p.x, y: p.y, z: p.level, stair: p.rise != 0 }) );
			let own = new Set( path.map( p => p.x+','+p.y+','+p.z ) ), near = new Set();
			for( let [x,y] of this.route.near || [] ) near.add( x+','+y );	// optional: nothing else near
			ends.forEach( (e,i) => { let u = this.units[ i ? this.units.length-1 : 0 ], C = Compass[e.into]; near.add( (u.x+C.x)+','+(u.y+C.y) ); } );
			let someone = { kind: 'hall' };
			let grid = { get: (x,y,z) => own.has( x+','+y+','+z ) || near.has( x+','+y ) ? someone : null };
			let role = this.route.role || 'main';	// optional: the main passage
			if( !['main','spur'].includes(role) ) throw new Error( 'BluHall '+this.id+': role '+role+', not main or spur' );
			let toward = { id: ends[1].room, role: 'room', difficulty: this.route.toward || 'M' };	// optional: a middling room
			this.hall = { id: this.id, path: path, beat: { role: role }, from: ends[0].room, to: ends[1].room };
			let d = Object.create( Dressing.prototype );
			Object.assign( d, {
				theme: theme, lighting: roomTheme.lighting, base: base, ruined: this.ruined,
				layout: { hallGrid: () => grid, theme: { name: name, lighting: roomTheme.lighting }, rooms: { [ends[1].room]: { beat: toward } } },
				story: { rng: (...p) => rng( this.seed, name, 'bluHall', ...p ) },
				hallWorked: () => this.worked,
			} );
			// A gallery 5 wide (route.width): every level straight unit its forms didn't widen both ways,
			// widened so, but a pit's (3 wide over its bridge); before the lights and niches read them.
			if( this.width > U ) d.formHall = (hall,rand) => {
				let forms = Dressing.prototype.formHall.call( d, hall, rand ), p = hall.path;
				let dirAt = (n) => Compass.findIndex( c => c.x==p[n].x-p[n-1].x && c.y==p[n].y-p[n-1].y );
				for( let n=2 ; n<p.length-2 ; ++n ) {	// as formHall's straight units: away from the ends
					if( p[n].stair || p[n-1].stair || p[n+1].stair || dirAt(n) != dirAt(n+1) || forms[n].pit ) continue;
					forms[n].wide = [ (dirAt(n)+1)%4, (dirAt(n)+3)%4 ];
				}
				return forms;
			};
			d.dressHall( this.hall );
			this.dress = this.hall.dress;
			this.forms = this.dress.forms;
		}

		// The hall's add-ons (design.md, Step 2, Add-ons), planned in world blocks before the piece is
		// sized, so it grows to hold them: a ledge up the wall first (it needs the most), then a stub,
		// then alcoves, each by its chance (AddOnChance) or as opts.want insists, on a host the seed
		// picks among those that fit. A ledge is a balcony BalconyShare in 100 where one fits, else a
		// loggia (ledges). Each holds its host and the units beside it (no other add-on shares them)
		// and holds their walls straight on its side (a rough swerve there is undone).
		planAddOns() {
			let n = this.units.length;
			let rand = rng( this.seed, this.theme, 'bluHall', this.id, 'addons' );
			this.addons = [];
			this.raise = new Map();	// a hall column's key (world x,y) → the least top of its open (before a loggia or balcony)
			this.used = new Set();	// units an add-on holds
			for( let slot of [ 'ledge', 'stub', 'alcoves' ] ) for( let job of this.jobsFor( slot, rand ) ) {
				let tries = (slot == 'alcoves' && n >= 12) ? 2 : 1;	// a long hall may have two groups of alcoves
				for( let t=0 ; t<tries ; ++t ) {
					let made = null;
					for( let kind of job.kinds ) if( ( made = this.hostFor( kind, rand ) ) ) break;
					// Insisted on: each host drew one variety; draw again, a few times, before saying none fits.
					for( let again=0 ; !made && job.want && t == 0 && again < WantAgain ; ++again ) made = this.hostFor( job.kinds[0], rand );
					if( !made ) {
						let kind = job.kinds[0];
						if( job.want && t == 0 ) throw new Error( 'BluHall '+this.id+': want.'+kind+', but no unit has room for one: an add-on needs three straight level units in a row (two, or for alcoves one, where three have no room: Spans), away from the doorways, with no pit or squeeze, widened alike, and rock clear of the rest of the hall, the rooms, its niches, lights and timber posts (hostOk, addOnFits)'+( kind == 'balcony' ? '; a balcony, the hall 3 wide all along it and its edge '+UnderEdge+' over the floor and over the hall\'s ceiling (balconyAt)' : '' ) );
						break;
					}
					this.addons.push( made );
					for( let m=made.u0 ; m<=made.u1 ; ++m ) {
						this.used.add( m );
						let f = this.forms[m];
						if( f.rough ) for( let w of f.rough.walls ) if( made.sides.includes( w.side ) ) w.rows = [0,0,0];	// held straight
					}
					for( let [key,top] of made.raise ) this.raise.set( key, Math.max( top, this.raise.get( key ) || -Infinity ) );	// none yet: its first
				}
			}
		}

		// What a slot of add-ons makes: [ { kinds, want } ], each one add-on, of the first of its kinds
		// that fits somewhere; want: insisted on (opts.want), a loud error if none fits. A stub's or
		// alcoves' slot is its own kind. The ledge's (b24): opts.want's loggia and balcony insist on
		// each, both making one of each; else, by AddOnChance.ledge, a balcony BalconyShare in 100,
		// drawn on a generator of its own so the hall's other draws are as they were, and a loggia
		// where no balcony fits (as js/bluLayout.js makes a loggia a balcony only where it can project).
		jobsFor(slot,rand) {
			if( slot != 'ledge' ) {
				let want = this.want[slot];
				if( want === false ) return [];
				if( want !== true && !rand.chance100( AddOnChance[slot][this.kind] ) ) return [];
				return [ { kinds: [slot], want: want === true } ];
			}
			let wl = this.want.loggia, wb = this.want.balcony;
			if( wl === true || wb === true ) return [ { kinds: ['balcony'], want: wb === true }, { kinds: ['loggia'], want: wl === true } ].filter( j => j.want );
			if( wl === false && wb === false ) return [];
			if( !rand.chance100( AddOnChance.ledge[this.kind] ) ) return [];
			if( wb === false ) return [ { kinds: ['loggia'], want: false } ];
			if( wl === false ) return [ { kinds: ['balcony'], want: false } ];
			let balcony = rng( this.seed, this.theme, 'bluHall', this.id, 'balcony' ).chance100( BalconyShare );
			return [ { kinds: balcony ? ['balcony','loggia'] : ['loggia'], want: false } ];
		}

		// An add-on of this kind on a host the seed picks among those that fit, or null: on a stretch
		// of three units if one has room, else of two, else (alcoves) of one (Spans, b28). Its stretch
		// st: units u0 to u1, the host k the middle of three or the first of two; lo and hi, the rows
		// of k's frame its blocks may take (Spans).
		hostFor(kind,rand) {
			let n = this.units.length;
			let pick = (list) => list[ rand.intRange( 0, list.length ) ];
			let range = (lo,hi) => rand.intRange( lo, hi+1 );
			for( let span of Spans[kind] ) {
				let back = span == 3 ? 1 : 0;	// the stretch's units before its host
				let hosts = [];
				for( let k=1+back ; k-back+span-1<=n-2 ; ++k ) hosts.push( k );
				for( let i=hosts.length-1 ; i>0 ; --i ) { let j = rand.intRange( 0, i+1 ); [ hosts[i], hosts[j] ] = [ hosts[j], hosts[i] ]; }
				for( let k of hosts ) {
					let st = { u0: k-back, u1: k-back+span-1 };
					st.lo = (st.u0-k)*U; st.hi = (st.u1-k)*U;
					let dir = this.dirOf(k), sides = [ (dir+1)%4, (dir+3)%4 ];
					if( rand.chance100(50) ) sides.reverse();
					for( let s of sides ) {
						let a = kind == 'loggia' || kind == 'balcony' ? this.ledgeAt( kind, k, s, pick, range, st ) : kind == 'stub' ? this.stubAt( k, s, pick, range, st ) : this.alcovesAt( k, s, pick, range, st );
						if( a && this.hostOk( k, a ) && this.addOnFits( a ) ) return a;
					}
				}
			}
			return null;
		}

		// Whether the add-on's stretch (units a.u0 to a.u1, k among them) can hold it on its sides:
		// straight and level at k's feet, held by none, no pit or squeeze, and widened on its sides (a
		// colonnade's included) all alike or none, so its wall runs straight. Niches and lights are
		// kept clear block by block (addOnFits).
		hostOk(k,a) {
			let sides = a.sides;
			let units = this.units, n = units.length, dress = this.dress;
			if( a.u0 < 1 || a.u1 > n-2 ) return false;
			for( let m=a.u0 ; m<=a.u1 ; ++m ) {
				let f = this.forms[m];
				if( this.used.has(m) || units[m].rise || units[m].feet != units[k].feet || this.dirOf(m) != this.dirOf(m+1) ) return false;
				if( f.pit ) return false;	// one would have to cross the pit to reach it
				if( f.arch && ( a.arched || [] ).includes( m ) ) return false;	// a loggia's or balcony's raised front would leave its arch hanging
				if( sides.some( s => f.wide.includes(s) != this.forms[k].wide.includes(s) ) ) return false;	// its wall a block further out all along, or nowhere
				if( dress.crawls.some( c => c.rows.some( ([q]) => q == m ) ) ) return false;
			}
			return true;
		}

		// Whether an add-on's open blocks keep clear (by plan, at any height): of the hall's units but
		// those it holds (a straight unit may open a block to either side, a turn round it, so a
		// block of rock beyond that; an end unit opens only its own blocks, no form being carved
		// there, so a block of rock along it is enough, as for a straight unit, which lets alcoves sit
		// on a hall's one unit between its ends: b28), of the rooms and units near (3: their margin and a seal),
		// of the niches (a block of rock round them), of the other add-ons (a block of rock), of a
		// timber set's posts and of the wall a light hangs on.
		addOnFits(a) {
			let { Compass } = parts(), units = this.units, n = units.length, near = [];
			for( let [x,y] of this.route.near || [] ) near.push( [x,y] );	// optional: nothing else near
			this.route.ends.forEach( (e,i) => { let u = units[ i ? n-1 : 0 ], C = Compass[e.into]; near.push( [ u.x+C.x, u.y+C.y ] ); } );
			let far = (x,y,ux,uy,across,along,A) => {	// outside a unit's blocks grown by these, across and along A
				let dx = x - (ux*U+1), dy = y - (uy*U+1);
				let ax = Math.abs( A.x ? dx : dy ), cx = Math.abs( A.x ? dy : dx );	// along, across
				return ax > 1+along || cx > 1+across;
			};
			// A timber set's posts, in the wall either side of its unit's middle (Carving.carveHallForm).
			let posts = [];
			units.forEach( (u,m) => {
				let f = this.forms[m];
				if( !f.set || !m || m == n-1 ) return;
				let d = this.dirOf(m);
				for( let s of [ (d+1)%4, (d+3)%4 ] ) { let C = Compass[s], o = f.wide.includes(s) ? 3 : 2; posts.push( [ u.x*U+1 + C.x*o, u.y*U+1 + C.y*o ] ); }
			} );
			// A light's wall, behind where it hangs (Carving.light; as the old layout's lightHall did).
			let lamps = this.dress.lights.map( l => { let u = units[l.n], C = Compass[l.side]; return [ u.x*U+1 + C.x*(l.off+1), u.y*U+1 + C.y*(l.off+1), l.n ]; } );
			let seen = new Set();
			for( let [x,y,z] of a.open ) {
				// A niche's blocks and a light lie a block over their unit's floor: a block round them, by height too.
				let low = (m) => z >= units[m].feet && z <= units[m].feet+2;
				for( let ni of this.dress.niches ) {
					let p = units[ni.n], C = Compass[ni.side];
					if( low(ni.n) && Math.abs( x - (p.x*U+1 + C.x*2) ) <= 2 && Math.abs( y - (p.y*U+1 + C.y*2) ) <= 2 ) return false;	// its three blocks and a block round them
				}
				for( let [lx,ly,m] of lamps ) if( lx == x && ly == y && low(m) ) return false;
				if( seen.has( x+','+y ) ) continue;
				seen.add( x+','+y );	// the rest by plan alone
				for( let m=0 ; m<n ; ++m ) {
					if( m >= a.u0 && m <= a.u1 ) continue;
					let u = units[m], straight = m == 0 || m == n-1 || this.dirOf(m) == this.dirOf(m+1);
					let A = Compass[ m ? this.dirOf(m) : this.dirOf(1) ];
					if( !far( x, y, u.x, u.y, 2, straight ? 1 : 2, A ) ) return false;
				}
				for( let [ux,uy] of near ) if( !far( x, y, ux, uy, 3, 3, Compass[0] ) ) return false;
				for( let b of this.addons ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( b.xy.has( (x+dx)+','+(y+dy) ) ) return false;
				for( let [px,py] of posts ) if( px == x && py == y ) return false;
			}
			a.xy = seen;	// its blocks' columns, for the next add-on's check
			return true;
		}

		// The frame on host unit k, side s: (t along the hall from its middle, o out from its wall's
		// inner face toward s) → world x,y. The hall's wall on that side is the row o = 2, moved a block
		// out where the hall is widened (hostOk: all three units alike); bare, o from the middle.
		frameOn(k,s,bare) {
			let { Compass } = parts(), u = this.units[k], A = Compass[this.dirOf(k)], C = Compass[s];
			let w = !bare && this.forms[k].wide.includes(s) ? 1 : 0;
			return (t,o) => [ u.x*U+1 + A.x*t + C.x*(o+w), u.y*U+1 + A.y*t + C.y*(o+w) ];
		}
		// Whether row t of host k's frame on side s has a colonnade's column before its wall (at a
		// unit's middle row, Carving.carveHallForm): a way in there is blocked.
		pillar(k,s,t) { return !!this.forms[k].colonnade && ( (t % U) + U ) % U == 0; }
		// A new add-on's record, with what it opens and builds collected in world blocks.
		addOn(kind,k,sides,what,st) {
			let a = { kind: kind, unit: k, u0: st.u0, u1: st.u1, sides: sides, what: what, feet: this.units[k].feet, open: [], mats: [], raise: new Map(), decor: [], traps: [] };
			a.cut = (xy,z0,z1) => { for( let z=z0 ; z<=z1 ; ++z ) a.open.push( [ xy[0], xy[1], z ] ); };
			a.put = (xy,z,mat) => a.mats.push( [ xy[0], xy[1], z, mat ] );
			return a;
		}

		// Alcoves: shallow recesses in the hall's wall down to its floor, one can step into (a burial
		// niche is a shelf a block up, a block high, for the dead). A single one 1 to 3 wide; a pair,
		// facing across the hall or side by side; or three side by side, every second block or one a
		// unit. 1 or 2 deep, 2 or 3 high, the group alike. On a stretch of two units (st, Spans: rows 0
		// to 3) no triplet fits, and on one unit (its middle row) only a single or a pair facing, 1 wide.
		alcovesAt(k,s,pick,range,st) {
			let lo = st.lo, hi = st.hi, span = hi-lo+1;	// the rows it may take
			let group = pick( span >= 7 ? [ 'single', 'single', 'pair facing', 'pair side by side', 'triplet' ] : span >= 4 ? [ 'single', 'single', 'pair facing', 'pair side by side' ] : [ 'single', 'pair facing' ] );
			let depth = range(1,2), high = range(2,3), feet = this.units[k].feet;
			let c = lo + ( (span-1) >> 1 ) + ( span % 2 ? 0 : range(0,1) );	// its middle row: the stretch's (of two units, either of the middle two)
			let across = () => { let w = range( 1, Math.min( 3, span ) ); return w == 3 ? [ c-1, c+1 ] : w == 2 ? ( t => [ t, t+1 ] )( c+range(-1,0) ) : [ c, c ]; };
			let rows = [], sides = [s];	// rows: [ side, t0, t1 ]
			if( group == 'single' ) rows.push( [ s, ...across() ] );
			else if( group == 'pair facing' ) { let [t0,t1] = across(); sides = [ s, (s+2)%4 ]; for( let side of sides ) rows.push( [ side, t0, t1 ] ); }
			else if( group == 'pair side by side' ) { if( range(0,1) ) rows.push( [ s, c-1, c-1 ], [ s, c+1, c+1 ] ); else { let t = range(0,1) ? lo : hi-3; rows.push( [ s, t, t ], [ s, t+3, t+3 ] ); } }
			else { let step = range(2,3); for( let t of [-step,0,step] ) rows.push( [ s, c+t, c+t ] ); }
			// In a colonnade, a way in behind a column moves a block along, or the group is rolled again.
			for( let r of rows ) if( this.pillar( k, r[0], r[1] ) && r[1] == r[2] ) { r[1] += 1; r[2] += 1; }
			if( rows.some( r => r[1] == r[2] && this.pillar( k, r[0], r[1] ) ) || rows.some( r => r[1] < lo || r[2] > hi ) ) return null;
			let what = group+', '+depth+' deep, '+high+' high'+( group == 'triplet' ? ', every '+(rows[1][1]-rows[0][1])+' blocks' : '' );
			let a = this.addOn( 'alcoves', k, sides, what, st );
			a.alcoves = [];
			for( let [side,t0,t1] of rows ) {
				let F = this.frameOn( k, side );
				for( let t=t0 ; t<=t1 ; ++t ) for( let o=2 ; o<2+depth ; ++o ) a.cut( F(t,o), feet, feet+high-1 );
				let mid = Math.round( (t0+t1)/2 );
				a.alcoves.push( { side: side, width: t1-t0+1, floor: [ ...F(mid,2), feet ] } );
				a.decor.push( { site: 'alcove', at: [ ...F(mid,1+depth), feet ], why: 'the floor of an alcove: a statue, an urn or a light' } );
				if( t0 == t1 ) a.traps.push( { site: 'alcove', kinds: [ 'fireball shooter' ], why: 'the back wall of a 1-wide alcove, facing across the hall', nozzle: [ ...F(t0,2+depth), feet+1 ], face: F(0,-1).map( (v,i) => v - F(0,0)[i] ) } );
			}
			a.reach = a.alcoves[0].floor;
			return a;
		}

		// A stub: a closet or workroom off the hall, 3 to 5 along it and 2 to 4 deep, its ceiling 3 to 5
		// over its floor, joined entirely open, by an open doorway 1 to 3 across, or by a closed door (a
		// plain one, unlocked: PLAIN_DOOR; Ken, 3 Dec 2026, h11);
		// rarely (1 in 10) a passage 1 to 3 blocks long comes first, its doorway's width (a door's 1),
		// its stub's join at its far end. On a stretch of two units (st, Spans: rows 0 to 3) it is 3 or
		// 4 along, anywhere along it.
		stubAt(k,s,pick,range,st) {
			let { Mat } = parts(), G = this.frameOn( k, s ), feet = this.units[k].feet;
			let join = pick( [ 'open', 'doorway', 'doorway', 'door' ] );
			let passage = range(0,9) == 0 ? range(1,3) : 0;
			let wide = range( 3, Math.min( 5, st.hi-st.lo+1 ) ), deep = range(2,4), ceil = range(3,5);
			let s0 = -Math.floor( (wide-1)/2 ) - ( wide == 4 ? range(0,1) : 0 ), s1 = s0 + wide - 1;	// its rows, about its middle
			let at = st.u0 < k ? 0 : range( st.lo-s0, st.hi-s1 );	// its middle: the host's, on a stretch of three; drawn along one of two
			let F = (t,o) => G( t+at, o );
			let dw = join == 'doorway' ? range(1,Math.min(3,wide)) : 1, d0 = dw == 3 ? -1 : dw == 2 ? range(-1,0) : 0, d1 = d0+dw-1;	// a doorway's or door's rows
			let pw = join == 'open' ? range(1,3) : dw, p0 = pw == dw ? d0 : pw == 3 ? -1 : pw == 2 ? range(-1,0) : 0, p1 = p0+pw-1;	// a passage's rows
			let c = this.pillar( k, s, at ) ? 1 : 0;	// a colonnade's column before the middle row: a way 1 wide beside it
			if( dw == 1 ) { d0 += c; d1 += c; }
			if( pw == 1 ) { p0 += c; p1 += c; }
			let what = ( join == 'open' ? 'entirely open' : join == 'doorway' ? 'an open doorway '+dw+' across' : 'a closed door' )+( passage ? ', after a passage '+passage+' long and '+pw+' wide' : '' )+', '+wide+'×'+deep+', '+ceil+' to its ceiling';
			let a = this.addOn( 'stub', k, [s], what, st );
			Object.assign( a, { join: join, passage: passage, width: wide, depth: deep, ceiling: ceil } );
			for( let o=2 ; o<2+passage ; ++o ) for( let t=p0 ; t<=p1 ; ++t ) a.cut( F(t,o), feet, feet+( join == 'open' ? 2 : 1 ) );
			let face = 2+passage;	// the row of its join: no wall when open, else its wall with the doorway or door
			let in0 = join == 'open' ? face : face+1;
			for( let o=in0 ; o<in0+deep ; ++o ) for( let t=s0 ; t<=s1 ; ++t ) a.cut( F(t,o), feet, feet+ceil-1 );
			if( join == 'doorway' ) for( let t=d0 ; t<=d1 ; ++t ) a.cut( F(t,face), feet, feet+1 );
			if( join == 'door' ) { a.put( F(d0,face), feet, Mat.PLAIN_DOOR_LATCH ); a.put( F(d0,face), feet+1, Mat.PLAIN_DOOR ); }	// a plain door, a tap opens it (js/play.js, Play.swingOpen)
			a.reach = [ ...F( 0, in0+Math.floor(deep/2) ), feet ];
			// No trap at its join: it leads internally (Ken, 3 Dec 2026, h8: "only 'main' doors are trap-eligible").
			a.decor.push( { site: 'stub', at: [ ...F( 0, in0+deep-1 ), feet ], why: 'a stub\'s back wall: a workroom\'s or a closet\'s props' } );
			return a;
		}

		// A ledge up the wall, of two kinds (Ken, 3 Dec 2026, b24: "Both exist. So a balcony is partly
		// inset, and loggia are fully inset"). A loggia: set into the hall's wall, 3 to 5 along and 2 or
		// 3 deep, its floor 3 to 5 over the hall's, the hall open up to its ceiling before it, nothing
		// standing out into the hall. A balcony: the same ledge, its front edge a block out over the
		// hall's floor (its floor a block of the seal's, under the ledge's open). Up to either, a ladder
		// in a slot in the wall at one end (LADDER_*), or a narrow stair (1 or 2 wide) in the rock,
		// entered from the hall through the wall at its foot: straight or with a landing half way,
		// behind the ledge (a block of rock between, opened at its top); or turning back on itself at
		// one end of it, its foot under its own top.
		// A balcony stands only where the walk past under it stays clear: the hall is 3 wide all along
		// its units (its far wall swerves in nowhere, as its own side's is held straight), so beside the
		// edge two rows at least pass under open air, and the row under the edge keeps the hall's own
		// headroom, UnderEdge open blocks (its floor 4 or 5 up, never 3) and the hall's ceiling under it
		// (a raised or rough one's too). Its way up opens from the hall as a loggia's: a ladder's slot or
		// a turning stair's foot in the row past its end, a straight stair's foot under its edge, with
		// that headroom over it.
		ledgeAt(kind,k,s,pick,range,st) {
			let { Compass } = parts(), feet = this.units[k].feet, C = Compass[s];
			let balcony = kind == 'balcony';
			let access = pick( [ 'ladder', 'stair' ] ), high = balcony ? range(UnderEdge+1,5) : range(3,5), deep = range(2,3), sw = range(1,2);
			let A = Compass[this.dirOf(k)], G = this.frameOn( k, s ), G0 = this.frameOn( k, s, true ), sign = range(0,1) ? 1 : -1, F = (t,o) => G( sign*t, o );	// its rows from L to H, either way along its stretch (st)
			let L = sign > 0 ? st.lo : -st.hi, H = sign > 0 ? st.hi : -st.lo;
			let rows = H-L+1, h1 = Math.ceil( (high-1)/2 );
			let shape = access == 'ladder' ? 'ladder' : pick( [ 'straight', 'straight', 'with a landing', 'turning back', 'turning back' ] );
			let need = shape == 'ladder' ? 1 : shape == 'turning back' ? h1+2 : shape == 'straight' ? high+1 : high+2;	// rows its way up takes, before it or behind it
			if( need > rows ) return null;
			let before = shape == 'ladder' || shape == 'turning back';
			let wide = Math.min( range(3,5), before ? rows-need : rows ), bf = feet+high;
			if( wide < 3 ) return null;
			// Its rows, anywhere they and its way up fit (so it can miss an arch's middle row: hostOk).
			let lo = before ? L+need : Math.max( L, L+need-wide ), hi = H-wide+1;
			if( lo > hi ) return null;
			let b0 = range( lo, hi ), b1 = b0+wide-1;
			let way = shape == 'ladder' || shape == 'turning back' ? b0-1 : b1-need+1;	// the row it's entered by from the hall
			if( this.pillar( k, s, sign*way ) ) return null;	// behind a column
			let stretch = [];	// its stretch's units
			for( let m=st.u0 ; m<=st.u1 ; ++m ) stretch.push( m );
			if( balcony && stretch.some( m => this.dirOf(m) != this.dirOf(m+1) ) ) return null;	// not straight (hostOk's), so its rows below are not its units'
			if( balcony ) for( let t=b0 ; t<=b1 ; ++t ) {
				// Each row its edge hangs over, in the unit it's in: 3 wide across, and the hall's ceiling
				// over the edge's column (Carving.roughTop, its own side's wall held straight as it will
				// be) under the edge's floor.
				let m = k + Math.round( sign*t/U ), u = this.units[m], f = this.forms[m], [x,y] = F(t,1);
				let r = sign*t - U*(m-k);	// its row in unit m, -1..1 along
				if( f.rough ) {
					let far = f.rough.walls.find( w => w.side == (s+2)%4 );
					if( far && f.wide.length + far.rows[ r*( Compass[far.along].x*A.x + Compass[far.along].y*A.y ) + 1 ] < 0 ) return null;	// the far wall swerves in: under 3 wide
				}
				let held = f.rough ? Object.assign( {}, f, { rough: Object.assign( {}, f.rough, { walls: f.rough.walls.map( w => w.side == s ? Object.assign( {}, w, { rows: [0,0,0] } ) : w ) } ) } ) : f;
				let top = f.rough ? Carving.prototype.roughTop( held, feet, x-(u.x*U+1), y-(u.y*U+1) ) : feet + U-1 + ( f.tall ? 1 : 0 );
				if( top > bf-2 ) return null;	// the hall's ceiling would meet its edge
			}
			let what = wide+'×'+deep+', '+high+' up, by '+( access == 'ladder' ? 'a ladder in a slot in the wall' : 'a stair '+sw+' wide, '+shape );
			let a = this.addOn( kind, k, [s], what, st );
			a.edge = [];	// a balcony's edge: where one stands on it, over the hall (none for a loggia)
			Object.assign( a, { access: access, shape: shape, height: high, width: wide, depth: deep, stairWidth: access == 'stair' ? sw : 0 } );
			a.arched = stretch.filter( m => { let t = sign*U*(m-k); return t >= b0 && t <= b1; } );	// units whose middle row (an arch's) is under the raised front
			for( let t=b0 ; t<=b1 ; ++t ) {
				for( let o=2 ; o<2+deep ; ++o ) a.cut( F(t,o), bf, bf+2 );
				for( let o=-2 ; o<=2 ; ++o ) { let [x,y] = G0( sign*t, o ); a.raise.set( x+','+y, bf+2 ); }	// the hall's columns, and a widening's (carve)
				if( balcony ) {
					// Its edge, over the hall's outer row (a widening's, where widened): open over its
					// floor as the ledge is; under it, the hall's column opened only up to the block
					// under the edge's floor (UnderEdge at least, checked above), which the seal makes floor.
					let [x,y] = F(t,1);
					a.cut( [x,y], bf, bf+2 );
					a.edge.push( [ x, y, bf ] );
					a.raise.set( x+','+y, bf-2 );
				}
			}
			a.reach = [ ...F( b0+1, 2 ), bf ];
			a.decor.push( { site: kind, at: [ ...F( Math.round( (b0+b1)/2 ), balcony ? 1 : 2 ), bf ], why: 'a '+kind+'\'s edge over the hall: a light, a lurker, a railing' } );
			// No trap at its foot or its ladder: a narrow stair up to a loggia or balcony leads internally
			// (Ken, 3 Dec 2026, h8: those "never get traps: only 'main' doors are trap-eligible").
			// A lane of the stair, sw wide from o0: open 3 over its floor, a step under it once it rises.
			// The top of a stair one steps off sideways (onto the ledge, past its end) is a plain floor
			// block: a step there would read as a lone step (Carving.stepFacing), and the half steps
			// would lay a slab on the step below it, a block and a half up from the one before.
			let lane = (o0,t,floor,top) => { for( let o=o0 ; o<o0+sw ; ++o ) { a.cut( F(t,o), floor, floor+2 ); if( floor > feet ) a.put( F(t,o), floor-1, top ? 'FLOOR' : 'STEP' ); } };
			if( shape == 'ladder' ) {
				let e = b0-1, slot = F(e,2);
				a.cut( slot, feet, bf+1 );
				for( let z=feet ; z<bf ; ++z ) a.put( slot, z, LadderOn(C) );
			}
			else if( shape == 'turning back' ) {
				// In through the wall at e, under its own top, back a lane, up the first flight away from the
				// ledge, a landing across both lanes, up the second toward it, over the way in.
				let e = b0-1, back = 3+sw, floor = feet;
				for( let o=2 ; o<back ; ++o ) a.cut( F(e,o), feet, feet+1 );
				lane( back, e, feet );
				for( let t=e-1 ; t>=e-h1 ; --t ) lane( back, t, ++floor );
				lane( back, e-h1-1, floor ); lane( 3, e-h1-1, floor );
				let t2 = e-h1;
				if( high-h1 == h1 ) lane( 3, t2++, floor );	// an even rise: the landing runs on a block
				for( let t=t2 ; t<=e ; ++t ) lane( 3, t, ++floor );
				if( floor != bf ) throw new Error( 'BluHall '+this.id+': its '+kind+' stair arrives at '+floor+', not '+bf );
			}
			else {
				// Its foot at hall level, in through the wall and under the ledge, then its steps along
				// behind the ledge to its far end, where the rock between opens onto it.
				let o0 = 3+deep, t0 = b1-need+1, floor = feet, half = Math.ceil( high/2 ), landed = false, step = 0;
				for( let o=2 ; o<o0 ; ++o ) a.cut( F(t0,o), feet, feet+1 );
				lane( o0, t0, feet );
				for( let t=t0+1 ; t<=b1 ; ++t ) {
					if( shape == 'with a landing' && step == half && !landed ) landed = true;
					else { floor += 1; step += 1; }
					lane( o0, t, floor, t == b1 );
				}
				a.cut( F(b1,o0-1), bf, bf+2 );
				if( floor != bf ) throw new Error( 'BluHall '+this.id+': its '+kind+' stair arrives at '+floor+', not '+bf );
			}
			return a;
		}

		// Cut the add-ons into the piece, before the niches and the seal: open their blocks, then set
		// what stands in them (ladders) or under them (steps) and their doors. Their blocks are kept
		// (addOnBlock) so the size measure stops at them.
		carveAddOns(open,idx) {
			let { Mat, bk, MatName } = parts(), piece = this.piece, a0 = piece.at;
			let L = ([x,y,z]) => [ x-a0.x, y-a0.y, z-a0.z ];
			this.addOnBlock = new Uint8Array( piece.w*piece.d*piece.h );
			this.decor = [];
			for( let a of this.addons ) {
				let seen = new Set();
				for( let b of a.open ) {
					let l = L(b);
					if( seen.has( bk(...l) ) ) continue;
					seen.add( bk(...l) );
					if( piece.get(...l) != Mat.VOID ) throw new Error( 'BluHall '+this.id+': its '+a.kind+' at unit '+a.unit+' ('+a.what+') opens ('+bk(...l)+'), where '+MatName[piece.get(...l)]+' is: addOnFits let it too near' );
					open( ...l );
					this.addOnBlock[ idx(...l) ] = 1;
				}
				for( let [x,y,z,mat] of a.mats ) {
					let l = L([x,y,z]), m = typeof mat == 'string' ? Mat[mat] : mat, have = piece.get(...l);
					if( m === undefined ) throw new Error( 'BluHall '+this.id+': no material '+mat+' (js/carve.js, Mat)' );
					let ladder = MatName[m].startsWith( 'LADDER_' );
					if( ladder ? have != Mat.OPEN : have != Mat.VOID ) throw new Error( 'BluHall '+this.id+': its '+a.kind+'\'s '+MatName[m]+' at ('+bk(...l)+') meets '+MatName[have] );
					piece.set( ...l, m );
				}
				a.reach = L(a.reach);
				if( a.edge ) a.edge = a.edge.map( L );
				for( let d of a.decor ) this.decor.push( { site: d.site, unit: a.unit, at: L(d.at), why: d.why } );
				for( let t of a.traps ) {
					let site = { site: t.site, kinds: t.kinds, unit: a.unit, why: t.why+' ('+a.kind+' at unit '+a.unit+')' };
					if( t.plates ) site.plates = t.plates.map( L );
					if( t.nozzle ) { site.nozzle = L(t.nozzle); site.face = t.face; }
					a.sites = ( a.sites || [] ).concat( [ site ] );
				}
			}
		}

		// The blocks, in the piece's own grid.
		carve() {
			let { Mat, Piece, Compass, isOpen, hash100, bk } = parts();
			let units = this.units, n = units.length, forms = this.forms;
			let xs = units.map( p => p.x ), ys = units.map( p => p.y ), fs = units.map( p => p.feet );
			let ox = Math.min( ...xs )*U - Margin, oy = Math.min( ...ys )*U - Margin, oz = Math.min( ...fs ) - 4;	// under: a pit's two blocks, its floor's rock, and one more
			let ex = ( Math.max( ...xs ) + 1 )*U + Margin, ey = ( Math.max( ...ys ) + 1 )*U + Margin, ez = Math.max( ...fs ) + 8;	// over: 3 high, raised, rough, a stair's lift, rock
			// The end units' stretch (route.stretch): their rows on toward their rooms, and the room's row past.
			for( let [x,y] of this.stretchCols() ) {
				ox = Math.min( ox, x-Margin ); oy = Math.min( oy, y-Margin );
				ex = Math.max( ex, x+Margin+1 ); ey = Math.max( ey, y+Margin+1 );
			}
			// The add-ons grow it: their open blocks, a block of seal round them, and one more.
			for( let a of this.addons ) for( let [x,y,z] of a.open ) {
				ox = Math.min( ox, x-Margin ); oy = Math.min( oy, y-Margin ); oz = Math.min( oz, z-Margin );
				ex = Math.max( ex, x+Margin+1 ); ey = Math.max( ey, y+Margin+1 ); ez = Math.max( ez, z+Margin+1 );
			}
			let w = ex - ox, d = ey - oy, h = ez - oz;
			let piece = this.piece = new Piece( this.id, w, d, h, 0 );
			piece.place( ox, oy, oz, 0 );
			let reserved = this.reserved = new Uint8Array( w*d*h );
			let idx = (lx,ly,lz) => (lx*d + ly)*h + lz;
			let open = (lx,ly,lz) => {
				if( piece.get(lx,ly,lz) != Mat.VOID ) throw new Error( 'BluHall '+this.id+': ('+bk(lx,ly,lz)+') is opened twice, or opened where something was built' );
				piece.set( lx, ly, lz, Mat.OPEN );
			};
			// A stand-in Carving for today's methods: world blocks (the layout's frame) to local, each
			// lifted by zOff (a unit's feet, its methods' base being 0).
			let posts = this.posts = [];
			let carver = (zOff) => {
				let L = (x,y,z) => [ x-ox, y-oy, z+zOff-oz ];
				return {
					grid: { get: (x,y,z) => piece.get( ...L(x,y,z) ), set: (x,y,z,m) => piece.set( ...L(x,y,z), m ) },
					open: (x,y,z) => open( ...L(x,y,z) ),
					water: (x,y,z) => {
						let l = L(x,y,z);
						if( piece.get( ...l ) != Mat.VOID ) throw new Error( 'BluHall '+this.id+': water at ('+bk(...l)+') where '+CarveParts.MatName[piece.get(...l)]+' was built' );
						piece.set( ...l, Mat.WATER );
					},
					setPosts: { push: ([x,y,bottom,top]) => posts.push( [ x-ox, y-oy, bottom+zOff-oz, top+zOff-oz ] ) },
					roughTop: Carving.prototype.roughTop,
				};
			};
			// Each block column's floor: a level unit's feet, or a stair's step.
			let cols = this.cols = new Map();	// kept for landings
			units.forEach( (p,k) => {
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let feet = p.feet, low = p.feet;
					if( p.rise ) {
						let q = units[k-1], r = Math.abs( p.rise ), up = p.rise > 0 ? this.dirOf(k) : ( this.dirOf(k)+2 )%4;
						low = Math.min( p.feet, q.feet );
						feet = low + Math.max( 0, along(i,j,up) + 1 - (U-r) );
					}
					cols.set( (p.x*U+i)+','+(p.y*U+j), { k: k, i: i, j: j, feet: feet, low: low, top: Mat.STEP } );
				}
			} );
			// The stretch: each end unit's level floor on toward its room, each column as the end row's
			// it stands past (its i, j: a rough end's ceiling reads them).
			for( let [x,y,k,i,j] of this.stretchCols() ) cols.set( x+','+y, { k: k, i: i, j: j, feet: units[k].feet, low: units[k].feet, top: Mat.STEP } );
			// A stair of two blocks onto level ground climbs as a ramp, a block every two blocks of run
			// (Ken, 3 Dec 2026, r16: "but then the mid is a full block long while being half a block
			// high, right?"; r18: "use your judgement"): a slab, a full block, a slab, then the level
			// unit above, each half a block higher than the last, where it was a flat block and two
			// steps. A stair of three (a block a block) stays steps, and so does one of two climbing
			// onto another stair, whose first step would be a block and a half above the slab. A stair of
			// one is a flat block, another and a step, which the carving's half steps already give a
			// slab before (js/carve.js, halfSteps).
			units.forEach( (p,k) => {
				if( Math.abs( p.rise ) != 2 ) return;
				let up = p.rise > 0 ? this.dirOf(k) : ( this.dirOf(k)+2 )%4, C = Compass[up];
				let above = units[ p.rise > 0 ? k+1 : k-1 ];
				if( !above || above.rise ) return;
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = p.x*U+i, y = p.y*U+j, c = cols.get( x+','+y ), a = along(i,j,up);
					if( a == 2 && cols.get( (x+C.x)+','+(y+C.y) ).feet != c.low+2 ) throw new Error( 'BluHall '+this.id+': its stair at unit '+k+' meets level ground at '+cols.get( (x+C.x)+','+(y+C.y) ).feet+', not '+(c.low+2) );
					if( a == 0 ) Object.assign( c, { feet: c.low+1, top: Mat.SLAB } );
					else c.top = a == 1 ? Mat.FLOOR : Mat.SLAB;
				}
			} );
			// Open each column from its floor to its ceiling: a level unit's (raised, or rough by its
			// rows: roughTop), and never less than 2 over the highest floor beside it, so the
			// ceiling climbs with a stair, a block ahead of its steps, and over its foot's landing.
			for( let [key,c] of cols ) {
				let [x,y] = key.split(',').map(Number), p = units[c.k], f = forms[c.k];
				let besides = c.feet;	// its own, so a hall below 0 is not held up to 2 (as it was while every stand-in started at 0)
				for( let C of Compass ) { let o = cols.get( (x+C.x)+','+(y+C.y) ); if( o ) besides = Math.max( besides, o.feet ); }
				let top;
				if( p.rise ) top = Math.max( c.feet, besides ) + 2;
				else {
					top = f.rough ? Carving.prototype.roughTop( f, c.feet, c.i-1, c.j-1 ) : c.feet + U-1 + ( f.tall ? 1 : 0 );
					if( top >= c.feet ) top = Math.max( top, besides + 2 );	// below its feet: a rough wall swerved in, rock
					if( this.raise.has( key ) ) top = Math.max( top, this.raise.get( key ) );	// open to a loggia or balcony over it, or up to a balcony's edge
				}
				let lx = x-ox, ly = y-oy;
				for( let z=c.low ; z<c.feet ; ++z ) piece.set( lx, ly, z-oz, z == c.feet-1 ? c.top : Mat.FLOOR );
				for( let z=c.feet ; z<=top ; ++z ) open( lx, ly, z-oz );
			}
			// Each level unit's form but the ends', by today's carveHallForm (js/carve.js).
			let flat = { id: this.id, path: units.map( p => ({ x: p.x, y: p.y, z: 0 }) ), dress: this.dress };
			for( let k=1 ; k<n-1 ; ++k ) if( !units[k].rise ) Carving.prototype.carveHallForm.call( carver( units[k].feet ), flat, k );
			// A loggia's or balcony's front over a widening (a colonnade's): its column opened on up to the
			// raise (under a balcony's edge, to the block under it). A colonnade's column under a
			// balcony's edge rises to hold it: its shaft on up, its capital the block under the edge's floor.
			for( let [key,top] of this.raise ) {
				if( cols.has( key ) ) continue;	// the hall's own: opened above
				let [x,y] = key.split(',').map(Number), lx = x-ox, ly = y-oy;
				let host = this.addons.find( a => a.raise.has( key ) ), feet = host.feet - oz;
				let edge = host.kind == 'balcony' && host.edge.find( e => e[0] == x && e[1] == y );
				if( edge && piece.get( lx, ly, feet ) == Mat.CAPITAL ) {	// a column's foot (Carving.carveHallForm)
					let lz = feet+1;
					while( piece.get( lx, ly, lz ) == Mat.COLUMN ) ++lz;
					if( piece.get( lx, ly, lz ) != Mat.CAPITAL || lz > edge[2]-2-oz ) throw new Error( 'BluHall '+this.id+': the column under its balcony\'s edge at ('+bk(lx,ly,lz)+') tops out in '+CarveParts.MatName[piece.get(lx,ly,lz)]+', not a capital under '+(edge[2]-1)+' (balconyAt let its edge too low)' );
					for( ; lz < edge[2]-2-oz ; ++lz ) piece.set( lx, ly, lz, Mat.COLUMN );
					piece.set( lx, ly, lz, Mat.CAPITAL );
					continue;
				}
				if( piece.get( lx, ly, feet ) != Mat.OPEN ) continue;	// rock: not widened here
				let lz = feet;
				while( piece.get( lx, ly, lz ) != Mat.VOID ) ++lz;
				for( ; lz <= top-oz ; ++lz ) open( lx, ly, lz );
			}
			this.doorways();
			this.carveAddOns( open, idx );
			// Niches, cut before the seal so it closes round them (as the old layout's Carving.carveHallNiches did).
			let rock = (lx,ly,lz) => piece.has(lx,ly,lz) && piece.get(lx,ly,lz) == Mat.VOID && !reserved[ idx(lx,ly,lz) ];
			this.niches = [];
			for( let ni of this.dress.niches ) {
				let p = units[ni.n], C = Compass[ni.side], P = Compass[(ni.side+1)%4];
				let blocks = [-1,0,1].map( k => [ p.x*U+1 + C.x*2 + P.x*k - ox, p.y*U+1 + C.y*2 + P.y*k - oy, p.feet+1 - oz ] );
				Carving.prototype.nicheFits( piece, blocks, C, this.id+' (in its own grid)', rock );
				for( let b of blocks ) open( ...b );
				this.niches.push( { blocks: blocks, niche: ni } );
			}
			// Timber sets' posts, into rock no one has (Carving.timberPosts).
			this.postsLeft = 0;
			for( let [lx,ly,bottom,top] of posts ) {
				let clear = true;
				for( let z=bottom ; z<=top ; ++z ) clear = clear && rock( lx, ly, z );
				if( !clear ) { this.postsLeft++; continue; }
				for( let z=bottom ; z<=top ; ++z ) piece.set( lx, ly, z, Mat.ARCH );
			}
			this.seal( isOpen );
			// A balcony's edge as built: a floor the seal made under its open, the hall open UnderEdge under
			// that, or a colonnade's column holding it up (in the widening its edge hangs over).
			let under = (m) => isOpen(m) || m == Mat.COLUMN || m == Mat.CAPITAL;
			for( let a of this.addons ) for( let [lx,ly,lz] of a.edge || [] ) {
				let clear = 0;
				while( clear < UnderEdge && under( piece.get( lx, ly, lz-2-clear ) ) ) clear++;
				if( !isOpen( piece.get( lx, ly, lz ) ) || piece.get( lx, ly, lz-1 ) != Mat.FLOOR || clear < UnderEdge ) throw new Error( 'BluHall '+this.id+': its balcony at unit '+a.unit+' ('+a.what+') has its edge at ('+bk(lx,ly,lz)+') over '+CarveParts.MatName[piece.get( lx, ly, lz-1 )]+' with '+clear+' open (or column) under it, not floor over '+UnderEdge );
			}
			// What lies in the niches; the lights, and a torch at each squeeze (Carving.fillNiche, light).
			let world = carver( 0 );
			for( let { blocks, niche } of this.niches ) Carving.prototype.fillNiche( world.grid, blocks.map( ([lx,ly,lz]) => [ lx+ox, ly+oy, lz+oz ] ), niche );
			let lit = { lights: [0,0,0,0,0], lightsOut: 0 };
			this.unlit = this.dress.unlit.slice();
			for( let l of this.dress.lights ) {
				let p = units[l.n], C = Compass[l.side];
				if( !Carving.prototype.light.call( lit, piece, p.x*U+1 + C.x*l.off - ox, p.y*U+1 + C.y*l.off - oy, p.feet - oz, l.strength, l.out ) ) this.unlit.push( this.id+': unit '+l.n+', its light\'s block is not open air' );
			}
			for( let c of this.dress.crawls ) {
				let t = c.torch, p = units[t.n], lx = p.x*U+1 + t.dx - ox, ly = p.y*U+1 + t.dy - oy, lz = p.feet - oz;
				if( piece.get(lx,ly,lz) != Mat.OPEN || isOpen( piece.get(lx,ly,lz-1) ) ) throw new Error( 'BluHall '+this.id+': its squeeze at unit '+t.n+' has no floor for its torch at ('+bk(lx,ly,lz)+')' );
				piece.set( lx, ly, lz, Mat.FLOOR_TORCH );
			}
			this.lit = lit;
			// Its size: clear width and height, as the walk sees them, the least and the most.
			this.size = this.measure();
		}

		// A doorway at each end (as the old layout's Carving.frameDoors did): the end unit's row against the room is wall but
		// for a door a block wide and two high in its middle, a lip either side and a lintel over it;
		// a rough opening, each top corner open half the time, by place, where the room is natural
		// or the hall is (Ken, 3 Dec 2026, h6: the doorway's style follows the room, "except when a
		// built area has a hole in the wall to a cave hall and then a cave, instead of a door we need
		// just a hole. so hallway wins in that rare case"): so framed only between a worked hall and
		// a worked room. The room's blocks past the row are left void and unsealed: the room's own (its socket).
		doorways() {
			let { Mat, Compass, hash100, bk, MatName } = parts();
			let piece = this.piece, a0 = piece.at, units = this.units;
			this.spots = this.route.ends.map( (e,end) => {
				let k = end ? units.length-1 : 0, p = units[k], C = Compass[e.into], feet = p.feet, r = this.stretch[end];
				let natural = e.natural === undefined ? !this.worked : !!e.natural;	// optional: the hall's own kind
				let rough = natural || !this.worked;	// h6: a cave hall's hole into a worked room too
				let cols = [];
				for( let a=0 ; a<U ; ++a ) cols.push( [ p.x*U + ( C.x > 0 ? U-1 : C.x < 0 ? 0 : a ) + C.x*r - a0.x, p.y*U + ( C.y > 0 ? U-1 : C.y < 0 ? 0 : a ) + C.y*r - a0.y ] );	// its row against the room, past its stretch
				let frame = [], beyond = [];
				for( let a=0 ; a<U ; ++a ) for( let z=feet ; z<feet+U ; ++z ) {
					if( a == 1 && z < feet+2 ) continue;	// the door
					let [lx,ly] = cols[a], lz = z - a0.z;
					if( rough && a != 1 && z == feet+2 && hash100( lx+a0.x, ly+a0.y, z ) < 50 ) continue;	// a rough top corner
					if( piece.get(lx,ly,lz) != Mat.OPEN ) throw new Error( 'BluHall '+this.id+': its doorway into '+e.room+' at ('+bk(lx,ly,lz)+') meets '+MatName[piece.get(lx,ly,lz)]+', not the hall\'s open end' );
					piece.set( lx, ly, lz, Mat.WALL );
					frame.push( [ lx, ly, lz ] );
				}
				for( let [lx,ly] of cols ) for( let z=feet-1 ; z<=feet+U ; ++z ) {
					let b = [ lx+C.x, ly+C.y, z - a0.z ];
					if( !piece.has(...b) ) throw new Error( 'BluHall '+this.id+': the room\'s blocks past its doorway into '+e.room+' fall outside its grid' );
					this.reserved[ (b[0]*piece.d + b[1])*piece.h + b[2] ] = 1;
					beyond.push( b );
				}
				return { end: end, room: e.room, into: e.into, unit: k, feet: feet, natural: natural, rough: rough, main: true, door: [ cols[1][0], cols[1][1], feet - a0.z ], cols: cols, frame: frame, beyond: beyond };
			} );
		}

		// The seal (as sealArrays, js/carve.js): every void block touching open space, all 26 ways,
		// becomes floor under it, ceiling over it, or wall beside it; the room's blocks past a
		// doorway stay void. Open space at the grid's edge is a loud error: Margin is too small.
		seal(isOpen) {
			let { Mat, bk } = parts(), p = this.piece, { w, d, h } = p, mat = p.mat, reserved = this.reserved;
			let near = [];
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near.push( (dx*d + dy)*h + dz );
			let space = (i) => isOpen( mat[i] ) || reserved[i] === 1;
			let sealed = 0, i = 0;
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) for( let z=0 ; z<h ; ++z, ++i ) {
				if( !isOpen( mat[i] ) ) continue;
				if( x == 0 || y == 0 || z == 0 || x == w-1 || y == d-1 || z == h-1 ) throw new Error( 'BluHall '+this.id+': open space at ('+bk(x,y,z)+') reaches the edge of its grid, '+w+'×'+d+'×'+h+' (Margin)' );
				for( let o of near ) {
					let j = i+o;
					if( mat[j] != Mat.VOID || reserved[j] ) continue;
					mat[j] = space( j+1 ) ? Mat.FLOOR : space( j-1 ) ? Mat.CEILING : Mat.WALL;
					sealed += 1;
				}
			}
			this.sealed = sealed;
		}

		// The clear width and height at each straight level unit's middle row, across the hall and up from its
		// floor: { width: [least, most], height: [least, most] }.
		measure() {
			let { Compass, isOpen } = parts(), p = this.piece, a = p.at, wid = [], hi = [];
			this.units.forEach( (u,k) => {
				if( u.rise || !k || k == this.units.length-1 || this.dirOf(k) != this.dirOf(k+1) ) return;	// straight level units only
				let dir = this.dirOf(k), A = Compass[(dir+1)%4], mx = u.x*U+1 - a.x, my = u.y*U+1 - a.y, z = u.feet - a.z;
				let width = 1;
				let mine = (x,y) => isOpen( p.get( x, y, z ) ) && !this.addOnBlock[ (x*p.d + y)*p.h + z ];	// an alcove's or a stub's is not the hall's width
				for( let s of [1,-1] ) for( let r=1 ; mine( mx + A.x*r*s, my + A.y*r*s ) ; ++r ) width++;
				let height = 0;
				while( isOpen( p.get( mx, my, z+height ) ) ) height++;
				wid.push( width ); hi.push( height );
			} );
			let span = (v) => v.length ? [ Math.min( ...v ), Math.max( ...v ) ] : null;
			return { width: span(wid), height: span(hi) };
		}

		// The climb as built (h5, h8): this.flights, each flight's count of stair units in a row; and
		// each spot's landing, the level blocks one walks past its doorway on the hall's own floor
		// before the first block that isn't (a step, a slab, a floor at another height), Infinity on a
		// level hall. A landing under LandingLeast is a loud error: an end is never a stair, so it
		// means the stairs or the doorway moved.
		landings() {
			let { Mat, Compass, isOpen } = parts(), p = this.piece, a = p.at, cols = this.cols, units = this.units;
			this.flights = [];
			let run = 0;
			for( let k=0 ; k<=units.length ; ++k ) {
				if( k < units.length && units[k].rise ) run += 1;
				else { if( run ) this.flights.push( run ); run = 0; }
			}
			// Where one stands on a hall column, and whether it's plain level floor at feet.
			let standAt = (x,y) => { let c = cols.get( x+','+y ); return c && c.feet; };
			let plain = (x,y,feet) => {
				let under = p.get( x-a.x, y-a.y, feet-1-a.z );
				return standAt(x,y) === feet && under != Mat.STEP && under != Mat.SLAB && !isOpen( under ) && isOpen( p.get( x-a.x, y-a.y, feet-a.z ) );
			};
			for( let s of this.spots ) {
				let x0 = s.door[0]+a.x, y0 = s.door[1]+a.y, feet = s.feet;
				let seen = new Map( [ [ x0+','+y0, 0 ] ] ), todo = [ [x0,y0] ], landing = Infinity;
				for( let i=0 ; i<todo.length ; ++i ) {	// breadth first: nearest first
					let [x,y] = todo[i], d = seen.get( x+','+y );
					if( d >= landing ) break;
					for( let C of Compass ) {
						let nx = x+C.x, ny = y+C.y, key = nx+','+ny;
						if( seen.has( key ) || !cols.has( key ) ) continue;
						let c = cols.get( key );
						if( units[c.k].rise && !plain( nx, ny, feet ) ) { landing = Math.min( landing, d ); continue; }	// a step, a slab, another height: the climb starts
						if( c.feet != feet ) continue;	// a level unit at another height: only past a stair
						seen.set( key, d+1 ); todo.push( [nx,ny] );	// a level unit's (its pit, water or column is not a stair)
					}
				}
				s.landing = landing;
				if( landing < LandingLeast ) throw new Error( 'BluHall '+this.id+': only '+landing+' level block'+(landing == 1 ? '' : 's')+' between its doorway into '+s.room+' and the first step; Ken wants 2 or 3 (h8)' );
			}
		}

		// Where traps can go (the kinds of js/traps.js, by their own sites' rules, read in this
		// piece's blocks), as data: nothing is placed and nothing is rolled.
		trapSites() {
			let { Mat, Compass } = parts(), p = this.piece, a = p.at, units = this.units, n = units.length;
			let L = (x,y,z) => [ x-a.x, y-a.y, z-a.z ];
			let plain = (x,y,feet) => p.get( ...L(x,y,feet-1) ) == Mat.FLOOR && p.get( ...L(x,y,feet) ) == Mat.OPEN && p.get( ...L(x,y,feet+1) ) == Mat.OPEN;
			let level = (k) => k >= 1 && k <= n-2 && !units[k-1].rise && !units[k].rise && !units[k+1].rise && units[k-1].feet == units[k].feet && units[k+1].feet == units[k].feet;
			let out = this.traps = [];
			// A flight's foot: the row of the level unit at its lower end against it (the fire gout's).
			for( let k=1 ; k<n-1 ; ++k ) {
				if( !units[k].rise || units[k-1].rise ) continue;
				let m = k;
				while( units[m+1].rise ) ++m;
				let lowEnd = units[k-1].feet < units[m+1].feet ? [ k-1, k ] : [ m+1, m ];
				let [f,s] = lowEnd, foot = units[f], st = units[s], plates = [];
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = foot.x*U+i, y = foot.y*U+j;
					let beside = Compass.some( C => Math.floor( (x+C.x)/U ) == st.x && Math.floor( (y+C.y)/U ) == st.y );
					if( beside && plain( x, y, foot.feet ) ) plates.push( L( x, y, foot.feet-1 ) );
				}
				if( plates.length ) out.push( { site: 'stair foot', kinds: [ 'fire gout' ], unit: f, why: 'the foot of the flight at units '+k+'..'+m, plates: plates } );
				k = m;
			}
			// A turn between level units: a nozzle in the wall ahead of one coming from the hall's
			// start, the second block up, facing back (the fireball shooter's).
			for( let k=1 ; k<n-1 ; ++k ) {
				if( !level(k) ) continue;
				let din = this.dirOf(k), dout = this.dirOf(k+1);
				if( din == dout ) continue;
				let u = units[k], D = Compass[din], z = u.feet+1;
				let nozzle = L( u.x*U+1 + D.x*2, u.y*U+1 + D.y*2, z ), before = L( u.x*U+1 + D.x, u.y*U+1 + D.y, z );
				if( p.get( ...nozzle ) != Mat.WALL || p.get( ...before ) != Mat.OPEN || p.get( before[0], before[1], before[2]-1 ) != Mat.OPEN ) continue;
				out.push( { site: 'turn', kinds: [ 'fireball shooter' ], unit: k, why: 'the turn at unit '+k, nozzle: nozzle, face: [ -D.x, -D.y ] } );
			}
			// The level straight unit nearest the middle whose middle row is three blocks of plain floor
			// between walls two high (the wall spear's: its button the row's middle, its wall either end).
			let mid = (n-1)/2, order = [];
			for( let k=1 ; k<n-1 ; ++k ) order.push( k );
			order.sort( (x,y) => Math.abs( x-mid ) - Math.abs( y-mid ) || x-y );
			for( let k of order ) {
				if( !level(k) || this.dirOf(k) != this.dirOf(k+1) ) continue;
				let u = units[k], A = Compass[(this.dirOf(k)+1)%4], mx = u.x*U+1, my = u.y*U+1, feet = u.feet;
				let row = [-1,0,1].every( r => plain( mx + A.x*r, my + A.y*r, feet ) );
				let wall = (r) => [0,1].every( j => p.get( ...L( mx + A.x*r, my + A.y*r, feet+j ) ) == Mat.WALL );
				if( !row || !wall(2) || !wall(-2) ) continue;
				out.push( { site: 'mid', kinds: [ 'wall spear' ], unit: k, why: 'the middle, unit '+k, button: L( mx, my, feet-1 ), walls: [ L( mx + A.x*2, my + A.y*2, feet ), L( mx - A.x*2, my - A.y*2, feet ) ] } );
				break;
			}
			// The add-ons' own (carveAddOns): an alcove's back wall. A stub, a loggia and a balcony offer none (h8).
			for( let a of this.addons ) for( let t of a.sites || [] ) out.push( t );	// an add-on with none
		}

		// The walk through it, by a simple stand-in for the player's rules (js/walkTest.js has the
		// real ones): one stands in open space over something solid, steps a block up where there's
		// room over the step, and drops up to 3; in a ladder one climbs it a block up or down, and over
		// its top steps off as from a floor (js/carve.js, stepsFrom). Throws unless the one doorway
		// reaches the other, and each add-on's place (its reach).
		walk() {
			let { isOpen, bk, Compass, MatName } = parts(), p = this.piece;
			let rung = (x,y,z) => MatName[ p.get(x,y,z) ].startsWith( 'LADDER_' );
			let stand = (x,y,z) => isOpen( p.get(x,y,z) ) && p.has(x,y,z-1) && ( !isOpen( p.get(x,y,z-1) ) || rung(x,y,z) );
			let [from,to] = this.spots.map( s => s.door );
			if( !stand( ...from ) ) throw new Error( 'BluHall '+this.id+': nowhere to stand in its doorway at ('+bk(...from)+')' );
			let seen = new Set( [ bk(...from) ] ), todo = [ from ];
			while( todo.length ) {
				let [x,y,z] = todo.pop();
				if( rung(x,y,z) ) for( let nz of [z+1,z-1] ) {
					let key = bk(x,y,nz);
					if( !seen.has(key) && isOpen( p.get(x,y,nz) ) ) { seen.add(key); todo.push( [x,y,nz] ); }
				}
				for( let C of Compass ) {
					let nx = x+C.x, ny = y+C.y;
					for( let nz=z+1 ; nz>=z-3 ; --nz ) {
						if( !stand( nx, ny, nz ) ) continue;
						if( nz > z && !( isOpen( p.get(x,y,z+1) ) && isOpen( p.get(nx,ny,nz) ) ) ) continue;
						let fall = true;
						for( let k=nz ; k<=z ; ++k ) fall = fall && isOpen( p.get(nx,ny,k) );
						if( nz < z && !fall ) continue;
						let key = bk(nx,ny,nz);
						if( !seen.has(key) ) { seen.add(key); todo.push( [nx,ny,nz] ); }
						break;
					}
				}
			}
			if( !seen.has( bk(...to) ) ) throw new Error( 'BluHall '+this.id+': walking from its doorway into '+this.spots[0].room+' never reaches the one into '+this.spots[1].room );
			for( let a of this.addons ) if( !seen.has( bk(...a.reach) ) ) throw new Error( 'BluHall '+this.id+': walking from its doorway into '+this.spots[0].room+' never reaches its '+a.kind+' at unit '+a.unit+' ('+a.what+') at ('+bk(...a.reach)+')' );
			this.walked = seen.size;
		}
	}

	return {
		BluHall: BluHall,
	};
});
