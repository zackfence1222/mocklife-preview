import { FACIES } from './traverse-trail-surface.mjs?build=khumbu-field-30';
const memory=new WeakMap();
// One mipmapped array carries measured pebble faces, fine gravel and firm snow.
function makeBootMaterialSet(T){
 const configure=texture=>{
   texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.minFilter=T.LinearMipmapLinearFilter;
   texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.colorSpace=T.NoColorSpace;
   texture.anisotropy=2;texture.needsUpdate=true;return texture;
 };
 const neutral=configure(new T.DataArrayTexture(new Uint8Array([128,128,128,255,128,128,128,255,128,128,128,255]),1,1,3));
 const sampler={value:neutral},ready={value:0},abort=new AbortController();
 let disposed=false;
 async function load(){
   let url;
   try{
     const response=await fetch(new URL('./assets/traverse-ground/boot-microstructure.webp?build=khumbu-field-30',import.meta.url),{signal:abort.signal,cache:'force-cache'});
     if(!response.ok)throw Error('Surface unavailable');
     const blob=await response.blob();if(disposed)return;
     const image=new Image();url=URL.createObjectURL(blob);image.src=url;await image.decode();
     if(disposed)return;
     const size=image.naturalWidth;if(size<64||image.naturalHeight!==size*3)throw Error('Unexpected field format');
     const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size*3;
     const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
     context.drawImage(image,0,0);const pixels=context.getImageData(0,0,size,size*3).data;canvas.width=canvas.height=1;
     sampler.value=configure(new T.DataArrayTexture(new Uint8Array(pixels.buffer),size,size,3));ready.value=1;neutral.dispose();
   }catch(error){if(!disposed&&error.name!=='AbortError')console.warn('Ground retained its surveyed surface.',error.message);}
   finally{if(url)URL.revokeObjectURL(url);}
 }
 load();
 return {sampler,ready,dispose(){disposed=true;abort.abort();sampler.value.dispose();}};
}
function textureFor(T,surface){
 const raw=surface.facies;
 if(!raw)return null;
 let data=memory.get(surface);
 if(!data){
   const texture=new T.DataTexture(new Uint8Array(raw.data.buffer,raw.data.byteOffset,raw.data.byteLength),raw.width,raw.height,T.RGBAFormat);
   texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
   texture.generateMipmaps=true;texture.flipY=false;texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true;
   data={texture,boot:makeBootMaterialSet(T),materials:new Set()};memory.set(surface,data);
 }
 return data;
}
const GLSL=`
uniform sampler2D traverseClasses;
uniform highp sampler2DArray bootMaterials;
uniform float bootMaterialsReady;
float bootHash(vec2 ij){
 return fract(sin(dot(ij,vec2(25.193,83.817)))*17239.163);
}
// Sampling directly in metres keeps the stones fixed while walking, rotating or zooming.
// Each triangle shares the same corner samples with its neighbours. Adjacent regions
// vary their orientation and phase without an axis-aligned grid, a seam or a mip jump.
vec3 bootCorner(vec2 uv,vec2 dx,vec2 dy,vec2 vertex,float firn){
 float a=bootHash(vertex+vec2(.31,1.37))*6.2831853;
 float cs=cos(a),sn=sin(a);mat2 R=mat2(cs,sn,-sn,cs);
 vec2 offset=vec2(bootHash(vertex+2.63),bootHash(vertex-4.71));
 float layer=firn>.5?2.:step(.77,bootHash(vertex+.93));
 vec3 sampleField=textureGrad(bootMaterials,vec3(R*uv+offset,layer),R*dx,R*dy).rgb;
 vec2 xy=(sampleField.rg*2.-1.);float nz=max(.48,sqrt(max(.035,1.-dot(xy,xy))));
 return vec3((xy/nz)*R,(sampleField.b-.5)*4.1667);
}
vec3 bootFieldAt(vec2 metres,float firn){
 vec2 uv=metres*.5,dx=dFdx(uv),dy=dFdy(uv);
 vec2 skew=vec2(uv.x-.57735027*uv.y,1.1547005*uv.y)*.66;
 vec2 cell=floor(skew),f=fract(skew);
 float top=step(1.,f.x+f.y);
 vec2 middle=top>.5?vec2(1.):vec2(0.);
 vec3 w=top>.5?vec3(f.x+f.y-1.,1.-f.y,1.-f.x):vec3(1.-f.x-f.y,f.x,f.y);
 // A broad, rounded boundary preserves coherent angular rocks inside each deposition patch.
 w=max(vec3(0.),w);w*=w;w/=max(.00001,w.x+w.y+w.z);
 return bootCorner(uv,dx,dy,cell+middle,firn)*w.x
       +bootCorner(uv,dx,dy,cell+vec2(1.,0.),firn)*w.y
       +bootCorner(uv,dx,dy,cell+vec2(0.,1.),firn)*w.z;
}
uniform vec4 terrainObservationBounds;
uniform vec2 traverseAtlasSize;
uniform vec4 traverseCrevasse;
uniform vec4 traverseBridgeDeck;
varying vec3 traverseWorld;
varying vec3 traverseGradient;
float traverseRamp(float a,float b,float x){return smoothstep(a,b,x);}
vec3 traverseField(vec2 uv){return texture2D(traverseClasses,vec2(uv.x,uv.y*(470./traverseAtlasSize.y))).rgb;}
// Each source patch occupies the first 216 px of the bottom band, tiled in its measured plane.
vec3 traverseTile(vec2 uv,float column){
 vec2 d=max(abs(dFdx(uv)),abs(dFdy(uv)))*216.;
 float lod=clamp(log2(max(1.,max(d.x,d.y))),0.,4.75);
 // The atlas also holds spatial observations above and below this repeating material.
 // Keep every sample's bilinear mip footprint inside its own photographic rectangle.
 float guard=1.5*exp2(ceil(lod));
 vec2 pixel=clamp(fract(uv)*216.,vec2(guard),vec2(216.-guard));
 vec2 st=(vec2(216.*column,470.)+pixel)/traverseAtlasSize;
 return textureLod(traverseClasses,st,lod).rgb;
}
vec3 traverseGrain(vec2 uv){return traverseTile(uv,0.)-.498;}
float traverseCrevasseCut(vec3 p,out float across,out float along) {
 vec2 rel=p.xz-traverseCrevasse.xy;
 vec2 tangent=traverseCrevasse.zw,acrossAxis=vec2(tangent.y,-tangent.x);
 across=dot(rel,acrossAxis);along=dot(rel,tangent);
 if(abs(across)>108. || abs(along)>12.)return 0.;
 float span=abs(across),e=1.-smoothstep(68.,108.,span);
 float curl=1.65*sin(across/12.)+.030*across+.52*sin(across/6.);
 float w=(traverseBridgeDeck.x-.42)*(.92+.08*cos(across/7.))*e;
 if(w<.1)return 0.;
 float d=abs(along-curl);
 return -e*(9.5+1.65*sin(across/10.))*(1.-smoothstep(w*.63,w+.28,d))*(.72+.28*(1.-clamp(d/max(w,.3),0.,1.)));
}
`;
export function sharedTrailAtlas(T,surface){return textureFor(T,surface)?.texture??null;}
export function installTraverseSurface(T,material,surface,{clipOldTerrain=false}={}){
 const data=textureFor(T,surface);if(!data||data.materials.has(material))return material;
 data.materials.add(material);
 const before=material.onBeforeCompile,key=material.customProgramCacheKey(),bridge=surface.bridge;
 material.customProgramCacheKey=()=>key+':south-col-expedition-surface-grain-v1:'+String(clipOldTerrain);
 material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.traverseClasses={value:data.texture};
    shader.uniforms.bootMaterials=data.boot.sampler;shader.uniforms.bootMaterialsReady=data.boot.ready;
    shader.uniforms.traverseAtlasSize={value:new T.Vector2(surface.facies.width,surface.facies.height)};
    shader.uniforms.terrainObservationBounds={value:new T.Vector4(FACIES.minX,FACIES.minZ,FACIES.widthM,FACIES.depthM)};
    shader.uniforms.traverseCrevasse={value:new T.Vector4(bridge.centerX,bridge.centerZ,bridge.tx,bridge.tz)};
    shader.uniforms.traverseBridgeDeck={value:new T.Vector4(bridge.half,bridge.y0,bridge.y1,0)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 traverseWorld;varying vec3 traverseGradient;')
     .replace('#include <project_vertex>','#include <project_vertex>\ntraverseWorld=(modelMatrix*vec4(transformed,1.)).xyz;traverseGradient=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL);
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
      vec2 bootTilt=vec2(0.);
      vec2 traverseUV=(traverseWorld.xz-terrainObservationBounds.xy)/terrainObservationBounds.zw;
      float traverseDistance=distance(cameraPosition,traverseWorld);
      if(all(greaterThanEqual(traverseUV,vec2(0.)))&&all(lessThanEqual(traverseUV,vec2(1.)))&&traverseDistance<3200.){
        vec3 field=traverseField(traverseUV);
        // Keep the v28 photographic Cwm rendering in its surveyed corridor.
        vec2 cwmTravel=vec2(1506.,1119.);
        vec2 cwmDelta=traverseWorld.xz-vec2(892.,2070.);
        float cwmT=clamp(dot(cwmDelta,cwmTravel)/dot(cwmTravel,cwmTravel),0.,1.);
        float outsideCwm=smoothstep(55.,190.,length(cwmDelta-cwmT*cwmTravel))*(1.-smoothstep(950.,3200.,traverseDistance));
        vec3 n=normalize(traverseGradient);
        float y=traverseWorld.y;
        float ice=field.b*(1.-field.r);
        float stone=smoothstep(.12,.78,field.r);
        // Warm calcium-rich bands appear only on measured exposed facets when crossing that elevation.
        float band=smoothstep(7310.,7410.,y)*(1.-smoothstep(7580.,7660.,y))*smoothstep(.15,.58,1.-abs(n.y))*stone;
        float c4=smoothstep(7650.,7900.,y)*(1.-smoothstep(8370.,8500.,y));
        float high=smoothstep(8290.,8650.,y);
        float grain=0.;
        if(traverseDistance<390.){
          vec3 w=pow(abs(n)+.00001,vec3(3.));w/=w.x+w.y+w.z;
          vec3 p=traverseWorld-vec3(800.,6400.,2000.);
          vec3 f=traverseGrain(p.zy/vec2(2.8,1.4))*w.x+traverseGrain(p.xz/vec2(2.4,2.1))*w.y+traverseGrain(p.xy/vec2(2.5,1.55))*w.z;
          vec3 broad=traverseGrain((p.xz+vec2(.32,-.47)*p.y)/11.3);
          float close=1.-smoothstep(32.,165.,traverseDistance);
          vec3 m=f*(.74*close)+broad*(.18+.10*close);
          grain=mix(mix(m.r,m.g,c4),m.b,high);
        }
        float existingLum=dot(diffuseColor.rgb,vec3(.21,.72,.07));
        vec3 stoneColor=mix(vec3(.163,.151,.139),vec3(.189,.172,.154),c4);
        stoneColor=mix(stoneColor,vec3(.208,.214,.226),high);
        stoneColor=mix(stoneColor,vec3(.316,.258,.193),band*.63);
        stoneColor*=exp2(grain*2.73)*clamp(.72+.57*sqrt(max(existingLum,.006)),.67,1.31);
        diffuseColor.rgb=mix(diffuseColor.rgb,stoneColor,outsideCwm*stone*.83);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.90,.995,1.06),outsideCwm*ice*.62);
        // A 2013 photograph from the South Col is registered by its held-out skyline columns.
        // Its own original sun has been removed. Only source-visible rock or snow gets an observation.
        vec2 slopeUV=(traverseWorld.xz-vec2(2600.,980.))/vec2(1936.,1980.);
        if(traverseAtlasSize.y>1200.&&all(greaterThan(slopeUV,vec2(.0)))&&all(lessThan(slopeUV,vec2(1.)))){
          vec3 observed=texture2D(traverseClasses,vec2((.5+slopeUV.x*639.)/traverseAtlasSize.x,(686.5+slopeUV.y*655.)/traverseAtlasSize.y)).rgb;
          float confidence=smoothstep(.05,.88,observed.g)*smoothstep(2.5,20.,traverseDistance);
          float localSnow=smoothstep(.08,.86,observed.b);
          vec3 rockSnow=mix(vec3(.115,.122,.133),vec3(.718,.751,.777),localSnow);
          rockSnow*=clamp(exp2((observed.r-.50)*2.50),.49,1.67);
          diffuseColor.rgb=mix(diffuseColor.rgb,rockSnow,confidence*.84);
        }
        // Basal debris lies on the classified glacier. In clean ice/snow the measured
        // firn replaces the gravel response. The historical Cwm field owns its original light.
        float nearBoot=(1.-smoothstep(19.,54.,traverseDistance))*outsideCwm*bootMaterialsReady;
        float glacier=field.g*(1.-smoothstep(6320.,6890.,y))*smoothstep(.48,.82,n.y);
        // The upper route was missing the detail band entirely. Keep the photographed
        // Cwm corridor intact. Deposit firn in snow, and loose stones only on ledges.
        float upper=smoothstep(6250.,6950.,y);
        float bearingShelf=smoothstep(.49,.86,n.y);
        float upperSurface=upper*bearingShelf;
        glacier=max(glacier,upperSurface);

        if(nearBoot*glacier>.002){
          float basal=stone*max(1.-smoothstep(5600.,5950.,y),upper*(1.-.65*field.b));
          float rubble=nearBoot*glacier*smoothstep(.13,.81,basal);
          float firn=nearBoot*glacier*(1.-smoothstep(.10,.69,basal))*(.52+.48*field.b);
          vec2 metres=traverseWorld.xz-vec2(-3954.,66.);
          if(rubble>.002){
            vec3 chips=bootFieldAt(metres,0.);
            diffuseColor.rgb*=exp2(chips.z*rubble*1.06);
            bootTilt+=chips.xy*(rubble*.96);
          }
          if(firn>.002){
            vec3 crystals=bootFieldAt(metres,1.);
            diffuseColor.rgb*=exp2(crystals.z*firn*.7);
            bootTilt+=crystals.xy*(firn*.54);
          }
        }
        float across,along;float incised=traverseCrevasseCut(traverseWorld,across,along);
        if(incised<-.20){
          vec2 faceMetres=vec2(across+.2*along,traverseWorld.y+across*.17);
          vec2 uvSmall=faceMetres/vec2(6.3,3.85),uvWide=faceMetres/vec2(13.,7.4)+vec2(.17,.38);
          vec3 smallLip=traverseTile(uvSmall,1.);
          vec3 largeLip=traverseTile(uvWide,1.);
          float layer=(smallLip.r-.50)*1.88+(largeLip.r-.50)*.75+(smallLip.b-.50)*.72;
          float depth=smoothstep(.03,8.,-incised);
          vec3 body=mix(vec3(.367,.535,.601),vec3(.075,.191,.280),depth)*exp2(layer);
          diffuseColor.rgb=mix(diffuseColor.rgb,body,smoothstep(.12,2.2,-incised)*.91);
        }
        ${clipOldTerrain?'if(incised<-.8 && abs(across)<84. && abs(along)<8.)discard;':''}
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(dot(bootTilt,bootTilt)>.000001){
        vec3 worldN=normalize((vec4(normal,0.)*viewMatrix).xyz);
        vec3 tangent=normalize(vec3(1.,0.,0.)-worldN*worldN.x);
        vec3 bitangent=cross(tangent,worldN);
        normal=normalize(mat3(viewMatrix)*(worldN+tangent*bootTilt.x+bitangent*bootTilt.y));
      }
    `);
 };
 material.needsUpdate=true;return material;
}
export function releaseTraverseMaterials(surface){
 const data=memory.get(surface);if(!data)return;
 data.boot.dispose();data.texture.dispose();data.materials.clear();memory.delete(surface);
}
