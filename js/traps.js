Module.add('traps',function() {

	// Traps: blocks of the world that do something to whoever comes on them or near them. Each kind
	// is one entry of TrapKinds, carrying its own data, its own behaviour and its own placement rules
	// (Ken, 2 Dec 2026, t12: "not only the trap's behaviour, but where traps get put, must be some
	// kind of table"), so a new trap is a new entry. Traps keeps only what every trap shares.
	//
	//   Traps.sites( carving )	where the kinds put their traps in a dungeon, in the carving's blocks
	//							(the Finish (js/finish.js) calls it last, as carving.trapSites)
	//   new Traps( world, playerBody, monsters, play )	then frame() each frame (index.html, stepGame)
	//   Traps.chance( carving, own )	the % of a kind's sites that get one: the theme's level, or own
	//   traps.placeAll( carving )	every site the carving holds, into the world
	//   traps.place( site )	one trap: { kind, ... } as its kind's sites() gives them, in the world's blocks
	//   traps.tappable( x,y,z )	the trap whose part the block x,y,z is, that a tap works on, or null;
	//   traps.tap( trap )		the player tapped it, within reach (js/play.js, tap)
	//
	// A kind is { ...its data, sites(carving, rand, taken, calm), build(world, site), place(traps, trap, site),
	// touch(traps, trap, part, body, m, t), frame(traps, trap, t), tap(traps, trap) if a tap works
	// on it, on/inFlame (for the boxes) }:
	//   sites   where it goes, from the carving's own data: [{ kind, why, ...its blocks }] in the
	//           carving's blocks (Carving.worldPos takes them to the world's); taken, the plates
	//           other traps have; calm, where none goes (Traps.calm: the origin, its halls, the
	//           origin's and the foyer's doors);
	//   build   its blocks written into the world (a plate, a nozzle);
	//   place   its state, the blocks it watches (traps.watch): a body in one is its touch, and the
	//           blocks a tap works on (traps.taps);
	//   touch   a body (the player's, or monster m's) is in a block it watches, this step;
	//   frame   once a step, after every body has touched;
	//   tap     the player tapped one of its tapped blocks, within reach.
	//
	// What all traps share, here:
	// - Where bodies are, cheaply (Ken, 2 Dec 2026: "we already know we're going to need that special
	//   check"): each placed trap files the blocks it watches by block (watched, a BlockIndex,
	//   js/blockIndex.js); each step each body looks up only the block its feet are in and the one
	//   under it, and touches the traps filed there. No trap looks at every monster, and no body at
	//   every trap.
	// - How many (Ken, 2 Dec 2026, t14: "themes can specify traps none, low (10%), medium (30%) or
	//   high (70%)"): a theme's plan says traps: one of those, or null. Null, each kind keeps its own
	//   rates (the gout's 20% at a stair's foot and 10% at a door) and a kind with none of its own
	//   gets 10%, Ken's "a trap goes at a site 10% of the time unless the theme says otherwise". A
	//   level given replaces every kind's rate at every site (Traps.chance).
	// - Burning (scorch, roast; Ken, 8 Dec 2026): a fire that hits at once (a fireball, a gout lighting)
	//   scorches: its hurt off the player's hp (js/play.js, hurt) or the monster's (js/monsters.js,
	//   burned); the player is told ("Burned!") and thrown back (recoil), unless a shield held toward
	//   it meets it (a fireball's, not a gout's). A fire one stands in (a gout's flame, lit) roasts: so
	//   many hp a second, in small pieces, no throw. Each is counted on the body (Body.burns). A
	//   monster's burn has no notice (Ken, 2 Dec 2026: no "The ghoul is burned!": "anyone can look
	//   over and see the x being burned").
	// - The burned recoil (Ken, 2 Dec 2026: "let's make the player automatically jump backwards
	//   away from the flame in the direction they came from, a standard standing jump distance"):
	//   a standing leap (Body.leapTo) the way the trap pushes (a fireball's flight), or else back
	//   the way they last moved before coming over a trap (track), or else away from where it
	//   burned them, or else behind where they face. A wall stops it as it stops any leap.
	// - Hits (strike): a trap that wounds without fire (the wall spear's) counts it on the body
	//   (Body.stabs); no notice (Ken, 2 Dec 2026: "no need to see 'Speared'"), no recoil, and no
	//   health yet. The player's view shakes sideways (below).
	// - The fires minds flee (flames, a BlockIndex of the lit plates by the block over each, their
	//   flame's first; and lit, the same plates as a list, for js/flame.js to draw): changed only as
	//   one lights or goes out. A monster with a mind (js/monsters.js, fireNear) looks up only the
	//   blocks round it, runs clear of them, and its routes keep out of them. The mindless (the
	//   undead, oozes, slugs) stand in them and burn.
	// - The blocks no body walks into (bars, a BlockIndex, as world.bars): the wall spear's speared
	//   blocks while its spears are out, each filed with its trap, whose lo and hi are the heights
	//   the spears fill. A body's moves (js/body.js) keep out of that band in them (feet over it
	//   pass), and the monsters' routes out of them; a body whose middle is already in one, in the
	//   band, moves at a sixth of a crawl, any way, till it's out. Thrown things pass: the spears
	//   aren't blocks.
	// - The fireballs in flight (balls), each made once when its shooter is placed, for js/flame.js
	//   to draw.
	// - The view's dip (Ken, 2 Dec 2026, t3a): a plate clicking down under the player dips the view
	//   DIP blocks over DIP_DOWN s, then eases it back over DIP_BACK s; eyeDip is how far down it is
	//   now, which the view takes off the eye's height (index.html, drawGame).
	// - The view's shake (Ken, 2 Dec 2026: "being hit should do a sideways camera shake"): the
	//   player struck, the view swings side to side, SHAKE blocks at first, SHAKE_HZ times a
	//   second, dying away over SHAKE_FOR s; eyeShake is how far along the view's side it is now,
	//   which the view adds to the eye as it does the dip (index.html, drawGame).
	// Nothing is allocated in a step; a trap's blocks change only when its state does.
	let ApartReach = 4;	// blocks out a trap's part looks for what to become, taken apart (Traps.apartAs)
	let DIP = 0.125, DIP_DOWN = 0.08, DIP_BACK = 0.25;
	let SHAKE = 0.07, SHAKE_HZ = 9, SHAKE_FOR = 0.35;
	let smooth = (f) => f <= 0 ? 0 : f >= 1 ? 1 : f*f*(3-2*f);
	// The theme's levels (Ken, 2 Dec 2026, t14), as % of a kind's sites; DefaultChance a kind's
	// with no rate of its own while the theme gives none.
	let Levels = { none: 0, low: 10, medium: 30, high: 70 };
	let DefaultChance = 10;
	// How tall a body is now (Ken, 2 Dec 2026: "0.8 tall crawling and 1.3 crouching"), as js/body.js
	// has them (getEyeHeight, headFor).
	let tallOf = (body) => body.crawl ? 0.8 : body.crouch ? 1.3 : 1.7;
	let HalfWidth = 0.3;	// a body's half width (js/body.js, Physics.halfWidth)

	// The carving's parts (js/carve.js), for the kinds' sites; looked up when sites() runs, since
	// the carving's module may load after this one.
	let parts = () => {
		if( typeof CarveParts === 'undefined' ) throw new Error( 'Traps.sites: CarveParts (js/carve.js) isn\'t loaded: load carve.js before placing traps' );
		return CarveParts;
	};
	// Whether a floor block's top, feet at x,y,feet, can hold a plate: plain floor under two blocks
	// of open air (no chest, no light, no water on it), and not already a trap's.
	let plateable = (c,x,y,feet,taken) => {
		let { Mat } = parts(), g = c.grid;
		if( !g.has(x,y,feet-1) || !g.has(x,y,feet+1) ) return false;
		if( g.get(x,y,feet-1) != Mat.FLOOR || g.get(x,y,feet) != Mat.OPEN || g.get(x,y,feet+1) != Mat.OPEN ) return false;
		if( taken.has( g.index(x,y,feet-1) ) ) return false;
		let s = c.spawn;	// not under where the player starts, nor beside it
		if( s && Math.abs( s[0]-x ) <= 1 && Math.abs( s[1]-y ) <= 1 && s[2] == feet ) return false;
		return true;
	};

	// A blu layout's halls are pieces (js/hall.js; js/carve.js, buildHallPiece), each offering its
	// own trap sites (its trapSites: a flight's foot, a turn, its middle, a 1-wide alcove's back wall),
	// and the kinds take a hall's sites from there instead of reading its path. The sites of one kind,
	// in the carving's blocks, hall by hall in the layout's order: [{ hall, site: { site, why, and its
	// plates, nozzle and face, or button and walls } }]. (The old layout's carved halls, read from their
	// paths, went in u2; their readers here went in u3.)
	let pieceSites = (c,kind) => {
		if( !c.hallPieces ) throw new Error( 'Traps.sites: the carving has no hall pieces (js/carve.js, buildHallPiece): every hall is one since u2' );
		let out = [];
		for( let id in c.hallPieces ) {
			let h = c.hallPieces[id], a = h.piece.at, W = ([x,y,z]) => [ ...c.pullAt( x+a.x, y+a.y ), z+a.z ];	// through the chasm's pull (js/rift.js, Pull)
			for( let t of h.traps ) {
				if( !Array.isArray( t.kinds ) ) throw new Error( 'Traps.sites: '+id+'\'s trap site '+t.site+' names no kinds (js/hall.js, trapSites)' );
				for( let k of t.kinds ) if( !TrapKinds[k] ) throw new Error( 'Traps.sites: '+id+'\'s trap site '+t.site+' names kind "'+k+'", not one of '+Object.keys(TrapKinds).join(', ')+' (js/hall.js, trapSites)' );
				if( !t.kinds.includes( kind ) ) continue;
				let site = { site: t.site, why: id+'\'s '+t.why };
				if( t.plates ) site.plates = t.plates.map( W );
				if( t.nozzle ) { site.nozzle = W( t.nozzle ); site.face = t.face; }
				if( t.button ) { site.button = W( t.button ); site.walls = t.walls.map( W ); }
				out.push( { hall: id, site: site } );
			}
		}
		return out;
	};

	// The fire gout (Ken, 2 Dec 2026: "step on the block, it descends an eighth with a 'Click!' and
	// shoots up flame at whomever forever, or for up to two seconds after the weight departs the
	// block. small creatures do not trigger it"). A trap of one plate or a patch of them. Each plate
	// is its own (Ken, 2 Dec 2026, t13: "no, just the triggered one flames"): weighed, it clicks
	// down and flames, on while weighed and for linger seconds after its weight leaves; the plates
	// round it stay cold. Each plate's flame is its own column, kind.high blocks at most, up to the
	// first that isn't air, and its own light, an unseen block (GOUT_LIGHT) just over it while it
	// burns. The flame is drawn (js/flame.js).
	let FireGout = {
		plate: 'PLATE',	plateDown: 'PLATE_DOWN',	// js/dataBlocks.js
		click: 'Click',			// the sound as a plate goes down (play.sound adds the "!")
		light: 'GOUT_LIGHT',	// a flame's light, a block just over its plate
		high: 3,				// blocks of flame at most, up to the first that isn't air
		recoil: 1.4,			// blocks the burned player is thrown back: a standing leap (js/play.js, StandingLeap)
		linger: 2,				// seconds a plate burns on after its weight leaves
		// Its harm (Ken, 8 Dec 2026: "when a gout first turns on, it does half a point right away, then damage
		// over time"; "if you walk into or jump over a gout that is ALREADY on you do not jump back, but it does
		// 10 damage a second in 0.05 second increments. deadly"): lights, the hp it takes from whoever is in its
		// flame as it lights, who's thrown back (Traps.scorch); burns, in its flame after, perSecond hp, every s a
		// piece (Traps.roast); spare, s one it threw back isn't burned so (its leap carries it out).
		lights: 0.5,
		burns: { perSecond: 10, every: 0.05 },
		spare: 0.6,
		// Where it goes (Ken, 2 Dec 2026): "at the bottom of stairs, 20% of the time. and put it at
		// the entrance to a room but not within the doorway itself 10% of the time"; "in front of the
		// door it is 5 across by three long, in front of stairs it is as wide as the stairs, but only
		// one deep. if the stairs stick out into the room the trap wraps around the stairs on the floor."
		// Its own rates, while the theme gives no level (Traps.chance).
		stairChance: 20,		// % of flights of stairs with a patch at their foot
		doorChance: 10,			// % of doorways into rooms with a patch in front, inside the room
		doorWide: 5, doorDeep: 1,	// one deep since 7 Dec 2026 (Ken: "flame gouts are now one deep instead of three deep")
		plugSize: 0.35,			// m across, a plug drawn lying on a plate (pluggable: plugIn)
		// Taken apart by a wrench (Ken, 7 Dec 2026: "gouts and wall shooter yield a flask of oil": the oil
		// the gouts burn, naphtha, in the one glass flask, 8 Dec; Traps.takeApart).
		yields: [ { name: 'flask of naphtha', count: 1 } ],
		partsOf(site) { return site.plates; },
		// Before its blocks go back: every flame out, every plug out (they come back with it).
		takeApart(traps,trap) {
			let t = gameTime(), out = [];
			for( let q of trap.plates ) {
				if( q.flaming ) this.setLit( traps, trap, q, false, t );
				if( q.plug ) { traps.play.unstick( q.plug ); out.push( q.plug ); q.plug = null; }
			}
			return out;
		},

		// The patches, in the carving's blocks: [{ kind, why, plates: [[x,y,z]...] }], each plate a
		// floor block (its top flush with the floor), the middle one first.
		sites(c,rand,taken,calm) {
			let { ck, Compass } = parts(), g = c.grid, out = [];
			let stairChance = Traps.chance( c, this.stairChance ), doorChance = Traps.chance( c, this.doorChance );
			let patch = (why,cols,feet) => {
				let plates = [];
				for( let [x,y] of cols ) if( plateable( c, x, y, feet, taken ) && !plates.some( p => p[0] == x && p[1] == y ) ) plates.push( [ x, y, feet-1 ] );
				if( !plates.length ) return false;
				let mx = 0, my = 0;
				for( let p of plates ) { mx += p[0]; my += p[1]; }
				mx /= plates.length; my /= plates.length;
				let mid = plates.reduce( (best,p) => Math.hypot( p[0]-mx, p[1]-my ) < Math.hypot( best[0]-mx, best[1]-my ) ? p : best );
				plates.splice( plates.indexOf( mid ), 1 );
				plates.unshift( mid );
				for( let p of plates ) taken.add( g.index( ...p ) );
				out.push( { kind: 'fire gout', why: why, plates: plates } );
				return true;
			};
			// The floor round a flight's foot: every block beside one of its columns (corners too, so
			// a flight standing out into a room is wrapped on three sides), at its foot's level. In a
			// hall the walls leave only the row in front, as wide as the stair and one deep.
			let foot = (why,cols,feet) => {
				let own = new Set( cols.map( ([x,y]) => x+','+y ) ), ring = [];
				for( let [x,y] of cols ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) {
					if( !own.has( (x+dx)+','+(y+dy) ) ) ring.push( [ x+dx, y+dy ] );
				}
				return patch( why, ring, feet );
			};
			// The halls' flights: runs of stair units, their foot the level unit at their lower end. A
			// hall piece's: the row in front of its flight's foot.
			let pieces = pieceSites( c, 'fire gout' );
			for( let { hall, site } of pieces ) {
				if( rand.chance100( stairChance ) && !calm.halls.has( hall ) ) patch( site.why, site.plates.map( ([x,y]) => [ x, y ] ), site.plates[0][2]+1 );	// none in a hall out of the origin (Traps.calm)
			}
			// The rooms' own stairs (a raised floor's, js/room.js; not the districts' between them):
			// each flight, its steps' block columns, its foot the floor it climbs from.
			for( let id in c.layout.rooms ) {
				let room = c.layout.rooms[id], plan = room.plan, o = plan.outline, columns = c.columns[id];
				let seen = new Set();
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
						if( !col ) throw new Error( 'Traps.sites: '+id+'\'s stair at local ('+ck(a,b)+') has no block column (js/carve.js, carveRoom)' );
						cols.push( [ col.x, col.y ] );
						feet = col.floor;
					}
					if( rand.chance100( stairChance ) && id != calm.room ) foot( id+'\'s stair\'s foot', cols, feet );	// none in the origin (Traps.calm)
				}
			}
			// The doorways into rooms: 5 across the door's middle, doorDeep into the room past the
			// doorway's row; the block straight in front of the door must take a plate. Only a main
			// door (Ken, 3 Dec 2026, h8: "only 'main' doors are trap-eligible, not doors that lead
			// internally"): the doorway records say (js/carve.js, Carving.doorways' main).
			for( let d of c.doorways ) {
				if( typeof d.main != 'boolean' ) throw new Error( 'Traps.sites: '+d.hall+'\'s doorway into '+d.room+' doesn\'t say whether it is a main door (js/carve.js, hallDoorways sets main)' );
				if( !d.main ) continue;	// a door that leads internally: never a trap's
				let room = c.layout.rooms[d.room];
				let door = room.doors.find( q => q.hall == d.hall );
				if( !door ) throw new Error( 'Traps.sites: '+d.hall+' has no door into '+d.room+' (js/carve.js, hallDoorways found one)' );
				let sx = -Compass[door.dir].x, sy = -Compass[door.dir].y;	// into the room (door.dir faces out of it)
				let rx = Math.abs( sy ), ry = Math.abs( sx );		// along the doorway's row
				let [x,y] = d.cols[1];
				let feet = Math.min( ...d.blocks.map( b => b[2] ) );	// its lips stand on the floor
				if( !rand.chance100( doorChance ) ) continue;
				if( calm.doors.has( d.room ) ) continue;	// never at the origin's doors or the foyer's (Traps.calm)
				if( !plateable( c, x+sx, y+sy, feet, taken ) ) continue;	// a stair, a chest, a light in front of the door: no patch here
				let cols = [], half = this.doorWide >> 1;
				for( let k=1 ; k<=this.doorDeep ; ++k ) for( let a=-half ; a<=half ; ++a ) cols.push( [ x + sx*k + rx*a, y + sy*k + ry*a ] );
				patch( 'the door from '+d.hall+' into '+room.id, cols, feet );
			}
			return out;
		},
		// Its plates into the world (a site in the world's blocks).
		build(world,site) {
			let plate = BlockType[this.plate];
			if( !plate || !BlockType[this.plateDown] || !BlockType[this.light] ) throw new Error( 'Traps: the fire gout\'s blocks '+this.plate+', '+this.plateDown+', '+this.light+' must all be in BlockData (js/dataBlocks.js)' );
			for( let [x,y,z] of site.plates ) if( world.getBlock( x, y, z ) !== plate ) world.setBlock( x, y, z, plate );
		},
		place(traps,trap,site) {
			let w = traps.world;
			this.build( w, site );
			trap.plateBlock = BlockType[this.plate]; trap.downBlock = BlockType[this.plateDown]; trap.lightBlock = BlockType[this.light];
			trap.plates = site.plates.map( ([x,y,z]) => {
				let high = 0;
				while( high < this.high && w.getBlock( x, y, z+1+high ) === BlockType.AIR ) ++high;
				if( !high ) throw new Error( 'Traps.place: the fire gout\'s plate at '+x+','+y+','+z+' has no air over it for its flame' );
				// A plate: its block, its flame's height, whether it's down, when last weighed (traps.tick),
				// whether it burns (js/monsters.js reads it, in traps.flames), since when, and when its
				// weight last left.
				return { trap: trap, x: x, y: y, z: z, high: high, down: false, weighedAt: -1, flaming: false, litAt: -1e9, leftAt: -1e9, plug: null, misfire: false, flares: false, flareUntil: -1e9 };
			} );
			for( let p of trap.plates ) traps.tapOn( p.x, p.y, p.z, trap );	// a tap on a plate plugs it, or takes its plug back (Traps.tapPlug)
			// The trap's own block is its middle plate's (the boxes look there).
			let mid = trap.plates[0];
			trap.x = mid.x; trap.y = mid.y; trap.z = mid.z; trap.high = mid.high;
			trap.downs = 0;			// plates down now
			trap.pressed = false;	// any plate down
			trap.flames = 0;		// plates burning now
			trap.flaming = false;	// any plate burning
			trap.litAt = -1e9; trap.leftAt = -1e9;	// when a plate last lit, and when a weight last left one
			trap.clicks = 0;		// plates clicked down, so far
			for( let p of trap.plates ) for( let z=p.z ; z<=p.z+p.high ; ++z ) traps.watch( p.x, p.y, z, trap, p, true );
		},
		// A body over plate: weighing it, if it stands on it and isn't small; burned, if the plate's
		// flame is up and it's in it.
		// Plugged, its vent is stopped: it neither clicks nor flames (plugIn); but a plug that breaks
		// (PlugBreaks: a flask) breaks as the plate is weighed, and it works, as the flask makes it
		// (Traps.shatter: flared, or misfiring once).
		touch(traps,trap,plate,body,m,t) {
			let p = body.pos;
			let weighs = ( !m || m.nav.size != 'small' ) && body.onGround && Math.abs( p.z - ( plate.z+1 ) ) < 0.25;
			if( plate.plug ) {
				if( !weighs ) return;
				let how = traps.shatter( plate.plug, [ plate.x+0.5, plate.y+0.5, plate.z+1.1 ] );
				if( !how ) return;
				plate.plug = null;
				plate.misfire = how.misfire; plate.flares = how.flare;
			}
			if( weighs ) {
				plate.weighedAt = traps.tick;
				if( !plate.down ) this.press( traps, trap, plate, !m, t );
			}
			if( plate.flaming && this.inColumn( plate, body ) ) traps.roast( body, m, trap, t, this.burns.perSecond*( traps.flaring( plate, t ) ? Flare.times : 1 ), this.burns.every );
		},
		// A plate first weighed: down an eighth with a Click, alight if it wasn't; but not, misfiring
		// (a flask of water broke on it), and flared (a flask of oil broke on it: Flare), wide and fierce.
		press(traps,trap,plate,byPlayer,t) {
			plate.down = true;
			++trap.downs; ++trap.clicks;
			trap.pressed = true;
			traps.world.setBlock( plate.x, plate.y, plate.z, trap.downBlock );
			traps.play.sound( this.click );
			if( byPlayer ) traps.dip( t );
			if( plate.misfire ) { plate.misfire = false; plate.flares = false; traps.play.sound( Fizzle ); return; }
			let lights = !plate.flaming;
			if( lights ) this.setLit( traps, trap, plate, true, t );
			if( plate.flares ) { plate.flares = false; plate.flareUntil = t + Flare.time; }
			if( lights ) this.lit( traps, trap, plate, t );
		},
		// Whether body is in plate's flame, unflared: its feet in its column (columnBox; js/fire.js, Flames).
		inColumn(plate,body) { return inBox( body, columnBox( plate, 1 ) ); },
		// plate just lit: whoever's in its flame takes lights (a flare's times that), thrown back, and is
		// spared its burning while the throw carries them out (spare).
		lit(traps,trap,plate,t) {
			let hurt = this.lights*( traps.flaring( plate, t ) ? Flare.times : 1 ), cx = plate.x+0.5, cy = plate.y+0.5;
			let hit = (body,m) => { if( this.inColumn( plate, body ) ) { traps.scorch( body, m, trap, t, hurt, cx, cy, 0, 0, null ); body.sparedUntil = t + this.spare; } };
			hit( traps.player, null );
			if( traps.monsters ) for( let m of traps.monsters.list ) if( !m.dead ) hit( m.body, m );
		},
		// One plate alight, or out: in or out of the flames, and its light.
		setLit(traps,trap,plate,on,t) {
			plate.flaming = on;
			trap.flames += on ? 1 : -1;
			trap.flaming = trap.flames > 0;
			if( on ) { plate.litAt = t; trap.litAt = t; traps.light( plate ); }
			else traps.unlit( plate );
			traps.world.setBlock( plate.x, plate.y, plate.z+1, on ? trap.lightBlock : BlockType.AIR );
		},
		// Plates no longer weighed come up; each goes out linger seconds after it came up.
		frame(traps,trap,t) {
			if( !trap.downs && !trap.flaming ) return;	// idle
			for( let i=0 ; i<trap.plates.length ; ++i ) {
				let p = trap.plates[i];
				if( p.down && p.weighedAt != traps.tick ) {
					p.down = false;
					p.leftAt = t; trap.leftAt = t;
					traps.world.setBlock( p.x, p.y, p.z, trap.plateBlock );
					if( --trap.downs == 0 ) trap.pressed = false;
				}
				if( p.flaming && !p.down && t >= p.leftAt + this.linger ) this.setLit( traps, trap, p, false, t );
				// Flared, its flame is twice as wide (Flare): it reaches those beside its plate, not only on it.
				if( p.flaming && traps.flaring( p, t ) ) traps.nearFlare( trap, p, t );
			}
		},
		// Pluggable (Ken, 7 Dec 2026: "a rock can plug it as well"): each plate's vent, a hole on its
		// top. holes: [ { plug, at (the point it's drawn at), turn } ] by what Traps.tapPlug and
		// Traps.plugThrown ask; the plate at block x,y,z's, or the one nearest point p.
		pluggable: true,
		holeOf(trap,x,y,z,p) {
			let best = null, bestD = 1e9;
			for( let q of trap.plates ) {
				if( x !== null && q.x == x && q.y == y && q.z == z ) return q;
				let d = p ? Math.hypot( q.x+0.5-p[0], q.y+0.5-p[1], q.z+1-p[2] ) : 1e9;
				if( d < bestD ) { bestD = d; best = q; }
			}
			return best;
		},
		plugIn(traps,trap,th,x,y,z,p) {
			let q = this.holeOf( trap, x, y, z, p );
			if( !q ) throw new Error( 'FireGout.plugIn: no plate of its at '+x+','+y+','+z );
			if( q.plug ) return 'It\'s plugged already';
			q.plug = th;
			if( q.flaming ) this.setLit( traps, trap, q, false, gameTime() );
			traps.play.stick( th, [ q.x+0.5, q.y+0.5, q.z+1+this.plugSize/2 ], 0, this.plugSize );
			return true;
		},
		plugOut(traps,trap,x,y,z,p) {
			let q = this.holeOf( trap, x, y, z, p );
			if( !q || !q.plug ) return null;
			let th = q.plug;
			q.plug = null;
			return { thing: th, at: [ q.x+0.5, q.y+0.5, q.z+1.2 ] };
		},
		plugged(trap,x,y,z) { let q = this.holeOf( trap, x, y, z, null ); return !!( q && q.plug ); },
		tap(traps,trap,p,x,y,z) { traps.tapPlug( trap, p, x, y, z ); },
		takes(traps,trap,x,y,z) { return this.plugged( trap, x, y, z ) || isPlugger( traps.play.held ); },
		// Whether body stands on any of trap's plates, or is in any of its flames (the boxes ask).
		on(trap,body) {
			let p = body.pos;
			return body.onGround && trap.plates.some( q => Math.floor( p.x ) == q.x && Math.floor( p.y ) == q.y && Math.abs( p.z - ( q.z+1 ) ) < 0.25 );
		},
		inFlame(trap,body) {
			return trap.plates.some( q => q.flaming && this.inColumn( q, body ) );
		},
	};

	// What plugs a trap's hole, held in the hand: a fireball shooter's nozzle, or a wall spear's
	// holes (Ken, 2 Dec 2026: "you can plug the spear holes with the same set of objects"). Every
	// thing one can carry (js/play.js, Things; new Traps checks each is here): true if it fits;
	// false if it doesn't plug at all, so the tap is nothing of the trap's and does what a tap on
	// that wall would do anyway (Ken, t30: plugging with gold "just doesn't work"); else the notice
	// saying why not. The one place to say it (Ken: "anything larger than a gold piece ... gold
	// statues work, but tools are too big").
	let Plugs = {
		// The golden statues (js/play.js, Treasures, golden): solid gold, statue sized.
		'golden fish': true, 'golden spider': true, 'golden frog': true, 'golden cheetah': true,
		'golden dolphin': true, 'golden mouse': true, 'golden owl': true,
		// Larger than a gold piece, and no tool: a food, dead flesh, a key, a sack (cloth, it stuffs in).
		'food': true, 'dead flesh': true, 'key': true, 'iron key': true, 'sack': true,
		// A cake of beeswax, pressed in, soft, made to seal; a jar of honey, jammed in (js/play.js, takeComb).
		'wax': true, 'honey': true,
		// A gold piece slips in and through; bone meal, a powder, pours out (Ken, t31): neither plugs.
		'gold': false, 'bone meal': false,
		// The tools, and the backpack, bigger than any tool (Ken, t31).
		'lever': 'Too big', 'drain lever': 'Too big', 'pickaxe': 'Too big', 'hammer': 'Too big',
		'crowbar': 'Too big', 'gate wheel': 'Too big', 'torch': 'Too big',
		'rope': 'Too big', 'backpack': 'Too big',
		// A magic sun (js/sun.js): an orb 2 blocks across.
		'little sun': 'Too big', 'town sun': 'Too big', 'great sun': 'Too big',
		// The weapons (js/combat.js), as the tools.
		'club': 'Too big', 'war hammer': 'Too big',
		// A rock (Ken, 7 Dec 2026: "a rock can plug a wall shooter ... a rock csn plug it as well"), and
		// the lantern, as the tools.
		'rock': true, 'lantern': 'Too big', 'gas lantern': 'Too big',
		// The wrench, a tool; a spear, longer than any (Ken, 7 Dec 2026). A door and a chest's lid, bigger still.
		'wrench': 'Too big', 'spear': 'Too big', 'door': 'Too big', 'chest lid': 'Too big',
		// A glass flask, stoppered, fits; it breaks as the trap goes off (PlugBreaks).
		'empty flask': true, 'flask of naphtha': true, 'flask of pitch': true, 'flask of water': true,
		// A book jammed in; salt, a heap of crystals, pours out as bone meal does; a plank, longer than a spear.
		'book': true, 'salt': false, 'stalk plank': 'Too big',
		// The mines' (js/organizeMine.js): a shovel, a tool; a lump of rock salt or gold ore, as a rock.
		'shovel': 'Too big', 'rock salt': true, 'gold ore': true,
	};
	// Plugs that break as their trap goes off (Ken, 8 Dec 2026, d4: flasks plug, "but always break when the
	// trap triggers. naphtha and pitch plugs double the width and damage of the gout for 1 second when they
	// so break. water flasks cause the trap to malfunction once"): flare, the trap's fire flares (Flare: a
	// gout's flame for its time, a shooter's next fireball); misfire, its next go does nothing (a gout's
	// plate clicks but doesn't light, a shooter's shot fizzles, a wall's spears stay in). Each is true in
	// Plugs. Any other plug (a rock) stops it, as ever (Traps.shatter).
	let PlugBreaks = {
		'empty flask': { flare: false, misfire: false },
		'flask of naphtha': { flare: true, misfire: false }, 'flask of pitch': { flare: true, misfire: false },
		'flask of water': { flare: false, misfire: true },
	};
	for( let name in PlugBreaks ) {
		if( Plugs[name] !== true ) throw new Error( 'Traps: PlugBreaks names a '+name+', which Plugs (js/traps.js) doesn\'t say plugs' );
		for( let f of [ 'flare', 'misfire' ] ) if( typeof PlugBreaks[name][f] != 'boolean' ) throw new Error( 'Traps: the '+name+' (PlugBreaks) has no '+f+' true or false' );
	}
	// A flare (PlugBreaks): time, s a gout's flame flares; wide, times its width (and a fireball's size);
	// times, of the harm it does (a fireball's hit, a gout's burning) (Ken: "double the width and damage ... for 1 second").
	let Flare = { time: 1, wide: 2, times: 2 };
	// The flames' boxes (js/fire.js, Flames), each in FlameBox (reused: read it before the next): a fire gout
	// plate's column, wide times a block across (Flare.wide flared), from the plate's middle (a body's feet over
	// it) to the flame's top; a fireball's, its radius each way. inBox: whether body's feet are in one (a body is
	// in a column of flame by where it stands).
	let FlameBox = new Float64Array( 6 );
	let columnBox = (plate,wide) => {
		let b = FlameBox, r = 0.5*wide, cx = plate.x+0.5, cy = plate.y+0.5;
		b[0] = cx-r; b[1] = cy-r; b[2] = plate.z+0.5; b[3] = cx+r; b[4] = cy+r; b[5] = plate.z+1+plate.high;
		return b;
	};
	let ballBox = (ball) => {
		let b = FlameBox, r = ball.radius;
		b[0] = ball.x-r; b[1] = ball.y-r; b[2] = ball.z-r; b[3] = ball.x+r; b[4] = ball.y+r; b[5] = ball.z+r;
		return b;
	};
	let inBox = (body,b) => { let p = body.pos; return p.x >= b[0] && p.x < b[3] && p.y >= b[1] && p.y < b[4] && p.z > b[2] && p.z < b[5]; };
	// The hp a trap's hit takes, the player's or a monster's (Ken, 8 Dec 2026: "all trap hits do 1 damage").
	let TrapHurt = 1;
	let Fizzle = 'Fizzle';	// the sound of a trap misfiring (play.sound adds the "!")
	let GlassBits = [ 0.75, 0.88, 0.92 ];	// the colour of a broken flask's glass flying (js/combat.js, burstAt)
	let PlugNone = 'Nothing to plug it with';	// the notice, the hand empty
	let Plugged = 'Plugged!';					// the notice, a plug gone in (Ken, t33)
	// What holding h (null: nothing) does to a trap's hole: true, it plugs it; false, nothing of the
	// trap's; else the notice why not (Plugs).
	function plugWith(h) {
		if( !h ) return PlugNone;
		let fits = Plugs[ h.name ];
		if( fits === undefined ) throw new Error( 'Traps: a '+h.name+' held, which Plugs (js/traps.js) doesn\'t list: say whether it plugs a trap\'s hole' );
		return fits;
	}
	// Whether thing t plugs a hole (Ken, 7 Dec 2026: "be systemetizing, like isPluggable and
	// isPlugger"): a plugger. A trap kind is pluggable when it says so (pluggable) and has holeOf,
	// plugIn, plugOut and plugged; Traps.tapPlug and Traps.plugThrown work any of them.
	function isPlugger(t) { return !!t && plugWith( t ) === true; }

	// The fireball shooter (Ken, 2 Dec 2026: "it is put in hallways where they turn, facing down
	// the hallway in the direction the player is expected to come. it shoots from the second block up
	// from the floor, and you can use the same nozzle"; "the player avoids this simply by crawling.
	// I'm not sure crouching is low enough. so the fireball that shoots should reflect that").
	// A nozzle (NOZZLE: the gout's vent, set in the wall) in the wall the hall runs into at a turn,
	// the second block up, facing back along the hall one comes by. Its lane is the hall before it,
	// its whole width, as far as range or the first block that isn't air. While anyone not small
	// stands in the lane it wakes, and fires at them, "Pow!": first 0.1 s after it wakes, then every
	// 3 seconds (Ken, 2 Dec 2026, t15), a fireball flying level at speed, its middle half a block up
	// the nozzle's block (1.5 over the floor), aimed across at whoever woke it. Its radius takes it down to 1.2:
	// over a crawler (0.8), into a croucher (1.3) and anyone standing. It bursts on the first body it
	// meets (a crawler's isn't one) or the first block that isn't air. A hit burns as the gout's
	// flame does, and throws the player back the way the fireball flew.
	//
	// Plugged, it's out (Ken, 2 Dec 2026: "the shooter is meant to be turned off by player tapping
	// the wall, not body touching it. you're sticking something in the hole. it can be anything
	// larger than a gold piece (most things are) and it sticks in the hole. the thing you are
	// filling the hole with must be in your hand. gold statues work, but tools are too big. tap that
	// item again to pick it up and the trap reactivates."). A tap on the nozzle within reach (js/
	// play.js, tap), holding a thing that fits (Plugs), puts one of it in the hole, "Plugged!": it
	// leaves the hand and is drawn stuck in the nozzle's face, a still sprite (Play.stick), and the
	// shooter sleeps and never fires. Holding something too big, or nothing, a notice says why
	// (Plugs). Holding gold or bone meal, the tap is nothing of the shooter's: it does what a tap on
	// that wall would do anyway (takes). A tap on the plugged nozzle takes the plug back, into the
	// hand or the pack as any pickup (Play.pickUp), and the shooter wakes again for whoever is in
	// its lane. A fireball already in flight flies on.
	let FireballShooter = {
		nozzle: 'NOZZLE',		// js/dataBlocks.js: the gout plate's vent, on a wall block
		sound: 'Pow',			// as it fires (Ken, 2 Dec 2026)
		plugSize: 0.35,			// m across, the plug drawn in the nozzle's face (a thing lying about is 0.5: js/play.js, ThingSize)
		chance: null,			// % of a hall's turns with one: none of its own, so the default (Traps.chance)
		range: 12,				// blocks of lane, at most
		speed: 6,				// blocks a second
		radius: 0.3,			// the fireball's, so its bottom is 1.2 over the floor
		first: 0.1,				// seconds from waking to its first shot (Ken, 2 Dec 2026, t15)
		every: 3,				// seconds between shots while awake (Ken, 2 Dec 2026)
		balls: 2,				// fireballs it can have in flight (range/speed/every is under 1)
		recoil: 1.4,			// as the gout's
		// Where it shoots (Traps.sites, a site's aims): 'target', across at whom woke it (a hall's turn: a
		// junction), or 'ahead', straight out of its hole, whoever's there (an alcove's back wall; Ken, 8 Dec
		// 2026: "when in an alcove/niche, it always shoots straight ahead from its hole, not at the player").
		aims: [ 'target', 'ahead' ],
		yields: [ { name: 'flask of naphtha', count: 1 } ],	// taken apart (Traps.takeApart), as the gout's
		partsOf(site) { return [ site.nozzle ]; },
		// Before its block goes back: its fireballs gone, its plug out.
		takeApart(traps,trap) {
			for( let b of trap.balls ) {
				if( b.live ) { b.live = false; --traps.flying; }
				traps.balls.splice( traps.balls.indexOf( b ), 1 );
			}
			let out = [];
			if( trap.plug ) { traps.play.unstick( trap.plug ); out.push( trap.plug ); trap.plug = null; }
			return out;
		},

		// Its nozzles, in the carving's blocks: [{ kind, why, nozzle: [x,y,z], face: [dx,dy] }], at
		// each turn of a hall (two level units either side, none a stair), in the wall straight ahead
		// of one coming from the hall's start (the way the story walks it: from the room it leaves to
		// the room it leads to; the layout's ends), facing back along the way one came.
		sites(c,rand,taken,calm) {
			let { Mat } = parts(), g = c.grid, out = [], chance = Traps.chance( c, this.chance );
			// A hall piece's: its turns' and its 1-wide alcoves' back walls, checked as below.
			let pieces = pieceSites( c, 'fireball shooter' );
			for( let { hall, site } of pieces ) {
				if( !rand.chance100( chance ) ) continue;
				if( calm.halls.has( hall ) ) continue;	// none in a hall out of the origin (Traps.calm)
				let [nx,ny,z] = site.nozzle, [dx,dy] = site.face, fx = nx+dx, fy = ny+dy;
				if( g.get( nx, ny, z ) != Mat.WALL || g.get( fx, fy, z ) != Mat.OPEN || g.get( fx, fy, z-1 ) != Mat.OPEN || c.frames[ g.index( nx, ny, z ) ] ) continue;
				out.push( { kind: 'fireball shooter', why: site.why, nozzle: [ nx, ny, z ], face: [ dx, dy ], aims: site.site == 'alcove' ? 'ahead' : 'target' } );
			}
			// And where a spur opens into another hall's side (a junction: js/hall.js, ends' junction), the
			// halls' one turn since they're straight (u2): one coming down the spur meets the other hall's far
			// wall and turns. A nozzle in that wall, the second block up, facing back up the spur (Ken, 8 Dec
			// 2026: "the fireball trap should be on hall turns too"). After the pieces' sites, so theirs roll as before.
			let { Compass } = parts();
			for( let id in c.hallPieces ) {
				let h = c.hallPieces[id], a = h.piece.at;
				for( let s of h.spots ) {
					if( !s.junction ) continue;
					if( !rand.chance100( chance ) ) continue;
					if( calm.halls.has( id ) || calm.halls.has( s.room ) ) continue;
					let C = Compass[s.into], [dx,dy] = c.pullAt( s.door[0]+a.x, s.door[1]+a.y ), z = s.feet+1, k = 1;
					while( k < 8 && g.get( dx+C.x*k, dy+C.y*k, z ) == Mat.OPEN ) ++k;
					let nx = dx+C.x*k, ny = dy+C.y*k, fx = nx-C.x, fy = ny-C.y;
					if( k < 3 || g.get( nx, ny, z ) != Mat.WALL || g.get( fx, fy, z-1 ) != Mat.OPEN || c.frames[ g.index( nx, ny, z ) ] ) continue;
					out.push( { kind: 'fireball shooter', why: id+'\'s junction into '+s.room+', the far wall ahead', nozzle: [ nx, ny, z ], face: [ -C.x, -C.y ], aims: 'target' } );
				}
			}
			return out;
		},
		build(world,site) {
			let b = BlockType[this.nozzle];
			if( !b ) throw new Error( 'Traps: the fireball shooter\'s block '+this.nozzle+' must be in BlockData (js/dataBlocks.js)' );
			world.setBlock( ...site.nozzle, b );
		},
		place(traps,trap,site) {
			let w = traps.world, [x,y,z] = site.nozzle, [fx,fy] = site.face;
			if( Math.abs( fx ) + Math.abs( fy ) != 1 ) throw new Error( 'Traps.place: a fireball shooter faces along x or y, one block: not '+JSON.stringify( site.face ) );
			this.build( w, site );
			trap.x = x; trap.y = y; trap.z = z;
			trap.fx = fx; trap.fy = fy;
			if( !this.aims.includes( site.aims ) ) throw new Error( 'Traps.place: the fireball shooter at '+x+','+y+','+z+' aims '+site.aims+', not one of '+this.aims.join( ', ' )+' (its site: sites)' );
			trap.aims = site.aims;
			// Its lane: along the face from the nozzle, three wide, while the fireball's block is air;
			// a body's feet in the block under the fireball's (one standing on the floor).
			let len = 0, ax = -fy, ay = fx;	// across
			let air = (bx,by,bz) => w.getBlock( bx, by, bz ) === BlockType.AIR;
			while( len < this.range && air( x+fx*(len+1), y+fy*(len+1), z ) ) ++len;
			if( len < 2 ) throw new Error( 'Traps.place: the fireball shooter at '+x+','+y+','+z+' faces a wall: '+len+' blocks of air before it' );
			trap.lane = len;
			for( let k=1 ; k<=len ; ++k ) for( let a=-1 ; a<=1 ; ++a ) {
				let bx = x+fx*k+ax*a, by = y+fy*k+ay*a;
				if( air( bx, by, z ) ) traps.watch( bx, by, z-1, trap, null, false );
			}
			traps.tapOn( x, y, z, trap );	// a tap on the nozzle plugs it, or takes its plug back (tap)
			trap.awake = false;
			trap.plug = null;			// the thing stuck in its hole (tap), or null: plugged, it sleeps
			trap.misfire = false;		// its next shot fizzles (a flask of water broke in its nozzle: PlugBreaks)
			trap.flares = false;		// its next fireball is twice as big and fierce (a flask of oil: Flare)
			trap.seenAt = -1;			// the step someone last stood in its lane (traps.tick)
			trap.target = null;			// whom it aims at, this step: the player first
			trap.nextShot = 0;
			trap.shots = 0;				// fired, so far
			trap.hits = 0;				// fireballs that burst on a body
			trap.balls = [];
			for( let i=0 ; i<this.balls ; ++i ) {
				let ball = { trap: trap, live: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, gone: 0, radius: this.radius, bornAt: 0, flare: false };
				trap.balls.push( ball );
				traps.balls.push( ball );
			}
		},
		// A body in its lane: it wakes the shooter (if it isn't small), and meets its fireballs.
		touch(traps,trap,part,body,m,t) {
			let p = body.pos, top = p.z + tallOf( body );
			let wakes = !m || m.nav.size != 'small';
			// Plugged by what breaks (PlugBreaks: a flask), it breaks as one comes into the lane, and it wakes (Traps.shatter).
			if( trap.plug && wakes ) {
				let how = traps.shatter( trap.plug, this.holeAt( trap ) );
				if( how ) { trap.plug = null; trap.misfire = how.misfire; trap.flares = how.flare; }
			}
			if( !trap.plug && wakes && ( trap.seenAt != traps.tick || !trap.target ) ) { trap.seenAt = traps.tick; trap.target = body; }
			for( let i=0 ; i<trap.balls.length ; ++i ) {
				let b = trap.balls[i];
				if( !b.live ) continue;
				let q = ballBox( b );	// its box (js/fire.js, Flames) met by the body's
				if( q[0] >= p.x + HalfWidth || q[3] <= p.x - HalfWidth || q[1] >= p.y + HalfWidth || q[4] <= p.y - HalfWidth ) continue;
				if( q[2] >= top || q[5] <= p.z ) continue;	// over its head (a crawler's), or under its feet
				b.live = false; --traps.flying;
				++trap.hits;
				// A held shield facing it meets it (Ken, 8 Dec 2026: "shield blocks fireballs, but not floor gouts"): from, the way back along its flight.
				traps.scorch( body, m, trap, t, TrapHurt*( b.flare ? Flare.times : 1 ), b.x, b.y, b.dx, b.dy, Math.atan2( -b.dx, -b.dy ) );
			}
		},
		frame(traps,trap,t,dt) {
			let awake = !trap.plug && trap.seenAt == traps.tick;
			if( awake && !trap.awake ) trap.nextShot = t + this.first;
			trap.awake = awake;
			if( awake && t >= trap.nextShot ) { this.fire( traps, trap, t ); trap.nextShot = t + this.every; }
			if( !awake ) trap.target = null;
			for( let i=0 ; i<trap.balls.length ; ++i ) {
				let b = trap.balls[i];
				if( !b.live ) continue;
				let go = this.speed*dt;
				b.x += b.dx*go; b.y += b.dy*go; b.gone += go;
				if( b.gone > trap.lane + 1 || traps.world.getBlock( Math.floor( b.x ), Math.floor( b.y ), Math.floor( b.z ) ) !== BlockType.AIR ) { b.live = false; --traps.flying; }
			}
		},
		// A fireball out of the nozzle's face, level, aimed across at the target.
		fire(traps,trap,t) {
			let b = null;
			for( let i=0 ; i<trap.balls.length && !b ; ++i ) if( !trap.balls[i].live ) b = trap.balls[i];
			if( !b ) return;	// all in flight: it waits for one to burst
			if( trap.misfire ) { trap.misfire = false; trap.flares = false; traps.play.sound( Fizzle ); return; }	// a flask of water broke in it: once, nothing
			b.flare = trap.flares; trap.flares = false;
			b.radius = this.radius * ( b.flare ? Flare.wide : 1 );
			let sx = trap.x + 0.5 + trap.fx*0.55, sy = trap.y + 0.5 + trap.fy*0.55;	// just out of the nozzle's face
			let tx = trap.target.pos.x - sx, ty = trap.target.pos.y - sy, len = Math.hypot( tx, ty );
			if( trap.aims == 'ahead' || len < 0.01 || tx*trap.fx + ty*trap.fy <= 0 ) { tx = trap.fx; ty = trap.fy; len = 1; }	// from an alcove, or on the nozzle (or behind it): straight out
			b.live = true; ++traps.flying;
			b.x = sx; b.y = sy; b.z = trap.z + 0.5;
			b.dx = tx/len; b.dy = ty/len; b.gone = 0; b.bornAt = t;
			++trap.shots;
			traps.play.sound( this.sound );
		},
		// The player tapped its nozzle, within reach: plugged, the plug comes back to them (if there's
		// room: else a notice why, and it stays) and it wakes again; unplugged, one of what's held
		// goes in the hole if it fits (Plugs), "Plugged!", else a notice why not (Traps.tapPlug).
		tap(traps,trap,p,x,y,z) { traps.tapPlug( trap, p, x, y, z ); },
		// Pluggable: its one hole, the nozzle face's middle.
		pluggable: true,
		holeAt(trap) { return [ trap.x + 0.5 + trap.fx*0.52, trap.y + 0.5 + trap.fy*0.52, trap.z + 0.5 ]; },
		plugIn(traps,trap,th) {
			if( trap.plug ) return 'It\'s plugged already';
			trap.plug = th;
			trap.awake = false; trap.target = null;
			traps.play.stick( th, this.holeAt( trap ), Math.atan2( trap.fx, -trap.fy ), this.plugSize );	// flat across the face: its width along the wall
			return true;
		},
		plugOut(traps,trap) {
			if( !trap.plug ) return null;
			let th = trap.plug;
			trap.plug = null;
			return { thing: th, at: this.holeAt( trap ) };
		},
		plugged(trap) { return !!trap.plug; },
		// Whether a tap on its nozzle is its (tap): plugged, always (the plug comes back); else unless
		// what's held doesn't plug at all (Plugs: gold, bone meal), when the tap is as on any wall.
		takes(traps,trap) {
			return !!trap.plug || plugWith( traps.play.held ) !== false;
		},
		on() { return false; },
		inFlame() { return false; },
	};

	// The wall spear (Ken, 2 Dec 2026): "the wall gets an additional normal map with holes for each
	// spear. the spears are long rectangles that emerge from the wall, like seven of them, aligned to
	// the faux holes." "on the floor is a hexagonal button filling 70% of its block. however,
	// detection for 'stepping on' is still 'player's centroid is upon this block'. crawling doesn't
	// help with this one." "stepping on the button depresses the button, and the spears project from
	// the wall, slowing movement to 1/3 base crawl speed, really slow." "spear trap hits small
	// critters, but is not triggered by them." "player can not walk into already-extended spears,
	// but until player centroid is out of the speared block player suffers that really slow
	// movement." "other kinds of movement, like a thrown object, is not stopped by extended spears.
	// monster movement is stopped by extended spears." "placing a golden idol or ten gold on the
	// floor button triggers the spears, leaving them active as long as the weight is there." "a
	// pile of two food also triggers the hex button." Where (t23): "mid hallway, so you can extend
	// the spears for stopping monsters that are chasing you, and so you can easily avoid or jump
	// over. in a three wide hallway the spears need to project out 2.8 blocks total. that is their
	// max." Later (t28): the button stays mid-hall, "however then wall spears should be vertical
	// blocks high, seven spears each"; and (t27) jumping over them is allowed "only if it is a
	// natural jump, likely from a high point on my side of the spears. There is no special
	// exception." "halve the speed moving through spears."
	//
	// Its button is a floor block (SPEAR_BUTTON, its top a raised hexagon) in the middle of a
	// hall's row; its wall (SPEAR_WALL, holed) is the wall at one end of that row, high blocks
	// stacked up from the height of one's feet, seven spears in each (fourteen in all). The spears
	// cross the row from the wall, from shin to over one's head (bottom to top over the floor: the
	// hall's height, so neither crawling under nor standing over gets by), reach blocks out at most,
	// stopping 0.2 short of whatever isn't air (so 2.8 in a three wide hall: the far wall's last 0.2
	// is narrower than a body). The blocks they cross (the speared span, the button's among them,
	// and the ones over them) are the speared blocks. Anyone not small whose middle is on the button
	// and on the ground weighs it, crawling too; so does what lies on it weighing heavy (weighs), or any golden
	// treasure (the golden treasures are solid gold, Ken: js/play.js, Treasures, golden). Weighed,
	// it clicks down and the spears shoot out: every body then in the speared span with its feet
	// under their top, small or not, is struck (counted, Body.stabs; the player's view shakes).
	// While out, the speared blocks are in traps.bars, each filed with the trap, whose lo and hi
	// are the world heights the spears fill: no body walks into them where its box meets that band
	// (js/body.js), so one whose feet are over the top spears (a natural jump from a high point)
	// passes over by ordinary physics, and the monsters' routes keep out. A body whose middle is in
	// them, in the band, moves at a sixth of a crawl whichever way it goes, never stopped, till its
	// middle is out: backing out is quick, going on through slow. The spears go back linger seconds
	// after the last weight leaves. They're drawn, not blocks (js/flame.js), so thrown things pass.
	//
	// Its holes plug (Ken, 2 Dec 2026: "you can plug the spear holes with the same set of objects,
	// but the spears are too strong and push out the objects"). A tap on its wall within reach (js/
	// play.js, tap), the spears in, holding a thing that fits (Plugs), puts one of it in the free
	// hole nearest the tap, "Plugged!", drawn stuck there (Play.stick); with the hand empty, it takes
	// back the plug nearest the tap, as the shooter's comes back. Too big, or nothing to take back,
	// a notice says why; gold or bone meal, the tap is as on any wall (takes). When the spears next
	// shoot out, they still do, and push every plug out: each drops to the floor near the wall, a
	// thing lying about (push).
	let WallSpear = {
		button: 'SPEAR_BUTTON', buttonDown: 'SPEAR_BUTTON_DOWN', wall: 'SPEAR_WALL',	// js/dataBlocks.js
		click: 'Click',			// the button going down
		sound: 'Shing',			// the spears shooting out
		spears: 7,				// in each wall block: js/flame.js draws them, at the holes of tools/makeTextures.py's spear_wall
		// Where each comes out of its wall block's face (js/flame.js draws them there): across it (0..1,
		// left to right as one faces the wall: the holes are symmetric, so either way) and up it (0..1).
		holes: [ [0.33,0.25], [0.67,0.25], [0.2,0.5], [0.5,0.5], [0.8,0.5], [0.33,0.75], [0.67,0.75] ],
		plugSize: 0.2,			// m across, a plug drawn in a hole (the holes are 0.25 apart up the face)
		pushOut: 0.6,			// blocks out from the wall a pushed out plug lands, on the floor
		high: 2,				// the wall's blocks, stacked from the feet up, each holed with its spears (Ken, t28; js/flame.js, SpearHigh)
		linger: 1,				// seconds they stay out after the last weight leaves
		stabEvery: 1,			// seconds between strikes of one body
		weighEvery: 0.25,		// seconds between looks at what lies on the button
		// What lying on the button weighs it down (Ken, 2 Dec 2026), the one place to say it: what lies
		// there weighing heavy at least, all of it together, each of a thing weighs's (in gold pieces), or
		// one of any Treasure marked golden (js/play.js). Ten gold, or two food ("a pile of two food also
		// triggers the hex button"); a flask full 4, empty 1 (Ken, 8 Dec 2026: "filled flasks weigh 4 gold,
		// so not enough to trigger the spear trap. empty flasks are one gold").
		heavy: 10,
		weighs: { gold: 1, food: 5, 'empty flask': 1, 'flask of naphtha': 4, 'flask of pitch': 4, 'flask of water': 4 },
		reach: 2.8,				// blocks the spears reach out of the wall at most (Ken, t23)
		short: 0.2,				// how far short of what isn't air they stop
		// The band the spears fill, in blocks over the floor (js/flame.js: the lowest shaft's middle at
		// 0.25, the highest's at 1.75, each 0.06 thick): a body's box that meets it is struck and
		// stopped; feet over top pass over (Ken, t27: "a natural jump").
		bottom: 0.2,
		top: 1.8,
		// Taken apart (Ken, 7 Dec 2026: "spear trap yields five throwable spears ... the disassembled spear
		// trap also yields a rock. The wall holes and also the floor button disappear"; Traps.takeApart).
		yields: [ { name: 'spear', count: 5 }, { name: 'rock', count: 1 } ],
		partsOf(site) {
			let [wx,wy,wz] = site.wall, out = [ site.button ];
			for( let j=0 ; j<this.high ; ++j ) out.push( [ wx, wy, wz+j ] );
			return out;
		},
		// Before its blocks go back: the spears in, every plug out, off the list js/flame.js draws.
		takeApart(traps,trap) {
			if( trap.out ) { trap.out = false; this.bar( traps, trap, false ); }
			let out = [];
			for( let i=0 ; i<trap.plugs.length ; ++i ) if( trap.plugs[i] ) { traps.play.unstick( trap.plugs[i] ); out.push( trap.plugs[i] ); trap.plugs[i] = null; }
			trap.plugged = 0;
			traps.spears.splice( traps.spears.indexOf( trap ), 1 );
			return out;
		},
		chance: null,			// % of halls with one: none of its own, so the default 10 (Traps.chance)
		// Where it goes (Ken, t23: "mid hallway"): in each hall, the level unit nearest the middle of
		// its path whose neighbours run straight on with it (not a turn, no stair), its middle row
		// across the hall three blocks of open floor between walls. The button is the row's middle
		// block (one walks round it either side, or jumps it); the wall one end of the row, either.
		// In the carving's blocks: [{ kind, why, button: [x,y,z], wall: [x,y,z] }].
		sites(c,rand,taken,calm) {
			let { Mat } = parts(), g = c.grid, out = [], chance = Traps.chance( c, this.chance );
			// A hall piece's: its middle's row (one a hall at most), checked as below.
			let pieces = pieceSites( c, 'wall spear' );
			for( let { hall, site } of pieces ) {
				let [mx,my,b] = site.button, feet = b+1, [w0] = site.walls;
				let ax = Math.sign( Math.abs( w0[0]-mx ) ), ay = Math.sign( Math.abs( w0[1]-my ) );	// across the hall
				let row = true;
				for( let k=-1 ; k<=1 && row ; ++k ) {
					let x = mx + ax*k, y = my + ay*k;
					row = g.get( x, y, feet-1 ) == Mat.FLOOR && g.get( x, y, feet ) == Mat.OPEN && g.get( x, y, feet+1 ) == Mat.OPEN && !taken.has( g.index( x, y, feet-1 ) );
				}
				if( !row || !plateable( c, mx, my, feet, taken ) ) continue;
				let wallAt = (k) => { for( let j=0 ; j<this.high ; ++j ) if( g.get( mx + ax*k, my + ay*k, feet+j ) != Mat.WALL || c.frames[ g.index( mx + ax*k, my + ay*k, feet+j ) ] ) return false; return true; };
				let walls = [ -2, 2 ].filter( wallAt );
				if( walls.length < 2 ) continue;
				if( !rand.chance100( chance ) ) continue;
				let k = walls[ rand.intRange( 0, 2 ) ];
				if( calm.halls.has( hall ) ) continue;	// none in a hall out of the origin (Traps.calm), after its rolls
				for( let j=-1 ; j<=1 ; ++j ) taken.add( g.index( mx + ax*j, my + ay*j, feet-1 ) );
				out.push( { kind: 'wall spear', why: site.why, button: [ mx, my, feet-1 ], wall: [ mx + ax*k, my + ay*k, feet ] } );
			}
			return out;
		},
		build(world,site) {
			for( let b of [ this.button, this.buttonDown, this.wall ] ) if( !BlockType[b] ) throw new Error( 'Traps: the wall spear\'s block '+b+' must be in BlockData (js/dataBlocks.js)' );
			world.setBlock( ...site.button, BlockType[this.button] );
			let [wx,wy,wz] = site.wall;
			for( let j=0 ; j<this.high ; ++j ) world.setBlock( wx, wy, wz+j, BlockType[this.wall] );
		},
		place(traps,trap,site) {
			let w = traps.world, [x,y,z] = site.button, [wx,wy,wz] = site.wall;
			let far = Math.abs( wx-x ) + Math.abs( wy-y ), most = Math.ceil( this.reach );
			if( wz != z+1 || ( wx != x && wy != y ) || far < 1 || far > most ) throw new Error( 'Traps.place: a wall spear\'s wall ('+site.wall+') must be in its button\'s ('+site.button+') row along x or y, 1 to '+most+' blocks off, a block up, at the feet of one standing on it' );
			let fx = Math.sign( x-wx ), fy = Math.sign( y-wy );	// from the wall, the way the spears go
			// The wall: high blocks up from its foot, each solid (it holds the spears).
			for( let j=0 ; j<this.high ; ++j ) if( w.getBlock( wx, wy, wz+j ).passable ) throw new Error( 'Traps.place: the wall spear\'s wall is '+this.high+' blocks high from '+site.wall+', but the block '+wx+','+wy+','+(wz+j)+' is passable, not a wall' );
			// The speared span: the blocks out from the wall while they're air at every height the
			// spears are, as far as reach goes.
			let n = 0, open = (k) => { for( let j=0 ; j<this.high ; ++j ) if( w.getBlock( wx+fx*k, wy+fy*k, wz+j ) !== BlockType.AIR ) return false; return true; };
			while( n < most && open( n+1 ) ) ++n;
			if( n < far ) throw new Error( 'Traps.place: the wall spear\'s spears from '+site.wall+' ('+this.high+' blocks high) meet a block that isn\'t air at '+(wx+fx*(n+1))+','+(wy+fy*(n+1))+', heights '+wz+' to '+(wz+this.high-1)+', before its button\'s block' );
			this.build( w, site );
			trap.x = x; trap.y = y; trap.z = z;
			trap.wx = wx; trap.wy = wy; trap.wz = wz;
			trap.fx = fx; trap.fy = fy;
			trap.reach = Math.min( this.reach, n - this.short );	// js/flame.js draws them so far: 2.8 in a three wide hall
			trap.span = n;			// the speared blocks: wx+fx*k, wy+fy*k, wz+j for k 1..span, j 0..high-1
			trap.high = this.high;	// the wall's blocks (js/flame.js draws spears in each)
			trap.spears = this.spears * this.high;
			trap.lo = wz + this.bottom;	// the world heights the spears fill (js/body.js keeps bodies out of the band)
			trap.hi = wz + this.top;
			trap.down = false;		// the button
			trap.out = false;		// the spears
			trap.weighedAt = -1;	// the step a body last weighed it (traps.tick)
			trap.heavyOn = false;	// whether what lies on it weighs it down (looked at every weighEvery s)
			trap.nextWeigh = 0;
			trap.outAt = -1e9; trap.leftAt = -1e9;
			trap.clicks = 0;		// times the button went down
			trap.springs = 0;		// times the spears shot out
			trap.stabs = 0;			// bodies struck, so far
			// The bodies in the speared span this step (each with its monster, or null for the
			// player): struck if the spears shoot out this step. Made once.
			trap.inBodies = new Array(16).fill(null); trap.inMons = new Array(16).fill(null);
			trap.inCount = 0; trap.inTick = -1;
			for( let k=1 ; k<=n ; ++k ) traps.watch( wx+fx*k, wy+fy*k, wz, trap, wx+fx*k == x && wy+fy*k == y ? 'button' : null, true );
			// Its holes, each the world point of its middle on the wall's face (holes, in each of the
			// wall's blocks, bottom up) and what plugs it (tap), or null. A tap on the wall plugs one.
			if( this.holes.length != this.spears ) throw new Error( 'Traps.place: WallSpear has '+this.spears+' spears in each wall block but '+this.holes.length+' holes (js/traps.js): one hole each' );
			trap.holes = []; trap.plugs = []; trap.plugged = 0;
			for( let j=0 ; j<this.high ; ++j ) for( let [u,v] of this.holes ) {
				trap.holes.push( [ wx + 0.5 + fx*0.52 - fy*(u-0.5), wy + 0.5 + fy*0.52 + fx*(u-0.5), wz + j + v ] );	// across is (-fy,fx), as js/flame.js draws them
				trap.plugs.push( null );
			}
			for( let j=0 ; j<this.high ; ++j ) traps.tapOn( wx, wy, wz+j, trap );
			traps.spears.push( trap );
		},
		// A body whose middle is in a speared block, its feet under the spears' top: kept for a
		// strike; weighing the button if it's the button's block and it stands on it, not small.
		touch(traps,trap,part,body,m,t) {
			let p = body.pos;
			if( p.z >= trap.hi ) return;	// over the spears (a natural jump): out of their way
			if( trap.inTick != traps.tick ) { trap.inTick = traps.tick; trap.inCount = 0; }
			if( trap.inCount < trap.inBodies.length ) { trap.inBodies[trap.inCount] = body; trap.inMons[trap.inCount] = m; ++trap.inCount; }
			if( part == 'button' && ( !m || m.nav.size != 'small' ) && body.onGround && Math.abs( p.z - ( trap.z+1 ) ) < 0.25 ) trap.weighedAt = traps.tick;
		},
		// The speared blocks into traps.bars, or out of it: every block of the span at each of the
		// wall's heights, filed with the trap (its lo and hi, the band they fill).
		bar(traps,trap,on) {
			for( let k=1 ; k<=trap.span ; ++k ) for( let j=0 ; j<trap.high ; ++j ) {
				let x = trap.wx+trap.fx*k, y = trap.wy+trap.fy*k;
				if( on ) traps.bars.add( x, y, trap.wz+j, trap ); else traps.bars.remove( x, y, trap.wz+j, trap );
			}
		},
		frame(traps,trap,t) {
			if( t >= trap.nextWeigh ) { trap.nextWeigh = t + this.weighEvery; trap.heavyOn = this.pressedBy( traps, trap, t ); }
			let weighed = trap.weighedAt == traps.tick || trap.heavyOn;
			if( weighed && !trap.down ) {
				trap.down = true; ++trap.clicks;
				traps.world.setBlock( trap.x, trap.y, trap.z, BlockType[this.buttonDown] );
				traps.play.sound( this.click );
				if( !trap.out ) this.spring( traps, trap, t );
			}
			else if( !weighed && trap.down ) {
				trap.down = false; trap.leftAt = t;
				traps.world.setBlock( trap.x, trap.y, trap.z, BlockType[this.button] );
			}
			if( trap.out && !trap.down && t >= trap.leftAt + this.linger ) {
				trap.out = false;
				this.bar( traps, trap, false );
			}
		},
		// The spears out: whoever is in the speared span this step is struck.
		// A plug that breaks (PlugBreaks: a flask) breaks first; a flask of water so makes it misfire:
		// nothing comes out, this once (a flask of oil's flare is nothing to spears).
		spring(traps,trap,t) {
			let misfire = false;
			for( let i=0 ; i<trap.plugs.length ; ++i ) {
				let th = trap.plugs[i];
				let how = th && traps.shatter( th, trap.holes[i] );
				if( !how ) continue;
				trap.plugs[i] = null; --trap.plugged;
				if( how.misfire ) misfire = true;
			}
			if( misfire ) { traps.play.sound( Fizzle ); return; }
			trap.out = true; trap.outAt = t; ++trap.springs;
			this.bar( traps, trap, true );
			traps.play.sound( this.sound );
			if( trap.plugged ) this.push( traps, trap, t );
			if( trap.inTick != traps.tick ) return;
			for( let i=0 ; i<trap.inCount ; ++i ) if( traps.strike( trap.inBodies[i], trap.inMons[i], trap, t ) ) ++trap.stabs;
		},
		// The spears shooting out push every plug out of its hole (Ken: "the spears are too strong
		// and push out the objects"): each arcs out from its hole and drops to the floor pushOut
		// blocks from the wall, a thing lying about (Play.arc, as a throw's flight).
		push(traps,trap,t) {
			let play = traps.play;
			for( let i=0 ; i<trap.plugs.length ; ++i ) {
				let th = trap.plugs[i];
				if( !th ) continue;
				trap.plugs[i] = null; --trap.plugged;
				play.unstick( th );
				let h = trap.holes[i];
				let from = [ h[0] + trap.fx*0.1, h[1] + trap.fy*0.1, h[2] ];
				let rest = play.fall( [ h[0] + trap.fx*this.pushOut, h[1] + trap.fy*this.pushOut, trap.wz + 0.5 ] );
				th.flight = play.arc( from, rest, t );
				play.putDown( th, th.flight.rest );
			}
			if( trap.plugged ) throw new Error( 'WallSpear.push: '+trap.plugged+' plugs counted, but none left in the holes' );
			play.save();
		},
		// The player tapped its wall at world point p, within reach, the spears in (takes): holding
		// what fits (Plugs), one of it goes in the free hole nearest p, "Plugged!"; the hand empty,
		// the plug nearest p comes back to them (if there's room: else a notice why, and it stays);
		// else a notice why not.
		tap(traps,trap,p,x,y,z) {
			if( !p ) throw new Error( 'WallSpear.tap: no point tapped: Traps.tap( trap, p ) passes where the tap met the wall (js/play.js, tap)' );
			traps.tapPlug( trap, p, x, y, z );
		},
		// Pluggable: its holes, the free one, or the plugged one, nearest p.
		pluggable: true,
		nearestHole(trap,p,plugged) {
			let best = -1, bestD = 1e9;
			for( let i=0 ; i<trap.holes.length ; ++i ) {
				if( !!trap.plugs[i] != plugged ) continue;
				let q = trap.holes[i], d = Math.hypot( q[0]-p[0], q[1]-p[1], q[2]-p[2] );
				if( d < bestD ) { bestD = d; best = i; }
			}
			return best;
		},
		plugIn(traps,trap,th,x,y,z,p) {
			if( trap.out ) return 'The spears fill the holes';
			let i = this.nearestHole( trap, p, false );
			if( i < 0 ) return 'Every hole is plugged';
			trap.plugs[i] = th; ++trap.plugged;
			traps.play.stick( th, trap.holes[i], Math.atan2( trap.fx, -trap.fy ), this.plugSize );	// flat across the face
			return true;
		},
		plugOut(traps,trap,x,y,z,p) {
			if( !trap.plugged ) return null;
			let i = this.nearestHole( trap, p, true ), th = trap.plugs[i];
			trap.plugs[i] = null; --trap.plugged;
			return { thing: th, at: trap.holes[i] };
		},
		plugged(trap) { return trap.plugged > 0; },
		// Whether a tap on its wall is its (tap): not while the spears are out (they fill the holes),
		// nor when what's held doesn't plug at all (Plugs: gold, bone meal): then the tap is as on any wall.
		takes(traps,trap) {
			return !trap.out && plugWith( traps.play.held ) !== false;
		},
		// Whether what lies on the button weighs it down: its weight (weighs) at least heavy, or a golden treasure. The
		// things lying about are few, and looked through only every weighEvery seconds; when they're
		// filed by block (js/blockIndex.js says it could) this asks the button's block alone.
		pressedBy(traps,trap,t) {
			let play = traps.play, things = play.things, all = 0;
			if( typeof Treasures == 'undefined' ) throw new Error( 'Traps: the wall spear weighs the golden Treasures (js/play.js), which isn\'t loaded' );
			for( let i=0 ; i<things.length ; ++i ) {
				let th = things[i], at = th.at;
				if( !at || Math.floor( at[0] ) != trap.x || Math.floor( at[1] ) != trap.y || at[2] < trap.z+0.5 || at[2] > trap.z+1.5 ) continue;	// not on the button
				if( th.flight && play.flying( th.flight, t ) ) continue;	// still in the air
				if( Treasures[th.name] && Treasures[th.name].golden ) return true;
				if( this.weighs[th.name] ) all += this.weighs[th.name]*th.count;	// genuinely optional: what weighs lists none of is too light to count
			}
			return all >= this.heavy;
		},
		on(trap,body) {
			let p = body.pos;
			return body.onGround && Math.floor( p.x ) == trap.x && Math.floor( p.y ) == trap.y && Math.abs( p.z - ( trap.z+1 ) ) < 0.25;
		},
		inFlame() { return false; },
	};

	let TrapKinds = {
		'fire gout': FireGout,
		'fireball shooter': FireballShooter,
		'wall spear': WallSpear,
	};

	class Traps {
		// The kind, or a loud error naming the kinds.
		static kind(name) {
			let k = TrapKinds[name];
			if( !k ) throw new Error( 'Traps: no trap kind "'+name+'" in TrapKinds (js/traps.js): '+Object.keys(TrapKinds).join(', ') );
			return k;
		}
		// The % of a kind's sites that get one in carving c: its theme's level (StoryPlans' traps:
		// none, low, medium, high; Levels), or, with none, own (the kind's own rate), or DefaultChance
		// for a kind with none (own null).
		static chance(c,own) {
			let plan = c.story.plan;
			if( !( 'traps' in plan ) ) throw new Error( 'Traps.chance: StoryPlans.'+plan.name+' has no traps level: give it traps: null (each kind\'s own rates) or one of '+Object.keys(Levels).join(', ')+' (js/story.js)' );
			if( plan.traps === null ) return own === null ? DefaultChance : own;
			if( Levels[plan.traps] === undefined ) throw new Error( 'StoryPlans.'+plan.name+'.traps is "'+plan.traps+'": null or one of '+Object.keys(Levels).join(', ')+' (js/traps.js, Levels)' );
			return Levels[plan.traps];
		}
		// Every kind's sites in carving c, the kinds in TrapKinds' order, each with its own chances
		// (the story's 'traps' rolls, so a seed places the same traps each time); a plate is never two
		// traps'. the Finish (js/finish.js) calls it last, when the blocks are final: a trap is floor or wall,
		// and passable, so the walk check is the same with or without them.
		static sites(c) {
			let taken = new Set(), out = [], calm = Traps.calm( c );
			for( let i of calm.townFloor ) taken.add( i );	// no plate before the way to town (Traps.calm)
			for( let name in TrapKinds ) out.push( ...TrapKinds[name].sites( c, c.story.rng( 'traps', name ), taken, calm ) );
			return out;
		}
		// Where no trap goes in carving c (Ken, 3 Dec 2026, tr1: "The origin room should never give
		// the player trouble. The idea is that coming into a place from the outside shouldn't surprise
		// the player with an instant problem."): { room: the origin (the story's entry, where the
		// player arrives), halls: every hall with an end at it (the first hall out, and a spur off
		// it), doors: the rooms at whose doors none goes (the origin, and the way home's foyer, the
		// room one arrives back in), townFloor: the floor's blocks (grid indices) under the way to town
		// and the nine columns before it, taken before any kind looks, so no plate is ever there (js/carve.js,
		// cutTownDoor: in the origin's wall, so calm already; this says so in the blocks) }. The kinds roll as
		// ever and drop a site here after its roll, so every other trap stays where it was.
		static calm(c) {
			if( !c.story.entry ) throw new Error( 'Traps.calm: the story has no entry, the origin room (js/story.js)' );
			if( !c.home ) throw new Error( 'Traps.calm: the carving has no way home (js/carve.js, homeDoor runs before Traps.sites)' );
			if( !c.townDoor ) throw new Error( 'Traps.calm: the carving has no way to town (js/carve.js, cutTownDoor runs before Traps.sites)' );
			let g = c.grid, [tx,ty,tz] = c.townDoor.at, f = c.townDoor.facing, townFloor = [ g.index( tx, ty, tz-1 ) ];
			for( let k=1 ; k<=3 ; ++k ) for( let a=-1 ; a<=1 ; ++a ) {
				let x = tx + f.x*k + f.y*a, y = ty + f.y*k + f.x*a;
				if( g.has( x, y, tz-1 ) ) townFloor.push( g.index( x, y, tz-1 ) );
			}
			let room = c.story.entry.id, halls = new Set();
			for( let id in c.layout.halls ) {
				let ends = c.layout.ends[id];
				if( !ends ) throw new Error( 'Traps.calm: hall '+id+' has no ends in the layout (js/bluLayout.js, asLayout: ends)' );
				if( ends.from == room || ends.to == room ) halls.add( id );
			}
			return { room: room, halls: halls, doors: new Set( [ room, c.home.room ] ), townFloor: townFloor };
		}
		// What sites holds, for Carving.text: each kind's count, and the gouts' by where.
		static text(sites) {
			let n = {};
			for( let s of sites ) {
				let k = s.kind + ( s.plates ? ( /stair/.test( s.why ) ? ' at a stair\'s foot' : ' at a door' ) : s.nozzle ? ' at a turn' : s.button ? ' mid-hall' : '' );
				n[k] = ( n[k] || 0 ) + 1;
			}
			let plates = sites.reduce( (sum,s) => sum + ( s.plates ? s.plates.length : 0 ), 0 );
			return 'traps: '+( Object.keys( n ).map( k => k+' '+n[k] ).join(', ') || 'none' )+( plates ? ' ('+plates+' plates)' : '' );
		}

		constructor(world,playerBody,monsters,play) {
			if( !world || !playerBody || !play ) throw new Error( 'Traps: needs the world, the player\'s body and play' );
			this.world = world;
			this.player = playerBody;
			this.monsters = monsters;	// none with ?monsters=0: then only the player touches traps
			this.play = play;
			this.list = [];				// the traps placed
			this.watched = new BlockIndex( world, 'the traps\' watched blocks' );	// { trap, part, over }: what a body there touches (js/blockIndex.js)
			this.taps = new BlockIndex( world, 'the traps\' tapped blocks' );
			this.parts = new BlockIndex( world, 'the traps\' own blocks' );	// each trap's blocks (Traps.place), for a wrench (partOf)	// the trap a tap on a block there works on (tappable): a shooter's nozzle, a wall spear's wall
			play.traps = this;			// a tap on one goes to it (js/play.js, tap)
			// Every thing one can carry says whether it plugs a trap's hole, so none is found missing only when tapped.
			if( typeof Things == 'undefined' ) throw new Error( 'Traps: Plugs cover the Things one carries (js/play.js), which isn\'t loaded' );
			for( let name in Things ) if( Plugs[name] === undefined ) throw new Error( 'Traps: a '+name+' (js/play.js, Things) isn\'t in Plugs (js/traps.js): say whether it plugs a trap\'s hole' );
			this.lit = [];				// the plates burning now, each { x, y, z, flaming, litAt } (js/flame.js draws them), changed only as one lights or goes out
			this.flames = new BlockIndex( world, 'the lit flames' );	// the same plates, each in the block over it, its flame's first (js/monsters.js flees them)
			this.bars = new BlockIndex( world, 'the extended spears' );	// blocks no body walks into: a wall spear's speared block while its spears are out
			world.bars = this.bars;		// js/body.js keeps bodies out of them, and slows one in one
			this.spears = [];			// the wall spears (js/flame.js draws their spears)
			this.balls = [];			// every shooter's fireballs, live or not (js/flame.js draws the live)
			this.flying = 0;			// how many are live
			this.tick = 0;				// steps so far: what weighedAt and seenAt are counted in
			this.lastT = -1;
			this.dipAt = -1e9;			// when a plate last clicked down under the player
			this.dips = 0;				// how many times so far
			this.eyeDip = 0;			// blocks the view is dipped now (index.html, drawGame)
			this.shakeAt = -1e9;		// when the player was last struck
			this.shakes = 0;			// how many times so far
			this.eyeShake = 0;			// blocks the view is off along its side now (index.html, drawGame)
			// The monsters check themselves against lit (js/monsters.js, fireNear).
			if( monsters ) monsters.traps = this;
			// The way the player last moved before coming over a trap (unit, or 0,0 for none yet),
			// for the recoil, where they were last step, and whether they were over one. A move of a
			// block or more in a step is a teleport (a Test Box's), not a way they came.
			this.cameX = 0; this.cameY = 0;
			this.lastX = playerBody.pos.x; this.lastY = playerBody.pos.y;
			this.over = false; this.wasOver = false;
			this.recoils = 0;			// the player's recoils so far
			this.recoilFromX = 0; this.recoilFromY = 0;	// where the last began
		}
		// Every trap the carving placed (the Finish (js/finish.js): carving.trapSites), into the world.
		placeAll(c) {
			if( !c.trapSites ) throw new Error( 'Traps.placeAll: the carving has no trapSites: the Finish (js/finish.js) places them last (js/carve.js)' );
			for( let s of c.trapSites ) {
				let site = Object.assign( {}, s );
				if( s.plates ) site.plates = s.plates.map( p => c.worldPos( p ) );
				if( s.nozzle ) site.nozzle = c.worldPos( s.nozzle );
				if( s.button ) { site.button = c.worldPos( s.button ); site.wall = c.worldPos( s.wall ); }
				this.place( site );
			}
		}
		// The block a trap's part at x,y,z becomes, taken apart (takeApart): what's round it, the block
		// most of the nearest at its level are (the four beside it; for the middle of a patch of plates,
		// the ring past them, out to ApartReach), of those that fill their cells and aren't the trap's
		// own (parts, every part's place): a plate the floor, a nozzle or a holed wall the wall. The
		// carving lays a trap's blocks itself, so what was there before is the trap's too.
		apartAs(x,y,z,parts) {
			let w = this.world;
			for( let r=1 ; r<=ApartReach ; ++r ) {
				let count = new Map(), best = null;
				for( let dx=-r ; dx<=r ; ++dx ) for( let dy=-r ; dy<=r ; ++dy ) {
					if( r == 1 ? Math.abs(dx) + Math.abs(dy) != 1 : Math.max( Math.abs(dx), Math.abs(dy) ) != r ) continue;	// beside it; then each ring
					if( parts.some( p => p[0] == x+dx && p[1] == y+dy && p[2] == z ) || !w.inside( x+dx, y+dy, z ) ) continue;
					let b = w.getBlock( x+dx, y+dy, z );
					if( !b.fillsCell || b.passable || b.isFluid ) continue;
					let n = ( count.get( b ) || 0 ) + 1;	// a count begun
					count.set( b, n );
					if( !best || n > count.get( best ) ) best = b;
				}
				if( best ) return best;
			}
			throw new Error( 'Traps: the trap\'s part at ('+x+','+y+','+z+') has no solid block within '+ApartReach+' at its level to become when taken apart (apartAs)' );
		}
		// A trap of site.kind, its blocks as the site says (in the world's).
		place(site) {
			let kind = Traps.kind( site.kind );
			let trap = { kindName: site.kind, kind: kind, why: site.why || '', watching: [], tapped: [] };
			// Its blocks, and what each was before it (takeApart puts them back), filed in parts.
			if( !kind.partsOf || !kind.yields || !kind.takeApart ) throw new Error( 'Traps.place: a '+site.kind+' has no partsOf, yields or takeApart (a wrench takes every trap apart: js/traps.js)' );
			let at = kind.partsOf( site );
			trap.parts = at.map( ([x,y,z]) => [ x, y, z, this.apartAs( x, y, z, at ) ] );
			kind.place( this, trap, site );
			for( let [x,y,z] of trap.parts ) this.parts.add( x, y, z, trap );
			this.list.push( trap );
			return trap;
		}
		// The trap whose part block x,y,z is, that a tap works on now (kind.tap), or null for none: a
		// kind's takes says whether this tap is its, given what's held (a gold piece plugs nothing, so
		// a tap holding it is as on any wall: js/play.js, tap goes on).
		tappable(x,y,z) {
			let list = this.taps.at( x, y, z );
			if( !list.length ) return null;
			let trap = list[0];
			if( !trap.kind.takes ) throw new Error( 'Traps.tappable: a '+trap.kindName+' filed a block in taps but has no takes (js/traps.js)' );
			return trap.kind.takes( this, trap, x, y, z ) ? trap : null;
		}
		// The player tapped trap's part, block x,y,z, at world point p, within reach (js/play.js, tap).
		tap(trap,p,x,y,z) {
			if( !trap.kind.tap ) throw new Error( 'Traps.tap: a '+trap.kindName+' has no tap, but filed a block in taps' );
			trap.kind.tap( this, trap, p, x, y, z );
		}
		// A tap on a pluggable trap's hole (block x,y,z, point p), the player's: the hand empty, or
		// holding what doesn't plug, the plug there comes back to them (if there's room: else a notice
		// why, and it stays); holding a plugger (isPlugger), one of it goes in, "Plugged!"; else a
		// notice why not (Plugs, or the kind's own: every hole plugged).
		tapPlug(trap,p,x,y,z) {
			let k = trap.kind, play = this.play, h = play.held;
			if( !k.pluggable ) throw new Error( 'Traps.tapPlug: a '+trap.kindName+' isn\'t pluggable' );
			let fits = plugWith( h );
			if( fits !== true && k.plugged( trap, x, y, z ) ) {
				let out = k.plugOut( this, trap, x, y, z, p );
				play.unstick( out.thing );
				let why = play.noRoomFor( out.thing );
				if( why ) { k.plugIn( this, trap, out.thing, x, y, z, out.at ); play.notice( why ); return; }	// back in its hole
				play.pickUp( out.thing, out.at );
				return;
			}
			if( fits === false ) throw new Error( 'Traps.tapPlug: a '+h.name+' held, which doesn\'t plug; Traps.tappable (takes) should have let the tap go on as on any wall' );
			if( fits !== true ) { play.notice( fits ); return; }
			let th = play.fromHand(), done = k.plugIn( this, trap, th, x, y, z, p );
			if( done !== true ) {	// back into the hand
				if( play.held ) play.held.count += 1; else play.held = th;
				play.showHand();
				play.notice( done );
				return;
			}
			play.notice( Plugged );
		}
		// Thing th, thrown, met block x,y,z at point p (js/play.js, landing): if a pluggable trap's
		// hole is there and th plugs (isPlugger), it goes in, "Plugged!" (Ken, 7 Dec 2026: "Throwing a
		// rock into a pluggable hole works"); true, or false and it lies where it fell.
		plugThrown(th,x,y,z,p) {
			if( !isPlugger( th ) ) return false;
			for( let trap of this.taps.at( x, y, z ) ) {
				let k = trap.kind;
				if( !k.pluggable ) continue;
				if( k.plugIn( this, trap, th, x, y, z, p ) === true ) { this.play.notice( Plugged ); return true; }
			}
			return false;
		}
		// Files block x,y,z as one trap watches: a body there touches it (kind.touch, with part).
		// over: one there is over the trap, so a move there isn't a way one came (track).
		watch(x,y,z,trap,part,over) {
			let e = { trap: trap, part: part, over: over };
			this.watched.add( x, y, z, e );
			trap.watching.push( [ x, y, z, e ] );
		}
		// Files block x,y,z as one a tap on works on trap (tappable).
		tapOn(x,y,z,trap) {
			this.taps.add( x, y, z, trap );
			trap.tapped.push( [ x, y, z ] );
		}
		// The trap whose block x,y,z is, or null (a wrench: js/play.js, wrench).
		partOf(x,y,z) {
			let list = this.parts.at( x, y, z );
			return list.length ? list[0] : null;
		}
		// Trap taken apart by a wrench (Ken, 7 Dec 2026: "using it on any trap disassembles it"): its own
		// state undone (the kind's takeApart: flames out, spears in, plugs out), its blocks as they were
		// before it, and it gone from every index. What it yields (kind.yields) and the plugs it held,
		// as things, for js/play.js (wrench) to give the player.
		takeApart(trap) {
			let i = this.list.indexOf( trap );
			if( i < 0 ) throw new Error( 'Traps.takeApart: a '+trap.kindName+' that isn\'t placed' );
			let plugs = trap.kind.takeApart( this, trap );
			for( let [x,y,z,e] of trap.watching ) this.watched.remove( x, y, z, e );
			for( let [x,y,z] of trap.tapped ) this.taps.remove( x, y, z, trap );
			for( let [x,y,z,b] of trap.parts ) { this.parts.remove( x, y, z, trap ); this.world.setBlock( x, y, z, b ); }
			this.list.splice( i, 1 );
			return trap.kind.yields.map( y => this.play.thing( y.name, y.count ) ).concat( plugs );
		}
		// A plate's flame lit: into lit, and into flames at the block over it.
		light(f) {
			this.lit.push( f );
			this.flames.add( f.x, f.y, f.z+1, f );
		}
		// A flame gone out, out of lit and flames.
		unlit(f) {
			let k = this.lit.indexOf( f );
			if( k < 0 ) throw new Error( 'Traps.unlit: a flame at '+f.x+','+f.y+','+f.z+' that isn\'t in lit' );
			this.lit[k] = this.lit[ this.lit.length-1 ];
			this.lit.pop();
			this.flames.remove( f.x, f.y, f.z+1, f );
		}
		// The traps in the block x,y,z, touched by body (m its monster, or null for the player).
		touchAt(x,y,z,body,m,t) {
			let list = this.watched.at( x, y, z );
			for( let i=0 ; i<list.length ; ++i ) {
				let e = list[i];
				if( !m && e.over ) this.over = true;
				e.trap.kind.touch( this, e.trap, e.part, body, m, t );
			}
		}
		// Each body touches what's in the block its feet are in and the block under it.
		touchBody(body,m,t) {
			let p = body.pos, x = Math.floor( p.x ), y = Math.floor( p.y ), z = Math.floor( p.z + 0.01 );
			if( z < 1 || !this.world.inside( x, y, z ) ) return;	// out of the world (falling out of it): nothing there to touch
			this.touchAt( x, y, z-1, body, m, t );
			this.touchAt( x, y, z, body, m, t );
		}
		// Keeps the way the player last moved while not over a trap (the step that brought them
		// onto one counts: it began off it).
		track() {
			let p = this.player.pos, dx = p.x - this.lastX, dy = p.y - this.lastY, len = Math.hypot( dx, dy );
			if( len > 1e-4 && len < 1 && !this.wasOver ) { this.cameX = dx/len; this.cameY = dy/len; }
			this.lastX = p.x; this.lastY = p.y;
		}
		frame() {
			if( this.areaUid === undefined ) throw new Error( 'Traps.frame: no areaUid: the areas stamp it (js/areas.js, Areas.stamp), and every page that plays makes them' );
			let t = gameTime();
			let dt = this.lastT < 0 ? 0 : Math.min( 0.1, t - this.lastT );
			this.lastT = t;
			++this.tick;
			// The player touches only the traps of the area they're in (js/areas.js): in the one they
			// left, the traps go on with the monsters alone (Ken, 3 Dec 2026: "the players last area keeps ticking").
			if( this.player.areaUid === this.areaUid ) {
				this.track();
				this.over = false;
				this.touchBody( this.player, null, t );
				this.wasOver = this.over;
			}
			if( this.monsters ) {
				let list = this.monsters.list;
				for( let i=0 ; i<list.length ; ++i ) if( !list[i].dead ) this.touchBody( list[i].body, list[i], t );
			}
			for( let i=0 ; i<this.list.length ; ++i ) this.list[i].kind.frame( this, this.list[i], t, dt );
			let since = t - this.dipAt;
			this.eyeDip = since < DIP_DOWN ? DIP*smooth( since/DIP_DOWN ) : DIP*( 1 - smooth( ( since-DIP_DOWN )/DIP_BACK ) );
			let shook = t - this.shakeAt;
			this.eyeShake = shook < SHAKE_FOR ? SHAKE * Math.sin( 2*Math.PI*SHAKE_HZ*shook ) * ( 1 - shook/SHAKE_FOR ) : 0;
		}
		// A plate clicked down under the player: the view dips.
		dip(t) { this.dipAt = t; ++this.dips; }
		// A trap's fire on body (m its monster, or null for the player) at once (a fireball's hit, a gout
		// lighting): hurt hp, counted (Body.burns). The player is told and thrown back, along push if it's
		// given, else the way they came, else away from fromX,fromY; but a shield held toward from (radians,
		// as yaw, toward its source; null: a fire no shield meets, a gout's) meets it first: "Thud!", it
		// shivers, and it takes its share (Bulky, takes: the door all, the lid half) of the harm and the throw.
		// A monster burns (js/monsters.js, burned): anyone can see it, so no notice.
		scorch(body,m,trap,t,hurt,fromX,fromY,pushX,pushY,from) {
			if( !( hurt > 0 ) ) throw new Error( 'Traps.scorch: no hurt ('+hurt+') from the '+trap.kindName );
			++body.burns;
			if( m ) { this.monsters.burned( m, hurt, Math.atan2( body.pos.x-fromX, body.pos.y-fromY ), 0, [ body.pos.x, body.pos.y, body.pos.z+0.5 ] ); return; }
			let shield = from === null ? null : this.play.shieldFor( from ), share = shield ? 1 - shield.takes : 1;
			if( shield ) { this.play.sound( 'Thud' ); this.play.shieldStruck( hurt + 1 ); }
			if( share <= 0 ) return;
			this.play.notice( 'Burned!' );
			this.recoil( trap, fromX, fromY, pushX, pushY, share );
			this.play.hurt( hurt*share );
		}
		// A trap's fire burning body (m its monster, or null) while it's in it (a gout's flame): perSecond
		// hp, a piece each every s, from the moment it's in (Body.roastNext), counted each (Body.burns); no
		// throw. Not while it's spared (Body.sparedUntil: thrown back by the fire lighting on it).
		roast(body,m,trap,t,perSecond,every) {
			if( t < body.sparedUntil ) return;
			let fresh = !( t - body.roastLast <= every*1.5 );	// just come into it
			if( fresh ) body.roastNext = t;
			body.roastLast = t;
			if( fresh && !m ) this.play.notice( 'Burning!' );
			while( t >= body.roastNext ) {
				body.roastNext += every;
				++body.burns;
				if( m ) { if( !m.dead ) this.monsters.burned( m, perSecond*every, body.yaw + Math.PI, 0, [ body.pos.x, body.pos.y, body.pos.z+0.5 ] ); }
				else this.play.hurt( perSecond*every );
			}
		}
		// Whether plate is flared now (Flare: a flask of oil broke on it), and how much wider its flame is drawn (js/flame.js).
		flaring(plate,t) { return t < plate.flareUntil; }
		get flareWide() { return Flare.wide; }
		// Each flame of the traps now, its box to touches( x0,y0,z0,x1,y1,z1 ) till it says true (js/fire.js,
		// flamesTouch: what sets marsh gas off; Ken, 10 Dec 2026): a fire gout's lit plates, the fireballs in flight.
		flamesTouch(t,touches) {
			for( let trap of this.list ) {
				if( trap.kindName != 'fire gout' ) continue;
				for( let p of trap.plates ) {
					if( !p.flaming ) continue;
					let b = columnBox( p, this.flaring( p, t ) ? Flare.wide : 1 );
					if( touches( b[0], b[1], b[2], b[3], b[4], b[5] ) ) return true;
				}
			}
			for( let ball of this.balls ) {
				if( !ball.live ) continue;
				let b = ballBox( ball );
				if( touches( b[0], b[1], b[2], b[3], b[4], b[5] ) ) return true;
			}
			return false;
		}
		// A flared plate's flame, twice as wide, burning the player and the monsters beside the plate
		// too (those on it its touch burns).
		nearFlare(trap,plate,t) {
			let near = (b) => inBox( b, columnBox( plate, Flare.wide ) );	// its flared column (columnBox)
			let onPlate = (b) => Math.floor( b.pos.x ) == plate.x && Math.floor( b.pos.y ) == plate.y;
			let k = trap.kind, rate = k.burns.perSecond*Flare.times;
			if( near( this.player ) && !onPlate( this.player ) ) this.roast( this.player, null, trap, t, rate, k.burns.every );
			if( this.monsters ) for( let m of this.monsters.list ) if( !m.dead && near( m.body ) && !onPlate( m.body ) ) this.roast( m.body, m, trap, t, rate, k.burns.every );
		}
		// Plug th, in a trap going off at point at: if it breaks (PlugBreaks), it's gone, glass flying,
		// "Smash!", and this says how ({ flare, misfire }); else null, and it stays, stopping the trap.
		shatter(th,at) {
			let how = PlugBreaks[ th.name ];
			if( !how ) return null;
			this.play.unstick( th );
			this.play.combatNow().burstAt( at, GlassBits );
			this.play.sound( 'Smash' );
			this.play.save();
			return how;
		}
		// Strikes body (m its monster, or null for the player), at most once every trap.kind.stabEvery
		// seconds: counted (Body.stabs); the player's view shakes sideways, and no notice (Ken). No
		// recoil: they're pinned.
		strike(body,m,trap,t) {
			if( t < body.stabbedAt + trap.kind.stabEvery ) return false;
			body.stabbedAt = t; ++body.stabs;
			if( !m ) { this.shakeAt = t; ++this.shakes; this.play.hurt( TrapHurt ); }
			else this.monsters.burned( m, TrapHurt, m.body.yaw + Math.PI, 0, [ body.pos.x, body.pos.y, body.pos.z+0.8 ] );
			return true;
		}
		// Throws the burned player back a standing leap: along push, or back the way they came, or
		// away from fromX,fromY, or behind where they face. Not while a leap is already under way.
		recoil(trap,fromX,fromY,pushX,pushY,share) {
			let b = this.player;
			if( b.leap ) return;
			let ux = pushX, uy = pushY;
			if( !ux && !uy ) { ux = -this.cameX; uy = -this.cameY; }
			if( !ux && !uy ) {
				ux = b.pos.x - fromX; uy = b.pos.y - fromY;
				let len = Math.hypot( ux, uy );
				if( len > 0.05 ) { ux /= len; uy /= len; }
				else { ux = -Math.sin( b.yaw ); uy = -Math.cos( b.yaw ); }	// facing is sin,cos of yaw (js/play.js, leapToward)
			}
			this.recoilFromX = b.pos.x; this.recoilFromY = b.pos.y;
			++this.recoils;
			b.leapTo( ux*trap.kind.recoil*share, uy*trap.kind.recoil*share, 0 );	// share: what a shield let by (scorch)
		}
		// For the boxes: whether body stands on trap's plates, or is in its flames.
		on(trap,body) { return trap.kind.on( trap, body ); }
		inFlame(trap,body) { return trap.kind.inFlame( trap, body ); }
	}

	return {
		Traps: Traps,
		TrapKinds: TrapKinds,
	};
});
