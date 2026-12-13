Module.add('quests',function() {

	// The first quest: a fetch (Ken, 9 Dec 2026: "to get the full game loop going, we need a quest giver,
	// in a town, who says 'Fetch n of item x' and then points you at a dungeon. if you talk to him again,
	// he says Do you have n of x? you can say yes or no. if yes he takes them and gives 10 gold. that
	// means we need a pointer to the quest area, and the quest area has to put the objective in the
	// area"; Mechanics.md, "The loop: the first quest"). The floor under community's Quests.md: the
	// plainest quest, end to end.
	// - The giver: anyone in town (d11: "literally anyone. no mark overhead"), a townsperson standing
	//   about (js/monsters.js, townsfolk), talked to by a plain tap (js/play.js, tap; talk).
	// - The thing (d10): "either you're fetching a golden beast, or a count of a commodity".
	// - The place: one of the town's gates; its dungeon is fixed by the town's seed and the gate's
	//   theme (js/areas.js, gateSeed), so the quest names it and knows it again. The things are laid in
	//   it as it's first played after the quest is given (frame, lay), and again in a dungeon made anew
	//   (a reload makes the areas again); one already laid for this quest isn't laid twice.
	// - The pointer (d12): a compass left of the hand slot, up straight ahead (compassFrame): in the
	//   quest's town to its gate, or, carrying enough, to the giver; in its dungeon, carrying enough,
	//   to the blue teleporter home. Otherwise it hides: finding the things is the play.
	// - One quest at a time, kept in the saved game (toSave, fromSave).

	let QuestPay = 10;			// gold the giver pays (Ken)
	let BeastShare = 0.3;		// the share of quests that fetch a golden beast; the rest a count of a commodity
	// The commodities a quest fetches, each [ fewest, most ] asked for: things that lie about and pile (js/play.js, PileMax).
	let Commodities = { 'honey': [ 3, 6 ], 'wax': [ 3, 6 ], 'salt': [ 3, 6 ], 'bone meal': [ 4, 8 ] };
	let CompassStep = 2;		// degrees the compass's needle must turn before it's redrawn (allocates a style string)

	let floor = Math.floor;
	let sameSpec = (a,b) => !!a && !!b && a.kind == b.kind && a.plan == b.plan && a.seed == b.seed;
	let questFields = [ 'id', 'town', 'giver', 'job', 'folk', 'thing', 'count', 'gate' ];

	class Quests {
		// play: the Play (js/play.js), which makes this as it's made (play.quests).
		constructor(play) {
			this.play = play;
			this.quest = null;		// the open quest: { id, town: its spec, giver: [ household, person ], job, folk, thing, count, gate }, or null
			this.nextId = 1;
			this.panelEl = null;	// the talk panel (makeHud), shown over the view while one talks
			this.compassEl = null;
			this.needleEl = null;
			this.compassShown = false;
			this.needleAt = null;	// degrees the needle shows now
			this.seen = null;		// the carving looked at last (frame), so a new one is looked at once
		}

		// ---------- saving ----------
		toSave() { return this.quest ? Object.assign( { nextId: this.nextId }, this.quest ) : { nextId: this.nextId }; }
		// s: toSave's; undefined in a game saved before quests (9 Dec 2026), which has none.
		fromSave(s) {
			this.quest = null;
			if( s === undefined ) return;
			if( !Number.isInteger( s.nextId ) ) throw new Error( 'Quests: the saved game\'s quest has no nextId: '+JSON.stringify( s ) );
			this.nextId = s.nextId;
			if( s.id === undefined ) return;	// none open
			for( let f of questFields ) if( s[f] === undefined ) throw new Error( 'Quests: the saved game\'s quest lacks '+f+': '+JSON.stringify( s ) );
			let q = {};
			for( let f of questFields ) q[f] = s[f];
			if( q.town ) q.town = leveledSpec( q.town );	// a quest saved before levels (13 Dec 2026): its town at play's level
			this.quest = q;
		}

		// ---------- talk ----------
		// Talking to m, a townsperson (js/monsters.js, townsfolk: m.person). The quest given, asked
		// after, or turned in.
		talk(m) {
			let p = m.person;
			if( !p ) throw new Error( 'Quests.talk: the '+m.kind+' is no townsperson (js/monsters.js, townsfolk sets person)' );
			let q = this.quest, who = 'The '+p.job;
			if( !q ) { this.give( m ); return; }
			if( !this.isGiver( m ) ) { this.say( who+': "You\'re on an errand already: the '+q.job+' wants '+this.what( q )+'."', [ [ 'OK', null ] ] ); return; }
			this.say( who+': "Do you have '+this.what( q )+'?"', [
				[ 'Yes', () => this.turnIn() ],
				[ 'No', null ],
			] );
		}
		isGiver(m) {
			let q = this.quest, p = m.person;
			return !!q && !!p && sameSpec( q.town, this.townSpec() ) && p.h == q.giver[0] && p.p == q.giver[1];
		}
		// A new quest from m: a thing, a count of it, and a gate of this town.
		give(m) {
			let town = this.townSpec(), gates = this.play.carving.town.gates, rnd = () => Random.Play.randomFloat;
			if( !gates || !gates.length ) throw new Error( 'Quests.give: '+JSON.stringify( town )+' has no gates (js/town.js, gatesPlace)' );
			let gate = gates[ floor( rnd()*gates.length ) ].plan;
			let thing, count;
			if( rnd() < BeastShare ) {
				let beasts = Object.keys( Treasures ).filter( n => Treasures[n].golden );
				thing = beasts[ floor( rnd()*beasts.length ) ];
				count = 1;
			}
			else {
				let names = Object.keys( Commodities );
				thing = names[ floor( rnd()*names.length ) ];
				let [lo,hi] = Commodities[thing];
				count = lo + floor( rnd()*( hi-lo+1 ) );
			}
			this.quest = { id: this.nextId++, town: town, giver: [ m.person.h, m.person.p ], job: m.person.job, folk: m.kind, thing: thing, count: count, gate: gate };
			let where = count == 1 ? 'It lies through the '+gate+' gate.' : 'You\'ll find them through the '+gate+' gate.';
			this.say( 'The '+m.person.job+': "Fetch me '+this.what( this.quest )+'. '+where+'"', [ [ 'I\'ll go', null ] ] );
			this.play.save();
		}
		// Yes: taken and paid if one carries enough; else the giver says how many are still wanted.
		turnIn() {
			let q = this.quest, play = this.play, have = play.carriedCount( q.thing );
			if( have < q.count ) { this.say( 'The '+q.job+': "That\'s '+( have ? 'only '+have : 'none' )+'. I need '+this.what( q )+'."', [ [ 'OK', null ] ] ); return; }
			play.spendCarried( q.thing, q.count );
			play.gold += QuestPay;
			play.showPack();
			this.quest = null;
			this.say( 'The '+q.job+': "My thanks. Here\'s '+QuestPay+' gold."', [ [ 'OK', null ] ] );
			play.notice( '+'+QuestPay+' gold' );
			play.save();
		}
		what(q) { return q.count == 1 ? 'the '+q.thing : q.count+' '+q.thing; }
		// The town one is in: its area's spec (js/areas.js), a loud error out of one.
		townSpec() {
			let a = this.play.areas, s = a && a.current.spec;
			if( !s || s.kind != 'town' ) throw new Error( 'Quests: talking in no town area (play.areas.current.spec is '+JSON.stringify( s )+'); townsfolk stand only in towns' );
			return { kind: s.kind, plan: s.plan, seed: s.seed, level: s.level };
		}
		// The quest's dungeon: its town's gate's (js/areas.js, gateSeed), at its town's level.
		dungeonSpec(q) { return { kind: 'dungeon', plan: q.gate, seed: gateSeed( q.town.seed, q.gate ), level: q.town.level }; }

		// The panel: a line and its choices, [ label, what it does (or null: only shut) ].
		say(line,choices) {
			let el = this.panelEl;
			if( !el ) throw new Error( 'Quests.say: no panel: makeHud makes it (js/play.js, makeHud)' );
			el.textContent = '';
			let box = document.createElement('div');
			box.id = 'playTalkBox';
			let text = document.createElement('div');
			text.id = 'playTalkText';
			text.textContent = line;
			box.appendChild( text );
			let row = document.createElement('div');
			row.id = 'playTalkChoices';
			for( let [label,act] of choices ) {
				let b = document.createElement('button');
				b.className = 'playTalkChoice';
				b.textContent = label;
				b.addEventListener( 'pointerup', (e) => { e.preventDefault(); e.stopPropagation(); this.shut(); if( act ) act(); } );
				row.appendChild( b );
			}
			box.appendChild( row );
			el.appendChild( box );
			el.style.display = 'block';
			this.line = line;			// what it says now, for a Test Box
			this.choices = choices;
		}
		shut() {
			this.panelEl.style.display = 'none';
			this.panelEl.textContent = '';
			this.line = null;
			this.choices = null;
		}
		// A Test Box's tap on a choice, by its label.
		choose(label) {
			let c = this.choices && this.choices.find( ([l]) => l == label );
			if( !c ) throw new Error( 'Quests.choose: no choice '+label+' shown (shown: '+JSON.stringify( this.choices && this.choices.map( ([l]) => l ) )+')' );
			this.shut();
			if( c[1] ) c[1]();
		}

		// ---------- the hud ----------
		// The panel over the view, and the compass, in top (#playTop), before hand (#playHand).
		makeHud(top,hand) {
			this.panelEl = document.createElement('div');
			this.panelEl.id = 'playTalk';
			// A tap off the choices shuts it, and isn't the game's.
			this.panelEl.addEventListener( 'pointerup', (e) => { e.preventDefault(); e.stopPropagation(); this.shut(); } );
			document.body.appendChild( this.panelEl );
			this.compassEl = document.createElement('div');
			this.compassEl.id = 'playCompass';
			this.needleEl = document.createElement('div');
			this.needleEl.id = 'playCompassNeedle';
			this.compassEl.appendChild( this.needleEl );
			top.insertBefore( this.compassEl, hand );
		}

		// ---------- each frame ----------
		frame() {
			let play = this.play, c = play.carving;
			if( this.seen !== c ) { this.seen = c; this.layIfDue(); }
			this.compassFrame();
		}
		// The quest's things laid in its dungeon, the first time it's played since the quest was given
		// (carving.questLaid: the quest laid for there).
		layIfDue() {
			let q = this.quest, play = this.play, a = play.areas, c = play.carving;
			if( !q || !a || !sameSpec( a.current.spec, this.dungeonSpec( q ) ) || c.questLaid === q.id ) return;
			c.questLaid = q.id;
			this.lay( q.thing, q.count );
		}
		// count of thing laid on floors one walks, each in another room as far as rooms go: not the
		// entry's, nor where something lies already.
		lay(thing,count) {
			let play = this.play, c = play.carving, w = play.world;
			if( !c.story.entry ) throw new Error( 'Quests.lay: the area has no story entry (js/compose.js): quests lay only in dungeons' );
			let entry = c.story.entry.id;
			let taken = {};
			for( let t of play.things ) if( t.at ) taken[ floor(t.at[0])+','+floor(t.at[1])+','+floor(t.at[2]) ] = true;
			let rooms = [];
			for( let id in c.layout.rooms ) {
				if( id == entry ) continue;
				let spots = [], cols = c.columns[id];
				if( !cols ) continue;	// a room of no block columns (a gate's, a district's) has no floor to lay on
				for( let k in cols ) {
					let col = cols[k];
					if( col.stair ) continue;
					let [x,y,z] = c.worldPos( [ col.x, col.y, col.feet ] );
					let at = w.getBlock( x, y, z ), up = w.getBlock( x, y, z+1 ), under = w.getBlock( x, y, z-1 );
					if( !at.passable || at.isFluid || !up.passable || up.isFluid || under.passable || under.isFluid || taken[ x+','+y+','+z ] ) continue;
					spots.push( [ x, y, z ] );
				}
				if( spots.length ) rooms.push( spots );
			}
			if( !rooms.length ) throw new Error( 'Quests.lay: the quest\'s dungeon has no room with floor to lay '+thing+' on' );
			let rnd = () => Random.Play.randomFloat;
			for( let i=rooms.length-1 ; i>0 ; --i ) { let j = floor( rnd()*(i+1) ), s = rooms[i]; rooms[i] = rooms[j]; rooms[j] = s; }
			for( let n=0 ; n<count ; ++n ) {
				let spots = rooms[ n % rooms.length ], k = floor( rnd()*spots.length ), [x,y,z] = spots[k];
				spots.splice( k, 1 );
				if( !spots.length ) rooms.splice( n % rooms.length, 1 );
				if( !rooms.length && n < count-1 ) throw new Error( 'Quests.lay: the quest\'s dungeon has room for '+(n+1)+' '+thing+', not '+count );
				play.things.push( play.thing( thing, 1, [ x+0.5, y+0.5, z ] ) );
			}
		}
		// Where the compass points, world [x,y], or null: it hides.
		target() {
			let q = this.quest, play = this.play, a = play.areas;
			if( !q || !a || !a.current.spec ) return null;
			let enough = play.carriedCount( q.thing ) >= q.count, c = play.carving;
			if( sameSpec( a.current.spec, q.town ) ) {
				if( enough ) {
					let m = this.giverHere();
					return m ? [ m.pos.x, m.pos.y ] : null;
				}
				let g = c.town.gates.find( g => g.plan == q.gate );
				if( !g ) throw new Error( 'Quests: the quest\'s town has no '+q.gate+' gate' );
				let [x,y] = c.worldPos( g.front );
				return [ x+0.5, y+0.5 ];
			}
			if( enough && sameSpec( a.current.spec, this.dungeonSpec( q ) ) ) {
				let d = c.townDoor;
				if( !d ) throw new Error( 'Quests: the quest\'s dungeon has no townDoor (js/carve.js, the entry\'s blue teleporter)' );
				let [x,y] = c.worldPos( [ d.at[0]+d.facing.x, d.at[1]+d.facing.y, d.at[2] ] );
				return [ x+0.5, y+0.5 ];
			}
			return null;
		}
		giverHere() {
			let ms = this.play.monsters, q = this.quest;
			if( !ms ) return null;	// ?monsters=0: no townsfolk, so no giver to point to
			for( let m of ms.list ) if( m.person && !m.dead && m.person.h == q.giver[0] && m.person.p == q.giver[1] ) return m;
			return null;
		}
		compassFrame() {
			let t = this.target(), el = this.compassEl;
			if( !el ) return;	// before the hud is made
			if( !t ) { if( this.compassShown ) { el.style.display = 'none'; this.compassShown = false; } return; }
			if( !this.compassShown ) { el.style.display = 'block'; this.compassShown = true; this.needleAt = null; }
			let b = this.play.body;
			// Up is the way one faces (the body's yaw: along sin, cos), clockwise to the right.
			let deg = ( Math.atan2( t[0]-b.pos.x, t[1]-b.pos.y ) - b.yaw )*180/Math.PI;
			deg = ( ( deg % 360 ) + 540 ) % 360 - 180;
			if( this.needleAt !== null && Math.abs( deg - this.needleAt ) < CompassStep ) return;
			this.needleAt = deg;
			this.needleEl.style.transform = 'rotate('+deg.toFixed(0)+'deg)';
		}
	}

	return {
		Quests: Quests,
	};
});
