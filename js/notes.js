Module.add('notes',function() {

	// Notes (Ken, 13 Dec 2026: "in the vox app, bottom left, make a Notes button. I can tap it at any time and then record
	// a note like for example 'give the stalagmite a better mesh'. and then I can come back in here and say check notes,
	// and AI will follow up on it. the note is saved with some context including the dungeon the location what I was
	// looking at, probably what I was carrying and what monsters were in the room").
	//
	// The button, at the bottom left, takes what the game is at once (context, below) and a shot of the screen (the
	// next frame drawn: frame), then opens a box to write the note in (the phone's keyboard can speak it). Saved, it
	// goes to the vox server (tools/serve.py, POST /note), which appends it to notes/notes.jsonl and the shot to
	// notes/shots/<id>.jpg, in the repo. `node tools/notes.js` lists the open ones for Claude (vox/CLAUDE.md, "check notes").
	// A note that can't be saved says so on screen and keeps its words in the box: never lost quietly.

	let NearEntities = 16;	// m: the entities round one a note lists (with whether each is in one's room)
	let LookFar = 40;		// m: how far the look's ray goes (Play.tapName's)
	let ShotWidth = 960;	// px: the shot scaled to at most this wide, to keep the repo small
	let ShotQuality = 0.75;

	class Notes {
		constructor(play,render) {
			Object.assign( this, { play: play, render: render, pending: null, wantShot: false } );
			let b = this.button = document.createElement('button');
			b.id = 'notesButton';
			b.textContent = 'Notes';
			let open = (e) => { e.preventDefault(); e.stopPropagation(); this.open(); };
			b.addEventListener( 'click', open );
			b.addEventListener( 'touchstart', open, { passive: false } );
			document.body.appendChild( b );
			let p = this.panel = document.createElement('div');
			p.id = 'notesPanel';
			p.innerHTML = '<div id="notesTitle">A note for Claude</div><textarea id="notesText" placeholder="What should change? (the keyboard\'s mic can speak it)"></textarea>'+
				'<div id="notesWhere"></div><div id="notesButtons"><button id="notesCancel">Cancel</button><button id="notesSave">Save</button></div>';
			document.body.appendChild( p );
			this.text = p.querySelector('#notesText');
			this.where = p.querySelector('#notesWhere');
			// Nothing typed or tapped here reaches the game's controls.
			for( let ev of [ 'keydown', 'keyup', 'keypress' ] ) this.text.addEventListener( ev, (e) => e.stopPropagation() );
			for( let ev of [ 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click' ] ) p.addEventListener( ev, (e) => e.stopPropagation() );
			p.querySelector('#notesCancel').addEventListener( 'click', () => this.close() );
			p.querySelector('#notesSave').addEventListener( 'click', () => this.save() );
		}
		// The button tapped: what the game is at now, the next frame's shot, and the box to write in.
		open() {
			if( this.pending ) return;	// already open
			this.pending = { context: this.context(), shot: null };
			this.wantShot = true;
			let c = this.pending.context;
			this.where.textContent = c.area.name+', '+c.where.room+'; looking at '+c.lookingAt.what;
			this.panel.classList.add('show');
			if( document.pointerLockElement ) document.exitPointerLock();
			this.text.focus();
		}
		close() {
			this.pending = null;
			this.wantShot = false;
			this.text.value = '';
			this.panel.classList.remove('show');
		}
		// Right after a frame draws (index.html, drawGame), while the canvas holds it: the shot an open note asked for.
		frame() {
			if( !this.wantShot ) return;
			this.wantShot = false;
			if( !this.pending ) return;	// cancelled before a frame drew
			let src = this.render.canvas, k = Math.min( 1, ShotWidth / src.width ), c = document.createElement('canvas');
			c.width = Math.round( src.width*k ); c.height = Math.round( src.height*k );
			c.getContext('2d').drawImage( src, 0, 0, c.width, c.height );
			this.pending.shot = c.toDataURL( 'image/jpeg', ShotQuality );
		}
		save() {
			let words = this.text.value.trim();
			if( !words ) { this.play.notice( 'The note is empty: write something, or Cancel' ); return; }
			let p = this.pending;
			let body = JSON.stringify( { text: words, context: p.context, shot: p.shot } );
			fetch( '/note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body } )
				.then( res => res.ok ? res.json() : res.text().then( t => { throw new Error( 'the server answered '+res.status+': '+t.slice( 0, 200 ) ); } ) )
				.then( r => { this.close(); this.play.notice( 'Note '+r.id+' saved: say "check notes" to Claude' ); } )
				.catch( e => {
					// Kept open with its words, to try again: the server may be an old one (restart it: bash tools/serve.sh stop, then bash tools/serve.sh).
					console.error( 'Notes.save: '+e.message );
					this.play.notice( 'The note was NOT saved ('+e.message+'). Its words are kept: try Save again' );
				} );
		}
		// What the game is at now: when, which code, the area and where in it, what one looks at and carries, one's
		// health, and the entities near (each with whether it's in one's room).
		context() {
			let play = this.play, b = play.body, c = play.carving, g = c.grid, a = window.areas ? areas.current : null;
			let grid = (x,y,z) => [ Math.floor(x) + g.x0, Math.floor(y) + g.y0, Math.floor(z) + g.z0 ];	// world to the carving's blocks (Carving.worldPos's inverse)
			let roomOf = (x,y,z) => c.whose( ...grid(x,y,z) );
			let snap = /\/v\/([0-9]{8}-[0-9]{6})\//.exec( location.pathname );
			let spec = a ? a.spec : null;
			let room = roomOf( b.pos.x, b.pos.y, b.pos.z );
			let near = !play.entities ? [] : play.entities.list.filter( m => !m.dead ).map( m => {
				let d = Math.hypot( m.body.pos.x - b.pos.x, m.body.pos.y - b.pos.y, m.body.pos.z - b.pos.z );
				return { kind: m.kind, name: m.name || null, mode: m.mode, doing: m.doing ? m.doing.activity : null, distance: Math.round( d*10 )/10, sameRoom: roomOf( m.body.pos.x, m.body.pos.y, m.body.pos.z ) == room, angry: !!m.angry };
			} ).filter( m => m.distance <= NearEntities ).sort( (p,q) => p.distance - q.distance );
			let thing = (t) => t ? { name: t.name, count: t.count } : null;
			return {
				at: new Date().toISOString(),
				gameTime: clock.text(),
				code: snap ? 'published '+snap[1] : 'dev',
				page: location.pathname + location.search,
				area: { name: a ? a.name : 'the page\'s own', spec: spec, address: spec ? areaQuery( spec ) : null },
				where: { world: [ b.pos.x, b.pos.y, b.pos.z ].map( v => Math.round( v*100 )/100 ), block: grid( b.pos.x, b.pos.y, b.pos.z ), room: room,
					facing: { yaw: Math.round( b.yaw*1000 )/1000, pitch: Math.round( b.pitch*1000 )/1000 }, posture: b.crawl ? 'crawling' : b.crouch ? 'crouching' : 'standing' },
				lookingAt: this.look(),
				carrying: { hand: thing( play.held ), pack: play.slots.map( thing ).filter( t => t ) },
				hp: play.hp,
				entitiesNear: near,
			};
		}
		// What the screen's middle looks at, as a tap there would name it (Play.tapName): an entity, a thing, the
		// sun, or a block, with its block coordinates and distance.
		look() {
			let play = this.play, cv = this.render.canvas;
			let [o,d] = play.rayAt( cv.clientWidth/2, cv.clientHeight/2 );
			let hit = castTap( play.world, o, d, LookFar ), time = gameTime();
			let near = play.thingOnRay( o, d, hit ? hit.t : LookFar, time );
			let sunT = play.sunOnRay( o, d, near ? near.t : hit ? hit.t : LookFar );
			let m = play.entities ? play.entities.onRay( o, d, hit ? hit.t : LookFar ) : null;
			let g = play.carving.grid;
			if( m ) return { what: m.m.name ? m.m.name+' the '+m.m.kind : m.m.kind, entity: m.m.kind, distance: Math.round( m.t*10 )/10 };
			if( near ) return { what: near.thing.name+( near.thing.count > 1 ? ' ×'+near.thing.count : '' ), thing: near.thing.name, distance: Math.round( near.t*10 )/10 };
			if( sunT !== null ) return { what: 'the '+play.sun.model, distance: Math.round( sunT*10 )/10 };
			if( hit ) return { what: hit.block.id, block: hit.block.id, world: [ hit.x, hit.y, hit.z ], carving: [ hit.x + g.x0, hit.y + g.y0, hit.z + g.z0 ], room: play.carving.whose( hit.x + g.x0, hit.y + g.y0, hit.z + g.z0 ), distance: Math.round( hit.t*10 )/10 };
			return { what: 'nothing within '+LookFar+' m' };
		}
	}

	return { Notes: Notes };
});
