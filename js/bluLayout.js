Module.add('bluLayout',function() {

	// The blu laying out a whole ordinary dungeon (design.md, Blueprint; The room ↔ layout contract):
	// a prototype of step 3, with 2D stand-ins for rooms. Each room beat of a story (js/story.js)
	// gets a stand-in that makes the room's offer (footprint on the unit grid, height, connection
	// spots); the linear arrangement strings the main path's rooms along a straight spine, its way
	// chosen by seed, each room turned and slid across the spine so its way in faces the last room's
	// way out, and the spurs' ends off to its sides (Ken, 3 Dec 2026, b10: "straight for now"). Rooms
	// keep only a unit of rock between them, so two may sit wall to wall; a hall's length is drawn
	// from what its theme likes, long, short or none, a room opening straight into the next (b11).
	// Halls are routed between spots with stairs where heights differ, and each room is placed, in
	// story order, at the height its arrival needs: as far down or up as that takes, with no limit
	// (only the entry is fixed). Nothing here touches the game.
	//
	//   let bl = new BluLayout( seed, 'crypt' ).build();	// throws, naming what failed
	//   console.log( bl.text() );							// the plan from above, the measures, the feedback
	//
	// node tools/blulayout.js <seed...> [--plan cave] prints them.
	//
	// Units: footprints and halls in units (u = 3 blocks), heights in blocks. Facings as js/room.js's
	// Compass: 0 north (+y), 1 east, 2 south, 3 west.

	let Compass = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];
	// Each ordinary dungeon's theme (js/story.js, StoryPlans, by the same names): its name, and the
	// RoomThemes (js/room.js) that plan its rooms (the carving's palettes and the hall pieces are by
	// that name too). Till u2 (3 Dec 2026) they were the old grid layout's (js/layout.js), with its
	// halls' flood controls.
	let LayoutPlans = {};
	for( let name of [ 'crypt', 'sewer', 'cistern', 'cave', 'mines' ] ) LayoutPlans[name] = { name: name, rooms: name };
	// Placement and halls are in blocks (u3, Ken, 3 Dec 2026: "do it"): a room's frame may stand at any
	// block, and a hall's units (3 by 3 blocks, the hall's own rhythm for its stairs and forms) at any
	// block too, each hall on a lattice of its own; its end units may reach Stretch blocks further on
	// toward their rooms, so a hall runs any number of blocks between its doorways.
	let U = 3;				// blocks a side of a room's cell, and of a hall's unit
	let Gap = 3;			// blocks of rock at least between two spaces (rooms, halls): wall to wall, each room's wall and margin in it (b11)
	let StubWall = 1;		// blocks of rock at least between a room's stub and its own halls: a wall, as the room's own (js/room.js, placeStubs)
	let MaxPush = 90;		// blocks a hall may run longer than drawn so its far room clears what's placed
	let Stretch = 2;		// blocks an end unit of a hall may reach on past its 3, toward its room
	let Porch = 3;			// blocks an end unit may be drawn out more, out of a notch of its room (fitsStraight)
	let EscapeMost = 600;	// units at most a room's way out is followed to the open rock (escapes)
	let FloodMost = 30;		// units at most of a hall that finds its way round what's placed (flood)
	let StairRise = 3;		// blocks one stair unit climbs at most (a 1:1 flight across a unit)
	let DistrictDraws = 30;	// a real room's districts drawn at most this often for its defining features (RoomOffer)
	// A hall's width in blocks (u3; design.md, Why sizes are fixed): 3 by default, a promise that a body
	// 2.8 across fits (Ken, 3 Dec 2026: "to someday accommodate much larger monsters, as big as 2.8x2.8").
	// A theme may ask for wider galleries now and then (BluThemes.wide: % of its worked main halls 5
	// wide); nothing is narrower than 3 but a squeeze, which says so (js/dress.js, squeezeHall).
	let HallWidth = 3;
	let DoorHigh = 3;		// blocks a doorway (a hall) is open over its feet; its lintel is the block above
	// Up the wall a room has loggias and balconies (Ken, 3 Dec 2026, b24: "Both exist. So a balcony is
	// partly inset, and loggia are fully inset"): a loggia's ledge lies wholly in its wall unit; a
	// balcony is the same ledge with its front edge projecting one block on into the room, over the
	// floor below. Every rule of height is the same for both.
	let LedgeOverLintel = 2;	// a loggia's or balcony's ledge (its plank) is at least this many blocks over the highest lintel (Ken)
	let LedgeSpread = 2;	// blocks a loggia or balcony may stand over its lowest, drawn by seed (Ken, 3 Dec 2026, b16)
	let OverLedge = 3;		// open blocks a room keeps over its highest loggia or balcony
	let BalconyShare = 40;	// % of those up the wall that are balconies, where the floor before them is free (a first guess, b24)
	let upTheWall = (s) => s.kind == 'loggia' || s.kind == 'balcony';

	// What a theme likes of its halls (Ken, 3 Dec 2026, b11: "I like long halls", or "I like short (or
	// zero) halls"). A hall's length is the units it runs between its rooms' walls: 0, none, the room
	// opening straight into the next through their two walls. Each hall draws: none (zero %), long
	// (long %, from far), else short (from near). Long halls are for their content, for drama, and to
	// keep fights apart. A hall that must climb is laid long enough for its stairs, whatever it drew.
	let HallLikes = {
		long:	{ zero:  5, long: 45, near: [1,4], far: [7,14] },
		short:	{ zero: 40, long: 10, near: [1,3], far: [6,10] },
		mixed:	{ zero: 20, long: 25, near: [1,4], far: [6,12] },
	};

	// What each theme asks of the stand-ins and the layout. halls: what it likes (HallLikes); upWall:
	// % of rooms with a loggia or balcony; districts: its themeChance, 0 to 1, how often its rooms get
	// districts, times the room's own chance from its floor area (districtChance, below). 0.5 is Ken's
	// default ("default themeChance is 0.5", 3 Dec 2026); every theme has it until one has a reason not to.
	// wide: % of its main halls that are galleries 5 blocks wide (u3; a first guess; only worked themes').
	let BluThemes = {
		crypt:		{ halls: 'short', shapes: { rect: 3, L: 2, T: 2, plus: 1 }, upWall: 45, height: [7,13], districts: 0.5, wide: 15 },
		sewer:		{ halls: 'long',  shapes: { rect: 4, L: 2, T: 1 },          upWall: 30, height: [6,10], districts: 0.5, wide: 0 },
		cistern:	{ halls: 'short', shapes: { rect: 3, L: 1, T: 1, plus: 2 }, upWall: 60, height: [9,18], districts: 0.5, wide: 25 },
		cave:		{ halls: 'mixed', shapes: { rect: 1, L: 3, T: 2, plus: 2 }, upWall: 35, height: [7,15], districts: 0.5, wide: 0 },
		mines:		{ halls: 'long',  shapes: { rect: 3, L: 2, T: 2 },          upWall: 25, height: [6,10], districts: 0.5, wide: 10 },
	};
	for( let name in BluThemes ) {
		let t = BluThemes[name];
		if( !HallLikes[ t.halls ] ) throw new Error( 'BluThemes.'+name+'.halls is "'+t.halls+'"; HallLikes (js/bluLayout.js) has: '+Object.keys(HallLikes).join(', ') );
		if( typeof t.districts != 'number' || !(t.districts >= 0 && t.districts <= 1) ) throw new Error( 'BluThemes.'+name+'.districts (js/bluLayout.js) is '+t.districts+'; it must be the theme\'s chance of districts, 0 to 1 (0.5 by default)' );
		if( !(t.wide >= 0 && t.wide <= 100) ) throw new Error( 'BluThemes.'+name+'.wide (js/bluLayout.js) is '+t.wide+'; it must be the % of its main halls 5 wide, 0 to 100' );
	}

	// How likely a room is to get districts (Ken, 3 Dec 2026: "rooms are likely to get districted based on
	// their floor surface area, with 36 blocks having 0% and around 200 blocks or more rising to 100%
	// (intrinsicChance) and it can be higher non linearly. those two chances are multiplied"). The room's
	// own chance climbs as 1-(1-t)², t its area's way from DistrictAreaNone to DistrictAreaAll: faster than
	// a straight line at first (half way, 75%), flattening to 1. Times its theme's (BluThemes.districts).
	let DistrictAreaNone = 36;		// floor blocks at or under which a room never has districts
	let DistrictAreaAll = 200;		// floor blocks from which its own chance is 1
	let intrinsicDistrictChance = (area) => {
		let t = Math.min( 1, Math.max( 0, (area - DistrictAreaNone) / (DistrictAreaAll - DistrictAreaNone) ) );
		return 1 - (1-t)*(1-t);
	};

	let rngOf = (...parts) => { let g = new Random.PseudoGenerator(); g.seed( mixSeed(...parts) ); return g; };
	let between = (r,[a,b]) => r.intRange( a, b+1 );
	let pickWeighted = (r,table) => {
		let total = 0;
		for( let k in table ) total += table[k];
		let roll = r.floatRange( 0, total );
		for( let k in table ) { roll -= table[k]; if( roll < 0 ) return k; }
		return Object.keys(table).pop();
	};
	// Quarter turns about the footprint's corner, as Piece's rotate (js/carve.js): one turn takes local
	// east to north, so a facing turns by +3 (mod 4) per turn.
	let rotate = (lx,ly,w,d,t) => t == 0 ? [lx,ly] : t == 1 ? [d-1-ly,lx] : t == 2 ? [w-1-lx,d-1-ly] : [ly,w-1-lx];
	let turnDir = (dir,t) => (dir + 3*t) % 4;
	let key = (x,y) => x+','+y;
	let UK = 32768;		// a unit's number for the placement's maps: x and y each within ±UK/2
	let ukey = (x,y) => (x+UK/2)*UK + (y+UK/2);

	// ---- The stand-in room: its offer (the contract, What a room offers the layout). Its spots are
	// RoomPiece's sockets offered before any hall (js/carve.js): unit (here x,y), dir, height, kind, takes. ----

	let footprintCells = (shape,r,w,d) => {
		let cells = [];
		let inside;
		if( shape == 'rect' ) inside = () => true;
		else if( shape == 'L' ) {
			let cw = r.intRange( 1, w-1 ), cd = r.intRange( 1, d-1 );	// the corner cut away, north-east
			inside = (x,y) => !(x >= w-cw && y >= d-cd);
		}
		else if( shape == 'T' ) {
			let bar = r.intRange( 2, Math.max(3,d-1) ), stem = Math.max( 2, Math.floor(w/2) - (w%2 ? 0 : 1) + (w%2) );
			let s0 = Math.floor( (w-stem)/2 );
			inside = (x,y) => y >= d-bar || (x >= s0 && x < s0+stem);
		}
		else if( shape == 'plus' ) {
			let aw = Math.max( 2, w-2*r.intRange(1,Math.floor((w-1)/2)) ), ad = Math.max( 2, d-2*r.intRange(1,Math.floor((d-1)/2)) );
			let x0 = Math.floor( (w-aw)/2 ), y0 = Math.floor( (d-ad)/2 );
			inside = (x,y) => (x >= x0 && x < x0+aw) || (y >= y0 && y < y0+ad);
		}
		else throw new Error( 'bluLayout: no footprint shape "'+shape+'"' );
		for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) if( inside(x,y) ) cells.push( [x,y] );
		return cells;
	};

	// The straight runs of a footprint's edge: unit faces with no unit beyond, grouped by facing and line.
	let edgeRuns = (cells) => {
		let at = new Set( cells.map( ([x,y]) => key(x,y) ) );
		let faces = {};
		for( let [x,y] of cells ) {
			for( let dir=0 ; dir<4 ; ++dir ) {
				if( at.has( key(x+Compass[dir].x, y+Compass[dir].y) ) ) continue;
				let line = Compass[dir].x ? x : y, along = Compass[dir].x ? y : x;
				( faces[dir+':'+line] = faces[dir+':'+line] || [] ).push( { x, y, dir, along } );
			}
		}
		let runs = [];
		for( let k in faces ) {
			let f = faces[k].sort( (a,b) => a.along - b.along );
			let run = [f[0]];
			for( let i=1 ; i<=f.length ; ++i ) {
				if( i < f.length && f[i].along == f[i-1].along+1 ) { run.push( f[i] ); continue; }
				runs.push( run );
				if( i < f.length ) run = [f[i]];
			}
		}
		return runs;
	};

	// What every room's offer does once placed, a stand-in's or a real room's (RoomOffer, below). Its
	// footprint is its cells (3 by 3 blocks each, its plan's rhythm) as block rectangles (rects, in its
	// frame: bw by bd blocks); the layout places that frame in blocks (X, Y: its corner, after its turns),
	// at any block (u3). The unit methods (world, spotAt, worldCells) are for a layout on the unit grid
	// (js/pit.js), which places a room at units x, y; the blu never sets them.
	class Offer {
		// Whether loggia s may project, as a balcony, over local unit ix,iy (StandIn, below).
		balconyFits(s,ix,iy,cellSet) {
			if( !cellSet.has( key(ix,iy) ) ) return false;
			if( this.spots.some( o => o != s && o.kind != 'floor' && o.x == ix && o.y == iy ) ) return false;
			return !this.spots.some( o => o != s && o.kind == 'balcony' && o.inward[0] == ix && o.inward[1] == iy && o.dir != (s.dir+2)%4 );
		}
		get W() { return this.turns % 2 ? this.d : this.w; }
		get D() { return this.turns % 2 ? this.w : this.d; }
		// Its frame in blocks, and as turned in the world.
		// A real room's are its plan's outline's (js/room.js, Outline); a stand-in's, its cells'.
		get bw() { return this.outline ? this.outline.w : this.w*U; }
		get bd() { return this.outline ? this.outline.d : this.d*U; }
		get BW() { return this.turns % 2 ? this.bd : this.bw; }
		get BD() { return this.turns % 2 ? this.bw : this.bd; }
		// Its footprint as block rectangles [x0,y0,x1,y1) in its frame: a real room's, its outline's
		// (js/room.js, Outline); a stand-in's, each row of cells' runs.
		get rects() {
			if( this.outline ) return this.outline.rects;
			if( this.rects_ ) return this.rects_;
			let set = new Set( this.cells.map( ([x,y]) => key(x,y) ) ), out = [];
			for( let y=0 ; y<this.d ; ++y ) for( let x=0 ; x<this.w ; ++x ) {
				if( !set.has( key(x,y) ) || set.has( key(x-1,y) ) ) continue;
				let e = x;
				while( set.has( key(e+1,y) ) ) ++e;
				out.push( [ x*U, y*U, (e+1)*U, (y+1)*U ] );
			}
			return this.rects_ = out;
		}
		// A local block (its frame's) in the world, its frame's corner at X,Y; any block, in or out of it.
		blockAt(lx,ly) {
			if( !Number.isInteger( this.X ) ) throw new Error( 'Offer '+this.id+': not placed in blocks (X, Y), so it has no world blocks' );
			let [a,b] = rotate( lx, ly, this.bw, this.bd, this.turns );
			return [ this.X+a, this.Y+b ];
		}
		worldRects() { return this.rects.map( r => this.worldRect(r) ); }
		worldRect([x0,y0,x1,y1]) {
			let [a,b] = this.blockAt( x0, y0 ), [c,d] = this.blockAt( x1-1, y1-1 );
			return [ Math.min(a,c), Math.min(b,d), Math.max(a,c)+1, Math.max(b,d)+1 ];
		}
		// Its stubs' insides as world rectangles (a real room's plan's stubs: js/room.js, placeStubs);
		// a stand-in has none.
		stubRects() {
			return ( this.plan ? this.plan.stubs : [] ).map( ({ inside: [x0,y0,x1,y1] }) => this.worldRect( [ x0, y0, x1+1, y1+1 ] ) );
		}
		// All the space it takes, which nothing else may come within Gap of: its floor and its stubs.
		spaceRects() { return this.worldRects().concat( this.stubRects() ); }
		// A spot's doorway: the middle block of its row in the wall (the block past the cell's edge
		// row, where a hall's end unit begins), in the world, and its facing out of the room.
		doorAt(s) {
			let C = Compass[s.dir], [x,y] = this.outline ? this.blockAt( s.bx, s.by ) : this.blockAt( s.x*U+1 + 2*C.x, s.y*U+1 + 2*C.y );	// a real room's spot knows its block (js/room.js, planRoom)
			return { x, y, dir: turnDir( s.dir, this.turns ) };
		}
		// A local unit's world unit, with the room's corner at units x,y (a unit-grid layout's, js/pit.js).
		world(lx,ly) {
			if( !Number.isInteger( this.x ) ) throw new Error( 'Offer '+this.id+': not placed on the unit grid (x, y); the blu places it in blocks (blockAt)' );
			let [a,b] = rotate( lx, ly, this.w, this.d, this.turns ); return [ this.x+a, this.y+b ];
		}
		worldCells() { return this.cells.map( ([x,y]) => this.world(x,y) ); }
		// A spot's world unit, facing, and the unit beyond it where its hall begins or ends.
		spotAt(s) {
			let [x,y] = this.world( s.x, s.y ), dir = turnDir( s.dir, this.turns );
			return { x, y, dir, ox: x+Compass[dir].x, oy: y+Compass[dir].y };
		}
		offerText() {
			let spots = this.spots.map( s => s.id+(s.height ? '+'+s.height : '')+'/'+'NESW'[s.dir]+(s.takes=='both'?'':' '+s.takes)+(s.on ? ' on '+s.on : '')+(upTheWall(s) ? ' '+s.kind : '') ).join(' ');
			let h = 'h'+this.h+(this.raisedFrom ? ' (from '+this.raisedFrom+')' : '');
			return this.id.padEnd(3)+' '+this.shape.padEnd(4)+' '+String(this.bw+'×'+this.bd).padEnd(6)+' '+h.padEnd(13)+'lintel '+String(this.lintel).padEnd(3)+'spots '+spots;
		}
	}

	class StandIn extends Offer {
		constructor(beat,themeName,seed) {
			super();
			let theme = BluThemes[themeName];
			let r = rngOf( seed, themeName, 'bluRoom', beat.id );
			this.id = beat.id;
			this.beat = beat;
			let role = beat.role;
			let big = role == 'climax', small = role == 'entry' || role == 'spurEnd';
			this.shape = small ? ( r.chance100(70) ? 'rect' : 'L' ) : pickWeighted( r, theme.shapes );
			let lo = big ? 5 : small ? 2 : 3, hi = big ? 8 : small ? 4 : 6;
			if( this.shape == 'plus' || this.shape == 'T' ) lo = Math.max( lo, 4 );
			if( this.shape == 'L' ) lo = Math.max( lo, 3 );
			this.w = r.intRange( lo, hi+1 );
			this.d = r.intRange( lo, hi+1 );
			this.cells = footprintCells( this.shape, r, this.w, this.d );
			this.h = small ? r.intRange( 6, 10 ) : between( r, theme.height ) + (big ? 4 : 0);
			// Spots: one at floor level in the middle of each straight run of wall (runs of 3 or more keep
			// their corners); a run of 2 or more can take the main passage, a lone unit only a spur.
			this.spots = [];
			let runs = edgeRuns( this.cells );
			for( let run of runs ) {
				let u = run[ Math.floor( (run.length-1)/2 ) ];
				this.spots.push( { id: 'f'+this.spots.length, x: u.x, y: u.y, dir: u.dir, height: 0, kind: 'floor', takes: run.length >= 2 ? 'both' : 'spur' } );
			}
			// Loggias up the wall (design.md, Room add-ons): on a run of 2 or more, a fine way in (a
			// Preview), sometimes a way out too. Its height is set over the doors below, after the district;
			// some become balconies after that, below.
			let chance = role == 'entry' ? 0 : big ? Math.min( 90, theme.upWall+30 ) : small ? theme.upWall/2 : theme.upWall;
			let long = runs.filter( run => run.length >= 2 );
			let count = r.chance100(chance) ? ( big && r.chance100(50) ? 2 : 1 ) : 0;
			Array.shuffle( long, r );
			for( let i=0 ; i<Math.min(count,long.length) ; ++i ) {
				let run = long[i];
				let u = run[ Math.min( run.length-1, Math.floor( (run.length-1)/2 ) + 1 ) ];
				this.spots.push( { id: 'b'+this.spots.length, x: u.x, y: u.y, dir: u.dir, height: 0, over: r.intRange( 0, LedgeSpread+1 ), kind: 'loggia', takes: r.chance100(70) ? 'in' : 'both' } );
			}
			// A raised district against a wall, now and then (Districts in a room): a spot 1 to 3 up.
			if( !small && long.length > count && r.chance100(25) ) {
				let run = long[count];
				let u = run[ run.length-1 ];
				let d = { id: 'd'+this.spots.length, x: u.x, y: u.y, dir: u.dir, height: r.intRange( 1, 4 ), kind: 'district', takes: 'both' };
				this.spots.push( d );
				// A door on the district's unit rises with it (Ken, 3 Dec 2026): a floor spot there (another
				// face of a corner unit) opens onto the district's top, not into its side.
				for( let s of this.spots ) if( s.kind == 'floor' && s.x == d.x && s.y == d.y ) { s.height = d.height; s.on = d.id; }
			}
			// No loggia or balcony clashes with a door (Ken, 3 Dec 2026: "a balcony should always have its
			// ledge no lower than the second block above the highest door lintel in the room"): its ledge,
			// the block one stands on, is LedgeOverLintel over the lintel of the highest door, so a doorway
			// on the same wall unit opens well under it. Each stands that minimum plus its drawn 0 to
			// LedgeSpread (Ken, 3 Dec 2026, b16). The ceiling rises to keep OverLedge over it.
			let doorTop = Math.max( ...this.spots.filter( s => !upTheWall(s) ).map( s => s.height ) );
			this.lintel = doorTop + DoorHigh;			// the lintel's block, over the floor
			let lowest = this.lintel + LedgeOverLintel + 1;		// stood on: the ledge's block is one under
			for( let s of this.spots ) if( upTheWall(s) ) s.height = lowest + s.over;
			let topLedge = Math.max( 0, ...this.spots.filter( upTheWall ).map( s => s.height ) );
			if( topLedge && this.h < topLedge + OverLedge ) { this.raisedFrom = this.h; this.h = topLedge + OverLedge; }
			// Balconies (b24): a loggia becomes one, BalconyShare in 100, where its front edge can project
			// a block into the unit before it without blocking the walk: that unit is the room's floor
			// with no district, loggia or balcony on it (so no door rides a ledge there, and no ladder up
			// one stands under it), and no other balcony projects into it from a side (where the two
			// edges would cross at a corner). One from the opposite side may: their edges stand 1 block
			// apart. The projection keeps the room's headroom under it: it is as high as its ledge, at
			// least LedgeOverLintel over the highest lintel. Drawn on a generator of its own, so the
			// room's other draws, and every layout, are as they were.
			let rb = rngOf( seed, themeName, 'bluBalcony', beat.id );
			let cellSet = new Set( this.cells.map( ([x,y]) => key(x,y) ) );
			for( let s of this.spots ) {
				if( s.kind != 'loggia' || !rb.chance100(BalconyShare) ) continue;
				let ix = s.x - Compass[s.dir].x, iy = s.y - Compass[s.dir].y;
				if( !this.balconyFits( s, ix, iy, cellSet ) ) continue;
				s.kind = 'balcony';
				s.inward = [ ix, iy ];		// the local unit its front edge projects over
			}
			// A stand-in has no plan to rate its spots by (js/room.js, rateSpots): all stand alike.
			for( let s of this.spots ) Object.assign( s, { at: 0, view: 0, onDais: false, stubWall: false } );
			if( !this.spots.some( s => s.takes == 'both' || s.takes == 'in' ) && role != 'entry' ) throw new Error( 'StandIn '+this.id+': no spot can take its way in ('+this.shape+' '+this.w+'×'+this.d+')' );
			// Leaning: does this room want its way in up the wall, on a loggia or balcony, when one faces
			// right (a Preview)?
			this.likesPreview = r.chance100(60);
			// The layout's side, filled in later: the placement (the contract, What the layout returns).
			this.turns = 0;
			this.z = 0;	// its floor; placed in blocks (X, Y) by the blu, in units (x, y) by a unit-grid layout (js/pit.js)
		}
	}

	// A real room's offer (migration step 1, Ken, 3 Dec 2026): the room planned as the old layout plans
	// it (planRoom, js/room.js), its footprint its plan's cells and its spots its plan's door spots,
	// each at its cell's floor (a raised floor's spot is a district's, its height in blocks). No
	// loggias or balconies: they are room add-ons that don't exist yet. Any spot takes any door but
	// one onto a dais, which no way in comes by; which suits each kind of door is its rating (its
	// plan's at, view and onDais: js/room.js, rateSpots; doorWorth, below).
	class RoomOffer extends Offer {
		// opts.unitGrid: for a layout on the 3-block grid (js/pit.js; planRoom's own).
		constructor(beat,themeName,seed,doors,opts={}) {
			super();
			let lp = LayoutPlans[themeName];
			if( !lp ) throw new Error( 'RoomOffer: no LayoutPlans.'+themeName+' (js/bluLayout.js) to name its rooms\' theme' );
			let theme = RoomThemes[lp.rooms];
			if( !theme ) throw new Error( 'RoomOffer: LayoutPlans.'+themeName+'.rooms is '+lp.rooms+', not in RoomThemes (js/room.js)' );
			let r = rngOf( seed, themeName, 'bluPlan', beat.id );
			let plan = this.plan = planRoom( beat, theme, r, doors, opts );
			this.id = beat.id;
			this.beat = beat;
			this.shape = plan.program.shape;
			this.outline = plan.outline;	// its footprint in blocks (design.md, Rooms in blocks)
			// The units its outline touches, for a unit-grid layout (js/pit.js), which plans it a
			// whole number of units across (planRoom's unitGrid).
			this.w = Math.ceil( this.outline.w/U );
			this.d = Math.ceil( this.outline.d/U );
			this.cells = [];
			for( let cx=0 ; cx<this.w ; ++cx ) for( let cy=0 ; cy<this.d ; ++cy ) {
				let any = false;
				for( let i=0 ; i<U && !any ; ++i ) for( let j=0 ; j<U && !any ; ++j ) any = this.outline.has( cx*U+i, cy*U+j );
				if( any ) this.cells.push( [cx,cy] );
			}
			this.h = plan.h * 3;
			// Districts (migration step 3; design.md, Districts in a room): a flat plan's footprint is
			// cut into districts -3 to +3 blocks off its floor (js/roomDistricts.js), before any layout,
			// so each spot offers the height of the district it sits on (socketHeight: its edge, 0 for
			// a pit) and the layout places rooms and lays halls knowing them (the contract, Feedback).
			// Every spot is passed as a socket, so the block inside each stays clear of stairs and rims.
			// A plan with a raised floor of its own (the overlook's terrace, a level up) has none: its
			// levels are its plan's (a rule of step 3).
			// (A dais is part of the floor, but no level of its own: the districts take it, plan.dais.)
			let flat = this.flat = this.outline.rects.every( ([x0,y0,x1,y1]) => { for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) if( plan.floor.base(x,y) || plan.floor.stair(x,y) ) return false; return true; } );
			// Nor does one with a ledge up its wall (js/room.js, placeStubs): a district raised under it
			// would take the headroom under a balcony's edge and lengthen its ladder.
			if( plan.stubs.some( st => st.form == 'ledge' ) ) flat = this.flat = false;
			// A flat room gets them by chance: its theme's times its own, from its floor area in blocks
			// (intrinsicDistrictChance, above), rolled on a generator of its own so no other draw moves.
			// A room that doesn't is one flat district at 0, as a terrace room is.
			this.area = this.outline.area;
			this.districtChance = flat ? BluThemes[themeName].districts * intrinsicDistrictChance( this.area ) : 0;
			this.districted = flat && rngOf( seed, themeName, 'bluDistricted', beat.id ).floatRange( 0, 1 ) < this.districtChance;
			// Features stand only on flat cells (Interiors.furnish), so the districts are drawn again, on
			// the next seed, until each defining feature (a tomb's dais) has its sites (districtsHold).
			if( this.districted ) {
				let dr = rngOf( seed, themeName, 'bluDistricts', beat.id ), lacks = [];
				for( let t=0 ; t<DistrictDraws && !plan.districts ; ++t ) {
					let d = planDistricts( plan.outline, dr.intRange( 1, 1<<30 ), plan.program.wall, { sockets: plan.spots.map( s => ({ x: s.ix, y: s.iy, dir: s.dir }) ).concat( [].concat( ...plan.stubs.map( st => st.door.map( ([x,y]) => ({ x: x-Compass[st.d].x, y: y-Compass[st.d].y, dir: st.d }) ) ) ) ), dais: plan.dais, axis: plan.axis } );
					let short = districtsHold( plan, d );
					if( short ) lacks.push( short ); else plan.districts = d;
				}
				if( !plan.districts ) throw new Error( 'RoomOffer '+beat.id+': '+DistrictDraws+' draws of districts left no flat place for its defining '+[...new Set(lacks)].join(', ')+' ('+plan.text+')' );
				this.districtDraws = lacks.length + 1;
			}
			this.spots = plan.spots.map( (s,i) => {
				if( !Number.isInteger(s.feet) ) throw new Error( 'RoomOffer '+beat.id+': spot '+i+' has no feet (planRoom, js/room.js)' );
				let height = plan.districts ? plan.districts.socketHeight( s.ix, s.iy, s.dir ) : s.feet;
				if( typeof s.stubWall != 'boolean' ) throw new Error( 'RoomOffer '+beat.id+': spot '+i+' has no stubWall (placeStubs, js/room.js)' );
				return { id: 's'+i, x: s.x, y: s.y, ix: s.ix, iy: s.iy, bx: s.bx, by: s.by, dir: s.dir, height, feet: s.feet, kind: height ? 'district' : 'floor', takes: s.onDais ? 'out' : 'both', at: s.at, view: s.view, onDais: s.onDais, stubWall: s.stubWall };
			} );
			if( !this.spots.some( s => s.takes == 'both' || s.takes == 'in' ) && beat.role != 'entry' ) throw new Error( 'RoomOffer '+this.id+': no spot can take its way in ('+plan.text+')' );
			this.lintel = Math.max( ...this.spots.map( s => s.height ) ) + DoorHigh;
			this.likesPreview = rngOf( seed, themeName, 'bluPreview', beat.id ).chance100(60);
			this.turns = 0;
			this.z = 0;	// its floor; placed in blocks (X, Y) by the blu, in units (x, y) by a unit-grid layout (js/pit.js)
		}
	}

	// ---- Rectangles of blocks, [x0,y0,x1,y1) ----
	// How far apart two are: the blocks of rock between them, the larger of the gaps across x and
	// across y (negative where they overlap). Two spaces clear each other at Gap or more.
	let gapOf = (a,b) => Math.max( b[0]-a[2], a[0]-b[2], b[1]-a[3], a[1]-b[3] );
	let BucketSide = 16;	// blocks a side of the buckets placed rectangles are filed in
	let bucketKey = (bx,by) => (bx+32768)*65536 + (by+32768);
	// The rectangles placed so far, each with its owner, filed by bucket so a clash is found fast.
	class Rects {
		constructor() { this.buckets = new Map(); }
		add(r,owner,stub) {
			let e = { r, owner, stub: !!stub };	// stub: a room's stub's inside (genuinely optional: none for halls and floors)
			for( let bx=Math.floor(r[0]/BucketSide) ; bx<=Math.floor((r[2]-1)/BucketSide) ; ++bx ) for( let by=Math.floor(r[1]/BucketSide) ; by<=Math.floor((r[3]-1)/BucketSide) ; ++by ) {
				let k = bucketKey(bx,by), list = this.buckets.get(k);
				if( list ) list.push(e); else this.buckets.set( k, [e] );
			}
		}
		// The first owner within gap blocks of r (its rock between them less than gap) that ok, when
		// given, doesn't excuse (ok(owner, entry): entry.r its rectangle, entry.stub); else null.
		clash(r,gap,ok) {
			for( let bx=Math.floor((r[0]-gap)/BucketSide) ; bx<=Math.floor((r[2]-1+gap)/BucketSide) ; ++bx ) for( let by=Math.floor((r[1]-gap)/BucketSide) ; by<=Math.floor((r[3]-1+gap)/BucketSide) ; ++by ) {
				let list = this.buckets.get( bucketKey(bx,by) );
				if( !list ) continue;
				for( let e of list ) if( gapOf( e.r, r ) < gap && !( ok && ok(e.owner,e) ) ) return e.owner;
			}
			return null;
		}
	}

	// ---- A hall's route in blocks (u3) ----
	// Its units from doorway A (a world block, A.dir its room's facing out), the first reaching r0
	// blocks on toward its room past its 3 (its stretch), then legs: [ [dir, k] ], k more units each
	// way, a turn between legs. Each unit { cx, cy, dir }: its middle block, the way the route runs
	// into it. Its units keep to the lattice of the first: the hall's own (its offset, BluDungeon).
	let unitsFrom = (A,legs,r0) => {
		let f = Compass[A.dir], cx = A.x + f.x*(1+r0), cy = A.y + f.y*(1+r0), units = [ { cx, cy, dir: A.dir } ];
		for( let [dir,k] of legs ) {
			let C = Compass[dir];
			for( let i=0 ; i<k ; ++i ) { cx += U*C.x; cy += U*C.y; units.push( { cx, cy, dir } ); }
		}
		return units;
	};
	// The block rectangles a hall's units take: each its 3 by 3, grown by its width's more either
	// side across its way (wl), the end units on through their stretch to the doorway's row (the room's wall). The
	// doorway's row at each end is in its room's wall: that unit may touch its own room.
	// A unit's 3 by 3 at middle block cx, cy, grown wl blocks either side across its way (dir), and
	// across another (dir2: the way on from a turn) where given.
	let unitRect = (cx,cy,dir,wl,dir2) => {
		let r = [ cx-1, cy-1, cx+2, cy+2 ];
		for( let d of dir2 === undefined ? [dir] : [dir,dir2] ) {
			if( Compass[d].x ) { r[1] = cy-1-wl; r[3] = cy+2+wl; } else { r[0] = cx-1-wl; r[2] = cx+2+wl; }
		}
		return r;
	};
	let unitRects = (units,stretch,wl) => units.map( (u,i) => {
		let next = units[i+1], r = unitRect( u.cx, u.cy, u.dir, wl, next && next.dir != u.dir ? next.dir : undefined );
		let grow = (dir,by) => { let C = Compass[dir]; if( C.x > 0 ) r[2] += by; if( C.x < 0 ) r[0] -= by; if( C.y > 0 ) r[3] += by; if( C.y < 0 ) r[1] -= by; };
		if( i == 0 ) grow( (u.dir+2)%4, stretch[0] );
		if( i == units.length-1 ) grow( u.dir, stretch[1] );
		return r;
	} );
	// Whether an end unit's rectangle r (its stretch included), its doorway's row (on the side of its
	// room, the way out) taken off, keeps a block of rock (its room's wall) from every one of its own
	// room's rects. Only its doorway may open the room: a door in a notch of an L, its hall running on
	// along the arm, would put the hall's air in the arm's wall (crypt 4, SH0 by S0).
	// Whether a hall's unit r (the ith of its units) is excused from Gap to a placed rectangle e of
	// room o, a: the room it leaves. Its first unit from a's floor (offOwnRoom then keeps it off a's
	// wall); any unit from a's stubs, kept StubWall off them.
	let ownExcuse = (a,i,r) => (o,e) => o == a && ( e.stub ? gapOf( e.r, r ) >= StubWall : i == 0 );
	// A hall's unit r too near its own room b's space (its floor's rects, Gap; its stubs', StubWall).
	let nearOwn = (b,r) => b.worldRects().some( m => gapOf( m, r ) < Gap ) || b.stubRects().some( m => gapOf( m, r ) < StubWall );
	let offOwnRoom = (r,out,rects) => {
		let t = r.slice(), C = Compass[out];
		if( C.x > 0 ) t[0] += 1; if( C.x < 0 ) t[2] -= 1; if( C.y > 0 ) t[1] += 1; if( C.y < 0 ) t[3] -= 1;
		return rects.every( q => gapOf( t, q ) >= 1 );
	};
	// The units a straight hall of D blocks between its doorways' rows has, and its two ends' stretch:
	// D = 3n - 1 + r0 + r1. Null under one unit.
	let straightOf = (D) => {
		let n = Math.floor( (D+1)/U ), e = D + 1 - U*n;
		if( n < 1 ) return null;
		let r0 = e >> 1;
		return { n, stretch: [ r0, e - r0 ] };
	};

	class BluLayout {
		// options (optional; none: the prototype's stand-ins): rooms: 'real', each room planned as the
		// game plans it (RoomOffer), for asLayout(); story: a built Story to lay out, in place of one
		// made from StoryPlans[themeName] (the game's, dilapidated or with its traps' level).
		constructor(seed,themeName,options) {
			if( !Number.isInteger(seed) ) throw new Error( 'BluLayout: the seed must be a whole number, not '+seed );
			if( !BluThemes[themeName] ) throw new Error( 'BluLayout: no theme "'+themeName+'" in BluThemes (js/bluLayout.js); there are: '+Object.keys(BluThemes).join(', ') );
			if( !StoryPlans[themeName] ) throw new Error( 'BluLayout: no story plan "'+themeName+'" in StoryPlans (js/story.js)' );
			this.seed = seed;
			this.themeName = themeName;
			this.theme = BluThemes[themeName];
			this.feedback = [];		// every answer and adjustment, in order (the contract, Feedback)
			this.measures = {};
			let o = options || {};	// genuinely optional: none means the stand-ins
			for( let k in o ) if( k != 'rooms' && k != 'story' ) throw new Error( 'BluLayout: unknown option '+k+' (rooms, story)' );
			if( o.rooms !== undefined && o.rooms != 'real' && o.rooms != 'standIn' ) throw new Error( 'BluLayout: options.rooms is "'+o.rooms+'", not real or standIn' );
			this.real = o.rooms == 'real';
			this.givenStory = o.story || null;
		}

		build() {
			let t0 = Date.now();
			let story = this.story = this.givenStory || new Story( this.seed, StoryPlans[this.themeName] ).build();
			let doorsOf = (b) => story.doors.filter( d => d.a == b.id || d.b == b.id ).length;
			this.rooms = story.beats.filter( b => b.kind == 'room' ).map( b => this.real ? new RoomOffer( b, this.themeName, this.seed, doorsOf(b) ) : new StandIn( b, this.themeName, this.seed ) );
			this.byId = {};
			for( let room of this.rooms ) this.byId[room.id] = room;
			// Halls: each story hall between the rooms its doors join, its length drawn as its theme likes,
			// in units, then 0 to 2 blocks more (u3: halls any length in blocks), and its width.
			let likes = HallLikes[this.theme.halls];
			this.halls = story.beats.filter( b => b.kind == 'hall' ).map( beat => {
				let from = story.doors.find( d => d.b == beat.id ).a, to = story.doors.find( d => d.a == beat.id ).b;
				let r = rngOf( this.seed, this.themeName, 'bluHall', beat.id );
				let roll = r.floatRange( 0, 100 );
				let len = roll < likes.zero ? 0 : roll < likes.zero + likes.long ? between( r, likes.far ) : between( r, likes.near );
				let more = rngOf( this.seed, this.themeName, 'bluHallBlocks', beat.id ).intRange( 0, U );
				let width = beat.role == 'main' && rngOf( this.seed, this.themeName, 'bluWide', beat.id ).chance100( this.theme.wide ) ? 5 : HallWidth;
				// D: the blocks from one doorway's row to the other's (a hall of none: 2, wall, a block, wall).
				return { id: beat.id, beat, role: beat.role, a: this.byId[from], b: this.byId[to], len, drawn: len, D: U*(len+1) - 1 + more, width };
			} );
			for( let hall of this.halls ) if( !hall.a || !hall.b ) throw new Error( 'BluLayout: hall '+hall.id+' does not join two rooms' );
			for( let room of this.rooms ) room.inHall = this.halls.find( h => h.b == room );
			// One layout, no rerun (Ken, 3 Dec 2026, b14: the whole-layout rerun "seems wasteful"): the
			// placement lays each hall's route, long enough for its climb, from the start, so a hall
			// still too short for its climb is a bug in the placement, and a loud error.
			this.place();
			let short = this.negotiate();
			if( short.length ) throw new Error( 'BluLayout seed '+this.seed+' '+this.themeName+': the placement left '+short.join('; ')+' (place() and lay() in js/bluLayout.js should have laid it long enough and clear)' );
			this.check();
			this.ms = Date.now() - t0;
			return this;
		}

		// ---- The straight spine (Ken, 3 Dec 2026, b10: "straight for now") ----
		// The linear arrangement: the main path's rooms in story order along one line, its way (a
		// Compass facing) chosen by seed. Each room is turned and slid across the line so a way in faces
		// the last room's way out across its hall's drawn length; then each spur's end goes off a side
		// of its room, alternating sides. A room keeps Gap blocks of rock from every other room and
		// every hall but its own (b11). A hall that must climb is laid long enough for its stairs, and
		// one whose far room or own units would crowd what's placed runs on until they clear. Where no
		// straight hall finds a place, one turns once (an L, lay): a room whose only way on faces back
		// along the spine (deep 6), or a spur off a crowded room (long 3).
		// Everything is in blocks (u3): rooms stand at any block, halls run any number of blocks.
		place() {
			let r = rngOf( this.seed, this.themeName, 'bluSpine' );
			let dir = this.spine = r.intRange( 0, 4 );
			this.roomRects = new Rects();	// each placed room's footprint, by its room
			this.hallRects = new Rects();	// each laid hall's units, by its hall
			this.extent = null;				// all of them, [x0,y0,x1,y1) (grow)
			for( let room of this.rooms ) { room.used = new Set(); room.laid = false; }
			for( let hall of this.halls ) hall.units = null;
			this.measures.pushed = 0; this.measures.climbLonger = 0; this.measures.offSpine = 0; this.measures.turned = 0;
			// The entry: at the origin, turned to serve its way on and its spurs.
			let entry = this.byId[ this.story.main[0].id ];
			let bestT = 0, best = -1e9;
			for( let t=0 ; t<4 ; ++t ) { let s = this.serves( entry, t, null, dir ) + r.floatRange(0,1); if( s > best ) { best = s; bestT = t; } }
			entry.turns = bestT;
			entry.X = -Math.floor( entry.BW/2 ); entry.Y = -Math.floor( entry.BD/2 );
			entry.z = entry.beat.level*3;
			this.spineAt = { x: entry.X + entry.BW/2, y: entry.Y + entry.BD/2 };
			this.claim( entry );
			this.side = r.chance100(50) ? 1 : 3;
			for( let beat of this.story.main ) {
				if( beat.kind != 'hall' ) continue;
				let hall = this.halls.find( h => h.id == beat.id );
				if( this.lay( hall, [dir], r ) ) continue;
				// No way out of its room faces along the spine: it leaves to a side, and the spine jogs.
				if( this.lay( hall, [(dir+1)%4,(dir+3)%4], r ) ) {
					++this.measures.offSpine;
					this.feedback.push( hall.id+' leaves '+hall.a.id+' to a side: no free way out of it faces along the spine' );
					continue;
				}
				// Nor to a side: it leaves back along the spine. A real room's way on is where its plan puts
				// it (a T's turns off its stem, js/room.js), so a room entered from a side may face its way
				// on back; the hall then runs back beside what's placed, clear of it (fits).
				if( this.lay( hall, [(dir+2)%4], r ) ) {
					++this.measures.offSpine;
					this.feedback.push( hall.id+' leaves '+hall.a.id+' back along the spine: its only free way out faces back' );
					continue;
				}
				// Nor straight back, past everything placed: it finds its way round what's placed (flood).
				if( !this.flood( hall, r ) ) throw new Error( 'BluLayout seed '+this.seed+' '+this.themeName+': '+hall.b.id+' found no place off '+hall.a.id+' along the spine, to its sides or back, nor by any way round within '+FloodMost+' units' );
				++this.measures.offSpine;
			}
			for( let room of this.rooms ) if( room.laid && this.story.main.some( b => b.id == room.id ) ) this.spursOf( room, r );
			for( let hall of this.halls ) if( !hall.units ) throw new Error( 'BluLayout seed '+this.seed+': '+hall.id+' was never laid (place)' );
		}

		// A placed room's spurs, after the main path (each hall of which kept its rooms a way out for
		// every hall still to leave them: keepsWayOn; Ken, 5 Dec 2026: "spurs should be determined
		// first ... because high level nav must take precedence"), and each spur's own: off a side of
		// the spine, alternating sides (this.side), else back or ahead.
		spursOf(room,r) {
			let dir = this.spine;
			for( let hall of this.halls ) {
				if( hall.role == 'main' || hall.a != room ) continue;
				let way = (dir+this.side)%4;
				this.side = 4-this.side;
				let dirs = [ way, (way+2)%4, dir, (dir+2)%4 ];
				if( !this.lay( hall, dirs, r ) && !this.flood( hall, r ) ) throw new Error( 'BluLayout seed '+this.seed+' '+this.themeName+': spur end '+hall.b.id+' found no place off '+hall.a.id+' on any side, nor by any way round within '+FloodMost+' units' );
				this.spursOf( hall.b, r );	// a spur's own spurs
			}
		}

		// How well a room, turned t, with its way in at spot inS, serves the halls that leave it: a way
		// on along the spine (dir), and a spur-capable spot facing a side for each spur.
		serves(room,t,inS,dir) {
			let spare = room.spots.filter( s => s != inS );
			let onward = this.halls.find( h => h.a == room && h.role == 'main' );
			let out = onward ? spare.find( s => (s.takes == 'out' || s.takes == 'both') && turnDir(s.dir,t) == dir ) : null;
			let spurs = this.halls.filter( h => h.a == room && h.role != 'main' ).length;
			let sides = spare.filter( s => s != out && s.takes != 'in' && turnDir(s.dir,t) % 2 != dir % 2 ).length;
			return ( out ? 20 : 0 ) + 4*Math.min( spurs, sides );
		}

		// The stair units a hall needs at least, for the climb its spots make: its stairs on straight
		// units, never its first or last, nor a turn (negotiate).
		stairsFor(hall,sa) {
			let rise = hall.b.beat.level*3 - ( hall.a.z + sa.height );	// it arrives at b's story level
			return Math.ceil( Math.abs(rise)/StairRise );
		}

		// Puts b (turned c.t) at the end of a hall laid from a's spot c.sa by c.legs (stretched c.stretch),
		// so its spot c.sb meets the last unit; and says whether it and the hall clear everything placed.
		// Sets hall.try: the units and rectangles it would take.
		fits(hall,c) {
			let a = hall.a, b = hall.b, A = a.doorAt(c.sa);
			let units = unitsFrom( A, c.legs, c.stretch[0] ), last = units[units.length-1], g = Compass[last.dir];
			b.turns = c.t; b.X = 0; b.Y = 0;
			let B0 = b.doorAt(c.sb);
			if( B0.dir != (last.dir+2)%4 ) throw new Error( 'BluLayout: '+b.id+'\'s spot '+c.sb.id+' faces '+B0.dir+', not back along '+hall.id+' ('+last.dir+')' );
			b.X = last.cx + g.x*(1+c.stretch[1]) - B0.x; b.Y = last.cy + g.y*(1+c.stretch[1]) - B0.y;
			let mine = b.spaceRects();
			for( let r of mine ) if( this.roomRects.clash( r, Gap ) || this.hallRects.clash( r, Gap ) ) return false;
			let rects = unitRects( units, c.stretch, (hall.width-HallWidth) >> 1 ), n = rects.length;
			for( let i=0 ; i<n ; ++i ) {
				let r = rects[i];
				// Its first unit opens into a, its last into b; no other unit comes within Gap of a room.
				if( this.roomRects.clash( r, Gap, ownExcuse( a, i, r ) ) ) return false;
				if( i < n-1 && nearOwn( b, r ) ) return false;
				if( i == 0 && !offOwnRoom( r, A.dir, a.spaceRects() ) ) return false;
				if( i == n-1 && !offOwnRoom( r, B0.dir, mine ) ) return false;
				if( this.hallRects.clash( r, Gap ) ) return false;
			}
			hall.try = { units, rects };
			if( !this.escapes( hall, c.sb, mine, rects ) ) return false;
			return true;
		}
		// Whether b, placed as fits has it (its rectangles mine, its hall's rects), keeps a way out for
		// the main hall it lays next: from a free spot that may take it, a way over that hall's lattice
		// clear of everything to the open rock past all that's placed, so the spine never closes itself
		// into a pocket (deep 6: a room whose one way on faced a room 7 blocks off; deep 11: a spine
		// that turned round on itself, its rooms each turning its hall a quarter).
		escapes(hall,sb,mine,rects) {
			return this.keepsWayOn( hall.b, sb, mine, rects );
		}
		// Whether room (placed, or about to be: its space mine) keeps a way out for every hall still to
		// leave it (its way on, its spurs; Ken, 5 Dec 2026: spurs "should barely have any trouble"),
		// with rects (a hall's, a room's) placed besides: as many free spots, but skip, as there are
		// such halls (one that may take its way on among them), each with a way over a hall's lattice
		// clear of everything to the open rock past all that's placed. A room already placed is in
		// roomRects: its own space is excused as a hall leaving it would be (ownExcuse).
		keepsWayOn(room,skip,mine,rects) {
			let leaving = this.halls.filter( h => h.a == room && !h.units && h.role == 'main' );
			if( !leaving.length ) return true;
			let onward = leaving.find( h => h.role == 'main' ), spurs = leaving.length - ( onward ? 1 : 0 );
			let mainOk = onward ? this.oks( onward ).aOk : null, spurOk = (s) => s.takes != 'in';
			let wl = Math.max( 0, ...leaving.map( h => (h.width-HallWidth) >> 1 ) ), outs = 0, mains = 0;
			let box = this.extent.slice();
			for( let q of mine.concat(rects) ) box = [ Math.min(box[0],q[0]), Math.min(box[1],q[1]), Math.max(box[2],q[2]), Math.max(box[3],q[3]) ];
			let clear = (cx,cy,first) => {
				let pr = unitRect( cx, cy, 0, wl, 1 );
				if( this.roomRects.clash( pr, Gap, ownExcuse( room, first ? 0 : 1, pr ) ) || this.hallRects.clash( pr, Gap ) || rects.some( q => gapOf( pr, q ) < Gap ) ) return false;
				return first || !nearOwn( room, pr );
			};
			let free = (s) => {
				let D = room.doorAt(s), f = Compass[D.dir];
				for( let r0 of [0,Porch] ) {
					let cx = D.x + f.x*(1+r0), cy = D.y + f.y*(1+r0);
					if( !clear( cx, cy, true ) || !this.leaves( room, D, { cx, cy, r0 }, wl, mine, rects ) ) continue;
					let seen = new Set( [ '0,0' ] ), todo = [ [0,0] ];
					while( todo.length && seen.size < EscapeMost ) {
						let [i,j] = todo.shift(), x = cx + U*i, y = cy + U*j;
						if( x+2 < box[0]-Gap || x-1 > box[2]+Gap || y+2 < box[1]-Gap || y-1 > box[3]+Gap ) return true;
						let steps = i == 0 && j == 0 ? [D.dir] : [0,1,2,3];
						for( let d of steps ) {
							let ni = i + Compass[d].x, nj = j + Compass[d].y, k = ni+','+nj;
							if( seen.has(k) ) continue;
							seen.add(k);
							if( clear( cx + U*ni, cy + U*nj, false ) ) todo.push( [ni,nj] );
						}
					}
				}
				return false;
			};
			// Spots side by side share their way out: one counted of each run of them on a wall (within
			// a hall's width and Gap: crowds).
			let counted = [];
			for( let s of room.spots ) {
				if( room.used.has(s) || s == skip || !( ( mainOk && mainOk(s) ) || ( spurs && spurOk(s) ) ) ) continue;
				if( counted.some( q => q.dir == s.dir && Math.abs( q.ix-s.ix ) + Math.abs( q.iy-s.iy ) < U + Gap ) ) continue;
				if( !free(s) ) continue;
				counted.push( s );
				++outs;
				if( mainOk && mainOk(s) ) ++mains;
				if( outs >= leaving.length && ( !onward || mains ) ) return true;
			}
			return false;
		}

		// Whether a hall's first unit c0 (its middle, and r0 its stretch back to the doorway's row:
		// a porch's) leaving room by doorway D clears what's placed (and rects), its stretch included,
		// and keeps off its own room's space but its doorway (offOwnRoom; mine, room's space if not
		// placed yet). The flood and keepsWayOn check its unit alone first; fits checks this.
		leaves(room,D,c0,wl,mine,rects) {
			let sr = unitRects( [ { cx: c0.cx, cy: c0.cy, dir: D.dir } ], [ c0.r0, 0 ], wl )[0];
			if( this.hallRects.clash( sr, Gap ) || this.roomRects.clash( sr, Gap, ownExcuse( room, 0, sr ) ) ) return false;
			if( rects && rects.some( q => gapOf( sr, q ) < Gap ) ) return false;
			return offOwnRoom( sr, D.dir, mine || room.spaceRects() );
		}

		claim(room) {
			for( let r of room.worldRects() ) { this.roomRects.add( r, room ); this.grow( r ); }
			for( let r of room.stubRects() ) { this.roomRects.add( r, room, true ); this.grow( r ); }
			room.laid = true;
		}

		// Lays hall's far room b off its placed room a, straight along the first of dirs it can: every
		// pair of a free spot of a facing that way and a spot of b facing back, b turned each way,
		// scored; then the best that fits, b slid on along the hall a block at a time till it does.
		lay(hall,dirs,r) {
			let a = hall.a, b = hall.b, main = hall.role == 'main';
			let { aOk, bOk } = this.oks( hall );
			let onward = this.halls.find( h => h.a == b && h.role == 'main' );
			let cands = [];
			dirs.forEach( (dir,di) => {
				for( let sa of a.spots ) {
					if( !aOk(sa) || a.used.has(sa) || turnDir(sa.dir,a.turns) != dir ) continue;
					for( let t=0 ; t<4 ; ++t ) for( let sb of b.spots ) {
						if( !bOk(sb) || turnDir(sb.dir,t) != (dir+2)%4 ) continue;
						let score = -10*di + ( main ? this.serves( b, t, sb, this.spine ) : 0 ) + r.floatRange(0,1) - 2*this.crowds( a, sa );
						score += this.doorWorth( a, sa, main ? 'out' : 'spurOut' ) + this.doorWorth( b, sb, main ? 'in' : 'spurIn' );
						if( sa.height ) score -= 3;
						// A room that likes a way in up the wall (a Preview) leans toward one, unless its way on
						// opens straight into the next room: placed lower, it would need stairs there.
						if( sb.height ) score += main && b.likesPreview && !( onward && onward.len == 0 ) ? 3 : -3;
						let c = { dir, sa, sb, t, score };
						// On the spine, each room's middle kept near its line.
						if( main && dir == this.spine ) {
							Object.assign( c, this.legsFor( hall, c, hall.D ) );
							this.fits( hall, c );
							let P = Compass[(dir+1)%4];
							c.score -= Math.abs( (b.X + b.BW/2 - this.spineAt.x)*P.x + (b.Y + b.BD/2 - this.spineAt.y)*P.y ) / U;
						}
						cands.push( c );
					}
				}
			} );
			cands.sort( (p,q) => q.score - p.score );
			let best = null;
			for( let c of cands ) {
				// D blocks between the doorways' rows, long enough for its stairs (need + 2 units).
				let need = this.stairsFor( hall, c.sa );
				let least = ( need ? U*(need+2) - 1 : 2 ) + (hall.D+1) % U, D0 = Math.max( hall.D, least );	// its drawn blocks past whole units kept
				for( let extra=0 ; extra<=MaxPush && !( best && extra >= best.extra ) ; ++extra ) {
					if( this.fitsStraight( hall, c, D0+extra, need ) ) { best = { c: Object.assign( {}, c ), extra, D: D0+extra, try: hall.try }; break; }
				}
				if( best && best.extra == 0 ) break;
			}
			if( !best ) return false;
			let { c } = best;
			this.take( hall, c, best.try );
			if( best.D - best.extra > hall.D ) {
				++this.measures.climbLonger;
				this.feedback.push( hall.id+' is laid '+best.D+' blocks between its doorways, not '+hall.D+': its '+Math.abs( b.beat.level*3 - a.z - c.sa.height )+'-block climb needs '+this.stairsFor( hall, c.sa )+' stair unit'+(this.stairsFor( hall, c.sa ) == 1 ? '' : 's') );
			}
			if( best.extra ) {
				++this.measures.pushed;
				this.feedback.push( hall.id+' runs '+best.extra+' blocks longer so '+b.id+' and it clear what is placed' );
			}
			return true;
		}
		// The extent of everything placed, [x0,y0,x1,y1) in blocks.
		grow(r) {
			let e = this.extent;
			this.extent = e ? [ Math.min(e[0],r[0]), Math.min(e[1],r[1]), Math.max(e[2],r[2]), Math.max(e[3],r[3]) ] : r.slice();
		}
		// How many of a's free spots a hall from sa would leave no room for: those beside it on its wall,
		// whose halls would run within Gap of it (ruined 54: the middle of three spots taken, the two
		// either side were left with no way out).
		crowds(a,sa) {
			let A = a.doorAt(sa);
			return a.spots.filter( s => {
				if( s == sa || a.used.has(s) ) return false;
				let B = a.doorAt(s);
				return B.dir == A.dir && Math.abs( B.x-A.x ) + Math.abs( B.y-A.y ) < U + Gap;
			} ).length / U;	// in doorways: a real room's spots stand every block (js/room.js, doorSpots)
		}
		// A door's worth as the kind of door it would be (Ken, 4 Dec 2026: "door in, door out, spur
		// door, balcony door"): where it stands (s.at: js/room.js, rateSpots) and, weighted alike
		// (DoorWeights.purpose, js/room.js), what suits its kind: a way in (in), or a spur's into its room (spurIn), the view
		// it gives (s.view); a way on (out), the further from the room's way in the better, onto the
		// dais acceptable but not terrific (Ken); a spur's way out of its room (spurOut), better on a
		// side wall than the way in's, worse on the dais. A door up the wall (a balcony's, a Preview's)
		// is weighed beside it, in lay.
		doorWorth(room,s,kind) {
			let purpose;
			if( kind == 'in' || kind == 'spurIn' ) purpose = s.view;
			else {
				let i = room.inSpot;
				if( kind == 'out' ) purpose = s.onDais ? 0.25 : !i ? 0 : Math.max( -1, Math.min( 1, 2*Math.hypot( s.ix-i.ix, s.iy-i.iy ) / Math.hypot( room.outline.w, room.outline.d ) - 1 ) );
				else if( kind == 'spurOut' ) purpose = s.onDais ? -0.5 : !i ? 0 : s.dir == i.dir ? -0.5 : s.dir == (i.dir+2)%4 ? 0 : 0.5;
				else throw new Error( 'BluLayout.doorWorth: no door kind '+kind );
			}
			// A way in or out on a wall with a stub is worth less (Ken, 4 Dec 2026: a stub's score
			// dims on the entrance and exit walls); a spur's isn't.
			let stubbed = s.stubWall && ( kind == 'in' || kind == 'out' ) ? DoorWeights.stubWall : 0;
			return s.at + DoorWeights.purpose*purpose - stubbed;
		}
		// Which spots a hall may leave a by and arrive at b by: a main hall from a way on to a way in, a
		// spur anywhere but those (a real room's exit; as the old layout's doorSpots).
		oks(hall) {
			let main = hall.role == 'main';
			return {
				aOk: main ? (s) => s.takes == 'out' || s.takes == 'both' : (s) => s.takes != 'in',
				bOk: main ? (s) => s.takes == 'in' || s.takes == 'both' : (s) => s.takes != 'out',
			};
		}
		// Takes the hall's route c (fits just said it does) and its far room's place.
		take(hall,c,tried) {
			let a = hall.a, b = hall.b;
			if( !this.fits( hall, c ) ) throw new Error( 'BluLayout: hall '+hall.id+'\'s route no longer fits as it did' );
			this.claim( b );
			b.z = b.beat.level*3 - c.sb.height;
			a.used.add( c.sa ); b.used.add( c.sb );
			b.inSpot = c.sb;	// its way in, which its other doors are rated from (doorWorth)
			hall.sa = c.sa; hall.sb = c.sb;
			hall.units = tried.units;
			hall.stretch = c.stretch;
			tried.rects.forEach( rc => { this.hallRects.add( rc, hall ); this.grow( rc ); } );
		}

		// Where no straight hall finds room (a room whose only way on faces into what's placed, deep 6; a
		// spur off a crowded room, long 3), the hall finds its way round (Ken, 30 Nov 2026, of the old
		// layout: "why won't a flood fill figure it out?"): from each free spot of a it may leave by, a
		// flood over its own lattice of units (a turn costs 2 more, none on its first unit; every unit
		// clear of what's placed, as fits says) up to FloodMost units, and at each unit it reaches, b
		// fitted with a spot facing back, nearest first. Its route is the flood's way there, which
		// must hold its stairs on its straight units and never come back beside itself.
		flood(hall,r) {
			let a = hall.a, b = hall.b, main = hall.role == 'main', wl = (hall.width-HallWidth) >> 1;
			let { aOk, bOk } = this.oks( hall );
			let ends = [];
			for( let sa of a.spots ) {
				if( !aOk(sa) || a.used.has(sa) ) continue;
				let A = a.doorAt(sa), f = Compass[A.dir], need = this.stairsFor( hall, sa );
				for( let r0 of [0,Porch] ) {
				let c0 = { cx: A.x + f.x*(1+r0), cy: A.y + f.y*(1+r0), r0 };
				let clear = (cx,cy,i) => {
					let rc = unitRect( cx, cy, 0, wl, 1 );	// its way not known yet: grown both ways
					return !this.roomRects.clash( rc, Gap, ownExcuse( a, i, rc ) ) && !this.hallRects.clash( rc, Gap );
				};
				if( !clear( c0.cx, c0.cy, 0 ) || !this.leaves( a, A, c0, wl ) ) continue;
				// Dijkstra over (unit, the way it was entered), on the lattice of the first unit.
				let N = 2*FloodMost+1, at = (i,j) => (i+FloodMost)*N + (j+FloodMost);
				let cost = new Float64Array( N*N*4 ).fill( Infinity ), from = new Int32Array( N*N*4 ).fill( -1 ), len = new Int16Array( N*N*4 );
				let s0 = at(0,0)*4 + A.dir, buckets = [ [s0] ];	// a bucket queue: costs are small whole numbers
				cost[s0] = 0; len[s0] = 1;
				for( let k=0 ; k<buckets.length ; ++k ) for( let st of buckets[k] || [] ) {
					if( k > cost[st] ) continue;
					let node = st >> 2, dir = st & 3, i = Math.floor(node/N) - FloodMost, j = node % N - FloodMost;
					ends.push( { sa, need, st, cost: k, i, j, dir, cost_: cost, from, len, N, c0 } );
					if( len[st] >= FloodMost ) continue;
					for( let turnBy of [0,1,3] ) {
						if( turnBy && st == s0 ) continue;	// it leaves its spot straight
						let nd = (dir+turnBy)%4, ni = i + Compass[nd].x, nj = j + Compass[nd].y;
						if( Math.abs(ni) > FloodMost || Math.abs(nj) > FloodMost ) continue;
						let ns = at(ni,nj)*4 + nd, nk = k + 1 + (turnBy ? 2 : 0);
						if( nk >= cost[ns] ) continue;
						if( !clear( c0.cx + U*ni, c0.cy + U*nj, len[st] ) ) continue;
						cost[ns] = nk; from[ns] = st; len[ns] = len[st]+1;
						( buckets[nk] = buckets[nk] || [] ).push( ns );
					}
				}
				}
			}
			ends.sort( (p,q) => p.cost - q.cost );
			for( let e of ends ) {
				// The route there, its units' middles and ways.
				let units = [];
				for( let st=e.st ; st>=0 ; st=e.from[st] ) {
					let node = st >> 2, i = Math.floor(node/e.N) - FloodMost, j = node % e.N - FloodMost;
					units.push( { cx: e.c0.cx + U*i, cy: e.c0.cy + U*j, dir: st & 3, i, j } );
				}
				units.reverse();
				let straight = 0;
				for( let k=1 ; k<units.length-1 ; ++k ) if( units[k].dir == units[k+1].dir ) ++straight;
				if( straight < e.need ) continue;
				// Never beside itself but unit to unit along it.
				// (A turn's units either side meet at a corner: those two may.)
				if( units.some( (u,k) => units.some( (v,m) => { let di = Math.abs(u.i-v.i), dj = Math.abs(u.j-v.j); return ( m > k+1 && di+dj <= 1 ) || ( m > k+2 && di <= 1 && dj <= 1 ); } ) ) ) continue;
				let legs = [];
				for( let k=1 ; k<units.length ; ++k ) {
					if( legs.length && legs[legs.length-1][0] == units[k].dir ) legs[legs.length-1][1]++;
					else legs.push( [ units[k].dir, 1 ] );
				}
				let last = units[units.length-1];
				let tries = [];
				for( let t=0 ; t<4 ; ++t ) for( let sb of b.spots ) {
					if( !bOk(sb) || turnDir(sb.dir,t) != (last.dir+2)%4 ) continue;
					tries.push( { sb, t, score: ( main ? this.serves( b, t, sb, this.spine ) : 0 ) + r.floatRange(0,1) + this.doorWorth( b, sb, main ? 'in' : 'spurIn' ) } );
				}
				tries.sort( (p,q) => q.score - p.score );
				for( let { sb, t } of tries ) for( let r1 of [0,Porch] ) {
					let c = { sa: e.sa, sb, t, legs, stretch: [e.c0.r0,r1] };
					if( !this.fits( hall, c ) ) continue;
					this.take( hall, c, hall.try );
					++this.measures.turned;
					this.feedback.push( hall.id+' finds its way round what is placed, '+units.length+' units, '+legs.map( ([d,k]) => k+'u '+'NESW'[d] ).join(', ')+': no straight hall from '+a.id+' had room for '+b.id );
					return true;
				}
			}
			return false;
		}
		// Whether a straight hall of D blocks between its doorways' rows fits (setting c's legs and
		// stretch): as its units fall, else with an end unit drawn out a unit's length more (a porch, at
		// one end or both; Porch), for a spot in a notch of its room (an octagon's, beside a cell that
		// stands out past it), whose next unit would run beside that cell. need: its stair units.
		fitsStraight(hall,c,D,need) {
			let base = this.legsFor( hall, c, D ), n = base.legs[0][1] + 1;
			for( let [p0,p1] of [ [0,0], [Porch,0], [0,Porch], [Porch,Porch] ] ) {
				let k = n - ( p0 ? 1 : 0 ) - ( p1 ? 1 : 0 );	// a porch takes a unit's blocks
				if( k < 1 || ( need && k - 2 < need ) ) continue;
				c.legs = [ [c.dir, k-1] ]; c.stretch = [ base.stretch[0] + p0, base.stretch[1] + p1 ];
				if( this.fits( hall, c ) ) return true;
			}
			return false;
		}
		// A straight hall's legs and stretch for D blocks between its doorways' rows.
		legsFor(hall,c,D) {
			let s = straightOf( D );
			if( !s ) throw new Error( 'BluLayout: hall '+hall.id+' of '+D+' blocks between its doorways has no unit' );
			return { legs: [ [c.dir, s.n-1] ], stretch: s.stretch };
		}

		// ---- The negotiation (the contract, Feedback): proposal, placement in story order, settle ----
		negotiate() {
			// Proposal: every hall arrives at its room's story level. Each room is placed so its arrival is
			// level with the spot it arrives at: a spot n up the wall puts the room n lower, one n down puts
			// it n higher. No limit (Ken, 3 Dec 2026: "if it extends down to negative 30, then that's how
			// deep it goes"); only the entry, with no hall in, is fixed at its level.
			for( let room of this.rooms ) {
				let hall = room.inHall, s = hall ? hall.sb : null;
				room.shift = s ? -s.height : 0;
				room.z = room.beat.level*3 + room.shift;
				room.answer = room.shift ? 'placed '+Math.abs(room.shift)+(room.shift < 0 ? ' lower' : ' higher') : 'at its level';
				if( room.shift ) this.feedback.push( room.id+' is placed '+Math.abs(room.shift)+(room.shift < 0 ? ' lower' : ' higher')+' so '+hall.id+' arrives level with its '+s.kind+' '+s.id+' ('+s.height+' up): its floor at '+room.z );
			}
			// Settle: the halls' heights, and stairs where they differ. A hall too short for its climb
			// (a shifted room's way out, most often) can't happen when place() laid it for its climb; if
			// one is, it is named and build throws (b14: no rerun).
			let short = [];
			for( let hall of this.halls ) {
				if( !hall.units ) throw new Error( 'BluLayout: hall '+hall.id+' was never laid (place)' );
				let path = hall.path = hall.units.map( u => ({ cx: u.cx, cy: u.cy, dir: u.dir }) );
				hall.turns = path.reduce( (n,p,i) => n + ( i && p.dir != path[i-1].dir ? 1 : 0 ), 0 );
				hall.z0 = hall.a.z + hall.sa.height;
				hall.z1 = hall.b.z + hall.sb.height;
				let rise = hall.z1 - hall.z0;
				let need = Math.ceil( Math.abs(rise)/StairRise );
				// A stair unit runs straight: not a hall's first or last unit, nor a turn.
				let can = [];
				for( let i=1 ; i<path.length-1 ; ++i ) if( path[i].dir == path[i+1].dir ) can.push(i);
				for( let p of path ) { p.z = hall.z0; p.stair = 0; }
				if( need > can.length ) {
					let shifted = hall.a.shift ? ' after '+hall.a.id+' was placed '+Math.abs(hall.a.shift)+(hall.a.shift < 0 ? ' lower' : ' higher') : '';
					short.push( 'hall '+hall.id+' ('+hall.a.id+' → '+hall.b.id+') too short for its '+Math.abs(rise)+'-block '+(rise>0?'climb':'fall')+shifted+' ('+can.length+' stair units, needs '+need+')' );
					continue;
				}
				// Stairs spread evenly along the straight units, each climbing an even share.
				let stairs = [];
				for( let j=0 ; j<need ; ++j ) stairs.push( can[ Math.floor( (j+0.5)*can.length/need ) ] );
				let z = hall.z0, left = Math.abs(rise), sign = Math.sign(rise);
				for( let i=0 ; i<path.length ; ++i ) {
					let j = stairs.indexOf(i);
					if( j >= 0 ) {
						let step = Math.ceil( left/(need-j) );
						path[i].stair = sign*step;
						z += sign*step; left -= step;
					}
					path[i].z = z;
				}
				hall.stairs = need;
				hall.rise = rise;
			}
			return short;
		}

		// ---- Measures and the loud check (in blocks) ----
		check() {
			let problems = [];
			// No two rooms within Gap; no hall's unit within Gap of a room but its own ends', nor of
			// another hall's.
			let rooms = this.rooms.map( room => ({ room, rects: room.spaceRects() }) );
			let overlaps = 0;
			for( let i=0 ; i<rooms.length ; ++i ) for( let j=i+1 ; j<rooms.length ; ++j ) {
				let g = Math.min( ...rooms[i].rects.map( p => Math.min( ...rooms[j].rects.map( q => gapOf(p,q) ) ) ) );
				if( g < 0 ) problems.push( 'rooms '+rooms[i].room.id+' and '+rooms[j].room.id+' overlap' );
				else if( g < Gap ) { ++overlaps; problems.push( 'rooms '+rooms[i].room.id+' and '+rooms[j].room.id+' are '+g+' blocks apart, under '+Gap ); }
			}
			let halls = this.halls.map( hall => ({ hall, rects: unitRects( hall.path, hall.stretch, (hall.width-HallWidth) >> 1 ) }) );
			for( let { hall, rects } of halls ) {
				let n = rects.length;
				rects.forEach( (r,i) => {
					for( let { room, rects: rr } of rooms ) {
						if( (room == hall.a && i == 0) || (room == hall.b && i == n-1) ) {
							if( !offOwnRoom( r, ( room == hall.a && i == 0 ? hall.a.doorAt(hall.sa) : hall.b.doorAt(hall.sb) ).dir, rr ) ) problems.push( 'hall '+hall.id+'\'s end unit '+i+' runs along room '+room.id+' past its doorway, in its wall' );
							continue;
						}
						let own = room == hall.a || room == hall.b;	// its own room's stubs only StubWall off
						let g = Math.min( ...room.worldRects().map( q => gapOf(r,q) ) ), gs = Math.min( Infinity, ...room.stubRects().map( q => gapOf(r,q) ) );
						if( own ) { if( gs < StubWall ) problems.push( 'hall '+hall.id+'\'s unit '+i+' is '+gs+' blocks from its room '+room.id+'\'s stub, under '+StubWall ); }
						else g = Math.min( g, gs );
						if( g < Gap ) problems.push( 'hall '+hall.id+'\'s unit '+i+' is '+g+' blocks from room '+room.id+', under '+Gap );
					}
				} );
				let p = hall.path;
				for( let i=1 ; i<p.length ; ++i ) if( Math.abs( p[i].cx-p[i-1].cx ) + Math.abs( p[i].cy-p[i-1].cy ) != U ) problems.push( 'hall '+hall.id+'\'s units '+(i-1)+' and '+i+' aren\'t side by side' );
				let A = hall.a.doorAt(hall.sa), B = hall.b.doorAt(hall.sb), first = p[0], last = p[p.length-1];
				let fa = Compass[A.dir], fb = Compass[B.dir];
				if( first.cx != A.x + fa.x*(1+hall.stretch[0]) || first.cy != A.y + fa.y*(1+hall.stretch[0]) || last.cx != B.x + fb.x*(1+hall.stretch[1]) || last.cy != B.y + fb.y*(1+hall.stretch[1]) ) problems.push( 'hall '+hall.id+' does not meet its spots' );
				if( last.z != hall.z1 ) problems.push( 'hall '+hall.id+' arrives at '+last.z+', not its spot\'s '+hall.z1 );
				if( hall.role == 'main' && hall.sb.takes != 'in' && hall.sb.takes != 'both' ) problems.push( 'main hall '+hall.id+' arrives at '+hall.b.id+'.'+hall.sb.id+', which can\'t take it' );
			}
			for( let i=0 ; i<halls.length ; ++i ) for( let j=i+1 ; j<halls.length ; ++j ) {
				let g = Math.min( ...halls[i].rects.map( p => Math.min( ...halls[j].rects.map( q => gapOf(p,q) ) ) ) );
				if( g < Gap ) problems.push( 'halls '+halls[i].hall.id+' and '+halls[j].hall.id+' are '+g+' blocks apart, under '+Gap );
			}
			for( let room of this.rooms ) {
				for( let b of room.spots ) if( upTheWall(b) && b.height - 1 < room.lintel + LedgeOverLintel ) problems.push( room.id+'\'s '+b.kind+' '+b.id+' stands at '+b.height+', its ledge under '+LedgeOverLintel+' over its lintel at '+room.lintel );
				for( let b of room.spots ) if( upTheWall(b) && b.height + OverLedge > room.h ) problems.push( room.id+'\'s '+b.kind+' '+b.id+' at '+b.height+' leaves under '+OverLedge+' blocks to its ceiling at '+room.h );
				// A balcony's front edge over the room's own floor, clear of every other ledge (b24).
				let cellSet = new Set( room.cells.map( ([x,y]) => key(x,y) ) );
				for( let b of room.spots ) if( b.kind == 'balcony' && !room.balconyFits( b, b.inward[0], b.inward[1], cellSet ) ) problems.push( room.id+'\'s balcony '+b.id+' projects over local unit '+b.inward+', which isn\'t free floor of the room' );
				if( room.inHall && room.z + room.inHall.sb.height != room.beat.level*3 ) problems.push( room.id+' is entered at '+(room.z+room.inHall.sb.height)+', not its story level '+room.beat.level*3 );
			}
			if( problems.length ) throw new Error( 'BluLayout seed '+this.seed+' '+this.themeName+' broke its check:\n  '+problems.join('\n  ') );
			let m = this.measures;
			m.overlaps = overlaps;
			// Each hall's length between its rooms' walls, in blocks (its units' blocks and stretch less
			// the two doorway rows): 0, a room opening straight into the next.
			m.hallLengths = this.halls.map( h => U*h.path.length + h.stretch[0] + h.stretch[1] - 3 );
			m.hallUnits = this.halls.reduce( (a,h) => a + h.path.length, 0 );
			m.hallMax = Math.max( ...m.hallLengths );
			m.zeroHalls = m.hallLengths.filter( n => n == 0 ).length;
			m.wide = this.halls.filter( h => h.width > HallWidth ).length;
			m.turns = this.halls.reduce( (a,h) => a+h.turns, 0 );
			m.stairs = this.halls.reduce( (a,h) => a+h.stairs, 0 );
			m.heightChange = this.halls.reduce( (a,h) => a+Math.abs(h.rise), 0 );
			m.shifts = this.rooms.filter( r => r.shift ).length;
			m.deepest = Math.min( ...this.rooms.map( r => r.z ) );
			m.loggiaArrivals = this.halls.filter( h => h.sb.kind == 'loggia' ).length;
			m.balconyArrivals = this.halls.filter( h => h.sb.kind == 'balcony' ).length;
		}

		// ---- The plan from above, north up, a character every 3 blocks (a cell's or a unit's middle) ----
		plan() {
			let marks = new Map(), at = (x,y) => Math.floor(x/U)+','+Math.floor(y/U);
			let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
			let put = (x,y,c) => { marks.set( at(x,y), c ); x0 = Math.min(x0,Math.floor(x/U)); y0 = Math.min(y0,Math.floor(y/U)); x1 = Math.max(x1,Math.floor(x/U)); y1 = Math.max(y1,Math.floor(y/U)); };
			let fill = { entry: ':', main: '#', climax: '%', spurEnd: '=' };
			let mid = (room,[cx,cy]) => room.blockAt( cx*U+1, cy*U+1 );
			// A room marks each square whose middle block is its floor (its outline, in the world).
			let middles = (room) => { let out = []; for( let [x0,y0,x1,y1] of room.worldRects() ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) if( ((x%U)+U)%U == 1 && ((y%U)+U)%U == 1 ) out.push( [x,y] ); return out; };
			for( let room of this.rooms ) for( let b of middles(room) ) put( ...b, fill[room.beat.role] );
			for( let hall of this.halls ) {
				for( let p of hall.path ) {
					// A stair points the way it climbs: up the hall's way for a climb, back for a fall.
					let c = '.';
					if( p.stair ) c = '^>v<'[ p.stair > 0 ? p.dir : (p.dir+2)%4 ];
					put( p.cx, p.cy, c );
				}
				put( ...mid( hall.a, [hall.sa.x,hall.sa.y] ), hall.sa.height ? '*' : 'o' );
				put( ...mid( hall.b, [hall.sb.x,hall.sb.y] ), hall.sb.height ? '*' : 'o' );
			}
			// Each room's name and its floor's height in blocks, on its middle rows where they fit.
			for( let room of this.rooms ) {
				let mine = new Set( middles(room).map( b => at( ...b ) ) );
				let label = (text,x,y) => {
					for( let i=0 ; i<text.length ; ++i ) if( !mine.has( (x+i)+','+y ) || '*o'.includes( marks.get( (x+i)+','+y ) ) ) return false;
					for( let i=0 ; i<text.length ; ++i ) marks.set( (x+i)+','+y, text[i] );
					return true;
				};
				let cx = Math.round( (room.X + room.BW/2)/U - 1 ), cy = Math.round( (room.Y + room.BD/2)/U - 0.5 );
				let z = String(room.z);
				let placedName = false;
				for( let dy of [0,1,-1,2,-2] ) {
					for( let dx of [0,-1,1,-2,2] ) {
						if( label( room.id, cx+dx, cy+dy ) ) {
							label( z, cx+dx, cy+dy-1 ) || label( z, cx+dx, cy+dy+1 );
							placedName = true; break;
						}
					}
					if( placedName ) break;
				}
			}
			let rows = [];
			for( let y=y1 ; y>=y0 ; --y ) { let row = ''; for( let x=x0 ; x<=x1 ; ++x ) row += marks.get( x+','+y ) || ' '; rows.push( '  '+row.replace(/\s+$/,'') ); }
			return rows.join('\n');
		}

		text() {
			let m = this.measures, lines = [];
			lines.push( this.themeName+' blu layout, seed '+this.seed+': '+this.rooms.length+' rooms, '+this.halls.length+' halls' );
			lines.push( '' );
			lines.push( this.plan() );
			lines.push( '  key: : entry  # room  % climax  = spur end  . hall  ^>v< stair (climbing that way)  o floor spot  * loggia, balcony or district spot; numbers: floor height in blocks; a character every 3 blocks' );
			lines.push( '' );
			lines.push( 'offers (spots: id+height/facing, main use if not both):' );
			for( let room of this.rooms ) lines.push( '  '+room.offerText() );
			lines.push( 'placements (blocks):' );
			for( let room of this.rooms ) lines.push( '  '+room.id.padEnd(3)+' at '+String(room.X+','+room.Y).padEnd(9)+' turns '+room.turns+'  story level '+String(room.beat.level).padStart(2)+'  floor '+String(room.z).padStart(3)+'  '+room.answer );
			lines.push( 'halls:' );
			for( let hall of this.halls ) {
				let end = (room,sp) => room.id+'.'+sp.id+(sp.height ? ' ('+sp.kind+' +'+sp.height+')' : '');
				lines.push( '  '+hall.id.padEnd(4)+end(hall.a,hall.sa).padEnd(22)+'→ '+end(hall.b,hall.sb).padEnd(22)+String(hall.path.length).padStart(3)+'u (+'+(hall.stretch[0]+hall.stretch[1])+'), '+(hall.width != HallWidth ? hall.width+' wide, ' : '')+hall.turns+' turn'+(hall.turns==1?' ':'s')+', '+hall.stairs+' stair'+(hall.stairs==1?' ':'s')+', '+hall.z0+' → '+hall.z1 );
			}
			lines.push( 'feedback:' );
			if( !this.feedback.length ) lines.push( '  (none: every room at its story level)' );
			for( let f of this.feedback ) lines.push( '  '+f );
			lines.push( 'measures: spine '+'NESW'[this.spine]+'; overlaps '+m.overlaps+'; halls '+m.hallUnits+'u in all, longest '+m.hallMax+' blocks, lengths '+m.hallLengths.join(' ')+' blocks (likes '+this.theme.halls+'; '+m.zeroHalls+' none); laid longer for a climb '+m.climbLonger+', to clear '+m.pushed+', off the spine '+m.offSpine+', turning '+m.turned+'; wide '+m.wide+'; turns '+m.turns+'; stairs '+m.stairs+'; height change '+m.heightChange+' blocks; rooms shifted '+m.shifts+', deepest floor '+m.deepest+'; arrivals on a loggia '+m.loggiaArrivals+', on a balcony '+m.balconyArrivals );
			return lines.join('\n');
		}

		// ---- The real dungeon: the placement as the carving reads it (BluDungeon) ----
		asLayout() {
			if( !this.real ) throw new Error( 'BluLayout.asLayout: laid out with stand-ins; only real rooms (options.rooms \'real\') make a dungeon' );
			let out = new BluDungeon( this.story, LayoutPlans[this.themeName], this );
			for( let room of this.rooms ) out.addRoom( room );
			for( let hall of this.halls ) out.addHall( hall.id, hall.beat, hall.a, hall.sa, hall.b, hall.sb, hall.path.map( p => ({ cx: p.cx, cy: p.cy, feet: p.z }) ), hall.stretch, hall.width, hall.turns );
			return out.finish();
		}
	}

	// A dungeon laid out in blocks (u3), as the interiors (js/room.js), the dressing (js/dress.js) and
	// the carving (js/carve.js) read it: the blu's (BluLayout.asLayout) and the pit's (js/pit.js) alike.
	//   rooms { id → { id, beat, plan, rot, turns, z0, feet, h, rects, has, doors, blockAt } }: blockAt(lbx,lby),
	//     a local block of its frame (its plan's outline, js/room.js) in the world; rot, its turns the
	//     old way round (turnCW); feet, its floor in blocks, z0 the level (3 blocks) that's in, h levels
	//     high; rects, its outline's rectangles of blocks in the world, has(x,y) whether a world block
	//     column is its floor (design.md, Rooms in blocks);
	//     doors, each { hall, dir: the world facing out, mx, my: the doorway's middle block (in the wall
	//     row past the floor), bx, by: the same in the room's frame (js/room.js, planRoom), feet, z: its
	//     level, height over the room's floor, lx, ly: its local cell };
	//   halls { id → { id, beat, from, to, path, ox, oy, stretch, width, turns } }: path, its units, each
	//     { x, y: on the hall's own lattice (units), bx, by: its 3 by 3's corner block in the world
	//     (x*3+ox), z: its level, stair: whether its level changes there }, later its feet (blocks, as
	//     built: js/carve.js, buildHallPiece); stretch [r0, r1], the blocks its end units reach on past
	//     their 3 toward their rooms (the doorway's row is the first of them); width, 3 or more;
	//   ends { id → { from, to } }; bounds { x0, y0, z0, w, d, h } in blocks of its open space;
	//   spaces: every room's rectangles and hall's units as boxes of blocks, and queries on them (near,
	//     spaceAt, hallGrid), in place of the unit grid of owners there was before u3.
	class BluDungeon {
		constructor(story,lp,source) {
			Object.assign( this, { blu: true, story: story, plan_: lp, theme: RoomThemes[lp.rooms], rooms: {}, halls: {}, ends: {}, log: source.feedback ? source.feedback.slice() : [], backtracks: 0, ms: source.ms } );
			this.source = source;		// the layout it came from, for its text
			this.bluLayout = source;	// tools/layout.js reads each offer off it (its districts' chances)
			this.offers = {};			// room id → its offer
		}
		// A room placed in blocks: its offer (its plan, turns, X, Y; js/bluLayout.js) and its floor (z).
		addRoom(offer) {
			let level = (blocks) => Math.floor( blocks/U );
			if( !Number.isInteger( offer.X ) || !Number.isInteger( offer.z ) ) throw new Error( 'BluDungeon: room '+offer.id+' isn\'t placed (X, Y, z)' );
			let lr = { id: offer.id, beat: offer.beat, plan: offer.plan, rot: (4 - offer.turns) % 4, turns: offer.turns, z0: level( offer.z ), feet: offer.z, h: offer.plan.h + ( offer.z % U ? 1 : 0 ), doors: [] };
			lr.blockAt = (lbx,lby) => offer.blockAt( lbx, lby );
			// Its floor in the world, from its outline (design.md, Rooms in blocks): rects, has(x,y).
			lr.rects = offer.worldRects();
			lr.stubRects = offer.stubRects();	// its stubs' insides (js/room.js, placeStubs): space, not its floor
			let mine = new Set();
			for( let [x0,y0,x1,y1] of lr.rects ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) mine.add( key(x,y) );
			lr.has = (x,y) => mine.has( key(x,y) );
			this.rooms[offer.id] = lr;
			this.offers[offer.id] = offer;
			return lr;
		}
		// A hall from room a's spot sa to room b's sb: its units' middles in the world and their floors
		// (cx, cy, feet: blocks), its ends' stretch, its width and turns.
		addHall(id,beat,a,sa,b,sb,units,stretch,width,turns) {
			let level = (blocks) => Math.floor( blocks/U );
			let ox = ( (units[0].cx-1) % U + U ) % U, oy = ( (units[0].cy-1) % U + U ) % U;
			let path = units.map( (u,i) => {
				let bx = u.cx-1, by = u.cy-1;
				if( ( (bx-ox) % U + U ) % U || ( (by-oy) % U + U ) % U ) throw new Error( 'BluDungeon: hall '+id+'\'s unit '+i+' at ('+bx+','+by+') is off its lattice ('+ox+','+oy+')' );
				return { x: (bx-ox)/U, y: (by-oy)/U, bx, by, z: level( u.feet ), stair: i > 0 && level( u.feet ) != level( units[i-1].feet ) };
			} );
			for( let i=1 ; i<path.length ; ++i ) {
				let dz = path[i].z - path[i-1].z;
				if( Math.abs(dz) > 1 ) throw new Error( 'BluDungeon seed '+this.story.seed+': hall '+id+' changes '+dz+' levels at its unit '+i+' (a stair unit climbs StairRise blocks at most, so a level at most)' );
			}
			this.halls[id] = { id, beat, from: a.id, to: b.id, path, ox, oy, stretch: stretch.slice(), width, turns };
			this.ends[id] = { from: a.id, to: b.id };
			for( let [room,s,p] of [ [a,sa,path[0]], [b,sb,path[path.length-1]] ] ) {
				let D = room.doorAt(s), lr = this.rooms[room.id];
				if( !lr ) throw new Error( 'BluDungeon: hall '+id+' meets room '+room.id+', not added (addRoom)' );
				let feet = lr.feet + s.height, z = level( feet );
				if( p.z != z ) throw new Error( 'BluDungeon seed '+this.story.seed+': hall '+id+' meets '+room.id+' at level '+p.z+', not its spot '+s.id+'\'s level '+z+' (its feet '+feet+')' );
				lr.doors.push( { hall: id, dir: D.dir, mx: D.x, my: D.y, z, feet, height: s.height, lx: s.x, ly: s.y, bx: s.bx, by: s.by } );
			}
			return this.halls[id];
		}
		// Each room's rectangles and each hall's units as boxes of blocks [x0,y0,z0,x1,y1,z1) with their
		// owner and kind (room, hall; more from extra: a pit's shaft), filed in buckets; the bounds of
		// the open space; then the check.
		finish(extra) {
			let spaces = this.spaces = [];
			for( let id in this.rooms ) {
				let r = this.rooms[id];
				for( let [x0,y0,x1,y1] of r.rects ) spaces.push( { owner: id, kind: 'room', box: [ x0, y0, r.z0*U, x1, y1, (r.z0+r.h)*U ] } );
				for( let [x0,y0,x1,y1] of r.stubRects ) spaces.push( { owner: id, kind: 'stub', box: [ x0, y0, r.z0*U, x1, y1, (r.z0+r.h)*U ] } );
			}
			for( let id in this.halls ) {
				let h = this.halls[id], path = h.path, rects = this.hallRects( h );
				path.forEach( (p,i) => {
					let lo = Math.min( p.z, i ? path[i-1].z : p.z ), hi = Math.max( p.z, i ? path[i-1].z : p.z );
					if( !p.stair ) lo = hi = p.z;
					spaces.push( { owner: id, kind: 'hall', box: [ rects[i][0], rects[i][1], lo*U, rects[i][2], rects[i][3], (hi+1)*U ], unit: i } );
				} );
			}
			for( let s of extra || [] ) spaces.push( s );	// optional: an Organizer's own (js/pit.js)
			this.buckets = new Map();
			for( let s of spaces ) {
				let b = s.box;
				for( let bx=Math.floor(b[0]/BucketSide) ; bx<=Math.floor((b[3]-1)/BucketSide) ; ++bx ) for( let by=Math.floor(b[1]/BucketSide) ; by<=Math.floor((b[4]-1)/BucketSide) ; ++by ) {
					let k = bucketKey(bx,by), list = this.buckets.get(k);
					if( list ) list.push(s); else this.buckets.set( k, [s] );
				}
			}
			let lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9];
			for( let s of spaces ) for( let a=0 ; a<3 ; ++a ) { lo[a] = Math.min( lo[a], s.box[a] ); hi[a] = Math.max( hi[a], s.box[a+3] ); }	// a pit's shaft too: its cut stays inside the grid (js/pit.js)
			this.bounds = { x0: lo[0], y0: lo[1], z0: lo[2], w: hi[0]-lo[0], d: hi[1]-lo[1], h: hi[2]-lo[2] };
			this.check();
			this.checked = { rooms: Object.keys(this.rooms).length, halls: Object.keys(this.halls).length, spaces: spaces.length };
			return this;
		}
		// A hall's units as block rectangles [x0,y0,x1,y1): its 3 by 3s, its end units on through their
		// stretch to the doorway's row, all grown by its width's more either side.
		hallRects(h) {
			let path = h.path, dirOf = (i) => {
				let p = path[i], q = path[ i ? i-1 : 1 ], C = Compass.findIndex( c => c.x*U == (i ? p.bx-q.bx : q.bx-p.bx) && c.y*U == (i ? p.by-q.by : q.by-p.by) );
				if( C < 0 ) throw new Error( 'BluDungeon.hallRects: hall '+h.id+'\'s units '+(i ? i-1 : 0)+' and '+(i ? i : 1)+' at '+q.bx+','+q.by+' and '+p.bx+','+p.by+' aren\'t side by side' );
				return C;
			};
			let into = (i,end) => {	// the way into the room at an end
				let room = this.rooms[ end ? h.to : h.from ], door = room.doors.find( d => d.hall == h.id );
				if( !door ) throw new Error( 'BluDungeon: hall '+h.id+' has no door in '+room.id );
				return (door.dir+2)%4;
			};
			let units = path.map( (p,i) => ({ cx: p.bx+1, cy: p.by+1, dir: path.length == 1 ? (into(0,false)+2)%4 : i ? dirOf(i) : dirOf(0) }) );
			let rects = unitRects( units, [0,0], (h.width-HallWidth) >> 1 );
			// The stretch, by each end's door: on from the unit to the doorway's row.
			[ [0,false], [path.length-1,true] ].forEach( ([i,end]) => {
				let r = rects[i], C = Compass[ into(i,end) ], by = h.stretch[ end ? 1 : 0 ];
				if( C.x > 0 ) r[2] += by; if( C.x < 0 ) r[0] -= by; if( C.y > 0 ) r[3] += by; if( C.y < 0 ) r[1] -= by;
			} );
			return rects;
		}
		// The first space overlapping box [x0,y0,z0,x1,y1,z1) that skip (optional) doesn't pass over, or null.
		near(box,skip) {
			for( let bx=Math.floor(box[0]/BucketSide) ; bx<=Math.floor((box[3]-1)/BucketSide) ; ++bx ) for( let by=Math.floor(box[1]/BucketSide) ; by<=Math.floor((box[4]-1)/BucketSide) ; ++by ) {
				let list = this.buckets.get( bucketKey(bx,by) );
				if( !list ) continue;
				for( let s of list ) {
					let b = s.box;
					if( b[0] < box[3] && box[0] < b[3] && b[1] < box[4] && box[1] < b[4] && b[2] < box[5] && box[2] < b[5] && !( skip && skip(s) ) ) return s;
				}
			}
			return null;
		}
		spaceAt(x,y,z) { return this.near( [ x, y, z, x+1, y+1, z+1 ] ); }
		// The grid js/dress.js's hall forms ask of hall's neighbours, on the hall's own lattice: unit x,y
		// at level z is someone's (a room's, a hall's, this hall's own included, or a shaft's) where any
		// space overlaps its 3 by 3 there.
		hallGrid(hall) {
			if( !this.halls[hall.id] ) throw new Error( 'BluDungeon.hallGrid: '+hall.id+' isn\'t one of its halls' );
			let h = this.halls[hall.id];
			return { get: (x,y,z) => this.near( [ x*U+h.ox, y*U+h.oy, z*U, x*U+h.ox+U, y*U+h.oy+U, z*U+U ] ) };
		}
		// What the interiors and the carving count on: every beat placed; no two rooms' floors within Gap
		// blocks of rock across at heights that overlap (a pit stacks its levels: js/pit.js); every hall's
		// units side by side on its lattice, in no room, within Gap of no room but its own two at its
		// heights, and through no other hall; its ends just outside a door of its rooms (the doorway's
		// row its end unit's first, through its stretch) at that door's floor, never on a stair.
		// (tools/layout.js --test breaks a layout on purpose to show this catches each.)
		check() {
			let problems = [];
			for( let beat of this.story.beats ) if( !this.rooms[beat.id] && !this.halls[beat.id] ) problems.push( beat.id+' ('+beat.kind+') has no place' );
			// Boxes [x0,y0,z0,x1,y1,z1): a room's rectangle from its floor's level up its h levels; a hall's unit at its level (both, a stair's).
			let rectBox = (r,[x0,y0,x1,y1]) => [ x0, y0, r.z0*U, x1, y1, (r.z0+r.h)*U ];
			let across = (p,q) => gapOf( [ p[0], p[1], p[3], p[4] ], [ q[0], q[1], q[3], q[4] ] );
			let zOver = (p,q) => p[2] < q[5] && q[2] < p[5];
			let ids = Object.keys( this.rooms );
			for( let i=0 ; i<ids.length ; ++i ) for( let j=i+1 ; j<ids.length ; ++j ) {
				let a = this.rooms[ids[i]], b = this.rooms[ids[j]], g = Infinity;
				for( let p of a.rects.concat(a.stubRects) ) for( let q of b.rects.concat(b.stubRects) ) { let P = rectBox(a,p), Q = rectBox(b,q); if( zOver(P,Q) ) g = Math.min( g, across(P,Q) ); }
				if( g < 0 ) problems.push( 'rooms '+ids[i]+' and '+ids[j]+' overlap' );
				else if( g < Gap ) problems.push( 'rooms '+ids[i]+' and '+ids[j]+' touch, '+g+' blocks of rock between them, not '+Gap );
			}
			let hallBoxes = {};
			for( let id in this.halls ) {
				let hall = this.halls[id], path = hall.path;
				let doorless = [ hall.from, hall.to ].filter( roomId => !this.rooms[roomId].doors.some( d => d.hall == id ) );
				for( let roomId of doorless ) problems.push( 'hall '+id+' has no door in '+roomId );
				if( doorless.length ) continue;
				let apart = path.findIndex( (p,i) => i > 0 && Math.abs( p.bx-path[i-1].bx ) + Math.abs( p.by-path[i-1].by ) != U );
				if( apart > 0 ) { problems.push( 'hall '+id+'\'s units '+(apart-1)+' and '+apart+' at '+path[apart-1].bx+','+path[apart-1].by+' and '+path[apart].bx+','+path[apart].by+' aren\'t side by side' ); continue; }
				let rects = this.hallRects( hall );
				let boxes = hallBoxes[id] = path.map( (p,i) => { let lo = p.stair ? Math.min( p.z, path[i-1].z ) : p.z, hi = p.stair ? Math.max( p.z, path[i-1].z ) : p.z; return [ rects[i][0], rects[i][1], lo*U, rects[i][2], rects[i][3], (hi+1)*U ]; } );
				path.forEach( (p,i) => {
					let u = [ p.bx, p.by, boxes[i][2], p.bx+U, p.by+U, boxes[i][5] ];
					for( let rid of ids ) {
						let room = this.rooms[rid];
						for( let rc of room.rects.concat( room.stubRects ) ) {
							let C = rectBox( room, rc ), stub = !room.rects.includes( rc );
							if( !zOver( u, C ) ) continue;
							let g = across( u, C );
							if( g < 0 ) { problems.push( 'hall '+id+' runs through room '+rid+' at unit '+i+' ('+p.bx+','+p.by+')' ); break; }
							if( stub && g < StubWall ) { problems.push( 'hall '+id+' runs beside room '+rid+'\'s stub at unit '+i+' ('+p.bx+','+p.by+'), '+g+' blocks of rock between, not '+StubWall ); break; }
							if( g < Gap && rid != hall.from && rid != hall.to ) { problems.push( 'hall '+id+' runs beside room '+rid+' at unit '+i+' ('+p.bx+','+p.by+'), '+g+' blocks of rock between, not '+Gap ); break; }
						}
					}
				} );
				if( path[0].stair || path[path.length-1].stair ) problems.push( 'hall '+id+' meets a room on a stair' );
				for( let [i,roomId,end] of [ [0,hall.from,0], [path.length-1,hall.to,1] ] ) {
					let p = path[i], room = this.rooms[roomId], door = room.doors.find( d => d.hall == id ), C = Compass[door.dir], r = hall.stretch[end];
					if( p.bx+1 != door.mx + C.x*(1+r) || p.by+1 != door.my + C.y*(1+r) || p.z != door.z ) { problems.push( 'hall '+id+'\'s end at ('+(p.bx+1)+','+(p.by+1)+', level '+p.z+') is not just outside its door into '+roomId+' at ('+door.mx+','+door.my+', level '+door.z+'), stretched '+r ); continue; }
					if( !offOwnRoom( rects[i], door.dir, room.rects ) ) problems.push( 'hall '+id+'\'s end unit runs along room '+roomId+' past its doorway, in its wall' );
					// The doorway is in the wall row just past the room's floor, facing out of it.
					if( !room.has( door.mx - C.x, door.my - C.y ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' at ('+door.mx+','+door.my+') has none of the room\'s floor inside it' );
					else if( room.has( door.mx, door.my ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' at ('+door.mx+','+door.my+') is on its floor, not in the wall past it' );
					else if( room.has( door.mx + C.x, door.my + C.y ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' faces into the room, not out of it' );
					if( door.feet != room.feet + door.height || door.z != Math.floor( door.feet/U ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' is at '+door.feet+' (level '+door.z+'), not its spot\'s height '+door.height+' over the room\'s floor '+room.feet );
				}
			}
			let hids = Object.keys( hallBoxes );
			for( let i=0 ; i<hids.length ; ++i ) for( let j=i+1 ; j<hids.length ; ++j ) {
				let cross = hallBoxes[hids[i]].some( p => hallBoxes[hids[j]].some( q => zOver(p,q) && across(p,q) < 0 ) );
				if( cross ) problems.push( 'halls '+hids[i]+' and '+hids[j]+' cross' );
			}
			if( problems.length ) throw new Error( 'BluDungeon seed '+this.story.seed+' '+this.plan_.name+' is broken:\n  '+problems.join('\n  ') );
		}

		text() {
			let b = this.bounds;
			return 'blu layout (js/bluLayout.js, real rooms): '+this.checked.rooms+' rooms and '+this.checked.halls+' halls in '+b.w+'×'+b.d+'×'+b.h+' blocks, '+this.ms+' ms\n'+this.source.text().split('\n').map( l => '  '+l ).join('\n');
		}
	}

	// An ordinary dungeon's layout (Ken, 3 Dec 2026, b29: the blu the default "now", for the game,
	// the tools and the tests alike; u2: the old grid layout, js/layout.js, deleted the same day): the
	// straight spine of real rooms (above). The game (index.html, js/areas.js), map.html and
	// tools/layout.js all lay out through this.
	let layDungeon = (story,planName) => {
		if( !LayoutPlans[planName] ) throw new Error( 'layDungeon: no plan '+planName+' in LayoutPlans (js/bluLayout.js)' );
		return new BluLayout( story.seed, planName, { rooms: 'real', story: story } ).build().asLayout();
	};

	return {
		LayoutPlans: LayoutPlans,
		layDungeon: layDungeon,
		BluLayout: BluLayout,
		BluThemes: BluThemes,
		BluDoorHigh: DoorHigh,
		BluUpTheWall: upTheWall,
		BluRoomOffer: RoomOffer,	// a real room's offer, for other Organizers' layouts (js/pit.js)
		BluDungeon: BluDungeon,		// a dungeon laid out in blocks, as the carving reads it (js/pit.js lays its own into one)
	};
});
