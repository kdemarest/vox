Module.add('overview',function() {

	// The game's menu (☰, top left), and its Overview (Ken, 29 Nov 2026): the whole dungeon seen
	// from above with every room and hall cut in half (js/carve.js, cutAway), so one can see what
	// it looks like. Drag to move, pinch or the wheel to zoom, twist to turn. Its only button is
	// Back (Ken, 2 Dec 2026: "all those buttons on the overview, except Back, I never use"): the
	// buttons to turn, tilt, zoom and show levels went, and the dropdown of dungeons moved to the
	// top of the menu's first page, the pack (looksElement).
	// The cut-away world is built the first time it's opened, and kept; the game's world keeps its
	// chunks meanwhile (Renderer.setWorld), so going back is instant.

	let PanEven = 30;	// blocks away, closer than which a drag pans further than the finger (pan)
	let Bright = 11;	// the overview's least light level (0..15), so dark halls still show from above

	// Dungeons to look at, in the dropdown at the top of the menu's first page, the pack (Ken, 1 Dec
	// 2026; moved there from the overview's top, Ken, 2 Dec 2026: "move the drop-down to pick
	// dungeons to the top of the pack menu, for ease of use"): a label and the page's query; picking
	// one loads it, opening in the overview (index.html, view=overview). Only what's new (Ken, 6 Dec
	// 2026: "trim the overly large drop-down on the Pack screen to only new stuff"): the older entries
	// (the Massive, the pit, hall add-ons, towns, the chasm and the river, traps, obelisks, doors,
	// ladders, rough halls, the way home, low rooms, stairs, the older test boxes) are in git's
	// history (ce9c554, js/overview.js), and each test box still loads by its query (box=<name>).
	// The places are world blocks as a tap shows them; js/sights.js checks each against the world as
	// built, so a stale one says so. Entries that load a dungeon say chasm=0&river=0, so they open as
	// their labels say (tools/classical.js --plain --where finds the places).
	let Looks = [
		// The classical dress (js/classical.js; Ken, 6 Dec 2026: "build all c objects except hard ones"),
		// laid in crypts' and cisterns' worked rooms after everything else, never moving any of it.
		{ label: 'classical: crypt 4, R1 the guardroom: the Doric cornice where the moulding was, its frieze of triglyphs (41,57,19), the architrave under it (41,56,18), the base course at the walls\' foot (40,57,16); a pediment over the doorway from H0 (33,51,17), engaged half-columns (33,54,15), a vase in a corner (33,57,16), niches with urns (37,58,16), a coffered ceiling (41,57,22)', query: 'plan=crypt&seed=4&chasm=0&river=0' },
		{ label: 'classical: crypt 4, R2 the shrine, its mosaic floor: the crepidoma\'s steps round its dais (78,52,15), steles (75,57,15); herms either side of the doorway from SH0 into S0 (96,32,12); a keystone in an arch (97,38,14); balustrades along R4\'s ledge (125,58,19)', query: 'plan=crypt&seed=4&chasm=0&river=0' },
		{ label: 'classical halls and ceilings: crypt 4: H1\'s Doric cornice along its walls under the ceiling (44,52,18); the base course along H0 (25,53,18); a pediment over the doorway into R1, the hall\'s side (31,53,17); a coffered ceiling over H2 (84,51,19); R3\'s barrel vault coffered (92,55,19), R2\'s dome (69,53,22)', query: 'plan=crypt&seed=4&chasm=0&river=0' },
		{ label: 'caryatids: crypt 3, R2\'s eight columns, each the town\'s statue without its staff, a capital on her head, a pier above; a caryatid on her pedestal (43,67,15); no ladders on a classical theme\'s columns', query: 'plan=crypt&seed=3&chasm=0&river=0' },
		{ label: 'caryatids: cistern 2, R1\'s columns and more, 22 caryatids (52,57,15)', query: 'plan=cistern&seed=2&chasm=0&river=0' },
		{ label: 'test box: the classical pieces in a row: two orders of column, the caryatid, pilaster, half column, stele, herm, the three niches, two cornices, architrave, base course, vases, balustrade, crepidoma, a pediment over a doorway between aedicula strips, keystone, corbel, coffers', query: 'box=classical' },
		// The town's pieces (js/dataPieces.js; Ken, 5 Dec 2026: "town objects, any that seem easy").
		{ label: 'test box: the town\'s pieces: anvil, workbench, writing desk, jeweler\'s bench, bow rack, sickbed, easel, training dummy, brewing vat, well, statue, altar, fountain; the forge, bloomery and glass furnace; the spinning wheel, the peddler\'s wagon, the stage', query: 'box=town-pieces' },
		{ label: 'Town with teleporters: the home town (crypt 1), where a new game starts; six blue teleporters in stone frames round the main plaza P0, the crypt\'s and the sewer\'s on its south edge, the cistern\'s and the cave\'s north, the mines\' west, the Deep Halls\' east; near one, a notice says where it leads; step in, and you are in its dungeon, made then, the same one each time; the barracks b0 just west of the plaza, a smithy s0 (an anvil and a forge), a park K0 with a fountain', query: 'frame=town&seed=1&plan=crypt' },
		// The oil (js/oilLights.js, Carving.layOil; Ken, 6 Dec 2026: "torches are old news ... for light it is
		// the oil that is found everywhere"): its lights, its pools, and where the carving lays them.
		{ label: 'test box: the light\'s falloff: white lights of range 3, 7 and 15 in an unlit hall, as the curve has them, then at the lights\' gain at its most, then with the unlit black (Settings: Lights\' gain, Unlit)', query: 'box=light-falloff' },
		{ label: 'test box: the oil lights: candles, made fonts small, large and dry, vents amber, pale, blue and green, a pitch vent, floor vents, a standing bowl, glowing mushrooms, lanterns and a pan hung in mid air', query: 'box=oil-lights' },
		{ label: 'test box: the oils: pools of naphtha, water and pitch side by side, each glossy, burning naphtha and burning pitch; swim into each to see its fog', query: 'box=oil-pools' },
		{ label: 'oil lamps on a balcony: crypt 4, R4\'s balcony, a lamp over each end of its front, seen from R4\'s floor below (125,58,21 and 129,58,21); a lantern hung over R2 the shrine (75,51,18)', query: 'plan=crypt&seed=4&chasm=0&river=0' },
		{ label: 'green: cistern 1, a marsh-gas vent over the water (96,38,15); green gas lanterns hung in its rooms, S0 the shrine (139,22,21); green gas lamps either side of the door from H0 into R1, as the green fires flank a Valheim swamp crypt\'s gate (166,35,22 and 166,39,22)', query: 'plan=cistern&seed=1&chasm=0&river=0' },
		{ label: 'test box: the bees: wild hives hung from the ceiling (one block, three long), one on the wall floor to ceiling, a town\'s kept hive, and combs taken; the blue-striped bees, softball sized, round each', query: 'box=bees' },
		{ label: 'test box: a hive hidden in the rock: bees going in and out of a hole in the wall; tap the rock and it crumbles away to the hive behind', query: 'box=bee-hole' },
		{ label: 'bees: cave 1, its one wild hive, hidden in the rock of the mushroom garden R3: the bees\' hole (115,45,13), tap to crumble it to the hive, nine high', query: 'plan=cave&seed=1&chasm=0&river=0' },
		{ label: 'many hives: cave 141, one of the caves that roll many hives (one in fifty), nine: in the mushroom garden R3 one hidden in the rock, the bees\' hole (106,54,15), one on a wall floor to ceiling, nine high (104,65,13), two hung three long (98,60,19) and (110,62,19)', query: 'plan=cave&seed=141&chasm=0&river=0' },
		{ label: 'seeps: cave 1, burning pitch in H3\'s floor (85,51,11); naphtha in H4\'s (47,48,11); a green vent over the water (154,54,12)', query: 'plan=cave&seed=1&chasm=0&river=0' },
		{ label: 'the pit\'s shaft: crypt pit 3, a blue jet low in the shaft (60,83,15), pitch vents up it (60,82,29 and 47,64,38)', query: 'frame=pit&seed=3&plan=crypt' },
		// Mines' timbers, round since 6 Dec 2026 (js/dataBlocks.js, MineTrunkSection; Ken: "the plus shape just isnt working").
		{ label: 'Mines (js/organizeMine.js): 5, a working salt mine of three levels: the foreman beside the portcullis in the adit; talk to him and he raises it; landings with ladders down, pillared chambers, miners who bark', query: 'plan=mines&seed=5&state=working' },
		{ label: 'Mines: 3, an abandoned gold mine, its rooms on quartz veins with gold in them; vermin', query: 'plan=mines&seed=3&state=abandoned&purpose=gold' },
		{ label: 'Mines: 7, kobolds\' (tunnels three high) and 7 ancient (bored smooth, lined in polished stone)', query: 'plan=mines&seed=7&state=kobold' },
		{ label: 'Deep Halls (the old mines): round timbers: 1, H0 a drift from R0 down a stair to R1, with six timber sets, beam and wall posts; its door to H0 with see-through timbers either side (49,24,21 and 51,24,21)', query: 'plan=deephall&seed=1&chasm=0&river=0' },
	];

	// The dropdown of Looks, made afresh each time the menu's first page shows; the dungeon this
	// page is showing, if it's one of them, is picked in it.
	function looksElement() {
		let looks = document.createElement('select');
		looks.className = 'menuLooks';
		looks.innerHTML = '<option value="">Look at…</option>' +
			Looks.map( l => '<option value="'+l.query+'">'+l.label+'</option>' ).join('');
		for( let o of looks.options ) if( o.value && location.search.slice(1).startsWith(o.value+'&view') ) o.selected = true;
		// Its own taps: the pack's and the world's gestures never see them.
		looks.addEventListener( 'pointerdown', (event) => event.stopPropagation() );
		looks.addEventListener( 'touchstart', (event) => event.stopPropagation(), { passive: true } );
		looks.addEventListener( 'change', () => { if( looks.value ) location.search = '?'+looks.value+'&view=overview'; } );
		return looks;
	}

	// The menu (Ken, 30 Nov 2026): its button (☰, or the pack's icon when playing, setIcon) opens
	// its first page: the pack (js/play.js), then the debugging lines under it: the dropdown of
	// dungeons to look at (looks; looksElement; Ken, 2 Dec 2026), Places to see and Debug (Ken, 8 Dec
	// 2026: "below the natural game area are the various debugging buttons, look at, places to see,
	// and debug"), as index.html adds them; the button again closes it, whatever page it's on. Debug's
	// page holds the debug actions (the overview, Go to theme >). A page is its lines, made afresh each
	// time it shows; and a page may put buttons at the top, right of the menu's own, while it shows
	// (beside: the pack's settings).
	class GameMenu {
		constructor() {
			let root = document.createElement('div');
			root.id = 'gameMenu';
			root.innerHTML = '<div id="gameMenuTop"><button id="gameMenuButton" aria-label="menu">☰</button><div id="gameMenuBeside"></div></div><div id="gameMenuItems"></div>';
			document.body.appendChild(root);
			this.items = document.getElementById('gameMenuItems');
			this.button = document.getElementById('gameMenuButton');
			this.besideEl = document.getElementById('gameMenuBeside');
			this.pages = { main: [] };
			this.besides = {};		// by page: what makes the buttons it puts right of the menu's own, while it shows (beside)
			this.page = null;		// the page showing
			this.onButton( this.button, () => this.isOpen() ? this.close() : this.show('main') );
		}
		isOpen() { return this.items.classList.contains('open'); }
		close() { this.items.classList.remove('open'); this.besideEl.textContent = ''; }
		// The dropdown of dungeons to look at, a line on page (looksElement).
		looks(page) { this.element( page, looksElement ); }
		// A button, from fn (asked each time page shows; it returns the element), at the top right of
		// the menu's own while page shows.
		beside(page,fn) {
			this.lines( page );
			if( this.besides[page] ) throw new Error( 'GameMenu: page '+page+' has its buttons beside the menu\'s already' );
			this.besides[page] = fn;
		}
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
			this.besideEl.textContent = '';
			if( this.besides[page] ) this.besideEl.appendChild( this.besides[page]() );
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
				// Only Back (Ken, 2 Dec 2026: "all those buttons on the overview, except Back, I never
				// use"); the dropdown of dungeons is in the pack's page now (looksElement).
				'<div id="overviewBar">' +
					'<button data-do="back">Back</button>' +
				'</div>';
			document.body.appendChild(root);
			this.labelsEl = root.querySelector('#overviewLabels');
			let acts = {
				back:	() => this.close(),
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

		// Shows the spaces with floors up to top, in blocks (from the lowest to all), rebuilding the cut-away world.
		// No button calls it since Levels − and + went (Ken, 2 Dec 2026); the console can
		// (overview.showTo(n)).
		showTo(top) {
			let [lo,hi] = this.carving.floors();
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
		}

		open() {
			if( this.on ) return;
			if( !this.cutWorld ) {
				this.top = this.carving.floors()[1];	// all of it, at first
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
				this.addLabel( id+' '+name, [ at[0]+0.5, at[1]+0.5, at[2]+3 ], 'room', room.feet );
			}
			// The dressing's markers (js/dress.js; js/carve.js, markers): what will act once the game
			// has monsters, traps and loot; small, so the rooms' names stay readable.
			let Mark = { monster: () => '☠', boss: (m) => '☠ '+m.text, loot: (m) => '◆ '+m.text, trap: (m) => '⚠ '+m.text, sleeper: () => '⚰' };
			for( let m of c.markers() ) {
				if( !Mark[m.kind] ) throw new Error( 'Overview: no mark for a marker of kind '+m.kind+' (js/overview.js, Mark)' );
				this.addLabel( Mark[m.kind](m), c.worldPos(m.at), 'mark '+m.kind, m.floor );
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
			this.you = this.addLabel( 'you', [ p.x, p.y, p.z+2 ], 'you', Math.floor( p.z + c.grid.z0 ) );
			this.story = story;
		}
		addLabel(text,pos,kind,floor) {
			let el = document.createElement('div');
			el.className = 'overviewLabel '+kind;
			el.textContent = text;
			this.labelsEl.appendChild(el);
			let label = { el: el, pos: pos, floor: floor };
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
				if( out[3] <= 0 || label.floor > this.top ) { label.el.style.display = 'none'; continue; }
				label.el.style.display = 'block';
				label.el.style.left = ( (out[0]/out[3] + 1) / 2 * w ) + 'px';
				label.el.style.top  = ( (1 - out[1]/out[3]) / 2 * h ) + 'px';
			}
		}
	}

	return {
		GameMenu: GameMenu,
		Looks: Looks,	// js/sights.js puts the spots the loaded one's label names first in Places to see
		Overview: Overview,
	};
});
