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
			let story = this.story;
			return {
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
			};
		}
		// The waypoints only the blu's rooms and halls have, after the spawn's (the Finish's spawn step: Carving.waypointsOf).
		waypoints(c) { return c.bluWaypoints(); }
		// The records: the rock round it all (its volume), each room a carved space in it, each hall a
		// carved connector between two rooms (or off another hall's side), each doorway where a hall
		// meets a room.
		record(comp,c) {
			let story = this.story, layout = this.layout;
			comp.volume( { id: 'rock', kind: 'rock', box: null, parent: null, cuts: this.cuts(), literal: false, wallLights: 'drop' } );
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
			for( let id in layout.halls ) {
				let hall = layout.halls[id], lock = story.keyLocks.find( kl => kl.hall == id );
				if( !c.hallPieces[id] ) throw new Error( this.constructor.name+': hall '+id+' was not built as a piece (Carving.buildHallPiece)' );
				comp.connector( { id: id, kind: 'hall', joins: [ hall.via ? hall.via.hall : hall.from, hall.to ], envelope: 'carved', lock: lock ? lock.id : null, piece: c.hallPieces[id], source: hall } );
			}
			for( let d of c.doorways ) {
				let room = layout.rooms[d.room];
				if( !room ) throw new Error( this.constructor.name+': the doorway from '+d.hall+' names room '+d.room+', which the layout hasn\'t' );
				let natural = room.plan.program.natural;
				if( typeof natural != 'boolean' ) throw new Error( this.constructor.name+': room '+d.room+'\'s program has no natural (js/room.js)' );
				// Its door's site (design.md, Kits, K3): the theme's frequency and mix.
				comp.connector( { id: 'doorway '+d.hall+' '+d.room, kind: 'doorway', joins: [ d.hall, d.room ], envelope: null, lock: null, piece: null, source: d, site: { of: d, natural: natural, door: null } } );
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
			comp.volume( { id: 'the box', kind: 'box', box: [ g.x0, g.y0, g.z0, g.x0+g.sx, g.y0+g.sy, g.z0+g.sz ], parent: null, literal: true, wallLights: 'drop', cuts: { chasm: null, river: null, why: 'a Test Box is laid as its spec says' } } );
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

	Organizers.blu = BluOrganizer;
	Organizers.pit = PitOrganizer;
	Organizers.box = BoxOrganizer;

	return {
		DungeonOrganizer: DungeonOrganizer,
	};
});
