Module.add('time',function() {

	// Game time and wall time (Ken, 9 Dec 2026: "anything that 'counts down' should never need to interact
	// with dt, because the authoritative 'game time' they compare against should be moving at dt speed ... we
	// need gameTime and wallTime ... user interface animations use wall time").
	//
	//   gameTime()		seconds of game time: what everything in the world reads, a deadline (a stun's end,
	//					a cooldown, a fire's next spread) set and compared against it, and each system's dt
	//					the difference of two of it. It moves at GameTime.speed times the wall's (0.25:
	//					a quarter as fast), only while the game steps (stepGame: not in the overview), and
	//					a long stall (a hidden page, a breakpoint) moves it MaxGap at most.
	//   wallTime()		seconds of the wall's time (the page's clock): the user interface (a finger's
	//					hold and fling, a tap's length, the notices and sound words fading) and the
	//					budgets of work (js/render.js, buildChunksTimed), which go at their own pace
	//					whatever the game's.
	//   GameTime.tick()	moves game time on by the wall time since the last tick (index.html, stepGame;
	//					a Test Box's step, js/box.js and tools/box.js, the same)
	//   GameTime.speed	how fast it goes: 1, or less for slow motion (index.html's ?speed=)
	//   GameTime.slow(by,until)	a moment of slow motion: by times speed till game time until (a marsh gas blast seen,
	//					js/gas.js); the slower of two at once, as long as the longer
	//   GameTime.wallFor(s)	wall seconds s seconds of game time from now will take, slow motion and all

	let MaxGap = 0.25;		// seconds of wall time a tick moves the game at most: a stall is taken as a short one, not a leap
	let Start = 1000;		// seconds the game's time starts at: as the page's clock never began at 0 when the game read it, so code that takes 0 as "never" stays right

	let wallTime = () => performance.now()/1000;

	class Time {
		constructor() {
			this.now = Start;
			this.speed = 1;
			this.lastWall = null;
			this.slowBy = 1;
			this.slowUntil = 0;
		}
		tick() {
			let w = wallTime();
			if( !( this.speed >= 0 ) ) throw new Error( 'GameTime.tick: speed '+this.speed+' is no speed (0 or more: 1 is as fast as the wall)' );
			if( this.lastWall !== null ) this.now += Math.min( Math.max( 0, w - this.lastWall ), MaxGap ) * this.speed * ( this.now < this.slowUntil ? this.slowBy : 1 );
			this.lastWall = w;
		}
		slow(by,until) {
			if( !( by > 0 && by <= 1 ) ) throw new Error( 'GameTime.slow: '+by+' is no slowing (more than 0, 1 at most)' );
			if( this.now >= this.slowUntil ) { this.slowBy = by; this.slowUntil = until; return; }
			this.slowBy = Math.min( this.slowBy, by );
			this.slowUntil = Math.max( this.slowUntil, until );
		}
		wallFor(s) {
			let slowed = Math.max( 0, Math.min( s, this.slowUntil - this.now ) );
			return ( slowed/this.slowBy + ( s - slowed ) )/this.speed;
		}
	}
	let GameTime = new Time();
	let gameTime = () => GameTime.now;

	return {
		GameTime: GameTime,
		gameTime: gameTime,
		wallTime: wallTime,
	};
});
