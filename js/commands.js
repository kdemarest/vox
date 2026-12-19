Module.add('commands',function() {

	// Commands (Ken, 18 Dec 2026: "we need this to become a system, not a hack. whatever the ux does, it boils down
	// to a command, like Use or Apply, a Subject and an Object"; design.md, "Commands"). Every gesture of the player's,
	// on the world, the hand or the pack, becomes one command, and only a command changes the game:
	//
	//   { verb, act, who, subject, object, ray, ui }
	//     verb     what it is, by community's name or vox's own (js/verbs.js): what play.verbLog records
	//     act      which row of Acts does it: the verb's work on this kind of object
	//     who      who does it: 'player' (an entity's id, once entities give commands)
	//     subject  the thing acting: what's held, a pack place's thing, or the bare hand (Hand) (Ken: "subject is the item acting")
	//     object   what it acts on: { is: 'thing' | 'entity' | 'blow' | 'block' | 'sun' | 'lift' | 'nothing' | 'aim' | 'self' | 'pack' | 'hand' | 'screen', ... }
	//     ray      where a world gesture pointed: { o, d, x, y } (the eye's ray, the screen point)
	//     ui       what the screen needs to show it (a pack place's square, where a drag drew it): optional, only for looks
	//
	// What a gesture on the world does is the thing's own to say, on its row (Ken, w1: "each kind of thing says what
	// it allows on its own row"): gestures, by gesture (tap, press: a long press), the act or the acts it is tried as, in order.
	//   Blocks: a row's own gestures (js/dataBlocks.js), else its family's (BlockFamilies, by its flags), stamped on each
	//           block type as loaded; a place's state comes first (Positions: something hidden there, a trap's part);
	//           a block with no tap of its own is gone to (BlockGo: climbed, stepped to, leapt onto or toward).
	//   Things: ThingKinds, by what the thing is (a light, or any other); Entities: EntityKinds, by who it is.
	// The gesture acts on the nearest thing along the ray that has an act for it (Worlds' candidates, nearest first);
	// an act whose fits says no, or whose run declines (false), lets the next be tried. Out of an act's reach, its far
	// says what's done instead: another act (a leap toward it), 'pass' (looked past, to what's behind), or { says } (a refusal).

	let along = (o,d,t) => [ o[0]+d[0]*t, o[1]+d[1]*t, o[2]+d[2]*t ];
	let blockNear = (p,hit,n) => {	// hit's block within n blocks of where one stands, any way (the old Use-mode hand's reach)
		let b = p.body, fx = Math.floor(b.pos.x), fy = Math.floor(b.pos.y), fz = Math.floor(b.pos.z);
		return Math.abs(hit.x-fx) <= n && Math.abs(hit.y-fy) <= n && hit.z >= fz-n && hit.z <= fz+1+n;
	};
	let hitOf = (c) => c.object.hit;
	// Use mode's: the fixture one may do an activity at (js/activities.js), in reach along the ray; what's hidden in the block struck in reach.
	let fixtureAt = (p,c) => { let f = castRay( p.world, c.ray.o, c.ray.d, Reach ); return f && Activity.forPlayer( f.block ).length ? f : null; };
	let hiddenAt = (p,c) => { let f = castRay( p.world, c.ray.o, c.ray.d, Reach ); return f ? p.hiddenAt[ p.gridKey( f ) ] || null : null; };
	// A held thing's own use (Uses, js/play.js) on the block the ray meets: within its reach and one it works on, Play's
	// method of the act's name does it; else a miss, and why (not logged: false). Bone meal on a block it can't grow
	// on draws a dot of chalk instead, if it can (js/floorPaint.js, dot).
	let useOnBlock = (p,c) => {
		let t = c.subject, u = Uses[t.name], r = c.ray;
		let hit = castRay( p.world, r.o, r.d, 40, u.meets === true ? u.on : u.meets || null );	// meets genuinely optional: most uses meet only what one can't walk through
		if( !hit ) { p.miss( r.x, r.y ); return false; }
		let within = blockNear( p, hit, u.reach );
		if( c.act == 'grow' && !( within && p.canGrow( hit ) ) && p.paint.dot( r.o, r.d ) ) return false;
		if( !within ) { p.miss( r.x, r.y ); p.notice( 'Too far' ); return false; }
		if( u.on && !u.on( hit.block ) ) { p.miss( r.x, r.y ); p.notice( ( t === Hand ? 'Your hand' : 'A '+t.name )+' can only '+u.what ); return false; }
		return p[c.act]( hit, r.x, r.y );
	};

	// Every act: verb, the verb it is (js/verbs.js, Verbs.controllable); run(p,c), its work; declines: true, an act whose
	// run may say it didn't take the gesture (false: the next is tried, nothing logged); fits(p,c), if given, whether it
	// applies to this object at all; reach (m along the ray) or within(p,c), if given, how near it must be, and far, what's
	// done out of it; subject(p), if given, the thing acting (else what's held, or the bare hand). log: false, an act whose
	// run logs its own verb (Play.act).
	let Acts = {
		// ---- on the world: a tap ----
		parry:		{ verb: 'parry', run: (p,c) => p.entities.parry( c.object.blow, c.ray.o ) },	// a blow being struck, blocked (js/entities.js)
		press:		{ verb: 'press', declines: true, run: (p,c) => p.liftTap( c.ray.o, c.ray.d, c.object.till ) },	// a mine lift's button (it says whether the ray met one)
		talkMine:	{ verb: 'talk', declines: true, run: (p,c) => p.mineTalk( c.object ) },	// a mine's dweller: the foreman's words, a bark (declines far off, or hostile)
		rouse:		{ verb: 'talk', declines: true, run: (p,c) => { if( c.object.t <= TalkReach ) p.entities.wake( c.object.m, 'talk' ); return false; } },	// asleep, spoken to, it wakes (Activities' wakes); the tap goes on
		talk:		{ verb: 'talk', fits: (p,c) => !!c.object.m.person, reach: TalkReach, far: 'leapToward', run: (p,c) => p.quests.talk( c.object.m ) },
		// A creature tapped (Ken, 18 Dec 2026: "on monster attacks it"; c2: "the held thing if it's a weapon, otherwise your
		// fist"): struck within the weapon's reach (Weapons, js/combat.js), else leapt toward. A townsperson never, by a tap
		// (c3: Use mode with a weapon strikes one).
		strike:		{ verb: 'strike', subject: (p) => p.held && Weapons[p.held.name] ? p.held : Hand, fits: (p,c) => !c.object.m.person, within: (p,c) => c.object.t <= Weapons[ c.subject.name ].reach, far: 'leapToward',
			run: (p,c) => { if( !p.combatNow().strike( c.subject.name, c.ray.o, c.ray.d, c.ray.x, c.ray.y ) ) p.miss( c.ray.x, c.ray.y ); } },	// none struck: the ray met something nearer first
		takeSun:	{ verb: 'take', within: (p,c) => c.object.t <= Reach || Math.hypot( p.sun.x - p.body.pos.x, p.sun.y - p.body.pos.y ) <= SunHoistFoot, far: 'leapToSun', run: (p) => p.takeSun() },
		take:		{ verb: 'take', reach: Reach, far: 'leapToThing', run: (p,c) => p.take( c.object.thing, gameTime() ) },
		takeLamp:	{ verb: 'take', hold: 1, reach: Reach, far: { says: 'Too far' }, run: (p,c) => p.takeLamp( hitOf(c) ) },	// a lamp one carries (js/oilLights.js, Takeable), by a long press (c4)
		tendLamp:	{ verb: 'tend', reach: Reach, far: 'pass', run: (p,c) => p.lampTap( hitOf(c) ) },	// a lamp, tapped: lit or put out (Ken: "on fixture (like light source ...) activates it (toggle state)"); far off, the tap passes it by
		perform:	{ verb: 'perform', reach: Reach, far: 'leapBeside', run: (p,c) => p.perform( hitOf(c) ) },	// a fixture one does an activity at: a bed, a bench (js/activities.js)
		takeBook:	{ verb: 'take', reach: Reach, far: 'leapBeside', run: (p,c) => p.takeFromShelf( hitOf(c) ) },
		takeFromRack: { verb: 'take', reach: Reach, far: 'leapBeside', run: (p,c) => p.rackTake( hitOf(c) ) },
		open:		{ verb: 'open', reach: Reach, far: 'leapBeside', run: (p,c) => p.open( hitOf(c) ) },
		searchBones: { verb: 'search', reach: Reach, far: 'leapBeside', run: (p,c) => p.search( hitOf(c) ) },
		reveal:		{ verb: 'search', reach: Reach, far: 'leapToward', run: (p,c) => p.reveal( p.hiddenAt[ p.gridKey( hitOf(c) ) ] ) },
		read:		{ verb: 'read', reach: Reach, far: 'leapToward', run: (p,c) => p.readAt( hitOf(c) ) },
		readMemorial: { verb: 'read', reach: Reach, far: 'leapToward', run: (p,c) => p.readMemorial( hitOf(c) ) },
		refine:		{ verb: 'refine', reach: Reach, far: 'leapToward', run: (p,c) => p.refine( hitOf(c) ) },
		takeComb:	{ verb: 'take', reach: Reach, far: 'leapToward', run: (p,c) => p.takeComb( hitOf(c) ) },
		takeHoney:	{ verb: 'take', reach: Reach, far: 'leapToward', run: (p,c) => p.takeHoney( hitOf(c) ) },
		unlock:		{ verb: 'unlock', reach: Reach, far: 'leapToward', run: (p,c) => p.unlock( hitOf(c) ) },
		plug:		{ verb: 'plug', reach: Reach, far: 'leapToward', run: (p,c) => { let h = hitOf(c); return p.traps.tap( p.traps.tappable( h.x, h.y, h.z ), along( c.ray.o, c.ray.d, h.t ), h.x, h.y, h.z ); } },
		// Going there (BlockGo, in order): a climbable wall's face taken hold of (js/body.js, climbByTap; out of reach the
		// leap toward it takes hold on arrival), the top of one's own block a step to its edge the way one faces, another
		// block's top leapt onto, or a leap toward wherever it is.
		climb:		{ verb: 'climb', declines: true, fits: (p,c) => { let h = hitOf(c); return !!h.n && h.n[2] == 0 && p.body.climbByTap; }, run: (p,c) => { let h = hitOf(c); return p.body.takeHoldTapped( h.x, h.y, h.z, { x: -h.n[0], y: -h.n[1] } ); } },
		step:		{ verb: 'jump', fits: (p,c) => { let h = hitOf(c); return !!h.n && h.n[2] == 1 && p.onOwnBlock( h ); }, run: (p,c) => { let to = p.body.edgeOf( hitOf(c).x, hitOf(c).y ); p.body.slideTo( to.x, to.y ); } },
		leapOnto:	{ verb: 'jump', declines: true, fits: (p,c) => { let h = hitOf(c); return !!h.n && h.n[2] == 1; }, run: (p,c) => p.leapOnto( along( c.ray.o, c.ray.d, hitOf(c).t ) ) },
		leapToward:	{ verb: 'jump', run: (p,c) => p.leapToward( c.ray.d ) },
		leapToThing: { verb: 'jump', run: (p,c) => p.leapToThing( c.object.thing ) },
		leapBeside:	{ verb: 'jump', run: (p,c) => { let h = hitOf(c); return p.leapBeside( h.x, h.y, h.z ); } },
		leapToSun:	{ verb: 'jump', run: (p) => p.leapToward( [ p.sun.x - p.body.pos.x, p.sun.y - p.body.pos.y, 0 ] ) },
		// ---- on the world: a long press ----
		tendThing:	{ verb: 'tend', hold: 1, reach: Reach, far: 'pass', run: (p,c) => p.thingToggle( c.object.thing ) },	// a light lying about, lit or put out
		tendBlock:	{ verb: 'tend', hold: 1, within: (p,c) => blockNear( p, hitOf(c), HoldReach ), far: { says: 'Too far' }, run: (p,c) => p.tendBlock( hitOf(c), c.ray.x, c.ray.y ) },	// a lamp, a vent or oil
		// ---- Use mode: what's held, applied where one taps; which are tried, in order, is its kind's (UseKinds) ----
		performAt:	{ verb: 'perform', fits: (p,c) => !!fixtureAt( p, c ), run: (p,c) => p.perform( fixtureAt( p, c ) ) },	// the bare hand on a fixture: its activity
		strikeWith:	{ verb: 'strike', declines: true, run: (p,c) => p.combatNow().strike( c.subject.name, c.ray.o, c.ray.d, c.ray.x, c.ray.y ) },	// a weapon, or the fist: the entity or breakable block struck, if any (a townsperson too: c3)
		revealAt:	{ verb: 'search', fits: (p,c) => !!hiddenAt( p, c ), run: (p,c) => p.reveal( hiddenAt( p, c ) ) },	// what's hidden in the block struck, with any tool (Ken, 8 Dec 2026)
		hurl:		{ verb: 'throw', run: (p,c) => p.hurl( c.ray.o, c.ray.d ) },	// a thing one hurls (Hurled), thrown at what's tapped
		salt:		{ verb: 'strike', run: (p,c) => p.salt( c.ray.o, c.ray.d, c.ray.x, c.ray.y ) },	// on an entity, thrown, or a dot of salt (Play.salt)
		dig:		{ verb: 'mine', run: useOnBlock },		// a pickaxe or a shovel (Play.dig)
		grow:		{ verb: 'tend', run: useOnBlock },		// bone meal (Play.grow)
		fill:		{ verb: 'take', run: useOnBlock },		// an empty flask (Play.fill)
		wrench:		{ verb: 'unlock', run: useOnBlock },	// the wrench (Play.wrench)
		buildMenu:	{ verb: 'build', run: useOnBlock },		// the hammer (Play.buildMenu)
		kindle:		{ verb: 'tend', run: useOnBlock },		// a light held (Play.kindle)
		swing:		{ verb: 'strike', run: (p,c) => { p.miss( c.ray.x, c.ray.y ); return false; } },	// a weapon at nothing: a swing at the air
		nothingYet:	{ verb: 'use', run: (p,c) => { p.miss( c.ray.x, c.ray.y ); p.notice( 'A '+c.subject.name+' does nothing to that, yet' ); return false; } },
		// ---- the hand and the pack ----
		stow:		{ verb: 'stow', run: (p,c) => p.toPack( c.ui.shown ) },	// what's held into the pack
		wield:		{ verb: 'wield', run: (p,c) => p.takeFromPack( c.object.place, c.ui.el, c.ui.shown, c.object.all ) },	// a pack place's thing into the hand
		throwHeld:	{ verb: 'throw', run: (p,c) => p.throwAt( c.object.x, c.object.y ) },	// what's held, to where the finger let go
		throwFromPack: { verb: 'throw', run: (p,c) => p.throwFromPack( c.object.place, c.object.x, c.object.y, c.object.all ) },
		// ---- on oneself: a long press on the hand or a pack place (ThingKinds' self) ----
		eat:		{ verb: 'eat', hold: 0.6, run: (p,c) => p.eatHeld( c.ui.el ) },	// the food held
		eatFromPack: { verb: 'eat', hold: 0.6, run: (p,c) => p.eatFromPack( c.ui.el ) },	// one of the pack's food
		tendHeld:	{ verb: 'tend', hold: 1, run: (p,c) => p.lightToggle( c.subject ) },	// the light in the hand, lit or put out (Ken, 14 Dec 2026: "one second should do it")
		tendSlot:	{ verb: 'tend', hold: 1, run: (p,c) => p.packLightHold( c.object.place ) },	// a light in the pack: lit or put out in the light slot, else it says it can't burn there
		look:		{ verb: 'look', run: (p,c) => p.notice( p.tells( c.subject ) ) },	// a pack place tapped: what's there (c5)
	};

	// What a block affords by its family, as loaded (stampBlocks): each its test of the block's row (its flags), and the
	// act for each gesture. The first family a block is of, for a gesture, gives it that gesture's act; a block's own
	// gestures, on its row, come before any family's. A new block of a family needs nothing here.
	let burns = (b) => !!( b.snuffsTo || b.relightsTo || b.dousesTo || b.lightsTo );
	let BlockFamilies = [
		{ of: (b) => !!b.takesAs,				press: 'takeLamp' },	// a lamp one carries (js/oilLights.js, Takeable): taken down by a long press (c4)
		{ of: (b) => !!( b.snuffsTo || b.relightsTo ),	tap: 'tendLamp' },	// a lamp: a tap lights it or puts it out
		{ of: (b) => !!b.shelf,					tap: 'takeBook' },	// a bookcase (js/dataBlocks.js, shelf)
		{ of: (b) => b.id == 'WEAPON_RACK',		tap: 'takeFromRack' },
		{ of: (b) => !!Containers[b.id],		tap: 'open' },		// a chest, barrel, crate, sack or urn (Containers, js/play.js)
		{ of: (b) => !!b.bones,					tap: 'searchBones' },	// a bone pile, a niche's bones or skull
		{ of: (b) => !!b.reads,					tap: 'read' },
		{ of: (b) => b.memorial,				tap: 'readMemorial' },	// a large memorial's stone (js/play.js, Memorials)		// a stele (js/dataPieces.js, readsOf)
		{ of: (b) => !!b.refines,				tap: 'refine' },	// the saltworks' salt pan (js/dataPieces.js, refines)
		{ of: (b) => b.combs != null,			tap: 'takeComb' },	// a wild hive's block (js/oilLights.js)
		{ of: (b) => !!b.honey,					tap: 'takeHoney' },	// a kept hive's block (js/oilLights.js, KeptHoney)
		{ of: (b) => !!b.door,					tap: 'unlock' },
		{ of: (b) => Activity.forPlayer( b ).length > 0,	tap: 'perform' },	// a bed, a bench... (js/activities.js)
		{ of: burns,							press: 'tendBlock' },	// a vent or oil (a lamp too, if it can't be taken down): lit or put out
	];
	// A place's state, before its block's row (Ken, 7 Dec 2026: a tap in reach finds what's hidden; js/traps.js, tappable).
	let Positions = [
		{ at: (p,h) => !!p.hiddenAt[ p.gridKey( h ) ],	tap: 'reveal' },
		{ at: (p,h) => { if( !p.traps ) throw new Error( 'Commands: no traps: new Traps( world, playerBody, entities, play ) sets play.traps (js/traps.js); index.html and tools/box.js make one after Play' ); return !!p.traps.tappable( h.x, h.y, h.z ); }, tap: 'plug' },
	];
	// A block with no tap of its own (BlockFamilies, its row): gone to.
	let BlockGo = { tap: [ 'climb', 'step', 'leapOnto', 'leapToward' ] };
	// Things, by what they are: any lying about is taken (to the pack: Play.pickUp); a light lying about, pressed long, is
	// lit or put out (Lights, js/play.js). self: what a long press on it does carried, in the hand or the pack (Ken, 18 Dec
	// 2026: "long press in pack: use item on self, like eat food or toggle lantern"); none, a long press there is nothing.
	let ThingKinds = {
		item:	{ tap: 'take' },
		food:	{ tap: 'take', self: { hand: 'eat', pack: 'eatFromPack' } },
		light:	{ tap: 'take', press: 'tendThing', self: { hand: 'tendHeld', pack: 'tendSlot' } },
	};
	let thingKind = (t) => Lights[t.name] ? 'light' : t.name == 'food' ? 'food' : 'item';
	let PressDefault = 0.6;	// s a long press takes, for an act with no hold of its own (genuinely optional: most take this)
	// Entities, by who they are: a mine's dweller (js/organizeMine.js), a townsperson (js/entities.js, person), any
	// other creature (c3: "every creature that isn't a person", a chicken too). A townsperson tapped within TalkReach
	// wakes (rouse) and talks; a creature is struck (strike); a dweller talks if it will (the foreman, a peaceful one).
	let EntityKinds = {
		dweller:	{ tap: [ 'talkMine', 'rouse', 'talk', 'strike' ] },
		person:		{ tap: [ 'rouse', 'talk' ] },
		creature:	{ tap: [ 'strike' ] },
	};
	let entityKind = (m) => m.mine ? 'dweller' : m.person ? 'person' : 'creature';
	let Others = {
		blow:		{ tap: 'parry', use: 'parry' },	// a blow being struck, in Use mode too
		lift:		{ tap: 'press' },
		sun:		{ tap: 'takeSun' },
		nothing:	{ tap: 'leapToward' },
	};
	// What a thing held does in Use mode (Ken, 18 Dec 2026, r10: a command for each use), by its kind (useKind), the acts
	// tried in order till one takes it: own, its row's of Uses (js/play.js), if it has one. A use aimed at entities (salt)
	// first and alone; a thing one hurls (Hurled), thrown; a weapon (js/combat.js, Weapons) strikes, else finds what's hidden,
	// else its own use, else swings at the air; the bare hand does a fixture's activity first; any other its own use, or
	// nothing yet.
	let UseKinds = {
		aimed:	[ 'own' ],
		thrown:	[ 'hurl' ],
		hand:	[ 'performAt', 'strikeWith', 'revealAt', 'swing' ],
		weapon:	[ 'strikeWith', 'revealAt', 'own', 'swing' ],
		tool:	[ 'revealAt', 'own' ],
		other:	[ 'revealAt', 'nothingYet' ],
	};
	let useKind = (t) => t === Hand ? 'hand' : Uses[t.name] && Uses[t.name].entity ? 'aimed' : Hurled[t.name] ? 'thrown' : Weapons[t.name] ? 'weapon' : Uses[t.name] ? 'tool' : 'other';
	let usesOf = (t) => UseKinds[ useKind(t) ].flatMap( a => a != 'own' ? [ a ] : Uses[t.name] ? [ Uses[t.name].act ] : [] );

	// Each block type's gestures, from its row's own (gestures) and its families' (BlockFamilies).
	let stampBlocks = () => {
		BlockType.traverse( (b) => {
			let g = Object.assign( {}, b.gestures || {} );
			for( let f of BlockFamilies ) {
				if( !f.of(b) ) continue;
				for( let k of [ 'tap', 'press' ] ) if( f[k] && !g[k] ) g[k] = f[k];
			}
			b.gestures = Object.keys(g).length ? g : null;
		} );
	};
	// The gestures of a candidate on the ray (Worlds' candidates).
	let gesturesOf = (p,k) => {
		if( k.is == 'thing' ) return ThingKinds[ thingKind( k.thing ) ];
		if( k.is == 'entity' ) return EntityKinds[ entityKind( k.m ) ];
		if( k.is == 'aim' ) return { use: usesOf( p.held || Hand ) };	// Use mode: what's held says (UseKinds)
		if( k.is == 'block' ) {
			let h = k.hit, g = Object.assign( {}, h.block.gestures || {} );
			for( let s of Positions ) if( s.at( p, h ) ) { g.tap = s.tap; break; }
			if( !g.tap ) g.tap = BlockGo.tap;
			return g;
		}
		if( !Others[k.is] ) throw new Error( 'Commands: a candidate is '+k.is+', which has no gestures (Others, js/commands.js)' );
		return Others[k.is];
	};

	// What a world gesture can act on along the ray, nearest first. Each is as Play found them before commands:
	// what blocks the ray (castRay, stopping too at what the gesture's meets says), the thing nearest before it, the
	// sun before that, the entity before all; a blow being struck and a lift's button before everything.
	let Worlds = {
		tap: {
			meets: (b) => !!( b.snuffsTo || b.relightsTo || b.memorial ),	// a lamp or a large memorial, though one walks through it (castRay's meets)
			candidates: (p,ray,pass) => {
				let far = 40, o = ray.o, d = ray.d;
				let hit = castRay( p.world, o, d, far, pass ? null : Worlds.tap.meets );
				let near = p.thingOnRay( o, d, hit ? hit.t : far, gameTime() );
				let sunT = p.sunOnRay( o, d, near ? near.t : hit ? hit.t : far );
				if( !pass ) p.tapName( o, d, hit, near, sunT, far );
				let who = p.entities ? p.entities.onRay( o, d, sunT !== null ? sunT : near ? near.t : hit ? hit.t : far ) : null;	// none with ?entities=0
				let blow = p.entities ? p.entities.blowMet( o, d ) : null;
				let out = [];
				if( blow ) out.push( { is: 'blow', blow: blow } );
				out.push( { is: 'lift', till: who ? who.t : near ? near.t : hit ? hit.t : far } );
				if( who ) out.push( { is: 'entity', m: who.m, t: who.t } );
				if( sunT !== null ) out.push( { is: 'sun', t: sunT } );
				if( near ) out.push( { is: 'thing', thing: near.thing, t: near.t } );
				out.push( hit ? { is: 'block', hit: hit, t: hit.t } : { is: 'nothing' } );
				return out;
			},
		},
		press: {
			meets: (b) => burns(b) || !!b.takesAs,	// a vent's crack, oil, a lamp (castRay's meets)
			none: 'Nothing there to light or put out',
			candidates: (p,ray) => {
				let o = ray.o, d = ray.d;
				let hit = castRay( p.world, o, d, 40, Worlds.press.meets );
				let near = p.thingOnRay( o, d, hit ? hit.t : Reach, gameTime() );
				let out = [];
				if( near ) out.push( { is: 'thing', thing: near.thing, t: near.t } );
				if( hit ) out.push( { is: 'block', hit: hit, t: hit.t } );
				return out;
			},
		},
		use: {
			candidates: (p,ray) => {
				let blow = p.entities ? p.entities.blowMet( ray.o, ray.d ) : null;
				return blow ? [ { is: 'blow', blow: blow }, { is: 'aim' } ] : [ { is: 'aim' } ];
			},
		},
	};

	let Pass = { pass: true };	// an act looked past, out of its reach (far: 'pass')

	let Commands = {
		Acts: Acts,
		BlockFamilies: BlockFamilies,
		ThingKinds: ThingKinds,
		EntityKinds: EntityKinds,
		// Command c done: its verb one a control may run (js/verbs.js), its act's work, and logged (play.verbLog) unless
		// the act declined (false). The last done is play.lastCommand, for the Test Boxes. Returns what the act returns.
		issue(p,c) {
			let a = Acts[c.act];
			if( !a ) throw new Error( 'Commands.issue: no act '+c.act+' (Acts, js/commands.js)' );
			if( c.verb !== a.verb ) throw new Error( 'Commands.issue: act '+c.act+' is verb '+a.verb+', not '+c.verb );
			if( c.who !== 'player' ) throw new Error( 'Commands.issue: '+c.who+' gives a command; only the player does yet' );
			if( !c.subject || !c.object ) throw new Error( 'Commands.issue: '+c.act+' has no '+( c.subject ? 'object' : 'subject' ) );
			let r = a.run( p, c );
			if( r !== false ) {
				if( a.log !== false ) p.logVerb( a.verb, null );
				p.lastCommand = c;
			}
			return r;
		},
		// The act a long press on thing t, carried in where ('hand' or 'pack'), does to oneself (ThingKinds' self), or null.
		selfAct(t,where) {
			let k = ThingKinds[ thingKind(t) ];
			return k.self ? k.self[where] : null;
		},
		// How long a long press that does act takes, s (its hold).
		holdOf(act) {
			if( !Acts[act] ) throw new Error( 'Commands.holdOf: no act '+act+' (Acts, js/commands.js)' );
			return Acts[act].hold || PressDefault;
		},
		// The act a world gesture at screen x,y would try first, without doing it (a long press's ring: Play.pressWorld), or
		// null if nothing there has one. An act that may decline, or is out of reach, is still the one shown.
		preview(p,gesture,x,y) {
			let W = Worlds[gesture], [o,d] = p.rayAt(x,y), ray = { o: o, d: d, x: x, y: y };
			for( let k of W.candidates( p, ray, false ) ) {
				let acts = gesturesOf( p, k )[gesture];
				if( !acts ) continue;
				for( let act of Array.isArray( acts ) ? acts : [ acts ] ) {
					let a = Acts[act], c = Commands.make( p, act, k, { ray: ray } );
					if( a.fits && !a.fits( p, c ) ) continue;
					if( a.far === 'pass' && !( a.within ? a.within( p, c ) : k.t <= a.reach ) ) continue;	// looked past, out of reach
					return act;
				}
			}
			return null;
		},
		// A command for act on object (subject: what's held, or the bare hand, unless the act or more says).
		make(p,act,object,more) {
			let a = Acts[act];
			if( !a ) throw new Error( 'Commands.make: no act '+act+' (Acts, js/commands.js)' );
			return Object.assign( { verb: a.verb, act: act, who: 'player', subject: a.subject ? a.subject(p) : p.held || Hand, object: object, ray: null, ui: null }, more || {} );
		},
		// Act on object, if it applies and is near enough; else what's done out of reach (far). False: declined, the next is tried.
		attempt(p,act,object,ray) {
			let a = Acts[act], c = Commands.make( p, act, object, { ray: ray } );
			if( a.fits && !a.fits( p, c ) ) return false;
			let near = a.within ? a.within( p, c ) : a.reach !== undefined ? object.t <= a.reach : true;
			if( !near ) {
				if( a.far === 'pass' ) return Pass;
				if( a.far && a.far.says ) { p.miss( ray.x, ray.y ); p.notice( a.far.says ); return true; }
				Commands.issue( p, Commands.make( p, a.far, object, { ray: ray } ) );	// a leap toward it: never declines
				return true;
			}
			let r = Commands.issue( p, c );
			return r === false && !a.declines ? true : r;	// only an act that declines lets the next be tried
		},
		// A gesture (tap, press, use: a tap in Use mode) on the world at screen x,y: the nearest candidate with an act for it,
		// its acts in order, till one takes it. A lamp looked past (pass) is cast through, once.
		world(p,gesture,x,y) {
			let [o,d] = p.rayAt(x,y);
			return Commands.worldRay( p, gesture, { o: o, d: d, x: x, y: y } );
		},
		// The same, along ray { o, d, x, y } (a Test Box's own aim).
		worldRay(p,gesture,ray) {
			let W = Worlds[gesture];
			if( !W ) throw new Error( 'Commands.world: no gesture '+gesture+' (Worlds, js/commands.js)' );
			let x = ray.x, y = ray.y;
			let passed = false;
			for( let k of W.candidates( p, ray, false ) ) {
				let acts = gesturesOf( p, k )[gesture];
				if( !acts ) continue;
				let r = Commands.tryActs( p, acts, k, ray );
				if( r === Pass ) {
					if( k.is != 'block' ) continue;	// a thing passed: what's behind it
					passed = true;
					break;
				}
				if( r !== false ) return r;
			}
			if( passed ) {
				for( let k of W.candidates( p, ray, true ) ) {
					let acts = gesturesOf( p, k )[gesture];
					if( !acts ) continue;
					let r = Commands.tryActs( p, acts, k, ray );
					if( r !== false && r !== Pass ) return r;
				}
			}
			if( W.none ) { p.miss( x, y ); p.notice( W.none ); }
			return false;
		},
		tryActs(p,acts,k,ray) {
			for( let act of Array.isArray( acts ) ? acts : [ acts ] ) {
				let r = Commands.attempt( p, act, k, ray );
				if( r !== false ) return r;
			}
			return false;
		},
	};

	// Checked as loaded: every act's verb one a control may run, its far an act or 'pass' or { says }; every act the rows name is one.
	for( let name in Acts ) {
		let a = Acts[name];
		Verbs.controllable( a.verb );
		if( typeof a.run != 'function' ) throw new Error( 'Commands: act '+name+' has no run (Acts, js/commands.js)' );
		if( ( a.reach !== undefined || a.within ) && !( a.far === 'pass' || ( a.far && a.far.says ) || Acts[a.far] ) ) throw new Error( 'Commands: act '+name+' has a reach but its far, '+JSON.stringify( a.far )+', is no act, \'pass\' or { says }' );
	}
	let named = [];
	for( let f of BlockFamilies ) named.push( f.tap, f.press );
	for( let s of Positions ) named.push( s.tap );
	for( let rows of [ ThingKinds, EntityKinds, Others ] ) for( let k in rows ) for( let g in rows[k] ) named = named.concat( g == 'self' ? Object.values( rows[k][g] ) : rows[k][g] );
	for( let g of BlockGo.tap ) named.push( g );
	for( let k in UseKinds ) named = named.concat( UseKinds[k].filter( a => a != 'own' ) );
	for( let name in Uses ) {
		named.push( Uses[name].act );
		let a = Acts[ Uses[name].act ];	// a use on a block, or one aimed at entities (entity: Play's method given the ray)
		if( a && !Uses[name].entity != ( a.run === useOnBlock ) ) throw new Error( 'Commands: Uses.'+name+'.act is '+Uses[name].act+', '+( Uses[name].entity ? 'a use on a block, though the row is aimed at entities (entity)' : 'not a use on a block (useOnBlock)' ) );
	}
	for( let act of named ) if( act && typeof act == 'string' && !Acts[act] ) throw new Error( 'Commands: a row names act '+act+', which isn\'t one of Acts (js/commands.js)' );
	stampBlocks();

	return { Commands: Commands };
});
