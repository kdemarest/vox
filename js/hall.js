Module.add('hall',function() {

	// A hall in blocks (Blocks.md, H1; Ken, 5 Dec 2026: "get us out of units and into blocks
	// everywhere, typically preferring rewrites"). Written fresh in place of js/bluHall.js, the hall
	// half of js/dress.js (dressHall, formHall, roughHall, squeezeHall) and js/carve.js's
	// carveHallForm and roughTop, which built a hall unit by unit on a lattice of 3. Here a hall is a
	// line of blocks, its middle, from the doorway in one room's wall to the doorway in the other's,
	// turning at any block; it is built complete in its own grid, a Piece (js/carve.js), for the
	// carving to place and compose (Carving.buildHallPiece).
	//
	//   new Hall( route, { areaKind, seed, worked, ruined, want } ).build()
	//
	// route, in the layout's frame (world blocks):
	//   id: the hall's id (H3);
	//   line: [ { x, y } ], its middle, block by block, side by side: line[0] the doorway's block in
	//     the first room's wall, the last the doorway's in the second's. Its first and last two
	//     blocks run straight out of their rooms (turned at the second, it runs along the room's wall a
	//     wall off it, as a hotel's corridor), and it turns at a block with three or more straight
	//     blocks between turns (a turn is a 3 by 3 corner);
	//   ends: two, each { into, feet, room, natural }: into, the Compass facing from the doorway into
	//     its room (so the first runs back along line[0..1]); feet, the floor's height there in world
	//     blocks; room, its id; natural (optional: the hall's own kind), whether the room is natural,
	//     so its doorway is a rough opening of its rock; junction (optional: false), true where this
	//     end opens, 3 wide and unframed, into another hall's side (a spur branching off it: line[0] in
	//     that hall's wall row, room that hall's id);
	//   branches (optional: none): [ { i, side } ], where other halls branch off this one: at block i,
	//     on side (a Compass facing across its way), its wall row's 3 blocks about i left to the branch,
	//     and nothing of this one (a bay, a light, a niche, an add-on, a rough bulge) within 3 rows of it;
	//   width: 3 or 5 (optional: 3), a gallery of 5 widened both ways along its straight level stretches
	//     (design.md, Why sizes are fixed: 3 lets a body 2.8 across by);
	//   role: 'main' or 'spur' (optional: main), for its lights and water;
	//   toward: the difficulty of the room it leads to (optional: M), for its niches' sleepers;
	//   others (optional: no one): a function of a box [x0,y0,z0,x1,y1,z1) in blocks, true where anyone
	//     else's space (a room, another hall) meets it; nothing of the hall widens, rises or digs into one.
	// opts: areaKind (the area's kind, crypt, sewer...: DressThemes' name), seed, worked (true: made by people; false: a natural passage),
	//   ruined (optional: false), want (optional: each by its chance): { alcoves, stub, loggia, balcony },
	//   each true to insist on one (a loud error if none fits), false for none.
	//
	// The rhythm (design.md, u4: a 3-block spacing is a rhythm a thing chooses, not a grid): along a
	// straight level stretch the hall's forms come in bays of 3 blocks, centred in it; a bay may be
	// widened, raised, arched, dug into a pit, a colonnade's. Stairs climb a block a step, on straight
	// blocks, with level floor at each doorway. A natural hall's walls and ceiling swerve by the block.
	//
	// What it makes:
	//   piece: the Piece, placed in the world (piece.at; no turns);
	//   line: the route's blocks with their feet, dir (the way the line runs into each), rise (a step:
	//     +1 or -1 from the block before, 0 level) and turn;
	//   bays: [ { rows: [i0,i1,i2], mid, form } ], form: { wide: [sides], colonnade, tall, arch, pit, water };
	//   dress: { lights: [ { i, side, strength, out, off } ], niches: [ { bay, side, broken, sleeper } ],
	//     crawls: [ { rows, narrow, vent: i } ], rough: Map i → { walls: { side: offset }, ceil }, unlit };
	//   spots: one per end: { end, room, into, i, feet, natural, rough, main, landing, door: [lx,ly,lz]
	//     the doorway's middle at its feet, cols: its row's three local columns (x or y increasing), frame: its lips and
	//     lintel, beyond: the room's blocks past it the hall leaves void (the room's socket) };
	//   traps: where traps can go, nothing placed: 'stair foot' (plates), 'turn' (nozzle, face), 'mid'
	//     (button, walls), and the add-ons' 'alcove' (nozzle, face), in local blocks;
	//   addons: each { kind: 'alcoves' | 'stub' | 'loggia' | 'balcony', i (its host), sides, what, reach:
	//     [lx,ly,lz] a place in it the walk must reach, ... }; decor: their decor sites;
	//   niches, lit, posts, postsLeft, unlit, size, flights, stairs: as the carving reads them.

	let Margin = 2;			// blocks round the hall in its grid: its wall, and a niche's rock behind it
	let Bay = 3;			// the forms' rhythm along a straight stretch
	let LandingLeast = 2;	// level blocks at least between a doorway and the first step (Ken, 3 Dec 2026, h8: "a landing of 3 or 2 is strongly desirable")
	let LandingWant = 5;	// and where the hall has room, more
	// Steps in a row at most (Ken, 3 Dec 2026, h5: "if you need five consecutive stairs, fine, but
	// aim for fewer when space permits": five stair units, 15 steps); the fewest the line allows.
	// A worked hall's flights have 3 level blocks between them, a natural hall's a block, so a
	// natural one climbs in short rises spread along it where it has room (a step or two at a time).
	let FlightMost = 15, FlightGap = { worked: 3, natural: 1 };
	// And the fewest a flight is drawn with: a worked hall climbs in flights of 3 or more (a stair, not
	// a scatter of single steps to trip on), a natural one in rises of 2 or more.
	let FlightLeast = { worked: 3, natural: 2 };
	// Add-ons (design.md, Step 2, Add-ons): % of halls that try for each, worked and natural; a ledge is
	// a balcony BalconyShare in 100 where one fits. First guesses (h9, b24).
	let AlcoveLight = 1;		// the strength of an alcove's light (js/carve.js, LightKinds): candles on its floor
	let AddOnChance = { alcoves: { worked: 45, natural: 30 }, stub: { worked: 25, natural: 20 }, ledge: { worked: 12, natural: 8 } };
	let BalconyShare = 40;
	let Wants = [ 'alcoves', 'stub', 'loggia', 'balcony' ];
	let WantAgain = 4;		// more draws for an add-on opts.want insists on
	let UnderEdge = 3;		// open blocks under a balcony's edge at least: the hall's own headroom
	// The rows an add-on's blocks may take about its host, longest first (Ken, 3 Dec 2026, b28: add-ons on
	// short stretches too, alcoves on a single bay's worth): 7 (-3..3), 4 (0..3) or, for alcoves, 1 (0).
	// The rows a block either side of them are held too: straight, level and the add-on's alone.
	let Windows = { alcoves: [ [-3,3], [0,3], [0,0] ], stub: [ [-3,3], [0,3] ], loggia: [ [-3,3], [0,3] ], balcony: [ [-3,3], [0,3] ] };
	// A squeeze in a natural hall (Ken, 2 Dec 2026: "a true cave tends to require crawling"): in chance%
	// of them, from to to blocks 1 high, narrow% of them 1 wide too, a vent burning in the floor at its start (js/oilLights.js; once a torch lying there).
	let Squeeze = { chance: 30, from: 2, to: 3, narrow: 33 };
	// A ladder's material by the side its wall is on (js/carve.js, RungSides: LADDER_LEFT's wall is x-).
	let LadderOn = (C) => 'LADDER_'+( C.x > 0 ? 'RIGHT' : C.x < 0 ? 'LEFT' : C.y > 0 ? 'BACK' : 'FRONT' );

	let loaded = false;
	let parts = () => {
		if( loaded ) return CarveParts;
		for( let name of [ 'CarveParts', 'Carving', 'DressThemes', 'RoomThemes', 'LightMoods', 'mixSeed', 'Random' ] ) {
			if( typeof window[name] === 'undefined' ) throw new Error( 'Hall: needs '+name+' loaded first (js/carve.js, js/dress.js, js/room.js, js/story.js, js/utilities.js)' );
		}
		loaded = true;
		return CarveParts;
	};
	let rng = (...p) => { let g = new Random.PseudoGenerator(); g.seed( mixSeed( ...p ) ); return g; };
	let key = (x,y) => x+','+y;

	class Hall {
		constructor(route,opts) {
			let { Compass } = parts();
			if( !route || !route.id ) throw new Error( 'Hall: a route needs an id' );
			let id = route.id;
			if( !opts || !DressThemes[opts.areaKind] ) throw new Error( 'Hall '+id+': area kind '+(opts && opts.areaKind)+' is not one of '+Object.keys(DressThemes).join(', ')+' (DressThemes, js/dress.js)' );
			if( !Number.isInteger( opts.seed ) ) throw new Error( 'Hall '+id+': seed '+opts.seed+' is not a whole number' );
			if( typeof opts.worked != 'boolean' ) throw new Error( 'Hall '+id+': worked is '+opts.worked+', not true or false' );
			let line = route.line;
			if( !Array.isArray(line) || line.length < 3 ) throw new Error( 'Hall '+id+': its line needs 3 blocks at least, its two doorways and one between' );
			if( !Array.isArray(route.ends) || route.ends.length != 2 ) throw new Error( 'Hall '+id+': needs two ends, one at each room' );
			let seen = new Set();
			line.forEach( (p,i) => {
				if( !Number.isInteger(p.x) || !Number.isInteger(p.y) ) throw new Error( 'Hall '+id+': block '+i+' of its line is at ('+p.x+','+p.y+'), not whole blocks' );
				if( seen.has( key(p.x,p.y) ) ) throw new Error( 'Hall '+id+': its line crosses itself at ('+p.x+','+p.y+')' );
				seen.add( key(p.x,p.y) );
				if( i && Math.abs( p.x-line[i-1].x ) + Math.abs( p.y-line[i-1].y ) != 1 ) throw new Error( 'Hall '+id+': block '+i+' of its line at ('+p.x+','+p.y+') is not beside block '+(i-1) );
			} );
			route.ends.forEach( (e,end) => {
				if( !Compass[e.into] ) throw new Error( 'Hall '+id+': end '+end+' faces '+e.into+', not a Compass facing 0..3' );
				if( !Number.isInteger( e.feet ) ) throw new Error( 'Hall '+id+': end '+end+' arrives at '+e.feet+', not whole blocks' );
				if( !e.room ) throw new Error( 'Hall '+id+': end '+end+' names no room' );
			} );
			let width = route.width === undefined ? 3 : route.width;	// optional: a plain hall
			if( width != 3 && width != 5 ) throw new Error( 'Hall '+id+': width '+route.width+'; a hall is 3 wide, or a gallery 5 (design.md, Why sizes are fixed)' );
			let role = route.role || 'main';	// optional: the main passage
			if( !['main','spur'].includes(role) ) throw new Error( 'Hall '+id+': role '+role+', not main or spur' );
			Object.assign( this, { id, route, areaKind: opts.areaKind, seed: opts.seed, worked: opts.worked, ruined: !!opts.ruined, width, role } );	// ruined optional: a tidy dungeon
			this.kind = opts.worked ? 'worked' : 'natural';
			this.want = opts.want || {};	// optional: every add-on by its chance
			for( let k in this.want ) if( !Wants.includes(k) || typeof this.want[k] != 'boolean' ) throw new Error( 'Hall '+id+': want.'+k+' = '+this.want[k]+'; want takes '+Wants.join(', ')+', each true or false' );
			this.others = route.others || (() => false);	// optional: no one else near
			this.branches = route.branches || [];	// optional: no hall branches off it
			// The line's blocks: the way it runs into each (the first, back out of its room), and the
			// way on out of it (the last, into its room); a turn where they differ.
			let n = line.length, last = n-1;
			let dirOf = (a,b) => Compass.findIndex( c => c.x == b.x-a.x && c.y == b.y-a.y );
			this.line = line.map( (p,i) => ({ x: p.x, y: p.y, i }) );
			this.line.forEach( (p,i) => {
				p.dir = i ? dirOf( line[i-1], p ) : (route.ends[0].into+2)%4;
				p.out = i < last ? dirOf( p, line[i+1] ) : route.ends[1].into;
				p.turn = p.dir != p.out;
			} );
			for( let [end,i] of [ [0,1], [1,last] ] ) if( this.line[i].dir != ( end ? route.ends[1].into : (route.ends[0].into+2)%4 ) ) throw new Error( 'Hall '+id+': its line doesn\'t leave its doorway into '+route.ends[end].room+' straight out of the room' );
			let turns = this.line.filter( p => p.turn ).map( p => p.i );
			for( let t of turns ) if( t < 2 || t > last-2 ) throw new Error( 'Hall '+id+': it turns at block '+t+' of '+n+', within 2 of a doorway (the first and last two blocks run straight: a turn at the second runs along the room\'s wall, a wall off it)' );
			turns.forEach( (t,k) => { if( k && t - turns[k-1] < 3 ) throw new Error( 'Hall '+id+': its turns at blocks '+turns[k-1]+' and '+t+' are under 3 apart' ); } );
			this.n = n; this.last = last;
			// Its branches: each on a straight stretch, across its way; the rows near one are no stretch's (plainRow).
			this.nearBranch = new Set();
			for( let b of this.branches ) {
				if( !Number.isInteger(b.i) || b.i < 2 || b.i > last-2 ) throw new Error( 'Hall '+id+': a branch at block '+b.i+', not 2 or more from its ends (of '+n+')' );
				for( let j=b.i-2 ; j<=b.i+2 ; ++j ) if( this.line[j].turn ) throw new Error( 'Hall '+id+': a branch at block '+b.i+' is within 2 of its turn at '+j );
				if( b.side != (this.line[b.i].dir+1)%4 && b.side != (this.line[b.i].dir+3)%4 ) throw new Error( 'Hall '+id+': a branch at block '+b.i+' leaves to '+b.side+', not across its way ('+this.line[b.i].dir+')' );
				for( let j=b.i-3 ; j<=b.i+3 ; ++j ) this.nearBranch.add( j );
			}
		}

		build() {
			this.climb();
			this.cross();
			this.formBays();
			this.dressIt();
			this.planAddOns();
			this.carve();
			this.landings();
			this.trapSites();
			this.walk();
			return this;
		}

		// The perpendicular to block i's way (its +1 side), and its frame: (t along, o across) → world.
		across(i) { let { Compass } = parts(); return Compass[(this.line[i].dir+1)%4]; }
		at(i,t,o,side) {
			let { Compass } = parts(), p = this.line[i], A = Compass[p.dir], C = Compass[ side === undefined ? (p.dir+1)%4 : side ];
			return [ p.x + A.x*t + C.x*o, p.y + A.y*t + C.y*o ];
		}
		sidesOf(i) { let d = this.line[i].dir; return [ (d+1)%4, (d+3)%4 ]; }
		// Of row i's two sides, the one facing away from where light comes into the hall: its rooms, and the halls that
		// branch off it (to their rooms), each taken as three blocks past its opening; the side whose facing points least
		// toward them (by direction, so the nearer counts as much as the farther). Level, as a straight hall between two
		// rooms ahead and behind: the first side. Never a branch's own side within 3 rows of it, where its opening is.
		awayFrom(i) {
			let { Compass } = parts(), p = this.line[i], sides = this.sidesOf(i);
			let from = this.route.ends.map( (e,end) => {
				let q = this.line[ end ? this.last : 0 ], I = Compass[e.into];
				return [ q.x + 3*I.x, q.y + 3*I.y ];
			} ).concat( this.branches.map( b => { let q = this.line[b.i], S = Compass[b.side]; return [ q.x + 3*S.x, q.y + 3*S.y ]; } ) );
			let toward = (sd) => {
				let C = Compass[sd], sum = 0;
				for( let [x,y] of from ) {
					let dx = x - p.x, dy = y - p.y, len = Math.hypot( dx, dy );
					if( len ) sum += ( dx*C.x + dy*C.y ) / len;
				}
				return sum;
			};
			let open = (sd) => this.branches.some( b => b.side == sd && Math.abs( b.i - i ) <= 3 );
			let a = toward( sides[0] ), b = toward( sides[1] );
			let pick = b < a - 0.01 ? sides[1] : sides[0], other = pick == sides[0] ? sides[1] : sides[0];
			if( !open(pick) ) return pick;
			return open(other) ? null : other;
		}
		// Whether block i is straight and level with its neighbours along the line, its 3 by 3 of no
		// turn's: a stretch's block, where forms, lights, niches, squeezes and add-ons go.
		plainRow(i) {
			if( this.nearBranch.has(i) ) return false;	// a branch's junction: kept plain
			return this.levelRow(i);
		}
		// Whether block i is straight and level with its neighbours along the line, its 3 by 3 of no turn's.
		levelRow(i) {
			let l = this.line;
			if( i < 1 || i > this.last-1 ) return false;
			if( l[i].turn || l[i-1].turn || l[i+1].turn ) return false;
			return l[i].feet == l[i-1].feet && l[i].feet == l[i+1].feet;
		}

		// ---- The climb ----
		// Its steps: from route.line's feet where the layout gave them (js/bluLayout.js, which plans
		// each hall's climb as it lays it: Hall.climbOf), checked against the rules below; else its own.
		// Sets each block's feet and rise; this.flights (steps in a row), this.stairs (steps).
		climb() {
			let l = this.line, ends = this.route.ends, given = this.route.line.map( p => p.feet ), dz = ends[1].feet - ends[0].feet;
			let feet;
			if( given.every( f => f === undefined ) ) feet = Hall.climbOf( l.map( p => p.turn ), ends[0].feet, ends[1].feet, this.kind, rng( this.seed, this.areaKind, 'hall', this.id, 'climb' ), 'Hall '+this.id+' ('+ends[0].room+' to '+ends[1].room+')' );
			else {
				// Optional: a stand-in route (tools/hall.js) has none, and the hall climbs its own way.
				if( given.some( f => !Number.isInteger(f) ) ) throw new Error( 'Hall '+this.id+': its line gives feet at some blocks but not all' );
				feet = given;
				if( feet[0] != ends[0].feet || feet[this.last] != ends[1].feet ) throw new Error( 'Hall '+this.id+': its line\'s feet run '+feet[0]+' to '+feet[this.last]+', not its ends\' '+ends[0].feet+' to '+ends[1].feet );
				let sign = Math.sign(dz);
				for( let i=1 ; i<=this.last ; ++i ) {
					let r = feet[i]-feet[i-1];
					if( !r ) continue;
					if( r != sign ) throw new Error( 'Hall '+this.id+': its line\'s feet change '+r+' at block '+i+', not a step '+(sign > 0 ? 'up' : 'down')+' toward '+ends[1].room );
					if( !Hall.stepOk( l.map( p => p.turn ), i, LandingLeast, sign ) ) throw new Error( 'Hall '+this.id+': its line steps at block '+i+', on or beside a turn or within '+LandingLeast+' of a doorway (Hall.stepOk)' );
				}
			}
			l.forEach( (p,i) => { p.feet = feet[i]; p.rise = i ? feet[i]-feet[i-1] : 0; } );
			this.stairs = Math.abs(dz);
			this.flights = [];
			let run = 0;
			for( let i=0 ; i<=this.n ; ++i ) { if( i < this.n && l[i].rise ) run++; else { if( run ) this.flights.push( run ); run = 0; } }
		}
		// The blocks a step may be on, of a line whose turns are turn[i]: i is a step when its floor
		// differs from i-1's, so neither may be a turn (a turn's 3 by 3, the rows either side of it, is
		// level), and the doorways keep their landing. The step's own block (its STEP) is the higher of
		// the two: i climbing (sign +1), i-1 falling.
		static stepOk(turn,i,landing,sign) {
			let last = turn.length-1, up = sign >= 0;
			if( i < ( up ? 1 : 2 )+landing || i > last-landing-( up ? 1 : 0 ) ) return false;
			return !turn[i] && !turn[i-1];
		}
		// The runs of blocks steps may take, given the landing: [ [i, i+1, ...] ].
		static stepRuns(turn,landing,sign) {
			let out = [], run = null;
			for( let i=1 ; i<turn.length ; ++i ) {
				if( Hall.stepOk( turn, i, landing, sign ) ) { if( !run ) out.push( run = [] ); run.push( i ); }
				else run = null;
			}
			return out;
		}
		// The most steps a run of L blocks holds in flights of R at most, gap level blocks between.
		static holds(L,R,gap) { let k = Math.floor( (L+gap)/(R+gap) ), rem = L - k*(R+gap) + gap; return k*R + Math.max( 0, Math.min( R, rem - gap ) ); }
		// The most a line (its turns) climbs or falls, as kind (worked: 3 level blocks between flights).
		static capacityOf(turn,kind,sign) {
			if( !FlightGap[kind] ) throw new Error( 'Hall.capacityOf: kind '+kind+', not worked or natural' );
			return Math.min( ...[ 1, -1 ].filter( sg => !sign || sg == sign ).map( sg => Hall.stepRuns( turn, LandingLeast, sg ).reduce( (s,r) => s + Hall.holds( r.length, FlightMost, FlightGap[kind] ), 0 ) ) );
		}
		get capacity() { return Hall.capacityOf( this.line.map( p => p.turn ), this.kind ); }

		// A line's floor, block by block (its turns turn[i]), from feet0 to feet1: a step a block, in
		// flights as short as the line allows (a worked hall's 3 or more, a natural one's 2 or more; up to
		// FlightMost), a landing of LandingWant at each doorway where it has room, else LandingLeast;
		// dealt among its straight runs, spread along each, rand shifting both. A loud error, naming who,
		// where the line is too short: the layout must lengthen it.
		static climbOf(turn,feet0,feet1,kind,rand,who) {
			let dz = feet1 - feet0, m = Math.abs(dz), sign = Math.sign(dz), gap = FlightGap[kind];
			if( !gap ) throw new Error( who+': kind '+kind+', not worked or natural' );
			let u = rand.floatRange( 0, 1 ), v = rand.floatRange( 0, 1 );
			let at = new Set();
			if( m ) {
				let done = false;
				// Dealt in whole flights first; where whole flights pack into no run, shared by each run's
				// capacity (holds), which always fits when the total does, a run's flights however short.
				for( let mode of [ 'deal', 'share' ] ) for( let R = Math.min( m, FlightLeast[kind] ) ; R <= FlightMost && !done ; ++R ) for( let landing of [ LandingWant, LandingLeast ] ) {
					let runs = Hall.stepRuns( turn, landing, sign ), caps = runs.map( r => Hall.holds( r.length, R, gap ) ), total = caps.reduce( (a,b) => a+b, 0 );
					if( total < m ) continue;
					// The climb in c flights as even as R allows, each dealt to the run its share of the line's
					// capacity falls in (the seed shifting it), or the next with room for it: so a short run
					// takes a whole flight or none, never a lone step.
					let c = Math.ceil( m/R ), sizes = [];
					for( let f=0 ; f<c ; ++f ) sizes.push( Math.floor( (f+1)*m/c ) - Math.floor( f*m/c ) );
					let dealt = runs.map( () => [] ), cum = [], acc = 0;
					caps.forEach( q => { cum.push( acc ); acc += q; } );
					let room = (k,size) => dealt[k].reduce( (a,b) => a+b, 0 ) + size + dealt[k].length*gap <= runs[k].length;
					let ok = mode == 'share' || sizes.every( (size,f) => {
						let pos = (f+u)/c*total, k0 = 0;
						while( k0+1 < runs.length && cum[k0+1] <= pos ) ++k0;
						for( let t=0 ; t<runs.length ; ++t ) { let k = (k0+t) % runs.length; if( room( k, size ) ) { dealt[k].push( size ); return true; } }
						return false;
					} );
					if( !ok ) continue;
					if( mode == 'share' ) runs.forEach( (r,k) => {
						let q = Math.floor( (cum[k]+caps[k])*m/total + u ) - Math.floor( cum[k]*m/total + u ), n = Math.ceil( q/R );
						for( let f=0 ; f<n ; ++f ) dealt[k].push( Math.floor( (f+1)*q/n ) - Math.floor( f*q/n ) );
						if( n && dealt[k].reduce( (a,b) => a+b, 0 ) + (n-1)*gap > r.length ) throw new Error( who+': '+q+' steps in flights of '+R+' don\'t fit a run of '+r.length+' (holds)' );
					} );
					runs.forEach( (r,k) => {
						let fl = dealt[k], n = fl.length;
						if( !n ) return;
						let spare = r.length - fl.reduce( (a,b) => a+b, 0 ) - (n-1)*gap, j = 0;	// level blocks beyond the gaps
						fl.forEach( (size,f) => {
							j += Math.floor( (f+1)*spare/(n+1) + v ) - Math.floor( f*spare/(n+1) + v ) + ( f ? gap : 0 );
							for( let q=0 ; q<size ; ++q ) at.add( r[j++] );
						} );
					} );
					if( at.size != m ) throw new Error( who+': placed '+at.size+' steps of '+m );
					done = true;
					break;
				}
				if( !done ) throw new Error( who+': too short to climb '+dz+' blocks: its straight blocks hold '+Hall.capacityOf( turn, kind, sign )+' steps, '+FlightMost+' in a row at most, '+LandingLeast+' level at each doorway; the layout must lengthen it' );
			}
			let feet = [], f = feet0;
			turn.forEach( (t,i) => { if( at.has(i) ) f += sign; feet.push( f ); } );
			if( f != feet1 ) throw new Error( who+': its steps arrive at '+f+', not '+feet1 );
			return feet;
		}

		// Its columns as the line alone makes them: each block's row across its way (a turn's whole 3 by 3),
		// at that block's floor. this.cols: key → { x, y, i (its row), o (across, its row's +1 side
		// positive), feet }. The forms add to them (formBays, carve).
		cross() {
			let cols = this.cols = new Map(), l = this.line;
			let add = (x,y,i,o) => { if( !cols.has( key(x,y) ) ) cols.set( key(x,y), { x, y, i, o, feet: l[i].feet } ); };
			l.forEach( (p,i) => { if( !p.turn ) for( let o=-1 ; o<=1 ; ++o ) add( ...this.at(i,0,o), i, o ); } );
			l.forEach( (p,i) => { if( p.turn ) for( let t=-1 ; t<=1 ; ++t ) for( let o=-1 ; o<=1 ; ++o ) add( ...this.at(i,t,o), i, null ); } );
		}
		// Whether a column (x,y) is the hall's own, but for rows lo..hi (an add-on's held rows).
		ownAt(x,y,lo,hi) { let c = this.cols.get( key(x,y) ); return !!c && !( lo !== undefined && c.i >= lo && c.i <= hi ); }
		// Whether anyone else's space, or the hall's own beyond its rows lo..hi, meets the columns
		// across o0..o1 toward side, rows t0..t1 from block i, heights z0..z1.
		taken(i,side,t0,t1,o0,o1,z0,z1,lo,hi) {
			let xs = [], ys = [];
			for( let [t,o] of [ [t0,o0], [t1,o1] ] ) { let [x,y] = this.at( i, t, o, side ); xs.push(x); ys.push(y); }
			let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
			if( this.others( [ x0, y0, z0, x1+1, y1+1, z1+1 ] ) ) return true;
			for( let x=x0 ; x<=x1 ; ++x ) for( let y=y0 ; y<=y1 ; ++y ) if( this.ownAt( x, y, lo === undefined ? -1 : lo, hi === undefined ? -1 : hi ) && !this.rowSpan( i, t0, t1 ).includes( this.cols.get( key(x,y) ).i ) ) return true;
			return false;
		}
		rowSpan(i,t0,t1) { let out = []; for( let t=t0 ; t<=t1 ; ++t ) out.push( i+t ); return out; }

		// ---- The forms: bays of 3 along the straight level stretches ----
		// A stretch: plain rows (plainRow) away from the doorways' landings (3 blocks). Each cut into
		// bays of 3, centred. Per bay a form (DressThemes halls; Ken, 30 Nov 2026: hall variety): widened
		// a block to a side, a colonnade (widened both, a column at its middle row each side), raised a
		// block, an arch across its middle, a pit crossed by a bridge; water along the hall. A widening or
		// a raised ceiling only where the rock beside or over is no one's, a pit where the rock under is.
		formBays() {
			let { Compass } = parts();
			let h = DressThemes[this.areaKind].halls, l = this.line, rand = rng( this.seed, this.areaKind, 'hall', this.id, 'forms' );
			for( let k of ['arches','tall','wide','colonnade','pit'] ) if( h[k] === undefined ) throw new Error( 'DressThemes.'+this.areaKind+'.halls has no '+k+' (js/dress.js)' );
			let natural = !this.worked;
			// A natural hall in a worked theme (a cave mouth into a crypt) takes the theme's forms but colonnades, which are built.
			let stretches = [], run = [];
			for( let i=0 ; i<=this.last ; ++i ) {
				if( i >= 3 && i <= this.last-3 && this.plainRow(i) ) { run.push(i); continue; }
				if( run.length ) stretches.push( run );
				run = [];
			}
			this.stretches = stretches;
			this.bays = [];
			this.rowForm = new Map();	// row i → its bay's form
			let canWiden = (b,side) => !this.taken( b.mid, side, -1, 1, 2, 4, l[b.mid].feet-3, l[b.mid].feet+5 );
			let clear = (b,z0,z1) => !this.taken( b.mid, undefined, -4, 4, -4, 4, z0, z1, b.rows[0], b.rows[2] );
			for( let s of stretches ) {
				let nb = Math.floor( s.length/Bay ), off = ( s.length - nb*Bay ) >> 1, bays = [];
				for( let k=0 ; k<nb ; ++k ) {
					let rows = s.slice( off + k*Bay, off + k*Bay + Bay ), b = { rows, mid: rows[1], form: { wide: [] }, stretch: s };
					bays.push( b );
					this.bays.push( b );
					for( let i of rows ) this.rowForm.set( i, b.form );
				}
				if( !bays.length ) continue;
				let cl = !natural && h.colonnade && bays.length >= 3 && rand.chance100( h.colonnade ) && bays.every( b => this.sidesOf(b.mid).every( sd => canWiden( b, sd ) ) );
				if( cl ) for( let b of bays ) { b.form.wide = this.sidesOf(b.mid); b.form.colonnade = true; }
				else for( let b of bays ) {
					if( !rand.chance100( h.wide ) ) continue;
					let side = this.sidesOf(b.mid)[ rand.intRange(0,2) ];
					if( canWiden( b, side ) ) b.form.wide = [side];
				}
				// Raised: the rock two levels up no one's, so nothing dug down from above meets it.
				if( rand.chance100( h.tall ) ) for( let b of bays ) if( clear( b, l[b.mid].feet+3, l[b.mid].feet+8 ) ) b.form.tall = true;
				// archShare: the % of halls with arches at all (optional: every hall), by the hall's own id.
				let arched = h.archShare === undefined || [...this.id].reduce( (a,ch) => ( a*31 + ch.charCodeAt(0) ) % 1000003, 7 ) % 100 < h.archShare;
				if( h.arches && arched && !h.sets ) bays.forEach( (b,k) => { if( k % h.arches == (h.arches >> 1) && !b.form.colonnade ) b.form.arch = b.mid; } );
			}
			// sets (optional): a mine's timber sets (Ken, 2 Dec 2026: "have timber regularly"), every
			// arches*Bay blocks along the whole hall, on each plain row there out of a colonnade: a cap
			// beam across under the ceiling on posts in the walls.
			this.sets = new Set();
			if( h.sets && h.arches ) for( let i=4 ; i<=this.last-4 ; i += h.arches*Bay ) {
				let j = [ i, i+1, i-1 ].find( r => this.plainRow(r) && !( this.rowForm.get(r) || {} ).colonnade && !( this.rowForm.get(r) || {} ).tall );
				if( j !== undefined ) this.sets.add( j );
			}
			// A pit: one bay or two side by side, crossed by a bridge.
			if( rand.chance100( h.pit ) ) {
				let can = (b) => b && !b.form.wide.length && !b.form.tall && b.form.arch === undefined && clear( b, l[b.mid].feet-6, l[b.mid].feet-1 );
				let starts = this.bays.filter( can );
				if( starts.length ) {
					let b = starts[ rand.intRange( 0, starts.length ) ], next = this.bays.find( q => q.stretch == b.stretch && q.rows[0] == b.rows[2]+1 );
					b.form.pit = true;
					if( can(next) && rand.chance100(50) ) next.form.pit = true;
				}
			}
			// A gallery 5 wide: every bay widened both ways, but a pit's (3 wide over its bridge).
			if( this.width == 5 ) for( let b of this.bays ) if( !b.form.pit ) b.form.wide = this.sidesOf(b.mid);
			// The widenings' columns join the hall's now, so what's placed next (niches, rough walls, add-ons)
			// keeps clear of them where the hall turns back past itself.
			for( let b of this.bays ) for( let s of b.form.wide ) for( let i of b.rows ) {
				let p = l[i], sign = s == (p.dir+1)%4 ? 1 : -1, [x,y] = this.at( i, 0, 2, s );
				if( !this.cols.has( key(x,y) ) ) this.cols.set( key(x,y), { x, y, i, o: sign*2, feet: p.feet } );
			}
			// Water last, along the hall's level blocks between its landings, but a pit's.
			this.water = this.hallWater( rand );
			this.wet = new Set();
			if( this.water != 'none' ) for( let i=3 ; i<=this.last-3 ; ++i ) {
				let p = l[i];
				if( p.rise || l[i+1].rise ) continue;
				if( ( this.rowForm.get(i) || {} ).pit ) continue;
				this.wet.add( i );
			}
			void Compass;
		}
		// A hall's water by the theme's rules (DressThemes water): the last that matches it wins.
		hallWater(rand) {
			let rules = DressThemes[this.areaKind].water, where = 'DressThemes.'+this.areaKind+'.water';
			if( !Array.isArray(rules) ) throw new Error( where+' is not a list of rules (js/dress.js)' );
			let water = 'none';
			rules.forEach( (r,i) => {
				for( let k in r ) if( !['role','share','water'].includes(k) ) throw new Error( where+'['+i+'] has '+k+', not role, share or water' );
				if( !['channel','flooded','none'].includes(r.water) ) throw new Error( where+'['+i+'].water is '+r.water+', not channel, flooded or none' );
				for( let role of [].concat( r.role || [] ) ) if( !['main','spur'].includes(role) ) throw new Error( where+'['+i+'] names role '+role+', not main or spur' );
				if( r.role !== undefined && ![].concat(r.role).includes(this.role) ) return;
				if( r.share !== undefined && !rand.chance100(r.share) ) return;
				water = r.water;
			} );
			return water;
		}
		formAt(i) { return this.rowForm.get(i) || null; }
		wideAt(i,side) { let f = this.formAt(i); return !!f && f.wide.includes(side); }

		// ---- Lights, niches, rough walls, squeezes ----
		// Lights: one every hallEvery*Bay blocks on alternate walls, on plain rows (a spur's a step
		// dimmer; the way on's first a step stronger; one at the foot of each flight). Niches: in a bay's
		// wall, a block up, its three rows, where no light hangs and the rock behind is no one's.
		dressIt() {
			let { Compass } = parts();
			let name = this.areaKind, t = DressThemes[name], roomTheme = RoomThemes[name], l = this.line;
			if( !roomTheme || !roomTheme.lighting ) throw new Error( 'Hall '+this.id+': RoomThemes.'+name+' has no lighting (js/room.js)' );
			let lighting = roomTheme.lighting, base = LightMoods[lighting.mood];
			if( !base ) throw new Error( 'Hall '+this.id+': RoomThemes.'+name+'.lighting.mood is '+lighting.mood+', not a LightMoods name (js/room.js)' );
			let every = lighting.hallEvery[this.role];
			if( !every ) throw new Error( 'Hall '+this.id+': RoomThemes.'+name+'.lighting.hallEvery has nothing for role '+this.role+' (js/room.js)' );
			if( typeof lighting.hallLeast != 'number' ) throw new Error( 'Hall '+this.id+': RoomThemes.'+name+'.lighting.hallLeast is '+lighting.hallLeast+', not a number of blocks (js/room.js)' );
			let rand = rng( this.seed, name, 'hall', this.id, 'dress' );
			let dress = this.dress = { lights: [], niches: [], crawls: [], rough: new Map(), unlit: [] };
			let strength0 = this.role == 'spur' ? Math.max( 1, base-1 ) : base;
			let want = new Map();	// row → strength
			for( let i=Bay*2+1 ; i<=this.last-Bay*2-1 ; i += every*Bay ) want.set( i, strength0 );
			if( this.role == 'main' ) {
				let i = [4,5,6,3].find( r => this.plainRow(r) );
				if( i !== undefined ) { for( let r of [...want.keys()] ) if( Math.abs(r-i) < Bay ) want.delete(r); want.set( i, Math.min( 3, base+1 ) ); }
			}
			// A flight's foot: the level block below it.
			for( let i=1 ; i<=this.last ; ++i ) {
				let p = l[i];
				if( !p.rise || ( l[i-1].rise && l[i-1].rise == p.rise ) ) continue;
				let foot = p.rise > 0 ? i-1 : i;	// the lower end's first level block
				if( p.rise < 0 ) { while( foot <= this.last && l[foot].rise ) ++foot; }
				if( foot <= 1 || foot >= this.last-1 ) continue;	// by a doorway: the room lights it
				if( [...want.keys()].some( r => Math.abs(r-foot) < Bay ) ) continue;
				want.set( foot, strength0 );
			}
			let side = 0, litSide = new Set();
			// A light at row r on side sd, of a strength (purpose: stronger than the hall's own).
			let hang = (r,sd,strength,purpose) => {
				let out = this.ruined && rand.chance100( purpose ? lighting.out.purpose : lighting.out.plain );
				// On a widened side the wall is a block further out, on dry floor. In flooded water a light
				// that stands on the floor (candles, 1; a bowl, 4) is the nearest that hangs instead.
				let off = this.wideAt( r, sd ) ? 2 : 1;
				if( this.water == 'flooded' && this.wet.has(r) && off == 1 ) strength = strength == 1 ? 2 : strength == 4 ? 3 : strength;
				dress.lights.push( { i: r, side: sd, strength, out, off } );
				litSide.add( r+'|'+sd );
			};
			for( let i of [...want.keys()].sort( (a,b) => a-b ) ) {
				let r = [ i, i+1, i-1, i+2, i-2 ].find( j => this.plainRow(j) && !dress.lights.some( q => q.i == j ) );
				if( r === undefined ) { dress.unlit.push( this.id+': no plain wall near block '+i+' to hang a light on' ); continue; }
				let sides = this.sidesOf(r);
				if( side ) sides.reverse();
				side ^= 1;
				hang( r, sides[0], want.get(i), want.get(i) > strength0 );
			}
			// A hall hallLeast blocks long or more with no light yet gets one (Ken, 15 Dec 2026, n15: "In the hallway we could
			// use at least one light, and it should be on the wall opposite the rooms, because they already spilled a little
			// bit of light out into the hallway"): on the plain row nearest its middle, on the side away from its rooms
			// (awayFrom), where their doorways' light doesn't reach.
			// A junction's rows will do, on the wall across from the branch's opening (where the branch's room's light
			// comes in, as a room's does).
			if( !dress.lights.length && this.last >= lighting.hallLeast ) {
				let mid = this.last/2, rows = [];
				for( let i=1 ; i<this.last ; ++i ) if( this.levelRow(i) && this.awayFrom(i) !== null ) rows.push(i);
				rows.sort( (a,b) => Math.abs(a-mid) - Math.abs(b-mid) || a-b );
				if( rows.length ) hang( rows[0], this.awayFrom( rows[0] ), strength0, false );
				else dress.unlit.push( this.id+': no straight level row to hang its one light on (hallLeast)' );
			}
			// Niches: in a bay's wall (no widening or pit, its neighbours' not widened that side), where no light
			// hangs in its three rows, a bay apart, the rock behind it (to 4 across, a row past it) no one's.
			let toward = { role: 'room', difficulty: this.route.toward || 'M' };	// optional: a middling room
			let sleepers = this.role == 'main' ? t.sleepers[ toward.difficulty ] : t.sleepers.spurEnd;
			if( sleepers === undefined ) throw new Error( 'DressThemes.'+name+'.sleepers has nothing for '+( this.role == 'main' ? toward.difficulty : 'spurEnd' )+' (js/dress.js)' );
			let niched = new Set(), nicheCols = [];	// nicheCols: the blocks of those chosen, [x,y]
			this.bays.forEach( (b,k) => {
				let f = b.form;
				if( f.wide.length || f.pit ) return;
				for( let d of this.sidesOf(b.mid) ) {
					let prev = this.bays[k-1], next = this.bays[k+1];
					if( [prev,next].some( q => q && q.stretch == b.stretch && q.form.wide.includes(d) ) ) continue;
					if( b.rows.some( r => litSide.has( r+'|'+d ) ) || niched.has( (k-1)+'|'+d ) ) continue;
					if( this.taken( b.mid, d, -2, 2, 2, 4, l[b.mid].feet-1, l[b.mid].feet+3, b.rows[0], b.rows[2] ) ) continue;
					// Nor beside another niche (pit 4, 5 Dec 2026: two in the walls either side of a turn's inside
					// corner met diagonally).
					let mine = [-1,0,1].map( t2 => this.at( b.mid, t2, 2, d ) );
					if( mine.some( ([x,y]) => nicheCols.some( ([nx,ny]) => Math.abs(x-nx) <= 1 && Math.abs(y-ny) <= 1 ) ) ) continue;
					if( !rand.chance100( t.niches.hall ) ) continue;
					niched.add( k+'|'+d );
					nicheCols.push( ...mine );
					let broken = this.ruined && rand.chance100( t.broken );
					dress.niches.push( { bay: k, side: d, broken, sleeper: !broken && rand.chance100( sleepers ) } );
				}
			} );
			if( !this.worked ) this.roughIt( rng( this.seed, name, 'hall', this.id, 'rough' ) );
			if( !this.worked ) this.squeezeIt( rng( this.seed, name, 'hall', this.id, 'squeeze' ) );
			void Compass;
		}

		// A natural hall's rough walls and ceiling (Ken, 2 Dec 2026: "little one block swerves and plus
		// or minus ceiling of block for short stretches. leave their floor flat"), block by block along
		// its plain rows: a wall bulges out, pinches in, or both jog, for 2 to 4 blocks between plain
		// stretches of 2 to 5; the ceiling rises or drops a block the same way. Never both walls in at
		// once, never under 2 high. Out only where the rock beside is no one's and the side isn't
		// widened; up only where the rock over is no one's and the row isn't raised. Held straight where
		// something stands on the wall: a light's row, a niche's rows, an arch, a pit, flooded water.
		// dress.rough: i → { walls: { [side]: -1 | 0 | 1 }, ceil: -1 | 0 | 1 } (a squeeze's ceil -2).
		roughIt(rand) {
			let l = this.line, dress = this.dress;
			let track = (L,shapes,none) => {
				let out = [], plain = true;
				while( out.length < L ) {
					let len = plain ? rand.intRange(2,6) : rand.intRange(2,5), v = plain ? none : shapes[ rand.intRange(0,shapes.length) ];
					for( let k=0 ; k<len && out.length < L ; ++k ) out.push( v );
					plain = !plain;
				}
				return out;
			};
			let held = (i,side) => {
				let f = this.formAt(i) || { wide: [] };
				if( f.pit || ( this.water == 'flooded' && this.wet.has(i) ) || f.arch == i || this.sets.has(i) ) return true;
				if( dress.lights.some( q => q.i == i && q.side == side ) ) return true;
				return dress.niches.some( ni => ni.side == side && this.bays[ni.bay].rows.includes(i) );
			};
			// A bulge a block from a niche (the hall turning back past it) would break into it.
			let nicheXY = [];
			for( let ni of dress.niches ) { let b = this.bays[ni.bay]; for( let t=-1 ; t<=1 ; ++t ) nicheXY.push( this.at( b.mid, t, 2, ni.side ) ); }
			let byNiche = (i,s) => { let [x,y] = this.at( i, 0, this.reach( i, s, true )+1, s ); return nicheXY.some( ([nx,ny]) => Math.abs(nx-x) <= 1 && Math.abs(ny-y) <= 1 ); };
			let runs = [], run = [];
			for( let i=0 ; i<=this.last ; ++i ) {
				if( i >= 2 && i <= this.last-2 && this.plainRow(i) ) { run.push(i); continue; }
				if( run.length ) runs.push( run );
				run = [];
			}
			for( let r of runs ) {
				let walls = track( r.length, [ [1,0], [0,1], [-1,0], [0,-1], [1,-1], [-1,1] ], [0,0] );
				let ceil = track( r.length, [ 1, -1 ], 0 );
				r.forEach( (i,k) => {
					let f = this.formAt(i) || { wide: [] }, sides = this.sidesOf(i), any = false, rough = { walls: {}, ceil: 0 };
					sides.forEach( (s,w) => {
						let o = walls[k][w];
						if( held(i,s) ) o = 0;
						if( o > 0 && ( f.wide.includes(s) || this.taken( i, s, -1, 1, 2, 3, l[i].feet-3, l[i].feet+5 ) || byNiche(i,s) ) ) o = 0;
						rough.walls[s] = o;
						any = any || o != 0;
					} );
					let c = ceil[k];
					if( c > 0 && ( f.tall || this.taken( i, undefined, -2, 2, -2, 2, l[i].feet+3, l[i].feet+6, r[0], r[r.length-1] ) ) ) c = 0;
					if( f.arch == i || this.sets.has(i) ) c = 0;
					rough.ceil = c;
					any = any || c != 0;
					if( any ) dress.rough.set( i, rough );
				} );
			}
		}

		// A squeeze (Squeeze): from to to plain rows in a row 1 high (the body crawls at 0.8, js/body.js),
		// narrow% of them 1 wide too, on rows with nothing on them; a vent in the floor at its first,
		// the way the story walks it. dress.crawls: [ { rows, narrow, vent: i } ].
		squeezeIt(rand) {
			if( !rand.chance100( Squeeze.chance ) ) return;
			let dress = this.dress;
			let bare = (i) => {
				let f = this.formAt(i) || { wide: [] };
				return i >= 2 && i <= this.last-2 && this.plainRow(i) && !f.pit && !this.wet.has(i) && f.arch === undefined && !this.sets.has(i) && !f.tall && !f.wide.length
					&& !dress.lights.some( q => Math.abs(q.i-i) <= 1 ) && !dress.niches.some( ni => this.bays[ni.bay].rows.includes(i) );
			};
			let len = rand.intRange( Squeeze.from, Squeeze.to+1 ), narrow = rand.chance100( Squeeze.narrow );
			let startsOf = (len) => { let out = []; for( let i=2 ; i+len-1<=this.last-2 ; ++i ) { let ok = true; for( let j=i ; j<i+len && ok ; ++j ) ok = bare(j); if( ok ) out.push(i); } return out; };
			let starts = startsOf( len );
			while( !starts.length && len > Squeeze.from ) starts = startsOf( --len );
			if( !starts.length ) { dress.unlit.push( this.id+': no straight bare stretch of '+len+' blocks for a squeeze' ); return; }
			let i0 = starts[ rand.intRange( 0, starts.length ) ], rows = [];
			for( let i=i0 ; i<i0+len ; ++i ) {
				rows.push( i );
				let r = dress.rough.get(i) || { walls: {}, ceil: 0 };
				r.ceil = -2;	// 1 high
				for( let s of this.sidesOf(i) ) r.walls[s] = narrow ? -1 : 0;
				dress.rough.set( i, r );
			}
			dress.crawls.push( { rows, narrow, vent: i0 } );
		}

		// Across row i (straight) toward side: its open columns' reach (1, a block more where widened,
		// one more or less where rough), and the top of a column o across (feet-1 where it's rock).
		reach(i,side,held) { let r = this.dress.rough.get(i); return 1 + ( this.wideAt(i,side) ? 1 : 0 ) + ( r && !held ? ( r.walls[side] || 0 ) : 0 ); }
		topAt(i,side,o,held) {
			let l = this.line, f = this.formAt(i) || { wide: [] }, r = this.dress.rough.get(i);
			if( o > this.reach( i, side, held ) ) return l[i].feet-1;
			return l[i].feet + 2 + ( f.tall ? 1 : 0 ) + ( r ? r.ceil : 0 );
		}

		// ---- Add-ons ----
		// Planned in world blocks before the piece is sized: a ledge first, then a stub, then alcoves, each
		// by its chance (AddOnChance) or as opts.want insists, on a host the seed picks among those that fit.
		planAddOns() {
			let rand = rng( this.seed, this.areaKind, 'hall', this.id, 'addons' );
			this.addons = [];
			this.raise = new Map();	// a column's key → the least top of its open (before a loggia or balcony)
			this.used = new Set();	// rows an add-on holds
			for( let slot of [ 'ledge', 'stub', 'alcoves' ] ) for( let job of this.jobsFor( slot, rand ) ) {
				let tries = slot == 'alcoves' && this.n >= 36 ? 2 : 1;	// a long hall may have two groups of alcoves
				for( let t=0 ; t<tries ; ++t ) {
					let made = null;
					for( let kind of job.kinds ) if( ( made = this.hostFor( kind, rand ) ) ) break;
					for( let again=0 ; !made && job.want && t == 0 && again < WantAgain ; ++again ) made = this.hostFor( job.kinds[0], rand );
					if( !made ) {
						if( job.want && t == 0 ) throw new Error( 'Hall '+this.id+': want.'+job.kinds[0]+', but no stretch has room for one: an add-on needs plain rows (7, or 4, or for alcoves 1, and a row each side), away from the doorways, with no pit or squeeze, widened alike, and rock clear of the rest of the hall, the rooms, its niches, lights and timber posts (hostOk, addOnFits)' );
						break;
					}
					this.addons.push( made );
					for( let r=made.r0 ; r<=made.r1 ; ++r ) {
						this.used.add( r );
						let rough = this.dress.rough.get(r);
						if( rough ) for( let s of made.sides ) if( rough.walls[s] ) rough.walls[s] = 0;	// held straight
					}
					for( let [k,top] of made.raise ) this.raise.set( k, Math.max( top, this.raise.has(k) ? this.raise.get(k) : -Infinity ) );
				}
			}
		}
		// What a slot makes: [ { kinds, want } ]; the ledge's a balcony BalconyShare in 100 (its own
		// draw), a loggia where none fits.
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
			let balcony = rng( this.seed, this.areaKind, 'hall', this.id, 'balcony' ).chance100( BalconyShare );
			return [ { kinds: balcony ? ['balcony','loggia'] : ['loggia'], want: false } ];
		}
		// An add-on of this kind on a host the seed picks, or null: in the longest window that has room
		// (Windows), host c and the rows st.lo..st.hi about it its blocks may take.
		hostFor(kind,rand) {
			let pick = (list) => list[ rand.intRange( 0, list.length ) ];
			let range = (lo,hi) => rand.intRange( lo, hi+1 );
			for( let [lo,hi] of Windows[kind] ) {
				let hosts = [];
				for( let c=3 ; c<=this.last-3 ; ++c ) if( this.plainRow(c) ) hosts.push( c );
				for( let k=hosts.length-1 ; k>0 ; --k ) { let j = rand.intRange( 0, k+1 ); [ hosts[k], hosts[j] ] = [ hosts[j], hosts[k] ]; }
				for( let c of hosts ) {
					let st = { lo, hi, r0: c+lo-1, r1: c+hi+1 };
					let sides = this.sidesOf(c);
					if( rand.chance100(50) ) sides.reverse();
					for( let s of sides ) {
						let a = kind == 'loggia' || kind == 'balcony' ? this.ledgeAt( kind, c, s, pick, range, st ) : kind == 'stub' ? this.stubAt( c, s, pick, range, st ) : this.alcovesAt( c, s, pick, range, st );
						if( a && this.hostOk( c, a ) && this.addOnFits( a ) ) return a;
					}
				}
			}
			return null;
		}
		// Whether its held rows (r0..r1) are plain, level at its host's floor, held by none, no pit or
		// squeeze, widened alike on its sides, and no arch over a ledge's raised front.
		hostOk(c,a) {
			let l = this.line;
			if( a.r0 < 2 || a.r1 > this.last-2 ) return false;
			for( let r=a.r0 ; r<=a.r1 ; ++r ) {
				let f = this.formAt(r) || { wide: [] };
				if( this.used.has(r) || !this.plainRow(r) || l[r].feet != l[c].feet || l[r].dir != l[c].dir ) return false;
				if( f.pit ) return false;
				if( ( f.arch == r || this.sets.has(r) ) && ( a.arched || [] ).includes(r) ) return false;
				if( a.sides.some( s => this.wideAt(r,s) != this.wideAt(c,s) ) ) return false;
				if( this.dress.crawls.some( q => q.rows.includes(r) ) ) return false;
			}
			return true;
		}
		// Whether its open blocks keep clear: of the hall's columns beyond its held rows (a block of rock
		// between), of anyone else's space (3: their seal and margin), of the niches (a block round them),
		// of a light's wall, of the other add-ons (a block of rock) and of a timber set's posts.
		addOnFits(a) {
			let { Compass } = parts(), l = this.line;
			let posts = [];
			for( let i of this.sets ) for( let s of this.sidesOf(i) ) posts.push( this.at( i, 0, this.reach(i,s)+1, s ) );
			let lamps = this.dress.lights.map( q => [ ...this.at( q.i, 0, q.off+1, q.side ), q.i ] );
			let nicheBlocks = this.dress.niches.map( ni => { let b = this.bays[ni.bay]; return [ -1, 0, 1 ].map( t => [ ...this.at( b.mid, t, 2, ni.side ), l[b.mid].feet+1 ] ); } );
			let seen = new Set();
			for( let [x,y,z] of a.open ) {
				for( let blocks of nicheBlocks ) for( let [nx,ny,nz] of blocks ) if( Math.abs(nx-x) <= 1 && Math.abs(ny-y) <= 1 && Math.abs(nz-z) <= 1 ) return false;
				for( let [lx,ly,i] of lamps ) if( lx == x && ly == y && z >= l[i].feet && z <= l[i].feet+2 ) return false;
				if( seen.has( key(x,y) ) ) continue;
				seen.add( key(x,y) );
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) {
					let c = this.cols.get( key(x+dx,y+dy) );
					if( c && ( c.i < a.r0 || c.i > a.r1 ) ) return false;
				}
				if( this.others( [ x-3, y-3, z-3, x+4, y+4, z+4 ] ) ) return false;
				for( let b of this.addons ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( b.xy.has( key(x+dx,y+dy) ) ) return false;
				for( let [px,py] of posts ) if( px == x && py == y ) return false;
			}
			a.xy = seen;
			void Compass;
			return true;
		}
		// The frame on host c, side s: (t along from its row, o out from the middle) → world x,y, the
		// wall's inner face at o = 2, a block further out where widened (bare: o from the middle).
		frameOn(c,s,bare) {
			let w = !bare && this.wideAt(c,s) ? 1 : 0;
			return (t,o) => this.at( c, t, o+w, s );
		}
		// Whether row c+t on side s has a colonnade's column before its wall (its bay's middle row).
		pillar(c,s,t) { let f = this.formAt(c+t); return !!f && !!f.colonnade && this.bays.some( b => b.form == f && b.mid == c+t ); }
		addOn(kind,c,sides,what,st) {
			let a = { kind, i: c, r0: st.r0, r1: st.r1, sides, what, feet: this.line[c].feet, open: [], mats: [], raise: new Map(), decor: [], traps: [] };
			a.cut = (xy,z0,z1) => { for( let z=z0 ; z<=z1 ; ++z ) a.open.push( [ xy[0], xy[1], z ] ); };
			a.put = (xy,z,mat) => a.mats.push( [ xy[0], xy[1], z, mat ] );
			return a;
		}

		// Alcoves: shallow recesses in the wall down to the floor one can step into. A single one 1 to 3
		// wide; a pair facing or side by side; or three side by side. 1 or 2 deep, 2 or 3 high.
		alcovesAt(c,s,pick,range,st) {
			let lo = st.lo, hi = st.hi, span = hi-lo+1;
			let group = pick( span >= 7 ? [ 'single', 'single', 'pair facing', 'pair side by side', 'triplet' ] : span >= 4 ? [ 'single', 'single', 'pair facing', 'pair side by side' ] : [ 'single', 'pair facing' ] );
			let depth = range(1,2), high = range(2,3), feet = this.line[c].feet;
			let mid = lo + ( (span-1) >> 1 ) + ( span % 2 ? 0 : range(0,1) );
			let across = () => { let w = range( 1, Math.min( 3, span ) ); return w == 3 ? [ mid-1, mid+1 ] : w == 2 ? ( t => [ t, t+1 ] )( mid+range(-1,0) ) : [ mid, mid ]; };
			let rows = [], sides = [s];
			if( group == 'single' ) rows.push( [ s, ...across() ] );
			else if( group == 'pair facing' ) { let [t0,t1] = across(); sides = [ s, (s+2)%4 ]; for( let side of sides ) rows.push( [ side, t0, t1 ] ); }
			else if( group == 'pair side by side' ) { if( range(0,1) ) rows.push( [ s, mid-1, mid-1 ], [ s, mid+1, mid+1 ] ); else { let t = range(0,1) ? lo : hi-3; rows.push( [ s, t, t ], [ s, t+3, t+3 ] ); } }
			else { let step = range(2,3); for( let t of [-step,0,step] ) rows.push( [ s, mid+t, mid+t ] ); }
			for( let r of rows ) if( this.pillar( c, r[0], r[1] ) && r[1] == r[2] ) { r[1] += 1; r[2] += 1; }
			if( rows.some( r => r[1] == r[2] && this.pillar( c, r[0], r[1] ) ) || rows.some( r => r[1] < lo || r[2] > hi ) ) return null;
			let what = group+', '+depth+' deep, '+high+' high'+( group == 'triplet' ? ', every '+(rows[1][1]-rows[0][1])+' blocks' : '' );
			let a = this.addOn( 'alcoves', c, sides, what, st );
			a.alcoves = [];
			for( let [side,t0,t1] of rows ) {
				let F = this.frameOn( c, side );
				for( let t=t0 ; t<=t1 ; ++t ) for( let o=2 ; o<2+depth ; ++o ) a.cut( F(t,o), feet, feet+high-1 );
				let m = Math.round( (t0+t1)/2 );
				a.alcoves.push( { side, width: t1-t0+1, floor: [ ...F(m,2), feet ] } );
				a.decor.push( { site: 'alcove', at: [ ...F(m,1+depth), feet ], why: 'the floor of an alcove: a statue, an urn or a light' } );
				if( t0 == t1 ) { let o0 = F(0,0), o1 = F(0,-1); a.traps.push( { site: 'alcove', kinds: [ 'fireball shooter' ], why: 'the back wall of a 1-wide alcove, facing across the hall', nozzle: [ ...F(t0,2+depth), feet+1 ], face: [ o1[0]-o0[0], o1[1]-o0[1] ] } ); }
			}
			a.reach = a.alcoves[0].floor;
			return a;
		}

		// A stub: a closet or workroom off the hall, 3 to 5 along and 2 to 4 deep, its ceiling 3 to 5 over
		// its floor, joined open, by a doorway 1 to 3 across, or by a plain door (Ken, 3 Dec 2026, h11);
		// rarely (1 in 10) a passage 1 to 3 long comes first.
		stubAt(c,s,pick,range,st) {
			let { Mat } = parts(), G = this.frameOn( c, s ), feet = this.line[c].feet;
			let join = pick( [ 'open', 'doorway', 'doorway', 'door' ] );
			let passage = range(0,9) == 0 ? range(1,3) : 0;
			let wide = range( 3, Math.min( 5, st.hi-st.lo+1 ) ), deep = range(2,4), ceil = range(3,5);
			if( wide < 3 ) return null;
			let s0 = -Math.floor( (wide-1)/2 ) - ( wide == 4 ? range(0,1) : 0 ), s1 = s0 + wide - 1;
			let at = st.lo < 0 ? 0 : range( st.lo-s0, st.hi-s1 );
			let F = (t,o) => G( t+at, o );
			let dw = join == 'doorway' ? range(1,Math.min(3,wide)) : 1, d0 = dw == 3 ? -1 : dw == 2 ? range(-1,0) : 0, d1 = d0+dw-1;
			let pw = join == 'open' ? range(1,3) : dw, p0 = pw == dw ? d0 : pw == 3 ? -1 : pw == 2 ? range(-1,0) : 0, p1 = p0+pw-1;
			let col = this.pillar( c, s, at ) ? 1 : 0;	// a colonnade's column before the middle row: a way 1 wide beside it
			if( dw == 1 ) { d0 += col; d1 += col; }
			if( pw == 1 ) { p0 += col; p1 += col; }
			let what = ( join == 'open' ? 'entirely open' : join == 'doorway' ? 'an open doorway '+dw+' across' : 'a closed door' )+( passage ? ', after a passage '+passage+' long and '+pw+' wide' : '' )+', '+wide+'×'+deep+', '+ceil+' to its ceiling';
			let a = this.addOn( 'stub', c, [s], what, st );
			Object.assign( a, { join, passage, width: wide, depth: deep, ceiling: ceil } );
			for( let o=2 ; o<2+passage ; ++o ) for( let t=p0 ; t<=p1 ; ++t ) a.cut( F(t,o), feet, feet+( join == 'open' ? 2 : 1 ) );
			let face = 2+passage, in0 = join == 'open' ? face : face+1;
			for( let o=in0 ; o<in0+deep ; ++o ) for( let t=s0 ; t<=s1 ; ++t ) a.cut( F(t,o), feet, feet+ceil-1 );
			if( join == 'doorway' ) for( let t=d0 ; t<=d1 ; ++t ) a.cut( F(t,face), feet, feet+1 );
			if( join == 'door' ) { a.put( F(d0,face), feet, Mat.PLAIN_DOOR_LATCH ); a.put( F(d0,face), feet+1, Mat.PLAIN_DOOR ); }
			a.reach = [ ...F( 0, in0+Math.floor(deep/2) ), feet ];
			a.decor.push( { site: 'stub', at: [ ...F( 0, in0+deep-1 ), feet ], why: 'a stub\'s back wall: a workroom\'s or a closet\'s props' } );
			return a;
		}

		// A ledge up the wall (Ken, 3 Dec 2026, b24: "a balcony is partly inset, and loggia are fully
		// inset"): set into the wall, 3 to 5 along and 2 or 3 deep, its floor 3 to 5 over the hall's; a
		// balcony's front edge a block out over the hall's floor. Up to it a ladder in a slot in the wall
		// at one end, or a narrow stair (1 or 2 wide) in the rock: straight, with a landing, or turning
		// back. A balcony stands only where the hall under its edge is 3 wide and keeps UnderEdge open.
		ledgeAt(kind,c,s,pick,range,st) {
			let { Compass } = parts(), feet = this.line[c].feet, C = Compass[s];
			let balcony = kind == 'balcony';
			let access = pick( [ 'ladder', 'stair' ] ), high = balcony ? range(UnderEdge+1,5) : range(3,5), deep = range(2,3), sw = range(1,2);
			let G = this.frameOn( c, s ), G0 = this.frameOn( c, s, true ), sign = range(0,1) ? 1 : -1, F = (t,o) => G( sign*t, o );
			let L = sign > 0 ? st.lo : -st.hi, H = sign > 0 ? st.hi : -st.lo;
			let rows = H-L+1, h1 = Math.ceil( (high-1)/2 );
			let shape = access == 'ladder' ? 'ladder' : pick( [ 'straight', 'straight', 'with a landing', 'turning back', 'turning back' ] );
			let need = shape == 'ladder' ? 1 : shape == 'turning back' ? h1+2 : shape == 'straight' ? high+1 : high+2;
			if( need > rows ) return null;
			let before = shape == 'ladder' || shape == 'turning back';
			let wide = Math.min( range(3,5), before ? rows-need : rows ), bf = feet+high;
			if( wide < 3 ) return null;
			let lo = before ? L+need : Math.max( L, L+need-wide ), hi = H-wide+1;
			if( lo > hi ) return null;
			let b0 = range( lo, hi ), b1 = b0+wide-1;
			let way = shape == 'ladder' || shape == 'turning back' ? b0-1 : b1-need+1;
			if( this.pillar( c, s, sign*way ) ) return null;
			if( balcony ) for( let t=b0 ; t<=b1 ; ++t ) {
				// Each row its edge hangs over: 3 wide across (the far wall swerving in nowhere), and the
				// hall's ceiling over the edge's column under the edge's floor.
				let r = c + sign*t, rough = this.dress.rough.get(r);
				if( rough && ( rough.walls[(s+2)%4] || 0 ) < 0 && !this.wideAt(r,(s+2)%4) ) return null;
				if( this.topAt( r, s, 1 + ( this.wideAt(r,s) ? 1 : 0 ), true ) > bf-2 ) return null;
			}
			let what = wide+'×'+deep+', '+high+' up, by '+( access == 'ladder' ? 'a ladder in a slot in the wall' : 'a stair '+sw+' wide, '+shape );
			let a = this.addOn( kind, c, [s], what, st );
			a.edge = [];
			a.front = [];	// its front row over the hall, one block a row ([x,y,bf]: a balcony's edge, a loggia's open front), where its lamps hang (Carving.layOil)
			Object.assign( a, { access, shape, height: high, width: wide, depth: deep, stairWidth: access == 'stair' ? sw : 0 } );
			a.arched = [];
			for( let t=b0 ; t<=b1 ; ++t ) a.arched.push( c + sign*t );
			for( let t=b0 ; t<=b1 ; ++t ) {
				for( let o=2 ; o<2+deep ; ++o ) a.cut( F(t,o), bf, bf+2 );
				for( let o=-2 ; o<=2 ; ++o ) { let [x,y] = G0( sign*t, o ); a.raise.set( key(x,y), bf+2 ); }
				a.front.push( [ ...F( t, balcony ? 1 : 2 ), bf ] );
				if( balcony ) {
					let [x,y] = F(t,1);
					a.cut( [x,y], bf, bf+2 );
					a.edge.push( [ x, y, bf ] );
					a.raise.set( key(x,y), bf-2 );
				}
			}
			a.reach = [ ...F( b0+1, 2 ), bf ];
			a.decor.push( { site: kind, at: [ ...F( Math.round( (b0+b1)/2 ), balcony ? 1 : 2 ), bf ], why: 'a '+kind+'\'s edge over the hall: a light, a lurker, a railing' } );
			let lane = (o0,t,floor,top) => { for( let o=o0 ; o<o0+sw ; ++o ) { a.cut( F(t,o), floor, floor+2 ); if( floor > feet ) a.put( F(t,o), floor-1, top ? 'FLOOR' : 'STEP' ); } };
			if( shape == 'ladder' ) {
				let slot = F(b0-1,2);
				a.cut( slot, feet, bf+1 );
				for( let z=feet ; z<bf ; ++z ) a.put( slot, z, LadderOn(C) );
			}
			else if( shape == 'turning back' ) {
				let e = b0-1, back = 3+sw, floor = feet;
				for( let o=2 ; o<back ; ++o ) a.cut( F(e,o), feet, feet+1 );
				lane( back, e, feet );
				for( let t=e-1 ; t>=e-h1 ; --t ) lane( back, t, ++floor );
				lane( back, e-h1-1, floor ); lane( 3, e-h1-1, floor );
				let t2 = e-h1;
				if( high-h1 == h1 ) lane( 3, t2++, floor );
				for( let t=t2 ; t<=e ; ++t ) lane( 3, t, ++floor );
				if( floor != bf ) throw new Error( 'Hall '+this.id+': its '+kind+' stair arrives at '+floor+', not '+bf );
			}
			else {
				let o0 = 3+deep, t0 = b1-need+1, floor = feet, half = Math.ceil( high/2 ), landed = false, step = 0;
				for( let o=2 ; o<o0 ; ++o ) a.cut( F(t0,o), feet, feet+1 );
				lane( o0, t0, feet );
				for( let t=t0+1 ; t<=b1 ; ++t ) {
					if( shape == 'with a landing' && step == half && !landed ) landed = true;
					else { floor += 1; step += 1; }
					lane( o0, t, floor, t == b1 );
				}
				a.cut( F(b1,o0-1), bf, bf+2 );
				if( floor != bf ) throw new Error( 'Hall '+this.id+': its '+kind+' stair arrives at '+floor+', not '+bf );
			}
			return a;
		}

		// ---- The blocks ----
		carve() {
			let { Mat, Piece, Compass, isOpen, bk, MatName } = parts();
			let l = this.line, cols = this.cols, last = this.last;
			// The forms' columns: a widened side's (a colonnade's), a rough wall's bulge; a rough wall
			// pinched in, or a narrow squeeze's, takes its edge column away.
			for( let i=0 ; i<=last ; ++i ) {
				if( l[i].turn || !this.plainRow(i) ) continue;
				for( let s of this.sidesOf(i) ) {
					let sign = s == (l[i].dir+1)%4 ? 1 : -1, reach = this.reach( i, s );
					for( let o=2 ; o<=reach ; ++o ) { let [x,y] = this.at( i, 0, o, s ); if( !cols.has( key(x,y) ) ) cols.set( key(x,y), { x, y, i, o: sign*o, feet: l[i].feet } ); }
					if( reach < 1 ) { let [x,y] = this.at( i, 0, 1, s ); let c0 = cols.get( key(x,y) ); if( c0 && c0.i == i ) cols.delete( key(x,y) ); }
				}
			}
			// Its size: every column, the add-ons' blocks, Margin round them.
			let ox = Infinity, oy = Infinity, ex = -Infinity, ey = -Infinity;
			for( let c of cols.values() ) { ox = Math.min( ox, c.x ); oy = Math.min( oy, c.y ); ex = Math.max( ex, c.x ); ey = Math.max( ey, c.y ); }
			let fs = l.map( p => p.feet ), oz = Math.min( ...fs ) - 4, ez = Math.max( ...fs ) + 8;
			ox -= Margin+1; oy -= Margin+1; ex += Margin+2; ey += Margin+2;	// a niche's rock, a post, the room's row past a doorway
			for( let a of this.addons ) for( let [x,y,z] of a.open ) { ox = Math.min( ox, x-Margin ); oy = Math.min( oy, y-Margin ); oz = Math.min( oz, z-Margin ); ex = Math.max( ex, x+Margin+1 ); ey = Math.max( ey, y+Margin+1 ); ez = Math.max( ez, z+Margin+1 ); }
			let w = ex-ox, d = ey-oy, h = ez-oz;
			let piece = this.piece = new Piece( this.id, w, d, h, 0 );
			piece.place( ox, oy, oz, 0 );
			let reserved = this.reserved = new Uint8Array( w*d*h );
			let idx = (lx,ly,lz) => (lx*d + ly)*h + lz;
			let L = (x,y,z) => [ x-ox, y-oy, z-oz ];
			let open = (lx,ly,lz) => {
				if( piece.get(lx,ly,lz) != Mat.VOID ) throw new Error( 'Hall '+this.id+': ('+bk(lx,ly,lz)+') is opened twice, or opened where something was built' );
				piece.set( lx, ly, lz, Mat.OPEN );
			};
			let set = (x,y,z,m) => piece.set( ...L(x,y,z), m );
			let get = (x,y,z) => piece.get( ...L(x,y,z) );
			// Each column's floor and top. A step's column (higher than a neighbour along the line's row
			// before or after) is filled from the lower floor to under its own, its top a STEP.
			for( let c of cols.values() ) {
				let low = c.feet;
				for( let j of [ c.i-1, c.i+1 ] ) if( j >= 0 && j <= last && ( l[j].rise || l[c.i].rise ) && Math.abs( j - c.i ) == 1 ) low = Math.min( low, l[j].feet );
				c.low = low;
			}
			for( let c of cols.values() ) {
				let besides = c.feet;
				for( let C of Compass ) { let q = cols.get( key(c.x+C.x,c.y+C.y) ); if( q ) besides = Math.max( besides, q.feet ); }
				let i = c.i, p = l[i], top;
				if( p.turn || c.o === null ) top = c.feet + 2;
				else {
					let s = c.o > 0 ? (p.dir+1)%4 : (p.dir+3)%4;
					top = this.plainRow(i) ? this.topAt( i, s, Math.abs(c.o) ) : c.feet + 2;
					if( this.plainRow(i) && c.o == 0 ) top = this.topAt( i, (p.dir+1)%4, 0 );
				}
				if( top >= c.feet ) top = Math.max( top, besides + 2 );	// the ceiling climbs with a step, a block ahead of it
				if( this.raise.has( key(c.x,c.y) ) ) top = Math.max( top, this.raise.get( key(c.x,c.y) ) );
				c.top = top;
				let [lx,ly] = L(c.x,c.y,0);
				for( let z=c.low ; z<c.feet ; ++z ) piece.set( lx, ly, z-oz, z == c.feet-1 ? Mat.STEP : Mat.FLOOR );
				for( let z=c.feet ; z<=top ; ++z ) open( lx, ly, z-oz );
			}
			// A loggia's or balcony's front over a widening: its column opened on up to the raise.
			for( let [k,top] of this.raise ) {
				if( cols.has(k) ) continue;
				let [x,y] = k.split(',').map(Number), host = this.addons.find( a => a.raise.has(k) ), feet = host.feet;
				if( get( x, y, feet ) != Mat.OPEN ) continue;	// rock: not widened here
				let z = feet;
				while( get( x, y, z ) != Mat.VOID ) ++z;
				for( ; z <= top ; ++z ) open( ...L(x,y,z) );
			}
			// The bays' forms: a colonnade's columns, arches and timber sets, pits, water.
			this.posts = [];
			for( let b of this.bays ) {
				let f = b.form, p = l[b.mid], feet = p.feet;
				if( f.colonnade ) for( let s of f.wide ) {
					let [x,y] = this.at( b.mid, 0, 2, s ), top = this.topAt( b.mid, s, 2 );
					for( let z=feet ; z<=top ; ++z ) set( x, y, z, z == feet || z == top ? Mat.CAPITAL : Mat.COLUMN );
				}
				if( f.pit ) {
					let first = !this.bays.some( q => q.form.pit && q.rows[2] == b.rows[0]-1 ), lastPit = !this.bays.some( q => q.form.pit && q.rows[0] == b.rows[2]+1 );
					b.rows.forEach( (r,k) => {
						for( let o=-1 ; o<=1 ; ++o ) {
							let [x,y] = this.at( r, 0, o );
							open( ...L(x,y,feet-2) );
							if( o == 0 ) { set( x, y, feet-1, Mat.BRIDGE ); continue; }
							open( ...L(x,y,feet-1) );
							if( ( k == 0 && first ) || ( k == 2 && lastPit ) ) set( x, y, feet-2, Mat.RUBBLE );	// one who falls climbs out
						}
					} );
				}
			}
			let arches = new Set( this.bays.filter( b => b.form.arch !== undefined ).map( b => b.form.arch ) );
			for( let i of [ ...arches, ...this.sets ] ) {
				let p = l[i], f = this.formAt(i) || { wide: [] }, top = this.topAt( i, (p.dir+1)%4, 0 );
				for( let s of this.sidesOf(i) ) {
					let out = this.reach( i, s );
					for( let z=p.feet+2 ; z<=top ; ++z ) set( ...this.at( i, 0, out, s ), z, Mat.ARCH );
					if( f.tall ) set( ...this.at( i, 0, out-1, s ), top, Mat.ARCH );
					if( this.sets.has(i) ) {
						for( let o=0 ; o<out ; ++o ) set( ...this.at( i, 0, o, s ), top, Mat.ARCH );
						let [x,y] = this.at( i, 0, out+1, s );
						this.posts.push( [ ...L(x,y,p.feet), top-oz ] );
					}
				}
				if( f.tall ) set( p.x, p.y, top, Mat.ARCH );
			}
			// Water: a channel down the middle (a block deep in place of the floor); flooded, across it
			// all but the rows against dry floor (a step out of it) and a widened side (a ledge).
			if( this.water == 'channel' ) for( let i of this.wet ) set( l[i].x, l[i].y, l[i].feet-1, Mat.WATER );
			else if( this.water == 'flooded' ) for( let i of this.wet ) {
				if( !this.wet.has(i-1) || !this.wet.has(i+1) ) continue;
				for( let c of cols.values() ) if( c.i == i && ( c.o === null || Math.abs(c.o) <= 1 ) ) set( c.x, c.y, c.feet-1, Mat.WATER );
			}
			else if( this.water != 'none' ) throw new Error( 'Hall '+this.id+': water '+this.water+', not channel or flooded' );
			this.doorways();
			this.carveAddOns( open, idx );
			// Niches, before the seal so it closes round them.
			let rock = (lx,ly,lz) => piece.has(lx,ly,lz) && piece.get(lx,ly,lz) == Mat.VOID && !reserved[ idx(lx,ly,lz) ];
			this.niches = [];
			for( let ni of this.dress.niches ) {
				let b = this.bays[ni.bay], C = Compass[ni.side];
				let blocks = [-1,0,1].map( t => L( ...this.at( b.mid, t, 2, ni.side ), l[b.mid].feet+1 ) );
				Carving.prototype.nicheFits( piece, blocks, C, this.id+' (in its own grid)', rock );
				for( let q of blocks ) open( ...q );
				this.niches.push( { blocks, niche: ni } );
			}
			// Timber sets' posts, into rock no one has.
			this.postsLeft = 0;
			for( let [lx,ly,bottom,top] of this.posts ) {
				let clear = true;
				for( let z=bottom ; z<=top ; ++z ) clear = clear && rock( lx, ly, z );
				if( !clear ) { this.postsLeft++; continue; }
				for( let z=bottom ; z<=top ; ++z ) piece.set( lx, ly, z, Mat.ARCH );
			}
			this.seal( isOpen );
			// A balcony's edge as built: a floor under its open, UnderEdge open (or a column) under that.
			let under = (m) => isOpen(m) || m == Mat.COLUMN || m == Mat.CAPITAL;
			for( let a of this.addons ) for( let [lx,ly,lz] of a.edge || [] ) {
				let clear = 0;
				while( clear < UnderEdge && under( piece.get( lx, ly, lz-2-clear ) ) ) clear++;
				if( !isOpen( piece.get( lx, ly, lz ) ) || piece.get( lx, ly, lz-1 ) != Mat.FLOOR || clear < UnderEdge ) throw new Error( 'Hall '+this.id+': its balcony at block '+a.i+' ('+a.what+') has its edge at ('+bk(lx,ly,lz)+') over '+MatName[piece.get( lx, ly, lz-1 )]+' with '+clear+' open under it, not floor over '+UnderEdge );
			}
			// What lies in the niches; the lights; a vent at each squeeze.
			let world = { get: (x,y,z) => get(x,y,z), set: (x,y,z,m) => set(x,y,z,m) };
			for( let { blocks, niche } of this.niches ) Carving.prototype.fillNiche( world, blocks.map( ([lx,ly,lz]) => [ lx+ox, ly+oy, lz+oz ] ), niche );
			let lit = { lights: [0,0,0,0,0], lightsOut: 0 };
			this.unlit = this.dress.unlit.slice();
			for( let q of this.dress.lights ) {
				let [x,y] = this.at( q.i, 0, q.off, q.side );
				if( !Carving.prototype.light.call( lit, piece, x-ox, y-oy, l[q.i].feet-oz, q.strength, q.out ) ) this.unlit.push( this.id+': block '+q.i+', its light\'s block is not open air' );
			}
			// A light in each alcove (Ken, 8 Dec 2026: "many of the Halls niches and alcoves and so forth don't
			// seem to have any light in them. but in general I think they should"): candles (AlcoveLight) on its
			// floor at the back, its decor site; in a ruined hall burnt down as often as a plain wall's light.
			let alcoveRand = rng( this.seed, this.areaKind, 'hall', this.id, 'alcove lights' ), outs = RoomThemes[this.areaKind].lighting.out;
			for( let dc of this.decor ) {
				if( dc.site != 'alcove' ) continue;
				let out = this.ruined && alcoveRand.chance100( outs.plain );
				if( !Carving.prototype.light.call( lit, piece, ...dc.at, AlcoveLight, out ) ) this.unlit.push( this.id+': its alcove at block '+dc.i+' has no open floor at its back for its light' );
			}
			for( let cr of this.dress.crawls ) {
				let p = l[cr.vent], [lx,ly,lz] = L( p.x, p.y, p.feet );
				if( piece.get(lx,ly,lz) != Mat.OPEN || isOpen( piece.get(lx,ly,lz-1) ) ) throw new Error( 'Hall '+this.id+': its squeeze at block '+cr.vent+' has no floor for its vent at ('+bk(lx,ly,lz)+')' );
				piece.set( lx, ly, lz, Mat.FLOOR_VENT );
			}
			this.lit = lit;
			this.size = this.measure();
		}

		// Cut the add-ons in, before the niches and the seal.
		carveAddOns(open,idx) {
			let { Mat, bk, MatName } = parts(), piece = this.piece, a0 = piece.at;
			let L = ([x,y,z]) => [ x-a0.x, y-a0.y, z-a0.z ];
			this.addOnBlock = new Uint8Array( piece.w*piece.d*piece.h );
			this.decor = [];
			for( let a of this.addons ) {
				let seen = new Set();
				for( let b of a.open ) {
					let q = L(b);
					if( seen.has( bk(...q) ) ) continue;
					seen.add( bk(...q) );
					if( piece.get(...q) != Mat.VOID ) throw new Error( 'Hall '+this.id+': its '+a.kind+' at block '+a.i+' ('+a.what+') opens ('+bk(...q)+'), where '+MatName[piece.get(...q)]+' is: addOnFits let it too near' );
					open( ...q );
					this.addOnBlock[ idx(...q) ] = 1;
				}
				for( let [x,y,z,mat] of a.mats ) {
					let q = L([x,y,z]), m = typeof mat == 'string' ? Mat[mat] : mat, have = piece.get(...q);
					if( m === undefined ) throw new Error( 'Hall '+this.id+': no material '+mat+' (js/carve.js, Mat)' );
					let ladder = MatName[m].startsWith( 'LADDER_' );
					if( ladder ? have != Mat.OPEN : have != Mat.VOID ) throw new Error( 'Hall '+this.id+': its '+a.kind+'\'s '+MatName[m]+' at ('+bk(...q)+') meets '+MatName[have] );
					piece.set( ...q, m );
				}
				a.reach = L(a.reach);
				if( a.edge ) a.edge = a.edge.map( L );
				if( a.front ) a.front = a.front.map( L );
				for( let dc of a.decor ) this.decor.push( { site: dc.site, i: a.i, at: L(dc.at), why: dc.why } );
				a.sites = a.traps.map( t => {
					let site = { site: t.site, kinds: t.kinds, i: a.i, why: t.why+' ('+a.kind+' at block '+a.i+')' };
					if( t.nozzle ) { site.nozzle = L(t.nozzle); site.face = t.face; }
					return site;
				} );
			}
		}

		// A doorway at each end: its row (the line's end block's, across) wall but for a door a block wide
		// and two high in its middle, a lip either side and a lintel; a rough opening, each top corner open
		// half the time by place, where the room or the hall is natural (h6). The room's blocks past the
		// row are left void and unsealed: the room's own.
		doorways() {
			let { Mat, Compass, hash100, bk, MatName } = parts();
			let piece = this.piece, a0 = piece.at, l = this.line;
			this.spots = this.route.ends.map( (e,end) => {
				let i = end ? this.last : 0, p = l[i], C = Compass[e.into], feet = p.feet;
				let natural = e.natural === undefined ? !this.worked : !!e.natural;	// optional: the hall's own kind
				let rough = natural || !this.worked;
				let cols = [ -1, 0, 1 ].map( o => { let [x,y] = this.at( i, 0, o ); return [ x-a0.x, y-a0.y ]; } );
				if( cols[0][0] + cols[0][1] > cols[2][0] + cols[2][1] ) cols.reverse();	// in increasing x or y, as the doors and decor read them (js/carve.js, hangDoors)
				let frame = [], beyond = [];
				if( !e.junction ) for( let k=0 ; k<3 ; ++k ) for( let z=feet ; z<feet+3 ; ++z ) {
					if( k == 1 && z < feet+2 ) continue;	// the door
					let [lx,ly] = cols[k], lz = z - a0.z;
					if( rough && k != 1 && z == feet+2 && hash100( lx+a0.x, ly+a0.y, z ) < 50 ) continue;
					if( piece.get(lx,ly,lz) != Mat.OPEN ) throw new Error( 'Hall '+this.id+': its doorway into '+e.room+' at ('+bk(lx,ly,lz)+') meets '+MatName[piece.get(lx,ly,lz)]+', not the hall\'s open end' );
					piece.set( lx, ly, lz, Mat.WALL );
					frame.push( [ lx, ly, lz ] );
				}
				for( let [lx,ly] of cols ) for( let z=feet-1 ; z<=feet+3 ; ++z ) {
					let b = [ lx+C.x, ly+C.y, z - a0.z ];
					if( !piece.has(...b) ) throw new Error( 'Hall '+this.id+': the room\'s blocks past its doorway into '+e.room+' fall outside its grid' );
					this.reserved[ (b[0]*piece.d + b[1])*piece.h + b[2] ] = 1;
					beyond.push( b );
				}
				return { end, room: e.room, into: e.into, i, feet, natural, rough, main: true, junction: !!e.junction, door: [ cols[1][0], cols[1][1], feet - a0.z ], cols, frame, beyond };
			} );
			// Where a hall branches off: its wall row's 3 blocks about the junction (2 from its middle: the
			// rows by a junction are no stretch's, so a gallery isn't widened there), from under the lowest
			// of their floors to over the highest's ceiling, left void for the branch (whose own end opens
			// there at block i's floor, a step from those either side: no door, just a connection; Ken, 5
			// Dec 2026), and whose seal closes round it (the carving's seal any gap left).
			for( let b of this.branches ) {
				let fs = [ -1, 0, 1 ].map( t => l[b.i+t].feet ), lo = Math.min( ...fs ), hi = Math.max( ...fs );
				for( let t=-1 ; t<=1 ; ++t ) {
					let [x,y] = this.at( b.i, t, 2, b.side );
					for( let z=lo-1 ; z<=hi+4 ; ++z ) {
						let lx = x-a0.x, ly = y-a0.y, lz = z-a0.z;
						if( piece.get(lx,ly,lz) != Mat.VOID ) throw new Error( 'Hall '+this.id+': its branch at block '+b.i+' meets '+MatName[piece.get(lx,ly,lz)]+' at ('+bk(lx,ly,lz)+') in its wall row' );
						this.reserved[ (lx*piece.d + ly)*piece.h + lz ] = 1;
					}
				}
			}
		}

		// The seal (as sealArrays, js/carve.js): every void block touching open space, all 26 ways,
		// becomes floor under it, ceiling over it, or wall beside it; the rooms' blocks past the
		// doorways stay void. Open space at the grid's edge is a loud error: Margin is too small.
		seal(isOpen) {
			let { Mat, bk } = parts(), p = this.piece, { w, d, h } = p, mat = p.mat, reserved = this.reserved;
			let near = [];
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near.push( (dx*d + dy)*h + dz );
			let space = (i) => isOpen( mat[i] ) || reserved[i] === 1;
			let sealed = 0, i = 0;
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) for( let z=0 ; z<h ; ++z, ++i ) {
				if( !isOpen( mat[i] ) ) continue;
				if( x == 0 || y == 0 || z == 0 || x == w-1 || y == d-1 || z == h-1 ) throw new Error( 'Hall '+this.id+': open space at ('+bk(x,y,z)+') reaches the edge of its grid, '+w+'×'+d+'×'+h+' (Margin)' );
				for( let o of near ) {
					let j = i+o;
					if( mat[j] != Mat.VOID || reserved[j] ) continue;
					mat[j] = space( j+1 ) ? Mat.FLOOR : space( j-1 ) ? Mat.CEILING : Mat.WALL;
					sealed += 1;
				}
			}
			this.sealed = sealed;
		}

		// The clear width and height at each plain row's middle: { width: [least, most], height: [least, most] }.
		measure() {
			let { Compass, isOpen } = parts(), p = this.piece, a = p.at, wid = [], hi = [];
			this.line.forEach( (u,i) => {
				if( i < 2 || i > this.last-2 || !this.plainRow(i) ) return;
				let A = Compass[(u.dir+1)%4], mx = u.x - a.x, my = u.y - a.y, z = u.feet - a.z;
				let mine = (x,y) => isOpen( p.get( x, y, z ) ) && !this.addOnBlock[ (x*p.d + y)*p.h + z ];
				let width = 1;
				for( let s of [1,-1] ) for( let r=1 ; mine( mx + A.x*r*s, my + A.y*r*s ) ; ++r ) width++;
				let height = 0;
				while( isOpen( p.get( mx, my, z+height ) ) ) height++;
				wid.push( width ); hi.push( height );
			} );
			let span = (v) => v.length ? [ Math.min( ...v ), Math.max( ...v ) ] : null;
			return { width: span(wid), height: span(hi) };
		}

		// Each doorway's landing: the level blocks one walks past it on the hall's floor before the first
		// that isn't (a step, another height); Infinity on a level hall. Under LandingLeast: a loud error.
		landings() {
			let { Compass } = parts(), cols = this.cols, a = this.piece.at;
			for( let s of this.spots ) {
				let x0 = s.door[0]+a.x, y0 = s.door[1]+a.y, feet = s.feet;
				let seen = new Map( [ [ key(x0,y0), 0 ] ] ), todo = [ [x0,y0] ], landing = Infinity;
				for( let k=0 ; k<todo.length ; ++k ) {
					let [x,y] = todo[k], dist = seen.get( key(x,y) );
					if( dist >= landing ) break;
					for( let C of Compass ) {
						let nx = x+C.x, ny = y+C.y, kk = key(nx,ny);
						if( seen.has(kk) || !cols.has(kk) ) continue;
						let c = cols.get(kk);
						if( c.feet != feet || c.low != c.feet ) { landing = Math.min( landing, dist ); continue; }
						seen.set( kk, dist+1 ); todo.push( [nx,ny] );
					}
				}
				s.landing = landing;
				if( landing < LandingLeast ) throw new Error( 'Hall '+this.id+': only '+landing+' level block'+(landing == 1 ? '' : 's')+' between its doorway into '+s.room+' and the first step; Ken wants 2 or 3 (h8)' );
			}
		}

		// Where traps can go (js/traps.js's kinds by their sites' rules), as data: nothing placed or rolled.
		trapSites() {
			let { Mat, Compass } = parts(), p = this.piece, a = p.at, l = this.line, last = this.last;
			let L = (x,y,z) => [ x-a.x, y-a.y, z-a.z ];
			let plain = (x,y,feet) => p.get( ...L(x,y,feet-1) ) == Mat.FLOOR && p.get( ...L(x,y,feet) ) == Mat.OPEN && p.get( ...L(x,y,feet+1) ) == Mat.OPEN;
			let out = this.traps = [];
			// A flight's foot: the level row at its lower end against it (the fire gout's).
			for( let i=1 ; i<=last ; ++i ) {
				if( !l[i].rise || l[i-1].rise ) continue;
				let j = i;
				while( j+1 <= last && l[j+1].rise ) ++j;
				let foot = l[i].rise > 0 ? i-1 : j;	// up from i-1, or down to j
				let plates = [];
				for( let o=-1 ; o<=1 ; ++o ) { let [x,y] = this.at( foot, 0, o ); if( plain( x, y, l[foot].feet ) ) plates.push( L( x, y, l[foot].feet-1 ) ); }
				if( plates.length && !l[foot].turn ) out.push( { site: 'stair foot', kinds: [ 'fire gout' ], i: foot, why: 'the foot of the flight at blocks '+i+'..'+j, plates } );
				i = j;
			}
			// A level turn: a nozzle in the wall ahead of one coming from the hall's start, the second block
			// up, facing back (the fireball shooter's).
			for( let i=1 ; i<last ; ++i ) {
				let q = l[i];
				if( !q.turn || l[i-1].feet != q.feet || l[i+1].feet != q.feet ) continue;
				let D = Compass[q.dir], z = q.feet+1;
				let nozzle = L( q.x + D.x*2, q.y + D.y*2, z ), before = L( q.x + D.x, q.y + D.y, z );
				if( p.get( ...nozzle ) != Mat.WALL || p.get( ...before ) != Mat.OPEN || p.get( before[0], before[1], before[2]-1 ) != Mat.OPEN ) continue;
				out.push( { site: 'turn', kinds: [ 'fireball shooter' ], i, why: 'the turn at block '+i, nozzle, face: [ -D.x, -D.y ] } );
			}
			// The plain row nearest the middle whose row is three blocks of plain floor between walls two
			// high (the wall spear's: its button the middle, its walls either end).
			let order = [];
			for( let i=2 ; i<=last-2 ; ++i ) order.push( i );
			order.sort( (x,y) => Math.abs( x-last/2 ) - Math.abs( y-last/2 ) || x-y );
			for( let i of order ) {
				if( !this.plainRow(i) ) continue;
				let u = l[i], A = Compass[(u.dir+1)%4], feet = u.feet;
				let row = [-1,0,1].every( r => plain( u.x + A.x*r, u.y + A.y*r, feet ) );
				let wall = (r) => [0,1].every( j => p.get( ...L( u.x + A.x*r, u.y + A.y*r, feet+j ) ) == Mat.WALL );
				if( !row || !wall(2) || !wall(-2) ) continue;
				out.push( { site: 'mid', kinds: [ 'wall spear' ], i, why: 'the middle, block '+i, button: L( u.x, u.y, feet-1 ), walls: [ L( u.x + A.x*2, u.y + A.y*2, feet ), L( u.x - A.x*2, u.y - A.y*2, feet ) ] } );
				break;
			}
			for( let ad of this.addons ) for( let t of ad.sites ) out.push( t );
		}

		// The walk through it, by a simple stand-in for the player's rules (js/walkTest.js has the real
		// ones): stand in open space over something solid, step a block up with room over it, drop up to
		// 3; climb a ladder a block at a time. Throws unless one doorway reaches the other, and each add-on.
		walk() {
			let { isOpen, bk, Compass, MatName } = parts(), p = this.piece;
			let rung = (x,y,z) => MatName[ p.get(x,y,z) ].startsWith( 'LADDER_' );
			let stand = (x,y,z) => isOpen( p.get(x,y,z) ) && p.has(x,y,z-1) && ( !isOpen( p.get(x,y,z-1) ) || rung(x,y,z) );
			let [from,to] = this.spots.map( s => s.door );
			if( !stand( ...from ) ) throw new Error( 'Hall '+this.id+': nowhere to stand in its doorway at ('+bk(...from)+')' );
			let seen = new Set( [ bk(...from) ] ), todo = [ from ];
			while( todo.length ) {
				let [x,y,z] = todo.pop();
				if( rung(x,y,z) ) for( let nz of [z+1,z-1] ) {
					let k = bk(x,y,nz);
					if( !seen.has(k) && isOpen( p.get(x,y,nz) ) ) { seen.add(k); todo.push( [x,y,nz] ); }
				}
				for( let C of Compass ) {
					let nx = x+C.x, ny = y+C.y;
					for( let nz=z+1 ; nz>=z-3 ; --nz ) {
						if( !stand( nx, ny, nz ) ) continue;
						if( nz > z && !( isOpen( p.get(x,y,z+1) ) && isOpen( p.get(nx,ny,nz) ) ) ) continue;
						let fall = true;
						for( let k=nz ; k<=z ; ++k ) fall = fall && isOpen( p.get(nx,ny,k) );
						if( nz < z && !fall ) continue;
						let k = bk(nx,ny,nz);
						if( !seen.has(k) ) { seen.add(k); todo.push( [nx,ny,nz] ); }
						break;
					}
				}
			}
			if( !seen.has( bk(...to) ) ) throw new Error( 'Hall '+this.id+': walking from its doorway into '+this.spots[0].room+' never reaches the one into '+this.spots[1].room );
			for( let a of this.addons ) if( !seen.has( bk(...a.reach) ) ) throw new Error( 'Hall '+this.id+': walking from its doorway into '+this.spots[0].room+' never reaches its '+a.kind+' at block '+a.i+' ('+a.what+') at ('+bk(...a.reach)+')' );
			this.walked = seen.size;
		}
	}

	return {
		Hall: Hall,
	};
});
