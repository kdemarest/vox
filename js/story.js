Module.add('story',function() {

	// The story: the first layer of the dungeon generator (design.md, 1. Story). It decides what the
	// dungeon is, with no geometry: the beats (rooms and halls) along the main path, the spurs off it,
	// the keys and their locks, and the way home: a spur off the climax to a room whose teleporter
	// takes one back to the entrance. The layout (design.md, 2) gives them space; nothing here knows
	// about blocks.
	//
	//   let story = new Story( seed, StoryPlans.crypt ).build();	// checks itself; throws if broken
	//   console.log( story.text() );
	//
	// node tools/story.js [seed ...] prints them.

	// One integer from several (the dungeon's seed and a beat's id), well mixed, for seeding a
	// beat's own random generator: each beat draws from its own, so changing one beat's rolls
	// never reshuffles another's (design.md, Rules).
	let mixSeed = (...parts) => {
		let h = 0x811c9dc5;
		for( let part of parts ) {
			let s = String(part);
			for( let i=0 ; i<s.length ; ++i ) {
				h = Math.imul( h ^ s.charCodeAt(i), 0x01000193 );
			}
			h = Math.imul( h ^ (h>>>15), 0x2c1b3c6d );
			h ^= h>>>12;
		}
		return (h>>>0) % 2147483646 + 1;
	};

	let rng = (...parts) => {
		let g = new Random.PseudoGenerator();
		g.seed( mixSeed(...parts) );
		return g;
	};

	// What a dungeon is made of. Each plan is a kind of dungeon, a theme (design.md, Themes): its
	// rooms, halls, dressing and blocks have tables of the same name in LayoutPlans (js/bluLayout.js),
	// RoomThemes (js/room.js), DressThemes (js/dress.js) and CarvePalettes (js/carve.js). Heights are
	// in levels, the story's steps up and down: a room's floor stands StoryLevel blocks a level (feet).
	//
	// purposes: what each room is for (Ken, 30 Nov 2026: the dungeons lacked variety), by its role:
	// entry, climax, key (a spur's end holding a key), treasure (a spur's end holding treasure), home
	// (the climax's spur's end, holding the teleporter home: always a foyer, set for every theme
	// below, HomePurposes), or its difficulty. Each is { purpose: weight }; the story picks one per room, not repeating one on
	// the main path while another is left. This is the theme's recipe: what each purpose is (its
	// shapes, features, lights and dressing) is the one Purposes table's (js/purposes.js), its blocks in CarvePalettes.
	let StoryLevel = 3;	// blocks between one story level's floor and the next (beat.feet)

	let StoryPlans = {
		crypt: {
			name:			'crypt',
			called:			'the crypt',	// what a gate's notice calls it (js/areas.js, throughGate); each plan says its own
			organizer:		'blu',		// what lays it out (js/compose.js, Organizers): the blu's rooms and halls; the mines are dug (js/organizeMine.js)
			pacing:			'EMEH',		// the rooms after the entry, by difficulty (archy.md, Pacing); the last is the climax
			keyLocks:		1,			// each puts a lock on the main path and its key at the end of a spur before it
			treasureSpurs:	0,			// spurs that end in treasure, beyond those holding keys
			descend:		70,			// % chance a hall goes down a level, before the deepest room
			climb:			60,			// % chance a hall climbs a level, after it
			hallRiseMax:	1,			// levels one hall may climb or fall
			// Fallen into ruin (Ken, 29 Nov 2026): lights out, more cracked stone, rubble along the
			// walls, burial niches broken open. index.html and map.html take ?dilapidated=1.
			dilapidated:	false,
			// Who built it and who dwell in it now (Styles, js/purposes.js; Ken, 9 Dec 2026, d3: "mines
			// dwarven-built, the rest human-built"): their blocks, rooms, stairs and doors over the theme's.
			builders:		'human',
			dwellers:		'human',
			// How many traps (Ken, 2 Dec 2026, t14: "themes can specify traps none, low (10%), medium
			// (30%) or high (70%)"): null, each trap kind's own rates (js/traps.js, Traps.chance).
			// index.html takes ?traps=, and tools/layout.js --traps.
			traps:			null,
			locks: [					// archy.md, KeyLocks
				{ lock: 'iron gate',			key: 'lever' },
				{ lock: 'locked door',			key: 'iron key' },
				{ lock: 'rubble',				key: 'pickaxe' },
				{ lock: 'jammed door',			key: 'hammer' },
				// No secret stone door (Ken, 7 Dec 2026: "remove the secret door tab from the game"): it was
				// only a lock's name, a locked door like the rest, its pull tab a tool beside the key.
			],
			purposes: {
				entry:		{ vestibule: 1 },
				E:			{ ossuary: 3, guardroom: 2, library: 1, barracks: 1 },
				M:			{ ossuary: 2, guardroom: 2, library: 2, barracks: 2, shrine: 1 },
				R:			{ treasury: 2, shrine: 1 },
				H:			{ guardroom: 1, ossuary: 1, shrine: 1 },
				climax:		{ tomb: 1 },
				key:		{ shrine: 1, ossuary: 1, library: 1 },
				treasure:	{ treasury: 1 },
			},
		},
	};
	// The other themes (Ken, 30 Nov 2026: crypt, sewer, cistern, cave with chambers; 2 Dec 2026: mines): as the crypt
	// but for what they say.
	StoryPlans.sewer = Object.assign( {}, StoryPlans.crypt, {
		name:			'sewer',
		called:			'the sewer',
		// Flooded, by chance (Ken, 11 Dec 2026): its lower rooms and halls under water at one level, knee or
		// chest deep, never up to the entry's floor; air dug up into the ceilings where water is far from it
		// (js/organizers.js, flood; the Finish's flood step, js/carve.js, Carving.flood).
		flood:			{ chance: 40, under: 40, depths: { knee: 2, chest: 1 } },
		pacing:			'EMMEH',
		descend:		50,
		climb:			50,
		locks: [
			{ lock: 'sluice gate',		key: 'gate wheel' },
			{ lock: 'rusted hatch',		key: 'crowbar' },
			{ lock: 'collapsed tunnel',	key: 'pickaxe' },
			{ lock: 'locked grate',		key: 'iron key' },
		],
		purposes: {
			entry:		{ outfall: 1 },
			E:			{ junction: 3, storeroom: 1, 'rat nest': 2 },
			M:			{ junction: 2, sluice: 2, 'rat nest': 2, 'smugglers\' den': 1 },
			R:			{ 'smugglers\' den': 1, storeroom: 1 },
			H:			{ sluice: 1, 'rat nest': 1 },
			climax:		{ lair: 1 },
			key:		{ sluice: 1, storeroom: 1 },
			treasure:	{ 'smugglers\' den': 1 },
		},
	} );
	StoryPlans.cistern = Object.assign( {}, StoryPlans.crypt, {
		name:			'cistern',
		called:			'the cistern',
		// Flooded, by chance (Ken, 11 Dec 2026): its lower rooms and halls under water at one level, knee or
		// chest deep, never up to the entry's floor; air dug up into the ceilings where water is far from it
		// (js/organizers.js, flood; the Finish's flood step, js/carve.js, Carving.flood).
		flood:			{ chance: 70, under: 60, depths: { knee: 1, chest: 2 } },
		pacing:			'EMRMH',
		descend:		60,
		climb:			60,
		locks: [
			{ lock: 'sluice gate',		key: 'gate wheel' },
			{ lock: 'flooded passage',	key: 'drain lever' },
			{ lock: 'locked door',			key: 'iron key' },
		],
		purposes: {
			entry:		{ gatehouse: 1 },
			E:			{ reservoir: 2, 'pump room': 2, 'filter beds': 1 },
			M:			{ reservoir: 3, 'pump room': 1, 'filter beds': 2, shrine: 1 },
			R:			{ storeroom: 1, shrine: 1 },
			H:			{ reservoir: 1 },
			climax:		{ 'drowned hall': 1 },
			key:		{ 'pump room': 1, shrine: 1 },
			treasure:	{ storeroom: 1 },
		},
	} );
	StoryPlans.cave = Object.assign( {}, StoryPlans.crypt, {
		name:			'cave',
		called:			'the cave',
		// Flooded, by chance (Ken, 11 Dec 2026): its lower rooms and halls under water at one level, knee or
		// chest deep, never up to the entry's floor; air dug up into the ceilings where water is far from it
		// (js/organizers.js, flood; the Finish's flood step, js/carve.js, Carving.flood).
		flood:			{ chance: 25, under: 40, depths: { knee: 2, chest: 1 } },
		// Sealed chambers behind a hall's wall, of water and of marsh gas, dug into by chance (Ken, 11 Dec
		// 2026: every plain block digs; the Finish's chambers step, js/carve.js, sealChambers): for every 4 halls.
		chambers:		{ kinds: { water: [0,1], gas: [0,1] }, size: { w: [3,5], d: [3,5], h: [2,3] }, rock: 1, halls: 4 },
		pacing:			'EMEMH',
		descend:		75,
		climb:			65,
		locks: [
			{ lock: 'rockfall',			key: 'pickaxe' },
			{ lock: 'web-choked passage',	key: 'torch' },
			{ lock: 'narrow squeeze',		key: 'rope' },
		],
		purposes: {
			entry:		{ mouth: 1 },
			E:			{ grotto: 3, 'mushroom garden': 2, 'bat roost': 1 },
			M:			{ grotto: 2, 'mushroom garden': 1, 'bat roost': 2, camp: 1, chasm: 2 },
			R:			{ 'ore vein': 1, camp: 1 },
			H:			{ chasm: 1, grotto: 1 },
			climax:		{ den: 1 },
			key:		{ camp: 1, grotto: 1 },
			treasure:	{ 'ore vein': 1 },
		},
	} );
	// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
	// worked."): galleries cut by people, going deep, shored up with timber.
	// Since 10 Dec 2026 the Deep Halls (Ken: "I like the dwarven built mine as a kind of dungeon, but it
	// doesnt much resemble a mine"; then "preserve the current mines as something else"): the mines
	// are dug by js/organizeMine.js (StoryPlans.mines, below).
	StoryPlans.deephall = Object.assign( {}, StoryPlans.crypt, {
		name:			'deephall',
		called:			'the Deep Halls',
		// Flooded, by chance (Ken, 11 Dec 2026): its lower rooms and halls under water at one level, knee or
		// chest deep, never up to the entry's floor; air dug up into the ceilings where water is far from it
		// (js/organizers.js, flood; the Finish's flood step, js/carve.js, Carving.flood).
		flood:			{ chance: 15, under: 30, depths: { knee: 1, chest: 1 } },
		builders:		'dwarven',	// cut true in stone; kobolds and goblins dig in it now
		pacing:			'EMEMH',
		descend:		80,
		climb:			55,
		locks: [
			{ lock: 'rockfall',			key: 'pickaxe' },
			{ lock: 'boarded drift',	key: 'crowbar' },
			{ lock: 'locked door',		key: 'iron key' },
		],
		purposes: {
			entry:		{ adit: 1 },
			E:			{ gallery: 3, 'tool store': 1, 'ore face': 2 },
			M:			{ gallery: 2, 'ore face': 2, 'winch room': 2, 'miners\' bunks': 1 },
			R:			{ 'ore face': 1, 'tool store': 1 },
			H:			{ 'winch room': 1, gallery: 1 },
			climax:		{ 'deep working': 1 },
			key:		{ 'tool store': 1, 'miners\' bunks': 1 },
			treasure:	{ 'ore face': 1 },
		},
	} );
	// The mines (Ken, 9–10 Dec 2026: "a mine would dig through all kinds of rock ... narrower one by or two
	// by corridors"; "redo mines as a series of fairly small rooms, which will basically be the intersections
	// or storage rooms in the mine, and then always with plenty of short branches"): dug by js/organizeMine.js,
	// not laid out by the blu. Its story gives the rooms their roles and purposes and the entry its id; it
	// has no locks, since a pickaxe goes round any lock in a mine. gateState: the state a town's mine gate
	// leads to (Ken, 10 Dec 2026, d2: "yes for now": a town's own mine is a working one).
	StoryPlans.mines = Object.assign( {}, StoryPlans.crypt, {
		name:			'mines',
		called:			'the mines',
		organizer:		'mine',
		gateState:		'working',
		pacing:			'EMEMH',
		keyLocks:		0,
		treasureSpurs:	2,
		locks:			[],
		purposes: {
			entry:		{ adit: 1 },
			E:			{ gallery: 2, 'tool store': 1, 'ore face': 2 },
			M:			{ gallery: 1, 'ore face': 2, 'winch room': 1, 'miners\' bunks': 1 },
			R:			{ 'ore face': 1, 'tool store': 1 },
			H:			{ 'winch room': 1, 'deep working': 1 },
			climax:		{ 'deep working': 1 },
			key:		{ 'tool store': 1 },
			treasure:	{ 'tool store': 1, 'ore face': 1 },
		},
	} );
	// The way home's room is a foyer in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."): a
	// modest, tidy entrance hall (RoomThemes and DressThemes, foyer), not a per-theme pick.
	let HomePurposes = { foyer: 1 };
	for( let name in StoryPlans ) StoryPlans[name].purposes.home = HomePurposes;

	// Which purposes table a room draws from (StoryPlans, purposes).
	let purposeRole = (beat) => beat.role == 'entry' ? 'entry' : beat.role == 'climax' ? 'climax'
		: beat.role == 'spurEnd' ? ( beat.holds.includes('way home') ? 'home' : beat.holds.some( h => h.startsWith('key:') ) ? 'key' : 'treasure' )
		: beat.difficulty;

	class Story {
		// tables: the area's (js/tables.js, Tables.forArea), carried for all that builds from the story (the
		// layout's rooms, their dressing).
		constructor(seed,plan,tables) {
			if( !Number.isInteger(seed) ) {
				throw new Error( 'Story: the seed must be a whole number, not '+seed );
			}
			if( !plan || !plan.name ) {
				throw new Error( 'Story: no plan given (StoryPlans in js/story.js)' );
			}
			if( !tables || !tables.purposes || !tables.conditions ) throw new Error( 'Story: no area tables (js/tables.js, Tables.forArea: its level, its updates)' );
			this.seed  = seed;
			this.plan  = plan;
			this.tables = tables;
			this.beats = [];		// rooms and halls
			this.doors = [];		// { a, b, oneWay, lock }: a beat to a beat; a one-way door passes only a → b
			this.byId  = {};
			this.rand  = rng( seed, plan.name, 'story' );	// the story's own choices
		}

		addBeat(beat) {
			if( this.byId[beat.id] ) {
				throw new Error( 'Story: two beats are named '+beat.id );
			}
			beat.seed = mixSeed( this.seed, this.plan.name, beat.id );
			beat.holds = beat.holds || [];
			if( beat.kind == 'room' ) {
				if( !Number.isInteger( beat.level ) ) throw new Error( 'Story: room '+beat.id+' has no level' );
				beat.feet = beat.level * StoryLevel;	// its floor in blocks, where the layout puts it
			}
			this.beats.push(beat);
			this.byId[beat.id] = beat;
			return beat;
		}

		addDoor(a,b,extra={}) {
			let door = Object.assign( { a: a.id, b: b.id, oneWay: false, lock: null }, extra );
			this.doors.push(door);
			return door;
		}

		// A hall between two rooms: room a → hall → room b.
		connect(a,b,hallId,extra={}) {
			let hall = this.addBeat( Object.assign( { id: hallId, kind: 'hall', rise: b.level - a.level }, extra ) );
			this.addDoor( a, hall );
			this.addDoor( hall, b );
			return hall;
		}

		get mainRooms() {
			return this.main.filter( beat => beat.kind == 'room' );
		}

		build() {
			this.makeMainPath();
			this.makeKeyLocks();
			this.makeTreasureSpurs();
			this.makeHomeSpur();
			this.assignPurposes();
			this.check();
			return this;
		}

		// The entry, then one room per pacing letter, the last the climax. Their levels descend
		// to the deepest room, then may climb. The climax may end as deep as the halls take it: no
		// limit since the loop back went (Ken, 3 Dec 2026, l2: "sure", drop it).
		makeMainPath() {
			let plan = this.plan;
			let pacing = plan.pacing;
			if( !/^[EMHR]+$/.test(pacing) || pacing[pacing.length-1] != 'H' ) {
				throw new Error( 'StoryPlans.'+plan.name+'.pacing "'+pacing+'": letters E, M, H, R, and the last, the climax, must be H' );
			}
			let halls = pacing.length;
			// The deepest room: in the later half, before the climax.
			let deepest = Math.min( halls-1, Math.ceil(halls/2) + this.rand.intRange(0, Math.max(1,Math.floor(halls/2))) );
			let rise = [];
			let down = 0;
			for( let h=0 ; h<halls ; ++h ) {
				let r = this.rng('rise',h);
				if( h < deepest ) {
					rise[h] = r.chance100(plan.descend) ? -1 : 0;
					down += rise[h];
				}
				else {
					rise[h] = r.chance100(plan.climb) ? 1 : 0;
				}
			}
			if( deepest > 0 && down == 0 ) {
				rise[0] = -1;	// a crypt goes down: at least one hall descends
			}
			this.main = [];
			let room = this.addBeat( { id: 'R0', kind: 'room', role: 'entry', difficulty: null, level: 0, holds: ['entrance'] } );
			this.entry = room;
			this.main.push(room);
			for( let i=0 ; i<halls ; ++i ) {
				let isClimax = i == halls-1;
				let next = this.addBeat( {
					id:			'R'+(i+1),
					kind:		'room',
					role:		isClimax ? 'climax' : 'main',
					difficulty:	pacing[i],
					level:		room.level + rise[i],
					holds:		isClimax ? ['focus','treasure'] : pacing[i]=='R' ? ['treasure'] : [],
				} );
				let hall = this.connect( room, next, 'H'+i, { role: 'main' } );
				this.main.push( hall, next );
				room = next;
			}
			this.climax = room;
		}

		rng(...parts) {
			return rng( this.seed, this.plan.name, ...parts );
		}

		// A spur: from a room, a hall to a dead-end room holding what (archy.md, Spurs).
		makeSpur(from,index,holds) {
			let r = this.rng('spur',index);
			let rise = r.intRange( -this.plan.hallRiseMax, this.plan.hallRiseMax+1 );
			let end = this.addBeat( { id: 'S'+index, kind: 'room', role: 'spurEnd', difficulty: null, level: from.level + rise, holds: holds } );
			let hall = this.connect( from, end, 'SH'+index, { role: 'spur' } );
			return { hall: hall, end: end };
		}

		// Each key-lock: a lock on a main-path hall's far door, and its key at the end of a spur
		// from a room before it. Locks go on different halls, after the entry's.
		makeKeyLocks() {
			let plan = this.plan;
			let mainHalls = this.main.filter( beat => beat.kind == 'hall' );
			let candidates = mainHalls.slice(1);	// not the entry's own hall: its key would have nowhere to be
			if( plan.keyLocks > candidates.length ) {
				throw new Error( 'StoryPlans.'+plan.name+': '+plan.keyLocks+' key-locks need that many main halls after the first; pacing "'+plan.pacing+'" has '+candidates.length );
			}
			Array.shuffle( candidates, this.rand );
			let locks = Array.shuffle( plan.locks.slice(), this.rand );
			this.spurCount = 0;
			this.keyLocks = [];
			for( let k=0 ; k<plan.keyLocks ; ++k ) {
				let hall = candidates[k];
				let kind = locks[k % locks.length];
				let hallIndex = this.main.indexOf(hall);
				// The key's spur leaves from a room before the lock: one of the main rooms up to the hall.
				let before = this.main.slice(0,hallIndex).filter( beat => beat.kind == 'room' );
				let from = before[ this.rand.intRange(0,before.length) ];
				let lockId = 'L'+k;
				let spur = this.makeSpur( from, this.spurCount++, ['key:'+lockId] );
				let door = this.doors.find( d => d.a == hall.id && d.b == this.main[hallIndex+1].id );
				door.lock = { id: lockId, lock: kind.lock, key: kind.key };
				hall.lock = lockId;
				this.keyLocks.push( { id: lockId, lock: kind.lock, key: kind.key, hall: hall.id, keyIn: spur.end.id } );
			}
		}

		makeTreasureSpurs() {
			let rooms = this.mainRooms.filter( room => room.role != 'climax' );
			for( let t=0 ; t<this.plan.treasureSpurs ; ++t ) {
				let from = rooms[ this.rand.intRange(0,rooms.length) ];
				this.makeSpur( from, this.spurCount++, ['treasure'] );
			}
		}

		// After the climax, the way home (Ken, 2 Dec 2026, o8: "skip that loop back. it is nothing but
		// trouble. make a spur room off the climax with a purple teleporter in a faux doorway"): a
		// spur off the climax to a small room holding the teleporter, which takes one back to the
		// entrance (design.md, The way home; js/carve.js, homeDoor). It is a reward for finishing:
		// it starts at the climax, so it is never a way around. Its room is a foyer (HomePurposes).
		makeHomeSpur() {
			this.home = this.makeSpur( this.climax, this.spurCount++, ['way home'] );
		}

		// What each room is for: drawn from the plan's purposes for its role, by the room's own
		// generator; on the main path, not one already used while another is left.
		assignPurposes() {
			let used = {};
			for( let beat of this.mainRooms.concat( this.beats.filter( b => b.kind == 'room' && b.role == 'spurEnd' ) ) ) {
				let role = purposeRole(beat);
				let table = this.plan.purposes[role];
				if( !table ) throw new Error( 'StoryPlans.'+this.plan.name+'.purposes has nothing for '+role+' (room '+beat.id+')' );
				let fresh = {};
				for( let p in table ) if( !used[p] || beat.role == 'spurEnd' ) fresh[p] = table[p];
				let from = Object.keys(fresh).length ? fresh : table;
				let r = this.rng( 'purpose', beat.id );
				let total = 0;
				for( let p in from ) total += from[p];
				let roll = r.floatRange( 0, total );
				beat.purpose = Object.keys(from).find( p => (roll -= from[p]) < 0 ) || Object.keys(from).pop();	// the last if rounding leaves a sliver
				if( beat.role != 'spurEnd' ) used[beat.purpose] = true;
			}
		}

		// Checks the story on its own terms, trusting nothing the builder meant to do. Throws, naming
		// every problem, if the dungeon can't be finished as told.
		check() {
			let problems = [];
			let plan = this.plan;
			let roomsNext = {};
			for( let door of this.doors ) {
				for( let id of [door.a,door.b] ) {
					if( !this.byId[id] ) problems.push( 'a door leads to '+id+', which is no beat' );
				}
			}
			// Levels: each hall's rise is the difference between its rooms, within its limit.
			for( let hall of this.beats.filter( b => b.kind == 'hall' ) ) {
				let ends = this.doors.filter( d => d.a == hall.id || d.b == hall.id ).map( d => d.a == hall.id ? d.b : d.a );
				if( ends.length != 2 ) {
					problems.push( 'hall '+hall.id+' has '+ends.length+' doors, not 2' );
					continue;
				}
				let [from,to] = ends.map( id => this.byId[id] );
				let rise = to.level - from.level;
				if( rise != hall.rise ) problems.push( 'hall '+hall.id+' says it rises '+hall.rise+' but joins level '+from.level+' to '+to.level );
				if( Math.abs(rise) > plan.hallRiseMax ) problems.push( 'hall '+hall.id+' rises '+rise+' levels; at most '+plan.hallRiseMax );
			}
			// Every room has a purpose its role allows.
			for( let beat of this.beats.filter( b => b.kind == 'room' ) ) {
				let table = plan.purposes[purposeRole(beat)];
				if( !beat.purpose ) problems.push( 'room '+beat.id+' has no purpose' );
				else if( !table || !table[beat.purpose] ) problems.push( 'room '+beat.id+' is a '+beat.purpose+', which StoryPlans.'+plan.name+'.purposes.'+purposeRole(beat)+' doesn\'t offer' );
			}
			// Every lock has one key, in a room, and every key one lock.
			let keys = {};
			for( let beat of this.beats ) {
				for( let h of beat.holds ) {
					if( h.startsWith('key:') ) {
						let lockId = h.slice(4);
						if( keys[lockId] ) problems.push( 'two keys for '+lockId+': in '+keys[lockId]+' and '+beat.id );
						keys[lockId] = beat.id;
					}
				}
			}
			let locked = this.doors.filter( d => d.lock );
			for( let door of locked ) {
				if( !keys[door.lock.id] ) problems.push( 'the '+door.lock.lock+' ('+door.lock.id+') on '+door.a+' → '+door.b+' has no key anywhere' );
			}
			for( let lockId in keys ) {
				if( !locked.find( d => d.lock.id == lockId ) ) problems.push( 'the key in '+keys[lockId]+' opens '+lockId+', which locks nothing' );
			}
			// Play it: from the entrance, go wherever doors allow, picking up keys, until nothing new
			// opens. Every beat must be reached, the climax among them.
			let walk = (start) => {
				let held = {};
				let reached = { [start]: true };
				let order = [start];
				let grew = true;
				while( grew ) {
					grew = false;
					for( let id in reached ) {
						for( let h of this.byId[id].holds ) {
							if( h.startsWith('key:') ) held[h.slice(4)] = true;
						}
					}
					for( let door of this.doors ) {
						if( door.lock && !held[door.lock.id] ) continue;
						let pairs = door.oneWay ? [[door.a,door.b]] : [[door.a,door.b],[door.b,door.a]];
						for( let [from,to] of pairs ) {
							if( reached[from] && !reached[to] ) {
								reached[to] = true;
								order.push(to);
								grew = true;
							}
						}
					}
				}
				return { reached: reached, order: order };
			};
			let play = walk( this.entry.id );
			for( let beat of this.beats ) {
				if( !play.reached[beat.id] ) problems.push( beat.id+' ('+beat.kind+') can\'t be reached from the entrance' );
			}
			// The way home: one room holds it, at the end of a spur that leaves the climax.
			let homes = this.beats.filter( b => b.holds.includes('way home') );
			if( homes.length != 1 ) problems.push( homes.length+' rooms hold the way home ('+homes.map( b => b.id ).join(', ')+'), not 1' );
			for( let end of homes ) {
				let hall = this.doors.filter( d => d.b == end.id ).map( d => this.byId[d.a] )[0];
				let from = hall && this.doors.find( d => d.b == hall.id );
				if( end.role != 'spurEnd' || !hall || hall.role != 'spur' || !from || from.a != this.climax.id ) problems.push( 'the way home in '+end.id+' isn\'t at the end of a spur off the climax '+this.climax.id );
			}
			// Each key is reached before its lock is passed: the walk above only crosses a lock once
			// its key is held, so reaching everything shows it. Record the order for the text.
			this.playOrder = play.order;
			if( problems.length ) {
				throw new Error( 'Story '+plan.name+' seed '+this.seed+' is broken:\n  '+problems.join('\n  ') );
			}
			this.checked = { beats: this.beats.length, keyLocks: locked.length };
			return this;
		}

		// The story as text: the main path top to bottom, spurs indented under their rooms.
		text() {
			let lines = [];
			let lv = (n) => (n>0?'+':'')+n;
			let riseWords = (r) => r==0 ? 'level' : r>0 ? 'up '+r : 'down '+(-r);
			let roomLine = (room,indent) => {
				let what = room.role=='entry' ? 'entry' : room.role=='climax' ? 'climax' : room.role=='spurEnd' ? 'spur end' : 'room';
				let diff = room.difficulty ? ' '+room.difficulty : '';
				let holds = room.holds.length ? '  holds '+room.holds.map( h => h.startsWith('key:') ? this.keyLocks.find( k => k.id==h.slice(4) ).key+' (opens '+h.slice(4)+')' : h ).join(', ') : '';
				return indent+room.id.padEnd(3)+' '+(what+diff).padEnd(10)+' '+room.purpose.padEnd(16)+' level '+lv(room.level).padEnd(3)+holds;
			};
			lines.push( this.plan.name+' dungeon, seed '+this.seed+': '+this.mainRooms.length+' rooms on the main path, '+this.spurCount+' spur'+(this.spurCount==1?'':'s')+', '+this.keyLocks.length+' lock'+(this.keyLocks.length==1?'':'s')+', home by '+this.home.end.id+'\'s teleporter' );
			for( let beat of this.main ) {
				if( beat.kind == 'room' ) {
					lines.push( roomLine(beat,'  ') );
					for( let door of this.doors.filter( d => d.a == beat.id ) ) {
						let hall = this.byId[door.b];
						if( hall.role != 'spur' ) continue;
						let end = this.byId[ this.doors.find( d => d.a == hall.id ).b ];
						lines.push( '  |  spur '+hall.id+', '+riseWords(hall.rise) );
						lines.push( roomLine(end,'  |    ') );
					}
				}
				else {
					let lock = beat.lock ? '  then '+this.keyLocks.find( k => k.id==beat.lock ).lock+' ('+beat.lock+')' : '';
					lines.push( '  '+beat.id.padEnd(3)+' hall, '+riseWords(beat.rise)+lock );
				}
			}
			lines.push( '  checked: '+this.checked.beats+' beats, all reached; every key before its lock; the way home at the end of a spur off the climax' );
			return lines.join('\n');
		}
	}

	return {
		Story: Story,
		StoryPlans: StoryPlans,
		purposeRole: purposeRole,
		mixSeed: mixSeed,	// the blueprint's chances too (js/massive.js)
	}
});
