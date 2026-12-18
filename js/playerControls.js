Module.add( 'playerControls', ()=> {

	class PlayerControls extends Controls {
		// onTap(x,y): a click on the world, at the screen's middle (the pointer is locked); onPress(x,y,consumed), the left
		// button going down there: a long press beginning (js/play.js, pressWorld), its handle or null (js/controls.js).
		constructor(canvas,player,onTap,onPress) {
			super(canvas,player);
			if( typeof onTap != 'function' ) throw new Error( 'PlayerControls: needs onTap, what a click on the world does (index.html)' );
			if( typeof onPress != 'function' ) throw new Error( 'PlayerControls: needs onPress, what a long press on the world does (index.html)' );

			this.suppressContextMenu();
			this.addListener();
			// The pointer locks on the first click on the canvas (Controls.addListener); a page
			// may not lock it unasked, and a phone's WebView refuses it outright.

			this.keyDef['Tab'] = (target,value) => {
				if( !value ) return;
				if( this.isPointerLocked ) {
					this.pointerUnlock();
				}
				else {
					this.pointerLock();
				}
			}
			this.keyDef['g'] = this.keyDef['G'] =	(target,value) => { if( value ) target.collide = !target.collide; }
			this.keyDef['r'] = this.keyDef['R'] =	(target,value) => { target.up = value; }
			this.keyDef['f'] = this.keyDef['F'] =	(target,value) => { target.up = -value; }

			this.keyDef['w'] = this.keyDef['W'] =	(target,value) => { target.forward = value; }
			this.keyDef['s'] = this.keyDef['S'] =	(target,value) => { target.forward = -value; }
			this.keyDef['a'] = this.keyDef['A'] =	(target,value) => { target.sideways = value; }
			this.keyDef['d'] = this.keyDef['D'] =	(target,value) => { target.sideways = -value; }
			this.keyDef['c'] = this.keyDef['C'] =	(target,value) => {
				if( value ) {
					if( target.crawl && !target.mayExitCrawl() ) {
						return;
					}

					if( target.crouch ) { target.crawl = true; target.crouch = false; }
					else { target.crawl = false; target.crouch = true; }
				}
			}
			this.keyDef[' '] = (target,value) => {
				//console.log('space pressed='+value);
				if( value ) {
					if( target.crawl && !target.mayExitCrawl() ) {
						return;
					}

					target.crouch = false;
					target.crawl = false;
					target.jump = true;
				}
			}
			this.keyDef['Shift'] = (target,value) => {
				if( !target.sprint && target.crouch ) {
					target.crouch = false;
				}
				if( !target.sprint && target.crawl ) {
					if( !target.mayExitCrawl() ) {
						return;
					}
					target.crawl = false;
				}
				target.sprint = target.crouch || target.crawl ? false : !!value;
			}

			this.keyDef['Ctrl-r'] = (target,value,event) => {
				return false;
			}

			this.mouseDef.move = (target,dx,dy) => {
				target.addYaw(dx);
				target.addPitch(-dy);
			}
			// A click is a tap on the world at the screen's middle (js/play.js); the old vox's
			// breaking and placing of blocks is gone (Ken, 30 Nov 2026).
			this.mouseDef.click = (target,rmb) => {
				if( !rmb ) onTap( canvas.clientWidth/2, canvas.clientHeight/2 );
			}
			this.mouseDef.press = (target,consumed) => onPress( canvas.clientWidth/2, canvas.clientHeight/2, consumed );

		}
	}

	return {
		PlayerControls: PlayerControls
	}

});
