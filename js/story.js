Module.add('story',function() {

	// The story: the first layer of the dungeon generator (design.md, 1. Story). It decides what the
	// dungeon is, with no geometry: the beats (rooms and halls) along the main path, the spurs off it,
	// the keys and their locks, and the loop back to the entrance. The layout (design.md, 2) gives
	// them space; nothing here knows about blocks.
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
	// rooms, halls, dressing and blocks have tables of the same name in LayoutPlans (js/layout.js),
	// RoomThemes (js/room.js), DressThemes (js/dress.js) and CarvePalettes (js/carve.js). Numbers are
	// in levels: one level is one unit of height, 3 blocks.
	//
	// purposes: what each room is for (Ken, 30 Nov 2026: the dungeons lacked variety), by its role:
	// entry, climax, key (a spur's end holding a key), treasure (a spur's end holding treasure), or
	// its difficulty. Each is { purpose: weight }; the story picks one per room, not repeating one on
	// the main path while another is left. A purpose's shapes, features and lights are in
	// RoomThemes.<theme>.purposes, its dressing in DressThemes, its blocks in CarvePalettes.
	let StoryPlans = {
		crypt: {
			name:			'crypt',
			pacing:			'EMEH',		// the rooms after the entry, by difficulty (archy.md, Pacing); the last is the climax
			keyLocks:		1,			// each puts a lock on the main path and its key at the end of a spur before it
			treasureSpurs:	0,			// spurs that end in treasure, beyond those holding keys
			descend:		70,			// % chance a hall goes down a level, before the deepest room
			climb:			60,			// % chance a hall climbs a level, after it
			hallRiseMax:	1,			// levels one hall may climb or fall
			shortcutRiseMax:4,			// levels the loop back may climb (a long stair)
			// Fallen into ruin (Ken, 29 Nov 2026): lights out, more cracked stone, rubble along the
			// walls, burial niches broken open. index.html and map.html take ?dilapidated=1.
			dilapidated:	false,
			locks: [					// archy.md, KeyLocks
				{ lock: 'iron gate',			key: 'lever' },
				{ lock: 'locked door',			key: 'iron key' },
				{ lock: 'rubble',				key: 'pickaxe' },
				{ lock: 'jammed door',			key: 'hammer' },
				{ lock: 'secret stone door',	key: 'pull tab' },
			],
			shortcutDoors: [			// opens only from the climax's side
				'barred door, opened from the far side',
				'lever gate, worked from the far side',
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
	// The other themes (Ken, 30 Nov 2026: crypt, sewer, cistern, cave with chambers): as the crypt
	// but for what they say.
	StoryPlans.sewer = Object.assign( {}, StoryPlans.crypt, {
		name:			'sewer',
		pacing:			'EMMEH',
		descend:		50,
		climb:			50,
		locks: [
			{ lock: 'sluice gate',		key: 'gate wheel' },
			{ lock: 'rusted hatch',		key: 'crowbar' },
			{ lock: 'collapsed tunnel',	key: 'pickaxe' },
			{ lock: 'locked grate',		key: 'iron key' },
		],
		shortcutDoors: [ 'grate, unbolted from the far side', 'sluice gate, wound open from the far side' ],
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
		pacing:			'EMRMH',
		descend:		60,
		climb:			60,
		locks: [
			{ lock: 'sluice gate',		key: 'gate wheel' },
			{ lock: 'flooded passage',	key: 'drain lever' },
			{ lock: 'locked door',			key: 'iron key' },
		],
		shortcutDoors: [ 'sluice gate, wound open from the far side', 'barred door, opened from the far side' ],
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
		pacing:			'EMEMH',
		descend:		75,
		climb:			65,
		locks: [
			{ lock: 'rockfall',			key: 'pickaxe' },
			{ lock: 'web-choked passage',	key: 'torch' },
			{ lock: 'narrow squeeze',		key: 'rope' },
		],
		shortcutDoors: [ 'rope ladder, let down from the far side', 'boulder, rolled aside from the far side' ],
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

	// Which purposes table a room draws from (StoryPlans, purposes).
	let purposeRole = (beat) => beat.role == 'entry' ? 'entry' : beat.role == 'climax' ? 'climax'
		: beat.role == 'spurEnd' ? ( beat.holds.some( h => h.startsWith('key:') ) ? 'key' : 'treasure' )
		: beat.difficulty;

	class Story {
		constructor(seed,plan) {
			if( !Number.isInteger(seed) ) {
				throw new Error( 'Story: the seed must be a whole number, not '+seed );
			}
			if( !plan || !plan.name ) {
				throw new Error( 'Story: no plan given (StoryPlans in js/story.js)' );
			}
			this.seed  = seed;
			this.plan  = plan;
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
			this.makeLoopBack();
			this.assignPurposes();
			this.check();
			return this;
		}

		// The entry, then one room per pacing letter, the last the climax. Their levels descend
		// to the deepest room, then climb, ending no deeper than the loop back can climb.
		makeMainPath() {
			let plan = this.plan;
			let pacing = plan.pacing;
			if( !/^[EMHR]+$/.test(pacing) || pacing[pacing.length-1] != 'H' ) {
				throw new Error( 'StoryPlans.'+plan.name+'.pacing "'+pacing+'": letters E, M, H, R, and the last, the climax, must be H' );
			}
			let halls = pacing.length;
			// The deepest room: in the later half, before the climax.
			let deepest = Math.min( halls-1, Math.ceil(halls/2) + this.rand.intRange(0, Math.max(1,Math.floor(halls/2))) );
			// Never deeper than the climbing halls after the deepest room, plus the loop back, can
			// bring back up to the entrance.
			let deepestAllowed = -( plan.shortcutRiseMax + plan.hallRiseMax * (halls-deepest) );
			let rise = [];
			let down = 0;
			for( let h=0 ; h<halls ; ++h ) {
				let r = this.rng('rise',h);
				if( h < deepest ) {
					rise[h] = r.chance100(plan.descend) && down-1 >= deepestAllowed ? -1 : 0;
					down += rise[h];
				}
				else {
					rise[h] = r.chance100(plan.climb) ? 1 : 0;
				}
			}
			if( deepest > 0 && down == 0 ) {
				rise[0] = -1;	// a crypt goes down: at least one hall descends
			}
			// Climb as needed so the climax ends within the loop back's reach of the entrance.
			let level = rise.reduce( (sum,r) => sum+r, 0 );
			for( let h=halls-1 ; h>=deepest && -level > plan.shortcutRiseMax ; --h ) {
				if( rise[h] < plan.hallRiseMax ) {
					level += plan.hallRiseMax - rise[h];
					rise[h] = plan.hallRiseMax;
				}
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

		// After the climax, a one-way hall back to the entry: its door opens only from the climax's
		// side, so it is a reward for finishing, never a way around (design.md, The loop back).
		makeLoopBack() {
			let r = this.rng('loopBack');
			let doorKind = this.plan.shortcutDoors[ r.intRange(0,this.plan.shortcutDoors.length) ];
			let hall = this.addBeat( { id: 'HB', kind: 'hall', role: 'loopBack', rise: this.entry.level - this.climax.level, door: doorKind } );
			this.addDoor( this.climax, hall );
			this.addDoor( hall, this.entry, { oneWay: true } );
			this.loopBack = hall;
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
				let max = hall.role == 'loopBack' ? plan.shortcutRiseMax : plan.hallRiseMax;
				if( Math.abs(rise) > max ) problems.push( 'hall '+hall.id+' rises '+rise+' levels; at most '+max );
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
			let walk = (start,useLoopBack) => {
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
						if( !useLoopBack && (door.a == this.loopBack.id || door.b == this.loopBack.id) ) continue;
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
			let play = walk( this.entry.id, true );
			for( let beat of this.beats ) {
				if( !play.reached[beat.id] ) problems.push( beat.id+' ('+beat.kind+') can\'t be reached from the entrance' );
			}
			// The climax is reached without the loop back, and the loop back then leads home.
			let noShortcut = walk( this.entry.id, false );
			if( !noShortcut.reached[this.climax.id] ) problems.push( 'the climax '+this.climax.id+' can\'t be reached from the entrance without the loop back' );
			let home = walk( this.climax.id, true );
			if( !home.reached[this.entry.id] ) problems.push( 'the loop back doesn\'t lead from the climax '+this.climax.id+' to the entrance' );
			// The loop back can't be entered from the entry's side.
			let fromEntry = this.doors.find( d => d.b == this.entry.id && d.a == this.loopBack.id );
			if( !fromEntry || !fromEntry.oneWay ) problems.push( 'the loop back\'s door into the entry must open only from the far side' );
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
			lines.push( this.plan.name+' dungeon, seed '+this.seed+': '+this.mainRooms.length+' rooms on the main path, '+this.spurCount+' spur'+(this.spurCount==1?'':'s')+', '+this.keyLocks.length+' lock'+(this.keyLocks.length==1?'':'s')+', a loop back' );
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
			let hb = this.loopBack;
			lines.push( '  '+hb.id.padEnd(3)+' loop back, '+riseWords(hb.rise)+', to '+this.entry.id+' through a '+hb.door );
			lines.push( '  checked: '+this.checked.beats+' beats, all reached; every key before its lock; the climax without the loop back; the loop back home' );
			return lines.join('\n');
		}
	}

	return {
		Story: Story,
		StoryPlans: StoryPlans,
		purposeRole: purposeRole,
	}
});
