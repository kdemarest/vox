Module.add('profileNull',function(extern){
	// If you really want profiling, you need to instantiate your own profiler
	// in the .html file before loading. This is just to make sure that, if you
	// decide you DON'T want it, that all the calls to Profile do nothing.
	if( !extern.Profile ) {
		extern.Profile = new class {
			start()	{ return this; }
			end()	{ return this; }
			tell()	{ return this; }
		}
	}
	return {
		Profile: extern.Profile
	}
});

// STATIC UTILITY FUNCTIONS
Module.add('utilities',function(extern){

	let Random = {};

	Random.Base = class {
		intRange(min, max) {
			return Math.floor( this.randomFloat * (max - min) ) + min;
		}
		intBell(min, max) {
			let span = (max-min+1)/3;
			return min + Math.floor( this.randomFloat*span + this.randomFloat*span + this.randomFloat*span );
		}
		chance100(percent) {
			return this.floatRange(0,100) < percent;
		}
		floatRange(min, max) {
			return this.randomFloat*(max-min)+min;
		}
		floatBell(min, max) {
			// min to just under max, as floatRange; intBell's +1 is for its floor, to reach max itself.
			let span = (max-min)/3;
			return min + this.randomFloat*span + this.randomFloat*span + this.randomFloat*span;
		}
		chance(fPercent) {
			return this.randomFloat < fPercent;
		}
	}

	Random.TrueGenerator = class extends Random.Base {
		constructor() {
			super();
			this.trueRandom = Math.random;
			// vox's randomness goes through Random.Pseudo (seeded, repeatable) or Random.True. A stray
			// Math.random() used to get undefined back, quietly. Now vox's own callers are named,
			// loudly, with a stack; others on the page (a browser's test harness, as in Ocular) are
			// not vox's to police, and still get a number.
			let trueRandom = this.trueRandom;
			Math.random = ()=>{
				let stack = new Error().stack;
				if( /\/js\/[A-Za-z]+\.js/.test( stack.split('\n').slice(2).join('\n') ) ) {
					console.error( 'Math.random is reserved for vox: draw from Random.Pseudo or Random.True (js/utilities.js)\n'+stack );
				}
				return trueRandom();
			};
		}
		get randomFloat() {
			return this.trueRandom();
		}
	}

	Random.True = new Random.TrueGenerator();

	Random.PseudoGenerator = class extends Random.Base {
		constructor() {
			super();
			this.seedOriginal = null;
			this._seed = null;
		}
		// The seed is scrambled before Park-Miller starts from it (Ken, 3 Dec 2026: "d6 yes", fix it at
		// the source). Park-Miller's state is its last draw, so a small seed gave a tiny first draw,
		// about seed×16807/2³¹: code that seeded and drew at once was biased (a room's districts
		// always counted 2), and nearby seeds began alike. A splitmix32 finalizer (murmur3's fmix32
		// constants) spreads every seed, high word folded in, over the whole state; the same seed
		// still gives the same sequence. design.md, Rules, says so too.
		seed(seed) {
			if( !Number.isSafeInteger(seed) ) throw new Error( 'Random.PseudoGenerator.seed: the seed must be a whole number, not '+seed );
			this.seedOriginal = seed;
			let mix = (z) => {
				z = (z + 0x9e3779b9) | 0;
				z = Math.imul( z ^ (z>>>16), 0x85ebca6b );
				z = Math.imul( z ^ (z>>>13), 0xc2b2ae35 );
				return (z ^ (z>>>16)) >>> 0;
			};
			let h = mix( (seed>>>0) ^ mix( Math.floor( seed / 4294967296 ) | 0 ) );
			this._seed = h % 2147483646 + 1;	// Park-Miller's state lies in 1 .. 2³¹-2
		}
		get randomMaxInt() {
			console.assert( this.seedOriginal !== null );
			this._seed = this._seed * 16807 % 2147483647;
			return this._seed;
		}
		get randomFloat() {
			return this.randomMaxInt / 2147483647;
		}
	};

	Random.Pseudo = new Random.PseudoGenerator();
	// The game's live chances (monsters, a leap gone awry): true random, but a Test Box seeds it, so
	// a box plays the same each time (js/box.js).
	Random.Play = Random.True;

	let Coordinate = new class {
		validateValue(n) {
			return Number.isFinite(n);
		}
		validateMany(...args) {
			let ok = true;
			for( let i=0 ; i<args.length ; ++i ) {
				ok = ok && this.validateValue(args[i]);
			}
			return ok;
		}
		validateRange(a,b) {
			return this.validateValue(a) &&
				this.validateValue(b) &&
				a<=b;
		}
	}();


	Math.clamp = function(value,min,max) {
		return Math.max(min,Math.min(max,value));
	}
	String.isUpper = function(s) {
		return !/[a-z]/.test(s) && /[A-Z]/.test(s);
	}
	Array.shuffle = function(array,randomGenerator=Random.Pseudo) {
		for (let i = array.length - 1; i > 0; i--) {
			let j = randomGenerator.intRange( 0, (i + 1) );
			[array[i], array[j]] = [array[j], array[i]];
		}
		return array;
	}
	// Flogue's other helpers (Math.fixed, String.tokenReplace, Object.each, Array.supplyParse and
	// the like, for its items and names) went with its files, 3 Dec 2026 (design.md); ../flogue has them.

	return {
		Random: Random,
		Coordinate: Coordinate,
	}

});


Module.add('utilities2',function() {

	function pick(listRaw) {
		let list = listRaw;
		if( typeof list == 'object' && !Array.isArray(list) ) {
			var keys = Object.keys(list);
			if( keys.length <= 0 ) {
				return null;
			}
			let n;
			do {
				n = Random.Pseudo.intRange(0,keys.length);
			} while( list[keys[n]].neverPick );

		    return list[keys[n]];
		}
		return list.length==0 ? null : list[Random.Pseudo.intRange(0,list.length)];
	}


	return {
		pick: pick,
	}
});