Module.add('itemKinds',function() {

	// Item kinds (Ken, 13 Dec 2026: an item kind "is the specific thing (sword, oil lamp, wardrobe), its use the broad
	// class (weapon, light, furniture)"; one table shared with community, grown as play needs a kind; design.md, the
	// placeholder plan, S4; manuals/items.md). vox holds the master table (Ken, 18 Dec 2026, x1-x4); community reads it
	// (node tools/itemKinds.js) and proposes new kinds in its itemKinds.json, which vox takes in here as placeholders.
	//
	// Each row, keyed by its id (lowercase words, never renamed: a thing's name is its kind's id, js/play.js thing):
	//   name         what is shown
	//   brief        what it is, in a few words (community's judge matches a thing named in talk against these)
	//   carried      true: it can be in the hand or the pack (js/play.js, Things: its sprite)
	//   stands       true: it stands in the world as blocks, built (js/dataBlocks.js, Buildables); a door is both
	//   use          its broad class, one of ItemUses (community's tools/things.js, USES)
	//   placeholder  true: a kind community proposed that vox can't draw or make yet (look: null); a thing of it is
	//                refused, saying so (js/play.js, thing). Rows not placeholders leave it out.
	//   by, said     a placeholder's, as community proposed it: who named it, and the words it was named by
	//
	// What a kind does is in vox's tables keyed by the same id (js/play.js: PileMax, Lights, Hurled, Bulky,
	// Treasures, Bags, Uses; js/combat.js, Weapons), each checked against this table as it loads (x1).
	// Ordinary blocks (stone, ore in the wall, a lamp on its wall) are no item kinds: only what one carries or builds.

	// community's broad classes (tools/things.js, USES), as community has them: tools/community.js says when they differ.
	let ItemUses = [ 'food', 'drink', 'tool', 'weapon', 'armour', 'clothing', 'container', 'light', 'furniture', 'fixture', 'door', 'medicine', 'potion', 'trade good', 'treasure', 'book', 'toy', 'instrument', 'ritual', 'other' ];

	let carried = (use,brief) => ( { brief: brief, carried: true, stands: false, use: use } );
	let built = (use,brief) => ( { brief: brief, carried: false, stands: true, use: use } );

	let ItemKinds = {
		// ---- counted in the pack ----
		'gold':				carried( 'treasure', 'coins and bits of gold, counted' ),
		'food':				carried( 'food', 'a ration of food, counted, eaten to stay fed' ),
		'key':				carried( 'tool', 'a plinth\'s key that opens a locked door' ),
		// ---- the dungeons' locks and their keys (js/story.js) ----
		'iron key':			carried( 'tool', 'a heavy key to one lock' ),
		'lever':			carried( 'tool', 'a lever\'s handle, fitted to work a mechanism' ),
		'drain lever':		carried( 'tool', 'the handle that works a drain' ),
		'gate wheel':		carried( 'tool', 'the wheel that winds a gate up' ),
		'crowbar':			carried( 'tool', 'an iron bar that prises things open' ),
		'torch':			carried( 'light', 'a burning brand' ),
		'rope':				carried( 'tool', 'a coil of rope' ),
		// ---- tools ----
		'pickaxe':			carried( 'tool', 'digs out dirt, stone, brick, salt and ore' ),
		'shovel':			carried( 'tool', 'digs dirt, sand, gravel and salt' ),
		'hammer':			carried( 'tool', 'builds stalk furniture where one aims' ),
		'wrench':			carried( 'tool', 'takes traps apart, jams portcullises, takes doors off their hinges' ),
		'empty flask':		carried( 'container', 'a glass flask that takes up naphtha, pitch or water' ),
		'bone meal':		carried( 'other', 'ground bone that spreads moss, slime or algae, or draws on a floor' ),
		// ---- weapons and what's thrown ----
		'club':				carried( 'weapon', 'a heavy stalk club' ),
		'war hammer':		carried( 'weapon', 'a long-hafted hammer of war' ),
		'spear':			carried( 'weapon', 'a spear, thrown' ),
		'rock':				carried( 'weapon', 'a stone to throw, or to plug a trap\'s hole' ),
		'flask of naphtha':	carried( 'weapon', 'a flask of naphtha that bursts into fire where it breaks' ),
		'flask of pitch':	carried( 'other', 'a flask of thick pitch that clings where it breaks' ),
		'flask of water':	carried( 'drink', 'a flask of water' ),
		'salt':				carried( 'trade good', 'salt, the world\'s money; it burns slugs and oozes' ),
		'chest lid':		carried( 'armour', 'a chest\'s lid, held up as a shield' ),
		// ---- the memorials an important one who dies leaves (js/play.js, Memorials), each its own inscription ----
		'small memorial':	carried( 'ritual', 'a little memorial stone, in memory of someone small' ),
		'memorial':			carried( 'ritual', 'a headstone in memory of someone, carried in the hand' ),
		// ---- lights ----
		'lantern':			carried( 'light', 'a lantern one carries' ),
		'oil lamp':			carried( 'light', 'a small oil lamp taken down from its place' ),
		'large oil lamp':	carried( 'light', 'a large oil lamp taken down from its place' ),
		'candle':			carried( 'light', 'a wax candle' ),
		'gas lantern':		carried( 'light', 'a green gas lantern off its pipe: no gas, no light' ),
		'little sun':		carried( 'light', 'a little magic sun that hangs where it is set' ),
		'town sun':			carried( 'light', 'a town\'s magic sun that hangs where it is set' ),
		'great sun':		carried( 'light', 'a great magic sun that hangs where it is set' ),
		// ---- treasures (js/play.js, Treasures) ----
		'golden fish':		carried( 'treasure', 'a golden fish: one swims as fast as one walks' ),
		'golden spider':	carried( 'treasure', 'a golden spider: one climbs any wall' ),
		'golden frog':		carried( 'treasure', 'a golden frog: one leaps further' ),
		'golden cheetah':	carried( 'treasure', 'a golden cheetah: one sprints faster' ),
		'golden dolphin':	carried( 'treasure', 'a golden dolphin: one holds one\'s breath longer' ),
		'golden mouse':		carried( 'treasure', 'a golden mouse: one crawls nearly as fast as one walks' ),
		'golden owl':		carried( 'treasure', 'a golden owl: one sees in the dark' ),
		// ---- bags ----
		'backpack':			carried( 'container', 'a backpack: four more slots in the pack' ),
		'sack':				carried( 'container', 'a sack: two more slots in the pack' ),
		// ---- found, dug, gathered ----
		'rock salt':		carried( 'trade good', 'a heavy lump of salt dug in a salt mine, to be refined' ),
		'gold ore':			carried( 'trade good', 'ore with gold in it, dug from a quartz vein' ),
		'dead flesh':		carried( 'other', 'rotting flesh that some beasts eat' ),
		'wax':				carried( 'trade good', 'beeswax from a wild hive\'s comb' ),
		'honey':			carried( 'food', 'honey from a comb; bears love it' ),
		'book':				carried( 'book', 'a book from a bookcase' ),
		'stalk plank':		carried( 'other', 'a plank of stalk, to build with' ),
		// ---- built: stand in the world (js/dataBlocks.js, Buildables) ----
		'door':				Object.assign( built( 'door', 'a stalk door; off its hinges, carried as a shield' ), { carried: true } ),
		'chest':			built( 'container', 'a stalk chest with a lid' ),
		'barrel':			built( 'container', 'a stalk barrel' ),
		'crate':			built( 'container', 'a stalk crate' ),
		'table':			built( 'furniture', 'a stalk table' ),
		'bench':			built( 'furniture', 'a stalk bench to sit on' ),
		'cot':				built( 'furniture', 'a stalk cot to sleep on' ),
		'bookcase':			built( 'furniture', 'a stalk bookcase' ),
		'weapon rack':		built( 'furniture', 'a rack that holds a weapon' ),
		'bow rack':			built( 'furniture', 'a rack of bows' ),
		'sickbed':			built( 'furniture', 'a bed for the sick' ),
		'training dummy':	built( 'fixture', 'a dummy to train at arms on' ),
		'workbench':		built( 'fixture', 'a carpenter\'s workbench' ),
		'writing desk':		built( 'fixture', 'a scribe\'s writing desk' ),
		'jeweler\'s bench':	built( 'fixture', 'a jeweler\'s bench' ),
		'easel':			built( 'fixture', 'a painter\'s easel' ),
		'brewing vat':		built( 'fixture', 'a brewer\'s vat' ),
		'spinning wheel':	built( 'fixture', 'a spinner\'s wheel' ),
		// ---- community's proposals, taken in (placeholder: true, with its by and said), go below ----
	};

	// Checked as loaded: each row's fields, its use one of ItemUses, carried or standing or both.
	for( let id in ItemKinds ) {
		let k = ItemKinds[id], bad = (why) => new Error( 'ItemKinds[\''+id+'\'] (js/itemKinds.js): '+why );
		if( id !== id.toLowerCase() || !/^[a-z][a-z' -]*$/.test( id ) ) throw bad( 'an id is lowercase words' );
		k = ItemKinds[id] = Object.assign( { id: id, name: k.name || id }, k );	// name genuinely optional: most are shown as their id
		if( typeof k.brief != 'string' || !k.brief ) throw bad( 'no brief' );
		if( typeof k.carried != 'boolean' || typeof k.stands != 'boolean' || !( k.carried || k.stands ) ) throw bad( 'carried and stands are true or false, one of them true' );
		if( !ItemUses.includes( k.use ) ) throw bad( 'use '+k.use+', none of ItemUses' );
		if( k.placeholder !== undefined && k.placeholder !== true ) throw bad( 'placeholder is true or left out' );
		if( k.placeholder && ( typeof k.by != 'string' || !Array.isArray( k.said ) ) ) throw bad( 'a placeholder says by (who named it) and said (its words), as community proposed it' );
	}

	// ---- Damage types (Ken, 20 Dec 2026; manuals/creatures.md, "Damage types") ----
	// What a blow does its harm by, each a verb. Every row that harms names one (type): Weapons (js/combat.js), Hurled
	// (js/play.js), Attacks and Conditions (js/entities.js), TrapKinds (js/traps.js), a block's fire (js/dataBlocks.js). What a
	// kind is to each is js/entities.js's (ClassDefences, KindDefences). Here, as every table with a type loads after this one.
	// Only what something uses: a blow, or a list of what a kind shrugs off.
	let DamageTypes = [ 'cut', 'chop', 'stab', 'bash', 'bite', 'claw', 'burn', 'corrode', 'suffocate', 'rot', 'freeze', 'shock' ];	// rot, freeze, shock: Flogue's, its creatures' (js/entities.js, FlogueKinds)
	// type, or a loud error naming whose it is.
	let damageType = (type,whose) => {
		if( !DamageTypes.includes( type ) ) throw new Error( whose+' has the damage type '+type+', not one of '+DamageTypes.join( ', ' )+' (js/itemKinds.js, DamageTypes)' );
		return type;
	};

	return { ItemKinds: ItemKinds, ItemUses: ItemUses, DamageTypes: DamageTypes, damageType: damageType };
});
