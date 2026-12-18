Module.add('renderer',function(){

	// ==========================================
	// Renderer
	//
	// This class contains the code that takes care of visualising the
	// elements in the specified world.
	// ==========================================

	// Shaders
	let HotReachGl = HotReach.toFixed(6), HotCutGl = ( 1/( 1 + (HotReach/HotCore)*(HotReach/HotCore) ) ).toFixed(6);	// World's hot cores, for the lantern's
	var blockVertexSource = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform mat4 uModelMatrix;
		attribute vec3 aPos;
		attribute vec4 aColor;		// r, g, b, as the square root of their share of ColorMost, and the face (0..5), plus 8 where the block's texture says what glows (glowMask), plus 16 for water one sees into, as face/255 (bytes, normalized: World's Mesh)
		attribute vec2 aTexCoord;
		attribute vec3 aLight;		// which way the light comes from (World.lightDirection)
		attribute float aLantern;	// which cells the vertex's light was read from, for the lantern's (World's QuadCode)
		uniform sampler2D uLantern;	// the lantern's own flood (World.floodLantern): what's left of its most in each cell of its box, x + B*y across, z down
		uniform vec4 uLanternAt;	// its box's low corner, in blocks; w 1 lit, 0 none
		uniform vec4 uLanternLight;	// its r, g, b levels, and its most
		uniform vec3 uTint;			// the light a shape lit apart from the world takes (the weapon in one's hand: js/combat.js); 1, 1, 1 for the rest
		uniform vec3 uLanternMiddle;	// the middle of its block, for the way its light comes
		varying vec4 vColor;
		varying vec2 vTexCoord;
		varying vec3 vLight;		// that direction in the face's frame: x right, y up, z out
		varying vec4 vFlags;		// x 1 on a glowMask block, y 1 on water one sees into, z its sheen (1 the oils',
									// 0.35 water's, 0 none: BlockData gloss), w its distance from the eye. In one
									// vec4: as four floats beside the vec3s, this phone's GPU read some of them wrong.
		varying vec3 vViewPos;		// the vertex, and its face's way out, in the eye's frame
		varying vec3 vViewNormal;
		varying vec3 vWorld;		// the vertex, and its face's way out, in the world: for the town's sun (js/sun.js)
		varying vec3 vNormal;
		void main() {
			vec4 worldPos = uModelMatrix * vec4( aPos, 1.0 );
			vec4 viewPos = uViewMatrix * worldPos;
			gl_Position = uProjMatrix * viewPos;
			vec3 col = ${(ColorMost).toFixed(6)} * aColor.rgb * aColor.rgb;	// the light, past full where a light's hot core is (World's Mesh, ColorMost)
			col *= uTint;
			vColor = vec4( col, aColor.a );
			vTexCoord = aTexCoord;
			// The face and its flags (js/world.js, VertexBytes): the face 0..5, +8 glowMask, +16 water, +32
			// the oils' gloss, +64 water's.
			float fa = floor( aColor.a * 255.0 + 0.5 );
			float gloss = fa >= 64.0 ? 0.35 : 0.0;
			fa = mod( fa, 64.0 );
			gloss = fa >= 32.0 ? 1.0 : gloss;
			fa = mod( fa, 32.0 );
			float water = fa >= 16.0 ? 1.0 : 0.0;
			fa = mod( fa, 16.0 );
			float glowMask = fa >= 8.0 ? 1.0 : 0.0;
			int f = int( mod( fa, 8.0 ) + 0.5 );
			vec3 faceT = faceFrameT( f ), faceB = faceFrameB( f ), faceN = faceFrameN( f );
			// The lantern (design.md, "Light: the flood, the chunk queue and the lantern"): never in
			// the baked light; its light here, as vertexColor reads the flood's, and the brighter.
			vec3 light = aLight;
			vec3 fromLantern = abs( aPos - uLanternMiddle );	// a vertex past its box reads none: skipped
			if ( uLanternAt.w > 0.5 && aLantern > 0.5 && max( fromLantern.x, max( fromLantern.y, fromLantern.z ) ) < LanternB*0.5 + 1.0 ) {
				float shade = f == 0 ? 1.0 : f == 1 ? 0.55 : f < 4 ? 0.7 : 0.8;	// vertexColor's
				vec3 lan = lanternLight( aPos, faceN, aLantern, shade );
				vColor.rgb = max( col, lan );
				// Its hot core, as each light's in the chunks (World.lightDirection, HotPeak), where its flood reaches.
				vec3 toLan = uLanternMiddle - aPos;
				float ld = length( toLan );
				if ( lan.r + lan.g + lan.b > 0.0 && ld < ${HotReachGl} ) {
					float hc = ld / ${(HotCore).toFixed(6)};
					float hot = ( 1.0 / ( 1.0 + hc*hc ) - ${HotCutGl} ) / ( 1.0 - ${HotCutGl} );
					float square = ld > 0.0 ? 0.5 + 0.5 * max( 0.0, dot( toLan, faceN ) / ld ) : 1.0;	// half Lambert, as World's
					vColor.rgb += hot * square * ${(HotPeak).toFixed(6)} * ( ${(HotFaint).toFixed(6)} + ${(1-HotFaint).toFixed(6)} * uLanternLight.a / 15.0 ) * uLanternLight.rgb / uLanternLight.a;
				}
				// Its relief's lean (B8): toward the lantern, by its share of the light here.
				float lw = lan.r + lan.g + lan.b;
				if ( lw > 0.0 ) {
					vec3 d = uLanternMiddle - aPos;
					vec3 toward = dot( d, faceN ) > 0.0 ? normalize( d ) : vec3( 0.0 );
					light = mix( aLight, toward, lw / ( lw + col.r + col.g + col.b ) );
				}
			}
			vViewPos = viewPos.xyz;
			vViewNormal = ( uViewMatrix * ( uModelMatrix * vec4( faceN, 0.0 ) ) ).xyz;
			vWorld = worldPos.xyz;
			vNormal = faceN;
			vLight = vec3( dot( light, faceT ), dot( light, faceB ), dot( light, faceN ) );
			vFlags = vec4( glowMask, water, gloss, length( viewPos.xyz ) );
		}
	`;
	var blockFragmentSource = `
		precision highp float;
		uniform sampler2D uSampler;
		uniform sampler2D uNormals;	// the normal atlas: each texture's relief, where its colour is (x and y; BC5)
		uniform float uRelief;		// how much the relief shows: 0 none, 1 all
		uniform float uAlpha;		// how opaque it is drawn: 1 but for a held door, see-through (js/combat.js, Bulky's see)
		uniform float uDarkSight;	// blocks round the eye seen in the dark (a golden owl: Renderer.darkSight), 0 none
		uniform vec3 uFogColor;
		uniform vec3 uEye;			// the camera, in the world: a sheen's view (Renderer.setCamera)
		uniform vec2 uFogRange;		// fog begins at x and thickens evenly till it hides everything at y (linear)
		uniform vec4 uWater;		// water's look (Renderer.water): clear, slant, hold, 1/(full-hold)
		uniform vec4 uBright;		// brightness (World's setBright): 1/brightness, the light's floor, the unlit's light, the lights' gain
		varying vec4 vColor;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying vec4 vFlags;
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
			if ( vFlags.x > 0.5 ) {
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
			if ( vFlags.y > 0.5 ) {
				float straight = abs( dot( normalize( -vViewPos ), normalize( vViewNormal ) ) );
				float slant = clamp( 1.0 - uWater.y * straight, 0.0, 1.0 );
				float far = clamp( ( vFlags.w - uWater.z ) * uWater.w, 0.0, 1.0 );
				color.a *= mix( uWater.x, 1.0, clamp( slant + far, 0.0, 1.0 ) );
			}
			float fog = clamp( ( vFlags.w - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			// Seeing in the dark: light at least this, fading out to uDarkSight blocks from the eye.
			vec3 light = uDarkSight > 0.0 ? max( vColor.rgb, vec3( 0.55 * clamp( 1.0 - vFlags.w / uDarkSight, 0.0, 1.0 ) ) ) : vColor.rgb;
			// A town's magic sun adds its light to the flood's (js/sun.js; none in a dungeon).
			light += sunLight( vWorld, vNormal );
			vec3 lit = mix( color.rgb * brighten( light, uBright ) * relief, color.rgb, glow );
			// A sheen on a fluid's top (Ken, 6 Dec 2026: the oils "very glossy"; water too, less), in the
			// world: its surface rippled by its texture's normals, a glint where that mirrors the light
			// (Blinn-Phong; the light the way vLight says where it comes from one side, else from over
			// it, as a dungeon's lights mostly are), and the light caught at a slant (Fresnel); each as
			// bright as the light there, so a pool shines only where it's lit.
			// On a top (vNormal up), weighed in rather than branched on.
			float gm = vFlags.z * step( 0.5, vNormal.z );
			vec2 rip = texture2D( uNormals, vTexCoord ).rg * 2.0 - 1.0;
			vec3 N = normalize( vec3( rip.x, -rip.y, 1.2 ) );	// a top's frame: x right, y back (FaceFrames' 0: B is y-)
			vec3 V = normalize( uEye - vWorld );
			vec3 one = side > 0.001 ? vec3( vLight.x, -vLight.y, vLight.z ) / side : vec3( 0.0, 0.0, 1.0 );
			vec3 L = normalize( mix( vec3( 0.0, 0.0, 1.0 ), one, min( side, 1.0 ) ) );
			float h = max( dot( N, normalize( L + V ) ), 0.0 );
			float glint = 0.2 * pow( h, 8.0 ) + 1.2 * pow( h, 100.0 );	// a broad shine and hot sparks in it
			float graze = pow( 1.0 - max( V.z, 0.0 ), 4.0 );
			lit += gm * brighten( light, uBright ) * ( glint + 0.5 * graze );
			color.a = max( color.a, gm * min( 1.0, glint ) );
			gl_FragColor = vec4( mix( lit, uFogColor, fog ), color.a * uAlpha );
		}
	`;
	// Brightness (Ken, 30 Nov 2026: "pretty much everything needs to be much brighter, but ambient
	// should not get a lot brighter"): a light's brightness above the unlit floor (b.y, World's
	// LightFloor) raised to the power b.x, 1/brightness: the floor stays where it is, full light
	// stays full, and all between rises, the dim most. Before that (Ken, 7 Dec 2026) the unlit's
	// light (Unlit, World's LightCurve[0]) is set to b.z (Renderer.unlit's), what's darker than it
	// (shade) in proportion, and what a light gives over it is added on, times the lights' gain (b.w,
	// Renderer.lightGain): a darker unlit takes away only its own share, not the lights'. The gain is
	// one for all three channels, no more than brings the brightest to full (Ken, 7 Dec 2026, d1:
	// each channel stopping at full on its own turned warm lights yellow), so a light keeps its colour.
	// Shared by the things lying about (js/play.js), bees, specks and paint.
	// uDim: levels taken off every light shown (Ken, 7 Dec 2026: hidden in pitch, "the world camera still
	// draws, but all light levels outside are, for rendering purposes, reduced by four"; setBright sets
	// it from render.dim): the brightest channel's level found back through the flood's curve
	// (lightCurveOf, js/world.js), less uDim, and the light scaled to that, its colour and shade kept.
	let BrightenSource = `
		const float Unlit = ${LightCurve[0].toFixed(6)};
		uniform float uDim;
		float dimCurve( float l ) { return ${LightFloor.toFixed(6)} + ${(1-LightFloor).toFixed(6)} * pow( ${LightAmbient.toFixed(6)} + ${(1-LightAmbient).toFixed(6)} * pow( max( l, 0.0 )/15.0, ${LightShape.toFixed(6)} ), ${LightBrightness.toFixed(6)} ); }
		float dimLevel( float v ) {
			float u = max( ( v - ${LightFloor.toFixed(6)} ) / ${(1-LightFloor).toFixed(6)}, 0.0 );
			float q = ( pow( u, ${(1/LightBrightness).toFixed(6)} ) - ${LightAmbient.toFixed(6)} ) / ${(1-LightAmbient).toFixed(6)};
			return q <= 0.0 ? 0.0 : 15.0 * pow( q, ${(1/LightShape).toFixed(6)} );
		}
		vec3 dimmed( vec3 light ) {
			if ( uDim <= 0.0 ) return light;
			float l = dimLevel( max( light.r, max( light.g, light.b ) ) );
			return light * ( dimCurve( max( l - uDim, 0.0 ) ) / max( dimCurve( l ), 0.0001 ) );
		}
		vec3 brighten( vec3 light, vec4 b ) {
			light = dimmed( light );
			vec3 over = light - Unlit;
			float most = max( over.r, max( over.g, over.b ) );
			float gain = most > 0.0 ? min( b.w, max( 1.0, ( 1.0 - b.z ) / most ) ) : b.w;
			vec3 lit = min( b.z + gain * over, max( light, 1.0 ) );
			light = mix( light * ( b.z / Unlit ), lit, step( Unlit, light ) );
			vec3 above = clamp( ( light - b.y ) / ( 1.0 - b.y ), 0.0, 1.0 );
			return mix( light, b.y + ( 1.0 - b.y ) * pow( above, vec3( b.x ) ) + max( light - 1.0, vec3( 0.0 ) ), step( b.y, light ) );	// under the floor (shade, corners): as it was; past full (a hot core), as much past
		}
	`;
	blockFragmentSource = blockFragmentSource.replace( 'void main() {', BrightenSource + SunLightSource + '\n\t\tvoid main() {' );	// SunLightSource: js/sun.js
	// The lantern's light at a vertex, as World.vertexColor reads the flood's, from the lantern's own
	// flood (uLantern) in the cells its code names (World's QuadCode): flat, its own cell; smooth, the
	// average of the cells its mask names, shaded by their count (AoShade); each level by the flood's
	// curve (World's LightCurve, lightCurveOf, lightAt), in the light's own colour (lightOfLevels).
	let glslNum = (v) => v.toFixed(6);	// a number as GLSL's float
	let LanternSource = `
		const float LanternB = ${glslNum(LanternBox)};
		float lanternCurve( float l ) { return ${glslNum(LightFloor)} + ${glslNum(1-LightFloor)} * pow( ${glslNum(LightAmbient)} + ${glslNum(1-LightAmbient)} * pow( l/15.0, ${glslNum(LightShape)} ), ${glslNum(LightBrightness)} ); }
		float lanternAt( float level ) {
			float l0 = floor( level );
			return l0 >= 15.0 ? lanternCurve( 15.0 ) : mix( lanternCurve( l0 ), lanternCurve( l0 + 1.0 ), level - l0 );
		}
		vec3 lanternColor( vec3 v ) {	// World's lightOfLevels: the brightest channel's brightness, in the light's own colour
			float m = max( v.r, max( v.g, v.b ) ), c0 = lanternCurve( 0.0 ), over = ( lanternAt( m ) - c0 ) / ( 1.0 - c0 );
			return c0 + over * ( vec3( lanternAt( 15.0 - ( m - v.r ) ), lanternAt( 15.0 - ( m - v.g ) ), lanternAt( 15.0 - ( m - v.b ) ) ) - c0 );
		}
		vec3 lanternLevels( vec3 cell ) {
			vec3 l = cell - uLanternAt.xyz;
			if ( l.x < 0.0 || l.y < 0.0 || l.z < 0.0 || l.x >= LanternB || l.y >= LanternB || l.z >= LanternB ) return vec3( 0.0 );
			float e = floor( texture2DLod( uLantern, vec2( ( l.x + LanternB*l.y + 0.5 ) / ( LanternB*LanternB ), ( l.z + 0.5 ) / LanternB ), 0.0 ).r * 255.0 + 0.5 );
			return e > 0.5 ? max( vec3( 0.0 ), uLanternLight.rgb - ( uLanternLight.a - e ) ) : vec3( 0.0 );
		}
		vec3 lanternLight( vec3 pos, vec3 n, float code, float shade ) {
			if ( code >= ${glslNum(LanternFlat)} ) {
				float h = code - ${glslNum(LanternFlat)};
				vec3 hi = vec3( mod( h, 2.0 ), mod( floor( h/2.0 ), 2.0 ), floor( h/4.0 ) );
				vec3 v = lanternLevels( floor( pos ) - hi );
				return lanternColor( v ) * shade;
			}
			vec3 an = abs( n );
			vec3 t1 = an.x > 0.5 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );	// the tangents, x before y before z
			vec3 t2 = an.z > 0.5 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 0.0, 0.0, 1.0 );
			vec3 layer = ( floor( pos - n*0.5 ) + n ) * an;
			float r1 = floor( dot( pos, t1 ) + 0.5 ) - 1.0, r2 = floor( dot( pos, t2 ) + 0.5 ) - 1.0;
			vec3 sum = vec3( 0.0 );
			float count = 0.0, m = code;
			for ( int b=0 ; b<4 ; ++b ) {
				float bit = mod( m, 2.0 );
				m = floor( m/2.0 );
				if ( bit > 0.5 ) {
					sum += lanternLevels( layer + t1 * ( r1 + mod( float(b), 2.0 ) ) + t2 * ( r2 + floor( float(b)/2.0 ) ) );
					count += 1.0;
				}
			}
			if ( count < 0.5 ) return vec3( 0.0 );
			sum /= count;
			float ao = count < 1.5 ? ${glslNum(AoShade[0])} : count < 2.5 ? ${glslNum(AoShade[1])} : count < 3.5 ? ${glslNum(AoShade[2])} : ${glslNum(AoShade[3])};
			return lanternColor( sum ) * ao * shade;
		}
	`;
	blockVertexSource = blockVertexSource.replace( 'void main() {', LanternSource + '\n\t\tvoid main() {' );

	// Each face's tangent frame, in the order of World's faceOf: up, down, front, back, left,
	// right. T is the way its texture's u grows (the image's right), B the image's up (v shrinks:
	// the atlas's v=0 is an image's top row), N out of the face; js/world.js, pushVertices, lays
	// the u and v of each face this way.
	// The frames are written into the shader as constants (faceFrameT, B, N: a face's index to its
	// vector), not sent as uniform arrays indexed by the face: on this phone's GPU (Ocular's WebView,
	// 6 Dec 2026), uFaceN[f] read nothing for a face whose index came out of its flags, so the oils'
	// sheen never showed, nor, it seems, those faces' relief.
	function FaceFrameSource() {
		let fn = (name,v) => {
			let vec = (k) => 'vec3( '+v.slice( 3*k, 3*k+3 ).map( n => n.toFixed(1) ).join(', ')+' )';
			let body = vec(5);
			for( let k=4 ; k>=0 ; --k ) body = 'f == '+k+' ? '+vec(k)+' : '+body;
			return '\n\t\tvec3 faceFrame'+name+'( int f ) { return '+body+'; }';
		};
		return fn( 'T', FaceFrames.T ) + fn( 'B', FaceFrames.B ) + fn( 'N', FaceFrames.N ) + '\n';
	}
	let FaceFrames = {
		T: [  1,0,0,   1,0,0,   1,0,0,  -1,0,0,   0,-1,0,  0,1,0 ],
		B: [  0,-1,0,  0,-1,0,  0,0,1,   0,0,1,   0,0,1,   0,0,1 ],
		N: [  0,0,1,   0,0,-1,  0,-1,0,  0,1,0,  -1,0,0,   1,0,0 ],
	};
	blockVertexSource = blockVertexSource.replace( 'void main() {', FaceFrameSource() + '\t\tvoid main() {' );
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

	// The queue of chunks to redraw (Renderer.buildChunksTimed): a chunk beside the view waits till
	// it has gone this long (s) unchanged before its turn, one behind it (further round than
	// ChunkBehindCos from where one looks) this long, so a light carried past is often gone, and the
	// chunk as it was, before they're reached; and none waits more than ChunkMostWait since it was
	// queued, though it change all the while. ChunkTier: scores apart per tier; ChunkLater: not this frame.
	let ChunkSideWait = 0.3;
	let ChunkBehindWait = 1.0;
	let ChunkMostWait = 4.0;
	let ChunkBehindCos = -0.3;
	let ChunkTier = 1e6;
	let ChunkLater = 1e9;
	let byScore = (a,b) => a.score - b.score;

	class Renderer {
		constructor(openGl) {
			let gl = this.gl = openGl.gl;
			let canvas = this.canvas = openGl.canvas; 
			canvas.renderer = this;

			this.pickBlock = new PickBlock(gl);
			// Its parts' times each frame, in the performance log (js/perf.js): the chunks' solid and see-through
			// faces, and each hook's draw.
			this.perf = {};
			for( let k of [ 'solid', 'trans', 'paint', 'things', 'specks', 'bees', 'entities', 'combat', 'gas', 'sun', 'glows', 'held', 'shapes' ] ) this.perf[k] = Perf.section( 'draw.'+k );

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
			// And in oil (Ken, 6 Dec 2026): naphtha's motor-oil amber at 3 blocks, pitch's black at 1,
			// each set in the settings. A fluid block names its fog (BlockData fog); water's is waterFog.
			this.fluidFogs = { water: this.waterFog,
				naphtha: { color: [ 0.42, 0.24, 0.05 ], near: 0, far: 3 },
				pitch: { color: [ 0.03, 0.025, 0.02 ], near: 0, far: 1 } };
			this.underwater = null;	// the fluid block the eye is in, or null (set each frame by the game: index.html)
			// With the eye in marsh gas (js/gas.js, haze: how thick, 0..1, set each frame by the game), a green
			// haze, nearer as it's thicker, from the usual far to gasFar.
			this.gasHaze = 0;
			this.gasFog = { color: [ 0.2, 0.4, 0.22 ], near: 0, far: 20 };
			this.gasFar = 3;
			this.aPos		= gl.getAttribLocation( program, "aPos" );
			this.aColor		= gl.getAttribLocation( program, "aColor" );
			this.aTexCoord	= gl.getAttribLocation( program, "aTexCoord" );
			this.aLight		= gl.getAttribLocation( program, "aLight" );
			this.aLantern	= gl.getAttribLocation( program, "aLantern" );
			this.uLantern	= gl.getUniformLocation( program, "uLantern" );
			this.uLanternAt	= gl.getUniformLocation( program, "uLanternAt" );
			this.uLanternLight	= gl.getUniformLocation( program, "uLanternLight" );
			this.uTint			= gl.getUniformLocation( program, "uTint" );
			this.uAlpha			= gl.getUniformLocation( program, "uAlpha" );
			this.uLanternMiddle	= gl.getUniformLocation( program, "uLanternMiddle" );
			this.uEye	= gl.getUniformLocation( program, "uEye" );
			// The lantern's flood, as a texture (World.floodLantern's reach, a byte a cell), sent when
			// the world's lanternVersion moves on (lanternTexture).
			this.lanternTex = gl.createTexture();
			this.lanternWorld = null;
			this.lanternVersion = -1;
			gl.activeTexture( gl.TEXTURE2 );
			gl.bindTexture( gl.TEXTURE_2D, this.lanternTex );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			gl.pixelStorei( gl.UNPACK_ALIGNMENT, 1 );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.LUMINANCE, LanternBox*LanternBox, LanternBox, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array( LanternBox*LanternBox*LanternBox ) );
			gl.pixelStorei( gl.UNPACK_ALIGNMENT, 4 );
			gl.activeTexture( gl.TEXTURE0 );
			if( gl.getParameter( gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS ) < 1 ) throw new Error( 'Renderer: this GPU reads no textures in a vertex shader (MAX_VERTEX_TEXTURE_IMAGE_UNITS 0), which the lantern\'s light needs (design.md, "Light: the flood, the chunk queue and the lantern")' );
			// Every mesh's faces are drawn by one list of indices, 0 1 2 2 3 0 for each face's four
			// vertices (World's Mesh), as many as a mesh may hold (MaxQuads).
			let indices = new Uint16Array( 6*MaxQuads );
			for( let q=0 ; q<MaxQuads ; ++q ) indices.set( [ 4*q, 4*q+1, 4*q+2, 4*q+2, 4*q+3, 4*q ], 6*q );
			this.quadIndices = gl.createBuffer();
			gl.bindBuffer( gl.ELEMENT_ARRAY_BUFFER, this.quadIndices );
			gl.bufferData( gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW );
			// The meshes a chunk is laid in, used again for each (World's Mesh: they grow, then allocate nothing).
			// The last frame's redrawing (buildChunksTimed): chunks redrawn, skipped as they were, still
			// waiting, the ms it took; and redrawn and skipped in all.
			this.chunkStats = { built: 0, skipped: 0, waiting: 0, ms: 0, builtAll: 0, skippedAll: 0 };
			this.meshSolid = new Mesh();
			this.meshTrans = new Mesh();
			this.uNormals	= gl.getUniformLocation( program, "uNormals" );
			this.uRelief	= gl.getUniformLocation( program, "uRelief" );
			this.uDarkSight	= gl.getUniformLocation( program, "uDarkSight" );
			this.uWater		= gl.getUniformLocation( program, "uWater" );
			this.uBright	= gl.getUniformLocation( program, "uBright" );
			this.uSun		= gl.getUniformLocation( program, "uSun" );
			this.sun = null;		// a town's magic sun (js/sun.js, MagicSun: x, y, z, strength, world), lighting its world; none in a dungeon
			// How bright light looks (BrightenSource): 1 as the flood lights it; more lifts all but
			// the unlit floor. The pack's settings set it (js/settings.js).
			this.brightness = LightBrightness;	// Ken, 30 Nov 2026: "pretty much everything needs to be much brighter"; the light's curve is made for it (js/world.js)
			// The lights' gain (BrightenSource): 1 as the curve has it, up to World's LightGainMost, where
			// a range 3 light's middle shows full (Ken, 7 Dec 2026). The pack's settings set it.
			this.lightGain = 1;
			// How unlit stone shows, of full (BrightenSource): World's LightUnlit as the curve has it, 0
			// black (Ken, 7 Dec 2026: d1, a slider to pull it down). The pack's settings set it.
			this.unlit = LightUnlit;
			// Water one sees into (the block shader): how much of its texture's alpha it keeps looking
			// straight down (clear), how fast a slant thickens it (slant: 1 is thick at grazing, more
			// sooner), and the distance in blocks it starts thickening at (hold) and is thick by (full).
			this.water = { clear: 0.45, slant: 1.3, hold: 2, full: 10 };	// clear: 0.25 looked too clear (Ken, 30 Nov 2026)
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
			gl.uniform1i(  this.uLantern, 2 );

			// The block textures and their normal maps: two compressed atlases, loaded by
			// loadBlockAtlas() before anything is drawn.
			this.colourAtlas = null;
			this.normalAtlas = null;
			this.drawEntities = null;	// draws the entities, likewise (js/entities.js); none until set
			this.drawSpecks = null;		// draws the river's specks, likewise (js/specks.js); none until set
			this.drawBees = null;		// draws the bees round their hives, likewise (js/bees.js); none until set
			this.drawThings = null;		// draws what isn't a block, given the renderer, between the solid and see-through blocks (js/play.js); none until set
			this.drawGlows = null;		// draws the flames, likewise, after the see-through blocks (js/flame.js); none until set
			this.drawSun = null;		// draws a town's magic sun, likewise, before the flames (js/sun.js); none until set
			this.drawPaint = null;		// draws the bone-meal dust on the floors, likewise, first (js/floorPaint.js); none until set
			this.drawGas = null;		// draws the marsh gas's sheets, after the see-through blocks (js/gas.js); none until set
			this.drawShapes = null;		// draws block shapes apart from the grid, moved (a portcullis lifted: js/play.js), with this program, after the solid blocks (drawShape); none until set
			this.drawHeld = null;		// draws what's in one's hand (js/combat.js), with this program, over everything, the depth cleared first; none until set
			this.drawCombat = null;		// draws the fight's flying bits (js/combat.js), its own program, with the entities; none until set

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
			if( this.world ) for( let i=0 ; i<this.chunks.length ; ++i ) {
				this.queueChunk( this.world, this.chunks[i], true );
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
			gl.enableVertexAttribArray( this.aLantern );
			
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
			gl.uniform3f( this.uTint, 1, 1, 1 );
			gl.uniform1f( this.uAlpha, 1 );
			gl.uniform1f( this.uDarkSight, this.darkSight );
			let w = this.water;
			gl.uniform4f( this.uWater, w.clear, w.slant, w.hold, 1 / (w.full - w.hold) );
			setBright( gl, this.uBright, this );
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
			this.lanternTexture();
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.colourAtlas );

			if ( chunks != null )
			{
				Perf.start( this.perf.solid );
				for ( var i = 0; i < chunks.length; i++ )
				{
					if ( chunks[i].bSolid != null && chunks[i].bSolid.vertices > 0 )	// an empty chunk draws nothing
						this.drawBuffer( chunks[i].bSolid );
				}
				Perf.stop( this.perf.solid );
				if( this.drawShapes ) { Perf.start( this.perf.shapes ); this.drawShapes( this ); Perf.stop( this.perf.shapes ); }	// blocks' shapes on the move, as solid blocks

				// The things lying about (js/play.js), after the solid blocks and before the
				// see-through ones, so water in front of them covers them. They use their own
				// program; this one's state comes back after.
				if( this.drawPaint || this.drawThings || this.drawSpecks || this.drawBees || this.drawEntities || this.drawCombat ) {
					gl.disableVertexAttribArray( this.aPos );
					gl.disableVertexAttribArray( this.aColor );
					gl.disableVertexAttribArray( this.aTexCoord );
					gl.disableVertexAttribArray( this.aLight );
					gl.disableVertexAttribArray( this.aLantern );
					if( this.drawPaint ) { Perf.start( this.perf.paint ); this.drawPaint( this ); Perf.stop( this.perf.paint ); }
					if( this.drawThings ) { Perf.start( this.perf.things ); this.drawThings( this ); Perf.stop( this.perf.things ); }
					if( this.drawSpecks ) { Perf.start( this.perf.specks ); this.drawSpecks( this ); Perf.stop( this.perf.specks ); }
					if( this.drawBees ) { Perf.start( this.perf.bees ); this.drawBees( this ); Perf.stop( this.perf.bees ); }
					if( this.drawEntities ) { Perf.start( this.perf.entities ); this.drawEntities( this ); Perf.stop( this.perf.entities ); }
					if( this.drawCombat ) { Perf.start( this.perf.combat ); this.drawCombat( this ); Perf.stop( this.perf.combat ); }
					gl.useProgram( this.blockShaders.program );
					gl.enableVertexAttribArray( this.aPos );
					gl.enableVertexAttribArray( this.aColor );
					gl.enableVertexAttribArray( this.aTexCoord );
					gl.enableVertexAttribArray( this.aLight );
					gl.enableVertexAttribArray( this.aLantern );
					gl.activeTexture( gl.TEXTURE2 );
					gl.bindTexture( gl.TEXTURE_2D, this.lanternTex );
					gl.activeTexture( gl.TEXTURE0 );
					gl.bindTexture( gl.TEXTURE_2D, this.colourAtlas );
				}


				// See-through faces show from both sides: from inside water one sees its surface, and
				// where it meets air beside (Ken, 1 Dec 2026: "i still need to see the interface
				// between the water i am in and the air above or nearby").
				gl.disable( gl.CULL_FACE );
				Perf.start( this.perf.trans );
				for ( var i = 0; i < chunks.length; i++ )
				{
					if ( chunks[i].bTrans != null && chunks[i].bTrans.vertices > 0 )	// an empty chunk draws nothing
						this.drawBuffer( chunks[i].bTrans );
				}
				Perf.stop( this.perf.trans );
				gl.enable( gl.CULL_FACE );
			}
			
			mat4.identity( this.modelMatrix );
			gl.uniformMatrix4fv( this.uModelMat, false, this.modelMatrix );

			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aColor );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );
			gl.disableVertexAttribArray( this.aLantern );

			// The marsh gas (js/gas.js), after the see-through blocks: with gas in view it copies the screen as
			// drawn so far and draws it again through the gas, rippled (texture units 3 and 4, left on 0); its own program.
			if( this.drawGas ) {
				Perf.start( this.perf.gas ); this.drawGas( this ); Perf.stop( this.perf.gas );
				gl.useProgram( this.blockShaders.program );
			}
			// A town's magic sun (js/sun.js), over everything see-through; its own program.
			if( this.drawSun ) {
				Perf.start( this.perf.sun ); this.drawSun( this ); Perf.stop( this.perf.sun );
				gl.useProgram( this.blockShaders.program );
			}
			// What glows through everything see-through, last: a fire gout's flame (js/flame.js),
			// added to what's behind it, hiding nothing. Its own program; this one's comes back after.
			if( this.drawGlows ) {
				Perf.start( this.perf.glows ); this.drawGlows( this ); Perf.stop( this.perf.glows );
				gl.useProgram( this.blockShaders.program );
			}
			// What's in one's hand, over everything, the very last: nearer than any wall, it never
			// goes into one. Its depth is cleared first, so anything drawn after it would show
			// through walls (Ken, 8 Dec 2026: the flames did, when they came after it).
			if( this.drawHeld && chunks != null ) {
				for( let a of [ this.aPos, this.aColor, this.aTexCoord, this.aLight, this.aLantern ] ) gl.enableVertexAttribArray( a );
				gl.activeTexture( gl.TEXTURE2 );
				gl.bindTexture( gl.TEXTURE_2D, this.lanternTex );
				gl.activeTexture( gl.TEXTURE0 );
				gl.bindTexture( gl.TEXTURE_2D, this.colourAtlas );
				gl.clear( gl.DEPTH_BUFFER_BIT );
				Perf.start( this.perf.held ); this.drawHeld( this ); Perf.stop( this.perf.held );
				for( let a of [ this.aPos, this.aColor, this.aTexCoord, this.aLight, this.aLantern ] ) gl.disableVertexAttribArray( a );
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
			// A world drawn before (the game's, back from the overview) keeps its chunks, built, and
			// its queue of those to redraw.
			if( world.renderChunks && world.renderChunkSize == chunkSize ) {
				this.chunks = world.renderChunks;
				return;
			}
			world.renderQueue = [];
			
			// Create chunk list
			var chunks = this.chunks = [];
			for ( var x = 0; x < world.sx; x += chunkSize ) {
				for ( var y = 0; y < world.sy; y += chunkSize ) {
					for ( var z = 0; z < world.sz; z += chunkSize ) {
						chunks.push( {
							index: [ Math.floor(x/chunkSize), Math.floor(y/chunkSize), Math.floor(z/chunkSize) ],
							start: [ x, y, z ],
							end: [ Math.min( world.sx, x + chunkSize ), Math.min( world.sy, y + chunkSize ), Math.min( world.sz, z + chunkSize ) ],
							dirty: false,
							queued: false,	// in world.renderQueue (queueChunk)
							queuedAt: 0,	// s (performance.now) it was queued
							changedAt: 0,	// s it was last changed, queued or not
							score: 0,		// its place in the queue this frame (buildChunksTimed)
							sig: null		// what its faces were laid from (chunkSig), or null: redraw it whatever
						} );
					}
				}
			}
			world.renderChunks = chunks;
			world.renderChunkSize = chunkSize;
			for( let chunk of chunks ) this.queueChunk( world, chunk, true );
		}

		// Chunk of world to be redrawn: marked dirty and queued (world.renderQueue) if it isn't.
		// force: redraw it even if what it's laid from looks as it was (the atlas, a whole world
		// changed), else it's skipped then (buildChunksTimed, chunkSig).
		queueChunk( world, chunk, force )
		{
			chunk.dirty = true;
			if( force ) chunk.sig = null;
			chunk.changedAt = performance.now() / 1000;
			if( chunk.queued ) return;
			chunk.queued = true;
			chunk.queuedAt = chunk.changedAt;
			world.renderQueue.push( chunk );
		}

		// onWorldChanged()
		//
		// The whole world changed (World.bulkChangeEnd): every chunk is redrawn.

		onWorldChanged()
		{
			for ( let chunk of this.chunks ) {
				this.queueChunk( this.world, chunk, true );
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
					this.queueChunk( world, chunk, false );
				}
			}
		}

		// buildChunks( count ): redraws up to count dirty chunks, in the world's order (a Test Box
		// redraws them all before a shot: js/box.js). The game redraws by buildChunksTimed.
		buildChunks( count )
		{
			for ( let i = 0; i < this.chunks.length && count > 0; i++ )
			{
				if ( this.chunks[i].dirty ) { this.buildChunk( this.chunks[i] ); count--; }
			}
		}

		// The chunks a frame redraws (Ken, 6 Dec 2026: "enqueue the chunk rebuilds, and rebuild only
		// what the player can actually see, nearest and most central first, the farther parts that
		// can be seen, and then, lazy, to left and right, and then, lazier, behind them ... if they're
		// really moving, they will pass right through and be gone before certain chunks get rebuilt,
		// and those chunks will return to normal, simply disenqueued ... we give this process a ms
		// budget, say until about 10ms is consumed"). The world's queue (queueChunk), each frame:
		//   - in view (in the cone round where one looks, wide enough for the screen's corners, and a
		//     chunk's half-diagonal more): nearest and most central first (its distance, more the
		//     further off the view's middle it is);
		//   - beside (not in view, not behind): once it has gone ChunkSideWait unchanged, nearest first;
		//   - behind (more than ChunkBehindCos round from where one looks): once it has gone
		//     ChunkBehindWait unchanged, nearest first;
		//   (either, once queued ChunkMostWait, whatever);
		// redrawn in that order till ms is spent. Before each, what it's laid from (chunkSig: its
		// blocks and light and the lights near it, with a block round it) is looked at: if it's as
		// when it was last drawn (a lantern carried in and out again before its turn), it's dropped
		// from the queue, not redrawn. Frustum only: a chunk behind a wall but in view is in view.
		// Before the camera is first set (the first frame), in the order queued. Nothing allocated
		// but what the meshes and GL buffers take.
		buildChunksTimed( ms )
		{
			let world = this.world, q = world.renderQueue;
			if( !q ) throw new Error( 'Renderer.buildChunksTimed: the world has no renderQueue (setWorld makes it)' );
			let stats = this.chunkStats;
			stats.built = 0; stats.skipped = 0; stats.waiting = 0;
			if( !q.length ) { stats.ms = 0; return; }
			let t0 = performance.now(), now = t0/1000;
			let eye = this.camPos, m = this.viewMatrix;
			if( eye ) {
				let fx = -m[2], fy = -m[6], fz = -m[10];
				let aspect = this.gl.viewportWidth / this.gl.viewportHeight, half = Math.tan( this.fov*Math.PI/360 );
				let cone = Math.atan( half*Math.sqrt( 1 + aspect*aspect ) ), r = this.chunkSize*0.87;
				for( let k=0 ; k<q.length ; ++k ) {
					let c = q[k];
					let dx = (c.start[0]+c.end[0])/2 - eye[0], dy = (c.start[1]+c.end[1])/2 - eye[1], dz = (c.start[2]+c.end[2])/2 - eye[2];
					let d = Math.sqrt( dx*dx + dy*dy + dz*dz ), cos = d > 0 ? ( dx*fx + dy*fy + dz*fz )/d : 1;
					let off = Math.acos( Math.max( -1, Math.min( 1, cos ) ) );
					let seen = d <= r || off <= cone + Math.asin( Math.min( 1, r/d ) );
					let still = now - c.changedAt, long = now - c.queuedAt >= ChunkMostWait;
					if( seen ) c.score = d*( 1 + 2*off );
					else if( cos > ChunkBehindCos ) c.score = still >= ChunkSideWait || long ? ChunkTier + d : ChunkLater;
					else c.score = still >= ChunkBehindWait || long ? 2*ChunkTier + d : ChunkLater;
				}
				q.sort( byScore );
			}
			let k = 0;
			for( ; k<q.length ; ++k ) {
				let c = q[k];
				if( !c.dirty ) { c.queued = false; continue; }	// redrawn meanwhile (buildChunks)
				if( c.score >= ChunkLater ) break;	// the rest wait their turn
				if( performance.now() - t0 >= ms ) break;
				c.queued = false;
				if( c.sig !== null && this.chunkSig( world, c ) === c.sig ) { c.dirty = false; stats.skipped++; continue; }
				this.buildChunk( c );
				stats.built++;
			}
			q.copyWithin( 0, k );	// those not reached stay, in order
			q.length -= k;
			stats.waiting = q.length;
			stats.ms = performance.now() - t0;
			stats.builtAll += stats.built; stats.skippedAll += stats.skipped;
		}

		// What chunk's faces are laid from, as a number: its blocks and their light, with a block
		// round it (a face's light is its neighbour's), and which lights reach it (World.lightsNear,
		// whose places turn its faces' shading). A hash (FNV-1a), allocating nothing.
		chunkSig( world, c )
		{
			let L = world.light, cells = world.cells, l0 = L.level[0], l1 = L.level[1], l2 = L.level[2];
			let x0 = Math.max( 0, c.start[0]-1 ), y0 = Math.max( 0, c.start[1]-1 ), z0 = Math.max( 0, c.start[2]-1 );
			let x1 = Math.min( world.sx, c.end[0]+1 ), y1 = Math.min( world.sy, c.end[1]+1 ), z1 = Math.min( world.sz, c.end[2]+1 );
			let h = 0x811c9dc5 | 0;
			for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) {
				let i = x*world.strideX + y*world.strideY + z0;
				for( let z=z0 ; z<z1 ; ++z, ++i ) {
					h = Math.imul( h ^ cells[i], 16777619 );
					h = Math.imul( h ^ ( l0[i] | l1[i] << 4 | l2[i] << 8 ), 16777619 );
				}
			}
			let s = L.sources, bx0 = c.start[0], by0 = c.start[1], bz0 = c.start[2], bx1 = c.end[0]-1, by1 = c.end[1]-1, bz1 = c.end[2]-1;
			for( let k=0 ; k<s.length ; ++k ) {	// as World.lightsNear picks them
				let q = s[k], d = Math.max(0,bx0-q.x,q.x-bx1) + Math.max(0,by0-q.y,q.y-by1) + Math.max(0,bz0-q.z,q.z-bz1);
				if( d < q.reach ) h = Math.imul( h ^ ( q.i + 1 ), 16777619 );
			}
			return h;
		}

		// Lays chunk's faces afresh, into its GL buffers, and notes what they were laid from (chunkSig).
		buildChunk( chunk )
		{
			let gl = this.gl, world = this.world;
			let vSolid = this.meshSolid, vTrans = this.meshTrans;
			vSolid.reset(); vTrans.reset();
			// The lights that can reach this chunk, for the way each face is lit.
			world.chunkLights = world.lightsNear( chunk.start[0], chunk.start[1], chunk.start[2], chunk.end[0]-1, chunk.end[1]-1, chunk.end[2]-1 );
			for ( let x = chunk.start[0]; x < chunk.end[0]; x++ ) {
				for ( let y = chunk.start[1]; y < chunk.end[1]; y++ ) {
					for ( let z = chunk.start[2]; z < chunk.end[2]; z++ ) {
						if ( world.getBlock(x,y,z).neverRender ) continue;
						world.pushVertices( vSolid, vTrans, x, y, z );
						world.pushWet( vSolid, vTrans, x, y, z );	// the water round what soaks there (World.wet)
					}
				}
			}
			if ( chunk.bSolid ) gl.deleteBuffer( chunk.bSolid );
			if ( chunk.bTrans ) gl.deleteBuffer( chunk.bTrans );
			chunk.bSolid = gl.createBuffer();
			chunk.bTrans = gl.createBuffer();
			chunk.bSolid.quads = vSolid.quads;
			chunk.bTrans.quads = vTrans.quads;
			chunk.bSolid.vertices = vSolid.vertices;
			chunk.bTrans.vertices = vTrans.vertices;
			gl.bindBuffer( gl.ARRAY_BUFFER, chunk.bSolid );
			gl.bufferData( gl.ARRAY_BUFFER, vSolid.bytes(), gl.STATIC_DRAW );
			gl.bindBuffer( gl.ARRAY_BUFFER, chunk.bTrans );
			gl.bufferData( gl.ARRAY_BUFFER, vTrans.bytes(), gl.STATIC_DRAW );
			chunk.dirty = false;
			chunk.sig = this.chunkSig( world, chunk );
		}

		// shapeBuffers( world, cells )
		//
		// A shape of blocks apart from the grid, to draw moved (drawShape; a lifted portcullis,
		// js/play.js): the faces of each of cells, [ x, y, z, block ], the block as given, not the
		// grid's there now, lit by the world's light there now. freeShape frees it.

		shapeBuffers( world, cells, shaded = false )
		{
			let gl = this.gl, vSolid = this.meshSolid, vTrans = this.meshTrans;
			vSolid.reset(); vTrans.reset();
			let lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
			for( let c of cells ) for( let i=0 ; i<3 ; ++i ) { lo[i] = Math.min( lo[i], c[i] ); hi[i] = Math.max( hi[i], c[i] ); }
			world.chunkLights = world.lightsNear( lo[0], lo[1], lo[2], hi[0], hi[1], hi[2] );
			for( let [x,y,z,block] of cells ) world.pushVertices( vSolid, vTrans, x, y, z, block, shaded );	// shaded: lit apart from the world (World.pushVertices; genuinely optional)
			let buffer = (v) => {
				let b = gl.createBuffer();
				b.quads = v.quads;
				b.vertices = v.vertices;
				gl.bindBuffer( gl.ARRAY_BUFFER, b );
				gl.bufferData( gl.ARRAY_BUFFER, v.bytes(), gl.STATIC_DRAW );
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

		// drawShapeAt( shape, matrix, tint, alpha )
		//
		// Draws a shape of shapeBuffers placed by matrix (a mat4), its light times tint ([r,g,b]): one
		// made shaded, lit apart from the world, takes its light from tint (js/combat.js, the weapon in
		// one's hand). alpha (optional, 1 by default: opaque) under 1 draws it see-through, a held door
		// (Ken, 8 Dec 2026: "if the held door can be drawn slightly translucent, do it"): its far faces
		// hidden by its near ones, as the depth is written. With this program (drawHeld, drawShapes).

		drawShapeAt( shape, matrix, tint, alpha = 1 )
		{
			let gl = this.gl;
			gl.uniformMatrix4fv( this.uModelMat, false, matrix );
			gl.uniform3f( this.uTint, tint[0], tint[1], tint[2] );
			gl.uniform1f( this.uAlpha, alpha );
			if( shape.solid.vertices > 0 ) this.drawBuffer( shape.solid );
			if( shape.trans.vertices > 0 ) { gl.disable( gl.CULL_FACE ); this.drawBuffer( shape.trans ); gl.enable( gl.CULL_FACE ); }
			gl.uniform3f( this.uTint, 1, 1, 1 );
			gl.uniform1f( this.uAlpha, 1 );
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

		// The fog to draw with now: the fluid's with the eye in one (water's, naphtha's, pitch's), else the usual.
		fogNow() {
			if( !this.underwater && this.gasHaze > 0 ) { this.gasFog.far = this.fog.far + ( this.gasFar - this.fog.far )*this.gasHaze; return this.gasFog; }
			if( !this.underwater ) return this.fog;
			let name = this.underwater.fog || 'water', f = this.fluidFogs[name];	// a fluid that names none is water (BlockData fog)
			if( !f ) throw new Error( 'Renderer.fogNow: '+this.underwater.id+'\'s fog is '+name+', none of Renderer.fluidFogs ('+Object.keys(this.fluidFogs).join(', ')+')' );
			return f;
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

		// The world's lantern (World.setLantern) for the block shader: its flood sent again if it changed
		// (or the world did), bound to texture unit 2, and its uniforms; none, uLanternAt.w 0.
		lanternTexture()
		{
			let gl = this.gl, w = this.world, l = w && w.lantern;
			if( !this.camPos ) throw new Error( 'Renderer.lanternTexture: no camera: setCamera before draw' );
			gl.uniform3f( this.uEye, this.camPos[0], this.camPos[1], this.camPos[2] );	// the sheen's (block shader), with the lantern's each frame
			gl.activeTexture( gl.TEXTURE2 );
			gl.bindTexture( gl.TEXTURE_2D, this.lanternTex );
			if( !l ) { gl.uniform4f( this.uLanternAt, 0, 0, 0, 0 ); return; }
			if( this.lanternWorld !== w || this.lanternVersion !== w.lanternVersion ) {
				gl.pixelStorei( gl.UNPACK_ALIGNMENT, 1 );
				gl.texSubImage2D( gl.TEXTURE_2D, 0, 0, 0, LanternBox*LanternBox, LanternBox, gl.LUMINANCE, gl.UNSIGNED_BYTE, l.reach );
				gl.pixelStorei( gl.UNPACK_ALIGNMENT, 4 );
				this.lanternWorld = w;
				this.lanternVersion = w.lanternVersion;
			}
			gl.uniform4f( this.uLanternAt, l.x0, l.y0, l.z0, 1 );
			gl.uniform4f( this.uLanternLight, l.light[0], l.light[1], l.light[2], l.most );
			gl.uniform3f( this.uLanternMiddle, l.x+0.5, l.y+0.5, l.z+0.5 );
		}

		drawBuffer( buffer )
		{
			var gl = this.gl;
			
			gl.bindBuffer( gl.ARRAY_BUFFER, buffer );

			// The packed vertex (js/world.js, Mesh): 3 floats of position, 2 unsigned shorts of texture
			// coordinates, 4 unsigned bytes of colour (its 4th the face), 3 signed bytes of the light's
			// way; each face's four vertices drawn by the shared indices (quadIndices).
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, VertexBytes, 0 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.UNSIGNED_SHORT, true, VertexBytes, 12 );
			gl.vertexAttribPointer( this.aColor, 4, gl.UNSIGNED_BYTE, true, VertexBytes, 16 );
			gl.vertexAttribPointer( this.aLight, 3, gl.BYTE, true, VertexBytes, 20 );
			gl.vertexAttribPointer( this.aLantern, 1, gl.UNSIGNED_BYTE, false, VertexBytes, 23 );
			gl.bindBuffer( gl.ELEMENT_ARRAY_BUFFER, this.quadIndices );
			gl.drawElements( gl.TRIANGLES, 6*buffer.quads, gl.UNSIGNED_SHORT, 0 );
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