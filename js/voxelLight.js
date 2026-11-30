Module.add('voxelLight',function() {

	// Colour light that floods from glowing blocks (Ken, 29 Nov 2026: "build it ourselves", in colour).
	// Each cell holds a level 0..15 per channel (red, green, blue). A glowing block (BlockData's
	// light: [r,g,b]) sets its own cell; light then spreads to the six neighbours, one level fainter
	// per block, and only through blocks that let light pass (transparent ones: air, glass, torches).
	// It never goes through walls, as the old cube cast did.
	//
	// computeAll() lights the whole world once, after it is built. update() relights only what a
	// changed block touches: it removes the light that came through or from that cell, then refills
	// from what remains around it (the usual two-pass flood: see 0fps.net, "voxel lighting").
	//
	// It also keeps the list of glowing blocks (sources), so the renderer knows which way each
	// face's light comes from: brightness is the flood's, the direction is the real lights'
	// (Ken, 30 Nov 2026), and the normal maps shade by it (World.litQuad, js/render.js).

	let Channels = 3;

	class VoxelLight {
		constructor(world) {
			console.assert( world && world.cells );
			this.world = world;
			this.sx = world.sx;
			this.sy = world.sy;
			this.sz = world.sz;
			this.strideX = this.sy*this.sz;
			this.strideY = this.sz;
			let n = this.sx*this.sy*this.sz;
			this.count = n;
			this.level = [];
			for( let c=0 ; c<Channels ; ++c ) {
				this.level[c] = new Uint8Array(n);
			}
			// The flood's queue: each cell at most once (queued marks it), so n entries suffice.
			this.queue  = new Int32Array(n);
			this.queued = new Uint8Array(n);
			this.head = 0;
			this.tail = 0;
			this.size = 0;
			// The removal pass: pairs of (cell, the level it had).
			this.removal = new Int32Array(n*2);
			this.passes = new Uint8Array(BlockList.length);
			for( let block of BlockList ) {
				this.passes[block.index] = block.transparent ? 1 : 0;
			}
			this.box = { x0:0, y0:0, z0:0, x1:0, y1:0, z1:0 };
			// Each glowing block: { i, x, y, z, reach (its brightest channel: the flood's reach in
			// blocks), glow (0..1, how bright it is, for weighting one light against another) }.
			this.sources = [];
		}

		addSource(i) {
			let light = BlockList[this.world.cells[i]].light;
			if( !light ) {
				return;
			}
			let x = Math.floor(i/this.strideX);
			let y = Math.floor((i - x*this.strideX)/this.strideY);
			let z = i - x*this.strideX - y*this.strideY;
			this.sources.push({ i: i, x: x, y: y, z: z, reach: Math.max(light[0],light[1],light[2]), glow: (light[0]+light[1]+light[2])/45 });
		}

		index(x,y,z) {
			return x*this.strideX + y*this.strideY + z;
		}

		enqueue(i) {
			if( this.queued[i] ) {
				return;
			}
			if( this.size >= this.count ) {
				throw new Error( 'VoxelLight: the flood queue overflowed ('+this.count+' cells); a cell was queued twice' );
			}
			this.queued[i] = 1;
			this.queue[this.tail] = i;
			this.tail = (this.tail+1) % this.count;
			this.size += 1;
		}

		touch(i) {
			let x = Math.floor(i/this.strideX);
			let y = Math.floor((i - x*this.strideX)/this.strideY);
			let z = i - x*this.strideX - y*this.strideY;
			let b = this.box;
			if( x<b.x0 ) b.x0=x; if( x>b.x1 ) b.x1=x;
			if( y<b.y0 ) b.y0=y; if( y>b.y1 ) b.y1=y;
			if( z<b.z0 ) b.z0=z; if( z>b.z1 ) b.z1=z;
		}

		// Calls fn(j) for each of cell i's six neighbours inside the world.
		neighbours(i,fn) {
			let x = Math.floor(i/this.strideX);
			let r = i - x*this.strideX;
			let y = Math.floor(r/this.strideY);
			let z = r - y*this.strideY;
			if( x > 0 )			fn(i-this.strideX);
			if( x < this.sx-1 )	fn(i+this.strideX);
			if( y > 0 )			fn(i-this.strideY);
			if( y < this.sy-1 )	fn(i+this.strideY);
			if( z > 0 )			fn(i-1);
			if( z < this.sz-1 )	fn(i+1);
		}

		// Spreads light from every queued cell until nothing brightens.
		propagate(track) {
			let level = this.level;
			let cells = this.world.cells;
			let passes = this.passes;
			let from;
			let spread = (j) => {
				if( !passes[cells[j]] ) {
					return;
				}
				let changed = false;
				for( let c=0 ; c<Channels ; ++c ) {
					let v = level[c][from] - 1;
					if( v > level[c][j] ) {
						level[c][j] = v;
						changed = true;
					}
				}
				if( changed ) {
					if( track ) this.touch(j);
					this.enqueue(j);
				}
			};
			while( this.size > 0 ) {
				from = this.queue[this.head];
				this.head = (this.head+1) % this.count;
				this.size -= 1;
				this.queued[from] = 0;
				if( level[0][from] <= 1 && level[1][from] <= 1 && level[2][from] <= 1 ) {
					continue;	// too faint to light a neighbour
				}
				this.neighbours(from,spread);
			}
		}

		// Darkens, in channel c, everything lit through cell i; queues the cells still lit from
		// elsewhere, which refill the dark when propagate() runs.
		removeChannel(c,i) {
			let level = this.level[c];
			let removal = this.removal;
			let n = 0;
			removal[n++] = i;
			removal[n++] = level[i];
			level[i] = 0;
			this.touch(i);
			let v;
			let visit = (j) => {
				let lj = level[j];
				if( lj !== 0 && lj < v ) {
					level[j] = 0;
					this.touch(j);
					removal[n++] = j;
					removal[n++] = lj;
				}
				else
				if( lj >= v ) {
					this.enqueue(j);
				}
			};
			for( let k=0 ; k<n ; k+=2 ) {
				v = removal[k+1];
				this.neighbours(removal[k],visit);
			}
		}

		emit(i,track) {
			let light = BlockList[this.world.cells[i]].light;
			if( !light ) {
				return;
			}
			for( let c=0 ; c<Channels ; ++c ) {
				this.level[c][i] = Math.max( this.level[c][i], light[c] );
			}
			if( track ) this.touch(i);
			this.enqueue(i);
		}

		computeAll() {
			let t0 = performance.now();
			for( let c=0 ; c<Channels ; ++c ) {
				this.level[c].fill(0);
			}
			this.sources = [];
			for( let i=0 ; i<this.count ; ++i ) {
				this.emit(i,false);
				this.addSource(i);
			}
			this.propagate(false);
			this.ms = Math.round(performance.now()-t0);
			return this;
		}

		// Cell x,y,z has just changed. Relights what it touches, and returns the box of cells
		// whose light changed (the renderer rebuilds the chunks around it).
		update(x,y,z) {
			let i = this.index(x,y,z);
			let b = this.box;
			b.x0 = b.x1 = x;
			b.y0 = b.y1 = y;
			b.z0 = b.z1 = z;
			for( let c=0 ; c<Channels ; ++c ) {
				if( this.level[c][i] > 0 ) {
					this.removeChannel(c,i);
				}
			}
			this.emit(i,true);
			this.sources = this.sources.filter( s => s.i != i );
			this.addSource(i);
			// The neighbours light the cell again if light can now pass it.
			this.neighbours(i, j => {
				if( this.level[0][j] || this.level[1][j] || this.level[2][j] ) {
					this.enqueue(j);
				}
			});
			this.propagate(true);
			return b;
		}
	}

	return {
		VoxelLight: VoxelLight
	}
});
