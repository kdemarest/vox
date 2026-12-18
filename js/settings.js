Module.add('settings',function() {

	// The pack's settings (its gear, js/play.js; Ken, 30 Nov 2026): brightness, fog, water fog and
	// relief, and how one climbs, each kept in the browser's storage (SettingsKey) and shown on the
	// menu's settings page, and New game last on it.

	let SettingsKey = 'vox.settings';
	let Sliders = {
		brightness: { label: 'Brightness', min: 1, max: 4, step: 0.1, places: 1 },	// Renderer.brightness: 1 as the flood lights it
		fog:        { label: 'Fog (blocks)', min: 5, max: 80, step: 1, places: 0 },	// Renderer.fog.far: where the fog hides everything
		waterFog:   { label: 'Water fog (blocks)', min: 2, max: 40, step: 1, places: 0 },	// Renderer.waterFog.far: the same, under water
		naphthaFog: { label: 'Naphtha fog (blocks)', min: 1, max: 12, step: 0.5, places: 1 },	// Renderer.fluidFogs.naphtha.far: in naphtha (Ken, 6 Dec 2026: 3)
		pitchFog:   { label: 'Pitch fog (blocks)', min: 0.5, max: 6, step: 0.5, places: 1 },	// Renderer.fluidFogs.pitch.far: in pitch (Ken: 1)
		lightGain:  { label: 'Lights\' gain', min: 1, max: LightGainMost, step: 0.05, places: 2 },	// Renderer.lightGain: 1 as the curve has it; at most, a range 3 light's middle full (Ken, 7 Dec 2026)
		unlit:      { label: 'Unlit', min: 0, max: 0.5, step: 0.01, places: 2 },	// Renderer.unlit: how unlit stone shows, of full; 0.35 as the curve has it, 0 black (Ken, 7 Dec 2026)
		relief:     { label: 'Relief', min: 0, max: 2, step: 0.05, places: 2 },	// Renderer.relief: how much the normal maps show (Ken, 2 Dec 2026: "make a Settings slider, and I can mess with it")
		entitySpeed: { label: 'Entity speed', min: 0.01, max: 1, step: 0.01, places: 2 },	// EntitySpeed.scale (js/entities.js): every entity's, times its kind's (Ken, 7 Dec 2026: 0.3, "a settings scalar lets that vary from 0.01 to 1.00")
	};
	// Settings of a few values, each a dropdown: the values' names, as stored, and what each shows.
	let Choices = {
		// Body.climbByPush: which way forward climbs (Ken, 2 Dec 2026: "don't lose the old climb code.
		// I'm very uncertain about the new way. I will test."); by push first, for him to test.
		climb: { label: 'Climb', options: { push: 'by push', look: 'by look' } },
		// Body.climbByTap: how a climb starts (Ken, 2 Dec 2026: "let's make climbing so that the player
		// has to tap a climbable wall block ... leave the old way in as an option just in case"): by
		// a tap on the wall (or a jump or leap arriving at it), or the old way, walking or pushing
		// into it as well.
		climbStart: { label: 'Climb starts', options: { tap: 'by a tap', walk: 'Walking Into' } },
	};

	class Settings {
		// render: the Renderer, and body: the player's Body, which they act on; menu: the GameMenu,
		// whose page 'settings' they fill.
		constructor(render,menu,body) {
			if( !body ) throw new Error( 'Settings: needs the player\'s body, which Climb sets (index.html)' );
			this.render = render;
			this.body = body;
			this.values = { brightness: render.brightness, fog: render.fog.far, waterFog: render.waterFog.far, naphthaFog: render.fluidFogs.naphtha.far, pitchFog: render.fluidFogs.pitch.far, lightGain: render.lightGain, unlit: render.unlit, relief: render.relief, entitySpeed: EntitySpeed.scale };	// the defaults: the renderer's own
			this.values.climb = 'push';	// not the body's own (by look, which an entity's keeps): Ken tests by push first
			this.values.climbStart = 'tap';	// not the body's own either (the old way, which an entity's keeps)
			this.load();
			this.apply();
			menu.addPage( 'settings' );
			menu.element( 'settings', () => this.element() );
		}
		// A setting not saved (none yet, or one added since) keeps its default.
		load() {
			let text;
			try { text = window.localStorage.getItem(SettingsKey); }
			catch( e ) { window.voxShowError( 'Settings won\'t be kept: the browser\'s storage refused ('+e.message+')' ); return; }
			if( text === null ) return;
			let saved = JSON.parse(text);
			for( let k in this.values ) if( saved[k] !== undefined ) this.values[k] = saved[k];
			for( let k in Choices ) {
				if( !(this.values[k] in Choices[k].options) ) throw new Error( 'Settings: '+k+' is \''+this.values[k]+'\' in the browser\'s storage ('+SettingsKey+'), none of '+Object.keys(Choices[k].options).join(', ') );
			}
		}
		save() {
			try { window.localStorage.setItem( SettingsKey, JSON.stringify(this.values) ); }
			catch( e ) { window.voxShowError( 'Saving the settings failed: '+e.message ); }
		}
		apply() {
			this.render.brightness = this.values.brightness;
			this.render.fog.far = this.values.fog;
			this.render.waterFog.far = this.values.waterFog;
			this.render.fluidFogs.naphtha.far = this.values.naphthaFog;
			this.render.fluidFogs.pitch.far = this.values.pitchFog;
			this.render.lightGain = this.values.lightGain;
			this.render.unlit = this.values.unlit;
			this.render.relief = this.values.relief;
			EntitySpeed.scale = this.values.entitySpeed;
			this.body.climbByPush = this.values.climb == 'push';
			this.body.climbByTap = this.values.climbStart == 'tap';
		}
		element() {
			let root = document.createElement('div');
			root.className = 'settings';
			for( let k in Sliders ) {
				let s = Sliders[k];
				let row = document.createElement('label');
				row.innerHTML = '<span></span><b></b><input type="range">';
				let [name,value,input] = row.children;
				name.textContent = s.label;
				Object.assign( input, { min: s.min, max: s.max, step: s.step, value: this.values[k] } );
				value.textContent = (+this.values[k]).toFixed(s.places);
				input.addEventListener( 'input', () => {
					this.values[k] = +input.value;
					value.textContent = this.values[k].toFixed(s.places);
					this.apply();
					this.save();
				} );
				root.appendChild(row);
			}
			for( let k in Choices ) {
				let c = Choices[k];
				let row = document.createElement('label');
				row.innerHTML = '<span></span><b></b><select></select>';
				let [name,,select] = row.children;
				name.textContent = c.label;
				for( let v in c.options ) select.appendChild( new Option( c.options[v], v, false, v == this.values[k] ) );
				select.addEventListener( 'change', () => {
					this.values[k] = select.value;
					this.apply();
					this.save();
				} );
				root.appendChild(row);
			}
			root.appendChild( this.newGameElement() );
			return root;
		}
		// New game, last on the page (Ken, 18 Dec 2026: "a New Game button in an appropriate place").
		// The first tap only asks, the second within 4 s throws the saved game away: it opens index.html's
		// ?newgame, which forgets it (Play.forget) and begins in the home town. Its own click, not the
		// menu's touchstart, so a drag that scrolls the menu never presses it.
		newGameElement() {
			let button = document.createElement('button');
			button.className = 'newGame';
			let idle = () => { button.textContent = 'New game'; button.classList.remove('asking'); };
			let timer = null;
			idle();
			button.addEventListener( 'click', (event) => {
				event.preventDefault(); event.stopPropagation();
				if( !button.classList.contains('asking') ) {
					button.textContent = 'Tap again: this game is lost';
					button.classList.add('asking');
					timer = setTimeout( idle, 4000 );	// UI, wall time
					return;
				}
				clearTimeout( timer );
				location.href = location.pathname+'?newgame';	// pagehide saves this game first; ?newgame then forgets it
			} );
			return button;
		}
	}

	return {
		Settings: Settings,
	};
});
