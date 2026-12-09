Module.add('frameLag',function() {

	// How late the frames come (Ken, 9 Dec 2026: "at top right, a measure of frame lag in small type. a scrolling
	// visual, goes right to left, with yellow dots just over frame time and red dots 20% over frame time"): a
	// strip at the top right, each frame a dot at its right end, the older ones scrolling left; a frame on time
	// a dim grey dot at the bottom, one just over the screen's frame time (Late) yellow, one 20% over (Lagging)
	// red, each higher the longer it took (up to Top times the frame time at the top). Beside it, small, the
	// slowest frame of the last second, in ms. It goes by the wall (js/time.js): the frames' own times, the
	// animation frames' stamps (window.tick, index.html), not the game's.
	//
	// The screen's frame time is found, not assumed (a phone may draw 60, 90 or 120 times a second): the
	// shortest of the frames of the last Window ones, among those not much shorter (a burst after a stall).
	//
	//   new FrameLag()		the strip, at the top right
	//   frame(stamp)		each animation frame, its stamp (ms, requestAnimationFrame's); a big lag flagged
	//					to the lag log (js/perf.js, gap)

	let Late = 1.05;		// times the frame time: just over it (a little past, so the stamps' own jitter shows no yellow)
	let Lagging = 1.2;		// 20% over it (Ken)
	let Top = 3;			// times the frame time a dot at the strip's top took, or more
	let Wide = 96, High = 12;	// the strip, css px
	let Window = 120;		// frames the screen's frame time is found from
	let Shortest = 4;		// ms: a frame shorter is a burst, not the screen's time
	let Colours = { ok: 'rgba(200,200,200,0.55)', late: '#ffd23c', lagging: '#ff3b30' };

	class FrameLag {
		constructor() {
			let el = this.el = document.createElement('div');
			el.id = 'frameLag';
			this.textEl = document.createElement('span');
			this.canvas = document.createElement('canvas');
			let dpr = this.dpr = Math.max( 1, Math.round( window.devicePixelRatio || 1 ) );	// genuinely optional: a page with no ratio draws at 1
			this.canvas.width = Wide*dpr; this.canvas.height = High*dpr;
			this.canvas.style.width = Wide+'px'; this.canvas.style.height = High+'px';
			el.appendChild( this.textEl ); el.appendChild( this.canvas );
			document.body.appendChild( el );
			this.ctx = this.canvas.getContext('2d');
			if( !this.ctx ) throw new Error( 'FrameLag: no 2d context for its strip' );
			this.last = null;			// the last frame's stamp
			this.times = new Float32Array( Window );	// the last Window frames' lengths, ms
			this.n = 0;
			this.period = 1000/60;		// the screen's frame time, ms, till Window frames have found it
			this.worst = 0; this.since = null;	// the slowest frame since since (shown each second)
		}
		frame(stamp) {
			if( this.last === null ) { this.last = stamp; this.since = stamp; return; }
			let ms = stamp - this.last;
			this.last = stamp;
			this.times[ this.n++ % Window ] = ms;
			if( this.n % Window === 0 ) this.findPeriod();
			Perf.gap( ms, this.period, stamp );	// a big lag: the frames before it to the lag log (js/perf.js)
			let r = ms/this.period, kind = r > Lagging ? 'lagging' : r > Late ? 'late' : 'ok';
			// Scroll left a pixel, then the new dot at the right end.
			let c = this.ctx, d = this.dpr, h = High*d;
			c.globalCompositeOperation = 'copy';
			c.drawImage( this.canvas, -d, 0 );
			c.globalCompositeOperation = 'source-over';
			let up = Math.min( 1, Math.max( 0, ( r - 1 )/( Top - 1 ) ) ), size = kind == 'ok' ? d : 2*d;
			c.fillStyle = Colours[kind];
			c.fillRect( Wide*d - size, Math.round( ( h - size )*( 1 - up ) ), size, size );
			this.worst = Math.max( this.worst, ms );
			if( stamp - this.since >= 1000 ) {
				this.textEl.textContent = Math.round( this.worst )+' ms';
				this.textEl.style.color = Colours[ this.worst/this.period > Lagging ? 'lagging' : this.worst/this.period > Late ? 'late' : 'ok' ];
				this.worst = 0; this.since = stamp;
			}
		}
		// The screen's frame time: the shortest of the last Window frames that isn't a burst.
		findPeriod() {
			let least = Infinity;
			for( let i=0 ; i<Window ; ++i ) if( this.times[i] >= Shortest && this.times[i] < least ) least = this.times[i];
			if( least < Infinity ) this.period = least;
		}
	}

	return {
		FrameLag: FrameLag,
	};
});
