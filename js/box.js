Module.add('box',function() {

	// The Test Box (Ken, 2 Dec 2026: "a hollow box with a flat floor to test ALL entity behaviors
	// and visuals ... you can ask for certain entities, a player, an initial distance, lighting, all
	// in json"). index.html?box=<name> (one of TestBoxes, js/boxes.js) or ?box=<JSON> builds no
	// dungeon: a stone box, a floor, walls and a ceiling, holding only what the box asks for, then
	// plays the box's steps and leaves its report in window.boxReport. With &fast=1 (tools/box.js)
	// the steps run in game time as fast as the page can step the game, drawing only for a shot;
	// without it they run live, the page playing on as usual, to watch.
	//
	// A box (every field but entities optional):
	//   size:     [w, d, h]	the inside, in blocks (16, 16, 4): h blocks of air over the floor
	//   light:    0..15		the light everywhere inside (12); torches add to it
	//   seed:     n			the seed of the game's chances (Random.Play), so a box plays the same each time (1)
	//   terrain:  [ { from: [x,y,z], to: [x,y,z], mat: 'WALL' } ... ]	blocks of a carving's material
	//               (js/carve.js, Mat: WALL, FLOOR, OPEN, WATER, CLIMB, STEP, COLUMN...), from one corner to
	//               the other (to left out: one block), in order, the later over the earlier; for
	//               ledges, walls, pits, water, climbs, to test walking and pathfinding on
	//   player:   { at, face: <name> | [x,y] | degrees, pitch: degrees, holding: <thing>,
	//               food, gold, stomach, ills: { 'rat bite': { onset, left } } }
	//   sleeps:   true: its creatures sleep by their cycles (Senses sleep); left out, they stay awake (wokeUntil)
	//   entities: [ { name, kind, at | distance: d (ahead of the player), mode
	//               (js/entities.js, Modes: wander, stand, guard, patrol...), route: [at, at] (patrol), set: { m's fields },
	//               hang: false (one that starts on the ceiling, Senses ceiling, on the floor) }, or { name, kind, flock: a room's
	//               id } (a kind that flocks, Senses flock: its whole flock over that room, named the flock: members, away) ]
	//   things:   [ { bones: at }, { niche: [ [x,y,z]... ] } (a niche's dead: bones, the skull in the last
	//               block; cut it into a wall yourself), { crate: at, flesh: true } (or honey: true), { torch: at },
	//               { urn: at }, { item: 'dead flesh', at, count: 1 },
	//               { trap: 'fire gout', at, around: n } (js/traps.js: its plate the floor block under where
	//               one stands at at; around, a patch of plates n blocks round it too, at its level), { trap: 'fireball shooter', at: [x,y,z], face: [dx,dy], aims: 'target' | 'ahead' } (its nozzle
	//               the block at, a wall's, shooting along face), { trap: 'wall spear', at, wall: [dx,dy] }
	//               (its button the floor block under where one stands at at, its wall the block wall
	//               off that place, 1 to 3 blocks along x or y, and the one over it, which must be a wall's; the spears cross
	//               the row between, and on as far as their reach); expressions see the traps as traps,
	//               traps.list in the box's order ]
	//   entitySpeed: 0.01..1	the settings' Entity speed (js/entities.js, EntitySpeed) in the box; 1 if left
//               out, as the boxes were written before entities slowed (Ken, 7 Dec 2026: 0.3 in the game)
//   salt:     0..100	the share of gold found that's salt instead (js/play.js, goldFind); 0 if left out,
	//               so a box's crates, chests and bones give gold as they were written to
	//   breaks:   0..100 | null	the roll a thrown thing's breakage meets (Play.breakRoll): 100 if left out,
	//               nothing breaks; null, the game's own chance
//   lantern:  true		the player's lantern lit (js/play.js, Play.lanternFrame); out if left out, so a
	//               box's light is as it says
	//   clock:    { day: 1, hour: 8 }	the game's clock as the box starts (js/clock.js; day 1 if left
	//               out); without it, a new game's (day 1, 08:00)
	//   sun:      [x,y]	a town's magic sun (js/sun.js) over that place, on the floor by night, its
	//               top half a block under the box's ceiling by day, on a town council's schedule
	//               (sunHours: { rise, up, lower, down }, or CouncilSunHours, a town's own to start);
	//               (sunModel: which, js/sun.js SunModels; the town sun if left out);
	//               expressions see the sun hanging in the box as sun (play.sun: none once taken; sun.hours
	//               its schedule, to change as a council would), and sunOn(x,y), the light it adds to the
	//               floor at place x,y
	//   rooms:    [ { id, from: [x,y], to: [x,y] } ]	rooms, as a dungeon's (Carving.columns), floor to ceiling
	//   depth:    n			the depth the box stands at (js/depths.js), whose warmth its tables are updated by (js/tables.js; play's, 7)
	//   area:     { kind: 'town' or 'dungeon', plan, seed, depth }	no box: that area, as the game builds it (depth: the box's if left out)
	//               (js/areas.js), the player at its spawn; its gates lead on (Areas), every area made
	//               boxed too. Nothing of the box's own in it (terrain, things, entities, player.at).
	//               Expressions see areas (js/areas.js) too
	//   page:     true		it needs the browser (what's drawn, the page's layout), so it always runs in Ocular
	//               (tools/box.js); left out, it runs in Node, unless it's run alone with shots to take (Ken, 18 Dec 2026, d1)
	//   watch:    [ '<expression>' ... ]	logged every `every` seconds (1)
	//   steps:    [ { run: s }, { until: '<expression>', max: s }, { do: '<js>' },
	//               { expect: '<expression>', say: '<what it means>' }, { shot: '<name>' } ]
	// Places are blocks inside the box: x and y from 0 at a corner, z 0 the layer one stands in on the
	// box's floor (the floor is z -1, and rock goes on down to z -Below, for pits). An at of [x,y] is
	// the highest place to stand in that column, so on whatever terrain is there; [x,y,z] is that
	// block, which must be one to stand in (a small entity's, a block of room: it crawls; or, for a thing, inside the box). One stands in the middle
	// of the block. Expressions see each entity by its name, and P (the player's body), play,
	// entities, clock (the game's: js/clock.js), t (seconds into the box), dist(a,b) (feet apart, across; b the player if left out),
	// up(a) (a's feet's z in the box's terms) and face(a) (turns the player to a). The sounds and
	// notices of play are logged as they come. A failed expect or until fails the box; an error stops
	// it, said in the report.

	let Defaults = { size: [16,16,4], light: 12, seed: 1, every: 1 };
	let StepSeconds = 1/30;		// game time a step, fast
	let Below = 5;				// layers of rock under the box's floor, the floor's included

	class TestBox {
		// The box the query names: ?box=<name> or ?box=<JSON>.
		static spec(param) {
			let spec;
			if( param.trim().startsWith('{') ) {
				try { spec = JSON.parse( param ); }
				catch( e ) { throw new Error( '?box: its JSON doesn\'t parse ('+e.message+')' ); }
				spec.name = spec.name || 'inline';
			}
			else {
				// name@n: the box with its chances seeded n (seed), to try it with other chances than its own.
				let [ name, seed ] = param.split( '@' );
				spec = TestBoxes[name];
				if( !spec ) throw new Error( '?box='+param+': no such box in TestBoxes (js/boxes.js): '+Object.keys(TestBoxes).join(', ') );
				if( seed !== undefined && !/^\d+$/.test( seed ) ) throw new Error( '?box='+param+': its seed, after @, is a whole number' );
				spec = Object.assign( { name: param }, spec, seed === undefined ? {} : { seed: +seed } );
			}
			if( !Array.isArray( spec.entities ) ) throw new Error( 'Test box '+spec.name+': entities must be a list (it may be empty)' );
			// A box, and the area it's in, stand at play's depth (js/depths.js) unless it says: a box is a test, and
			// its depth genuinely optional.
			spec = Object.assign( { depth: Depths.play }, Defaults, spec );
			if( spec.area && spec.area.depth === undefined ) spec.area = Object.assign( {}, spec.area, { depth: spec.depth } );
			return spec;
		}

		// The box's carving: a Carving (js/carve.js) with no layout, its grid the box, walked from
		// the player's place so the entities' Nav knows where one can go. The box's blocks go into
		// world, lit as the box says.
		static carve(world,spec) {
			// The game's chances seeded before anything is made (Ken, 17 Dec 2026: "if you need determinism for testing, then
			// get it"): an area's entities draw from them as it loads (js/entities.js), so a box plays the same each time.
			Random.Play = new Random.PseudoGenerator();
			Random.Play.seed( spec.seed );
			if( spec.area ) return TestBox.carveArea( world, spec );
			// Composed (js/compose.js): the box organizer lays it (lay) and the Finish walks it.
			let c = Compose.area( { organizer: 'box', areaKind: 'box', seed: spec.seed, depth: spec.depth, box: spec } ).carving;
			c.toWorld( world, false );
			// The traps' blocks, set before the box is lit (TestBox places the traps): a fire gout's
			// plate under where one stands at at; a fireball shooter's nozzle the block at, facing face.
			let g = c.grid;
			c.boxTraps = [];
			for( let t of spec.things || [] ) if( t.trap ) {
				let site;
				if( t.trap == 'fireball shooter' ) {
					if( !Array.isArray( t.face ) || t.face.length != 2 ) throw new Error( 'Test box '+spec.name+': a fireball shooter needs face: [dx,dy], the way it shoots' );
					if( !Traps.kind( t.trap ).aims.includes( t.aims ) ) throw new Error( 'Test box '+spec.name+': a fireball shooter needs aims: '+Traps.kind( t.trap ).aims.join( ' or ' )+' (at whom woke it, or straight out)' );
					site = { kind: t.trap, nozzle: c.worldPos( c.boxCell( t.at, 'the '+t.trap ) ), face: t.face, aims: t.aims };
				}
				else if( t.trap == 'wall spear' ) {
					if( !Array.isArray( t.wall ) || ( t.wall[0] && t.wall[1] ) || Math.abs( t.wall[0] ) + Math.abs( t.wall[1] ) < 1 || Math.abs( t.wall[0] ) + Math.abs( t.wall[1] ) > 3 ) throw new Error( 'Test box '+spec.name+': a wall spear needs wall: [dx,dy], from its button to its wall, 1 to 3 blocks along x or y' );
					let [gx,gy,gz] = TestBox.stand( c, spec, t.at, 'the '+t.trap );
					for( let j=0 ; j<Traps.kind( t.trap ).high ; ++j ) if( g.get( gx+t.wall[0], gy+t.wall[1], gz+j ) != Mat.WALL ) throw new Error( 'Test box '+spec.name+': the wall spear at ['+t.at+']: the block the way '+JSON.stringify(t.wall)+' from it, '+j+' up, isn\'t a wall (terrain: WALL, or the box\'s own): its wall is '+Traps.kind( t.trap ).high+' blocks high' );
					let [x,y,z] = c.worldPos( [ gx, gy, gz ] );
					site = { kind: t.trap, button: [ x, y, z-1 ], wall: [ x+t.wall[0], y+t.wall[1], z ] };
				}
				else {
					let [x,y,z] = c.worldPos( TestBox.stand( c, spec, t.at, 'the '+t.trap ) ), n = t.around || 0, plates = [ [ x, y, z-1 ] ];
					for( let dx=-n ; dx<=n ; ++dx ) for( let dy=-n ; dy<=n ; ++dy ) if( dx || dy ) plates.push( [ x+dx, y+dy, z-1 ] );
					site = { kind: t.trap, plates: plates };
				}
				Traps.kind( t.trap ).build( world, site );
				c.boxTraps.push( site );
			}
			// The box's light, everywhere inside, under what the torches give. A block changed later
			// relights only from the torches round it (js/voxelLight.js, update), so it may darken.
			let L = world.light.level, n = L[0].length;
			for( let ch=0 ; ch<3 ; ++ch ) for( let i=0 ; i<n ; ++i ) if( L[ch][i] < spec.light ) L[ch][i] = spec.light;
			world.spawnPoint = new Vector( c.spawn[0]+0.5, c.spawn[1]+0.5, c.spawn[2] );
			return c;
		}
		// The box's carving, laid (Organizers.box, js/organizers.js, and carve): a Carving (js/carve.js)
		// with no layout, its grid the box, its terrain and things in it, the player's spawn; not yet in a
		// world, or walked.
		static lay(spec) {
			let [w,d,h] = spec.size;
			let c = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( 0, 0, 0, w+2, d+2, Below+h+1 );
			g.forEach( (x,y,z) => {
				let edge = x == 0 || y == 0 || x == w+1 || y == d+1;
				g.set( x, y, z, z < Below ? Mat.FLOOR : z == Below+h ? Mat.CEILING : edge ? Mat.WALL : Mat.OPEN );
			} );
			c.boxCell = (at,what) => TestBox.cell( spec, at, what );
			for( let t of spec.terrain || [] ) {
				let m = Mat[t.mat];
				if( m === undefined || m == Mat.VOID ) throw new Error( 'Test box '+spec.name+': terrain of '+t.mat+', which isn\'t one of the carving\'s materials (js/carve.js, Mat): '+CarveParts.MatName.slice(1).join(', ') );
				let a = c.boxCell( t.from, 'terrain' ), b = c.boxCell( t.to || t.from, 'terrain' );
				for( let x=Math.min(a[0],b[0]) ; x<=Math.max(a[0],b[0]) ; ++x ) for( let y=Math.min(a[1],b[1]) ; y<=Math.max(a[1],b[1]) ; ++y ) for( let z=Math.min(a[2],b[2]) ; z<=Math.max(a[2],b[2]) ; ++z ) g.set( x, y, z, m );
			}
			// What the box hides in its blocks (js/play.js, Hidden): each { what, cells: [ { at, block } ] }, at the box's.
			c.hidden = ( spec.hidden || [] ).map( h => ( { what: h.what, cells: h.cells.map( q => ( { at: c.boxCell( q.at, 'hidden '+h.what ), block: q.block } ) ) } ) );
			c.niches = [];		// the niches' dead (js/entities.js, rise)
			c.fleshIn = {};		// which crates hold dead flesh, as the box says (js/play.js, crateHasFlesh)
			c.honeyIn = {};		// which hold honey (crateHasHoney)
			for( let t of spec.things || [] ) {
				let put = (at,m,what) => { let [x,y,z] = at.length == 3 ? c.boxCell( at, what ) : TestBox.stand( c, spec, at, what ); g.set( x, y, z, m ); return x+','+y+','+z; };
				if( t.bones ) put( t.bones, Mat.BONEPILE, 'bones' );
				else if( t.niche ) c.niches.push( { blocks: t.niche.map( (at,k) => { let b = c.boxCell( at, 'a niche' ); g.set( ...b, k == t.niche.length-1 ? Mat.SKULL : Mat.BONES ); return b; } ), niche: {} } );
				else if( t.crate ) { let k = put( t.crate, Mat.CRATE, 'a crate' ); c.fleshIn[k] = !!t.flesh; c.honeyIn[k] = !!t.honey; }
				else if( t.torch ) put( t.torch, Mat.FONT_LARGE, 'a torch' );
				else if( t.urn ) put( t.urn, Mat.URN, 'an urn' );
				else if( !t.item && !t.trap ) throw new Error( 'Test box '+spec.name+': a thing must be bones, niche, crate, torch, urn, item or trap, not '+JSON.stringify(t) );
			}
			let player = spec.player || {};
			c.spawn = TestBox.stand( c, spec, player.at || [ Math.floor(w/2), 1 ], 'the player' );
			c.boxed = spec;		// Play neither loads nor saves the game (js/play.js)
			c.story = { seed: spec.seed, plan: { name: 'box', dilapidated: false }, rng: () => { let r = new Random.PseudoGenerator(); r.seed( spec.seed ); return r; } };	// the chests' treasures (Play.chestTreasures)
			c.layout = { plan_: { rooms: 'crypt' }, rooms: {}, halls: {} };
			c.whose = () => 'in the Test Box';	// one space, the box itself (a note's room, js/notes.js; the walk check's words)
			c.palette = CarvePalettes.crypt;
			c.looks = [ c.resolve( { place: 'hall' } ) ];
			Object.assign( c, { columns: {}, chasms: [], waypoints: [], doors: [], pull: null, river: null, rift: null, spawnYaw: 0, keyItems: () => [] } );
			// The box's rooms, as a dungeon's (Carving.columns: js/gas.js fills a room with its gas): each { id, from: [x,y],
			// to: [x,y] }, its block columns, the box's floor to its ceiling.
			for( let r of spec.rooms || [] ) {
				let cols = c.columns[r.id] = {};
				for( let x=Math.min(r.from[0],r.to[0]) ; x<=Math.max(r.from[0],r.to[0]) ; ++x ) for( let y=Math.min(r.from[1],r.to[1]) ; y<=Math.max(r.from[1],r.to[1]) ; ++y ) {
					let [gx,gy,feet] = c.boxCell( [ x, y, 0 ], 'room '+r.id ), top = c.boxCell( [ x, y, h-1 ], 'room '+r.id )[2];
					cols[gx+','+gy] = { x: gx, y: gy, feet: feet, top: top, floor: feet, stair: false };
				}
			}
			return c;
		}
		// The box's inside, [x0,y0,z0,x1,y1,z1) of its grid's blocks: the air over its floor.
		static inside(spec) {
			let [w,d,h] = spec.size;
			return [ 1, 1, Below, w+1, d+1, Below+h ];
		}
		// A box in an area (area: { kind, plan, seed }; js/areas.js): that town or dungeon, built as the
		// game builds it, the player at its spawn. Its places aren't the box's, so it holds nothing of
		// its own: no terrain, things, entities but the area's, or player.at.
		static carveArea(world,spec) {
			for( let f of [ 'terrain', 'things', 'sun' ] ) if( spec[f] ) throw new Error( 'Test box '+spec.name+': a box in an area has no '+f+' of its own' );
			if( spec.entities.length || ( spec.player && spec.player.at ) ) throw new Error( 'Test box '+spec.name+': a box in an area has only the area\'s entities, and the player at its spawn' );
			let c = Areas.carve( spec.area, world );
			c.boxed = spec;		// Play neither loads nor saves the game (js/play.js); every area the box goes to is boxed too (js/areas.js)
			c.boxTraps = [];
			return c;
		}
		// The grid block of a box's place [x,y,z] (the top of this file says how they're counted).
		static cell(spec,at,what) {
			let [w,d,h] = spec.size;
			if( !Array.isArray( at ) || at.length != 3 ) throw new Error( 'Test box '+spec.name+': '+what+' at '+JSON.stringify(at)+': a block is [x,y,z]' );
			let [x,y,z] = at;
			if( !( x >= 0 && y >= 0 && x < w && y < d && z >= 1-Below && z < h ) ) throw new Error( 'Test box '+spec.name+': '+what+' at ['+at+'] is outside the box, x 0..'+(w-1)+', y 0..'+(d-1)+', z '+(1-Below)+'..'+(h-1) );
			return [ Math.floor(x)+1, Math.floor(y)+1, Math.floor(z)+Below ];
		}
		// The grid block one stands in at a place: [x,y], the highest in its column; [x,y,z], that one.
		// Small (a small entity, crawling: Entities, Size), a block of room will do (Carving.rests).
		static stand(c,spec,at,what,small) {
			let fits = (x,y,z) => small ? c.rests( x, y, z ) : c.standable( x, y, z );
			if( at.length == 3 ) {
				let b = TestBox.cell( spec, at, what );
				if( !fits( ...b ) ) throw new Error( 'Test box '+spec.name+': '+what+' at ['+at+'] has nowhere to stand: it needs solid under it and '+( small ? 'a block' : 'two blocks' )+' of room' );
				return b;
			}
			let [gx,gy] = TestBox.cell( spec, [ at[0], at[1], 0 ], what );
			for( let z=Below+spec.size[2]-( small ? 1 : 2 ) ; z>0 ; --z ) if( fits( gx, gy, z ) ) return [ gx, gy, z ];
			throw new Error( 'Test box '+spec.name+': '+what+' at ['+at+']: nowhere in that column to stand' );
		}

		// game: { world, carving, player, play, entities, traps, render, canvas, step(), draw() } (index.html,
		// tools/box.js).
		constructor(spec,game) {
			this.spec = spec;
			this.game = game;
			this.named = {};
			this.kept = {};		// what a box's steps keep between them (keep.y0 = ...)
			this.shotsTo = null;	// a prefix for its shots' files on vox's server (index.html, &shots=), or null: kept in the report
			Random.Play = new Random.PseudoGenerator();	// the game's live chances, seeded (js/utilities.js)
			Random.Play.seed( spec.seed );
			EntitySpeed.scale = spec.entitySpeed === undefined ? 1 : spec.entitySpeed;	// genuinely optional: full speed, as the boxes were written
			let { play, entities, carving } = game, b = game.player.body;
			// A place's world position: where one stands there, in the middle of its block.
			let world = (at,what,small) => { let [x,y,z] = carving.worldPos( TestBox.stand( carving, spec, at, what, small ) ); return [ x+0.5, y+0.5, z ]; };
			let [sx,sy,sz] = carving.worldPos( carving.spawn );
			b.pos.x = sx+0.5; b.pos.y = sy+0.5; b.pos.z = sz;
			// The things lying about, the player's pack and state.
			for( let t of spec.things || [] ) if( t.item ) play.things.push( play.thing( t.item, t.count || 1, world( t.at, 'the '+t.item ) ) );
			if( carving.boxTraps.length && !game.traps ) throw new Error( 'Test box '+spec.name+': it has traps, but the game has no Traps (js/traps.js) to run them' );
			for( let site of carving.boxTraps ) game.traps.place( site );
			// Whether what's thrown breaks (Play.breakRoll; js/play.js, Hurled breaks): breaks, the roll it always
			// gives, 0..100 (0: everything thrown breaks), or null, the game's own chance. Optional: unsaid, 100,
			// nothing breaks, so a box's throws go as it means them; a box about breaking says.
			if( spec.breaks !== null ) { let roll = spec.breaks === undefined ? 100 : spec.breaks; play.breakRoll = () => roll; }
			let p = spec.player || {};
			if( p.holding ) play.held = play.thing( p.holding, 1 );
			for( let f of [ 'food', 'gold', 'stomach' ] ) if( p[f] !== undefined ) play[f] = p[f];
			if( p.ills ) for( let name in p.ills ) play.ills[name] = play.illFrom( p.ills[name].onset, p.ills[name].left );	// as a save gives them (Play.fromSave)
			// The clock (Play.load set a new game's), and the magic sun.
			if( spec.clock ) clock.set( spec.clock.day === undefined ? 1 : spec.clock.day, spec.clock.hour );	// the day may be left out: the first
			this.sun = null;
			if( spec.sun ) {
				let [gx,gy,gz] = TestBox.cell( spec, [ spec.sun[0], spec.sun[1], 0 ], 'the magic sun' );
				let [x,y,z] = carving.worldPos( [ gx, gy, gz ] ), top = z + spec.size[2];
				// The schedule: the box's own, or what a new town's council starts from (optional: a box
				// stands in for a town, whose council would have set one).
				let hours = Object.assign( {}, spec.sunHours || CouncilSunHours );
				// Its model: the box's own, or the town sun (optional: a box stands in for a town of
				// lanes, whose sun that is; js/town.js, sunSite).
				this.sun = new MagicSun( game.render, game.world, play, { x: x+0.5, y: y+0.5, low: z + SunRadius, high: top - 0.5 - SunRadius, hours: hours, model: spec.sunModel || 'town sun' } );
			}
			b.yaw = typeof p.face == 'number' ? p.face*Math.PI/180 : spec.area ? carving.spawnYaw : 0;
			b.pitch = ( p.pitch === undefined ? -15 : p.pitch )*Math.PI/180;
			// The entities, each where it's asked for, doing what it's asked.
			if( !entities ) throw new Error( 'Test box '+spec.name+': there are no entities (?entities=0?)' );
			for( let s of spec.entities ) {
				if( !Senses[s.kind] ) throw new Error( 'Test box '+spec.name+': no entity kind "'+s.kind+'" in Senses (js/entities.js)' );
				// A flock (Senses, flock): flock, the box room's id it flies over (rooms); name, the flock (its members, away).
				if( s.flock ) {
					if( !carving.columns[s.flock] ) throw new Error( 'Test box '+spec.name+': the '+s.kind+'\'s flock is over room '+s.flock+', not one of its rooms' );
					let name = s.name || s.kind.replace( /\W+/g, '_' );
					if( this.named[name] ) throw new Error( 'Test box '+spec.name+': two entities named '+name+': give each a name' );
					this.named[name] = entities.flockIn( s.kind, entities.flockMap( s.kind, s.flock, Object.values( carving.columns[s.flock] ) ), undefined, Random.Play );	// the box's chances (seed)
					continue;
				}
				let what = 'the '+( s.name || s.kind ), at, small = entities.navFor( s.kind ).size == 'small';
				if( s.at ) at = world( s.at, what, small );
				else if( s.distance !== undefined ) at = world( [ b.pos.x + Math.sin(b.yaw)*s.distance - 1, b.pos.y + Math.cos(b.yaw)*s.distance - 1 ], what, small );	// world x is the box's x+1 (the wall)
				else throw new Error( 'Test box '+spec.name+': the '+s.kind+' needs at or distance' );
				let route = s.route ? s.route.map( r => world( r, what+'\'s route', small ) ) : null;
				let g = carving.grid;
				// One that glides through water (Senses, glides: the drowned one, the gar) goes there by its own way, not the
				// walk map's (js/entities.js, glide), so where it starts in water needn't be walked to.
				let glides = Senses[s.kind].glides && !!CarveParts.FluidOf[ carving.grid.get( Math.floor(at[0])+carving.grid.x0, Math.floor(at[1])+carving.grid.y0, at[2]+carving.grid.z0 ) ];
				if( !glides ) for( let [x,y,z] of [ at, ...( route || [] ) ] ) if( entities.navFor( s.kind ).near( x+g.x0, y+g.y0, z+g.z0 ) < 0 ) throw new Error( 'Test box '+spec.name+': '+what+' at or going to ('+[x,y,z].map( v => Math.floor(v) )+') can\'t be walked to from the player\'s place by a '+entities.navFor( s.kind ).size+' entity: the entities know only where the player can walk to and back, with room for their size (Nav)' );
				let m = entities.add( s.kind, [ Math.floor(at[0]), Math.floor(at[1]), at[2] ], s.mode || 'wander', route, { hang: s.hang } );
				if( s.set ) Object.assign( m, s.set );
				let name = s.name || s.kind.replace( /\W+/g, '_' );
				if( this.named[name] ) throw new Error( 'Test box '+spec.name+': two entities named '+name+': give each a name' );
				this.named[name] = m;
			}
			// A box's creatures stay awake (their sleep cycles, js/entities.js sleepyNow, would put some to sleep by the
			// clock), unless it asks (sleeps: true), so what it tests isn't asleep.
			if( spec.sleeps === undefined ) for( let m of entities.list ) m.wokeUntil = Infinity;
			else if( spec.sleeps !== true ) throw new Error( 'Test box '+spec.name+': sleeps is '+spec.sleeps+', not true (or left out: awake)' );
			let target = p.face === undefined ? Object.values( this.named )[0] : typeof p.face == 'string' ? this.named[p.face] : Array.isArray( p.face ) ? { pos: { x: world( p.face, 'what the player faces' )[0], y: world( p.face, 'what the player faces' )[1] } } : null;
			if( typeof p.face == 'string' && !target ) throw new Error( 'Test box '+spec.name+': the player faces '+p.face+', which no entity is named' );
			if( target ) this.face( target );
		}
		// Turns the player to face a (an entity, or anything with a pos).
		face(a) {
			let b = this.game.player.body;
			b.yaw = Math.atan2( a.pos.x - b.pos.x, a.pos.y - b.pos.y );
		}
		// An expression of the box's, as a function of nothing: its names in scope.
		compile(expr) {
			let names = Object.assign( {}, this.named, {
				keep: this.kept, P: this.game.player.body, play: this.game.play, entities: this.game.entities, traps: this.game.traps, clock: clock, sun: this.game.play.sun, areas: this.game.areas,
				sunOn: (x,y) => { let [gx,gy,gz] = TestBox.cell( this.spec, [ x, y, 0 ], 'sunOn' ), [wx,wy,wz] = this.game.carving.worldPos( [ gx, gy, gz ] ), sun = this.game.play.sun; if( !sun ) throw new Error( 'Test box '+this.spec.name+': sunOn, but no sun hangs in the box (play.sun)' ); return sun.lightAt( wx+0.5, wy+0.5, wz, 0, 0, 1 ); },
				dist: (a,b) => { b = b || this.game.player.body; return Math.hypot( a.pos.x-b.pos.x, a.pos.y-b.pos.y ); },
				face: (a) => this.face(a),
				up: (a) => Math.floor( a.pos.z + 0.01 ) - Below,
				// The player's taps aimed at m's middle (a tap's ray: play.rayAt), as a finger on it would.
				aimAt: (m) => { let play = this.game.play, b = this.game.player.body; play.debugName = () => {}; play.rayAt = () => { let e = [ b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() ], d = [ m.pos.x-e[0], m.pos.y-e[1], ( m.hang ? m.pos.z - 0.1 : m.pos.z + 0.3*m.body.getHeadHeight()*m.stature ) - e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; return true; },
			} );
			let keys = Object.keys( names );
			let f;
			try { f = new Function( ...keys, 't', 'return ('+expr+');' ); }
			catch( e ) { throw new Error( 'Test box '+this.spec.name+': "'+expr+'" doesn\'t parse ('+e.message+')' ); }
			return () => f( ...keys.map( k => names[k] ), this.t );
		}
		say(line) {
			this.report.log.push( 't='+this.t.toFixed(1)+' '+line );
		}
		// Plays on for s seconds of game time, or until done() is true; true if it came.
		async advance(s,done) {
			let end = this.t + s;
			while( this.t < end - 1e-9 ) {
				if( this.fast ) {
					this.clock += StepSeconds*1000;
					this.game.step();
					if( this.game.chunks ) this.game.chunks();	// the page's chunk queue, as each frame redraws (js/render.js, buildChunksTimed); none in Node
				}
				else await new Promise( r => requestAnimationFrame( r ) );
				this.t = gameTime() - this.start;	// game time (js/time.js): a box's run and until are in it
				if( this.t >= this.nextWatch ) {
					this.nextWatch += this.spec.every;
					if( this.watch.length ) this.say( this.watch.map( ([e,f]) => e+' = '+show( f() ) ).join(', ') );
				}
				if( done && done() ) return true;
			}
			return !done;
		}
		shot(name) {
			if( !this.game.canvas ) throw new Error( 'Test box '+this.spec.name+': a shot needs the page (tools/box.js runs a box with a shot in Ocular)' );
			let r = this.game.render, b = this.game.player.body;
			b.angles[0] = b.pitch; b.angles[1] = b.yaw;	// as Body.update sets them, which may not have run yet
			while( r.chunks.some( c => c.dirty ) ) r.buildChunks( 100 );
			this.game.draw();
			let url = this.game.canvas.toDataURL( 'image/jpeg', 0.85 );
			if( this.shotsTo ) {
				// To vox's server (index.html, &shots=); the report names the file, and run waits for every send.
				let file = this.shotsTo+'-'+Object.keys( this.report.shots ).length+'.jpg';
				this.report.shots[name] = file;
				this.sending.push( fetch( '/shot/'+file, { method: 'POST', body: url } ).then( res => { if( !res.ok ) throw new Error( 'Test box '+this.spec.name+': shot '+name+' not saved: '+res.status+' '+res.statusText ); } ) );
			}
			else this.report.shots[name] = url;
			this.say( 'shot '+name );
		}
		// Plays the box's steps; the report in window.boxReport. fast: in game time, as fast as it steps (and wall time with it).
		async run(fast) {
			let spec = this.spec, play = this.game.play;
			this.fast = fast;
			this.report = { box: spec.name, ok: true, log: [], shots: {}, failed: [] };
			this.sending = [];	// the shots on their way to vox's server (shot, shotsTo)
			let real = performance.now.bind( performance );
			if( fast ) {
				// From the same moment every run, so a box plays the same each time (the time's phase
				// steers the game: what's due every few seconds), and after any time read before it.
				this.clock = 1e7;
				if( real() >= this.clock ) throw new Error( 'TestBox.run: the page has run '+(real()/3.6e6).toFixed(1)+' hours, past the box\'s clock; reload it' );
				performance.now = () => this.clock;	// wall time goes with the steps too, so the interface's timers (a finger's hold: js/play.js) go by them
				GameTime.lastWall = this.clock/1000;	// and game time (js/time.js) with it, each step's tick (stepGame); it starts where it always does, as nothing has ticked before, so what the box set up by it holds
			}
			this.start = gameTime();
			this.t = 0;
			this.nextWatch = 0;
			let sound = play.sound.bind( play ), notice = play.notice.bind( play );
			// One of the area the player left (js/areas.js, stepPrevious) is logged so, and not shown (Play.elsewhere).
			let left = () => play.elsewhere ? ' (in the area left, unheard)' : '';
			// One the player can't hear, concussed (js/play.js, deafen), likewise.
			let deaf = () => gameTime() < play.deafUntil ? ' (deafened, unheard)' : '';
			play.sound = (word,...more) => { this.say( 'sound '+word+left()+deaf() ); return sound( word, ...more ); };
			play.notice = (text) => { this.say( 'notice '+text+left() ); notice( text ); };
			let t0 = real();
			try {
				this.watch = ( spec.watch || [] ).map( e => [ e, this.compile( e ) ] );
				for( let s of spec.steps || [] ) {
					if( s.run !== undefined ) await this.advance( s.run );
					else if( s.until ) {
						let f = this.compile( s.until );
						if( await this.advance( s.max || 30, f ) ) this.say( 'until '+s.until+': came' );
						else this.fail( 'until '+s.until+': not within '+( s.max || 30 )+' s' );
					}
					else if( s.do ) { this.compile( s.do )(); this.say( 'do '+s.do ); }
					else if( s.expect ) {
						let v = this.compile( s.expect )();
						if( v ) this.say( 'ok: '+( s.say || s.expect ) ); else this.fail( 'expected '+( s.say ? s.say+' ('+s.expect+')' : s.expect ) );
					}
					else if( s.shot ) this.shot( s.shot );
					else throw new Error( 'Test box '+spec.name+': a step must be run, until, do, expect or shot, not '+JSON.stringify(s) );
				}
			}
			catch( e ) {
				this.report.ok = false;
				this.report.error = e.stack || String(e);
				throw e;
			}
			finally {
				performance.now = real;
				// Every shot sent first, so the report's files are there when tools/box.js reads it; one not saved is the box's error.
				for( let r of await Promise.allSettled( this.sending ) ) if( r.status == 'rejected' ) { this.report.ok = false; this.report.error = ( this.report.error ? this.report.error+'\n' : '' )+r.reason.message; }
				this.report.ms = Math.round( real() - t0 );
				this.report.t = this.t;
				window.boxReport = this.report;
				console.log( 'Test box '+spec.name+': '+( this.report.ok ? 'passed' : 'FAILED' )+'\n'+this.report.log.join('\n') );
			}
			return this.report;
		}
		fail(line) {
			this.report.ok = false;
			this.report.failed.push( line );
			this.say( 'FAIL '+line );
		}
	}
	// A watched value, short.
	let show = (v) => typeof v == 'number' ? String( Math.round( v*100 )/100 ) : v && typeof v == 'object' ? JSON.stringify( v ) : String( v );

	return {
		TestBox: TestBox,
	};
});
