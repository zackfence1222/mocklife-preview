// Local Khumbu R7/R8 environment factory. Asset shaders are preserved from
// assets/khumbu3d/journey-{environment,terrain-material,materials}.mjs.
// All Three objects use the injected PR7 v180 instance, including the climber.
export function createSnowFieldToolkit(T){
// Adapted from MockLife's complete Khumbu R7/R8 runtime; geometry and PBR
// shader response are preserved. Only the selected material is instantiated.


function geometry(p,i,u){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p instanceof Float32Array?p:new Float32Array(p),3));g.setIndex(new T.BufferAttribute(i instanceof Uint32Array?i:new Uint32Array(i),1));if(u)g.setAttribute('uv',new T.BufferAttribute(u instanceof Float32Array?u:new Float32Array(u),2));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}

function collisionGeometry(vertices,indices){
 const meshGeometry=geometry(vertices,indices);
 // Ground lookup refers to source triangle IDs. BVH sorting must not change
 // the shared index buffer used by the measured surface and the Rapier motor.
 meshGeometry.computeBoundsTree({indirect:true});
 return meshGeometry;
}

// A small spatial index gives boots exact support on the sculpted ice without
// ray-testing the entire high-resolution scene for every sampled sole vertex.
class IceSupport{
 constructor(p,i){this.p=p;this.i=i;this.bins=Array.from({length:2500},()=>[]);
  for(let k=0;k<i.length;k+=3){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],ny=uz*vx-ux*vz,nx=uy*vz-uz*vy,nz=ux*vy-uy*vx;if(ny<.35*Math.hypot(nx,ny,nz))continue;
   const x0=Math.max(0,Math.floor(Math.min(p[a],p[b],p[c])+25)),x1=Math.min(49,Math.floor(Math.max(p[a],p[b],p[c])+25)),z0=Math.max(0,Math.floor(Math.min(p[a+2],p[b+2],p[c+2])+25)),z1=Math.min(49,Math.floor(Math.max(p[a+2],p[b+2],p[c+2])+25));
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)this.bins[z*50+x].push(k);
  }
 }
 height(x,z,ceiling){if(x< -25||x>25||z< -25||z>25)return null;const list=this.bins[Math.min(49,Math.floor(z+25))*50+Math.min(49,Math.floor(x+25))],p=this.p,i=this.i;let best=null;
  for(const k of list){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2],det=ux*vz-vx*uz;if(Math.abs(det)<1e-10)continue;const px=x-p[a],pz=z-p[a+2],u=(px*vz-vx*pz)/det,v=(ux*pz-px*uz)/det;if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;const y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);if(y<=ceiling&&(best===null||y>best))best=y;}
  return best;
 }
}

async function createEnvironment(scene,renderer,load){
 const meta=await load.json('physical-r7/physical-scene.json');
 const buffer=name=>load.buffer('physical-r7/'+name);
 const names=['physical-ice.positions.bin','physical-ice.indices.bin','physical-ice.uv.bin','physical-ice.collider.positions.bin','physical-ice.collider.indices.bin','physical-snow.positions.bin','physical-snow.indices.bin','physical-snow.uv.bin'];
 const raw=await Promise.all(names.map(buffer));
 const [p,i,u,cp,ci,sp,si,su]=raw.map((b,k)=>[1,4,6,8].includes(k)?new Uint32Array(b):new Float32Array(b));
 const loader={loadAsync:load.texture};
 async function maps(name){
  const [map,lightMap]=await Promise.all(['albedo','indirect'].map(k=>loader.loadAsync('physical-r7/'+name+'-'+k+'.webp')));
  for(const t of [map,lightMap]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}lightMap.channel=1;
  return {map,lightMap};
 }
 const [iceMaps,snowMaps]=await Promise.all([maps('physical-ice'),maps('physical-snow')]);
 function pbrGeometry(p,i,u){const g=geometry(p,i,u);g.setAttribute('uv1',g.attributes.uv.clone());return g;}
 const [grain,iceDetail]=await Promise.all(['snow-color.jpg','khumbu-seamless-ice.jpg'].map(n=>loader.loadAsync(n)));iceDetail.wrapS=iceDetail.wrapT=T.RepeatWrapping;iceDetail.anisotropy=8;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=8;
 function material(maps,fade=false,ai=false){const m=new T.MeshPhysicalMaterial({...maps,roughness:.72,metalness:0,ior:1.31,clearcoat:.025,clearcoatRoughness:.5,envMapIntensity:.45,lightMapIntensity:.8,side:T.DoubleSide,transparent:fade,polygonOffset:fade,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  m.customProgramCacheKey=()=>(ai?'khumbu-continuous-ai-r8':'khumbu-original-r7')+(fade?'-fade':'-solid');
  m.onBeforeCompile=s=>{
   s.uniforms.snowGrain={value:grain};s.uniforms.iceDetail={value:ai?aiSurface:iceDetail};
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 iceWorld;varying vec3 worldIceN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\niceWorld=(modelMatrix*vec4(transformed,1.)).xyz;worldIceN=normalize(mat3(modelMatrix)*objectNormal);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 iceWorld;varying vec3 worldIceN;uniform sampler2D snowGrain;uniform sampler2D iceDetail;
vec3 iceSurfaceBump(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),rx=cross(dy,n),ry=cross(n,dx);float d=dot(dx,rx);return normalize(abs(d)*n-sign(d)*(dFdx(h)*rx+dFdy(h)*ry));}
`);
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float snowCap=smoothstep(.58,.88,normalize(worldIceN).y);
vec3 w=pow(abs(normalize(worldIceN)),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);vec3 q=iceWorld/1.8;
vec3 iceMicro=texture2D(iceDetail,q.yz).rgb*w.x+texture2D(iceDetail,q.xz).rgb*w.y+texture2D(iceDetail,q.xy).rgb*w.z;
float photoHeight=dot(iceMicro,vec3(.2126,.7152,.0722));
float snowDetail=texture2D(snowGrain,iceWorld.xz*.85).r;
normal=iceSurfaceBump(normal,mix(photoHeight*.022,snowDetail*.003,snowCap));
`);
   if(ai)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 aw=pow(abs(normalize(worldIceN)),vec3(4.));aw/=max(dot(aw,vec3(1.)),.0001);
vec3 ap=iceWorld/2.4;
vec3 aiColour=texture2D(iceDetail,ap.yz).rgb*aw.x+texture2D(iceDetail,ap.xz).rgb*aw.y+texture2D(iceDetail,ap.xy).rgb*aw.z;
float aiSnowCap=smoothstep(.55,.86,normalize(worldIceN).y);
// The generated map contains only a continuous material, not viewpoint shadows.
diffuseColor.rgb=mix(diffuseColor.rgb,aiColour,mix(.82,.12,aiSnowCap));
`);
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.54,.93,smoothstep(.58,.88,normalize(worldIceN).y));');
   if(fade)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(26.,31.8,max(abs(iceWorld.x),abs(iceWorld.z)));');
  };return m;
 }
 const aiSurface=await loader.loadAsync('comfyui-r8/ice-surface.webp');aiSurface.colorSpace=T.SRGBColorSpace;aiSurface.wrapS=aiSurface.wrapT=T.RepeatWrapping;aiSurface.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const aiIce=material(iceMaps,false,true);
 const ice=new T.Mesh(pbrGeometry(p,i,u),aiIce);load.ownTree(ice);
 const aiNormals=new T.BufferAttribute(new Float32Array(await load.buffer('comfyui-r8/physical-ice.normals.bin')),3);if(aiNormals.count!==ice.geometry.attributes.position.count)throw Error('原冰体法线数量不匹配');ice.geometry.setAttribute('normal',aiNormals);ice.castShadow=true;ice.receiveShadow=true;scene.add(ice);
 const aiSnow=material(snowMaps,true,true);
 const snow=new T.Mesh(pbrGeometry(sp,si,su),aiSnow);snow.receiveShadow=true;snow.renderOrder=1;scene.add(snow);
 const rays=[]; // One shared collider BVH replaces duplicate per-piece camera meshes.
 load.ownTree(ice);load.ownTree(snow);return {ice,snow,rays,collider:{vertices:cp,indices:ci},support:new IceSupport(cp,ci),meta};
}

// Original MockLife Khumbu continuous terrain material.

// Continuous world-space photo material for all visible survey terrain.
// This prevents the walk core from sitting in an older, washed-out backdrop.
function iceMaterial(t,clipCore=false){
 const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.85,metalness:0,ior:1.31,clearcoat:.02,side:T.DoubleSide,envMapIntensity:.35});
 m.customProgramCacheKey=()=> 'khumbu-r8-photo-surroundings'+(clipCore?'-outer-only':'');
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{snowTex:{value:t.color},iceTex:{value:t.iceColor}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float cavity;varying float glacierAO;varying vec3 worldIce;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nworldIce=(modelMatrix*vec4(transformed,1.)).xyz;glacierAO=cavity;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 worldIce;varying float glacierAO;uniform sampler2D snowTex;uniform sampler2D iceTex;
vec3 glacierTri(sampler2D tex,vec3 p,vec3 w){return texture2D(tex,p.yz).rgb*w.x+texture2D(tex,p.xz).rgb*w.y+texture2D(tex,p.xy).rgb*w.z;}
vec3 glacierNormal(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}
`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
vec3 face=normalize(cross(dFdx(worldIce),dFdy(worldIce)));vec3 weights=pow(abs(face),vec3(4.));weights/=max(dot(weights,vec3(1.)),.0001);
vec3 scanIce=glacierTri(iceTex,worldIce/2.7,weights);vec3 scanSnow=glacierTri(snowTex,worldIce/.95,weights);
float snowCap=smoothstep(.56,.84,abs(face.y));
vec3 exposedIce=mix(scanIce,vec3(.50,.65,.73),.12);
vec3 snowColor=clamp(scanSnow*1.12,vec3(.05),vec3(.91))*vec3(.97,1.,1.025);
diffuseColor.rgb*=mix(exposedIce,snowColor,snowCap);
float fade=1.-smoothstep(25.,180.,distance(cameraPosition,worldIce));
float grain=dot(scanIce,vec3(.2126,.7152,.0722));float micro=dot(scanSnow,vec3(.333));
float heightDetail=mix(grain*.034,micro*.012,snowCap)*fade;
`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','normal=glacierNormal(normal,heightDetail);');
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.55,.92,snowCap);');
  s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,clamp(glacierAO,.38,1.),fade*.6);');
  // The independently weathered core already covers this area. Keeping the
  // original surface visible here makes it protrude through as dark shards.
  if(clipCore)s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(max(abs(worldIce.x),abs(worldIce.z))<26.)discard;');
 };
 return m;
}

function createOriginalMountainMaterial(map){
 const material=new T.MeshStandardMaterial({map,color:0xffffff,roughness:1,side:T.DoubleSide});
 material.customProgramCacheKey=()=> 'mocklife-original-khumbu-snow-rock';
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;').replace('#include <begin_vertex>','#include <begin_vertex>\nmountainP=position;mountainN=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 mountainP;varying vec3 mountainN;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float facing=abs(normalize(mountainN).y);float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float snow=smoothstep(.30,.62,facing);snow=max(snow,smoothstep(500.,2000.,mountainP.y)*.8);snow=max(snow,smoothstep(.25,.7,luma));
vec3 rock=mix(vec3(luma),diffuseColor.rgb,.35)*vec3(.8,.87,.94);
diffuseColor.rgb=mix(rock,mix(vec3(.60,.72,.80),vec3(.88,.94,.97),smoothstep(.3,.8,luma)),snow*.91);
`);
 };
 return material;
}


// Reused from MockLife Map3D/khumbu-walk-50m/dist/surface.js.
// 1m bins accelerate triangle lookup; they do not change the actual geometry.
class MeasuredSurface{
 constructor(positions,triangles,offsets,buckets){Object.assign(this,{positions,triangles,offsets,buckets});}
 height(x,z){
  if(x< -25||x>25||z< -25||z>25)return null;
  const cell=Math.min(49,Math.floor(z+25))*50+Math.min(49,Math.floor(x+25));
  const {positions:p,triangles:f,offsets:o,buckets:b}=this;
  for(let j=o[cell];j<o[cell+1];j++){
   const k=b[j]*3,a=f[k]*3,c=f[k+1]*3,d=f[k+2]*3;
   const ax=p[a],az=p[a+2],ux=p[c]-ax,uz=p[c+2]-az,vx=p[d]-ax,vz=p[d+2]-az,px=x-ax,pz=z-az;
   const determinant=ux*vz-vx*uz;if(Math.abs(determinant)<1e-12)continue;
   const u=(px*vz-vx*pz)/determinant,v=(ux*pz-px*uz)/determinant;
   if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)return p[a+1]+u*(p[c+1]-p[a+1])+v*(p[d+1]-p[a+1]);
  }
  return null;
 }
}


// Original HDRLoader parser, injected with the same Three instance.
const {DataTextureLoader,DataUtils,FloatType,HalfFloatType,LinearFilter,LinearSRGBColorSpace}=T;
/**
 * A loader for the RGBE HDR texture format.
 *
 * ```js
 * const loader = new HDRLoader();
 * const envMap = await loader.loadAsync( 'textures/equirectangular/blouberg_sunrise_2_1k.hdr' );
 * envMap.mapping = THREE.EquirectangularReflectionMapping;
 *
 * scene.environment = envMap;
 * ```
 *
 * @augments DataTextureLoader
 * @three_import import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
 */
class HDRLoader extends DataTextureLoader {

	/**
     * Constructs a new RGBE/HDR loader.
     *
     * @param {LoadingManager} [manager] - The loading manager.
     */
	constructor( manager ) {

		super( manager );

		/**
         * The texture type.
         *
         * @type {(HalfFloatType|FloatType)}
         * @default HalfFloatType
         */
		this.type = HalfFloatType;

	}

	/**
     * Parses the given RGBE texture data.
     *
     * @param {ArrayBuffer} buffer - The raw texture data.
     * @return {DataTextureLoader~TexData} An object representing the parsed texture data.
     */
	parse( buffer ) {

		// adapted from http://www.graphics.cornell.edu/~bjw/rgbe.html

		const
			/* default error routine.  change this to change error handling */
			rgbe_read_error = 1,
			rgbe_write_error = 2,
			rgbe_format_error = 3,
			rgbe_memory_error = 4,
			rgbe_error = function ( rgbe_error_code, msg ) {

				switch ( rgbe_error_code ) {

					case rgbe_read_error: throw new Error( 'THREE.HDRLoader: Read Error: ' + ( msg || '' ) );
					case rgbe_write_error: throw new Error( 'THREE.HDRLoader: Write Error: ' + ( msg || '' ) );
					case rgbe_format_error: throw new Error( 'THREE.HDRLoader: Bad File Format: ' + ( msg || '' ) );
					default:
					case rgbe_memory_error: throw new Error( 'THREE.HDRLoader: Memory Error: ' + ( msg || '' ) );

				}

			},

			/* offsets to red, green, and blue components in a data (float) pixel */
			//RGBE_DATA_RED = 0,
			//RGBE_DATA_GREEN = 1,
			//RGBE_DATA_BLUE = 2,

			/* number of floats per pixel, use 4 since stored in rgba image format */
			//RGBE_DATA_SIZE = 4,

			/* flags indicating which fields in an rgbe_header_info are valid */
			RGBE_VALID_PROGRAMTYPE = 1,
			RGBE_VALID_FORMAT = 2,
			RGBE_VALID_DIMENSIONS = 4,

			NEWLINE = '\n',

			fgets = function ( buffer, lineLimit, consume ) {

				const chunkSize = 128;

				lineLimit = ! lineLimit ? 1024 : lineLimit;
				let p = buffer.pos,
					i = - 1, len = 0, s = '',
					chunk = String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );

				while ( ( 0 > ( i = chunk.indexOf( NEWLINE ) ) ) && ( len < lineLimit ) && ( p < buffer.byteLength ) ) {

					s += chunk; len += chunk.length;
					p += chunkSize;
					chunk += String.fromCharCode.apply( null, new Uint16Array( buffer.subarray( p, p + chunkSize ) ) );

				}

				if ( - 1 < i ) {

					/*for (i=l-1; i>=0; i--) {
                        byteCode = m.charCodeAt(i);
                        if (byteCode > 0x7f && byteCode <= 0x7ff) byteLen++;
                        else if (byteCode > 0x7ff && byteCode <= 0xffff) byteLen += 2;
                        if (byteCode >= 0xDC00 && byteCode <= 0xDFFF) i--; //trail surrogate
                    }*/
					if ( false !== consume ) buffer.pos += len + i + 1;
					return s + chunk.slice( 0, i );

				}

				return false;

			},

			/* minimal header reading.  modify if you want to parse more information */
			RGBE_ReadHeader = function ( buffer ) {


				// regexes to parse header info fields
				const magic_token_re = /^#\?(\S+)/,
					gamma_re = /^\s*GAMMA\s*=\s*(\d+(\.\d+)?)\s*$/,
					exposure_re = /^\s*EXPOSURE\s*=\s*(\d+(\.\d+)?)\s*$/,
					format_re = /^\s*FORMAT=(\S+)\s*$/,
					dimensions_re = /^\s*\-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/,

					// RGBE format header struct
					header = {

						valid: 0, /* indicate which fields are valid */

						string: '', /* the actual header string */

						comments: '', /* comments found in header */

						programtype: 'RGBE', /* listed at beginning of file to identify it after "#?". defaults to "RGBE" */

						format: '', /* RGBE format, default 32-bit_rle_rgbe */

						gamma: 1.0, /* image has already been gamma corrected with given gamma. defaults to 1.0 (no correction) */

						exposure: 1.0, /* a value of 1.0 in an image corresponds to <exposure> watts/steradian/m^2. defaults to 1.0 */

						width: 0, height: 0 /* image dimensions, width/height */

					};

				let line, match;

				if ( buffer.pos >= buffer.byteLength || ! ( line = fgets( buffer ) ) ) {

					rgbe_error( rgbe_read_error, 'no header found' );

				}

				/* if you want to require the magic token then uncomment the next line */
				if ( ! ( match = line.match( magic_token_re ) ) ) {

					rgbe_error( rgbe_format_error, 'bad initial token' );

				}

				header.valid |= RGBE_VALID_PROGRAMTYPE;
				header.programtype = match[ 1 ];
				header.string += line + '\n';

				while ( true ) {

					line = fgets( buffer );
					if ( false === line ) break;
					header.string += line + '\n';

					if ( '#' === line.charAt( 0 ) ) {

						header.comments += line + '\n';
						continue; // comment line

					}

					if ( match = line.match( gamma_re ) ) {

						header.gamma = parseFloat( match[ 1 ] );

					}

					if ( match = line.match( exposure_re ) ) {

						header.exposure = parseFloat( match[ 1 ] );

					}

					if ( match = line.match( format_re ) ) {

						header.valid |= RGBE_VALID_FORMAT;
						header.format = match[ 1 ];//'32-bit_rle_rgbe';

					}

					if ( match = line.match( dimensions_re ) ) {

						header.valid |= RGBE_VALID_DIMENSIONS;
						header.height = parseInt( match[ 1 ], 10 );
						header.width = parseInt( match[ 2 ], 10 );

					}

					if ( ( header.valid & RGBE_VALID_FORMAT ) && ( header.valid & RGBE_VALID_DIMENSIONS ) ) break;

				}

				if ( ! ( header.valid & RGBE_VALID_FORMAT ) ) {

					rgbe_error( rgbe_format_error, 'missing format specifier' );

				}

				if ( ! ( header.valid & RGBE_VALID_DIMENSIONS ) ) {

					rgbe_error( rgbe_format_error, 'missing image size specifier' );

				}

				return header;

			},

			RGBE_ReadPixels_RLE = function ( buffer, w, h ) {

				const scanline_width = w;

				if (
				// run length encoding is not allowed so read flat
					( ( scanline_width < 8 ) || ( scanline_width > 0x7fff ) ) ||
                    // this file is not run length encoded
                    ( ( 2 !== buffer[ 0 ] ) || ( 2 !== buffer[ 1 ] ) || ( buffer[ 2 ] & 0x80 ) )
				) {

					// return the flat buffer
					return new Uint8Array( buffer );

				}

				if ( scanline_width !== ( ( buffer[ 2 ] << 8 ) | buffer[ 3 ] ) ) {

					rgbe_error( rgbe_format_error, 'wrong scanline width' );

				}

				const data_rgba = new Uint8Array( 4 * w * h );

				if ( ! data_rgba.length ) {

					rgbe_error( rgbe_memory_error, 'unable to allocate buffer space' );

				}

				let offset = 0, pos = 0;

				const ptr_end = 4 * scanline_width;
				const rgbeStart = new Uint8Array( 4 );
				const scanline_buffer = new Uint8Array( ptr_end );
				let num_scanlines = h;

				// read in each successive scanline
				while ( ( num_scanlines > 0 ) && ( pos < buffer.byteLength ) ) {

					if ( pos + 4 > buffer.byteLength ) {

						rgbe_error( rgbe_read_error );

					}

					rgbeStart[ 0 ] = buffer[ pos ++ ];
					rgbeStart[ 1 ] = buffer[ pos ++ ];
					rgbeStart[ 2 ] = buffer[ pos ++ ];
					rgbeStart[ 3 ] = buffer[ pos ++ ];

					if ( ( 2 != rgbeStart[ 0 ] ) || ( 2 != rgbeStart[ 1 ] ) || ( ( ( rgbeStart[ 2 ] << 8 ) | rgbeStart[ 3 ] ) != scanline_width ) ) {

						rgbe_error( rgbe_format_error, 'bad rgbe scanline format' );

					}

					// read each of the four channels for the scanline into the buffer
					// first red, then green, then blue, then exponent
					let ptr = 0, count;

					while ( ( ptr < ptr_end ) && ( pos < buffer.byteLength ) ) {

						count = buffer[ pos ++ ];
						const isEncodedRun = count > 128;
						if ( isEncodedRun ) count -= 128;

						if ( ( 0 === count ) || ( ptr + count > ptr_end ) ) {

							rgbe_error( rgbe_format_error, 'bad scanline data' );

						}

						if ( isEncodedRun ) {

							// a (encoded) run of the same value
							const byteValue = buffer[ pos ++ ];
							for ( let i = 0; i < count; i ++ ) {

								scanline_buffer[ ptr ++ ] = byteValue;

							}
							//ptr += count;

						} else {

							// a literal-run
							scanline_buffer.set( buffer.subarray( pos, pos + count ), ptr );
							ptr += count; pos += count;

						}

					}


					// now convert data from buffer into rgba
					// first red, then green, then blue, then exponent (alpha)
					const l = scanline_width; //scanline_buffer.byteLength;
					for ( let i = 0; i < l; i ++ ) {

						let off = 0;
						data_rgba[ offset ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 1 ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 2 ] = scanline_buffer[ i + off ];
						off += scanline_width; //1;
						data_rgba[ offset + 3 ] = scanline_buffer[ i + off ];
						offset += 4;

					}

					num_scanlines --;

				}

				return data_rgba;

			};

		const RGBEByteToRGBFloat = function ( sourceArray, sourceOffset, destArray, destOffset ) {

			const e = sourceArray[ sourceOffset + 3 ];
			const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;

			destArray[ destOffset + 0 ] = sourceArray[ sourceOffset + 0 ] * scale;
			destArray[ destOffset + 1 ] = sourceArray[ sourceOffset + 1 ] * scale;
			destArray[ destOffset + 2 ] = sourceArray[ sourceOffset + 2 ] * scale;
			destArray[ destOffset + 3 ] = 1;

		};

		const RGBEByteToRGBHalf = function ( sourceArray, sourceOffset, destArray, destOffset ) {

			const e = sourceArray[ sourceOffset + 3 ];
			const scale = Math.pow( 2.0, e - 128.0 ) / 255.0;

			// clamping to 65504, the maximum representable value in float16
			destArray[ destOffset + 0 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 0 ] * scale, 65504 ) );
			destArray[ destOffset + 1 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 1 ] * scale, 65504 ) );
			destArray[ destOffset + 2 ] = DataUtils.toHalfFloat( Math.min( sourceArray[ sourceOffset + 2 ] * scale, 65504 ) );
			destArray[ destOffset + 3 ] = DataUtils.toHalfFloat( 1 );

		};

		const byteArray = new Uint8Array( buffer );
		byteArray.pos = 0;
		const rgbe_header_info = RGBE_ReadHeader( byteArray );

		const w = rgbe_header_info.width,
			h = rgbe_header_info.height,
			image_rgba_data = RGBE_ReadPixels_RLE( byteArray.subarray( byteArray.pos ), w, h );


		let data, type;
		let numElements;

		switch ( this.type ) {

			case FloatType:

				numElements = image_rgba_data.length / 4;
				const floatArray = new Float32Array( numElements * 4 );

				for ( let j = 0; j < numElements; j ++ ) {

					RGBEByteToRGBFloat( image_rgba_data, j * 4, floatArray, j * 4 );

				}

				data = floatArray;
				type = FloatType;
				break;

			case HalfFloatType:

				numElements = image_rgba_data.length / 4;
				const halfArray = new Uint16Array( numElements * 4 );

				for ( let j = 0; j < numElements; j ++ ) {

					RGBEByteToRGBHalf( image_rgba_data, j * 4, halfArray, j * 4 );

				}

				data = halfArray;
				type = HalfFloatType;
				break;

			default:

				throw new Error( 'THREE.HDRLoader: Unsupported type: ' + this.type );
				break;

		}

		return {
			width: w, height: h,
			data: data,
			header: rgbe_header_info.string,
			gamma: rgbe_header_info.gamma,
			exposure: rgbe_header_info.exposure,
			type: type
		};

	}

	/**
     * Sets the texture type.
     *
     * @param {(HalfFloatType|FloatType)} value - The texture type to set.
     * @return {HDRLoader} A reference to this loader.
     */
	setDataType( value ) {

		this.type = value;
		return this;

	}

	load( url, onLoad, onProgress, onError ) {

		function onLoadCallback( texture, texData ) {

			switch ( texture.type ) {

				case FloatType:
				case HalfFloatType:

					texture.colorSpace = LinearSRGBColorSpace;
					texture.minFilter = LinearFilter;
					texture.magFilter = LinearFilter;
					texture.generateMipmaps = false;
					texture.flipY = true;

					break;

			}

			if ( onLoad ) onLoad( texture, texData );

		}

		return super.load( url, onLoadCallback, onProgress, onError );

	}

}


 return {geometry,collisionGeometry,createEnvironment,iceMaterial,createOriginalMountainMaterial,MeasuredSurface,IceSupport,parseHDR:buffer=>new HDRLoader().parse(buffer)};
}

export function createFieldRoute(points){
 const p=points.map(point=>point.slice()),distances=[0];
 for(let i=1;i<p.length;i++)distances.push(distances.at(-1)+Math.hypot(p[i][0]-p[i-1][0],p[i][2]-p[i-1][2]));
 return {points:p,distances,lengthM:distances.at(-1)};
}

// Ground support is deliberately separate from solid collision: treating a
// sloping support triangle as a static capsule obstruction blocks every step.
// The R7 collider is the exact visible ice shell, not a bounding box proxy.
export function createFieldCollision(T,surface,iceGeometry,{radius=.22,height=1.78,limit=24.6}={}){
 const mesh=new T.Mesh(iceGeometry,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld();
 const box=new T.Box3(),line=new T.Line3(),trianglePoint=new T.Vector3(),bodyPoint=new T.Vector3(),ray=new T.Raycaster();ray.firstHitOnly=true;
 const direction=new T.Vector3(1,0,0),origin=new T.Vector3();
 function iceBlocked(x,z,y,r=radius){
  box.min.set(x-r,y+.025,z-r);box.max.set(x+r,y+height,z+r);
  line.start.set(x,y+r+.025,z);line.end.set(x,y+height-r,z);
  if(iceGeometry.boundsTree.shapecast({intersectsBounds:b=>b.intersectsBox(box),intersectsTriangle:t=>t.closestPointToSegment(line,trianglePoint,bodyPoint)<r-.012}))return true;
  // A capsule entirely inside a closed thick piece need not touch its shell.
  // An outward-facing first crossing identifies an exit from that solid.
  origin.set(x,y+height*.5,z);ray.set(origin,direction);ray.far=80;
  const hit=ray.intersectObject(mesh,false)[0];
  return !!hit&&hit.face.normal.x>1e-5;
 }
 function ground(x,z){return Number.isFinite(x)&&Number.isFinite(z)?surface.height(x,z):null;}
 function supported(x,z,r=radius){
  if(Math.abs(x)>limit||Math.abs(z)>limit)return false;
  const y=ground(x,z);if(y===null||iceBlocked(x,z,y,r))return false;
  return [[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dz])=>{const h=ground(x+dx,z+dz);return h!==null&&Math.abs(h-y)<=.3;});
 }
 return {ground,supported,iceBlocked,mesh,radius,height,limit};
}

// Read-only support reference for the optional route overview. This raster is
// never a collision gate; the original Rapier motor alone resolves movement.
// cells is row-major Uint8Array; cell (i,j) covers [minX+i*step,minZ+j*step].
// Only the component reachable from spawn through supported, swept edges opens.
export function buildFieldNavigation(collision,spawn,route,{step=.5,maxSlope=48}={}){
 const minX=-25,minZ=-25,columns=Math.round(50/step),rows=columns,count=columns*rows;
 const candidates=new Uint8Array(count),cells=new Uint8Array(count),heights=new Float32Array(count).fill(NaN),edgeCache=new Map();
 const point=i=>[minX+(i%columns+.5)*step,heights[i],minZ+(Math.floor(i/columns)+.5)*step];
 const index=(x,z)=>{const col=Math.floor((x-minX)/step),row=Math.floor((z-minZ)/step);return col<0||col>=columns||row<0||row>=rows?-1:row*columns+col;};
 for(let i=0;i<count;i++){const p=point(i),y=collision.ground(p[0],p[2]);if(y!==null)heights[i]=y;if(y!==null&&collision.supported(p[0],p[2]))candidates[i]=1;}
 function clearEdge(a,b){
  const key=Math.min(a,b)*count+Math.max(a,b);if(edgeCache.has(key))return edgeCache.get(key);
  const p=point(a),q=point(b),distance=Math.hypot(q[0]-p[0],q[2]-p[2]);let previous=p[1],ok=true;
  const pieces=Math.ceil(distance/.05);
  for(let j=1;j<=pieces;j++){const t=j/pieces,x=p[0]+(q[0]-p[0])*t,z=p[2]+(q[2]-p[2])*t,y=collision.ground(x,z);
   if(y===null||Math.abs(y-previous)>.025+distance/pieces*Math.tan(maxSlope*Math.PI/180)||!collision.supported(x,z)){ok=false;break;}previous=y;
  }
  edgeCache.set(key,ok);return ok;
 }
 let start=index(spawn[0],spawn[2]);
 if(start<0||!candidates[start])throw Error('昆布出生点缺少足迹或被冰体占据');
 const queue=[start],dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];cells[start]=1;
 for(let n=0;n<queue.length;n++){const a=queue[n],col=a%columns,row=Math.floor(a/columns);
  for(const [dx,dz]of dirs){const x=col+dx,z=row+dz,b=z*columns+x;if(x<0||x>=columns||z<0||z>=rows||cells[b]||!candidates[b])continue;
   // A diagonal may not cut the corner of an unopened cell or ice wall.
   if(dx&&dz&&(!candidates[row*columns+x]||!candidates[z*columns+col]))continue;
   if(!clearEdge(a,b))continue;cells[b]=1;queue.push(b);
  }
 }
 const outline=[];
 for(const i of queue){const x=i%columns,z=Math.floor(i/columns),x0=minX+x*step,z0=minZ+z*step;
  const edges=[[-1,0,[x0,z0],[x0,z0+step]],[1,0,[x0+step,z0+step],[x0+step,z0]],[0,-1,[x0+step,z0],[x0,z0]],[0,1,[x0,z0+step],[x0+step,z0+step]]];
  for(const [dx,dz,a,b]of edges){const xx=x+dx,zz=z+dz;if(xx>=0&&xx<columns&&zz>=0&&zz<rows&&cells[zz*columns+xx])continue;
   // Height must come from the same support; never bridge a missing surface.
   const ay=collision.ground(...a),by=collision.ground(...b);if(ay===null||by===null)continue;outline.push([[a[0],ay,a[1]],[b[0],by,b[1]]]);
  }
 }
 const contains=(x,z)=>{const i=index(x,z);return i>=0&&cells[i]===1;};
 const navigation={bounds:{minX:-24.6,maxX:24.6,minZ:-24.6,maxZ:24.6},origin:[minX,minZ],step,cellSize:step,columns,rows,cells,heights,outline,route,spawn:spawn.slice(),areaM2:queue.length*step*step,maxSlope,contains};
 navigation.kind='support-reference';navigation.authoritative=false;
 return navigation;
}

// Hosting adaptation of the approved PR7 game-locomotion.js. Existing rig,
// motion clips, equipment and bounded foot IK are retained. A body Y line is
// adapted so Rapier step / ice-top contacts survive presentation unchanged.
export function createMotorClimberLoader(T,{GLTFLoader,createClimberEquipment,createSnowFootprints,applyClimberFinish}){
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),sides=['Left','Right'];
async function loadClimber(scene,height,{snowAt,posture}={}){
 // The packing room already uses this PR7 mesh. Its 94 geometry/animation
 // buffer views are byte-identical to the original, with redundant maps removed.
 const motionBase=new URL('./assets/snow-trek-pr7/assets/',import.meta.url);
 const readClip=async name=>{
  const r=await fetch(new URL(name,motionBase),{cache:'force-cache'});
  if(!r.ok)throw Error(`人物动作未载入：${name}（${r.status}）`);
  return r.json();
 };
 const gltf=await new GLTFLoader().loadAsync(new URL('./assets/map3d/assets/climber-web.glb',import.meta.url).href);
 await applyClimberFinish(gltf.scene);
 const model=gltf.scene,root=new T.Group();root.add(model);scene.add(root);const bones={},skins=[];model.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(o.isSkinnedMesh)skins.push(o);}});
 const bound=new T.Box3().setFromObject(model,true),heightScale=1.78/bound.getSize(V()).y;model.scale.multiplyScalar(heightScale);root.updateMatrixWorld(true);model.position.y-=new T.Box3().setFromObject(model,true).min.y;root.updateMatrixWorld(true);
 const equipment=posture==='loaded-walk'?createClimberEquipment(scene,root,bones,skins,height):null;
 const rest=Object.fromEntries(Object.entries(bones).map(([n,b])=>[n,{q:b.quaternion.clone(),p:b.position.clone()}]));
 const [motion,extra]=await Promise.all([readClip('cmu-walk-arms.json'),readClip('retargeted-motion.json')]);
 const walkClip=T.AnimationClip.parse(motion.clip),idleClip=T.AnimationClip.parse(extra.idle),fallClip=T.AnimationClip.parse(extra.collapse);
 for(const track of idleClip.tracks){const [n,p]=track.name.split('.');if(!/^(Hips|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftFoot|RightFoot|LeftToeBase|RightToeBase)$/.test(n))continue;const value=(p==='quaternion'?rest[n].q:rest[n].p).toArray();for(let i=0;i<track.values.length;i++)track.values[i]=value[i%value.length];}
 {for(const track of idleClip.tracks){if(!/^(Left|Right)(Shoulder|Arm|ForeArm|Hand)\.quaternion$/.test(track.name))continue;const source=walkClip.tracks.find(t=>t.name===track.name),reference=new T.Quaternion().fromArray(source.values),sum=[0,0,0,0];for(let i=0;i<source.values.length;i+=4){const q=new T.Quaternion().fromArray(source.values,i),sign=q.dot(reference)<0?-1:1;q.toArray().forEach((v,k)=>sum[k]+=v*sign);}const neutral=new T.Quaternion().fromArray(sum).normalize().toArray();for(let i=0;i<track.values.length;i++)track.values[i]=neutral[i%4];}}
 const footprints=createSnowFootprints(scene,height,{snowAt});const strikePhases={},lastStamp={Left:null,Right:null},pending={Left:0,Right:0};let previousPhase=0,travelSinceReset=0;
 const mixer=new T.AnimationMixer(model),walk=mixer.clipAction(walkClip).play(),idle=mixer.clipAction(idleClip).play(),fall=mixer.clipAction(fallClip);fall.setLoop(T.LoopOnce,1);fall.clampWhenFinished=true;
 const sole={},fittedSupport={};
 for(const side of sides){
  const fitted=skins.flatMap(source=>source.children.filter(m=>m.isSkinnedMesh&&m.userData.bootSide===side&&m.userData.soleSupportIndices?.length));
  if(fitted.length){
   fittedSupport[side]=true;
   sole[side]=fitted.flatMap(mesh=>mesh.userData.soleSupportIndices.map(i=>({mesh,i})));
   continue;
  }
  const vertices=[];
  for(const mesh of skins){const ids=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);
   for(let i=0;i<ids.count;i++){let sum=0;for(let k=0;k<4;k++)if(names[ids.getComponent(i,k)]?.startsWith(side+'Foot')||names[ids.getComponent(i,k)]?.startsWith(side+'Toe'))sum+=w.getComponent(i,k);if(sum>.5)vertices.push({mesh,i});}
  }
  sole[side]=vertices.filter((_,i)=>i%Math.max(1,Math.floor(vertices.length/120))===0);
 }
 function matrices(){root.updateMatrixWorld(true);skins.forEach(s=>s.skeleton.update());}
 function info(side,withGround=true){let low=Infinity,gap=Infinity;const box=new T.Box3(),nearest=V();for(const v of sole[side]){const p=v.mesh.getVertexPosition(v.i,V()).applyMatrix4(v.mesh.matrixWorld);low=Math.min(low,p.y);box.expandByPoint(p);if(withGround){const h=height(p.x,p.z);if(h!==null&&p.y-h<gap){gap=p.y-h;nearest.copy(p);}}}return {low,gap:Number.isFinite(gap)?gap:0,nearest,center:box.getCenter(V())};}
 function rollStanceToSurface(side,before,target){
  const foot=bones[side+'Foot'],joint=foot.getWorldPosition(V()),start=foot.getWorldQuaternion(Q());
  let angle=Infinity,axis=null;
  for(const v of sole[side]){
   const p=v.mesh.getVertexPosition(v.i,V()).applyMatrix4(v.mesh.matrixWorld),h=height(p.x,p.z);
   if(!Number.isFinite(h))continue;
   const x=p.x-joint.x,z=p.z-joint.z,lever=Math.hypot(x,z);if(lever<.055)continue;
   const required=(p.y-h-target)/lever;
   if(required>0&&required<angle){angle=required;axis=V().set(z/lever,0,-x/lever);}
  }
  if(!axis)return before;
  // A straight stance leg cannot extend farther. Roll its welt or front point
  // toward the ledge, only while the other shoe is also clear of the surface.
  const limit=Math.min(.22,angle*1.25);
  function measure(radians){worldRotation(foot,Q().setFromAxisAngle(axis,radians).multiply(start));matrices();return info(side);}
  let best=measure(limit);
  if(best.gap<target-.004)best=measure(limit*(before.gap-target)/(before.gap-best.gap));
  if(best.gap<target-.009||best.gap>=before.gap-.001){worldRotation(foot,start);matrices();return before;}
  return best;
 }
 function sampleGroundOffset(walkWeight){walk.weight=walkWeight;idle.weight=1-walkWeight;const lows=[];for(let i=0;i<40;i++){mixer.setTime(i/40*walkClip.duration);matrices();lows.push(Math.min(info('Left',false).low,info('Right',false).low));}lows.sort((a,b)=>a-b);return -.004-lows[20];}
 walk.weight=1;idle.weight=0;for(const side of sides){let maximum=-Infinity,phase=0;for(let i=0;i<100;i++){mixer.setTime(walkClip.duration*i/100);matrices();const forward=bones[side+'Foot'].getWorldPosition(V()).z-bones.Hips.getWorldPosition(V()).z;if(forward>maximum){maximum=forward;phase=i/100;}}strikePhases[side]=phase;}
 const walkOffset=sampleGroundOffset(1),idleOffset=sampleGroundOffset(0),nativeSpeed=motion.cycle.nativeSpeedMps*heightScale;
 mixer.setTime(0);walk.weight=0;idle.weight=1;
 const lengths=Object.fromEntries(sides.map(s=>[s,[bones[s+'UpLeg'].getWorldPosition(V()).distanceTo(bones[s+'Leg'].getWorldPosition(V())),bones[s+'Leg'].getWorldPosition(V()).distanceTo(bones[s+'Foot'].getWorldPosition(V()))]]));
 function worldRotation(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateWorldMatrix(false,true);}
 function aim(name,child,target){const b=bones[name],p=b.getWorldPosition(V()),from=bones[child].getWorldPosition(V()).sub(p).normalize(),to=target.clone().sub(p).normalize();worldRotation(b,Q().setFromUnitVectors(from,to).multiply(b.getWorldQuaternion(Q())));}
 function smallFootIK(side,delta){const hip=bones[side+'UpLeg'].getWorldPosition(V()),knee=bones[side+'Leg'].getWorldPosition(V()),ankle=bones[side+'Foot'].getWorldPosition(V()),footQ=bones[side+'Foot'].getWorldQuaternion(Q()),target=ankle.clone();target.y+=delta;const [a,b]=lengths[side],dir=target.clone().sub(hip),len=T.MathUtils.clamp(dir.length(),Math.abs(a-b)+.003,a+b-.003);dir.normalize();let pole=knee.clone().sub(hip);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-7)pole=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);pole.normalize();const c=T.MathUtils.clamp((a*a+len*len-b*b)/(2*a*len),-.999,.999),k=hip.clone().addScaledVector(dir,a*c).addScaledVector(pole,a*Math.sqrt(1-c*c));aim(side+'UpLeg',side+'Leg',k);aim(side+'Leg',side+'Foot',hip.clone().addScaledVector(dir,len));worldRotation(bones[side+'Foot'],footQ);matrices();}
 // Preserve the mixer output separately from all procedural corrections. Static tracks
 // may be skipped by PropertyMixer; the corrected prior frame must never become input.
 const animatedPose=Object.values(bones).map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
 function restoreAnimationPose(){for(const a of animatedPose){a.b.quaternion.copy(a.q);a.b.position.copy(a.p);}}
 function rememberAnimationPose(){for(const a of animatedPose){a.q.copy(a.b.quaternion);a.p.copy(a.b.position);}}
 const softContacts=posture==='loaded-walk';
 // A ground-conforming contact patch supports the real shadow; it does not alter the gait.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,2,32,32,31);grad.addColorStop(0,softContacts?'rgba(43,64,77,.48)':'rgba(17,30,40,.75)');grad.addColorStop(1,'rgba(17,30,40,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);const tex=new T.CanvasTexture(canvas),shadows={};for(const s of sides){const sh=new T.Mesh(new T.PlaneGeometry(softContacts?.25:.4,softContacts?.38:.6,4,6),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.7,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));sh.frustumCulled=false;sh.renderOrder=3;sh.userData.base=Array.from(sh.geometry.attributes.position.array);scene.add(sh);shadows[s]=sh;}
 let weight=0,runBlend=0,lastReset=-1,bodyY=0,report={},falling=false,lean=0,bank=0;root.rotation.y=Math.PI;
 return {root,setVisible(v){root.visible=v;Object.values(shadows).forEach(s=>s.visible=v);footprints.setVisible(v);equipment?.setVisible(v);},update(player,dt){restoreAnimationPose();footprints.update(dt);
  if(lastReset!==player.resetSerial){lastReset=player.resetSerial;weight=0;walk.time=0;bodyY=player.position.y;root.rotation.y=player.facing;footprints.clear();previousPhase=0;travelSinceReset=0;for(const side of sides){lastStamp[side]=null;pending[side]=0;}}
  travelSinceReset+=player.speed*dt;
  const turn=Math.atan2(Math.sin(player.facing-root.rotation.y),Math.cos(player.facing-root.rotation.y));root.rotation.y+=turn*(1-Math.exp(-dt*10));
  // Motor foot XYZ is authoritative; retain PR7 gait offsets and foot IK,
  // but do not project / damp the body back onto a 2.5D terrain sample.
  bodyY=player.position.y;root.position.copy(player.position);
  if(player.collapsed){equipment?.setCollapsed(true);if(!falling){fall.reset().play();falling=true;}walk.weight=idle.weight=0;fall.weight=1;mixer.update(dt);rememberAnimationPose();matrices();let low=Infinity;for(const mesh of skins)for(let i=0;i<mesh.geometry.attributes.position.count;i+=300){const p=mesh.getVertexPosition(i,V()).applyMatrix4(mesh.matrixWorld),h=height(p.x,p.z);if(h!==null)low=Math.min(low,p.y-h);}root.position.y+=.006-low;matrices();Object.values(shadows).forEach(s=>s.visible=false);report={collapsed:true,fallTime:fall.time};return;}
  if(falling){fall.stop();falling=false;}equipment?.setVisible(true);
  const runTarget=player.movementMode==='run'?T.MathUtils.smoothstep(player.speed,.65,2.05):0;
  runBlend=player.settled||player.movementMode==='climb'?0:T.MathUtils.damp(runBlend,runTarget,14,dt);
  const strideScale=1+.23*runBlend;
  const cadence=T.MathUtils.clamp(player.speed/(nativeSpeed*strideScale),.78,1.25+.75*runBlend);
  const goalWeight=player.speed>.035?T.MathUtils.clamp(player.speed/(nativeSpeed*cadence),0,1):0;
  weight=player.settled?0:T.MathUtils.damp(weight,goalWeight,9,dt);
  walk.weight=weight;idle.weight=1-weight;walk.timeScale=player.speed>.035?cadence:0;
  mixer.update(dt);rememberAnimationPose();root.position.y+=T.MathUtils.lerp(idleOffset,walkOffset,weight);matrices();
  if(softContacts){
   const moving=T.MathUtils.smoothstep(player.speed,0,.5),uphill=Math.max(0,player.grade??0);
   const loadedLean=Math.min(7,1.3+(player.packKg??8)*.13+Math.min(1.5,Math.max(0,(player.windMs??0)-5)*.18)+moving*(1.2+uphill*12));
   lean=T.MathUtils.damp(lean,T.MathUtils.degToRad(loadedLean+6*runBlend),5,dt);
   bank=T.MathUtils.damp(bank,T.MathUtils.clamp(-turn*.12,-.018,.018)*moving,5,dt);
   const rightAxis=new T.Vector3(1,0,0).applyQuaternion(root.quaternion),forwardAxis=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
   for(const [name,share]of [['Spine',.35],['Spine1',.4],['Spine2',.25]])worldRotation(bones[name],Q().setFromAxisAngle(rightAxis,lean*share).multiply(Q().setFromAxisAngle(forwardAxis,bank*share)).multiply(bones[name].getWorldQuaternion(Q())));
   worldRotation(bones.Head,Q().setFromAxisAngle(rightAxis,-lean*.35).multiply(bones.Head.getWorldQuaternion(Q())));
   if(runBlend>.001){
    // Extend the existing clip around its measured sole strikes, before the
    // same sole sampling, IK and footprint pass used by ordinary walking.
    const cycle=walk.time/walkClip.duration;
    for(const side of sides){
     const phase=(cycle-strikePhases[side]+1)%1,swing=Math.cos(phase*2*Math.PI);
     const heelLift=phase>.48?Math.sin(Math.PI*(phase-.48)/.52):0;
     for(const [joint,angle] of [['UpLeg',-.125*swing],['Leg',.35*heelLift],['Arm',.24*swing],['ForeArm',-.49]]){
      const bone=bones[side+joint];
      worldRotation(bone,Q().setFromAxisAngle(rightAxis,runBlend*angle).multiply(bone.getWorldQuaternion(Q())));
     }
    }
   }
   matrices();
  }
  const contact={},offsets={};for(const side of sides){const p=info(side),clearance=p.low-bodyY;contact[side]=weight<.15||clearance<.05;let delta=contact[side]?T.MathUtils.clamp(-.004-p.gap,-.04,.05):p.gap<-.004?T.MathUtils.clamp(-.004-p.gap,0,.05):0;offsets[side]=delta;if(Math.abs(delta)>.0005)smallFootIK(side,delta);}
  const soles=Object.fromEntries(sides.map(s=>[s,info(s)]));
  if(fittedSupport.Left&&fittedSupport.Right&&player.grounded!==false&&player.movementMode!=='climb'&&!player.workingLine&&!player.bridgeBalance){
   // The animated foot can span a rock edge the capsule centre has just stepped down.
   // Keep the source clip, foot angle and authoritative root. Only a measured residual
   // outside the contact tolerance needs a second pass through the same two-bone solver.
   const target=side=>{const p=soles[side].nearest;return snowAt?.(p.x,p.z)?-.004:-.001;};
   function settle(side,amount){
    const delta=T.MathUtils.clamp(amount,-lengths[side][1]*.27,lengths[side][1]*.30);
    smallFootIK(side,delta);offsets[side]+=delta;soles[side]=info(side);
   }
   for(const side of sides){const residual=target(side)-soles[side].gap;if(residual>.009)settle(side,residual);}
   // During normal walking at least one stance foot supports the body. The other
   // foot keeps its swing, including a raised heel. Never reach down across an unsupported drop.
   if(Math.min(soles.Left.gap,soles.Right.gap)>.014){
    const stance=sides.filter(side=>contact[side]).sort((a,b)=>soles[a].gap-soles[b].gap)[0];
    if(stance&&soles[stance].gap<.14){
     settle(stance,target(stance)-soles[stance].gap);
     if(soles[stance].gap>.014)soles[stance]=rollStanceToSurface(stance,soles[stance],target(stance));
    }
   }
   for(const side of sides)contact[side]=contact[side]&&soles[side].gap<=.015;
  }
  const gaps=Object.fromEntries(sides.map(s=>[s,soles[s].gap])),phase=(walk.time/walkClip.duration)%1;
  for(const side of sides){const strike=strikePhases[side],crossed=phase>=previousPhase?strike>previousPhase&&strike<=phase:strike>previousPhase||strike<=phase;if(crossed&&player.speed>.05)pending[side]=.18*walkClip.duration/cadence;if(pending[side]>0){pending[side]-=dt;const p=soles[side].center,last=lastStamp[side];if(player.speed>.05&&travelSinceReset>.12&&contact[side]&&Math.abs(gaps[side])<.065&&(!last||Math.hypot(p.x-last.x,p.z-last.z)>.17)){const f=bones[side+'ToeBase'].getWorldPosition(V()).sub(bones[side+'Foot'].getWorldPosition(V()));if(footprints.stamp({x:p.x,z:p.z,forward:f,side,windMs:player.windMs})){lastStamp[side]=p.clone();pending[side]=0;}}}}previousPhase=phase;
  equipment?.update(player,dt,{phase,strikePhases,cycleSeconds:walkClip.duration/cadence});matrices();
  report={collapsed:false,equipment:equipment?.stats(),leftSoleGap:gaps.Left,rightSoleGap:gaps.Right,stanceLocked:contact,walkWeight:weight,runBlend,nativeClipSpeed:nativeSpeed,cadence,ikOffsetsM:offsets,pelvisGroundCorrectionM:0,posture:softContacts?'loaded-walk-r1':'previous',upperBodyLeanDeg:T.MathUtils.radToDeg(lean),contactShadow:softContacts?'small-sole-contact':'previous',turnRadians:turn};
  for(const side of sides){const sh=shadows[side],p=softContacts?soles[side].center:bones[side+'Foot'].getWorldPosition(V()),h=height(p.x,p.z);if(h===null){sh.visible=false;continue;}sh.visible=true;sh.material.opacity=softContacts?(contact[side]?.44:.08)*Math.exp(-Math.max(0,gaps[side])*24):T.MathUtils.clamp(.75-gaps[side]*3,.03,.75);const a=sh.geometry.attributes.position,base=sh.userData.base,right=new T.Vector3(1,0,0).applyQuaternion(root.quaternion),forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);for(let i=0;i<a.count;i++){const x=p.x+right.x*base[i*3]+forward.x*base[i*3+1],z=p.z+right.z*base[i*3]+forward.z*base[i*3+1];a.setXYZ(i,x,(height(x,z)??h)+.002,z);}a.needsUpdate=true;}
 },workingSole(side){
  matrices();const p=info(side);
  return {x:p.center.x,y:p.low,z:p.center.z,gap:p.gap,contact:p.nearest.toArray()};
 },stats:()=>({clip:walkClip.name,animationSystem:'CMU gait + clean animation-pose cache + calibrated arm hinge IK + bounded vertical foot IK',motionSource:'CMU 07_01',proceduralGait:false,material:model.userData.finish,armRefinement:motion.armRefinement?.version,footprints:footprints.stats(),...report})};
}

 return loadClimber;
}
