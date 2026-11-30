Module.add('touchControls',function() {

	// Touch controls for phones (Ken, 29 Nov 2026), beside the keyboard and mouse ones:
	// the left half of the screen is a movement stick (touch, then drag), the right half looks
	// around (drag), and buttons at the lower right jump, toggle flying, and go down.
	// While flying, Jump rises and Down sinks; while walking, Down crouches.

	class TouchControls {
		constructor(canvas,body) {
			console.assert( canvas && body );
			this.canvas = canvas;
			this.body = body;
			this.stick = null;		// { id, x0, y0 }
			this.look = null;		// { id, x, y }
			this.stickRadius = 60;
			this.lookScale = 0.45;	// addYaw/addPitch units per CSS pixel
			this.makeOverlay();
			this.listen();
			this.fullScreenInLandscape();
		}

		// Turned on its side, the phone plays full screen (Ken, 30 Nov 2026); turned back upright, it
		// leaves full screen if this put it there. A browser enters full screen only in answer to a
		// touch, never to a turn, so it happens on the first touch after the turn: a touchend, the
		// touch event browsers count as one. If the browser can't or won't, it says so once per turn.
		fullScreenInLandscape() {
			let landscape = window.matchMedia( '(orientation: landscape)' );
			this.fullScreenTried = false;	// tried since the last turn: a refusal isn't retried each touch
			this.fullScreenOurs = false;	// full screen because of this, so turning upright leaves it
			landscape.addEventListener( 'change', () => {
				this.fullScreenTried = false;
				if( !landscape.matches && this.fullScreenOurs && document.fullscreenElement ) {
					this.fullScreenOurs = false;
					document.exitFullscreen().catch( (e) => window.voxShowError( 'Leaving full screen failed: '+e.message ) );
				}
			} );
			// The capture phase, since the buttons stop their touches from going on.
			window.addEventListener( 'touchend', () => {
				if( !landscape.matches || document.fullscreenElement || this.fullScreenTried ) return;
				this.fullScreenTried = true;
				if( !document.fullscreenEnabled ) {
					window.voxShowError( 'This browser won\'t let the page go full screen (document.fullscreenEnabled is false): an app\'s web view must allow it (WebChromeClient.onShowCustomView), or open vox in Chrome.' );
					return;
				}
				document.documentElement.requestFullscreen( { navigationUI: 'hide' } )
					.then( () => { this.fullScreenOurs = true; } )
					.catch( (e) => window.voxShowError( 'Going full screen failed: '+e.message ) );
			}, true );
		}

		makeOverlay() {
			let root = document.createElement('div');
			root.id = 'touchControls';
			root.innerHTML =
				'<div id="touchStick"><div id="touchKnob"></div></div>' +
				'<div id="touchButtons">' +
					'<button id="touchFly">Fly</button>' +
					'<button id="touchDown">Down</button>' +
					'<button id="touchJump">Jump</button>' +
				'</div>';
			document.body.appendChild(root);
			this.stickEl = document.getElementById('touchStick');
			this.knobEl  = document.getElementById('touchKnob');
			this.flyEl   = document.getElementById('touchFly');
			this.hold( document.getElementById('touchJump'),
				() => { if( this.body.collide === false ) this.body.up = 1; else this.body.jump = true; },
				() => { this.body.up = 0; } );
			this.hold( document.getElementById('touchDown'),
				() => { if( this.body.collide === false ) this.body.up = -1; else this.body.crouch = true; },
				() => { this.body.up = 0; this.body.crouch = false; } );
			this.flyEl.addEventListener('touchstart', (event) => {
				event.preventDefault();
				event.stopPropagation();
				this.body.collide = this.body.collide === false;
				this.body.velocity.z = 0;
				this.showFly();
			}, { passive: false });
			this.showFly();
		}

		showFly() {
			this.flyEl.classList.toggle( 'on', this.body.collide === false );
		}

		hold(el,downFn,upFn) {
			el.addEventListener('touchstart', (event) => { event.preventDefault(); event.stopPropagation(); downFn(); }, { passive: false });
			el.addEventListener('touchend',   (event) => { event.preventDefault(); event.stopPropagation(); upFn(); }, { passive: false });
			el.addEventListener('touchcancel',(event) => { upFn(); });
		}

		listen() {
			let c = this.canvas;
			c.addEventListener('touchstart', (event) => {
				event.preventDefault();		// no synthetic click: a tap must not break a block
				for( let t of event.changedTouches ) {
					if( t.clientX < window.innerWidth/2 && !this.stick ) {
						this.stick = { id: t.identifier, x0: t.clientX, y0: t.clientY };
						this.stickEl.style.display = 'block';
						this.stickEl.style.left = (t.clientX - this.stickRadius) + 'px';
						this.stickEl.style.top  = (t.clientY - this.stickRadius) + 'px';
						this.moveKnob(0,0);
					}
					else if( !this.look ) {
						this.look = { id: t.identifier, x: t.clientX, y: t.clientY };
					}
				}
			}, { passive: false });

			c.addEventListener('touchmove', (event) => {
				event.preventDefault();
				for( let t of event.changedTouches ) {
					if( this.stick && t.identifier == this.stick.id ) {
						let dx = t.clientX - this.stick.x0;
						let dy = t.clientY - this.stick.y0;
						let len = Math.sqrt(dx*dx+dy*dy);
						if( len > this.stickRadius ) {
							dx *= this.stickRadius/len;
							dy *= this.stickRadius/len;
						}
						this.moveKnob(dx,dy);
						this.body.forward  = -dy / this.stickRadius;
						this.body.sideways = -dx / this.stickRadius;
						this.body.sprint   = len > this.stickRadius * 1.6;
					}
					if( this.look && t.identifier == this.look.id ) {
						this.body.addYaw( (t.clientX - this.look.x) * this.lookScale );
						this.body.addPitch( -(t.clientY - this.look.y) * this.lookScale );
						this.look.x = t.clientX;
						this.look.y = t.clientY;
					}
				}
			}, { passive: false });

			let end = (event) => {
				for( let t of event.changedTouches ) {
					if( this.stick && t.identifier == this.stick.id ) {
						this.stick = null;
						this.stickEl.style.display = 'none';
						this.body.forward = 0;
						this.body.sideways = 0;
						this.body.sprint = false;
					}
					if( this.look && t.identifier == this.look.id ) {
						this.look = null;
					}
				}
			};
			c.addEventListener('touchend', end);
			c.addEventListener('touchcancel', end);
		}

		moveKnob(dx,dy) {
			this.knobEl.style.transform = 'translate('+dx+'px,'+dy+'px)';
		}
	}

	return {
		TouchControls: TouchControls
	}
});
