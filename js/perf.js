Module.add('perf',function() {

	// The performance log, and the lag log written from it (Ken, 9 Dec 2026: "when big lag is detected, we flag
	// appropriate parts of the performance log for write to a lag log, so we can look at it later. we might need
	// to go through a few iterations of improving our performance tracking to pin down hotspots, and that is OK").
	//
	// The performance log: each animation frame's record, the last Kept of them in a ring: how long the frame's
	// own work took (the tick: index.html), and within it each section's time (wall ms: js/time.js), as the code
	// marks them (Perf.start, Perf.stop round a section; nested ones are parts of the one round them, named
	// with a dot: "step.monsters"); and its counts (Perf.count: chunks redrawn, monsters stepping...); and the
	// JavaScript heap's size, where the browser tells it (a drop is a garbage collection).
	//
	// Big lag (Big: a frame took Big times the screen's frame time, and BigMs or more: js/frameLag.js finds the
	// frame time) flags the frames before it, Before of them: the gap a frame's stamp shows is the work of the
	// frame before it (and whatever ran between: a garbage collection, the GPU, the browser), so the last record
	// is the culprit's, and those before it say what led there. Each flagged, with the game's state then (where
	// one is, how fast the game goes) and the long tasks the browser saw meanwhile (over 50 ms, its own count:
	// PerformanceObserver), goes into the lag log: sent every SendEvery seconds to the vox server (tools/serve.py,
	// POST /lag), which appends each to logs/lag.jsonl, one JSON line each, kept out of git. tools/lag.js reads
	// it: each lag, and which sections the lag frames spent their time in.
	//
	// What the records tell, and what they can't yet: a frame whose work is short but whose gap is long lagged
	// outside the game's JavaScript (the GPU drawing what was sent, a garbage collection the heap shows, the
	// browser); then the next iteration marks finer, or asks the GPU (a timer query, where WebGL has one).
	//
	//   Perf.section(name)		a section's number, once, at a module's load (allocation-free after)
	//   Perf.start(s), Perf.stop(s)	round a section's work, each frame it runs (adds up if it runs twice)
	//   Perf.count(s,n)		a count this frame (sections and counts share numbers; a count adds up)
	//   Perf.frameStart()		the tick's start (index.html)
	//   Perf.frameEnd()			its end: the record kept
	//   Perf.gap(ms,period,stamp)	the gap the frame stamp shows (js/frameLag.js): big, the frames before it flagged
	//   Perf.state = () => ({...})	what's worth knowing of the game when it lags (index.html sets it)

	let Kept = 240;			// frames kept in the ring
	let Before = 8;			// frames flagged before a big lag, the culprit last
	let Big = 4;			// times the frame time: a big lag
	let BigMs = 40;			// ms at least: a big lag (on a 120 a second screen, 4 frame times is 33 ms)
	let Most = 48;			// sections and counts at most
	let SendEvery = 5;		// seconds between sends to the server
	let PerSend = 20;		// lags sent at most at a time; past it, the rest are counted, not sent

	let names = [];
	let ring = new Float64Array( Kept*Most );		// each frame's sections' ms and counts
	let work = new Float64Array( Kept );			// each frame's whole work, ms
	let heap = new Float64Array( Kept );			// the JS heap after it, MB (0: the browser doesn't say)
	let started = new Float64Array( Most );			// a section's start, ms, while it runs (0: not running)
	let frames = 0, cur = 0, frameT0 = 0;
	let pending = [], dropped = 0, lastSent = 0, sending = false;
	let longTasks = [];		// the browser's long tasks since the last lag: { at, ms, name }

	let now = () => performance.now();	// wall time, ms (js/time.js, wallTime, in ms): what work takes

	let Perf = {
		state: null,
		section(name) {
			let i = names.indexOf( name );
			if( i >= 0 ) return i;
			if( names.length >= Most ) throw new Error( 'Perf.section: '+name+' is one past Most ('+Most+') sections and counts (js/perf.js): raise Most' );
			names.push( name );
			return names.length-1;
		},
		start(s) { started[s] = now(); },
		stop(s) {
			if( !started[s] ) throw new Error( 'Perf.stop: '+names[s]+' stopped without starting (js/perf.js): a Perf.start before it' );
			ring[ cur*Most + s ] += now() - started[s];
			started[s] = 0;
		},
		count(s,n) { ring[ cur*Most + s ] += n; },
		frameStart() {
			cur = frames % Kept;
			ring.fill( 0, cur*Most, cur*Most + Most );
			frameT0 = now();
		},
		frameEnd() {
			work[cur] = now() - frameT0;
			let m = performance.memory;	// genuinely optional: only Chromium's browsers tell the heap
			heap[cur] = m ? m.usedJSHeapSize/1048576 : 0;
			frames += 1;
		},
		gap(ms,period,stamp) {
			if( pending.length && stamp/1000 - lastSent >= SendEvery ) Perf.send( stamp );
			if( ms < Big*period || ms < BigMs || frames < 2 ) return;
			if( pending.length >= PerSend ) { dropped += 1; return; }
			let list = [];
			for( let k=Math.min( Before, frames ) ; k>=1 ; --k ) {
				let f = ( frames - k ) % Kept, rec = { work: round( work[f] ), heap: round( heap[f] ), ms: {}, n: {} };
				for( let s=0 ; s<names.length ; ++s ) {
					let v = ring[ f*Most + s ];
					if( !v ) continue;
					if( names[s][0] == '#' ) rec.n[ names[s].slice(1) ] = v;
					else rec.ms[ names[s] ] = round( v );
				}
				list.push( rec );
			}
			let culprit = list[ list.length-1 ];
			pending.push( { at: new Date().toISOString(), gap: round( ms ), period: round( period ), outside: round( Math.max( 0, ms - period - culprit.work ) ),	// past the frame it should have taken, what the game's work doesn't account for
				state: Perf.state ? Perf.state() : null, longTasks: longTasks.splice( 0 ), frames: list } );	// state genuinely optional: a page with no game (the Wright's) has none
		},
		// The lags flagged, to the server (tools/serve.py, POST /lag); refused, said loudly.
		send(stamp) {
			if( sending || !pending.length ) return;
			lastSent = stamp/1000;
			let body = JSON.stringify( { lags: pending.splice( 0 ), dropped: dropped } );
			dropped = 0; sending = true;
			fetch( '/lag', { method: 'POST', body: body } )
				.then( res => { if( !res.ok ) console.error( 'Perf.send: the server refused the lag log ('+res.status+'); is it tools/serve.py, restarted since 9 Dec 2026 (tools/serve.sh stop, then tools/serve.sh)?' ); } )
				.catch( e => console.error( 'Perf.send: the lag log could not be sent to the vox server: '+e.message ) )
				.finally( () => { sending = false; } );
		},
		names: names,
	};
	let round = (v) => Math.round( v*10 )/10;

	// The browser's long tasks (its own measure, 50 ms or more, whatever ran them): kept till a lag takes them.
	if( typeof PerformanceObserver != 'undefined' && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.includes( 'longtask' ) ) {	// genuinely optional: Node and some browsers have none
		new PerformanceObserver( list => {
			for( let e of list.getEntries() ) {
				if( longTasks.length >= 20 ) longTasks.shift();
				longTasks.push( { ms: round( e.duration ), name: e.name } );
			}
		} ).observe( { entryTypes: [ 'longtask' ] } );
	}

	return {
		Perf: Perf,
	};
});
