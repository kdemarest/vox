Module.add('settings',function() {

	// The pack's settings (its gear, js/play.js; Ken, 30 Nov 2026): brightness, fog and water fog, each kept
	// in the browser's storage (SettingsKey) and shown on the menu's settings page.

	let SettingsKey = 'vox.settings';
	let Sliders = {
		brightness: { label: 'Brightness', min: 1, max: 4, step: 0.1, places: 1 },	// Renderer.brightness: 1 as the flood lights it
		fog:        { label: 'Fog (blocks)', min: 5, max: 80, step: 1, places: 0 },	// Renderer.fog.far: where the fog hides everything
		waterFog:   { label: 'Water fog (blocks)', min: 2, max: 40, step: 1, places: 0 },	// Renderer.waterFog.far: the same, under water
	};

	class Settings {
		// render: the Renderer, which they act on; menu: the GameMenu, whose page 'settings' they fill.
		constructor(render,menu) {
			this.render = render;
			this.values = { brightness: render.brightness, fog: render.fog.far, waterFog: render.waterFog.far };	// the defaults: the renderer's own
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
		}
		save() {
			try { window.localStorage.setItem( SettingsKey, JSON.stringify(this.values) ); }
			catch( e ) { window.voxShowError( 'Saving the settings failed: '+e.message ); }
		}
		apply() {
			this.render.brightness = this.values.brightness;
			this.render.fog.far = this.values.fog;
			this.render.waterFog.far = this.values.waterFog;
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
			return root;
		}
	}

	return {
		Settings: Settings,
	};
});
