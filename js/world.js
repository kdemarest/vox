Module.add('world',function(){

let onMac = navigator.platform.toUpperCase().indexOf('MAC')>=0;

let LIT_SMOOTH = 0, LIT_FLAT = 1, LIT_FULL = 2;
// Brightness of each light level: each level down is 85% as bright (Minecraft uses 80%; ours is
// gentler, since a dungeon has only torches), over a
// faint floor so unlit stone is just visible.
let LightFloor = 0.03;
let LightCurve = [];
for( let l=0 ; l<=15 ; ++l ) {
	LightCurve[l] = LightFloor + (1-LightFloor) * Math.pow( 0.85, 15-l );
}
let lightAt = (level) => {
	let l0 = Math.floor(level);
	return l0 >= 15 ? LightCurve[15] : LightCurve[l0] + (LightCurve[l0+1]-LightCurve[l0]) * (level-l0);
};
let AoShade = [ 0.45, 0.65, 0.82, 1.0 ];	// by how open a vertex's corner is: 0 hemmed in .. 3 open
let QuadColor = new Float32Array(16);
// Which way the light comes from, at each of a quad's four vertices (World.lightDirection).
let QuadLight = new Float32Array(12);
// The lights that reach the face being built, by their index in World.chunkLights.
let FaceLights = new Int32Array(64);
// Each face's index in the renderer's tangent frames (js/render.js, FaceFrames), by its normal.
let faceOf = (dx,dy,dz) => dz > 0 ? 0 : dz < 0 ? 1 : dy < 0 ? 2 : dy > 0 ? 3 : dx < 0 ? 4 : 5;
// A face's lights are weighed by how near they are: 60% per block, much steeper than the flood's
// 85%, so the nearest light leads. Real light shades a bump by each light in turn and adds them;
// one averaged direction, as here, would have two lights on either side of a hall cancel, and lit
// head-on, the walls would show no relief at all.
let LightFall = Math.log(0.6);
// The vertex layout (js/render.js, drawBuffer): x, y, z, u, v, r, g, b, face, and the light's
// direction lx, ly, lz.
let VertexFloats = 12;

class World extends Rect3d {
	get sx() { return this.xLen; }
	get sy() { return this.yLen; }
	get sz() { return this.zLen; }
	// Each cell is the index of its block in BlockList (js/dataBlocks.js), z running fastest;
	// its light is in this.light (js/voxelLight.js). Typed arrays: 192^3 cells take 35 MB, where
	// an object per cell, as before, ran out of memory.
	init( sx, sy, sz ) {
		this.set(0,0,0,sx,sy,sz);
		this.strideX = sy*sz;
		this.strideY = sz;
		this.cells = new Uint16Array( sx*sy*sz );
		this.cells.fill( BlockType.AIR.index );
		this.light = new VoxelLight( this );
		this.quadGlow = 0;		// 8 while pushVertices lays a block whose texture says what glows (glowMask)
		this.quadWater = 0;		// 16 while it lays water one sees into (js/render.js, its alpha by the view)
		this.flow = null;		// each cell's current (js/river.js), as its cells; a carved world's (Carving.toWorld), none in others
		this.bars = null;		// blocks of air no body walks into (a BlockIndex: a wall spear's spears, out); a world with traps has them (js/traps.js), others none
		this.paint = null;		// the bone-meal dust drawn on its floors (js/floorPaint.js), told of each change (setBlock); none until Play makes it
		this.bulk = false;
		this.spawnPoint = new Vector( this.sx / 2 + 0.5, this.sy / 2 + 0.5, Math.floor(sz/2) );
		return this;
	}
	createFlatWorld( height ) {
		this.spawnPoint = new Vector( this.sx / 2 + 0.5, this.sy / 2 + 0.5, height+2 );
		this.bulkChangeBegin();
		for ( var x = 0; x < this.sx; x++ )
			for ( var y = 0; y < this.sy; y++ )
				for ( var z = 0; z < height && z < this.sz; z++ )
					this.setBlock( x, y, z, BlockType.DIRT );
		this.bulkChangeEnd();
	}
	inside( x, y, z ) {
		return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
	}
	index( x, y, z ) {
		return x*this.strideX + y*this.strideY + z;
	}
	getBlock( x, y, z )
	{
		// Outside the world is air: nothing is there to stand on or to see. (The Wright seals its
		// dungeon in rock, so walking never gets there.)
		if ( !this.inside(x,y,z) ) return BlockType.AIR;
		return BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ];
	}
	// Many changes at once (building the world): light and drawing catch up at bulkChangeEnd.
	bulkChangeBegin() {
		this.bulk = true;
	}
	bulkChangeEnd() {
		this.bulk = false;
		this.light.computeAll();
		console.log( 'World lit in '+this.light.ms+' ms' );
		if( this.renderer ) {
			this.renderer.onWorldChanged();
		}
	}
	setBlock( x, y, z, type )
	{
		if( !type || !Number.isInteger(type.index) ) {
			throw new Error( 'World.setBlock('+x+','+y+','+z+'): not a block type: '+(type && type.id) );
		}
		if( !this.inside(x,y,z) ) {
			throw new Error( 'World.setBlock: '+x+','+y+','+z+' is outside the '+this.sx+'x'+this.sy+'x'+this.sz+' world' );
		}
		this.cells[ this.index(x,y,z) ] = type.index;
		if( this.bulk ) {
			return;
		}
		let box = this.light.update(x,y,z);
		if( this.renderer ) {
			this.renderer.onBlockChanged(x,y,z,box,this);
		}
		if( this.paint ) {
			this.paint.blockChanged(x,y,z,box);
		}
	}
	// A face shows when the block beyond it is see-through and not the same kind (water beside
	// water shows no face), or when it is the world's edge.
	faceOpen( x, y, z, id ) {
		if( !this.inside(x,y,z) ) return true;
		let n = BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ];
		return n.transparent && n.id != id;
	}
	// The glowing blocks whose light can reach the box x0..x1, y0..y1, z0..z1 (inclusive): the
	// renderer sets chunkLights to these before building a chunk's faces.
	lightsNear( x0, y0, z0, x1, y1, z1 ) {
		let near = [];
		for( let s of this.light.sources ) {
			let m = Math.max(0,x0-s.x,s.x-x1) + Math.max(0,y0-s.y,s.y-y1) + Math.max(0,z0-s.z,s.z-z1);
			if( m < s.reach ) {
				near.push(s);
			}
		}
		return near;
	}
	// Whether light passes in a straight line from the point px,py,pz to source s's cell: the
	// flood goes round corners, but the direction a face is lit from is the lights it can see.
	sees( px, py, pz, s ) {
		let dx = s.x+0.5-px, dy = s.y+0.5-py, dz = s.z+0.5-pz;
		let n = Math.ceil( Math.sqrt(dx*dx+dy*dy+dz*dz) / 0.4 );
		for( let k=1 ; k<n ; ++k ) {
			let t = k/n;
			let x = Math.floor(px+dx*t), y = Math.floor(py+dy*t), z = Math.floor(pz+dz*t);
			if( x == s.x && y == s.y && z == s.z ) {
				return true;
			}
			if( this.blocksLight(x,y,z) ) {
				return false;
			}
		}
		return true;
	}
	blocksLight( x, y, z ) {
		if( !this.inside(x,y,z) ) return true;
		return !BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ].transparent;
	}

	// One vertex's colour into out[k..k+3] (r, g, b, and a brightness for choosing the diagonal).
	// Smooth: the average light of the four cells around the vertex, in the layer the face looks
	// into (the face's own neighbour, the two beside it, and the one diagonal), skipping solid ones;
	// a vertex hemmed in by solid blocks is shaded darker (ambient occlusion, as 0fps.net describes).
	vertexColor( out, k, x, y, z, dx, dy, dz, px, py, pz, mode ) {
		if( mode == LIT_FULL ) {
			out[k] = out[k+1] = out[k+2] = out[k+3] = 1.0;
			return;
		}
		let shade = dz > 0 ? 1.0 : dz < 0 ? 0.55 : dx != 0 ? 0.8 : 0.7;	// sides a little darker, as if lit from above
		let L = this.light.level;
		if( mode == LIT_FLAT ) {
			let i = this.index(x,y,z);
			out[k]   = LightCurve[ L[0][i] ] * shade;
			out[k+1] = LightCurve[ L[1][i] ] * shade;
			out[k+2] = LightCurve[ L[2][i] ] * shade;
			out[k+3] = out[k] + out[k+1] + out[k+2];
			return;
		}
		let fx = x+dx, fy = y+dy, fz = z+dz;
		// Toward the vertex's corner along the face's two tangent axes.
		let sx = dx != 0 ? 0 : ( px > x+0.5 ? 1 : -1 );
		let sy = dy != 0 ? 0 : ( py > y+0.5 ? 1 : -1 );
		let sz = dz != 0 ? 0 : ( pz > z+0.5 ? 1 : -1 );
		let ax, ay, az, bx, by, bz;
		if( dx != 0 )		{ ax=0;  ay=sy; az=0;  bx=0;  by=0;  bz=sz; }
		else if( dy != 0 )	{ ax=sx; ay=0;  az=0;  bx=0;  by=0;  bz=sz; }
		else				{ ax=sx; ay=0;  az=0;  bx=0;  by=sy; bz=0;  }
		let side1  = this.blocksLight( fx+ax, fy+ay, fz+az );
		let side2  = this.blocksLight( fx+bx, fy+by, fz+bz );
		let corner = side1 && side2 ? true : this.blocksLight( fx+ax+bx, fy+ay+by, fz+az+bz );
		let ao = side1 && side2 ? 0 : 3 - side1 - side2 - corner;
		let r = 0, g = 0, b = 0, count = 0;
		let add = (cx,cy,cz) => {
			if( !this.inside(cx,cy,cz) ) return;
			let i = this.index(cx,cy,cz);
			r += L[0][i]; g += L[1][i]; b += L[2][i];
			count += 1;
		};
		add( fx, fy, fz );
		if( !side1 )  add( fx+ax, fy+ay, fz+az );
		if( !side2 )  add( fx+bx, fy+by, fz+bz );
		if( !corner ) add( fx+ax+bx, fy+ay+by, fz+az+bz );
		if( count == 0 ) {
			// A face on the world's edge: nothing beyond it to take light from.
			out[k] = out[k+1] = out[k+2] = out[k+3] = 0;
			return;
		}
		let f = AoShade[ao] * shade;
		out[k]   = lightAt( r/count ) * f;
		out[k+1] = lightAt( g/count ) * f;
		out[k+2] = lightAt( b/count ) * f;
		out[k+3] = out[k] + out[k+1] + out[k+2];
	}

	// Pushes a quad's two triangles (q = [x,y,z,u,v], counter-clockwise), each vertex lit. The
	// quad is split along the diagonal whose ends are lit most alike, so a corner shadow stays
	// in its corner instead of streaking across the face.
	// Each vertex also carries its face (for the normal map's frame) and the direction its light
	// comes from (lightDirection).
	litQuad( v, x, y, z, dx, dy, dz, mode, q1, q2, q3, q4 ) {
		let c = QuadColor;
		this.vertexColor( c, 0,  x,y,z, dx,dy,dz, q1[0],q1[1],q1[2], mode );
		this.vertexColor( c, 4,  x,y,z, dx,dy,dz, q2[0],q2[1],q2[2], mode );
		this.vertexColor( c, 8,  x,y,z, dx,dy,dz, q3[0],q3[1],q3[2], mode );
		this.vertexColor( c, 12, x,y,z, dx,dy,dz, q4[0],q4[1],q4[2], mode );
		let L = QuadLight;
		if( mode == LIT_FULL ) {
			L.fill(0);	// it glows: nothing lights it from anywhere
		}
		else {
			this.lightDirection( x,y,z, dx,dy,dz, q1, q2, q3, q4 );
		}
		let face = faceOf(dx,dy,dz);
		face += this.quadGlow + this.quadWater;		// pushVertices sets them for the block, before its quads
		let put = (q,k) => v.push( q[0], q[1], q[2], q[3], q[4], c[k], c[k+1], c[k+2], face, L[k/4*3], L[k/4*3+1], L[k/4*3+2] );
		if( Math.abs(c[3]-c[11]) <= Math.abs(c[7]-c[15]) ) {
			put(q1,0); put(q2,4); put(q3,8);
			put(q3,8); put(q4,12); put(q1,0);
		}
		else {
			put(q1,0); put(q2,4); put(q4,12);
			put(q2,4); put(q3,8); put(q4,12);
		}
	}

	// Which way the light falls on each of a quad's vertices, into QuadLight: the sum of the
	// directions to the lights the face sees, each weighed by its brightness and nearness (LightFall), over their
	// total weight. Its length says how much the light comes from one side (1: one light; near 0:
	// lit evenly from all round, or by no light at all), and the normal maps' relief with it.
	lightDirection( x, y, z, dx, dy, dz, q1, q2, q3, q4 ) {
		let lights = this.chunkLights;
		if( !lights ) {
			throw new Error( 'World.lightDirection: chunkLights is not set; the renderer sets it (lightsNear) before building a chunk' );
		}
		// The face's middle, just off it: where we look for the lights it can see.
		let fx = (q1[0]+q2[0]+q3[0]+q4[0])/4 + dx*0.05;
		let fy = (q1[1]+q2[1]+q3[1]+q4[1])/4 + dy*0.05;
		let fz = (q1[2]+q2[2]+q3[2]+q4[2])/4 + dz*0.05;
		let n = 0;
		for( let j=0 ; j<lights.length && n<FaceLights.length ; ++j ) {
			let s = lights[j];
			if( s.x == x && s.y == y && s.z == z ) continue;	// its own glow
			let lx = s.x+0.5-fx, ly = s.y+0.5-fy, lz = s.z+0.5-fz;
			if( lx*dx + ly*dy + lz*dz <= 0 ) continue;			// behind the face
			let m = Math.abs(s.x-(x+dx)) + Math.abs(s.y-(y+dy)) + Math.abs(s.z-(z+dz));
			if( m >= s.reach ) continue;						// too far for its light to come
			if( !this.sees( fx, fy, fz, s ) ) continue;
			FaceLights[n++] = j;
		}
		let corner = (k,q) => {
			// The vertex, pulled a little toward the face's middle, so a light at a corner still
			// has a direction.
			let px = q[0]*0.8 + (fx-dx*0.05)*0.2, py = q[1]*0.8 + (fy-dy*0.05)*0.2, pz = q[2]*0.8 + (fz-dz*0.05)*0.2;
			let sx = 0, sy = 0, sz = 0, total = 0;
			for( let a=0 ; a<n ; ++a ) {
				let s = lights[FaceLights[a]];
				let lx = s.x+0.5-px, ly = s.y+0.5-py, lz = s.z+0.5-pz;
				let d = Math.sqrt(lx*lx+ly*ly+lz*lz);
				let w = s.glow * Math.exp( LightFall*d );
				sx += w*lx/d; sy += w*ly/d; sz += w*lz/d;
				total += w;
			}
			let L = QuadLight;
			if( total == 0 ) {
				L[k] = L[k+1] = L[k+2] = 0;	// no light it can see: no relief (the flood's light is even)
				return;
			}
			L[k] = sx/total; L[k+1] = sy/total; L[k+2] = sz/total;
		};
		corner(0,q1); corner(3,q2); corner(6,q3); corner(9,q4);
	}

	// pushVertices
	//
	// Pushes the vertices for drawing the block at x,y,z: each face its neighbour shows. block, if
	// given, is drawn there instead of the grid's: a shape drawn apart from the grid, as it stood
	// there (a lifted portcullis: Renderer.shapeBuffers); genuinely optional, the grid's by default.
	pushVertices( vSolid, vTrans, x, y, z, block = this.getBlock(x,y,z) )
	{
		let world = this;
		// How its faces are lit: glowing blocks at full brightness; small shapes (torches, slabs)
		// evenly by their own cell's light; whole blocks smoothly, with corner shadows.
		let mode = block.isSelfLit ? LIT_FULL : block.isIndented ? LIT_FLAT : LIT_SMOOTH;
		// Its faces carry, with the face, whether its texture says what glows (litQuad; js/render.js).
		this.quadGlow = block.glowMask ? 8 : 0;
		this.quadWater = block.isFluid && block.hasTranslucentTextures ? 16 : 0;

		// A block of several boxes (its parts, js/dataBlocks.js: the obelisk's): each its own shape.
		if( block.parts ) {
			for( let k=0 ; k<block.parts.length ; ++k ) {
				let part = block.parts[k];
				this.pushShape( vSolid, vTrans, x, y, z, block, mode, part.indent, part.top || null, part.skin || block );	// skin: a part's own textures, if it has them (Block.partsBounds)
			}
			return;
		}
		this.pushShape( vSolid, vTrans, x, y, z, block, mode, block.indent, null );
	}

	// One box of the block at x,y,z: its faces each cropped from the face's texture by indent (in
	// the block, down, up, left, right, front, back). top, or null, is [left, right, front, back]
	// across its top: the box narrows to it, a taper (to a point, a pyramid; the obelisk's), its
	// sides leaning in, cropped and lit as if upright. skin is what its textures are: the block's,
	// or a part's own (js/dataBlocks.js, Block.partsBounds).
	pushShape( vSolid, vTrans, x, y, z, block, mode, indent, top, skin = block )
	{
		let world = this;
		let hasTranslucentTextures = block.hasTranslucentTextures;
		let id = block.id;

		var bH = block.isFluid && !this.getBlock(x,y,z+1).isFluid ? 0.8 : 1.0;
		let zLo = z+indent[0];	// Down
		let zHi = z+indent[1]*bH;	// Up
		let xLo = x+indent[2];	// Left
		let xHi = x+indent[3];	// Right
		let yLo = y+indent[4];	// Front
		let yHi = y+indent[5];	// Back
		// Its top's corners: the same as its bottom's but for a taper.
		let txLo = top ? x+top[0] : xLo, txHi = top ? x+top[1] : xHi;
		let tyLo = top ? y+top[2] : yLo, tyHi = top ? y+top[3] : yHi;

		// Up
		if ( ( block.isIndented || this.faceOpen( x,y,z+1, id ) ) && txHi > txLo && tyHi > tyLo )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.UP );

			// A top's u runs along x and its v along y, as a full block's (render.js, FaceFrames),
			// so u is cropped by its left/right and v by its front/back. Until 3 Dec 2026 they were
			// crossed (u by front/back, v by left/right), stretching any top that wasn't square.
			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is u, along x: low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*indent[4];	// c[1]/c[3] is v, along y: low is front(4)
			let c3 = c[1]+(c[3]-c[1])*indent[5];	// and high is back(5)

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,0,1, mode,
				[ txLo, tyLo, zHi,		c0, c1 ],
				[ txHi, tyLo, zHi,		c2, c1 ],
				[ txHi, tyHi, zHi, 		c2, c3 ],
				[ txLo, tyHi, zHi,		c0, c3 ]
			);
		}
		
		// Down
		if ( block.isIndented || this.faceOpen( x,y,z-1, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.DOWN );

			// As the top: u along x, cropped by left/right; v along y, by front/back.
			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is u, along x: low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*indent[4];	// c[1]/c[3] is v, along y: low is front(4)
			let c3 = c[1]+(c[3]-c[1])*indent[5];	// and high is back(5)

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,0,-1, mode,
				[ xLo, yHi, zLo,		c0, c3 ],
				[ xHi, yHi, zLo,		c2, c3 ],
				[ xHi, yLo, zLo,		c2, c1 ],
				[ xLo, yLo, zLo,		c0, c1 ]
			);
		}
		
		// Front
		if ( block.isIndented || this.faceOpen( x,y-1,z, id ) )
		{
			// c is in this order: [ xPixel/this.width, yPixel/this.height, (xPixel+width)/this.width, (yPixel+height)/this.height ]
			let c = skin.getTx( world, x, y, z, BlockDir.FRONT );
			
			

			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is x, so low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac && c2!=1.0 ) {
				//debugger;
			}

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,-1,0, mode,
				[ xLo, yLo, zLo,	c0, c3 ],
				[ xHi, yLo, zLo,	c2, c3 ],
				[ txHi, tyLo, zHi,	c2, c1 ],
				[ txLo, tyLo, zHi,	c0, c1 ]
			);
		}
		
		// Back
		if ( block.isIndented || this.faceOpen( x,y+1,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.BACK );
			

			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is x, so low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent
			
			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,1,0, mode,
				[ txLo, tyHi, zHi,	c2, c1 ],
				[ txHi, tyHi, zHi,	c0, c1 ],
				[ xHi, yHi, zLo,	c0, c3 ],
				[ xLo, yHi, zLo,	c2, c3 ]
			);
		}
		
		// Left
		if ( block.isIndented || this.faceOpen( x-1,y,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.LEFT );
			

			let c0 = c[0]+(c[2]-c[0])*indent[4];	// c[0]/c[2] is x, so low is front(4)
			let c2 = c[0]+(c[2]-c[0])*indent[5];	// c[0]/c[2] is x, so high is back(5)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, -1,0,0, mode,
				[ txLo, tyLo, zHi,	c2, c1 ],
				[ txLo, tyHi, zHi,	c0, c1 ],
				[ xLo, yHi, zLo,	c0, c3 ],
				[ xLo, yLo, zLo,	c2, c3 ]
			);
		}
		
		// Right
		if ( block.isIndented || this.faceOpen( x+1,y,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.RIGHT );
			

			let c0 = c[0]+(c[2]-c[0])*indent[4];	// c[0]/c[2] is x, so low is front(4)
			let c2 = c[0]+(c[2]-c[0])*indent[5];	// c[0]/c[2] is x, so high is back(5)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 1,0,0, mode,
				[ xHi, yLo, zLo,	c0, c3 ],
				[ xHi, yHi, zLo,	c2, c3 ],
				[ txHi, tyHi, zHi,	c2, c1 ],
				[ txHi, tyLo, zHi,	c0, c1 ]
			);
		}
	}

	// pushPickingVertices
	//
	// Pushes vertices with the data needed for picking.

	pushPickingVertices( vertices, x, y, z )
	{
		var color = { r: x/255, g: y/255, b: z/255 };
		
		// Top
		pushQuad(
			vertices,
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 1/255 ],
			[ x + 1, y, z + 1, 1, 0, color.r, color.g, color.b, 1/255 ],
			[ x + 1, y + 1, z + 1, 1, 1, color.r, color.g, color.b, 1/255 ],
			[ x, y + 1, z + 1, 0, 0, color.r, color.g, color.b, 1/255 ]
		);
		
		// Bottom
		pushQuad(
			vertices,
			[ x, y + 1, z, 0, 0, color.r, color.g, color.b, 2/255 ],
			[ x + 1, y + 1, z, 1, 0, color.r, color.g, color.b, 2/255 ],
			[ x + 1, y, z, 1, 1, color.r, color.g, color.b, 2/255 ],
			[ x, y, z, 0, 0, color.r, color.g, color.b, 2/255 ]
		);
		
		// Front
		pushQuad(
			vertices,
			[ x, y, z, 0, 0, color.r, color.g, color.b, 3/255 ],
			[ x + 1, y, z, 1, 0, color.r, color.g, color.b, 3/255 ],
			[ x + 1, y, z + 1, 1, 1, color.r, color.g, color.b, 3/255 ],
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 3/255 ]
		);
		
		// Back
		pushQuad(
			vertices,
			[ x, y + 1, z + 1, 0, 0, color.r, color.g, color.b, 4/255 ],
			[ x + 1, y + 1, z + 1, 1, 0, color.r, color.g, color.b, 4/255 ],
			[ x + 1, y + 1, z, 1, 1, color.r, color.g, color.b, 4/255 ],
			[ x, y + 1, z, 0, 0, color.r, color.g, color.b, 4/255 ]
		);
		
		// Left
		pushQuad(
			vertices,
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 5/255 ],
			[ x, y + 1, z + 1, 1, 0, color.r, color.g, color.b, 5/255 ],
			[ x, y + 1, z, 1, 1, color.r, color.g, color.b, 5/255 ],
			[ x, y, z, 0, 0, color.r, color.g, color.b, 5/255 ]
		);
		
		// Right
		pushQuad(
			vertices,
			[ x + 1, y, z, 0, 0, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y + 1, z, 1, 0, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y + 1, z + 1, 1, 1, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y, z + 1, 0, 0, color.r, color.g, color.b, 6/255 ]
		);
	}

}

return {
	World: World,
	VertexFloats: VertexFloats,
	lightAt: lightAt,		// a light level's brightness (js/play.js lights the things lying about by it)
	LightFloor: LightFloor	// the unlit's brightness, which Renderer.brightness leaves be
}

});