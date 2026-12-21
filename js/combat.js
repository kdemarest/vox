Module.add('combat',function() {

	// Fighting, the player's side (Ken, 7 Dec 2026, design.md "Combat"):
	//   - Held in Use mode, a weapon (Weapons) strikes the entity a tap names (Entities.onRay)
	//     within its reach: its damage, a hop back (Entities.struck), a little shake of the view,
	//     and small cubes bursting from where the tap met it, from that very spot on the entity as it
	//     moves (Burst). The bare hand punches (Weapons.hand); only in Use mode, so one walking about
	//     never hits one by chance ("monsters are not by default aggressive").
	//   - One strike each of its every seconds at most (Standard: the iron sword's in Minecraft); crawling, half
	//     as often (CrawlSlower). In the air (a jump), JumpTimes the damage and JumpShove blocks of
	//     shove, and JumpWait seconds more before the next.
	//   - The view shakes: a little for a strike that lands (ShakeHit), more for a blow taken
	//     (ShakeStruck), and on and on while an ooze touches one (rumble).
	//   - An entity dead flies apart: its boxes and a few more (DebrisExtra), away from the last
	//     blow within DebrisArc either way, up a little, bouncing off the blocks, lying DebrisLies
	//     seconds, then sinking away (Entities.die, scatter).
	//   - The weapon held shows in the hand, in 3D, made of parts as the town's pieces are
	//     (js/dataBlocks.js, WEAPON_*), lit by the light where one's eye is, swinging as it strikes.
	//
	//   new Combat( render, play, body )	then frame() each frame; play.combat is it

	let { sin, cos, hypot, floor, min, max, abs, PI } = Math;

	// The weapons (Ken: "make a club and a war hammer, which do 1.2 and 1.5 respectively, both with
	// standard reach"), each wholly by its data: damage; reach, blocks from the eye; every, seconds
	// between strikes at least; the block of parts that draws it (js/dataBlocks.js). Standard is
	// Minecraft's: its reach, and its iron sword's 1.6 strikes a second.
	let Standard = { reach: 3, every: 0.625 };
	// The bare hand (Play's Hand) punches, in Use mode (Ken, 7 Dec 2026: "an open hand in Use mode
	// punches for 1 point"; "hitting entities with your hand ... should do damage"): no block, nothing
	// drawn in the hand. found: in chests and on a rack (js/play.js, chestTreasures; js/dress.js, racks).
	let Weapons = {
		hand:			{ ...Standard, damage: 1, type: 'bash', block: null, found: false, says: 'punches for 1' },
		club:			{ ...Standard, damage: 1.2, type: 'bash', block: 'WEAPON_CLUB', found: true, says: 'strikes for 1.2' },
		'war hammer':	{ ...Standard, damage: 1.5, type: 'bash', block: 'WEAPON_WAR_HAMMER', found: true, says: 'strikes for 1.5' },
	};
	for( let k in Weapons ) if( k !== 'hand' && !ItemKinds[k] ) throw new Error( 'Combat: Weapons (js/combat.js) names '+k+', which is no item kind (ItemKinds, js/itemKinds.js)' );	// the bare hand punches, and is no thing
	for( let name in Weapons ) {
		let w = Weapons[name];
		for( let f of [ 'damage', 'reach', 'every', 'block', 'found', 'says' ] ) if( w[f] === undefined ) throw new Error( 'Combat: the '+name+' has no '+f+' (Weapons, js/combat.js)' );
		damageType( w.type, 'Combat: the '+name+' (Weapons, js/combat.js)' );
		if( w.block !== null && !BlockType[ w.block ] ) throw new Error( 'Combat: the '+name+'\'s block '+w.block+' isn\'t in BlockData (js/dataBlocks.js)' );
	}
	let CrawlSlower = 2;		// crawling, strikes come half as often (Ken: "fighting while crawling makes your strikes half as fast")
	let JumpTimes = 1.5, JumpShove = 2, JumpWait = 0.3;	// a strike from the air (Ken)
	let Shove = 1;				// blocks a strike knocks an entity back (before its kind's share: Entities.struck)
	let ShakeHit = { amp: 0.025, len: 0.15 }, ShakeStruck = { amp: 0.09, len: 0.35 };	// blocks the eye jitters, seconds it lasts
	// A held shield struck (drawBulky): it shakes shift (eye units) side to side and rocks rock radians, hz times a second,
	// dying over time s; a blow of size n (Play.shieldStruck: its damage and knock) shakes 1+more*(n-1) times that. At its
	// least it's plain to see (Ken, 8 Dec 2026: "the shiver is never subtle even at minimum").
	let Shiver = { time: 0.45, hz: 13, shift: 0.06, rock: 0.16, more: 0.5 };
	let ShakeTouch = 0.025;		// blocks, while an ooze touches one
	// The burst from a strike: small cubes, from the spot on the entity the tap met, for BurstFor
	// seconds (Ken: "maybe a 10th of a second or a touch more ... important for that position to track
	// with the entity"), one each BurstEvery, flying out at BurstSpeed, living BurstLife.
	let BurstFor = 0.14, BurstEvery = 0.012, BurstSize = 0.035, BurstSpeed = [ 1.5, 3.5 ], BurstLife = [ 0.4, 0.8 ];
	// Its pieces when it dies: its boxes, and DebrisExtra more small ones of its colour.
	let DebrisExtra = [ 3, 5 ], DebrisArc = 60*PI/180, DebrisSpeed = [ 2.5, 4.5 ], DebrisUp = [ 2, 4 ];
	let DebrisLies = 10, DebrisSinks = 1;	// seconds it lies, then sinks away
	// A fizz (a condition's: salt on a slug, js/entities.js, Conditions): little cubes rising off the
	// entity's top as acid smokes, one each FizzEvery while it lasts, FizzSize, rising FizzRise blocks
	// a second, drifting FizzDrift, living FizzLife, shrinking away; no gravity, through anything.
	let FizzEvery = 0.07, FizzSize = 0.03, FizzRise = [ 0.5, 0.9 ], FizzDrift = 0.12, FizzLife = [ 0.5, 0.9 ];
	// Bubbles (Ken, 8 Dec 2026: entities losing air under water show "an occasional air bubble coming up to the
	// surface floating above the surface just a bit and then popping"): BubbleSize, rising BubbleRise blocks a
	// second, a little apart (BubbleSpread), to BubbleOver over the water's top, where it sits BubbleSits
	// seconds, shrinking away (popping) at the last.
	let BubbleSize = 0.035, BubbleRise = [ 1.4, 2 ], BubbleSpread = 0.12, BubbleOver = 0.06, BubbleSits = [ 0.25, 0.45 ];
	let BubbleColor = [ 0.82, 0.92, 1 ];
	// The dots round a hit that doesn't simply harm (Ken, 20 Dec 2026: "four dots round where it landed, upper left and right,
	// lower left and right"; js/entities.js, Outcomes: their colour and size): DotsOut to each side, up and down of the spot as
	// one sees it, DotsNear toward the eye, so the body never hides them; as big and as far apart to the eye at any distance past
	// DotsFrom. Unlit, they show in the dark.
	let DripOut = [ 0.6, 1.1 ], DripSize = 0.02;	// a droplet's way out from the body, blocks a second, and half its side (drip)
	let DotsOut = 0.16, DotsNear = 0.4, DotsFrom = 2.5, DotsLife = 0.6;
	let FlashSize = [ 0.08, 0.16 ], FlashLife = [ 0.25, 0.55 ];	// a cube of burning gas's half size and life (flash)
	let FlashColours = [ [ 1, 0.85, 0.3 ], [ 1, 0.55, 0.12 ], [ 1, 0.35, 0.08 ], [ 0.6, 1, 0.5 ] ];	// yellow, orange, red, and a little of the gas's green
	let WispSize = [ 0.025, 0.05 ], WispLife = [ 0.9, 1.6 ], WispRise = [ 0.5, 0.9 ];	// a wisp of marsh gas's half size, life (s) and rise (blocks a second): wisp
	let WispColours = [ [ 0.45, 0.85, 0.5 ], [ 0.6, 0.95, 0.55 ], [ 0.35, 0.7, 0.4 ] ];
	let DropLife = 2;		// seconds a sprayed drop of oil lives at most (drop): it's gone where it lands before that
	let InFluid = 0.3;		// a bit under a fluid's top moves this fast, of its speed in the air (Ken, 14 Dec 2026, n11: "need to move about 30% as fast underwater")
	let Gravity = -20, Bounce = 0.4, Rub = 0.7, Settle = 0.8;	// a bounce keeps Bounce of its speed into the floor, Rub of its speed along; under Settle it lies
	// The weapon in the hand, in the eye's frame (x right, y up, -z ahead): where its grip is, how
	// far its head leans ahead and to the left, its size; a swing leans it on, SwingIn seconds down
	// and SwingOut back.
	let HeldAt = [ 0.19, -0.34, -0.62 ], HeldLean = 0.3, HeldRoll = 0.4, HeldSize = 0.5;
	let SwingIn = 0.1, SwingOut = 0.25, SwingLean = 1.4, SwingRoll = 0.5, SwingAt = [ -0.12, -0.06, -0.1 ];

	let rand = (a,b) => a + (b-a)*Random.True.randomFloat;	// only how the bits fly: the game's own chances (Random.Play) stay as they were

	class Combat {
		constructor(render,play,body) {
			if( !render || !play || !body ) throw new Error( 'Combat: needs the renderer, Play and the player\'s body (index.html)' );
			Object.assign( this, { render: render, play: play, body: body } );
			this.readyAt = 0;			// when the next strike may come
			this.shake = { amp: 0, t0: -1e9, len: 1 };
			this.rumbleAt = -1e9;		// last frame an ooze touched one
			this.bits = [];				// cubes flying or lying (burst, scatter)
			this.fizzes = [];			// entities fizzing: { m, until, next, color } (fizz)
			this.bursts = [];			// strikes' bursts going on: { m, local, until, next, color }
			this.swing = -1e9;			// when the weapon held last swung
			this.world = play.world;	// the bits' world: another area's, they're gone (frame)
			this.heldShapes = {};		// each weapon's shape, made at its first draw (drawHeld)
			this.bitDraw = null;		// made at the first draw (a Test Box in Node has no GL)
			this.lastFrame = null;
			this.strikes = 0;			// strikes landed, for the Test Boxes
			render.drawCombat = (r) => this.drawBits( r );
			render.drawHeld = (r) => this.drawHeld( r );
			play.combat = this;
		}

		// ---------- striking ----------

		// A tap in Use mode with a weapon held (js/play.js, use): o, d the tap's ray; x, y where (a miss's dot).
		// Weapon name (Weapons; the bare hand's 'hand') at the tap's ray from o along d (x,y on the
		// screen): true if the tap was the weapon's, an entity struck or the last swing not done; false
		// if no entity is in its reach there, for the tap to go on to what else the hand does (Play.use).
		strike(name,o,d,x,y) {
			let play = this.play, b = this.body, t = gameTime();
			let w = Weapons[name];
			if( !w ) throw new Error( 'Combat.strike: a '+name+' is no weapon (Weapons, js/combat.js)' );
			let entities = play.entities;
			let hit = castRay( play.world, o, d, w.reach );
			let on = entities ? entities.onRay( o, d, hit ? hit.t : w.reach ) : null;	// none with ?entities=0
			// No entity: a breakable block in reach takes the blow (Ken, 7 Dec 2026: "whacking a wooden
			// (stalk) door with a weapon does regular damage"; js/play.js, blow).
			let block = !on && hit && hit.block.breaks ? hit : null;
			if( !on && !block ) return false;
			if( t < this.readyAt ) { play.miss( x, y ); return true; }	// too soon: the last swing isn't done
			let air = !b.onGround && !b.inFluid && !b.climb;	// a strike from a jump (Ken: "player jumping to hit a monster does 1.5x damage")
			this.swing = t;
			this.readyAt = t + w.every*( b.crawl ? CrawlSlower : 1 ) + ( air ? JumpWait : 0 );
			this.strikes += 1;
			this.shakeBy( ShakeHit );
			if( block ) {
				play.blow( block, w.damage*( air ? JumpTimes : 1 ), [ o[0]+d[0]*block.t, o[1]+d[1]*block.t, o[2]+d[2]*block.t ], Math.atan2( d[0], d[1] ) );
				return true;
			}
			let at = [ o[0]+d[0]*on.t, o[1]+d[1]*on.t, o[2]+d[2]*on.t ];
			entities.struck( on.m, w.damage*( air ? JumpTimes : 1 ), air ? JumpShove : Shove, at, entities.you, w.type );
			return true;
		}
		// When the next strike may come, in seconds from now (0: now).
		waitLeft() { return max( 0, this.readyAt - gameTime() ); }

		// ---------- the view's shake ----------

		shakeBy(s) {
			let t = gameTime();
			let left = this.shake.amp * max( 0, 1 - (t - this.shake.t0)/this.shake.len );
			if( s.amp >= left ) this.shake = { amp: s.amp, t0: t, len: s.len };
		}
		// A blow taken: the bigger shake (Ken: "monsters hitting you shakes it more").
		struck() { this.shakeBy( ShakeStruck ); }
		// An ooze touching one this frame (js/entities.js): the view trembles while it does.
		rumble() { this.rumbleAt = gameTime(); }
		// How far the eye is thrown now, blocks, each way at random (index.html, drawGame): 0 when still.
		shakeNow() {
			let t = gameTime();
			let a = this.shake.amp * max( 0, 1 - (t - this.shake.t0)/this.shake.len );
			if( t - this.rumbleAt < 0.1 ) a = max( a, ShakeTouch );
			return a;
		}

		// ---------- bits: a strike's burst, an entity's pieces ----------

		// A strike's burst from world point at on entity m: from that spot on it, in its own frame
		// (Entities.localOf), for BurstFor seconds, in colour (its own).
		burst(m,at,color) {
			let t = gameTime();
			this.bursts.push( { m: m, local: m.entities.localOf( m, at ), until: t + BurstFor, next: t, color: color } );
		}
		// Entity m fizzing for seconds, little cubes of color rising off its top (FizzEvery...).
		fizz(m,seconds,color) {
			let t = gameTime();
			this.fizzes = this.fizzes.filter( f => f.m !== m );	// again: it starts over
			this.fizzes.push( { m: m, until: t + seconds, next: t, color: color } );
		}
		// Entity m's fizz over before its time (water washed its salt off: Entities.wash).
		unfizz(m) {
			this.fizzes = this.fizzes.filter( f => f.m !== m );
		}
		// n bubbles from world point at, rising to over the water's top at z top (Entities.bubbles), a
		// little after one another, each sitting there a moment and popping.
		bubbles(at,n,top) {
			let t = gameTime();
			for( let i=0 ; i<n ; ++i ) {
				let k = BubbleSize*rand( 0.7, 1.3 ), rise = rand( BubbleRise[0], BubbleRise[1] ), a = rand( 0, 2*PI ), r = rand( 0, BubbleSpread );
				let z = at[2] - i*0.25, end = top + BubbleOver, up = max( 0, end - z )/rise;	// one behind another
				this.bits.push( { x: at[0] + sin(a)*r, y: at[1] + cos(a)*r, z: z, vx: 0, vy: 0, vz: rise, top: end,
					h: [ k, k, k ], yaw: rand( 0, PI ), pitch: 0, roll: 0, spin: [ 0, 0, rand( -2, 2 ) ], rise: true,
					color: BubbleColor, born: t, dies: t + up + rand( BubbleSits[0], BubbleSits[1] ), sinks: Infinity, lying: false } );
			}
		}
		// A drop of oil sprayed from a vent put out (js/fire.js, sprays), from world point at toward yaw a (radians),
		// up at e (radians), fast enough to come down d blocks off on level ground; k across: it falls, and
		// is gone where it meets a block or a fluid.
		drop(at,a,e,d,k,color) {
			let t = gameTime(), v = Math.sqrt( -Gravity*d/Math.sin( 2*e ) ), h = v*cos(e);
			this.bits.push( { x: at[0], y: at[1], z: at[2], vx: sin(a)*h, vy: cos(a)*h, vz: v*sin(e), h: [ k, k, k ], yaw: 0, pitch: 0, roll: 0, spin: [ 0, 0, 0 ],
				splat: true, color: color, born: t, dies: t + DropLife, sinks: Infinity, lying: false } );
		}
		// A droplet off one wet (js/entities.js, soakStep), from world point at on its top, thrown a little out from its middle p
		// so it's seen past the body, falling; gone where it meets a block or a fluid.
		drip(at,p,color) {
			let t = gameTime(), a = Math.atan2( at[0]-p.x, at[1]-p.y ) + rand( -0.5, 0.5 ), s = rand( DripOut[0], DripOut[1] ), k = DripSize*rand( 0.7, 1.2 );
			this.bits.push( { x: at[0], y: at[1], z: at[2], vx: sin(a)*s, vy: cos(a)*s, vz: 0.6, h: [ k, k, k*1.5 ], yaw: 0, pitch: 0, roll: 0, spin: [ 0, 0, 0 ],
				splat: true, drip: true, color: color, born: t, dies: t + DropLife, sinks: Infinity, lying: false } );
		}
		// Marsh gas burning (js/gas.js, burn): n cubes of flame from world point at, rising and gone in a moment.
		flash(at,n) {
			let t = gameTime();
			for( let i=0 ; i<n ; ++i ) {
				let k = rand( FlashSize[0], FlashSize[1] ), a = rand( 0, 2*PI ), s = rand( 0, 0.8 );
				this.bits.push( { x: at[0] + rand( -0.4, 0.4 ), y: at[1] + rand( -0.4, 0.4 ), z: at[2] + rand( -0.4, 0.4 ), vx: sin(a)*s, vy: cos(a)*s, vz: rand( 0.8, 2 ),
					h: [ k, k, k ], yaw: rand( 0, PI ), pitch: 0, roll: 0, spin: [ 0, 0, rand( -4, 4 ) ], rise: true,
					color: FlashColours[ floor( rand( 0, FlashColours.length ) ) ], born: t, dies: t + rand( FlashLife[0], FlashLife[1] ), sinks: Infinity, lying: false } );
			}
		}
		// A wisp of marsh gas leaking, from world point at: a few faint green bits rising and drifting (js/gas.js, wisps).
		wisp(at) {
			let t = gameTime();
			for( let i=0 ; i<2 ; ++i ) {
				let k = rand( WispSize[0], WispSize[1] ), a = rand( 0, 2*PI ), s = rand( 0.05, 0.25 );
				this.bits.push( { x: at[0] + rand( -0.15, 0.15 ), y: at[1] + rand( -0.15, 0.15 ), z: at[2], vx: sin(a)*s, vy: cos(a)*s, vz: rand( WispRise[0], WispRise[1] ),
					h: [ k, k, k ], yaw: rand( 0, PI ), pitch: 0, roll: 0, spin: [ 0, 0, rand( -2, 2 ) ], rise: true,
					color: WispColours[ floor( rand( 0, WispColours.length ) ) ], born: t, dies: t + rand( WispLife[0], WispLife[1] ), sinks: Infinity, lying: false } );
			}
		}
		// Four dots of colour round world point at, half a side size (DotsOut...): what a hit there is to who it hit (Outcomes).
		dots(at,color,size) {
			let t = gameTime(), b = this.body, ex = b.pos.x - at[0], ey = b.pos.y - at[1], ez = b.pos.z + b.getHeadHeight() - at[2];
			let far = max( 0.01, Math.hypot( ex, ey, ez ) ), flat = max( 0.01, Math.hypot( ex, ey ) ), near = min( DotsNear, far/2 )/far;
			let k = max( 1, far/DotsFrom ), out = DotsOut*k, h = size*k;
			let r = [ -ey/flat, ex/flat, 0 ], u = [ -ex*ez/( flat*far ), -ey*ez/( flat*far ), flat/far ];	// across and up, as one sees it
			for( let i=0 ; i<4 ; ++i ) {
				let a = i & 1 ? out : -out, c = i & 2 ? out : -out;
				this.bits.push( { x: at[0] + ex*near + r[0]*a + u[0]*c, y: at[1] + ey*near + r[1]*a + u[1]*c, z: at[2] + ez*near + u[2]*c, vx: 0, vy: 0, vz: 0,
					h: [ h, h, h ], yaw: Math.atan2( ex, ey ), pitch: 0, roll: 0, spin: [ 0, 0, 0 ], rise: true, bright: true, dot: true,
					color: color, born: t, dies: t + DotsLife, sinks: Infinity, lying: false } );
			}
		}
		// The same from world point at, still: a block struck (js/play.js, blow).
		burstAt(at,color) {
			let t = gameTime();
			this.bursts.push( { m: null, local: at.slice(), until: t + BurstFor, next: t, color: color } );
		}
		// A blow that lands, from a throw (js/play.js, hurtFlight): the view's little shake, as a strike's.
		hit() { this.shakeBy( ShakeHit ); }
		// An entity's pieces (Entities.die): boxes [ { c: [x,y,z], h: [hx,hy,hz], yaw, color } ], and
		// DebrisExtra more small ones from its middle, all thrown along way (radians, as yaw: away from
		// the last blow) within DebrisArc either way, up a little.
		scatter(boxes,way,middle,color) {
			let t = gameTime();
			let n = floor( rand( DebrisExtra[0], DebrisExtra[1]+1 ) );
			let all = boxes.concat( Array.from( { length: n }, () => ( { c: middle.slice(), h: [ 0.06, 0.06, 0.06 ].map( v => v*rand( 0.7, 1.4 ) ), yaw: 0, color: color } ) ) );
			for( let q of all ) {
				let a = way + rand( -DebrisArc, DebrisArc ), s = rand( DebrisSpeed[0], DebrisSpeed[1] );
				this.bits.push( { x: q.c[0], y: q.c[1], z: q.c[2], vx: sin(a)*s, vy: cos(a)*s, vz: rand( DebrisUp[0], DebrisUp[1] ),
					h: q.h, yaw: q.yaw, pitch: 0, roll: 0, spin: [ rand( -8, 8 ), rand( -8, 8 ), rand( -8, 8 ) ],
					color: q.color, born: t, dies: t + DebrisLies + DebrisSinks, sinks: t + DebrisLies, lying: false } );
			}
		}
		frame() {
			let t = gameTime();
			let dt = this.lastFrame === null ? 0 : min( 0.1, t - this.lastFrame );
			this.lastFrame = t;
			if( this.play.world !== this.world ) { this.bits = []; this.bursts = []; this.fizzes = []; this.world = this.play.world; }	// another area: what flew here is left behind
			for( let f of this.fizzes ) {
				while( f.next <= t && f.next < f.until && !f.m.dead ) {
					let p = f.m.entities.topPoint( f.m ), k = FizzSize*rand( 0.7, 1.3 ), a = rand( 0, 2*PI ), s = rand( 0, FizzDrift );
					this.bits.push( { x: p[0], y: p[1], z: p[2], vx: sin(a)*s, vy: cos(a)*s, vz: rand( FizzRise[0], FizzRise[1] ),
						h: [ k, k, k ], yaw: rand( 0, PI ), pitch: 0, roll: 0, spin: [ 0, 0, rand( -3, 3 ) ], rise: true,
						color: f.color, born: t, dies: t + rand( FizzLife[0], FizzLife[1] ), sinks: Infinity, lying: false } );
					f.next += FizzEvery;
				}
			}
			if( this.fizzes.length && this.fizzes.some( f => t >= f.until || f.m.dead ) ) this.fizzes = this.fizzes.filter( f => t < f.until && !f.m.dead );
			// The bursts: a cube from the spot each BurstEvery while it lasts, where that spot is now.
			for( let u of this.bursts ) {
				while( u.next <= t && u.next < u.until ) {
					let p = u.m ? u.m.entities.worldOf( u.m, u.local ) : u.local, a = rand( 0, 2*PI ), up = rand( -0.3, 1 ), s = rand( BurstSpeed[0], BurstSpeed[1] );
					let k = BurstSize*rand( 0.7, 1.3 );
					this.bits.push( { x: p[0], y: p[1], z: p[2], vx: sin(a)*s*0.8, vy: cos(a)*s*0.8, vz: up*s,
						h: [ k, k, k ], yaw: rand( 0, PI ), pitch: 0, roll: 0, spin: [ rand( -10, 10 ), rand( -10, 10 ), 0 ],
						color: u.color, born: t, dies: t + rand( BurstLife[0], BurstLife[1] ), sinks: Infinity, lying: false } );
					u.next += BurstEvery;
				}
			}
			if( this.bursts.length && this.bursts.some( u => t >= u.until ) ) this.bursts = this.bursts.filter( u => t < u.until );
			for( let q of this.bits ) if( !q.lying ) this.fly( q, dt );
			if( this.bits.length && this.bits.some( q => t >= q.dies ) ) this.bits = this.bits.filter( q => t < q.dies );
		}
		// A bit in flight: gravity, spinning; off a wall it bounces back, off the floor up, less each
		// time and slower along, till it lies. Its reach to the blocks is its smallest half side.
		fly(q,dt) {
			if( q.rise ) {	// a fizz's or a bubble's: rising, through anything (fizz), a bubble to its top (bubbles)
				q.x += q.vx*dt; q.y += q.vy*dt; q.z += q.vz*dt; q.yaw += q.spin[2]*dt;
				if( q.top !== undefined && q.z > q.top ) q.z = q.top;
				return;
			}
			let w = this.world, r = min( q.h[0], q.h[1], q.h[2] );
			if( q.splat ) {	// a drop of oil (drop): gone where it meets a block or a fluid
				q.vz += Gravity*dt; q.x += q.vx*dt; q.y += q.vy*dt; q.z += q.vz*dt;
				let b = w.inside( floor(q.x), floor(q.y), floor(q.z) ) ? w.getBlock( floor(q.x), floor(q.y), floor(q.z) ) : null;
				if( !b || !b.passable || b.isFluid ) q.dies = 0;
				return;
			}
			let solid = (x,y,z) => { let b = w.getBlock( floor(x), floor(y), floor(z) ); return !b.passable && !b.isFluid; };
			if( w.fluidOver( q.x, q.y, q.z ) ) dt *= InFluid;	// under water (or oil, pitch), slowed
			q.vz += Gravity*dt;
			let nx = q.x + q.vx*dt;
			if( solid( nx + Math.sign(q.vx)*r, q.y, q.z ) ) q.vx = -q.vx*Bounce; else q.x = nx;
			let ny = q.y + q.vy*dt;
			if( solid( q.x, ny + Math.sign(q.vy)*r, q.z ) ) q.vy = -q.vy*Bounce; else q.y = ny;
			let nz = q.z + q.vz*dt;
			if( q.vz < 0 && solid( q.x, q.y, nz - r ) ) {
				q.z = floor( nz - r ) + 1 + r;
				q.vz = -q.vz*Bounce; q.vx *= Rub; q.vy *= Rub;
				q.spin[0] *= 0.5; q.spin[1] *= 0.5; q.spin[2] *= 0.5;
				if( q.vz < Settle ) { q.lying = true; q.pitch = Math.round( q.pitch/(PI/2) )*(PI/2); q.roll = Math.round( q.roll/(PI/2) )*(PI/2); }	// it falls flat on a side
			}
			else if( q.vz > 0 && solid( q.x, q.y, nz + r ) ) q.vz = -q.vz*Bounce;
			else q.z = nz;
			q.yaw += q.spin[2]*dt; q.pitch += q.spin[0]*dt; q.roll += q.spin[1]*dt;
		}
		drawBits(r) {
			if( !this.bits.length || r.world !== this.world ) return;
			( this.bitDraw || ( this.bitDraw = new BitDraw( r.gl ) ) ).draw( r, this.bits, this.world );
		}

		// ---------- the weapon in the hand ----------

		drawHeld(r) {
			if( this.play.building && r.world === this.play.world ) { this.play.drawBuild( r ); return; }	// the hammer's grid open (js/play.js, buildMenu): what can be built, in place of what's held
			let bulk = this.play.held && this.play.bulky( this.play.held.name );
			if( bulk ) { this.drawBulky( r, bulk ); return; }
			let held = this.play.held, w = held && Weapons[ held.name ];
			if( !w || !w.block || !this.play.useMode || r.world !== this.play.world ) return;	// drawn only in Use mode (Ken, 7 Dec 2026: "weapon in hand only shows in 3d world when held weapon is in use mode")
			let shape = this.heldShapes[ held.name ] || ( this.heldShapes[ held.name ] = r.shapeBuffers( r.world, [ [ 0, 0, 0, BlockType[ w.block ] ] ], true ) );
			let t = gameTime(), since = t - this.swing;
			let s = since < 0 ? 0 : since < SwingIn ? since/SwingIn : since < SwingIn + SwingOut ? 1 - (since-SwingIn)/SwingOut : 0;
			s = s*s*(3-2*s);	// eased
			let m = this.heldMatrix || ( this.heldMatrix = mat4.create() );
			mat4.inverse( r.viewMatrix, m );	// the eye's frame in the world
			mat4.translate( m, [ HeldAt[0] + SwingAt[0]*s, HeldAt[1] + SwingAt[1]*s, HeldAt[2] + SwingAt[2]*s ] );
			mat4.rotate( m, HeldRoll + SwingRoll*s, [ 0, 0, 1 ] );
			mat4.rotate( m, -PI/2 - HeldLean - SwingLean*s, [ 1, 0, 0 ] );	// its up the eye's up, leaning ahead
			mat4.scale( m, [ HeldSize, HeldSize, HeldSize ] );
			mat4.translate( m, [ -0.5, -0.5, -0.12 ] );	// held at its grip
			// Lit as the eye's block is, the flood's and the lantern's (World.cellLight).
			let e = r.camPos, wd = r.world;
			let i = wd.index( floor(e[0]), floor(e[1]), floor(e[2]) );
			let tint = this.tint || ( this.tint = [ 0, 0, 0 ] );
			if( wd.inside( floor(e[0]), floor(e[1]), floor(e[2]) ) ) wd.cellLight( i, tint );
			else tint[0] = tint[1] = tint[2] = 1;	// the eye out of the world (flying, js/body.js collide off): no light to read; shown as it is
			r.drawShapeAt( shape, m, tint );
		}
		// A bulky thing held (js/play.js, Bulky: a door, a chest's lid): shown always, Use mode or not,
		// before one and to the left, see opaque (Ken, 8 Dec 2026: "if the held door can be drawn
		// slightly translucent, do it, but if that is horribly expensive overdraw don't": it's a few
		// faces, drawn twice: its depth first, then its colour, so only its nearest faces show).
		drawBulky(r,k) {
			if( r.world !== this.play.world ) return;
			let name = this.play.held.name;
			let shape = this.heldShapes[ name ] || ( this.heldShapes[ name ] = r.shapeBuffers( r.world, k.blocks.map( (b,i) => [ 0, 0, i, BlockType[b] ] ), true ) );
			let m = this.heldMatrix || ( this.heldMatrix = mat4.create() );
			mat4.inverse( r.viewMatrix, m );
			mat4.translate( m, k.at );
			// Struck, it shivers (Play.shieldStruck; Ken, 8 Dec 2026: "the bigger the hit, the bigger the
			// shiver, but the shiver is never subtle even at minimum"): it shakes side to side and rocks,
			// dying away over Shiver.time.
			let hit = this.play.shieldHit, ago = hit ? gameTime() - hit.at : Infinity;
			if( ago < Shiver.time ) {
				let fade = ( 1 - ago/Shiver.time ), big = 1 + Shiver.more*( hit.size - 1 ), wave = sin( ago*Shiver.hz*2*PI )*fade*fade*big;
				mat4.translate( m, [ wave*Shiver.shift, -abs( wave )*Shiver.shift*0.5, 0 ] );
				mat4.rotate( m, wave*Shiver.rock, [ 0, 0, 1 ] );
			}
			mat4.rotate( m, -PI/2, [ 1, 0, 0 ] );	// its up the eye's up, its face (y low) toward the eye
			mat4.scale( m, [ k.size, k.size, k.size ] );
			mat4.translate( m, [ -0.5, -0.06, -k.blocks.length/2 ] );	// about its middle
			let e = r.camPos, wd = r.world, tint = this.tint || ( this.tint = [ 0, 0, 0 ] );
			if( wd.inside( floor(e[0]), floor(e[1]), floor(e[2]) ) ) wd.cellLight( wd.index( floor(e[0]), floor(e[1]), floor(e[2]) ), tint );
			else tint[0] = tint[1] = tint[2] = 1;
			let gl = r.gl;
			gl.colorMask( false, false, false, false );
			r.drawShapeAt( shape, m, tint );
			gl.colorMask( true, true, true, true );
			gl.depthFunc( gl.LEQUAL );
			r.drawShapeAt( shape, m, tint, k.see );
			gl.depthFunc( gl.LESS );
		}
	}

	// ---------- bits: boxes, as the entities' stand-ins are drawn ----------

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
	// A cube's faces, corners -1..1, and each face's shade (the entities' Faces).
	let Faces = [
		[ [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1], 1.0 ], [ [-1,1,-1],[1,1,-1],[1,-1,-1],[-1,-1,-1], 0.45 ],
		[ [-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1], 0.75 ], [ [1,1,-1],[-1,1,-1],[-1,1,1],[1,1,1], 0.75 ],
		[ [-1,1,-1],[-1,-1,-1],[-1,-1,1],[-1,1,1], 0.6 ], [ [1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1], 0.6 ],
	];
	class BitDraw {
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
		draw(render,bits,world) {
			let gl = this.gl, k = 0, t = gameTime();
			let need = bits.length * 36 * 6;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data;
			for( let q of bits ) {
				// Sinking away at the last, and a burst's cube shrinking as it dies.
				let sink = t > q.sinks ? min( 1, (t - q.sinks)/DebrisSinks ) : 0;
				let shrink = q.sinks === Infinity ? min( 1, (q.dies - t)/0.2 ) : 1 - sink*0.5;
				let hx = q.h[0]*shrink, hy = q.h[1]*shrink, hz = q.h[2]*shrink;
				let cz = q.z - sink*2*hz;
				// Its turn: yaw about z, then pitch about x, then roll about y (its own frame's).
				let cy = cos(q.yaw), sy = sin(q.yaw), cp = cos(q.pitch), sp = sin(q.pitch), cr = cos(q.roll), sr = sin(q.roll);
				// Lit as an entity is (js/entities.js, entityLight): the flood's brightest channel, never quite dark.
				let fx = floor(q.x), fy = floor(q.y), fz = floor(cz);
				let lit = q.bright ? 1 : world.inside( fx, fy, fz ) ? ( i => lightAt( max( world.levelAtIndex( 0, i ), world.levelAtIndex( 1, i ), world.levelAtIndex( 2, i ) ) ) )( world.index( fx, fy, fz ) )*0.85 + 0.15 : 1;
				for( let [a,b,c,e,faceShade] of Faces ) {
					let shade = q.bright ? 1 : faceShade;	// bright: a hit's dots, unlit (dots)
					for( let v of [ a, b, c, a, c, e ] ) {
						let x = v[0]*hx, y = v[1]*hy, z = v[2]*hz;
						let y1 = y*cr - z*sr, z1 = y*sr + z*cr;			// roll
						let x2 = x*cp + z1*sp, z2 = -x*sp + z1*cp;		// pitch
						d[k++] = q.x + x2*cy + y1*sy; d[k++] = q.y - x2*sy + y1*cy; d[k++] = cz + z2;
						d[k++] = q.color[0]*shade*lit; d[k++] = q.color[1]*shade*lit; d[k++] = q.color[2]*shade*lit;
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
		Combat: Combat,
		Weapons: Weapons,
	};
});
