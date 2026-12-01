Module.add('overview',function() {

	// The game's menu (☰, top left), and its Overview (Ken, 29 Nov 2026): the whole dungeon seen
	// from above with every room and hall cut in half (js/carve.js, cutAway), so one can see what
	// it looks like. Drag to move, pinch or the wheel to zoom, twist or ⟲ ⟳ to turn, ▲ ▼ to tilt.
	// Levels − and + hide the spaces above a level, and bring them back: a space under another is
	// otherwise hidden by the upper one's floor.
	// The cut-away world is built the first time it's opened, and kept; the game's world keeps its
	// chunks meanwhile (Renderer.setWorld), so going back is instant.

	let PanEven = 30;	// blocks away, closer than which a drag pans further than the finger (pan)
	let Bright = 11;	// the overview's least light level (0..15), so dark halls still show from above

	// Dungeons to look at, in the dropdown at the overview's top (Ken, 1 Dec 2026): a label and the
	// page's query; picking one loads it, opening in the overview (index.html, view=overview).
	let Looks = [
		{ label: 'crypt 9: ghouls patrolling halls near 5 bone piles', query: 'chasm=0&river=0&seed=9&plan=crypt' },
		{ label: 'crypt 2: 8 ghouls, 4 bone piles', query: 'chasm=0&river=0&seed=2&plan=crypt' },
		{ label: 'crypt 12: 7 rats', query: 'chasm=0&river=0&seed=12&plan=crypt' },
		{ label: 'cave 4: RV with its chest and teleporter', query: 'chasm=1&river=1&seed=4&plan=cave' },
		{ label: 'cistern 8: RV with its chest and teleporter', query: 'chasm=1&river=1&seed=8&plan=cistern' },
		{ label: 'crypt 4: no room for RV, a teleporter at the end', query: 'chasm=1&river=1&seed=4&plan=crypt' },
		{ label: 'sewer 8: no room for RV, a teleporter at the end', query: 'chasm=1&river=1&seed=8&plan=sewer' },
		{ label: 'crypt 1: chasm 7 high, a low roof', query: 'chasm=1&river=1&seed=1&plan=crypt' },
		{ label: 'sewer 1: chasm 10 high', query: 'chasm=1&river=1&seed=1&plan=sewer' },
		{ label: 'crypt 8: chasm 28 high, deep', query: 'chasm=1&river=1&seed=8&plan=crypt' },
		{ label: 'cistern 6: FAILS, a trap under the chasm\'s low roof', query: 'chasm=1&river=1&seed=6&plan=cistern' },
		{ label: 'sewer 5: FAILS, the walk never reaches RV', query: 'chasm=1&river=1&seed=5&plan=sewer' },
	];

	// The menu (Ken, 30 Nov 2026): its button (☰, or the pack's icon when playing, setIcon) opens
	// its first page, the pack (js/play.js) and Debug; the button again closes it, whatever page
	// it's on. Debug's page holds the debug actions (the overview, Go to theme >). A page is its
	// lines, made afresh each time it shows.
	class GameMenu {
		constructor() {
			let root = document.createElement('div');
			root.id = 'gameMenu';
			root.innerHTML = '<button id="gameMenuButton" aria-label="menu">☰</button><div id="gameMenuItems"></div>';
			document.body.appendChild(root);
			this.items = document.getElementById('gameMenuItems');
			this.button = document.getElementById('gameMenuButton');
			this.pages = { main: [] };
			this.page = null;		// the page showing
			this.onButton( this.button, () => this.isOpen() ? this.close() : this.show('main') );
		}
		isOpen() { return this.items.classList.contains('open'); }
		close() { this.items.classList.remove('open'); }
		// A tap, by touch or mouse, on el does fn; the touch's own click doesn't do it again.
		onButton(el,fn) {
			let go = (event) => { event.preventDefault(); event.stopPropagation(); fn(); };
			el.addEventListener( 'click', go );
			el.addEventListener( 'touchstart', go, { passive: false } );
		}
		lines(page) {
			if( !this.pages[page] ) throw new Error( 'GameMenu: no page '+page+' (add to it, or link to it, first)' );
			return this.pages[page];
		}
		// The button shows the image at url instead of ☰.
		setIcon(url) {
			this.button.textContent = '';
			this.button.classList.add('icon');
			this.button.style.backgroundImage = 'url('+url+')';
		}
		// Lines of text on page, from fn (asked each time the page shows; it returns the lines).
		text(page,fn) { this.lines(page).push( { text: fn } ); }
		// An element on page, from fn (asked each time the page shows; it returns the element).
		element(page,fn) { this.lines(page).push( { make: fn } ); }
		// An action on page; label may be a function, asked each time the page shows. The menu
		// closes when it's tapped.
		add(page,label,fn) { this.lines(page).push( { label: label, fn: fn } ); }
		// A page, empty, to add to (its first: a button shows it, or show).
		addPage(name) {
			if( this.pages[name] ) throw new Error( 'GameMenu: there is a page '+name+' already' );
			this.pages[name] = [];
		}
		// A button on page that shows page to (made empty here).
		link(page,label,to) {
			this.pages[to] = this.pages[to] || [];
			this.lines(page).push( { label: label, to: to } );
		}
		show(page) {
			let box = this.items;
			box.textContent = '';
			this.page = page;
			for( let line of this.lines(page) ) {
				if( line.make ) { box.appendChild( line.make() ); continue; }
				if( line.text ) {
					for( let t of line.text() ) {
						let el = document.createElement('div');
						el.className = 'stat';
						el.textContent = t;
						box.appendChild(el);
					}
					continue;
				}
				let el = document.createElement('button');
				el.textContent = typeof line.label == 'function' ? line.label() : line.label;
				this.onButton( el, () => {
					if( line.to ) { this.show(line.to); return; }
					this.close();
					line.fn();
				} );
				box.appendChild(el);
			}
			box.classList.add('open');
		}
	}

	class Overview {
		// render: the Renderer; world: the game's World; carving: the Carving it was built from;
		// player: whose place is marked.
		constructor(render,world,carving,player) {
			Object.assign( this, { render: render, world: world, carving: carving, player: player } );
			this.on = false;
			this.cutWorld = null;
			this.makeOverlay();
		}

		makeOverlay() {
			let root = this.root = document.createElement('div');
			root.id = 'overview';
			root.innerHTML =
				'<div id="overviewLabels"></div>' +
				'<select id="overviewLooks"><option value="">Look at…</option>' +
					Looks.map( l => '<option value="'+l.query+'">'+l.label+'</option>' ).join('') + '</select>' +
				'<div id="overviewBar">' +
					'<button data-do="back">Back</button>' +
					'<button data-do="left" aria-label="turn left">⟲</button>' +
					'<button data-do="right" aria-label="turn right">⟳</button>' +
					'<button data-do="up" aria-label="tilt up">▲</button>' +
					'<button data-do="down" aria-label="tilt down">▼</button>' +
					'<button data-do="in" aria-label="zoom in">+</button>' +
					'<button data-do="out" aria-label="zoom out">−</button>' +
					'<span id="overviewLevels"><button data-do="lower" aria-label="hide the top level">Levels −</button>' +
					'<span id="overviewLevel"></span>' +
					'<button data-do="higher" aria-label="show the next level up">+</button></span>' +
				'</div>';
			document.body.appendChild(root);
			this.labelsEl = root.querySelector('#overviewLabels');
			let looks = root.querySelector('#overviewLooks');
			for( let o of looks.options ) if( o.value && location.search.slice(1).startsWith(o.value+'&view') ) o.selected = true;
			looks.addEventListener( 'pointerdown', (event) => event.stopPropagation() );
			looks.addEventListener( 'change', () => { if( looks.value ) location.search = '?'+looks.value+'&view=overview'; } );
			let acts = {
				back:	() => this.close(),
				left:	() => { this.yaw -= Math.PI/4; },
				right:	() => { this.yaw += Math.PI/4; },
				up:		() => { this.pitch = Math.max( -Math.PI*0.49, this.pitch - Math.PI/18 ); },
				down:	() => { this.pitch = Math.min( -Math.PI*0.12, this.pitch + Math.PI/18 ); },
				in:		() => { this.zoom(1/1.25); },
				out:	() => { this.zoom(1.25); },
				lower:	() => { this.showTo( this.top - 1 ); },
				higher:	() => { this.showTo( this.top + 1 ); },
			};
			for( let b of root.querySelectorAll('#overviewBar button') ) {
				b.addEventListener( 'pointerdown', (event) => {
					event.preventDefault();
					event.stopPropagation();
					acts[b.dataset.do]();
				} );
			}
			// Drag, pinch and twist, by pointer events: a mouse and fingers alike.
			let pointers = {};
			let last = null;
			let gesture = () => {
				let ps = Object.values(pointers);
				if( ps.length == 1 ) return { x: ps[0].x, y: ps[0].y, n: 1 };
				let [a,b] = ps;
				return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, n: 2, span: Math.hypot(a.x-b.x, a.y-b.y), angle: Math.atan2(b.y-a.y, b.x-a.x) };
			};
			root.addEventListener( 'pointerdown', (event) => {
				if( event.target.tagName == 'BUTTON' ) return;
				root.setPointerCapture(event.pointerId);
				pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
				last = gesture();
			} );
			root.addEventListener( 'pointermove', (event) => {
				if( !pointers[event.pointerId] ) return;
				pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
				let now = gesture();
				if( last && now.n == last.n ) {
					this.pan( now.x - last.x, now.y - last.y );
					if( now.n == 2 ) {
						if( now.span > 10 && last.span > 10 ) this.zoom( last.span / now.span );
						this.yaw -= now.angle - last.angle;
					}
				}
				last = now;
			} );
			let up = (event) => {
				delete pointers[event.pointerId];
				last = Object.keys(pointers).length ? gesture() : null;
			};
			root.addEventListener( 'pointerup', up );
			root.addEventListener( 'pointercancel', up );
			root.addEventListener( 'wheel', (event) => {
				event.preventDefault();
				this.zoom( event.deltaY > 0 ? 1.15 : 1/1.15 );
			}, { passive: false } );
		}

		// In as close as a third of a block (Ken, 1 Dec 2026: "permit more zoom", twice; it was 4).
		zoom(f) {
			this.dist = Math.max( 0.3, Math.min( 2000, this.dist * f ) );
		}
		// Moves what's looked at with the drag: the ground follows the finger, zoomed out; zoomed in
		// (closer than PanEven) it moves further than the finger, as though from sqrt(dist*PanEven)
		// away (Ken, 1 Dec 2026: "pan faster when im zoomed in").
		pan(dx,dy) {
			let from = Math.max( this.dist, Math.sqrt( this.dist * PanEven ) );
			let scale = 1.15 * from / Math.max( 1, this.render.canvas.clientWidth );
			let s = Math.sin(this.yaw), c = Math.cos(this.yaw);
			// Right is (cos, -sin) of the yaw, ahead (sin, cos): a drag right moves the view left,
			// a drag down moves it ahead.
			this.target[0] += ( -c*dx + s*dy ) * scale;
			this.target[1] += (  s*dx + c*dy ) * scale;
		}

		// The cut-away world, built once: the carving's blocks less what the cut takes, lit by its
		// torches and never darker than Bright.
		buildCutWorld() {
			let t0 = performance.now();
			let w = new World();
			this.carving.toWorld( w, true, this.top );
			let n = w.sx*w.sy*w.sz;
			for( let level of w.light.level ) {
				for( let i=0 ; i<n ; ++i ) if( level[i] < Bright ) level[i] = Bright;
			}
			console.log( 'Overview: the cut-away world built in '+Math.round(performance.now()-t0)+' ms' );
			return w;
		}

		// Shows the spaces up to level top (from the lowest to all), rebuilding the cut-away world.
		showTo(top) {
			let [lo,hi] = this.carving.levels();
			top = Math.max( lo, Math.min( hi, top ) );
			if( top == this.top ) return;
			this.top = top;
			let old = this.cutWorld;
			this.cutWorld = this.buildCutWorld();
			this.render.setWorld( this.cutWorld, this.render.chunkSize );
			// The old world's chunks are drawn no more: free their buffers.
			let gl = this.render.gl;
			for( let chunk of old.renderChunks ) {
				if( chunk.bSolid ) gl.deleteBuffer( chunk.bSolid );
				if( chunk.bTrans ) gl.deleteBuffer( chunk.bTrans );
			}
			this.showLevel();
		}
		showLevel() {
			let hi = this.carving.levels()[1];
			document.getElementById('overviewLevel').textContent = this.top >= hi ? 'all' : 'to '+this.top;
		}

		open() {
			if( this.on ) return;
			if( !this.cutWorld ) {
				this.top = this.carving.levels()[1];	// all of it, at first
				this.cutWorld = this.buildCutWorld();
				let w = this.cutWorld;
				this.target = [ w.sx/2, w.sy/2, w.sz/2 ];
				this.yaw = this.player.body.yaw;
				this.pitch = -Math.PI*0.3;
				this.dist = Math.max( w.sx, w.sy ) * 1.1;
			}
			this.on = true;
			this.saved = { fog: this.render.fog, near: this.render.min, far: this.render.max };
			this.render.fog = { color: [ 0.06, 0.07, 0.09 ], near: 4000, far: 5000 };
			this.render.setPerspective( this.render.fov, 0.05, 5000 );	// near enough for zooming right in
			this.render.setWorld( this.cutWorld, this.render.chunkSize );
			this.root.style.display = 'block';
			document.body.classList.add('inOverview');
			this.showLevel();
			this.makeLabels();
		}

		close() {
			if( !this.on ) return;
			this.on = false;
			this.render.fog = this.saved.fog;
			this.render.setPerspective( this.render.fov, this.saved.near, this.saved.far );
			this.render.setWorld( this.world, this.render.chunkSize );
			this.root.style.display = 'none';
			document.body.classList.remove('inOverview');
		}

		toggle() {
			if( this.on ) this.close(); else this.open();
		}

		// A label over each room, the dressing's markers, and one where the player is.
		makeLabels() {
			this.labelsEl.innerHTML = '';
			this.labels = [];
			let c = this.carving;
			let story = c.story;
			for( let id in c.layout.rooms ) {
				let room = c.layout.rooms[id];
				let beat = room.beat;
				let at = c.worldPos( c.standIn(room) );
				let name = beat.role=='entry' ? 'start' : beat.role=='climax' ? 'climax' : beat.role=='spurEnd' ? 'spur end' : beat.difficulty;
				this.addLabel( id+' '+name, [ at[0]+0.5, at[1]+0.5, at[2]+3 ], 'room', room.z0 );
			}
			// The dressing's markers (js/dress.js; js/carve.js, markers): what will act once the game
			// has monsters, traps and loot; small, so the rooms' names stay readable.
			let Mark = { monster: () => '☠', boss: (m) => '☠ '+m.text, loot: (m) => '◆ '+m.text, trap: (m) => '⚠ '+m.text, sleeper: () => '⚰' };
			for( let m of c.markers() ) {
				if( !Mark[m.kind] ) throw new Error( 'Overview: no mark for a marker of kind '+m.kind+' (js/overview.js, Mark)' );
				this.addLabel( Mark[m.kind](m), c.worldPos(m.at), 'mark '+m.kind, m.level );
			}
			// The river's end, RV, and its way back, HR (js/river.js), where the walk check goes to them.
			for( let w of ( c.river && c.river.waypoints ) || [] ) {
				let at = c.worldPos( w.at );
				this.addLabel( w.what, [ at[0]+0.5, at[1]+0.5, at[2]+2 ], 'room', Math.floor( w.at[2] / 3 ) );
			}
			// The walk check's problems, each a red ✕ where it is (Ken, 1 Dec 2026), the first 200.
			for( let p of ( c.problemAt || [] ).slice( 0, 200 ) ) {
				let at = c.worldPos( p.at );
				this.addLabel( '✕', [ at[0]+0.5, at[1]+0.5, at[2]+0.5 ], 'problem', Math.floor( p.at[2] / 3 ) ).el.title = p.what;
			}
			let p = this.player.body.pos;
			this.you = this.addLabel( 'you', [ p.x, p.y, p.z+2 ], 'you', Math.floor( (p.z + c.grid.z0) / 3 ) );
			this.story = story;
		}
		addLabel(text,pos,kind,level) {
			let el = document.createElement('div');
			el.className = 'overviewLabel '+kind;
			el.textContent = text;
			this.labelsEl.appendChild(el);
			let label = { el: el, pos: pos, level: level };
			this.labels.push(label);
			return label;
		}

		// Each frame while open: the camera, then the labels where the camera sees them.
		frame() {
			let f = [ Math.sin(this.yaw)*Math.cos(this.pitch), Math.cos(this.yaw)*Math.cos(this.pitch), Math.sin(this.pitch) ];
			let eye = [ this.target[0] - f[0]*this.dist, this.target[1] - f[1]*this.dist, this.target[2] - f[2]*this.dist ];
			this.render.setCamera( eye, [ this.pitch, this.yaw, 0 ] );
			let m = mat4.create();
			mat4.multiply( this.render.projMatrix, this.render.viewMatrix, m );
			let w = this.render.canvas.clientWidth, h = this.render.canvas.clientHeight;
			let v = [0,0,0,1];
			for( let label of this.labels ) {
				v[0] = label.pos[0]; v[1] = label.pos[1]; v[2] = label.pos[2]; v[3] = 1;
				let out = mat4.multiplyVec4( m, v, [0,0,0,0] );
				if( out[3] <= 0 || label.level > this.top ) { label.el.style.display = 'none'; continue; }
				label.el.style.display = 'block';
				label.el.style.left = ( (out[0]/out[3] + 1) / 2 * w ) + 'px';
				label.el.style.top  = ( (1 - out[1]/out[3]) / 2 * h ) + 'px';
			}
		}
	}

	return {
		GameMenu: GameMenu,
		Overview: Overview,
	};
});
