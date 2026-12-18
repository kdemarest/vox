Module.add('areas',function() {

	// Areas (design.md, Towns and Areas; Ken, 3 Dec 2026: "now lets connect. start the player in
	// town. from there blue (not purple) teleporters lead to dungeons, for now, one of each theme";
	// and "the dungeons do not exist. they are made when player goes thru their teleporter. each town
	// and dungeon gets an area uid. entities and the player know their area").
	//
	// An Area is a place one can be: a town, a dungeon or a region, with its own uid (unique while the page
	// lives), its spec ({ kind: 'town' or 'dungeon', plan: the theme, seed }), its World and Carving,
	// and what lives in it: its entities, traps and magic sun, the page's own extras (flames, specks,
	// the overview), and, while the player is elsewhere, Play's state of it (Play.areaLeave: things
	// lying about, chests opened, doors swung...) and the renderer's draw hooks it set.
	//
	// Areas holds them all: one current, rendered and played; the one left last (previous) kept
	// alive and stepped each frame too, not drawn (stepPrevious; Ken, 3 Dec 2026: "the players last
	// area keeps ticking, then their current area ticks as expected"); every other one made is kept
	// as well, frozen, and gone back to as it was left.
	//
	// How an area's code finds its own world, not the current one: its Entities, Traps, MagicSun
	// and each entity's Body were made with its own World and Carving and keep them (this.world,
	// this.carving), so they never look at the current one. What they reach through Play (the
	// things lying about, doors, portcullises: Play's AreaFields) is the current area's; for the
	// previous area's step, Play.areaSwap trades in that area's kept state, and trades it back
	// after. The player is in one area only: the entities and traps compare the player's body's
	// areaUid with their own each frame (Entities.here), and in an area the player isn't in nothing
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

	let HomeTown = Atlas.home;	// where a new game starts (Ken: "start the player in town"), off the home region (js/atlas.js)
	let DungeonSeeds = 100000;	// a gate's dungeon's seed is under this, as index.html's random seeds are
	// The renderer's draw hooks an area's things set (js/play.js, entities.js, flame.js, sun.js,
	// specks.js, floorPaint.js): each is one slot, so each area keeps its own and puts them back.
	let RenderHooks = [ 'drawThings', 'drawShapes', 'drawEntities', 'drawGlows', 'drawSun', 'sun', 'drawSpecks', 'drawPaint' ];
	let lastUid = 0;
	let PreviousEvery = 1;	// the area left last steps every this many frames (stepPrevious)

	// What an area is: a town, a dungeon (spec.layout, optional: 'pit', laid out round a shaft, js/pit.js; else by its
	// plan's organizer), the Massive (a region's gate leads there, and ?frame=massive plays one; spec.districts, optional,
	// the three spaces round its hub, js/organizeMassive.js), or a region (js/organizeRegion.js; spec.regionKind, one of
	// RegionShapes: its gates lead to towns, dungeons and the regions either side; spec.chain, optional, its place along
	// the atlas's chain, js/atlas.js).
	let AreaKinds = [ 'town', 'dungeon', 'massive', 'region' ];
	// spec.story, optional: the area's story from community's quest card (js/community.js; Community.specOf
	// makes a whole spec from a card's away place); it goes to the composition, which says what of it vox
	// doesn't read yet. A town's spec.region, optional: the region it opens off, { spec, gate: the id of the
	// region's gate to it }, made with a gate back to it (js/organizeTown.js, regionGate).
	// spec.depth: the depth it stands at (js/depths.js), whose warmth its tables are updated by (js/tables.js).
	let checkSpec = (s) => {
		if( !s || !AreaKinds.includes( s.kind ) || typeof s.plan != 'string' || !Number.isInteger( s.seed ) || !Number.isInteger( s.depth ) || s.depth < 0 ) throw new Error( 'Areas: an area is { kind: '+AreaKinds.join(' or ')+', plan, seed, depth }, not '+JSON.stringify(s) );
		if( !CarvePalettes[s.plan] ) throw new Error( 'Areas: no theme '+s.plan+' (CarvePalettes, js/carve.js)' );
		if( s.story !== undefined ) Community.check( s.story, 'Areas' );
		// Its commission's, optional (an area no AI commissioned has none): its tables' updates (js/tables.js) and its cast (js/cast.js).
		if( s.updates !== undefined && !Array.isArray( s.updates ) ) throw new Error( 'Areas: an area\'s updates are a list (js/tables.js), not '+JSON.stringify( s.updates ) );
		if( s.cast !== undefined ) Cast.check( s.cast, 'Areas ('+s.kind+' '+s.plan+' '+s.seed+')' );
		if( ( s.kind == 'region' ) != ( s.regionKind !== undefined ) ) throw new Error( 'Areas: a region, and only a region, has a regionKind (RegionShapes, js/organizeRegion.js): '+JSON.stringify(s) );
		if( s.chain !== undefined && ( s.kind != 'region' || !Number.isInteger( s.chain ) ) ) throw new Error( 'Areas: only a region has a place along the chain (js/atlas.js), a whole number: '+JSON.stringify(s) );
		if( s.layout !== undefined && ( s.kind != 'dungeon' || s.layout != 'pit' || !LayoutPlans[s.plan] ) ) throw new Error( 'Areas: only a dungeon is laid out otherwise than by its plan, as the pit (js/pit.js), in a theme the blu lays out (LayoutPlans): '+JSON.stringify(s) );
		if( s.kind == 'region' && !RegionShapes[s.regionKind] && !( Community.RegionKinds[s.regionKind] && Community.RegionKinds[s.regionKind].placeholder ) ) throw new Error( 'Areas: no region of kind '+s.regionKind+' built (RegionShapes, js/organizeRegion.js: '+Object.keys( RegionShapes ).join(', ')+') or stood in for (Community.RegionKinds, placeholder)' );
		// A dungeon a placeholder stands in for (js/organizePlaceholder.js): placeholder, community's word for its kind.
		if( s.placeholder !== undefined && ( s.kind != 'dungeon' || !Community.PlaceholderKinds[s.placeholder] ) ) throw new Error( 'Areas: only a dungeon is a placeholder, for one of Community.PlaceholderKinds ('+Object.keys( Community.PlaceholderKinds ).join(', ')+'): '+JSON.stringify(s) );
		if( s.region !== undefined ) {
			if( s.kind != 'town' || !s.region || typeof s.region.gate != 'string' ) throw new Error( 'Areas: only a town opens off a region, its region { spec, gate }: '+JSON.stringify(s) );
			if( checkSpec( s.region.spec ).kind != 'region' ) throw new Error( 'Areas: a town opens off a region, not a '+s.region.spec.kind );
		}
		return s;
	};
	let storyId = (s) => s.story ? s.story.area : null;
	let regionOf = (s) => s.region ? JSON.stringify( [ s.region.spec.kind, s.region.spec.plan, s.region.spec.seed, s.region.spec.depth, s.region.spec.regionKind, s.region.spec.chain, storyId( s.region.spec ), s.region.gate ] ) : null;
	let commissionOf = (s) => JSON.stringify( [ s.updates || null, s.cast || null ] );	// none: an area no AI commissioned
	let sameSpec = (a,b) => a.kind == b.kind && a.plan == b.plan && a.seed == b.seed && a.depth == b.depth && storyId(a) == storyId(b) && a.regionKind == b.regionKind && a.chain == b.chain && a.layout == b.layout && a.placeholder == b.placeholder && regionOf(a) == regionOf(b) && commissionOf(a) == commissionOf(b);
	// The seed of the area a gate leads to: fixed by the seed of the area it's in and the gate's id (a town's
	// gates are named by their themes, js/town.js, gatesPlace).
	let gateSeed = (fromSeed,id) => mixSeed( fromSeed, 'gate', id ) % DungeonSeeds;
	// The page's address for an area, as index.html builds it: a town off a region with its region (its spec, as JSON),
	// a region on the chain by its place (js/atlas.js), a pit by its frame.
	let queryOf = (s) => ( s.placeholder !== undefined ? 'frame=placeholder&seed='+s.seed+'&placeholder='+encodeURIComponent( s.placeholder )
		: s.kind == 'region' && !RegionShapes[s.regionKind] ? 'frame=placeholder&seed='+s.seed+'&regionKind='+s.regionKind
		: s.kind == 'town' ? 'frame=town&seed='+s.seed+'&plan='+s.plan+( s.region ? '&region='+encodeURIComponent( JSON.stringify( s.region ) ) : '' )
		: s.kind == 'massive' ? 'frame=massive&seed='+s.seed+'&plan='+s.plan+( s.districts ? '&districts='+s.districts.join(',') : '' )
		: s.kind == 'region' ? 'frame=region&seed='+s.seed+'&plan='+s.plan+'&regionKind='+s.regionKind+( s.chain !== undefined ? '&chain='+s.chain : '' )
		: s.layout == 'pit' ? 'frame=pit&seed='+s.seed+'&plan='+s.plan : 'seed='+s.seed+'&plan='+s.plan )+'&depth='+s.depth;

	class Area {
		// spec null: a page's own carving that is no town or dungeon (a Test Box, the Massive).
		constructor(spec,world,carving) {
			this.uid = ++lastUid;
			this.spec = spec;
			// Community's story names it (js/community.js, Reads), or a region's kind (RegionShapes: called; or its placeholder's), or a placeholder's.
			this.name = !spec ? 'the page\'s own' : spec.story ? spec.story.name || spec.story.area : spec.kind == 'region' ? Placeholders.regionCalled( spec.regionKind ) : spec.placeholder !== undefined ? Community.PlaceholderKinds[spec.placeholder].called+' '+spec.seed : spec.kind+' '+spec.plan+' '+spec.seed;
			Object.assign( this, { world: world, carving: carving, entities: null, traps: null, sun: null, extras: {}, state: null, hooks: null } );
			carving.areaUid = this.uid;
		}
	}

	class Areas {
		// game: { render, player, play }, the game's own, its fields kept current (world, carving,
		// entities, traps, area) as the areas change; host: the page's part, { entities: whether
		// areas have entities (?entities=0: none), extras(area): what the page adds to a new area
		// (flames, specks, the overview: none in Node), show(area): what it does as an area becomes
		// current (the renderer's world, its window names) }.
		constructor(game,host) {
			for( let f of [ 'entities', 'extras', 'show' ] ) if( host[f] === undefined ) throw new Error( 'Areas: the host lacks '+f );
			Object.assign( this, { game: game, host: host, list: [], current: null, previous: null } );
			this.previousFrames = 0;	// frames since the start, for PreviousEvery
			game.areas = this;
			game.play.areas = this;
		}
		// The area the page built itself, as it made it (index.html, a Test Box): current.
		adopt(spec,parts) {
			let a = new Area( spec && checkSpec( spec ), parts.world, parts.carving );
			Object.assign( a, { entities: parts.entities, traps: parts.traps, sun: parts.sun || null } );
			this.list.push( a );
			this.settle( a );	// to the hour (js/settle.js)
			this.current = a;
			this.stamp( a );
			Object.assign( this.game, { world: a.world, carving: a.carving, entities: a.entities, traps: a.traps, area: a } );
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
			// Its commission's updates and cast (checkSpec), carried to the composition with its story.
			for( let f of [ 'updates', 'cast' ] ) if( spec[f] !== undefined ) story = Object.assign( {}, story, { [f]: spec[f] } );
			let comp = null;
			if( spec.kind == 'town' ) comp = Compose.area( Object.assign( { organizer: 'town', areaKind: spec.plan, seed: spec.seed, depth: spec.depth }, story, spec.region ? { region: spec.region } : {} ), { lookAnyway: true } );	// region: optional, the one it opens off
			else if( spec.placeholder !== undefined || spec.kind == 'region' && !RegionShapes[spec.regionKind] ) comp = Compose.area( Object.assign( { organizer: 'placeholder', areaKind: spec.plan, seed: spec.seed, depth: spec.depth }, spec.placeholder !== undefined ? { placeholder: spec.placeholder } : { regionKind: spec.regionKind }, story ), { lookAnyway: true } );	// js/organizePlaceholder.js
			else if( spec.kind == 'region' ) comp = Compose.area( Object.assign( { organizer: 'region', areaKind: spec.plan, regionKind: spec.regionKind, seed: spec.seed, depth: spec.depth }, spec.chain !== undefined ? { chain: spec.chain } : {}, story ), { lookAnyway: true } );	// chain: optional, its place along the atlas's
			else if( spec.layout == 'pit' ) comp = Compose.area( Object.assign( { organizer: 'pit', areaKind: spec.plan, seed: spec.seed, depth: spec.depth }, story ), { lookAnyway: true } );	// js/pit.js
			else if( spec.kind == 'massive' ) comp = Compose.area( Object.assign( { organizer: 'massive', areaKind: spec.plan, seed: spec.seed, depth: spec.depth }, story, spec.districts ? { districts: spec.districts } : {} ), { lookAnyway: true } );	// districts: optional, those asked for
			else if( !StoryPlans[spec.plan] ) throw new Error( 'Areas: no dungeon theme '+spec.plan+' (StoryPlans)' );
			else {
				// Composed (js/compose.js) by its plan's organizer: the blu's rooms and halls, or a mine dug
				// (js/organizeMine.js) in the state a town's gate leads to (gateState: a working one, for now).
				let plan = StoryPlans[spec.plan], o = Object.assign( { organizer: plan.organizer, areaKind: spec.plan, seed: spec.seed, depth: spec.depth }, story );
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
			console.log( 'area: '+spec.kind+' '+spec.plan+', seed '+spec.seed+' (this one alone: ?'+queryOf(spec)+( spec.updates || spec.cast ? '; its commission\'s updates and cast aren\'t in the address' : '' )+')' );
			carving.toWorld( world, false );
			let at = carving.worldPos( carving.spawn );
			world.spawnPoint = new Vector( at[0]+0.5, at[1]+0.5, at[2] );
			return carving;
		}
		// Each entity, the entities, the traps and the player know their area by its uid.
		stamp(a) {
			this.game.player.body.areaUid = a.uid;
			a.traps.areaUid = a.uid;
			if( !a.entities ) return;
			a.entities.areaUid = a.uid;
			for( let m of a.entities.list ) m.areaUid = a.uid;
		}
		// Into area a, made or kept: the one left kept as it is (previous); a new one filled (its
		// entities, traps, sun, the page's extras). The player at arrive ({ at: [x,y,z] feet, yaw }),
		// or the area's spawn, facing its way on.
		enter(a,arrive) {
			let { render, play } = this.game, b = this.game.player.body;
			let from = this.current;
			if( from === a ) throw new Error( 'Areas.enter: already in '+a.name );
			from.state = play.areaLeave();
			from.hooks = {};
			for( let h of RenderHooks ) from.hooks[h] = render[h];
			if( from.entities ) from.entities.leave( b.pos );	// before b moves: where they left from (stepPrevious steps those near it)
			this.previous = from;	// the one before it freezes
			this.current = a;
			if( !a.state ) {
				for( let h of RenderHooks ) render[h] = null;	// a new area's things set their own
				play.areaNew( a.world, a.carving );
				b.setWorld( a.world );
				a.entities = this.host.entities ? new Entities( render, a.world, a.carving, b, play ) : null;
				a.traps = new Traps( a.world, b, a.entities, play );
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
			this.settle( a );	// to the hour, after the player stands there (js/settle.js: one in a pool that freezes is lifted)
			this.stamp( a );
			Object.assign( this.game, { world: a.world, carving: a.carving, entities: a.entities, traps: a.traps, area: a } );
			this.host.show( a );
			if( a.carving.sign !== undefined ) play.notice( a.carving.sign );	// genuinely optional: only a placeholder has a sign (js/organizePlaceholder.js)
			play.save();
		}
		// A step of the area left last, after the current's (index.html, stepGame; tools/box.js): its
		// sun, portcullises and throws (Play.areaFrame), its entities, its traps, all with Play's
		// fields traded for its own (Play.areaSwap) and Play.elsewhere set. Not drawn. Allocates
		// nothing itself (what the entities' minds allocate, they allocate in the current area too).
		// Each its own time since its last step (their dt), so a step skipped costs nothing but
		// smoothness: PreviousEvery says how often it steps.
		// Area a settled to the game's clock (js/settle.js): its ice frozen or thawed for the hour; the player's body and
		// its entities' lifted out of what freezes.
		settle(a) {
			let bodies = [ this.game.player.body ].concat( a.entities ? a.entities.list.map( m => m.body ) : [] );
			let n = Settle.area( a, clock.time, bodies ), said = Object.keys( n ).filter( k => n[k] );
			if( said.length ) console.log( 'settled '+a.name+' to '+clock.text()+': '+said.map( k => n[k]+' by '+k ).join(', ') );
		}
		// Each frame (index.html, stepGame; tools/box.js): the current area settled again as the clock crosses an hour
		// a settler names (Settle.due: a comparison, nothing allocated while none is due).
		settleFrame() {
			let a = this.current;
			if( a && Settle.due( a, clock.time ) ) this.settle( a );
		}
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
				if( a.entities ) a.entities.frame();
				a.traps.frame();
			}
			finally {	// put back even if a step throws, so the error shows with the current area as it was
				play.elsewhere = false;
				play.areaSwap( a.state );
			}
		}
		// Through a gate (js/gates.js: a town's, a region's; Play.frame): to the area it leads to, made the
		// first time, its seed fixed by this area's and the gate's id (gateSeed). The spot before the gate kept,
		// facing out of it, to come back to (toTown); one arrives before the gate it pairs with there (back),
		// or at that area's spawn.
		throughGate(gate) {
			let from = this.current, play = this.game.play;
			if( !from.spec || !from.carving.gates || !from.carving.gates.includes( gate ) ) throw new Error( 'Areas.throughGate: the gate to '+gate.what+' is none of '+from.name+'\'s gates (carving.gates)' );
			// Whole where it's fixed: a town's gate back to its region. Else its seed fixed by this area's and the gate's,
			// at this area's depth: no gate leads up or down yet.
			let spec = gate.to.seed !== undefined ? gate.to : Object.assign( {}, gate.to, { seed: gateSeed( from.spec.seed, gate.id ), depth: from.spec.depth } );
			let [fx,fy,fz] = from.carving.worldPos( gate.front );
			play.townSpot = { town: from.spec, gate: gate.id, what: gate.what, at: [ fx+0.5, fy+0.5, fz ], yaw: Math.atan2( gate.face[0], gate.face[1] ) };
			let a = this.find( spec ) || this.make( spec ), arrive = null;
			if( gate.back !== undefined ) {
				let pair = a.carving.gates && a.carving.gates.find( g => g.id == gate.back );
				if( !pair ) throw new Error( 'Areas.throughGate: the gate to '+gate.what+' pairs with gate '+gate.back+', which '+a.name+' hasn\'t' );
				let [px,py,pz] = a.carving.worldPos( pair.front );
				arrive = { at: [ px+0.5, py+0.5, pz ], yaw: Math.atan2( pair.face[0], pair.face[1] ) };
			}
			this.enter( a, arrive );
			let called = spec.kind == 'dungeon' && spec.placeholder === undefined && spec.layout === undefined ? StoryPlans[spec.plan] && StoryPlans[spec.plan].called : gate.what;
			if( !called ) throw new Error( 'Areas.throughGate: StoryPlans.'+spec.plan+' says no called, what its gate\'s notice names it (js/story.js)' );
			play.notice( 'Through the blue teleporter: '+called );
		}
		// Back to the spot one left from by a gate (Play.townSpot: a town's, or a region's). One who came to
		// this dungeon some other way (the dropdown) has none: then HomeTown, at its arrival.
		toTown() {
			let spot = this.game.play.townSpot;
			let spec = spot ? spot.town : HomeTown;
			let a = this.find( spec ) || this.make( spec );
			if( a === this.current ) throw new Error( 'Areas.toTown: already in '+a.name );
			this.enter( a, spot ? { at: spot.at, yaw: spot.yaw } : null );
			this.game.play.notice( !spot ? 'In town' : spec.kind == 'town' && !spec.region ? 'Back in town, at the '+spot.gate+' gate' : 'Back in '+a.name+', before the gate to '+spot.what );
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
