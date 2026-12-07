import * as T from 'three';

// Macro appearance is a single, non-mirrored photograph projection on each
// surface. Stochastic samples contribute only sub-millimetre grain: there is no
// repeating colour tile or repeated large crack pattern in the visible wall.
export function climbingIceMaterial({iceColor,snowColor,photograph}) {
 const marks=Array.from({length:12},()=>new T.Vector4(0,0,0,.025));
 const markCount={value:0};let cursor=0;
 const landingSnow={value:snowColor};
 const wallStrata={value:iceColor},strataSlopes={value:iceColor},wallStrataReady={value:0},slopeReady={value:0};
 new T.TextureLoader().load(new URL('./wall-strata.webp',import.meta.url).href,texture=>{
   texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
   texture.anisotropy=8;wallStrata.value=texture;wallStrataReady.value=1;
 });
 new T.TextureLoader().load(new URL('./wall-strata-slopes.png',import.meta.url).href,texture=>{
   texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
   texture.anisotropy=8;texture.premultiplyAlpha=false;strataSlopes.value=texture;slopeReady.value=1;
 });
 new T.TextureLoader().load(new URL('./landing-firn.webp',import.meta.url).href, texture=>{
   texture.colorSpace=T.SRGBColorSpace;
   texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
   texture.anisotropy=8;
   landingSnow.value=texture;
 },undefined,()=>{ /* The existing snow photograph supplies the full material while offline. */ });
 const material=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.80,metalness:0,ior:1.31,clearcoat:.006,clearcoatRoughness:.55,side:T.DoubleSide});
 material.userData.climbReferencePhoto=photograph;
 material.customProgramCacheKey=()=> 'climbing-photographic-strata-terrace-v3';
 material.userData.addContact=(point,radius=.024)=>{marks[cursor].set(point.x,point.y,point.z,radius);cursor=(cursor+1)%marks.length;markCount.value=Math.min(marks.length,markCount.value+1);};
 material.userData.clearContacts=()=>{cursor=0;markCount.value=0;};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{climbPhotograph:{value:photograph},climbIce:{value:iceColor},climbSnow:{value:snowColor},landingSnow,wallStrata,wallStrataReady,strataSlopes,slopeReady,climbMarks:{value:marks},climbMarkCount:markCount});
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute vec2 surfacePhotoUv;attribute vec2 snowPhotoUv;attribute vec2 sidePhotoUv;attribute float apronDetail;
   attribute float crownFrost;varying float vCrownFrost;
   varying vec2 vSurfacePhotoUv,vSnowPhotoUv,vSidePhotoUv;varying vec3 climbWorld,climbNormal;varying float vApronDetail;
  `).replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   climbWorld=(modelMatrix*vec4(transformed,1.)).xyz;climbNormal=normalize(mat3(modelMatrix)*objectNormal);
   vSurfacePhotoUv=surfacePhotoUv;vSnowPhotoUv=snowPhotoUv;vSidePhotoUv=sidePhotoUv;vApronDetail=apronDetail;vCrownFrost=crownFrost;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 vSurfacePhotoUv,vSnowPhotoUv,vSidePhotoUv;varying vec3 climbWorld,climbNormal;varying float vApronDetail;
   uniform sampler2D climbPhotograph,climbIce,climbSnow,landingSnow,wallStrata,strataSlopes;uniform float wallStrataReady,slopeReady;uniform vec4 climbMarks[12];uniform float climbMarkCount;varying float vCrownFrost;
   vec2 grainHash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
   float apronNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grainHash(i).x,grainHash(i+vec2(1.,0.)).x,f.x),mix(grainHash(i+vec2(0.,1.)).x,grainHash(i+1.).x,f.x),f.y);}
   float tinyGrain(sampler2D picture,vec2 p){
    vec2 cell=floor(p),f=smoothstep(0.,1.,fract(p));
    float a=dot(texture2D(picture,p+grainHash(cell)*13.7).rgb,vec3(.333));
    float b=dot(texture2D(picture,p+grainHash(cell+vec2(1.,0.))*13.7).rgb,vec3(.333));
    float c=dot(texture2D(picture,p+grainHash(cell+vec2(0.,1.))*13.7).rgb,vec3(.333));
    float d=dot(texture2D(picture,p+grainHash(cell+1.)*13.7).rgb,vec3(.333));
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
   }
   vec3 photographicAlbedo(vec2 uv){
    vec3 raw=texture2D(climbPhotograph,uv).rgb;
    vec3 softened=texture2D(climbPhotograph,uv,1.35).rgb;
    raw=max(vec3(0.),raw+(raw-softened)*.28);
    // Compress broad photographed illumination while retaining the unique
    // observed fractures; current 3D lights still supply contact/shadow response.
    float broad=dot(texture2D(climbPhotograph,uv,4.).rgb,vec3(.2126,.7152,.0722));
    return raw*clamp(.42/(broad+.16),.78,1.26);
   }
   vec2 valleyUV(vec3 position){
    // Invert the non-linear peripheral projection in backdrop.js. Registration
    // uses world coordinates, so the photo stays attached while orbiting.
    vec3 d=position-vec3(.7,6.85,-2.3);
    float cs=cos(-.42),sn=sin(-.42);
    float rawX=d.x*cs-d.z*sn,rawZ=max(.1,d.x*sn+d.z*cs),ratio=rawX/rawZ;
    float u=.5-ratio/2.32;
    for(int i=0;i<3;i++){
     float a=2.*u-1.,extra=.85*pow(abs(a),5.),width=2.32+extra;
     u-=((u-.5)*width+ratio)/(width+5.*extra);
    }
    return vec2(u,.79+d.y/(1.64*rawZ));
   }
   vec3 climbBump(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);return normalize(abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));}
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 face=normalize(climbNormal);
   float sideFacing=smoothstep(.36,.84,abs(face.x)/max(.0001,abs(face.x)+abs(face.z)));
   vec3 wallPhoto=mix(photographicAlbedo(vSurfacePhotoUv),photographicAlbedo(vSidePhotoUv),sideFacing);
   // Suppress some of the already baked navy shadows before adding this
   // scene's directional light. Metre-scale contrast stays in the source.
   float iceLuminance=dot(wallPhoto,vec3(.2126,.7152,.0722));
   wallPhoto=mix(wallPhoto,vec3(iceLuminance*.86,iceLuminance*1.02,iceLuminance*1.08),.30);
   wallPhoto+=vec3(.030,.044,.049)*(1.-smoothstep(.06,.36,iceLuminance));
   vec3 groundPhoto=photographicAlbedo(vSnowPhotoUv);
   float snowCover=smoothstep(.51,.90,face.y);
   // Snow at the foot of the cliff uses the identical XZ photograph and grain
   // as the apron; it is a continuous frosted toe, not a dark texture seam.
   float wallToe=(1.-smoothstep(.03,.44,climbWorld.y))*exp(-pow((climbWorld.z-.04)/.85,2.));
   snowCover=max(snowCover,wallToe*.92);
   float frostPatch=.75 + .25*apronNoise(climbWorld.xy*4.);
   float terraceFrost=mix(1.,smoothstep(.20,.80,face.y),smoothstep(3.8,7.6,climbWorld.z));
   snowCover=max(snowCover,vCrownFrost*frostPatch*terraceFrost);
   vec3 photo=mix(wallPhoto,groundPhoto,snowCover);
   float grain=dot(photo,vec3(.2126,.7152,.0722));
   vec2 grainPlane=mix(vec2(climbWorld.x+climbWorld.z*.37,climbWorld.y),climbWorld.xz,snowCover);
   float micro=mix(tinyGrain(climbIce,grainPlane/vec2(.19,.31)),tinyGrain(climbSnow,grainPlane/.72),snowCover);
   // The two colour-neutral bands come from separate 768 x 640 native photo
   // crops. Their broad baked shadows have been removed before encoding.
   vec2 icePlane=vec2(climbWorld.x+climbWorld.z*.31,climbWorld.y+.10*climbWorld.x);
   vec2 bend=.065*vec2(sin(icePlane.y*1.43+icePlane.x*.86),sin(icePlane.x*.94));
   vec2 uA=(icePlane+bend)/vec2(1.88,1.56)+vec2(.27,.16);
   vec2 uB=mat2(.975,-.22,.22,.975)*(icePlane-bend)/vec2(1.08,.90)+vec2(.72,.38);
   vec3 sampleA=texture2D(wallStrata,uA).rgb;
   float bandA=sampleA.r*2.-1.,bandB=texture2D(wallStrata,uB).g*2.-1.;
   float bandMix=.32+.32*apronNoise(icePlane*.73),strata=mix(bandA,bandB,bandMix);
   vec2 slopeA=(texture2D(strataSlopes,uA).rg-.5)*.7*(1.-2.*mod(floor(uA),2.));
   vec2 slopeB=(texture2D(strataSlopes,uB).ba-.5)*.7*(1.-2.*mod(floor(uB),2.));
   vec2 iceSlope=mix(slopeA,mat2(.975,.22,-.22,.975)*slopeB,bandMix);
   float coverage=wallStrataReady*(1.-snowCover)*(1.-smoothstep(.008,.039,max(length(dFdx(icePlane)),length(dFdy(icePlane)))));
   // Wall grain stays below three percent; snow uses restrained larger grain.
   // Neither channel redraws metre-scale cracks over the unique photograph.
   vec3 albedo=photo*mix(.985+.03*micro,.94+.12*micro,snowCover);
   albedo*=exp(coverage*(.24*strata+.13*(sampleA.b*2.-1.)));
   // This attribute is zero on every wall and fades to zero at the welded
   // toe. The additional snow response belongs exclusively to the apron.
   float powder=.5,packed=.5,apronHeight=0.;
   if(vApronDetail>.001){
    vec2 p=climbWorld.xz;float pixel=max(length(dFdx(p)),length(dFdy(p)));
    float coarse=mix(.5,apronNoise(p*22.0+vec2(4.7,19.3)),1.-smoothstep(.65,1.4,pixel*22.0));
    float fine=apronNoise(p*47.0+vec2(31.1,8.6));
    float fineVisible=1.-smoothstep(.45,1.2,pixel*47.0);
    powder=.72*coarse+.28*mix(.5,fine,fineVisible);
    packed=smoothstep(.30,.72,apronNoise(p*.87+vec2(3.2,11.7)));
    float crust=apronNoise(p*3.2+vec2(8.3,2.1));
    float contrast=mix(.76,1.24,smoothstep(.16,.84,powder))*mix(1.055,.91,packed);
    albedo*=mix(1.,contrast,vApronDetail);
    // 1–6 mm of loose snow and compressed crust, with sub-pixel octaves
    // filtered by the actual screen-space footprint to avoid shimmering.
    apronHeight=(powder-.5)*.0048+(crust-.5)*.006*(1.-packed*.45);
   }
   float wound=0.,rim=0.;
   // Seven metres per repeat. Sample in world space so the crust stays locked
   // underneath boots and the stable sun shadow during orbit and ascent.
   float firnWeight=vCrownFrost*smoothstep(.05,.64,face.y)*terraceFrost;
   float firnHeight=0.,firnLuma=.55;
   if(firnWeight>.001){
    vec2 meters=climbWorld.xz;
    vec2 p=mat2(.928,-.372,.372,.928)*meters;
    vec2 warp=.18*vec2(sin(p.y*.86+.31*p.x),sin(p.x*.48-.25*p.y));
    vec2 uv=(p+warp)/7. + vec2(.29,.62);
    vec3 firn=texture2D(landingSnow,uv).rgb;
    firnLuma=dot(firn,vec3(.2126,.7152,.0722));
    // Limit broad baked-in illumination; preserve wind strips, crust breaks
    // and blue-grey patches. The directional light still receives boot shadows.
    float macro=apronNoise(meters*.38 + vec2(2.7,8.2));
    vec3 firnColor=firn*vec3(.92,.99,1.04)*mix(.925,1.08,macro);
    albedo=mix(albedo,firnColor,firnWeight);
    float broad=dot(texture2D(landingSnow,uv,3.).rgb,vec3(.2126,.7152,.0722));
    float footprint=max(length(dFdx(meters)),length(dFdy(meters)));
    firnHeight=firnWeight*(firnLuma-broad)*.008*(1.-smoothstep(.018,.12,footprint));
   }
   // Use the observed glacier at the outer edge. Before it reaches the lip,
   // local firn, real relief and the light on each lee face provide parallax.
   vec2 valleyUv=valleyUV(climbWorld);
   float inside=smoothstep(0.,.08,min(min(valleyUv.x,1.-valleyUv.x),min(valleyUv.y,1.-valleyUv.y)));
   float terrace=smoothstep(3.8,12.5,climbWorld.z)*vCrownFrost*inside;
   vec3 valley=texture2D(climbPhotograph,clamp(valleyUv,.001,.999)).rgb;
   albedo=mix(albedo,valley,terrace*.84);
   for(int i=0;i<12;i++){if(float(i)>=climbMarkCount)break;vec3 delta=climbWorld-climbMarks[i].xyz;float r=climbMarks[i].w,d=length(delta);wound=max(wound,1.-smoothstep(r*.18,r,d));rim=max(rim,smoothstep(r*.62,r,d)*(1.-smoothstep(r,r*1.52,d)));}
   albedo*=1.-wound*.32;albedo=mix(albedo,vec3(.57,.70,.76),rim*.13);diffuseColor.rgb*=albedo;
   float nearDetail=1.-smoothstep(12.,48.,distance(cameraPosition,climbWorld));
   float photoHeight=(grain*.0035+(micro-.3)*mix(.0022,.0024,snowCover))*nearDetail+vApronDetail*apronHeight*nearDetail+firnHeight-wound*.0035+rim*.001;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   normal=climbBump(normal,photoHeight);
   // Apply filtered physical slopes directly; avoid differentiating a screen
   // pixel's height twice at material transitions.
   vec3 slopeView=mat3(viewMatrix)*vec3(iceSlope.x+.10*iceSlope.y,iceSlope.y,.31*iceSlope.x);
   normal=normalize(normal-(slopeView-normal*dot(normal,slopeView))*coverage*slopeReady);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.76,.92,snowCover)+.025*(micro-.5);roughnessFactor=mix(roughnessFactor,.84,rim);roughnessFactor=mix(roughnessFactor,mix(.78,.96,powder)*(1.-packed*.045),vApronDetail);
   roughnessFactor=mix(roughnessFactor,mix(.72,.96,smoothstep(.21,.84,firnLuma)),firnWeight);
   roughnessFactor=mix(roughnessFactor,.58+.18*smoothstep(-.42,.5,strata),coverage*.66);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
   clearcoatNormal=normal;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float outerEdge=smoothstep(12.,22.,climbWorld.z)*terrace;
   outgoingLight=mix(outgoingLight,valley*vec3(.745,.823,.863),outerEdge*.88);
   #include <opaque_fragment>
  `);
 };
 return material;
}
