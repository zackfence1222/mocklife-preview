import {createKhumbuFaces} from './khumbu-registered-faces.mjs?build=khumbu-field-30';
import {createValleyRidges} from './khumbu-valley-ridges.mjs?build=khumbu-field-30';

/** An optional field observation after the walk is already playable. Existing ground stays interactive as it arrives. */
export function createValleyLook({T,host,terrain,survey,signal,loadTexture,invalidate=()=>{}}){
 const ctrl=new AbortController(),abort=()=>ctrl.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const ridges=createValleyRidges({T,terrain,survey,signal:ctrl.signal,invalidate});
 const higherRidges=createValleyRidges({T,terrain,survey,signal:ctrl.signal,invalidate,regional:true});
 const flat=new T.DataTexture(new Uint8Array([128,128,0,128]),1,1);flat.needsUpdate=true;
 const record={value:flat},strength={value:0};const mats=new Set();const walkHost=host?.closest?.('.cwm-walk');const painted=()=>!document.hidden&&(!walkHost||['walking','pause'].includes(walkHost.dataset.state));let startTimer=0,painting=false,paintFrame=0,readyAt=0,startedAt=0,began=false,ready=false,asset=null,disposed=false,issue=null;
 function install(material){
   if(mats.has(material)||!['fine','west','middle'].includes(material.userData?.khumbuSurveyLevel))return;
   const prev=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material),cache=key();mats.add(material);
   material.customProgramCacheKey=()=>cache+':khumbu-field-exposure-2';
   material.onBeforeCompile=function(shader,renderer){
     prev.call(this,shader,renderer);shader.uniforms.khFieldImage=record;shader.uniforms.khObservation=strength;
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
       uniform sampler2D khFieldImage;uniform float khObservation;
       vec3 khResolvedNormal;float khNormalWeight;float khSkyAccess;float khDirectAccess;vec3 khLocalAlbedo;float khColourWeight;float khChannel;float khScreeUse;
       float khRockCell(vec2 k,float salt){return fract(sin(dot(k+salt,vec2(45.73,173.61)))*15291.943);}
       vec3 khCellNormal(vec2 center){
         // The projection plane belongs to this geographic material cell, not to the fragment.
         // Fixed-LOD slopes correspond to about 25–35m. The same cell samples exactly the
         // same orientation from both directions and at every viewing distance.
         vec2 nUV=(center-vec2(-6256.,-448.))/vec2(3392.,1648.);
         bool local=all(greaterThan(nUV,vec2(.012)))&&all(lessThan(nUV,vec2(.988)));
         if(local){
          vec2 px=vec2(4.,1292.)+nUV*vec2(848.,412.);
          vec4 rec=textureLod(khFieldImage,vec2(px.x/1056.,1.-px.y/1712.),2.8);
          if(rec.a>.22){vec2 g=tan(clamp((rec.rg*255.-128.)/123.,-1.,1.)*1.394);return normalize(vec3(-g.x,1.,-g.y));}
         }
         vec2 e=(center-vec2(-3890.,-4350.))/vec2(8050.,5720.);
         vec2 w=(center-vec2(-15080.,-1850.))/vec2(11240.,9600.);
         bool east=min(min(e.x,1.-e.x)*8050.,min(e.y,1.-e.y)*5720.)>min(min(w.x,1.-w.x)*11240.,min(w.y,1.-w.y)*9600.);
         vec2 px=east?clamp(e,0.,1.)*vec2(1056.,720.):vec2(0.,724.)+clamp(w,0.,1.)*vec2(752.,560.);
         vec3 rec=textureLod(khFieldImage,vec2(px.x/1056.,1.-px.y/1712.),1.3).rgb*255.;
         float gray=dot(rec,vec3(.299,.587,.114));vec2 grad=tan(clamp((rec.rb-gray)/vec2(72.,90.),-1.,1.)*1.394);
         return normalize(vec3(-grad.x,1.,-grad.y));
       }
       vec4 khClastSample(vec3 wp,vec2 key,vec3 gx,vec3 gy){
         float id=khRockCell(key,.38);vec2 center=key*39.;vec3 n0=khCellNormal(center);
         vec2 normalXZ=n0.xz;float len=length(normalXZ);
         vec2 aspect=len>.02?-normalXZ/len:vec2(.82,.572);
         vec3 crossSlope=vec3(-aspect.y,0.,aspect.x);
         vec3 alongSlope=normalize(vec3(aspect.x*n0.y,len,aspect.y*n0.y));
         float a=(khRockCell(key,2.89)-.5)*.94,cs=cos(a),sn=sin(a);
         vec3 uAxis=cs*crossSlope-sn*alongSlope,vAxis=sn*crossSlope+cs*alongSlope;
         // Each observed specimen has one physical tangent basis. Local slope never twists its UVs.
         vec3 local=wp-vec3(center.x,5500.,center.y);
         vec2 meters=vec2(dot(local,uAxis),dot(local,vAxis));
         float band=smoothstep(.41,1.02,len/max(.13,n0.y));
         bool ledges=id<band*.86;
         vec2 span=ledges?vec2(40.+id*18.,22.+id*13.):vec2(18.+id*17.,20.+id*15.);
         vec2 address=meters/span+vec2(khRockCell(key,5.28),khRockCell(key,8.81))*.81;
         vec2 uv=fract(address);
         
         vec2 pixel=vec2(ledges?909.5:764.5,1110.5)+uv*vec2(125.,147.);
         vec2 derivX=vec2(dot(gx,uAxis),dot(gx,vAxis))/span;
         vec2 derivY=vec2(dot(gy,uAxis),dot(gy,vAxis))/span;
         vec2 stride=vec2(125./1056.,-147./1712.);
         vec3 sampleField=textureGrad(khFieldImage,vec2(pixel.x/1056.,1.-pixel.y/1712.),stride*derivX,stride*derivY).rgb;
         vec2 n=(sampleField.rg*255.-128.)/99.;
         float signal=(sampleField.b*255.-128.)/80.;
         return vec4(n.x*uAxis.xz+n.y*vAxis.xz,signal,1.);
       }
       vec4 khScree(vec3 wp){
         vec2 cell=wp.xz/39.;
         vec2 ij=floor(cell),f=fract(cell);vec2 key1,key2;vec3 weight;
         if(f.x+f.y<=1.){key1=ij+vec2(1.,0.);key2=ij+vec2(0.,1.);weight=vec3(1.-f.x-f.y,f.x,f.y);}
         else{ij+=vec2(1.);key1=ij-vec2(1.,0.);key2=ij-vec2(0.,1.);weight=vec3(f.x+f.y-1.,1.-f.x,1.-f.y);}
         weight=weight*weight*(3.-2.*weight);weight/=dot(weight,vec3(1.));
         vec3 dx=dFdx(wp),dy=dFdy(wp);
         vec4 a=khClastSample(wp,ij,dx,dy)*weight.x;
         a+=khClastSample(wp,key1,dx,dy)*weight.y;
         a+=khClastSample(wp,key2,dx,dy)*weight.z;
         return a/max(.65,length(weight));
       }
       vec4 khOpenDirections(vec2 uv,vec2 dims,vec2 offset){
         vec2 pixel=offset+uv*dims;
         return texture2D(khFieldImage,vec2(pixel.x/1056.,1.-pixel.y/1712.));
       }
       float khEdgeDistance(vec2 uv,vec2 dims){return min(min(uv.x*dims.x,(1.-uv.x)*dims.x),min(uv.y*dims.y,(1.-uv.y)*dims.y));}
       vec2 khProtectedDistance(vec2 xz){
         vec2 cwm=max(max(vec2(0.,1440.)-xz,xz-vec2(4700.,4700.)),vec2(0.));
         vec2 high=max(max(vec2(2460.,900.)-xz,xz-vec2(4720.,3190.)),vec2(0.));
         return vec2(length(cwm),length(high));
       }
     `).replace('float L=dot(cwmPhoto.rgb',`khResolvedNormal=normalize(cwmSmoothWorldNormal);khNormalWeight=0.;khSkyAccess=1.;khDirectAccess=1.;khLocalAlbedo=vec3(0.);khColourWeight=0.;khChannel=0.;khScreeUse=0.;
       vec2 firstUV=(cwmWorld.xz-vec2(-3890.,-4350.))/vec2(8050.,5720.);
       vec2 backUV=(cwmWorld.xz-vec2(-15080.,-1850.))/vec2(11240.,9600.);
       float frontEdge=khEdgeDistance(firstUV,vec2(8050.,5720.)),backEdge=khEdgeDistance(backUV,vec2(11240.,9600.));
       float measuredEdge=max(frontEdge,backEdge);
       if(khObservation>.001&&measuredEdge>0.){
         bool front=frontEdge>backEdge;
         vec2 pixels=front?firstUV*vec2(1056.,720.):backUV*vec2(752.,560.)+vec2(0.,724.);
         vec2 mapped=vec2(pixels.x/1056.,1.-pixels.y/1712.);
         vec4 sampleValley=texture2D(khFieldImage,mapped);
         vec2 protection=khProtectedDistance(cwmWorld.xz);
         float registered=smoothstep(20.,245.,measuredEdge)*smoothstep(120.,540.,min(protection.x,protection.y))*khObservation;
         float rangeD=distance(cameraPosition,cwmWorld);
         float grade=length(khResolvedNormal.xz)/max(.16,khResolvedNormal.y);
         float bank=smoothstep(.10,.60,grade)*smoothstep(5150.,5330.,cwmWorld.y);
         float fieldHeight=max(smoothstep(5260.,5700.,cwmWorld.y),.8*bank);
         float gain=registered*smoothstep(240.,630.,rangeD)*fieldHeight;
         vec3 signalRGB=sampleValley.rgb*255.;
         float gray=dot(signalRGB,vec3(.299,.587,.114));
         vec2 signalSlopes=(signalRGB.rb-vec2(gray))/vec2(72.,90.);
         vec2 worldSlope=tan(clamp(signalSlopes,-1.,1.)*1.394);
         khResolvedNormal=normalize(vec3(-worldSlope.x,1.,-worldSlope.y));
         vec2 nearUV=(cwmWorld.xz-vec2(-6256.,-448.))/vec2(3392.,1648.);
         float nearEdge=khEdgeDistance(nearUV,vec2(3392.,1648.));
         vec2 globalUV=(cwmWorld.xz-vec2(-15100.,-4380.))/vec2(19280.,12150.);
         vec4 cardinal=khOpenDirections(clamp(globalUV,0.,1.),vec2(192.,223.),vec2(858.,1293.));
         float fineUse=0.,localSky=1.;
         if(nearEdge>0.){
          vec4 raw=khOpenDirections(nearUV,vec2(848.,412.),vec2(4.,1292.));
          fineUse=smoothstep(15.,85.,nearEdge)*smoothstep(.025,.225,raw.a);
          vec2 fineSlope=tan(clamp((raw.rg*255.-128.)/123.,-1.,1.)*1.394);
          khResolvedNormal=normalize(mix(khResolvedNormal,normalize(vec3(-fineSlope.x,1.,-fineSlope.y)),fineUse));
          localSky=clamp((raw.b*255.-4.)/248.,0.,1.);
          khChannel=clamp((raw.a*255.-155.)/92.,-1.,1.)*fineUse;
          vec4 fineCard=khOpenDirections(nearUV,vec2(192.,102.),vec2(858.,1540.));
          cardinal=mix(cardinal,fineCard,fineUse);
         }
         khNormalWeight=registered*smoothstep(235.,610.,rangeD)*(1.-smoothstep(13500.,23500.,rangeD));
         vec4 angles=clamp((cardinal*255.-2.)/248.,0.,1.)*1.52;
         vec4 hCos=cos(angles);float windowAccess=dot(hCos*hCos,vec4(.25));
         // Diffuse sky is reduced inside measured cuts, and gradually opens again on their crests.
         float physicalOpen=min(windowAccess,mix(windowAccess,localSky,fineUse));
         khSkyAccess=mix(1.,clamp(physicalOpen,.22,1.),khNormalWeight*.94);
         vec2 localAz=normalize(sunDir.xz+vec2(.00001,0.));
         vec4 directionWeights=max(vec4(-localAz.y,localAz.x,localAz.y,-localAz.x),vec4(0.));
         directionWeights/=max(.001,dot(directionWeights,vec4(1.)));
         float cutoff=dot(angles,directionWeights);
         float localSun=smoothstep(cutoff-.031,cutoff+.04,asin(clamp(sunDir.y,-1.,1.)));
         khDirectAccess=mix(1.,localSun,khNormalWeight);
         float snow=clamp((sampleValley.a*255.-1.)/254.,0.,1.);
         float lowerFlow=smoothstep(.11,.51,grade)*(1.-smoothstep(5600.,6470.,cwmWorld.y));
         float photoResidual=clamp(((gray-48.)/.63-128.)/119.,-.98,.92);
         vec3 mineral=mix(vec3(.146,.134,.121),vec3(.155,.160,.166),smoothstep(5450.,6200.,cwmWorld.y));
         vec3 firnBase=vec3(.555,.613,.679);
         khLocalAlbedo=mix(mineral,firnBase,snow)*exp2(photoResidual*1.49+khChannel*lowerFlow*1.13);
         khColourWeight=registered*smoothstep(310.,710.,rangeD)*(1.-smoothstep(11000.,18000.,rangeD));
         float steeprock=smoothstep(.19,.58,length(khResolvedNormal.xz)/max(.14,khResolvedNormal.y));
         float resolvedPixel=length(fwidth(cwmWorld.xz));
         khScreeUse=registered*steeprock*(1.-smoothstep(.12,.59,snow))*smoothstep(290.,615.,rangeD)
           *(1.-smoothstep(2300.,4300.,rangeD))*(1.-smoothstep(7.,16.,resolvedPixel));
         vec3 rock=vec3(.286,.271,.255),firn=vec3(.784,.815,.843);
         vec3 reflectance=(rock+snow*(firn-rock))*exp2(((gray-48.)/.63-128.)/119.);
         cwmPhoto.rgb=mix(cwmPhoto.rgb,pow(clamp(reflectance,vec3(.04),vec3(.983)),vec3(2.2)),gain*.93);
       }
       float L=dot(cwmPhoto.rgb`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       normal=normalize(mix(normal,normalize(mat3(viewMatrix)*khResolvedNormal),khNormalWeight*.98));`);
     shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
       reflectedLight.indirectDiffuse*=khSkyAccess;reflectedLight.indirectSpecular*=mix(1.,khSkyAccess,.65);
       reflectedLight.directDiffuse*=khDirectAccess;reflectedLight.directSpecular*=khDirectAccess;`);
     // Resolve observations after every material's normal map and archived photographic pass has written.
     // The retained observed material wins wherever its source camera actually saw the slope.
     shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
       float khOpticalPriority=1.;
       #ifdef KHUMBU_CAMERA_COVERAGE
        khOpticalPriority*=1.-smoothstep(.045,.60,khRegisteredGroundWeight);
       #endif
       #ifdef KHUMBU_WEST_CAMERA_COVERAGE
        khOpticalPriority*=1.-smoothstep(.045,.60,khWestGroundWeight);
       #endif
       float materialTrust=khColourWeight*khOpticalPriority;
       if(materialTrust>.003)diffuseColor.rgb=mix(diffuseColor.rgb,khLocalAlbedo,materialTrust*.97);
       float fragments=khScreeUse*khOpticalPriority;
       vec4 lithology=vec4(0.);
       if(fragments>.014){
        lithology=khScree(cwmWorld);
        // Keep the metre-scale fragments subtle on snowy hollows and exposed mineral on broad bare talus.
        diffuseColor.rgb*=exp2(clamp(lithology.z,-1.20,1.16)*fragments*1.22);
       }
       if(khNormalWeight>.003){
        vec3 low=normalize(cwmSmoothWorldNormal);
        vec2 broad=-low.xz/max(.12,low.y);
        vec2 measured=-khResolvedNormal.xz/max(.12,khResolvedNormal.y);
        vec2 residual=measured-broad;
        // Increase the visibility of measured 4–24m breaks only on bare flanks.
        // The normal is a display estimate. Mesh elevations and traversal remain literal metres.
        float degree=smoothstep(.16,.70,length(measured))*(1.-smoothstep(.22,1.,abs(khChannel)));
        vec2 graded=measured+residual*degree*.96;
        float cap=max(length(measured)*1.42,.86);graded*=min(1.,cap/max(.001,length(graded)));
        graded+=lithology.xy*fragments*.13;
        vec3 wanted=normalize(vec3(-graded.x,1.,-graded.y));
        normal=normalize(mix(normal,normalize(mat3(viewMatrix)*wanted),khNormalWeight*khOpticalPriority));
       }
       #include <lights_physical_fragment>`);
     // Coarse orbital colours previously contributed at standing height even in a verified local footprint.
     // Keep both distance haze and the original aerial transition beyond the retained survey.
     shader.fragmentShader=shader.fragmentShader.replace('float ovMix=ovOnline*ovReady*(1.-(1.-ovFarWeight)*(1.-ovFromAbove));',`
       float localRecords=khColourWeight*khOpticalPriority*(1.-ovFromAbove)*(1.-smoothstep(10000.,17100.,distance(cameraPosition,cwmWorld)));
       float ovLeg=ovFarWeight*(1.-.92*localRecords);
       float ovMix=ovOnline*ovReady*(1.-(1.-ovLeg)*(1.-ovFromAbove));`);
     // This is the same pressure/height-dependent atmosphere as the full world.
     shader.fragmentShader=shader.fragmentShader.replace('float transmittance=exp(-dist*airDensity*pathDensity*(0.92+valleyMist*2.2));',
       `vec2 protection=khProtectedDistance(worldPosition.xz);
        float fadeRegion=1.-smoothstep(13000.,16000.,max(abs(worldPosition.x),abs(worldPosition.z)));
        float extraColumn=smoothstep(1700.,6000.,dist)*(1.-smoothstep(13000.,24000.,dist))*fadeRegion*smoothstep(120.,540.,min(protection.x,protection.y));
        float transmittance=exp(-dist*airDensity*pathDensity*(0.92+valleyMist*2.2+.46*khObservation*extraColumn));`);
   };material.needsUpdate=true;
 }
 for(const part of terrain.mesh.children)install(part.material);
 const faces=createKhumbuFaces({T,terrain,signal:ctrl.signal,loadTexture,invalidate});
 async function launchPhoto(){
   try{
    const t=await loadTexture(T,new URL('./khumbu-valley-observation-lite.webp?build=khumbu-field-30',import.meta.url),ctrl.signal);
    if(disposed){t.image?.close?.();t.dispose();return;}
    t.colorSpace=T.NoColorSpace;t.needsUpdate=true;asset=t;record.value=t;ready=true;readyAt=performance.now();invalidate();
   }catch(e){if(!disposed)issue=String(e.message||e);}
 }
 // Decode and reconstruct during the EXISTING character/physics setup. An absent optional
 // image never owns the loading state. A stalled network receives only a bounded grace period.
 let entryDeadline=0;
 function prepareEntry(position,zoom){
   if(disposed||zoom>14000||Math.hypot(position[0]+3900,position[2]-35)>3700)return;
   const now=performance.now();entryDeadline=now+1250;
   if(!began){began=true;launchPhoto();}
   faces.update({position,zoom,eligible:true,still:true,now});
   ridges.update({position,zoom,visible:true,still:true,now});
 }
 async function finishEntry(position,zoom){
   if(!entryDeadline||disposed)return;
   while(!disposed&&!signal?.aborted&&performance.now()<entryDeadline&&
        ((!ready&&!issue)||(!faces.stats().ready&&!faces.stats().issue)||(!ridges.stats().ready&&!ridges.stats().issue))){
     await new Promise(resolve=>setTimeout(resolve,30));
   }
   if(disposed||signal?.aborted)return;
   const now=performance.now();startedAt=now-1400;
   faces.update({position,zoom,eligible:true,still:true,now});
   ridges.update({position,zoom,visible:true,still:true,now});
   if(ready){readyAt=now-1400;strength.value=1;}
 }
 function update({camera,position,zoom,still=false,campCover=0,now=performance.now()}){
    if(disposed)return;
    // Three may draw loading frames long before the route accepts input. Wait for a painted WALKING frame.
    if(!startedAt){
      if(!painting&&painted()){
        painting=true;paintFrame=requestAnimationFrame(()=>{paintFrame=requestAnimationFrame(()=>{
          painting=false;paintFrame=0;
          if(!disposed&&painted()){startedAt=performance.now();startTimer=setTimeout(invalidate,415);}
        });});
      }
      return;
    }
    const d=Math.hypot(position[0]+3900,position[2]-35);
    // Preload valley imagery quietly in background across the Khumbu corridor (<9.2 km) so it never pops mid-flight.
    const eligible=campCover<.999&&now-startedAt>.40e3&&painted()&&d<9200&&zoom<14500;
    if(eligible&&!began){began=true;launchPhoto();}
    faces.update({position,zoom,eligible,now,still:false});
    ridges.update({position,zoom,visible:eligible,now,still:false});
    higherRidges.update({position,zoom,visible:campCover<.999&&now-startedAt>650&&painted(),now,still:false});
    if(ready){const f=Math.min(1,Math.max(0,(now-readyAt)/1150));strength.value=f*f*(3-2*f)*(1-campCover);}
 }
 return {prepareEntry,finishEntry,update,stats(){return {ready,began,photoBlend:strength.value,issue,surfaces:mats.size,ridges:ridges.stats(),routeRidges:higherRidges.stats(),faces:faces.stats()};},dispose(){
   disposed=true;clearTimeout(startTimer);cancelAnimationFrame(paintFrame);abort();signal?.removeEventListener('abort',abort);ridges.dispose();higherRidges.dispose();faces.dispose();asset?.image?.close?.();asset?.dispose();flat.dispose();mats.clear();
 }};
}
