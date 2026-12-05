Module.add('renderer',function(){

	// ==========================================
	// Renderer
	//
	// This class contains the code that takes care of visualising the
	// elements in the specified world.
	// ==========================================

	// Shaders
	var blockVertexSource = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform mat4 uModelMatrix;
		uniform vec3 uFaceT[6];		// each face's tangent frame (FaceFrames): the image's right,
		uniform vec3 uFaceB[6];		// the image's up,
		uniform vec3 uFaceN[6];		// and out of the face
		attribute vec3 aPos;
		attribute vec4 aColor;		// r, g, b, and the face (0..5), plus 8 where the block's texture says what glows (glowMask), plus 16 for water one sees into
		attribute vec2 aTexCoord;
		attribute vec3 aLight;		// which way the light comes from (World.lightDirection)
		varying vec4 vColor;
		varying vec2 vTexCoord;
		varying vec3 vLight;		// that direction in the face's frame: x right, y up, z out
		varying float vDist;
		varying float vGlowMask;
		varying float vWater;		// 1 on water one sees into
		varying vec3 vViewPos;		// the vertex, and its face's way out, in the eye's frame
		varying vec3 vViewNormal;
		varying vec3 vWorld;		// the vertex, and its face's way out, in the world: for the town's sun (js/sun.js)
		varying vec3 vNormal;
		void main() {
			vec4 worldPos = uModelMatrix * vec4( aPos, 1.0 );
			vec4 viewPos = uViewMatrix * worldPos;
			gl_Position = uProjMatrix * viewPos;
			vColor = aColor;
			vTexCoord = aTexCoord;
			int f = int( aColor.a + 0.5 );
			vWater = 0.0;
			if ( f >= 16 ) { f -= 16; vWater = 1.0; }
			vGlowMask = 0.0;
			if ( f >= 8 ) { f -= 8; vGlowMask = 1.0; }
			vViewPos = viewPos.xyz;
			vViewNormal = ( uViewMatrix * ( uModelMatrix * vec4( uFaceN[f], 0.0 ) ) ).xyz;
			vWorld = worldPos.xyz;
			vNormal = uFaceN[f];
			vLight = vec3( dot( aLight, uFaceT[f] ), dot( aLight, uFaceB[f] ), dot( aLight, uFaceN[f] ) );
			vDist = length( viewPos.xyz );
		}
	`;
	var blockFragmentSource = `
		precision highp float;
		uniform sampler2D uSampler;
		uniform sampler2D uNormals;	// the normal atlas: each texture's relief, where its colour is (x and y; BC5)
		uniform float uRelief;		// how much the relief shows: 0 none, 1 all
		uniform float uDarkSight;	// blocks round the eye seen in the dark (a golden owl: Renderer.darkSight), 0 none
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;		// fog begins at x and thickens evenly till it hides everything at y (linear)
		uniform vec4 uWater;		// water's look (Renderer.water): clear, slant, hold, 1/(full-hold)
		uniform vec2 uBright;		// brightness (Renderer.brightness): 1/brightness, and the light's floor
		varying vec4 vColor;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying float vDist;
		varying float vGlowMask;
		varying float vWater;
		varying vec3 vViewPos;
		varying vec3 vViewNormal;
		varying vec3 vWorld;
		varying vec3 vNormal;
		void main() {
			// The texture, tinted by the vertex's light (js/world.js, vertexColor), fading into fog.
			vec4 color = texture2D( uSampler, vec2( vTexCoord.s, vTexCoord.t ) );
			if ( color.a < 0.1 ) discard;
			// A block whose texture says what glows (glowMask: glowing moss): alpha 255 is lit as
			// usual, 128 or less is fully bright, between is between; the block is opaque.
			float glow = 0.0;
			if ( vGlowMask > 0.5 ) {
				glow = clamp( ( 1.0 - color.a ) * 2.0, 0.0, 1.0 );
				color.a = 1.0;
			}
			// Relief: the surface's own normal (tools/makeTextures.py) against the way the light
			// comes, as a ratio to a flat face's, so the flood's brightness stays and only the
			// bumps change it. Lambert's cosine over a little light from all round (Ambient), so
			// a light grazing a wall shows its relief most, one straight on least, as real light
			// does. vLight's length is how one-sided the light is; lit evenly from all round,
			// nothing shows.
			float relief = 1.0;
			float side = length( vLight );
			if ( side > 0.001 ) {
				const float Ambient = 0.2;
				vec3 l = vLight / side;
				// BC5 keeps a normal's x and y; z is what makes it a unit vector.
				vec2 nxy = texture2D( uNormals, vTexCoord ).rg * 2.0 - 1.0;
				vec3 n = vec3( nxy, sqrt( max( 1.0 - dot( nxy, nxy ), 0.0 ) ) );
				float bumpy = Ambient + (1.0-Ambient) * max( dot( n, l ), 0.0 );
				float even = Ambient + (1.0-Ambient) * max( l.z, 0.0 );
				relief = mix( 1.0, clamp( bumpy / even, 0.3, 2.0 ), min( side, 1.0 ) * uRelief );
			}
			// Water as Canopy's sea draws it (can/layout/web/surface.js, SEA_FRAGMENT; Ken, 30 Nov
			// 2026): nearly clear looking straight down into it from close by, thicker the more
			// slantwise one looks across it, and with distance, up to its texture's alpha.
			if ( vWater > 0.5 ) {
				float straight = abs( dot( normalize( -vViewPos ), normalize( vViewNormal ) ) );
				float slant = clamp( 1.0 - uWater.y * straight, 0.0, 1.0 );
				float far = clamp( ( vDist - uWater.z ) * uWater.w, 0.0, 1.0 );
				color.a *= mix( uWater.x, 1.0, clamp( slant + far, 0.0, 1.0 ) );
			}
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			// Seeing in the dark: light at least this, fading out to uDarkSight blocks from the eye.
			vec3 light = uDarkSight > 0.0 ? max( vColor.rgb, vec3( 0.55 * clamp( 1.0 - vDist / uDarkSight, 0.0, 1.0 ) ) ) : vColor.rgb;
			// A town's magic sun adds its light to the flood's (js/sun.js; none in a dungeon).
			light += sunLight( vWorld, vNormal );
			vec3 lit = mix( color.rgb * brighten( light, uBright ) * relief, color.rgb, glow );
			gl_FragColor = vec4( mix( lit, uFogColor, fog ), color.a );
		}
	`;
	// Brightness (Ken, 30 Nov 2026: "pretty much everything needs to be much brighter, but ambient
	// should not get a lot brighter"): a light's brightness above the unlit floor (b.y, World's
	// LightFloor) raised to the power b.x, 1/brightness: the floor stays where it is, full light
	// stays full, and all between rises, the dim most. Shared by the things lying about (js/play.js).
	let BrightenSource = `
		vec3 brighten( vec3 light, vec2 b ) {
			vec3 above = clamp( ( light - b.y ) / ( 1.0 - b.y ), 0.0, 1.0 );
			return mix( light, b.y + ( 1.0 - b.y ) * pow( above, vec3( b.x ) ), step( b.y, light ) );	// under the floor (shade, corners): as it was
		}
	`;
	blockFragmentSource = blockFragmentSource.replace( 'void main() {', BrightenSource + SunLightSource + '\n\t\tvoid main() {' );	// SunLightSource: js/sun.js

	// Each face's tangent frame, in the order of World's faceOf: up, down, front, back, left,
	// right. T is the way its texture's u grows (the image's right), B the image's up (v shrinks:
	// the atlas's v=0 is an image's top row), N out of the face; js/world.js, pushVertices, lays
	// the u and v of each face this way.
	let FaceFrames = {
		T: [  1,0,0,   1,0,0,   1,0,0,  -1,0,0,   0,-1,0,  0,1,0 ],
		B: [  0,-1,0,  0,-1,0,  0,0,1,   0,0,1,   0,0,1,   0,0,1 ],
		N: [  0,0,1,   0,0,-1,  0,-1,0,  0,1,0,  -1,0,0,   1,0,0 ],
	};
	function pushQuad( v, p1, p2, p3, p4 )
	{
		v.push( p1[0], p1[1], p1[2], p1[3], p1[4], p1[5], p1[6], p1[7], p1[8] );
		v.push( p2[0], p2[1], p2[2], p2[3], p2[4], p2[5], p2[6], p2[7], p2[8] );
		v.push( p3[0], p3[1], p3[2], p3[3], p3[4], p3[5], p3[6], p3[7], p3[8] );
		
		v.push( p3[0], p3[1], p3[2], p3[3], p3[4], p3[5], p3[6], p3[7], p3[8] );
		v.push( p4[0], p4[1], p4[2], p4[3], p4[4], p4[5], p4[6], p4[7], p4[8] );
		v.push( p1[0], p1[1], p1[2], p1[3], p1[4], p1[5], p1[6], p1[7], p1[8] );
	}

	class OpenGl {
		constructor( id ) {
			var canvas = this.canvas = document.getElementById( id );
			canvas.width = canvas.clientWidth;
			canvas.height = canvas.clientHeight;
			
			// Initialise WebGL
			var gl;
			try
			{
				// Ken added this attrib so that we wouldn't have seams between wall triangles.
				let glAttribs = {
					antialias: false,
					alpha: false
					//premultipliedAlpha: false
				}
				gl = this.gl = canvas.getContext( "webgl", glAttribs );
			} catch ( e ) {
				throw "Your browser doesn't support WebGL!";
			}

			gl.viewportWidth = canvas.width;
			gl.viewportHeight = canvas.height;
			
			gl.clearColor( 0.62, 0.81, 1.0, 1.0 );
			gl.enable( gl.DEPTH_TEST );
			gl.enable( gl.CULL_FACE );	// and the culling mode defaults to gl.BACK
			gl.blendFunc( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA );
			gl.enable( gl.BLEND );
		}
	}

	class ShaderSet {
		constructor() {
			this.gl = window.openGl.gl;
			this.program = this.gl.createProgram();
		}
		fetch(source, type) {
			let gl = this.gl;
			let shader = gl.createShader( type );
			gl.shaderSource( shader, source );
			gl.compileShader( shader );
			gl.attachShader( this.program, shader );
			
			if ( !gl.getShaderParameter( shader, gl.COMPILE_STATUS ) ) {
				throw "Could not compile vertex shader!\n" + gl.getShaderInfoLog( shader );
			}
			return this;
		}
		link()
		{
			var gl = this.gl;
			gl.linkProgram( this.program );
			if ( !gl.getProgramParameter( this.program, gl.LINK_STATUS ) ) {
				throw "Could not link the shader program!";
			}
			return this;
		}
		use() {
			var gl = this.gl;
			gl.useProgram( this.program );
			return this;
		}
	}

	class Renderer {
		constructor(openGl) {
			let gl = this.gl = openGl.gl;
			let canvas = this.canvas = openGl.canvas; 
			canvas.renderer = this;

			this.pickBlock = new PickBlock(gl);

			// Load shaders
			this.blockShaders =
				new ShaderSet()
				.fetch( blockVertexSource, gl.VERTEX_SHADER )
				.fetch( blockFragmentSource, gl.FRAGMENT_SHADER )
				.link()
				.use();
			;
			// Store variable locations
			let program = this.blockShaders.program;
			this.uProjMat	= gl.getUniformLocation( program, "uProjMatrix" );
			this.uViewMat	= gl.getUniformLocation( program, "uViewMatrix" );
			this.uModelMat	= gl.getUniformLocation( program, "uModelMatrix" );
			this.uSampler	= gl.getUniformLocation( program, "uSampler" );
			this.uFogColor	= gl.getUniformLocation( program, "uFogColor" );
			this.uFogRange	= gl.getUniformLocation( program, "uFogRange" );
			// Underground: distance fades to grey, evenly from the eye to
			// far, in blocks (Ken, 30 Nov 2026: "linear fog on all shaders. 20 blocks is the default
			// limit, tweakable in settings"; js/settings.js sets far).
			this.fog = { color: [ 0.32, 0.32, 0.34 ], near: 0, far: 20 };	// a dim grey (Ken, 1 Dec 2026: "distant fog gray instead of black")
			// With the eye under water (underwater, set each frame by the game), the fog is the
			// water's: blue, hiding everything at far, 8 blocks unless the settings say (Ken, 1 Dec
			// 2026: "when in water lets fog blue at about 8 blocks distance, settable in settings").
			this.waterFog = { color: [ 0.07, 0.20, 0.34 ], near: 0, far: 8 };
			this.underwater = false;
			this.aPos		= gl.getAttribLocation( program, "aPos" );
			this.aColor		= gl.getAttribLocation( program, "aColor" );
			this.aTexCoord	= gl.getAttribLocation( program, "aTexCoord" );
			this.aLight		= gl.getAttribLocation( program, "aLight" );
			this.uNormals	= gl.getUniformLocation( program, "uNormals" );
			this.uRelief	= gl.getUniformLocation( program, "uRelief" );
			this.uDarkSight	= gl.getUniformLocation( program, "uDarkSight" );
			this.uWater		= gl.getUniformLocation( program, "uWater" );
			this.uBright	= gl.getUniformLocation( program, "uBright" );
			this.uSun		= gl.getUniformLocation( program, "uSun" );
			this.sun = null;		// a town's magic sun (js/sun.js, MagicSun: x, y, z, strength, world), lighting its world; none in a dungeon
			// How bright light looks (BrightenSource): 1 as the flood lights it; more lifts all but
			// the unlit floor. The pack's settings set it (js/settings.js).
			this.brightness = 2.2;	// Ken, 30 Nov 2026: "pretty much everything needs to be much brighter"
			// Water one sees into (the block shader): how much of its texture's alpha it keeps looking
			// straight down (clear), how fast a slant thickens it (slant: 1 is thick at grazing, more
			// sooner), and the distance in blocks it starts thickening at (hold) and is thick by (full).
			this.water = { clear: 0.45, slant: 1.3, hold: 2, full: 10 };	// clear: 0.25 looked too clear (Ken, 30 Nov 2026)
			for( let k of ['T','B','N'] ) {
				gl.uniform3fv( gl.getUniformLocation( program, "uFace"+k ), FaceFrames[k] );
			}
			// How much the textures' relief shows (1: all the normal maps give; 0 turns it off, to compare).
			// Half (Ken, 2 Dec 2026: "all normal maps seem about twice as strong as they should be"),
			// till the settings say (js/settings.js, Relief: 0 to 2).
			this.relief = 0.5;
			this.darkSight = 0;		// blocks one sees in the dark (js/play.js sets it: a golden owl); 0 none

			// Create projection and view matrices
			this.projMatrix = mat4.create();
			this.viewMatrix = mat4.create();
			
			// Create dummy model matrix
			this.modelMatrix = mat4.create();
			mat4.identity( this.modelMatrix );
			
			gl.uniform1i(  this.uSampler, 0 );
			gl.uniform1i(  this.uNormals, 1 );

			// The block textures and their normal maps: two compressed atlases, loaded by
			// loadBlockAtlas() before anything is drawn.
			this.colourAtlas = null;
			this.normalAtlas = null;
			this.drawMonsters = null;	// draws the monsters, likewise (js/monsters.js); none until set
			this.drawSpecks = null;		// draws the river's specks, likewise (js/specks.js); none until set
			this.drawThings = null;		// draws what isn't a block, given the renderer, between the solid and see-through blocks (js/play.js); none until set
			this.drawGlows = null;		// draws the flames, likewise, after the see-through blocks (js/flame.js); none until set
			this.drawSun = null;		// draws a town's magic sun, likewise, before the flames (js/sun.js); none until set
			this.drawPaint = null;		// draws the bone-meal dust on the floors, likewise, first (js/floorPaint.js); none until set
			this.drawShapes = null;		// draws block shapes apart from the grid, moved (a portcullis lifted: js/play.js), with this program, after the solid blocks (drawShape); none until set

			// Create canvas used to draw name tags
			var textCanvas = this.textCanvas = document.createElement( "canvas" );
			textCanvas.width = 256;
			textCanvas.height = 64;
			textCanvas.style.display = "none";
			var ctx = this.textContext = textCanvas.getContext( "2d" );
			ctx.textAlign = "left";
			ctx.textBaseline = "middle";
			ctx.font = "24px Minecraftia";
			document.getElementsByTagName( "body" )[0].appendChild( textCanvas );
		}

		// Loads the block atlases tools/makeTextures.py writes (media/block/atlas.json): colour in BC3
		// (DXT5), normals in BC5 (RGTC2), each about a quarter of the PNGs' size on the GPU (Ken, 30
		// Nov 2026: compression on), and tells every block face where its texture is. Every block
		// texture is in them, so nothing loads while playing and no chunk is rebuilt for a texture.
		async loadBlockAtlas() {
			let gl = this.gl;
			let need = ( name, what ) => {
				let ext = gl.getExtension( name );
				if( !ext ) {
					throw new Error( 'Renderer: this browser\'s WebGL lacks '+name+', which the block atlas needs for its '+what+' (tools/makeTextures.py)' );
				}
				return ext;
			};
			let s3tc = need( 'WEBGL_compressed_texture_s3tc', 'colour (BC3)' );
			let rgtc = need( 'EXT_texture_compression_rgtc', 'normal maps (BC5)' );
			let base = window.IMG_BASE+'block/';
			let load = async ( file, as ) => {
				let response = await fetch( base+file, { cache: 'no-cache' } );	// asks the server each time: makeTextures.py rewrites them often, and a cached atlas showed old textures
				if( !response.ok ) {
					throw new Error( 'Renderer: '+base+file+' did not load ('+response.status+'); python3 tools/makeTextures.py writes it' );
				}
				return as == 'json' ? response.json() : response.arrayBuffer();
			};
			let atlas = await load( 'atlas.json', 'json' );
			let upload = ( bytes, format, file ) => {
				let blockBytes = 16;	// BC3 and BC5 both: 16 bytes a 4x4 block
				let expected = (atlas.width/4) * (atlas.height/4) * blockBytes;
				if( bytes.byteLength != expected ) {
					throw new Error( 'Renderer: '+base+file+' is '+bytes.byteLength+' bytes, not the '+expected+' a '+atlas.width+'x'+atlas.height+' atlas takes; run python3 tools/makeTextures.py' );
				}
				let texture = gl.createTexture();
				gl.bindTexture( gl.TEXTURE_2D, texture );
				gl.compressedTexImage2D( gl.TEXTURE_2D, 0, format, atlas.width, atlas.height, 0, new Uint8Array( bytes ) );
				let error = gl.getError();
				if( error != gl.NO_ERROR ) {
					throw new Error( 'Renderer: WebGL refused '+base+file+' (error 0x'+error.toString(16)+')' );
				}
				// Pixel art: no filtering, no mipmaps; every tile is whole 4x4 blocks, so none bleeds.
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
				return texture;
			};
			let [ colour, normal ] = await Promise.all( [ load( atlas.colour ), load( atlas.normal ) ] );
			this.colourAtlas = upload( colour, s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT, atlas.colour );
			this.normalAtlas = upload( normal, rgtc.COMPRESSED_RED_GREEN_RGTC2_EXT, atlas.normal );
			let missing = [];
			let place = skin => {
				BlockDir.traverse( blockDir => {
					let stem = skin.textureStem[blockDir];
					if( stem === null ) {
						return;		// AIR and UNKNOWN: neverRender, so never drawn
					}
					let t = atlas.tiles[stem];
					if( !t ) {
						missing.push( skin.id+' '+stem );
						return;
					}
					skin.textureAtlasPixelRect[blockDir] = [ t[0]/atlas.width, t[1]/atlas.height, (t[0]+t[2])/atlas.width, (t[1]+t[3])/atlas.height ];
				});
			};
			// Each block, and each part with textures of its own (its skin: js/dataBlocks.js, Block.partsBounds).
			BlockType.traverse( block => {
				place( block );
				if( block.parts ) for( let part of block.parts ) if( part.skin ) place( part.skin );
			});
			if( missing.length ) {
				throw new Error( 'Renderer: the block atlas has no texture for '+[...new Set(missing)].join(', ')+'; draw it in tools/makeTextures.py' );
			}
			for( let i=0 ; i<this.chunks.length ; ++i ) {
				this.chunks[i].dirty = true;
			}
		}

		// draw()
		//
		// Render one frame of the world to the canvas.

		draw()
		{
			var gl = this.gl;

			gl.useProgram( this.blockShaders.program );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aColor );
			gl.enableVertexAttribArray( this.aTexCoord );
			gl.enableVertexAttribArray( this.aLight );
			
			// Initialise view
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			this.updateViewport();
			gl.viewport( 0, 0, gl.viewportWidth, gl.viewportHeight );
			gl.enable( gl.BLEND );
			gl.blendFunc( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA );
			let fog = this.fogNow();
			gl.clearColor( fog.color[0], fog.color[1], fog.color[2], 1.0 );
			gl.clear( gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT );
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform1f( this.uRelief, this.relief );
			gl.uniform1f( this.uDarkSight, this.darkSight );
			let w = this.water;
			gl.uniform4f( this.uWater, w.clear, w.slant, w.hold, 1 / (w.full - w.hold) );
			gl.uniform2f( this.uBright, 1 / this.brightness, LightFloor );
			let sun = this.sun;
			if( sun && sun.world === this.world ) gl.uniform4f( this.uSun, sun.x, sun.y, sun.z, sun.strength );
			else gl.uniform4f( this.uSun, 0, 0, 0, 0 );		// none: a dungeon, or the overview's world

			gl.uniformMatrix4fv( this.uViewMat, false, this.viewMatrix );
			gl.uniformMatrix4fv( this.uProjMat, false, this.projMatrix );
			gl.uniformMatrix4fv( this.uModelMat, false, this.modelMatrix );
		
			// Draw level chunks
			var chunks = this.chunks;
			
			gl.activeTexture( gl.TEXTURE1 );
			gl.bindTexture( gl.TEXTURE_2D, this.normalAtlas );
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.colourAtlas );

			if ( chunks != null )
			{
				for ( var i = 0; i < chunks.length; i++ )
				{
					if ( chunks[i].bSolid != null && chunks[i].bSolid.vertices > 0 )	// an empty chunk draws nothing
						this.drawBuffer( chunks[i].bSolid );
				}
				if( this.drawShapes ) this.drawShapes( this );	// blocks' shapes on the move, as solid blocks

				// The things lying about (js/play.js), after the solid blocks and before the
				// see-through ones, so water in front of them covers them. They use their own
				// program; this one's state comes back after.
				if( this.drawPaint || this.drawThings || this.drawSpecks || this.drawMonsters ) {
					gl.disableVertexAttribArray( this.aPos );
					gl.disableVertexAttribArray( this.aColor );
					gl.disableVertexAttribArray( this.aTexCoord );
					gl.disableVertexAttribArray( this.aLight );
					if( this.drawPaint ) this.drawPaint( this );
					if( this.drawThings ) this.drawThings( this );
					if( this.drawSpecks ) this.drawSpecks( this );
					if( this.drawMonsters ) this.drawMonsters( this );
					gl.useProgram( this.blockShaders.program );
					gl.enableVertexAttribArray( this.aPos );
					gl.enableVertexAttribArray( this.aColor );
					gl.enableVertexAttribArray( this.aTexCoord );
					gl.enableVertexAttribArray( this.aLight );
					gl.activeTexture( gl.TEXTURE0 );
					gl.bindTexture( gl.TEXTURE_2D, this.colourAtlas );
				}


				// See-through faces show from both sides: from inside water one sees its surface, and
				// where it meets air beside (Ken, 1 Dec 2026: "i still need to see the interface
				// between the water i am in and the air above or nearby").
				gl.disable( gl.CULL_FACE );
				for ( var i = 0; i < chunks.length; i++ )
				{
					if ( chunks[i].bTrans != null && chunks[i].bTrans.vertices > 0 )	// an empty chunk draws nothing
						this.drawBuffer( chunks[i].bTrans );
				}
				gl.enable( gl.CULL_FACE );
			}
			
			mat4.identity( this.modelMatrix );
			gl.uniformMatrix4fv( this.uModelMat, false, this.modelMatrix );

			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aColor );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );

			// A town's magic sun (js/sun.js), over everything see-through; its own program.
			if( this.drawSun ) {
				this.drawSun( this );
				gl.useProgram( this.blockShaders.program );
			}
			// What glows through everything see-through, last: a fire gout's flame (js/flame.js),
			// added to what's behind it, hiding nothing. Its own program; this one's comes back after.
			if( this.drawGlows ) {
				this.drawGlows( this );
				gl.useProgram( this.blockShaders.program );
			}
		}



		// updateViewport()
		//
		// Check if the viewport is still the same size and update
		// the render configuration if required.

		updateViewport()
		{
			var gl = this.gl;
			var canvas = this.canvas;
			
			if ( canvas.clientWidth != gl.viewportWidth || canvas.clientHeight != gl.viewportHeight )
			{
				gl.viewportWidth = canvas.clientWidth;
				gl.viewportHeight = canvas.clientHeight;
				
				canvas.width = canvas.clientWidth;
				canvas.height = canvas.clientHeight;
				
				// Update perspective projection based on new w/h ratio
				this.setPerspective( this.fov, this.min, this.max );
			}
		}

		// setWorld( world, chunkSize )
		//
		// Makes the renderer start tracking a new world and set up the chunk structure.
		//
		// world - The world object to operate on.
		// chunkSize - X, Y and Z dimensions of each chunk, doesn't have to fit exactly inside the world.

		setWorld( world, chunkSize )
		{
			this.world = world;
			world.renderer = this;
			this.chunkSize = chunkSize;
			// A world drawn before (the game's, back from the overview) keeps its chunks, built.
			if( world.renderChunks && world.renderChunkSize == chunkSize ) {
				this.chunks = world.renderChunks;
				return;
			}
			
			// Create chunk list
			var chunks = this.chunks = [];
			for ( var x = 0; x < world.sx; x += chunkSize ) {
				for ( var y = 0; y < world.sy; y += chunkSize ) {
					for ( var z = 0; z < world.sz; z += chunkSize ) {
						chunks.push( {
							index: [ Math.floor(x/chunkSize), Math.floor(y/chunkSize), Math.floor(z/chunkSize) ],
							start: [ x, y, z ],
							end: [ Math.min( world.sx, x + chunkSize ), Math.min( world.sy, y + chunkSize ), Math.min( world.sz, z + chunkSize ) ],
							dirty: true
						} );
					}
				}
			}
			world.renderChunks = chunks;
			world.renderChunkSize = chunkSize;
		}

		// onWorldChanged()
		//
		// The whole world changed (World.bulkChangeEnd): every chunk is redrawn.

		onWorldChanged()
		{
			for ( let chunk of this.chunks ) {
				chunk.dirty = true;
			}
		}

		// onBlockChanged( x, y, z, box )
		//
		// The block at x,y,z changed, and the light changed within box (World.setBlock). A chunk is
		// redrawn if it holds a changed cell or one beside it: a face's light comes from the cells
		// next to it. world: the world it changed in, whose own chunks those are: not always the one
		// drawn now (the area the player left goes on: js/areas.js, stepPrevious; the overview's).

		onBlockChanged( x, y, z, box, world )
		{
			if( !world || !world.renderChunks ) throw new Error( 'Renderer.onBlockChanged: no world with its chunks (World.setBlock passes itself; setWorld gives it renderChunks)' );
			let x0 = Math.min(x,box.x0)-1, y0 = Math.min(y,box.y0)-1, z0 = Math.min(z,box.z0)-1;
			let x1 = Math.max(x,box.x1)+1, y1 = Math.max(y,box.y1)+1, z1 = Math.max(z,box.z1)+1;
			for ( let chunk of world.renderChunks ) {
				if( chunk.start[0] <= x1 && chunk.end[0] > x0 && chunk.start[1] <= y1 && chunk.end[1] > y0 && chunk.start[2] <= z1 && chunk.end[2] > z0 ) {
					chunk.dirty = true;
				}
			}
		}

		buildChunks( count )
		{
			var gl = this.gl;
			var chunks = this.chunks;
			var world = this.world;
			
			for ( var i = 0; i < chunks.length; i++ )
			{
				var chunk = chunks[i];
				
				if ( chunk.dirty )
				{
					var vSolid = [];
					var vTrans = [];
					// The lights that can reach this chunk, for the way each face is lit.
					world.chunkLights = world.lightsNear( chunk.start[0], chunk.start[1], chunk.start[2], chunk.end[0]-1, chunk.end[1]-1, chunk.end[2]-1 );

					// Add vertices for blocks
					for ( var x = chunk.start[0]; x < chunk.end[0]; x++ ) {
						for ( var y = chunk.start[1]; y < chunk.end[1]; y++ ) {
							for ( var z = chunk.start[2]; z < chunk.end[2]; z++ ) {
								if ( world.getBlock(x,y,z).neverRender ) continue;
								world.pushVertices( vSolid, vTrans, x, y, z );
							}
						}
					}
					
					// Create WebGL buffer
					if ( chunk.bSolid ) gl.deleteBuffer( chunk.bSolid );
					if ( chunk.bTrans ) gl.deleteBuffer( chunk.bTrans );
					
					chunk.bSolid = gl.createBuffer();
					chunk.bTrans = gl.createBuffer();
					chunk.bSolid.vertices = vSolid.length / VertexFloats;
					chunk.bTrans.vertices = vTrans.length / VertexFloats;
					gl.bindBuffer( gl.ARRAY_BUFFER, chunk.bSolid );
					gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( vSolid ), gl.STATIC_DRAW );
					gl.bindBuffer( gl.ARRAY_BUFFER, chunk.bTrans );
					gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( vTrans ), gl.STATIC_DRAW );
					
					chunk.dirty = false;
					count--;
				}
				
				if ( count == 0 ) break;
			}
		}

		// shapeBuffers( world, cells )
		//
		// A shape of blocks apart from the grid, to draw moved (drawShape; a lifted portcullis,
		// js/play.js): the faces of each of cells, [ x, y, z, block ], the block as given, not the
		// grid's there now, lit by the world's light there now. freeShape frees it.

		shapeBuffers( world, cells )
		{
			let gl = this.gl, vSolid = [], vTrans = [];
			let lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
			for( let c of cells ) for( let i=0 ; i<3 ; ++i ) { lo[i] = Math.min( lo[i], c[i] ); hi[i] = Math.max( hi[i], c[i] ); }
			world.chunkLights = world.lightsNear( lo[0], lo[1], lo[2], hi[0], hi[1], hi[2] );
			for( let [x,y,z,block] of cells ) world.pushVertices( vSolid, vTrans, x, y, z, block );
			let buffer = (v) => {
				let b = gl.createBuffer();
				b.vertices = v.length / VertexFloats;
				gl.bindBuffer( gl.ARRAY_BUFFER, b );
				gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( v ), gl.STATIC_DRAW );
				return b;
			};
			return { solid: buffer( vSolid ), trans: buffer( vTrans ) };
		}

		// drawShape( shape, dx, dy, dz )
		//
		// Draws a shape of shapeBuffers moved by dx,dy,dz, with this program (drawShapes, within draw).

		drawShape( shape, dx, dy, dz )
		{
			let gl = this.gl;
			mat4.identity( this.modelMatrix );
			mat4.translate( this.modelMatrix, [ dx, dy, dz ] );
			gl.uniformMatrix4fv( this.uModelMat, false, this.modelMatrix );
			if( shape.solid.vertices > 0 ) this.drawBuffer( shape.solid );
			if( shape.trans.vertices > 0 ) { gl.disable( gl.CULL_FACE ); this.drawBuffer( shape.trans ); gl.enable( gl.CULL_FACE ); }
			mat4.identity( this.modelMatrix );
			gl.uniformMatrix4fv( this.uModelMat, false, this.modelMatrix );
		}

		freeShape( shape )
		{
			this.gl.deleteBuffer( shape.solid );
			this.gl.deleteBuffer( shape.trans );
		}

		// setPerspective( fov, min, max )
		//
		// Sets the properties of the perspective projection.

		setPerspective( fov, min, max )
		{
			var gl = this.gl;
			
			this.fov = fov;
			this.min = min;
			this.max = max;
			
			mat4.perspective( fov, gl.viewportWidth / gl.viewportHeight, min, max, this.projMatrix );
		}

		// The fog to draw with now: the water's with the eye under water, else the usual.
		fogNow() {
			return this.underwater ? this.waterFog : this.fog;
		}

		// setCamera( pos, ang )
		//
		// Moves the camera to the specified orientation.
		//
		// pos - Position in world coordinates.
		// ang - Pitch, yaw and roll.

		setCamera( pos, ang )
		{
			var gl = this.gl;
			
			this.camPos = pos;
			
			mat4.identity( this.viewMatrix );
			
			mat4.rotate( this.viewMatrix, -ang[0] - Math.PI / 2, [ 1, 0, 0 ], this.viewMatrix );
			mat4.rotate( this.viewMatrix, ang[1], [ 0, 0, 1 ], this.viewMatrix );
			mat4.rotate( this.viewMatrix, -ang[2], [ 0, 1, 0 ], this.viewMatrix );
			
			mat4.translate( this.viewMatrix, [ -pos[0], -pos[1], -pos[2] ], this.viewMatrix );
		}

		drawBuffer( buffer )
		{
			var gl = this.gl;
			
			gl.bindBuffer( gl.ARRAY_BUFFER, buffer );

			// Define the format that our triangle components are stored in, that is:
			// 3 vec pos, 2 vec texCoord, 4 vec color (its 4th the face), 3 vec light direction
			// (js/world.js, litQuad)
			// void gl.vertexAttribPointer(index, size, type, normalized, stride, offset);	
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, VertexFloats*4, 0 );
			gl.vertexAttribPointer( this.aColor, 4, gl.FLOAT, false, VertexFloats*4, 5*4 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.FLOAT, false, VertexFloats*4, 3*4 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, VertexFloats*4, 9*4 );
			
			gl.drawArrays( gl.TRIANGLES, 0, buffer.vertices );
		}
	}

	return {
		OpenGl: OpenGl,
		Renderer: Renderer,
		ShaderSet: ShaderSet,
		BrightenSource: BrightenSource,
		pushQuad: pushQuad
	}

});