Module.add('activities',function() {

	// Activities (Ken, 13 Dec 2026: "an Activity is an action a Creature can do ... many activities can be performed by the
	// player, such as stirring a pot or making an item"; "a placeholder activity always make the doer kind of bounce up
	// and down so it's easy to see if they're doing something. the floating word is also beautiful"; design.md, the
	// placeholder plan, S3; manuals/activities.md). An activity is what one does somewhere for a while: sleeping in a
	// bed, eating at a table, stirring a pot. It is not a mode (js/entities.js, Modes: guard, wander, patrol, follow,
	// goTo, routine), which is how one goes about; the routine mode is the one that does activities, by the hour.
	//
	// A row of Activities:
	//   text     what it is in words, as community's log says it ('sleeping')
	//   word     the word that floats over the doer while they do it (Look); text if left out
	//   at       the affordance a fixture must offer to be done at (a block's or piece's affords: js/dataBlocks.js,
	//            js/dataPieces.js), or null: anywhere at its place
	//   who      who can do it: 'folk' (an entity of a folk kind, js/entities.js, Senses folk), 'creature' (any entity,
	//            by its own wish: a rat eating what it found, a bear asleep) and 'player' (by hand, in Use mode, at a
	//            fixture that affords it: js/play.js, perform)
	//   seconds  how long one turn of it takes, done by the player (the routine's last the hour they're given)
	//   needs    the things the doer must carry to do it (names, js/play.js Things): none yet
	//   does     the verbs it runs as the player's turn ends (js/verbs.js), each { verb, args }; an arg { untilHour: h }
	//            is the hours from now to the clock's next h:00 (sleep's wait till morning: Ken, 13 Dec 2026, d3)
	//   look     how the doer shows it: { bob, hz } (Look: a bounce and the floating word; a sleeper's slow breath)
	//   from     'community' (Routine.activityHash, community/routine.js) or 'vox'
	// How an entity does it (the unified activity, Ken, 13 Dec 2026, d1: "any entity basically can have a mode and an
	// activity"; js/entities.js, Entities.begin and end, m.doing):
	//   pose     'stand', 'lie' (on its side; on the fixture it's done at, if any) or 'hold' (what it does it with over
	//            its head, spinning: a creature's meal)
	//   busy     true: it stays where it is, strikes at no one, and minds nothing else (eating, sleeping)
	//   alert    { notice, sight, hear }: notice, the blocks within which it still notices one (null: as ever); sight and
	//            hear, shares of its kind's own while doing it (Senses)
	//   wakes    what breaks it off before its end: 'blow' (it's harmed), 'noise' (it hears one), 'talk' (spoken to)
	//   leaves   what becomes of the thing it does it with, if it has one: at its end, 'eaten' (gone); broken off, it drops
	// It ends when its time is up (until, game seconds), when the thing it does it with is gone, or when what chose it
	// (its mode's chooser: the routine's hour, a creature's sleep cycle) chooses otherwise; then the mode chooses again.
	// A new activity is a row; a fixture that affords it says so in its own row (affords); nothing is keyed to one.

	let Look = { bob: 0.15, hz: 2 };	// blocks the doer bounces, and bounces a second (Ken: "kind of bounce up and down")
	let Breath = { bob: 0.04, hz: 0.4 };	// a sleeper's: lying, it only breathes
	let Awake = { notice: null, sight: 1, hear: 1 };
	// The placeholders' way of doing (stood, bouncing, heeding all as ever): each row below that says nothing of it.
	let Plain = { pose: 'stand', busy: false, alert: Awake, wakes: [], leaves: null };
	let row = (o) => Object.assign( {}, Plain, o );
	let Activities = {
		sleep:	row( { text: 'sleeping', word: 'Zzz', at: 'sleep', who: [ 'folk', 'player', 'creature' ], seconds: 6, from: 'community', look: Breath,
			pose: 'lie', busy: true, alert: { notice: 0, sight: 0, hear: 0.35 }, wakes: [ 'blow', 'noise', 'talk' ],
			does: [ { verb: 'wait', args: { hours: { untilHour: 6 } } } ] } ),	// the player's bed: till morning (Ken, 13 Dec 2026, d3)
		rise:	row( { text: 'getting up', word: 'rising', at: 'sleep', who: [ 'folk' ], seconds: 3, from: 'community' } ),
		// A creature's meal (Ken, 1 Dec 2026: lured, "occupied for a while, and probably vulnerable"): over its head, it
		// notices only one right beside it; eaten at its end, dropped if it's broken off.
		eat:	row( { text: 'eating', at: 'eat', who: [ 'folk', 'player', 'creature' ], seconds: 4, from: 'community',
			pose: 'hold', busy: true, alert: { notice: 1.5, sight: 1, hear: 1 }, wakes: [ 'blow' ], leaves: 'eaten' } ),
		work:	row( { text: 'working', at: 'work', who: [ 'folk', 'player' ], seconds: 5, from: 'community' } ),
		shop:	row( { text: 'shopping', at: 'shop', who: [ 'folk' ], seconds: 4, from: 'community' } ),
		visit:	row( { text: 'visiting family', word: 'visiting', at: 'sit', who: [ 'folk' ], seconds: 4, from: 'community' } ),
		drink:	row( { text: 'drinking', at: 'drink', who: [ 'folk', 'player' ], seconds: 4, from: 'community' } ),
		rest:	row( { text: 'taking their ease', word: 'resting', at: 'sit', who: [ 'folk', 'player' ], seconds: 4, from: 'community' } ),
		play:	row( { text: 'playing', at: null, who: [ 'folk' ], seconds: 4, from: 'community' } ),
		school:	row( { text: 'at school', word: 'learning', at: 'learn', who: [ 'folk' ], seconds: 5, from: 'community' } ),
		pray:	row( { text: 'at prayer', word: 'praying', at: 'pray', who: [ 'folk', 'player' ], seconds: 5, from: 'community' } ),
		beg:	row( { text: 'begging', at: null, who: [ 'folk' ], seconds: 4, from: 'community' } ),
		perform: row( { text: 'performing', at: null, who: [ 'folk' ], seconds: 5, from: 'community' } ),	// entertainers who visit (community's visitors.js)
		errand:	row( { text: 'on an errand', at: null, who: [ 'folk' ], seconds: 4, from: 'community' } ),	// a messenger who visits, at their host's door
		// vox's own (Ken: "stirring a pot")
		stir:	row( { text: 'stirring the pot', word: 'stirring', at: 'stir', who: [ 'folk', 'player' ], seconds: 5, from: 'vox' } ),
	};
	// The affordances a fixture may offer (affords), each what it lets be done there: checked against the blocks' rows.
	let Affordances = [ 'sleep', 'eat', 'work', 'shop', 'sit', 'drink', 'learn', 'pray', 'stir' ];

	for( let id in Activities ) {
		let a = Activities[id], bad = (why) => new Error( 'Activities.'+id+': '+why+' (js/activities.js)' );
		for( let f of [ 'text', 'who', 'seconds', 'from' ] ) if( a[f] === undefined ) throw bad( 'no '+f );
		if( a.at === undefined ) throw bad( 'no at: an affordance, or null for anywhere' );
		if( a.at !== null && !Affordances.includes( a.at ) ) throw bad( 'at '+a.at+', none of Affordances' );
		if( !a.who.length || a.who.some( w => ![ 'folk', 'player', 'creature' ].includes( w ) ) ) throw bad( 'who is folk, creature and/or player, not '+a.who );
		if( ![ 'stand', 'lie', 'hold' ].includes( a.pose ) ) throw bad( 'pose '+a.pose+', not stand, lie or hold' );
		if( typeof a.busy != 'boolean' ) throw bad( 'busy '+a.busy );
		if( !a.alert || !( a.alert.notice === null || a.alert.notice >= 0 ) || !( a.alert.sight >= 0 && a.alert.sight <= 1 ) || !( a.alert.hear >= 0 && a.alert.hear <= 1 ) ) throw bad( 'alert '+JSON.stringify( a.alert )+', not { notice: blocks or null, sight, hear: 0..1 }' );
		if( a.wakes.some( w => ![ 'blow', 'noise', 'talk' ].includes( w ) ) ) throw bad( 'wakes '+a.wakes+': blow, noise, talk' );
		if( a.leaves !== null && a.leaves != 'eaten' ) throw bad( 'leaves '+a.leaves+', not eaten or null' );
		if( !( a.seconds > 0 ) ) throw bad( 'seconds '+a.seconds );
		if( a.from != 'community' && a.from != 'vox' ) throw bad( 'from '+a.from );
		a.id = id;
		a.word = a.word || a.text;
		a.needs = a.needs || [];	// none yet: every activity's a placeholder's
		a.does = a.does || [];
		a.look = a.look || Look;
		for( let d of a.does ) {
			if( !d || typeof d.verb != 'string' || typeof d.args != 'object' ) throw bad( 'does '+JSON.stringify( d )+', not { verb, args }' );
			Verbs.controllable( d.verb );
		}
	}
	// Each block's affords are checked against Affordances by js/play.js as it loads (where the blocks are; tools/community.js loads no blocks).

	// ---------- the routines: community's, copied (community/routine.js, Routine.Data; Ken, 13 Dec 2026, S3) ----------
	// A routine is packages, each a block of the day: { from, to, do (an activity), at (a kind of place, or several
	// weighted; the activity's own Place if left out), if/unless (a condition) }; for each hour the first that covers it
	// and holds wins. Copied whole, so a vox town keeps community's days; tools/community.js says when they differ.
	let restDay = [
		{ if: 'restDay', from: 9, to: 12, do: 'pray' },
		{ if: 'restDay', from: 12, to: 14, do: 'eat', at: { home: 1, kin: 1 } },
		{ if: 'restDay', from: 14, to: 20, do: 'rest', at: { home: 2, kin: 2, entertainment: 1, tavern: 1 } },
	];
	let restDayOff = restDay.map( p => Object.assign( {}, p, { if: 'restDayOff' } ) );
	let Routines = {
		trade: [ ...restDay, { from: 23, to: 6, do: 'sleep' }, { from: 6, to: 7, do: 'rise' }, { from: 7, to: 8, do: 'eat' }, { from: 8, to: 12, do: 'work' }, { from: 12, to: 13, do: 'eat', at: { eatery: 1, home: 1 } }, { from: 13, to: 17, do: 'work' }, { from: 17, to: 18, do: 'visit' }, { from: 18, to: 19, do: 'eat' }, { from: 19, to: 20, do: 'shop' }, { from: 20, to: 23, do: 'rest' } ],
		early: [ ...restDay, { from: 21, to: 5, do: 'sleep' }, { from: 5, to: 6, do: 'rise' }, { from: 6, to: 12, do: 'work' }, { from: 12, to: 13, do: 'eat', at: 'work' }, { from: 13, to: 17, do: 'work' }, { from: 17, to: 18, do: 'eat', at: 'home' }, { from: 18, to: 20, do: 'drink' }, { from: 20, to: 21, do: 'rest', at: 'home' } ],
		evening: [ ...restDayOff, { from: 3, to: 11, do: 'sleep' }, { from: 11, to: 12, do: 'rise' }, { from: 12, to: 13, do: 'eat', at: 'home' }, { from: 13, to: 14, do: 'shop' }, { from: 14, to: 3, do: 'work' } ],
		guard: [ ...restDayOff, { if: 'nightWatch', from: 8, to: 16, do: 'sleep' }, { if: 'nightWatch', from: 16, to: 17, do: 'eat', at: 'home' }, { if: 'nightWatch', from: 17, to: 18, do: 'rest' }, { if: 'nightWatch', from: 18, to: 8, do: 'work' }, { from: 22, to: 5, do: 'sleep' }, { from: 5, to: 6, do: 'rise' }, { from: 6, to: 12, do: 'work' }, { from: 12, to: 13, do: 'eat', at: 'work' }, { from: 13, to: 18, do: 'work' }, { from: 18, to: 19, do: 'eat', at: 'home' }, { from: 19, to: 22, do: 'rest' } ],
		temple: [ { if: 'restDay', from: 5, to: 20, do: 'work' }, { from: 21, to: 5, do: 'sleep' }, { from: 5, to: 12, do: 'work' }, { from: 12, to: 13, do: 'eat', at: 'home' }, { from: 13, to: 19, do: 'work' }, { from: 19, to: 20, do: 'eat', at: 'home' }, { from: 20, to: 21, do: 'rest', at: 'home' } ],
		leisure: [ { from: 0, to: 8, do: 'sleep' }, { from: 8, to: 9, do: 'rise' }, { from: 9, to: 10, do: 'eat', at: 'home' }, { from: 10, to: 13, do: 'work' }, { from: 13, to: 15, do: 'eat', at: { eatery: 1, home: 1 } }, { from: 15, to: 17, do: 'visit' }, { from: 17, to: 24, do: 'rest', at: { home: 2, entertainment: 1, tavern: 1 } } ],
		child: [ ...restDay, { from: 21, to: 7, do: 'sleep' }, { from: 7, to: 8, do: 'rise' }, { from: 8, to: 9, do: 'eat', at: 'home' }, { from: 9, to: 14, do: 'school' }, { from: 14, to: 18, do: 'play' }, { from: 18, to: 19, do: 'eat', at: 'home' }, { from: 19, to: 21, do: 'rest', at: 'home' } ],
		little: [ { from: 19, to: 7, do: 'sleep' }, { from: 7, to: 19, do: 'play', at: 'home' } ],
		domestic: [ { from: 22, to: 6, do: 'sleep' }, { from: 6, to: 18, do: 'work', at: 'home' }, { from: 18, to: 19, do: 'shop' }, { from: 19, to: 22, do: 'rest', at: 'home' } ],
		indigent: [ { from: 22, to: 7, do: 'sleep' }, { from: 7, to: 22, do: 'beg' } ],
		// Visitors (community's visitors.js; vox has none yet, so no one of vox's keeps these: RoutineForJob names none)
		trader: [ { from: 23, to: 6, do: 'sleep' }, { from: 6, to: 7, do: 'rise' }, { from: 7, to: 8, do: 'eat' }, { from: 8, to: 12, do: 'work' }, { from: 12, to: 13, do: 'eat', at: { eatery: 1, home: 1 } }, { from: 13, to: 17, do: 'work' }, { from: 17, to: 18, do: 'visit' }, { from: 18, to: 19, do: 'eat' }, { from: 19, to: 20, do: 'shop' }, { from: 20, to: 23, do: 'rest' } ],
		guest: [ { from: 23, to: 7, do: 'sleep' }, { from: 7, to: 8, do: 'rise' }, { from: 8, to: 9, do: 'eat', at: 'home' }, { from: 9, to: 12, do: 'visit' }, { from: 12, to: 13, do: 'eat', at: { home: 1, eatery: 1 } }, { from: 13, to: 17, do: 'rest', at: { home: 2, tavern: 1, entertainment: 1 } }, { from: 17, to: 19, do: 'visit' }, { from: 19, to: 23, do: 'drink' } ],
		messenger: [ { from: 22, to: 6, do: 'sleep' }, { from: 6, to: 7, do: 'rise' }, { from: 7, to: 8, do: 'eat', at: 'eatery' }, { from: 8, to: 12, do: 'errand' }, { from: 12, to: 13, do: 'eat', at: 'eatery' }, { from: 13, to: 18, do: 'rest', at: { tavern: 2, entertainment: 1 } }, { from: 18, to: 22, do: 'drink' } ],
		journeyman: [ { from: 23, to: 6, do: 'sleep' }, { from: 6, to: 7, do: 'rise' }, { from: 7, to: 8, do: 'eat', at: 'eatery' }, { from: 8, to: 12, do: 'work', at: 'tavern' }, { from: 12, to: 13, do: 'eat', at: 'eatery' }, { from: 13, to: 18, do: 'work', at: 'tavern' }, { from: 18, to: 23, do: 'drink' } ],
		perform: [ { from: 3, to: 11, do: 'sleep' }, { from: 11, to: 12, do: 'rise' }, { from: 12, to: 13, do: 'eat', at: 'eatery' }, { from: 13, to: 18, do: 'rest', at: { tavern: 1, entertainment: 1, shop: 1 } }, { from: 18, to: 19, do: 'eat', at: 'eatery' }, { from: 19, to: 3, do: 'perform' } ],
		idle: [ { from: 1, to: 9, do: 'sleep' }, { from: 9, to: 10, do: 'eat', at: 'eatery' }, { from: 10, to: 12, do: 'shop' }, { from: 12, to: 13, do: 'eat', at: 'eatery' }, { from: 13, to: 18, do: 'rest', at: { entertainment: 1, tavern: 1, home: 1 } }, { from: 18, to: 1, do: 'drink' } ],
	};
	// Each job's routine; a job not listed keeps the town's ordinary day (trade), as community's.
	let RoutineForJob = {
		farmer: 'early', farmHand: 'early', shepherd: 'early', hunter: 'early', fisher: 'early',
		botanist: 'early', beeKeeper: 'early', mason: 'early', carpenter: 'early',
		mineForeman: 'early', miner: 'early', smelterForeman: 'early', smelter: 'early',
		bartender: 'evening', bard: 'evening', server: 'evening', director: 'evening', actor: 'evening',
		captain: 'guard', guard: 'guard',
		priest: 'temple', acolyte: 'temple',
		noble: 'leisure', ruler: 'leisure',
		domestic: 'domestic',
		bum: 'indigent',
		adventurer: 'idle',
	};
	// Community gives a child a routine by age (child, or little under 6); vox's children have no ages, so each is 'child'.
	let ChildRoutine = 'child';
	// Where each activity happens unless a package says (community's Routine.activityHash, at).
	let ActivityPlaces = { sleep: 'home', rise: 'home', eat: { home: 2, eatery: 1 }, work: 'work', shop: 'shop', visit: 'kin', drink: 'tavern', rest: { home: 3, entertainment: 1, tavern: 1 }, play: { home: 3, kin: 1 }, school: 'school', pray: 'temple', beg: { shop: 2, tavern: 1, temple: 1 }, perform: 'tavern', errand: 'host' };
	// The conditions a package may name. nightWatch: half a venue's guards, the second, fourth... of them.
	let Conditions = {
		restDay: (person,day) => day % 7 === 6,
		restDayOff: () => false,	// community's: a rest day kept against one's job (a mind's exception); vox's people have no minds yet
		nightWatch: (person) => {
			if( !person.venue ) return false;
			let guards = person.venue.workers.filter( w => w.job == 'guard' );
			return guards.indexOf( person ) % 2 === 1;
		},
	};
	// Where each kind of place is in a vox town, for a person (js/town.js: { job, venue, home }), as community's placeHash:
	// a district (its venue's, the nearest to home of its kind, as community's venueNearHome) or the person's home where
	// the town has none, which is community's honest answer, not a stand-in. town: js/town.js's Town.
	let Places = {
		home:		(town,person) => person.home,
		// A venue beyond a gate (a farm, a mine: no district of its own) is worked out of town: its workers wait by the
		// town's gates on the main plaza, where they'd go out (vox's reading, 13 Dec 2026).
		work:		(town,person) => {
			if( !person.venue ) throw new Error( 'Routine: a '+person.job+' has a work package but no venue (js/town.js): give the job another routine (RoutineForJob, js/activities.js)' );
			return person.venue.district || town.mainPlaza;
		},
		eatery:		(town,person) => nearHome( town, person, v => v.type.id == 'tavern' ),
		tavern:		(town,person) => nearHome( town, person, v => v.type.servesLiquor ),
		shop:		(town,person) => nearHome( town, person, v => v.type.isShop && v !== person.venue ),
		temple:		(town,person) => nearHome( town, person, v => v.type.id == 'temple' ),
		school:		(town,person) => nearHome( town, person, v => v.type.id == 'school' ),
		entertainment: (town,person) => nearHome( town, person, v => v.type.aspect == 'entertainment' ),
		kin:		(town,person) => person.home,	// vox's towns keep no kin yet (community's: a kin's home, or home if none has one)
		host:		(town,person) => { throw new Error( 'Routine: a '+person.job+' has a package at their host\'s, and vox has no visitors yet, so no host (community\'s visit.host, visitors.js)' ); },
	};
	// The district of the venue nearest the person's home that test passes, or their home if the town has none.
	let nearHome = (town,person,test) => {
		let h = person.home, best = null, bestD = Infinity;
		for( let v of town.venues ) {
			if( !v.district || !test( v ) ) continue;
			let d = Math.hypot( v.district.x+v.district.w/2-h.x-h.w/2, v.district.y+v.district.h/2-h.y-h.h/2 );
			if( d < bestD ) { best = v.district; bestD = d; }
		}
		return best || h;
	};

	let covers = (pkg,hour) => pkg.from < pkg.to ? hour >= pkg.from && hour < pkg.to : hour >= pkg.from || hour < pkg.to;
	// Each routine checked once: fields, activities, places, conditions, and every hour covered with no condition.
	for( let id in Routines ) {
		Routines[id].forEach( (pkg,i) => {
			let where = 'Routines.'+id+'['+i+'] (js/activities.js)';
			for( let k in pkg ) if( ![ 'from', 'to', 'do', 'at', 'if', 'unless' ].includes( k ) ) throw new Error( where+': '+k+' is no package field' );
			if( !Activities[pkg.do] ) throw new Error( where+': no activity '+pkg.do );
			let at = pkg.at === undefined ? ActivityPlaces[pkg.do] : pkg.at;
			for( let k of typeof at == 'string' ? [ at ] : Object.keys( at ) ) if( !Places[k] ) throw new Error( where+': no kind of place '+k+' (Places)' );
			for( let c of [ 'if', 'unless' ] ) if( pkg[c] !== undefined && !Conditions[pkg[c]] ) throw new Error( where+': no condition '+pkg[c] );
		} );
		for( let h=0 ; h<24 ; ++h ) if( !Routines[id].some( p => !p.if && !p.unless && covers( p, h ) ) ) throw new Error( 'Routines.'+id+': nothing to do at '+h+':00 when no condition holds (js/activities.js)' );
	}
	for( let job in RoutineForJob ) if( !Routines[ RoutineForJob[job] ] ) throw new Error( 'RoutineForJob.'+job+': no routine '+RoutineForJob[job] );

	let Activity = {
		Activities: Activities, Affordances: Affordances, Look: Look,
		Routines: Routines, RoutineForJob: RoutineForJob, ActivityPlaces: ActivityPlaces, Places: Places, Conditions: Conditions,
		// The routine a person of a vox town keeps: a child's, or by job, the ordinary day (trade) if the job has none of its own.
		routineOf(person) { return person.job == 'child' ? ChildRoutine : RoutineForJob[person.job] || 'trade'; },
		// The package a person follows at the hour of a day: { key (the same while it lasts), pkg }.
		at(person,day,hour) {
			let id = Activity.routineOf( person ), list = Routines[id];
			for( let i=0 ; i<list.length ; ++i ) {
				let pkg = list[i];
				if( !covers( pkg, hour ) ) continue;
				let startDay = pkg.from > pkg.to && hour < pkg.to ? day-1 : day;
				if( pkg.if && !Conditions[pkg.if]( person, startDay ) ) continue;
				if( pkg.unless && Conditions[pkg.unless]( person, startDay ) ) continue;
				return { key: id+':'+i+':'+startDay, pkg: pkg, startDay: startDay };
			}
			throw new Error( 'Activity.at: routine '+id+' has nothing at '+hour+':00 for a '+person.job );
		},
		// The district a package sends a person to in town; r, the roll that picks among its weighted kinds of place.
		placeFor(town,person,pkg,r) {
			let at = pkg.at === undefined ? ActivityPlaces[pkg.do] : pkg.at;
			let kind = at;
			if( typeof at != 'string' ) {
				let sum = 0; for( let k in at ) sum += at[k];
				let roll = r.randomFloat*sum;
				for( let k in at ) { roll -= at[k]; if( roll < 0 ) { kind = k; break; } }
				if( typeof kind != 'string' ) kind = Object.keys( at ).pop();	// roll landed on the sum's edge (randomFloat < 1 makes this never; kept exact)
			}
			return { kind: kind, district: Places[kind]( town, person ) };
		},
		// The activities the player can do at a block (by hand, in Use mode: js/play.js, perform), in Activities' order.
		forPlayer(block) {
			if( !block || !block.affords ) return [];
			return Object.values( Activities ).filter( a => a.who.includes( 'player' ) && a.at !== null && block.affords.includes( a.at ) );
		},
		// How high the doer bounces at time t (Look): 0 to bob, hz bounces a second.
		bob(a,t) { return a.look.bob * Math.abs( Math.sin( Math.PI * a.look.hz * t ) ); },
	};

	return { Activity: Activity };
});
