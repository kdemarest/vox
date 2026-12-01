Module.add('layout',function() {

	// The layout: the second layer of the dungeon generator (design.md, 2. Layout). It gives the
	// story's beats space on a grid of units (u = 3 blocks; one level is one unit up): each room is
	// planned (js/room.js, planRoom), turned and placed to claim its cells, then the hall to it is
	// routed from door to door with A*. Nothing here writes blocks; it decides only who owns which unit.
	//
	//   let layout = new Layout( story, LayoutPlans.crypt ).build();	// checks itself; throws if broken
	//   console.log( layout.text() );
	//
	// node tools/layout.js [seed ...] prints them; map.html draws them from above.
	//
	// Claims. Each room claims its cells at every level it spans (kind 'room') and a band of rock one unit deep round it
	// (kind 'band'), reserved for its stubs and wall. Halls claim the units they pass through
	// (kind 'hall'). No unit has two owners, and no two owners' open units (rooms, halls) touch,
	// even at a corner, except a hall's end where it meets its room's door: so at least one unit of
	// rock stands between any two spaces. A hall's two end units stand in its rooms' bands, taken
	// from them while the hall is placed and given back if it's undone.

	let U = 3;	// blocks per unit

	// Directions on the grid are js/room.js's Compass: 0 north (+y), 1 east (+x), 2 south, 3 west.

	// A local offset turned r quarter turns clockwise: north (0,1) to east (1,0) for r = 1.
	let turn = (x,y,r) => r==0 ? [x,y] : r==1 ? [y,-x] : r==2 ? [-x,-y] : [-y,x];
	const TURNS = [0,1,3];	// on, right, left: the ways a hall may go from a unit
	const DZ = [0,1,-1];		// level, a stair up, a stair down (only straight on); this order breaks ties

	let LayoutPlans = {
		crypt: {
			name: 'crypt',
			rooms: 'crypt',		// the RoomThemes (js/room.js) that plan its rooms
			// Where a hall aims for the next room: straight on for 'forward' units, then, by
			// turnChance, a turn and 'side' more. The room goes in the place nearest that aim of all
			// a flood from the door reaches (placeHallAndRoom): halls of at most maxTurns turns, and
			// at most 'reach' in cost (a unit 1, a turn turnCost more, a stair stairCost). The loop
			// back is routed by A*, which gives up on a route after expanding 'nodes' (one search from
			// all the climax's doors to all the entry's; those that succeed take at most 16,000, in 80
			// long and ruined crypts, 30 Nov 2026, and each that fails spends all of it).
			halls: {
				main:		{ forward: [2,7], turnChance: 50, side: [1,5], maxTurns: 2, reach: 24 },
				spur:		{ forward: [2,4], turnChance: 30, side: [1,3], maxTurns: 2, reach: 16 },
				loopBack:	{ maxTurns: Infinity, nodes: 40000 },
			},
			plans:		3,		// plans of a room (shape, size) tried at every place a flood reaches before backing up a step
			backtracks:	30,		// steps backed up in all before the layout gives up, loudly
			turnCost:	3,		// what A* pays for a turn, in units walked
			stairCost:	2,		// and for a stair: one unit along, one level up or down
			search:		12,		// units beyond its two ends a hall's route may wander
			// A landing between stairs even on a straight flight: no stair straight after another.
			// Off since Ken, 30 Nov 2026: "a staircase is allowed to rise any amount while traveling
			// straight". Whatever this says, a hall never turns on a stair nor ends on one: every
			// flight starts and ends on a landing a unit across, as wide as the stair (Layout.flood).
			landings:	false,
		},
	};
	// The other themes (js/story.js, StoryPlans): as the crypt but for what they say.
	// A sewer's tunnels run long and straight; a cave's wind.
	LayoutPlans.sewer = Object.assign( {}, LayoutPlans.crypt, {
		name: 'sewer', rooms: 'sewer', turnCost: 5,
		halls: {
			main:		{ forward: [3,8], turnChance: 50, side: [2,5], maxTurns: 2, reach: 26 },
			spur:		{ forward: [2,5], turnChance: 30, side: [1,3], maxTurns: 2, reach: 16 },
			loopBack:	{ maxTurns: Infinity, nodes: 40000 },
		},
	} );
	LayoutPlans.cistern = Object.assign( {}, LayoutPlans.crypt, { name: 'cistern', rooms: 'cistern' } );
	LayoutPlans.cave = Object.assign( {}, LayoutPlans.crypt, {
		name: 'cave', rooms: 'cave', turnCost: 1,
		halls: {
			main:		{ forward: [2,6], turnChance: 70, side: [1,5], maxTurns: 4, reach: 24 },
			spur:		{ forward: [2,4], turnChance: 60, side: [1,3], maxTurns: 3, reach: 16 },
			loopBack:	{ maxTurns: Infinity, nodes: 40000 },
		},
	} );

	let key = (x,y,z) => x+','+y+','+z;

	// The claims: who owns each unit, keyed by a number made from x, y and z (a flood asks millions
	// of times; a string key cost most of the layout's time). vox's own Map (js/map.js) shadows
	// JavaScript's in the page, hence NativeMap (js/utilModule.js). Units stay within ±4095 across
	// and ±255 up and down.
	let nkey = (x,y,z) => ((x+4096)*8192 + (y+4096))*512 + (z+256);
	class UnitGrid {
		constructor() {
			if( typeof NativeMap !== 'function' || NativeMap.prototype.set === undefined ) {
				throw new Error( 'UnitGrid: NativeMap, JavaScript\'s own Map, is missing; js/utilModule.js keeps it and must load first' );
			}
			this.cell = new NativeMap();	// nkey → { owner, kind, x, y, z, under }
			this.owned = {};	// owner → [nkeys], to release them
		}
		get(x,y,z) {
			return this.cell.get(nkey(x,y,z));
		}
		// Claims a unit. Taking another's unit is allowed only for a band unit named by 'taking';
		// what was there comes back on release.
		claim(owner,kind,x,y,z,taking) {
			if( Math.abs(x) > 4095 || Math.abs(y) > 4095 || Math.abs(z) > 255 ) throw new Error( 'UnitGrid: '+owner+' claims ('+key(x,y,z)+'), beyond ±4095 across or ±255 up and down' );
			let k = nkey(x,y,z);
			let was = this.cell.get(k);
			if( was && !(taking && was.kind=='band' && was.owner==taking) ) {
				throw new Error( 'UnitGrid: '+owner+' claims ('+key(x,y,z)+'), which is '+was.owner+'\'s '+was.kind );
			}
			this.cell.set( k, { owner: owner, kind: kind, x: x, y: y, z: z, under: was || null } );
			if( !this.owned[owner] ) this.owned[owner] = [];	// an owner's first claim
			this.owned[owner].push(k);
		}
		release(owner) {
			let keys = this.owned[owner];
			if( !keys ) {
				throw new Error( 'UnitGrid: release of '+owner+', which owns nothing' );
			}
			for( let i=keys.length-1 ; i>=0 ; --i ) {
				let c = this.cell.get(keys[i]);
				if( c.owner != owner ) {
					// A band unit a hall took over: ours is beneath it, and goes from there, so the
					// hall leaves nothing of ours behind when it goes. (Rooms were released before
					// their halls, and their band units under a hall stayed claimed for good, found
					// 30 Nov 2026 when kept floods disagreed with fresh ones.)
					let above = c;
					while( above.under && above.under.owner != owner ) above = above.under;
					if( !above.under ) {
						throw new Error( 'UnitGrid: release of '+owner+': its unit ('+[c.x,c.y,c.z]+') is '+c.owner+'\'s, with nothing of '+owner+'\'s beneath' );
					}
					above.under = above.under.under;
					continue;
				}
				if( c.under ) this.cell.set( keys[i], c.under );
				else this.cell.delete( keys[i] );
			}
			delete this.owned[owner];
		}
	}

	// A small binary heap for A*, by f.
	class Heap {
		constructor() { this.a = []; }
		get size() { return this.a.length; }
		push(n) {
			let a = this.a;
			a.push(n);
			let i = a.length-1;
			while( i > 0 ) {
				let p = (i-1)>>1;
				if( a[p].f <= a[i].f ) break;
				[a[p],a[i]] = [a[i],a[p]];
				i = p;
			}
		}
		pop() {
			let a = this.a;
			let top = a[0];
			let last = a.pop();
			if( a.length ) {
				a[0] = last;
				let i = 0;
				for(;;) {
					let l = 2*i+1, r = l+1, m = i;
					if( l < a.length && a[l].f < a[m].f ) m = l;
					if( r < a.length && a[r].f < a[m].f ) m = r;
					if( m == i ) break;
					[a[m],a[i]] = [a[i],a[m]];
					i = m;
				}
			}
			return top;
		}
	}

	class Layout {
		constructor(story,plan) {
			if( !story || !story.checked ) {
				throw new Error( 'Layout: needs a built, checked Story (js/story.js)' );
			}
			if( !plan || !plan.name ) {
				throw new Error( 'Layout: no plan given (LayoutPlans in js/layout.js)' );
			}
			if( typeof plan.landings != 'boolean' ) throw new Error( 'LayoutPlans.'+plan.name+'.landings must be true or false (js/layout.js)' );
			this.story = story;
			this.plan_ = plan;	// 'plan' is a room's own plan throughout (js/room.js)
			this.theme = RoomThemes[plan.rooms];
			if( !this.theme ) {
				throw new Error( 'LayoutPlans.'+plan.name+'.rooms names '+plan.rooms+', which is not in RoomThemes (js/room.js)' );
			}
			this.grid = new UnitGrid();
			this.rooms = {};	// beat id → { id, beat, plan, rot, ox, oy, z0, h, cells, doors: [{ hall, x, y, z, dir, lx, ly }] }
			this.halls = {};	// beat id → { id, beat, from, to, path: [{ x, y, z, stair }], turns }
			this.log = [];
			this.backtracks = 0;
			this.ends = {};		// hall id → { from, to }: the rooms each hall joins, from the story's doors
			for( let hall of story.beats.filter( b => b.kind=='hall' ) ) {
				let from = story.doors.find( d => d.b==hall.id );
				let to = story.doors.find( d => d.a==hall.id );
				if( !from || !to ) {
					throw new Error( 'Layout: hall '+hall.id+' in the story lacks a door at one end' );
				}
				this.ends[hall.id] = { from: from.a, to: to.b };
			}
		}

		rng(...parts) {
			let g = new Random.PseudoGenerator();
			g.seed( parts.reduce( (h,p) => {
				let s = String(p);
				for( let i=0 ; i<s.length ; ++i ) h = (Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0);
				return h;
			}, 0x811c9dc5 ) % 2147483646 + 1 );
			return g;
		}

		// The order rooms and halls are placed: the walk along the main path, each room's spurs
		// after the hall onward from it, the loop back last (design.md, 2. Layout).
		makeSteps() {
			let story = this.story;
			let steps = [];
			let step = (name,owners,run) => {
				// Each step draws from its own generator, seeded by the dungeon's seed and its first
				// beat: a retry after backing up continues it, so it tries new places.
				// floods: the step's floods, by reach, kept while the steps before it stand (build()).
				steps.push( { name: name, owners: owners, run: run, rand: this.rng( story.seed, this.plan_.name, 'layout', owners[0] ), floods: {} } );
			};
			step( story.entry.id, [story.entry.id], (s) => this.placeEntry(s) );
			let mainRooms = story.mainRooms;
			for( let i=0 ; i<mainRooms.length ; ++i ) {
				let room = mainRooms[i];
				let onward = story.main[ story.main.indexOf(room)+1 ];
				if( onward ) {
					let next = story.byId[ this.ends[onward.id].to ];
					step( onward.id+'→'+next.id, [onward.id, next.id], (s) => this.placeHallAndRoom( s, onward, next ) );
				}
				for( let hall of story.beats.filter( b => b.role=='spur' && this.ends[b.id].from==room.id ) ) {
					let end = story.byId[ this.ends[hall.id].to ];
					step( hall.id+'→'+end.id, [hall.id, end.id], (s) => this.placeHallAndRoom( s, hall, end ) );
				}
			}
			step( story.loopBack.id, [story.loopBack.id], (s) => this.placeLoopBack(s) );
			return steps;
		}

		build() {
			let t0 = Date.now();
			let steps = this.makeSteps();
			let failed = [];
			let i = 0;
			this.noLoopBack = null;	// why there is none, if there is none
			this.why = null;		// why the last step failed
			while( i < steps.length ) {
				let step = steps[i];
				if( step.run(step) ) {
					++i;
					continue;
				}
				// A dungeon with no way home but back the way one came is still built, and says so
				// everywhere it is shown (Ken, 30 Nov 2026: "let those exist so I can look at them and
				// decide"): the layout backs up for a loop back as for anything, but once it has backed
				// up all it may, it keeps the dungeon without one rather than failing.
				if( step.owners[0] == this.story.loopBack.id && this.backtracks >= this.plan_.backtracks ) {
					this.noLoopBack = 'no route found from '+this.story.climax.id+' to '+this.story.entry.id+' between their nearest free doors';
					this.log.push( 'NO LOOP BACK: '+this.noLoopBack );
					++i;
					continue;
				}
				if( i == 0 || this.backtracks >= this.plan_.backtracks ) {
					throw new Error( 'Layout '+this.plan_.name+' seed '+this.story.seed+': no place for '+step.name+' ('+this.why+'), and '+(i==0 ? 'nothing to back up to' : this.backtracks+' steps backed up already, the limit (LayoutPlans.'+this.plan_.name+'.backtracks)') );
				}
				// Back up one step the first time a step fails, two the second, and so on: redoing only
				// the step before, again and again, often can't free what blocks this one.
				failed[i] = (failed[i] || 0) + 1;	// a step's first failure
				let back = Math.min( failed[i], i );
				this.backtracks++;
				this.log.push( 'no place for '+step.name+' ('+this.why+'): backed up to redo '+steps.slice(i-back,i).map( s => s.name ).join(', ') );
				for( let j=i-1 ; j>=i-back ; --j ) this.undo( steps[j] );
				i -= back;
				// Kept floods (Ken, 30 Nov 2026: "remember just the egress points of a room"): a
				// step redone after backing up finds the grid as it was when it first ran, since
				// everything placed after it is gone, so its floods are the same and are kept. A
				// step after it will find the grid changed, so theirs go.
				for( let m=i+1 ; m<steps.length ; ++m ) steps[m].floods = {};
			}
			this.ms = Date.now() - t0;
			this.check();
			return this;
		}

		undo(step) {
			for( let owner of step.owners.slice().reverse() ) {
				if( this.halls[owner] ) {
					this.grid.release(owner);
					for( let id in this.rooms ) {
						this.rooms[id].doors = this.rooms[id].doors.filter( d => d.hall != owner );
					}
					delete this.halls[owner];
				}
				else if( this.rooms[owner] ) {
					this.grid.release(owner);
					delete this.rooms[owner];
				}
			}
		}

		// Places a planned room so its local cell (lx,ly) lands on world (x,y), turned r quarter
		// turns clockwise: local north becomes world direction r.
		situate(beat,plan,r,lx,ly,x,y) {
			let [rx,ry] = turn( lx, ly, r );
			let room = { id: beat.id, beat: beat, plan: plan, rot: r, ox: x-rx, oy: y-ry, z0: beat.level, h: plan.h, doors: [] };
			room.toWorld = (cx,cy) => { let [a,b] = turn( cx, cy, room.rot ); return [ room.ox+a, room.oy+b ]; };
			room.cells = plan.cells.map( c => { let [wx,wy] = room.toWorld(c.x,c.y); return { x: wx, y: wy, floor: c.floor, local: c }; } );
			return room;
		}

		// The units a room needs free: its cells at every level it spans, and a band one unit deep
		// round them, beside, above and below. Each once, marked 'room' or 'band'.
		footprint(room) {
			let units = new NativeMap();	// nkey → unit, in the order first met (claims follow it)
			let inside = new NativeMap();
			for( let c of room.cells ) inside.set( nkey(c.x,c.y,0), true );
			for( let c of room.cells ) {
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) for( let z=room.z0-1 ; z<=room.z0+room.h ; ++z ) {
					let x = c.x+i, y = c.y+j;
					let k = nkey(x,y,z);
					let open = z>=room.z0 && z<room.z0+room.h && inside.has( nkey(x,y,0) );
					let was = units.get(k);
					if( !was ) units.set( k, { x: x, y: y, z: z, kind: open ? 'room' : 'band' } );
					else if( open ) was.kind = 'room';
				}
			}
			return [...units.values()];
		}

		// Whether all of a room's footprint is free. It stops at the first unit taken, cells at the
		// floor first, as most places tried fail at once: a flood tries thousands.
		roomFits(room) {
			let g = this.grid;
			for( let c of room.cells ) if( g.get(c.x,c.y,room.z0) ) return false;
			for( let c of room.cells ) {
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) for( let z=room.z0-1 ; z<=room.z0+room.h ; ++z ) {
					if( g.get(c.x+i,c.y+j,z) ) return false;
				}
			}
			return true;
		}

		// roomFits for a room not yet made: shape's turned cells (placeHallAndRoom) at (ox,oy), its
		// floor at z0, h high.
		fitsAt(shape,ox,oy,z0,h) {
			let g = this.grid, xy = shape.xy;
			for( let i=0 ; i<xy.length ; i+=2 ) if( g.get(ox+xy[i],oy+xy[i+1],z0) ) return false;
			for( let n=0 ; n<xy.length ; n+=2 ) {
				let cx = ox+xy[n], cy = oy+xy[n+1];
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) for( let z=z0-1 ; z<=z0+h ; ++z ) {
					if( g.get(cx+i,cy+j,z) ) return false;
				}
			}
			return true;
		}

		// Whether a hall's path, which the flood found clear of everything claimed, keeps clear of
		// the room it leads to, before that room is claimed (pathMay says the same after): its last
		// unit may stand in the room's band but not inside it; every other unit must keep out of
		// the room's footprint, which is everything within one of its open units.
		pathClearOf(path,shape,ox,oy,z0,h) {
			let inside = (x,y) => shape.inside.has( (x-ox+2048)*4096 + (y-oy+2048) );
			let clear = (x,y,z,end) => {
				if( end ) return !( z>=z0 && z<z0+h && inside(x,y) );
				if( z<z0-1 || z>z0+h ) return true;
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) if( inside(x+i,y+j) ) return false;
				return true;
			};
			let last = path.length-1;
			for( let i=0 ; i<=last ; ++i ) {
				let p = path[i];
				if( !clear( p.x, p.y, p.z, i==last ) ) return false;
				if( p.stair && !clear( p.x, p.y, path[i-1].z, i==last ) ) return false;
			}
			return true;
		}

		claimRoom(room) {
			for( let u of this.footprint(room) ) this.grid.claim( room.id, u.kind, u.x, u.y, u.z );
			this.rooms[room.id] = room;
			return room;
		}

		doorsNeeded(beat) {
			return this.story.doors.filter( dr => dr.a==beat.id || dr.b==beat.id ).length;
		}

		plan(beat,rand) {
			return planRoom( beat, this.theme, rand, this.doorsNeeded(beat) );
		}

		placeEntry(step) {
			let beat = this.story.entry;
			let room = this.situate( beat, this.plan(beat,step.rand), 0, 0, 0, 0, 0 );
			if( !this.roomFits(room) ) {
				this.why = 'the entry doesn\'t fit at the origin';
				return false;
			}
			this.claimRoom(room);
			this.log.push( beat.id+' '+this.describeRoom(room) );
			return true;
		}

		// Where on a placed room a door may go, facing world direction dir, for a purpose: 'exit'
		// (the main way on, where its recipe says), 'entry', or 'other' (spurs, the loop back). A
		// room whose plan names no spot for that purpose (the start room, a spur's end) offers its
		// others. Never beside another door on the same side: their halls would touch.
		doorSpots(room,dir,purpose) {
			let local = (dir - room.rot + 4) % 4;
			let spots = room.plan.spots.filter( s => s.dir==local );
			let wanted = room.plan.spots.some( s => s.purpose==purpose ) ? purpose : 'other';
			let out = [];
			for( let s of spots ) {
				if( s.purpose != wanted ) continue;
				let [x,y] = room.toWorld( s.x, s.y );
				if( room.doors.some( d => d.dir==dir && Math.abs(d.x-x)<=1 && Math.abs(d.y-y)<=1 ) ) continue;
				out.push( { x: x, y: y, z: room.z0 + s.floor, dir: dir, lx: s.x, ly: s.y } );
			}
			return out;
		}

		pick(list,rand) {
			return list[ rand.intRange(0,list.length) ];
		}

		// A hall from a placed room to a new room, found by flooding (Ken, 30 Nov 2026: a flood fill,
		// not guesses). From every free door of the placed room it floods the units a hall may open,
		// by a hall's own rules (turns, stairs with a landing between, clear of everyone's rock), out
		// to the hall's reach; every unit it reaches is a place the hall could end. The new room is
		// tried beyond each, nearest an aim first: a few units on from a door, perhaps with a turn
		// (the plan's forward and side), so halls keep their lengths; in the second half of the main
		// path also toward the entrance, so the dungeon comes home for the loop back. The first place
		// it fits is claimed, with the flood's own path to it as the hall. If no place within reach
		// fits, there is none from here: the step fails and the layout backs up.
		placeHallAndRoom(step,hallBeat,toBeat) {
			let rand = step.rand;
			let from = this.rooms[ this.ends[hallBeat.id].from ];
			let controls = this.plan_.halls[ hallBeat.role ];
			if( !controls ) {
				throw new Error( 'LayoutPlans.'+this.plan_.name+'.halls has no '+hallBeat.role+' (hall '+hallBeat.id+')' );
			}
			if( !(controls.reach > 0) ) throw new Error( 'LayoutPlans.'+this.plan_.name+'.halls.'+hallBeat.role+' needs reach, how far a hall may go (js/layout.js)' );
			let sources = [];
			for( let dir=0 ; dir<4 ; ++dir ) {
				for( let door of this.doorSpots( from, dir, hallBeat.role=='main' ? 'exit' : 'other' ) ) {
					let o = { x: door.x + Compass[dir].x, y: door.y + Compass[dir].y, z: door.z };
					if( this.hallMay( o.x, o.y, o.z, from.id ) ) sources.push( { door: door, o: o } );
				}
			}
			if( !sources.length ) {
				this.why = 'every door of '+from.id+' for it is shut in';
				return false;
			}
			// The aim, from one door at random.
			let s0 = this.pick( sources, rand );
			let dir = s0.door.dir;
			let f = rand.intRange( controls.forward[0], controls.forward[1]+1 );
			let ax = s0.o.x + Compass[dir].x*f, ay = s0.o.y + Compass[dir].y*f;
			if( rand.chance100(controls.turnChance) ) {
				let side = (dir + (rand.chance100(50) ? 1 : 3)) % 4;
				let g = rand.intRange( controls.side[0], controls.side[1]+1 );
				ax += Compass[side].x*g;
				ay += Compass[side].y*g;
			}
			let mainRooms = this.story.mainRooms;
			let home = null;
			if( mainRooms.indexOf(toBeat) >= Math.ceil(mainRooms.length/2) ) {
				let entry = this.rooms[this.story.entry.id];
				let sx = 0, sy = 0;
				for( let c of entry.cells ) { sx += c.x; sy += c.y; }
				home = [ sx/entry.cells.length, sy/entry.cells.length ];
			}
			// A little noise in the order, from one draw: ties broken differently each dungeon.
			let salt = rand.intRange( 1, 1<<30 );
			// (Math.imul for the arrival's term: the same bits as multiplying, without a double.)
			let jitter = (e) => (Math.imul( (e.x*73856093) ^ (e.y*19349663) ^ (e.z*83492791) ^ Math.imul(e.arrive,2654435761) ^ salt, 0x01000193 ) >>> 0) / 0xffffffff * 2;
			// A room's plan may not fit anywhere a smaller or other-shaped one would: a few plans,
			// drawn once and tried at each stage.
			let plans = [];
			for( let tries=0 ; tries<this.plan_.plans ; ++tries ) plans.push( this.plan( toBeat, rand ) );
			// Each plan's cells turned each way, once (a flood tries thousands of places): flat
			// [x,y,...], and the same as a set, to ask whether a unit is the room's.
			let shaped = plans.map( plan => [0,1,2,3].map( r => {
				let xy = new Int32Array( plan.cells.length*2 ), inside = new NativeMap();
				plan.cells.forEach( (c,i) => { let [x,y] = turn( c.x, c.y, r ); xy[i*2] = x; xy[i*2+1] = y; inside.set( (x+2048)*4096 + (y+2048), true ); } );
				return { xy: xy, inside: inside };
			} ) );
			// Two stages: near first, as most rooms fit near and a flood's cost grows as its reach
			// squared; then out to the whole reach.
			let ends = [];
			for( let reach of [...new Set( [ Math.ceil(controls.reach*0.6), controls.reach ] )] ) {
				// The flood depends only on the grid and the step, so a redone step's is kept (build());
				// ends are sorted in a copy, so each try starts from the flood's own order.
				let flooded = step.floods[reach] || ( step.floods[reach] = this.flood( hallBeat, from, sources, controls, toBeat.level, reach ) );
				ends = flooded.slice();
				ends.pathOf = flooded.pathOf;
				for( let e of ends ) {
					e.score = Math.abs(e.x-ax) + Math.abs(e.y-ay) + (home ? Math.abs(e.x-home[0]) + Math.abs(e.y-home[1]) : 0) + jitter(e);
				}
				ends.sort( (p,q) => p.score - q.score );
				for( let pi=0 ; pi<plans.length ; ++pi ) {
					let plan = plans[pi];
					let ins = plan.spots.filter( s => s.purpose=='entry' );
					if( !ins.length ) ins = plan.spots.filter( s => s.purpose=='other' );
					for( let e of ends ) {
						let dx = e.x + Compass[e.arrive].x, dy = e.y + Compass[e.arrive].y;
						if( this.grid.get( dx, dy, e.z ) ) continue;	// the room's door cell is taken
						for( let spot of ins ) {
							if( toBeat.level + spot.floor != e.z ) continue;
							let r = ( (e.arrive+2)%4 - spot.dir + 4 ) % 4;
							let [rx,ry] = turn( spot.x, spot.y, r );
							let shape = shaped[pi][r];
							// Asked of the numbers alone, so a place that won't do costs no room object
							// and no claim: most of the layout's time went to claiming rooms only to
							// release them (Ken, 30 Nov 2026: make it faster).
							if( !this.fitsAt( shape, dx-rx, dy-ry, toBeat.level, plan.h ) ) continue;
							let path = ends.pathOf( e.leaf );
							if( !this.pathClearOf( path, shape, dx-rx, dy-ry, toBeat.level, plan.h ) ) continue;
							let room = this.situate( toBeat, plan, r, spot.x, spot.y, dx, dy );
							let to = this.claimRoom( room );
							if( !this.pathMay( path, from.id, to.id ) ) {
								throw new Error( 'Layout: hall '+hallBeat.id+' to '+toBeat.id+': pathClearOf let it by but pathMay refuses it; the two disagree on what a hall may touch (js/layout.js)' );
							}
							let toDoor = { x: dx, y: dy, z: e.z, dir: (e.arrive+2)%4, lx: spot.x, ly: spot.y };
							this.claimHall( hallBeat, from, to, { path: path, turns: e.turns }, e.source.door, toDoor );
							this.log.push( hallBeat.id+' '+this.describeHall(this.halls[hallBeat.id]) );
							this.log.push( toBeat.id+' '+this.describeRoom(to) );
							return true;
						}
					}
				}
			}
			this.why = ends.length+' places a hall from '+from.id+' reaches, none with room for any of '+this.plan_.plans+' plans of '+toBeat.id;
			return false;
		}

		// The flood: every place a hall from these doors may end, within its reach, by Dijkstra on
		// the same costs as route()'s A* (a unit 1, a turn turnCost more, a stair stairCost), so each
		// end comes with its cheapest hall. An end is a unit and the way the hall turns into the new
		// room's door from it (on, or a last turn, if the hall has a turn left), at a level a room
		// could stand: within two of the from-room and the new room's floor. Costs are small whole
		// numbers, so the queue is a bucket per cost; states live in typed arrays over the box the
		// reach allows, since a flood visits hundreds of thousands of them.
		flood(hallBeat,from,sources,controls,level,reach) {
			let plan = this.plan_;
			let T = controls.maxTurns === Infinity ? 0 : controls.maxTurns;	// turns aren't counted when unlimited
			let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
			for( let s of sources ) { x0 = Math.min(x0,s.o.x); x1 = Math.max(x1,s.o.x); y0 = Math.min(y0,s.o.y); y1 = Math.max(y1,s.o.y); }
			x0 -= reach; x1 += reach; y0 -= reach; y1 += reach;
			let z0 = Math.min( from.z0, level ) - 2, z1 = Math.max( from.z0, level ) + 2;
			let W = x1-x0+1, H = y1-y0+1, Z = z1-z0+1;
			let units = W*H*Z;
			let unit = (x,y,z) => ((z-z0)*H + (y-y0))*W + (x-x0);
			// Which units of the box a hall may not open: hallMay's rule (nothing claimed there, no
			// one's open unit beside it), made once from the claims in the box rather than asked of
			// the grid 27 times a unit.
			let shut = new Uint8Array(units);
			for( let c of this.grid.cell.values() ) {
				if( c.x<x0-1 || c.x>x1+1 || c.y<y0-1 || c.y>y1+1 || c.z<z0-1 || c.z>z1+1 ) continue;
				if( c.x>=x0 && c.x<=x1 && c.y>=y0 && c.y<=y1 && c.z>=z0 && c.z<=z1 ) shut[unit(c.x,c.y,c.z)] = 1;
				if( c.kind == 'band' ) continue;
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) for( let k=-1 ; k<=1 ; ++k ) {
					let x = c.x+i, y = c.y+j, z = c.z+k;
					if( x>=x0 && x<=x1 && y>=y0 && y<=y1 && z>=z0 && z<=z1 ) shut[unit(x,y,z)] = 1;
				}
			}
			let may = (x,y,z) => !shut[unit(x,y,z)];
			let S = units*4*(T+1)*2;
			let state = (u,d,t,s) => ((u*4 + d)*(T+1) + t)*2 + s;
			let best = new Uint16Array(S).fill(0xffff);
			let parent = new Int32Array(S).fill(-1);
			let srcOf = new Int16Array(S);
			let buckets = [];
			for( let g=0 ; g<=reach ; ++g ) buckets.push([]);
			sources.forEach( (src,i) => {
				let o = src.o;
				let k = state( unit(o.x,o.y,o.z), src.door.dir, 0, 0 );
				best[k] = 0;
				srcOf[k] = i;
				buckets[0].push(k);
			} );
			let decode = (k) => {
				let s = k % 2; k = (k-s)/2;
				let t = k % (T+1); k = (k-t)/(T+1);
				let d = k % 4; let u = (k-d)/4;
				let x = u % W; u = (u-x)/W;
				let y = u % H; let z = (u-y)/H;
				return { x: x+x0, y: y+y0, z: z+z0, d: d, t: t, s: s };
			};
			// Only ends at a level a room's way in can stand: its floor, or a level up (an overlook's
			// terrace). Each end is plain numbers; its hall, ends.pathOf(end.leaf), is traced only for
			// the places a room fits.
			let ends = [];
			ends.pathOf = (leaf) => {
				let path = [];
				for( let p=leaf ; p>=0 ; p=parent[p] ) { let q = decode(p); path.push( { x: q.x, y: q.y, z: q.z, stair: !!q.s } ); }
				return path.reverse();
			};
			let ended = new Uint8Array(units*4);
			let T1 = T+1;
			// touches() for the flood's states, unpacked in place: whether the hall that came to
			// state k already opened a unit beside (x,y,z), or (x,y,z2) for a stair, before its last
			// two. A state's unit is k/(8*T1); a stair state also opened its parent's level.
			let per = 8*T1, WH = W*H;
			let touched = (k,x,y,z,z2) => {
				let lx = x-x0, ly = y-y0, lz = z-z0, lz2 = z2===null ? lz : z2-z0;
				let lo = Math.min(lz,lz2), hi = Math.max(lz,lz2);
				let p = parent[k];
				if( p < 0 ) return false;
				// Each unit back is at most one nearer, so a unit d away lets the next d-2 go unasked.
				let skip = 0;
				for( p=parent[p] ; p>=0 ; p=parent[p] ) {
					if( skip > 0 ) { --skip; continue; }
					let u = (p/per) | 0;
					let px = u % W, rest = (u-px)/W, py = rest % H;
					let dx = px > lx ? px-lx : lx-px, dy = py > ly ? py-ly : ly-py;
					let d = dx > dy ? dx : dy;
					if( d > 1 ) { skip = d-2; continue; }
					let pz = (rest-py)/H, pz2 = pz;
					let q = parent[p];
					if( (p & 1) && q >= 0 ) pz2 = (((q/per) | 0)/WH) | 0;		// a stair: it opened its parent's level too
					if( (pz < pz2 ? pz : pz2) - hi <= 1 && lo - (pz > pz2 ? pz : pz2) <= 1 ) return true;
				}
				return false;
			};
			for( let g=0 ; g<=reach ; ++g ) {
				let bucket = buckets[g];
				for( let b=0 ; b<bucket.length ; ++b ) {
					let k = bucket[b];
					if( best[k] < g ) continue;
					// The state, unpacked in place (a flood pops hundreds of thousands).
					let s = k % 2, r = (k-s)/2;
					let t = r % T1; r = (r-t)/T1;
					let d = r % 4;
					let u = (r-d)/4;
					let lx = u % W, rest = (u-lx)/W;
					let ly = rest % H;
					let nx = lx+x0, ny = ly+y0, nz = (rest-ly)/H + z0;
					// Not the first unit itself: the new room's band would cover the old room's. Not a
					// stair: a hall's last unit is a landing, so no door opens onto a stair.
					if( parent[k] >= 0 && !s && nz >= level && nz <= level+2 ) {
						for( let ti=0 ; ti<3 ; ++ti ) {
							let turn = TURNS[ti];
							let a = (d + turn) % 4;
							let turns = t + (turn ? 1 : 0);
							if( turns > controls.maxTurns || ended[u*4+a] ) continue;
							ended[u*4+a] = 1;
							ends.push( { x: nx, y: ny, z: nz, arrive: a, turns: turns, source: sources[srcOf[k]], leaf: k } );
						}
					}
					for( let ti=0 ; ti<3 ; ++ti ) {
						let turn = TURNS[ti];
						if( turn && t + 1 > controls.maxTurns ) continue;
						// A hall turns only on a landing, never off a stair's top or bottom (Ken, 30 Nov
						// 2026: "the moment it turns, there must be a landing equal in width to the
						// stairs width"); one comes onto a stair only straight on, from its landing.
						if( turn && s ) continue;
						let nd = (d + turn) % 4;
						let nt = T ? t + (turn ? 1 : 0) : 0;
						let x = nx + Compass[nd].x, y = ny + Compass[nd].y;
						if( x<x0 || x>x1 || y<y0 || y>y1 ) continue;
						for( let di=0 ; di<(turn ? 1 : 3) ; ++di ) {
							let dz = DZ[di];
							let z = nz + dz;
							if( z<z0 || z>z1 ) continue;
							if( dz && s && plan.landings ) continue;	// a landing first
							// A straight flight keeps going the way it began: no stair up straight onto one down.
							if( dz && s && dz != nz - ((((parent[k]/per) | 0)/WH) | 0) - z0 ) continue;
							let ng = g + (dz ? plan.stairCost : 1) + (turn ? plan.turnCost : 0);
							if( ng > reach ) continue;
							if( !may(x,y,z) ) continue;
							// A stair opens its column at both levels: the one it leaves and the one it reaches.
							if( dz && !may(x,y,nz) ) continue;
							// Never back through or beside itself (touches() says why).
							if( touched( k, x, y, z, dz ? nz : null ) ) continue;
							let nk = state( unit(x,y,z), nd, nt, dz ? 1 : 0 );
							if( best[nk] <= ng ) continue;
							best[nk] = ng;
							parent[nk] = k;
							srcOf[nk] = srcOf[k];
							buckets[ng].push(nk);
						}
					}
				}
			}
			return ends;
		}

		// Whether a hall that has come to 'last' (a node, read by parentOf and unitsOf: x, y, z, and
		// the other level a stair opens, or null) would open a unit it has already opened by
		// stepping to (x,y,z), a stair also opening (x,y,z2).
		// A hall never opens a unit it opened before, nor one beside one (even at a corner, or above
		// or below), but for the two units before it on its way: a unit beside itself would run its
		// space into its own with no rock between (a hall doubling back alongside itself; or passing
		// over its own stair, which hollowing stairs' ceilings ran into, 30 Nov 2026).
		// route()'s, over its nodes ({x, y, z, stair, parent}); flood() has its own, over its states.
		touches(last,x,y,z,z2) {
			let lo = z2===null || z <= z2 ? z : z2, hi = z2===null || z >= z2 ? z : z2;
			if( !last.parent ) return false;
			// Each unit back is at most one nearer, so a unit d away lets the next d-2 go unasked.
			let skip = 0;
			for( let p=last.parent.parent ; p ; p=p.parent ) {
				if( skip > 0 ) { --skip; continue; }
				let dx = p.x > x ? p.x-x : x-p.x, dy = p.y > y ? p.y-y : y-p.y;
				let d = dx > dy ? dx : dy;
				if( d > 1 ) { skip = d-2; continue; }
				let pz2 = p.stair && p.parent ? p.parent.z : p.z;
				if( (p.z < pz2 ? p.z : pz2) - hi <= 1 && lo - (p.z > pz2 ? p.z : pz2) <= 1 ) return true;
			}
			return false;
		}

		// Whether a hall's path, found before its new room was claimed, still keeps clear of
		// everyone: its first unit may stand in the from-room's band, its last in the new room's.
		pathMay(path,fromId,toId) {
			for( let i=0 ; i<path.length ; ++i ) {
				let p = path[i];
				let end = i==0 ? fromId : i==path.length-1 ? toId : null;
				if( !this.hallMay( p.x, p.y, p.z, end ) ) return false;
				if( p.stair && !this.hallMay( p.x, p.y, path[i-1].z, end ) ) return false;
			}
			return true;
		}

		// The loop back: a hall from the climax to the entry, tried between free door spots on both,
		// nearest pairs first, with any number of turns.
		placeLoopBack() {
			let hallBeat = this.story.loopBack;
			let from = this.rooms[ this.story.climax.id ];
			let to = this.rooms[ this.story.entry.id ];
			// Every free door spot of each: the hall may leave the climax and reach the entry by any.
			let starts = [], goals = [];
			for( let d=0 ; d<4 ; ++d ) {
				for( let a of this.doorSpots(from,d,'other') ) starts.push( { o: { x: a.x+Compass[d].x, y: a.y+Compass[d].y, z: a.z }, heading: a.dir, door: a } );
				for( let b of this.doorSpots(to,d,'other') ) goals.push( { e: { x: b.x+Compass[d].x, y: b.y+Compass[d].y, z: b.z }, arrive: (b.dir+2)%4, door: b } );
			}
			let route = this.route( hallBeat, from, to, starts, goals, this.plan_.halls.loopBack.maxTurns );
			if( route ) {
				this.claimHall( hallBeat, from, to, route, route.start.door, route.goal.door );
				this.log.push( hallBeat.id+' '+this.describeHall(this.halls[hallBeat.id]) );
				return true;
			}
			return false;
		}

		// Whether a hall may open the unit (x,y,z). Its end units may stand in their own room's band
		// and touch that room; every other unit must be unclaimed and touch no one else's open unit.
		hallMay(x,y,z,endRoom) {
			let here = this.grid.get(x,y,z);
			if( here && !(endRoom && here.kind=='band' && here.owner==endRoom) ) return false;
			for( let i=-1 ; i<=1 ; ++i ) {
				for( let j=-1 ; j<=1 ; ++j ) {
					for( let k=-1 ; k<=1 ; ++k ) {
						let n = this.grid.get(x+i,y+j,z+k);
						if( n && n.kind!='band' && n.owner!==endRoom ) return false;
					}
				}
			}
			return true;
		}

		// A* from just outside any of the from-room's doors (starts: { o, heading out, door }) to just
		// outside any of the to-room's (goals: { e, arrive, door }: the heading that turns into it),
		// all at once (Ken, 30 Nov 2026: a dozen searches pair by pair, each failing slowly, took
		// minutes). Steps go on along a heading, turn left or right, or climb or drop a level as a
		// stair, straight on. Returns the path and the start and goal it joins, or null if none is
		// found within the search box.
		route(hallBeat,from,to,starts,goals,maxTurns) {
			let plan = this.plan_;
			starts = starts.filter( s => this.hallMay(s.o.x,s.o.y,s.o.z,from.id) );
			goals = goals.filter( g => this.hallMay(g.e.x,g.e.y,g.e.z,to.id) );
			if( !starts.length || !goals.length ) return null;
			let m = plan.search;
			let all = starts.map( s => s.o ).concat( goals.map( g => g.e ) );
			let box = {
				x0: Math.min(...all.map( p => p.x ))-m, x1: Math.max(...all.map( p => p.x ))+m,
				y0: Math.min(...all.map( p => p.y ))-m, y1: Math.max(...all.map( p => p.y ))+m,
				z0: Math.min(...all.map( p => p.z ))-2, z1: Math.max(...all.map( p => p.z ))+2,
			};
			let counted = maxTurns !== Infinity;
			let nodes = plan.halls[hallBeat.role].nodes;
			let goalAt = {};	// key → the goals there
			for( let g of goals ) ( goalAt[key(g.e.x,g.e.y,g.e.z)] = goalAt[key(g.e.x,g.e.y,g.e.z)] || [] ).push(g);
			let startAt = {};
			for( let s of starts ) startAt[key(s.o.x,s.o.y,s.o.z)] = true;
			// Whether a unit may be opened depends only on the claims, which don't change during a
			// search: remember each answer.
			let known = {};
			let may = (x,y,z,end) => {
				if( end ) return this.hallMay(x,y,z,end);
				let k = key(x,y,z);
				if( known[k] === undefined ) known[k] = this.hallMay(x,y,z,null);
				return known[k];
			};
			// First, cheaply, whether the goals or the starts are shut in a small pocket, ignoring
			// headings and turns: a search that fails would otherwise explore the whole box at every
			// heading and turn count, and most that fail do so for this. Look back from the goals a
			// little way, then forward from the starts.
			let pocket = 300;
			let back = {};
			let behind = goals.map( g => g.e );
			for( let g of goals ) back[key(g.e.x,g.e.y,g.e.z)] = true;
			let count = 0;
			while( behind.length && count < pocket ) {
				let c = behind.pop();
				for( let d=0 ; d<4 ; ++d ) {
					let x = c.x - Compass[d].x, y = c.y - Compass[d].y;
					for( let dz of [0,1,-1] ) {
						let z = c.z - dz;	// a step from (x,y,z) to c, a stair if dz, opens c's column at z
						if( back[key(x,y,z)] ) continue;
						if( startAt[key(x,y,z)] ) { count = pocket; break; }	// a start itself is in reach
						let cEnd = goalAt[key(c.x,c.y,c.z)] ? to.id : null;
						if( !may(x,y,z,null) || (dz && !may(c.x,c.y,z,cEnd)) ) continue;
						back[key(x,y,z)] = true;
						behind.push( { x: x, y: y, z: z } );
						++count;
					}
				}
			}
			if( !behind.length && count < pocket ) return null;
			let seen = {};
			let queue = starts.map( s => s.o );
			for( let s of starts ) seen[key(s.o.x,s.o.y,s.o.z)] = true;
			let reached = false;
			count = 0;
			while( queue.length && !reached && count < pocket ) {
				let c = queue.pop();
				for( let d=0 ; d<4 && !reached ; ++d ) {
					let x = c.x + Compass[d].x, y = c.y + Compass[d].y;
					if( x<box.x0 || x>box.x1 || y<box.y0 || y>box.y1 ) continue;
					for( let dz of [0,1,-1] ) {
						let z = c.z + dz;
						if( z<box.z0 || z>box.z1 || seen[key(x,y,z)] ) continue;
						let end = goalAt[key(x,y,z)] ? to.id : null;
						if( !may(x,y,z,end) || (dz && !may(x,y,c.z,end)) ) continue;
						if( end ) { reached = true; break; }
						seen[key(x,y,z)] = true;
						queue.push( { x: x, y: y, z: z } );
						++count;
					}
				}
			}
			if( !reached && !queue.length ) return null;
			// The nearest goal's distance, as A*'s guess of what is left.
			let h = (x,y,z) => {
				let best = Infinity;
				for( let g of goals ) {
					let v = Math.abs(x-g.e.x) + Math.abs(y-g.e.y) + Math.abs(z-g.e.z)*(plan.stairCost-1);
					if( v < best ) best = v;
				}
				return best;
			};
			let open = new Heap();
			let best = {};
			for( let s of starts ) open.push( { x: s.o.x, y: s.o.y, z: s.o.z, d: s.heading, t: 0, g: 0, f: h(s.o.x,s.o.y,s.o.z), parent: null, stair: false, start: s } );
			let expanded = 0;
			while( open.size ) {
				let n = open.pop();
				let nk = key(n.x,n.y,n.z)+','+n.d+(counted ? ','+n.t : '')+(n.stair ? ',s' : '');	// arriving by a stair is another state: it can't turn
				if( best[nk] !== undefined && best[nk] < n.g ) continue;
				let here = !n.stair && n.parent ? goalAt[key(n.x,n.y,n.z)] : null;	// the last unit a landing, as flood()'s
				if( here ) {
					for( let goal of here ) {
						let turnIn = n.d==goal.arrive ? 0 : 1;
						if( n.d == (goal.arrive+2)%4 || n.t + turnIn > maxTurns ) continue;
						let path = [];
						let first = n;
						for( let p=n ; p ; p=p.parent ) { path.push( { x: p.x, y: p.y, z: p.z, stair: p.stair } ); first = p; }
						path.reverse();
						return { path: path, turns: n.t + turnIn, start: first.start, goal: goal };
					}
				}
				if( ++expanded > nodes ) return null;
				for( let turn of [0,1,3] ) {
					let d = (n.d + turn) % 4;
					let t = n.t + (turn ? 1 : 0);
					if( t > maxTurns ) continue;
					if( turn && n.stair ) continue;	// turns only on a landing, as flood()
					let x = n.x + Compass[d].x, y = n.y + Compass[d].y;
					if( x<box.x0 || x>box.x1 || y<box.y0 || y>box.y1 ) continue;
					for( let dz of turn ? [0] : [0,1,-1] ) {
						let z = n.z + dz;
						if( z<box.z0 || z>box.z1 ) continue;
						if( dz && n.stair && plan.landings ) continue;	// a landing first
						if( dz && n.stair && dz != n.z - n.parent.z ) continue;	// a straight flight keeps going the way it began
						let end = goalAt[key(x,y,z)] ? to.id : null;
						if( !may(x,y,z,end) ) continue;
						// A stair opens its column at both levels: the one it leaves and the one it reaches.
						if( dz && !may(x,y,n.z,end) ) continue;
						// Never back through or beside itself (touches()): a hall could otherwise circle to
						// land on its own stair's unit (seed 72 of the crypt did, 30 Nov 2026).
						if( this.touches( n, x, y, z, dz ? n.z : null ) ) continue;
						let g = n.g + (dz ? plan.stairCost : 1) + (turn ? plan.turnCost : 0);
						let k = key(x,y,z)+','+d+(counted ? ','+t : '')+(dz ? ',s' : '');
						if( best[k] !== undefined && best[k] <= g ) continue;
						best[k] = g;
						open.push( { x: x, y: y, z: z, d: d, t: t, g: g, f: g + h(x,y,z), parent: n, stair: !!dz } );
					}
				}
			}
			return null;
		}

		claimHall(hallBeat,from,to,route,fromDoor,toDoor) {
			let path = route.path;
			let claimed = {};
			let take = (x,y,z,endRoom) => {
				let k = key(x,y,z);
				if( claimed[k] ) return;
				claimed[k] = true;
				this.grid.claim( hallBeat.id, 'hall', x, y, z, endRoom );
			};
			for( let i=0 ; i<path.length ; ++i ) {
				let p = path[i];
				let endRoom = i==0 ? from.id : i==path.length-1 ? to.id : null;
				take( p.x, p.y, p.z, endRoom );
				if( p.stair ) take( p.x, p.y, path[i-1].z, endRoom );
			}
			from.doors.push( { hall: hallBeat.id, x: fromDoor.x, y: fromDoor.y, z: fromDoor.z, dir: fromDoor.dir, lx: fromDoor.lx, ly: fromDoor.ly } );
			to.doors.push( { hall: hallBeat.id, x: toDoor.x, y: toDoor.y, z: toDoor.z, dir: toDoor.dir, lx: toDoor.lx, ly: toDoor.ly } );
			this.halls[hallBeat.id] = { id: hallBeat.id, beat: hallBeat, from: from.id, to: to.id, path: path, turns: route.turns };
		}

		describeRoom(room) {
			let b = room.beat;
			let what = b.role=='entry' ? 'entry' : b.role=='climax' ? 'climax' : b.role=='spurEnd' ? 'spur end' : 'room '+b.difficulty;
			return what+': '+room.plan.text+', at ('+room.ox+','+room.oy+','+room.z0+') facing '+Compass[room.rot].name;
		}

		describeHall(hall) {
			let stairs = hall.path.filter( p => p.stair ).length;
			let rise = hall.path[hall.path.length-1].z - hall.path[0].z;
			return (hall.beat.role=='loopBack' ? 'loop back' : hall.beat.role+' hall')+' '+hall.from+' → '+hall.to+': '+hall.path.length+'u long, '+hall.turns+' turn'+(hall.turns==1?'':'s')+', '+stairs+' stair'+(stairs==1?'':'s')+(rise ? ', '+(rise>0?'up ':'down ')+Math.abs(rise) : ', level');
		}

		// Checks the layout from its rooms and halls alone, trusting nothing the builder meant to do.
		check() {
			let problems = [];
			let story = this.story;
			// Every claim on the grid is a room's or hall's that is placed: nothing left behind by undo.
			let stray = {};
			for( let c of this.grid.cell.values() ) {
				for( let u=c ; u ; u=u.under ) if( !this.rooms[u.owner] && !this.halls[u.owner] ) stray[u.owner] = (stray[u.owner] || 0) + 1;
			}
			for( let owner in stray ) problems.push( stray[owner]+' units on the grid are still claimed by '+owner+', which is not placed' );
			let open = {};		// key → owner, every open unit
			let add = (k,owner) => {
				if( open[k] && open[k] != owner ) problems.push( '('+k+') is open to both '+open[k]+' and '+owner );
				open[k] = owner;
			};
			for( let id in this.rooms ) {
				let r = this.rooms[id];
				for( let c of r.cells ) for( let z=r.z0 ; z<r.z0+r.h ; ++z ) add( key(c.x,c.y,z), id );
			}
			let endCells = {};	// hall id → { key: room it may touch }
			for( let id in this.halls ) {
				let hall = this.halls[id];
				let path = hall.path;
				endCells[id] = {};
				for( let i=0 ; i<path.length ; ++i ) {
					let p = path[i];
					let cells = [ key(p.x,p.y,p.z) ];
					if( p.stair ) cells.push( key(p.x,p.y,path[i-1].z) );
					for( let k of cells ) {
						if( open[k] == id ) problems.push( 'hall '+id+' opens ('+k+') twice: it crosses itself' );
						// Nor beside itself, but for the two units before (touches()).
						let [kx,ky,kz] = k.split(',').map(Number);
						for( let j=0 ; j<i-2 ; ++j ) {
							let r = path[j];
							let rz = r.stair ? [r.z, path[j-1].z] : [r.z];
							if( Math.abs(r.x-kx) <= 1 && Math.abs(r.y-ky) <= 1 && rz.some( z => Math.abs(z-kz) <= 1 ) ) { problems.push( 'hall '+id+' runs beside itself at ('+k+') and ('+key(r.x,r.y,r.z)+')' ); break; }
						}
						add( k, id );
						if( i==0 ) endCells[id][k] = hall.from;
						if( i==path.length-1 ) endCells[id][k] = hall.to;
					}
					if( i > 0 ) {
						let q = path[i-1];
						if( Math.abs(p.x-q.x)+Math.abs(p.y-q.y) != 1 ) problems.push( 'hall '+id+' jumps from ('+key(q.x,q.y,q.z)+') to ('+key(p.x,p.y,p.z)+')' );
						if( p.z != q.z && (!p.stair || Math.abs(p.z-q.z) != 1) ) problems.push( 'hall '+id+' changes level by '+(p.z-q.z)+' at ('+key(p.x,p.y,p.z)+') without a stair' );
						// Every flight starts and ends on a landing: the units either side of a stair
						// run straight in line with it (another stair, or a level unit).
						if( p.stair && i < path.length-1 ) {
							let r = path[i+1];
							if( r.x-p.x != p.x-q.x || r.y-p.y != p.y-q.y ) problems.push( 'hall '+id+' turns on its stair at ('+key(p.x,p.y,p.z)+'), with no landing' );
							if( r.stair && r.z-p.z != p.z-q.z ) problems.push( 'hall '+id+'\'s flight at ('+key(p.x,p.y,p.z)+') goes up and down again' );
						}
					}
				}
				if( path[0].stair || path[path.length-1].stair ) problems.push( 'hall '+id+' meets a room on a stair, not a landing' );
				// Each end stands just outside a door of the room the story joins it to: a door on an
				// edge cell of the room, at that cell's floor.
				let ends = this.ends[id];
				for( let [i,roomId] of [[0,ends.from],[path.length-1,ends.to]] ) {
					let room = this.rooms[roomId];
					let p = path[i];
					let door = room && room.doors.find( d => d.hall==id && d.x+Compass[d.dir].x==p.x && d.y+Compass[d.dir].y==p.y && d.z==p.z );
					if( !door ) problems.push( 'hall '+id+'\'s '+(i==0?'start':'end')+' at ('+key(p.x,p.y,p.z)+') is not outside a door of '+roomId );
					else {
						let cell = room.cells.find( c => c.x==door.x && c.y==door.y );
						let beyond = room.cells.find( c => c.x==p.x && c.y==p.y );
						if( !cell ) problems.push( 'hall '+id+'\'s door at ('+key(door.x,door.y,door.z)+') is on no cell of '+roomId );
						else if( door.z != room.z0 + cell.floor ) problems.push( 'hall '+id+' meets '+roomId+' at level '+door.z+', not that cell\'s floor '+(room.z0+cell.floor) );
						if( beyond ) problems.push( 'hall '+id+'\'s door at ('+key(door.x,door.y,door.z)+') leads into '+roomId+' itself' );
					}
				}
				// The story's rise is between the rooms' floors; the hall's own runs between its doors, which
				// stand on raised floors in some rooms (the overlook's way in).
				let from = this.rooms[ends.from], to = this.rooms[ends.to];
				if( from && to && to.z0 - from.z0 != hall.beat.rise ) problems.push( 'hall '+id+' joins floors '+from.z0+' and '+to.z0+'; the story says it rises '+hall.beat.rise );
				let max = this.plan_.halls[hall.beat.role].maxTurns;
				if( hall.turns > max ) problems.push( 'hall '+id+' turns '+hall.turns+' times; at most '+max );
			}
			// No two owners' open units touch, even at a corner, but a hall's ends and their rooms.
			for( let k in open ) {
				let [x,y,z] = k.split(',').map(Number);
				let owner = open[k];
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) for( let l=-1 ; l<=1 ; ++l ) {
					let nk = key(x+i,y+j,z+l);
					let other = open[nk];
					if( !other || other == owner ) continue;
					let ok = (endCells[owner] && endCells[owner][k]==other) || (endCells[other] && endCells[other][nk]==owner);
					if( !ok && owner < other ) problems.push( owner+' and '+other+' touch at ('+k+') and ('+nk+')' );
				}
			}
			for( let beat of story.beats ) {
				if( beat === story.loopBack && this.noLoopBack ) {
					if( this.halls[beat.id] ) problems.push( 'the loop back '+beat.id+' is placed, but the layout says it has none' );
					continue;
				}
				if( !this.rooms[beat.id] && !this.halls[beat.id] ) problems.push( beat.id+' ('+beat.kind+') has no place' );
				if( beat.kind=='room' && this.rooms[beat.id] && this.rooms[beat.id].z0 != beat.level ) problems.push( 'room '+beat.id+' is at level '+this.rooms[beat.id].z0+'; the story says '+beat.level );
			}
			if( problems.length ) {
				throw new Error( 'Layout '+this.plan_.name+' seed '+story.seed+' is broken:\n  '+problems.slice(0,20).join('\n  ')+(problems.length>20 ? '\n  and '+(problems.length-20)+' more' : '') );
			}
			let xs = [], ys = [], zs = [];
			for( let k in open ) {
				let [x,y,z] = k.split(',').map(Number);
				xs.push(x); ys.push(y); zs.push(z);
			}
			let span = (a) => Math.max(...a) - Math.min(...a) + 1;
			this.bounds = { x0: Math.min(...xs), y0: Math.min(...ys), z0: Math.min(...zs), w: span(xs), d: span(ys), h: span(zs) };
			this.checked = { rooms: Object.keys(this.rooms).length, halls: Object.keys(this.halls).length, open: Object.keys(open).length };
			return this;
		}

		text() {
			let b = this.bounds;
			let lines = [ 'layout: '+this.checked.rooms+' rooms and '+this.checked.halls+' halls in '+b.w+'×'+b.d+'×'+b.h+'u ('+b.w*U+'×'+b.d*U+'×'+b.h*U+' blocks), '+this.backtracks+' step'+(this.backtracks==1?'':'s')+' backed up, '+this.ms+' ms' ];
			for( let line of this.log ) lines.push( '  '+line );
			if( this.noLoopBack ) lines.splice( 1, 0, '  NO LOOP BACK ('+this.noLoopBack+'): the way home is back the way one came' );
			lines.push( '  checked: no unit open to two, no two spaces touching but at their doors, every hall from door to door at the story\'s rise' );
			return lines.join('\n');
		}
	}

	return {
		Layout: Layout,
		LayoutPlans: LayoutPlans,
	}
});
