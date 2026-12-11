Module.add('organizeMine',function() {

	// The mines (Ken, 9–10 Dec 2026), dug by their own organizer for the composition (js/compose.js), not
	// laid out by the blu: "a mine would dig through all kinds of rock, and i imagine probably has narrower
	// one by or two by corridors"; "redo mines as a series of fairly small rooms, which will basically be
	// the intersections or storage rooms in the mine, and then always with plenty of short branches";
	// "entering a level has to not have a monster, so i imagine entry rooms at each level with multiple
	// shafts going off"; "each floor's rooms should look quite different, so players can tell them apart";
	// "horizontal shafts may ascend or descend gently"; "consider what the mine is for ... gold and salt.
	// salt mines have much bigger chambers. gold mines follow veins." And of who is in it: "working mine
	// has sentient miners. kobolds mine three blocks tall instead of two. abandoned has monsters. ancient
	// mine from a lost civilization might be quite different"; "we need unsanctioned mine as a type.
	// paranoid wildcatters work there, all aggressive. the civilized mine has a gated (probably portcullis)
	// entrance with a foreman standing beside it ... nobody attacks you ... parts of even sanctioned mines,
	// maybe entire levels, can still be flooded, or abandoned."
	//
	//   Compose.area( { organizer: 'mine', areaKind: 'mines', seed: 7, purpose: 'gold', state: 'working' }, { lookAnyway: true } )
	//     purpose (gold, salt) and state (MineStates) optional: else drawn from the seed by their shares
	//
	// How a mine is dug (lay): its levels one under another, each a plan of columns (feet and top) on
	// the mine's floor plan. Each level has its landing at the middle, the shaft station: its ladder's
	// winze in an alcove off it down to the next landing, nothing hostile ever in it, several tunnels
	// leaving it. Its rooms are placed round it (a gold mine's half on its veins), joined by tunnels
	// routed through the rock (route: an A* that turns little, follows the veins, and keeps off the rooms
	// it isn't joining): a spanning tree, a few loops, and the landing joined to its nearest two or
	// three. A tunnel is a drift (people dig them 1 wide, 2 high) or a main way (2 by 3), and rises or
	// falls a block at a time, at most a block in three (slope). Branches leave the tunnels short and
	// straight, ending at an ore face, a cache, or a storage compartment behind a door. Level 0 has the
	// adit too, where one arrives from town, joined to its landing by a main way; a working mine's has
	// its gate, a portcullis, and its foreman beside it (gate).
	//
	// The blocks (carve): all rock, every block of it, since a pickaxe digs into it (the mines' digging,
	// to come); the grid's own shell bedrock. Each block's rock is its band's, each level's band its own
	// (MineLooks, rockAt), crossed by a gold mine's veins of quartz and gold (veins) and seams of other
	// ore; floors, steps and timber the level's. Timber sets along people's tunnels; lanterns as the
	// mine's state and the level's lighting say.
	//
	// What it records: the rock (its volume); each room a carved space; each tunnel a connector, and
	// each winze a ladder; the way to town a teleporter from the adit.

	let { Mat, MatName, bk, ck, isOpen } = CarveParts;

	// ---------- the tables ----------

	// What a mine is dug for (Ken, 10 Dec 2026). levels, gap (blocks between a level's floor and the next),
	// rooms a level (not its landing), each room's size and height, branches a level, veins (gold's), the
	// rocks its levels' bands are drawn from (a level each, none twice till all are used), seams of ore in
	// them by weight, the vein's blocks, and the fine salt's pockets a level.
	let MineKinds = {
		gold: { share: 60, plan: [56,68], levels: [2,4], gap: [10,12], rooms: [4,7], room: { w: [4,7], d: [4,7], h: [3,4] }, landing: 7, pillars: null,
			branches: [8,13], veins: [2,4], rocks: [ 'STONE', 'SLATE', 'SANDSTONE', 'ROUGH_STONE' ], seams: { IRON: 2, COAL: 2, COPPER: 1 },
			vein: { QUARTZ: 70, GOLD: 30 }, fine: null },
		salt: { share: 40, plan: [70,80], levels: [2,3], gap: [11,13], rooms: [3,5], room: { w: [11,17], d: [11,17], h: [4,6] }, landing: 9, pillars: { every: 5, size: 2 },
			branches: [5,9], veins: [0,0], rocks: [ 'ROCK_SALT', 'ROCK_SALT_PINK', 'ROCK_SALT_GREY' ], seams: { STONE: 1 },
			vein: null, fine: { block: 'FINE_SALT', pockets: [2,4] } },
	};
	// Who dug it and who is there now (Ken, 10 Dec 2026). abandonedLevels: % of its levels below the
	// first given up (a working mine's: the vermin's, unlit). lit: % of tunnel lanterns lit. flood: %
	// chance its bottom level is flooded, then the one over it, and so on, up to most levels, never the
	// first (Ken: "the lower levels of a mine often flood, and sometimes an entire level or two could be
	// flooded ... parts of even sanctioned mines, maybe entire levels, can still be flooded"). traps: its
	// story's traps level (js/traps.js, Levels; the kit's traps, design.md, Kits, K4): none where folk
	// work it or worked it (Ken: "nobody attacks you"), low where the paranoid and the kobolds guard
	// their claims, medium in the lost civilization's.
	let MineStates = {
		working:		{ share: 35, diggers: 'people',   dwellers: 'miners',      lit: 100, gate: true,  abandonedLevels: 25, flood: { chance: 30, most: 1 }, traps: 'none' },
		unsanctioned:	{ share: 15, diggers: 'people',   dwellers: 'wildcatters', lit: 70,  gate: false, abandonedLevels: 0, flood: { chance: 30, most: 1 }, traps: 'low' },
		kobold:			{ share: 20, diggers: 'kobolds',  dwellers: 'kobolds',     lit: 30,  gate: false, abandonedLevels: 0, flood: { chance: 25, most: 1 }, traps: 'low' },
		abandoned:		{ share: 20, diggers: 'people',   dwellers: 'vermin',      lit: 10,  gate: false, abandonedLevels: 0, flood: { chance: 60, most: 2 }, traps: 'none' },
		ancient:		{ share: 10, diggers: 'ancients', dwellers: 'guardians',   lit: 20,  gate: false, abandonedLevels: 0, flood: { chance: 50, most: 2 }, traps: 'medium' },
	};
	// How they dig: a drift's and a main way's width and height; mainShare, % of tunnels between rooms
	// that are main ways; timber, a set every that many blocks along a straight level run (0 none);
	// lining, the block a tunnel's walls and ceiling are dressed in (the ancients' polished bore), and
	// their floor, in place of the level's.
	let Diggers = {
		people:		{ drift: { w: 1, h: 2 }, main: { w: 2, h: 3 }, mainShare: 30, timber: 4, lining: null, floor: null },
		kobolds:	{ drift: { w: 1, h: 3 }, main: { w: 2, h: 3 }, mainShare: 20, timber: 0, lining: null, floor: null },	// Ken: "kobolds mine three blocks tall instead of two"
		ancients:	{ drift: { w: 2, h: 3 }, main: { w: 3, h: 4 }, mainShare: 40, timber: 0, lining: 'POLISHED_STONE', floor: 'STONE_BRICKS' },
	};
	// Who is there: kinds by weight, how many in a room (more in the deepest level's), what a branch's end
	// holds of them (%); peaceful: they never fight (the working mine's miners: Ken, "nobody attacks you").
	let Dwellers = {
		miners:			{ kinds: { man: 2, dwarf: 1 }, perRoom: [1,2], branchEnds: 20, peaceful: true },
		// Ken, 11 Dec 2026: wildcatters are folk, "a human wildcatter and a dwarven wildcatter": men and
		// dwarves, hostile by being wildcatters (hostile; js/monsters.js, hostileNow), not by kind.
		wildcatters:	{ kinds: { man: 2, dwarf: 1 }, perRoom: [1,3], branchEnds: 15, peaceful: false, hostile: true },	// Ken: "paranoid wildcatters ... all aggressive"
		kobolds:		{ kinds: { 'kobold miner': 4, 'kobold foreman': 1 }, perRoom: [1,3], branchEnds: 20, peaceful: false },
		vermin:			{ kinds: { 'giant rat': 3, 'giant bat': 2, 'cave spider': 2, 'giant slug': 1, goblin: 1 }, perRoom: [0,2], branchEnds: 15, peaceful: false },
		guardians:		{ kinds: { skeleton: 2, 'skeleton warrior': 1, wraith: 1 }, perRoom: [1,2], branchEnds: 10, peaceful: false },
		// A flooded level's, whatever the mine's state: they swim, or need no air (wet: placed in the water too).
		drowned:		{ kinds: { 'drowned one': 2, 'water snake': 2, 'giant frog': 1 }, perRoom: [0,2], branchEnds: 10, peaceful: false, wet: true },
	};
	// How deep a flooded level's water stands, by weight: over its floor a block (knee: its low places
	// deeper), two (chest: a drift full, a main way's top row air), or its every tunnel full (whole: air
	// only in a taller room's top and the pockets). Wherever the water is over one's head, a pocket of
	// air in the ceiling within PocketReach blocks of swimming (pockets: Ken, "with air pockets in rooms
	// or on the ceiling").
	let FloodDepths = { knee: 30, chest: 30, whole: 40 };
	let PocketReach = 6;	// blocks swum under water at most to air: a breath (js/play.js, AirFor 15 s) swims about 19 there, so there and back with room
	// Sealed chambers behind thin rock (Ken, 10 Dec 2026: "mines need gas chambers and water chambers one
	// can accidentally bust into"): how many of each a level, their size, and the rock between them and the
	// way (a block: a pickaxe's few strikes). Breaking into water does nothing yet (Ken: "we will make full
	// water flowing later"). A gas chamber is air full of marsh gas, a seep in its floor keeping it full
	// (js/gas.js, pockets): broken into, it spills out at the hole, and a flame there sets it off.
	let Chambers = { kinds: { water: [0,2], gas: [0,1] }, size: { w: [3,5], d: [3,5], h: [2,3] }, rock: 1 };
	// Each level's look (Ken: "each floor's rooms should look quite different"): its floor, its steps
	// (a block with stairs: js/dataBlocks.js, Stairs), its timber, how many lanterns it hangs (% of the
	// places one could), and a word on it. Drawn without repeats, one a level, the rock band its own too.
	let MineLooks = [
		{ floor: 'GRAVEL',      step: 'COBBLESTONE', timber: 'MINE_TIMBER', lanterns: 100, what: 'gravel, grey timber' },
		{ floor: 'PLANK',       step: 'PLANK',       timber: 'OAK_LOG',     lanterns: 120, what: 'plank walks, oak sets' },
		{ floor: 'DIRT',        step: 'COBBLESTONE', timber: 'MINE_TIMBER', lanterns: 70,  what: 'packed earth, few lanterns' },
		{ floor: 'COBBLESTONE', step: 'COBBLESTONE', timber: 'OAK_LOG',     lanterns: 90,  what: 'cobbled, oak sets' },
	];
	// What they say (Ken, 10 Dec 2026: "give miners interesting barks"; js/play.js, mineTalk and mineFrame):
	// barks, a line said as one comes near, by the dwellers and, where it says, the mine's purpose; the
	// foreman's words at the gate, and his choices: he raises it, or one waits. who: what one is called.
	let MineTalk = {
		who: { foreman: 'The foreman', miners: 'A miner', wildcatters: 'A wildcatter', kobolds: 'A kobold', vermin: null, guardians: null },
		foreman: {
			greet: 'Hold up, this is a working mine. Stay out of the old workings, mind the water on the bottom levels, and keep your hands off the timbering. That suit you?',
			again: 'Gate\'s up. Mind yourself down there.',
			held: 'Not so fast. Talk to me before you go through.',
			open: 'Raise the gate', wait: 'Not yet',
		},
		barks: {
			miners: {
				any: [ 'Mind the third drift. The roof\'s been talking all week.', 'Ten years down here and I still dream of daylight.', 'Don\'t whistle on the deep levels. Bad luck.',
					'If your lamp burns blue, you run. You don\'t ask why, you run.', 'Water\'s been rising on the bottom level. Nobody goes down there now.', 'Pick, pick, pick. That\'s the whole song.',
					'Heard knocking behind the east face last night. Nobody\'s working there.', 'Keep your hands off the props. They\'re holding up the mountain.', 'You\'re not on my crew. Who sent you?',
					'Lost a good man to a gas pocket. You hit one, you get out and you don\'t light anything.' ],
				gold: [ 'Gold\'s where the quartz is. Follow the white.', 'Every speck of it\'s weighed at the gate, friend. Every speck.', 'Found a vein as thick as my arm once. Foreman took the lot.' ],
				salt: [ 'Lick the wall if you don\'t believe me.', 'Rock salt\'s worth nothing till the refiner\'s had it. Heavy, too.', 'Leave the pillars be. They\'re all that holds the roof up.',
					'Fine salt\'s white as snow. Find a seam of it and you\'ve had a good week.' ],
			},
			wildcatters: { any: [ 'This claim\'s ours! Get out!', 'Another company spy!', 'Nobody leaves with our ore!', 'You hear that? It\'s one of them!', 'I knew they\'d send someone. I knew it!' ] },
			kobolds: { any: [ 'Yip! Tall-folk in the tunnels!', 'Ours! Shinies ours!', 'Dig, dig! Kill it, then dig!' ] },
		},
	};
	let BarkReach = 5;		// m from a dweller that barks, for it to
	let BarkAgain = 20;		// game s before the same one barks again
	let BarkApart = 4;		// game s between any two barks
	// What a branch ends in (Ken: "plenty of short branches"), by weight: an ore face (its end wall the
	// level's seam or vein), a cache (a crate or barrel at its end), a storage compartment (a small room
	// behind a plain door: Ken, "doors in a mine are probably somewhat rare, unless we are looking at a
	// storage compartment off of a shaft").
	let BranchEnds = { face: 50, cache: 30, compartment: 20 };
	// The lift (Ken, 10 Dec 2026: "a lift that brings us down a one by one or two by two shaft"): its shaft's
	// size by weight, off each landing's south wall at its east end, from the bottom landing's floor (a block
	// under it, where its deck rests) to the top landing's ceiling; how fast its deck goes, blocks a second.
	let LiftSizes = { 1: 40, 2: 60 };
	let LanternStrength = 2;	// a mine's lantern: the kit's dim light, a small font on a wall (js/carve.js, LightMat)
	// A compartment's door (Ken, 10 Dec 2026: "doors rare (storage compartments only)"): always, plain (js/carve.js, hangDoors).
	let CompartmentDoor = { frequency: 1, mix: { plain: 100 } };
	let LiftSpeed = 2;
	let BranchLength = [2,8];
	let TrapEnd = 3;		// blocks of a tunnel's ends (its mouths) with no trap site (tunnelSites)
	let Gap = 3;			// blocks of rock at least between two rooms, and between a room and a tunnel it doesn't join
	let Margin = 3;			// blocks of rock at least between anything and the plan's edge
	let Band = 2;			// blocks of rock round the plan, the outer one bedrock (the edge one can't dig past)
	let SlopeRun = 3;		// blocks a tunnel runs at least per block it rises (Ken: "ascend to descend gently")
	let Loops = 30;			// % chance each near pair of rooms not on the spanning tree gets a tunnel too
	let LoopNear = 24;		// blocks apart (their middles) at most for that
	let LandingJoins = [2,3];	// tunnels at least from a landing (Ken: "multiple shafts going off")
	let LanternEvery = 7;	// blocks along a tunnel between lanterns, where its lighting hangs them
	let Attempts = 30;		// layouts tried before the seed is called broken
	let NoFeet = -32768;

	class LayoutMiss extends Error {}

	let roll = (r,[lo,hi]) => r.intRange( lo, hi+1 );
	let weighted = (r,table) => {
		let total = 0;
		for( let k in table ) total += table[k];
		let x = r.floatRange( 0, total );
		for( let k in table ) if( (x -= table[k]) < 0 ) return k;
		return Object.keys(table).pop();	// rounding's sliver
	};
	let Dirs = [ [1,0], [0,1], [-1,0], [0,-1] ];

	// A binary heap of indices by cost, for the router.
	class Heap {
		constructor() { this.k = []; this.c = []; }
		push(k,c) {
			let a = this.k, b = this.c, i = a.length;
			a.push(k); b.push(c);
			while( i > 0 ) { let p = (i-1) >> 1; if( b[p] <= c ) break; a[i] = a[p]; b[i] = b[p]; i = p; }
			a[i] = k; b[i] = c;
		}
		pop() {
			let a = this.k, b = this.c, top = a[0], lk = a.pop(), lc = b.pop(), n = a.length;
			if( n ) {
				let i = 0;
				for(;;) {
					let l = 2*i+1, r = l+1, m = i, mc = lc;
					if( l < n && b[l] < mc ) { m = l; mc = b[l]; }
					if( r < n && b[r] < mc ) { m = r; mc = b[r]; }
					if( m == i ) break;
					a[i] = a[m]; b[i] = b[m]; i = m;
				}
				a[i] = lk; b[i] = lc;
			}
			return top;
		}
		get size() { return this.k.length; }
	}

	class MineOrganizer {
		constructor(spec) {
			for( let f of [ 'seed', 'areaKind' ] ) if( spec[f] === undefined ) throw new Error( 'MineOrganizer: the spec has no '+f+' (Compose.area)' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( 'MineOrganizer: seed '+spec.seed+' is not a whole number' );
			let plan = StoryPlans[spec.areaKind];
			if( !plan || plan.organizer != 'mine' ) throw new Error( 'MineOrganizer: '+spec.areaKind+' is no mine\'s story plan (StoryPlans, js/story.js: organizer mine)' );
			if( !CarvePalettes[spec.areaKind] ) throw new Error( 'MineOrganizer: no CarvePalettes.'+spec.areaKind+' (js/carve.js)' );
			this.spec = spec;
			this.seed = spec.seed;
			this.plan = spec.areaKind;
			let r = this.rng( 'what' );
			// Optional: the spec says them (?purpose=, ?state=; a town's gate, its plan's gateState), else the seed draws them.
			this.purpose = spec.purpose || weighted( r, Object.fromEntries( Object.keys(MineKinds).map( k => [ k, MineKinds[k].share ] ) ) );
			this.state = spec.state || weighted( r, Object.fromEntries( Object.keys(MineStates).map( k => [ k, MineStates[k].share ] ) ) );
			if( !MineKinds[this.purpose] ) throw new Error( 'MineOrganizer: no mine is dug for '+this.purpose+' (MineKinds: '+Object.keys(MineKinds).join(', ')+')' );
			if( !MineStates[this.state] ) throw new Error( 'MineOrganizer: no mine state '+this.state+' (MineStates: '+Object.keys(MineStates).join(', ')+')' );
			this.K = MineKinds[this.purpose];
			this.S = MineStates[this.state];
			this.dig = Diggers[this.S.diggers];
			if( !this.dig ) throw new Error( 'MineOrganizer: MineStates.'+this.state+' is dug by '+this.S.diggers+', not one of the Diggers' );
			if( !Dwellers[this.S.dwellers] ) throw new Error( 'MineOrganizer: MineStates.'+this.state+' is dwelt in by '+this.S.dwellers+', not one of the Dwellers' );
			// Optional: the spec's plan (?traps= and the tools change it) keeps its own traps; else the state's.
			this.storyPlan = spec.storyPlan || Object.assign( {}, plan, { traps: this.S.traps } );
		}
		rng(...parts) {
			let g = new Random.PseudoGenerator();
			g.seed( mixSeed( this.seed, 'mine', ...parts ) );
			return g;
		}

		organize(comp) {
			let t0 = Date.now();
			this.story = new Story( this.seed, this.storyPlan ).build();
			this.misses = [];
			for( let k=0 ; k<Attempts && !this.laid ; ++k ) {
				try { this.lay(k); this.laid = true; }
				catch( e ) { if( !(e instanceof LayoutMiss) ) throw e; this.misses.push( e.message ); }
			}
			if( !this.laid ) throw new Error( 'Mine seed '+this.seed+' ('+this.purpose+', '+this.state+'): no layout fits in '+Attempts+' tries; the last: '+this.misses.slice(-3).join('; ') );
			this.beats();
			this.carve();
			this.dress();
			this.ready();
			this.ms = Date.now() - t0;
			comp.carving = this.carving;
			comp.walk = 'check';
			this.record( comp );
		}

		// ---------- the layout: levels, rooms, tunnels, branches ----------

		lay(k) {
			let r = this.rng( 'layout', k ), K = this.K;
			this.W = roll( r, K.plan ); this.D = roll( r, K.plan );
			let n = roll( r, K.levels );
			let rocks = Array.shuffle( K.rocks.slice(), r ), looks = Array.shuffle( MineLooks.slice(), r );
			this.levels = [];
			this.spaces = [];		// every room, by index (owner)
			this.tunnels = [];
			let base = 0;
			for( let L=0 ; L<n ; ++L ) {
				if( L ) base -= roll( r, K.gap );
				let lv = { n: L, base: base, rock: rocks[ L % rocks.length ], look: looks[ L % looks.length ], rooms: [], tunnels: [], branches: [],
					abandoned: L > 0 && r.chance100( this.S.abandonedLevels ),
					feet: new Int16Array( this.W*this.D ).fill( NoFeet ), top: new Int16Array( this.W*this.D ), owner: new Int16Array( this.W*this.D ).fill( -1 ) };
				this.levels.push( lv );
			}
			for( let L=n-1, k=0 ; L>0 && k<this.S.flood.most && r.chance100( this.S.flood.chance ) ; --L, ++k ) this.levels[L].flood = weighted( r, FloodDepths );
			this.liftSize = +weighted( r, LiftSizes );
			this.veins = this.layVeins( r );
			for( let lv of this.levels ) this.layLevel( lv, r );
			this.layWinzes();
			this.checkLevels();
		}

		// A gold mine's veins: sheets of quartz and gold through the rock, each a line on the plan leaning
		// as it goes down (dip), a block or two thick. s(x,y,z): how far a block is from its middle.
		layVeins(r) {
			let out = [], { W, D } = this;
			let count = roll( r, this.K.veins );
			for( let v=0 ; v<count ; ++v ) {
				let a = r.floatRange( 0, Math.PI ), nx = -Math.sin(a), ny = Math.cos(a);
				let px = r.floatRange( W*0.25, W*0.75 ), py = r.floatRange( D*0.25, D*0.75 );
				out.push( { nx, ny, px, py, dip: r.floatRange( -0.5, 0.5 ), half: r.chance100(40) ? 1 : 0.5 } );
			}
			return out;
		}
		veinAt(x,y,z) {
			for( let v of this.veins ) if( Math.abs( (x-v.px)*v.nx + (y-v.py)*v.ny + v.dip*z ) <= v.half ) return true;
			return false;
		}
		nearVein(x,y,z) {
			let best = Infinity;
			for( let v of this.veins ) best = Math.min( best, Math.abs( (x-v.px)*v.nx + (y-v.py)*v.ny + v.dip*z ) );
			return best;
		}

		layLevel(lv,r) {
			let { W, D, K } = this, L = lv.n;
			let cx = W >> 1, cy = D >> 1, lw = K.landing;
			// The landing, the shaft station at the middle (its ladder's winze off its west side: layWinzes).
			let landingH = Math.max( this.dig.main.h + 1, 4 );
			let landing = this.room( lv, { kind: 'landing', x: cx - (lw>>1), y: cy - (lw>>1), w: lw, d: lw, feet: lv.base, h: landingH } );
			// The lift's shaft (LiftSizes): kept clear of every tunnel (route) and branch.
			let ls = this.liftSize;
			this.shaft = { x: landing.x + lw - 1 - ls, y: landing.y - ls, size: ls };
			lv.reserved = new Uint8Array( W*D );
			for( let u=this.shaft.x-1 ; u<=this.shaft.x+ls ; ++u ) for( let v=this.shaft.y-1 ; v<this.shaft.y+ls ; ++v ) lv.reserved[u*D+v] = 1;
			// Level 0's adit, where one arrives from town: off toward a side of the plan, joined to the landing alone.
			if( L == 0 ) {
				let aw = 6, ad = 5, side = r.intRange( 0, 4 ), [dx,dy] = Dirs[side];
				let ax = cx + dx*( (lw>>1) + 10 ) - (aw>>1), ay = cy + dy*( (lw>>1) + 10 ) - (ad>>1);
				this.adit = this.room( lv, { kind: 'adit', x: ax, y: ay, w: aw, d: ad, feet: lv.base, h: 4, side: side } );
			}
			// Its rooms, round it; a gold mine's every other one on a vein, where the vein crosses this level.
			let want = roll( r, K.rooms );
			for( let i=0 ; i<want ; ++i ) {
				for( let t=0 ; t<300 ; ++t ) {
					let w = roll( r, K.room.w ), d = roll( r, K.room.d ), x, y;
					if( this.veins.length && i % 2 == 0 && t < 150 ) {
						let v = this.veins[ r.intRange( 0, this.veins.length ) ], s = r.floatRange( -W/2, W/2 );
						// a point on the vein's line at this level: px,py moved along it, and across by the dip
						let off = -v.dip*lv.base;
						x = Math.round( v.px + v.nx*off - v.ny*s - w/2 ); y = Math.round( v.py + v.ny*off + v.nx*s - d/2 );
					}
					else { x = r.intRange( Margin+1, W-Margin-w ); y = r.intRange( Margin+1, D-Margin-d ); }
					if( x < Margin+1 || y < Margin+1 || x+w > W-Margin-1 || y+d > D-Margin-1 ) continue;
					if( lv.rooms.some( o => x < o.x+o.w+Gap && o.x < x+w+Gap && y < o.y+o.d+Gap && o.y < y+d+Gap ) ) continue;
					let feet = lv.base + ( r.chance100(40) ? ( r.chance100(50) ? 1 : -1 ) : 0 );
					this.room( lv, { kind: 'room', x, y, w, d, feet, h: Math.max( roll( r, K.room.h ), this.dig.main.h ) } );
					break;
				}
			}
			let rooms = lv.rooms.filter( o => o.kind == 'room' );
			if( rooms.length < 2 ) throw new LayoutMiss( 'level '+L+': '+rooms.length+' rooms fit, not 2' );
			// The tunnels: the landing to its nearest LandingJoins, a spanning tree of the rest, some loops.
			let mid = (o) => [ o.x + o.w/2, o.y + o.d/2 ];
			let dist = (a,b) => { let [ax,ay] = mid(a), [bx,by] = mid(b); return Math.abs(ax-bx) + Math.abs(ay-by); };
			let edges = [], has = (a,b) => edges.some( ([p,q]) => (p == a && q == b) || (p == b && q == a) );
			let byNear = rooms.slice().sort( (a,b) => dist(landing,a) - dist(landing,b) );
			let joins = Math.min( rooms.length, roll( r, LandingJoins ) );
			for( let i=0 ; i<joins ; ++i ) edges.push( [ landing, byNear[i] ] );
			let inTree = new Set( [ landing, ...byNear.slice( 0, joins ) ] );
			while( inTree.size < rooms.length + 1 ) {
				let best = null;
				for( let a of inTree ) for( let b of rooms ) if( !inTree.has(b) && ( !best || dist(a,b) < best[2] ) ) best = [ a, b, dist(a,b) ];
				edges.push( [ best[0], best[1] ] );
				inTree.add( best[1] );
			}
			for( let i=0 ; i<rooms.length ; ++i ) for( let j=i+1 ; j<rooms.length ; ++j ) {
				let a = rooms[i], b = rooms[j];
				if( !has(a,b) && dist(a,b) <= LoopNear && r.chance100( Loops ) ) edges.push( [ a, b ] );
			}
			if( L == 0 ) edges.unshift( [ this.adit, landing ] );
			for( let [a,b] of edges ) {
				let main = a.kind != 'room' || b.kind != 'room' || r.chance100( this.dig.mainShare );
				this.tunnel( lv, a, b, main ? this.dig.main : this.dig.drift, main, r );
			}
			this.layBranches( lv, r );
		}

		room(lv,o) {
			let room = Object.assign( o, { level: lv.n, index: this.spaces.length, mouths: [] } );
			room.id = o.kind == 'landing' ? 'L'+lv.n : o.kind == 'adit' ? 'adit' : 'M'+lv.n+'.'+lv.rooms.length;
			this.spaces.push( room );
			lv.rooms.push( room );
			this.mark( lv, room.x, room.y, room.w, room.d, room.feet, room.feet + room.h, room.index );
			return room;
		}
		// Columns x..x+w, y..y+d of the level open from feet to top, owned by owner.
		mark(lv,x,y,w,d,feet,top,owner) {
			let D = this.D;
			for( let u=x ; u<x+w ; ++u ) for( let v=y ; v<y+d ; ++v ) this.column( lv, u, v, feet, top, owner );
		}
		column(lv,x,y,feet,top,owner) {
			let i = x*this.D + y;
			if( lv.feet[i] == NoFeet ) { lv.feet[i] = feet; lv.top[i] = top; lv.owner[i] = owner; return; }
			// Two meeting (a tunnel crossing another, or opening into a room): the column holds both.
			if( feet < lv.feet[i] ) lv.feet[i] = feet;
			if( top > lv.top[i] ) lv.top[i] = top;
		}
		roomAt(lv,x,y,margin) {
			for( let o of lv.rooms ) if( x >= o.x-margin && x < o.x+o.w+margin && y >= o.y-margin && y < o.y+o.d+margin ) return o;
			return null;
		}

		// A tunnel from room a to room b: out of a's side toward b, routed through the rock (route), into b.
		tunnel(lv,a,b,size,main,r) {
			let from = this.mouth( lv, a, b, r ), to = this.mouth( lv, b, a, r );
			let path = this.route( lv, from, to, a, b );
			if( !path ) throw new LayoutMiss( 'level '+lv.n+': no way through the rock from '+a.id+' to '+b.id );
			let t = { id: 'T'+this.tunnels.length, level: lv.n, from: a, to: b, path: path, size: size, main: main };
			this.feetAlong( lv, t, a.feet, b.feet );
			this.carveTunnel( lv, t );
			a.mouths.push( from ); b.mouths.push( to );
			this.tunnels.push( t ); lv.tunnels.push( t );
			return t;
		}
		// The column just outside room o's wall on its side toward p, a little off its corners: [x, y, the way out].
		mouth(lv,o,p,r) {
			let dx = (p.x + p.w/2) - (o.x + o.w/2), dy = (p.y + p.d/2) - (o.y + o.d/2);
			let side = Math.abs(dx)*o.d > Math.abs(dy)*o.w ? ( dx > 0 ? 0 : 2 ) : ( dy > 0 ? 1 : 3 );
			let [ox,oy] = Dirs[side];
			let along = ox ? o.d : o.w, k = along > 3 ? r.intRange( 1, along-1 - ( this.dig.main.w > 2 ? 1 : 0 ) ) : 0;
			if( o.kind == 'landing' && ( side == 0 || side == 2 ) && k <= 2 ) k = 3;	// clear of the winzes' alcoves (layWinzes: its west and east sides' second row)
			if( o.kind == 'landing' && side == 3 && k >= this.shaft.x - o.x - 1 ) k = r.intRange( 1, this.shaft.x - o.x - 1 );	// clear of the lift's shaft (layLevel)
			let x = ox > 0 ? o.x+o.w : ox < 0 ? o.x-1 : o.x+k, y = oy > 0 ? o.y+o.d : oy < 0 ? o.y-1 : o.y+k;
			return [ x, y, side ];
		}
		// The way from a to b's mouth (route): A* over the level's plan, a column a step, turning costing,
		// a tunnel already dug cheap to follow (they meet, as a mine's do), the columns beside one dear (no
		// two side by side), a gold mine's veins cheap; never into a room but the two it joins, nor within
		// Gap of another, nor within Margin of the plan's edge.
		route(lv,from,to,a,b) {
			let { W, D } = this, n = W*D, Inf = 1e9;
			let blocked = new Uint8Array( n );
			for( let o of lv.rooms ) {
				let m = ( o == a || o == b ) ? 0 : Gap-1;
				for( let x=Math.max(0,o.x-1-m) ; x<Math.min(W,o.x+o.w+1+m) ; ++x ) for( let y=Math.max(0,o.y-1-m) ; y<Math.min(D,o.y+o.d+1+m) ; ++y ) blocked[x*D+y] = 1;
			}
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( x < Margin || y < Margin || x >= W-Margin || y >= D-Margin ) blocked[x*D+y] = 1;
			let s = from[0]*D + from[1], g = to[0]*D + to[1];
			blocked[s] = 0; blocked[g] = 0;
			let cost = (i) => {
				let x = Math.floor(i/D), y = i % D;
				if( lv.feet[i] != NoFeet ) return 0.5;
				let c = 1;
				for( let [dx,dy] of Dirs ) { let u = x+dx, v = y+dy; if( u >= 0 && v >= 0 && u < W && v < D && lv.feet[u*D+v] != NoFeet && lv.owner[u*D+v] < 0 ) c += 3; }
				if( this.veins.length && this.nearVein( x, y, lv.base ) < 1.5 ) c *= 0.6;
				return c;
			};
			let best = new Float64Array( n*4 ).fill( Inf ), back = new Int32Array( n*4 ).fill( -1 ), heap = new Heap();
			let h = (i) => Math.abs( Math.floor(i/D) - to[0] ) + Math.abs( i % D - to[1] );
			for( let d=0 ; d<4 ; ++d ) { best[s*4+d] = 0; heap.push( s*4+d, h(s) ); }
			let done = -1;
			while( heap.size ) {
				let st = heap.pop(), i = st >> 2, d = st & 3;
				if( i == g ) { done = st; break; }
				let x = Math.floor(i/D), y = i % D, here = best[st];
				for( let nd=0 ; nd<4 ; ++nd ) {
					let u = x + Dirs[nd][0], v = y + Dirs[nd][1];
					if( u < 0 || v < 0 || u >= W || v >= D ) continue;
					let j = u*D+v;
					if( blocked[j] || lv.reserved[j] ) continue;	// a room's ring, or the lift's shaft
					let c = here + cost(j) + ( nd == d || i == s ? 0 : 2 );
					if( c < best[j*4+nd] ) { best[j*4+nd] = c; back[j*4+nd] = st; heap.push( j*4+nd, c + h(j) ); }
				}
			}
			if( done < 0 ) return null;
			let out = [];
			for( let st=done ; st >= 0 ; st=back[st] ) { let i = st >> 2; out.push( [ Math.floor(i/D), i % D, st & 3 ] ); }
			out.reverse();
			out[0][2] = out.length > 1 ? out[1][2] : from[2];	// the first block's way is the way out of its room (its start state's was any)
			return out;
		}
		// Each block of a tunnel's path its feet: fixed at its ends (its rooms' floors) and wherever it
		// runs through a tunnel dug before, a block at a time between, the rises spread evenly, at most a
		// block every SlopeRun.
		feetAlong(lv,t,fa,fb) {
			let p = t.path, D = this.D, fixed = p.map( () => null );
			fixed[0] = fa; fixed[p.length-1] = fb;
			for( let k=1 ; k<p.length-1 ; ++k ) { let i = p[k][0]*D + p[k][1]; if( lv.feet[i] != NoFeet && lv.owner[i] < 0 ) fixed[k] = lv.feet[i]; }
			let feet = new Array( p.length );
			let i = 0;
			while( i < p.length-1 ) {
				let j = i+1;
				while( fixed[j] === null ) ++j;
				let rise = fixed[j] - fixed[i], n = j - i;
				if( Math.abs(rise) * SlopeRun > n ) throw new LayoutMiss( 'level '+lv.n+': '+t.id+' must rise '+rise+' in '+n+' blocks' );
				for( let k=i ; k<j ; ++k ) {
					let steps = rise ? Math.floor( (k-i) * (Math.abs(rise)+1) / n ) : 0;	// rises at even spacing, none at its start
					feet[k] = fixed[i] + Math.sign(rise) * Math.min( steps, Math.abs(rise) );
				}
				i = j;
			}
			feet[p.length-1] = fixed[p.length-1];
			t.feet = feet;
		}
		// Its columns open: each block of its path, and as wide as it is to its right (and left too, 3 wide).
		carveTunnel(lv,t) {
			let { W, D } = this, w = t.size.w;
			t.cols = [];
			t.path.forEach( ([x,y,d],k) => {
				let side = [ [0,0] ];
				let [rx,ry] = Dirs[(d+1)%4];
				if( w >= 2 ) side.push( [rx,ry] );
				if( w >= 3 ) side.push( [-rx,-ry] );
				for( let [sx,sy] of side ) {
					let u = x+sx, v = y+sy;
					if( u < 1 || v < 1 || u >= W-1 || v >= D-1 ) throw new LayoutMiss( t.id+' runs off the plan' );
					let o = this.roomAt( lv, u, v, 0 );
					if( o && o != t.from && o != t.to ) throw new LayoutMiss( t.id+' runs into '+o.id );
					if( o ) continue;	// its own room's floor: the room's columns
					this.column( lv, u, v, t.feet[k], t.feet[k] + t.size.h, -1 );
					t.cols.push( [ u, v, t.feet[k], k ] );	// k: its block along the path
				}
			} );
		}

		// Short straight branches off the tunnels, each into rock with nothing beside it, ending as BranchEnds says.
		layBranches(lv,r) {
			let { W, D } = this, want = roll( r, this.K.branches ), made = 0;
			let cells = [];
			for( let t of lv.tunnels ) t.path.forEach( ([x,y,d],k) => { if( k > 1 && k < t.path.length-2 ) cells.push( [ x, y, d, t, k ] ); } );
			for( let tries=0 ; tries<want*12 && made<want ; ++tries ) {
				if( !cells.length ) break;
				let [x,y,d,t,k] = cells[ r.intRange( 0, cells.length ) ];
				let way = ( d + ( r.chance100(50) ? 1 : 3 ) ) % 4, [dx,dy] = Dirs[way], [ax,ay] = Dirs[(way+1)%4];
				let feet = t.feet[k], h = this.dig.drift.h, len = roll( r, BranchLength );
				// From the tunnel's side (past its width), cell by cell while the rock is whole round it.
				let sx = x, sy = y;
				while( lv.feet[ (sx+dx)*D + (sy+dy) ] != NoFeet ) { sx += dx; sy += dy; if( sx < 1 || sy < 1 || sx >= W-1 || sy >= D-1 ) break; }
				let run = [];
				for( let s=1 ; s<=len ; ++s ) {
					let u = sx + dx*s, v = sy + dy*s;
					if( u < Margin || v < Margin || u >= W-Margin || v >= D-Margin ) break;
					let clear = true;
					for( let [px,py] of [ [0,0], [ax,ay], [-ax,-ay], [dx,dy] ] ) {
						let pu = u+px, pv = v+py;
						if( s == 1 && px == -dx && py == -dy ) continue;
						if( lv.feet[pu*D+pv] != NoFeet || lv.reserved[pu*D+pv] || this.roomAt( lv, pu, pv, Gap-1 ) ) { clear = false; break; }
					}
					if( !clear ) break;
					run.push( [u,v] );
				}
				if( run.length < BranchLength[0] ) continue;
				let end = weighted( r, BranchEnds ), b = { id: 'B'+lv.n+'.'+lv.branches.length, level: lv.n, cells: run, way: way, feet: feet, h: h, end: end, tunnel: t };
				// A compartment: a small room past the end, its door in the branch's last block.
				if( end == 'compartment' ) {
					let [ex,ey] = run[run.length-1], cw = 3, cd = 3;
					let cx = dx > 0 ? ex+1 : dx < 0 ? ex-cw : ex-1, cy = dy > 0 ? ey+1 : dy < 0 ? ey-cd : ey-1;
					let fits = cx >= Margin && cy >= Margin && cx+cw <= W-Margin && cy+cd <= D-Margin;
					for( let u=cx-1 ; fits && u<=cx+cw ; ++u ) for( let v=cy-1 ; v<=cy+cd ; ++v ) if( lv.feet[u*D+v] != NoFeet || lv.reserved[u*D+v] || this.roomAt( lv, u, v, 1 ) ) { fits = false; break; }
					if( !fits ) b.end = 'cache';
					else b.compartment = this.room( lv, { kind: 'compartment', x: cx, y: cy, w: cw, d: cd, feet: feet, h: Math.max( 3, h ) } );
				}
				for( let [u,v] of run ) this.column( lv, u, v, feet, feet + h, -1 );
				if( b.compartment ) b.compartment.mouths.push( [ run[run.length-1][0], run[run.length-1][1], (way+2)%4 ] );
				lv.branches.push( b );
				made += 1;
			}
			lv.branchesWanted = want;
		}

		// Each landing's ladder down: a winze, an alcove off its west wall (even levels) or its east (odd)
		// at its second row, open from the next landing's floor up to this landing's ceiling, its ladder on
		// the alcove's far wall. The landings stand over one another at the middle, so it opens off both as
		// an alcove; the sides take turns, so a level's winze up and its winze down are two, and climbing
		// one passes no level by.
		layWinzes() {
			let n = this.levels.length;
			for( let lv of this.levels ) {
				let landing = lv.rooms.find( o => o.kind == 'landing' );
				let at = (L) => L % 2 ? [ landing.x + landing.w, landing.y + 1, 'RIGHT' ] : [ landing.x - 1, landing.y + 1, 'LEFT' ];
				lv.winze = lv.n < n-1 ? at( lv.n ) : null;			// down
				lv.winzeUp = lv.n > 0 ? at( lv.n-1 ) : null;		// up, the level above's down
				if( lv.n < n-1 ) {
					let bl = this.levels[lv.n+1].rooms.find( o => o.kind == 'landing' );
					if( bl.x != landing.x || bl.y != landing.y ) throw new Error( 'MineOrganizer: the landings of levels '+lv.n+' and '+(lv.n+1)+' don\'t stand over one another' );
				}
				for( let w of [ lv.winze, lv.winzeUp ] ) {
					if( !w ) continue;
					let [x,y] = w, i = x*this.D + y;
					if( lv.feet[i] != NoFeet ) throw new LayoutMiss( 'level '+lv.n+': the winze\'s alcove at ('+x+','+y+') is dug already' );
					this.column( lv, x, y, lv.base, lv.base + Math.min( 3, landing.h ), landing.index );
				}
			}
		}

		// Every two columns side by side differ by a block at most (one steps up a block, not two), and no
		// level's floor comes within two blocks of the ceiling of the one below.
		checkLevels() {
			let { W, D } = this;
			for( let lv of this.levels ) {
				let lo = Infinity, hi = -Infinity;
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let i = x*D+y, f = lv.feet[i];
					if( f == NoFeet ) continue;
					lo = Math.min( lo, f-1 ); hi = Math.max( hi, lv.top[i] );
					for( let [dx,dy] of [ [1,0], [0,1] ] ) {
						let u = x+dx, v = y+dy;
						if( u >= W || v >= D ) continue;
						let g = lv.feet[u*D+v];
						if( g != NoFeet && Math.abs( g-f ) > 1 ) throw new LayoutMiss( 'level '+lv.n+': ('+x+','+y+') and ('+u+','+v+') differ by '+Math.abs(g-f)+' blocks' );
					}
				}
				Object.assign( lv, { floorLow: lo, ceilHigh: hi } );
			}
			for( let L=1 ; L<this.levels.length ; ++L ) {
				let up = this.levels[L-1], lv = this.levels[L];
				if( up.floorLow - lv.ceilHigh < 2 ) throw new LayoutMiss( 'level '+L+'\'s ceiling ('+lv.ceilHigh+') comes within '+( up.floorLow - lv.ceilHigh )+' of level '+(L-1)+'\'s floor ('+up.floorLow+')' );
			}
		}

		// ---------- the story: its rooms on the mine's ----------

		// The entry is the adit; the main path's rooms the levels' rooms in order, deeper as it goes, the
		// climax on the deepest; each spur's end a room of a level as deep as its spur leaves from. A room
		// the story has no beat for is a crossing or a store (a salt mine's a chamber), its own. A beat with
		// no room left for it is left out, and said (unplaced).
		beats() {
			let story = this.story, r = this.rng( 'beats' ), n = this.levels.length;
			let free = this.levels.map( lv => Array.shuffle( lv.rooms.filter( o => o.kind == 'room' ), r ) );
			this.adit.beat = story.entry;
			this.unplaced = [];
			let main = story.mainRooms.slice(1);
			main.forEach( (beat,i) => {
				let L = beat.role == 'climax' ? n-1 : Math.min( n-1, Math.floor( i * n / main.length ) );
				let level = [ L, ...[ ...Array(n).keys() ].filter( k => k != L ) ].find( k => free[k].length );
				if( level === undefined ) { this.unplaced.push( beat.id ); return; }
				free[level].pop().beat = beat;
			} );
			for( let beat of story.beats.filter( b => b.kind == 'room' && b.role == 'spurEnd' ) ) {
				let level = [ ...Array(n).keys() ].sort( () => r.floatRange(-1,1) ).find( k => free[k].length );
				if( level === undefined ) { this.unplaced.push( beat.id ); continue; }
				free[level].pop().beat = beat;
			}
			for( let o of this.spaces ) {
				if( !o.beat ) {
					let purpose = o.kind == 'landing' ? 'landing' : o.kind == 'compartment' ? 'compartment' : this.purpose == 'salt' ? 'salt chamber' : this.S.diggers == 'ancients' && r.chance100(40) ? 'vault' : 'crossing';
					o.beat = { id: o.id, kind: 'room', role: o.kind == 'landing' ? 'landing' : o.kind, difficulty: o.level == n-1 ? 'H' : o.level ? 'M' : 'E', purpose: purpose, holds: [], level: o.level, mine: true };
				}
				else if( this.purpose == 'salt' && o.kind == 'room' ) o.beat.purpose = 'salt chamber';	// a salt mine's rooms are its chambers, whatever they're for
				o.purpose = o.beat.purpose;
				if( o.beat.id != o.id && !o.beat.mine ) o.id = o.beat.id;
			}
		}

		// ---------- the blocks ----------

		carve() {
			let { W, D, levels } = this;
			let zLow = Math.min( ...levels.map( lv => lv.floorLow ) ) - 3, zHigh = Math.max( ...levels.map( lv => lv.ceilHigh ) ) + 3;
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, zLow, W+2*Band, D+2*Band, zHigh - zLow + 1 );
			c.palette = CarvePalettes[this.plan];
			c.story = this.story;
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			// The looks: base, then made as asked (lookOf).
			this.base = Palettes.resolve( c.palette, this.plan, { place: 'hall' }, false );
			c.looks = [];
			this.lookIds = {};
			this.rockAt = this.bands();
			let mat = g.mat;
			mat.fill( Mat.WALL );
			// The open columns, their floors and ceilings.
			for( let lv of levels ) {
				let floorLook = this.lookOf( lv, lv.rock, 'floor' );
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let i = x*D+y, f = lv.feet[i];
					if( f == NoFeet ) continue;
					for( let z=f ; z<lv.top[i] ; ++z ) { let j = g.index(x,y,z); mat[j] = Mat.OPEN; g.floor[j] = f; g.cut[j] = lv.ceilHigh + 1; }
					let j = g.index( x, y, f-1 );
					mat[j] = Mat.FLOOR; g.look[j] = floorLook;
					mat[ g.index( x, y, lv.top[i] ) ] = Mat.CEILING;
				}
				// A rise in a tunnel: the higher column's floor a step (halfSteps puts a slab before a lone one).
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let i = x*D+y, f = lv.feet[i];
					if( f == NoFeet || lv.owner[i] >= 0 ) continue;
					if( Dirs.some( ([dx,dy]) => { let u = x+dx, v = y+dy; return u >= 0 && v >= 0 && u < W && v < D && lv.feet[u*D+v] == f-1; } ) ) mat[ g.index( x, y, f-1 ) ] = Mat.STEP;
				}
			}
			// A salt chamber's pillars (Ken: "salt mines have much bigger chambers"; cut room and pillar):
			// the salt left standing every so many blocks, clear of its walls by two.
			let pl = this.K.pillars;
			this.pillars = 0;
			if( pl ) for( let o of this.spaces ) {
				if( o.kind != 'room' ) continue;
				for( let x=o.x+2 ; x+pl.size<=o.x+o.w-2 ; x += pl.every ) for( let y=o.y+2 ; y+pl.size<=o.y+o.d-2 ; y += pl.every ) {
					for( let u=x ; u<x+pl.size ; ++u ) for( let v=y ; v<y+pl.size ; ++v ) for( let z=o.feet ; z<o.feet+o.h ; ++z ) mat[ g.index(u,v,z) ] = Mat.WALL;
					this.pillars += 1;
				}
			}
			// The lift's shaft (layLevel): open from a block under the bottom landing's floor (its deck's rest) to
			// the top landing's ceiling, each landing's floor open over it; its pit's floor and its roof.
			{
				let sh = this.shaft, bottom = levels[levels.length-1].base - 1, top = levels[0].base + levels[0].rooms.find( o => o.kind == 'landing' ).h;
				for( let u=sh.x ; u<sh.x+sh.size ; ++u ) for( let v=sh.y ; v<sh.y+sh.size ; ++v ) {
					for( let z=bottom ; z<top ; ++z ) { let j = g.index(u,v,z); mat[j] = Mat.OPEN; g.floor[j] = bottom; g.cut[j] = top; }
					mat[ g.index( u, v, bottom-1 ) ] = Mat.FLOOR;
					mat[ g.index( u, v, top ) ] = Mat.CEILING;
				}
				// Its call buttons (Ken, 11 Dec 2026: "a button adjacent to the left that calls the lift to you"):
				// on each landing's south wall just east of the shaft, chest high.
				for( let lv of levels ) mat[ g.index( sh.x + sh.size, sh.y + sh.size, lv.base + 1 ) ] = Mat.LIFT_CALL;
			}
			// The winzes: down from each landing's alcove to the next landing's floor, a ladder on the far wall.
			for( let lv of levels ) {
				if( !lv.winze ) continue;
				let [x,y,side] = lv.winze, below = levels[lv.n+1];
				for( let z=below.base ; z<lv.base ; ++z ) { let j = g.index(x,y,z); mat[j] = Mat.OPEN; g.floor[j] = below.base; }
				for( let z=below.base ; z<lv.base ; ++z ) mat[ g.index(x,y,z) ] = Mat['LADDER_'+side];	// its wall is x-: the alcove's far side; its top a block under the landing's feet, so one steps off over it (Carving.stepsFrom)
			}
			this.flood();
			this.floodShaft();
			this.sealedChambers();
			this.lookRock();
			this.timber();
			this.lights();
			this.doors();
			this.gate();
		}

		// A flooded level's water (lay: lv.flood, FloodDepths): every open block of its columns up to its
		// water's top; then pockets of air dug up into the ceiling wherever the water is over one's head
		// farther than PocketReach from air, the farthest first, till none is.
		flood() {
			let g = this.carving.grid, mat = g.mat, { W, D } = this;
			this.pockets = 0;
			for( let lv of this.levels ) {
				if( !lv.flood ) continue;
				let tops = [];
				for( let i=0 ; i<W*D ; ++i ) if( lv.feet[i] != NoFeet && lv.owner[i] < 0 ) tops.push( lv.top[i] );
				let wt = lv.flood == 'knee' ? lv.base : lv.flood == 'chest' ? lv.base+1 : Math.max( ...tops ) - 1;
				lv.waterTop = wt;
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let i = x*D+y, f = lv.feet[i];
					if( f == NoFeet ) continue;
					for( let z=f ; z<=wt && z<lv.top[i] ; ++z ) { let j = g.index(x,y,z); if( mat[j] == Mat.OPEN ) mat[j] = Mat.WATER; }
				}
				for( let t=0 ; ; ++t ) {
					if( t > 2000 ) throw new Error( 'MineOrganizer: level '+lv.n+' still has water too far from air after 2000 pockets' );
					let far = this.farthestUnder( lv );
					if( !far ) break;
					// The pocket: the ceiling of its column and those round it (a room's, 3 by 3) raised to a block
					// over the water, its top air.
					let raised = 0;
					for( let x=far[0]-1 ; x<=far[0]+1 ; ++x ) for( let y=far[1]-1 ; y<=far[1]+1 ; ++y ) {
						let i = x*D+y;
						if( x < 0 || y < 0 || x >= W || y >= D || lv.feet[i] == NoFeet || lv.top[i] > wt+1 ) continue;
						for( let z=lv.top[i] ; z<=wt+1 ; ++z ) { let j = g.index(x,y,z); mat[j] = z <= wt ? Mat.WATER : Mat.OPEN; g.floor[j] = lv.feet[i]; g.cut[j] = lv.ceilHigh + 2; }
						mat[ g.index( x, y, wt+2 ) ] = Mat.CEILING;
						lv.top[i] = wt+2;
						raised += 1;
					}
					if( !raised ) throw new Error( 'MineOrganizer: level '+lv.n+': water at ('+far+') too far from air, and no ceiling there to raise' );
					lv.ceilHigh = Math.max( lv.ceilHigh, wt+2 );
					this.pockets += 1;
				}
			}
		}
		// The lift's shaft through flooded levels (flood): water up to the highest flooded level's top, as its
		// landing's (the flooded levels are the lowest, one on another: lay).
		floodShaft() {
			let wet = this.levels.filter( lv => lv.flood );
			if( !wet.length ) return;
			let g = this.carving.grid, wt = wet[0].waterTop, bottom = this.levels[this.levels.length-1].base - 1;
			for( let [u,v] of this.shaftCols() ) for( let z=bottom ; z<=wt ; ++z ) g.mat[ g.index(u,v,z) ] = Mat.WATER;
			this.shaftWet = wt;
		}
		// The column of level lv whose water is farthest from air, if farther than PocketReach (flood):
		// a breadth-first walk through the water from the air over it.
		farthestUnder(lv) {
			let g = this.carving.grid, mat = g.mat, { W, D } = this;
			let z0 = lv.floorLow, z1 = lv.waterTop, H = z1 - z0 + 1;
			let dist = new Int16Array( W*D*H ).fill( -1 ), q = [];
			let at = (x,y,z) => ( x*D + y )*H + ( z - z0 );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) for( let z=z0 ; z<=z1 ; ++z ) {
				if( mat[ g.index(x,y,z) ] != Mat.WATER ) continue;
				if( [ [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1] ].some( ([dx,dy,dz]) => { let m = g.get( x+dx, y+dy, z+dz ); return isOpen(m) && m != Mat.WATER; } ) ) { dist[ at(x,y,z) ] = 1; q.push( x, y, z ); }
			}
			let far = null, most = PocketReach;
			for( let k=0 ; k<q.length ; k += 3 ) {
				let x = q[k], y = q[k+1], z = q[k+2], d = dist[ at(x,y,z) ];
				if( d > most ) { most = d; far = [x,y]; }
				for( let [dx,dy,dz] of [ [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1] ] ) {
					let u = x+dx, v = y+dy, w = z+dz;
					if( u < 0 || v < 0 || u >= W || v >= D || w < z0 || w > z1 || dist[ at(u,v,w) ] >= 0 || mat[ g.index(u,v,w) ] != Mat.WATER ) continue;
					dist[ at(u,v,w) ] = d+1;
					q.push( u, v, w );
				}
			}
			return far;
		}
		shaftCols() {
			let sh = this.shaft, out = [];
			for( let u=sh.x ; u<sh.x+sh.size ; ++u ) for( let v=sh.y ; v<sh.y+sh.size ; ++v ) out.push( [ u, v ] );
			return out;
		}
		// Sealed chambers of water and of gas behind a block of rock from a tunnel (Chambers): each a box off a
		// tunnel's side, with rock all round it (none of it open, nor the grid's edge, nor another chamber).
		sealedChambers() {
			let g = this.carving.grid, mat = g.mat, r = this.rng( 'chambers' ), C = Chambers;
			this.chambers = [];
			for( let lv of this.levels ) for( let kind in C.kinds ) {
				let want = roll( r, C.kinds[kind] );
				for( let n=0, t=0 ; n<want && t<60 && lv.tunnels.length ; ++t ) {
					let tun = lv.tunnels[ r.intRange( 0, lv.tunnels.length ) ];
					let k = r.intRange( 1, tun.path.length-1 ), [x,y,d] = tun.path[k], f = tun.feet[k];
					// Off its right (side 1: the tunnel's w blocks run that way from its path: carveTunnel) or its left.
					let side = r.chance100(50) ? 1 : 3, [sx,sy] = Dirs[(d+side)%4], [ax,ay] = Dirs[d];
					let w = roll( r, C.size.w ), dd = roll( r, C.size.d ), h = roll( r, C.size.h );
					let out = ( side == 1 ? tun.size.w : 1 ) + C.rock;	// the chamber's near face: past the tunnel's side and the rock
					let cells = [];
					for( let a=-(w>>1) ; a<w-(w>>1) ; ++a ) for( let b=0 ; b<dd ; ++b ) cells.push( [ x + sx*(out+b) + ax*a, y + sy*(out+b) + ay*a ] );
					// Rock all round it, a block thick (that's the rock between it and the tunnel too), inside the plan.
					let ok = cells.every( ([u,v]) => {
						for( let du=-1 ; du<=1 ; ++du ) for( let dv=-1 ; dv<=1 ; ++dv ) for( let z=f-1 ; z<=f+h ; ++z ) {
							let U = u+du, V = v+dv;
							if( U < 1 || V < 1 || U >= this.W-1 || V >= this.D-1 || mat[ g.index(U,V,z) ] != Mat.WALL ) return false;
						}
						return true;
					} );
					if( !ok ) continue;
					for( let [u,v] of cells ) for( let z=f ; z<f+h ; ++z ) { let j = g.index(u,v,z); mat[j] = kind == 'water' ? Mat.WATER : Mat.OPEN; g.floor[j] = f; g.cut[j] = lv.ceilHigh + 1; }
					if( kind == 'gas' ) for( let [u,v] of cells ) { mat[ g.index( u, v, f-1 ) ] = Mat.FLOOR; mat[ g.index( u, v, f+h ) ] = Mat.CEILING; }
					this.chambers.push( { kind: kind, level: lv.n, at: [ x + sx*out, y + sy*out, f ], size: [ w, dd, h ], cells: cells, feet: f, top: f+h-1 } );
					n += 1;
				}
			}
		}
		// Each block's rock by its height: each level's band its own rock, from midway to the level above
		// to midway to the one below, a band of another a block or two thick now and then in it.
		bands() {
			let g = this.carving.grid, r = this.rng( 'bands' ), out = new Array( g.sz );
			let levelOf = (z) => {
				let best = this.levels[0];
				for( let lv of this.levels ) if( Math.abs( z - (lv.base+2) ) < Math.abs( z - (best.base+2) ) ) best = lv;
				return best;
			};
			let others = this.K.rocks;
			for( let k=0 ; k<g.sz ; ) {
				let lv = levelOf( g.z0 + k ), thin = r.chance100(25), n = thin ? r.intRange( 1, 3 ) : r.intRange( 3, 7 );
				let rock = thin ? others[ r.intRange( 0, others.length ) ] : lv.rock;
				for( let j=0 ; j<n && k<g.sz ; ++j, ++k ) out[k] = { rock: rock, level: levelOf( g.z0 + k ) };
			}
			return out;
		}
		// The look for a level and a rock (its walls and ceilings that rock, its floor, steps and timber the
		// level's), and for what's special: 'floor', 'beam x', 'beam y', 'vein', 'seam <ore>', 'fine', 'lining', 'edge'.
		lookOf(lv,rock,what) {
			let key = lv.n+'|'+rock+'|'+(what || ''), id = this.lookIds[key];
			if( id !== undefined ) return id;
			let lk = lv.look, dig = this.dig;
			let wall = what == 'vein' ? this.K.vein : what == 'fine' ? this.K.fine.block : what == 'lining' ? dig.lining : what == 'edge' ? 'BEDROCK' : what && what.startsWith('seam ') ? what.slice(5) : rock;
			let floor = dig.floor || lk.floor;
			let look = Object.assign( {}, this.base, { WALL: wall, CEILING: wall, FLOOR: floor, STEP: dig.floor || lk.step, SLAB: dig.floor || lk.step,
				ARCH: what == 'beam x' ? 'MINE_LINTEL_X' : what == 'beam y' ? 'MINE_LINTEL_Y' : lk.timber, COLUMN: lk.timber } );
			if( this.carving.looks.length == 255 ) throw new Error( 'MineOrganizer: more than 255 looks (BlockGrid.look is a byte)' );
			return this.lookIds[key] = this.carving.looks.push( look ) - 1;
		}
		// Every block's look: the grid's outer shell bedrock (the edge one can't dig past: Ken, "an edge
		// limit"); else its vein, a seam, or its band's rock; the ancients' bore lined where it meets the open.
		lookRock() {
			let g = this.carving.grid, r = this.rng( 'seams' ), mat = g.mat;
			// Seams: flat lenses of ore a block thick, a few a level.
			this.seams = [];
			for( let lv of this.levels ) for( let k=0 ; k<4 ; ++k ) this.seams.push( { z: lv.base + r.intRange( -3, 5 ), x: r.intRange( 0, this.W ), y: r.intRange( 0, this.D ), rx: r.intRange( 4, 12 ), ry: r.intRange( 4, 12 ), ore: weighted( r, this.K.seams ) } );
			let i = 0;
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) for( let z=g.z0 ; z<g.z0+g.sz ; ++z, ++i ) {
				let m = mat[i];
				if( m == Mat.OPEN || m == Mat.FLOOR || m == Mat.STEP || m == Mat.LADDER_LEFT || m == Mat.LADDER_RIGHT || m == Mat.WATER ) continue;
				let band = this.rockAt[ z - g.z0 ], lv = band.level, what = null;
				if( x == g.x0 || y == g.y0 || z == g.z0 || x == g.x0+g.sx-1 || y == g.y0+g.sy-1 || z == g.z0+g.sz-1 ) what = 'edge';
				else if( this.veins.length && this.veinAt( x, y, z ) ) what = 'vein';
				else {
					for( let s of this.seams ) if( s.z == z && ((x-s.x)/s.rx)**2 + ((y-s.y)/s.ry)**2 < 1 ) { what = 'seam '+s.ore; break; }
				}
				if( !what && this.dig.lining && m == Mat.WALL && this.touchesOpen( x, y, z ) ) what = 'lining';
				g.look[i] = this.lookOf( lv, band.rock, what );
			}
			// Fine salt (Ken, 10 Dec 2026): a few pockets a level, in a tunnel's or a room's wall.
			if( this.K.fine ) for( let lv of this.levels ) {
				let want = roll( r, this.K.fine.pockets ), cols = [];
				for( let x=1 ; x<this.W-1 ; ++x ) for( let y=1 ; y<this.D-1 ; ++y ) if( lv.feet[x*this.D+y] != NoFeet ) cols.push( [x,y] );
				for( let n=0, tries=0 ; n<want && tries<200 ; ++tries ) {
					let [x,y] = cols[ r.intRange( 0, cols.length ) ], [dx,dy] = Dirs[ r.intRange( 0, 4 ) ], f = lv.feet[x*this.D+y];
					if( g.get( x+dx, y+dy, f ) != Mat.WALL ) continue;
					for( let [px,py,pz] of [ [0,0,0], [0,0,1], [dx,dy,0], [dx,dy,1] ] ) {
						let u = x+dx+px, v = y+dy+py, w = f+pz;
						if( g.get(u,v,w) == Mat.WALL ) g.look[ g.index(u,v,w) ] = this.lookOf( lv, this.rockAt[ w - g.z0 ].rock, 'fine' );
					}
					n += 1;
				}
			}
		}
		touchesOpen(x,y,z) {
			let g = this.carving.grid;
			for( let [dx,dy,dz] of [ [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1] ] ) if( isOpen( g.get( x+dx, y+dy, z+dz ) ) ) return true;
			return false;
		}
		// People's tunnels are shored (Diggers timber): on a straight level run, a set every so many blocks,
		// a post in the rock either side and a beam across under the ceiling.
		timber() {
			let every = this.dig.timber, g = this.carving.grid;
			this.sets = 0;
			if( !every ) return;
			for( let t of this.tunnels ) {
				let p = t.path, lv = this.levels[t.level];
				for( let k=2 ; k<p.length-2 ; k += every ) {
					let [x,y,d] = p[k];
					if( p[k-1][2] != d || p[k+1][2] != d || t.feet[k-1] != t.feet[k] || t.feet[k+1] != t.feet[k] ) continue;
					let [rx,ry] = Dirs[(d+1)%4], w = t.size.w, f = t.feet[k], top = f + t.size.h;
					let left = [ x - rx, y - ry ], right = [ x + rx*w, y + ry*w ];
					if( w >= 3 ) { left = [ x - rx*2, y - ry*2 ]; right = [ x + rx*2, y + ry*2 ]; }
					let ok = [ left, right ].every( ([u,v]) => { for( let z=f ; z<top ; ++z ) if( g.get(u,v,z) != Mat.WALL ) return false; return true; } );
					let across = [];
					for( let s=( w >= 3 ? -1 : 0 ) ; s<( w >= 3 ? 2 : w ) ; ++s ) across.push( [ x + rx*s, y + ry*s ] );
					if( !ok || !across.every( ([u,v]) => g.get( u, v, top ) == Mat.CEILING && isOpen( g.get( u, v, top-1 ) ) ) ) continue;
					let rock = this.rockAt[ f - g.z0 ].rock;
					for( let [u,v] of [ left, right ] ) for( let z=f ; z<=top ; ++z ) { let j = g.index(u,v,z); g.mat[j] = Mat.ARCH; g.look[j] = this.lookOf( lv, rock, null ); }
					let beam = this.lookOf( lv, rock, rx ? 'beam x' : 'beam y' );	// the beam lies across the tunnel: along x where the tunnel runs along y
					for( let [u,v] of across ) { let j = g.index( u, v, top ); g.mat[j] = Mat.ARCH; g.look[j] = beam; }
					this.sets += 1;
				}
			}
		}
		// Lanterns (FONT_SMALL, the palette's lantern on a bracket): a level's landing and the adit always
		// (one arrives in light); along the tunnels every LanternEvery, in the rooms a few, as the state's
		// lit and the level's look say; an abandoned level's hardly any.
		lights() {
			let c = this.carving, g = c.grid, r = this.rng( 'lights' ), D = this.D;
			this.lanterns = 0;
			c.lights = [ 0, 0, 0, 0, 0 ]; c.lightsOut = 0; c.unlit = [];	// the kit's light counts (Carving.light)
			// On a wall, over open floor, as the kit lights a room (Carving.light: LanternStrength).
			let hang = (x,y,f) => {
				if( g.get(x,y,f) != Mat.OPEN || !c.wallSide(x,y,f+1) || !c.light( g, x, y, f, LanternStrength ) ) return false;
				this.lanterns += 1;
				return true;
			};
			for( let lv of this.levels ) {
				let lit = lv.abandoned ? 5 : this.S.lit * lv.look.lanterns / 100;
				for( let o of lv.rooms ) {
					let always = o.kind == 'landing' || o.kind == 'adit';
					let want = always ? 3 : o.kind == 'compartment' ? 0 : Math.round( ( o.w + o.d ) / 6 );
					for( let n=0, t=0 ; n<want && t<40 ; ++t ) {
						if( !always && !r.chance100( lit ) ) { n += 1; continue; }
						let edge = r.intRange( 0, 4 ), k = r.intRange( 1, ( edge % 2 ? o.d : o.w ) - 1 );
						let x = edge == 0 ? o.x : edge == 2 ? o.x+o.w-1 : o.x+k, y = edge == 1 ? o.y : edge == 3 ? o.y+o.d-1 : o.y+k;
						if( this.nearMouth( o, x, y ) ) continue;
						if( hang( x, y, o.feet ) ) n += 1;
					}
				}
				for( let t of lv.tunnels ) for( let k=LanternEvery>>1 ; k<t.path.length-2 ; k += LanternEvery ) {
					if( !r.chance100( lit ) ) continue;
					let [x,y] = t.path[k];
					if( lv.owner[x*D+y] >= 0 ) continue;
					hang( x, y, t.feet[k] );
				}
			}
		}
		nearMouth(o,x,y) {
			if( o.mouths.some( ([mx,my]) => Math.abs(mx-x) + Math.abs(my-y) <= 1 ) ) return true;
			let lv = this.levels[o.level], sh = this.shaft;
			if( o.kind != 'landing' ) return false;
			// the lift's mouth: the landing's row in front of its shaft (layLevel), where one steps off its deck
			if( y - (sh.y + sh.size) <= 1 && x >= sh.x - 1 && x <= sh.x + sh.size ) return true;
			return [ lv.winze, lv.winzeUp ].some( w => w && Math.abs( x - w[0] ) + Math.abs( y - w[1] ) <= 1 );
		}
		// A compartment's plain door, in its branch's last block (the mines' only doors), its lintel rock.
		// Each compartment's doorway, the branch's last block: two high, walled over (its door the Finish's: record, CompartmentDoor).
		doors() {
			let g = this.carving.grid;
			for( let lv of this.levels ) for( let b of lv.branches ) {
				if( !b.compartment ) continue;
				let [x,y] = b.cells[b.cells.length-1], f = b.feet;
				for( let z=f+2 ; z<f+b.h ; ++z ) g.set( x, y, z, Mat.WALL );
			}
		}
		// A working mine's gate (Ken, 10 Dec 2026: "the civilized mine has a gated (probably portcullis)
		// entrance with a foreman standing beside it. chat with the foreman before entering"): a portcullis
		// across the adit's tunnel where it leaves the adit, two high under a timber beam, held shut till
		// one talks with the foreman (js/play.js, minesGate).
		gate() {
			this.gateAt = null;
			if( !this.S.gate ) return;
			let g = this.carving.grid, t = this.tunnels.find( t => t.from == this.adit );
			let [x,y,d] = t.path[0], [rx,ry] = Dirs[(d+1)%4], f = t.feet[0], w = t.size.w;
			let across = rx ? 'X' : 'Y';	// its bars run across the tunnel: along x where the way through is along y
			let blocks = [];
			for( let s=0 ; s<w ; ++s ) {
				let u = x + rx*s, v = y + ry*s;
				g.set( u, v, f, Mat['PORTCULLIS_TEETH_'+across] ); g.set( u, v, f+1, Mat['PORTCULLIS_'+across] );
				for( let z=f+2 ; z<f+t.size.h ; ++z ) g.set( u, v, z, Mat.ARCH );
				blocks.push( [ u, v, f ], [ u, v, f+1 ] );
			}
			let lv = this.levels[0];
			for( let z of [ f+2 ] ) for( let s=0 ; s<w ; ++s ) g.look[ g.index( x+rx*s, y+ry*s, z ) ] = this.lookOf( lv, this.rockAt[ z - g.z0 ].rock, rx ? 'beam x' : 'beam y' );
			// The foreman stands in the adit beside it: the adit's block before the gate, a step to its side.
			let [bx,by] = Dirs[(d+2)%4];
			this.gateAt = { blocks: blocks, front: [ x+bx, y+by, f ], foreman: [ x+bx - rx, y+by - ry, f ], across: across };
			if( !isOpen( g.get( ...this.gateAt.foreman ) ) ) this.gateAt.foreman = [ x+bx + rx*w, y+by + ry*w, f ];
		}

		// ---------- who is there, and what lies about ----------

		// Each room's props by its purpose (Purposes dress: props by weight, walls the % of its wall's blocks
		// with one), kept off its mouths and the winze; its monsters by the dwellers (none in a landing or
		// the adit); a working mine's foreman at the gate; a treasure's chest.
		dress() {
			let g = this.carving.grid, r = this.rng( 'dress' ), dw = Dwellers[this.S.dwellers];
			this.monsterCount = 0;
			for( let o of this.spaces ) {
				o.dress = { monsters: [], loot: [], props: [] };
				let p = Purposes.of( o.purpose ), props = p.dress && p.dress.props;
				let edge = [];
				for( let x=o.x ; x<o.x+o.w ; ++x ) for( let y=o.y ; y<o.y+o.d ; ++y ) if( x == o.x || y == o.y || x == o.x+o.w-1 || y == o.y+o.d-1 ) edge.push( [x,y] );
				let free = (x,y) => g.get( x, y, o.feet ) == Mat.OPEN && g.get( x, y, o.feet+1 ) == Mat.OPEN && !this.nearMouth( o, x, y );
				if( o.beat.holds.includes('treasure') ) {
					let at = edge.filter( ([x,y]) => free(x,y) )[0];
					if( at ) { g.set( at[0], at[1], o.feet, Mat.CHEST ); o.dress.loot.push( 'chest' ); }
				}
				if( props ) for( let [x,y] of edge ) {
					if( !free(x,y) || !r.chance100( p.dress.walls * 0.4 ) ) continue;
					let prop = weighted( r, props );
					g.set( x, y, o.feet, Mat[prop] );
					o.dress.props.push( prop );
				}
				if( o.kind == 'landing' || o.kind == 'adit' ) continue;	// Ken: "entering a level has to not have a monster"
				let lv = this.levels[o.level], who = lv.flood ? 'drowned' : lv.abandoned ? 'vermin' : this.S.dwellers;
				let wet = (m) => m == Mat.OPEN || ( Dwellers[who].wet && m == Mat.WATER );	// a swimmer's place may be in the water
				let n = roll( r, Dwellers[who].perRoom ) + ( o.level == this.levels.length-1 ? 1 : 0 );
				if( o.kind == 'compartment' ) n = Math.min( n, 1 );
				for( let k=0, t=0 ; k<n && t<40 ; ++t ) {
					let x = r.intRange( o.x+1, o.x+o.w-1 ), y = r.intRange( o.y+1, o.y+o.d-1 );
					if( o.w < 3 || o.d < 3 ) { x = o.x + (o.w>>1); y = o.y + (o.d>>1); }
					if( !wet( g.get( x, y, o.feet ) ) || !wet( g.get( x, y, o.feet+1 ) ) || this.nearMouth( o, x, y ) || o.dress.monsters.some( m => m.bx == x-o.x && m.by == y-o.y ) ) continue;
					o.dress.monsters.push( this.dweller( who, r, x-o.x, y-o.y ) );	// who: Dwellers' key
					k += 1;
				}
				this.monsterCount += o.dress.monsters.length;
			}
			// The foreman, beside the gate (Ken: "a foreman standing beside it").
			if( this.gateAt ) {
				let [x,y] = this.gateAt.foreman, a = this.adit;
				a.dress.monsters.push( { bx: x-a.x, by: y-a.y, kind: 'man', mine: 'foreman', peaceful: true } );
				this.monsterCount += 1;
			}
		}
		dweller(who,r,bx,by) {
			let d = Dwellers[who];
			let out = { bx: bx, by: by, kind: weighted( r, d.kinds ), mine: who, peaceful: d.peaceful };
			if( d.hostile ) out.hostile = true;	// optional: most are hostile, or not, by kind
			return out;
		}

		// The carving's fields, as the Massive's ready sets them, for the Finish and the game.
		ready() {
			let c = this.carving, g = c.grid;
			c.columns = {};
			for( let o of this.spaces ) {
				let cols = c.columns[o.id] = {};
				for( let x=o.x ; x<o.x+o.w ; ++x ) for( let y=o.y ; y<o.y+o.d ; ++y ) {
					if( !isOpen( g.get( x, y, o.feet ) ) || !isOpen( g.get( x, y, o.feet+1 ) ) ) continue;
					cols[ ck( x-o.x, y-o.y ) ] = { x: x, y: y, feet: o.feet, top: o.feet + o.h };
				}
				let mid = [ o.x + (o.w>>1), o.y + (o.d>>1) ], best = null;
				for( let k in cols ) { let q = cols[k], d = Math.abs( q.x - mid[0] ) + Math.abs( q.y - mid[1] ); if( !best || d < best[0] ) best = [ d, q ]; }
				if( !best ) throw new Error( 'MineOrganizer: '+o.id+' has no open column to stand in' );
				o.standAt = [ best[1].x, best[1].y, o.feet ];
				c.layout.rooms[o.id] = { id: o.id, beat: o.beat, z0: o.feet, dress: o.dress, standAt: o.standAt, level: o.level, kind: o.kind };
			}
			Object.assign( c, {
				// No doorway's lips are framed in a mine (frames: the blu's hallDoorways), and no light was cut away yet.
				frames: new Uint8Array( g.mat.length ), lightsCutAway: 0,
				niches: [], fleshIn: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				trapSites: [],
				mine: this,
				// Its sealed gas chambers (sealedChambers), for the gas (js/gas.js, pockets): each its columns, grid x,y and
				// feet and top z (inclusive), and its seep, in its floor's middle.
				// Its lift (js/play.js, liftFrame): the shaft's columns (grid x,y), and each level's stop, the
				// grid z its deck's top comes to there (the landing's floor); it starts at level 0's.
				lift: { cols: this.shaftCols(), stops: this.levels.map( lv => lv.base ), speed: LiftSpeed },
				gasPockets: this.chambers.filter( k => k.kind == 'gas' ).map( (k,n) => ({ id: 'gas chamber '+n, cols: k.cells.map( ([u,v]) => [ u, v, k.feet, k.top ] ), seep: [ k.cells[ k.cells.length >> 1 ][0], k.cells[ k.cells.length >> 1 ][1], k.feet ] }) ),
				digs: true,	// its rock dug out whole (js/play.js, dig; js/dataBlocks.js, DigKinds): a mine's, not other areas'
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			let markers = [];
			c.markers = () => markers;
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => this.whose(x,y,z);
			c.text = () => this.text();
			c.problems = null;
		}
		// The walk check's places past the spawn (the Finish's spawn step: design.md, Kits, K2): each room's
		// middle but a compartment's; the way to town's the Finish adds (cutTownDoor).
		waypoints() {
			return this.spaces.filter( o => o.kind != 'compartment' && o.kind != 'adit' ).map( o => ({ at: o.standAt, what: o.id+'\'s middle ('+o.purpose+')' }) );
		}
		// A room's sites, for the Finish's kit steps (design.md, Kits, K2): its floor columns, its mouths, its
		// middle, and the way on from it, out of its first mouth (the adit's, toward the landing).
		sitesOf(o) {
			let c = this.carving;
			return {
				columns: () => c.columns[o.id],
				doorMids: () => o.mouths.map( ([x,y]) => [ x, y ] ),
				standIn: () => o.standAt,
				stairs: () => [],	// a mine's rooms are dug level (room): no flight of their own
				purpose: () => o.purpose,
				natural: () => false,	// people (or kobolds, or the ancients) dug it
				worked: () => false,	// rough-hewn: no dressed stone (the obelisks, the moulding, the classical dress)
				ledges: () => [],
				pillars: () => [],	// a salt chamber's pillars are its rock left standing (carve), no built column
				feet: () => o.feet,
				wallHigh: () => o.h,
				features: () => [],	// nothing built in a mine's room (its pillars are its rock: pillars)
				ceiling: () => 'flat',
				facing: () => {
					if( !o.mouths.length ) throw new Error( 'MineOrganizer: '+o.id+' has no mouth to face' );
					let [dx,dy] = Dirs[ o.mouths[0][2] ];
					return { x: dx, y: dy };
				},
			};
		}
		// A tunnel's sites, for the Finish's kit steps (design.md, Kits, K4): its ends, and its trap sites,
		// each kind checking its own as it places it (js/traps.js). Along its path (k a block of it), the
		// step into k from the one before:
		// - a flight's foot: where it climbs on from a level block, or comes down to one, the row across it
		//   at that block (a fire gout's plates, the floor's blocks);
		// - a turn: a block met straight on, two blocks of level run before it, and the rock straight ahead
		//   of it, the second block up (a fireball shooter's nozzle, facing back the way one came);
		// - its middle: a way 3 wide's, the level block nearest it with straight level run either side,
		//   the button its middle block, the walls two out either side (a wall spear's).
		// None within TrapEnd blocks of either end (its mouths). Its turns are none: the router keeps no
		// record of where its tunnels cross.
		tunnelSites(t) {
			let id = t.id;
			let sites = () => {
				let p = t.path, f = t.feet, n = p.length, out = [], w = t.size.w;
				let step = (k) => [ p[k][0] - p[k-1][0], p[k][1] - p[k-1][1] ];
				let same = (a,b) => a[0] == b[0] && a[1] == b[1];
				let across = (k,[dx,dy]) => { let [rx,ry] = [ -dy, dx ], cols = [ [ p[k][0], p[k][1] ] ]; if( w >= 2 ) cols.push( [ p[k][0]+rx, p[k][1]+ry ] ); if( w >= 3 ) cols.push( [ p[k][0]-rx, p[k][1]-ry ] ); return cols; };
				let mid = null;
				for( let k=TrapEnd ; k<n-TrapEnd ; ++k ) {
					let a = step(k), b = step(k+1);
					if( ( f[k-1] == f[k] && f[k+1] > f[k] ) || ( f[k-1] > f[k] && f[k+1] == f[k] ) ) out.push( { site: 'foot', why: id+'\'s flight\'s foot at block '+k, kinds: [ 'fire gout' ], plates: across( k, a ).map( ([x,y]) => [ x, y, f[k]-1 ] ) } );
					if( !same( a, b ) && same( a, step(k-1) ) && f[k-2] == f[k] && f[k-1] == f[k] ) out.push( { site: 'turn', why: id+'\'s turn at block '+k, kinds: [ 'fireball shooter' ], nozzle: [ p[k][0]+a[0], p[k][1]+a[1], f[k]+1 ], face: [ -a[0], -a[1] ] } );
					if( w == 3 && same( a, b ) && same( a, step(k-1) ) && f[k-1] == f[k] && f[k+1] == f[k] && ( !mid || Math.abs( k - n/2 ) < Math.abs( mid - n/2 ) ) ) mid = k;
				}
				if( mid !== null ) {
					let [dx,dy] = step(mid), [x,y] = p[mid];
					out.push( { site: 'middle', why: id+'\'s middle', kinds: [ 'wall spear' ], button: [ x, y, f[mid]-1 ], walls: [ [ x-2*dy, y+2*dx, f[mid] ], [ x+2*dy, y-2*dx, f[mid] ] ] } );
				}
				return out;
			};
			return {
				ends: () => ({ from: t.from.id, to: t.to.id }),
				traps: sites,
				turns: () => [],
				worked: () => false,	// rough-hewn
				run: () => ({ cols: t.cols.map( ([x,y,feet,k]) => ({ x: x, y: y, feet: feet, top: feet + t.size.h, i: k }) ), line: t.path.map( (p,k) => ({ rise: k > 0 && t.feet[k] != t.feet[k-1] }) ) }),
				ledges: () => [],
			};
		}
		whose(x,y,z) {
			let lv = this.levels.find( l => z >= l.floorLow && z <= l.ceilHigh );
			if( !lv || x < 0 || y < 0 || x >= this.W || y >= this.D ) return 'in the rock';
			let i = x*this.D + y;
			if( lv.feet[i] == NoFeet ) return 'in level '+lv.n+'\'s rock';
			let o = lv.owner[i] >= 0 ? this.spaces[ lv.owner[i] ] : null;
			if( o ) return 'in '+o.id;
			let t = lv.tunnels.find( t => t.cols.some( ([u,v]) => u == x && v == y ) );
			return t ? 'in '+t.id+' ('+t.from.id+' to '+t.to.id+')' : 'in a branch of level '+lv.n;
		}

		// ---------- the records ----------

		record(comp) {
			let { W, D } = this, g = this.carving.grid;
			comp.volume( { id: 'rock', kind: 'rock', box: [ 0, 0, g.z0, W, D, g.z0+g.sz ], parent: null, literal: false, wallLights: 'drop',
				cuts: { chasm: null, river: null, why: 'a mine\'s rock is dug through by its own tunnels (js/organizeMine.js)' } } );
			for( let o of this.spaces ) {
				comp.space( { builders: 'human', dwellers: 'human', id: o.id, volume: 'rock', envelope: 'carved', deploys: 'rock', purpose: o.purpose,
					role: o.kind == 'adit' ? 'entry' : o.kind == 'landing' ? 'landing' : o.beat.role,
					box: [ o.x, o.y, o.feet, o.x+o.w, o.y+o.d, o.feet+o.h ], piece: null, source: o, sites: this.sitesOf( o ) } );
			}
			for( let t of this.tunnels ) comp.connector( { id: t.id, kind: 'tunnel', joins: [ t.from.id, t.to.id ], envelope: 'carved', lock: null, piece: null, source: t, sites: this.tunnelSites( t ) } );
			// The branches to compartments, and their doorways, where the Finish hangs each its door (design.md, Kits, K3).
			for( let lv of this.levels ) for( let b of lv.branches ) {
				if( !b.compartment ) continue;
				comp.connector( { id: b.id, kind: 'passage', joins: [ b.tunnel.id, b.compartment.id ], envelope: 'carved', lock: null, piece: null, source: b } );
				let [x,y] = b.cells[b.cells.length-1];
				comp.connector( { id: 'doorway '+b.id+' '+b.compartment.id, kind: 'doorway', joins: [ b.id, b.compartment.id ], envelope: null, lock: null, piece: null, source: b,
					site: { of: { hall: b.id, room: b.compartment.id, cols: [ [ x, y ] ], blocks: [], into: Dirs[b.way], feet: b.feet, rough: false, main: false }, natural: false, door: CompartmentDoor, mainPath: false, worked: false } } );
			}
			for( let lv of this.levels ) if( lv.winze ) comp.connector( { id: 'winze '+lv.n, kind: 'ladder', joins: [ 'L'+lv.n, 'L'+(lv.n+1) ], envelope: 'carved', lock: null, piece: null, source: lv.winze } );
		}

		// ---------- in words ----------

		text() {
			let out = [ 'Mine seed '+this.seed+': '+this.purpose+', '+this.state+' (dug by '+this.S.diggers+', '+this.S.dwellers+' in it), '+this.levels.length+' levels, '+this.W+'×'+this.D+', laid on try '+( this.misses.length+1 ) ];
			for( let lv of this.levels ) {
				let rooms = lv.rooms.filter( o => o.kind == 'room' ), comps = lv.rooms.filter( o => o.kind == 'compartment' ).length;
				let ends = {};
				for( let b of lv.branches ) ends[b.end] = ( ends[b.end] || 0 ) + 1;
				out.push( '  level '+lv.n+' (feet '+lv.base+'): '+lv.rock+', '+lv.look.what+( lv.abandoned ? ', abandoned' : '' )+( lv.flood ? ', flooded '+lv.flood+' deep (to '+lv.waterTop+')' : '' )+'; '+rooms.length+' rooms ('+rooms.map( o => o.id+' '+o.purpose+' '+o.w+'×'+o.d+( o.feet != lv.base ? ' at '+o.feet : '' ) ).join(', ')+'), '+
					lv.tunnels.length+' tunnels ('+lv.tunnels.filter( t => t.main ).length+' main), '+lv.branches.length+' branches of '+lv.branchesWanted+' wanted ('+Object.keys(ends).map( k => ends[k]+' '+k ).join(', ')+')'+( comps ? ', '+comps+' compartments' : '' ) );
			}
			out.push( '  '+this.veins.length+' veins, '+this.sets+' timber sets, '+( this.pillars ? this.pillars+' pillars, ' : '' )+this.lanterns+' lanterns, '+( this.carving.hung ? this.carving.hung.plain + this.carving.hung.portcullis : 0 )+' doors, '+this.monsterCount+' monsters, '+this.chambers.filter( k => k.kind == 'water' ).length+' water and '+this.chambers.filter( k => k.kind == 'gas' ).length+' gas chambers'+( this.pockets ? ', '+this.pockets+' air pockets' : '' )+', a '+this.liftSize+'×'+this.liftSize+' lift'+( this.gateAt ? ', the gate and its foreman' : '' )+
				( this.unplaced.length ? '; the story\'s '+this.unplaced.join(', ')+' had no room left' : '' ) );
			let c = this.carving;
			if( c.checked ) out.push( '  walk check: passed: '+c.checked.reached+' places walked to, '+c.checked.waypoints+' waypoints' );
			if( c.problems ) out.push( '  walk check: FAILED: '+c.problems );
			return out.join('\n');
		}
		// Each level from above: # rock, . floor, + a tunnel, L the landing, A the adit, = winze, d a door.
		floorPlan() {
			let { W, D } = this, out = [];
			for( let lv of this.levels ) {
				out.push( 'level '+lv.n+':' );
				for( let y=D-1 ; y>=0 ; --y ) {
					let row = '';
					for( let x=0 ; x<W ; ++x ) {
						let i = x*D+y;
						if( [ lv.winze, lv.winzeUp ].some( w => w && w[0] == x && w[1] == y ) ) { row += '='; continue; }
						if( lv.feet[i] == NoFeet ) { row += ' '; continue; }
						let o = lv.owner[i] >= 0 ? this.spaces[ lv.owner[i] ] : null;
						row += o ? ( o.kind == 'landing' ? 'L' : o.kind == 'adit' ? 'A' : o.kind == 'compartment' ? 'c' : '.' ) : ( lv.feet[i] == lv.base ? '+' : lv.feet[i] > lv.base ? '^' : 'v' );
					}
					out.push( row.replace( /\s+$/, '' ) );
				}
			}
			return out.join('\n');
		}
	}

	// The Finish's kit steps a mine skips, and why (design.md, Kits, k2): none is owed it; each is not
	// right for a mine. Every other kit step reads the mine's sites (K2–K4).
	MineOrganizer.prototype.skips = {
		locks:			'a pickaxe goes round any lock in a mine, so its story has none',
		doors:			'only when it has no compartment: its compartments\' doorways are its only ones (CompartmentDoor)',
		'way home':		'one walks back out of a mine through its adit; its story has no home',
	};
	Organizers.mine = MineOrganizer;

	return {
		MineOrganizer: MineOrganizer,
		MineParts: { LiftSpeed, MineKinds, MineStates, Diggers, Dwellers, MineLooks, BranchEnds, MineTalk, BarkReach, BarkAgain, BarkApart },
	};
});
