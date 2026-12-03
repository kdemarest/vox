Module.add('touchControls',function() {

	// Touch controls for phones (Ken, 29 Nov 2026), beside the keyboard and mouse ones:
	// the left half of the screen is a movement stick (touch, then drag), the right half looks
	// around (drag), and a button at the lower right changes how one stands. A tap on either
	// half (a short touch that barely moves) is a tap on the world (js/play.js, Play.tap): taking,
	// or a leap, which is the jump (Ken, 30 Nov 2026: the Jump button is gone). In Use mode with
	// bone meal held, no touch moves or looks, on either half (Ken, 2 Dec 2026, w3: "let's just
	// make look and move not happen when drawing. if you put bone meal in Use mode, you can draw,
	// and must leave use mode to look and move"): a touch is the pen's (js/floorPaint.js), and
	// moved past TapSlop it draws wherever it's on a floor or wall in reach; one that doesn't is
	// still a tap, which grows moss or leaves a dot of chalk (js/play.js, use). Leaving Use mode, or running out of bone meal, gives looking and moving back.
	//
	// The posture button (Ken, 30 Nov 2026: "fly button can be removed. down button turns into a
	// down arrow for crouch, modal. then down arrow with two heads, one midpoint on the line, for
	// crawl, and then an up arrow for stand"): each tap takes the next posture and keeps it, and
	// the button shows what the next tap does. Crawling where there's no room to stand, it crouches
	// if there's room for that, and flashes red if there's none.

	// The posture button's icons, by what a tap does next: a line with an arrowhead at its foot; the
	// same with a second head half way down; a line with its head at the top.
	let PostureIcons = {
		crouch: '<path d="M12 3v18M5 14l7 7 7-7"/>',
		crawl:  '<path d="M12 3v18M5 14l7 7 7-7M5 5l7 7 7-7"/>',
		stand:  '<path d="M12 21V3M5 10l7-7 7 7"/>',
	};

	let TapSlop = 12;		// px a touch may move and still be a tap
	let TapTime = 350;		// ms a tap may last

	class TouchControls {
		// onTap(x,y): a tap on the world at x,y (CSS px), a touch that barely moved and was short.
		// pen: what draws on floors and walls (js/floorPaint.js: press, drag, release), or null where
		// nothing can be drawn (the Wright's dungeon, which has no Play).
		constructor(canvas,body,onTap,pen) {
			console.assert( canvas && body );
			if( typeof onTap != 'function' ) throw new Error( 'TouchControls: needs onTap, what a tap on the world does (index.html)' );
			this.canvas = canvas;
			this.body = body;
			this.onTap = onTap;
			if( pen === undefined ) throw new Error( 'TouchControls: needs pen, what draws on the floor (js/floorPaint.js), or null for none (index.html)' );
			this.pen = pen;
			this.penId = null;		// the touch that's the pen's, if one is
			this.taps = {};			// each touch that may yet be a tap, by its id: { x, y, t }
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
					'<button id="touchPosture"><svg viewBox="0 0 24 24"></svg></button>' +
				'</div>';
			document.body.appendChild(root);
			this.stickEl = document.getElementById('touchStick');
			this.knobEl  = document.getElementById('touchKnob');
			this.postureEl = document.getElementById('touchPosture');
			this.postureShown = null;
			this.postureEl.addEventListener('touchstart', (event) => {
				event.preventDefault();
				event.stopPropagation();
				this.nextPosture();
			}, { passive: false });
			this.frame();
		}

		// What a tap on the posture button does next, from how the body stands now.
		postureNext() {
			let b = this.body;
			return b.crawl ? 'stand' : b.crouch ? 'crawl' : 'crouch';
		}
		nextPosture() {
			let b = this.body, next = this.postureNext();
			if( next == 'stand' ) {
				// Out of a crawl: standing if there's room, else crouching if there's room for that.
				let fits = b.fitAt( b.pos.x, b.pos.y, b.pos.z );
				if( fits === null || fits == 'crawl' ) {
					this.postureEl.animate( [ { background: 'rgba(230,40,40,0.8)' }, { background: '' } ], 400 );
					return;
				}
				next = fits == 'stand' ? 'stand' : 'crouch';
			}
			b.crouch = next == 'crouch';
			b.crawl = next == 'crawl';
			if( b.crouch || b.crawl ) b.sprint = false;
			this.frame();
		}
		// Each frame (index.html): the button's icon, if the body's posture changed (climbing over a
		// wall's top crouches it, for one). And if Use mode with bone meal came on while a finger
		// moved or looked (the other tapped the hand), it stops moving and looking.
		frame() {
			if( ( this.stick || this.look ) && this.penOn() ) {
				if( this.stick ) this.endStick();
				this.look = null;
			}
			let next = this.postureNext();
			if( next == this.postureShown ) return;
			this.postureShown = next;
			this.postureEl.firstChild.innerHTML = PostureIcons[next];
			this.postureEl.title = next;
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
					this.taps[t.identifier] = { x: t.clientX, y: t.clientY, t: performance.now() };
					if( this.penOn() ) {
						// The pen's, if it has no touch yet (one line at a time); a second may only tap.
						if( this.penId === null && this.pen.press( t.clientX, t.clientY ) ) this.penId = t.identifier;
					}
					else if( t.clientX < window.innerWidth/2 && !this.stick ) {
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
					let tap = this.taps[t.identifier];
					if( tap && Math.hypot( t.clientX-tap.x, t.clientY-tap.y ) > TapSlop ) delete this.taps[t.identifier];
					// The pen's touch draws once it's moved past a tap's slop (its tap is gone).
					if( t.identifier === this.penId && !this.taps[t.identifier] ) this.pen.drag( t.clientX, t.clientY );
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
					let tap = this.taps[t.identifier];
					delete this.taps[t.identifier];
					if( tap && event.type == 'touchend' && performance.now() - tap.t < TapTime ) this.onTap( tap.x, tap.y );
					if( t.identifier === this.penId ) {
						this.penId = null;
						this.pen.release();
					}
					if( this.stick && t.identifier == this.stick.id ) this.endStick();
					if( this.look && t.identifier == this.look.id ) {
						this.look = null;
					}
				}
			};
			c.addEventListener('touchend', end);
			c.addEventListener('touchcancel', end);
		}

		endStick() {
			this.stick = null;
			this.stickEl.style.display = 'none';
			this.body.forward = 0;
			this.body.sideways = 0;
			this.body.sprint = false;
		}
		// Whether the pen has every touch: Use mode with bone meal held (js/floorPaint.js, active).
		penOn() {
			return this.pen !== null && this.pen.active();
		}

		moveKnob(dx,dy) {
			this.knobEl.style.transform = 'translate('+dx+'px,'+dy+'px)';
		}
	}

	return {
		TouchControls: TouchControls
	}
});
