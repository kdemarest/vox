Module.add('walkTest',function() {

	// Walks the dungeon end to end the way a player would (Ken, 29 Nov 2026: the path must be
	// walkable). First it finds the route: a breadth-first search over the cells a body can stand
	// in, stepping up at most one block and dropping any height. Then it walks that route with the
	// body's own physics, only steering (yaw, forward, jump), and reports where it got stuck.
	// From the console: await new WalkTest(player.body).run()   (tools/walk.js runs it in Ocular)
	// or, through the layers' waypoints: await new WalkTest(player.body).run({ through: [...] })

	class WalkTest {
		constructor(body) {
			console.assert( body && body.world );
			this.body  = body;
			this.world = body.world;
		}
		// A plain door, shut, is no wall: one can always open it, and the walk does, as it reaches it (run).
		solid(x,y,z) {
			let b = this.world.getBlock(x,y,z);
			return !b.passable && !b.isFluid && !b.plain;
		}
		// Open over solid, a block: the body crouches or crawls in low room (as js/carve.js, rests;
		// Ken, 2 Dec 2026: "w9 yes").
		standable(x,y,z) {
			return !this.solid(x,y,z) && this.solid(x,y,z-1);
		}
		climbable(x,y,z) {
			return !!this.world.getBlock(x,y,z).climbable;
		}
		key(x,y,z) {
			return x+','+y+','+z;
		}
		// As the carving's check (js/carve.js, steps): walking, and climbing climbable rock: up a
		// block while it goes on, over its top onto a place to stand; hanging in mid air, one only
		// climbs, or drops down the column.
		neighbours(x,y,z) {
			let out = [];
			// A ladder or vine (BlockData climbIn), as the carving's: up its column a block, along it,
			// and over its top onto a place to stand on any side.
			let way = this.world.getBlock(x,y,z).climbIn;
			if( way ) {
				if( !this.solid(x,y,z+1) ) out.push([x,y,z+1]);
				for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) if( this.world.getBlock(x+dx,y+dy,z).climbIn === way ) out.push([x+dx,y+dy,z]);
			}
			else if( this.world.getBlock(x,y,z-1).climbIn && !this.solid(x,y,z) ) {
				for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) if( this.standable(x+dx,y+dy,z) ) out.push([x+dx,y+dy,z]);
			}
			for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) {
				if( !this.climbable(x+dx,y+dy,z) ) continue;
				if( !this.solid(x,y,z+1) && this.climbable(x+dx,y+dy,z+1) ) out.push([x,y,z+1]);
				else if( !this.solid(x,y,z+1) && this.standable(x+dx,y+dy,z+1) ) out.push([x+dx,y+dy,z+1]);
			}
			if( !this.standable(x,y,z) ) {
				for( let nz=z-1 ; nz>=z-12 ; --nz ) {
					if( this.solid(x,y,nz) ) break;
					if( this.standable(x,y,nz) ) { out.push([x,y,nz]); break; }
				}
				return out;
			}
			for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) {
				let nx = x+dx, ny = y+dy;
				// up one: needs a block of headroom over where we are, to crawl onto it
				if( this.standable(nx,ny,z+1) && !this.solid(x,y,z+1) ) {
					out.push([nx,ny,z+1]);
					continue;
				}
				// level, or a drop of any height down a clear column
				for( let nz=z ; nz>=z-12 ; --nz ) {
					if( this.solid(nx,ny,nz) ) break;
					if( this.standable(nx,ny,nz) ) {
						out.push([nx,ny,nz]);
						break;
					}
				}
			}
			return out;
		}
		// The route through each of points in turn ([x,y,z] cells one can stand in), from the body:
		// the shortest walk to each, joined.
		routeThrough(points) {
			let p = this.body.pos;
			let from = [Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)];
			let path = [from];
			for( let goal of points ) {
				if( !this.standable(...goal) ) throw new Error( 'WalkTest: waypoint '+goal.join(',')+' is not a place to stand' );
				let goalKey = this.key(...goal);
				let parent = { [this.key(...from)]: null };
				let queue = [from], head = 0;
				while( head < queue.length && !(goalKey in parent) ) {
					let c = queue[head++];
					for( let n of this.neighbours(...c) ) {
						let k = this.key(...n);
						if( k in parent ) continue;
						parent[k] = c;
						queue.push(n);
					}
				}
				if( !(goalKey in parent) ) throw new Error( 'WalkTest: no walk from '+from.join(',')+' to waypoint '+goal.join(',') );
				let leg = [];
				for( let c=goal ; c && this.key(...c) != this.key(...from) ; c=parent[this.key(...c)] ) leg.unshift(c);
				path.push(...leg);
				from = goal;
			}
			return { reachable: null, path: path };
		}
		// Every standable cell reachable from the body, and the route to the farthest of them.
		route() {
			let p = this.body.pos;
			let start = [Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)];
			if( !this.standable(...start) ) {
				throw new Error( 'WalkTest: the body is not standing in a standable cell at '+start.join(',') );
			}
			// Plain objects, from when Flogue's global Map (js/map.js, since removed) hid JavaScript's.
			let parent = { [this.key(...start)]: null };
			let dist = { [this.key(...start)]: 0 };
			let count = 1;
			let queue = [start];
			let far = start;
			while( queue.length ) {
				let c = queue.shift();
				let d = dist[this.key(...c)];
				if( d > dist[this.key(...far)] ) far = c;
				for( let n of this.neighbours(...c) ) {
					let k = this.key(...n);
					if( k in parent ) continue;
					parent[k] = c;
					dist[k] = d+1;
					count += 1;
					queue.push(n);
				}
			}
			let path = [];
			for( let c=far ; c ; c=parent[this.key(...c)] ) path.unshift(c);
			return { reachable: count, path: path };
		}
		// The open space around the body (6-connected), the cells in it one can stand in, which of
		// those walking reaches, and where walking stops: each unreached standable cell beside a
		// reached one, with the rise. A flood that runs past the dungeon's box is a leak in its seal.
		survey(box) {
			let p = this.body.pos;
			let start = [Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)];
			let open = { [start.join()]: 1 };
			let queue = [start];
			let leak = null;
			let volume = 0;
			while( queue.length ) {
				let c = queue.pop();
				volume += 1;
				if( c[0]<box.xMin-1 || c[0]>box.xMax+1 || c[1]<box.yMin-1 || c[1]>box.yMax+1 || c[2]<box.zMin-1 || c[2]>box.zMax+1 ) {
					leak = c;
					break;
				}
				for( let [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] ) {
					let n = [c[0]+dx,c[1]+dy,c[2]+dz];
					let k = n.join();
					if( open[k] || this.solid(...n) ) continue;
					open[k] = 1;
					queue.push(n);
				}
			}
			let reach = { [start.join()]: 1 };
			let rq = [start];
			while( rq.length ) {
				let c = rq.pop();
				for( let n of this.neighbours(...c) ) {
					let k = n.join();
					if( reach[k] ) continue;
					reach[k] = 1;
					rq.push(n);
				}
			}
			let standable = 0, reached = 0, frontier = [];
			for( let k in open ) {
				let c = k.split(',').map(Number);
				if( !this.standable(...c) ) continue;
				standable += 1;
				if( reach[k] ) { reached += 1; continue; }
				for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] ) {
					for( let dz=-12 ; dz<=0 ; ++dz ) {
						let from = [c[0]+dx,c[1]+dy,c[2]+dz];
						if( reach[from.join()] ) {
							frontier.push( { from: from, to: c, rise: -dz } );
						}
					}
				}
			}
			return { volume: volume, leak: leak, standable: standable, reached: reached, frontier: frontier };
		}
		frame() {
			return new Promise( resolve => requestAnimationFrame(resolve) );
		}
		async run(opts={}) {
			let body = this.body;
			// opts.through: waypoints to walk through in order (the layers' dungeon gives its own:
			// down the main path, then into the climax's spur room and home by its teleporter); else to
			// the farthest place one can reach.
			let { reachable, path } = opts.through ? this.routeThrough(opts.through) : this.route();
			let report = { reachable: reachable, steps: path.length, start: path[0], end: path[path.length-1], reached: 0, stuck: null, ms: 0 };
			let t0 = performance.now();
			body.collide = true;
			body.sprint = !!opts.sprint;
			let perStepMs = opts.perStepMs || 2500;
			for( let i=1 ; i<path.length ; ++i ) {
				let [tx,ty,tz] = path[i];
				let goalX = tx+0.5, goalY = ty+0.5;
				// A shut plain door in the next place: opened, as a player's tap does (js/play.js, Play.swingOpen).
				for( let dz=0 ; dz<2 ; ++dz ) {
					let b = this.world.getBlock( tx, ty, tz+dz );
					if( !b.plain || b.swung ) continue;
					if( !window.play ) throw new Error( 'WalkTest: a plain door at '+tx+','+ty+','+(tz+dz)+' to open, and no window.play (index.html makes it) to open it' );
					window.play.swingOpen( tx, ty, tz+dz );
				}
				let tStep = performance.now();
				while( true ) {
					let dx = goalX - body.pos.x, dy = goalY - body.pos.y;
					let near = Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3 && Math.abs(body.pos.z - tz) < 0.6;
					if( near ) break;
					if( performance.now() - tStep > perStepMs ) {
						body.forward = 0;
						report.stuck = { step: i, want: [tx,ty,tz], at: [+body.pos.x.toFixed(2),+body.pos.y.toFixed(2),+body.pos.z.toFixed(2)] };
						report.ms = Math.round(performance.now()-t0);
						return report;
					}
					this.steer( body, path, i, dx, dy );
					await this.frame();
				}
				report.reached = i;
			}
			body.forward = 0;
			body.sprint = false;
			body.pitch = 0;
			report.ms = Math.round(performance.now()-t0);
			return report;
		}
		// One frame's keys and gaze toward path[i], as a player would (js/body.js, climbing): on the
		// wall, facing it, w with the gaze well up to climb up (and over), well down to climb down.
		// Climbing up, it faces the rock it will climb out over (pushing along the wall into it
		// turns onto it in a corner).
		steer( body, path, i, dx, dy ) {
			let from = path[i-1], to = path[i];
			let up = to[2] > from[2] && Math.abs(to[0]-from[0]) + Math.abs(to[1]-from[1]) <= 1 && (body.climb || to[2] > from[2]+1 || (to[0] == from[0] && to[1] == from[1]));
			let wall = body.climb;
			if( up ) wall = this.climbFace( path, i ) || wall;
			if( wall ) {
				body.yaw = Math.atan2( wall.x, wall.y );
				// up on a step that rises (to the next hold, or over the top); else down to the floor
				body.pitch = to[2] > from[2] ? 0.5 : -0.5;
				body.forward = 1;
				return;
			}
			body.pitch = 0;
			body.yaw = Math.atan2(dx,dy);
			body.forward = Math.min(1, Math.sqrt(dx*dx+dy*dy)*2 + 0.2);
		}
		// The face to climb for the climb up to path[i]: up the column to the first cell that
		// leaves it, the way that cell lies, else any climbable face beside.
		climbFace( path, i ) {
			let k = i;
			while( k+1 < path.length && path[k][0] == path[i-1][0] && path[k][1] == path[i-1][1] ) k += 1;
			let [x,y,z] = path[i-1];
			let rung = this.world.getBlock(x,y,z).climbIn;	// in a ladder or vine: its wall
			if( rung ) return rung;
			let off = { x: path[k][0] - x, y: path[k][1] - y };
			if( Math.abs(off.x) + Math.abs(off.y) == 1 && path[k][2] > path[k-1][2] && this.climbable(x+off.x,y+off.y,path[k][2]-1) ) return off;
			for( let [cx,cy] of [[1,0],[-1,0],[0,1],[0,-1]] ) {
				if( this.climbable(x+cx,y+cy,z) ) return { x: cx, y: cy };
			}
			throw new Error( 'WalkTest: the route climbs from '+path[i-1].join(',')+' to '+path[i].join(',')+' with no climbable rock beside' );
		}
	}

	return {
		WalkTest: WalkTest
	}
});
