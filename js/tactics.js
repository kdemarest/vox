Module.add('tactics',function() {

	// Tactics (Ken, 15 Dec 2026: "we need a list of all such Tactics. make a source data file with just that"): every way of
	// dealing with the world's dangers, one row each, in plain words, as the world would teach it: strategy and tactics,
	// never a control (Ken: "it shouldn't specify controls though and break fiction"). Players aren't told these in
	// messages (Ken, 14 Dec 2026: "no message. players have to figure it out"); the world tells them, where it does: a
	// stele, tapped, is looked at close, one written on it (js/play.js, readAt; manuals/reading.md).
	//
	// A row: id, unique; about, what it concerns (a creature's kind as js/entities.js's Senses name it, or a hazard's
	// name: 'fire gout', 'water', 'marsh gas'...); text, the tactic, one or two sentences, each true of the game as it is.
	// What harms whom is taught by rows made from the lists themselves (teachDefences, below), never by hand.
	// A tactic that stops being true is changed or taken out with the behaviour it describes.
	let Tactics = [
		// The ghoul
		{ id: 'ghoul-bones', about: 'ghoul', text: 'A ghoul lets the living be, until someone disturbs the bones it keeps. Leave the bones alone.' },
		{ id: 'ghoul-groan', about: 'ghoul', text: 'A ghoul groans when you come near the bones it keeps. That groan is your one warning.' },
		{ id: 'ghoul-blind', about: 'ghoul', text: 'A ghoul has no sight. It feels the life in you from a few paces off, through walls and darkness alike.' },
		{ id: 'ghoul-flesh', about: 'ghoul', text: 'A ghoul goes for dead flesh. Carry some, and it comes for the meat.' },
		{ id: 'ghoul-crawl', about: 'ghoul', text: 'A ghoul that has hold of you cannot keep it if you drop flat and crawl.' },
		{ id: 'ghoul-fall', about: 'ghoul', text: 'Drop over an edge and a ghoul lets go of you.' },
		{ id: 'ghoul-water', about: 'ghoul', text: 'A ghoul will not go into water, and lets go of anyone who does.' },
		{ id: 'ghoul-arms', about: 'ghoul', text: 'The dead that mean to seize you come waving their arms. When the arm goes still, it has you.' },
		{ id: 'ghoul-doors', about: 'ghoul', text: 'Ghouls shut doors behind them, a habit from life. A closed door is no sign that none passed.' },
		{ id: 'ghoul-unstunned', about: 'ghoul', text: 'No blow to a ghoul\'s head will daze it, and salt in its eyes does nothing.' },
		// The drowned
		{ id: 'drowned-deep', about: 'drowned one', text: 'The drowned keep to deep water and wait there, still, for someone to come in.' },
		{ id: 'drowned-never', about: 'drowned one', text: 'Once a drowned one has seen you, it always knows where you are.' },
		{ id: 'drowned-drag', about: 'drowned one', text: 'A drowned one that holds you in the water drags you down faster than you can swim up. Only its death frees you there.' },
		{ id: 'drowned-shore', about: 'drowned one', text: 'On dry land, keep pulling away from a drowned one\'s grip and you will tear free.' },
		{ id: 'drowned-crawl', about: 'drowned one', text: 'On dry land, drop flat and crawl, and a drowned one loses its grip.' },
		{ id: 'drowned-strike', about: 'drowned one', text: 'Strike a drowned one on dry land and it flees back to its water, forgetting you until you come in.' },
		// Skeletons
		{ id: 'skeleton-rattle', about: 'skeleton', text: 'A skeleton rattles before it fights. Back away a few paces and it calms.' },
		{ id: 'skeleton-bones', about: 'skeleton', text: 'Disturb the bones a skeleton guards and it comes for you.' },
		{ id: 'skeleton-life', about: 'skeleton', text: 'Skeletons have no eyes to blind and no skull worth ringing: salt and a stone to the head are wasted on them.' },
		// Rats and other beasts
		{ id: 'rat-food', about: 'giant rat', text: 'Rats come for food. Drop some, and they will go for it before they go for you.' },
		{ id: 'rat-corner', about: 'giant rat', text: 'A rat fights only when cornered or hurt. Let it run and it runs.' },
		{ id: 'rat-leap', about: 'giant rat', text: 'Strike a leaping rat in mid air and it is thrown back, its bite wasted.' },
		{ id: 'rat-bite', about: 'giant rat', text: 'A rat\'s bite can sicken you.' },
		{ id: 'rat-warren', about: 'rat swarm', text: 'Where there is a warren, a frightened rat brings the swarm.' },
		{ id: 'chomp-shiver', about: 'water snake', text: 'A snake, a slug or a bat shivers just before it bites. Strike it then and the bite never comes.' },
		{ id: 'spider-wall', about: 'cave spider', text: 'Cave spiders wait up the walls and leap from there. Hit one on the wall anywhere and it falls.' },
		// The bear
		{ id: 'bear-feint', about: 'cave bear', text: 'A bear feints left and right before it charges. Watch for the charge, not the feint.' },
		{ id: 'bear-charge', about: 'cave bear', text: 'A bear\'s charge knocks a standing man down, and it runs on past where you stood.' },
		{ id: 'bear-fire', about: 'cave bear', text: 'Fire does not drive a bear off. A burning bear comes straight for you.' },
		{ id: 'bear-honey', about: 'cave bear', text: 'A bear will go a long way for food, and further for honey.' },
		{ id: 'bear-daze', about: 'cave bear', text: 'A bear shakes off a blow to the head in half the time a man would.' },
		// The ooze and the slug
		{ id: 'ooze-salt', about: 'sewer ooze', text: 'Salt burns an ooze, and a line of salt it will not cross.' },
		{ id: 'ooze-ceiling', about: 'sewer ooze', text: 'Oozes cling to ceilings and drop on those beneath. Look up before you pass under.' },
		{ id: 'ooze-bars', about: 'sewer ooze', text: 'An ooze goes through bars and portcullises as if they were not there, and climbs any wall.' },
		{ id: 'ooze-stuck', about: 'sewer ooze', text: 'What you throw at an ooze sticks in it. When it dies, all it holds drops out, and some carry gold.' },
		{ id: 'ooze-wall', about: 'sewer ooze', text: 'Strike an ooze clinging to a wall or ceiling and it may let go.' },
		{ id: 'slug-salt', about: 'giant slug', text: 'Salt burns a slug, and a slug will not cross a line of salt.' },
		// Water creatures and fliers
		{ id: 'gar-wait', about: 'gar', text: 'A gar hangs still a long while before it darts, and only where you can see it. Do not linger before it.' },
		{ id: 'lamprey-ceiling', about: 'cave lamprey', text: 'Lampreys hang from wet ceilings and drop onto the face of whoever passes under. Once fastened, only its death removes it.' },
		{ id: 'pale-bat-dive', about: 'pale bat', text: 'A pale bat dives only from in front of you. Strike it as it comes and it breaks off.' },
		{ id: 'pale-bat-close', about: 'pale bat', text: 'Strike a pale bat close and it drops stunned into the water, floating, until it wakes.' },
		{ id: 'bat-stone', about: 'giant bat', text: 'A stone that hits a bat anywhere stuns it.' },
		{ id: 'ghost-walls', about: 'ghost', text: 'Ghosts and wraiths drift through much that stops the living. Walls will not save you.' },
		// Goblins and other people
		{ id: 'goblin-fire', about: 'goblin', text: 'A burning goblin rages and comes for you. Goblins will not wash oil off themselves.' },
		{ id: 'folk-water', about: 'man', text: 'Those with wits run for water when they burn, and wash off oil before anything lights it.' },
		// Every creature
		{ id: 'mind-fire', about: 'creatures', text: 'Thinking creatures run from fire. The mindless dead, oozes and slugs walk into it and burn.' },
		{ id: 'stone-head', about: 'creatures', text: 'A stone to the head dazes most living things for a while.' },
		{ id: 'salt-eyes', about: 'creatures', text: 'Salt thrown in the eyes blinds those that see.' },
		{ id: 'oil-soaked', about: 'creatures', text: 'Anyone soaked in oil catches fire from the first flame they touch.' },
		{ id: 'shield', about: 'creatures', text: 'A door or a chest\'s lid held before you takes a blow meant for you.' },
		// Hiding
		{ id: 'sneak', about: 'stealth', text: 'Stoop low and you are seen only from nearer, and your steps are not heard. Run and you are heard from far off.' },
		{ id: 'light-seen', about: 'stealth', text: 'A light in your hand shows you to everything that sees, from several paces farther off.' },
		{ id: 'pitch-hide', about: 'stealth', text: 'Smeared in black pitch, no eye finds you, though ears and noses still may.' },
		{ id: 'muffled', about: 'stealth', text: 'Under water or in pitch, little sound reaches you or carries from you.' },
		// Traps
		{ id: 'gout-plate', about: 'fire gout', text: 'A fire plate has a ring at its middle. It burns whoever weighs it, and goes on burning a little after they step off.' },
		{ id: 'gout-small', about: 'fire gout', text: 'Small creatures are too light to set off a fire plate.' },
		{ id: 'gout-plug', about: 'fire gout', text: 'A stone in a fire plate\'s vent keeps it cold.' },
		{ id: 'fireball-crawl', about: 'fireball shooter', text: 'Fireballs fly at chest height down the hall. Crawl under them.' },
		{ id: 'fireball-plug', about: 'fireball shooter', text: 'Something stuffed into a fireball shooter\'s nozzle silences it, until it is taken back out.' },
		{ id: 'fireball-shield', about: 'fireball shooter', text: 'A shield stops a fireball, but not the flame from a fire plate.' },
		{ id: 'spear-button', about: 'wall spear', text: 'Wall spears fly across the hall, high and low, when the button in the floor is pressed. Crawling will not save you.' },
		{ id: 'spear-over', about: 'wall spear', text: 'Leap over a spear trap from high enough and its spears pass beneath you.' },
		{ id: 'spear-plug', about: 'wall spear', text: 'Plugging the spear holes is useless: the spears push the plugs out.' },
		{ id: 'trap-apart', about: 'traps', text: 'A wrench takes a trap apart. Fire plates and shooters give up their oil, and spear walls their spears.' },
		// Water
		{ id: 'breath', about: 'water', text: 'You can hold your breath about fifteen heartbeats\' worth, then the water starts to kill you.' },
		{ id: 'air-vent', about: 'water', text: 'Bubbling vents in flooded floors give air. Stand over one to breathe.' },
		{ id: 'air-pocket', about: 'water', text: 'Flooded places hide pockets of air above. Swim up to find them.' },
		{ id: 'flame-water', about: 'water', text: 'A carried flame goes out when your head goes under, and will not light under water.' },
		{ id: 'water-fire', about: 'water', text: 'Burning? Get under water, all of you, and the fire is out.' },
		{ id: 'water-spares', about: 'water', text: 'Fire that finds you wet only dries you. The next one burns.' },
		{ id: 'water-oil', about: 'water', text: 'Water washes oil off whoever steps into it.' },
		// Fire and oil
		{ id: 'flask-flame', about: 'oil', text: 'A flask of oil thrown into an open flame bursts into a great gout of fire.' },
		{ id: 'flask-soak', about: 'oil', text: 'A flask of oil breaking over a creature soaks it. Then any flame sets it burning.' },
		{ id: 'vent-spray', about: 'oil', text: 'A naphtha vent put out sprays its oil across the room until it is lit again.' },
		{ id: 'oil-spreads', about: 'oil', text: 'Burning oil spreads across a pool of it.' },
		// Marsh gas
		{ id: 'gas-green', about: 'marsh gas', text: 'Green lamps and green vents mean marsh gas. It gathers under the ceilings.' },
		{ id: 'gas-flame', about: 'marsh gas', text: 'Any open flame, or a lit lantern carried in, sets marsh gas off.' },
		{ id: 'gas-wrench', about: 'marsh gas', text: 'A wrench shuts a gas leak.' },
		{ id: 'gas-fades', about: 'marsh gas', text: 'Marsh gas fades if left alone for a few minutes.' },
		{ id: 'gas-ears', about: 'marsh gas', text: 'A blast leaves ears ringing, deaf to everything, longer the closer you were.' },
	];
	let TacticById = {};
	for( let t of Tactics ) {
		if( typeof t.id != 'string' || !t.id ) throw new Error( 'Tactics: a row has no id (js/tactics.js): '+JSON.stringify( t ) );
		if( TacticById[t.id] ) throw new Error( 'Tactics: two rows are '+t.id+' (js/tactics.js)' );
		if( typeof t.about != 'string' || !t.about ) throw new Error( 'Tactics.'+t.id+' is about nothing (js/tactics.js)' );
		if( typeof t.text != 'string' || t.text.length < 10 ) throw new Error( 'Tactics.'+t.id+' has no text (js/tactics.js)' );
		TacticById[t.id] = t;
	}

	// What each class of creature shrugs off and what it dreads, taught from its own list (js/entities.js, ClassDefences),
	// never written here (Ken, 20 Dec 2026: "I definitely warn you against writing such by hand"): a row for each of its
	// outcomes, from these words. A class, an outcome or a type with no words here throws.
	let ClassWords = { undead: 'the dead', skeleton: 'skeletons', ooze: 'oozes', demon: 'demons', construct: 'the made things of metal', plant: 'walking trees', lunar: 'the moon\'s children' };	// each of them many
	let OutcomeWords = { immune: 'take no harm from', resistant: 'take but half the harm of', vulnerable: 'suffer doubly from' };
	let TypeWords = { cut: 'blades', chop: 'axes', stab: 'spear points', bash: 'clubs, stones and fists', bite: 'teeth', claw: 'claws', burn: 'fire', corrode: 'salt', suffocate: 'drowning', rot: 'rot', freeze: 'frost', shock: 'lightning' };
	let teachDefences = (defences) => {
		let word = (words,key,table) => { if( !words[key] ) throw new Error( 'Tactics.teachDefences: '+table+' (js/tactics.js) has no words for '+key ); return words[key]; };
		for( let cls in defences ) for( let outcome in defences[cls] ) {
			let types = defences[cls][outcome].map( type => word( TypeWords, type, 'TypeWords' ) );
			if( !types.length ) continue;	// an empty list: nothing to teach
			let who = word( ClassWords, cls, 'ClassWords' ), what = word( OutcomeWords, outcome, 'OutcomeWords' );
			let list = types.length == 1 ? types[0] : types.slice( 0, -1 ).join( ', ' )+' or '+types[types.length-1];
			let row = { id: cls+'-'+outcome, about: cls, text: who[0].toUpperCase()+who.slice(1)+' '+what+' '+list+'.' };
			if( TacticById[row.id] ) throw new Error( 'Tactics.teachDefences: two rows are '+row.id );
			Tactics.push( row );
			TacticById[row.id] = row;
		}
	};

	return {
		teachDefences: teachDefences,
		Tactics: Tactics,
		TacticById: TacticById,
	};
});
