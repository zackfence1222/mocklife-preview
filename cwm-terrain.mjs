import {loadCwmSurvey} from './cwm-survey-packet.mjs';
import {installCwmOverlap} from './cwm-overlap.mjs?build=khumbu-camera-33';
import {CWM_HILLSIDE_GLSL} from './cwm-hillside.mjs';
import {readGrid,clamp} from './cwm-walk-state.mjs';
import {CWM_TERRAIN_GLSL} from './cwm-atmosphere.mjs?build=khumbu-field-30';
import {ALPINE_MICRO_GLSL} from './everest-alpine-detail-glsl.mjs';
import {getEverestDetailAtlas} from './everest-detail-atlas.mjs';
const surveyUrl=new URL('./assets/cwm/cwm-survey.json',import.meta.url);
export async function fetchOk(url,signal,cache='force-cache'){const r=await fetch(url,{signal,cache});if(!r.ok)throw Error('地形资源暂未载入：'+r.status);return r;}
export async function openSurvey(signal){
 const [meta,footpath,wallTrail]=await Promise.all([fetchOk(surveyUrl,signal).then(r=>r.json()),fetchOk(new URL('cwm-footpath.json',surveyUrl),signal).then(r=>r.json()),fetchOk(new URL('cwm-wall-line.json',surveyUrl),signal).then(r=>r.json())]);
 const levels=await Promise.all(meta.levels.map(async l=>{
  const url=new URL(l.heightUrl,surveyUrl);
  const b=l.id==='cwm'?await loadCwmSurvey(url,signal,l.cols*l.rows*2):await (await fetchOk(url,signal)).arrayBuffer();
  if(b.byteLength!==l.cols*l.rows*2)throw Error('地形高度不完整');return {...l,data:new Uint16Array(b)};
 }));
 function sample(x,z){for(let k=0;k<levels.length;k++){const l=levels[k],v=readGrid(l,l.data,x,z);if(v===null)continue;
  if(l.edgeBlendM){const d=Math.min(x-l.minX,z-l.minZ,l.maxX-x,l.maxZ-z);
   if(d<l.edgeBlendM){const other=levels[k+1],ov=readGrid(other,other.data,x,z),t=clamp(d/l.edgeBlendM,0,1);if(ov!==null)return ov+(v-ov)*t*t*(3-2*t);}}
  return v;
 }return NaN;}
 return {meta,levels,sample,route:footpath.points,archive:meta.route.points,wallTrail:wallTrail.points,footpath};
}
export async function bitmapTexture(T,url,signal){
 try{return await decodeTexture(T,url,signal,'force-cache');}
 catch(error){
  // A truncated image can arrive as HTTP 200 and survive in the browser cache.
  if(signal.aborted||error.name!=='EncodingError')throw error;
  return decodeTexture(T,url,signal,'reload');
 }
}
async function decodeTexture(T,url,signal,cache){
 const blob=await (await fetchOk(url,signal,cache)).blob();let img,flip=false;
 try{if(typeof createImageBitmap!=='function')throw Error('Image element decoder');img=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'});}
 catch{if(signal.aborted)throw new DOMException('Aborted','AbortError');const href=URL.createObjectURL(blob);try{img=new Image();img.src=href;await img.decode();flip=true;}finally{URL.revokeObjectURL(href);}}
 if(signal.aborted){img.close?.();throw new DOMException('Aborted','AbortError');}
 const maxAniso=(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches)?2:4;
 const t=new T.Texture(img);t.flipY=flip;t.colorSpace=T.SRGBColorSpace;t.anisotropy=maxAniso;t.needsUpdate=true;return t;
}
const rad=Math.PI/180,R=6371008.8;
function roundEarth(gx,gz){const d=Math.hypot(gx,gz),t=clamp((d-4500)/9500,0,1);return d*d/(2*R)*t*t*(3-2*t);}
export async function buildCwmTerrain({T,scene,survey,sky,near:nearInput,signal,full=false}){
 const {meta,levels}=survey;if(!meta.mesh)throw Error('地形分层网格缺失');
 const detailAtlas=getEverestDetailAtlas(T);
 const sphereCut={value:new T.Vector4(0,0,0,0)},allTextures=[],materials=[];
 const getMap=(l)=>bitmapTexture(T,full&&(l.id==='fine'||l.id==='cwm')?new URL('./traverse-upper-'+l.id+'.webp',import.meta.url):new URL(l.colorUrl,surveyUrl),signal).then(t=>{allTextures.push(t);return t;});
 let westAsset=null,westReleased=false;const westMats=[];
 const [slopeMaps,buf,maps,near]=await Promise.all([
  Promise.all(['hillside-surfaces.webp','hillside-relief.webp'].map(name=>
    bitmapTexture(T,new URL(name,surveyUrl),signal).then(t=>{t.colorSpace=T.NoColorSpace;allTextures.push(t);return t;}))),
  loadCwmSurvey(new URL(meta.mesh.url,surveyUrl),signal,meta.mesh.bytes),
  Promise.all(levels.map(getMap)),
  nearInput,
 ]);
 slopeMaps[0].wrapS=slopeMaps[0].wrapT=T.RepeatWrapping;
 // Foot-window material and surveyed terrain share the same historic albedo, lighting and metric detail.
 function terrainMaterial(l,map,local=false,clip=sphereCut){
  const mat=new T.MeshStandardMaterial({map,roughness:.88,metalness:0,side:T.FrontSide});if(!local)mat.userData.khumbuSurveyLevel=l.id;
  if(local){mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-1;}
  if(local||l.id==='cwm')near.install(mat);
  const prev=mat.onBeforeCompile,base=mat.customProgramCacheKey.bind(mat),baseId=base();mat.customProgramCacheKey=()=>baseId+':cwm-geographic-v4:'+l.id+':'+local;
  mat.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   Object.assign(shader.uniforms,sky.terrainUniforms,detailAtlas.uniforms,{cwmClip:clip,cwmBounds:{value:new T.Vector4(l.minX,l.minZ,l.maxX-l.minX,l.maxZ-l.minZ)}});
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cwmWorld; varying vec3 cwmSmoothWorldNormal;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ncwmWorld=(modelMatrix*vec4(transformed,1.)).xyz;cwmSmoothWorldNormal=mat3(modelMatrix)*normal;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 cwmWorld; varying vec3 cwmSmoothWorldNormal; uniform vec4 cwmBounds,cwmClip;\n'+CWM_TERRAIN_GLSL+'\n'+ALPINE_MICRO_GLSL);
   const flank=full&&!local&&['west','fine','middle'].includes(l.id);
   if(flank){
    shader.uniforms.cwmUnmappedFaces={value:slopeMaps[0]};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D cwmUnmappedFaces;');
   }
   // Keep all material work inserted by the close-surface installer. Replace Three's actual map sample only.
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
    vec2 cwmUV=(cwmWorld.xz-cwmBounds.xy)/cwmBounds.zw;
    vec3 faceNormal=normalize(cwmSmoothWorldNormal);
    float steepPlanar=smoothstep(.45,.86,1.-abs(faceNormal.y));
    vec4 cwmPhoto=texture2D(map,vec2(cwmUV.x,1.-cwmUV.y),steepPlanar*0.70);
    ${flank?`// On a steep wall the nadir photo has little side resolution. This is an inferred rock surface,
    // anchored in metres and applied BEFORE local observations overwrite it; never alter measured heights.
    vec3 faced=faceNormal;
    float dFace=distance(cameraPosition,cwmWorld),darkFace=dot(cwmPhoto.rgb,vec3(.2126,.7152,.0722));
    float scales=smoothstep(60.,320.,dFace)*(1.-smoothstep(7500.,15500.,dFace));
    float needing=smoothstep(.12,.60,1.-abs(faced.y))*(1.-smoothstep(.24,.58,darkFace))*scales;
    float windpack=smoothstep(6400.,7800.,cwmWorld.y)*smoothstep(.13,.52,darkFace)*smoothstep(.12,.59,abs(faced.y))*scales;
    if(max(needing,windpack)>.012){
     vec3 pos=cwmWorld-vec3(600.,6200.,800.);
     // Domain-warp & golden-angle rotate steep face facies to kill periodic diagonal waffle grids on Nuptse/Lhotse!
     vec2 fWarp=vec2(alpMacroNoise(pos.xz*0.0045+pos.y*0.0028),alpMacroNoise(pos.yz*0.0052-pos.x*0.0034))-0.5;
     pos.xz+=fWarp*38.;pos.y+=(fWarp.x-fWarp.y)*24.;
     float aspect=abs(faced.x)/(abs(faced.x)+abs(faced.z)+.001);
     vec2 a=vec2(pos.z+pos.x*.17,pos.y+pos.z*.29)/vec2(97.,73.);
     vec2 b=mat2(.737,-.675,.675,.737)*(vec2(pos.x-pos.z*.22,pos.y-pos.x*.24)/vec2(127.,89.));
     vec3 fa=texture2D(cwmUnmappedFaces,a).rgb,fb=texture2D(cwmUnmappedFaces,b).rgb;
     vec3 facies=mix(fb,fa,aspect);float relief=facies.r-.50;
     cwmPhoto.rgb=(cwmPhoto.rgb+vec3(.020,.020,.022)*needing)*exp2(relief*needing*1.75);
     float shelf=smoothstep(.34,.74,faced.y)*smoothstep(5300.,5850.,cwmWorld.y);
     float shelter=texture2D(cwmUnmappedFaces,(pos.xz*vec2(.82,1.)+pos.y*vec2(.31,-.54))/vec2(449.,371.)).g;
     float pockets=smoothstep(.45,.68,.69*shelter+.31*(facies.g*.52+facies.r*.48));
     cwmPhoto.rgb=mix(cwmPhoto.rgb,vec3(.34,.38,.42)*(.70+.55*facies.g),.44*needing*shelf*pockets);
     float windRibs=(facies.g-.50)*.56+(shelter-.50)*.44;
     cwmPhoto.rgb*=exp2(windpack*windRibs*1.24);
    }` : ''}
    // Recover approximate snow/rock reflectance with crisp micro-contrast before applying our own sun.
    float L=dot(cwmPhoto.rgb,vec3(.2126,.7152,.0722));
    float openSnow=smoothstep(.52,.89,abs(faceNormal.y))*smoothstep(.045,.22,L);
    vec3 snowRock=.026+pow(max(cwmPhoto.rgb,vec3(.001)),vec3(.86))*.96;
    vec3 firn=vec3(.20,.26,.31)+pow(max(cwmPhoto.rgb,vec3(.0001)),vec3(.64))*.82;
    vec3 cwmSubstrate=mix(snowRock,firn,.84*openSnow);
    ${(local||l.id==='cwm')?`vec4 groundClass=texture2D(cwmSlopeRelief,vec2(cwmUV.x,1.-cwmUV.y));
    float glacier=clamp((groundClass.a-.04)/.96,0.,1.);
    float firnAtSite=smoothstep(.46,.89,abs(faceNormal.y));
    float variation=(groundClass.b-.5)*.68+clamp((L-.26)*.20,-.05,.12)-(groundClass.g-.5)*.11;
    vec3 iceBed=mix(vec3(.27,.41,.51),vec3(.74,.79,.83),firnAtSite)*exp2(variation*1.75);
    cwmSubstrate=mix(cwmSubstrate,iceBed,glacier*mix(.68,.94,firnAtSite));` : ''}
    diffuseColor.rgb*=cwmSubstrate;
    
    #endif`);
   if((local||l.id==='cwm')&&shader.fragmentShader.includes('diffuseColor.rgb*=cwmDetail.color;')){
    Object.assign(shader.uniforms,{cwmSlopeGrain:{value:slopeMaps[0]},cwmSlopeRelief:{value:slopeMaps[1]}});
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+CWM_HILLSIDE_GLSL)
     .replace('diffuseColor.rgb*=cwmDetail.color;', 'diffuseColor.rgb*=cwmDetail.color;diffuseColor.rgb=cwmHillside(cwmWorldPos,cwmGeo.normal,diffuseColor.rgb,cwmRange,cwmGeo.iceCover,texture2D(cwmFacetObservations,cwmSurveyUV(cwmWorldPos)).g,cwmBounds);');
   }
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',`
    AlpDetailOut cwmAlp=alpEvaluateSurface(cwmWorld,normalize(cwmSmoothWorldNormal),material.diffuseColor,cameraPosition,sunDir);
    material.diffuseColor=cwmAlp.albedoRgb;
    material.roughness=max(cwmAlp.roughness,0.0525);
    if(dot(cwmAlp.normalPerturbWorld,cwmAlp.normalPerturbWorld)>1e-6){
      normal=normalize(normal+mat3(viewMatrix)*cwmAlp.normalPerturbWorld);
    }
    #include <lights_fragment_begin>`);
   if(!local)shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(cwmWorld.x>cwmClip.x&&cwmWorld.z>cwmClip.y&&cwmWorld.x<cwmClip.z&&cwmWorld.z<cwmClip.w)discard;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    float cwmShade=cwmSunVisibility(cwmWorld);
    // Analytic Micro-Shadowing (Frostbite / UE5 4-ALU trick): rock fissures, couloirs & sastrugi lips cast real directional micro-shadows!
    vec3 cwmPertN=normalize(normalize(cwmSmoothWorldNormal)+cwmAlp.normalPerturbWorld*0.92);
    float cwmMicroSun=clamp(dot(cwmPertN,sunDir),0.0,1.0);
    float cwmMicroShadow=smoothstep(0.0,0.58,2.0*cwmAlp.ao-0.86+cwmMicroSun*0.92);
    float cwmDirectMask=cwmShade*mix(0.42,1.0,cwmMicroShadow)*mix(0.62,1.0,cwmAlp.ao);
    reflectedLight.directDiffuse*=cwmDirectMask;
    reflectedLight.directSpecular*=cwmShade*mix(0.38,1.0,cwmMicroShadow)*mix(0.54,1.0,cwmAlp.ao);
    // Himalayan sky-bounce sapphire tint inside mountain/cloud/micro shadows (shadow snow glows icy cobalt, never muddy grey!)
    float inShadow=clamp(1.0-cwmDirectMask,0.0,1.0);
    vec3 skyBounceTint=mix(vec3(1.0),vec3(0.76,0.92,1.24),inShadow*(1.0-cwmAlp.rockMask*0.55)*daylightLevel);
    reflectedLight.indirectDiffuse*=cwmAlp.ao*skyBounceTint;
    reflectedLight.indirectSpecular*=mix(0.48,1.0,cwmAlp.ao);
    // Altitude-Stratified Alpenglow Peak Fire & Velvety Royal-Indigo Valley Twilight (~6 ALU ops!)
    float cwmLowSun=1.0-smoothstep(0.05,0.25,sunDir.y);
    float cwmPeakFire=smoothstep(6400.0,8100.0,cwmWorld.y)*cwmLowSun*direct;
    float cwmValleyTwi=(1.0-smoothstep(5250.0,6350.0,cwmWorld.y))*cwmLowSun;
    reflectedLight.directDiffuse*=mix(vec3(1.0),vec3(1.52,0.68,0.36),cwmPeakFire*0.85);
    reflectedLight.indirectDiffuse*=mix(vec3(1.0),vec3(0.50,0.66,1.24),cwmValleyTwi*(0.55+0.45*inShadow));
    reflectedLight.indirectDiffuse+=cwmAlp.sssTint*mix(vec3(0.42,0.62,0.92),sunlight,0.58)*(0.26+0.74*direct*cwmShade);
    // Grazing Backlit Snow-Crest Rim Light along high-altitude silhouettes (Lhotse, Nuptse, Everest ridges!)
    vec3 cwmRimV=normalize(cameraPosition-cwmWorld);
    vec3 cwmRimN=normalize(cwmSmoothWorldNormal);
    float cwmRim=pow(1.0-max(0.0,dot(cwmRimN,cwmRimV)),3.2)*(0.28+0.72*pow(max(0.0,dot(-cwmRimV,sunDir)),2.2));
    float cwmCrestMask=smoothstep(5800.0,7400.0,cwmWorld.y)*(1.0-cwmAlp.rockMask*0.70);
    vec3 cwmRimCol=mix(sunlight,vec3(1.48,0.74,0.42),cwmPeakFire*0.65);
    reflectedLight.directSpecular+=sunlight*direct*cwmShade*cwmAlp.sparkle+cwmRimCol*cwmRim*cwmCrestMask*direct*(0.32+0.68*cwmShade)*0.58;`)
    .replace('#include <opaque_fragment>','outgoingLight=cwmAir(outgoingLight,cwmWorld,cameraPosition);\n#include <opaque_fragment>').replace('#include <fog_fragment>','');
  };
  // Inner cwm & foot patches lie strictly inside r <= 6.5 km (ovFarWeight is 0 everywhere);
  // omitting orbital overlap frees 3 fragment samplers so cwm stays strictly <= 14/16 on Apple Metal/WebKit!
  if(!local&&l.id!=='cwm')installCwmOverlap(mat,sky);
  materials.push(mat);if(['cwm','fine','west'].includes(l.id)){westMats.push(mat);if(westAsset)westAsset.install(mat);}return mat;
 }
 const m=meta.mesh,N=m.vertices,g=new T.BufferGeometry(),p=new Float32Array(N*3),n=new Float32Array(N*3);
 const xz=new Int16Array(buf,m.xzOffsetBytes,N*2),h=new Float32Array(buf,m.yOffsetBytes,N),nn=new Int8Array(buf,m.normalOffsetBytes,N*2);
 for(let i=0;i<N;i++){const x=xz[i*2]*m.xzUnitM,z=xz[i*2+1]*m.xzUnitM,nx=nn[i*2]/127,nz=nn[i*2+1]/127;
  p[i*3]=x;p[i*3+1]=h[i]+(near.measuredRelief?.(x,z)||0)-roundEarth(x,z);p[i*3+2]=z;n[i*3]=nx;n[i*3+1]=Math.sqrt(Math.max(0,1-nx*nx-nz*nz));n[i*3+2]=nz;}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(new T.BufferAttribute(new Uint32Array(buf,m.indexOffsetBytes,m.indices),1));g.computeBoundingSphere();
 const ids=new Map(levels.map((l,i)=>[l.id,i])),ms=levels.map((l,i)=>terrainMaterial(l,maps[i]));
 for(const gr of m.groups)g.addGroup(gr.start,gr.count,ids.get(gr.id));
 const mesh=new T.Group();mesh.name='Surveyed Western Cwm and Himalayan neighbours';scene.add(mesh);
 // Draw only geographic sectors in sight. The rings still share exactly the same welded vertex positions.
 const elements=g.index.array;
 for(const [li,gr] of m.groups.entries()){
  const pitch=[768,2304,4608,12288,24576][li],bins=new Map();
  for(let k=gr.start;k<gr.start+gr.count;k+=3){
   const A=elements[k],B=elements[k+1],C=elements[k+2],a=A*3,b=B*3,c=C*3;
   const ix=Math.floor((p[a]+p[b]+p[c])/(3*pitch)),iz=Math.floor((p[a+2]+p[b+2]+p[c+2])/(3*pitch)),id=ix+128*iz;
   let batch=bins.get(id);if(!batch){batch={idx:[],box:new T.Box3()};bins.set(id,batch);}
   batch.idx.push(A,B,C);for(const i of [a,b,c]){const {min,max}=batch.box;min.x=Math.min(min.x,p[i]);max.x=Math.max(max.x,p[i]);min.y=Math.min(min.y,p[i+1]);max.y=Math.max(max.y,p[i+1]);min.z=Math.min(min.z,p[i+2]);max.z=Math.max(max.z,p[i+2]);}
  }
  for(const {idx,box} of bins.values()){
   const sub=new T.BufferGeometry();sub.setAttribute('position',g.attributes.position);sub.setAttribute('normal',g.attributes.normal);
   sub.setIndex(new T.BufferAttribute(new Uint32Array(idx),1));sub.boundingBox=box;sub.boundingSphere=box.getBoundingSphere(new T.Sphere());
   const part=new T.Mesh(sub,ms[ids.get(gr.id)]);part.receiveShadow=true;mesh.add(part);
  }
 }
 // The boot-window boundary must meet the displayed triangles, not the four-metre survey beneath their coarser mesh.
 const tri=g.index.array,grid=new Map(),cell=16;
 const tag=(x,z)=>x*2048+z;
 for(const nearGroup of m.groups.filter(gr=>gr.id==='cwm'||gr.id==='fine'))for(let k=nearGroup.start;k<nearGroup.start+nearGroup.count;k+=3){
  const a=tri[k]*3,b=tri[k+1]*3,c=tri[k+2]*3,ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
  for(let i=Math.floor(Math.min(ax,bx,cx)/cell);i<=Math.floor(Math.max(ax,bx,cx)/cell);i++)
   for(let j=Math.floor(Math.min(az,bz,cz)/cell);j<=Math.floor(Math.max(az,bz,cz)/cell);j++){const v=tag(i,j);let ar=grid.get(v);if(!ar)grid.set(v,ar=[]);ar.push(k);}
 }
 function substrate(x,z,normalOut){
  const list=grid.get(tag(Math.floor(x/cell),Math.floor(z/cell)));if(list)for(const k of list){
   const a=tri[k]*3,b=tri[k+1]*3,c=tri[k+2]*3,ox=x-p[a],oz=z-p[a+2],ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2],den=ux*vz-vx*uz;
   if(!den)continue;const u=(ox*vz-vx*oz)/den,v=(ux*oz-ox*uz)/den;
   if(u>=-.00002&&v>=-.00002&&u+v<=1.00002){
    if(normalOut)for(let i=0;i<3;i++)normalOut[i]=n[a+i]+u*(n[b+i]-n[a+i])+v*(n[c+i]-n[a+i]);
    return p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]);}}
  if(normalOut){const d=4,dx=(survey.sample(x+d,z)-survey.sample(x-d,z))/(2*d),dz=(survey.sample(x,z+d)-survey.sample(x,z-d))/(2*d),m=1/Math.hypot(dx,1,dz);
    normalOut[0]=-dx*m;normalOut[1]=m;normalOut[2]=-dz*m;}
  return survey.sample(x,z);
 }
 function levelAt(x,z){return levels.find(q=>x>=q.minX&&x<=q.maxX&&z>=q.minZ&&z<=q.maxZ)?.id||levels.at(-1).id;}
 // A boot or survey window replaces triangles, not their geographic surface.
 // Delegate to the exact same source material, including any observations registered
 // after the window was created, and change only the near cut for these triangles.
 // Rebuilding a lookalike material here leaves an obvious square in the glacier.
 const references=[];
 function referenceMaterial(id,cut,units){
   const source=ms[ids.get(id)],material=source.clone();
   delete material.userData.khumbuSurveyLevel; // All exposure/photography comes from source, once.
   material.customProgramCacheKey=()=>source.customProgramCacheKey();
   material.onBeforeCompile=(shader,renderer)=>{
     source.onBeforeCompile.call(source,shader,renderer);
     shader.uniforms.cwmClip=cut;
   };
   material.polygonOffset=true;material.polygonOffsetFactor=-.5;material.polygonOffsetUnits=units;
   references.push({source,material,version:source.version});materials.push(material);return material;
 }
 const footMaterial=terrainMaterial(levels[0],maps[0],true);
 // Extra registered reverse photographs are progressive. Defer fetching until after first frame so boot bandwidth stays clear.
 let westStarted=false;
 function startWestward(){
  if(westStarted||westReleased||signal.aborted)return;
  westStarted=true;
  import('./cwm-reverse/westward-observations.mjs?build=khumbu-field-30').then(m=>m.openCwmWestward(T,signal)).then(asset=>{
    if(westReleased||signal.aborted){asset.dispose();return;}
    westAsset=asset;for(const mat of westMats)asset.install(mat);
  }).catch(()=>{});
 }
 if(!full)startWestward();
 return {substrate,footMaterial,mesh,levelAt,referenceMaterial,startWestward,finePhoto:maps[ids.get('fine')],get westReady(){return !!westAsset;},
   updateFade(now=performance.now()){return westAsset?.updateFade?.(now)??false;},
   updateClip(patch,pad=1.6){
    for(const ref of references)if(ref.version!==ref.source.version){ref.version=ref.source.version;ref.material.needsUpdate=true;}
    /* Keep a 1.6 m underlay below the stitched periphery so shallow viewing rays never see sky through a fractional pixel. */sphereCut.value.set(patch.minX+pad,patch.minZ+pad,patch.maxX-pad,patch.maxZ-pad);},
  dispose(){westReleased=true;westAsset?.dispose();scene.remove(mesh);mesh.children.forEach(a=>a.geometry.dispose());mesh.clear();g.dispose();for(const m of materials)m.dispose();for(const t of allTextures){t.image?.close?.();t.dispose();}}};
}
import {bindOverlapPhotos,bindDetailPhoto,makeOverviewMaterial,releaseOverlap} from './cwm-overlap.mjs?build=khumbu-camera-33';

const ORIGIN_LAT=28,ORIGIN_LON=86.89;
const METRES_LAT=R*rad,METRES_LON=METRES_LAT*Math.cos(ORIGIN_LAT*rad);
export function localECEF(lon,lat,altM){
  const dx=(lon-ORIGIN_LON)*rad,phi=lat*rad,p0=ORIGIN_LAT*rad,r=R+altM;
  const c=Math.cos(phi),s=Math.sin(phi),a=Math.cos(p0),b=Math.sin(p0);
  return [r*c*Math.sin(dx),r*(b*s+a*c*Math.cos(dx))-R,r*(b*c*Math.cos(dx)-a*s)];
}
function smoothRange(lo,hi,n){const t=clamp((n-lo)/(hi-lo),0,1);return t*t*(3-2*t);}
function projectedDegrees(x,z){return [ORIGIN_LON+x/METRES_LON,ORIGIN_LAT-z/METRES_LAT];}
function sampleRegionalGrid(data,cols,rows,u,v){
  const fx=clamp(u,0,1)*(cols-1),fz=clamp(v,0,1)*(rows-1);
  const i=Math.min(cols-2,Math.floor(fx)),j=Math.min(rows-2,Math.floor(fz)),k=i+j*cols;
  const a=fx-i,b=fz-j;
  return (data[k]*(1-a)+data[k+1]*a)*(1-b)+(data[k+cols]*(1-a)+data[k+cols+1]*a)*b;
}
function createGridMesh(T,scene,material,positions,geo,indices,name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('geoDegrees',new T.Float32BufferAttribute(geo,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,material);m.name=name;scene.add(m);return m;
}
function curvedMesh(T,scene,material,cols,rows,positionAt,name){
  const pos=[],degrees=[],idx=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const [lon,lat,h]=positionAt(i/(cols-1),j/(rows-1));
    pos.push(...localECEF(lon,lat,h));degrees.push(lon,lat);
    if(i<cols-1&&j<rows-1){const k=i+j*cols;idx.push(k,k+cols,k+1,k+1,k+cols,k+cols+1);}
  }
  return createGridMesh(T,scene,material,pos,degrees,idx,name);
}
function makeApron(T,scene,sky,meta,regionGrid,broadHeight,survey) {
  const bound=49152;const perimeter=meta.innerBoundary;
  if(!Array.isArray(perimeter)||perimeter.length<4||survey&&!(meta.compatibleLocalMeshSHA??[meta.localMeshSHA]).includes(survey.meta.mesh.sha256)){
    throw Error('昆布测区边界和本次地形不一致');
  }
  const bands=[bound];
  for(let r=bound+2400;r<=85000;r+=2400)bands.push(r);
  for(let r=89000;r<=135000;r+=4600)bands.push(r);
  for(let r=142000;r<=220000;r+=8000)bands.push(r);
  for(let r=232000;r<=247000;r+=15000)bands.push(r);
  const pos=[],degrees=[],idx=[],n=perimeter.length;
  for(let j=0;j<bands.length;j++){
    const radius=bands[j];const circular=smoothRange(64000,145000,radius);
    for(let i=0;i<n;i++){
      const [bx,bz,by]=perimeter[i],length=Math.hypot(bx,bz);
      const scale=(1-circular)*radius/bound+circular*radius/length;
      const x=bx*scale,z=bz*scale,[lon,lat]=projectedDegrees(x,z),dist=Math.hypot(x,z);
      let h=sampleRegionalGrid(regionGrid,meta.heightGrid,meta.heightGrid,.5+x/(2*meta.limitM),.5+z/(2*meta.limitM));
      // Meet the source mesh at the exact surveyed perimeter positions; the immediately adjacent
      // ring retains any local-to-Mapzen height correction over the first four kilometres.
      if(radius<bound+4500){
        const measured=sampleRegionalGrid(regionGrid,meta.heightGrid,meta.heightGrid,.5+bx/(2*meta.limitM),.5+bz/(2*meta.limitM));
        h+=(by-measured)*(1-smoothRange(bound,bound+4500,radius));
      }
      const morph=smoothRange(71000,151000,dist),far=smoothRange(157000,235000,dist);
      h=h*(1-far)+broadHeight(lon,lat)*far;
      // The wide grid has a lowered interior. Lower this ring only once the common broad surface exists underneath.
      h-=smoothRange(204000,245000,dist)*2100;
      const enu=localECEF(lon,lat,h);
      const flatY=h-(x*x+z*z)/(2*R);
      pos.push(x+(enu[0]-x)*morph,flatY+(enu[1]-flatY)*morph,z+(enu[2]-z)*morph);degrees.push(lon,lat);
      if(j>0){
        const i2=(i+1)%n,s0=(j-1)*n,s1=j*n;
        idx.push(s0+i,s1+i2,s1+i,s0+i,s0+i2,s1+i2);
      }
    }
  }
  return createGridMesh(T,scene,makeOverviewMaterial(T,sky,'apron'),pos,degrees,idx,'Khumbu neighbouring valleys · continuous 1:1 survey edge');
}
// Both rings use registered data even when a slow connection delays the farthest map.
export async function makeHimalaya({T,scene,signal,sky,survey}){
  const assetRoot=new URL('./assets/cwm-range/',import.meta.url),textures=[],objects=[];
  async function recordTexture(url){const value=await bitmapTexture(T,url,signal);
    if(disposed||signal.aborted){value.image?.close?.();value.dispose();throw new DOMException('离开现场','AbortError');}
    textures.push(value);return value;}
  const remove=()=>{
    for(const o of objects){scene.remove(o);o.geometry.dispose();o.material.dispose();}
    for(const t of textures){t.image?.close?.();t.dispose();}
    objects.length=textures.length=0;
  };
  let nearPhoto=null,widePhoto=null,globePhoto=null,finePhoto=null,fineAt=null,disposed=false,nearAt=0,wideAt=0,onlineAt=0;
  let paintSettled=false,fineSettled=false;
  try {
    const [broad,area]=await Promise.all(['range.json','khumbu-region.json'].map(name=>fetchOk(new URL(name,assetRoot),signal).then(r=>r.json())));
    // Load full-res regional colour directly (avoiding blurry 512px -> 4K single-frame texture swaps!)
    // and crossfade smoothly into place over 950 ms.
    const installNear=t=>{nearPhoto=t;nearAt=performance.now();paintSettled=false;};
    const installWide=t=>{widePhoto=t;wideAt=performance.now();paintSettled=false;};
    recordTexture(new URL(area.wideColor||broad.color,assetRoot)).then(installWide).catch(()=>{});
    recordTexture(new URL(area.color,assetRoot)).then(installNear).catch(()=>{});
    const jobs=[
      loadCwmSurvey(new URL(broad.heights,assetRoot),signal,broad.cols*broad.rows*2),
      loadCwmSurvey(new URL(area.height,assetRoot),signal,area.heightGrid**2*2),
      recordTexture(new URL('./assets/world/earth-blue-marble-2048.webp',import.meta.url))
    ];
    const loaded=await Promise.allSettled(jobs);const failed=loaded.find(x=>x.status==='rejected');
    if(failed)throw failed.reason;
    const [bd,rd,world]=loaded.map(q=>q.value);globePhoto=world;onlineAt=performance.now();paintSettled=false;
    if(signal.aborted)throw new DOMException('离开现场','AbortError');
    const broadGrid=new Int16Array(bd),regionGrid=new Int16Array(rd);
    if(broadGrid.length!==broad.cols*broad.rows||regionGrid.length!==area.heightGrid**2)throw Error('喜马拉雅区域高程文件不完整');
    const broadH=(lon,lat)=>sampleRegionalGrid(broadGrid,broad.cols,broad.rows,(lon-broad.west)/(broad.east-broad.west),(broad.north-lat)/(broad.north-broad.south));
    const globe=curvedMesh(T,scene,makeOverviewMaterial(T,sky,'globe'),97,49,(u,v)=>[-180+360*u,90-180*v,-1700],'Global terrain underlay');objects.push(globe);
    const range=curvedMesh(T,scene,makeOverviewMaterial(T,sky,'continent'),169,105,(u,v)=>{
      const lon=broad.west+(broad.east-broad.west)*u,lat=broad.north-(broad.north-broad.south)*v;
      const distance=Math.hypot((lon-ORIGIN_LON)*METRES_LON,(ORIGIN_LAT-lat)*METRES_LAT);
      // A continuous safety floor exists even below the local survey and around the far seam.
      const h=broadH(lon,lat)-85-5700*(1-smoothRange(176000,218000,distance));
      return [lon,lat,h];
    },'Himalayan chain and surrounding plateau');objects.push(range);
    const apron=makeApron(T,scene,sky,area,regionGrid,broadH,survey);objects.push(apron);
    const paint=now=>{
      const nw=nearAt?smoothRange(nearAt,nearAt+950,now):0;
      const ww=wideAt?smoothRange(wideAt,wideAt+950,now):0;
      const ow=onlineAt?smoothRange(onlineAt,onlineAt+900,now):0;
      bindOverlapPhotos(sky,nearPhoto,widePhoto,globePhoto,nw,ww,ow);
      if((!nearAt||nw>=1)&&(!wideAt||ww>=1)&&(!onlineAt||ow>=1))paintSettled=true;
    };
    paint(performance.now());
    // The 30 m source is an optional refinement. The entire region is already continuous while it loads.
    if(area.fineColor)bitmapTexture(T,new URL(area.fineColor,assetRoot),signal).then(t=>{
      if(disposed||signal.aborted){t.image?.close?.();t.dispose();return;}
      finePhoto=t;fineAt=performance.now();fineSettled=false;textures.push(t);
    }).catch(()=>{});
    return {
      maskGround(apply){apply(apron.material);apply(range.material);},
      update(distance,summitCover=0,campCover=0){
        // This surface completes a physical boundary. Keep it for a low standing eye toward the horizon too.
        const hidden=summitCover>=.99999||campCover>.96;
        if(!paintSettled||(finePhoto&&!fineSettled)){
          const now=performance.now();
          if(!paintSettled)paint(now);
          if(finePhoto&&!fineSettled){
            const fw=smoothRange(fineAt,fineAt+950,now);
            bindDetailPhoto(sky,finePhoto,fw);
            if(fw>=1)fineSettled=true;
          }
        }
        apron.visible=!hidden;range.visible=!hidden;globe.visible=distance>11000;
      },
      dispose(){disposed=true;releaseOverlap(sky,globePhoto);remove();}
    };
  }catch(error){disposed=true;releaseOverlap(sky,globePhoto);remove();throw error;}
}
