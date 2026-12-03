Module.add('clock',function() {

	// The game's clock: days and hours (Ken, 3 Dec 2026, t37: "Let's start making days and hours
	// exist in game"). One clock for the whole game, read by anything:
	//
	//   clock.day		the day, 1 on a new game
	//   clock.hour		the hour, 0..23 (clock.minute 0..59; clock.hours the hour with its fraction)
	//   clock.timeOfDay	0..1 through the day: 0 midnight, 0.5 noon
	//   clock.time		hours since the game began (day 1, 00:00): what's saved
	//
	// It runs with game time, DayMinutes real minutes a game day, everywhere: Play.frame advances it
	// each frame (js/play.js), in dungeons too, and it pauses where the game does (the overview).
	// Play saves it with the pack (SaveKey) and takes it up again as the next dungeon loads, so the
	// day goes on from one to the next; a Test Box sets it (js/box.js, clock). Only the Town uses
	// it yet: its magic sun (js/sun.js) rises and is lowered by it.

	let DayMinutes = 48;	// real minutes a game day takes: a game hour 2 real minutes, a game minute 2 real seconds (Ken, 3 Dec 2026: "make voxs day 48 minutes, so npcs have enough time to go eat")
	let HoursPerSecond = 24 / ( DayMinutes*60 );
	let StartDay = 1, StartHour = 8;	// a new game: the first day's morning, the town's sun up (js/sun.js, CouncilSunHours: up 07:00 to 21:00 unless a town's council says otherwise)

	class GameClock {
		constructor() {
			this.reset();
		}
		// A new game's time.
		reset() {
			this.set( StartDay, StartHour );
		}
		// Day day (1 or more), hour hour (0 to under 24, fractions too: 5.5 is 05:30).
		set(day,hour) {
			if( !Number.isInteger(day) || day < 1 ) throw new Error( 'GameClock.set: the day must be a whole number from 1, not '+day );
			if( typeof hour != 'number' || !( hour >= 0 && hour < 24 ) ) throw new Error( 'GameClock.set: the hour must be 0 to under 24, not '+hour );
			this.time = (day-1)*24 + hour;
			this.update();
		}
		// seconds of game time passed.
		advance(seconds) {
			this.time += seconds*HoursPerSecond;
			this.update();
		}
		update() {
			let d = Math.floor( this.time/24 );
			this.day = d + 1;
			this.hours = this.time - d*24;
			this.hour = Math.floor( this.hours );
			this.minute = Math.floor( ( this.hours - this.hour )*60 );
			this.timeOfDay = this.hours/24;
		}
		// The saved game's time (Play.save's clock), taken up.
		fromSave(time) {
			if( typeof time != 'number' || !( time >= 0 ) ) throw new Error( 'GameClock.fromSave: the saved clock must be hours from 0, not '+JSON.stringify(time) );
			this.time = time;
			this.update();
		}
		// "Day 3, 14:05": for the HUD and the logs (built only when the minute changes).
		text() {
			return 'Day '+this.day+', '+String( this.hour ).padStart( 2, '0' )+':'+String( this.minute ).padStart( 2, '0' );
		}
	}

	return {
		GameClock: GameClock,
		clock: new GameClock(),
		ClockDayMinutes: DayMinutes,
	};
});
