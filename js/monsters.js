Module.add('monsters',function() {

	// Monsters, the first slice (design.md, Monsters; Ken, 1 Dec 2026):
	//   - each moves in a Body of its own (js/body.js), the player's, driven by the same inputs:
	//     forward, its yaw, sprint; so it walks, steps up, drops and collides as one does (d1);
	//   - where it can go is the walk check's map (Nav, from Carving.walked): places to stand and
	//     the moves between them it may make (this slice: a walk, a step up, a drop);
	//   - it moves smoothly: A* over the map, waypoints skipped where a straight walk is clear,
	//     steered toward the next at a limited turn rate;
	//   - a mind thinks a few times a second: its intents, highest first (a blow, eating, drawn to
	//     what one carries, then, hostile only, pursue and investigate, then its activity), each fill
	//     the master state's fields still empty, the Want (d2);
	//   - nothing is hostile to the player by default (Ken, 1 Dec 2026); a kind may be drawn to
	//     what it likes, lying about or carried, and keeps its own distance (Senses: likes, keep);
	//   - activities are plugins, each with its own memory (guard, wander);
	//   - it stands where the dressing put the room's monsters (Dressing; Carving.markers);
	//   - boxes stand in for the 3D models to come (d3);
	//   - hostile, within reach it strikes (Ken, 1 Dec 2026, d2a): it readies, its arm moving to where the
	//     blow starts, then sweeps it, slowly, across in front of it; a tap in that arc while it
	//     sweeps blocks the blow (Monsters.tap): the blow stops and it staggers a moment. A blow
	//     not blocked only says so for now ("Struck"): no health yet.
	//
	//   new Monsters( render, world, carving, playerBody, play )	then frame() each frame

	let { Mat, Compass, ck } = CarveParts;
	let { atan2, sin, cos, hypot, floor, abs, min, max, PI } = Math;

	let ThinkEvery = 0.2;		// seconds between a mind's thoughts (staggered)
	let ActiveRange = 48;		// blocks from the player a monster moves in; farther, it waits
	// Its senses and nature, by kind (Ken, 1 Dec 2026, d1, after Flogue's: js/dataMonsters.js
	// there): sight, blocks it sees in light; dark, blocks it sees in the dark (light under DarkLevel
	// of 15: the undead and beasts see in it, people don't); hear, times the usual reach of hearing;
	// smell, blocks it smells what it likes; blind, none of sight. Its nature (Ken, 1 Dec 2026: "by
	// default nothing is hostile to the player"): hostile, whether it chases and strikes one (none
	// is, yet); likes, the thing that draws it, lying about or carried ("rats are attracted to your
	// food", "a ghoul however is attracted to rotten meat"; skeletons and ghouls don't eat); keep,
	// blocks it stays from one, drawn ("the ghoul has no personal boundary and will walk right up to
	// you. the rat is too scared and will stay four blocks away, wandering a bit while still being
	// attracted"; others KeepUsual, a guess); shy, it keeps that far off anyway. Rats (Ken, 1 Dec
	// 2026): attack 'leap', they jump at one's chest (others sweep an arm); dies, the blows blocked
	// that kill it; leaves, what it becomes then; bite, the disease its hit may give (js/play.js,
	// Diseases). angeredBy 'bones': seeing one search a bone pile angers it (disturbed). warn,
	// blocks within which it draws yellow, warning one is disturbing it (Ken, 1 Dec 2026: a rat
	// within 3); warnBones, it draws yellow while it sees one within that of a bone pile, which a
	// search would anger it at ("nearby ghouls draw yellow when you're within 1.5 of any bone pile").
	// life, blocks it senses one's life force, any way, through anything, in light or dark: the
	// dead don't see (Ken, 1 Dec 2026: "ghouls are dead, so they do not 'see'. they sense your life
	// force"). patrols, it walks up and down a hall near a bone pile (Patrol). bones, it rises from
	// a bone pile and a leap into it lays it back down as one (Ken: "skeletons do not exist
	// organically"; Monsters.rise, lay). warnSound, the word it makes in the sound area (js/play.js,
	// sound) as it starts to warn, and every WarnEvery seconds after (Ken: "threatened rats
	// 'Squeak', while warning ghouls 'groan'"). angerNear, blocks within which one angers it;
	// calmBeyond, blocks from where it rose one must get for it to calm and go back there (Ken:
	// "getting within 2 squares angers skeletons. retreating five calms them and they return to
	// their spawn point"; with skeletons at 0.7 of one's speed, one can get that far from it).
	// speed, times one's own (Ken: "skeleton is 0.7 human speed"); else one's own.
	let WarnEvery = 4;
	let KeepUsual = 2;
	let Rat = { warn: 3, warnSound: 'Squeak', sight: 6, dark: 6, hear: 1.5, smell: 14, likes: 'food', keep: 4, shy: true, attack: 'leap', dies: 2, leaves: 'food', bite: { ill: 'rat bite', chance: 0.3 }, shape: 'beast' };
	let Senses = {
		default:			{ sight: 14, dark: 3, hear: 1, smell: 0 },
		skeleton:			{ speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		'skeleton warrior':	{ speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		'skeleton archer':	{ speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 18, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		ghoul:				{ sight: 0, dark: 0, blind: true, life: 8, hear: 1, smell: 10, likes: 'dead flesh', keep: 0, angeredBy: 'bones', warnBones: 1.5, warnSound: 'Groan', patrols: true },
		ghost:				{ sight: 12, dark: 12, hear: 0.5, smell: 0 },
		wraith:				{ sight: 14, dark: 14, hear: 0.5, smell: 0 },
		'giant rat':		Rat,
		'rat swarm':		Object.assign( {}, Rat, { sight: 5, dark: 5 } ),
		'sewer ooze':		{ sight: 0, dark: 0, hear: 1, smell: 6, likes: 'food', blind: true },
		cultist:			{ sight: 14, dark: 0, hear: 1, smell: 0 },
		smuggler:			{ sight: 14, dark: 0, hear: 1, smell: 0 },
		cutthroat:			{ sight: 14, dark: 0, hear: 1.2, smell: 0 },
		'drowned one':		{ sight: 10, dark: 6, hear: 1, smell: 0 },
		'giant frog':		{ sight: 10, dark: 6, hear: 1, smell: 6, likes: 'food' },
		'water snake':		{ sight: 6, dark: 6, hear: 1, smell: 10, likes: 'food' },
		'cave spider':		{ sight: 8, dark: 10, hear: 1.5, smell: 8, likes: 'food' },
		goblin:				{ sight: 14, dark: 8, hear: 1, smell: 0, likes: 'food' },
		'cave bear':		{ sight: 8, dark: 6, hear: 1, smell: 16, likes: 'food' },
		'giant bat':		{ sight: 3, dark: 3, hear: 2.5, smell: 0 },
		'giant slug':		{ sight: 2, dark: 2, hear: 0.5, smell: 8, likes: 'food' },
	};
	let sensesOf = (kind) => Senses[kind] || Senses.default;
	let keepOf = (sn) => sn.keep === undefined ? KeepUsual : sn.keep;
	// Hostile now: by nature (none yet), angered (bones disturbed), or panicked (a rat).
	let hostileNow = (m) => !!( sensesOf( m.kind ).hostile || m.angry || m.panic );
	let SightCone = 65*PI/180, DarkLevel = 3;	// it sees one within its cone; dark is light under DarkLevel (of 15)
	let Sneak = 0.6;			// of its sight one crouching or crawling is seen within
	let LightSeen = 6;			// blocks farther one carrying a light is seen, lit (Flogue: half a light's reach)
	let Lights = { torch: true };	// things that give light in the hand
	let HearSprint = 10, HearWalk = 4;	// blocks it hears one sprinting, walking (not crouched), times its hear
	let DrawnWander = [ 2, 4 ];	// seconds one keeping off (a rat) stays at a spot round one before another
	let EatTime = 120;			// seconds it eats what it likes, busy, hardly heeding anything (Ken: "occupied for a while, and probably vulnerable"; "it takes most creatures two full minutes to eat their food type"); a kind's eatFor, if any
	let HeadTop = { beast: 0.45, upright: 1.7 };	// blocks over its feet what it eats shows, spinning (Ken: "said food appears above their head")
	// Rats' leaps (Ken, 1 Dec 2026): it panics within PanicCornered of one if it can't get away,
	// or, hurt, within PanicHurt; panicked, it runs about near one (Dart seconds, hurt; DartNear
	// blocks from one), readies, and leaps at one's chest; a tap in the leap's arc knocks it back;
	// beyond QuietBeyond it goes quiet.
	let PanicCornered = 1.5, PanicHurt = 3, QuietBeyond = 4;
	let Dart = [ 2, 5 ], DartNear = [ 1.5, 3 ];
	let LeapFrom = 2.8;			// blocks from one it leaps from, at most
	let LeapReady = 0.8, LeapFlight = 0.7, Knocked = 0.35, LeapStagger = 1, LeapRecover = 0.5;	// seconds
	let LeapHop = 0.5, KnockHop = 0.3;	// blocks its arc rises over the straight line
	let Chest = 0.75;			// of one's eye height, where a leap aims
	let HitNear = 0.8;			// blocks from where it aimed one must still be to be hit
	let RiseNear = 4, RiseChance = 0.1;	// a bone pile one comes within RiseNear of rises as a skeleton, that chance, once (Ken, 1 Dec 2026)
	let PatrolReach = 30;		// blocks from its home to the bone pile whose hall it patrols, at most; farther, it wanders
	let PatrolUnits = 3;		// hall units either side of the one nearest the bone pile its patrol spans
	let PatrolPause = [ 1, 3 ];	// seconds it stands at each end
	let AngerReach = 6;			// blocks from the bones disturbed one must get for an angered one to calm (Ken)
	let Busy = 1.5;				// blocks within which one eating still notices one
	let Radius = 0.3;			// a body's half width (js/body.js, Physics.halfWidth): monsters are solid (Ken, d2)
	let RememberSeen = 10, RememberHeard = 8;	// seconds it goes on looking
	let TurnRate = 5;			// radians a second it turns
	let Arrive = 0.35;			// blocks from a waypoint that count as there
	let LookAhead = 6;			// waypoints ahead it may cut straight to
	let StrikeReach = 1.9;		// blocks from the player (middle to middle, along the ground) it strikes from
	let Ready = 0.7, Sweep = 1.1, Recover = 0.6, Stagger = 1.2;	// seconds: readying the blow, sweeping it ("pretty slowly"), back to rest; staggered by a block
	let ArmLength = 0.8, Shoulder = [ 0.34, 0, 1.15 ];	// its arm, from its shoulder (its own frame: x right, y forward, z up)
	let BlockNear = 0.35;		// blocks a tap's ray may pass from the arc and block it
	let Calm = 2.5;				// seconds after a blow lands it stands off
	let WanderReach = 8, WanderPause = [ 2, 6 ];
	let Looks = {	// its stand-in boxes' colours, by kind; others by a hash of the name
		skeleton: [ 0.86, 0.84, 0.76 ], zombie: [ 0.45, 0.55, 0.38 ], ghoul: [ 0.5, 0.48, 0.42 ], rat: [ 0.45, 0.38, 0.32 ],
	};

	// ---------- where one can go: the walk check's map ----------

	// Places one stands (reached and walked back from, on solid footing, not in water) and the moves
	// between them a walker makes: to a place beside, level, a block up, or any way down. Kept by
	// grid index (id: place number or -1) and as lists of moves out (CSR: first, to).
	class Nav {
		constructor(carving) {
			let g = carving.grid, walk = carving.walked;
			if( !walk ) throw new Error( 'Nav: the carving has no walk (Carving.walked, set by its check)' );
			this.g = g;
			this.id = new Int32Array( g.mat.length ).fill(-1);
			this.at = [];	// place → grid index
			for( let i of walk.reached.list ) {
				if( !walk.back[i] ) continue;
				let m = g.mat[i];
				if( m == Mat.WATER || m == Mat.TELEPORT ) continue;
				let [x,y,z] = g.coords(i);
				if( !carving.standable( x, y, z ) ) continue;
				this.id[i] = this.at.length;
				this.at.push(i);
			}
			let n = this.at.length, e = walk.reached.edges;
			let count = new Int32Array( n+1 ), ok = [];
			for( let k=0 ; k<e.length ; k+=2 ) {
				let a = this.id[ e[k] ], b = this.id[ e[k+1] ];
				if( a < 0 || b < 0 || a == b ) continue;
				let [ax,ay,az] = g.coords( e[k] ), [bx,by,bz] = g.coords( e[k+1] );
				if( abs(ax-bx) + abs(ay-by) != 1 || bz - az > 1 ) continue;	// a leap, a climb: not this slice's
				ok.push( a, b );
				count[a+1] += 1;
			}
			for( let i=0 ; i<n ; ++i ) count[i+1] += count[i];
			this.first = count;
			this.to = new Int32Array( ok.length/2 );
			let fill = count.slice();
			for( let k=0 ; k<ok.length ; k+=2 ) this.to[ fill[ ok[k] ]++ ] = ok[k+1];
		}
		get size() { return this.at.length; }
		coords(p) { return this.g.coords( this.at[p] ); }
		// The place at grid x,y,z, or -1.
		placeAt(x,y,z) {
			let g = this.g;
			if( !g.has(x,y,z) ) return -1;
			return this.id[ g.index(x,y,z) ];
		}
		// The place nearest grid point x,y,z (floats): its block, the one under it, then beside.
		near(x,y,z) {
			let bx = floor(x), by = floor(y), bz = floor(z+0.01);
			for( let dz of [ 0, -1, 1 ] ) {
				let p = this.placeAt( bx, by, bz+dz );
				if( p >= 0 ) return p;
			}
			for( let dz of [ 0, -1, 1 ] ) for( let c of Compass ) {
				let p = this.placeAt( bx+c.x, by+c.y, bz+dz );
				if( p >= 0 ) return p;
			}
			return -1;
		}
		// The cheapest moves from place a to place b (A*), a's next first, b last; null if none.
		path(a,b) {
			if( a < 0 || b < 0 ) return null;
			if( a == b ) return [];
			let n = this.size;
			if( !this.cost || this.cost.length != n ) { this.cost = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.marks = 0; }
			let cost = this.cost, from = this.from, mark = this.mark, stamp = ++this.marks;
			let [bx,by,bz] = this.coords(b);
			let h = (p) => { let [x,y,z] = this.coords(p); return hypot( x-bx, y-by ) + abs(z-bz); };
			let open = [ a ], f = [ h(a) ];
			mark[a] = stamp; cost[a] = 0; from[a] = -1;
			while( open.length ) {
				let best = 0;
				for( let i=1 ; i<open.length ; ++i ) if( f[i] < f[best] ) best = i;
				let p = open[best];
				open[best] = open[open.length-1]; open.pop();
				f[best] = f[f.length-1]; f.pop();
				if( p == b ) {
					let out = [];
					for( let q=b ; q!=a ; q=from[q] ) out.push(q);
					return out.reverse();
				}
				for( let k=this.first[p] ; k<this.first[p+1] ; ++k ) {
					let q = this.to[k], c = cost[p] + 1;
					if( mark[q] == stamp && c >= cost[q] ) continue;
					mark[q] = stamp; cost[q] = c; from[q] = p;
					open.push(q); f.push( c + h(q) );
				}
			}
			return null;
		}
	}

	// ---------- activities: plugins, each with its own memory (mem) ----------

	let Activities = {
		// Stays at its post facing out; now and then looks about.
		guard: {
			start(m) { m.mem = { face: m.homeYaw }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Guarding';
				let [hx,hy,hz] = m.home;
				if( hypot( m.pos.x-hx-0.5, m.pos.y-hy-0.5 ) > 1.5 ) { fill( want, 'goal', [hx+0.5,hy+0.5,hz] ); fill( want, 'pace', 'walk' ); return; }
				if( !m.mem.until || t > m.mem.until ) { m.mem.until = t + 3 + 4*Math.random(); m.mem.face = m.homeYaw + (Math.random()-0.5)*1.6; }
				fill( want, 'faceYaw', m.mem.face );
			},
		},
		// Stands still where it rose, facing as it rose (Ken, 1 Dec 2026: "a risen skeleton stands
		// still, no wandering"); away from there (calmed after a chase), back to it.
		stand: {
			start(m) { m.mem = {}; },
			tick(m,want) {
				want.doing = want.doing || 'Standing';
				let [hx,hy,hz] = m.home;
				if( hypot( m.pos.x-hx-0.5, m.pos.y-hy-0.5 ) > 0.6 ) { fill( want, 'goal', [hx+0.5,hy+0.5,hz] ); fill( want, 'near', 0.4 ); fill( want, 'pace', 'walk' ); return; }
				fill( want, 'faceYaw', m.homeYaw );
			},
		},
		// Up and down a stretch of hall near a bone pile (Ken, 1 Dec 2026: "give ghouls a patrol
		// route up and down hallway near bone piles"): to one end, a pause, to the other.
		patrol: {
			start(m) { m.mem = { at: 0, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Patrolling';
				let mem = m.mem;
				if( m.arrived && m.goalWas === m.route[mem.at] && !mem.until ) mem.until = t + PatrolPause[0] + Math.random()*(PatrolPause[1]-PatrolPause[0]);
				if( mem.until && t >= mem.until ) { mem.at = 1 - mem.at; mem.until = 0; }
				fill( want, 'goal', m.route[mem.at] ); fill( want, 'pace', 'walk' );
			},
		},
		// Walks to a place near home, pauses, walks to another.
		wander: {
			start(m) { m.mem = { spot: null, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Wandering';
				let mem = m.mem;
				if( mem.spot && m.arrived ) { mem.spot = null; mem.until = t + WanderPause[0] + Math.random()*(WanderPause[1]-WanderPause[0]); }
				if( !mem.spot && t >= mem.until ) mem.spot = m.monsters.spotNear( m.home, WanderReach );
				if( mem.spot ) { fill( want, 'goal', mem.spot ); fill( want, 'pace', 'walk' ); }
			},
		},
	};

	// Its arm's way from the shoulder (its own frame), by the blow's phase: hanging at rest; raised
	// up, out and back, ready; swept across in front, high right to low left, along a curve through
	// AcrossMid. armAt(0) is ready, armAt(1) the blow's end.
	let Rest = [ 0, 0.1, -1 ], Raised = [ 0.55, -0.35, 0.75 ], AcrossMid = [ 0.05, 1, 0.25 ], Low = [ -0.65, 0.6, -0.45 ];
	let unit3 = (v) => { let l = hypot( v[0], v[1], v[2] ) || 1; return [ v[0]/l, v[1]/l, v[2]/l ]; };
	let mix3 = (a,b,f) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f ];
	let armAt = (f) => unit3( mix3( mix3( Raised, AcrossMid, f ), mix3( AcrossMid, Low, f ), f ) );
	// Its arm's way now, from its blow (strike: { phase, t0, from }) at time t.
	let armNow = (m,t) => {
		let k = m.strike;
		if( !k ) return Rest;
		let f = min( 1, (t - k.t0) / ( k.phase == 'ready' ? Ready : k.phase == 'sweep' ? Sweep : k.phase == 'recover' ? Recover : Stagger ) );
		if( k.phase == 'ready' ) return unit3( mix3( Rest, Raised, f ) );
		if( k.phase == 'sweep' ) return armAt(f);
		if( k.phase == 'recover' ) return unit3( mix3( k.from, Rest, f ) );
		return k.from;	// staggered: the arm stays where the block stopped it
	};
	// In the air on a leap's arc, or knocked back along one: its arc moves it, not its body.
	let flying = (m) => !!( m.strike && m.strike.leap && ( m.strike.phase == 'leap' || m.strike.phase == 'knocked' ) );
	// A point on the arc from a to b (world) at f (0..1), hop blocks over the straight line midway.
	let onArc = (a,b,f,hop) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f + hop*4*f*(1-f) ];
	// A point of its own frame in the world: x right, y forward (its yaw), z up, from its feet.
	let toWorld = (m,v) => {
		let s = sin( m.body.yaw ), c = cos( m.body.yaw ), p = m.pos;
		return [ p.x + v[0]*c + v[1]*s, p.y - v[0]*s + v[1]*c, p.z + v[2] ];
	};

	// A field of the Want filled only if still empty (d2: each intent adds, none overrides).
	let fill = (want,field,value) => { if( want[field] === null ) want[field] = value; };
	// The Want: goal, where to go (world floats); near, how near it is near enough (blocks, along
	// the ground); pace (creep, walk, run); face, a point to face, or faceYaw, a way; doing, words.
	let freshWant = () => ( { goal: null, near: null, pace: null, face: null, faceYaw: null, doing: null } );

	// ---------- intents, highest first ----------

	let Intents = [
		// A blow or a leap under way: it stands its ground, facing the one it strikes.
		function fight(m,want,t,ms) {
			if( !m.strike ) return;
			let p = ms.player.pos;
			fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); fill( want, 'face', [ p.x, p.y ] );
			want.doing = want.doing || ( m.strike.phase == 'stagger' ? 'Staggered' : m.strike.leap ? 'Leaping at you' : 'Striking' );
		},
		// Eating what it likes: it stays, the thing over its head (Ken, 1 Dec 2026: lured, "occupied
		// for a while, and probably vulnerable"). What it likes lying about, smelled or seen: to it.
		function feed(m,want,t,ms) {
			if( m.eating ) {
				fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] );
				want.doing = want.doing || 'Eating the '+m.eating.thing.name;
				return;
			}
			let food = ms.foodFor( m );
			if( !food ) return;
			fill( want, 'goal', food.at.slice() ); fill( want, 'near', 0.7 ); fill( want, 'pace', 'walk' ); fill( want, 'face', [ food.at[0], food.at[1] ] );
			want.doing = want.doing || 'Going for the '+food.name;
			m.lure = food;
		},
		// Panicked (a rat): it runs about near one a while (hurt), then comes in to leap (think
		// starts the leap).
		function panic(m,want,t,ms) {
			if( !m.panic ) return;
			let p = ms.player.pos;
			want.doing = want.doing || 'Panicking';
			fill( want, 'pace', 'run' );
			if( t < m.panic.dartUntil ) {
				if( !m.dart || m.arrived || t >= m.dart.until ) {
					let r = DartNear[0] + Math.random()*(DartNear[1]-DartNear[0]);
					m.dart = { spot: ms.spotRound( [ p.x, p.y, p.z ], r, Math.random()*2*PI ), until: t + 1.2 };
				}
				if( m.dart.spot ) { fill( want, 'goal', m.dart.spot ); return; }
			}
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', LeapFrom - 0.6 ); fill( want, 'face', [ p.x, p.y ] );
		},
		// Hostile, one seen: after one, fast.
		function pursue(m,want,t,ms) {
			if( !m.seeing || !hostileNow(m) || m.panic ) return;
			let p = ms.player.pos;
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', StrikeReach - 0.5 ); fill( want, 'pace', 'run' ); fill( want, 'face', [ p.x, p.y ] );
			want.doing = want.doing || 'Chasing you';
		},
		// Hostile, one seen or heard lately: to where, looking.
		function investigate(m,want,t) {
			if( !hostileNow(m) || m.panic ) return;
			let at = null;
			if( m.seenAt && t - m.seenTime < RememberSeen ) at = m.seenAt;
			else if( m.heardAt && t - m.heardTime < RememberHeard ) at = m.heardAt;
			if( !at ) return;
			if( m.arrived && m.goalWas == at ) { m.seenAt = null; m.heardAt = null; return; }	// looked there: nothing
			fill( want, 'goal', at ); fill( want, 'pace', 'walk' );
			want.doing = want.doing || 'Looking for you';
		},
		// A crate holding what it likes, smelled: it hangs about it, a spot beside it, then another,
		// unable to open it (Ken, 1 Dec 2026: ghouls "can hang around containers, like crates, but
		// not open them"). Below what's lying about, above what one carries.
		function crate(m,want,t,ms) {
			let c = ms.crateFor( m );
			if( !c ) { m.haunt = null; return; }
			want.doing = want.doing || 'Sniffing round a crate';
			if( !m.haunt || m.haunt.crate !== c || t >= m.haunt.until ) m.haunt = { crate: c, spot: ms.spotRound( c.at, 1.2, Math.random()*2*PI ), until: t + 3 + 4*Math.random() };
			if( m.haunt.spot ) { fill( want, 'goal', m.haunt.spot ); fill( want, 'pace', 'walk' ); }
			fill( want, 'face', [ c.at[0], c.at[1] ] );
		},
		// One carrying what it likes, smelled or seen: toward one, as near as its keep. One that
		// keeps off (a rat) stands at a spot that far round one, on its own side, and every few
		// seconds another: wandering a bit, still drawn; one too near, it backs off to such a spot.
		function drawn(m,want,t,ms) {
			let sn = sensesOf( m.kind );
			if( !sn.likes || !ms.carries( sn.likes ) ) { m.ring = null; return; }
			let p = ms.player.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y, p.z-m.pos.z );
			if( !m.seeing && d >= sn.smell ) { m.ring = null; return; }
			let keep = keepOf( sn );
			want.doing = want.doing || 'Drawn to your '+sn.likes;
			fill( want, 'face', [ p.x, p.y ] ); fill( want, 'pace', 'walk' );
			if( !keep ) { fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', 2*Radius + 0.15 ); return; }
			let off = abs( hypot( p.x-m.pos.x, p.y-m.pos.y ) - keep );
			if( !m.ring || t >= m.ring.until || ( off > 1.5 && m.arrived ) ) {
				let way = atan2( m.pos.x-p.x, m.pos.y-p.y ) + (Math.random()*2-1)*0.8;
				m.ring = { spot: ms.spotRound( [ p.x, p.y, p.z ], keep, way ), until: t + DrawnWander[0] + Math.random()*(DrawnWander[1]-DrawnWander[0]) };
			}
			if( m.ring.spot ) fill( want, 'goal', m.ring.spot );
		},
		// Shy (a rat), one within its keep, seen or heard: it backs off to that far round one.
		function shy(m,want,t,ms) {
			let sn = sensesOf( m.kind ), keep = keepOf( sn );
			if( !sn.shy ) return;
			let p = ms.player.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			if( d >= keep || abs( p.z-m.pos.z ) > 2 || !( m.seeing || d < HearWalk*sn.hear ) ) { m.flee = null; return; }
			if( !m.flee || m.arrived || t >= m.flee.until ) m.flee = { spot: ms.spotRound( [ p.x, p.y, p.z ], keep, atan2( m.pos.x-p.x, m.pos.y-p.y ) ), until: t + 1.5 };
			want.doing = want.doing || 'Keeping away';
			if( m.flee.spot ) { fill( want, 'goal', m.flee.spot ); fill( want, 'pace', 'run' ); }
		},
		function activity(m,want,t) {
			Activities[ m.activity ].tick( m, want, t );
		},
	];

	// The least distance between a ray (o, unit way u, forward only) and the segment a..b, sampled.
	let rayToSegment = (o,u,a,b) => {
		let best = Infinity;
		for( let i=0 ; i<=10 ; ++i ) {
			let q = mix3( a, b, i/10 ), w = [ q[0]-o[0], q[1]-o[1], q[2]-o[2] ];
			let along = max( 0, w[0]*u[0] + w[1]*u[1] + w[2]*u[2] );
			best = min( best, hypot( w[0]-u[0]*along, w[1]-u[1]*along, w[2]-u[2]*along ) );
		}
		return best;
	};

	// ---------- monsters ----------

	class Monsters {
		constructor(render,world,carving,playerBody,play) {
			Object.assign( this, { render: render, world: world, carving: carving, player: playerBody, play: play } );
			this.nav = new Nav( carving );
			this.list = [];
			this.nearBones = Infinity;	// blocks from the player to the nearest bone pile (bonesFrom), each frame
			let g = carving.grid;
			// The bone piles the carving made (grid blocks), each to rise, maybe, once (rise).
			this.piles = [];
			g.forEach( (x,y,z,mat) => { if( mat == Mat.BONEPILE ) this.piles.push( { at: [ x, y, z ], rolled: false } ); } );
			for( let id in carving.layout.rooms ) {
				let room = carving.layout.rooms[id], columns = carving.columns[id];
				let purpose = room.beat.purpose || '';
				for( let d of room.dress.monsters ) {
					let col = columns[ ck( d.bx, d.by ) ];
					if( !col ) throw new Error( 'Monsters: '+id+'\'s '+d.kind+' at local ('+d.bx+','+d.by+') has no block column' );
					let route = sensesOf( d.kind ).patrols ? this.patrolNear( [ col.x, col.y, col.feet ] ) : null;
					if( sensesOf( d.kind ).patrols && !route ) continue;	// nothing to guard: none there (Ken, 1 Dec 2026: "don't spawn if there is nothing to guard")
					this.add( d.kind, [ col.x, col.y, col.feet ], route ? 'patrol' : /guard|barrack/.test(purpose) ? 'guard' : 'wander', route );
				}
			}
			// The crates holding what one may like (js/play.js, crateHasFlesh): world blocks.
			this.crates = [];
			g.forEach( (x,y,z,mat) => {
				if( mat != Mat.CRATE ) return;
				let [wx,wy,wz] = carving.worldPos( [ x, y, z ] );
				if( play.crateHasFlesh( wx, wy, wz ) ) this.crates.push( { at: [ wx+0.5, wy+0.5, wz ], block: [ wx, wy, wz ], holds: 'dead flesh' } );
			} );
			play.monsters = this;	// a bone pile searched tells them (Play.search; disturbed)
			this.draw = new MonsterDraw( render.gl );
			render.drawMonsters = (r) => { if( r.world === this.world ) this.draw.draw( r, this.list, this.world ); };
		}
		// A monster of kind standing at grid block at (its feet's), doing activity. Its home and all
		// it wants are in the world's blocks (the grid's less its corner: Carving.worldPos).
		add(kind,at,activity,route) {
			let [wx,wy,wz] = this.carving.worldPos( at );
			let body = new Body( this );
			body.setWorld( this.world );
			body.pos = new Vector( wx+0.5, wy+0.5, wz );
			body.collide = true;
			let m = {
				kind: kind, body: body, get pos() { return this.body.pos; }, home: [ wx, wy, wz ], homeYaw: Math.random()*2*PI, monsters: this,
				activity: activity, mem: null, want: freshWant(), path: null, pathGoal: -1, step: 0,
				nextThink: Math.random()*ThinkEvery, seeing: false, seenAt: null, seenTime: -1e9, heardAt: null, heardTime: -1e9,
				calmUntil: 0, eating: null, lure: null, ring: null, flee: null, warned: false, warnedSound: -1e9, dart: null, haunt: null, angry: null, panic: null, hurt: false, knocks: 0, dead: false, arrived: false, goalWas: null, lastPos: null, stuckSince: 0,
			};
			body.yaw = m.homeYaw;
			if( activity == 'patrol' && !route ) throw new Error( 'Monsters.add: a '+kind+' to patrol with no route' );
			m.route = route || null;
			Activities[activity].start( m );
			this.list.push( m );
			return m;
		}
		// A patrol route for one at grid block at: the stretch of hall nearest the bone pile nearest
		// it (PatrolReach at most), PatrolUnits units either side of the unit nearest the pile: its
		// two ends' places to stand, world floats. Null if no pile is near or no hall is.
		patrolNear(at) {
			let c = this.carving, U = CarveParts.U, pile = null, best = PatrolReach;
			for( let q of this.piles ) {
				let d = hypot( q.at[0]-at[0], q.at[1]-at[1], q.at[2]-at[2] );
				if( d < best ) { best = d; pile = q.at; }
			}
			if( !pile ) return null;
			let near = null;
			for( let id in c.layout.halls ) {
				let path = c.layout.halls[id].path.filter( u => !u.stair );
				path.forEach( (u,i) => {
					let d = hypot( u.x*U+1-pile[0], u.y*U+1-pile[1], u.z*U-pile[2] );
					if( !near || d < near.d ) near = { d: d, id: id, path: path, i: i };
				} );
			}
			if( !near ) return null;
			let a = near.path[ max( 0, near.i-PatrolUnits ) ], b = near.path[ min( near.path.length-1, near.i+PatrolUnits ) ];
			if( a === b ) return null;	// a hall a unit long: nowhere to go up and down
			return [ a, b ].map( u => { let [x,y,z] = c.worldPos( c.unitStand( u, near.id ) ); return [ x+0.5, y+0.5, z ]; } );
		}
		// Skeletons rise from bone piles (Ken, 1 Dec 2026: "when player gets within 4 of a bone
		// pile, it has a 10% chance to vanish and become a skeleton"): each pile, the first time one
		// comes within RiseNear of it, rises that chance, once.
		rise() {
			let p = this.player.pos, c = this.carving;
			for( let q of this.piles ) {
				if( q.rolled ) continue;
				let [wx,wy,wz] = c.worldPos( q.at );
				if( hypot( wx+0.5-p.x, wy+0.5-p.y, wz-p.z ) >= RiseNear ) continue;
				q.rolled = true;
				if( Math.random() >= RiseChance ) continue;
				if( this.world.getBlock( wx, wy, wz ) !== BlockType.BONE_PILE ) throw new Error( 'Monsters.rise: the carving\'s bone pile at world ('+wx+','+wy+','+wz+') isn\'t one in the world' );
				this.world.setBlock( wx, wy, wz, BlockType.AIR );
				let m = this.add( 'skeleton', q.at, 'stand' );
				m.pile = [ wx, wy, wz ];
				this.play.notice( 'The bones rise: a skeleton!' );
			}
		}
		// A leap into a skeleton lays it back down, a bone pile again, where it stands (or where it
		// rose, if there's no floor for one there), never to rise again, and sure to hold gold
		// (Ken, 1 Dec 2026: "jumping into a skeleton converts it back to a bone pile ... such bone
		// piles always have gold"; Play.lay).
		lay() {
			let pb = this.player;
			if( pb.onGround || pb.climb || pb.inFluid ) return;
			for( let m of this.list ) {
				if( m.dead || !sensesOf( m.kind ).bones ) continue;
				if( hypot( pb.pos.x-m.pos.x, pb.pos.y-m.pos.y ) > 2*Radius + 0.12 || pb.pos.z < m.pos.z - 0.5 || pb.pos.z > m.pos.z + 1.8 ) continue;
				let w = this.world, x = floor(m.pos.x), y = floor(m.pos.y), z = floor(m.pos.z+0.01);
				let floorHere = w.getBlock( x, y, z ) === BlockType.AIR && !w.getBlock( x, y, z-1 ).passable && !w.getBlock( x, y, z-1 ).isFluid;
				let at = floorHere ? [ x, y, z ] : m.pile;
				if( !at ) throw new Error( 'Monsters.lay: a '+m.kind+' at ('+x+','+y+','+z+') with no floor for its bones and no pile it rose from' );
				m.dead = true;
				this.play.lay( at );
				this.play.notice( 'The skeleton falls back to bones' );
			}
		}
		// A place to stand within reach of the world block home, at random: [x,y,z], world floats.
		spotNear(home,reach) {
			let nav = this.nav, g = this.carving.grid, [hx,hy,hz] = home;
			for( let tries=0 ; tries<30 ; ++tries ) {
				let x = hx + floor( (Math.random()*2-1)*reach ), y = hy + floor( (Math.random()*2-1)*reach );
				for( let dz=-2 ; dz<=2 ; ++dz ) {
					if( nav.placeAt( x+g.x0, y+g.y0, hz+dz+g.z0 ) >= 0 ) return [ x+0.5, y+0.5, hz+dz ];
				}
			}
			return null;
		}

		frame() {
			let t = performance.now()/1000;
			let dt = this.lastFrame ? min( 0.1, t - this.lastFrame ) : 0;
			this.lastFrame = t;
			let p = this.player.pos;
			for( let m of this.list ) {
				if( hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) > ActiveRange ) { m.body.forward = 0; m.body.lastUpdate = null; continue; }
				if( t >= m.nextThink ) { m.nextThink = t + ThinkEvery; this.think( m, t ); }
				if( m.strike && m.strike.leap ) this.leapStep( m, t );
				else if( m.strike ) this.blow( m, t );
				if( m.dead || flying(m) ) continue;	// its arc moves it
				this.move( m, dt, t );
				m.body.update();
				// What it eats, over its head, spinning (Ken: "said food appears above their head").
				if( m.eating ) {
					if( !this.play.things.includes( m.eating.thing ) ) m.eating = null;	// one took it back
					else m.eating.thing.at = [ m.pos.x, m.pos.y, m.pos.z + HeadTop[ sensesOf( m.kind ).shape == 'beast' ? 'beast' : 'upright' ] ];
				}
			}
			this.rise();
			this.lay();
			this.nearBones = this.bonesFrom( p );
			this.warnings( t );
			if( this.list.some( m => m.dead ) ) this.list = this.list.filter( m => !m.dead );
			this.separate();
		}

		// ---------- the mind ----------

		think(m,t) {
			this.sense( m, t );
			this.moods( m, t );
			let want = freshWant();
			if( t >= m.calmUntil ) for( let intent of Intents ) intent( m, want, t, this );
			else Activities[ m.activity ].tick( m, want, t );
			m.want = want;
			// Done eating: the thing is gone.
			if( m.eating && t >= m.eating.until ) {
				this.play.gone( m.eating.thing );
				m.eating = null;
			}
			// At what it went for: it eats it.
			if( !m.eating && m.lure && m.want.doing == 'Going for the '+m.lure.name && hypot( m.lure.at[0]-m.pos.x, m.lure.at[1]-m.pos.y ) < 0.9 && this.play.things.includes( m.lure ) ) {
				let sn = sensesOf( m.kind );
				m.eating = { thing: m.lure, until: t + ( sn.eatFor || EatTime ) };
				m.lure = null;
			}
			// A blow begins: a rat panicked, done running about, near enough, leaps; a hostile one
			// within reach of one it sees strikes.
			let p = this.player.pos, sn = sensesOf( m.kind ), d = hypot( m.pos.x-p.x, m.pos.y-p.y );
			if( m.strike || m.eating || t < m.calmUntil || abs( m.pos.z-p.z ) >= 1.5 ) return;
			if( sn.attack == 'leap' ) {
				if( m.panic && t >= m.panic.dartUntil && d < LeapFrom && this.clear( m.pos.x, m.pos.y, m.pos.z+0.3, p.x, p.y, p.z+1 ) ) m.strike = { phase: 'ready', t0: t, leap: true };
			}
			else if( hostileNow(m) && m.seeing && d < StrikeReach ) m.strike = { phase: 'ready', t0: t };
		}
		// Its moods: angered at disturbed bones till one is AngerReach from them; a rat's panic.
		moods(m,t) {
			let p = this.player.pos, sn = sensesOf( m.kind );
			// Angered at a place (bones disturbed), it calms once one is calm from there; angered by one
			// coming near (a skeleton), once one is calm from it.
			let from = m.angry && ( m.angry.at || [ m.pos.x, m.pos.y, m.pos.z ] );
			if( m.angry && hypot( p.x-from[0], p.y-from[1], p.z-from[2] ) > m.angry.calm ) { m.angry = null; m.seenAt = null; m.heardAt = null; }
			// Too near one that minds it (a skeleton): angered till one is calmBeyond from it; then it
			// goes back to where it rose (its activity, stand).
			if( !m.angry && sn.angerNear && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.angerNear && abs( p.z-m.pos.z ) < 2 ) {
				m.angry = { at: null, calm: sn.calmBeyond };
				m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t;
			}
			if( sn.attack != 'leap' ) return;
			let d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			if( m.panic && d > QuietBeyond && !m.strike ) { m.panic = null; m.dart = null; }
			if( m.panic || m.strike || m.eating || abs( p.z-m.pos.z ) >= 1.5 ) return;
			if( ( m.hurt && d < PanicHurt ) || ( d < PanicCornered && this.cornered( m ) ) ) this.panicked( m, t );
		}
		// Panicked: hurt, it runs about first (Ken: "it tends to run around a lot before jumping at you").
		panicked(m,t) {
			m.panic = { dartUntil: t + ( m.hurt ? Dart[0] + Math.random()*(Dart[1]-Dart[0]) : 0 ) };
			m.dart = null;
		}
		// Whether m can't get farther from the player: no place beside its own farther off.
		cornered(m) {
			let nav = this.nav, g = this.carving.grid, p = this.player.pos;
			let here = nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 );
			if( here < 0 ) return true;
			let d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			for( let k=nav.first[here] ; k<nav.first[here+1] ; ++k ) {
				let [x,y] = nav.coords( nav.to[k] );
				if( hypot( p.x - (x-g.x0+0.5), p.y - (y-g.y0+0.5) ) > d + 0.4 ) return false;
			}
			return true;
		}
		// A bone pile at at (world floats) searched: each that minds bones, not eating, that sees one
		// is angered till one is AngerReach from it (Ken, 1 Dec 2026).
		disturbed(at) {
			let t = performance.now()/1000, seen = [];
			for( let m of this.list ) {
				if( sensesOf( m.kind ).angeredBy != 'bones' || m.eating ) continue;
				this.sense( m, t );
				if( !m.seeing ) continue;
				m.angry = { at: at.slice(), calm: AngerReach };
				seen.push( m.kind );
			}
			if( seen.length ) this.play.notice( 'The '+seen[0]+( seen.length > 1 ? ' and '+(seen.length-1)+' more' : '' )+' saw you disturb the bones!' );
		}
		// What it sees and hears of the player.
		sense(m,t) {
			let p = this.player, w = this.world;
			let ex = m.pos.x, ey = m.pos.y, ez = m.pos.z + 1.5;
			let px = p.pos.x, py = p.pos.y, pz = p.pos.z + p.getEyeHeight();
			let d = hypot( px-ex, py-ey, pz-ez );
			m.seeing = false;
			let sn = sensesOf( m.kind );
			// Eating, it notices only one right beside it (Ken: "occupied for a while").
			if( m.eating && d > Busy ) return;
			// The dead sense one's life force, any way, through anything (life).
			if( sn.life && d < sn.life ) { m.seeing = true; m.seenAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.seenTime = t; }
			// Sneaking shortens how far it sees one; a light in one's hand lengthens it and lights one.
			let held = this.play.held, carrying = !!( held && Lights[held.name] );
			let sight = sn.blind ? 0 : sn.sight * ( p.crouch || p.crawl ? Sneak : 1 ) + ( carrying ? LightSeen : 0 );
			if( d < sight ) {
				let fx = sin( m.body.yaw ), fy = cos( m.body.yaw );
				let along = ( (px-ex)*fx + (py-ey)*fy ) / max( 0.01, hypot( px-ex, py-ey ) );
				let inCone = d < 2 || along > cos( SightCone );
				let L = w.light.level, i = w.index( floor(p.pos.x), floor(p.pos.y), floor(p.pos.z+1) );
				let lit = carrying || max( L[0][i], L[1][i], L[2][i] ) >= DarkLevel || d < sn.dark;
				if( inCone && lit && this.clear( ex, ey, ez, px, py, pz ) ) {
					m.seeing = true; m.seenAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.seenTime = t;
				}
			}
			let moving = hypot( p.velocity.x, p.velocity.y ) > 1;
			if( moving && ( ( p.sprint && d < HearSprint*sn.hear ) || ( !p.crouch && !p.crawl && d < HearWalk*sn.hear ) ) ) {
				m.heardAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.heardTime = t;
			}
		}
		// Whether nothing solid lies between two points (a quarter block at a time).
		clear(ax,ay,az,bx,by,bz) {
			let d = hypot( bx-ax, by-ay, bz-az ), n = Math.ceil( d/0.25 ), w = this.world;
			for( let k=1 ; k<n ; ++k ) {
				let f = k/n;
				let b = w.getBlock( floor(ax+(bx-ax)*f), floor(ay+(by-ay)*f), floor(az+(bz-az)*f) );
				if( !b.passable && !b.isFluid && !b.transparent ) return false;
			}
			return true;
		}

		// What m likes lying about (landed, not in the hand), smelled or seen: the nearest; not within
		// its keep of the player (a rat won't come that near one for it).
		foodFor(m) {
			let sn = sensesOf( m.kind );
			if( !sn.likes ) return null;
			let best = null, bestD = Infinity, p = this.player.pos, keep = keepOf( sn );
			for( let f of this.play.things ) {
				if( f.name != sn.likes || f.flight || !f.at ) continue;
				if( this.list.some( o => o.eating && o.eating.thing === f ) ) continue;	// another's
				if( keep && hypot( f.at[0]-p.x, f.at[1]-p.y ) < keep ) continue;
				let d = hypot( f.at[0]-m.pos.x, f.at[1]-m.pos.y, f.at[2]-m.pos.z );
				let seen = d < sn.sight && this.clear( m.pos.x, m.pos.y, m.pos.z+1.5, f.at[0], f.at[1], f.at[2]+0.3 );
				if( ( d < sn.smell || seen ) && d < bestD ) { best = f; bestD = d; }
			}
			return best;
		}
		// Warnings (Ken, 1 Dec 2026): each, not hostile, warning one now (drawn yellow): one within
		// its warn, or, sensing one, one within its warnBones of a bone pile. Starting to, and every
		// WarnEvery seconds while it goes on, it makes its sound (warnSound) in the sound area.
		warnings(t) {
			let p = this.player.pos;
			for( let m of this.list ) {
				let sn = sensesOf( m.kind );
				let was = m.warned;
				m.warned = !hostileNow(m) && !!( ( sn.warn && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.warn && abs( p.z-m.pos.z ) < 2 ) || ( sn.warnBones && m.seeing && this.nearBones <= sn.warnBones ) );
				if( !m.warned || !sn.warnSound ) continue;
				if( !was || t >= m.warnedSound + WarnEvery ) { this.play.sound( sn.warnSound ); m.warnedSound = t; }
			}
		}
		// Blocks along the ground from world point p to the nearest bone pile within 2 (block
		// middles; Infinity if none), for the yellow warning (warnBones).
		bonesFrom(p) {
			let w = this.world, best = Infinity, bx = floor(p.x), by = floor(p.y), bz = floor(p.z+0.01);
			for( let x=bx-2 ; x<=bx+2 ; ++x ) for( let y=by-2 ; y<=by+2 ; ++y ) for( let z=bz-1 ; z<=bz+1 ; ++z ) {
				if( w.getBlock( x, y, z ) === BlockType.BONE_PILE ) best = min( best, hypot( x+0.5-p.x, y+0.5-p.y ) );
			}
			return best;
		}
		// A crate holding what m likes, still shut, within its smell: the nearest.
		crateFor(m) {
			let sn = sensesOf( m.kind );
			if( !sn.likes ) return null;
			let best = null, bestD = sn.smell;
			for( let c of this.crates ) {
				if( c.holds != sn.likes ) continue;
				let d = hypot( c.at[0]-m.pos.x, c.at[1]-m.pos.y, c.at[2]-m.pos.z );
				if( d >= bestD ) continue;
				if( this.world.getBlock( c.block[0], c.block[1], c.block[2] ) !== BlockType.CRATE ) continue;	// opened
				best = c; bestD = d;
			}
			return best;
		}
		// Whether the player carries a thing named name: in the hand, the pack's counts or its slots.
		carries(name) {
			let play = this.play;
			if( name == 'food' && play.food > 0 ) return true;
			return play.carried().some( t => t.name == name );
		}
		// A place to stand radius blocks from world point c (floats), the way way (radians, as yaw)
		// or the nearest way either side of it that has one: [x,y,z], world floats; null if none.
		spotRound(c,radius,way) {
			let nav = this.nav, g = this.carving.grid;
			for( let k=0 ; k<12 ; ++k ) {
				let a = way + ( k%2 ? 1 : -1 ) * Math.ceil(k/2) * PI/6;
				let x = floor( c[0] + sin(a)*(radius+0.5) ), y = floor( c[1] + cos(a)*(radius+0.5) ), z = floor( c[2]+0.01 );	// a block's middle no nearer than radius, mostly
				for( let dz of [ 0, -1, 1, -2, 2 ] ) {
					if( nav.placeAt( x+g.x0, y+g.y0, z+dz+g.z0 ) >= 0 ) return [ x+0.5, y+0.5, z+dz ];
				}
			}
			return null;
		}
		// Solid (Ken, 1 Dec 2026, d2): no two bodies overlap. One overlapping the player pushes the
		// player out; two monsters push each other apart, half each; never into a wall.
		separate() {
			let bodies = this.list.filter( m => !flying(m) ).map( m => m.body ).concat( [ this.player ] );
			for( let i=0 ; i<bodies.length ; ++i ) for( let j=i+1 ; j<bodies.length ; ++j ) {
				let a = bodies[i], b = bodies[j];
				let dx = b.pos.x-a.pos.x, dy = b.pos.y-a.pos.y, d = hypot( dx, dy );
				if( d >= 2*Radius || abs( b.pos.z-a.pos.z ) > 1.7 ) continue;
				if( d < 1e-4 ) { dx = 1; dy = 0; d = 1; }
				let push = 2*Radius - d, ux = dx/d, uy = dy/d;
				let shares = b === this.player ? [ 0, 1 ] : [ 0.5, 0.5 ];
				for( let [body,share,sign] of [ [ a, shares[0], -1 ], [ b, shares[1], 1 ] ] ) {
					if( !share ) continue;
					let nx = body.pos.x + sign*ux*push*share, ny = body.pos.y + sign*uy*push*share;
					if( body.boxFree( nx, ny, body.pos.z, 1.7 ) ) { body.pos.x = nx; body.pos.y = ny; }
				}
			}
		}

		// ---------- its blow ----------

		// A blow from phase to phase: readied, swept, then back to rest; at the sweep's end, if not
		// blocked, it lands on one still in reach before it.
		blow(m,t) {
			let k = m.strike, p = this.player.pos;
			let len = k.phase == 'ready' ? Ready : k.phase == 'sweep' ? Sweep : k.phase == 'recover' ? Recover : Stagger;
			if( t - k.t0 < len ) return;
			if( k.phase == 'ready' ) { m.strike = { phase: 'sweep', t0: t }; return; }
			if( k.phase == 'sweep' ) {
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = hypot( dx, dy );
				let ahead = ( dx*sin( m.body.yaw ) + dy*cos( m.body.yaw ) ) / max( d, 0.01 );
				if( d < StrikeReach + 0.3 && abs( p.z-m.pos.z ) < 1.5 && ahead > 0.3 ) {
					this.play.notice( 'Struck by the '+m.kind+'!' );
					m.calmUntil = t + Calm;
				}
				m.strike = { phase: 'recover', t0: t, from: armAt(1) };
				return;
			}
			if( k.phase == 'stagger' ) { m.strike = { phase: 'recover', t0: t, from: k.from }; return; }
			m.strike = null;
		}
		// A rat's leap, phase to phase, each frame (Ken, 1 Dec 2026): it readies (crouched), leaps
		// from the floor at one's chest along an arc, and lands; one still where it aimed is hit
		// (its bite may give a disease), and it drops back short of one; missed, it lands where one
		// was. Knocked back by a tap in the arc (tap), it flies back to where it leapt from and
		// staggers, hurt; blocked dies times, it's dead, and what it leaves lies there.
		leapStep(m,t) {
			let k = m.strike, b = m.body, p = this.player.pos, sn = sensesOf( m.kind );
			let len = { ready: LeapReady, leap: LeapFlight, knocked: Knocked, stagger: LeapStagger, recover: LeapRecover }[ k.phase ];
			let f = min( 1, (t - k.t0)/len );
			let put = (q) => { b.pos.x = q[0]; b.pos.y = q[1]; b.pos.z = q[2]; b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0; b.lastUpdate = null; };
			if( k.phase == 'leap' ) put( onArc( k.from, k.to, f, LeapHop ) );
			if( k.phase == 'knocked' ) put( onArc( k.back, k.from, f, KnockHop ) );
			if( f < 1 ) return;
			if( k.phase == 'ready' ) {
				let from = [ m.pos.x, m.pos.y, m.pos.z ];
				m.strike = { phase: 'leap', t0: t, leap: true, from: from, to: [ p.x, p.y, p.z + this.player.getEyeHeight()*Chest - 0.2 ], land: [ p.x, p.y, p.z ] };
				return;
			}
			if( k.phase == 'leap' ) {
				let hit = hypot( p.x-k.to[0], p.y-k.to[1] ) < HitNear && abs( p.z-k.land[2] ) < 1;
				let end = hit ? [ k.from[0]+(k.to[0]-k.from[0])*0.4, k.from[1]+(k.to[1]-k.from[1])*0.4, k.from[2] ] : k.land;
				put( b.boxFree( end[0], end[1], end[2]+0.01, 1.7 ) ? end : k.from );
				if( hit ) {
					this.play.notice( 'Bitten by the '+m.kind+'!' );
					if( sn.bite && Math.random() < sn.bite.chance ) this.play.sicken( sn.bite.ill );
					m.calmUntil = t + Calm;
				}
				m.strike = { phase: 'recover', t0: t, leap: true };
				return;
			}
			if( k.phase == 'knocked' ) {
				m.knocks += 1;
				m.hurt = true;
				if( m.knocks >= sn.dies ) {
					m.dead = true;
					this.play.putDown( this.play.thing( sn.leaves, 1 ), [ m.pos.x, m.pos.y, m.pos.z ] );
					this.play.notice( 'The '+m.kind+' is dead' );
					return;
				}
				m.strike = { phase: 'stagger', t0: t, leap: true };
				return;
			}
			if( k.phase == 'stagger' ) { m.strike = { phase: 'recover', t0: t, leap: true }; return; }
			// Recovered: hurt, it runs about again before the next; not, its panic is spent if it has
			// a way to get away now, else it leaps again (Ken, 1 Dec 2026: "only if it has a viable
			// escape route").
			m.strike = null;
			if( m.panic ) { if( m.hurt || this.cornered( m ) ) this.panicked( m, t ); else m.panic = null; }
		}
		// A tap (screen x,y): if its ray passes through the arc of a blow being swept, or of a leap,
		// within reach, the blow is blocked: it stops, and its striker staggers (a leaper is knocked
		// back). Whether it was.
		tap(x,y) {
			let t = performance.now()/1000, [o,d] = this.play.rayAt( x, y );
			let dl = hypot( d[0], d[1], d[2] ), u = [ d[0]/dl, d[1]/dl, d[2]/dl ];
			for( let m of this.list ) {
				let k = m.strike;
				if( k && k.leap && k.phase == 'leap' ) {
					if( hypot( m.pos.x-o[0], m.pos.y-o[1], m.pos.z-o[2] ) > 5 ) continue;
					for( let i=0 ; i<10 ; ++i ) {
						if( rayToSegment( o, u, onArc( k.from, k.to, i/10, LeapHop ), onArc( k.from, k.to, (i+1)/10, LeapHop ) ) > BlockNear ) continue;
						m.strike = { phase: 'knocked', t0: t, leap: true, back: [ m.pos.x, m.pos.y, m.pos.z ], from: k.from };
						this.play.notice( 'Knocked back!' );
						return true;
					}
					continue;
				}
				if( !m.strike || m.strike.phase != 'sweep' ) continue;
				let s = toWorld( m, Shoulder );
				if( hypot( s[0]-o[0], s[1]-o[1], s[2]-o[2] ) > 5 ) continue;
				for( let i=0 ; i<=8 ; ++i ) {
					let a = armAt( i/8 );
					let e = toWorld( m, [ Shoulder[0]+a[0]*ArmLength, Shoulder[1]+a[1]*ArmLength, Shoulder[2]+a[2]*ArmLength ] );
					if( rayToSegment( o, u, s, e ) > BlockNear ) continue;
					let f = min( 1, (t - m.strike.t0) / Sweep );
					m.strike = { phase: 'stagger', t0: t, from: armAt(f) };
					this.play.notice( 'Blocked!' );
					return true;
				}
			}
			return false;
		}

		// ---------- the body: its Want, as inputs ----------

		move(m,dt,t) {
			let b = m.body, want = m.want, nav = this.nav, c = this.carving, g = c.grid;
			b.forward = 0; b.sprint = false; b.pace = sensesOf( m.kind ).speed || 1;
			m.arrived = false;
			let faceYaw = want.faceYaw;
			if( want.face ) faceYaw = atan2( want.face[0]-m.pos.x, want.face[1]-m.pos.y );
			if( want.goal ) {
				// Grid floats from world ones: the carving's grid is the world shifted by its corner.
				let gx = (x) => x + g.x0, gy = (y) => y + g.y0, gz = (z) => z + g.z0;
				let goal = nav.near( gx(want.goal[0]), gy(want.goal[1]), gz(want.goal[2]) );
				let here = nav.near( gx(m.pos.x), gy(m.pos.y), gz(m.pos.z) );
				// Stuck (no headway in a second and a half): plan again.
				if( !m.lastPos || hypot( m.pos.x-m.lastPos.x, m.pos.y-m.lastPos.y ) > 0.3 ) { m.lastPos = { x: m.pos.x, y: m.pos.y }; m.stuckSince = t; }
				let stuck = t - m.stuckSince > 1.5;
				if( goal != m.pathGoal || !m.path || stuck ) {
					m.path = nav.path( here, goal ); m.pathGoal = goal; m.step = 0; m.stuckSince = t;
				}
				m.goalWas = want.goal;
				// Near enough (a striker stands off at its reach, not in one's face).
				if( want.near !== null && hypot( want.goal[0]-m.pos.x, want.goal[1]-m.pos.y ) < want.near && abs( want.goal[2]-m.pos.z ) < 1.5 ) { m.arrived = true; return this.turn( m, faceYaw, dt ); }
				if( !m.path ) return this.turn( m, faceYaw, dt );
				// Past waypoints it is at or beyond.
				let path = m.path;
				while( m.step < path.length ) {
					let [x,y,z] = nav.coords( path[m.step] );
					if( hypot( gx(m.pos.x)-x-0.5, gy(m.pos.y)-y-0.5 ) < Arrive && abs( gz(m.pos.z)-z ) < 1.1 ) m.step += 1;
					else break;
				}
				if( m.step >= path.length ) { m.arrived = true; return this.turn( m, faceYaw, dt ); }
				// The farthest waypoint ahead it can walk straight to.
				let aim = m.step;
				for( let k=m.step+1 ; k<min( path.length, m.step+LookAhead ) ; ++k ) {
					if( this.straight( gx(m.pos.x), gy(m.pos.y), gz(m.pos.z), nav.coords( path[k] ) ) ) aim = k; else break;
				}
				m.step = aim;	// those before it are behind it now: never turned back to
				let [x,y] = nav.coords( path[aim] );
				let dx = x+0.5-gx(m.pos.x), dy = y+0.5-gy(m.pos.y);
				let yaw = atan2( dx, dy );
				let off = this.turn( m, yaw, dt );
				b.forward = abs(off) < 0.8 ? 1 : 0.2;
				b.sprint = want.pace == 'run';
				if( want.pace == 'creep' ) b.pace *= 0.5;
				return;
			}
			if( faceYaw !== null ) this.turn( m, faceYaw, dt );
		}
		// Turns the body toward yaw at TurnRate; how far off it still is.
		turn(m,yaw,dt) {
			if( yaw === null || yaw === undefined ) return 0;
			let b = m.body, off = yaw - b.yaw;
			off = Math.atan2( sin(off), cos(off) );
			let step = TurnRate*dt;
			b.yaw += abs(off) <= step ? off : Math.sign(off)*step;
			return off;
		}
		// Whether a straight walk from grid point (x,y,z) to place block to stays on places at one level,
		// a body's width clear either side.
		straight(x,y,z,to) {
			let [tx,ty,tz] = to, nav = this.nav, bz = floor(z+0.01);
			if( tz != bz ) return false;
			let ax = tx+0.5, ay = ty+0.5, d = hypot( ax-x, ay-y ), n = Math.ceil( d/0.3 );
			for( let k=1 ; k<=n ; ++k ) {
				let f = k/n, sx = x+(ax-x)*f, sy = y+(ay-y)*f;
				for( let [ox,oy] of [ [0,0], [0.3,0.3], [-0.3,0.3], [0.3,-0.3], [-0.3,-0.3] ] ) {
					if( nav.placeAt( floor(sx+ox), floor(sy+oy), bz ) < 0 ) return false;
				}
			}
			return true;
		}
	}

	// ---------- stand-ins: boxes ----------

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		attribute vec3 aPos;
		attribute vec3 aColor;
		varying vec3 vColor;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vColor = aColor;
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		varying vec3 vColor;
		varying float vDist;
		void main() {
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			gl_FragColor = vec4( mix( vColor, uFogColor, fog ), 1.0 );
		}
	`;
	// Each face's corners (a unit cube, 0..1) and its shade: up, down, then the four sides.
	let Faces = [
		[ [0,0,1],[1,0,1],[1,1,1],[0,1,1], 1.0 ], [ [0,1,0],[1,1,0],[1,0,0],[0,0,0], 0.45 ],
		[ [0,0,0],[1,0,0],[1,0,1],[0,0,1], 0.75 ], [ [1,1,0],[0,1,0],[0,1,1],[1,1,1], 0.75 ],
		[ [0,1,0],[0,0,0],[0,0,1],[0,1,1], 0.6 ], [ [1,0,0],[1,1,0],[1,1,1],[1,0,1], 0.6 ],
	];
	let colorOf = (kind) => {
		if( Looks[kind] ) return Looks[kind];
		let h = 0;
		for( let ch of kind ) h = (h*31 + ch.charCodeAt(0)) >>> 0;
		return [ 0.35 + (h%7)/14, 0.3 + ((h>>3)%7)/14, 0.3 + ((h>>6)%7)/14 ];
	};

	class MonsterDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aColor = gl.getAttribLocation( p, 'aColor' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 4096 );
		}
		draw(render,list,world) {
			if( !list.length ) return;
			let gl = this.gl, k = 0, L = world.light.level;
			let need = list.length * 6 * 36 * 6;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data;
			for( let m of list ) {
				let p = m.pos, yaw = m.body.yaw, s = sin(yaw), c = cos(yaw);
				let i = world.index( floor(p.x), floor(p.y), floor(p.z+1) );
				let light = lightAt( max( L[0][i], L[1][i], L[2][i] ) ) * 0.85 + 0.15;
				// Hostile now (angered, panicked) it draws red; one within its warn, yellow (Ken, 1 Dec 2026).
				let base = hostileNow(m) ? [ 0.85, 0.12, 0.08 ] : m.warned ? [ 0.95, 0.8, 0.15 ] : colorOf( m.kind ), eye = [ 0.9, 0.1, 0.05 ];	// warned: Monsters.warnings
				let boxes;
				if( sensesOf( m.kind ).shape == 'beast' ) {
					// Low and long, its head in front; crouched, readying a leap.
					let h = m.strike && m.strike.phase == 'ready' ? 0.65 : 1;
					boxes = [
						[ -0.15, -0.32, 0,      0.3,  0.62, 0.3*h,  base ],
						[ -0.11,  0.28, 0.05*h, 0.22, 0.24, 0.2*h,  base ],
						[ -0.08,  0.52, 0.17*h, 0.05, 0.02, 0.05,   eye ],
						[  0.03,  0.52, 0.17*h, 0.05, 0.02, 0.05,   eye ],
					];
				}
				else {
					// A body, a head, and two red eyes on its front (its face is +y in its own frame).
					boxes = [
						[ -0.28, -0.18, 0,    0.56, 0.36, 1.25, base ],
						[ -0.2,  -0.2,  1.25, 0.4,  0.4,  0.4,  base ],
						[ -0.14,  0.2,  1.45, 0.08, 0.03, 0.08, eye ],
						[  0.06,  0.2,  1.45, 0.08, 0.03, 0.08, eye ],
					];
				}
				// Its arm: a box from its shoulder along the arm's way now (not a beast's).
				let a = sensesOf( m.kind ).shape == 'beast' ? Rest : armNow( m, performance.now()/1000 );	// a leap's strike has no arm
				let side = unit3( Math.abs(a[2]) > 0.9 ? [ 1, 0, 0 ] : [ -a[1], a[0], 0 ] ), up = [ a[1]*side[2]-a[2]*side[1], a[2]*side[0]-a[0]*side[2], a[0]*side[1]-a[1]*side[0] ];
				let h = 0.07, corner = (along,i,j) => toWorld( m, [ Shoulder[0] + a[0]*along + (side[0]*i + up[0]*j)*h, Shoulder[1] + a[1]*along + (side[1]*i + up[1]*j)*h, Shoulder[2] + a[2]*along + (side[2]*i + up[2]*j)*h ] );
				if( sensesOf( m.kind ).shape != 'beast' ) for( let [qa,qb,qc,qd] of [ [ [0,-1,-1],[0,1,-1],[0,1,1],[0,-1,1] ], [ [1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1] ], [ [0,-1,-1],[1,-1,-1],[1,-1,1],[0,-1,1] ], [ [0,1,-1],[1,1,-1],[1,1,1],[0,1,1] ], [ [0,-1,-1],[1,-1,-1],[1,1,-1],[0,1,-1] ], [ [0,-1,1],[1,-1,1],[1,1,1],[0,1,1] ] ] ) {
					for( let v of [ qa, qb, qc, qa, qc, qd ] ) {
						let w = corner( v[0]*ArmLength, v[1], v[2] );
						d[k++] = w[0]; d[k++] = w[1]; d[k++] = w[2];
						let f = 0.7*light, col = m.strike && m.strike.phase == 'sweep' ? [ 1, 0.85, 0.6 ] : base;
						d[k++] = col[0]*f; d[k++] = col[1]*f; d[k++] = col[2]*f;
					}
				}
				for( let [bx,by,bz,sx,sy,sz,col] of boxes ) {
					for( let [a,b2,c2,e,shade] of Faces ) {
						for( let v of [ a, b2, c2, a, c2, e ] ) {
							let lx = bx + v[0]*sx, ly = by + v[1]*sy, lz = bz + v[2]*sz;
							// Its frame turned by its yaw: forward (+y) is (sin yaw, cos yaw).
							d[k++] = p.x + lx*c + ly*s; d[k++] = p.y - lx*s + ly*c; d[k++] = p.z + lz;
							let f = col === base ? shade*light : 1;
							d[k++] = col[0]*f; d[k++] = col[1]*f; d[k++] = col[2]*f;
						}
					}
				}
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aColor );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, 24, 0 );
			gl.vertexAttribPointer( this.aColor, 3, gl.FLOAT, false, 24, 12 );
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, k/6 );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aColor );
		}
	}

	return {
		Monsters: Monsters,
		Nav: Nav,
	};
});
