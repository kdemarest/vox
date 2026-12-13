Module.add('community',function() {

	// Community's words in vox's, ahead of the integration (Ken, 12 Dec 2026: "now we need to look at what
	// community is doing, and get placeholders in place, here, in anticipation of an integration";
	// design.md, "Community: the placeholders"). Community (/sdcard/dev/community) writes each game's world
	// and its towns' quest cards; a card sends the player away to places, each an Area in vox's words
	// (community's cards.js, place: "an away place: { hint, area, kind, region, name }"), puts things there
	// to find (things) and roles there to fight (foes). This file says what each of community's ids is in
	// vox, and what vox does with each field of an area's story: something, or "not yet", said aloud.
	//
	// Nothing here reads community's files: the game runs without them. tools/community.js checks these
	// tables against community's own (canonCore.js, canon.js, cards.js) and fails on any drift.
	//
	// An area's story (spec.story, optional: Areas, Compose.area), as a card gives it:
	//   area     community's id for the area: a world place's ('varnitaGate') or a card's new one ('area3a')
	//   name     what the story calls it, or null: not named yet
	//   region   the world place it opens off (a region: Kinds.region)
	//   layer    one of Layers, or null: the card didn't say
	//   people   who built it and who dwells there now, { builders, dwellers }, each one of Peoples, or null
	//   shows    what one finds on arriving, a sentence or two, or null (canon.js, Canon.areaStoryShape)
	//   things   [ { is: words, name: words or null, with: words or null } ]: what the card puts there to find,
	//            name what the story says it really is (canon.js, Canon.thingStoryShape)
	//   foes     [ { role: words } ]: the card's roles fought there
	// What vox reads of it is in Reads; everything else is listed in the composition's text as not read yet.

	// Community's kinds of area (canonCore.js, Canon.Core.dungeons, "the dungeon kinds vox builds"; and
	// 'region', canon.js, Canon.placeShape.areaKind) as vox's areaKind (StoryPlans, js/story.js); words, the
	// other ways community writes it (its regions' letsOnto: 'deep halls'). A row with no areaKind is one vox
	// can't build yet; notYet says why. Community also writes a place's kind in free words ("a buried city",
	// "a toll hall", "a hive"): vox builds none of those until a row here names it.
	let Kinds = {
		crypt:		{ areaKind: 'crypt', words: [] },
		sewer:		{ areaKind: 'sewer', words: [] },
		cistern:	{ areaKind: 'cistern', words: [] },
		cave:		{ areaKind: 'cave', words: [] },
		deepHalls:	{ areaKind: 'deephall', words: [ 'deep halls' ] },
		mines:		{ areaKind: 'mines', words: [] },
		region:		{ areaKind: null, words: [], notYet: 'a region is made from its world place, which says its kind of region (Community.regionSpecOf; RegionKinds); an away place says none' },
	};

	// Community's kinds of region (canon.js, Canon.regionKinds; Ken, 12 Dec 2026: "a region IS a type of area (a
	// navigable map of blocks). but any area can contain whatever content; it just happens to be a hub"; "an
	// appropriate region lets onto matching areas"): a wide, open Area that other Areas open off. Each will be a
	// row of vox's RegionShapes (js/organizeRegion.js), built: true once it is; notYet says why one isn't. Community
	// keeps which kinds of Area each lets onto (letsOnto); vox's row says which of them its gates lead to so far.
	let RegionKinds = {
		subterraneanValley:	{ built: true },	// 12 Dec 2026, asked for first: RegionShapes.subterraneanValley
		surfaceValley:		{ built: false, notYet: 'not asked for yet: a valley under the open, dark sky' },
		frozenPlain:		{ built: false, notYet: 'not asked for yet: open ice or glass under the sky' },
		shaft:				{ built: false, notYet: 'not asked for yet: a vast natural shaft between the layers, its ledges a hub' },
		deepWay:			{ built: false, notYet: 'not asked for yet: a tall Ilargian road with side ways off it' },
	};

	// Community's layers of place (canon.js, Canon.placeShape.layer; guidance/Core Canon.md, the layers), each at
	// the level vox stands an area of it (js/levels.js; vox's reading, 13 Dec 2026: the surface at ordinary
	// altitude, the inhabited deep where play starts, the wild deep and the far deep further down). A card that
	// says no layer is at play's level, where the towns are. Depth will set its foes' strength too (Core Canon:
	// Balgur's minions grow stronger the deeper one goes).
	let LayerLevels = { 'the frozen surface': 2, 'the inhabited deep': 7, 'the wild and abandoned deep': 9, 'the far deep': 12 };
	let Layers = Object.keys( LayerLevels );
	let levelOf = (story) => story.layer === null ? Levels.play : LayerLevels[story.layer];

	// Community's peoples (canonCore.js, Canon.Core.lineages, kind 'people') as vox's Styles (js/purposes.js).
	// A people with no style is built as no one yet; notYet says why.
	let NoStyle = 'no style of theirs yet (Styles, js/purposes.js): a style is data, a row to add when an area of theirs is wanted';
	let Peoples = {
		humans:		{ style: 'human' },
		dwarves:	{ style: 'dwarven' },
		gnomes:		{ style: null, notYet: NoStyle },
		goblins:	{ style: null, notYet: NoStyle },
		kobolds:	{ style: null, notYet: NoStyle },
		ogres:		{ style: null, notYet: NoStyle },
		trolls:		{ style: null, notYet: NoStyle },
		elves:		{ style: null, notYet: NoStyle+'; they live only inside the moon (Core Canon), so their works are ruins' },
	};

	// The story's fields, and what vox does with each now: a step that reads it, or null, not yet.
	let Reads = {
		area:		'the area\'s name in the game when the story names none (Area.name)',
		name:		'the area\'s name in the game (Area.name)',
		region:		null,
		layer:		null,
		people:		null,
		shows:		null,
		things:		null,
		foes:		null,
	};

	for( let k in Kinds ) {
		let r = Kinds[k];
		if( r.areaKind === null ? typeof r.notYet != 'string' : !StoryPlans[r.areaKind] ) throw new Error( 'Community.Kinds.'+k+': areaKind '+r.areaKind+' is no StoryPlans entry, or null with no notYet (js/community.js)' );
	}
	for( let name in StoryPlans ) if( !Object.values( Kinds ).some( r => r.areaKind == name ) ) throw new Error( 'Community.Kinds: vox\'s areaKind '+name+' is none of community\'s kinds (js/community.js; community\'s canonCore.js, dungeons, lists the kinds vox builds)' );
	for( let k in Peoples ) {
		let r = Peoples[k];
		if( r.style === null ? typeof r.notYet != 'string' : !Styles.table[r.style] ) throw new Error( 'Community.Peoples.'+k+': style '+r.style+' is no Styles.table entry, or null with no notYet (js/community.js)' );
	}

	// Each built, or not with its notYet; a built one's row of RegionShapes is checked as that loads (js/organizeRegion.js).
	for( let k in RegionKinds ) if( RegionKinds[k].built !== true && ( RegionKinds[k].built !== false || typeof RegionKinds[k].notYet != 'string' ) ) throw new Error( 'Community.RegionKinds.'+k+': built true, or false with its notYet (js/community.js)' );
	// The row of Kinds community's kind k is, by its id or its words; null where vox has none.
	let kindOf = (k) => Kinds[k] || Object.values( Kinds ).find( r => r.words.includes(k) ) || null;

	let Community = {
		Kinds: Kinds, RegionKinds: RegionKinds, Layers: Layers, Peoples: Peoples, Reads: Reads, kindOf: kindOf,
		// Story s checked whole against its shape, loudly: who sent it (what) is in every error.
		check(s,what) {
			let bad = (why) => new Error( what+': its story (spec.story, js/community.js) '+why+': '+JSON.stringify( s ) );
			if( !s || typeof s != 'object' ) throw bad( 'is no object' );
			for( let k in s ) if( !( k in Reads ) ) throw bad( 'has '+k+', none of '+Object.keys( Reads ).join(', ') );
			for( let k in Reads ) if( !( k in s ) ) throw bad( 'has no '+k+' (null where the card says nothing)' );
			if( typeof s.area != 'string' || !s.area ) throw bad( 'has no area id' );
			if( s.name !== null && typeof s.name != 'string' ) throw bad( 'has a name neither words nor null' );
			if( s.region !== null && typeof s.region != 'string' ) throw bad( 'has a region neither a world place\'s id nor null' );
			if( s.layer !== null && !Layers.includes( s.layer ) ) throw bad( 'has layer '+s.layer+', none of '+Layers.join('; ') );
			if( s.people !== null ) for( let side of [ 'builders', 'dwellers' ] ) if( !Peoples[ s.people[side] ] ) throw bad( 'has people.'+side+' '+s.people[side]+', none of '+Object.keys( Peoples ).join(', ') );
			if( s.shows !== null && typeof s.shows != 'string' ) throw bad( 'has shows neither words nor null' );
			if( !Array.isArray( s.things ) || s.things.some( t => typeof t.is != 'string' || [ t.name, t.with ].some( v => v !== null && typeof v != 'string' ) ) ) throw bad( 'has things not a list of { is, name, with }' );
			if( !Array.isArray( s.foes ) || s.foes.some( f => typeof f.role != 'string' ) ) throw bad( 'has foes not a list of { role }' );
			return s;
		},
		// What of story s vox doesn't read yet, in words, one line each: the composition keeps them
		// (comp.storyUnread) and prints them, never quietly dropping them.
		unread(s) {
			let out = [];
			for( let k in Reads ) {
				if( Reads[k] ) continue;
				let v = s[k];
				if( v === null || ( Array.isArray( v ) && !v.length ) ) continue;	// the card says nothing of it
				out.push( 'story.'+k+' '+JSON.stringify( v )+': not read yet (js/community.js, Reads)' );
			}
			if( s.people ) for( let side of [ 'builders', 'dwellers' ] ) if( Peoples[ s.people[side] ].notYet ) out.push( 'story.people.'+side+' '+s.people[side]+': '+Peoples[ s.people[side] ].notYet );
			return out;
		},
		// A card's away place (community's cards.js, place: { hint, area, kind, region, name }) as vox's area
		// spec (js/areas.js), its seed from its id. written: for a new area, what the town's story wrote of it
		// (canonData.js, quests.stories[].areas[]: { area, name, kind, shows }), or null (a place of the world,
		// or a card whose story isn't written); story: the rest (layer, people, things, foes). Loud where vox
		// can't build it yet: a region, a kind in words vox has no row for, a new area with no kind written.
		// A world place that is a region (community's canonWorld.js, places[]: { id, name, areaKind: 'region',
		// regionKind }) as vox's area spec, its seed from its id, its rock the kind's own theme (RegionShapes);
		// story: the rest, as specOf's. Loud for a kind of region vox doesn't build yet.
		regionSpecOf(place,story) {
			if( place.areaKind != 'region' ) throw new Error( 'Community.regionSpecOf: '+place.id+' is a '+place.areaKind+', no region' );
			let rk = RegionKinds[place.regionKind];
			if( !rk ) throw new Error( 'Community.regionSpecOf: '+place.id+' is a region of kind '+place.regionKind+', none of '+Object.keys( RegionKinds ).join(', ') );
			if( !rk.built ) throw new Error( 'Community.regionSpecOf: '+place.id+' is a '+place.regionKind+': '+rk.notYet );
			let s = Community.check( Object.assign( { area: place.id, name: place.name || null, region: null, shows: null }, story ), 'Community.regionSpecOf '+place.id );
			return { kind: 'region', plan: RegionShapes[place.regionKind].theme, regionKind: place.regionKind, seed: mixSeed( 'community', place.id ) % 100000, level: levelOf( s ), story: s };
		},
		specOf(away,written,story) {
			if( written && written.area != away.area ) throw new Error( 'Community.specOf: the story written for '+written.area+' is given for '+away.area );
			let kind = away.kind !== null ? away.kind : written ? written.kind : null;
			if( kind === null ) throw new Error( 'Community.specOf: '+away.area+' is a new area whose kind the story hasn\'t written yet (community\'s cards.js, place: kind null; canonData.js, quests.stories[].areas[].kind); vox needs one of '+Object.keys( Kinds ).join(', ') );
			let k = kindOf( kind );
			if( !k ) throw new Error( 'Community.specOf: '+away.area+' is a '+kind+', and vox builds none yet: its kinds are '+Object.keys( Kinds ).join(', ')+' (js/community.js, Kinds)' );
			if( !k.areaKind ) throw new Error( 'Community.specOf: '+away.area+' is a '+kind+': '+k.notYet );
			let s = Community.check( Object.assign( { area: away.area, name: away.name !== null ? away.name : written ? written.name : null, region: away.region, shows: written ? written.shows : null }, story ), 'Community.specOf '+away.area );
			return { kind: 'dungeon', plan: k.areaKind, seed: mixSeed( 'community', away.area ) % 100000, level: levelOf( s ), story: s };
		},
	};

	return {
		Community: Community,
	};
});
