Module.add('massive',function() {

	// The blueprint, "blu" (Ken, 2 Dec 2026; design.md, Blueprint): a planning stage that builds
	// each mass of a dungeon (a district, a stair, a ramp, a room) complete in its own local grid,
	// places it by a transform (position, quarter turns, height) chosen so its connections meet,
	// and only then composes them. A world block resolves to the piece that owns it (resolve); for
	// speed the composition is flattened once into the Carving's BlockGrid (js/carve.js), which the
	// walk check, the light and the drawing read as they read any dungeon.
	//
	// The first Organizer (FrameTypes, archy.md) built is the Massive: a hollow entered high. Ken,
	// 2 Dec 2026: "stop pre-allocating a giant space. the walls should wrap the districts ... shrink
	// wrap the damn thing. and yes the hub or main level should be a district ... it should not be
	// gigantic. everything should cluster around the hub." So nothing is sized first: the hub (the
	// main level; x20: "the hub needs to be bigger. potentially much bigger") is placed, the other
	// masses cluster round it, only each one's access meeting it (x20: "only the access ... no districts
	// should not be allowed to hang off of another district"): a raised district beyond its stair up,
	// the water beyond its stair down, the rising platforms' low end, the entry's descent (in the
	// wall, outside it or over the hub's edge, a ramp or stairs, laid back from its foot: x22, x24), packed as tight as they go (cluster);
	// the plan is only their bounds and a few blocks more; and the hollow's wall is drawn round the
	// cluster close (wrap): a little walking space off the hub's free sides, and every other column
	// the wall leaves open taken by the mass nearest it, so the outer districts meet the wall
	// because they are outer, and there is no empty floor and no canyon.
	//
	// Built by its organizer (js/organizeMassive.js, MassiveOrganizer extends Massive), composed (js/compose.js):
	//   let blu = Compose.area( { organizer: 'massive', areaKind: 'crypt', seed: N } ).organizer;	// throws if its walk check fails
	//   blu.carving: a Carving the game plays (index.html?frame=massive&seed=N&plan=crypt)
	//   node tools/massive.js <seed...> prints them, with their plans.
	//
	// Coordinates are the carving's blocks: the plan's floor is x 0..W-1, y 0..D-1; the entry's feet
	// are at z 0 (dungeon level 0), everything else below.

	let { Mat, MatName, bk, Piece } = CarveParts;

	let Band = 2;		// blocks of rock round the plan, for the seal
	let Pad = 4;		// blocks between the cluster's bounds and the plan's edge: room for the wrap's bulges
	// Ken, 2 Dec 2026: "if there are two raised areas with a gap of two or three or four between them
	// that ends up being a canyon that's just not right." Raised masses (a raised district, its stair,
	// the strip, the ramp) touch, or leave at least Gap blocks between them.
	let Gap = 6;
	let Reserve = 8;	// rows of rock kept behind the entry's ramp, for the entry's tunnel and the side room
	let Headroom = 3;	// open blocks over the highest feet (the entry's) where the ceiling meets the wall
	// The wrap: the cluster's footprint blurred (a box of Blur each way, twice) and cut at Threshold,
	// wobbled by a coarse noise up to Wobble either way: a block or two off straight sides, rounded
	// round corners, the notches between masses filled.
	let Blur = 2, Threshold = 0.3, Wobble = 0.12;
	// The pieces' looks (Carving.looks): worked stone, the shell's rough rock, the ossuary's fine floor.
	let Worked = 0, Rough = 1, Fine = 2;

	// A miss: this try's sizes don't fit; the next try rolls new ones. Anything else thrown is a bug.
	class LayoutMiss extends Error {}

	let mod = (a,n) => ((a % n) + n) % n;
	// The turns that face a piece's front (its local y = 0 side) toward (dx,dy).
	let faceTurns = (dx,dy) => dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3;
	// The hub's sides, S E N W: the way out of it from each.
	let Out = [ [0,-1], [1,0], [0,1], [-1,0] ];
	// Whether a and b come within m of each other (m 0: they overlap; touching is not).
	let overlaps = (a,b,m) => a.x < b.x+b.w+m && b.x < a.x+a.w+m && a.y < b.y+b.h+m && b.y < a.y+a.h+m;

	// A mass built in isolation (Piece, js/carve.js: its own grid, its marks, its transform into the
	// Massive), shared with the ordinary dungeons' rooms (RoomPiece), so it lives where both can reach it.

	class Massive {
		constructor(seed,plan) {
			if( !Number.isInteger(seed) ) throw new Error( 'Massive: the seed must be a whole number, not '+seed );
			if( !CarvePalettes[plan] ) throw new Error( 'Massive: no theme '+plan+' in CarvePalettes (js/carve.js): '+Object.keys(CarvePalettes).join(', ') );
			Object.assign( this, { seed: seed, plan: plan, organizer: 'massive' } );
		}
		rng(...parts) {
			let g = new Random.PseudoGenerator();
			g.seed( mixSeed( this.seed, this.organizer, ...parts ) );
			return g;
		}

		// ---------- the layout: sizes, heights, the cluster, the wrap ----------

		lay(k) {
			let r = this.rng( 'layout', k );
			// The hub 8 to 14 below the entry (Ken, 2 Dec 2026: "the descending ramp also need to be
			// moderated"), the water's floor 1 to 4 below that (Ken: the sunken district "might descend
			// between 1 and 4 blocks as well"). M: the entry ramp's landing, half way down.
			let E = 0, H = E - r.intRange( 8, 15 ), F = H - r.intRange( 1, 5 ), half = Math.floor( (E-H)/2 ), M = E - half;
			Object.assign( this, { E: E, H: H, F: F, M: M, rand: r } );
			// Which districts: the hub and the water always, and at least two of the other three.
			let want = { puzzle: r.chance100(80), ossuary: r.chance100(80), strip: r.chance100(70) };
			for( let name of [ 'puzzle', 'ossuary', 'strip' ] ) if( Object.values(want).filter( v => v ).length < 2 ) want[name] = true;
			let d = this.districts = {};
			// The hub (Ken: "it might have content in it or it might just be a hub. but it should not be
			// gigantic"; then, x20: "the hub needs to be bigger. potentially much bigger"): two in five much bigger.
			let big = r.chance100(40);
			d.main = { name: 'main', w: big ? r.intRange( 30, 42 ) : r.intRange( 20, 30 ), d: big ? r.intRange( 22, 31 ) : r.intRange( 15, 22 ), feet: H, big: big };
			// Raised districts stand 1 to 4 above the hub (Ken, 2 Dec 2026: "the risen districts should
			// rise 1 to 4 blocks. 5 and up just looks silly"); the strip a block a platform.
			if( want.puzzle ) d.puzzle = { name: 'puzzle', w: r.intRange( 12, 16 ), d: r.intRange( 10, 14 ), rise: r.intRange( 1, 5 ), stairWidth: 5 };
			// The ossuary is walled (its bone walls): nothing of it juts beyond them (wrap).
			if( want.ossuary ) d.ossuary = { name: 'ossuary', w: r.intRange( 10, 14 ), d: r.intRange( 10, 13 ), rise: r.intRange( 1, 5 ), stairWidth: 3, walled: true };
			for( let name of [ 'puzzle', 'ossuary' ] ) if( d[name] ) d[name].feet = H + d[name].rise;
			if( want.strip ) {
				let n = r.intRange( 2, Math.min( 4, Math.floor( d.main.w/6 ) ) + 1 );
				d.strip = { name: 'strip', platforms: n, w: 6*n, d: 3, feet: H + n };
			}
			d.water = { name: 'water', w: r.intRange( 14, 20 ), d: r.intRange( 11, 15 ), feet: F, stairWidth: 3 };
			// The entry's descent (Ken, 2 Dec 2026, x22: "any ramp is allowed to be set into the wall. but
			// it can also randomly if it works out be set on the outside of the wall. we are looking for an
			// interesting variety. and it doesn't have to be ramps. it could be stairs with landings
			// occasionally").
			// Then, x24 (Ken, 2 Dec 2026): "I would start at a selected entry point into the hub, preferably
			// the middle, and then run up the ramp or stairs from there including wrapping around corners,
			// in order to make the sensible entrance." So the descent is laid backwards, from its foot at
			// the middle of a side of the hub up to the entry (descentPath), along lanes round the hub
			// (laneCell), wrapping its corners as often as it needs. Every way Ken named is a seeded
			// option: a ramp or stairs with landings; over the hub's edge (lane -3, on the hub's floor),
			// outside the wall (standing in the hollow against it) or in the wall (cut into the rock),
			// or by turns; one run round the hub ('wrap'), or a switchback that turns back the other way
			// in the lane behind ('switchback'), or turns again back out to the edge ('weave'; Ken: "go
			// on the outside of the wall and then when it turns the opposite direction in order to stay
			// within confined horizontal space, it goes the opposite way inside the wall, and then it
			// turns again and it's back to being right at the edge of the wall"); in tunnel by stretches
			// in the wall ("it is still desirable to have tunnels, in which case your ramp should swerve
			// away from the wall a little bit": a row back); its roof in the wall low or up to the
			// ceiling ("when it is inset stairs you can choose to have a relatively low roof or push up
			// high all the way to the ceiling").
			let stairs = r.chance100(35), over = r.chance100(30), roll = r.intRange( 0, 100 );
			let shape = roll < 45 ? 'wrap' : roll < 75 ? 'switchback' : 'weave';
			let A = over ? -3 : 0, B = A + 3;
			let encA = shape == 'wrap' && !over ? [ 'in', 'out', 'mixed' ][ r.intRange( 0, 3 ) ] : 'out';
			let encB = r.chance100( over ? 50 : 75 ) ? 'in' : 'out';
			let L1 = r.intRange( 6, 13 ), W1 = r.intRange( 4, 8 );
			let legs = shape == 'wrap' ? [ { o: A, enc: encA, count: 0 } ]
				: shape == 'switchback' ? [ { o: A, enc: 'out', count: L1 }, { o: B, enc: encB, count: 0 } ]
				: [ { o: A, enc: 'out', count: W1 }, { o: B, enc: encB, count: -1 }, { o: A, enc: 'out', count: 0 } ];
			this.ramp = { name: 'ramp', stairs: stairs, over: over, shape: shape, legs: legs, roofHigh: r.chance100(40) };
			this.layTry = k;
			this.cluster();
			this.normalize();
			this.wrap();
			this.ceiling();
		}

		// ---------- the entry's descent (x24): lanes round the hub, laid back from the foot ----------

		// Hub-relative (the hub's rect at 0,0, w×d): a column's ring is how far out of the hub it lies,
		// less one (Chebyshev: 0 just outside its edge; inside it -1 at the edge, less inward). A lane of
		// offset o is the rings o..o+2, its rows 0..2, row 0 nearest the hub: o -3 is over the hub's
		// edge, o 0 against it, o 3 behind that. Along side s (Out) a lane runs by a, straight for a in
		// [-o, len+o); past either end, the 3×3 square to the next side is its corner.
		ring(x,y) {
			let { w, d } = this.districts.main;
			if( x >= 0 && y >= 0 && x < w && y < d ) return -1 - Math.min( x, w-1-x, y, d-1-y );
			return Math.max( x < 0 ? -x-1 : x >= w ? x-w : -1, y < 0 ? -y-1 : y >= d ? y-d : -1 );
		}
		laneCell(s,o,a,row) {
			let { w, d } = this.districts.main, q = o + row;
			return s == 0 ? [ a, -q-1 ] : s == 1 ? [ w+q, a ] : s == 2 ? [ a, d+q ] : [ -q-1, a ];
		}
		// The descent from its foot on side s0 at a0, heading dir0 along the hub (1: S E N W round, -1
		// back), up to the entry, by the ramp's legs (lay): each a lane, its enclosure ('out': a mass
		// standing in the hollow, or on the hub's floor; 'in': cut into the rock; 'mixed': by sides) and
		// its count of steps (0: on to the top). Each leg after the first turns back in the next lane
		// (a U-turn, a landing across both). Only the last leg wraps the hub's corners. Its feet rise
		// from the hub's H: flat for 2 at the foot, then a block every two on (a ramp) or every step,
		// a landing of 2 after every 3 or 4 (stairs); a landing of 3 half way down; flat round a corner
		// and at each U-turn; at E it runs on until 5 straight steps on one side make the entry's
		// balcony. Then where the side room's door goes, the tunnels, and the rects the cluster places.
		// Null if it doesn't fit (it runs into itself, off a side before its U-turn, or no room for the
		// entry or the side room in the rock behind).
		descentPath(t,s0,dir0,a0) {
			let hub = this.districts.main, { E, H } = this, r = this.rng( 'descent', this.layTry, s0, dir0, a0 );
			let half = H + ( (E-H) >> 1 ), sideLen = (s) => s & 1 ? hub.d : hub.w, sgn = (s,dir) => ( s < 2 ? 1 : -1 )*dir;
			let steps = [], col = new Map(), feet = H, flat = 2, run = r.intRange( 3, 5 ), toggle = false, midDone = false, topRun = 0;
			let s = s0, a = a0, dir = dir0, sideEnc = {};
			let encOf = (leg,s) => leg.enc != 'mixed' ? leg.enc : ( sideEnc[s] || ( sideEnc[s] = r.chance100(50) ? 'in' : 'out' ) );
			let claim = (cells) => cells.every( ([x,y]) => !col.has( x+','+y ) ) && cells.every( ([x,y]) => col.set( x+','+y, null ) );
			for( let li=0 ; li<t.legs.length && topRun<5 ; ++li ) {
				let leg = t.legs[li], o = leg.o, last = li == t.legs.length-1, n = 0;
				if( li > 0 ) {
					// A U-turn: back along the same side in this lane, from where the last leg ended, which must
					// be on this lane's straight stretch too.
					a -= sgn( s, dir ); dir = -dir; flat = Math.max( flat, 2 );
					if( a < -o || a >= sideLen(s)+o ) return null;
				}
				for( ;; ) {
					let len = sideLen(s), sg = sgn( s, dir );
					if( a < -o || a >= len+o ) {
						if( !last ) return null;
						let cells = [];
						for( let k=0 ; k<3 ; ++k ) for( let row=0 ; row<3 ; ++row ) cells.push( this.laneCell( s, o, a+k*sg, row ) );
						if( !claim( cells ) ) return null;
						let next = ( s+dir+4 ) % 4;
						steps.push( { corner: true, s: s, o: o, enc: encOf( leg, next ), feet: feet, rise: 0, cells: cells } );
						topRun = 0;
						s = next; a = sgn( s, dir ) > 0 ? -o : sideLen(s)+o-1;
						continue;
					}
					// Steps left in this leg: of its count; or, a count of -1, as far as the next leg's lane runs straight.
					let nextO = last ? 0 : t.legs[li+1].o;
					let left = leg.count > 0 ? leg.count-n : leg.count < 0 ? ( sg > 0 ? len+nextO-1-a : a+nextO ) + 1 : Infinity, rise = 0;
					if( left <= 0 ) return null;
					if( feet == E || left <= 2 ) rise = 0;
					else if( flat > 0 ) flat -= 1;
					else if( t.stairs ) { rise = 1; if( --run == 0 ) { flat = 2; run = r.intRange( 3, 5 ); } }
					else { toggle = !toggle; rise = toggle ? 0 : 1; }
					feet += rise;
					if( !midDone && feet >= half ) { midDone = true; flat = Math.max( flat, 3 ); }
					let cells = [0,1,2].map( row => this.laneCell( s, o, a, row ) );
					if( !claim( cells ) ) return null;
					steps.push( { corner: false, s: s, o: o, a: a, enc: encOf( leg, s ), feet: feet, rise: rise, cells: cells, uturn: left <= 2 || ( li > 0 && n < 2 ) } );
					topRun = feet == E ? topRun+1 : 0;
					a += sg; n += 1;
					if( topRun == 5 || ( leg.count && left == 1 ) ) break;
					if( steps.length > 300 ) return null;
				}
			}
			if( topRun < 5 ) return null;
			// The tunnels: in the wall, by stretches of 4 to 10, never at the foot, a U-turn or the balcony.
			let tunnel = false, left = r.intRange( 4, 9 );
			steps.forEach( (st,k) => {
				if( --left <= 0 ) { tunnel = !tunnel; left = r.intRange( 5, 11 ); }
				st.tunnel = tunnel && !st.corner && st.enc == 'in' && !st.uturn && k >= 2 && st.feet < E;
			} );
			// Each column's open top (exclusive): out in the hollow, the ceiling; in the wall, 3 over its
			// feet, or the ceiling where the roof goes high.
			let high = (st) => st.enc == 'out' || ( t.roofHigh && !st.tunnel );
			for( let st of steps ) for( let [x,y] of st.cells ) col.set( x+','+y, { feet: st.feet, top: high(st) ? Infinity : st.feet+3, out: st.enc == 'out' } );
			// A room behind the path, its open blocks z..z+2 over cells, its own (where it opens on the path)
			// aside: outside the hub, and over (or well under) the path in the wall, never by the hollow.
			let fits = (cells,z,own) => cells.every( ([x,y]) => {
				let key = x+','+y;
				if( own.has(key) ) return true;
				if( this.ring(x,y) < 0 ) return false;
				let c = col.get(key);
				return !c || ( !c.out && ( c.top <= z-1 || c.feet-1 > z+3 ) );
			} );
			let behind = (st,row0,deep) => { let out = []; for( let da=-2 ; da<=2 ; ++da ) for( let row=row0 ; row<row0+deep ; ++row ) out.push( this.laneCell( st.s, st.o, st.a+da, row ) ); return out; };
			let keys = (cells) => new Set( cells.map( ([x,y]) => x+','+y ) );
			// The entry: behind the balcony's middle; in the wall, the balcony is its mouth.
			let top = steps[ steps.length-3 ], entryRow = top.enc == 'in' ? 0 : 3;
			let entry = behind( top, entryRow, 7 );
			if( !fits( entry, E, keys( steps.slice(-5).flatMap( st => st.cells ) ) ) ) return null;
			let entryKeys = keys( entry );
			// The side room: behind the straight step nearest half way down where it fits (a landing first).
			let door = null, best = Infinity;
			steps.forEach( (st,k) => {
				if( st.corner || k < 2 || k >= steps.length-5 ) return;
				let row = st.enc == 'in' ? 2 : 3, room = [ this.laneCell( st.s, st.o, st.a, row ) ].concat( behind( st, row+1, 5 ) );	// its door, then the room
				let score = Math.abs( st.feet - half ) + ( st.rise ? 0.5 : 0 ) + r.floatRange( 0, 0.4 );
				if( score >= best || room.some( ([x,y]) => entryKeys.has( x+','+y ) ) || !fits( room, st.feet, keys( st.cells ) ) ) return;
				door = { step: st, row: row, room: room }; best = score;
			} );
			if( !door ) return null;
			// The rects: each straight run (one side, lane, enclosure) and each corner; out, a raised mass
			// (over the hub's floor for lane -3); in, the shell's rock (reserve) with a row of rock behind
			// it; the entry's and the side room's rock.
			let rects = [], bbox = (cells,props) => {
				let xs = cells.map( c => c[0] ), ys = cells.map( c => c[1] ), x = Math.min( ...xs ), y = Math.min( ...ys );
				rects.push( Object.assign( { x: x, y: y, w: Math.max( ...xs )-x+1, h: Math.max( ...ys )-y+1, raised: false, reserve: false }, props ) );
			};
			for( let k=0 ; k<steps.length ; ) {
				let st = steps[k], e = k+1;
				if( !st.corner ) while( e < steps.length && !steps[e].corner && steps[e].s == st.s && steps[e].o == st.o && steps[e].enc == st.enc ) ++e;
				let group = steps.slice( k, e ), feets = group.map( g => g.feet );
				if( st.enc == 'out' ) bbox( group.flatMap( g => g.cells ), { name: 'ramp', raised: true, over: st.o < 0, lo: Math.min( ...feets ), hi: Math.max( ...feets ) } );
				else {
					bbox( group.flatMap( g => g.cells ), { name: 'ramp', reserve: true } );
					if( !st.corner ) bbox( group.map( g => this.laneCell( g.s, g.o, g.a, 3 ) ), { name: 'ramp\'s rock', reserve: true } );
				}
				k = e;
			}
			bbox( entry, { name: 'the entry\'s rock', reserve: true } );
			bbox( door.room, { name: 'the side room\'s rock', reserve: true } );
			return { steps: steps, rects: rects, top: top, entryRow: entryRow, door: door, corners: steps.filter( st => st.corner ).length, foot: { s: s0, a: a0, dir: dir0 } };
		}

		// Each mass touching the hub, in turn (the ramp, the strip, the puzzle, the ossuary, the water),
		// at the spot of all those that fit that leaves the cluster's bounds smallest (give or take a
		// seeded fifth, so seeds differ). Fit: on no other mass, and raised masses touch or keep Gap.
		// The hub's rect is at 0,0 here; normalize moves the cluster onto the plan.
		cluster() {
			let d = this.districts, r = this.rand, hub = d.main;
			hub.rect = { x: 0, y: 0, w: hub.w, h: hub.d };
			this.rects = [];
			this.put( 'main', hub.rect, false );
			let sides = Out.map( ([nx,ny],k) => ({ k: k, nx: nx, ny: ny, len: ny ? hub.w : hub.d, turns: faceTurns( -nx, -ny ) }) );
			// Fit: on no other mass (but a ramp 'over' the hub, on the hub), and raised masses touch or keep Gap.
			// An apron: the hub's columns in front of a stair or the strip's end, on which no ramp over the hub may stand.
			let fits = (adds,aprons) => adds.every( a => this.rects.every( o => ( a.over && o === hub.rect ) || !overlaps( a, o, 0 ) ) && this.raisedOk( a ) )
				&& ( aprons || [] ).every( a => this.rects.every( o => !o.over || !overlaps( a, o, 0 ) ) );
			let pick = (cands,what) => {
				cands = cands.filter( c => fits( c.rects, c.aprons ) );
				if( !cands.length ) throw new LayoutMiss( what+' has nowhere to go round the hub' );
				let best = null, bestScore = Infinity;
				for( let c of cands ) {
					let all = this.rects.concat( c.rects );
					let w = Math.max( ...all.map( o => o.x+o.w ) ) - Math.min( ...all.map( o => o.x ) );
					let h = Math.max( ...all.map( o => o.y+o.h ) ) - Math.min( ...all.map( o => o.y ) );
					let score = w*h*( 1 + r.floatRange( 0, 0.2 ) + ( c.bias || 0 ) );
					if( score < bestScore ) { best = c; bestScore = score; }
				}
				return best;
			};
			// The entry's descent (lay, x24): laid back from its foot at a side's middle, give or take 3 (Ken:
			// "preferably the middle"; the further off it, the more a spot must save to be picked).
			let t = this.ramp, cands = [];
			for( let s=0 ; s<4 ; ++s ) for( let dir of [ 1, -1 ] ) {
				let mid = ( s & 1 ? hub.d : hub.w ) >> 1;
				for( let j=-3 ; j<=3 ; ++j ) {
					let path = this.descentPath( t, s, dir, mid+j );
					if( path ) cands.push( { rects: path.rects, path: path, bias: 0.04*Math.abs(j) } );
				}
			}
			let c = pick( cands, 'the entry\'s '+( t.stairs ? 'stairs' : 'ramp' )+' ('+t.shape+( t.over ? ', over the hub\'s edge' : '' )+')' );
			Object.assign( t, { path: c.path, out: Out[ c.path.top.s ], turns: faceTurns( -Out[ c.path.top.s ][0], -Out[ c.path.top.s ][1] ) } );
			this.M = c.path.door.step.feet;	// the side room's door
			for( let o of c.rects ) this.rects.push( o );
			// The strip: only its access, its low end, need meet the hub (Ken, x20: "what part of the
			// platforms or the basin need to be touching the hub? ... only the access"). Along a side of the
			// hub, its low end's three blocks at least on it (the rest may run on past the hub's corner), or
			// end on, its low end on the hub's side and the rest running out from it.
			if( d.strip ) {
				let t = d.strip, cands = [];
				for( let s of sides ) {
					for( let off=3-t.w ; off<=s.len-3 ; ++off ) {
						let rect = this.beside( hub.rect, s.nx, s.ny, off, t.w, t.d );
						rect.raised = true;
						cands.push( { rects: [rect], rect: rect, turns: s.turns, aprons: [ this.inside( hub.rect, s.nx, s.ny, off, t.w, 3 ) ] } );
					}
					for( let off=0 ; off+t.d<=s.len ; ++off ) {
						let rect = this.beside( hub.rect, s.nx, s.ny, off, t.d, t.w );
						rect.raised = true;
						cands.push( { rects: [rect], rect: rect, aprons: [ this.inside( hub.rect, s.nx, s.ny, off, t.d, 3 ) ], turns: s.nx > 0 ? 0 : s.ny > 0 ? 1 : s.nx < 0 ? 2 : 3 } );	// its local x out from the hub
					}
				}
				let c = pick( cands, 'the strip' );
				Object.assign( t, { rect: c.rect, turns: c.turns, lowFirst: r.chance100(50) } );
				this.put( 'strip', c.rect, true );
				Object.assign( c.rect, { district: 'strip', lo: hub.feet+1, hi: t.feet } );
			}
			this.clusterDistricts( sides, pick );
		}
		put(name,rect,raised,reserve) { Object.assign( rect, { name: name, raised: !!raised, reserve: !!reserve } ); this.rects.push( rect ); }
		// A rect of len along a side of R, inside it, off blocks along, depth in (beside's mirror).
		inside(R,nx,ny,off,len,depth) {
			if( ny > 0 ) return { x: R.x+off, y: R.y+R.h-depth, w: len, h: depth };
			if( ny < 0 ) return { x: R.x+off, y: R.y, w: len, h: depth };
			if( nx > 0 ) return { x: R.x+R.w-depth, y: R.y+off, w: depth, h: len };
			return { x: R.x, y: R.y+off, w: depth, h: len };
		}
		// A rect of len along a side of R (out of it by nx,ny), off blocks along, depth out.
		beside(R,nx,ny,off,len,depth) {
			if( ny > 0 ) return { x: R.x+off, y: R.y+R.h, w: len, h: depth };
			if( ny < 0 ) return { x: R.x+off, y: R.y-depth, w: len, h: depth };
			if( nx > 0 ) return { x: R.x+R.w, y: R.y+off, w: depth, h: len };
			return { x: R.x-depth, y: R.y+off, w: depth, h: len };
		}
		// The plan: the cluster's bounds and Pad round them, the cluster moved onto it.
		normalize() {
			let all = this.rects;
			let x0 = Math.min( ...all.map( o => o.x ) ), y0 = Math.min( ...all.map( o => o.y ) );
			let x1 = Math.max( ...all.map( o => o.x+o.w ) ), y1 = Math.max( ...all.map( o => o.y+o.h ) );
			for( let o of all ) { o.x += Pad - x0; o.y += Pad - y0; }
			this.W = x1 - x0 + 2*Pad; this.D = y1 - y0 + 2*Pad;
		}

		// ---------- the wrap: the hollow's wall, drawn round the cluster ----------

		// ---------- the ceiling: a rough dome over the hollow ----------

		// ---------- the pieces, each built in its own grid ----------

		// The hub (the main level; Ken, 2 Dec 2026: "the hub or main level should be a district. it
		// might have content in it or it might just be a hub"): floor at H over its own rect and the
		// walking space the wrap gave it, rock under it to the shell's floor, the broken columns
		// scattered on it, clear of its edges.
		mainPiece() {
			let { W, D, H, F } = this, t = this.districts.main, r = this.rng( 'main' ), feet = H - (F-1);
			let p = new Piece( 'the hub', W, D, feet+7, Worked ).place( 0, 0, F-1, 0 );
			// Whose the plan's columns are: 1, not the hub's (another mass's, or rock).
			let other = new Uint8Array( W*D );
			for( let i=0 ; i<W*D ; ++i ) other[i] = this.src[i] == 0 ? 0 : 1;
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( !other[x*D+y] ) p.tower( x, y, feet );
			for( let i of this.hubKept() ) other[i] = 1;	// built as the hub's, kept clear of its features
			// Kept clear: two blocks round anything not the hub's (the walls, the stairs' feet, the ramp's
			// foot), and a cross through its middle.
			let cx = t.rect.x + (t.rect.w >> 1), cy = t.rect.y + (t.rect.h >> 1);
			let taken = new Uint8Array( W*D );
			let free = (x,y) => {
				if( x < 2 || y < 2 || x >= W-2 || y >= D-2 || x == cx || y == cy || taken[x*D+y] ) return false;
				for( let i=x-2 ; i<=x+2 ; ++i ) for( let j=y-2 ; j<=y+2 ; ++j ) if( other[i*D+j] ) return false;
				return true;
			};
			let stand = (x,y,hgt,m) => { for( let z=0 ; z<hgt ; ++z ) p.set( x, y, feet+z, m || Mat.COLUMN ); taken[x*D+y] = 1; };
			let any = () => [ r.intRange( t.rect.x, t.rect.x+t.rect.w ), r.intRange( t.rect.y, t.rect.y+t.rect.h ) ];
			// Broken columns in chains (Ken: "numerous broken columns one can climb and jump between"):
			// each next one either beside the last and a block taller (a step up), or a gap of one or
			// two on and as tall or a block lower (a leap: js/play.js, level or a block down).
			let chains = r.intRange( 3, 6 ), columns = 0, broken = [];
			for( let c=0 ; c<chains ; ++c ) {
				let [x,y] = any(), hgt = 1;
				for( let n=0 ; n<6 ; ++n ) {
					if( !free(x,y) ) break;
					stand( x, y, hgt );
					columns += 1;
					broken.push( [x,y,hgt] );
					let [dx,dy] = [ [1,0], [-1,0], [0,1], [0,-1] ][ r.intRange( 0, 4 ) ];
					if( hgt < 4 && r.chance100( 55 ) ) { x += dx; y += dy; hgt += 1; }
					else { let gap = r.intRange( 2, 4 ); x += dx*gap; y += dy*gap; hgt = Math.max( 1, hgt - r.intRange( 0, 2 ) ); }
				}
			}
			// Ladders (Ken, 3 Dec 2026: "put a ladder on 20% of columns"): a fifth of the broken columns,
			// by seed (its own stream, so the rest of the hub is as it was), each a ladder up one face
			// from the floor to its top, in the open floor in front of that face (the hub's, nothing
			// standing there, off the cross). The columns two or more high go first, since one steps up a
			// block without one. The hub is placed unturned, so a local side is the world's:
			// LADDER_LEFT's wall is on its x- side. A column with no such face gives its turn to the next.
			let lr = this.rng( 'ladders' ), want = Math.round( broken.length / 5 ), laddered = 0;
			for( let i=broken.length-1 ; i>0 ; --i ) { let j = lr.intRange( 0, i+1 ); [ broken[i], broken[j] ] = [ broken[j], broken[i] ]; }
			let Faces = [ [-1,0,'RIGHT'], [1,0,'LEFT'], [0,-1,'BACK'], [0,1,'FRONT'] ];
			for( let [x,y,hgt] of broken.filter( b => b[2] > 1 ).concat( broken.filter( b => b[2] == 1 ) ) ) {
				if( laddered >= want ) break;
				let faces = Faces.filter( ([dx,dy]) => {
					let fx = x+dx, fy = y+dy;
					return fx >= 0 && fy >= 0 && fx < W && fy < D && !other[fx*D+fy] && !taken[fx*D+fy] && fx != cx && fy != cy;
				} );
				if( !faces.length ) continue;
				let [dx,dy,side] = faces[ lr.intRange( 0, faces.length ) ];
				for( let z=0 ; z<hgt ; ++z ) p.set( x+dx, y+dy, feet+z, Mat['LADDER_'+side] );
				taken[(x+dx)*D+y+dy] = 1;
				laddered += 1;
			}
			// One column whole and tall, of climbing stone: climbed, then leapt from.
			for( let n=0 ; n<20 ; ++n ) {
				let [x,y] = any();
				if( free(x,y) ) { stand( x, y, 5, Mat.CLIMB ); p.set( x, y, feet+5, Mat.CAPITAL ); break; }
			}
			// Rubble by some, and two bowls of oil.
			for( let n=0 ; n<8 ; ++n ) { let [x,y] = any(); if( free(x,y) ) stand( x, y, 1, Mat.RUBBLE ); }
			for( let [x,y] of [ [cx-3,cy-2], [cx+3,cy+2] ] ) if( free(x,y) ) { stand( x, y, 1, Mat.BOWL ); p.set( x, y, feet+1, Mat.BOWL_FLAME ); }
			p.mark( 'waypoint', 'the hub', cx, cy, feet );
			t.columns = columns;
			t.ladders = laddered;
			return p;
		}



		// The Puzzle District (Ken: "a broad area up a flight of stairs; the puzzle is simply to get a
		// door open"): a vault at its back, its door locked; the key on a plinth across the floor.
		puzzlePiece() {
			let t = this.districts.puzzle, feet = t.feet - (this.F-1), w = t.w, d = t.d;
			let p = new Piece( 'the puzzle district', w, d, feet+6, Worked );
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) p.tower( x, y, feet );
			let c = w >> 1, v = d-5;	// the vault: 5×5, its front wall at y v
			p.fill( c-2, v, feet, c+2, d-1, feet+3, Mat.WALL );
			p.fill( c-2, v, feet+4, c+2, d-1, feet+4, Mat.CEILING );
			p.fill( c-1, v+1, feet, c+1, d-2, feet+2, Mat.OPEN );
			p.fill( c-1, v, feet, c+1, v, feet+2, Mat.DOOR );
			p.set( c, v, feet+1, Mat.KEYHOLE );
			p.set( c, d-2, feet, Mat.CHEST );
			p.set( c-1, d-2, feet+1, Mat.FONT_LARGE );
			p.mark( 'loot', 'the vault\'s chest', c, d-2, feet );
			let px = c-3 >= 1 ? c-4 : 1;
			p.set( px, 2, feet, Mat.PLINTH );
			p.mark( 'key', 'key', px, 2, feet );
			for( let x of [ 1, w-2 ] ) { p.set( x, d-2, feet, Mat.BOWL ); p.set( x, d-2, feet+1, Mat.BOWL_FLAME ); }
			p.mark( 'waypoint', 'the puzzle district', c, 3, feet );
			return p.place( t.rect.x, t.rect.y, this.F-1, t.turns );
		}

		// The rising platforms along the wall (Ken: "a sequence of rising platforms accessible by
		// stairs from one end"): a step up, a platform five long, and again, along a side of the hub;
		// a block a platform, so its top stays 1 to 4 above the hub. Each step up from a platform has a slab
		// before it on that platform's last block (Ken, 3 Dec 2026, r18: "use your judgement"), so it
		// climbs half a block and half again; the first, from the hub's floor, has none.
		stripPiece() {
			let t = this.districts.strip, base = this.H - (this.F-1), L = t.w;
			let p = new Piece( 'the rising platforms', L, t.d, base + t.platforms + 3, Worked );
			p.place( t.rect.x, t.rect.y, this.F-1, t.turns );
			// Its low end is the one at the hub.
			let h = this.districts.main.rect;
			// Its low end is one that meets the hub's side (beside it, not past its corner); of two, either.
			let meets = (x) => [0,1,2].some( y => { let [wx,wy] = p.world( x, y, 0 ); return ( wx >= h.x && wx < h.x+h.w && ( wy == h.y-1 || wy == h.y+h.h ) ) || ( wy >= h.y && wy < h.y+h.h && ( wx == h.x-1 || wx == h.x+h.w ) ); } );
			let at0 = meets(0), atL = meets(L-1);
			if( !at0 && !atL ) throw new Error( 'Massive: the strip at ('+t.rect.x+','+t.rect.y+') meets the hub at neither end' );
			let lowAt0 = at0 && ( !atL || t.lowFirst );
			let top = 0;
			for( let i=0 ; i<L ; ++i ) {
				let k = Math.floor( i/6 ), j = i % 6;
				let rise = k+1;
				let x = lowAt0 ? i : L-1-i;
				for( let y=0 ; y<t.d ; ++y ) {
					p.tower( x, y, base+rise );
					if( j == 0 ) p.set( x, y, base+rise-1, Mat.STEP );
					if( j == 5 && i+1 < L ) p.set( x, y, base+rise, Mat.SLAB );
				}
				if( j == 4 ) p.set( x, t.d-1, base+rise+1, Mat.FONT_LARGE );
				top = rise;
			}
			let xt = lowAt0 ? L-2 : 1;
			p.set( lowAt0 ? L-1 : 0, t.d-1, base+top, Mat.URN );
			p.mark( 'loot', 'urn', lowAt0 ? L-1 : 0, t.d-1, base+top );
			p.mark( 'waypoint', 'the rising platforms\' top', xt, 1, base+top );
			return p;
		}

		// The water and its shore at the bottom (Ken: "a flat area half taken by water and half
		// shore. it has an interactable treasure granting monument"): the shore to the front, where
		// its stair comes down, the pool behind; on the shore the monument: an obelisk on a dais, a
		// chest at its foot.
		waterPiece() {
			let t = this.districts.water, w = t.w, d = t.d, pool = d >> 1, shore = d - pool;
			let p = new Piece( 'the water', w, d, 9, Rough );	// local z 0: two blocks under the floor
			for( let x=2 ; x<w-2 ; ++x ) for( let y=shore ; y<d ; ++y ) { p.set( x, y, 1, Mat.WATER ); p.set( x, y, 2, Mat.WATER ); }
			let c = w >> 1, m = shore >> 1;
			p.fill( c-1, m-1, 3, c+1, m+1, 3, Mat.DAIS );
			p.fill( c, m, 4, c, m, 6, Mat.COLUMN );
			p.set( c, m, 7, Mat.CAPITAL );
			p.set( c+2, m, 3, Mat.CHEST );
			p.mark( 'loot', 'the monument\'s chest', c+2, m, 3 );
			for( let x of [ 1, w-2 ] ) { p.set( x, shore-1, 3, Mat.BOWL ); p.set( x, shore-1, 4, Mat.BOWL_FLAME ); }
			p.mark( 'waypoint', 'the shore', c-3, m, 3 );
			return p.place( t.rect.x, t.rect.y, this.F-3, t.turns );
		}

		// The entry's descent (lay, x24), built along its path (descentPath) in the plan's own blocks: out
		// in the hollow (or on the hub's floor), a tower to each step's feet; in the wall, two rows cut into
		// the rock (rows 0..1, open onto the hollow; in tunnel rows 1..2, a row back from it), round a
		// corner its two inner rings, three blocks of air over it or, where the roof goes high, up to the
		// ceiling at the wall, a font every seventh step. A step up is a STEP on stairs; on a ramp,
		// which climbs a block every two (descentPath: level, up, level, up), a slab (Ken, 3 Dec 2026,
		// r16: "but then the mid is a full block long while being half a block high, right?"; r18): half
		// a block up onto the slab, half again onto the full block after it, so it rises evenly.
		rampPiece() {
			let t = this.ramp, { W, D, E, F } = this, base = F-1, hr = this.districts.main.rect, spring = this.ceilingSpring;
			let p = new Piece( 'the entry ramp', W, D, Math.max( E, spring ) - base + 2, Rough ).place( 0, 0, base, 0 );
			let k = 0, steps = t.path.steps;
			if( !t.stairs ) steps.forEach( (st,j) => {	// a slab needs level ground a block lower before it and its own height after
				if( !st.rise ) return;
				let a = steps[j-1], b = steps[j+1];
				if( !a || !b || a.feet != st.feet-1 || b.feet != st.feet ) throw new Error( 'Massive: the entry ramp\'s step '+j+' up to '+st.feet+' has '+( a ? a.feet : 'nothing' )+' before it and '+( b ? b.feet : 'nothing' )+' after, not a level block either side for its slab (descentPath)' );
			} );
			for( let st of steps ) {
				let open = st.enc == 'out' ? st.cells : st.corner ? st.cells.filter( ([x,y]) => this.ring(x,y) - st.o < 2 ) : st.tunnel ? st.cells.slice(1) : st.cells.slice(0,2);
				let top = st.enc == 'out' ? 0 : st.tunnel || !t.roofHigh ? st.feet+3 : spring;
				for( let [hx,hy] of open ) {
					let x = hx+hr.x, y = hy+hr.y;
					p.tower( x, y, st.feet-base );
					if( st.rise ) p.set( x, y, st.feet-base-1, t.stairs ? Mat.STEP : Mat.SLAB );
					for( let z=st.feet ; z<top ; ++z ) p.set( x, y, z-base, Mat.OPEN );
				}
				if( st.enc == 'in' && !st.corner && ++k % 7 == 4 ) { let [hx,hy] = open[1]; p.set( hx+hr.x, hy+hr.y, st.feet+1-base, Mat.FONT_LARGE ); }
			}
			return p;
		}
		// Where a room behind the descent opens on it: the step's lane at row, in the plan's blocks.
		behindStep(st,row) {
			let hr = this.districts.main.rect, [x,y] = this.laneCell( st.s, st.o, st.a, row );
			return [ x+hr.x, y+hr.y ];
		}

		// The entry: a short tunnel in the rock behind the descent's balcony (its top 5 steps, at E), where
		// one starts, facing the hub. In the wall the balcony is its mouth. In its back wall, behind the
		// spawn, the way to town (Ken, 3 Dec 2026: "each dungeon's entry room has such a teleporter set
		// into its wall, returning player to that spot in town"; js/carve.js, cutTownDoor): a faux doorway a
		// block wide and two high, a block deep into the rock, filled with the blue teleporter, the
		// tunnel's end wall either side its lips and over it its lintel (checked in carve).
		entryPiece() {
			let p = new Piece( 'the entry', 5, 7, 5, Rough );
			p.fill( 0, 0, 1, 4, 1, 3, Mat.OPEN );
			p.fill( 1, 2, 1, 3, 5, 3, Mat.OPEN );
			p.set( 1, 4, 2, Mat.FONT_LARGE ); p.set( 3, 4, 2, Mat.FONT_LARGE );
			p.set( 0, 1, 2, Mat.FONT_LARGE ); p.set( 4, 1, 2, Mat.FONT_LARGE );
			p.mark( 'spawn', 'the entry', 2, 3, 1 );
			p.set( 2, 6, 1, Mat.TELEPORT_TOWN ); p.set( 2, 6, 2, Mat.TELEPORT_TOWN );
			p.mark( 'town', 'the entry\'s blue teleporter to town', 2, 6, 1 );
			p.mark( 'town front', 'before the way to town', 2, 5, 1 );
			let t = this.ramp, [x,y] = this.behindStep( t.path.top, t.path.entryRow );
			return p.placeBy( t.turns, [2,0,0], [ x, y, this.E-1 ] );
		}

		// The little room off the descent (Ken: "find a little door to a room"), in the rock behind the
		// step nearest half way down that has room (descentPath): a door a block wide, a room 5 by 4.
		sideRoomPiece() {
			let p = new Piece( 'the side room', 5, 6, 5, Rough );
			p.fill( 2, 0, 1, 2, 0, 2, Mat.OPEN );
			p.fill( 0, 1, 1, 4, 4, 3, Mat.OPEN );
			p.set( 0, 2, 2, Mat.FONT_LARGE );
			p.set( 4, 4, 1, Mat.CHEST );
			p.set( 0, 4, 1, Mat.BONES );
			p.mark( 'loot', 'the side room\'s chest', 4, 4, 1 );
			p.mark( 'waypoint', 'the side room', 2, 2, 1 );
			let door = this.ramp.path.door, st = door.step, [x,y] = this.behindStep( st, door.row );
			return p.placeBy( faceTurns( -Out[st.s][0], -Out[st.s][1] ), [2,0,0], [ x, y, st.feet-1 ] );
		}

		// The hollow: open inside the wrap (this.rock), up to its domed ceiling (this.ceil).
		massivePiece() {
			let { W, D, F } = this, h = this.Top-F;
			let p = new Piece( 'the Massive', W, D, h, Rough ).place( 0, 0, F, 0 );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] ) continue;
				for( let lz=0 ; F+lz<this.ceil[i] ; ++lz ) p.set( x, y, lz, Mat.OPEN );
			}
			return p;
		}

		// The masses widened to the wall (wrap): each open column a mass took, a tower to that mass's
		// feet where the column joins it: a district's own, a stair's or the ramp's or the strip's step
		// there. The hub's are its own (mainPiece), the water's its shore (the shell's floor).
		wrapPiece() {
			let { W, D, F } = this, cols = [];
			for( let i=0 ; i<W*D ; ++i ) {
				if( this.rock[i] || this.forced[i] == 1 ) continue;
				let o = this.rects[ this.src[i] ];
				if( o.name == 'main' || o.name == 'water' ) continue;
				let d = this.districts[o.name], feet;
				if( d && d.rect === o ) feet = d.feet;
				else {
					let q = this.byMass[o.name], f = this.from[i];
					if( !q ) throw new Error( 'Massive: no piece for '+o.name+', which the wrap widened' );
					let l = q.local( Math.floor(f/D), f % D, q.at.z );
					if( !l ) throw new Error( 'Massive: the wrap widened '+o.name+' from ('+Math.floor(f/D)+','+(f % D)+'), which isn\'t in its piece' );
					feet = q.at.z + q.ground( l[0], l[1] );
				}
				cols.push( [ Math.floor(i/D), i % D, feet ] );
			}
			let top = Math.max( F+1, ...cols.map( c => c[2] ) );
			let p = new Piece( 'the wrap\'s fill', W, D, top-F+2, Worked ).place( 0, 0, F-1, 0 );
			for( let [x,y,feet] of cols ) p.tower( x, y, feet-(F-1) );
			this.widened = cols.length;
			return p;
		}

		// ---------- composing: the indirection, and the flattening ----------

		// Who owns the Massive's block x,y,z: the last piece placed with a block of its own there (not
		// VOID), and that block; null where no piece built anything (the shell's rock). This is the
		// composition; flatten is the same, once, for speed.
		resolve(x,y,z) {
			for( let i=this.pieces.length-1 ; i>=0 ; --i ) {
				let p = this.pieces[i], l = p.local(x,y,z);
				if( !l ) continue;
				let m = p.get( ...l );
				if( m != Mat.VOID ) return { piece: p, mat: m };
			}
			return null;
		}
		flatten(p) {
			let g = this.carving.grid, index = this.pieces.indexOf(p) + 1;
			if( !index ) throw new Error( 'Massive.flatten: '+p.name+' isn\'t one of the pieces' );
			for( let lx=0 ; lx<p.w ; ++lx ) for( let ly=0 ; ly<p.d ; ++ly ) for( let lz=0 ; lz<p.h ; ++lz ) {
				let m = p.mat[ (lx*p.d + ly)*p.h + lz ];
				if( m == Mat.VOID ) continue;
				let [x,y,z] = p.world( lx, ly, lz );
				if( !g.has(x,y,z) ) throw new Error( 'Massive: '+p.name+'\'s block at ('+bk(x,y,z)+') is outside the Massive\'s grid' );
				let i = g.index(x,y,z);
				g.mat[i] = m; g.look[i] = p.look; this.owner[i] = index;
			}
		}
		// The feet on top of the plan's column x,y: over its highest block that isn't open.
		feetAt(x,y) {
			let g = this.carving.grid;
			for( let z=this.Top-1 ; z>=g.z0 ; --z ) { let m = g.get(x,y,z); if( m != Mat.VOID && !CarveParts.isOpen(m) ) return z+1; }
			return this.F;	// the floor: rock (VOID until the seal) under the open space
		}
		// Floor no walk can leave by ground (between masses, against walls, cut off from the bottom
		// where the water is): raised to the highest mass beside it, so nowhere is a pit with no way out.
		pocketsPiece() {
			let { W, D, F } = this, n = W*D;
			let raised = new Int16Array( n );	// each plan block's feet, the floor's F
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) raised[x*D+y] = this.rock[x*D+y] ? -1 : this.feetAt(x,y);	// the outline's fill: -1, neither floor nor a mass
			let water = this.districts.water.rect, seen = new Uint8Array( n ), queue = [];
			for( let x=water.x ; x<water.x+water.w ; ++x ) for( let y=water.y ; y<water.y+water.h ; ++y ) { seen[x*D+y] = 1; queue.push( x*D+y ); }
			let near = (i) => { let x = Math.floor(i/D), y = i % D, out = []; if( x > 0 ) out.push(i-D); if( x < W-1 ) out.push(i+D); if( y > 0 ) out.push(i-1); if( y < D-1 ) out.push(i+1); return out; };
			while( queue.length ) { let i = queue.pop(); for( let j of near(i) ) if( !seen[j] && raised[j] == F ) { seen[j] = 1; queue.push(j); } }
			let top = Math.max( ...raised ), p = new Piece( 'the pockets\' fill', W, D, top-F+2, Worked ).place( 0, 0, F-1, 0 );
			this.pockets = 0;
			for( let i=0 ; i<n ; ++i ) {
				if( seen[i] || raised[i] != F ) continue;
				// One pocket: its blocks, and the highest mass round it.
				let blocks = [i], hi = -Infinity;
				seen[i] = 1;
				for( let k=0 ; k<blocks.length ; ++k ) for( let j of near( blocks[k] ) ) {
					if( this.rock[j] ) continue;
					if( raised[j] != F ) hi = Math.max( hi, raised[j] );
					else if( !seen[j] ) { seen[j] = 1; blocks.push(j); }
				}
				if( hi == -Infinity ) throw new Error( 'Massive: a pocket of floor at ('+Math.floor(i/D)+','+(i%D)+') with no mass round it' );
				for( let j of blocks ) p.tower( Math.floor(j/D), j % D, hi-F+1 );
				this.pockets += 1;
			}
			return p;
		}
		// Oil fonts on the hollow's wall, at four heights, in open columns just inside it, at least seven
		// blocks apart, where that column is still open air against rock (a mass against the wall
		// there takes it: no font is needed).
		wallLightsPiece() {
			let { W, D, E, H, F } = this, g = this.carving.grid;
			let p = new Piece( 'the walls\' fonts', W, D, this.Top-F, Rough ).place( 0, 0, F, 0 );
			let heights = [ F+2, H+3, Math.round( (H+E)/2 ), E-2 ], chosen = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] || this.vault[i] != 1 || chosen.some( ([u,v]) => (u-x)**2 + (v-y)**2 < 49 ) ) continue;
				chosen.push( [x,y] );
				for( let z of heights ) {
					if( g.get(x,y,z) != Mat.OPEN ) continue;
					if( [ [1,0], [-1,0], [0,1], [0,-1] ].some( ([dx,dy]) => g.get(x+dx,y+dy,z) == Mat.VOID ) ) p.set( x, y, z-F, Mat.FONT_LARGE );
				}
			}
			return p;
		}

		// ---------- the carving: sealed, walked, checked ----------

		// ---------- what it made, in words and a plan ----------

		text() {
			let c = this.carving, g = c.grid, d = this.districts, n = this.W*this.D;
			let counts = {};
			for( let m of g.mat ) if( m == Mat.FONT_LARGE || m == Mat.BOWL || m == Mat.LANTERN_HUNG ) counts[ MatName[m] ] = ( counts[ MatName[m] ] || 0 ) + 1;
			let side = (o) => 'SENW'[ Out.findIndex( ([nx,ny]) => nx == o[0] && ny == o[1] ) ];
			let lines = [ 'Massive seed '+this.seed+' ('+this.plan+'): a plan of '+this.W+'×'+this.D+', the entry at '+this.E+', the hub at '+this.H+', the floor at '+this.F+'; laid out at try '+(this.misses.length+1)+( this.misses.length ? ' (missed: '+[ ...new Set( this.misses ) ].join('; ')+')' : '' ) ];
			for( let name in d ) {
				let t = d[name];
				lines.push( '  '+( name == 'main' ? 'hub' : name )+': '+t.rect.w+'×'+t.rect.h+' at ('+t.rect.x+','+t.rect.y+'), feet '+t.feet+( t.rise ? ', up a stair of '+t.rise+' off the hub\'s '+side(t.out)+' side, '+t.stairWidth+' wide'+( name == 'ossuary' ? ', trapped' : '' ) : '' )+( name == 'water' ? ', down a stair of '+(this.H-t.feet)+' off the hub\'s '+side(t.out)+' side' : '' )+( t.columns !== undefined ? ', '+t.columns+' broken columns'+( t.ladders ? ', '+t.ladders+' with a ladder' : '' ) : '' )+( t.piles ? ', '+t.piles+' bone piles' : '' )+( t.platforms ? ', '+t.platforms+' platforms' : '' ) );
			}
			let t = this.ramp, what = t.stairs ? 'stairs with landings' : 'a ramp';
			let path = t.path, st = path.steps, lane = (o,enc) => o < 0 ? 'over the hub\'s edge' : enc == 'in' ? ( o ? 'in the wall behind' : 'in the wall' ) : enc == 'out' ? 'outside the wall' : 'in and outside the wall by sides';
			let legs = t.legs.map( g => lane( g.o, g.enc ) ).join( ', back ' );
			lines.push( '  ramp: the entry\'s, '+what+' down '+(this.E-this.H)+', laid back from its foot at the hub\'s '+'SENW'[path.foot.s]+' side ('+path.foot.a+' of '+( path.foot.s & 1 ? d.main.d : d.main.w )+'): '+( t.shape == 'wrap' ? 'one run, ' : t.shape == 'switchback' ? 'a switchback, ' : 'a weave, out, in and out again, ' )+legs+'; '+st.length+' steps, round '+path.corners+' corner'+( path.corners == 1 ? '' : 's' )+', '+st.filter( s => s.tunnel ).length+' in tunnel, '+( st.some( s => s.enc == 'in' ) ? 'its roof in the wall '+( t.roofHigh ? 'up to the ceiling' : 'low' )+', ' : '' )+'its balcony on the hub\'s '+side(t.out)+' side; a side room off it at '+this.M );
			let open = n - this.filled, own = 0;
			for( let i=0 ; i<n ; ++i ) if( this.forced[i] == 1 ) own += 1;
			lines.push( '  wrap: '+open+' open columns: the masses\' own '+own+', the hub\'s walking space '+this.walking+', the masses widened to the wall '+this.widened+' ('+(open-own-this.walking-this.widened)+' the water\'s shore); '+this.slots+' columns of slot filled, '+this.pinched+' pinched off' );
			lines.push( '  ceiling: a rough dome, '+( this.ceilingLow ? 'low' : 'high' )+', from '+this.ceilingSpring+' at the walls to '+this.Top+' at its crown ('+(this.Top-this.H)+' over the hub)' );
			lines.push( '  pieces: '+this.pieces.length+' ('+this.pieces.map( p => p.name ).join(', ')+'); '+this.pockets+' pockets filled; lights: '+Object.entries(counts).map( ([k,v]) => v+' '+k.toLowerCase() ).join(', ') );
			lines.push( '  grid '+g.sx+'×'+g.sy+'×'+g.sz+', '+( this.ms !== undefined ? this.ms+' ms' : '' ) );
			if( c.problems ) lines.push( '  WALK CHECK FAILED: '+c.problems );
			else if( c.checked ) lines.push( '  checked: no leak; walking from the entry reaches all '+c.checked.waypoints+' waypoints ('+c.waypoints.map( w => w.what ).join(', ')+'), '+c.checked.reached+' places walked to, all '+c.checked.notables+' Notables within a tap; one can walk back from every place but the way to town' );
			return lines.join('\n');
		}
		// The plan from above: each column's owner by a letter (+: a mass widened to the wall; ~: the pool).
		floorPlan() {
			let g = this.carving.grid;
			let letter = { 'the hub': 'M', 'the puzzle district': 'P', 'the ossuary': 'O', 'the rising platforms': 'R', 'the water': 'W', 'the entry ramp': 'e', 'the water\'s stair': 'w', 'the entry': 'E', 'the side room': 'r', 'the pockets\' fill': '#', 'the puzzle\'s stair': 's', 'the ossuary\'s stair': 't', 'the stairs': 's', 'the wrap\'s fill': '+' };
			let rows = [];
			for( let y=this.D+Band-1 ; y>=-Band ; --y ) {
				let row = '';
				for( let x=-Band ; x<this.W+Band ; ++x ) {
					let ch = ' ';
					for( let z=g.z0+g.sz-1 ; z>=g.z0 ; --z ) {
						let o = this.owner[ g.index(x,y,z) ];
						if( !o ) continue;
						let name = this.pieces[o-1].name;
						if( name == 'the Massive' || name == 'the walls\' fonts' ) { ch = '.'; continue; }
						ch = letter[name] || '?';
						if( name == 'the water' && g.get(x,y,this.F-1) == Mat.WATER ) ch = '~';
						break;
					}
					row += ch;
				}
				rows.push( row.replace( /\s+$/, '' ) );
			}
			return rows.join('\n');
		}
	}

	return {
		Massive: Massive,
		BluPiece: Piece,
		// What the Massive's organizer in the new composition shares (js/organizeMassive.js; design.md, Composing areas).
		MassiveParts: { LayoutMiss: LayoutMiss, Band: Band, Gap: Gap, Headroom: Headroom, Blur: Blur, Threshold: Threshold, Wobble: Wobble, Worked: Worked, Rough: Rough, Fine: Fine },
	};
});
