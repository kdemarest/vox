Module.add('reloadOnReturn',function() {

	// The game reloads itself, returned to, if its code changed meanwhile (Ken, 8 Dec 2026: "when I
	// return to the game I wanted to Auto reload if the source code is changed. reloading myself
	// manually is something I can easily forget"). As it loads it asks vox's server (tools/serve.py,
	// GET /version) for the newest change among its files; each time the page is shown again (another
	// app or tab left: visibilitychange), it asks again, and if that changed, it reloads, the game
	// saved as it goes (js/play.js saves on pagehide). Only on a return, never under one's fingers. A
	// change younger than Settle s may be half made (several files being edited): it waits till it's
	// that old, if the page is still shown then. The server not answering says so, loudly, once a return.

	let Settle = 3;	// s a change must be old before it's loaded

	class ReloadOnReturn {
		constructor() {
			this.loaded = null;		// the version the page loaded with (/version), once known
			this.timer = null;		// waiting for a change to settle (Settle)
			this.ask().then( (v) => { this.loaded = v.version; } );
			document.addEventListener( 'visibilitychange', () => { if( document.visibilityState == 'visible' ) this.check(); } );
		}
		// /version from the server: { version, file (the newest), age (s since it changed) }; a loud error if it won't say.
		async ask() {
			let r;
			try { r = await fetch( 'version', { cache: 'no-store' } ); }
			catch( e ) { throw new Error( 'ReloadOnReturn: vox\'s server didn\'t answer /version ('+e.message+'), so the game can\'t tell if its code changed: start it with bash tools/serve.sh' ); }
			if( !r.ok ) throw new Error( 'ReloadOnReturn: /version answered '+r.status+': is this page served by tools/serve.py (bash tools/serve.sh)? Only it says the code\'s version' );
			let v = await r.json();
			if( typeof v.version != 'string' || typeof v.age != 'number' ) throw new Error( 'ReloadOnReturn: /version said '+JSON.stringify( v )+', not { version, file, age }' );
			return v;
		}
		async check() {
			if( this.loaded === null || this.timer ) return;	// still asking as it loaded; or already waiting on a change
			let v = await this.ask();
			if( v.version == this.loaded ) return;
			if( v.age < Settle ) {		// being changed now: once it's settled, if still shown
				this.timer = setTimeout( () => { this.timer = null; if( document.visibilityState == 'visible' ) this.check(); }, ( Settle - v.age )*1000 + 200 );
				return;
			}
			console.log( 'ReloadOnReturn: '+v.file+' changed; reloading' );
			location.reload();
		}
	}

	return {
		ReloadOnReturn: ReloadOnReturn,
	};
});
