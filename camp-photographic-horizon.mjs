import {surveyBuffer} from './survey-buffer.mjs';
import {bitmapTexture} from './cwm-terrain.mjs?build=khumbu-camera-33';

const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hole=-32768;
const fadeUniform='uniform float campPhotoWeight;';

function lower(axis,x){
 let a=0,b=axis.length-1;
 while(b-a>1){const k=(a+b)>>1;if(axis[k]>x)b=k;else a=k;}
 return a;
}

function decode(T,buffer){
 let p=0;
 const view=new DataView(buffer),rings=[];
 const take=(Type,n)=>{const end=p+n*Type.BYTES_PER_ELEMENT;const result=new Type(buffer.slice(p,end));p=end;return result;};
 for(let r=0;r<2;r++){
  const nx=view.getUint32(p,true),nz=view.getUint32(p+4,true);p+=8;
  if(nx<2||nz<2||nx*nz>200000)throw Error('无效的冰碛地形网格');
  const xs=take(Float32Array,nx),zs=take(Float32Array,nz),n=nx*nz;
  const heights=take(Int16Array,n),snow=take(Uint8Array,n);
  const positions=new Float32Array(3*n),indices=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i;
   positions[3*k]=xs[i];positions[3*k+1]=heights[k]===hole?0:.001*heights[k];positions[3*k+2]=zs[j];
   if(i===nx-1||j===nz-1)continue;
   if(r===1 && Math.max(Math.abs(.5*(xs[i]+xs[i+1])),Math.abs(.5*(zs[j]+zs[j+1])))<300)continue;
   const a=k,b=k+1,c=k+nx,d=c+1;
   if(heights[a]!==hole&&heights[b]!==hole&&heights[c]!==hole&&heights[d]!==hole)indices.push(c,d,b,c,b,a);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('snowCover',new T.BufferAttribute(snow,1,true));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  function at(x,z){
   if(x<xs[0]||x>xs[nx-1]||z<zs[0]||z>zs[nz-1])return NaN;
   const i=lower(xs,x),j=lower(zs,z),k=j*nx+i;
   const a=heights[k],b=heights[k+1],c=heights[k+nx],d=heights[k+nx+1];
   const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
   if(u+v<=1)return a===hole||b===hole||c===hole?NaN:.001*(a+(b-a)*u+(c-a)*v);
   return d===hole||c===hole||b===hole?NaN:.001*(d+(c-d)*(1-u)+(b-d)*(1-v));
  }
  rings.push({geometry,at,xs,zs});
 }
 if(p+4096!==buffer.byteLength)throw Error('冰碛地形或山脊标定长度不匹配');
 const profile=new T.DataTexture(new Uint8Array(buffer,p),1024,1,T.RGBAFormat);
 profile.wrapS=T.RepeatWrapping;profile.minFilter=profile.magFilter=T.LinearFilter;profile.needsUpdate=true;
 rings.profile=profile;
 // The upstream survey and the outer 33m grid overlap with a several-metre
 // vertical mismatch. Join their exact outer and inner perimeters using a collar.
 const collarPos=[],collarSnow=[],collarIdx=[],apron=80;
 for(let edge=0;edge<4;edge++){
  const side=edge%2===0?rings[0].xs:rings[0].zs;
  const stations=[...new Set([...side].map(a=>a/220).concat(Array.from({length:19},(_,i)=>(i-9)/9)))].sort((a,b)=>a-b);
  function point(t,d){return [[t*d,-d],[d,t*d],[-t*d,d],[-d,-t*d]][edge];}
  const start=collarSnow.length,n=stations.length;
  for(let row=0;row<=4;row++)for(let col=0;col<n;col++){
   const t=stations[col],u=row/4,inner=point(t,220),outer=point(t,300),loc=point(t,220+u*apron);
   const a=rings[0].at(...inner),b=rings[1].at(...outer);
   collarPos.push(loc[0],a+(b-a)*u,loc[1]);collarSnow.push(0);
   if(col+1<n && row<4){const k=start+row*n+col;collarIdx.push(k,k+1,k+n,k+1,k+n+1,k+n);}
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(collarPos,3));geo.setAttribute('snowCover',new T.Float32BufferAttribute(collarSnow,1));
 geo.setIndex(collarIdx);geo.computeVertexNormals();geo.computeBoundingSphere();rings.push({geometry:geo,at:()=>NaN});
 return rings;
}

function augment(material,tag,modify){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){before.call(this,shader,renderer);modify(shader);};
 material.customProgramCacheKey=()=>key+tag;material.needsUpdate=true;
}

// Preserve projection and shading in source metres. Only the depth of distant
// photographic layers needs compressing to coexist with the route DEM underneath.
const projectMoraine=`#include <project_vertex>
 float campDistance=length(mvPosition.xyz);
 if(campDistance>80.){
  float beyond=campDistance-80.;
  float depthDistance=80.+beyond/(1.+beyond/76.);
  vec4 zClip=projectionMatrix*vec4(mvPosition.xyz*(depthDistance/campDistance),1.);
  gl_Position.z=(zClip.z/zClip.w)*gl_Position.w;
 }`;

const photoVertex=`varying vec3 campRay;
void main(){
 campRay=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const photoFragment=`uniform sampler2D sourcePanorama,ridgeRegistration;
uniform float campPhotoWeight,campDay,campEyeHeight,uCloudCover,uAlpenglow,uBlizzard;
uniform vec3 uSunlight,uHorizon;
varying vec3 campRay;
float packedV(float a){
 if(a< -10.)return mix(0.,.065,(a+90.)/80.);
 if(a<0.)return mix(.065,.22,(a+10.)/10.);
 if(a<34.)return mix(.22,.85,a/34.);
 if(a<49.)return mix(.85,.94,(a-34.)/15.);
 return mix(.94,1.,(a-49.)/41.);
}
void main(){
 vec3 d=normalize(campRay);
 float phi=fract(atan(d.x,-d.z)/6.283185307+.5);
 float elev=degrees(asin(clamp(d.y,-1.,1.)));
 vec3 ridge=texture2D(ridgeRegistration,vec2(phi,.5)).rgb*63.75-8.;
 float host=mix(ridge.g,ridge.b,clamp((campEyeHeight-2.)/30.,0.,1.));
 float aligned=mix(host,ridge.r,smoothstep(.12,.98,campPhotoWeight));
 float original=elev<=aligned?mix(-90.,ridge.r,(elev+90.)/(aligned+90.)):mix(ridge.r,90.,(elev-aligned)/(90.-aligned));
 float u=(2.+fract(phi*2.)*4092.)/4096.;
 float v=(floor(phi*2.)+clamp(packedV(original),.00044,.99956))*.5;
 vec3 color=texture2D(sourcePanorama,vec2(u,v)).rgb;
 // Cleanly heal the narrow baked-in vertical pole-inpainting scar in the upper panorama strip (u in 0.241..0.260, v in 0.52..0.82)
 if(u>.237 && u<.264 && v>.512 && v<.826){
  float u0=.2408,u1=.2602,span=u1-u0;
  float wU=smoothstep(u0-.0025,u0+.0022,u)*(1.-smoothstep(u1-.0022,u1+.0025,u));
  float wV=smoothstep(.518,.534,v)*(1.-smoothstep(.806,.822,v));
  float mask=wU*wV;
  if(mask>.001){
   float t=clamp((u-u0)/span,0.,1.);
   float slope=-.72*smoothstep(.68,.78,v);
   float uA=u-span*.92,uB=u+span*.92;
   float vA=clamp(v-(u-uA)*slope,.501,.999);
   float vB=clamp(v-(u-uB)*slope,.501,.999);
   vec3 healed=mix(texture2D(sourcePanorama,vec2(uA,vA)).rgb,texture2D(sourcePanorama,vec2(uB,vB)).rgb,smoothstep(0.,1.,t));
   color=mix(color,healed,mask);
  }
 }
 // Grade photographic daylight panorama smoothly with live sun mood (morning vs vivid alpenglow sunset vs twilight) & blizzard whiteout!
 float luma=dot(color,vec3(.2126,.7152,.0722));
 float isSky=smoothstep(aligned-1.5,aligned+3.5,elev);
 vec3 sunNorm=uSunlight/max(.18,max(uSunlight.r,max(uSunlight.g,uSunlight.b)));
 float mildWarmth=clamp((sunNorm.r-sunNorm.b-.22)*1.35,0.,1.);
 float snowHighlight=smoothstep(.34,.78,luma)*(1.-isSky);
 float peakRim=smoothstep(aligned-9.,aligned-1.,elev)*(1.-isSky);
 // Keep morning crisp sunlit ivory; unleash dramatic burnt-gold/copper Himalayan alpenglow during 日落金山!
 vec3 morningGrade=mix(vec3(1.),vec3(1.06,.98,.91),mildWarmth*.55);
 vec3 sunsetGrade=mix(vec3(.84,.66,.58),vec3(1.44,.78,.42),snowHighlight*.72+peakRim*.28);
 vec3 peakTint=mix(morningGrade,sunsetGrade,uAlpenglow);
 vec3 twilightTint=mix(vec3(.34,.48,.84),vec3(1.),campDay);
 vec3 peaksColored=color*peakTint*twilightTint;
 peaksColored+=vec3(.16,.058,.012)*uAlpenglow*(snowHighlight*.85+peakRim*.45)*(1.-uBlizzard*.75);
 vec3 sunsetSky=mix(vec3(.92,.50,.32),vec3(.24,.30,.52),smoothstep(aligned,aligned+22.,elev));
 vec3 skyBase=mix(uHorizon*mix(vec3(1.04,.94,.86),vec3(.72,.84,1.06),1.-mildWarmth),color*morningGrade*twilightTint,.28+.55*campDay);
 vec3 skyMood=mix(skyBase,sunsetSky,uAlpenglow*.78);
 color=mix(peaksColored,mix(peaksColored,skyMood,mix(.72,.90,uAlpenglow)),isSky);
 // Blizzard / heavy cloud cover blankets the distant Base Camp peaks & sky in cohesive whiteout mist
 float stormVeil=max(smoothstep(.28,.76,uCloudCover),uBlizzard);
 vec3 stormCol=mix(vec3(.70,.76,.82),uHorizon*1.04,.48);
 color=mix(color,mix(vec3(luma*.78),stormCol,.82),stormVeil*mix(.66,.94,isSky));
 float upper=mix(1.-smoothstep(22.,49.,elev),1.,campDay);
 float lower=smoothstep(-20.,-7.,elev);
 float band=mix(-32.,72.,campPhotoWeight);
 float reveal=1.-smoothstep(band-18.,band+13.,elev);
 float photoAlpha=mix(smoothstep(.015,.78,campPhotoWeight)*reveal,1.,smoothstep(.84,1.,campPhotoWeight));
 gl_FragColor=vec4(color,photoAlpha*upper*lower);
 #include <colorspace_fragment>
}`;

export async function loadCampHorizon(T,assetBase,signal){
 const ctrl=new AbortController(),onAbort=()=>ctrl.abort();
 signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)onAbort();
 let texture,rings,group,shell,photoMat,registration,closed=false;
 const alpha={value:0},day={value:1},eye={value:2},basis={value:new T.Vector4()},masked=new WeakSet();
 const uSunlight={value:new T.Color(1,1,1)},uHorizon={value:new T.Color(.62,.74,.88)},uCloudCover={value:0.14};
 const uAlpenglow={value:0},uBlizzard={value:0};
 function dispose(){
  if(closed)return;closed=true;ctrl.abort();group?.removeFromParent();shell?.removeFromParent();
  for(const r of rings||[])r.geometry.dispose();rings?.profile.dispose();
  shell?.geometry.dispose();photoMat?.dispose();texture?.dispose();texture?.image?.close?.();
 }
 try{
  await Promise.all([
   fetch(new URL('camp-moraine-grid.bin.gz',assetBase),{signal:ctrl.signal}).then(r=>{
    if(!r.ok)throw Error('冰碛地形无法读取');return surveyBuffer(r,true);
   }).then(buf=>{if(!closed)rings=decode(T,buf);}),
   bitmapTexture(T,new URL('camp-photographic-sky.webp',assetBase),ctrl.signal).then(t=>{
    if(closed){t.dispose();t.image?.close?.();return;}
    t.generateMipmaps=false;t.anisotropy=1;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;texture=t;
   })
  ]);
  if(signal.aborted)throw new DOMException('已离开营地','AbortError');
 }catch(e){dispose();throw e;}finally{signal.removeEventListener('abort',onAbort);}
 function sample(x,z){
  for(const ring of rings){const h=ring.at(x,z);if(Number.isFinite(h))return h;}return NaN;
 }
 let attachedAt=0,fadeStartedAt=0,lastUpdateAt=0,preloaded=false,lastLocalX=NaN,lastLocalZ=NaN;
  let moraineAlpha={value:0};
  function attach(scene,frame,finish,immediate=false){
  if(group||closed)return;
  attachedAt=performance.now();fadeStartedAt=0;lastUpdateAt=attachedAt;preloaded=Boolean(immediate);lastLocalX=NaN;lastLocalZ=NaN;
  registration=frame;basis.value.set(frame.entry.x,frame.entry.z,frame.c,frame.s);
  const origin=frame.world(0,0),mat=finish.makeGroundMaterial();
  mat.transparent=true;mat.depthWrite=true;mat.polygonOffset=true;
  mat.polygonOffsetFactor=-2;mat.polygonOffsetUnits=-2;
  augment(mat,'-camp-moraine-depth-mood',shader=>{
   shader.uniforms.campPhotoWeight=moraineAlpha;
   shader.uniforms.uCampMoraineBlizzard=uBlizzard;
   shader.uniforms.uCampMoraineAlpenglow=uAlpenglow;
   shader.uniforms.uCampMoraineHorizon=uHorizon;
   shader.vertexShader='varying float moraineWorldY;\n'+shader.vertexShader.replace('#include <project_vertex>',
    projectMoraine+'\nmoraineWorldY=(modelMatrix*vec4(transformed,1.)).y;');
   shader.fragmentShader='varying float moraineWorldY;uniform float uCampMoraineBlizzard,uCampMoraineAlpenglow;uniform vec3 uCampMoraineHorizon;'+fadeUniform+'\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
    `#include <alphatest_fragment>
     float rangeMetres=length(vViewPosition);
     float slopeToMoraine=(cameraPosition.y-moraineWorldY)/max(1.,rangeMetres);
     float grazing=smoothstep(.008,.098,slopeToMoraine);
     diffuseColor.a*=campPhotoWeight*mix(1.,grazing,smoothstep(45.,168.,rangeMetres));`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    `if(uCampMoraineAlpenglow>.001){
      outgoingLight*=mix(vec3(1.),vec3(1.24,.92,.68),uCampMoraineAlpenglow*.68);
      outgoingLight+=vec3(.042,.018,.004)*uCampMoraineAlpenglow;
     }
     if(uCampMoraineBlizzard>.001){
      float dM=length(vViewPosition);
      float mHaze=clamp((1.-exp(-dM*.026*uCampMoraineBlizzard))*.82+uCampMoraineBlizzard*.12,0.,.90);
      vec3 mStorm=mix(uCampMoraineHorizon*.95,vec3(.56,.62,.68),.22);
      outgoingLight=mix(outgoingLight,mStorm,mHaze);
     }
     #include <opaque_fragment>`);
  });
  group=new T.Group();group.name='Source camp moraine';
  group.position.set(origin[0],frame.y0,origin[1]);group.rotation.y=frame.yaw;
  for(const [i,r] of rings.entries()){
   const mesh=new T.Mesh(r.geometry,mat);mesh.name=['Surrounding moraine','Outer moraine','Moraine seam'][i];mesh.receiveShadow=i===0;
   mesh.renderOrder=i===0?112:111;group.add(mesh);
  }
  group.visible=false;scene.add(group);
  photoMat=new T.ShaderMaterial({uniforms:{sourcePanorama:{value:texture},ridgeRegistration:{value:rings.profile},campEyeHeight:eye,campPhotoWeight:alpha,campDay:day,uSunlight,uHorizon,uCloudCover,uAlpenglow,uBlizzard},
   vertexShader:photoVertex,fragmentShader:photoFragment,transparent:true,side:T.BackSide,depthTest:true,depthWrite:false,toneMapped:false,fog:false});
  shell=new T.Mesh(new T.SphereGeometry(175,64,32),photoMat);
  shell.name='Registered camp photographic horizon';shell.frustumCulled=false;shell.renderOrder=100;
  shell.rotation.y=frame.yaw;shell.visible=false;scene.add(shell);
 }
 function maskGeographicGround(material,frame){
  if(masked.has(material))return;masked.add(material);
  basis.value.set(frame.entry.x,frame.entry.z,frame.c,frame.s);
  augment(material,'-camp-photo-cut',shader=>{
   shader.uniforms.campPhotoWeight=moraineAlpha;shader.uniforms.campHorizonBasis=basis;
   if(shader.vertexShader.includes('campHorizonBasis'))return;
   shader.vertexShader='uniform vec4 campHorizonBasis;'+fadeUniform+'\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
    `#include <project_vertex>
     vec2 walkDelta=(modelMatrix*vec4(transformed,1.)).xz-campHorizonBasis.xy;
     vec2 inCamp=vec2(dot(walkDelta,vec2(campHorizonBasis.z,-campHorizonBasis.w)),18.+dot(walkDelta,campHorizonBasis.wz));
     float span=max(abs(inCamp.x),abs(inCamp.y+4.));
     float lift=campPhotoWeight*smoothstep(31.95,32.4,span)*(1.-smoothstep(1300.,1850.,length(inCamp)));
     if(lift>0. && mvPosition.z<-.01){
      float depthLength=length(mvPosition.xyz);
      float extra=lift*clamp(depthLength*.24,.8,46.);
      vec4 oldClip=projectionMatrix*vec4(mvPosition.xyz*(1.+extra/depthLength),1.);
      gl_Position.z=(oldClip.z/oldClip.w)*gl_Position.w;
     }`);
  });
 }
 function update(pos,zoom,camera,light,sky=null){
  if(!group||closed)return 0;
  const now=performance.now();
  const [x,z]=registration.local(pos[0],pos[2]);
  const r=Math.hypot(x,z+4);
  const jumped=Number.isFinite(lastLocalX)&&Math.hypot(x-lastLocalX,z-lastLocalZ)>65;
  lastLocalX=x;lastLocalZ=z;
  // Fade local ground-level camp.horizon cleanly between zoom 55m..85m (completely hidden >= 85m so 高空全景 never shows stretched curtains!)
  const spatial=(1-step(52,140,r))*(1-step(55,85,zoom));
  if(r>175||zoom>=85||jumped){
   alpha.value=(r>175||zoom>=85)?0:spatial;
   fadeStartedAt=(r>175||zoom>=85)?0:(spatial>0.001?now:0);
   lastUpdateAt=now;
  }else if(preloaded&&!fadeStartedAt){
   fadeStartedAt=now-2000;lastUpdateAt=now;alpha.value=spatial;
  }else{
   if(!fadeStartedAt&&spatial>0.001){fadeStartedAt=now;lastUpdateAt=now;}
   const dtSec=Math.max(0.001,Math.min(0.16,(now-lastUpdateAt)/1000));
   lastUpdateAt=now;
   const loadFade=fadeStartedAt?step(0,1400,now-fadeStartedAt):0;
   const target=spatial*loadFade;
   if(target<alpha.value){
    // Never lag behind when zooming out toward 高空全景!
    alpha.value=target;
   }else{
    const maxStep=dtSec*0.75;
    const delta=target-alpha.value;
    if(Math.abs(delta)<=maxStep)alpha.value=target;
    else alpha.value+=Math.sign(delta)*maxStep;
   }
  }
  // Keep photographic mountain sky sphere smooth out to 140m, but hand off ground moraine cleanly to live 3D bumped walkable terrain past r=24..38m!
  const mFade=(1-step(24,38,r))*(1-step(45,65,zoom));
  moraineAlpha.value=alpha.value*mFade;
  group.visible=moraineAlpha.value>.0001;
  shell.visible=alpha.value>.0001;
  if(shell.visible){
   eye.value=camera.position.y-registration.y0;
   shell.position.copy(camera.position);
   const el=light?.solarAltitudeDeg??8;
   const az=light?.solarAzimuthDeg??120;
   day.value=step(-6,12,el);
   if(sky?.uniforms){
    uSunlight.value.copy(sky.uniforms.sunlight.value);
    uHorizon.value.copy(sky.uniforms.horizon.value);
    uCloudCover.value=sky.uniforms.cwmCloudCover.value;
   }
   const blizz=step(.34,.70,uCloudCover.value);
   uBlizzard.value=blizz;
   // Distinct western low-sun alpenglow (peaks cleanly at 日落金山 el≈9.9°, az≈287°, off in morning & twilight!)
   const westernSun=step(235,270,az);
   const lowGlow=step(6.2,8.4,el)*(1-step(11.4,14.8,el));
   uAlpenglow.value=westernSun*lowGlow*(1-blizz*.85);
  }
  return alpha.value;
 }
 return {attach,update,sample,maskGeographicGround,dispose,get weight(){return alpha.value;}};
}
