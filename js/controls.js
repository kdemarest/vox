Module.add('controls',function(){

let HoldTime = 1000;	// ms the left button rests held to be a long hold (mouseDef.hold), as a touch's (js/touchControls.js, HoldTime)

class Controls {
	constructor(canvas,target) {
		console.assert(canvas);
		console.assert(target);
		this.target = target;
		this.canvas = canvas;
		this.pointerLockElement = null;
		this.keyDef = {};
		this.mouseDef = {};
		this.mouseScaleX = 0.2;
		this.mouseScaleY = 0.2;
	}
	get supportsPointerLock() {
		return 'pointerLockElement' in document || 'mozPointerLockElement' in document || 'webkitPointerLockElement' in document;
	}
	get isPointerLocked() {
		return document.pointerLockElement === this.pointerLockElement ||
			document.mozPointerLockElement === this.pointerLockElement ||
			document.webkitPointerLockElement === this.pointerLockElement;
	}
	pointerLock(element=this.canvas) {
		this.pointerLockElement = element;
		element.requestPointerLock = element.requestPointerLock ||
			element.mozRequestPointerLock ||
			element.webkitRequestPointerLock;
		let p = element.requestPointerLock();
		if( p && p.catch ) {
			p.catch( e => console.warn( 'Pointer lock refused (mouse look needs it): '+e.message ) );
		}
	}
	pointerUnlock(element=this.canvas) {
		document.exitPointerLock();
	}
	pointerTrack(event) {
		let dx = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
			let dy = event.movementY || event.mozMovementY || event.webkitMovementY || 0;
			return [dx*this.mouseScaleX,dy*this.mouseScaleX];
		}
		sendKey(key,value) {
		if( !this.keyLookup.includes(event.key) ) {
			return;
		}
		this.target.keyHash[key] = value;
	}
	suppressContextMenu() {
		window.addEventListener("contextmenu", (event) => {
			event.preventDefault();
			event.stopPropagation();
			return false;
		}, true);
	}
	addListener(element=this.canvas) {
		let onKeyDown = (event)=>{
			if( event.key == 'Control' ) return;
			let key = (event.ctrlKey ? 'Ctrl-' : '') + event.key;
			if( this.keyDef[key] ) {
				let preventDefault = this.keyDef[key](this.target,1,event);
				if( preventDefault !== false ) {
					event.preventDefault();
				}
			}
		}
		let onKeyUp = (event)=>{
			if( event.key == 'Control' ) return;
			let key = (event.ctrlKey ? 'Ctrl-' : '') + event.key;
			if( this.keyDef[key] ) {
				let preventDefault = this.keyDef[key](this.target,0,event);
				if( preventDefault !== false ) {
					event.preventDefault();
				}
			}
		}
		window.addEventListener('keydown',onKeyDown);
		window.addEventListener('keyup',onKeyUp);
		element.addEventListener('mousemove',(event)=>{
			if( !this.isPointerLocked ) {
				return;
			}
			let [dx,dy] = this.pointerTrack(event);
			if( this.mouseDef.move && (dx||dy) ) {
				this.mouseDef.move(this.target,dx,dy);
			}
		});
		// The left button held HoldTime, the pointer locked, is a long hold (mouseDef.hold), and that press no click:
		// a mouse's long press (Ken, 14 Dec 2026: "turning world lights on and off is now a long press, one second
		// should do it"). mouseDef.hold genuinely optional: a Controls with none has no long hold.
		let press = null;
		element.addEventListener('mousedown',(event)=>{
			if( !this.isPointerLocked || event.button !== 0 || !this.mouseDef.hold ) return;
			let p = press = { held: false };
			setTimeout( () => { if( press === p ) { p.held = true; this.mouseDef.hold(this.target); } }, HoldTime );
		});
		element.addEventListener('mouseup',()=>{ if( press && !press.held ) press = null; });
		element.addEventListener('click',(event)=>{
			if( !this.isPointerLocked ) {
				this.pointerLock();
			}
			else if( press && press.held ) press = null;	// a long hold, done as it passed
			else 
			{
				this.mouseDef.click(this.target,event.which == 3);
			}
		});
		return this;
	}
}

return {
	Controls: Controls
}
});
