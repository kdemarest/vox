Module.add('reloadOnReturn',function() {

	// The game reloads itself, returned to, if its code changed meanwhile (Ken, 8 Dec 2026: "when I
	// return to the game I wanted to Auto reload if the source code is changed. reloading myself
	// manually is something I can easily forget"). As it loads it asks vox's server (tools/serve.py,
	// GET /version) for the newest change among its files; each time the page is shown again (another
	// app or tab left: visibilitychange), it asks again, and if that changed, it reloads, the game
	// saved as it goes (js/play.js saves on pagehide). Only on a return, never under one's fingers. A
	// change younger than Settle s may be half made (several files being edited): it waits till it's
	// that old, if the page is still shown then. The server not answering says so, loudly, once a return.
	//
	// Ken's game plays a published snapshot (Ken, 9 Dec 2026; tools/publish.sh, tools/serve.py): its
	// /version names the newest published, and a page of an older one moves to it (to /index.html,
	// which the server sends on to the newest), at once: a snapshot is whole, so nothing to settle.
	// A page of the working files (/dev/: Test Boxes) goes on as above, by their newest change.

	let Settle = 3;	// s a change must be old before it's loaded

	class ReloadOnReturn {
		constructor() {
			this.loaded = null;		// the version the page loaded with (/version), once known
			this.timer = null;		// waiting for a change to settle (Settle)
			this.ask().then( (v) => { this.loaded = v.mode == 'published' ? v.mine : v.version; } );	// a snapshot's own, which may already be older than the newest
			document.addEventListener( 'visibilitychange', () => { if( document.visibilityState == 'visible' ) this.check(); } );
		}
		// /version from the server: published, { version: the newest snapshot, mode: 'published', mine };
		// the working files', { version, mode: 'dev', file (the newest), age (s since it changed) }. A loud error if it won't say.
		async ask() {
			let r;
			try { r = await fetch( 'version', { cache: 'no-store' } ); }
			catch( e ) { throw new Error( 'ReloadOnReturn: vox\'s server didn\'t answer /version ('+e.message+'), so the game can\'t tell if its code changed: start it with bash tools/serve.sh' ); }
			if( !r.ok ) throw new Error( 'ReloadOnReturn: /version answered '+r.status+': is this page served by tools/serve.py (bash tools/serve.sh)? Only it says the code\'s version' );
			let v = await r.json();
			if( typeof v.version != 'string' || ( v.mode == 'dev' ? typeof v.age != 'number' : v.mode != 'published' || typeof v.mine != 'string' ) ) throw new Error( 'ReloadOnReturn: /version said '+JSON.stringify( v )+', not { version, mode: dev, file, age } nor { version, mode: published, mine }' );
			return v;
		}
		async check() {
			if( this.loaded === null || this.timer ) return;	// still asking as it loaded; or already waiting on a change
			let v = await this.ask();
			if( v.version == this.loaded ) return;
			if( v.mode == 'published' ) {
				console.log( 'ReloadOnReturn: '+v.version+' published (this page plays '+v.mine+'); moving to it' );
				location.replace( '/index.html'+location.search );
				return;
			}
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
