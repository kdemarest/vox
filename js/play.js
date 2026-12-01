Module.add('play',function() {

	// Playing (Ken, 30 Nov 2026), after Canopy's Layout (can/layout/web/play.js):
	//
	//   - The hand: the box at the top right. Everything picked up goes to it first, always: a
	//     tap within Reach on a thing lying about takes it; on a chest, its gold (as much as the
	//     dungeon level it's on, levelOf); on a barrel, a food; the chest or barrel is gone after.
	//     What's taken flies to the hand from where it was, at the size it was there. Holding
	//     something, the held thing goes where the new one was (a swap).
	//   - A drag from the hand toward the pack (the menu's button, top left: PackAngle of its way,
	//     quick or let go on it) puts what's held in the pack: gold and food into their counts (food
	//     FoodMax at most), anything else into the pack's PackSlots slots, the one it was last kept
	//     in if that's free, else the first free. A drag any other way throws it where the finger
	//     lets go, within ThrowReach: onto a block's top there, or, on a wall or nothing, down to
	//     whatever is below (Ken: arcs through the air will come; for now it's there at once).
	//   - A tap on the hand, holding something, is Use mode (a green rim), till the next tap: a tap
	//     on the world uses the held thing on what it hits (Uses: a pickaxe digs dirt within 2
	//     blocks). Ken: held things may some day act on whatever is tapped.
	//   - Out of Use mode, a tap on the world that takes nothing is a leap (js/body.js, leapTo)
	//     toward it along the ground; the view doesn't turn. Onto a block's top within LeapReach
	//     and a jump's height, it lands on the very spot. Toward a chest, barrel or thing out of
	//     reach, it lands on one's own side of it, if there's floor there, else on top of it.
	//     Otherwise it goes at the speed one moves, or, standing, StandingLeap blocks.
	//   - The pack (the menu): food, gold and keys, each an icon with its count inside, and the
	//     slots. A swipe from one toward the hand, or a tap, takes it (one of a count) into the hand,
	//     and the held thing goes back to the pack (a slot: the one it was last kept in, or the first
	//     free); both fly. The place what's held belongs to has a green rim; a tap on it uses what's
	//     held: food is eaten (Ken, 1 Dec 2026; packElement).
	//   - The stomach holds StomachFull food and empties in StomachEmptiesIn seconds; empty, all
	//     movement is half speed (js/body.js, pace). No food bar (Ken).
	//   - Statuses, left of the hand: hunger (the food icon with how full one is inside, at
	//     HungryBelow or less; a red X when empty), and wet (in water a block deep or more, then
	//     WetFor seconds), whose clock counts down, its red rim shrinking.
	//   - Things lying about draw as Minecraft draws dropped things: a flat sprite, spinning and
	//     bobbing, lit by the light where it is. The sprites are pixel art in this file (Sprites).
	//   - Food, gold, the stomach, the hand and the pack carry from one dungeon to the next (the
	//     browser's storage, SaveKey), so going to another theme doesn't empty them.
	// A tap that can't do what it means (out of reach, nothing to use on) shows a red dot, as
	// Layout's does.

	let Reach = 2.5;			// m from the eye to what's tapped, to take it (Layout's TAKE_REACH)
	let ThrowReach = 10;		// m a throw carries, at most (Ken)
	let LeapReach = 4;			// blocks along the ground a leap lands on a spot from, about a running jump (Ken, d6)
	let StandingLeap = 1.4;		// blocks a leap from standing still carries (Ken)
	let PackSlots = 4;			// the pack's slots, to start (Ken)
	let PackAngle = 30;			// degrees: a drag from the hand within this of the way to the pack puts in the pack
	let PackFlick = 0.4;		// s: that quick, or let go on the pack
	let ThrowRise = [ 0.3, 0.15 ];	// m a throw's arc rises over its line: this much, and this much more a metre thrown
	let ThrowTime = [ 0.25, 0.05 ];	// s a throw takes: this much, and this much more a metre
	let ThrowDrop = 0.15;		// s a throw stopped by a wall takes to drop to rest
	let ThrowSteps = 16;		// the pieces of a throw's arc checked for blocks in its way
	let ThingSize = 0.5;		// m across, a thing lying about, as Minecraft draws a dropped item
	let ThingHover = 0.1;		// m it floats over what it rests on, bobbing ThingBob up and down
	let ThingBob = 0.05;
	let FoodMax = 99;			// food the pack holds: its number fits in its icon (Ken: "a 99 max for food")
	let StomachFull = 5;		// food a full stomach holds (Ken)
	let StomachEmptiesIn = 600;	// s from full to empty (Ken: "it goes to zero in ten minutes")
	let HungryBelow = 0.25;		// of full, or less: the hunger status shows (Ken)
	let HungryPace = 0.5;		// all movement's speed with an empty stomach (Ken: "half speed")
	// Diseases (Ken, 1 Dec 2026): caught (sicken), an onset counts down; eating anything before
	// it ends stops it. Then the disease itself, for lasts seconds; eating to satiety ends any
	// disease ("for now"). Each a status, tapped for what it is (describe). awry: the chance a leap
	// goes awry meanwhile (js/body.js, leapTo).
	let Diseases = {
		'rat bite': { onset: 5*60, lasts: 10*60, sprite: 'ratBite', title: 'Rat Bite', awry: 0.5, does: 'half your leaps go awry' },
	};
	let WetFor = 60;			// s one stays wet out of the water, at room temperature (Ken); nothing else sets a temperature yet
	let FlySeconds = 0.5;		// a thing's flight to the hand box, or the pack
	let MaxStep = 0.25;			// s: a longer frame (a hidden page) counts as this, so hunger and wet don't run on while nobody plays
	let SaveKey = 'vox.play';

	// What a held thing does to what it's used on (Use mode). reach: blocks from one's own, any way.
	let Uses = {
		pickaxe: { reach: 2, what: 'dig dirt', on: (block) => block.id.includes('DIRT') },	// Ken: "instantly makes any dirt block vanish"
	};

	// ---------- sprites: 12x12 pixel art, one letter a pixel, '.' clear ----------
	let Palette = {
		k: '#1c1c1c',	// outline
		I: '#e0e0e0', i: '#9a9a9a',		// iron
		w: '#8a5a2b', W: '#b07d45',		// wood
		R: '#c0392b',					// a lever's red knob
		F: '#ffe25a', f: '#ff8a1c',		// flame
		r: '#b89466', q: '#8c6c44',		// rope
		l: '#7a4a26', L: '#a8743f',		// leather
		g: '#f2c230', G: '#fff2a0', y: '#b8860b',	// gold
		m: '#b5652b', M: '#e0a060', B: '#f0ead8',	// meat and its bone
		u: '#3a7bd5', U: '#a8d0ff',		// water
		n: '#7a6a5e', N: '#a89888',		// a rat's fur
		v: '#6f7a3a', V: '#9aa35a',		// rotting flesh
	};
	let Sprites = {
		pack: [
			'....kkkk....',
			'...k....k...',
			'..kkkkkkkk..',
			'.kLLLLLLLLk.',
			'.kLllllllLk.',
			'.kkkkkkkkkk.',
			'.kllllllllk.',
			'.kllLLLLllk.',
			'.kllLkkLllk.',
			'.kllLLLLllk.',
			'.kllllllllk.',
			'..kkkkkkkk..' ],
		gold: [
			'............',
			'...kkkkkk...',
			'..kGGGGGGk..',
			'.kGGggggyyk.',
			'.kGggggggyk.',
			'.kGggyyggyk.',
			'.kGggyyggyk.',
			'.kGggggggyk.',
			'.kyggggggyk.',
			'..kyyyyyyk..',
			'...kkkkkk...',
			'............' ],
		food: [
			'............',
			'......kkkk..',
			'.....kmmmmk.',
			'....kmMMmmmk',
			'....kmMmmmmk',
			'....kmmmmmmk',
			'...kkmmmmmk.',
			'..kBkkmmmk..',
			'.kBBk.kkk...',
			'kBBk........',
			'kBk.........',
			'.k..........' ],
		deadFlesh: [
			'............',
			'......kkkk..',
			'.....kvvvvk.',
			'....kvVVvmvk',
			'....kvVvvvvk',
			'....kmvvVvvk',
			'...kkvvvvvk.',
			'..kBkkvmvk..',
			'.kBBk.kkk...',
			'kBBk........',
			'kBk.........',
			'.k..........' ],
		ratBite: [
			'............',
			'.kk......kk.',
			'kNNk....kNNk',
			'kNnnkkkknnNk',
			'.knnnnnnnnk.',
			'.knRnnnnRnk.',
			'..knnnnnnk..',
			'...knnnnk...',
			'....kNNk....',
			'.....kk.....',
			'....R..R....',
			'.....R..R...' ],
		wet: [
			'......k.....',
			'.....kUk....',
			'.....kUk....',
			'....kUuuk...',
			'...kUuuuuk..',
			'..kUuuuuuuk.',
			'..kUuuuuuuk.',
			'..kUuuuuuuk.',
			'..kuuuuuuuk.',
			'...kuuuuuk..',
			'....kkkkk...',
			'............' ],
		key: [
			'............',
			'............',
			'............',
			'.kkkk.......',
			'kiIIik......',
			'kI..Ikkkkkkk',
			'kI..IIIIIIIk',
			'kiIIikkkikik',
			'.kkkk...kkkk',
			'............',
			'............',
			'............' ],
		pickaxe: [
			'..kkkkkkk...',
			'.kIIIIIIIk..',
			'kIikkkkkiIk.',
			'kik.kwk.kik.',
			'kk..kwk..kk.',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kkk.....',
			'............' ],
		hammer: [
			'............',
			'.kkkkkkkkk..',
			'.kIIIIIIIk..',
			'.kiiiiiiik..',
			'.kkkkwkkkk..',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kkk.....',
			'............' ],
		crowbar: [
			'............',
			'....kkkk....',
			'...kIIIIk...',
			'..kIkkkIk...',
			'..kIk..kk...',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIIk......',
			'...kkk......' ],
		lever: [
			'........kk..',
			'.......kRRk.',
			'......kwwk..',
			'.....kwwk...',
			'....kwwk....',
			'...kwwk.....',
			'...kwk......',
			'..kkkkkkkk..',
			'.kIIIIIIIIk.',
			'.kiiiiiiiik.',
			'.kkkkkkkkkk.',
			'............' ],
		wheel: [
			'....kkkk....',
			'..kkwwwwkk..',
			'.kwwkkkkwwk.',
			'.kwk.ii.kwk.',
			'kwk..ii..kwk',
			'kwkiiIIiikwk',
			'kwkiiIIiikwk',
			'kwk..ii..kwk',
			'.kwk.ii.kwk.',
			'.kwwkkkkwwk.',
			'..kkwwwwkk..',
			'....kkkk....' ],
		tab: [
			'....kkkk....',
			'...kIIIIk...',
			'...kI..Ik...',
			'...kIIIIk...',
			'....kkkk....',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kLLLLk...',
			'....kkkk....' ],
		torch: [
			'............',
			'.....kk.....',
			'....kFFk....',
			'....kFfk....',
			'....kffk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kkkk....' ],
		rope: [
			'............',
			'...kkkkkk...',
			'..krrqqrrk..',
			'.krqkkkkqrk.',
			'.krk....krk.',
			'.kqk....kqk.',
			'.krk....krk.',
			'.krqkkkkqrk.',
			'..krrqqrrk..',
			'...kkkkkkrk.',
			'........krk.',
			'.........kk.' ],
		// The chests' treasures (Treasures): golden beasts, and a backpack; and the sack one carries.
		goldenFish: [
			'............',
			'............',
			'...kkkkk....',
			'..kGGGGGk..k',
			'.kGkGggggkkk',
			'kGGGgggggyGk',
			'kGgggggggyyk',
			'.kgggggyykkk',
			'..kyyyyyk..k',
			'...kkkkk....',
			'............',
			'............' ],
		goldenSpider: [
			'............',
			'k...k..k...k',
			'.k..k..k..k.',
			'..k.kkkk.k..',
			'...kGGGGk...',
			'kkkkGggGkkkk',
			'...kgggyk...',
			'..kkgggykk..',
			'.k.kgyyyk.k.',
			'k...kkkk...k',
			'............',
			'............' ],
		goldenFrog: [
			'............',
			'..kk....kk..',
			'.kGGk..kGGk.',
			'.kGkGkkGkGk.',
			'.kGGGGGGGGk.',
			'kGggggggggGk',
			'kgggkkkkgggk',
			'.kgggggggyk.',
			'kkgyggggygkk',
			'kGgk.kk.kgGk',
			'kkk......kkk',
			'............' ],
		goldenCheetah: [
			'............',
			'............',
			'.........kk.',
			'k.......kGGk',
			'.k.kkkkkGgkk',
			'..kGgyggggGk',
			'..kgggygyggk',
			'..kygggggyk.',
			'..kk.kk.kk..',
			'.k...k..k...',
			'k...k....k..',
			'............' ],
		goldenDolphin: [
			'......k.....',
			'.....kGk....',
			'...kkGGkkk..',
			'..kGGggggGkk',
			'.kGggggggkGk',
			'kGggggggggkk',
			'kggggyyyyk..',
			'.kyykkkkk...',
			'kGyk........',
			'kkk.........',
			'............',
			'............' ],
		goldenMouse: [
			'............',
			'.....kk.....',
			'....kGGk....',
			'...kGggkkk..',
			'..kGgggggGk.',
			'.kGkggggggGk',
			'kGgggggggggk',
			'.kyggggggyyk',
			'..kyyyyyyk.k',
			'...kk..kk.k.',
			'..........k.',
			'............' ],
		goldenOwl: [
			'............',
			'..kk....kk..',
			'..kGk..kGk..',
			'..kGGkkGGk..',
			'.kGkkGGkkGk.',
			'.kGkykykyGk.',
			'.kGGkkGkkGk.',
			'.kgGGGyGGgk.',
			'..kgggggggk.',
			'..kgykgykgk.',
			'...kkkkkkk..',
			'..kk.k.k.kk.' ],
		backpack: [
			'....kkkk....',
			'...kLLLLk...',
			'..kLkkkkLk..',
			'.kkkkkkkkkk.',
			'.kLLLLLLLLk.',
			'.kLkkkkkkLk.',
			'.kLkLLLLkLk.',
			'.kLkLiiLkLk.',
			'.kLkLLLLkLk.',
			'.kLkkkkkkLk.',
			'.kLLLLLLLLk.',
			'..kkkkkkkk..' ],
		sack: [
			'............',
			'....kkkk....',
			'.....kk.....',
			'....kqqk....',
			'...krrrrk...',
			'..krrqrrrk..',
			'.krrrrrqrrk.',
			'.krqrrrrrrk.',
			'.krrrrrqrrk.',
			'.krrqrrrrrk.',
			'..krrrrrrk..',
			'...kkkkkk...' ],
		air: [
			'............',
			'.......kk...',
			'......kUUk..',
			'......kUuk..',
			'.......kk...',
			'..kkk.......',
			'.kUUuk......',
			'kUUuuuk.kk..',
			'kUuuuuk.kUk.',
			'kuuuuuk.kk..',
			'.kuuuk......',
			'..kkk.......' ],
	};
	// Sprites that are another's with some colours changed.
	Sprites.drainLever = { from: 'lever', swap: { w: 'i', R: 'i' } };

	// Each thing one can pick up, by its name (the keys: js/story.js, StoryPlans' locks; gold and
	// food), and its sprite.
	let Things = {
		'gold': 'gold', 'food': 'food', 'key': 'key',
		'iron key': 'key', 'lever': 'lever', 'drain lever': 'drainLever', 'pickaxe': 'pickaxe',
		'hammer': 'hammer', 'crowbar': 'crowbar', 'gate wheel': 'wheel', 'pull tab': 'tab',
		'torch': 'torch', 'rope': 'rope', 'dead flesh': 'deadFlesh',
		'golden fish': 'goldenFish', 'golden spider': 'goldenSpider', 'golden frog': 'goldenFrog',
		'golden cheetah': 'goldenCheetah', 'golden dolphin': 'goldenDolphin', 'golden mouse': 'goldenMouse', 'golden owl': 'goldenOwl', 'backpack': 'backpack', 'sack': 'sack',
	};
	// What the chests hold (Ken, 1 Dec 2026: "chests now contain main treasure"), each carried (in the
	// hand or the pack) for what it does to the body (js/body.js, perks), or for the pack's slots it
	// adds while it sits in one (a bag: it takes that slot, so a backpack adds 3 in all, a sack 1).
	// A dungeon's chests hold them in an order its seed picks, no two alike; a chest past them, gold.
	let Treasures = {
		'golden fish':		{ says: 'you swim as fast as you walk', perk: 'swimAsWalk' },
		'golden spider':	{ says: 'you climb any wall', perk: 'climbAny' },
		'golden frog':		{ says: 'your leaps go 2 blocks further', perk: 'leapMore', value: 2 },
		'golden cheetah':	{ says: 'you sprint 2 faster', perk: 'sprintMore', value: 2 },
		'golden dolphin':	{ says: 'you hold your breath twice as long', perk: 'breathTimes', value: 2 },
		'golden mouse':		{ says: 'you crawl at 80% of your walk', perk: 'crawlAs', value: 0.8 },	// Ken, 1 Dec 2026
		'golden owl':		{ says: 'you see in the dark', perk: 'darkSight', value: 8 },	// Ken, 1 Dec 2026: dark sight from a treasure
		'backpack':			{ says: 'kept in the pack, 4 more slots (net 3)', slots: 4 },
	};
	// The bags: the slots each adds while in a slot, one of each at most (Ken). A sack is a sack
	// lying about, picked up (Play.open), not a chest's.
	let Bags = { 'backpack': 4, 'sack': 2 };
	let SlotsMax = 4 + 4 + 2;	// PackSlots and every bag's
	let spriteOf = (name) => {
		let s = Things[name];
		if( !s ) throw new Error( 'Play: no sprite for a '+name+' (Things, js/play.js): give it one' );
		return s;
	};

	let Cell = 14;	// px a sprite takes in the sheet: 12 and a clear pixel round it, so none bleeds into the next
	let sheet = null;	// { canvas, at: { name: column }, urls: {} }, made at first use
	let spriteRows = (name) => {
		let s = Sprites[name];
		if( !s ) throw new Error( 'Play: no sprite '+name+' (Sprites, js/play.js)' );
		if( Array.isArray(s) ) return s;
		return spriteRows(s.from).map( row => row.replace( /./g, c => s.swap[c] || c ) );
	};
	let drawSprite = (ctx,name,x0,y0) => {
		let rows = spriteRows(name);
		if( rows.length != 12 || rows.some( r => r.length != 12 ) ) throw new Error( 'Play: sprite '+name+' is not 12 rows of 12 (Sprites, js/play.js)' );
		rows.forEach( (row,y) => [...row].forEach( (c,x) => {
			if( c == '.' ) return;
			if( !Palette[c] ) throw new Error( 'Play: sprite '+name+' uses "'+c+'", which Palette lacks (js/play.js)' );
			ctx.fillStyle = Palette[c];
			ctx.fillRect( x0+x, y0+y, 1, 1 );
		} ) );
	};
	let getSheet = () => {
		if( sheet ) return sheet;
		let names = Object.keys(Sprites);
		let canvas = document.createElement('canvas');
		canvas.width = Cell*names.length;
		canvas.height = Cell;
		let ctx = canvas.getContext('2d');
		let at = {};
		names.forEach( (name,i) => { at[name] = i; drawSprite( ctx, name, i*Cell+1, 1 ); } );
		sheet = { canvas: canvas, at: at, urls: {} };
		return sheet;
	};
	// A sprite as an image's URL, for the hand, the icons and things in flight.
	let spriteURL = (name) => {
		let s = getSheet();
		if( s.at[name] === undefined ) throw new Error( 'Play: no sprite '+name+' (Sprites, js/play.js)' );
		if( !s.urls[name] ) {
			let c = document.createElement('canvas');
			c.width = c.height = 12;
			drawSprite( c.getContext('2d'), name, 0, 0 );
			s.urls[name] = c.toDataURL();
		}
		return s.urls[name];
	};

	// ---------- drawing things lying about ----------
	let thingVertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		attribute vec3 aPos;
		attribute vec2 aTexCoord;
		attribute vec3 aLight;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vTexCoord = aTexCoord;
			vLight = aLight;
			vDist = length( viewPos.xyz );
		}
	`;
	let thingFragment = `
		precision highp float;
		uniform sampler2D uSampler;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec2 uBright;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying float vDist;
		BRIGHTEN
		void main() {
			vec4 color = texture2D( uSampler, vTexCoord );
			if( color.a < 0.5 ) discard;
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );	// linear, as the blocks' (js/render.js)
			gl_FragColor = vec4( mix( color.rgb * brighten( vLight, uBright ), uFogColor, fog ), 1.0 );
		}
	`.replace( 'BRIGHTEN', BrightenSource );	// as bright as the blocks round it (js/render.js)
	let ThingFloats = 8;	// x, y, z, u, v, and the light's r, g, b

	class ThingDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( thingVertex, gl.VERTEX_SHADER ).fetch( thingFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			this.uProj = gl.getUniformLocation( p, 'uProjMatrix' );
			this.uView = gl.getUniformLocation( p, 'uViewMatrix' );
			this.uSampler = gl.getUniformLocation( p, 'uSampler' );
			this.uFogColor = gl.getUniformLocation( p, 'uFogColor' );
			this.uFogRange = gl.getUniformLocation( p, 'uFogRange' );
			this.uBright = gl.getUniformLocation( p, 'uBright' );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aTexCoord = gl.getAttribLocation( p, 'aTexCoord' );
			this.aLight = gl.getAttribLocation( p, 'aLight' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 6*ThingFloats*16 );	// grows as things do
			let s = getSheet();
			this.texture = gl.createTexture();
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.pixelStorei( gl.UNPACK_FLIP_Y_WEBGL, false );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.canvas );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			this.sheetWidth = s.canvas.width;
		}

		// things: [{ sprite, c: [x,y,z] its middle, turn: radians about the vertical, light: [r,g,b] }]
		draw(render,things) {
			if( !things.length ) return;
			let gl = this.gl;
			let need = things.length*6*ThingFloats;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data, k = 0, h = ThingSize/2;
			let s = getSheet();
			for( let t of things ) {
				let col = s.at[t.sprite];
				let u0 = (col*Cell+1)/this.sheetWidth, u1 = (col*Cell+13)/this.sheetWidth;
				let v0 = 1/Cell, v1 = 13/Cell;
				let ax = Math.cos(t.turn)*h, ay = Math.sin(t.turn)*h;
				let [x,y,z] = t.c, [r,g,b] = t.light;
				let put = (px,py,pz,u,v) => { d[k++]=px; d[k++]=py; d[k++]=pz; d[k++]=u; d[k++]=v; d[k++]=r; d[k++]=g; d[k++]=b; };
				put( x-ax, y-ay, z-h, u0, v1 ); put( x+ax, y+ay, z-h, u1, v1 ); put( x+ax, y+ay, z+h, u1, v0 );
				put( x-ax, y-ay, z-h, u0, v1 ); put( x+ax, y+ay, z+h, u1, v0 ); put( x-ax, y-ay, z+h, u0, v0 );
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProj, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uView, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform2f( this.uBright, 1 / render.brightness, LightFloor );
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.uniform1i( this.uSampler, 0 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aTexCoord );
			gl.enableVertexAttribArray( this.aLight );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, ThingFloats*4, 0 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.FLOAT, false, ThingFloats*4, 3*4 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, ThingFloats*4, 5*4 );
			gl.disable( gl.CULL_FACE );		// a flat sprite shows both its sides
			gl.drawArrays( gl.TRIANGLES, 0, k/ThingFloats );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );
		}
	}


	// ---------- rays ----------
	// The first block a ray from o along unit dir d meets within max m, that one can't walk through
	// and isn't water (taps go through water and torches), or null: { x, y, z, block, t, n }, n the
	// face's outward normal ([0,0,1] its top), or null if o is inside it. Each block is its shape
	// (its indent), so a tap over a chest's lid misses it.
	let SackFood = 50;	// % of sacks with food in them (Play.open)
	let CrateFlesh = 20;	// % of crates with dead flesh in them, not gold (Ken, 1 Dec 2026: "dead flesh ... has a 20% chance to appear in crates")
	let BoneGold = 50;	// % of bone piles with the level's gold in them (Ken, 1 Dec 2026: "searching a bone pile yields level gold half the time")
	let AirFor = 15;	// s one holds one's breath under water, as Minecraft (Ken: "about Minecraft's")
	let AirBack = 4;	// s from none to full again, out of the water
	let castRay = (world,o,d,max) => {
		let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
		let step = d.map( v => v > 0 ? 1 : v < 0 ? -1 : 0 );
		let next = (p,i,c) => d[i] == 0 ? Infinity : ( (d[i] > 0 ? c+1 : c) - p ) / d[i];
		let tMax = [ next(o[0],0,x), next(o[1],1,y), next(o[2],2,z) ];
		let tDelta = d.map( v => v == 0 ? Infinity : Math.abs(1/v) );
		for( let n=0 ; n<4*max+8 ; ++n ) {
			let block = world.getBlock(x,y,z);
			if( !block.passable && !block.isFluid ) {
				let h = boxHit( o, d, block.indent, x, y, z );
				if( h && h.t <= max ) {
					let normal = null;
					if( h.axis >= 0 ) { normal = [0,0,0]; normal[h.axis] = -step[h.axis]; }
					return { x: x, y: y, z: z, block: block, t: h.t, n: normal };
				}
			}
			let i = tMax[0] < tMax[1] ? ( tMax[0] < tMax[2] ? 0 : 2 ) : ( tMax[1] < tMax[2] ? 1 : 2 );
			if( tMax[i] > max ) return null;
			if( i == 0 ) x += step[0]; else if( i == 1 ) y += step[1]; else z += step[2];
			tMax[i] += tDelta[i];
		}
		return null;
	};
	// Where the ray meets the block at x,y,z's shape (indent: z low, z high, x low, x high, y low,
	// y high; js/world.js): { t, axis it came in across, -1 if it starts inside }, or null.
	let boxHit = (o,d,indent,x,y,z) => {
		let lo = [ x+indent[2], y+indent[4], z+indent[0] ], hi = [ x+indent[3], y+indent[5], z+indent[1] ];
		let t0 = 0, t1 = Infinity, axis = -1;
		for( let i=0 ; i<3 ; ++i ) {
			if( d[i] == 0 ) { if( o[i] < lo[i] || o[i] > hi[i] ) return null; continue; }
			let a = (lo[i]-o[i])/d[i], b = (hi[i]-o[i])/d[i];
			if( a > b ) [a,b] = [b,a];
			if( a > t0 ) { t0 = a; axis = i; }
			t1 = Math.min(t1,b);
			if( t0 > t1 ) return null;
		}
		return { t: t0, axis: axis };
	};
	let along = (o,d,t) => [ o[0]+d[0]*t, o[1]+d[1]*t, o[2]+d[2]*t ];

	// ---------- playing ----------
	class Play {
		// render: the Renderer; world: the World; body: the player's Body; carving: the layers'
		// Carving (its keys, and the level each chest is on); menu: the GameMenu, whose first page
		// is the pack (js/overview.js).
		constructor(render,world,body,carving,menu) {
			if( !carving ) throw new Error( 'Play: needs the layers\' Carving (the keys to lay out, the levels of the chests); ?maker=wright has none' );
			Object.assign( this, { render: render, world: world, body: body, carving: carving, menu: menu } );
			this.things = carving.keyItems().map( k => this.thing( k.name, 1, k.at ) );
			this.treasureAt = this.chestTreasures();
			this.load();
			this.air = AirFor;		// s of breath left
			this.useMode = false;
			this.wet = 0;			// s left wet
			this.lastFrame = null;
			this.drawer = new ThingDraw( render.gl );
			this.drawList = [];
			this.searched = {};		// bone piles searched, by grid block (search)
			this.laid = {};			// bone piles a skeleton was laid back down as, by grid block (lay): gold in each
			this.monsters = null;	// the monsters, set by them (js/monsters.js); none with ?monsters=0
			render.drawThings = (r) => { if( r.world === this.world ) this.drawer.draw( r, this.drawList ); };	// not in the overview's cut-away world
			this.makeHud();
			menu.setIcon( spriteURL('pack') );
			menu.element( 'main', () => this.packElement() );
			window.addEventListener( 'pagehide', () => this.save() );
		}
		// Each chest's treasure (Treasures), by its block in the carving: the dungeon's chests in grid
		// order, the treasures in an order the story's seed picks; chests past them hold gold.
		chestTreasures() {
			let g = this.carving.grid, names = Object.keys(Treasures), out = {};
			let rand = this.carving.story.rng( 'treasures' );
			for( let i=names.length-1 ; i>0 ; --i ) { let j = rand.intRange( 0, i+1 ); [ names[i], names[j] ] = [ names[j], names[i] ]; }
			let n = 0;
			g.forEach( (x,y,z,m) => { if( m == Mat.CHEST ) out[ x+','+y+','+z ] = n < names.length ? names[n++] : 'gold'; } );
			return out;
		}
		// Everything carried: the hand and the pack's slots.
		carried() {
			return this.slots.concat( [ this.held ] ).filter( t => t );
		}
		// The pack's slots now: PackSlots, and each bag's while it sits in one.
		capacity(slots = this.slots) {
			let n = PackSlots;
			for( let t of slots ) if( t && Bags[t.name] ) n += Bags[t.name];
			return n;
		}
		// A thing: its name, how many (gold and food come in piles), the pack slot it was last kept
		// in (null: never), and, lying about, where it rests (at) and its bob's phase.
		thing(name,count,at,slot) {
			spriteOf(name);		// one with no sprite says so now
			return { name: name, count: count, slot: slot === undefined ? null : slot, at: at || null, phase: Random.True.randomFloat*Math.PI*2 };	// the bob needn't repeat: true random
		}

		// full food, nothing else, and a full stomach. Food and stomach fill again whatever was saved.
		load() {
			Object.assign( this, { food: FoodMax, gold: 0, keys: 0, stomach: StomachFull, held: null, slots: new Array(SlotsMax).fill(null), ills: {} } );	// a new game starts with full food (Ken, 30 Nov 2026)
			let text;
			try { text = window.localStorage.getItem(SaveKey); }
			catch( e ) { window.voxShowError( 'Food, gold and the pack won\'t carry to the next dungeon: the browser\'s storage refused ('+e.message+')' ); return; }
			if( text === null ) return;
			let s = JSON.parse(text);
			for( let f of ['food','gold','stomach','held','slots'] ) {
				if( s[f] === undefined ) throw new Error( 'Play: the saved game (localStorage '+SaveKey+') lacks '+f+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
				this[f] = s[f];
			}
			this.ills = s.ills || {};	// a game saved before diseases (1 Dec 2026) has none
			for( let name in this.ills ) if( !Diseases[name] ) throw new Error( 'Play: the saved game has a disease "'+name+'" not in Diseases; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			if( s.keys !== undefined ) this.keys = s.keys;	// a game saved before keys were counted (30 Nov 2026) has none
			if( this.slots.length > SlotsMax ) throw new Error( 'Play: the saved game has '+this.slots.length+' pack slots, more than '+SlotsMax+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			while( this.slots.length < SlotsMax ) this.slots.push(null);	// saved before bags (1 Dec 2026): PackSlots only
			for( let t of [ this.held, ...this.slots ] ) if( t ) spriteOf(t.name);
			// Every dungeon loaded starts fed: full food and a full stomach, so one moves at full
			// speed (Ken, 1 Dec 2026: "every time a level is loaded fill up my food").
			this.food = FoodMax;
			this.stomach = StomachFull;
		}
		save() {
			let strip = (t) => t && { name: t.name, count: t.count, slot: t.slot };
			let s = { food: this.food, gold: this.gold, keys: this.keys, stomach: this.stomach, held: strip(this.held), slots: this.slots.map(strip), ills: this.ills };
			try { window.localStorage.setItem( SaveKey, JSON.stringify(s) ); }
			catch( e ) { window.voxShowError( 'Saving food, gold and the pack failed: '+e.message ); }
		}

		// ---------- the hud ----------
		makeHud() {
			let root = document.createElement('div');
			root.id = 'playHud';
			root.innerHTML = '<div id="playTop"><div id="playStatus"></div><div id="playHand"><span></span></div></div><div id="playNotice"></div>';
			document.body.appendChild(root);
			this.handEl = document.getElementById('playHand');
			this.handNum = this.handEl.firstChild;
			this.statusEl = document.getElementById('playStatus');
			this.noticeEl = document.getElementById('playNotice');
			// The statuses: each an icon, with a word or a clock in its middle.
			this.statuses = {};
			let all = [ ['hunger','food',false], ['air','air',true], ['wet','wet',true] ];
			for( let name in Diseases ) all.push( [ name, Diseases[name].sprite, true ] );
			for( let [name,sprite,timed] of all ) {
				let el = document.createElement('div');
				el.className = 'playStatus';
				el.style.backgroundImage = 'url('+spriteURL(sprite)+')';
				el.title = name;
				let inner = document.createElement('div');
				inner.className = timed ? 'playClock' : 'playWord';
				if( timed ) inner.appendChild( document.createElement('div') );
				el.appendChild(inner);
				this.statusEl.appendChild(el);
				this.statuses[name] = { el: el, inner: inner, on: null, shown: null };
				// Tapped, it says what it is (Ken, 1 Dec 2026: "like all such, can be tapped for a description").
				let tell = (e) => { e.preventDefault(); e.stopPropagation(); this.notice( this.describe(name) ); };
				el.addEventListener( 'click', tell );
				el.addEventListener( 'touchstart', tell, { passive: false } );
			}
			this.handGestures();
			this.showHand();
		}
		// The hand: a tap is Use mode on or off; a drag toward the pack puts in the pack; any other
		// drag throws.
		handGestures() {
			let el = this.handEl, down = null;
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
			} );
			// Its up, wherever it lets go (a touch's events stay with the hand; a mouse's don't).
			window.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let dx = e.clientX - down.x, dy = e.clientY - down.y, dt = (performance.now() - down.t)/1000;
				let from = down;
				down = null;
				if( !this.held ) return;
				if( Math.hypot(dx,dy) < 15 ) { this.setUse( !this.useMode ); return; }
				let pack = this.menu.button.getBoundingClientRect();
				let px = pack.left + pack.width/2 - from.x, py = pack.top + pack.height/2 - from.y;
				let cos = (dx*px + dy*py) / ( Math.hypot(dx,dy) * Math.hypot(px,py) );
				let onPack = e.clientX < pack.right + 20 && e.clientY < pack.bottom + 20;
				if( cos >= Math.cos( PackAngle*Math.PI/180 ) && ( dt <= PackFlick || onPack ) ) this.toPack();
				else this.throwAt( e.clientX, e.clientY );
			} );
			el.addEventListener( 'pointercancel', () => { down = null; } );
		}
		setUse(on) {
			this.useMode = on && !!this.held;
			this.handEl.classList.toggle( 'use', this.useMode );
		}
		showHand() {
			let h = this.held;
			this.handEl.style.backgroundImage = h ? 'url('+spriteURL(spriteOf(h.name))+')' : 'none';
			this.handEl.title = h ? h.name : '';
			this.handNum.textContent = h && h.count > 1 ? h.count : '';
			if( !h ) this.setUse(false);
		}
		// What status name is, now, for a tap on it.
		describe(name) {
			let clock = (s) => Math.floor(s/60)+':'+String( Math.floor(s%60) ).padStart(2,'0');
			if( name == 'hunger' ) return 'Hungry: your stomach is '+Math.ceil( this.stomach/StomachFull*100 )+'% full. Empty, you move at half speed. Tap the pack\'s food, then tap it again to eat.';
			if( name == 'air' ) return 'Out of breath: under water your air runs down. With none left, the current sweeps you downstream.';
			if( name == 'wet' ) return 'Wet: you dry off in '+clock(this.wet)+' out of the water.';
			let ill = this.ills[name], d = Diseases[name];
			if( !d ) throw new Error( 'Play.describe: no status "'+name+'"' );
			if( ill.onset > 0 ) return 'Bitten: '+d.title+' sets in in '+clock(ill.onset)+' unless you eat something first.';
			return d.title+': '+d.does+'. It passes in '+clock(ill.left)+', or when you eat your fill.';
		}
		// A disease caught (Diseases), unless one has it already.
		sicken(name) {
			let d = Diseases[name];
			if( !d ) throw new Error( 'Play.sicken: no disease "'+name+'" in Diseases' );
			if( this.ills[name] ) return;
			this.ills[name] = { onset: d.onset, left: d.lasts };
			this.notice( 'Bitten! Eat something within '+Math.round(d.onset/60)+' minutes, or '+d.title+' sets in' );
			this.save();
		}
		// Food eaten: any onset stops; a full stomach ends any disease (Ken: "for now").
		ate() {
			for( let name in this.ills ) {
				let ill = this.ills[name];
				if( ill.onset > 0 ) { delete this.ills[name]; this.notice( 'Eating stopped the '+Diseases[name].title ); }
				else if( this.stomach > StomachFull-1 ) { delete this.ills[name]; this.notice( 'Fed full, the '+Diseases[name].title+' is gone' ); }
			}
		}
		// A sound a monster makes, in the sound area at the top middle (Ken, 1 Dec 2026: "a sound
		// area, top center of screen"): the word, fading in a couple of seconds.
		sound(word) {
			if( !this.soundEl ) {
				this.soundEl = document.createElement('div');
				this.soundEl.id = 'playSounds';
				document.body.appendChild( this.soundEl );
			}
			let el = document.createElement('span');
			el.textContent = word+'!';
			this.soundEl.appendChild(el);
			el.animate( [ { opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 } ], { duration: 2000 } ).onfinish = () => el.remove();
		}
		notice(text) {
			this.noticeEl.style.animationDuration = Math.max( 1.6, text.split(' ').length*0.3 )+'s';	// long enough to read
			this.noticeEl.textContent = text;
			this.noticeEl.classList.remove('show');
			void this.noticeEl.offsetWidth;		// restarts its fade
			this.noticeEl.classList.add('show');
		}
		// A red dot where a tap couldn't do what it meant (Layout's miss).
		// A debug aid (Ken, 1 Dec 2026: "put its canonical name on the top of the screen for me for a
		// second, so i can refer to it"): what a tap fell on, its block type (js/dataBlocks.js) and
		// where, or the thing's name, at the top of the screen for a second.
		debugName(text) {
			if( !this.debugEl ) {
				this.debugEl = document.createElement('div');
				this.debugEl.id = 'playDebugName';
				document.body.appendChild(this.debugEl);
			}
			this.debugEl.textContent = text;
			this.debugEl.getAnimations().forEach( a => a.cancel() );
			this.debugEl.animate( [ { opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 } ], { duration: 1200, fill: 'forwards' } );
		}
		miss(x,y) {
			let dot = document.createElement('div');
			dot.className = 'playMiss';
			dot.style.left = x+'px';
			dot.style.top = y+'px';
			document.body.appendChild(dot);
			dot.animate( [ { opacity: 1 }, { opacity: 0 } ], { duration: 600 } ).onfinish = () => dot.remove();
		}
		flash(el,colour) {
			el.animate( [ { boxShadow: '0 0 0 4px '+colour }, { boxShadow: '0 0 0 0 transparent' } ], { duration: 500 } );
		}

		// ---------- the pack ----------
		// The pack's page in the menu: food, gold and keys, each an icon with its count, then the slots.
		// Each (Ken, 1 Dec 2026): a swipe from it toward the hand, or a tap, takes it (one of a count)
		// into the hand, flying there, and what was held flies back into the pack (a swap); the place
		// what's held belongs to has a green rim; a tap on that place uses what's held (food: eats it).
		packElement() {
			let root = this.packRoot = document.createElement('div');
			root.className = 'pack';
			let counts = document.createElement('div');
			counts.className = 'packCounts';
			for( let [name,n] of [ ['food',this.food], ['gold',this.gold], ['key',this.keys] ] ) {
				let el = document.createElement('div');
				el.className = 'packCount';
				el.dataset.place = name;
				el.style.backgroundImage = 'url('+spriteURL(name)+')';
				el.title = name;
				el.innerHTML = '<span></span>';
				el.firstChild.textContent = n;
				this.packGestures( el, name );
				counts.appendChild(el);
			}
			let gear = document.createElement('button');
			gear.className = 'packGear';
			gear.textContent = '⚙';
			gear.title = 'settings';
			let go = (e) => { e.preventDefault(); e.stopPropagation(); this.menu.show('settings'); };	// js/settings.js
			gear.addEventListener( 'click', go );
			gear.addEventListener( 'touchstart', go, { passive: false } );
			counts.appendChild(gear);
			root.appendChild(counts);
			let slots = document.createElement('div');
			slots.className = 'packSlots';
			this.slots.slice( 0, this.capacity() ).forEach( (t,i) => {
				let el = document.createElement('div');
				el.className = 'packSlot';
				el.dataset.place = i;
				if( t ) {
					el.style.backgroundImage = 'url('+spriteURL(spriteOf(t.name))+')';
					el.title = t.name;
					if( t.count > 1 ) { el.innerHTML = '<span></span>'; el.firstChild.textContent = t.count; }
				}
				this.packGestures( el, i );
				slots.appendChild(el);
			} );
			root.appendChild(slots);
			return root;
		}
		// A pack place's taps and swipes: place is 'food', 'gold', 'key' or a slot's number.
		packGestures(el,place) {
			el.classList.toggle( 'inHand', this.inHand(place) );
			let down = null;
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				if( e.pointerType != 'touch' ) el.setPointerCapture( e.pointerId );	// a touch's events stay with it already; a mouse's must be held
				down = { x: e.clientX, y: e.clientY, id: e.pointerId };
			} );
			el.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let dx = e.clientX - down.x, dy = e.clientY - down.y, from = down;
				down = null;
				if( Math.hypot(dx,dy) < 15 ) { if( this.inHand(place) ) this.useHeld(el); else this.takeFromPack(place,el); return; }
				let hand = this.handEl.getBoundingClientRect();
				let hx = hand.left + hand.width/2 - from.x, hy = hand.top + hand.height/2 - from.y;
				let cos = (dx*hx + dy*hy) / ( Math.hypot(dx,dy) * Math.hypot(hx,hy) );
				if( cos >= Math.cos( PackAngle*Math.PI/180 ) ) this.takeFromPack(place,el);
			} );
			el.addEventListener( 'pointercancel', () => { down = null; } );
		}
		// The pack's page again, if it's showing, after a change.
		showPack() {
			if( this.menu.isOpen() && this.menu.page == 'main' ) this.menu.show('main');
		}
		// Whether what's held belongs to pack place place: a count's kind, or the slot it was taken from.
		inHand(place) {
			let h = this.held;
			if( !h ) return false;
			if( typeof place == 'number' ) return h.slot === place && !this.slots[place];
			return h.name == place;
		}
		// Pack place place's thing (one of a count) into the hand, flying from el; what was held flies
		// back to its place in the pack.
		takeFromPack(place,el) {
			let back = this.held, backTo = null;
			if( typeof place == 'number' ) {
				let r = this.fromPack(place);
				if( !r ) return;
				backTo = r.backTo;
			}
			else {
				let field = place == 'key' ? 'keys' : place;
				if( this[field] == 0 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); return; }
				if( back && back.name == place ) { back.count += 1; back = null; }	// onto the pile in the hand
				else {
					if( back ) {
						backTo = this.packPlace( back );
						if( backTo === null || backTo == 'twice' ) { this.notice( this.noRoom(back,backTo) ); return; }
						this.stow( back, backTo );
					}
					this.held = this.thing( place, 1 );
				}
				this.held.slot = null;
				this[field] -= 1;
			}
			this.save();
			let hand = this.handEl.getBoundingClientRect(), r = el.getBoundingClientRect();
			let size = 48;	// fly's
			this.showPack();
			this.fly( spriteOf(this.held.name), { x: r.left+r.width/2, y: r.top+r.height/2, scale: r.width/size }, hand, hand.width/size, () => this.showHand() );
			if( back ) {
				let to = this.packRoot.querySelector( '[data-place="'+backTo+'"]' ) || this.menu.button;
				this.fly( spriteOf(back.name), { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: hand.width/size }, to.getBoundingClientRect(), 1, () => {} );
			}
		}
		// A tap on the place what's held belongs to: it's used. Food is eaten, and another from the
		// pack, if any, takes its place in the hand, so taps go on eating; a thing with a use (Uses)
		// is Use mode, the menu closed; others say what they do.
		useHeld(el) {
			let h = this.held;
			if( h.name == 'food' ) {
				if( this.stomach > StomachFull-1 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); this.notice( 'You\'re full' ); return; }
				this.stomach += 1;
				this.ate();
				h.count -= 1;
				if( !h.count ) {
					this.held = null;
					if( this.food > 0 ) { this.food -= 1; this.held = this.thing( 'food', 1 ); }
				}
				this.save();
				this.showHand();
				this.showPack();
				return;
			}
			if( Uses[h.name] ) { this.menu.close(); this.setUse(true); this.notice( 'Tap what to use the '+h.name+' on' ); return; }
			if( Treasures[h.name] ) { this.notice( 'The '+h.name+': '+Treasures[h.name].says ); return; }
			if( h.name == 'key' ) { this.notice( 'A key opens a locked door: tap the door' ); return; }
			this.notice( 'The '+h.name+' has no use of its own' );
		}
		// Where thing t would go in the pack, slot i being free too: 'food', 'gold', 'key', a slot's
		// number, or null if there's no room.
		packPlace(t,free) {
			if( t.name == 'gold' ) return 'gold';
			if( t.name == 'key' ) return 'key';
			if( t.name == 'food' ) return this.food + t.count <= FoodMax ? 'food' : null;
			if( Bags[t.name] && this.slots.some( (s,i) => s && s.name == t.name && i !== free ) ) return 'twice';
			let cap = this.capacity();
			let empty = (i) => !this.slots[i] || i === free;
			if( t.slot !== null && t.slot < cap && empty(t.slot) ) return t.slot;
			for( let i=0 ; i<cap ; ++i ) if( empty(i) ) return i;
			return null;
		}
		// Why a thing can't go in the pack (packPlace's null or 'twice').
		noRoom(t,place) {
			if( place == 'twice' ) return 'You carry a '+t.name+' already: one at most';
			return t.name == 'food' ? 'The pack holds '+FoodMax+' food' : 'The pack is full';
		}
		stow(t,place) {
			if( place == 'gold' ) this.gold += t.count;
			else if( place == 'key' ) this.keys += t.count;
			else if( place == 'food' ) this.food += t.count;
			else { t.slot = place; t.at = null; this.slots[place] = t; }
		}
		// What's held, into the pack: it flies there.
		toPack() {
			let t = this.held, place = this.packPlace(t);
			if( place === null || place == 'twice' ) { this.notice( this.noRoom(t,place) ); return; }
			let hand = this.handEl.getBoundingClientRect(), pack = this.menu.button.getBoundingClientRect();
			this.held = null;
			this.showHand();
			this.stow( t, place );
			this.save();
			this.fly( spriteOf(t.name), { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: 1 }, pack, 0.6, () => this.showPack() );
		}
		// Slot i's thing into the hand; what was held goes back to the slot it was last kept in, or
		// the first free. { backTo: where what was held went }, or null if nothing moved. The caller
		// shows the change (take).
		fromPack(i) {
			let t = this.slots[i];
			if( !t ) return null;
			// A bag out of its slot takes its slots with it: what's in them moves to free slots first.
			let moves = [];
			if( Bags[t.name] ) {
				let left = this.slots.slice(), cap;
				left[i] = null;
				cap = this.capacity( left );
				let free = [];
				for( let j=0 ; j<cap ; ++j ) if( !left[j] ) free.push(j);
				for( let j=cap ; j<SlotsMax ; ++j ) {
					if( !left[j] ) continue;
					if( !free.length ) { this.notice( 'The '+t.name+'\'s slots aren\'t empty, and nowhere else is' ); return null; }
					moves.push( [ j, free.shift() ] );
				}
			}
			for( let [from,to] of moves ) { this.slots[to] = this.slots[from]; this.slots[to].slot = to; this.slots[from] = null; }
			this.slots[i] = null;
			let back = this.held, place = back ? this.packPlace( back ) : null;
			if( back && ( place === null || place == 'twice' ) ) { this.slots[i] = t; this.notice( this.noRoom(back,place) ); return null; }
			if( back ) this.stow( back, place );
			this.held = t;
			return { backTo: place };
		}

		// ---------- the view ----------
		// The ray under the canvas point x,y (CSS px): [ eye, unit direction ].
		rayAt(x,y) {
			let r = this.render, c = r.canvas;
			let m = mat4.create();
			mat4.multiply( r.projMatrix, r.viewMatrix, m );
			mat4.inverse( m );
			let nx = x / c.clientWidth * 2 - 1, ny = 1 - y / c.clientHeight * 2;
			let un = (z) => { let v = mat4.multiplyVec4( m, [ nx, ny, z, 1 ], [0,0,0,0] ); return [ v[0]/v[3], v[1]/v[3], v[2]/v[3] ]; };
			let a = un(-1), b = un(1);
			let d = [ b[0]-a[0], b[1]-a[1], b[2]-a[2] ];
			let len = Math.hypot( ...d );
			return [ r.camPos.slice(), d.map( v => v/len ) ];
		}
		// Where the world point p shows on the canvas, in CSS px, and how many px a metre is there;
		// null if it's behind the eye.
		toScreen(p) {
			let r = this.render, c = r.canvas;
			let v = mat4.multiplyVec4( r.viewMatrix, [ p[0], p[1], p[2], 1 ], [0,0,0,0] );
			let q = mat4.multiplyVec4( r.projMatrix, v, [0,0,0,0] );
			if( q[3] <= 0 ) return null;
			let perMetre = c.clientHeight / ( 2 * q[3] * Math.tan( r.fov*Math.PI/360 ) );
			return { x: (q[0]/q[3]+1)/2*c.clientWidth, y: (1-q[1]/q[3])/2*c.clientHeight, perMetre: perMetre };
		}
		// A thing's middle, where it's drawn now.
		middle(t,time) {
			if( t.flight ) {
				let p = this.flying( t.flight, time );
				if( p ) return p;
				t.flight = null;	// landed
			}
			return [ t.at[0], t.at[1], t.at[2] + ThingHover + ThingSize/2 + ThingBob*Math.sin( time*2 + t.phase ) ];
		}
		// Flies sprite from { x, y, scale } (CSS px) to the middle of the rect to, at scale toScale;
		// then done().
		fly(sprite,from,to,toScale,done) {
			let size = 48;
			let el = document.createElement('div');
			el.className = 'playFly';
			el.style.backgroundImage = 'url('+spriteURL(sprite)+')';
			el.style.width = el.style.height = size+'px';
			document.body.appendChild(el);
			let at = (x,y,k) => 'translate('+(x-size/2)+'px,'+(y-size/2)+'px) scale('+k+')';
			let a = el.animate( [ { transform: at(from.x,from.y,from.scale) }, { transform: at( to.left+to.width/2, to.top+to.height/2, toScale ) } ],
				{ duration: FlySeconds*1000, easing: 'ease-in', fill: 'forwards' } );
			a.onfinish = () => { el.remove(); done(); };
		}
		// Flies sprite from where world point p shows, at the size a thing is there, to the hand.
		flyToHand(sprite,p,done) {
			let s = this.toScreen(p), box = this.handEl.getBoundingClientRect();
			let from = s ? { x: s.x, y: s.y, scale: Math.max( 0.05, s.perMetre*ThingSize/48 ) } : { x: box.left, y: box.bottom, scale: 1 };
			this.fly( sprite, from, box, 1, done );
		}

		// ---------- taps on the world ----------
		// A tap on the canvas at x,y (CSS px).
		tap(x,y) {
			let [o,d] = this.rayAt(x,y);
			this.tapAt = [x,y];		// where a leap that can't go shows its miss (leapToward)
			if( this.useMode ) { this.use(o,d,x,y); return; }
			let far = 40;
			let hit = castRay( this.world, o, d, far );
			let time = performance.now()/1000;
			let near = this.thingOnRay( o, d, hit ? hit.t : far, time );
			this.debugName( near ? 'thing: '+near.thing.name : hit ? hit.block.id+' ('+hit.x+','+hit.y+','+hit.z+')' : 'nothing within '+far+' m' );
			if( near ) {
				if( near.t <= Reach ) this.take( near.thing, time );
				else this.leapToThing( near.thing );
				return;
			}
			if( hit && this.isContainer(hit.block) ) {
				if( hit.t <= Reach ) this.open( hit );
				else this.leapBeside( hit.x, hit.y, hit.z );
				return;
			}
			if( hit && hit.block === BlockType.BONE_PILE ) {
				if( hit.t <= Reach ) this.search( hit );
				else this.leapBeside( hit.x, hit.y, hit.z );
				return;
			}
			if( hit && hit.block.door ) {
				if( hit.t <= Reach ) this.unlock( hit );
				else this.leapToward( d );
				return;
			}
			if( hit && hit.n && hit.n[2] == 1 && this.leapOnto( along(o,d,hit.t) ) ) return;
			this.leapToward( d );
		}
		sackHasFood(hit) {
			let g = this.carving.grid;
			return CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+7919 ) < SackFood;
		}
		// Whether the crate at world block x,y,z holds dead flesh (CrateFlesh), the same crate the same
		// each game, by where it stands; a ghoul smells it there (js/monsters.js).
		crateHasFlesh(x,y,z) {
			let g = this.carving.grid;
			return CarveParts.hash100( x+g.x0, y+g.y0, z+g.z0+15485 ) < CrateFlesh;
		}
		// A bone pile searched (Ken, 1 Dec 2026): the level's gold half the time (BoneGold), the same
		// pile the same each game, or always, one a skeleton was laid back down as (lay), into the
		// hand; once only. A ghoul or skeleton that sees it is
		// angered (js/monsters.js, disturbed).
		search(hit) {
			let g = this.carving.grid, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
			if( this.searched[key] ) { this.notice( 'You searched these bones already' ); return; }
			this.searched[key] = true;
			if( this.monsters ) this.monsters.disturbed( [ hit.x+0.5, hit.y+0.5, hit.z ] );	// none with ?monsters=0
			if( !this.laid[key] && CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+32452 ) >= BoneGold ) { this.notice( 'Nothing but bones' ); return; }
			let t = this.thing( 'gold', this.levelOf(hit.z) );
			this.putDown( this.held, [ hit.x+0.5, hit.y+0.5, hit.z+hit.block.indent[1] ] );
			this.held = t;
			this.flyToHand( spriteOf(t.name), [ hit.x+0.5, hit.y+0.5, hit.z+0.3 ], () => { this.showHand(); this.notice( '+'+t.count+' gold, among the bones' ); } );
			this.save();
		}
		// A skeleton laid back down (js/monsters.js, lay): a bone pile at world block at, sure to
		// hold gold (Ken, 1 Dec 2026: "such bone piles always have gold").
		lay(at) {
			let g = this.carving.grid;
			this.world.setBlock( at[0], at[1], at[2], BlockType.BONE_PILE );
			this.laid[ (at[0]+g.x0)+','+(at[1]+g.y0)+','+(at[2]+g.z0) ] = true;
		}
		isContainer(block) { return block === BlockType.CHEST || block === BlockType.BARREL || block === BlockType.SACKS || block === BlockType.CRATE; }
		// The nearest thing the ray from o along d passes close by the middle of, before t m: { thing, t }.
		thingOnRay(o,d,before,time) {
			let best = null;
			for( let t of this.things ) {
				if( t.flight ) continue;	// a thing in the air can't be caught
				let c = this.middle(t,time);
				let w = [ c[0]-o[0], c[1]-o[1], c[2]-o[2] ];
				let a = w[0]*d[0] + w[1]*d[1] + w[2]*d[2];
				if( a <= 0 || a > before + ThingSize/2 ) continue;
				let off = Math.hypot( w[0]-d[0]*a, w[1]-d[1]*a, w[2]-d[2]*a );
				if( off <= ThingSize*0.6 && ( !best || a < best.t ) ) best = { thing: t, t: a };
			}
			return best;
		}
		// Into the hand; holding something, it goes where t was (a swap).
		take(t,time) {
			let from = this.middle(t,time);
			this.things.splice( this.things.indexOf(t), 1 );
			this.putDown( this.held, t.at );
			this.held = t;
			t.at = null;
			this.flyToHand( spriteOf(t.name), from, () => this.showHand() );
			this.save();
		}
		// Thing t, lying about, gone (a monster ate it: js/monsters.js).
		gone(t) {
			let i = this.things.indexOf(t);
			if( i < 0 ) throw new Error( 'Play.gone: a '+t.name+' that isn\'t lying about' );
			this.things.splice( i, 1 );
		}
		// Thing t lying at at (none: nothing).
		putDown(t,at) {
			if( !t ) return;
			t.at = at;
			this.things.push(t);
		}
		// What a container holds into the hand: a chest's treasure, a crate's gold (its level's worth),
		// a barrel's food, a sack; the container is gone, and what was held lies where it stood.
		// A sack holds food half the time (Ken, 1 Dec 2026: "sacks have a 50% chance to have a food
		// inside"), the same sack the same each game, by where it stands; an empty one is gone too.
		// A sack, carrying none, is picked up whole, with its food, if any, into the pack (Ken, 1 Dec
		// 2026: "tapping a sack in the world collects the sack"); carrying one, it's opened and left.
		// A chest holds its treasure (chestTreasures), a crate its level's gold (Ken: "crates always
		// have leveled gold"), or dead flesh (crateHasFlesh).
		open(hit) {
			let food = hit.block === BlockType.SACKS && this.sackHasFood(hit);
			if( hit.block === BlockType.SACKS && this.carried().some( t => t.name == 'sack' ) ) {
				this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
				if( food && this.food < FoodMax ) this.food += 1;
				this.notice( food ? '+1 food, from a sack (you carry a sack already)' : 'The sack is empty' );
				this.save();
				this.showPack();
				return;
			}
			let t;
			if( hit.block === BlockType.CHEST ) {
				let g = this.carving.grid, name = this.treasureAt[ (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0) ];
				if( !name ) throw new Error( 'Play: a chest at ('+hit.x+','+hit.y+','+hit.z+') that the carving didn\'t make (chestTreasures)' );
				t = this.thing( name, name == 'gold' ? this.levelOf(hit.z) : 1 );
			}
			else if( hit.block === BlockType.CRATE ) t = this.crateHasFlesh( hit.x, hit.y, hit.z ) ? this.thing( 'dead flesh', 1 ) : this.thing( 'gold', this.levelOf(hit.z) );
			else if( hit.block === BlockType.SACKS ) t = this.thing( 'sack', 1 );
			else t = this.thing( 'food', 1 );
			if( food && this.food < FoodMax ) this.food += 1;
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			this.putDown( this.held, [ hit.x+0.5, hit.y+0.5, hit.z ] );
			this.held = t;
			let says = Treasures[t.name] ? 'A '+t.name+': '+Treasures[t.name].says : t.name == 'sack' ? 'A sack: kept in the pack, 2 more slots (net 1)'+( food ? ', and +1 food in it' : '' ) : '+'+t.count+' '+t.name;
			this.flyToHand( spriteOf(t.name), [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ], () => { this.showHand(); this.notice( says ); } );
			this.save();
		}
		// A locked door: with a key in the pack, the key is spent and the whole door is gone, every
		// door block touching the one tapped (Ken, 30 Nov 2026: "tapping it while keyCount>0 removes
		// the door"); without, it says so.
		unlock(hit) {
			if( hit.block.barred ) { this.unbar(hit); return; }
			if( this.keys == 0 ) { this.notice( 'Locked: it needs a key, from a plinth' ); return; }
			this.keys -= 1;
			this.openDoor(hit);
			this.notice( 'Unlocked'+( this.keys ? ': '+this.keys+' key'+(this.keys==1?'':'s')+' left' : '' ) );
			this.save();
		}
		// A barred door (js/carve.js, barDoor): from the passage's side the bar lifts and the door
		// opens, no key needed; from the other side it stays shut, saying why.
		unbar(hit) {
			let [hx,hy,hz] = [ hit.x+this.carving.grid.x0, hit.y+this.carving.grid.y0, hit.z+this.carving.grid.z0 ];
			let barred = this.carving.barred.find( d => d.blocks.some( ([x,y,z]) => x == hx && y == hy && z == hz ) );
			if( !barred ) throw new Error( 'Play: a barred door at ('+hit.x+','+hit.y+','+hit.z+') that isn\'t one the carving made (Carving.barred)' );
			let [bx,by] = this.carving.worldPos( barred.blocks[0] );
			let b = this.body;
			let side = (b.pos.x - (bx+0.5))*barred.inward.x + (b.pos.y - (by+0.5))*barred.inward.y;
			if( side <= 0 ) { this.notice( 'Barred from the other side' ); return; }
			this.openDoor(hit);
			this.notice( 'You lift the bar: the door opens' );
			this.save();
		}
		// The whole door: every door block touching the one tapped.
		openDoor(hit) {
			let todo = [ [hit.x,hit.y,hit.z] ], seen = {};
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z;
				if( seen[k] || !this.world.getBlock(x,y,z).door ) continue;
				seen[k] = true;
				this.world.setBlock( x, y, z, BlockType.AIR );
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
		}
		// The dungeon level of world height z: 1 at the entrance's level and above, one more for each
		// level below it (Ken: a chest gives "gold equal to dungeon level").
		levelOf(z) {
			return 1 + Math.max( 0, -this.carving.levelAt(z) );
		}

		// ---------- leaps ----------
		// Whether a leap may start: on the ground or on a wall, walking. In water a tap swims up.
		canLeap() {
			let b = this.body;
			if( b.inFluid ) { b.jump = true; return false; }
			return b.collide !== false && ( b.climb || b.onGround );
		}
		// A leap landing on the very spot p (a block's top), if it's within LeapReach along the
		// ground and a jump's height up, and one fits there. False if not.
		leapOnto(p) {
			let b = this.body;
			let dx = p[0]-b.pos.x, dy = p[1]-b.pos.y, dz = p[2]-b.pos.z;
			if( Math.hypot(dx,dy) > LeapReach + b.perks.leapMore || dz > b.leapHeight() - 0.1 ) return false;
			if( !b.boxFree( p[0], p[1], p[2]+0.01, b.getHeadHeight() ) ) return false;
			if( !this.canLeap() ) return true;		// it meant this spot, but one can't leap now
			if( b.climb ) b.leaveWall( b.pos, false );	// off the wall, to where it was tapped (Ken, 30 Nov 2026)
			b.leapTo( dx, dy, dz );
			return true;
		}
		// Toward the block at x,y,z (a chest, a barrel, a thing's plinth): onto one's own side of
		// it if there's floor there, else onto it, else as far as a leap goes that way (Ken, d7).
		leapBeside(x,y,z) {
			let b = this.body;
			let px = b.pos.x - (x+0.5), py = b.pos.y - (y+0.5);
			let sx = x, sy = y;
			if( Math.abs(px) >= Math.abs(py) ) sx += Math.sign(px); else sy += Math.sign(py);
			let under = this.world.getBlock( sx, sy, z-1 ), here = this.world.getBlock( sx, sy, z );
			let floor = !under.passable && !under.isFluid && ( here.passable || here.isFluid );
			if( floor && this.leapOnto( [ sx+0.5, sy+0.5, z-1+under.indent[1] ] ) ) return;
			if( this.leapOnto( [ x+0.5, y+0.5, z+this.world.getBlock(x,y,z).indent[1] ] ) ) return;
			this.leapToward( [ x+0.5-b.pos.x, y+0.5-b.pos.y, 0 ] );
		}
		// Toward a thing out of reach: beside what it rests on, if that's a block it's on top of (a
		// plinth); else onto where it lies.
		leapToThing(t) {
			let x = Math.floor(t.at[0]), y = Math.floor(t.at[1]), z = Math.floor(t.at[2]);
			let on = this.world.getBlock(x,y,z);	// a block lower than a whole one, under it in its own cell
			if( !on.passable && !on.isFluid ) { this.leapBeside(x,y,z); return; }
			if( this.leapOnto( t.at ) ) return;
			this.leapToward( [ t.at[0]-this.body.pos.x, t.at[1]-this.body.pos.y, 0 ] );
		}
		// A leap along d's way on the ground, at the speed one moves, or, standing, StandingLeap. On
		// a wall, a spot it can't leap onto stays where it is and shows a red dot where it was tapped
		// (Ken, 30 Nov 2026: "if you cannot actually reach the spot, a red dot shows").
		leapToward(d) {
			let b = this.body;
			if( b.climb && b.collide !== false ) { this.miss( this.tapAt[0], this.tapAt[1] ); return; }
			let len = Math.hypot( d[0], d[1] );
			let ux = len > 1e-6 ? d[0]/len : Math.sin(b.yaw), uy = len > 1e-6 ? d[1]/len : Math.cos(b.yaw);
			if( !this.canLeap() ) return;
			let speed = Math.hypot( b.velocity.x, b.velocity.y ), more = b.perks.leapMore;
			if( speed < 0.1 ) b.leapTo( ux*(StandingLeap+more), uy*(StandingLeap+more), 0 );
			else b.leapAlong( ux, uy, speed, more );
		}

		// ---------- using and throwing ----------
		// Use mode: the held thing on what the ray hits.
		use(o,d,x,y) {
			let t = this.held, u = Uses[t.name];
			if( !u ) { this.miss(x,y); this.notice( 'A '+t.name+' does nothing to that, yet' ); return; }
			let hit = castRay( this.world, o, d, 40 );
			if( !hit ) { this.miss(x,y); return; }
			let b = this.body, fx = Math.floor(b.pos.x), fy = Math.floor(b.pos.y), fz = Math.floor(b.pos.z);
			let within = Math.abs(hit.x-fx) <= u.reach && Math.abs(hit.y-fy) <= u.reach && hit.z >= fz-u.reach && hit.z <= fz+1+u.reach;
			if( !within ) { this.miss(x,y); this.notice( 'Too far' ); return; }
			if( !u.on(hit.block) ) { this.miss(x,y); this.notice( 'A '+t.name+' can only '+u.what ); return; }
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
		}
		// Throws what's held to where the screen point x,y shows, within ThrowReach: onto a block's
		// top there; on a wall, or nothing, down to whatever is below.
		throwAt(x,y) {
			let [o,d] = this.rayAt(x,y);
			let hit = castRay( this.world, o, d, ThrowReach );
			let p = hit && hit.n && hit.n[2] == 1 ? along( o, d, hit.t ) : this.fall( along( o, d, hit ? Math.max( 0, hit.t-0.1 ) : ThrowReach ) );
			let t = this.held;
			this.held = null;
			this.showHand();
			// It leaves from just in front of the eye, under the hand box.
			let box = this.handEl.getBoundingClientRect();
			let [ho,hd] = this.rayAt( box.left+box.width/2, box.bottom );
			let near = castRay( this.world, ho, hd, 0.6 );
			let from = along( ho, hd, near ? Math.max( 0, near.t-0.1 ) : 0.6 );
			t.flight = this.arc( from, p, performance.now()/1000 );
			this.putDown( t, t.flight.rest );
			this.save();
		}
		// A throw's flight (Ken, 30 Nov 2026: "make the thrown object travel in an arc"): from the
		// point from to a thing's middle resting at rest, up and down, its top under any ceiling.
		// Where it meets a block on the way, it stops and drops from there. Starts at time t0 (s).
		arc(from,rest,t0) {
			let mid = (r) => [ r[0], r[1], r[2] + ThingHover + ThingSize/2 ];
			let to = mid(rest);
			let dist = Math.hypot( to[0]-from[0], to[1]-from[1], to[2]-from[2] );
			let h = ThrowRise[0] + ThrowRise[1]*dist;
			let m = along( from, [ (to[0]-from[0])/2, (to[1]-from[1])/2, (to[2]-from[2])/2 ], 1 );
			let ceiling = castRay( this.world, m, [0,0,1], h+ThingSize );
			if( ceiling ) h = Math.max( 0, Math.min( h, ceiling.t - ThingSize ) );
			let f = { from: from, to: to, h: h, s1: 1, t0: t0, rest: rest, drop: null };
			let prev = from;
			for( let k=1 ; k<=ThrowSteps ; ++k ) {
				let p = this.arcAt( f, k/ThrowSteps );
				let seg = [ p[0]-prev[0], p[1]-prev[1], p[2]-prev[2] ], len = Math.hypot( ...seg );
				let hit = len > 0 ? castRay( this.world, prev, seg.map( v => v/len ), len ) : null;
				if( hit ) {
					let stop = along( prev, seg.map( v => v/len ), Math.max( 0, hit.t-0.05 ) );
					f.s1 = (k-1 + Math.max( 0, hit.t-0.05 )/len) / ThrowSteps;
					f.rest = hit.n && hit.n[2] == 1 ? along( prev, seg.map( v => v/len ), hit.t ) : this.fall( stop );
					f.drop = stop;
					break;
				}
				prev = p;
			}
			f.seconds = ( ThrowTime[0] + ThrowTime[1]*dist ) * f.s1;
			return f;
		}
		// The arc's point at s (0 its start, 1 its end).
		arcAt(f,s) {
			let p = along( f.from, [ f.to[0]-f.from[0], f.to[1]-f.from[1], f.to[2]-f.from[2] ], s );
			p[2] += 4*f.h*s*(1-s);
			return p;
		}
		// Where a thrown thing is at time (s), or null once it has landed.
		flying(f,time) {
			let u = time - f.t0;
			if( u < f.seconds ) return this.arcAt( f, f.s1 * u/f.seconds );
			let end = f.drop || this.arcAt( f, f.s1 );
			let r = f.rest, z = r[2] + ThingHover + ThingSize/2;
			let fallen = (u - f.seconds) / ThrowDrop;
			if( !f.drop || fallen >= 1 ) return null;
			return [ end[0] + (r[0]-end[0])*fallen, end[1] + (r[1]-end[1])*fallen, end[2] + (z-end[2])*fallen ];
		}
		// Where something let go at p comes to rest: on the first thing below that one can't walk
		// through (it sinks through water).
		fall(p) {
			let free = (x,y,z) => { let k = this.world.getBlock(x,y,z); return k.passable || k.isFluid; };
			let x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]);
			if( !free(x,y,z) ) throw new Error( 'Play: a thrown thing came to rest inside '+this.world.getBlock(x,y,z).id+' at '+x+','+y+','+z );
			while( free(x,y,z-1) ) {
				z -= 1;
				if( z < 0 ) throw new Error( 'Play: a thrown thing fell out of the world at '+x+','+y+': nothing below to land on' );
			}
			return [ p[0], p[1], z-1+this.world.getBlock(x,y,z-1).indent[1] ];
		}

		// ---------- each frame ----------
		// Hunger, wet, the pace they set, and the things to draw.
		frame() {
			let now = performance.now()/1000;
			let dt = this.lastFrame === null ? 0 : Math.min( now - this.lastFrame, MaxStep );
			this.lastFrame = now;
			this.stomach = Math.max( 0, this.stomach - dt*StomachFull/StomachEmptiesIn );
			let b = this.body;
			let feet = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z) );
			// The river's end's teleporter (js/river.js): into it, and one is back at the spawn.
			let chest = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z + 1) );
			if( feet === BlockType.TELEPORTER || chest === BlockType.TELEPORTER ) {
				let [sx,sy,sz] = this.carving.worldPos( this.carving.spawn );
				b.pos.x = sx+0.5; b.pos.y = sy+0.5; b.pos.z = sz;
				b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0;
				b.yaw = this.carving.spawnYaw;
				this.notice( 'Back at the entry' );
			}
			this.wet = feet.isFluid ? WetFor : Math.max( 0, this.wet - dt );
			b.pace = this.stomach <= 0 ? HungryPace : 1;
			// What the treasures carried do (Treasures), and breath under water.
			let perks = { swimAsWalk: false, climbAny: false, leapMore: 0, sprintMore: 0, breathTimes: 1, crawlAs: 0, darkSight: 0 };
			for( let t of this.carried() ) {
				let tr = Treasures[t.name];
				if( tr && tr.perk ) perks[tr.perk] = tr.value === undefined ? true : tr.value;
			}
			let airFor = AirFor * perks.breathTimes;
			let under = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z + b.getEyeHeight()) ).isFluid;
			this.air = under ? Math.max( 0, this.air - dt ) : Math.min( airFor, this.air + dt*airFor/AirBack );
			b.perks = perks;
			this.render.darkSight = perks.darkSight;	// a golden owl: the dark round one seen (js/render.js)
			b.swept = this.air <= 0;	// no headway upstream then (js/body.js; Ken: "when it runs out one is swept downstream")
			this.showStatus( 'air', this.air < airFor, Math.round( this.air/airFor*360 ) );
			let full = this.stomach / StomachFull;
			this.showStatus( 'hunger', full <= HungryBelow, full <= 0 ? 'X' : Math.ceil(full*100)+'%' );
			this.showStatus( 'wet', this.wet > 0, Math.round( this.wet/WetFor*360 ) );
			// Diseases: the onset, then the disease, each counting down; meanwhile leaps go awry.
			b.awry = 0;
			for( let name in Diseases ) {
				let ill = this.ills[name], d = Diseases[name];
				if( ill ) {
					if( ill.onset > 0 ) {
						ill.onset -= dt;
						if( ill.onset <= 0 ) { ill.onset = 0; this.notice( d.title+' sets in: '+d.does ); }
					}
					else if( ( ill.left -= dt ) <= 0 ) { delete this.ills[name]; ill = null; this.notice( 'The '+d.title+' has passed' ); }
				}
				if( ill && !ill.onset ) b.awry = Math.max( b.awry, d.awry || 0 );
				this.statuses[name].el.classList.toggle( 'onset', !!( ill && ill.onset > 0 ) );
				this.showStatus( name, !!ill, ill ? Math.round( ( ill.onset > 0 ? ill.onset/d.onset : ill.left/d.lasts )*360 ) : 0 );
			}
			if( b.leap && b.leap.awry && !b.leap.told ) { b.leap.told = true; this.notice( 'Your leap goes awry' ); }
			// Saved now and then too, so a closed tab loses little hunger.
			if( !this.nextSave || now > this.nextSave ) { this.nextSave = now + 10; if( dt > 0 ) this.save(); }
			// The things to draw: each spinning, bobbing, lit by the light where it is.
			let L = this.world.light.level, list = this.drawList;
			list.length = 0;
			for( let t of this.things ) {
				let c = this.middle(t,now);
				let i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				list.push( { sprite: spriteOf(t.name), c: c, turn: now*(t.flight ? 9 : 1.6) + t.phase, light: [ lightAt(L[0][i]), lightAt(L[1][i]), lightAt(L[2][i]) ] } );
			}
		}
		// A status on or off, with what's in its middle: hunger's word, or a timed one's clock, the
		// degrees of its time left (white inside, its rim red).
		showStatus(name,on,what) {
			let s = this.statuses[name];
			if( s.on !== on ) { s.on = on; s.el.style.display = on ? 'block' : 'none'; }
			if( !on || what === s.shown ) return;
			s.shown = what;
			if( name == 'hunger' ) {
				s.inner.textContent = what;
				s.inner.classList.toggle( 'empty', what == 'X' );
				return;
			}
			s.inner.style.background = 'conic-gradient( rgb(230,40,40) 0deg '+what+'deg, rgba(0,0,0,0.35) '+what+'deg 360deg )';
			s.inner.firstChild.style.background = 'conic-gradient( rgba(255,255,255,0.7) 0deg '+what+'deg, rgba(0,0,0,0.2) '+what+'deg 360deg )';
		}
	}

	return {
		Play: Play,
		castRay: castRay,
	};
});
