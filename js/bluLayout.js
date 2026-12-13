Module.add('bluLayout',function() {

	// The blu laying out a whole ordinary dungeon (design.md, Blueprint; The room ↔ layout contract).
	// Each room beat of a story (js/story.js) is planned as the game plans it (RoomOffer, its plan's
	// outline, height and door spots: js/room.js); the linear arrangement strings the main path's rooms along a straight spine, its way
	// chosen by seed, each room turned and slid across the spine so its way in faces the last room's
	// way out, and the spurs' ends off to its sides (Ken, 3 Dec 2026, b10: "straight for now"). Rooms
	// keep a wall or more of rock between them; a hall's length is drawn
	// from what its theme likes, long, short or none, a room opening straight into the next (b11).
	// Halls are routed between spots with stairs where heights differ, and each room is placed, in
	// story order, at the height its arrival needs: as far down or up as that takes, with no limit
	// (only the entry is fixed). asLayout() hands the result on as a BluDungeon, which the carving builds.
	//
	//   let bl = new BluLayout( seed, 'crypt' ).build();	// throws, naming what failed
	//   console.log( bl.text() );							// the plan from above, the measures, the feedback
	//
	// node tools/blulayout.js <seed...> [--plan cave] prints them.
	//
	// Blocks throughout (Blocks.md): footprints, halls and heights. Facings as js/room.js's
	// Compass: 0 north (+y), 1 east, 2 south, 3 west.

	let Compass = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];
	// Each ordinary dungeon's theme (js/story.js, StoryPlans, by the same names): its name, and the
	// RoomThemes (js/room.js) that plan its rooms (the carving's palettes and the hall pieces are by
	// that name too). Till u2 (3 Dec 2026) they were the old grid layout's (js/layout.js), with its
	// halls' flood controls.
	let LayoutPlans = {};
	for( let name of [ 'crypt', 'sewer', 'cistern', 'cave', 'deephall' ] ) LayoutPlans[name] = { name: name, rooms: name };
	// Placement and halls are in blocks (u3, Ken, 3 Dec 2026: "do it"; Blocks.md, H2, 5 Dec 2026): a
	// room's frame may stand at any block, and a hall is a line of blocks from one doorway to the other,
	// any length, turning at any block (js/hall.js builds it).
	// Blocks of rock between two spaces (rooms, halls): GapWant where it can be (b11: room for walls
	// and what digs into them), else GapLeast, a wall (Ken, 5 Dec 2026: "nice to have, not must have,
	// when one block will suffice"; roomy). Gap is what the searches are holding to just now.
	let GapWant = 3, GapLeast = 1;
	let Gap = GapWant;
	let StubWall = 1;		// blocks of rock at least between a room's stub and its own halls: a wall, as the room's own (js/room.js, placeStubs)
	let MaxPush = 90;		// blocks a hall may run longer than drawn so its far room clears what's placed
	// A hall's end pieces: the blocks past each doorway's row it runs straight out of its room before it
	// may turn (js/hall.js: its first and last two run straight; turned at the second, it runs along the
	// room's wall a wall's thickness off, as a hotel's corridor: Ken, 5 Dec 2026), Reach, or Reach+Porch
	// out of a notch of its room. Its own room it keeps GapLeast off, its end pieces a block of rock
	// (its wall) off but at its doorway (offOwnRoom).
	let Reach = 2, Porch = 3;
	let Stride = 3;			// blocks a step of the search for a room's way out (keepsWayOn): a hall's width
	let EscapeMost = 600;	// steps at most a room's way out is followed to the open rock (keepsWayOn)
	let FloodMost = 90;		// blocks at most of a hall that finds its way round what's placed (flood)
	let FloodTurn = 6;		// what a turn costs the flood, in blocks: straighter ways first
	let FloodFits = 4000;	// far rooms the flood tries at most before it gives up
	let SpineSlack = 3;		// blocks off the spine's line that cost a main room's placement a point (lay)
	let EntryHallFor = (k) => 12 + 6*(k-1);	// blocks between its doorways the entry's way on takes for k spurs off it (restsOf)
	let BranchFirst = 33;	// % of spurs that try branching off a hall before leaving their room's wall (spursOf)
	let BranchMost = 40;	// blocks from its room's middle a spur may branch off a hall (junctions)
	let PlanScale = 3;		// blocks a character of the text plan covers, each way (plan)
	let DistrictDraws = 30;	// a real room's districts drawn at most this often for its defining features (RoomOffer)
	// A hall's width in blocks (u3; design.md, Why sizes are fixed): 3 by default, a promise that a body
	// 2.8 across fits (Ken, 3 Dec 2026: "to someday accommodate much larger monsters, as big as 2.8x2.8").
	// A theme may ask for wider galleries now and then (BluThemes.wide: % of its worked main halls 5
	// wide); nothing is narrower than 3 but a squeeze, which says so (js/hall.js, squeezeIt).
	let HallWidth = 3;
	let DoorHigh = 3;		// blocks a doorway (a hall) is open over its feet; its lintel is the block above
	// What a theme likes of its halls (Ken, 3 Dec 2026, b11: "I like long halls", or "I like short (or
	// zero) halls"). A hall's length is the blocks it runs between its rooms' walls: 0, none, the room
	// opening straight into the next through their two walls. Each hall draws: none (zero %), long
	// (long %, from far), else short (from near). Long halls are for their content, for drama, and to
	// keep fights apart. A hall that must climb is laid long enough for its stairs, whatever it drew.
	let HallLikes = {
		long:	{ zero:  5, long: 45, near: [3,14], far: [21,44] },
		short:	{ zero: 40, long: 10, near: [3,11], far: [18,32] },
		mixed:	{ zero: 20, long: 25, near: [3,14], far: [18,38] },
	};

	// What each theme asks of the layout. halls: what it likes (HallLikes); districts: its themeChance, 0 to 1, how often its rooms get
	// districts, times the room's own chance from its floor area (districtChance, below). 0.5 is Ken's
	// default ("default themeChance is 0.5", 3 Dec 2026); every theme has it until one has a reason not to.
	// wide: % of its main halls that are galleries 5 blocks wide (u3; a first guess; only worked themes').
	let BluThemes = {
		crypt:		{ halls: 'short', districts: 0.5, wide: 15 },
		sewer:		{ halls: 'long',  districts: 0.5, wide: 0 },
		cistern:	{ halls: 'short', districts: 0.5, wide: 25 },
		cave:		{ halls: 'mixed', districts: 0.5, wide: 0 },
		deephall:	{ halls: 'long',  districts: 0.5, wide: 10 },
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
	// Quarter turns about the footprint's corner, as Piece's rotate (js/carve.js): one turn takes local
	// east to north, so a facing turns by +3 (mod 4) per turn.
	let rotate = (lx,ly,w,d,t) => t == 0 ? [lx,ly] : t == 1 ? [d-1-ly,lx] : t == 2 ? [w-1-lx,d-1-ly] : [ly,w-1-lx];
	let turnDir = (dir,t) => (dir + 3*t) % 4;
	let key = (x,y) => x+','+y;

	// A room's offer (the contract, What a room offers the layout): the room planned as the game plans
	// it (planRoom, js/room.js), its footprint its plan's outline in blocks (rects, in its frame: bw by
	// bd blocks) and its spots its plan's door spots, each at its district's floor (a raised floor's
	// spot is a district's, its height in blocks). Any spot takes any door but one onto a dais, which no
	// way in comes by; which suits each kind of door is its rating (its plan's at, view and onDais:
	// js/room.js, rateSpots; doorWorth, below). The layout places its frame in blocks (X, Y: its corner,
	// after its turns), at any block, its floor at z.
	class RoomOffer {
		// Its frame in blocks, and as turned in the world.
		get bw() { return this.outline.w; }
		get bd() { return this.outline.d; }
		get BW() { return this.turns % 2 ? this.bd : this.bw; }
		get BD() { return this.turns % 2 ? this.bw : this.bd; }
		// Its footprint as block rectangles [x0,y0,x1,y1) in its frame (its outline's: js/room.js, Outline).
		get rects() { return this.outline.rects; }
		// A local block (its frame's) in the world, its frame's corner at X,Y; any block, in or out of it.
		blockAt(lx,ly) {
			if( !Number.isInteger( this.X ) ) throw new Error( 'RoomOffer '+this.id+': not placed in blocks (X, Y), so it has no world blocks' );
			let [a,b] = rotate( lx, ly, this.bw, this.bd, this.turns );
			return [ this.X+a, this.Y+b ];
		}
		worldRects() { return this.rects.map( r => this.worldRect(r) ); }
		worldRect([x0,y0,x1,y1]) {
			let [a,b] = this.blockAt( x0, y0 ), [c,d] = this.blockAt( x1-1, y1-1 );
			return [ Math.min(a,c), Math.min(b,d), Math.max(a,c)+1, Math.max(b,d)+1 ];
		}
		// Its stubs' insides as world rectangles (its plan's stubs: js/room.js, placeStubs).
		stubRects() {
			return this.plan.stubs.map( ({ inside: [x0,y0,x1,y1] }) => this.worldRect( [ x0, y0, x1+1, y1+1 ] ) );
		}
		// All the space it takes, which nothing else may come within Gap of: its floor and its stubs.
		spaceRects() { return this.worldRects().concat( this.stubRects() ); }
		// A spot's doorway: its block in the wall row past the floor (bx, by: js/room.js, planRoom), in the
		// world, and its facing out of the room.
		doorAt(s) {
			let [x,y] = this.blockAt( s.bx, s.by );
			return { x, y, dir: turnDir( s.dir, this.turns ) };
		}
		offerText() {
			let spots = this.spots.map( s => s.id+(s.height ? '+'+s.height : '')+'/'+'NESW'[s.dir]+(s.takes=='both'?'':' '+s.takes) ).join(' ');
			return this.id.padEnd(3)+' '+this.shape.padEnd(4)+' '+String(this.bw+'×'+this.bd).padEnd(6)+' '+('high '+this.h).padEnd(9)+'lintel '+String(this.lintel).padEnd(3)+'spots '+spots;
		}
		// story: the area's (js/story.js): its builders' style (StoryPlans builders; Styles, js/purposes.js), its rooms,
		// stairs and terraces; its tables (js/tables.js), its purposes' room plans.
		constructor(beat,areaKind,seed,doors,story) {
			let builders = story.plan.builders;
			let lp = LayoutPlans[areaKind];
			if( !lp ) throw new Error( 'RoomOffer: no LayoutPlans.'+areaKind+' (js/bluLayout.js) to name its rooms\' theme' );
			if( !RoomThemes[lp.rooms] ) throw new Error( 'RoomOffer: LayoutPlans.'+areaKind+'.rooms is '+lp.rooms+', not in RoomThemes (js/room.js)' );
			let theme = Styles.roomTheme( RoomThemes[lp.rooms], builders, story.tables ), built = Styles.of( builders ).builders;
			let r = rngOf( seed, areaKind, 'bluPlan', beat.id );
			let plan = this.plan = planRoom( beat, theme, r, doors );
			this.id = beat.id;
			this.beat = beat;
			this.shape = plan.program.shape;
			this.outline = plan.outline;	// its footprint in blocks (design.md, Rooms in blocks)
			this.h = plan.high;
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
			// One with placed districts of its own (js/room.js, planRoom: its purpose's places) has no others.
			if( plan.districts ) flat = false;
			this.districtChance = flat ? Math.min( 1, BluThemes[areaKind].districts * ( built.terraces || 1 ) ) * intrinsicDistrictChance( this.area ) : 0;	// terraces: a style that says none keeps the theme's chance
			this.districted = flat && rngOf( seed, areaKind, 'bluDistricted', beat.id ).floatRange( 0, 1 ) < this.districtChance;
			// Features stand only on flat cells (Interiors.furnish), so the districts are drawn again, on
			// the next seed, until each defining feature (a tomb's dais) has its sites (districtsHold).
			if( this.districted ) {
				let dr = rngOf( seed, areaKind, 'bluDistricts', beat.id ), lacks = [];
				for( let t=0 ; t<DistrictDraws && !plan.districts ; ++t ) {
					let d = planDistricts( plan.outline, dr.intRange( 1, 1<<30 ), plan.program.wall, { sockets: plan.spots.map( s => ({ x: s.ix, y: s.iy, dir: s.dir }) ).concat( [].concat( ...plan.stubs.map( st => st.door.map( ([x,y]) => ({ x: x-Compass[st.d].x, y: y-Compass[st.d].y, dir: st.d }) ) ) ) ), dais: plan.dais, axis: plan.axis, kinds: built.stairs } );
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
				return { id: 's'+i, ix: s.ix, iy: s.iy, bx: s.bx, by: s.by, dir: s.dir, height, feet: s.feet, kind: height ? 'district' : 'floor', takes: s.notch ? 'spur' : s.onDais ? 'out' : 'both', at: s.at, view: s.view, onDais: s.onDais, stubWall: s.stubWall };
			} );
			if( !this.spots.some( s => s.takes == 'both' || s.takes == 'in' ) && beat.role != 'entry' ) throw new Error( 'RoomOffer '+this.id+': no spot can take its way in ('+plan.text+')' );
			this.lintel = Math.max( ...this.spots.map( s => s.height ) ) + DoorHigh;
			this.likesPreview = rngOf( seed, areaKind, 'bluPreview', beat.id ).chance100(60);
			this.turns = 0;
			this.z = 0;	// its floor, in blocks; placed at X, Y by the layout (the blu's, or js/pit.js's)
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

	// ---- A hall's route in blocks (u3; Blocks.md, H2) ----
	// Its line from doorway A (A.x, A.y: the doorway's block, in its room's wall row; A.dir its room's
	// facing out) by legs [ [dir, k] ], k blocks each way, the first leg's way A.dir: each block
	// { x, y, dir }, dir the way the line runs into it (the first's, out of its room). It turns at a
	// block whose next runs another way.
	let lineFrom = (A,legs) => {
		let x = A.x, y = A.y, line = [ { x, y, dir: A.dir } ];
		for( let [dir,k] of legs ) {
			let C = Compass[dir];
			for( let i=0 ; i<k ; ++i ) { x += C.x; y += C.y; line.push( { x, y, dir } ); }
		}
		return line;
	};
	let turnAt = (line,i) => i > 0 && i < line.length-1 && line[i+1].dir != line[i].dir;
	let turnsOf = (line) => line.map( (p,i) => turnAt( line, i ) );
	// Its legs, from a line: [ [dir, k] ].
	let legsOf = (line) => {
		let legs = [];
		for( let i=1 ; i<line.length ; ++i ) {
			if( legs.length && legs[legs.length-1][0] == line[i].dir ) legs[legs.length-1][1]++;
			else legs.push( [ line[i].dir, 1 ] );
		}
		return legs;
	};
	// The rectangles a hall's air takes, [x0,y0,x1,y1) in blocks, each { r, i, j, a, b }: its blocks i..j
	// grown 1 (and wl, a gallery's more) either side across its way, and on along it at a turn (the turn's
	// 3 by 3). Its end pieces (ends: the blocks of each past its doorway's row, Reach or more) are their
	// own: a, the first's (it meets the first room); b, the last's. A hall too short for both is one, both.
	let lineRects = (line,ends,wl) => {
		let last = line.length-1, w = 1+wl, cuts = new Set( [ 0, last ] );
		if( ends[0] < last - ends[1] ) { cuts.add( ends[0] ); cuts.add( last - ends[1] ); }
		for( let i=1 ; i<last ; ++i ) if( turnAt( line, i ) ) cuts.add( i );
		let cs = [...cuts].sort( (p,q) => p-q ), out = [];
		for( let k=0 ; k+1<cs.length ; ++k ) {
			let i = cs[k], j = cs[k+1], C = Compass[ line[i+1].dir ];
			let r = [ Math.min( line[i].x, line[j].x ), Math.min( line[i].y, line[j].y ), Math.max( line[i].x, line[j].x )+1, Math.max( line[i].y, line[j].y )+1 ];
			if( C.x ) { r[1] -= w; r[3] += w; } else { r[0] -= w; r[2] += w; }
			let on = (by,sign) => { if( C.x*sign > 0 ) r[2] += by; if( C.x*sign < 0 ) r[0] -= by; if( C.y*sign > 0 ) r[3] += by; if( C.y*sign < 0 ) r[1] -= by; };
			if( turnAt( line, j ) ) on( w, 1 );
			if( turnAt( line, i ) ) on( w, -1 );
			out.push( { r, i, j, a: i == 0, b: j == last } );
		}
		return out;
	};
	// Whether a line keeps clear of itself: blocks k apart along it at least min(6, k/2) apart (Chebyshev),
	// so its air keeps Gap of rock from its own but where it runs on or turns (a U-turn's two legs 6 apart).
	let selfClear = (line,gap = Gap) => {	// gap optional: what the searches hold to just now
		let Gap = gap, n = line.length, far = 2*(Gap+3);
		for( let i=0 ; i<n ; ++i ) for( let j=i+4 ; j<n ; ++j ) {
			let d = Math.max( Math.abs( line[i].x-line[j].x ), Math.abs( line[i].y-line[j].y ) );
			if( d < Math.min( Gap+3, Math.ceil( (j-i)/2 ) ) ) return false;
			if( j-i > far && d > Gap+3 ) j += d - (Gap+3) - 1;	// nothing nearer for a while: a block on brings it a block nearer at most
		}
		return true;
	};
	// A block's 3 by 3 (grown wl, a gallery's more, both ways): what the searches check a block by.
	let squareAt = (cx,cy,wl) => [ cx-1-wl, cy-1-wl, cx+2+wl, cy+2+wl ];
	// Whether a hall's rectangle r is excused from Gap to a placed rectangle e of room o, a: the room it
	// leaves. Its first end piece (first) from a's floor (offOwnRoom then keeps it off a's wall); any
	// from a's stubs, kept StubWall off them.
	let ownExcuse = (a,first,r) => (o,e) => o == a && ( e.stub ? gapOf( e.r, r ) >= StubWall : first || gapOf( e.r, r ) >= GapLeast );
	// A hall's rectangle r too near its own room b's space (its floor's rects, GapLeast; its stubs', StubWall).
	let nearOwn = (b,r) => b.worldRects().some( m => gapOf( m, r ) < GapLeast ) || b.stubRects().some( m => gapOf( m, r ) < StubWall );
	// Whether an end piece's rectangle r, its doorway's row (on the side of its room, the way out) taken
	// off, keeps a block of rock (its room's wall) from every one of its own room's rects. Only its doorway
	// may open the room: a door in a notch of an L, its hall running on along the arm, would put the hall's
	// air in the arm's wall (crypt 4, SH0 by S0).
	let offOwnRoom = (r,out,rects) => {
		let t = r.slice(), C = Compass[out];
		if( C.x > 0 ) t[0] += 1; if( C.x < 0 ) t[2] -= 1; if( C.y > 0 ) t[1] += 1; if( C.y < 0 ) t[3] -= 1;
		return rects.every( q => gapOf( t, q ) >= 1 );
	};
	// What kind of halls a theme's are, for their climb (js/hall.js: a worked hall's flights have more
	// level between them): DressThemes' (js/dress.js), as the dressing reads it (Dressing.hallWorked).
	let hallKindOf = (planName) => {
		if( typeof DressThemes === 'undefined' ) throw new Error( 'BluLayout: needs js/dress.js loaded (DressThemes: whether a theme\'s halls are worked, for their climb)' );
		if( typeof Hall === 'undefined' ) throw new Error( 'BluLayout: needs js/hall.js loaded (Hall.climbOf: a hall\'s climb)' );
		let t = DressThemes[ LayoutPlans[planName].rooms ];
		if( !t || typeof t.halls.worked != 'boolean' ) throw new Error( 'BluLayout: DressThemes.'+LayoutPlans[planName].rooms+'.halls.worked is not true or false (js/dress.js)' );
		return t.halls.worked ? 'worked' : 'natural';
	};

	class BluLayout {
		// options (optional): story, a built Story to lay out, in place of one made from
		// StoryPlans[areaKind] (the game's, dilapidated or with its traps' level).
		constructor(seed,areaKind,options) {
			if( !Number.isInteger(seed) ) throw new Error( 'BluLayout: the seed must be a whole number, not '+seed );
			if( !BluThemes[areaKind] ) throw new Error( 'BluLayout: no area kind "'+areaKind+'" in BluThemes (js/bluLayout.js); there are: '+Object.keys(BluThemes).join(', ') );
			if( !StoryPlans[areaKind] ) throw new Error( 'BluLayout: no story plan "'+areaKind+'" in StoryPlans (js/story.js)' );
			this.seed = seed;
			this.areaKind = areaKind;
			this.theme = BluThemes[areaKind];
			this.feedback = [];		// every answer and adjustment, in order (the contract, Feedback)
			this.measures = {};
			let o = options || {};
			for( let k in o ) if( k != 'story' ) throw new Error( 'BluLayout: unknown option '+k+' (story)' );
			// Its story, built (js/story.js), with the area's tables (js/tables.js) its rooms are planned by.
			if( !o.story || !o.story.tables ) throw new Error( 'BluLayout: no story given, with its area\'s tables (new Story( seed, plan, Tables.forArea( spec ) ).build())' );
			this.givenStory = o.story;
		}

		build() {
			let t0 = Date.now();
			let story = this.story = this.givenStory;
			// The doors a room grows to have room for: all of them (a spur's door out is desirable, though
			// it may branch off a hall instead; Ken, 5 Dec 2026), but the entry's spurs' (they branch off its
			// way on: restsOf), and the entry's blue teleporter to town as one more (js/carve.js, cutTownDoor).
			let mainHall = (id) => story.beats.find( q => q.id == id ).role == 'main';
			let doorsOf = (b) => b == story.entry ? story.doors.filter( d => d.a == b.id && mainHall( d.b ) ).length + 1 : story.doors.filter( d => d.a == b.id || d.b == b.id ).length;
			this.rooms = story.beats.filter( b => b.kind == 'room' ).map( b => new RoomOffer( b, this.areaKind, this.seed, doorsOf(b), story ) );
			this.byId = {};
			for( let room of this.rooms ) this.byId[room.id] = room;
			// Halls: each story hall between the rooms its doors join, its length drawn as its theme likes,
			// in blocks, and its width.
			this.hallKind = hallKindOf( this.areaKind );
			let likes = HallLikes[this.theme.halls];
			this.halls = story.beats.filter( b => b.kind == 'hall' ).map( beat => {
				let from = story.doors.find( d => d.b == beat.id ).a, to = story.doors.find( d => d.a == beat.id ).b;
				let r = rngOf( this.seed, this.areaKind, 'bluHall', beat.id );
				let roll = r.floatRange( 0, 100 );
				let len = roll < likes.zero ? 0 : roll < likes.zero + likes.long ? between( r, likes.far ) : between( r, likes.near );
				let width = beat.role == 'main' && rngOf( this.seed, this.areaKind, 'bluWide', beat.id ).chance100( this.theme.wide ) ? 5 : HallWidth;
				// D: the blocks from one doorway's row to the other's (a hall of none: 2, wall, a block, wall).
				return { id: beat.id, beat, role: beat.role, a: this.byId[from], b: this.byId[to], len, drawn: len, D: len + 2, width };
			} );
			for( let hall of this.halls ) if( !hall.a || !hall.b ) throw new Error( 'BluLayout: hall '+hall.id+' does not join two rooms' );
			// The entry's way on, long enough for its spurs to branch off it (restsOf).
			this.entry = this.byId[ story.entry.id ];
			this.entrySpurs = this.halls.filter( h => h.a == this.entry && h.role != 'main' ).length;
			let onward = this.halls.find( h => h.a == this.entry && h.role == 'main' );
			if( this.entrySpurs && !onward ) throw new Error( 'BluLayout: the entry '+this.entry.id+' has spurs and no way on for them to branch off' );
			if( this.entrySpurs && onward.D < EntryHallFor( this.entrySpurs ) ) {
				this.feedback.push( onward.id+' is drawn '+EntryHallFor( this.entrySpurs )+' blocks between its doorways, not '+onward.D+': the entry\'s '+this.entrySpurs+' spur'+( this.entrySpurs == 1 ? '' : 's' )+' branch off it' );
				onward.D = EntryHallFor( this.entrySpurs );
			}
			for( let room of this.rooms ) room.inHall = this.halls.find( h => h.b == room );
			// One layout, no rerun (Ken, 3 Dec 2026, b14: the whole-layout rerun "seems wasteful"): the
			// placement lays each hall's route, long enough for its climb, from the start, so a hall
			// still too short for its climb is a bug in the placement, and a loud error.
			this.place();
			let short = this.negotiate();
			if( short.length ) throw new Error( 'BluLayout seed '+this.seed+' '+this.areaKind+': the placement left '+short.join('; ')+' (place() and lay() in js/bluLayout.js should have laid it long enough and clear)' );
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
			let r = rngOf( this.seed, this.areaKind, 'bluSpine' );
			let dir = this.spine = r.intRange( 0, 4 );
			this.roomRects = new Rects();	// each placed room's footprint, by its room
			this.hallRects = new Rects();	// each laid hall's units, by its hall
			this.extent = null;				// all of them, [x0,y0,x1,y1) (grow)
			for( let room of this.rooms ) { room.used = new Set(); room.laid = false; }
			for( let hall of this.halls ) { hall.line = null; hall.via = null; hall.branchAt = []; }
			this.measures.pushed = 0; this.measures.climbLonger = 0; this.measures.offSpine = 0; this.measures.turned = 0; this.measures.branched = 0; this.measures.tight = 0;
			// The entry: at the origin, turned to serve its way on and its spurs.
			let entry = this.byId[ this.story.main[0].id ];
			let bestT = 0, best = -1e9;
			for( let t=0 ; t<4 ; ++t ) { let s = this.serves( entry, t, null, dir ) + r.floatRange(0,1); if( s > best ) { best = s; bestT = t; } }
			entry.turns = bestT;
			entry.X = -Math.floor( entry.BW/2 ); entry.Y = -Math.floor( entry.BD/2 );
			entry.z = entry.beat.feet;
			this.spineAt = { x: entry.X + entry.BW/2, y: entry.Y + entry.BD/2 };
			this.claim( entry );
			this.side = r.chance100(50) ? 1 : 3;
			// Each room's spurs as soon as its way on is laid (the climax's, last): the main path is never
			// boxed in by them, and they may leave by its walls or branch off either of its halls.
			let last = entry;
			for( let beat of this.story.main ) {
				if( beat.kind != 'hall' ) continue;
				let hall = this.halls.find( h => h.id == beat.id );
				if( !this.roomy( () => this.layOn( hall, dir, r ) ) ) throw new Error( 'BluLayout seed '+this.seed+' '+this.areaKind+': '+hall.b.id+' found no place off '+hall.a.id+' along the spine, to its sides or back, nor by any way round within '+FloodMost+' blocks' );
				this.spursOf( hall.a, r );
				last = hall.b;
			}
			this.spursOf( last, r );
			for( let hall of this.halls ) if( !hall.line ) throw new Error( 'BluLayout seed '+this.seed+': '+hall.id+' was never laid (place)' );
		}

		// Whatever lay does (laying a hall and its far room), with GapWant of rock round them where it can,
		// else GapLeast (a wall; Gap); true if it laid them.
		roomy(lay) {
			if( lay() ) return true;
			Gap = GapLeast;
			try {
				if( !lay() ) return false;
				++this.measures.tight;
				return true;
			}
			finally { Gap = GapWant; }
		}

		// Lays a main hall: along the spine (dir), else to a side, else back, else round what's placed.
		layOn(hall,dir,r) {
			if( this.lay( hall, [dir], r ) ) return true;
			// No way out of its room faces along the spine: it leaves to a side, and the spine jogs.
			if( this.lay( hall, [(dir+1)%4,(dir+3)%4], r ) ) {
				++this.measures.offSpine;
				this.feedback.push( hall.id+' leaves '+hall.a.id+' to a side: no free way out of it faces along the spine' );
				return true;
			}
			// Nor to a side: it leaves back along the spine. A real room's way on is where its plan puts
			// it (a T's turns off its stem, js/room.js), so a room entered from a side may face its way
			// on back; the hall then runs back beside what's placed, clear of it (fits).
			if( this.lay( hall, [(dir+2)%4], r ) ) {
				++this.measures.offSpine;
				this.feedback.push( hall.id+' leaves '+hall.a.id+' back along the spine: its only free way out faces back' );
				return true;
			}
			// Nor straight back, past everything placed: it finds its way round what's placed (flood).
			if( !this.flood( hall, r ) ) return false;
			++this.measures.offSpine;
			return true;
		}

		// A room's spurs, once its way on is laid (place), and each spur's own: off a side of the spine,
		// alternating sides (this.side), else back or ahead.
		spursOf(room,r) {
			let dir = this.spine;
			for( let hall of this.halls ) {
				if( hall.role == 'main' || hall.a != room ) continue;
				let way = (dir+this.side)%4;
				this.side = 4-this.side;
				let dirs = [ way, (way+2)%4, dir, (dir+2)%4 ];
				// Off its room's wall, or branching off a hall near it (Ken, 5 Dec 2026: "why not branch a spur
				// off a hall?"; BranchFirst% of spurs try that first), else round what's placed from either.
				// The entry's only branch (restsOf): none leaves its walls.
				let first = r.chance100( BranchFirst );
				let laid = this.roomy( () => {
					if( room == this.entry ) return this.branch( hall, r ) || this.flood( hall, r, this.junctions( hall, r ) );
					let ok = first ? this.branch( hall, r ) || this.lay( hall, dirs, r ) : this.lay( hall, dirs, r ) || this.branch( hall, r );
					return ok || this.flood( hall, r ) || this.flood( hall, r, this.junctions( hall, r ) );
				} );
				if( !laid ) {
					throw new Error( 'BluLayout seed '+this.seed+' '+this.areaKind+': spur end '+hall.b.id+' found no place off '+hall.a.id+' or its halls on any side, nor by any way round within '+FloodMost+' blocks' );
				}
				this.spursOf( hall.b, r );	// a spur's own spurs
			}
		}

		// Where a spur may branch off a laid hall, best first: a block of one with straight line 2 either
		// side (its floor may step there: the branch is a connection, no door; Ken, 5 Dec 2026), 3 or more from its ends, Gap and a hall's
		// width from its other branches, on either side, within BranchMost of its room; the nearer its
		// room, and on the side the spurs are going (this.side), the better. Every hall laid is before the
		// spur's room's way on, so before any lock past it (a key's spur stays on the near side of its lock).
		// Each { hall, i, side, A: the branch's first block, in the hall's wall row (2 from its middle: a
		// gallery is 3 wide there), feet, score }.
		junctions(spur,r) {
			let a = spur.a, out = [], ax = a.X + a.BW/2, ay = a.Y + a.BD/2;
			for( let H of this.halls ) {
				if( !H.line || H == spur ) continue;
				let line = H.line, last = line.length-1;
				for( let i=3 ; i<=last-3 ; ++i ) {
					let near = Math.max( Math.abs( line[i].x-ax ), Math.abs( line[i].y-ay ) );
					if( near > BranchMost ) continue;
					let ok = true;
					for( let j=i-2 ; j<=i+2 && ok ; ++j ) ok = !turnAt( line, j );
					if( !ok || H.branchAt.some( q => Math.abs( q.i-i ) < HallWidth + Gap ) ) continue;
					for( let side of [ (line[i].dir+1)%4, (line[i].dir+3)%4 ] ) {
						let C = Compass[side], A = { x: line[i].x + C.x*2, y: line[i].y + C.y*2, dir: side };	// a gallery is 3 wide by a junction (js/hall.js keeps its rows plain)
						out.push( { hall: H, i, side, A, feet: line[i].feet, score: -near/3 + ( side == (this.spine+this.side)%4 ? 2 : 0 ) + r.floatRange(0,1) } );
					}
				}
			}
			return out.sort( (p,q) => q.score - p.score );
		}
		// Whether a branch's first end piece (e0 blocks out of its hall's wall row) clears what's placed,
		// its own hall excused.
		branchLeaves(via,e0) {
			let sr = lineRects( lineFrom( via.A, [ [ via.A.dir, e0 ] ] ), [ e0, 0 ], 0 )[0].r;
			return !this.hallRects.clash( sr, Gap, (o) => o == via.hall ) && !this.roomRects.clash( sr, Gap );
		}
		// Lays a spur straight off the side of one of its room's halls (junctions), b at its end facing
		// back, run on a block at a time till it and b clear what's placed.
		branch(hall,r) {
			let b = hall.b, { bOk } = this.oks( hall );
			for( let via of this.junctions( hall, r ) ) {
				if( !this.branchLeaves( via, Reach ) && !this.branchLeaves( via, Reach+Porch ) ) continue;
				let tries = [];
				for( let t=0 ; t<4 ; ++t ) for( let sb of b.spots ) {
					if( !bOk(sb) || turnDir(sb.dir,t) != (via.side+2)%4 ) continue;
					tries.push( { sb, t, score: this.doorWorth( b, sb, 'spurIn' ) + r.floatRange(0,1) } );
				}
				tries.sort( (p,q) => q.score - p.score );
				for( let { sb, t } of tries ) {
					let c = { dir: via.side, via, sb, t }, rise = this.riseFor( hall, c ), D0 = hall.D;
					while( !this.climbs( lineFrom( { x: 0, y: 0, dir: c.dir }, [ [ c.dir, D0 ] ] ), rise, hall ) ) ++D0;
					for( let extra=0 ; extra<=MaxPush ; ++extra ) {
						if( !this.fitsStraight( hall, c, D0+extra ) ) continue;
						this.take( hall, c, hall.try );
						++this.measures.branched;
						this.feedback.push( hall.id+' branches off '+via.hall.id+' at its block '+via.i+', '+(D0+extra)+' blocks: no way off '+hall.a.id+'\'s own walls had room for '+b.id );
						return true;
					}
				}
			}
			return false;
		}

		// How well a room, turned t, with its way in at spot inS, serves the halls that leave it: a way
		// on along the spine (dir), and a spur-capable spot facing a side for each spur.
		serves(room,t,inS,dir) {
			let spare = room.spots.filter( s => s != inS );
			let onward = this.halls.find( h => h.a == room && h.role == 'main' );
			let out = onward ? spare.find( s => (s.takes == 'out' || s.takes == 'both') && turnDir(s.dir,t) == dir ) : null;
			let spurs = room == this.entry ? 0 : this.halls.filter( h => h.a == room && h.role != 'main' ).length;	// the entry's branch off its way on
			let sides = spare.filter( s => s != out && s.takes != 'in' && turnDir(s.dir,t) % 2 != dir % 2 ).length;
			return ( out ? 20 : 0 ) + 4*Math.min( spurs, sides );
		}

		// The blocks a hall climbs (or falls, less than 0) to b's story level from where c starts it: a's
		// spot c.sa, or the floor of the hall it branches off (c.via.feet).
		riseFor(hall,c) { return hall.b.beat.feet - ( c.via ? c.via.feet : hall.a.z + c.sa.height ); }
		// Whether hall's line holds that climb on its straight blocks (js/hall.js, Hall.capacityOf), its
		// rests kept level (climbMask).
		climbs(line,rise,hall) { return !rise || Hall.capacityOf( this.climbMask( hall, line ), this.hallKind, Math.sign(rise) ) >= Math.abs(rise); }
		// The blocks of hall's line no step may be on or just past, for its climb: its turns, and its rests
		// (restsOf), each level with the blocks either side, where a spur will branch off (junctions).
		climbMask(hall,line) {
			let mask = turnsOf( line );
			for( let i of this.restsOf( hall, line.length-1 ) ) mask[i] = true;	// no step at i or i+1 (Hall.stepOk): i-1..i+1 level
			return mask;
		}
		// The entry's spurs branch off its way on (Ken, 5 Dec 2026: "can the entry area forbid spurs? if
		// the following room needs a key, just make a long enough hallway to fit the spur's hallway"):
		// that hall, D blocks between its doorways, rests level at a block for each, 6 apart about its
		// middle, each 6 or more from its ends (build lays it long enough: EntryHallFor), so each has a
		// flat place to branch from (a door could stand there). None for any other.
		restsOf(hall,D) {
			let k = hall.role == 'main' && hall.a == this.entry ? this.entrySpurs : 0, out = [];
			for( let j=0 ; j<k ; ++j ) out.push( Math.round( D/2 + 6*j - 3*(k-1) ) );
			return out;
		}

		// Puts b (turned c.t) at the end of a hall laid from a's spot c.sa by c.legs (its end pieces c.ends),
		// so its spot c.sb is the line's last block; and says whether it and the hall clear everything
		// placed, the line keeps clear of itself and holds its climb. Sets hall.try: its line and rectangles.
		// A branch (c.via: off a laid hall's side, branch) starts in that hall's wall row: its first end
		// piece opens into it, and keeps off a's walls as any hall does.
		fits(hall,c) {
			let a = hall.a, b = hall.b, A = c.via ? c.via.A : a.doorAt(c.sa);
			let line = lineFrom( A, c.legs ), last = line[line.length-1];
			b.turns = c.t; b.X = 0; b.Y = 0;
			let B0 = b.doorAt(c.sb);
			if( B0.dir != (last.dir+2)%4 ) throw new Error( 'BluLayout: '+b.id+'\'s spot '+c.sb.id+' faces '+B0.dir+', not back along '+hall.id+' ('+last.dir+')' );
			b.X = last.x - B0.x; b.Y = last.y - B0.y;
			let mine = b.spaceRects();
			for( let r of mine ) if( this.roomRects.clash( r, Gap ) || this.hallRects.clash( r, Gap ) ) return false;
			let rects = lineRects( line, c.ends, (hall.width-HallWidth) >> 1 );
			for( let q of rects ) {
				let r = q.r;
				// Its first end piece opens into a, its last into b; nothing else comes within Gap of a room.
				if( this.roomRects.clash( r, Gap, ownExcuse( a, q.a && !c.via, r ) ) ) return false;
				if( !q.b && nearOwn( b, r ) ) return false;
				if( q.a && !c.via && !offOwnRoom( r, A.dir, a.spaceRects() ) ) return false;
				if( q.b && !offOwnRoom( r, B0.dir, mine ) ) return false;
				if( this.hallRects.clash( r, Gap, q.a && c.via ? (o) => o == c.via.hall : undefined ) ) return false;
			}
			if( !selfClear( line ) || !this.climbs( line, this.riseFor( hall, c ), hall ) ) return false;
			hall.try = { line, rects: rects.map( q => q.r ) };
			return this.keepsWayOn( hall.b, c.sb, mine, hall.try.rects );
		}
		// Whether room (placed, or about to be: its space mine) keeps a way out for the main hall still to
		// leave it, with rects (a hall's, a room's) placed besides: a free spot, but skip, that may take
		// its way on, with a way, Stride blocks a step, clear of everything to the open rock past all
		// that's placed, so the spine never closes itself into a pocket (deep 6: a room whose one way on
		// faced a room 7 blocks off; deep 11: a spine that turned round on itself, its rooms each turning
		// its hall a quarter). A room already placed is in roomRects: its own space is excused as a hall
		// leaving it would be (ownExcuse). Its spurs are laid after its way on (place).
		keepsWayOn(room,skip,mine,rects) {
			let onward = this.halls.find( h => h.a == room && !h.line && h.role == 'main' );
			if( !onward ) return true;
			let mainOk = this.oks( onward ).aOk, wl = (onward.width-HallWidth) >> 1;
			let box = this.extent.slice();
			for( let q of mine.concat(rects) ) box = [ Math.min(box[0],q[0]), Math.min(box[1],q[1]), Math.max(box[2],q[2]), Math.max(box[3],q[3]) ];
			let clear = (cx,cy) => {
				let pr = squareAt( cx, cy, wl );
				if( this.roomRects.clash( pr, Gap, ownExcuse( room, false, pr ) ) || this.hallRects.clash( pr, Gap ) || rects.some( q => gapOf( pr, q ) < Gap ) ) return false;
				return !nearOwn( room, pr );
			};
			let free = (s) => {
				let D = room.doorAt(s), f = Compass[D.dir];
				for( let e0 of [ Reach, Reach+Porch ] ) {
					if( !this.leaves( room, D, e0, wl, mine, rects ) ) continue;
					let cx = D.x + f.x*(e0+2), cy = D.y + f.y*(e0+2);	// past its end piece, Gap from the room
					if( !clear( cx, cy ) ) continue;
					let seen = new Set( [ '0,0' ] ), todo = [ [0,0] ];
					while( todo.length && seen.size < EscapeMost ) {
						let [i,j] = todo.shift(), x = cx + Stride*i, y = cy + Stride*j;
						if( x+2 < box[0]-Gap || x-1 > box[2]+Gap || y+2 < box[1]-Gap || y-1 > box[3]+Gap ) return true;
						for( let d=0 ; d<4 ; ++d ) {
							let ni = i + Compass[d].x, nj = j + Compass[d].y, k = ni+','+nj;
							if( seen.has(k) ) continue;
							seen.add(k);
							if( clear( cx + Stride*ni, cy + Stride*nj ) ) todo.push( [ni,nj] );
						}
					}
				}
				return false;
			};
			// Spots side by side share their way out: one tried of each run of them on a wall.
			let tried = [];
			for( let s of room.spots ) {
				if( room.used.has(s) || s == skip || !mainOk(s) ) continue;
				if( tried.some( q => q.dir == s.dir && Math.abs( q.ix-s.ix ) + Math.abs( q.iy-s.iy ) < HallWidth + Gap ) ) continue;
				tried.push( s );
				if( free(s) ) return true;
			}
			return false;
		}

		// Whether a hall's first end piece (e0 blocks past doorway D's row) leaving room clears what's
		// placed (and rects), and keeps off its own room's space but its doorway (offOwnRoom; mine, room's
		// space if not placed yet).
		leaves(room,D,e0,wl,mine,rects) {
			let line = lineFrom( D, [ [ D.dir, e0 ] ] ), sr = lineRects( line, [ e0, 0 ], wl )[0].r;
			if( this.hallRects.clash( sr, Gap ) || this.roomRects.clash( sr, Gap, ownExcuse( room, true, sr ) ) ) return false;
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
							Object.assign( c, { legs: [ [ dir, hall.D ] ], ends: [ Reach, Reach ] } );
							this.fits( hall, c );
							let P = Compass[(dir+1)%4];
							c.score -= Math.abs( (b.X + b.BW/2 - this.spineAt.x)*P.x + (b.Y + b.BD/2 - this.spineAt.y)*P.y ) / SpineSlack;
						}
						cands.push( c );
					}
				}
			} );
			cands.sort( (p,q) => q.score - p.score );
			let best = null;
			for( let c of cands ) {
				// D blocks between the doorways' rows, long enough for its climb.
				let rise = this.riseFor( hall, c ), D0 = hall.D;
				while( !this.climbs( lineFrom( { x: 0, y: 0, dir: c.dir }, [ [ c.dir, D0 ] ] ), rise, hall ) ) ++D0;
				for( let extra=0 ; extra<=MaxPush && !( best && extra >= best.extra ) ; ++extra ) {
					if( this.fitsStraight( hall, c, D0+extra ) ) { best = { c: Object.assign( {}, c ), extra, D: D0+extra, try: hall.try }; break; }
				}
				if( best && best.extra == 0 ) break;
			}
			if( !best ) return false;
			let { c } = best;
			this.take( hall, c, best.try );
			if( best.D - best.extra > hall.D ) {
				++this.measures.climbLonger;
				this.feedback.push( hall.id+' is laid '+best.D+' blocks between its doorways, not '+hall.D+': its '+Math.abs( this.riseFor( hall, c ) )+'-block climb needs it' );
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
		// either side were left with no way out), in a hall's widths.
		crowds(a,sa) {
			let A = a.doorAt(sa);
			return a.spots.filter( s => {
				if( s == sa || a.used.has(s) ) return false;
				let B = a.doorAt(s);
				return B.dir == A.dir && Math.abs( B.x-A.x ) + Math.abs( B.y-A.y ) < HallWidth + Gap;
			} ).length / HallWidth;	// a real room's spots stand every block (js/room.js, doorSpots)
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
				if( kind == 'out' ) purpose = s.onDais ? 0.25 : !i ? 0 : Math.max( -1, Math.min( 1, 2*Math.hypot( s.ix-i.ix, s.iy-i.iy ) / Math.hypot( room.bw, room.bd ) - 1 ) );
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
			b.z = b.beat.feet - c.sb.height;
			if( c.via ) { hall.via = { hall: c.via.hall, i: c.via.i, side: c.via.side }; c.via.hall.branchAt.push( hall.via ); }
			else a.used.add( c.sa );
			b.used.add( c.sb );
			b.inSpot = c.sb;	// its way in, which its other doors are rated from (doorWorth)
			hall.sa = c.via ? null : c.sa; hall.sb = c.sb;
			hall.line = tried.line;
			hall.ends = c.ends.slice();
			tried.rects.forEach( rc => { this.hallRects.add( rc, hall ); this.grow( rc ); } );
			// Its floor, block by block, now: a spur may branch off it (branch) at a level stretch.
			if( !this.settle( hall ) ) throw new Error( 'BluLayout: hall '+hall.id+' was taken too short for its climb (fits checks it)' );
		}

		// Where no straight hall finds room (a room whose only way on faces into what's placed, deep 6; a
		// spur off a crowded room, long 3), the hall finds its way round (Ken, 30 Nov 2026, of the old
		// layout: "why won't a flood fill figure it out?"): from the end piece of each free spot of a it may
		// leave by, a search over blocks (a step on a block; a turn FloodTurn more, three blocks on at once,
		// so legs run 3 or more), every block's 3 by 3 clear of what's placed, up to FloodMost blocks; at
		// each block reached, cheapest first, b fitted with a spot facing back. Its route must keep clear
		// of itself and hold its climb (fits).
		// From junctions (optional: none, from a's spots) it branches off a hall's side instead.
		flood(hall,r,junctions) {
			let a = hall.a, b = hall.b, main = hall.role == 'main', wl = (hall.width-HallWidth) >> 1;
			let { aOk, bOk } = this.oks( hall );
			let O = 4096, W = 8192, sk = (x,y,d) => ( (x+O)*W + (y+O) )*4 + d;
			let cost = new Map(), from = new Map(), len = new Map(), run = new Map(), root = new Map(), buckets = [];
			let push = (st,k) => ( buckets[k] = buckets[k] || [] ).push( st );
			let clear = (x,y) => {
				let sq = squareAt( x, y, wl );
				return !this.roomRects.clash( sq, Gap, ownExcuse( a, false, sq ) ) && !this.hallRects.clash( sq, Gap );
			};
			let roots = [];
			for( let via of junctions || [] ) for( let e0 of [ Reach, Reach+Porch ] ) {
				if( !this.branchLeaves( via, e0 ) ) continue;
				let f = Compass[via.side], x = via.A.x + f.x*e0, y = via.A.y + f.y*e0, st = sk( x, y, via.side );
				if( cost.has(st) ) continue;
				roots.push( { sa: null, via, A: via.A, e0 } );
				cost.set( st, e0 ); len.set( st, e0 ); run.set( st, e0 ); root.set( st, roots.length-1 ); push( st, e0 );
			}
			if( !junctions ) for( let sa of a.spots ) {
				if( !aOk(sa) || a.used.has(sa) ) continue;
				let A = a.doorAt(sa), f = Compass[A.dir];
				for( let e0 of [ Reach, Reach+Porch ] ) {
					if( !this.leaves( a, A, e0, wl ) ) continue;
					let x = A.x + f.x*e0, y = A.y + f.y*e0, st = sk( x, y, A.dir );
					if( cost.has(st) ) continue;
					let k = e0 + ( sa.height ? 3 : 0 ) - Math.round( this.doorWorth( a, sa, main ? 'out' : 'spurOut' ) );
					k = Math.max( 0, k );
					roots.push( { sa, A, e0 } );
					cost.set( st, k ); len.set( st, e0 ); run.set( st, e0 ); root.set( st, roots.length-1 ); push( st, k );
				}
			}
			let fitsTried = 0;
			for( let k=0 ; k<buckets.length ; ++k ) for( let st of buckets[k] || [] ) {
				if( cost.get(st) < k ) continue;
				let d = st & 3, xy = st >> 2, x = Math.floor( xy/W ) - O, y = xy % W - O;
				// An end here: the line back to its root, and b on it.
				if( run.get(st) >= Reach && len.get(st) >= 2*Reach ) {
					let line = [], q = st;
					while( q !== undefined ) { line.push( q ); q = from.get(q); }
					line.reverse();
					let ro = roots[ root.get(st) ], legs = [ [ ro.A.dir, ro.e0 ] ];
					for( let m=1 ; m<line.length ; ++m ) {
						let p0 = line[m-1] >> 2, p1 = line[m] >> 2, d1 = line[m] & 3;
						let n = Math.abs( Math.floor(p1/W) - Math.floor(p0/W) ) + Math.abs( p1%W - p0%W );
						if( legs[legs.length-1][0] == d1 ) legs[legs.length-1][1] += n; else legs.push( [ d1, n ] );
					}
					let ln = lineFrom( ro.A, legs );
					if( legs.length > 1 && selfClear( ln ) && this.climbs( ln, this.riseFor( hall, ro ), hall ) ) {
						let tries = [];
						for( let t=0 ; t<4 ; ++t ) for( let sb of b.spots ) {
							if( !bOk(sb) || turnDir(sb.dir,t) != (d+2)%4 ) continue;
							tries.push( { sb, t, score: ( main ? this.serves( b, t, sb, this.spine ) : 0 ) + r.floatRange(0,1) + this.doorWorth( b, sb, main ? 'in' : 'spurIn' ) } );
						}
						tries.sort( (p,q) => q.score - p.score );
						for( let { sb, t } of tries ) for( let e1 of [ Reach, Reach+Porch ] ) {
							if( e1 > run.get(st) || fitsTried++ > FloodFits ) continue;
							let c = { sa: ro.sa, via: ro.via, sb, t, legs, ends: [ ro.e0, e1 ] };
							if( !this.fits( hall, c ) ) continue;
							this.take( hall, c, hall.try );
							++this.measures.turned;
							if( ro.via ) ++this.measures.branched;
							this.feedback.push( hall.id+' finds its way round what is placed'+( ro.via ? ', branching off '+ro.via.hall.id+' at its block '+ro.via.i : '' )+', '+ln.length+' blocks, '+legs.map( ([dd,n]) => n+' '+'NESW'[dd] ).join(', ')+': no straight hall from '+a.id+' had room for '+b.id );
							return true;
						}
						if( fitsTried > FloodFits ) return false;
					}
				}
				if( len.get(st) >= FloodMost ) continue;
				// On a block, or turned and three on.
				for( let turnBy of [0,1,3] ) {
					let nd = (d+turnBy)%4, C = Compass[nd], n = turnBy ? 3 : 1, ok = true;
					for( let m=1 ; m<=n && ok ; ++m ) ok = clear( x + C.x*m, y + C.y*m );
					if( !ok ) continue;
					let ns = sk( x + C.x*n, y + C.y*n, nd ), nk = k + n + ( turnBy ? FloodTurn : 0 );
					if( cost.has(ns) && cost.get(ns) <= nk ) continue;
					cost.set( ns, nk ); from.set( ns, st ); len.set( ns, len.get(st) + n ); run.set( ns, turnBy ? n : run.get(st) + n ); root.set( ns, root.get(st) );
					push( ns, nk );
				}
			}
			return false;
		}
		// Whether a straight hall of D blocks between its doorways' rows fits (setting c's legs and ends):
		// with end pieces of Reach, else one or both of Reach+Porch, for a spot in a notch of its room.
		fitsStraight(hall,c,D) {
			for( let ends of [ [Reach,Reach], [Reach+Porch,Reach], [Reach,Reach+Porch], [Reach+Porch,Reach+Porch] ] ) {
				if( ends[0] + ends[1] > Math.max( D, 2*Reach ) ) continue;	// a short hall is one end piece
				c.legs = [ [c.dir, D] ]; c.ends = ends;
				if( this.fits( hall, c ) ) return true;
			}
			return false;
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
				room.z = room.beat.feet + room.shift;
				room.answer = room.shift ? 'placed '+Math.abs(room.shift)+(room.shift < 0 ? ' lower' : ' higher') : 'at its level';
				if( room.shift ) this.feedback.push( room.id+' is placed '+Math.abs(room.shift)+(room.shift < 0 ? ' lower' : ' higher')+' so '+hall.id+' arrives level with its '+s.kind+' '+s.id+' ('+s.height+' up): its floor at '+room.z );
			}
			// Settle: each hall's floor, block by block (js/hall.js, Hall.climbOf: a step a block, with
			// landings at its doorways). A hall too short for its climb can't happen when place() laid it
			// for its climb; if one is, it is named and build throws (b14: no rerun).
			let short = [], settled = new Set();
			let order = (hall) => {	// a hall before its branches: theirs start on its floor
				if( settled.has(hall) ) return;
				if( hall.via ) order( hall.via.hall );
				settled.add( hall );
				if( !hall.line ) throw new Error( 'BluLayout: hall '+hall.id+' was never laid (place)' );
				if( this.settle( hall ) ) return;
				let shifted = hall.a.shift && !hall.via ? ' after '+hall.a.id+' was placed '+Math.abs(hall.a.shift)+(hall.a.shift < 0 ? ' lower' : ' higher') : '';
				short.push( 'hall '+hall.id+' ('+hall.a.id+' → '+hall.b.id+') too short for its '+Math.abs(hall.rise)+'-block '+(hall.rise>0?'climb':'fall')+shifted+' ('+Hall.capacityOf( this.climbMask( hall, hall.line ), this.hallKind, Math.sign(hall.rise) )+' steps)' );
			};
			for( let hall of this.halls ) order( hall );
			return short;
		}

		// A branch's first block, in its hall's wall row at the junction (as junctions finds it).
		junctionAt(via) {
			let p = via.hall.line[via.i], C = Compass[via.side];
			return { x: p.x + C.x*2, y: p.y + C.y*2, dir: via.side };
		}

		// A hall's floor, block by block (js/hall.js, Hall.climbOf: a step a block, landings at its ends),
		// from its start (its room's spot, or the floor of the hall it branches off) to its far room's
		// spot: false if its line is too short for the climb. The same each time it's asked (its own rng).
		settle(hall) {
			let line = hall.line, turn = turnsOf( line );
			hall.turns = turn.filter( t => t ).length;
			hall.feet0 = hall.via ? hall.via.hall.line[hall.via.i].feet : hall.a.z + hall.sa.height;
			hall.feet1 = hall.b.z + hall.sb.height;
			hall.rise = hall.feet1 - hall.feet0;
			if( !Number.isInteger( hall.feet0 ) ) throw new Error( 'BluLayout: hall '+hall.id+' starts at '+hall.feet0+', not whole blocks'+( hall.via ? ' ('+hall.via.hall.id+' unsettled at its junction)' : '' ) );
			if( !this.climbs( line, hall.rise, hall ) ) return false;
			let feet = Hall.climbOf( this.climbMask( hall, line ), hall.feet0, hall.feet1, this.hallKind, rngOf( this.seed, this.areaKind, 'bluClimb', hall.id ), 'BluLayout: hall '+hall.id+' ('+hall.a.id+' → '+hall.b.id+')' );
			line.forEach( (p,i) => { p.feet = feet[i]; p.rise = i ? feet[i]-feet[i-1] : 0; } );
			hall.stairs = Math.abs( hall.rise );
			return true;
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
				else if( g < GapLeast ) { ++overlaps; problems.push( 'rooms '+rooms[i].room.id+' and '+rooms[j].room.id+' are '+g+' blocks apart, under '+GapLeast ); }
			}
			let halls = this.halls.map( hall => ({ hall, rects: lineRects( hall.line, hall.ends, (hall.width-HallWidth) >> 1 ) }) );
			for( let { hall, rects } of halls ) {
				for( let q of rects ) {
					let r = q.r;
					for( let { room, rects: rr } of rooms ) {
						if( (room == hall.a && q.a && !hall.via) || (room == hall.b && q.b) ) {
							if( !offOwnRoom( r, ( room == hall.a && q.a ? hall.a.doorAt(hall.sa) : hall.b.doorAt(hall.sb) ).dir, rr ) ) problems.push( 'hall '+hall.id+'\'s end piece (blocks '+q.i+' to '+q.j+') runs along room '+room.id+' past its doorway, in its wall' );
							continue;
						}
						let own = room == hall.a || room == hall.b;	// its own room's stubs only StubWall off
						let g = Math.min( ...room.worldRects().map( m => gapOf(r,m) ) ), gs = Math.min( Infinity, ...room.stubRects().map( m => gapOf(r,m) ) );
						if( own ) { if( gs < StubWall ) problems.push( 'hall '+hall.id+'\'s blocks '+q.i+' to '+q.j+' are '+gs+' blocks from its room '+room.id+'\'s stub, under '+StubWall ); }
						else g = Math.min( g, gs );
						if( g < GapLeast ) problems.push( 'hall '+hall.id+'\'s blocks '+q.i+' to '+q.j+' are '+g+' blocks from room '+room.id+', under '+GapLeast );
					}
				}
				let p = hall.line;
				for( let i=1 ; i<p.length ; ++i ) if( Math.abs( p[i].x-p[i-1].x ) + Math.abs( p[i].y-p[i-1].y ) != 1 ) problems.push( 'hall '+hall.id+'\'s blocks '+(i-1)+' and '+i+' aren\'t side by side' );
				if( !selfClear( p, GapLeast ) ) problems.push( 'hall '+hall.id+' runs within '+GapLeast+' blocks of rock of itself' );
				let A = hall.via ? this.junctionAt( hall.via ) : hall.a.doorAt(hall.sa), B = hall.b.doorAt(hall.sb), first = p[0], last = p[p.length-1];
				if( first.x != A.x || first.y != A.y || last.x != B.x || last.y != B.y ) problems.push( 'hall '+hall.id+' does not meet its '+( hall.via ? 'junction off '+hall.via.hall.id+' and its spot' : 'spots' ) );
				if( first.feet != hall.feet0 || last.feet != hall.feet1 ) problems.push( 'hall '+hall.id+' runs '+first.feet+' to '+last.feet+', not its spots\' '+hall.feet0+' to '+hall.feet1 );
				if( hall.role == 'main' && hall.sb.takes != 'in' && hall.sb.takes != 'both' ) problems.push( 'main hall '+hall.id+' arrives at '+hall.b.id+'.'+hall.sb.id+', which can\'t take it' );
			}
			let rectsOf = (h) => h.rects.map( q => q.r );
			// A branch's first end piece meets its hall: that pair only is excused.
			let rectsBy = (h,o) => h.hall.via && h.hall.via.hall == o.hall ? h.rects.filter( q => !q.a ).map( q => q.r ) : rectsOf(h);
			for( let i=0 ; i<halls.length ; ++i ) for( let j=i+1 ; j<halls.length ; ++j ) {
				let g = Math.min( ...rectsBy( halls[i], halls[j] ).map( p => Math.min( ...rectsBy( halls[j], halls[i] ).map( q => gapOf(p,q) ) ) ) );
				if( g < GapLeast ) problems.push( 'halls '+halls[i].hall.id+' and '+halls[j].hall.id+' are '+g+' blocks apart, under '+GapLeast );
			}
			for( let room of this.rooms ) {
				if( room.inHall && room.z + room.inHall.sb.height != room.beat.feet ) problems.push( room.id+' is entered at '+(room.z+room.inHall.sb.height)+', not its story floor '+room.beat.feet );
			}
			if( problems.length ) throw new Error( 'BluLayout seed '+this.seed+' '+this.areaKind+' broke its check:\n  '+problems.join('\n  ') );
			let m = this.measures;
			m.overlaps = overlaps;
			// Each hall's length between its rooms' walls, in blocks (its line less the two doorway rows and
			// the block between them a hall of none has): 0, a room opening straight into the next.
			m.hallLengths = this.halls.map( h => h.line.length - 3 );
			m.hallBlocks = this.halls.reduce( (a,h) => a + h.line.length, 0 );
			m.hallMax = Math.max( ...m.hallLengths );
			m.zeroHalls = m.hallLengths.filter( n => n == 0 ).length;
			m.wide = this.halls.filter( h => h.width > HallWidth ).length;
			m.turns = this.halls.reduce( (a,h) => a+h.turns, 0 );
			m.stairs = this.halls.reduce( (a,h) => a+h.stairs, 0 );
			m.heightChange = this.halls.reduce( (a,h) => a+Math.abs(h.rise), 0 );
			m.shifts = this.rooms.filter( r => r.shift ).length;
			m.deepest = Math.min( ...this.rooms.map( r => r.z ) );
		}

		// ---- The plan from above, north up, a character every PlanScale blocks ----
		plan() {
			let S = PlanScale, marks = new Map(), at = (x,y) => Math.floor(x/S)+','+Math.floor(y/S);
			let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
			let put = (x,y,c) => { marks.set( at(x,y), c ); x0 = Math.min(x0,Math.floor(x/S)); y0 = Math.min(y0,Math.floor(y/S)); x1 = Math.max(x1,Math.floor(x/S)); y1 = Math.max(y1,Math.floor(y/S)); };
			let fill = { entry: ':', main: '#', climax: '%', spurEnd: '=' };
			// A room marks each square whose middle block is its floor (its outline, in the world).
			let middles = (room) => { let out = []; for( let [x0,y0,x1,y1] of room.worldRects() ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) if( ((x%S)+S)%S == 1 && ((y%S)+S)%S == 1 ) out.push( [x,y] ); return out; };
			for( let room of this.rooms ) for( let b of middles(room) ) put( ...b, fill[room.beat.role] );
			for( let hall of this.halls ) {
				for( let p of hall.line ) {
					// A step points the way it climbs: up the hall's way for a climb, back for a fall.
					let c = '.';
					if( p.rise ) c = '^>v<'[ p.rise > 0 ? p.dir : (p.dir+2)%4 ];
					if( c != '.' || !marks.has( at( p.x, p.y ) ) ) put( p.x, p.y, c );
				}
				if( hall.via ) put( hall.line[0].x, hall.line[0].y, '+' );	// a branch's junction
				else { let D = hall.a.doorAt( hall.sa ); put( D.x, D.y, hall.sa.height ? '*' : 'o' ); }
				let D = hall.b.doorAt( hall.sb );
				put( D.x, D.y, hall.sb.height ? '*' : 'o' );
			}
			// Each room's name and its floor's height in blocks, on its middle rows where they fit.
			for( let room of this.rooms ) {
				let mine = new Set( middles(room).map( b => at( ...b ) ) );
				let label = (text,x,y) => {
					for( let i=0 ; i<text.length ; ++i ) if( !mine.has( (x+i)+','+y ) || '*o'.includes( marks.get( (x+i)+','+y ) ) ) return false;
					for( let i=0 ; i<text.length ; ++i ) marks.set( (x+i)+','+y, text[i] );
					return true;
				};
				let cx = Math.round( (room.X + room.BW/2)/S - 1 ), cy = Math.round( (room.Y + room.BD/2)/S - 0.5 );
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
			lines.push( this.areaKind+' blu layout, seed '+this.seed+': '+this.rooms.length+' rooms, '+this.halls.length+' halls' );
			lines.push( '' );
			lines.push( this.plan() );
			lines.push( '  key: : entry  # room  % climax  = spur end  . hall  ^>v< stair (climbing that way)  + a spur branching off a hall  o doorway on the floor  * doorway up or down a district; numbers: floor height in blocks; a character every '+PlanScale+' blocks' );
			lines.push( '' );
			lines.push( 'offers (spots: id+height/facing, main use if not both):' );
			for( let room of this.rooms ) lines.push( '  '+room.offerText() );
			lines.push( 'placements (blocks):' );
			for( let room of this.rooms ) lines.push( '  '+room.id.padEnd(3)+' at '+String(room.X+','+room.Y).padEnd(9)+' turns '+room.turns+'  story level '+String(room.beat.level).padStart(2)+'  floor '+String(room.z).padStart(3)+'  '+room.answer );
			lines.push( 'halls:' );
			for( let hall of this.halls ) {
				let end = (room,sp) => room.id+'.'+sp.id+(sp.height ? ' ('+sp.kind+' +'+sp.height+')' : '');
				lines.push( '  '+hall.id.padEnd(4)+( hall.via ? 'off '+hall.via.hall.id+' at '+hall.via.i+' (by '+hall.a.id+')' : end(hall.a,hall.sa) ).padEnd(22)+'→ '+end(hall.b,hall.sb).padEnd(22)+String(hall.line.length).padStart(3)+' blocks, '+(hall.width != HallWidth ? hall.width+' wide, ' : '')+hall.turns+' turn'+(hall.turns==1?' ':'s')+', '+hall.stairs+' step'+(hall.stairs==1?' ':'s')+', '+hall.feet0+' → '+hall.feet1 );
			}
			lines.push( 'feedback:' );
			if( !this.feedback.length ) lines.push( '  (none: every room at its story level)' );
			for( let f of this.feedback ) lines.push( '  '+f );
			lines.push( 'measures: spine '+'NESW'[this.spine]+'; overlaps '+m.overlaps+'; halls '+m.hallBlocks+' blocks in all, longest '+m.hallMax+' blocks, lengths '+m.hallLengths.join(' ')+' blocks (likes '+this.theme.halls+'; '+m.zeroHalls+' none); laid longer for a climb '+m.climbLonger+', to clear '+m.pushed+', off the spine '+m.offSpine+', turning '+m.turned+'; wide '+m.wide+'; turns '+m.turns+'; steps '+m.stairs+'; height change '+m.heightChange+' blocks; rooms shifted '+m.shifts+', deepest floor '+m.deepest );
			return lines.join('\n');
		}

		// ---- The real dungeon: the placement as the carving reads it (BluDungeon) ----
		asLayout() {
			let out = new BluDungeon( this.story, LayoutPlans[this.areaKind], this );
			for( let room of this.rooms ) out.addRoom( room );
			let added = new Set(), add = (hall) => {	// a hall before its branches (addHall checks the junction against it)
				if( added.has(hall) ) return;
				if( hall.via ) add( hall.via.hall );
				added.add( hall );
				out.addHall( hall.id, hall.beat, hall.a, hall.sa, hall.b, hall.sb, hall.line, hall.ends, hall.width, hall.via ? { hall: hall.via.hall.id, i: hall.via.i, side: hall.via.side } : null );
			};
			for( let hall of this.halls ) add( hall );
			return out.finish();
		}
	}

	// A dungeon laid out in blocks (u3), as the interiors (js/room.js), the dressing (js/dress.js) and
	// the carving (js/carve.js) read it: the blu's (BluLayout.asLayout) and the pit's (js/pit.js) alike.
	//   rooms { id → { id, beat, plan, rot, turns, feet, top, rects, has, doors, blockAt } }: blockAt(lbx,lby),
	//     a local block of its frame (its plan's outline, js/room.js) in the world; rot, its turns the
	//     old way round (turnCW); feet, its floor in blocks, top the block over its ceiling's rise; rects, its outline's rectangles of blocks in the world, has(x,y) whether a world block
	//     column is its floor (design.md, Rooms in blocks);
	//     doors, each { hall, dir: the world facing out, mx, my: the doorway's middle block (in the wall
	//     row past the floor), bx, by: the same in the room's frame (js/room.js, planRoom), feet, height
	//     over the room's floor, lx, ly: its local cell, inward, out, main (addHall) }; hall, its hall's id, or an
	//     opening's own (opening: true, addOpening: onto ground of its own, a room standing alone);
	//   halls { id → { id, beat, from, to, line, ends, width, turns } }: line, its middle block by block
	//     from the doorway in from's wall to the one in to's, each { x, y, feet, dir: the way the line
	//     runs into it } (the carving puts js/hall.js's in its place, with each block's rise and turn:
	//     buildHallPiece); ends [e0, e1], the blocks of each end piece past its doorway's row; width, 3 or 5;
	//   ends { id → { from, to } }; bounds { x0, y0, z0, w, d, h } in blocks of its open space;
	//   spaces: every room's rectangles and hall's air as boxes of blocks, and queries on them (near,
	//     spaceAt), in place of the unit grid of owners there was before u3.
	class BluDungeon {
		constructor(story,lp,source) {
			Object.assign( this, { blu: true, story: story, plan_: lp, theme: Styles.roomTheme( RoomThemes[lp.rooms], story.plan.builders, story.tables ), hallsAlongRooms: false, rooms: {}, halls: {}, ends: {}, log: source.feedback ? source.feedback.slice() : [], backtracks: 0, ms: source.ms } );
			this.source = source;		// the layout it came from, for its text
			this.bluLayout = source;	// tools/layout.js reads each offer off it (its districts' chances)
			this.offers = {};			// room id → its offer
		}
		// A room placed in blocks: its offer (its plan, turns, X, Y; js/bluLayout.js) and its floor (z).
		addRoom(offer) {
			if( !Number.isInteger( offer.X ) || !Number.isInteger( offer.z ) ) throw new Error( 'BluDungeon: room '+offer.id+' isn\'t placed (X, Y, z)' );
			// feet: its floor; top: the block over its highest (its ceiling's rise), both in world blocks.
			let lr = { id: offer.id, beat: offer.beat, plan: offer.plan, rot: (4 - offer.turns) % 4, turns: offer.turns, feet: offer.z, top: offer.z + offer.plan.high, doors: [] };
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
		// A hall from room a's spot sa to room b's sb: its line of blocks in the world ({ x, y, feet }), the
		// blocks of its end pieces (ends: [e0, e1]) and its width.
		// via (optional: none): a spur's branch off another hall's side, { hall: its id, i: its block, side },
		// in place of a's spot sa (null): its first end opens into that hall, and a gets no door of it.
		addHall(id,beat,a,sa,b,sb,line,ends,width,via) {
			if( !Array.isArray(line) || line.length < 3 ) throw new Error( 'BluDungeon: hall '+id+'\'s line has '+(line && line.length)+' blocks, not 3 or more' );
			let dirOf = (p,q) => Compass.findIndex( c => c.x == q.x-p.x && c.y == q.y-p.y );
			let mine = line.map( (p,i) => {
				if( !Number.isInteger(p.x) || !Number.isInteger(p.y) || !Number.isInteger(p.feet) ) throw new Error( 'BluDungeon: hall '+id+'\'s block '+i+' is at ('+p.x+','+p.y+') feet '+p.feet+', not whole blocks' );
				let dir = i ? dirOf( line[i-1], p ) : null;
				if( i && dir < 0 ) throw new Error( 'BluDungeon: hall '+id+'\'s blocks '+(i-1)+' and '+i+' aren\'t side by side' );
				return { x: p.x, y: p.y, feet: p.feet, dir };
			} );
			if( via ) {
				let H = this.halls[via.hall];
				if( !H ) throw new Error( 'BluDungeon: hall '+id+' branches off '+via.hall+', not added before it (addHall)' );
				if( sa ) throw new Error( 'BluDungeon: hall '+id+' both branches off '+via.hall+' and leaves '+a.id+' by '+sa.id );
				let p = H.line[via.i];
				if( !p || line[0].feet != p.feet ) throw new Error( 'BluDungeon: hall '+id+' starts at '+line[0].feet+', not '+via.hall+'\'s floor at its block '+via.i );
			}
			mine[0].dir = via ? via.side : a.doorAt(sa).dir;
			if( !Array.isArray(ends) || ends.length != 2 || !ends.every( e => Number.isInteger(e) && e >= Reach ) ) throw new Error( 'BluDungeon: hall '+id+'\'s ends are '+ends+', not two end pieces of '+Reach+' blocks or more' );
			this.halls[id] = { id, beat, from: a.id, to: b.id, line: mine, ends: ends.slice(), width, turns: turnsOf( mine ).filter( t => t ).length, via: via ? Object.assign( {}, via ) : null };
			this.ends[id] = { from: a.id, to: b.id };
			for( let [room,s,p] of via ? [ [b,sb,mine[mine.length-1]] ] : [ [a,sa,mine[0]], [b,sb,mine[mine.length-1]] ] ) {
				let Dr = room.doorAt(s), lr = this.rooms[room.id];
				if( !lr ) throw new Error( 'BluDungeon: hall '+id+' meets room '+room.id+', not added (addRoom)' );
				let feet = lr.feet + s.height;
				if( p.feet != feet ) throw new Error( 'BluDungeon seed '+this.story.seed+': hall '+id+' meets '+room.id+' at '+p.feet+', not its spot '+s.id+'\'s '+feet );
				// What the room kit reads of the door (Interiors, Carving), so it needs no hall to ask: inward, the way
				// one comes in; out, the way on (the main way's, or the way home's); main, on the main way.
				let out = room.id == a.id && !via && ( beat.role == 'main' || beat === this.story.home.hall );
				lr.doors.push( { hall: id, dir: Dr.dir, mx: Dr.x, my: Dr.y, feet, height: s.height, lx: s.x, ly: s.y, bx: s.bx, by: s.by, inward: room.id == b.id, out: out, main: this.story.main.includes( beat ) } );
			}
			return this.halls[id];
		}
		// An opening in a room's edge onto ground of its own, no hall's (a room standing alone: js/standingRoom.js):
		// id its name, bx,by the block past the floor in the room's frame, dir its facing out (Compass, as the room
		// stands unturned). Neither the way in nor on, nor on a main way.
		addOpening(lr,id,bx,by,dir) {
			if( lr.turns ) throw new Error( 'BluDungeon: opening '+id+' in '+lr.id+', which is turned; only an unturned room has openings yet' );
			let [x,y] = lr.blockAt( bx, by );
			lr.doors.push( { hall: id, opening: true, dir: dir, mx: x, my: y, feet: lr.feet, height: 0, lx: 0, ly: 0, bx: bx, by: by, inward: false, out: false, main: false } );
		}
		// Each room's rectangles and each hall's air as boxes of blocks [x0,y0,z0,x1,y1,z1) with their
		// owner and kind (room, hall; more from extra: a pit's shaft), filed in buckets; the bounds of
		// the open space; then the check.
		finish(extra) {
			let spaces = this.spaces = [];
			for( let id in this.rooms ) {
				let r = this.rooms[id];
				for( let [x0,y0,x1,y1] of r.rects ) spaces.push( { owner: id, kind: 'room', box: [ x0, y0, r.feet, x1, y1, r.top ] } );
				for( let [x0,y0,x1,y1] of r.stubRects ) spaces.push( { owner: id, kind: 'stub', box: [ x0, y0, r.feet, x1, y1, r.top ] } );
			}
			for( let id in this.halls ) for( let q of this.hallBoxes( this.halls[id] ) ) spaces.push( { owner: id, kind: 'hall', box: q.box, i: q.i, j: q.j } );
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
		// A hall's air as boxes of blocks [x0,y0,z0,x1,y1,z1), each { box, i, j, a, b }: its rectangles
		// (lineRects), each cut where its floor changes, from its lowest floor (a step's, the lower) up a
		// doorway's height over its highest.
		hallBoxes(h) {
			let out = [], line = h.line;
			for( let q of lineRects( line, h.ends, (h.width-HallWidth) >> 1 ) ) {
				let C = Compass[ line[q.i+1].dir ], along = C.x ? 0 : 1, sign = C.x + C.y;
				let i0 = q.i;
				for( let k=q.i+1 ; k<=q.j+1 ; ++k ) {
					if( k <= q.j && line[k].feet == line[i0].feet ) continue;
					let j0 = k-1, r = q.r.slice();
					// Along its way, only blocks i0..j0 (the rectangle's own ends where they are its ends).
					let lo = Math.min( line[i0].x*(1-along) + line[i0].y*along, line[j0].x*(1-along) + line[j0].y*along );
					let hi = Math.max( line[i0].x*(1-along) + line[i0].y*along, line[j0].x*(1-along) + line[j0].y*along ) + 1;
					let first = sign > 0 ? i0 : j0, end = sign > 0 ? j0 : i0;
					if( first != ( sign > 0 ? q.i : q.j ) ) r[along] = lo;
					if( end != ( sign > 0 ? q.j : q.i ) ) r[along+2] = hi;
					let f0 = Math.min( line[i0].feet, i0 > 0 ? line[i0-1].feet : line[i0].feet ), f1 = Math.max( line[i0].feet, i0 > 0 ? line[i0-1].feet : line[i0].feet );
					out.push( { box: [ r[0], r[1], f0, r[2], r[3], f1 + DoorHigh ], i: i0, j: j0, a: q.a && i0 == q.i, b: q.b && j0 == q.j } );
					i0 = k;
				}
			}
			return out;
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
		// What the interiors and the carving count on: every beat placed; no two rooms' floors within Gap
		// blocks of rock across at heights that overlap (a pit stacks its levels: js/pit.js); every hall's
		// blocks side by side, in no room, within Gap of no room but its own two at its heights, and
		// through no other hall; its ends its rooms' doorways at their floors, never on a step.
		// (tools/layout.js --test breaks a layout on purpose to show this catches each.)
		check() {
			let problems = [];
			for( let beat of this.story.beats ) if( !this.rooms[beat.id] && !this.halls[beat.id] ) problems.push( beat.id+' ('+beat.kind+') has no place' );
			// Boxes [x0,y0,z0,x1,y1,z1) in blocks: a room's rectangle from its floor to its top; a hall's block's air.
			let rectBox = (r,[x0,y0,x1,y1]) => [ x0, y0, r.feet, x1, y1, r.top ];
			let across = (p,q) => gapOf( [ p[0], p[1], p[3], p[4] ], [ q[0], q[1], q[3], q[4] ] );
			let zOver = (p,q) => p[2] < q[5] && q[2] < p[5];
			let ids = Object.keys( this.rooms );
			for( let i=0 ; i<ids.length ; ++i ) for( let j=i+1 ; j<ids.length ; ++j ) {
				let a = this.rooms[ids[i]], b = this.rooms[ids[j]], g = Infinity;
				for( let p of a.rects.concat(a.stubRects) ) for( let q of b.rects.concat(b.stubRects) ) { let P = rectBox(a,p), Q = rectBox(b,q); if( zOver(P,Q) ) g = Math.min( g, across(P,Q) ); }
				if( g < 0 ) problems.push( 'rooms '+ids[i]+' and '+ids[j]+' overlap' );
				else if( g < GapLeast ) problems.push( 'rooms '+ids[i]+' and '+ids[j]+' touch, '+g+' blocks of rock between them, not '+GapLeast );
			}
			let hallBoxes = {};
			for( let id in this.halls ) {
				let hall = this.halls[id], line = hall.line, last = line.length-1;
				let doorless = ( hall.via ? [ hall.to ] : [ hall.from, hall.to ] ).filter( roomId => !this.rooms[roomId].doors.some( d => d.hall == id ) );	// a branch has none in the room it's off
				for( let roomId of doorless ) problems.push( 'hall '+id+' has no door in '+roomId );
				if( doorless.length ) continue;
				let apart = line.findIndex( (p,i) => i > 0 && Math.abs( p.x-line[i-1].x ) + Math.abs( p.y-line[i-1].y ) != 1 );
				if( apart > 0 ) { problems.push( 'hall '+id+'\'s blocks '+(apart-1)+' and '+apart+' at '+line[apart-1].x+','+line[apart-1].y+' and '+line[apart].x+','+line[apart].y+' aren\'t side by side' ); continue; }
				let boxes = this.hallBoxes( hall );
				hallBoxes[id] = boxes;
				for( let q of boxes ) {
					let u = q.box;
					for( let rid of ids ) {
						let room = this.rooms[rid];
						for( let rc of room.rects.concat( room.stubRects ) ) {
							let C = rectBox( room, rc ), stub = !room.rects.includes( rc );
							if( !zOver( u, C ) ) continue;
							let g = across( u, C ), at = ' at blocks '+q.i+' to '+q.j+' ('+line[q.i].x+','+line[q.i].y+')';
							let mine = ( rid == hall.from && q.a && !hall.via ) || ( rid == hall.to && q.b );
							if( g < 0 ) { problems.push( 'hall '+id+' runs through room '+rid+at ); break; }
							if( stub && g < StubWall && !mine ) { problems.push( 'hall '+id+' runs beside room '+rid+'\'s stub'+at+', '+g+' blocks of rock between, not '+StubWall ); break; }
							if( g < GapLeast && rid != hall.from && rid != hall.to ) { problems.push( 'hall '+id+' runs beside room '+rid+at+', '+g+' blocks of rock between, not '+GapLeast ); break; }
						}
					}
				}
				if( line[1].feet != line[0].feet || line[last-1].feet != line[last].feet ) problems.push( 'hall '+id+' meets a room on a step' );
				let rects = lineRects( line, hall.ends, (hall.width-HallWidth) >> 1 );
				if( hall.via ) {
					let H = this.halls[hall.via.hall], p = H.line[hall.via.i];
					for( let j=hall.via.i-2 ; j<=hall.via.i+2 ; ++j ) if( !H.line[j] || turnAt( H.line, j ) ) { problems.push( 'hall '+id+' branches off '+H.id+' at its block '+hall.via.i+', not on 5 straight blocks of it' ); break; }
				}
				for( let [i,roomId,end] of hall.via ? [ [last,hall.to,1] ] : [ [0,hall.from,0], [last,hall.to,1] ] ) {
					let p = line[i], room = this.rooms[roomId], door = room.doors.find( d => d.hall == id ), C = Compass[door.dir];
					if( p.x != door.mx || p.y != door.my || p.feet != door.feet ) { problems.push( 'hall '+id+'\'s end at ('+p.x+','+p.y+', feet '+p.feet+') is not its doorway into '+roomId+' at ('+door.mx+','+door.my+', feet '+door.feet+')' ); continue; }
					let piece = rects[ end ? rects.length-1 : 0 ];
					if( !offOwnRoom( piece.r, door.dir, room.rects ) ) problems.push( 'hall '+id+'\'s end piece runs along room '+roomId+' past its doorway, in its wall' );
					// The doorway is in the wall row just past the room's floor, facing out of it.
					if( !room.has( door.mx - C.x, door.my - C.y ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' at ('+door.mx+','+door.my+') has none of the room\'s floor inside it' );
					else if( room.has( door.mx, door.my ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' at ('+door.mx+','+door.my+') is on its floor, not in the wall past it' );
					else if( room.has( door.mx + C.x, door.my + C.y ) ) problems.push( 'hall '+id+'\'s door into '+roomId+' faces into the room, not out of it' );
					if( door.feet != room.feet + door.height ) problems.push( 'hall '+id+'\'s door into '+roomId+' is at '+door.feet+', not its spot\'s height '+door.height+' over the room\'s floor '+room.feet );
				}
			}
			let hids = Object.keys( hallBoxes );
			for( let i=0 ; i<hids.length ; ++i ) for( let j=i+1 ; j<hids.length ; ++j ) {
				// A branch's first end piece opens into its hall (a gallery's widened air reaches over it): excused.
				let of = (h,o) => this.halls[h].via && this.halls[h].via.hall == o ? hallBoxes[h].filter( q => !q.a ) : hallBoxes[h];
				let cross = of( hids[i], hids[j] ).some( p => of( hids[j], hids[i] ).some( q => zOver(p.box,q.box) && across(p.box,q.box) < 0 ) );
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
		return new BluLayout( story.seed, planName, { story: story } ).build().asLayout();
	};

	return {
		LayoutPlans: LayoutPlans,
		layDungeon: layDungeon,
		BluLayout: BluLayout,
		BluThemes: BluThemes,
		BluDoorHigh: DoorHigh,
		BluRoomOffer: RoomOffer,	// a real room's offer, for other Organizers' layouts (js/pit.js)
		BluDungeon: BluDungeon,		// a dungeon laid out in blocks, as the carving reads it (js/pit.js lays its own into one)
	};
});
