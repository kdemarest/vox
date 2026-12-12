Module.add('organizers',function() {

	// The organizers (design.md, Words: what places spaces in one volume and joins them), for the
	// composition (js/compose.js). Each is made with the composition's spec; organize(comp) places the
	// spaces, builds their blocks into comp.carving, records them (comp.volume, space, connector, cut)
	// and says how the walk is held to (comp.walk).
	//
	// M1 (9 Dec 2026): the dungeons' wrap today's story (js/story.js), layout (js/bluLayout.js; js/pit.js),
	// rooms (js/room.js, js/dress.js) and halls (js/hall.js), and Carving.buildSpaces builds their blocks
	// (js/carve.js), as the old composition did; what's new is the records. The Test Box's is the box
	// itself (js/box.js, TestBox.lay).
	//   blu   rooms in rock, joined by halls (BluLayout); the chasm and the river may cross its rock
	//   pit   rooms round a shaft straight down, its halls galleries round it (Pit); the shaft is its own
	//         cut, and nothing else crosses its rock (a dungeon has one Organizer: design.md, Blueprint)
	//   box   a Test Box: one space, laid as its spec says; nothing crosses it, and its walk is only walked

	// What a room is in its story: entry, main, climax, or at a spur's end the way home, a key or treasure.
	let roleOf = (beat) => beat.role != 'spurEnd' ? beat.role
		: beat.holds.includes('way home') ? 'home' : beat.holds.some( h => h.startsWith('key:') ) ? 'key' : 'treasure';

	// How far over its base a flood's water stands, by its depth (Carving.flood's FloodTops; whole floods
	// to its halls' tops, too high for a dungeon to come into dry).
	let FloodDepths = { knee: 0, chest: 1 };

	class DungeonOrganizer {
		// spec: { areaKind, seed, storyPlan (optional: a StoryPlans entry changed, as ?dilapidated=1,
		// ?traps= and the tools' configurations change it; StoryPlans[areaKind] if left out) }.
		constructor(spec) {
			if( !StoryPlans[spec.areaKind] || !LayoutPlans[spec.areaKind] ) throw new Error( this.constructor.name+': no area kind '+spec.areaKind+' (StoryPlans, js/story.js; LayoutPlans, js/bluLayout.js)' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( this.constructor.name+': seed '+spec.seed+' is not a whole number' );
			this.spec = spec;
			this.storyPlan = spec.storyPlan || StoryPlans[spec.areaKind];
		}
		organize(comp) {
			let story = this.story = new Story( this.spec.seed, this.storyPlan ).build();
			let layout = this.layout = this.lay( story );
			let interiors = this.interiors = new Interiors( layout ).build();
			new Dressing( interiors ).build();
			let c = comp.carving = new Carving( interiors );
			c.buildSpaces();
			comp.walk = 'check';
			this.record( comp, c );
		}
		// A room's sites, for the Finish's kit steps (design.md, Kits, K2): read from the carving when asked,
		// as the cuts may have moved them since (the chasm's pull).
		sitesOf(c,id,room) {
			let story = this.story, program = room.plan.program;
			for( let f of [ 'natural', 'worked' ] ) if( typeof program[f] != 'boolean' ) throw new Error( this.constructor.name+': room '+id+'\'s program has no '+f+' (planRoom, js/room.js)' );
			return {
				purpose: () => program.purpose,
				features: () => room.inside.taken,
				ceiling: () => program.ceiling,
				feet: () => c.roomFeet( room ),
				wallHigh: () => {
					if( typeof program.wall != 'number' ) throw new Error( this.constructor.name+': room '+id+'\'s program has no wall (planRoom, js/room.js)' );
					return program.wall;
				},
				// Where carveFeatures stands a column: its columns feature's sites' blocks (js/room.js, in blocks).
				pillars: () => {
					let cols = c.columns[id], out = [];
					for( let t of room.inside.taken ) {
						if( t.feature != 'columns' ) continue;
						for( let s of t.sites ) for( let [bx,by] of s.blocks ) {
							let col = cols[ CarveParts.ck( bx, by ) ];
							if( !col ) throw new Error( this.constructor.name+': room '+id+'\'s column at local '+bx+','+by+' has no block column (js/carve.js, carveFeatures)' );
							out.push( { x: col.x, y: col.y, feet: col.feet, bx: bx, by: by } );
						}
					}
					return out;
				},
				natural: () => program.natural,
				worked: () => program.worked,
				// Its balconies and loggias (js/room.js, placeStubs: its columns' stub, form 'ledge'; carveLedge):
				// a balcony's front its edge, a loggia's the columns over a drop.
				ledges: () => {
					let { Compass, ck, isOpen } = CarveParts, g = c.grid, cols = c.columns[id], ledges = new Map(), out = [];
					if( !cols ) throw new Error( this.constructor.name+': room '+id+' has no block columns (carveRoom)' );
					for( let col of Object.values( cols ) ) if( col.stub && col.stub.form == 'ledge' ) {
						if( !ledges.has( col.stub ) ) ledges.set( col.stub, [] );
						ledges.get( col.stub ).push( col );
					}
					for( let [st,on] of ledges ) {
						let bf = on[0].feet, front;
						if( st.kind == 'balcony' ) front = st.edge.map( ([lbx,lby]) => {
							let q = cols[ck(lbx,lby)];
							if( !q ) throw new Error( this.constructor.name+': '+id+'\'s balcony\'s edge at ('+ck(lbx,lby)+') has no block column' );
							return [ q.x, q.y, bf ];
						} );
						else if( st.kind == 'loggia' ) front = on.filter( q => Compass.some( C => isOpen( g.get( q.x+C.x, q.y+C.y, bf-1 ) ) && isOpen( g.get( q.x+C.x, q.y+C.y, bf-2 ) ) ) ).map( q => [ q.x, q.y, bf ] );
						else throw new Error( this.constructor.name+': '+id+' has a ledge of kind '+st.kind+', not a balcony or a loggia (js/room.js, placeStubs)' );
						out.push( { kind: st.kind, front: front } );
					}
					return out;
				},
				columns: () => c.columns[id],
				doorMids: () => c.doorways.filter( d => d.room == id ).map( d => d.cols[1] ),
				standIn: () => c.standIn( room ),
				// The way on from the entry: its door into the main path's first hall.
				facing: () => {
					let on = room.doors.find( d => d.hall == story.main[1].id );
					if( !on ) throw new Error( this.constructor.name+': the entry '+id+' has no door to '+story.main[1].id );
					return CarveParts.Compass[on.dir];
				},
				// Where one comes in to the home: its doorway from the climax's spur hall.
				enteredAt: () => {
					let way = c.doorways.find( d => d.room == id && d.hall == story.home.hall.id );
					if( !way ) throw new Error( this.constructor.name+': '+id+' has no doorway from '+story.home.hall.id+' (hallDoorways)' );
					return way.cols[1];
				},
				// Its own flights (a raised floor's, js/room.js; not the districts' between rooms): each its
				// steps' columns, and the floor it climbs from (design.md, Kits, K4).
				stairs: () => {
					let plan = room.plan, o = plan.outline, columns = c.columns[id], seen = new Set(), out = [], ck = CarveParts.ck;
					for( let [x0,y0,x1,y1] of o.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) {
						if( seen.has( ck(x,y) ) || plan.floor.up(x,y) < 0 ) continue;
						let flight = [], todo = [ [x,y] ];
						seen.add( ck(x,y) );
						while( todo.length ) {
							let [a,b] = todo.pop();
							flight.push( [a,b] );
							for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) { let k = ck(a+dx,b+dy); if( !seen.has(k) && o.has(a+dx,b+dy) && plan.floor.up(a+dx,b+dy) >= 0 ) { seen.add(k); todo.push( [a+dx,b+dy] ); } }
						}
						let cols = [], feet = null;
						for( let [a,b] of flight ) {
							let col = columns[ ck(a,b) ];
							if( !col ) throw new Error( this.constructor.name+': '+id+'\'s stair at local ('+ck(a,b)+') has no block column (js/carve.js, carveRoom)' );
							cols.push( [ col.x, col.y ] );
							feet = col.floor;
						}
						out.push( { cols: cols, feet: feet } );
					}
					return out;
				},
			};
		}
		// A hall's sites, for the Finish's kit steps (design.md, Kits, K4): its piece's (js/hall.js), in the
		// grid's blocks, through the chasm's pull (js/rift.js, Pull).
		hallSitesOf(c,id) {
			let piece = () => {
				let h = c.hallPieces[id];
				if( !h ) throw new Error( this.constructor.name+': hall '+id+' has no piece (Carving.buildHallPiece)' );
				return h;
			};
			let W = (h) => ([x,y,z]) => [ ...c.pullAt( x+h.piece.at.x, y+h.piece.at.y ), z+h.piece.at.z ];
			return {
				ends: () => {
					let e = this.layout.ends[id];
					if( !e ) throw new Error( this.constructor.name+': hall '+id+' has no ends in the layout (js/bluLayout.js, asLayout: ends)' );
					return { from: e.from, to: e.to };
				},
				traps: () => {
					let h = piece(), w = W( h );
					return h.traps.map( t => {
						if( !Array.isArray( t.kinds ) ) throw new Error( this.constructor.name+': '+id+'\'s trap site '+t.site+' names no kinds (js/hall.js, trapSites)' );
						let site = { site: t.site, why: id+'\'s '+t.why, kinds: t.kinds };
						if( t.plates ) site.plates = t.plates.map( w );
						if( t.nozzle ) { site.nozzle = w( t.nozzle ); site.face = t.face; }
						if( t.button ) { site.button = w( t.button ); site.walls = t.walls.map( w ); }
						return site;
					} );
				},
				turns: () => {
					let h = piece(), a = h.piece.at;
					return h.spots.filter( s => s.junction ).map( s => ({ door: c.pullAt( s.door[0]+a.x, s.door[1]+a.y ), into: s.into, feet: s.feet, room: s.room }) );
				},
				worked: () => {
					let hall = this.layout.halls[id];
					if( typeof hall.worked != 'boolean' ) throw new Error( this.constructor.name+': hall '+id+' has no worked (js/dress.js, Dressing.hallWorked)' );
					return hall.worked;
				},
				piece: piece,
				run: () => {
					let h = piece();
					if( !h.cols || !h.line ) throw new Error( this.constructor.name+': hall '+id+'\'s piece has no columns and line (js/hall.js)' );
					return { cols: [ ...h.cols.values() ], line: h.line };
				},
				ledges: () => {
					let h = piece(), w = W( h );
					return h.addons.filter( ad => ad.kind == 'balcony' || ad.kind == 'loggia' ).map( ad => {
						if( !ad.front ) throw new Error( this.constructor.name+': '+id+'\'s '+ad.kind+' has no front (js/hall.js, ledgeAt)' );
						return { kind: ad.kind, front: ad.front.map( w ) };
					} );
				},
			};
		}
		// The waypoints only the blu's rooms and halls have, after the spawn's (the Finish's spawn step: Carving.waypointsOf).
		waypoints(c) { return c.bluWaypoints(); }
		// Whether it floods (StoryPlans' flood, genuinely optional: most plans don't; design.md, Kits, K5):
		// { chance: % of its dungeons, under: % of its rooms lower than the entry, lowest first, whose floors
		// the water reaches, depths: { knee, chest } by weight }, rolled by the story's seed. Its water stands
		// at one level over all of it, as water does: on the floor of the last room of under, and a block more,
		// chest deep; never as high as the entry's floor (one comes in dry, and the way to town is there).
		// null: dry, and why (no room low enough, or the roll).
		flood() {
			let F = this.storyPlan.flood;
			if( !F ) return null;
			for( let k of [ 'chance', 'under', 'depths' ] ) if( F[k] === undefined ) throw new Error( this.constructor.name+': StoryPlans.'+this.storyPlan.name+'.flood has no '+k+' (js/organizers.js, flood)' );
			let r = this.story.rng( 'flood' );
			if( r.intRange( 0, 100 ) >= F.chance ) return null;
			let sum = 0, pick = null;
			for( let k in F.depths ) sum += F.depths[k];
			let roll = r.intRange( 0, sum );
			for( let k in F.depths ) { if( pick === null && roll < F.depths[k] ) pick = k; roll -= F.depths[k]; }
			let rise = FloodDepths[pick];
			if( rise === undefined ) throw new Error( this.constructor.name+': StoryPlans.'+this.storyPlan.name+'.flood\'s depth '+pick+' is not one of '+Object.keys(FloodDepths).join(', ') );
			let entry = this.layout.rooms[ this.story.main[0].id ].feet;
			let feet = Object.values( this.layout.rooms ).map( room => room.feet ).filter( z => z + rise < entry ).sort( (a,b) => a-b );
			if( !feet.length ) { this.dry = 'no room is low enough under the entry for '+pick+'-deep water'; return null; }
			return { base: feet[ Math.max( 0, Math.ceil( feet.length * F.under / 100 ) - 1 ) ], depth: pick };
		}
		// The records: the rock round it all (its volume), each room a carved space in it, each hall a
		// carved connector between two rooms (or off another hall's side), each doorway where a hall
		// meets a room.
		record(comp,c) {
			let story = this.story, layout = this.layout;
			let rock = { id: 'rock', kind: 'rock', box: null, parent: null, cuts: this.cuts(), literal: false, wallLights: 'drop', beyond: 'rock' };
			let flood = this.flood();
			if( flood ) {	// flooded: its box the grid's, for the Finish to fill (Carving.flood)
				let g = c.grid;
				rock.box = [ g.x0, g.y0, g.z0, g.x0+g.sx, g.y0+g.sy, g.z0+g.sz ];
				rock.flood = flood;
			}
			comp.volume( rock );
			for( let id in layout.rooms ) {
				let room = layout.rooms[id], rects = room.rects;
				let beat = story.beats.find( b => b.id == id );
				if( !beat ) throw new Error( this.constructor.name+': room '+id+' has no beat in the story' );
				comp.space( { builders: this.storyPlan.builders, dwellers: this.storyPlan.dwellers,	// the story's (StoryPlans: mines dwarven-built)
					id: id, volume: 'rock', envelope: 'carved', deploys: 'rock',
					purpose: room.plan.program.purpose, role: roleOf( beat ),
					box: [ Math.min( ...rects.map( r => r[0] ) ), Math.min( ...rects.map( r => r[1] ) ), room.feet, Math.max( ...rects.map( r => r[2] ) ), Math.max( ...rects.map( r => r[3] ) ), room.top ],
					piece: c.roomPieces[id], source: room, sites: this.sitesOf( c, id, room ),
				} );
			}
			for( let id in layout.halls ) if( !c.hallPieces[id] ) throw new Error( this.constructor.name+': hall '+id+' was not built as a piece (Carving.buildHallPiece)' );
			// In the order they were built (the kit's halls are read in it: js/finish.js, Sites).
			for( let id in c.hallPieces ) {
				let hall = layout.halls[id], lock = story.keyLocks.find( kl => kl.hall == id );
				if( !hall ) throw new Error( this.constructor.name+': hall piece '+id+' is no hall of the layout' );
				comp.connector( { id: id, kind: 'hall', joins: [ hall.via ? hall.via.hall : hall.from, hall.to ], envelope: 'carved', lock: lock ? lock.id : null, piece: c.hallPieces[id], source: hall, sites: this.hallSitesOf( c, id ) } );
			}
			for( let d of c.doorways ) {
				let room = layout.rooms[d.room];
				if( !room ) throw new Error( this.constructor.name+': the doorway from '+d.hall+' names room '+d.room+', which the layout hasn\'t' );
				let natural = room.plan.program.natural, worked = room.plan.program.worked;
				if( typeof natural != 'boolean' || typeof worked != 'boolean' ) throw new Error( this.constructor.name+': room '+d.room+'\'s program has no natural or worked (js/room.js)' );
				// Its door's site (design.md, Kits, K3): the theme's frequency and mix; and the kit's (K4).
				comp.connector( { id: 'doorway '+d.hall+' '+d.room, kind: 'doorway', joins: [ d.hall, d.room ], envelope: null, lock: null, piece: null, source: d,
					site: { of: d, natural: natural, door: null, mainPath: story.main.some( b => b.id == d.hall ), worked: worked } } );
			}
		}
	}

	class BluOrganizer extends DungeonOrganizer {
		lay(story) { return layDungeon( story, this.spec.areaKind ); }
		cuts() { return { chasm: 'pull', river: 'carve' }; }
	}

	class PitOrganizer extends DungeonOrganizer {
		lay(story) {
			this.pit = new Pit( story, this.spec.areaKind ).build();
			return this.pit.layout;
		}
		cuts() { return { chasm: null, river: null, why: 'the pit\'s shaft is its one cut (js/pit.js)' }; }
		record(comp,c) {
			super.record( comp, c );
			let pit = this.pit;
			comp.cut( { id: 'the shaft', kind: 'shaft', way: 'own', crosses: [ 'rock' ], made: null, own: (carving) => pit.cut( carving ) } );
		}
	}

	class BoxOrganizer {
		// spec: { box: the TestBox spec (js/box.js, TestBox.spec) }.
		constructor(spec) {
			if( !spec.box ) throw new Error( 'BoxOrganizer: no box (its TestBox spec, js/box.js)' );
			this.spec = spec;
		}
		organize(comp) {
			let spec = this.spec.box, c = comp.carving = TestBox.lay( spec ), g = c.grid;
			comp.walk = 'walk';
			comp.volume( { id: 'the box', kind: 'box', box: [ g.x0, g.y0, g.z0, g.x0+g.sx, g.y0+g.sy, g.z0+g.sz ], parent: null, literal: true, wallLights: 'drop', beyond: 'air', cuts: { chasm: null, river: null, why: 'a Test Box is laid as its spec says' } } );
			comp.space( { builders: 'human', dwellers: 'human', id: 'inside', volume: 'the box', envelope: 'carved', deploys: 'rock', purpose: 'test', role: null, box: TestBox.inside( spec ), piece: null, source: spec } );
			// The box's rooms (Carving.columns, for js/gas.js): open spaces on its floor.
			for( let id in c.columns ) {
				let cols = Object.values( c.columns[id] );
				comp.space( { builders: 'human', dwellers: 'human', id: 'room '+id, volume: 'the box', envelope: 'open', deploys: 'floor', purpose: 'test room', role: null,
					box: [ Math.min( ...cols.map( q => q.x ) ), Math.min( ...cols.map( q => q.y ) ), Math.min( ...cols.map( q => q.feet ) ), Math.max( ...cols.map( q => q.x ) )+1, Math.max( ...cols.map( q => q.y ) )+1, Math.max( ...cols.map( q => q.top ) )+1 ],
					piece: null, source: c.columns[id] } );
			}
		}
	}

	// The Finish's kit steps a dungeon skips, and why (design.md, Kits, k2).
	DungeonOrganizer.prototype.skips = {
		spaces:			'not yet (K6): its rooms are carved round what is in them; none offers open air over its floor as a slot',
	};
	Organizers.blu = BluOrganizer;
	Organizers.pit = PitOrganizer;
	Organizers.box = BoxOrganizer;

	return {
		DungeonOrganizer: DungeonOrganizer,
	};
});
