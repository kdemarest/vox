Module.add('river',function() {

	// The underground river (design.md, The river; Ken, 30 Nov and 1 Dec 2026), a meta feature like
	// the chasm (js/rift.js), cut after it into the finished blocks. It is alternative navigation
	// through the dungeon and architectural drama, not a thing fitted round it:
	//   - It springs high in the dungeon, by a room with water in it if one is: from a room's wall
	//     (a waterfall), its ceiling, at its floor, or from a shaft in the rock beside it that one
	//     can't swim up; never from anywhere one can pass.
	//   - It runs from there to an end outside the dungeon, roughly aiming at it, but on its way
	//     it goes into rooms and halls and crosses them, or follows a hall a while, as long as the
	//     length it has left still gets it to its end (Ken, 1 Dec 2026: "mixing intention,
	//     randomness and pragmatism"). Its water only stays level or falls, a block at a time in
	//     rock, and never loops back on itself.
	//   - It goes through anything (Ken: "water is chaotic and can not be controlled. it might
	//     enter anywhere"): rock, walls, floors, ceilings. Its water never hangs in open air: where
	//     its way meets a room's or a hall's air it falls, out of the wall or through the ceiling,
	//     down to the floor, where it cuts a groove as deep as it is, its surface at the floor (the
	//     water makes its groove wherever it falls). Under a raised floor (a dais, stairs up) it
	//     flows on hidden; down stairs it grooves its way down.
	//   - In rock it is a tunnel; in a room a groove 1 to 3 wide and deep; along a hall a groove 1
	//     or 2 wide and deep beside the walkway (Ken: "players love to walk along a babbling
	//     brook"), or the whole floor, flooded. Air over it in rock differs from river to river:
	//     none, pockets, all along, or all along with a shore to climb out on.
	//   - Props in its way go; a Notable over its groove sinks to its bed, still to be tapped.
	//   - Its end: RV, a vault round its end's pool holding a chest, built after it where there's
	//     room; and in it a teleporter, one way back to the spawn (Ken, 1 Dec 2026: HR abandoned
	//     for "a one way teleporter that returns player to starting position"). With no room for
	//     RV, the teleporter alone, over its end's pool.
	// If it can't start, the dungeon has no river and says so (Ken: "Id just make this allowable,
	// and track it to see if we are loosing too many rivers").
	//
	//   new River( carving ).cut()	after the chasm (Rift), before the spawn and the walk check

	let { Mat, MatName, OilMats, OilFluidMats, isOpen, bk, ck, Compass, Breath } = CarveParts;
	let { atan2, cos, sin, floor, max, min, round, abs, sign, PI } = Math;	// here, not looked up as globals per block (slow in Node's vm)

	let Turn = [ 60, 90 ];			// degrees its way runs off the chasm's (Ken, 1 Dec 2026: "60 to 90 degrees offset")
	let Amplitude = [ 5, 14 ];		// blocks its sine wave swings either side of its way (Ken: "a sine like wave in the horizontal plane")
	let Wavelength = [ 36, 70 ];	// blocks along its way of one wave
	let Taper = 12;					// blocks over which the wave grows from its spring and dies into its end
	let Step = 3;					// blocks along its way between the points it heads for
	let Level = 0.65;				// of its way it keeps its level, but where it meets a space; then it descends to its end
	let Leads = 50;					// % of dungeons where the river leads and the chasm runs off it; else the other way (Ken, 1 Dec 2026)
	let Ways = 24;					// ways round tried for its way, when it leads: the one along which most rooms lie
	let Aside = 30;					// % of its wave's points where it turns aside into a room or hall near it (Ken: "turn aside, then when it decides it has had enough it resumes sine wave")
	let AsideReach = 18;			// blocks off its way a room or hall it turns aside into may be, at most
	let AsideRest = 3;				// points of its wave after turning aside before it may again
	let FollowStrides = [ 2, 6 ], FollowStride = 3;	// strides of a hall it runs along, turning aside, and the blocks of one
	let Rimstone = 50;				// % of rivers that are rimstone: pools behind calcite dams (Ken, 1 Dec 2026, of O9 Well); else a stream
	let PoolLength = [ 3, 4 ];		// blocks of a rimstone pool, straight, before its dam (Ken, 1 Dec 2026: "make three full horizontal blocks of water before the next dam")
	let DamRun = 70;				// % of its wave's points, in rock, where a rimstone river starts a run of dams
	let RimLevel = 0.85;			// of its way a rimstone river keeps its level but at its dams; then it descends to its end
	let DamRunPools = [ 3, 6 ];		// pools in a run of dams
	let DamDrop = [ 1, 2 ], LongDrop = [ 4, 8 ], LongShare = 17;	// blocks a dam drops to the next pool; now and then far (%)
	let LongBelow = 4;				// blocks below the rooms' average floor a long drop may not go
	let Headroom = [ 4, 6 ];		// blocks of air over a rimstone river's pools
	let Canyon = { drop: 20, trough: 40, avoid: 40 };	// % of rivers that drop into the chasm where they meet it, cross it in a trough, or keep clear of it (Ken, 1 Dec 2026)
	let AvoidRun = 40;				// blocks to the layout's edge, at least, of a way that keeps clear of the chasm (else it crosses in a trough)
	let PillarEaten = [ 0.2, 0.8 ];	// of a column or pilaster a fall onto it eats, from its top, before spilling off it
	let RockWidth = { 2: 40, 3: 60 }, RockDepth = { 2: 50, 3: 50 }, RockReroll = 2;	// its tunnel's, %; % of steps it picks again
	let RoomWidth = { 1: 30, 2: 30, 3: 40 }, RoomDepth = { 1: 30, 2: 40, 3: 30 };
	let HallWidth = { 1: 45, 2: 40, 3: 15 }, HallDepth = { 1: 50, 2: 50 };	// 3 wide floods the hall
	let Airs = { none: 20, pockets: 30, high: 25, shores: 25 };
	// Steps of tunnel between air pockets, by its air: now one drowns (js/play.js, DrownEvery), never
	// farther apart than a flood's pockets may be, what Breath.flood of a breath swims in still water
	// (js/carve.js; Ken, 12 Dec 2026: "15 blocks is your air pocket distance"). A river of no air has one
	// only where a breath would run out; a river of pockets, one every so often within that. In still water: against
	// the current a stretch can take longer, and the Finish adds air vents there (js/carve.js, airRiver; o1).
	let PocketMost = floor( Breath.seconds*Breath.flood*Breath.swim );
	let PocketEvery = { none: [ PocketMost, PocketMost ], pockets: [ 10, PocketMost ] };
	let NoneAir = 2;				// blocks high a river of no air's pockets are
	let Springs = { wall: 35, ceiling: 20, floor: 20, shaft: 25 };
	let ShaftFall = [ 4, 10 ];		// blocks its spring's shaft falls
	let EndOut = 8;					// blocks beyond the layout's outermost units its end lies: room for RV (3 units across) past them
	let WateryRise = 6;				// blocks a watery room counts higher when the spring picks its first room
	let VaultWide = 9;				// blocks across RV, square (u2: once 3 by 3 units)
	let VaultShift = 3;				// blocks RV may sit off its end each way, when centred on it isn't clear
	let VaultHigh = 6;				// blocks of RV's air, its floor up
	let Recent = 8;					// its last steps, whose water a step may touch (else it would loop back on itself)
	let MaxPlunge = 14;				// blocks down through rock it looks for air to plunge into
	let Strength = { 1: 4, 2: 3, 3: 3, groove: 2, fall: 6, shaft: 7 };

	// A block's current, a byte (BlockGrid.flow; Ken, 30 Nov 2026: "one of 16 directions plus a
	// strength"): 0, still; else bits 0..3 its way, in sixteenths of a turn from +x toward +y, and
	// bits 4..6 its strength, 1..7; or bit 7 set, falling straight down, bits 0..6 its strength.
	let flowAlong = (dx,dy,strength) => ( round( atan2(dy,dx) / (2*PI) * 16 ) & 15 ) | (strength << 4);
	let flowDown = (strength) => 128 | strength;
	// A current's [dx, dy, dz, strength]: its way as a unit vector.
	let flowOf = (b) => b == 0 ? [0,0,0,0] : b & 128 ? [0,0,-1,b & 127] : [ cos((b&15)*PI/8), sin((b&15)*PI/8), 0, (b>>4)&7 ];

	// What each block is to the river: rock it may fill (stone, shells, a pillar, stairs: it goes
	// through anything); air its water can't hang in; a prop, which it takes off; a Notable, which
	// sinks to its bed; a door, which it leaves standing; water already there, which it joins.
	let Rock = 1, Air = 2, Prop = 3, Note = 4, Door = 5, Wet = 6;
	let KindOf = new Uint8Array( MatName.length );
	for( let m of [ 'VOID', 'FLOOR', 'WALL', 'CEILING', 'STEP', 'COLUMN', 'CAPITAL', 'DAIS', 'BALCONY', 'ARCH', 'BRIDGE', 'RUNNER', 'CLIMB', 'CLIMB_GLOW', 'BONEWALL', 'SKULLBAND', 'SKULLS' ] ) KindOf[ Mat[m] ] = Rock;
	for( let m of [ 'OPEN', 'CANDLE', 'FONT_SMALL', 'FONT_LARGE', 'FLOOR_VENT', 'BOWL_FLAME', 'FONT_DRY' ].concat( OilMats ) ) KindOf[ Mat[m] ] = Air;	// the oil lights in open air (js/oilLights.js)
	for( let m of [ 'BOWL_DRY', 'BOWL', 'BONES', 'SHROUD', 'RUBBLE', 'SKULL', 'BOOKSHELF', 'BOOKSHELF_EMPTY', 'RACK', 'BED', 'TABLE', 'BENCH', 'ALTAR', 'BONEPILE', 'NEST', 'WHEEL', 'MUSHROOM', 'STALAGMITE', 'ORE' ] ) KindOf[ Mat[m] ] = Prop;
	for( let m of [ 'CHEST', 'PLINTH', 'BARREL', 'CRATE', 'SACK', 'URN' ] ) KindOf[ Mat[m] ] = Note;	// Rift.notable's (js/rift.js)
	for( let m of [ 'DOOR', 'KEYHOLE', 'PLAIN_DOOR', 'PLAIN_DOOR_LATCH', 'PORTCULLIS_X', 'PORTCULLIS_TEETH_X', 'PORTCULLIS_Y', 'PORTCULLIS_TEETH_Y', 'PORTCULLIS_JAMMED_X', 'PORTCULLIS_TEETH_JAMMED_X', 'PORTCULLIS_JAMMED_Y', 'PORTCULLIS_TEETH_JAMMED_Y' ] ) KindOf[ Mat[m] ] = Door;
	KindOf[ Mat.WATER ] = Wet;
	for( let m of OilFluidMats ) KindOf[ Mat[m] ] = Wet;	// the oils (js/oilLights.js, OilKinds): laid after the river, never met, but named
	KindOf[ Mat.CALCITE ] = Rock;
	KindOf[ Mat.SLAB ] = Rock;	// a slab (r14), as the step it halves
	KindOf[ Mat.AIR_VENT ] = Rock;	// an air vent, a floor's block (js/carve.js, floodTo): laid after the river, never met, but named
	KindOf[ Mat.SHEET ] = Air;
	KindOf[ Mat.TELEPORT ] = Air;
	KindOf[ Mat.TELEPORT_TOWN ] = Air;	// the entry's way to town (js/carve.js, cutTownDoor), cut after the river: never met, but named
	KindOf[ Mat.LIFT_CALL ] = Air;	// a mine's lift's call button, in open air on its wall (js/organizeMine.js): never on a river's way
	KindOf[ Mat.WINDOW ] = Rock;	// a building's window (js/standingRoom.js): part of its wall, never on a river's way
	KindOf[ Mat.STAND_IN ] = Prop;	// a town's stand-in for an object not yet made (js/town.js): never in a dungeon, but named
	for( let name of PieceBlockNames ) KindOf[ Mat[name] ] = Prop;	// a town's pieces (js/dataPieces.js), likewise
	for( let m of [ 'OBELISK_BASE', 'OBELISK_MIDDLE', 'OBELISK_TOP' ] ) KindOf[ Mat[m] ] = Prop;	// decor (js/decor.js), placed after the river: never met, but named
	MatName.forEach( (name,m) => { if( name.startsWith( 'MOULDING_' ) ) KindOf[m] = Air; } );	// the moulding (decor, after the river too): passable, as air
	MatName.forEach( (name,m) => { if( name.startsWith( 'LADDER_' ) || name.startsWith( 'VINE_' ) ) KindOf[m] = Air; } );	// ladders and vines (the chasm's vines come after the river, js/rift.js, Pull.vines): passable, as air
	for( let m of [ 'ICE_SLAB', 'ICE', 'FROZEN_PITCH', 'FROZEN_NAPHTHA' ] ) KindOf[ Mat[m] ] = Rock;	// frozen (js/frost.js), after the river: never met, but named
	for( let m of [ 'FROZEN_DRIP', 'ICICLE_TOP', 'ICICLE_TIP' ] ) KindOf[ Mat[m] ] = Air;	// icicles, likewise: passable, as air
	MatName.forEach( (name,m) => { if( !KindOf[m] ) throw new Error( 'River: no kind for the material '+name+' (js/river.js, KindOf)' ); } );
	let Lights = [ Mat.CANDLE, Mat.FONT_SMALL, Mat.FONT_LARGE, Mat.FLOOR_VENT, Mat.BOWL, Mat.BOWL_FLAME, Mat.FONT_DRY, Mat.BOWL_DRY ].concat( OilMats.map( n => Mat[n] ) );

	let manhattan = (a,b) => abs(a.x-b.x) + abs(a.y-b.y);
	// Whether material m stopped one, as Carving.solid has it (js/carve.js, SolidOf): what isn't open,
	// but a container, which a tap takes. For the blocks as the river found them (River.line).
	let Loose = [ Mat.CHEST, Mat.BARREL, Mat.CRATE, Mat.SACK ];
	let solidMat = (m) => !isOpen(m) && !Loose.includes(m);

	class River {
		constructor(carving) {
			this.c = carving;
			this.g = carving.grid;
			// A doorway's lips and lintel (js/carve.js, hallDoorways) it leaves standing, as a door
			// (Ken, 2 Dec 2026, d1: the chasm and the river respect doorways).
			// And a ledge up a room's wall (js/room.js, placeStubs: a loggia or a balcony; Carving.stubDoors,
			// ledge): its ladder's column, from the floor under it to over its top, and the ledge's floor
			// (long 1, 8 Dec 2026: the river took a balcony's ladder and floor, and none could reach it).
			// Its water runs round them, as round a door. A stub on the floor it may flood, as the room's
			// floor: one swims in, as into the room.
			this.kept = new Set();
			let g = this.g;
			for( let id in carving.stubDoors ) for( let d of carving.stubDoors[id] ) if( d.ledge ) for( let z=d.feet-1 ; z<=d.top+1 ; ++z ) if( g.has( d.x, d.y, z ) ) this.kept.add( g.index( d.x, d.y, z ) );
			for( let id in carving.columns ) for( let k in carving.columns[id] ) {
				let c = carving.columns[id][k];
				if( c.stub && c.stub.form == 'ledge' && g.has( c.x, c.y, c.feet-1 ) ) this.kept.add( g.index( c.x, c.y, c.feet-1 ) );
			}
			this.frame = (i) => ( carving.frames[i] && KindOf[ this.g.mat[i] ] == Rock ) || this.kept.has(i);
			// And the floor one stands on in a doorway (ruined 9, 5 Dec 2026: a groove took the floor of a
			// doorway two high, so one fell in, and none could jump it with no headroom): its water runs
			// under, as under a hall's floor.
			this.sill = new Set();
			for( let d of carving.doorways ) for( let [x,y] of d.cols ) this.sill.add( this.g.index( x, y, d.feet-1 ) );
		}

		// Before the chasm: what the river is, its first room, and whether it leads (Ken, 1 Dec 2026:
		// "fifty fifty for river to get more crossings, or for chasm to get more crossings"). If it
		// does, leads is its way, which the chasm runs 60 to 90 degrees off (Rift.cut); else null,
		// and it runs off the chasm's way.
		// chasm: whether the dungeon has one; with none, the river leads.
		prepare(chasm) {
			this.hasChasm = chasm;
			let c = this.c;
			this.rand = c.story.rng( 'river' );
			this.stats = { steps: 0, water: 0, falls: 0, plunges: 0, pockets: 0, shores: 0, propsTaken: 0, lightsLost: 0, sunk: 0, rooms: [], halls: [], asides: [], flooded: 0, pillars: 0, dams: 0, damRuns: 0, longDrops: 0, trough: 0, lined: 0, faces: 0, unlined: 0, restored: 0, damsRefused: 0 };
			this.survey();
			this.form = this.rand.intRange( 0, 100 ) < Rimstone ? 'rimstone' : 'stream';
			this.kindOfAir = this.form == 'rimstone' ? ( this.rand.intRange( 0, 2 ) ? 'shores' : 'high' ) : this.pick( Airs );
			this.airH = this.kindOfAir == 'none' ? NoneAir : this.form == 'rimstone' ? this.rand.intRange( Headroom[0], Headroom[1]+1 ) : this.rand.intRange( 2, 4 );
			this.rockW = this.pick( RockWidth ); this.rockD = this.pick( RockDepth );
			// Never from the entry (the origin, where one spawns): its wall holds the way to town (Carving.cutTownDoor),
			// and springing there, its river crossed the whole of a small entry from wall to wall (sewer 17's
			// outfall, 2×2: no flat stretch of wall was left for it). It may still cross the entry on its way.
			let entry = c.story.entry ? c.story.entry.id : null;
			if( !entry ) throw new Error( 'River: the story has no entry, the origin room (js/story.js), to keep its spring from' );
			let ranked = this.rooms.filter( r => r.room.id != entry ).sort( (a,b) => ( b.floor + (b.watery ? WateryRise : 0) ) - ( a.floor + (a.watery ? WateryRise : 0) ) );
			this.first = ranked[ this.rand.intRange( 0, min( 3, ranked.length ) ) ] || null;
			this.springKind = this.pick( Springs );
			this.leads = this.first && ( this.rand.intRange( 0, 100 ) < Leads || !chasm ) ? this.bestWay() : null;
			this.chasmMode = this.pick( Canyon );
			return this;
		}
		// Its way when it leads: of Ways ways round from its first room, the one along which most
		// rooms lie near (within its wave's swing), and then the longer run to the layout's edge.
		bestWay() {
			let m = this.first.mid, best = null;
			for( let k=0 ; k<Ways ; ++k ) {
				let a = 2*PI*k/Ways, dx = cos(a), dy = sin(a), run = this.out( dx, dy );
				let near = 0;
				for( let r of this.rooms ) {
					if( r == this.first ) continue;
					let px = r.mid.x - m.x, py = r.mid.y - m.y, t = px*dx + py*dy;
					if( t > 0 && t < run && abs( px*dy - py*dx ) <= Amplitude[1] + 6 ) near += 1;
				}
				let score = near*1000 + run + this.rand.floatRange( 0, 1 );
				if( !best || score > best.score ) best = { score: score, way: [ dx, dy ] };
			}
			return best.way;
		}
		// Whether the chasm's line (its way, through its start) lies ahead of its first room going
		// dx,dy, before the layout's edge.
		meets(dx,dy) {
			let m = this.first.mid, k = this.c.rift.chosen, cw = k.way, P = k.at;
			let den = dx*cw[1] - dy*cw[0];
			if( abs(den) < 1e-6 ) return false;
			let t = ( (P[0]-m.x)*cw[1] - (P[1]-m.y)*cw[0] ) / den;
			return t > 0 && t < this.out(dx,dy) + EndOut + Amplitude[1];
		}
		// How far from its first room's middle, going dx,dy, to the layout's edge.
		out(dx,dy) {
			let m = this.first.mid, bx = this.box;
			return min( dx > 0 ? (bx.x1-m.x)/dx : dx < 0 ? (bx.x0-m.x)/dx : Infinity, dy > 0 ? (bx.y1-m.y)/dy : dy < 0 ? (bx.y0-m.y)/dy : Infinity );
		}

		// After the chasm (prepare first): its spring, its course and its end.
		cut() {
			if( !this.first ) { this.none = 'no room to spring by'; return this; }
			this.before = this.g.mat.slice();	// the blocks as the river found them, for its lining (line)
			if( !this.spring() ) {
				if( this.opened.length ) this.seal();	// what its spring cut before it failed
				return this;
			}
			this.run();
			this.finish();
			return this;
		}

		pick(weights) {
			let total = 0;
			for( let k in weights ) total += weights[k];
			let r = this.rand.intRange( 0, total );
			for( let k in weights ) { r -= weights[k]; if( r < 0 ) return isNaN(+k) ? k : +k; }
			throw new Error( 'River: pick fell off its weights' );
		}

		// ---------- where things are ----------

		survey() {
			let c = this.c, g = this.g, layout = c.layout;
			this.roomAt = {};	// grid x,y → [{ room, feet, top }]: each room's block column there
			this.rooms = [];
			for( let id in layout.rooms ) {
				let room = layout.rooms[id], cols = Object.values( c.columns[id] );
				for( let col of cols ) ( this.roomAt[ ck(col.x,col.y) ] = this.roomAt[ ck(col.x,col.y) ] || [] ).push( { room: room, feet: col.feet, top: col.top } );
				// Its stubs' doorways (js/room.js, placeStubs) are its air too: where its grooves leave one
				// high over the water, the climb out reaches them, as a hall's doorway.
				for( let d of c.stubDoors[id] ) ( this.roomAt[ ck(d.x,d.y) ] = this.roomAt[ ck(d.x,d.y) ] || [] ).push( { room: room, feet: d.feet, top: d.top } );
				let mx = 0, my = 0;
				for( let col of cols ) { mx += col.x; my += col.y; }
				mx /= cols.length; my /= cols.length;
				let mid = cols.reduce( (a,b) => ( (b.x-mx)**2 + (b.y-my)**2 < (a.x-mx)**2 + (a.y-my)**2 ? b : a ) );
				let watery = cols.some( col => g.get( col.x, col.y, col.feet-1 ) == Mat.WATER );
				this.rooms.push( { room: room, cols: cols, mid: mid, floor: c.roomFeet( room ), watery: watery } );
			}
			this.halls = [];
			// Each hall's line (js/hall.js: its blocks, each its floor, rise and turn), and which hall's air
			// is over each block column: the 3 by 3 round each of its blocks, with that block's floor.
			this.held = new Map();
			for( let id in layout.halls ) {
				let h = { hall: layout.halls[id], line: layout.halls[id].line };
				this.halls.push( h );
				for( let p of h.line ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) {
					let k = ck( p.x+dx, p.y+dy ), list = this.held.get(k);
					if( !list ) this.held.set( k, list = [] );
					list.push( { h, feet: p.feet } );
				}
			}
			let b = layout.bounds;
			this.box = { x0: b.x0, y0: b.y0, x1: b.x0+b.w, y1: b.y0+b.d };	// in blocks (u3)
			this.lowest = min( ...this.rooms.map( r => r.floor ) );
			this.average = this.rooms.reduce( (a,r) => a + r.floor, 0 ) / this.rooms.length;
			this.chasmCut = Rift.opened;	// BlockGrid.cut of the chasm's air
			this.troughs = [];		// x, y, z in threes: its water where the chasm's air was
			this.stepOf = new Int32Array( g.mat.length );	// the step that filled each block, +1; 0, none
			this.opened = [];		// x, y, z in threes, for the seal
			this.roomOf = {};		// room id → its groove's { w, d }, once met
			this.hallOf = {};		// hall id → its groove's { w, d }, once met
			this.visited = {};		// room or hall id → true, once it has gone to it or through it
		}
		kind(x,y,z) { return KindOf[ this.g.get(x,y,z) ]; }
		// The room whose air holds block x,y,z, if any.
		roomHolding(x,y,z) {
			let at = this.roomAt[ ck(x,y) ];
			if( !at ) return null;
			for( let a of at ) if( z >= a.feet && z <= a.top ) return a.room;
			return null;
		}
		// The hall whose air (the 3 by 3 round a block of its line) holds block x,y,z, from 3 under its
		// floor there to 5 over it.
		hallHolding(x,y,z) {
			let list = this.held.get( ck(x,y) );
			if( list ) for( let q of list ) if( z >= q.feet-3 && z <= q.feet+5 ) return q.h;
			return null;
		}
		// The hall piece (js/hall.js) that built block x,y,z, its id, or null: its units and its
		// add-ons too (a stub's door and room, an alcove, a loggia), which hallHolding's units don't
		// cover (sewer 3: a stub's door left 2 over the river's water, its face not lined).
		pieceHolding(x,y,z) {
			let pieces = this.c.hallPieces;
			if( !pieces ) throw new Error( 'River.pieceHolding: the carving has no hallPieces (js/carve.js, buildHallPiece runs before the river)' );
			for( let id in pieces ) {
				let p = pieces[id].piece, a = p.at, lx = x-a.x, ly = y-a.y, lz = z-a.z;
				if( lx >= 0 && ly >= 0 && lz >= 0 && lx < p.w && ly < p.d && lz < p.h && p.mat[ (lx*p.d + ly)*p.h + lz ] != Mat.VOID ) return id;
			}
			return null;
		}
		// Whether x,y is far enough inside the grid for a step (its width and seal stay inside).
		inside(x,y) {
			let g = this.g, m = 5;
			return x >= g.x0+m && y >= g.y0+m && x < g.x0+g.sx-m && y < g.y0+g.sy-m;
		}

		// Where its surface lies at column x,y, wanting it at s, d deep: s, if its d blocks are rock
		// or water and so is the block under them; else, where they meet air (or a prop, a Notable,
		// a door, all standing in air), or rest on it (it would hang under a ceiling), the top of
		// what's under that air: it falls there. Null if that is too low in the grid.
		surface(x,y,s,d) {
			let g = this.g;
			for(;;) {
				if( s-d+1 <= g.z0+2 ) return null;
				let airAt = null;
				for( let z=s ; z>s-d ; --z ) {
					if( !this.holds(x,y,z) ) { airAt = z; break; }
				}
				if( airAt === null ) {
					if( this.holds(x,y,s-d) ) return s;
					airAt = s-d;
				}
				let z = airAt;
				while( z > g.z0+2 && !this.holds(x,y,z) ) z -= 1;
				s = z;
			}
		}
		// Whether its water may lie in block x,y,z, or rest on it: rock or water; or the chasm's air,
		// unless it drops into the chasm (it crosses in a trough, made when it's done: trough).
		holds(x,y,z) {
			let i = this.g.index(x,y,z), k = KindOf[ this.g.mat[i] ];
			if( k == Rock || k == Wet ) return true;
			return this.chasmMode != 'drop' && this.g.mat[i] == Mat.OPEN && this.g.cut[i] == this.chasmCut;
		}
		// Where it lands plunging down from s at x,y, d deep: through rock to the first air below,
		// within MaxPlunge, and on down to what's under that; null if there's none.
		plungeTo(x,y,s,d) {
			for( let z=s-1 ; z>=s-MaxPlunge ; --z ) {
				let k = this.kind(x,y,z);
				if( k == Wet && !this.stepOf[ this.g.index(x,y,z) ] ) return z;
				if( k != Rock && k != Wet ) return this.surface( x, y, z, d );
			}
			return null;
		}

		// ---------- its spring ----------

		// Its first room, high and watery, and its spring by it; its end, away from it. False if it
		// can't start (the dungeon has no river, and says so).
		spring() {
			let first = this.first;
			// Its way: its own, when it leads; else 60 to 90 degrees off the chasm's (Ken, 1 Dec
			// 2026: the two "often run the same way ... i dont really think this is desireable"),
			// whichever way along that runs further from the first room to the layout's edge. Its
			// end, EndOut beyond that edge.
			let m = first.mid, cw = this.c.rift ? this.c.rift.chosen.way : null, dx, dy;
			if( this.leads ) [dx,dy] = this.leads;
			else {
				let a = atan2( cw[1], cw[0] ) + this.rand.floatRange( Turn[0], Turn[1] ) * PI/180 * ( this.rand.intRange( 0, 2 ) ? 1 : -1 );
				dx = cos(a); dy = sin(a);
				if( this.out(-dx,-dy) > this.out(dx,dy) ) { dx = -dx; dy = -dy; }
				// Keeping clear of the chasm: the way along which it doesn't lie ahead, if one is.
				if( this.chasmMode == 'avoid' && this.meets( dx, dy ) ) {
					if( !this.meets( -dx, -dy ) && this.out( -dx, -dy ) >= AvoidRun ) { dx = -dx; dy = -dy; }
					else this.chasmMode = 'trough';
				}
			}
			if( cw ) {
				let turn = ( ( atan2(dy,dx) - atan2( cw[1], cw[0] ) ) * 180/PI % 180 + 180 ) % 180;
				this.turn = round( min( turn, 180-turn ) );	// between the two lines, 0..90
			}
			let far = this.out(dx,dy) + EndOut;
			this.endAt = { x: round( m.x + dx*far ), y: round( m.y + dy*far ) };
			this.endAt.s = this.lowest - 1 - this.rand.intRange( 0, 4 );
			this.step = 0;
			this.visited[ first.room.id ] = true;
			let F = first.floor;
			// A column of the room at its edge, and the way out of it there: the edge farthest from
			// its end, give or take, so it crosses the room toward it.
			let edges = [];
			for( let col of first.cols ) {
				for( let o of Compass ) {
					if( this.roomHolding( col.x+o.x, col.y+o.y, col.feet ) == first.room ) continue;
					edges.push( { col: col, o: o } );
				}
			}
			edges.sort( (a,b) => manhattan( b.col, this.endAt ) - manhattan( a.col, this.endAt ) );
			let edge = edges[ this.rand.intRange( 0, max( 1, floor( edges.length/3 ) ) ) ];
			let kind = this.springKind, d = this.rockD;
			if( kind == 'wall' || kind == 'floor' ) {
				// From the floor of its edge's column, where one stands there: a dais or raised floor's
				// top, not the room's floor under it (long 67: it sprang under a dais, hidden, and ran on
				// sealed from every room).
				let foot = edge.col.feet;
				let stub = kind == 'wall' ? 2 : 1;
				let x = edge.col.x + edge.o.x*(stub+1), y = edge.col.y + edge.o.y*(stub+1);
				let high = edge.col.top - foot;
				let sTop = kind == 'wall' && high > 3 ? foot - 1 + this.rand.intRange( 2, min( 7, high-1 ) ) : foot - 1;
				if( !this.startAt( x, y, sTop, d, { x: -edge.o.x, y: -edge.o.y } ) ) return false;
				this.walkTo( { x: edge.col.x, y: edge.col.y }, { low: foot-1 } );
				this.springMouth = [ edge.col.x, edge.col.y, foot ];	// where it comes into the room, to see it (js/sights.js)
			}
			else if( kind == 'ceiling' ) {
				// Over the room's ceiling where it's highest over its middle (a vault rises over its walls).
				let mid = first.mid, z = mid.feet;
				while( this.kind( mid.x, mid.y, z ) != Rock ) z += 1;
				if( !this.startAt( mid.x, mid.y, z + 1, 1, Compass[0], 1 ) ) return false;	// 1×1, as a fall from a ceiling is
				// Fallen already where one of its columns met air (a vault, the chasm): it's in the room.
				if( this.s >= z && !this.plunge() ) { this.none = 'its spring found no air under '+first.room.id+'\'s ceiling'; return false; }
				this.springMouth = [ mid.x, mid.y, mid.feet ];	// where it falls into the room, to see it (js/sights.js)
			}
			else {
				let out = this.rand.intRange( 3, 8 );
				let x = edge.col.x + edge.o.x*out, y = edge.col.y + edge.o.y*out;
				let top = F - 1 + this.rand.intRange( ShaftFall[0], ShaftFall[1]+1 ) + this.rand.intRange( 0, 4 );
				if( !this.startAt( x, y, top, d, { x: -edge.o.x, y: -edge.o.y } ) ) return false;
				this.drop( max( F - 1, top - this.rand.intRange( ShaftFall[0], ShaftFall[1]+1 ) ) );
				this.shaft = top - this.s;
				this.walkTo( { x: edge.col.x, y: edge.col.y }, { low: F-1 } );
				this.springMouth = [ edge.col.x, edge.col.y, edge.col.feet ];	// where it comes into the room, to see it (js/sights.js)
			}
			return true;
		}
		startAt(x,y,s,d,dir,w) {
			if( !this.inside(x,y) ) { this.none = 'its spring ('+x+','+y+') is outside the grid'; return false; }
			this.w = w || this.rockW; d = min( d, this.w );
			this.x = x; this.y = y; this.s = null; this.d = d;
			this.dir = dir; this.side = 1;
			let cols = this.columns( x, y, dir, this.w, this.side );
			let at = s;
			for( let [cx,cy] of cols ) {
				let a = this.surface( cx, cy, s, d );
				if( a === null ) { this.none = 'its spring ('+x+','+y+') is too low'; return false; }
				at = min( at, a );
			}
			this.commit( cols, at, d, null, Strength[this.w], true );
			this.s = at;
			this.source = { x: x, y: y, s: at };
			return true;
		}

		// ---------- its course ----------

		// From where its spring left it to its end, a sine wave either side of the straight way
		// there, growing from nothing and dying into its end (Ken, 1 Dec 2026). Now and then it
		// turns aside into a room or hall near it (aside), and then takes up its wave again from
		// where that left it. It keeps its level over most of it, but where it meets a space and
		// falls into it; over the rest it descends a block at a time to its end's level.
		run() {
			let E = this.endAt, s0 = this.s, g = this.g, m = 6;
			let amp = this.rand.floatRange( Amplitude[0], Amplitude[1] ) * ( this.rand.intRange( 0, 2 ) ? 1 : -1 );
			let wave = this.rand.floatRange( Wavelength[0], Wavelength[1] );
			this.wave = { amp: abs(amp), wave: wave };
			let whole = Math.hypot( E.x-this.x, E.y-this.y ) || 1;
			this.budget = round( whole*6 );
			let rest = AsideRest;
			// A wave from where it is to its end; after turning aside, a fresh one from where that
			// left it (Ken, 1 Dec 2026, option b), not back to the old one's line.
			let leg = () => {
				let S = { x: this.x, y: this.y }, L = Math.hypot( E.x-S.x, E.y-S.y ) || 1;
				return { S: S, L: L, ux: (E.x-S.x)/L, uy: (E.y-S.y)/L };
			};
			let w = leg();
			for( let t=Step ; ; t+=Step ) {
				let tt = min( t, w.L );
				if( rest-- <= 0 && tt < w.L - 2*Taper && this.rand.intRange( 0, 100 ) < Aside ) {
					let place = this.nearby( w.S, w.ux, w.uy, tt );
					if( place ) {
						this.aside( place, w.ux, w.uy );
						rest = AsideRest;
						w = leg(); t = Step; tt = min( t, w.L );
					}
				}
				let off = amp * sin( 2*PI*tt/wave ) * min( 1, tt/Taper, (w.L-tt)/Taper );
				let x = round( w.S.x + w.ux*tt - w.uy*off ), y = round( w.S.y + w.uy*tt + w.ux*off );
				x = max( g.x0+m, min( g.x0+g.sx-m-1, x ) ); y = max( g.y0+m, min( g.y0+g.sy-m-1, y ) );
				// How far along the whole it is: where its surface should be by now. It keeps its level
				// over most of it, then descends; a rimstone river's dams drop it as they go besides.
				let done = 1 - Math.hypot( E.x-x, E.y-y ) / whole;
				// A rimstone river drops at its dams, and only at the very end descends besides.
				let level = this.form == 'rimstone' ? RimLevel : Level;
				let low = done <= level ? this.s : round( s0 + (E.s - s0) * (done - level) / (1-level) );
				low = min( this.s, low );
				this.wantS = low;
				// A rimstone river, in rock, choosing dams: it turns at once to the cardinal way nearest
				// its way to its end, its winding stops, and it builds a straight run of dams that way
				// (Ken, 1 Dec 2026: "once dams are chosen, the river rapidly turns towards its most
				// appropriate cardinal direction"); then a fresh wave from where that left it.
				if( this.form == 'rimstone' && this.rand.intRange( 0, 100 ) < DamRun && this.inRock() && Math.hypot( E.x-this.x, E.y-this.y ) > 2*Taper ) {
					let k = round( atan2( E.y-this.y, E.x-this.x ) / (PI/2) );
					let o = Compass.find( c => c.x == round( cos(k*PI/2) ) && c.y == round( sin(k*PI/2) ) );
					if( this.damRun( o, E.s ) ) {
						w = leg(); t = 0;
						continue;
					}
				}
				let r = this.walkTo( { x: x, y: y }, { low: low, descend: low < this.s } );
				if( r != 'there' ) { this.ended = 'stopped short of its end ('+r+')'; return; }
				if( tt == w.L ) { this.ended = 'at its end'; return; }
			}
		}
		// A room or hall to turn aside into: not yet met, its floor no higher than its water, ahead
		// along its way (S, ux, uy, from tt), within AsideReach of where it is; the nearest of a few.
		nearby(S,ux,uy,tt) {
			let here = { x: this.x, y: this.y }, places = [];
			let ahead = (p) => (p.x-S.x)*ux + (p.y-S.y)*uy > tt - Step;
			for( let r of this.rooms ) {
				if( this.visited[ r.room.id ] || r.floor - 1 > this.s ) continue;
				if( r.room.id == this.c.story.entry.id ) continue;	// never turning aside into the origin (prepare)
				let near = null;
				for( let col of r.cols ) if( ahead(col) && ( !near || manhattan( here, col ) < manhattan( here, near ) ) ) near = col;
				if( near && manhattan( here, near ) <= AsideReach ) places.push( { id: r.room.id, room: r, at: near, d: manhattan( here, near ) } );
			}
			for( let h of this.halls ) {
				if( this.visited[ h.hall.id ] ) continue;
				h.line.forEach( (p,i) => {
					if( p.rise || ( h.line[i+1] && h.line[i+1].rise ) || p.feet - 1 > this.s ) return;
					let at = { x: p.x, y: p.y };
					if( !ahead(at) || manhattan( here, at ) > AsideReach ) return;
					let had = places.find( q => q.id == h.hall.id );
					if( !had || manhattan( here, at ) < had.d ) {
						if( had ) places.splice( places.indexOf(had), 1 );
						places.push( { id: h.hall.id, hall: h, i: i, at: at, floor: p.feet, d: manhattan( here, at ) } );
					}
				} );
			}
			if( !places.length ) return null;
			places.sort( (a,b) => a.d - b.d );
			return places[ this.rand.intRange( 0, min( 2, places.length ) ) ];
		}
		// Turned aside into a place: into it, then either along its geometry or across it (Ken, 1 Dec
		// 2026: "either I am currently aligning with room geometry, or I am trying to cross room
		// geometry"). In a room: straight across it from the side it came in by, or along that side,
		// a block in from its wall, to its end nearer its way on. In a hall: along it a few units,
		// the way its floor doesn't rise, or across it.
		aside(place,ux,uy) {
			this.visited[ place.id ] = true;
			let crossing = this.rand.intRange( 0, 2 ) == 1;
			let F = place.room ? place.room.floor : place.floor;
			let r = this.walkTo( place.at, { low: F-1 } );
			this.stats.asides.push( place.id+( crossing ? ' across' : ' along' )+( r == 'there' ? '' : ' ('+r+')' ) );
			if( r != 'there' ) return;
			if( place.room ) {
				let cols = place.room.cols, at = place.at;
				let x0 = min( ...cols.map( c => c.x ) ), x1 = max( ...cols.map( c => c.x ) );
				let y0 = min( ...cols.map( c => c.y ) ), y1 = max( ...cols.map( c => c.y ) );
				// The side it came in by: the room's box side nearest where it is.
				let sides = [ [ at.x-x0, 'x', x1 ], [ x1-at.x, 'x', x0 ], [ at.y-y0, 'y', y1 ], [ y1-at.y, 'y', y0 ] ];
				sides.sort( (a,b) => a[0] - b[0] );
				let [ , axis, far ] = sides[0];
				let to;
				if( crossing ) to = axis == 'x' ? { x: far, y: at.y } : { x: at.x, y: far };
				else {
					let inX = at.x + ( at.x - x0 <= x1 - at.x ? 1 : -1 ), inY = at.y + ( at.y - y0 <= y1 - at.y ? 1 : -1 );
					to = axis == 'x' ? { x: inX, y: uy >= 0 ? y1 : y0 } : { x: ux >= 0 ? x1 : x0, y: inY };
				}
				this.walkTo( to, { low: F-1 } );
				return;
			}
			let path = place.hall.line, i = place.i;	// its blocks (js/hall.js: 3 or more)
			let p = path[i], q = path[ i+1 ] || path[ i-1 ];
			if( crossing ) {
				let hx = q.x-p.x, hy = q.y-p.y;	// along the hall; across is (-hy, hx), the side away from where it came
				let side = ( this.x - p.x ) * -hy + ( this.y - p.y ) * hx > 0 ? -1 : 1;
				this.walkTo( { x: p.x - hy*side*4, y: p.y + hx*side*4 }, { low: F-1 } );
				return;
			}
			// Along it: the way that goes more along its way on, its floor not rising.
			// A stride of FollowStride blocks at a time, its floor the lowest it passes.
			let level = (j,k) => { let f = path[j].feet; for( let m=1 ; m<=FollowStride ; ++m ) if( path[j-k*m] ) f = min( f, path[j-k*m].feet ); return f; };
			let ways = [ 1, -1 ].filter( k => path[i+k*FollowStride] && level(i+k*FollowStride,k) <= p.feet );
			if( !ways.length ) return;
			let k = ways.length == 1 ? ways[0] : ( (path[i+1].x-p.x)*ux + (path[i+1].y-p.y)*uy >= 0 ? 1 : -1 );
			let n = this.rand.intRange( FollowStrides[0], FollowStrides[1]+1 ), side = this.rand.intRange( 0, 2 ) ? 1 : -1, went = 0;
			for( let j=i+k*FollowStride ; went < n && path[j] && level(j,k) - 1 <= this.s ; j += k*FollowStride, went += 1 ) {
				let a = path[j], b = path[j-k];
				let at = { x: a.x - (a.y-b.y)*side, y: a.y + (a.x-b.x)*side };	// beside the walkway, to one side
				if( this.walkTo( at, { low: level(j,k) - 1, side: -side } ) != 'there' ) break;
			}
			if( went ) this.stats.halls.push( place.id );
		}
		// Its water on toward at, a column at a time (4-connected, along the straightest line), till
		// it's there ('there'), can't step without meeting its own water ('blocked') or leaving the
		// grid ('edge'), or runs out of length ('length'). how: descend, it falls gradually, a block
		// at a time, to surface low by at, else it keeps its surface till it meets something.
		walkTo(at,how) {
			// The step that keeps closest to the line from where it set out, first.
			let x0 = this.x, y0 = this.y, s0 = this.s, low = how.low, total = manhattan( this, at ) || 1;
			while( this.x != at.x || this.y != at.y ) {
				if( this.stats.steps >= this.budget*1.5 ) return 'length';
				let ax = at.x - this.x, ay = at.y - this.y;
				let options = [];
				if( ax ) options.push( { x: sign(ax), y: 0 } );
				if( ay ) options.push( { x: 0, y: sign(ay) } );
				let off = (o) => abs( (at.x-x0)*(this.y+o.y-y0) - (at.y-y0)*(this.x+o.x-x0) );
				options.sort( (a,b) => off(a) - off(b) );
				let want = how.descend && low < s0 ? min( this.s, low + round( (s0 - low) * ( manhattan( this, at ) - 1 ) / total ) ) : this.s;
				let went = false;
				for( let o of options ) {
					if( this.tryStep( this.x+o.x, this.y+o.y, o, want, how ) ) { went = true; break; }
				}
				if( !went ) return this.inside( this.x+options[0].x, this.y+options[0].y ) ? 'blocked' : 'edge';
			}
			return 'there';
		}
		// The width and depth where its surface s at x,y meets: a room's groove, a hall's, or its tunnel.
		shape(x,y,s) {
			let above = s+1, k = this.kind(x,y,above);
			// Never deeper than it is wide (Ken, 1 Dec 2026: "depth is never greater than width").
			// Rock, or its own air over it, is its tunnel.
			if( k == Rock || this.stepOf[ this.g.index(x,y,above) ] ) return { w: this.rockW, d: min( this.rockD, this.rockW ), place: 'rock' };
			let room = this.roomHolding( x, y, above );
			if( room ) {
				let r = this.roomOf[room.id] || ( this.roomOf[room.id] = { w: this.pick( RoomWidth ), d: this.pick( RoomDepth ) } );
				return { w: r.w, d: min( r.d, r.w ), place: 'room', id: room.id };
			}
			let hall = this.hallHolding( x, y, above );
			let id = hall ? hall.hall.id : '?';
			let h = this.hallOf[id] || ( this.hallOf[id] = { w: this.pick( HallWidth ), d: this.pick( HallDepth ) } );
			return { w: h.w, d: min( h.d, h.w ), place: 'hall', id: hall ? id : null };
		}
		// The columns a step to x,y going o fills, w wide, its width growing to side.
		columns(x,y,o,w,side) {
			let px = -o.y, py = o.x;
			let offs = w == 1 ? [0] : w == 2 ? [ 0, side ] : [ -1, 0, 1 ];
			return offs.map( k => [ x + k*px, y + k*py ] );
		}
		// A step to x,y going o, its surface wanting to be at want: false if it would touch its own
		// water from more than Recent steps back (looping back on itself) or leave the grid.
		tryStep(x,y,o,want,how) {
			if( !this.inside(x,y) ) return false;
			if( this.rand.intRange( 0, 100 ) < RockReroll ) { this.rockW = this.pick( RockWidth ); this.rockD = this.pick( RockDepth ); }
			let sh = this.shape( x, y, want );
			let side = sh.place == 'hall' && how.side ? how.side : this.side;
			let cols = this.columns( x, y, o, sh.w, side );
			// Where its bed would rest on air (over a room's or hall's ceiling, which it falls
			// through), only one column falls (Ken, 1 Dec 2026: "waterfalls from ceilings are 1x1"):
			// this one if its middle falls, else those that don't.
			// Its surface found as deep as it was, so the one that falls finds the air it falls into: one
			// block deep, it would rest on the rock over that ceiling and creep over the room a block
			// high, too low to swim (ruined 91, deep 94, long 100).
			let through = ([cx,cy]) => { for( let z=want ; z>want-sh.d ; --z ) if( !this.holds(cx,cy,z) ) return false; return !this.holds(cx,cy,want-sh.d); };
			let deep = sh.d;
			if( cols.some( through ) ) {
				if( through( [x,y] ) ) { cols = [ [x,y] ]; sh = { w: 1, d: 1, place: sh.place, id: sh.id }; }
				else cols = cols.filter( c => !through(c) );
			}
			let s = want;
			for( let [cx,cy] of cols ) {
				let at = this.surface( cx, cy, s, deep );
				if( at === null ) return false;
				s = min( s, at );
			}
			// Its own water from long ago, round where this would fill, is a loop.
			let g = this.g, oldest = this.step - Recent;
			for( let [cx,cy] of cols ) {
				for( let z = s-sh.d-1 ; z <= this.s + 3 ; ++z ) {
					let t = this.stepOf[ g.index(cx,cy,z) ];
					if( t && t-1 < oldest ) return false;
				}
			}
			// Out of a room's or hall's groove into rock: its mouth, a block of air over its first
			// steps, so one swimming the groove fits into the tunnel (two blocks of room).
			// A dam stands only where its pool's surface would lie (before anything moves: else its
			// column was passed over, left rock, a gap in its course).
			if( how.dam && this.form == 'rimstone' && sh.place == 'rock' && s != this.s ) return false;
			if( sh.place == 'rock' && this.place && this.place != 'rock' ) this.mouth = 2;
			// Out of rock into a room's or hall's groove: its mouth that way, a block of air over its
			// last step in rock, so one swimming fits out of the tunnel into the groove and back (deep
			// 13: its tunnel ran under a hall's stair into the groove past it, with the stair's lowest
			// step over its water, the way between them a block high).
			if( sh.place != 'rock' && this.place == 'rock' && this.lastCols ) {
				for( let [cx,cy] of this.lastCols ) {
					let i = g.index( cx, cy, this.s+1 );
					if( KindOf[ g.mat[i] ] == Rock && !this.stepOf[i] ) this.fill( cx, cy, this.s+1, 0, true );
				}
			}
			// In a room or hall, the top of its water there: its mouth into rock opens up to over it.
			if( sh.place != 'rock' ) this.grooveTop = this.s === null ? s : max( s, this.s );
			this.place = sh.place;
			this.dir = o; this.w = sh.w; this.d = sh.d;
			if( sh.id ) this.visited[sh.id] = true;	// gone through: not one to go to again
			if( sh.place == 'room' && !this.stats.rooms.includes( sh.id ) ) this.stats.rooms.push( sh.id );
			if( sh.place == 'hall' && sh.w == 3 ) this.stats.flooded = 1;
			this.x = x; this.y = y;
			this.lastCols = cols;
			this.dammed = false;	// a step past a dam: its outlet (damRun)
			// A rimstone river, in rock: still water; a dam where its run of dams says (how.dam).
			if( this.form == 'rimstone' && sh.place == 'rock' ) {
				if( how.dam ) {
					this.dam( cols, s, sh.d );
					return true;
				}
				this.commit( cols, s, sh.d, this.s, 0, true );
				this.openMouth( cols, max( s, this.s ) );
				this.s = s;
				return true;
			}
			this.commit( cols, s, sh.d, this.s, sh.place == 'rock' ? Strength[sh.w] : Strength.groove, sh.place == 'rock' );
			this.openMouth( cols, max( s, this.s ) );
			this.s = s;
			return true;
		}
		// Its mouth's air: over top, the highest of its water in these columns (its surface or, where
		// the step falls, the top of its fall), up to over the top of its water in the room or hall it
		// left (grooveTop), so one swimming its groove there fits in. Else the way in was a block
		// high: crypt 5's groove fell a block as it went into rock, and its mouth lay over the fall's
		// foot, under water; cave 12's fell a block in the room, at its wall, and its mouth lay a
		// block under the room's floor.
		openMouth(cols,top) {
			if( !this.mouth ) return;
			this.mouth -= 1;
			let up = max( top, this.grooveTop === undefined ? top : this.grooveTop ) + 1;
			for( let [x,y] of cols ) {
				for( let z=top+1 ; z<=up ; ++z ) {
					let i = this.g.index( x, y, z );
					if( KindOf[ this.g.mat[i] ] == Rock && !this.stepOf[i] ) this.fill( x, y, z, 0, true );
				}
			}
		}
		// Whether it is in rock where it is, not in a room or hall: over its water rock, or its own air.
		inRock() {
			let i = this.g.index( this.x, this.y, this.s+1 );
			return this.g.mat[i] == Mat.VOID || !!this.stepOf[i];
		}
		// A straight run of rimstone pools the cardinal way o: each PoolLength blocks of still water,
		// then a dam across it, a few times; each dam drops toward want, its end's level, and no
		// lower. False if it couldn't make even one pool and dam (it went on as it could).
		damRun(o,want) {
			let pools = this.rand.intRange( DamRunPools[0], DamRunPools[1]+1 ), made = 0;
			// However the run ends, a dam it just built spills into the next pool's first step, straight
			// on (sewer 7: its run's last dam, the river turning aside after it, spilled into rock, and
			// the next pool lay beside the dam's foot, under its top).
			let done = () => {
				if( this.dammed ) this.tryStep( this.x+o.x, this.y+o.y, o, this.s, {} );
				return made > 0;
			};
			for( let p=0 ; p<pools ; ++p ) {
				let n = this.rand.intRange( PoolLength[0], PoolLength[1]+1 );
				for( let k=0 ; k<n ; ++k ) {
					if( this.stats.steps >= this.budget*1.5 ) return done();
					if( !this.tryStep( this.x+o.x, this.y+o.y, o, this.s, {} ) ) return done();
				}
				// The dam only in rock, its surface where the pool's is.
				let x = this.x+o.x, y = this.y+o.y;
				// Rock no one used over it (or its own air), three blocks up: room for its water sheet
				// and for one standing on it (Ken, 1 Dec 2026, of sewer 5: "a rimstone dam without
				// space above its head"); never in a room's or hall's floor.
				for( let z=this.s+1 ; z<=this.s+3 ; ++z ) {
					let i = this.g.index( x, y, z );
					if( this.g.mat[i] != Mat.VOID && !this.stepOf[i] ) return made > 0;
				}
				this.wantS = want;
				if( !this.tryStep( x, y, o, this.s, { dam: true } ) ) return done();
				made += 1;
			}
			this.stats.damRuns += 1;
			done();
			return true;
		}
		// A rimstone river's dam (Ken, 1 Dec 2026): calcite, one climbs it, across its way, up to its
		// pool's surface s, with a sheet of water an eighth of a block deep over its top, no current
		// in it; headroom over that. Past it, the next pool's surface is a block or two lower (none,
		// if it is as low as it should be by now: wantS), now and then 4 to 8, but never far below
		// the rooms' average floor. The ceiling past a drop comes down a block a step.
		dam(cols,s,d) {
			let g = this.g, st = this.stats;
			// How far past it the next pool's surface lies. None: no dam, only more pool, since the
			// water there is level (Ken, 1 Dec 2026: "if the river surface altitude is unchanged from
			// the prior, remove the prior. they dont really form in a horizontal line").
			let drop = 0, long = false;
			if( s > this.wantS ) {
				let far = this.rand.intRange( LongDrop[0], LongDrop[1]+1 );
				if( this.rand.intRange( 0, 100 ) < LongShare && s - far >= this.average - 1 - LongBelow && s - far >= this.wantS ) { drop = far; long = true; }
				else drop = min( s - this.wantS, this.rand.intRange( DamDrop[0], DamDrop[1]+1 ) );
			}
			// One climbs onto it from its pool and off it into the next, as the walk check and the body
			// do (Carving.swim, stepsFrom: two blocks of room): over its pool where it meets it, two
			// blocks of air; past it, rock no one used from under the next pool's surface to over its
			// sheet, so the next pool's air opens up beside the sheet. Else no dam, only more pool (long
			// 44, deep 18, short 64: the air over a pool stopped at a room's or hall's wall, or the next
			// pool's did, and its sheet led nowhere).
			if( drop ) {
				let c = this.c, o = this.dir, px = this.x-o.x, py = this.y-o.y, qx = this.x+o.x, qy = this.y+o.y;
				let ok = !c.solid( px, py, s+1 ) && !c.solid( px, py, s+2 ) && this.inside( qx, qy );
				for( let z=s-drop-1 ; ok && z<=s+3 ; ++z ) ok = g.get( qx, qy, z ) == Mat.VOID;
				if( !ok ) { drop = 0; long = false; st.damsRefused += 1; }
			}
			if( !drop ) {
				this.commit( cols, s, d, this.s, 0, true );
				return;
			}
			this.dammed = true;
			if( long ) st.longDrops += 1;
			this.step += 1;
			st.steps += 1;
			st.dams += 1;
			for( let [x,y] of cols ) {
				for( let z=s-d+1 ; z<=s ; ++z ) {
					let i = g.index(x,y,z), k = KindOf[ g.mat[i] ];
					if( k == Door || this.frame(i) ) continue;
					if( k == Prop || ( k == Air && g.mat[i] != Mat.OPEN ) ) this.take( x, y, z );
					if( !this.stepOf[i] ) this.opened.push( x, y, z );
					this.stepOf[i] = this.step + 1;
					g.mat[i] = Mat.CALCITE; g.flow[i] = 0; g.look[i] = 0;
					g.cut[i] = s+2; g.floor[i] = z;
				}
				let i = g.index(x,y,s+1);
				if( g.mat[i] == Mat.VOID || this.stepOf[i] ) {
					if( !this.stepOf[i] ) this.opened.push( x, y, s+1 );
					this.stepOf[i] = this.step + 1;
					g.mat[i] = Mat.SHEET; g.flow[i] = 0; g.look[i] = 0;
					g.cut[i] = s+2; g.floor[i] = s+1;
				}
			}
			this.air( cols, s+1, true );
			this.ceilingFrom = s + 1 + this.airH;
			this.s = s - drop;
		}
		// Plunges straight down where it is, through the rock under it, into the air beneath.
		// One column wide (Ken, 1 Dec 2026: "waterfalls from ceilings are 1x1, to make them read
		// properly").
		plunge() {
			let s = null;
			this.w = 1; this.d = 1;
			let cols = [ [ this.x, this.y ] ];
			for( let [cx,cy] of cols ) {
				let at = this.plungeTo( cx, cy, this.s, this.d );
				if( at === null ) return false;
				s = s === null ? at : min( s, at );
			}
			this.commit( cols, s, this.d, this.s, Strength.groove, false );
			this.s = s;
			this.stats.plunges += 1;
			return true;
		}
		// Falls straight down where it is, in rock, to surface s (its spring's shaft), or where it
		// meets air on the way.
		drop(s) {
			let cols = this.columns( this.x, this.y, this.dir, this.w, this.side );
			let at = s;
			for( let [cx,cy] of cols ) at = min( at, this.surface( cx, cy, s, this.d ) );
			this.commit( cols, at, this.d, this.s, Strength[this.w], true, Strength.shaft );
			this.s = at;
		}

		// ---------- the cut ----------

		// Its water in columns cols: d deep under surface s, flowing the way it goes; above that, up
		// to where it was (from), falling, till it meets a Notable or a door (it falls on things;
		// Ken, 1 Dec 2026: "who cares?"). Over a groove, a prop goes and a Notable sinks to its bed.
		// In rock, air over it as this river has it.
		commit(cols,s,d,from,strength,inRock,fallStrength) {
			let g = this.g, st = this.stats;
			this.step += 1;
			st.steps += 1;
			let flow = strength ? flowAlong( this.dir.x, this.dir.y, strength ) : 0;	// 0: still (a rimstone pool)
			let falls = from !== null && from > s;
			if( falls ) st.falls += 1;
			for( let [x,y] of cols ) {
				for( let z=s-d+1 ; z<=s ; ++z ) this.fill( x, y, z, flow );
				// What stood on the floor it took: a prop goes, a Notable sinks to its bed.
				let k = this.kind(x,y,s+1);
				if( k == Prop ) {
					this.take( x, y, s+1 );
					if( g.get(x,y,s+2) == Mat.BOWL_FLAME ) g.set( x, y, s+2, Mat.OPEN );
				}
				else if( k == Note ) {
					let i = g.index(x,y,s+1), bed = g.index(x,y,s-d+1);
					g.mat[bed] = g.mat[i]; g.flow[bed] = 0;
					g.mat[i] = Mat.OPEN;
					st.sunk += 1;
				}
				// Its fall, from where it was down: onto a Notable or a door it stops; into a column or
				// pilaster it eats 20 to 80% of the way down, and spills off it there (Ken, 1 Dec 2026).
				if( falls ) {
					let pillarTo = null;
					for( let z=from ; z>s ; --z ) {
						let m = g.get(x,y,z), kz = KindOf[m];
						if( kz == Note || kz == Door || this.frame( g.index(x,y,z) ) ) break;
						if( m == Mat.COLUMN || m == Mat.CAPITAL ) {
							if( pillarTo === null ) {
								let b = z;
								while( b-1 > s && ( g.get(x,y,b-1) == Mat.COLUMN || g.get(x,y,b-1) == Mat.CAPITAL ) ) b -= 1;
								this.stats.pillars += 1;
								pillarTo = z - round( this.rand.floatRange( PillarEaten[0], PillarEaten[1] ) * (z-b+1) );
							}
							if( z <= pillarTo ) break;
						}
						this.fill( x, y, z, flowDown( fallStrength || Strength.fall ) );
					}
				}
			}
			this.air( cols, s, inRock );
		}
		take(x,y,z) {
			let g = this.g, m = g.get(x,y,z);
			if( Lights.includes(m) ) { if( m != Mat.BOWL_FLAME ) this.stats.lightsLost += 1; }
			else this.stats.propsTaken += 1;
			g.set( x, y, z, Mat.OPEN );
		}
		// Block x,y,z its water, flowing so, or air (air); whatever was there goes, but a door or a doorway's frame.
		fill(x,y,z,flow,air) {
			let g = this.g, i = g.index(x,y,z), m = g.mat[i], k = KindOf[m];
			if( k == Door || this.frame(i) || this.sill.has(i) ) return;
			if( k == Air && m != Mat.OPEN || k == Prop ) this.take( x, y, z );
			if( m == Mat.OPEN && g.cut[i] == this.chasmCut && !this.stepOf[i] && !air && this.chasmMode != 'drop' && !( flow & 128 ) ) this.troughs.push( x, y, z );
			if( !this.stepOf[i] ) { this.opened.push( x, y, z ); if( !air ) this.stats.water += 1; }
			this.stepOf[i] = this.step + 1;
			g.mat[i] = air ? Mat.OPEN : Mat.WATER;
			// The overview cuts what's beside it from a block over its surface up, to show it from
			// above, and leaves a dam beside it whole.
			g.cut[i] = ( this.s === null ? z : min( z, this.s ) ) + 1;
			g.floor[i] = z;
			g.look[i] = 0;	// the theme's own blocks, as a hall's (Carving.looks[0])
			g.flow[i] = air ? 0 : flow;
		}
		// Air over its water in rock, as this river has it: a pocket only where a breath runs out (none);
		// a pocket every so far; all along;
		// all along with a shore beside, a block of rock to stand on at the water. Only in rock no
		// one used, so it never opens into anything.
		air(cols,s,inRock) {
			if( !inRock || !this.airH ) return;
			let g = this.g, h = this.airH;
			let every = PocketEvery[ this.kindOfAir ];
			if( every ) {
				if( !this.nextPocket ) this.nextPocket = this.step + this.rand.intRange( every[0], every[1]+1 );
				if( this.step < this.nextPocket ) return;
				this.nextPocket = this.step + this.rand.intRange( every[0], every[1]+1 );
				this.stats.pockets += 1;
			}
			// Up from its surface to its headroom (or the ceiling coming down past a dam: ceilingFrom,
			// none till its first dam), till it meets anything not rock no one used; true if it opened
			// any. (It was "ceilingFrom || 0": with no dam, every column's air rose to z 0, sewer 39's
			// shore 7 blocks up into a room's groove, a pit one fell into and never left.)
			let top = this.ceilingFrom === undefined ? s+h : max( s+h, this.ceilingFrom );
			if( this.ceilingFrom !== undefined ) this.ceilingFrom -= 1;
			let open = (x,y) => {
				let any = false;
				for( let z=s+1 ; z<=top ; ++z ) {
					let i = g.index(x,y,z);
					if( this.stepOf[i] ) { any = true; continue; }
					if( g.mat[i] != Mat.VOID ) break;
					this.fill( x, y, z, 0, true );
					any = true;
				}
				return any;
			};
			let ok = cols.map( ([x,y]) => open(x,y) );
			if( this.kindOfAir != 'shores' || !ok.some( o => o ) ) return;
			// The shore: a block on, past its water at the side it grows to, rock to stand on at its
			// surface; only where its water there has two blocks of room over it, so one steps off the
			// shore into it and climbs out onto it (sewer 39: the water's air stopped at a room's wall,
			// its shore opened beside it, and one on the shore was walled off from the water).
			let [x,y] = cols[ cols.length-1 ], px = -this.dir.y*this.side, py = this.dir.x*this.side;
			let room = !this.c.solid( x, y, s+1 ) && !this.c.solid( x, y, s+2 );
			if( room && g.get( x+px, y+py, s ) == Mat.VOID && open( x+px, y+py ) ) this.shoreRun = ( this.shoreRun || 0 ) + 1;
			else if( this.shoreRun ) { this.stats.shores += 1; this.shoreRun = 0; }
		}

		// Its end: a still pool where it stopped, and its seal.
		finish() {
			let g = this.g, pool = [];
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) pool.push( [ this.x+dx, this.y+dy ] );
			let s = this.s;
			for( let [x,y] of pool ) {
				let a = this.surface( x, y, s, this.d );
				if( a !== null ) s = min( s, a );
			}
			this.commit( pool, s, this.d, this.s, 1, true );
			for( let [x,y] of pool ) for( let z=s-this.d+1 ; z<=s ; ++z ) { let i = g.index(x,y,z); if( g.mat[i] == Mat.WATER ) g.flow[i] = 0; }
			if( this.shoreRun ) this.stats.shores += 1;
			this.end = { x: this.x, y: this.y, s: s, pool: pool };
			// RV round its end, if there's room for it; else just its teleporter, at its end (Ken,
			// 1 Dec 2026: "if this happens, just put the teleporter at rivers end").
			let rv = this.planVault();
			if( rv ) this.cutVault( rv );
			else this.teleportAtEnd();
			this.trough();
			this.seal();
			if( rv ) this.furnish( rv );
		}
		// Its teleporter over its end's pool: two blocks over its surface, one rises into it. Never
		// in a doorway (short 4, 4 Dec 2026: it ended in a spur room's doorway and filled it): its
		// end's column, else the pool's nearest that isn't one.
		teleportAtEnd() {
			let g = this.g, { s, pool } = this.end;
			let doorway = new Set();
			for( let d of this.c.doorways ) for( let [cx,cy] of d.cols ) doorway.add( ck(cx,cy) );
			let at = pool.slice().sort( (p,q) => abs(p[0]-this.end.x)+abs(p[1]-this.end.y) - abs(q[0]-this.end.x)-abs(q[1]-this.end.y) ).find( ([px,py]) => !doorway.has( ck(px,py) ) );
			if( !at ) throw new Error( 'River: its end\'s pool at ('+ck(this.end.x,this.end.y)+') is all doorway, nowhere for its teleporter' );
			let [x,y] = at;
			for( let z=s+1 ; z<=s+2 ; ++z ) {
				let i = g.index(x,y,z), k = KindOf[ g.mat[i] ];
				if( k == Door || k == Note ) throw new Error( 'River: its teleporter at ('+bk(x,y,z)+') would replace a '+MatName[ g.mat[i] ] );
				if( k == Prop || ( k == Air && g.mat[i] != Mat.OPEN ) ) this.take( x, y, z );
				if( !this.stepOf[i] && !isOpen( g.mat[i] ) ) this.opened.push( x, y, z );
				this.stepOf[i] = this.step + 1;
				g.mat[i] = Mat.TELEPORT; g.flow[i] = 0; g.look[i] = 0; g.cut[i] = s+1; g.floor[i] = z;
			}
			this.teleport = [ x, y, s+1 ];
			this.waypoints = [ { at: [ x, y, s+1 ], what: 'the river\'s end' } ];
		}

		// ---------- its end, RV, and its teleporter home ----------

		// RV (Ken, 1 Dec 2026, c1: "RV should clearly be built after the river is made, when the
		// river is far enough from the rest of the dungeon"; its way back a teleporter, not HR): a box
		// VaultWide blocks square round its end, VaultHigh high, its floor a block over its end's
		// surface (its pool sunk in it), measured in blocks (u2, 3 Dec 2026; it was 3 by 3 units). Null,
		// and why in noVault, if any of it isn't rock no one used or comes within a block of another space.
		// Centred on its end, or VaultShift blocks off it each way (its end still in it), whichever first is clear.
		planVault() {
			let half = floor( VaultWide/2 );
			let floorZ = this.end.s+1, topZ = floorZ + VaultHigh - 1;
			for( let [ox,oy] of [ [0,0], [1,0], [-1,0], [0,1], [0,-1], [1,1], [1,-1], [-1,1], [-1,-1] ] ) {
				let cx = this.end.x + ox*VaultShift, cy = this.end.y + oy*VaultShift;
				let rv = { x0: cx-half, y0: cy-half, x1: cx-half+VaultWide-1, y1: cy-half+VaultWide-1, floorZ: floorZ, topZ: topZ, mid: [ cx, cy ] };
				let why = this.vaultClear( rv );
				if( !why ) return rv;
				if( !this.noVault ) this.noVault = 'RV round its end: '+why;
			}
			return null;
		}
		// Why RV's box rv can't be opened (null if it can): a block in it that isn't rock no one used
		// or its river's, or open space within a block of it that isn't its river's.
		vaultClear(rv) {
			let g = this.g;
			if( rv.x0-1 <= g.x0 || rv.y0-1 <= g.y0 || rv.floorZ-1 <= g.z0 || rv.x1+1 >= g.x0+g.sx-1 || rv.y1+1 >= g.y0+g.sy-1 || rv.topZ+1 >= g.z0+g.sz-1 ) return 'the grid\'s edge';
			for( let x=rv.x0-1 ; x<=rv.x1+1 ; ++x ) for( let y=rv.y0-1 ; y<=rv.y1+1 ; ++y ) for( let z=rv.floorZ-1 ; z<=rv.topZ+1 ; ++z ) {
				let i = g.index(x,y,z), m = g.mat[i];
				if( m == Mat.VOID || this.stepOf[i] ) continue;	// rock no one used, or its river, at RV
				let inside = x >= rv.x0 && x <= rv.x1 && y >= rv.y0 && y <= rv.y1 && z >= rv.floorZ && z <= rv.topZ;
				if( inside ) return MatName[m]+' at ('+bk(x,y,z)+')';
				if( isOpen(m) || KindOf[m] != Rock ) return 'open space beside it at ('+bk(x,y,z)+')';	// air, or anything standing in it
			}
			return null;
		}
		// RV opened: its footprint from its floor to its top.
		cutVault(rv) {
			let g = this.g;
			for( let x=rv.x0 ; x<=rv.x1 ; ++x ) for( let y=rv.y0 ; y<=rv.y1 ; ++y ) for( let z=rv.floorZ ; z<=rv.topZ ; ++z ) {
				let i = g.index(x,y,z);
				if( isOpen( g.mat[i] ) && this.stepOf[i] ) continue;	// its river's, kept
				g.mat[i] = Mat.OPEN; g.flow[i] = 0;
				g.cut[i] = rv.floorZ+2; g.floor[i] = rv.floorZ; g.look[i] = 0;
				this.opened.push( x, y, z );
			}
		}
		// After the seal: RV's chest, its teleporter, its lights; the walk check's waypoint.
		furnish(rv) {
			let g = this.g, c = this.c, st = this.stats;
			// RV's chest, on its floor in the corner farthest from its water with somewhere to stand
			// beside it; two lights on its walls.
			let floorZ = rv.floorZ, best = null;
			for( let x=rv.x0 ; x<=rv.x1 ; ++x ) for( let y=rv.y0 ; y<=rv.y1 ; ++y ) {
				if( g.get(x,y,floorZ) != Mat.OPEN || KindOf[ g.get(x,y,floorZ-1) ] != Rock ) continue;
				if( !Compass.some( o => c.standable( x+o.x, y+o.y, floorZ ) ) ) continue;	// none could reach it
				let d = abs( x - this.end.x ) + abs( y - this.end.y );
				if( !best || d > best.d ) best = { x: x, y: y, d: d };
			}
			if( !best ) throw new Error( 'River: RV has no floor for its chest' );
			g.set( best.x, best.y, floorZ, Mat.CHEST );
			// Its teleporter, one way to the spawn (Ken, 1 Dec 2026): a column two blocks high on
			// its floor, across from its chest, in the middle of the far side.
			let tele = null;
			for( let x=rv.x0 ; x<=rv.x1 ; ++x ) for( let y=rv.y0 ; y<=rv.y1 ; ++y ) {
				if( g.get(x,y,floorZ) != Mat.OPEN || g.get(x,y,floorZ+1) != Mat.OPEN || KindOf[ g.get(x,y,floorZ-1) ] != Rock ) continue;
				let d = abs( x - best.x ) + abs( y - best.y ) + abs( x - rv.mid[0] ) * -0.5 + abs( y - rv.mid[1] ) * -0.5;
				if( !tele || d > tele.d ) tele = { x: x, y: y, d: d };
			}
			if( !tele ) throw new Error( 'River: RV has no floor for its teleporter' );
			for( let z=floorZ ; z<=floorZ+1 ; ++z ) g.set( tele.x, tele.y, z, Mat.TELEPORT );
			this.teleport = [ tele.x, tele.y, floorZ ];
			let lit = 0;
			for( let [x,y] of [ [ rv.mid[0], rv.y0 ], [ rv.mid[0], rv.y1 ], [ rv.x0, rv.mid[1] ], [ rv.x1, rv.mid[1] ] ] ) {	// the middle of each wall
				if( lit == 2 || g.get( x, y, floorZ+2 ) != Mat.OPEN ) continue;
				g.set( x, y, floorZ+2, Mat.FONT_LARGE );
				lit += 1;
			}
			// Its waypoint: beside its chest.
			let stand = null;
			for( let o of Compass ) if( !stand && c.standable( best.x+o.x, best.y+o.y, floorZ ) ) stand = [ best.x+o.x, best.y+o.y, floorZ ];
			if( !stand ) throw new Error( 'River: nowhere to stand beside RV\'s chest' );
			this.waypoints = [ { at: stand, what: 'RV' } ];
			st.rv = { at: [ rv.mid[0], rv.mid[1], rv.floorZ ] };
		}
		// Where its water crossed the chasm's air: climbing stone under it and beside it, the
		// trough, so the water stays and one can climb past it; open above.
		trough() {
			let g = this.g, t = this.troughs;
			for( let k=0 ; k<t.length ; k+=3 ) {
				let x = t[k], y = t[k+1], z = t[k+2];
				for( let [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,-1]] ) {
					let i = g.index( x+dx, y+dy, z+dz );
					if( this.stepOf[i] || !isOpen( g.mat[i] ) ) continue;
					g.mat[i] = Mat.CLIMB; g.look[i] = 0;
					this.stats.trough += 1;
				}
			}
		}
		// Its seal, as Carving.seal: rock beside what it filled or opened becomes wall, floor or ceiling.
		seal() {
			let g = this.g, o = this.opened, mat = g.mat;
			for( let k=0 ; k<o.length ; k+=3 ) {
				let x = o[k], y = o[k+1], z = o[k+2];
				if( x <= g.x0 || y <= g.y0 || z <= g.z0 || x >= g.x0+g.sx-1 || y >= g.y0+g.sy-1 || z >= g.z0+g.sz-1 ) throw new Error( 'River: water at ('+bk(x,y,z)+') reaches the edge of the grid' );
				let look = g.look[ g.index(x,y,z) ];
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let n = g.index( x+dx, y+dy, z+dz );
					if( mat[n] != Mat.VOID ) continue;
					mat[n] = isOpen( g.get(x+dx,y+dy,z+dz+1) ) ? Mat.FLOOR : isOpen( g.get(x+dx,y+dy,z+dz-1) ) ? Mat.CEILING : Mat.WALL;
					g.look[n] = look;
				}
			}
			this.line();
		}
		// Where its cut left a drop of 2 or more under a place to stand in a room or hall, a face one
		// can't step up, the face lined with calcite, which one climbs (Ken, 2 Dec 2026, f3a): one
		// block deep, on the solid face beside its open space, from the lower place (where one
		// stands, or the air over its water) up to the higher one. Else one drops in from above (a
		// stair's foot its groove cut away) and never gets back up. Only where the river made the
		// drop: there was a place to stand a block below that top before it came (before), so a
		// balcony's edge or a pit's stays as it was. It opens and fills nothing.
		line() {
			let g = this.g, c = this.c, o = this.opened, before = this.before;
			// First, under a step or a floor it left hanging (Ken, 2 Dec 2026: "r1 a"): a block of
			// its air that was part of a room or hall before it came (not rock no one used: its
			// tunnels' air stays), under a solid block with a place to stand on it in a room or hall,
			// over its own water or air, a pocket in a face (below), put back as
			// calcite, so the face over its water is whole, to line (ruined 11: its mouth took the
			// block under a stair's lowest step). Its water stays: under a raised floor it flows on hidden.
			for( let k=0 ; k<o.length ; k+=3 ) {
				let x = o[k], y = o[k+1], z = o[k+2], i = g.index(x,y,z), under = g.index(x,y,z-1);
				if( g.mat[i] != Mat.OPEN || before[i] == Mat.VOID || !solidMat( before[i] ) || !this.stepOf[under] || !isOpen( g.mat[under] ) ) continue;
				if( !c.solid( x, y, z+1 ) || !c.standable( x, y, z+2 ) ) continue;
				// Only a pocket in a face: open beside it from here up past the step, where one climbs
				// it, and solid behind it, across from that; not a way on (cave 8: its tunnel under a
				// raised floor, the way to RV).
				if( !Compass.some( d => !c.solid( x+d.x, y+d.y, z ) && !c.solid( x+d.x, y+d.y, z+1 ) && !c.solid( x+d.x, y+d.y, z+2 ) && c.solid( x-d.x, y-d.y, z ) ) ) continue;
				if( !this.roomHolding( x, y, z+2 ) && !this.hallHolding( x, y, z+2 ) && !this.pieceHolding( x, y, z+2 ) ) continue;
				g.mat[i] = Mat.CALCITE; g.flow[i] = 0; g.look[i] = 0;
				this.stats.restored += 1;
			}
			let cols = {};	// each column it opened → [ x, y, lowest z, highest z ] (an object, from when Flogue's js/map.js, since removed, took the name Map in the page)
			for( let k=0 ; k<o.length ; k+=3 ) {
				let key = (o[k]-g.x0)*g.sy + (o[k+1]-g.y0), col = cols[key];
				if( !col ) cols[key] = [ o[k], o[k+1], o[k+2], o[k+2] ];
				else { col[2] = min( col[2], o[k+2] ); col[3] = max( col[3], o[k+2] ); }
			}
			for( let [ x, y, z0, z1 ] of Object.values( cols ) ) {
				for( let d of Compass ) {
					let nx = x+d.x, ny = y+d.y;
					// zt: a place to stand beside it, its block two under it opened by the river.
					for( let zt=z0+2 ; zt<=z1+2 ; ++zt ) {
						if( !c.standable( nx, ny, zt ) || c.solid( x, y, zt ) || c.solid( x, y, zt-1 ) ) continue;
						let i2 = g.index( x, y, zt-2 );
						if( !this.stepOf[i2] || !solidMat( before[i2] ) ) continue;
						if( !this.roomHolding( nx, ny, zt ) && !this.hallHolding( nx, ny, zt ) && !this.pieceHolding( nx, ny, zt ) ) continue;
						// The lower place: down its column, where one stands, or water one floats in (a
						// fall carries one on down, to its foot).
						let low = null, wet = false;
						for( let z=zt-1 ; z>g.z0 ; --z ) {
							if( c.solid( x, y, z ) ) break;
							let i = g.index( x, y, z );
							if( g.mat[i] == Mat.WATER && ( !( g.flow[i] & 128 ) || c.solid( x, y, z-1 ) ) ) { low = z; wet = true; break; }
							if( g.mat[i] != Mat.WATER && c.standable( x, y, z ) ) { low = z; break; }
						}
						if( low === null || zt - low < 2 ) continue;	// one steps up a block, or climbs out of water a block up
						let from = wet ? low+1 : low, ok = true;
						for( let z=from ; z<zt && ok ; ++z ) {
							let i = g.index( nx, ny, z );
							ok = c.solid( nx, ny, z ) && ( g.mat[i] == Mat.CALCITE || ( KindOf[ g.mat[i] ] == Rock && !this.frame(i) ) );
						}
						if( !ok ) { this.stats.unlined += 1; continue; }
						let any = false;
						for( let z=from ; z<zt ; ++z ) {
							let i = g.index( nx, ny, z );
							if( c.climbable( nx, ny, z ) ) continue;
							g.mat[i] = Mat.CALCITE; g.flow[i] = 0; g.look[i] = 0;
							this.stats.lined += 1;
							any = true;
						}
						if( any ) this.stats.faces += 1;
					}
				}
			}
		}

		// One line for the tools and the console: how it springs, where it goes, how it ends.
		summary() {
			if( this.none ) return 'NONE ('+this.none+')';
			let s = this.stats;
			let spring = this.springKind == 'shaft' ? 'a '+this.shaft+'-block shaft' : this.springKind;
			let end = s.rv ? 'RV at ('+s.rv.at.join(',')+') with its teleporter' : 'no RV, a teleporter at its end ('+this.noVault+')';
			return end+'; '+this.form+( this.form == 'rimstone' ? ' ('+s.dams+' dams in '+s.damRuns+' runs, '+s.longDrops+' long drops'+( s.damsRefused ? ', '+s.damsRefused+' refused for want of room to climb on and off' : '' )+')' : '' )+', '+spring+' of '+this.first.room.id+', '+( !this.hasChasm ? 'no chasm' : ( this.leads ? 'leading the chasm' : 'led by the chasm' )+', '+this.turn+'° off it' )+', waving '+round(this.wave.amp)+' every '+round(this.wave.wave)+( this.hasChasm ? ', chasm: '+this.chasmMode : '' )+( s.trough ? ' ('+s.trough+' blocks of trough)' : '' )+', air '+this.kindOfAir+', '+s.asides.length+' asides, '+s.rooms.length+' rooms'+( s.flooded ? ', a hall flooded' : '' )+', '+s.falls+' falls'+( s.pillars ? ' ('+s.pillars+' into pillars)' : '' )+', '+s.steps+' steps, '+this.ended;
		}
		text() {
			if( this.none ) return 'river: NONE ('+this.none+')';
			let s = this.stats;
			return 'river: springs from '+this.summary()+'; turned aside into '+( s.asides.join(', ') || 'nothing' )+'; through rooms '+( s.rooms.join(', ') || 'none' )+'; '+s.water+' blocks of water, '+s.plunges+' plunges, '+s.pockets+' pockets, '+s.shores+' shores, '+s.sunk+' Notables sunk, '+s.propsTaken+' props and '+s.lightsLost+' lights taken; '+s.faces+' faces lined with '+s.lined+' blocks of calcite'+( s.unlined ? ' ('+s.unlined+' not: open under them, or a door or its frame in them)' : '' )+( s.restored ? ', '+s.restored+' blocks put back under steps or floors it left hanging' : '' );
		}
	}
	River.flowOf = flowOf;

	return {
		River: River,
	};
});
