Module.add('verbs',function() {

	// Verbs (Ken, 13 Dec 2026: "vox's verbs as controls. some of those then execute verbs, like Take, or Mine (a
	// block), or Attack, or Jump"; "for many of the verbs we could probably start making some basic code that adheres
	// to whatever verb standard Community is creating for its talk program"): every way to read or change the game,
	// by community's names and arguments (VerbContract, js/verbContract.js, copied from community's verbs.js), and
	// vox's own the player's controls run (Own, below: mine, jump...), proposed to community as they're made.
	//
	// Each row of VoxVerbs is vox's half of a verb:
	//   does     'real' (vox does it), 'part' (vox does some of it; why says what not yet), or 'placeholder' (vox
	//            can't yet: why says so, and a call is refused with it, on screen: never silently nothing)
	//   why      what isn't done yet, for 'part' and 'placeholder'
	//   can(p,a)  null, or the reason it's refused now (community's refusals, in vox's words)
	//   run(p,a)  does it (an action) or answers (a query); called only after can
	// p is Play (js/play.js: its body, things, pack, entities, areas, quests); a its arguments by name, as the
	// contract names them. Who is 'player' or an entity's id ('e3', Entities.add) or name (a cast's: 'Grisk'); a
	// thing is a thing's id (play.thing) or its name, carried or lying about.
	//
	// Two ways in: Verbs.call(p, name, args), by ids, as community's talk and author will call; and Play.act(name,
	// fn), the player's controls (js/play.js, tap...), which run a verb's own work and log it (play.verbLog, as
	// community's world.verbLog). A control may run only a verb vox does.

	let Contract = VerbContract;

	// The one doing it, by id: { player: true, body } or { entity: m }; null if no one is.
	let whoOf = (p,id) => {
		if( id === 'player' ) return { player: true, body: p.body, name: 'you' };
		let ms = p.entities ? p.entities.list : [];
		let m = ms.find( e => e.id === id ) || ms.find( e => e.name === id );
		return m ? { entity: m, body: m.body, name: m.name || m.kind } : null;
	};
	// A thing by id or name: carried by the player, or lying about; null if none.
	let Counted = { gold: 'gold', food: 'food', key: 'keys' };	// the pack's counts (js/play.js): carried, but as a number, not a thing
	let thingOf = (p,id) => {
		if( Counted[id] && p[ Counted[id] ] > 0 ) return { thing: { name: id, count: p[ Counted[id] ] }, carried: true };
		let match = (t) => t.id === id || t.name === id;
		let c = p.carried().find( match );
		if( c ) return { thing: c, carried: true };
		let l = p.things.find( match );
		return l ? { thing: l, carried: false } : null;
	};
	let posOf = (w) => w.body.pos;
	let dist = (a,b) => Math.hypot( a.x-b.x, a.y-b.y, a.z-b.z );
	let need = (p,a,f,what) => { let w = whoOf( p, a[f] ); if( !w ) throw new Error( 'Verbs: no one is '+JSON.stringify( a[f] )+' ('+what+')' ); return w; };
	let placeholder = (why) => ( { does: 'placeholder', why: why } );
	let Persons = 'vox has no persons of community\'s yet (design.md, the placeholder plan, S6)';
	let Minds = 'vox\'s people have no minds yet (community rolls them for a kind that names its people: Natures.people, js/entities.js)';
	let Guilds = 'vox has no guilds yet';
	let Offices = 'vox\'s towns have no offices yet';
	let Hirelings = 'vox has no hirelings yet';
	let Households = 'vox\'s towns keep no kin or households yet (a person\'s home is a house of the town: js/town.js)';
	let Habits = 'vox\'s townsfolk keep the day their job gives them (js/activities.js, RoutineForJob); habits, not yet';

	let VoxVerbs = {
		// ---- queries ----
		has:		{ does: 'part', why: 'an entity\'s carrying is the things stuck on it, not asked yet', can: (p,a) => a.who === 'player' ? null : 'vox answers has only for the player yet', run: (p,a) => { let t = thingOf( p, a.thing ); return !!t && t.carried; } },
		salt:		{ does: 'part', why: 'only the player\'s', can: (p,a) => a.who === 'player' ? null : 'vox answers salt only for the player yet', run: (p) => p.carriedCount( 'salt' ) },
		isAt:		{ does: 'part', why: 'a place is an area\'s name; a venue in it, not yet', can: (p,a) => whoOf( p, a.who ) ? null : 'no one is '+a.who, run: (p,a) => p.areas.current.name === a.place || p.areas.current.spec && p.areas.current.spec.plan === a.place },
		whereIs:	{ does: 'part', why: 'the area and the block, not the venue', can: (p,a) => whoOf( p, a.who ) ? null : 'no one is '+a.who, run: (p,a) => { let q = posOf( need( p, a, 'who', 'whereIs' ) ); return { area: p.areas.current.name, at: [ Math.floor(q.x), Math.floor(q.y), Math.floor(q.z) ] }; } },
		inReach:	{ does: 'real', can: (p,a) => whoOf( p, a.who ) && whoOf( p, a.other ) ? null : 'no one is '+( whoOf( p, a.who ) ? a.other : a.who ), run: (p,a) => dist( posOf( need( p, a, 'who', 'inReach' ) ), posOf( need( p, a, 'other', 'inReach' ) ) ) <= Reach },
		isAlive:	{ does: 'real', can: (p,a) => whoOf( p, a.who ) ? null : 'no one is '+a.who, run: (p,a) => { let w = need( p, a, 'who', 'isAlive' ); return w.player ? p.hp > 0 : !w.entity.dead; } },
		doing:		{ does: 'part', why: 'the activity, the mode and where; until is the routine\'s package\'s end hour, at a block, not a place\'s id', can: (p,a) => { let w = whoOf( p, a.who ); return !w ? 'no one is '+a.who : w.entity && w.entity.dead ? 'who is dead' : null; }, run: (p,a) => {
			let w = need( p, a, 'who', 'doing' );
			if( w.player ) return { activity: p.performing ? p.performing.activity.id : null, mode: null, until: null, at: p.performing ? p.performing.at : null };
			let m = w.entity, plan = m.mode == 'routine' && m.mem && m.mem.act ? m.mem : null;
			return { activity: m.doing ? m.doing.activity.id : null, mode: m.mode, until: plan ? plan.until : null, at: plan ? plan.spot.at.map( Math.floor ) : m.goTo ? m.goTo.map( Math.floor ) : null, wants: m.want ? m.want.doing : null };
		} },
		mood:		placeholder( Persons ),
		job:		placeholder( Persons ),
		measure:	placeholder( 'vox has no amounts of money of community\'s yet (salt is counted, not measured)' ),
		name:		{ does: 'real', can: (p,a) => whoOf( p, a.who ) ? null : 'no one is '+a.who, run: (p,a) => need( p, a, 'who', 'name' ).name },
		age:		placeholder( Persons ),
		gender:		placeholder( Persons ),
		skill:		placeholder( Persons ),
		isOpen:		placeholder( 'vox\'s doors and containers are blocks, not things with ids yet' ),
		quest:		placeholder( 'vox\'s quest is a fetch quest of its own (js/quests.js), not community\'s quests yet' ),
		relation:	placeholder( Persons ),
		time:		{ does: 'real', can: () => null, run: () => ( { day: clock.day, hour: clock.hour, text: clock.text() } ) },
		help:		{ does: 'real', can: (p,a) => a.topic === undefined || Contract[a.topic] || Own[a.topic] ? null : 'no verb '+a.topic, run: (p,a) => a.topic === undefined ? Object.keys( Contract ).concat( Object.keys( Own ) ).join(', ') : ( Contract[a.topic] || Own[a.topic] ).summary },
		legacyLevel: placeholder( 'vox has no Legacies yet' ),
		feeling:	placeholder( Minds ),
		members:	placeholder( Guilds ),
		officeHolder: placeholder( Offices ),
		// ---- actions ----
		give:		placeholder( 'vox\'s entities don\'t take a thing handed to them yet' ),
		pay:		placeholder( 'vox\'s entities don\'t take salt yet' ),
		take:		{ does: 'part', why: 'the player\'s only, a thing lying about', can: (p,a) => {
			if( a.who !== 'player' ) return 'only the player takes things in vox yet';
			let t = thingOf( p, a.thing );
			if( !t ) return 'there is no '+a.thing+' here';
			if( t.carried ) return 'you already carry the '+t.thing.name;
			return dist( posOf( whoOf( p, 'player' ) ), { x: t.thing.at[0], y: t.thing.at[1], z: t.thing.at[2] } ) <= Reach ? null : 'the '+t.thing.name+' is out of reach';
		}, run: (p,a) => p.take( thingOf( p, a.thing ).thing, gameTime() ) },
		drop:		{ does: 'part', why: 'the player\'s only, what is in the hand', can: (p,a) => a.who !== 'player' ? 'only the player drops things in vox yet' : p.held && ( p.held.id === a.thing || p.held.name === a.thing ) ? null : 'you don\'t hold '+a.thing, run: (p) => { let t = p.held; p.held = null; p.dropAhead( t ); p.save(); p.showHand(); } },
		goTo:		{ does: 'part', why: 'to is a person (followed as they walk), or a world block [x,y,z]; a thing, not yet', can: (p,a) => {
			let w = whoOf( p, a.who );
			if( !w ) return 'no one is '+a.who;
			if( w.player ) return 'who is the player, and the caller isn\'t (the player moves themselves)';
			if( w.entity.dead ) return 'who is dead';
			if( Array.isArray( a.to ) ) return a.to.length == 3 && a.to.every( Number.isFinite ) ? null : 'to is no block: '+JSON.stringify( a.to );
			let t = whoOf( p, a.to );
			if( !t ) return thingOf( p, a.to ) ? 'vox\'s entities don\'t go to things yet' : 'nothing is '+a.to;
			if( t.entity === w.entity ) return 'to is who';
			if( t.entity && t.entity.dead ) return 'to is dead';
			return null;
		}, run: (p,a) => {
			let m = need( p, a, 'who', 'goTo' ).entity;
			if( Array.isArray( a.to ) ) { m.goTo = [ a.to[0]+0.5, a.to[1]+0.5, a.to[2] ]; p.entities.modeSet( m, 'goTo' ); }
			else { let t = whoOf( p, a.to ); m.leader = t.player ? p.entities.you : t.entity; p.entities.modeSet( m, 'follow' ); }
		} },
		resume:		{ does: 'real', can: (p,a) => { let w = whoOf( p, a.who ); return !w || w.player ? 'no one of the world is '+a.who : w.entity.dead ? 'who is dead' : w.entity.mode === w.entity.ownMode ? 'who is already following their routine' : null; }, run: (p,a) => {
			let m = need( p, a, 'who', 'resume' ).entity;
			m.leader = null; m.goTo = null;
			p.entities.modeSet( m, m.ownMode );
		} },
		open:		{ does: 'part', why: 'the player\'s tap opens a container (Play.act); by id, not yet: vox\'s containers are blocks, not things with ids', can: () => 'vox\'s containers are blocks, not things with ids yet: only the player\'s tap opens one', run: () => { throw new Error( 'Verbs.open: run by id, which can refuses always' ); } },
		close:		placeholder( 'vox\'s doors are blocks, not things with ids yet' ),
		persuade:	placeholder( Persons ),
		follow:		{ does: 'part', why: 'within the area: the player leads; following them through a gate, not yet', can: (p,a) => {
			let w = whoOf( p, a.who ), l = whoOf( p, a.leader );
			if( !w || !l ) return 'no one is '+( w ? a.leader : a.who );
			if( ( w.entity && w.entity.dead ) || ( l.entity && l.entity.dead ) ) return 'either is dead';
			if( !l.player ) return 'leader isn\'t the traveller (only the traveller is followed, for now)';
			if( w.player ) return 'who is the traveller';
			if( !w.entity.person ) return 'who isn\'t of the town (for now)';
			if( w.entity.mode == 'follow' && w.entity.leader === p.entities.you ) return 'who already follows them';
			if( dist( posOf( w ), posOf( l ) ) > Reach ) return 'leader is out of who\'s reach (inReach)';
			return null;
		}, run: (p,a) => { let m = need( p, a, 'who', 'follow' ).entity; m.leader = p.entities.you; p.entities.modeSet( m, 'follow' ); } },
		wait:		{ does: 'real', can: (p,a) => a.hours > 0 && a.hours <= 24 ? null : 'wait 0 to 24 hours, not '+a.hours, run: (p,a) => { clock.time += a.hours; clock.update(); p.areas.settle( p.areas.current ); } },	// the area brought to the hour at once (js/settle.js: Ken, 13 Dec 2026, d3)
		travel:		{ does: 'part', why: 'through one of the area\'s gates, to the area kind it leads to', can: (p,a) => {
			if( a.who !== 'player' ) return 'only the player travels in vox yet';
			let gs = p.areas.current.carving.gates;
			return gs && gs.find( g => g.plan === a.to ) ? null : 'no gate here leads to '+a.to;
		}, run: (p,a) => p.areas.throughGate( p.areas.current.carving.gates.find( g => g.plan === a.to ) ) },
		fight:		{ does: 'part', why: 'it starts the fight; vox plays it out, so outcome is not taken', can: (p,a) => {
			let w = whoOf( p, a.who ), t = whoOf( p, a.target );
			if( !w || !t ) return 'no one is '+( w ? a.target : a.who );
			return w.player && t.entity && !t.entity.dead ? null : 'only the player fights an entity in vox yet';
		}, run: (p,a) => { need( p, a, 'target', 'fight' ).entity.angry = { at: null, calm: 1e9 }; } },
		raise:		placeholder( 'vox has no raising of the dead yet' ),
		acquire:	placeholder( 'vox has no ways of getting things (buy, bribe, steal) yet' ),
		trade:		placeholder( 'vox has no trade yet' ),
		craft:		placeholder( 'vox has no crafting yet (an activity, S3)' ),
		gainLegacy:	placeholder( 'vox has no Legacies yet' ),
		setLegacyLevel: placeholder( 'vox has no Legacies yet' ),
		markQuestDone: placeholder( 'vox has no quest cards yet' ),
		make:		placeholder( 'vox makes things only of the kinds it has (item kinds, S4)' ),
		setStage:	placeholder( 'vox has no quest stages yet' ),
		hire:		placeholder( Hirelings ),
		dismiss:	placeholder( Hirelings ),
		makeTome:	placeholder( 'vox has no tomes yet (item kinds, S4)' ),
		feel:		placeholder( Minds ),
		changeMind:	placeholder( Minds ),
		takeUpJob:	placeholder( 'vox\'s townsfolk keep the job their town gave them (js/town.js); taking up another, not yet' ),
		appoint:	placeholder( Offices ),
		marry:		placeholder( Households ),
		separate:	placeholder( Households ),
		moveIn:		placeholder( Households ),
		takeUpHabit: placeholder( Habits ),
		giveUpHabit: placeholder( Habits ),
		joinGuild:	placeholder( Guilds ),
		leaveGuild:	placeholder( Guilds ),
		move:		placeholder( 'vox has no promised things, people or groups (community\'s Staging) yet' ),
		meet:		placeholder( 'vox\'s talk (Play\'s talking to someone) doesn\'t tell the sim whom the traveller is with yet' ),
		makePerson:	placeholder( 'vox brings no one new into an area yet: its townsfolk are its town\'s (js/town.js)' ),
		say:		{ does: 'real', can: (p,a) => whoOf( p, a.who ) ? null : 'no one is '+a.who, run: (p,a) => p.notice( ( a.who === 'player' ? 'You' : need( p, a, 'who', 'say' ).name )+': "'+a.text+'"' ) },
	};

	// vox's own verbs: what the player's controls do that community has no verb for, each its summary, as a row of
	// the contract would be, for community to take up (design.md, the placeholder plan, S1). The player's only.
	let Own = {
		mine:		{ kind: 'action', summary: 'Dig out a block, taking what it yields (Digs, js/dataBlocks.js).' },
		jump:		{ kind: 'action', summary: 'Leap toward a place, onto a block, or to the edge of one\'s own.' },
		climb:		{ kind: 'action', summary: 'Take hold of a climbable wall.' },
		throw:		{ kind: 'action', summary: 'Throw what one holds, along an arc.' },
		build:		{ kind: 'action', summary: 'Build a piece where one aims, spending what it costs.' },
		search:		{ kind: 'action', summary: 'Search bones or a hiding place, finding what lies there.' },
		refine:		{ kind: 'action', summary: 'Refine what one carries at a refiner (the saltworks\' salt pan).' },
		read:		{ kind: 'action', summary: 'Read an inscription: a stele\'s tells one tactic (js/tactics.js).' },
		tend:		{ kind: 'action', summary: 'Light or put out a lamp.' },
		plug:		{ kind: 'action', summary: 'Plug a trap\'s nozzle or hole with what one holds, or take the plug back.' },
		talk:		{ kind: 'action', summary: 'Talk with a person.' },
		strike:		{ kind: 'action', summary: 'Strike at an entity with what one holds.' },
		eat:		{ kind: 'action', summary: 'Eat what one holds.' },
		unlock:		{ kind: 'action', summary: 'Unlock, unbar or swing a door.' },
		press:		{ kind: 'action', summary: 'Press a button: a mine lift\'s, to send or call it.' },
		perform:	{ kind: 'action', summary: 'Do an activity at a fixture that affords it: sleep in a bed, stir a pot (js/activities.js).' },
		// The player's commands' own (js/commands.js, Acts; Ken, 18 Dec 2026).
		parry:		{ kind: 'action', summary: 'Block or parry a blow being struck.' },
		stow:		{ kind: 'action', summary: 'Put what one holds in one\'s pack.' },
		wield:		{ kind: 'action', summary: 'Take a thing from one\'s pack into one\'s hand.' },
		look:		{ kind: 'action', summary: 'Look at what one holds: what it is and what it does.' },
		use:		{ kind: 'action', summary: 'Use what one holds on what one points at (Use mode).' },
	};

	// Checked as loaded: a row for every verb of the contract, of its kind; a placeholder says why; a real one has can and run.
	for( let name in Contract ) {
		let v = VoxVerbs[name];
		if( !v ) throw new Error( 'Verbs: community\'s verb '+name+' has no row in VoxVerbs (js/verbs.js): add one, real or a placeholder' );
		if( ![ 'real', 'part', 'placeholder' ].includes( v.does ) ) throw new Error( 'Verbs.'+name+': does '+v.does+', not real, part or placeholder' );
		if( v.does != 'real' && typeof v.why != 'string' ) throw new Error( 'Verbs.'+name+': a '+v.does+' says why' );
		if( v.does != 'placeholder' && ( typeof v.can != 'function' || typeof v.run != 'function' ) ) throw new Error( 'Verbs.'+name+': a '+v.does+' verb has can and run' );
	}
	for( let name in VoxVerbs ) if( !Contract[name] ) throw new Error( 'Verbs.'+name+': no verb of community\'s by that name (js/verbContract.js): vox\'s own go in Own' );
	for( let name in Own ) {
		if( Contract[name] ) throw new Error( 'Verbs: vox\'s own '+name+' is community\'s verb too: it goes in VoxVerbs' );
		if( Own[name].kind != 'action' || typeof Own[name].summary != 'string' ) throw new Error( 'Verbs: Own.'+name+' is { kind: action, summary }' );
	}

	let Verbs = {
		Contract: Contract,
		Rows: VoxVerbs,
		Own: Own,
		// Whether verb name can be done now with args: null, or why not.
		can(p,name,args) {
			let c = Contract[name], v = VoxVerbs[name];
			if( !c ) throw new Error( 'Verbs.can: no verb '+name+' (js/verbContract.js)' );
			for( let arg of c.args ) if( !arg.optional && args[arg.id] === undefined ) throw new Error( 'Verbs.can: '+name+' needs '+arg.id+' ('+arg.type+')' );
			for( let k in args ) if( !c.args.some( arg => arg.id == k ) ) throw new Error( 'Verbs.can: '+name+' takes no '+k+' ('+c.args.map( arg => arg.id ).join(', ')+')' );
			if( v.does == 'placeholder' ) return 'vox can\'t '+name+' yet: '+v.why;
			return v.can( p, args );
		},
		// Verb name done with args, by ids: { value } (a query's answer, or an action's result), or { refused: why }.
		// A placeholder's refusal is shown on screen: what vox can't do is never silent.
		call(p,name,args) {
			let why = Verbs.can( p, name, args );
			if( why ) {
				if( VoxVerbs[name].does == 'placeholder' ) p.notice( why );
				return { refused: why };
			}
			let value = VoxVerbs[name].run( p, args );
			if( Contract[name].kind == 'action' ) p.logVerb( name, args );
			return { value: value };
		},
		// Whether the player's controls may run verb name (Play.act): a verb vox does, or one of its own.
		controllable(name) {
			if( Own[name] ) return true;
			if( !VoxVerbs[name] ) throw new Error( 'Verbs: a control runs '+name+', no verb of community\'s or vox\'s own (js/verbs.js)' );
			if( VoxVerbs[name].does == 'placeholder' ) throw new Error( 'Verbs: a control runs '+name+', which vox can\'t do yet ('+VoxVerbs[name].why+')' );
			return true;
		},
		text() {
			let by = { real: [], part: [], placeholder: [] };
			for( let name in VoxVerbs ) by[ VoxVerbs[name].does ].push( name );
			return 'verbs: '+by.real.length+' real ('+by.real.join(', ')+'), '+by.part.length+' in part ('+by.part.join(', ')+'), '+by.placeholder.length+' placeholders; vox\'s own: '+Object.keys( Own ).join(', ');
		},
	};

	return { Verbs: Verbs };
});
