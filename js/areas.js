Module.add('areas',function() {

	// Areas (design.md, Towns and Areas; Ken, 3 Dec 2026: "now lets connect. start the player in
	// town. from there blue (not purple) teleporters lead to dungeons, for now, one of each theme";
	// and "the dungeons do not exist. they are made when player goes thru their teleporter. each town
	// and dungeon gets an area uid. monsters and the player know their area").
	//
	// An Area is a place one can be: a town or a dungeon, with its own uid (unique while the page
	// lives), its spec ({ kind: 'town' or 'dungeon', plan: the theme, seed }), its World and Carving,
	// and what lives in it: its monsters, traps and magic sun, the page's own extras (flames, specks,
	// the overview), and, while the player is elsewhere, Play's state of it (Play.areaLeave: things
	// lying about, chests opened, doors swung...) and the renderer's draw hooks it set.
	//
	// Areas holds them all: one current, rendered and played; the one left last (previous) kept
	// alive and stepped each frame too, not drawn (stepPrevious; Ken, 3 Dec 2026: "the players last
	// area keeps ticking, then their current area ticks as expected"); every other one made is kept
	// as well, frozen, and gone back to as it was left.
	//
	// How an area's code finds its own world, not the current one: its Monsters, Traps, MagicSun
	// and each monster's Body were made with its own World and Carving and keep them (this.world,
	// this.carving), so they never look at the current one. What they reach through Play (the
	// things lying about, doors, portcullises: Play's AreaFields) is the current area's; for the
	// previous area's step, Play.areaSwap trades in that area's kept state, and trades it back
	// after. The player is in one area only: the monsters and traps compare the player's body's
	// areaUid with their own each frame (Monsters.here), and in an area the player isn't in nothing
	// senses, chases, strikes, weighs or burns them, and its notices and sounds aren't shown
	// (Play.elsewhere). Its draw hooks are put away (RenderHooks), so it isn't drawn; a block it
	// changes dirties its own world's chunks (js/render.js, onBlockChanged), not the current's.
	// A dungeon is made the first time one goes through its gate (lazily, as Flogue's areas), never
	// before. Each town gate's dungeon has a seed fixed by the town's seed and the gate's theme
	// (gateSeed), so the same gate always leads to the same dungeon.
	//
	// The saved game (js/play.js, SaveKey) keeps only the spec of the area one is in, and the town
	// spot (Play.townSpot); worlds aren't saved. Loading the page with no area asked for builds that
	// area afresh from its seed (index.html), or, with none saved, a new game's HomeTown.

	let HomeTown = { kind: 'town', plan: 'crypt', seed: 1 };	// where a new game starts (Ken: "start the player in town"); seed 1 has a magic sun and two plazas
	let DungeonSeeds = 100000;	// a gate's dungeon's seed is under this, as index.html's random seeds are
	// The renderer's draw hooks an area's things set (js/play.js, monsters.js, flame.js, sun.js,
	// specks.js, floorPaint.js): each is one slot, so each area keeps its own and puts them back.
	let RenderHooks = [ 'drawThings', 'drawShapes', 'drawMonsters', 'drawGlows', 'drawSun', 'sun', 'drawSpecks', 'drawPaint' ];
	let lastUid = 0;
	let PreviousEvery = 1;	// the area left last steps every this many frames (stepPrevious)

	// What an area is: a town, a dungeon, or the Massive (no gate leads there yet: a Test Box goes, and
	// ?frame=massive plays one; spec.space, optional, a space kind built in it, js/spaceKinds.js).
	let AreaKinds = [ 'town', 'dungeon', 'massive' ];
	// spec.story, optional: the area's story from community's quest card (js/community.js; Community.specOf
	// makes a whole spec from a card's away place); it goes to the composition, which says what of it vox
	// doesn't read yet.
	let checkSpec = (s) => {
		if( !s || !AreaKinds.includes( s.kind ) || typeof s.plan != 'string' || !Number.isInteger( s.seed ) ) throw new Error( 'Areas: an area is { kind: '+AreaKinds.join(' or ')+', plan, seed }, not '+JSON.stringify(s) );
		if( !CarvePalettes[s.plan] ) throw new Error( 'Areas: no theme '+s.plan+' (CarvePalettes, js/carve.js)' );
		if( s.story !== undefined ) Community.check( s.story, 'Areas' );
		return s;
	};
	let storyId = (s) => s.story ? s.story.area : null;
	let sameSpec = (a,b) => a.kind == b.kind && a.plan == b.plan && a.seed == b.seed && storyId(a) == storyId(b);
	// The seed of a town's gate's dungeon: fixed by the town's seed and the gate's theme.
	let gateSeed = (townSeed,plan) => mixSeed( townSeed, 'gate', plan ) % DungeonSeeds;
	// The page's address for an area, as index.html builds it.
	let queryOf = (s) => s.kind == 'town' ? 'frame=town&seed='+s.seed+'&plan='+s.plan : s.kind == 'massive' ? 'frame=massive&seed='+s.seed+'&plan='+s.plan+( s.space ? '&space='+s.space : '' ) : 'seed='+s.seed+'&plan='+s.plan;

	class Area {
		// spec null: a page's own carving that is no town or dungeon (a Test Box, the Massive).
		constructor(spec,world,carving) {
			this.uid = ++lastUid;
			this.spec = spec;
			this.name = !spec ? 'the page\'s own' : spec.story ? spec.story.name || spec.story.area : spec.kind+' '+spec.plan+' '+spec.seed;	// community's story names it (js/community.js, Reads)
			Object.assign( this, { world: world, carving: carving, monsters: null, traps: null, sun: null, extras: {}, state: null, hooks: null } );
			carving.areaUid = this.uid;
		}
	}

	class Areas {
		// game: { render, player, play }, the game's own, its fields kept current (world, carving,
		// monsters, traps, area) as the areas change; host: the page's part, { monsters: whether
		// areas have monsters (?monsters=0: none), extras(area): what the page adds to a new area
		// (flames, specks, the overview: none in Node), show(area): what it does as an area becomes
		// current (the renderer's world, its window names) }.
		constructor(game,host) {
			for( let f of [ 'monsters', 'extras', 'show' ] ) if( host[f] === undefined ) throw new Error( 'Areas: the host lacks '+f );
			Object.assign( this, { game: game, host: host, list: [], current: null, previous: null } );
			this.previousFrames = 0;	// frames since the start, for PreviousEvery
			game.areas = this;
			game.play.areas = this;
		}
		// The area the page built itself, as it made it (index.html, a Test Box): current.
		adopt(spec,parts) {
			let a = new Area( spec && checkSpec( spec ), parts.world, parts.carving );
			Object.assign( a, { monsters: parts.monsters, traps: parts.traps, sun: parts.sun || null } );
			this.list.push( a );
			this.current = a;
			this.stamp( a );
			Object.assign( this.game, { world: a.world, carving: a.carving, monsters: a.monsters, traps: a.traps, area: a } );
			return a;
		}
		find(spec) {
			return this.list.find( a => a.spec && sameSpec( a.spec, spec ) ) || null;
		}
		// The area of spec, made now: its world and carving (Areas.carve), nothing in it yet (enter fills it).
		make(spec) {
			let world = new World();
			let a = new Area( checkSpec( spec ), world, Areas.carve( spec, world ) );
			// Gone to from a Test Box: boxed as it is, so the box never loads or saves the game (js/play.js).
			if( this.list[0].carving.boxed ) a.carving.boxed = this.list[0].carving.boxed;
			this.list.push( a );
			return a;
		}
		// The area's world and carving, as index.html builds ?frame=town&seed=N&plan=P (a town) or
		// ?seed=N&plan=P (a dungeon, laid out by the blu, js/bluLayout.js, with the chasm or the river
		// its seed rolls). A broken one is said (voxShowError) and played anyway, as the page does.
		static carve(spec,world) {
			let carving, story = spec.story ? { story: spec.story } : {};
			let comp = null;
			if( spec.kind == 'town' ) comp = Compose.area( Object.assign( { organizer: 'town', areaKind: spec.plan, seed: spec.seed }, story ), { lookAnyway: true } );
			else if( spec.kind == 'massive' ) comp = Compose.area( Object.assign( { organizer: 'massive', areaKind: spec.plan, seed: spec.seed }, story ), Object.assign( { lookAnyway: true }, spec.space ? { space: spec.space } : {} ) );	// space: optional, one asked for
			else if( !StoryPlans[spec.plan] ) throw new Error( 'Areas: no dungeon theme '+spec.plan+' (StoryPlans)' );
			else {
				// Composed (js/compose.js) by its plan's organizer: the blu's rooms and halls, or a mine dug
				// (js/organizeMine.js) in the state a town's gate leads to (gateState: a working one, for now).
				let plan = StoryPlans[spec.plan], o = Object.assign( { organizer: plan.organizer, areaKind: spec.plan, seed: spec.seed }, story );
				if( plan.organizer == 'mine' ) {
					if( !plan.gateState ) throw new Error( 'Areas: StoryPlans.'+spec.plan+' is a mine with no gateState, the state a gate leads to (js/story.js)' );
					o.state = spec.state || plan.gateState;	// spec.state: optional, a Test Box's or the address's ask for another
					if( spec.purpose ) o.purpose = spec.purpose;	// optional: else the seed's
				}
				else if( !LayoutPlans[spec.plan] ) throw new Error( 'Areas: '+spec.plan+' is laid out by the blu but has no LayoutPlans entry (js/bluLayout.js)' );
				comp = Compose.area( o, { lookAnyway: true } );
			}
			carving = comp.carving;
			if( comp.storyUnread.length ) console.log( 'area '+spec.plan+' '+spec.seed+', community\'s '+spec.story.area+': '+comp.storyUnread.join('; ') );
			if( carving.problems ) window.voxShowError( carving.problems );
			console.log( 'area: '+spec.kind+' '+spec.plan+', seed '+spec.seed+' (this one alone: ?'+queryOf(spec)+')' );
			carving.toWorld( world, false );
			let at = carving.worldPos( carving.spawn );
			world.spawnPoint = new Vector( at[0]+0.5, at[1]+0.5, at[2] );
			return carving;
		}
		// Each monster, the monsters, the traps and the player know their area by its uid.
		stamp(a) {
			this.game.player.body.areaUid = a.uid;
			a.traps.areaUid = a.uid;
			if( !a.monsters ) return;
			a.monsters.areaUid = a.uid;
			for( let m of a.monsters.list ) m.areaUid = a.uid;
		}
		// Into area a, made or kept: the one left kept as it is (previous); a new one filled (its
		// monsters, traps, sun, the page's extras). The player at arrive ({ at: [x,y,z] feet, yaw }),
		// or the area's spawn, facing its way on.
		enter(a,arrive) {
			let { render, play } = this.game, b = this.game.player.body;
			let from = this.current;
			if( from === a ) throw new Error( 'Areas.enter: already in '+a.name );
			from.state = play.areaLeave();
			from.hooks = {};
			for( let h of RenderHooks ) from.hooks[h] = render[h];
			if( from.monsters ) from.monsters.leave( b.pos );	// before b moves: where they left from (stepPrevious steps those near it)
			this.previous = from;	// the one before it freezes
			this.current = a;
			if( !a.state ) {
				for( let h of RenderHooks ) render[h] = null;	// a new area's things set their own
				play.areaNew( a.world, a.carving );
				b.setWorld( a.world );
				a.monsters = this.host.monsters ? new Monsters( render, a.world, a.carving, b, play ) : null;
				a.traps = new Traps( a.world, b, a.monsters, play );
				a.traps.placeAll( a.carving );
				a.sun = play.sunsArrive( a.spec );	// its town's own, unless taken, and the suns put down there (js/play.js)
				this.host.extras( a );
			}
			else {
				play.areaEnter( a.state );
				a.state = null;
				for( let h of RenderHooks ) render[h] = a.hooks[h];
				b.setWorld( a.world );
			}
			let at = arrive ? arrive.at : ( (p) => [ p[0]+0.5, p[1]+0.5, p[2] ] )( a.carving.worldPos( a.carving.spawn ) );
			b.pos = new Vector( at[0], at[1], at[2] );		// its own: setWorld shares the world's spawnPoint
			b.yaw = arrive ? arrive.yaw : a.carving.spawnYaw;
			this.stamp( a );
			Object.assign( this.game, { world: a.world, carving: a.carving, monsters: a.monsters, traps: a.traps, area: a } );
			this.host.show( a );
			play.save();
		}
		// A step of the area left last, after the current's (index.html, stepGame; tools/box.js): its
		// sun, portcullises and throws (Play.areaFrame), its monsters, its traps, all with Play's
		// fields traded for its own (Play.areaSwap) and Play.elsewhere set. Not drawn. Allocates
		// nothing itself (what the monsters' minds allocate, they allocate in the current area too).
		// Each its own time since its last step (their dt), so a step skipped costs nothing but
		// smoothness: PreviousEvery says how often it steps.
		stepPrevious() {
			let a = this.previous;
			if( !a ) return;	// none left yet: genuinely nothing to step
			if( !a.state ) throw new Error( 'Areas.stepPrevious: '+a.name+' is previous but has no kept state (enter keeps it)' );
			if( ++this.previousFrames % PreviousEvery ) return;
			let play = this.game.play;
			play.areaSwap( a.state );
			play.elsewhere = true;
			try {
				play.areaFrame( gameTime() );
				if( a.monsters ) a.monsters.frame();
				a.traps.frame();
			}
			finally {	// put back even if a step throws, so the error shows with the current area as it was
				play.elsewhere = false;
				play.areaSwap( a.state );
			}
		}
		// Through a town gate (js/town.js, gatesPlace; Play.frame): to its dungeon, made the first
		// time; the spot before the gate kept, facing out of it, to come back to (toTown).
		throughGate(gate) {
			let town = this.current, play = this.game.play;
			if( !town.spec || town.spec.kind != 'town' ) throw new Error( 'Areas.throughGate: the '+gate.plan+' gate, but '+town.name+' is no town' );
			let spec = { kind: 'dungeon', plan: gate.plan, seed: gateSeed( town.spec.seed, gate.plan ) };
			let [fx,fy,fz] = town.carving.worldPos( gate.front );
			play.townSpot = { town: town.spec, gate: gate.plan, at: [ fx+0.5, fy+0.5, fz ], yaw: Math.atan2( gate.face[0], gate.face[1] ) };
			this.enter( this.find( spec ) || this.make( spec ) );
			let called = StoryPlans[gate.plan] && StoryPlans[gate.plan].called;
			if( !called ) throw new Error( 'Areas.throughGate: StoryPlans.'+gate.plan+' says no called, what its gate\'s notice names it (js/story.js)' );
			play.notice( 'Through the blue teleporter: '+called );
		}
		// Back to the town spot one left from by a gate (Play.townSpot). One who came to this dungeon
		// some other way (the dropdown) has none: then HomeTown, at its arrival.
		toTown() {
			let spot = this.game.play.townSpot;
			let spec = spot ? spot.town : HomeTown;
			let a = this.find( spec ) || this.make( spec );
			if( a === this.current ) throw new Error( 'Areas.toTown: already in '+a.name );
			this.enter( a, spot ? { at: spot.at, yaw: spot.yaw } : null );
			this.game.play.notice( spot ? 'Back in town, at the '+spot.gate+' gate' : 'In town' );
		}
	}

	return {
		Areas: Areas,
		Area: Area,
		HomeTown: HomeTown,
		gateSeed: gateSeed,
		areaQuery: queryOf,
	};
});
