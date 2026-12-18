Module.add('reloadOnReturn',function() {

	// The game reloads itself, returned to, if its code changed meanwhile (Ken, 8 Dec 2026: "when I
	// return to the game I wanted to Auto reload if the source code is changed. reloading myself
	// manually is something I can easily forget"). As it loads it asks vox's server (tools/serve.py,
	// GET /version) for the newest change among its files; each time the page is shown again (another
	// app or tab left: visibilitychange), it asks again, and if that changed, it reloads, the game
	// saved as it goes (js/play.js saves on pagehide). Only on a return, never under one's fingers. A
	// change younger than Settle s may be half made (several files being edited): it waits till it's
	// that old, if the page is still shown then. The server unreached, it tries again (Retries), then says so on screen.
	//
	// Ken's game plays a published snapshot (Ken, 9 Dec 2026; tools/publish.sh, tools/serve.py): its
	// /version names the newest published, and a page of an older one moves to it (to /index.html,
	// which the server sends on to the newest), at once: a snapshot is whole, so nothing to settle.
	// A page of the working files (/dev/: Test Boxes) goes on as above, by their newest change.

	let Settle = 3;	// s a change must be old before it's loaded
	// s between tries when the server can't be reached (Ken, 13 Dec 2026: "handled a little more gracefully"): just woken,
	// a phone's network often fails the first fetch, and the server may be restarting. Unreached after all of them, the
	// game says so on screen, as a notice (say), and asks again at the next return; it plays on meanwhile, its code
	// all loaded. A server that answers wrongly is still a loud error: that's a bug, not a moment.
	let Retries = [ 2, 6 ];
	class Unreached extends Error {}

	class ReloadOnReturn {
		// say(text): shows a notice on screen (js/play.js, notice), for the server unreached.
		constructor(say) {
			if( typeof say != 'function' ) throw new Error( 'ReloadOnReturn: needs say(text), to tell the player when the server can\'t be reached' );
			this.say = say;
			this.loaded = null;		// the version the page loaded with (/version), once known
			this.timer = null;		// waiting for a change to settle (Settle)
			this.asking = false;	// trying the server (askPatiently)
			this.askPatiently().then( (v) => { if( v ) this.loaded = v.mode == 'published' ? v.mine : v.version; } );	// a snapshot's own, which may already be older than the newest
			document.addEventListener( 'visibilitychange', () => { if( document.visibilityState == 'visible' ) this.check(); } );
		}
		// /version from the server: published, { version: the newest snapshot, mode: 'published', mine };
		// the working files', { version, mode: 'dev', file (the newest), age (s since it changed) }. A loud error if it won't say.
		async ask() {
			let r;
			try { r = await fetch( 'version', { cache: 'no-store' } ); }
			catch( e ) { throw new Unreached( e.message ); }
			if( !r.ok ) throw new Error( 'ReloadOnReturn: /version answered '+r.status+': is this page served by tools/serve.py (bash tools/serve.sh)? Only it says the code\'s version' );
			let v = await r.json();
			if( typeof v.version != 'string' || ( v.mode == 'dev' ? typeof v.age != 'number' : v.mode != 'published' || typeof v.mine != 'string' ) ) throw new Error( 'ReloadOnReturn: /version said '+JSON.stringify( v )+', not { version, mode: dev, file, age } nor { version, mode: published, mine }' );
			return v;
		}
		// ask, tried again after each of Retries while the server can't be reached; still not, said on screen: null.
		async askPatiently() {
			if( this.asking ) return null;	// already trying
			this.asking = true;
			try {
				for( let k=0 ; ; ++k ) {
					try { return await this.ask(); }
					catch( e ) {
						if( !( e instanceof Unreached ) ) throw e;
						if( k == Retries.length ) {
							console.warn( 'ReloadOnReturn: vox\'s server didn\'t answer /version ('+e.message+') after '+( k+1 )+' tries' );
							this.say( 'Can\'t reach vox\'s server to check for new code (bash tools/serve.sh starts it). Playing on.' );
							return null;
						}
						await new Promise( (ok) => setTimeout( ok, Retries[k]*1000 ) );
					}
				}
			}
			finally { this.asking = false; }
		}
		async check() {
			if( this.timer ) return;	// already waiting on a change
			let v = await this.askPatiently();
			if( !v ) return;	// unreached: said; asked again at the next return
			if( this.loaded === null ) { this.loaded = v.mode == 'published' ? v.mine : v.version; if( v.mode != 'published' || v.version == v.mine ) return; }	// unreached as it loaded: known now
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
