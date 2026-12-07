// Presentation only: same model clock/weather, no resource or collision rules.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export {JOURNEY_CAMERA_DEFAULTS,JOURNEY_CAMERA_FRAME} from './passage-everest-journey-camera.mjs?build=everest-required-passages-v1';

export function journeyWeatherFlow(weatherFlow){
 const world=weatherFlow?.world;
 if(!world)return {x:0,z:0,speedMps:0,available:false};
 if(!Number.isFinite(world.x)||!Number.isFinite(world.z))throw Error('环境风须为同世界X/Z的有限m/s向量');
 return {x:world.x,z:world.z,speedMps:Math.hypot(world.x,world.z),available:true};
}

export const JOURNEY_TERRAIN_MICRO_RELIEF_M=.0025;
export const JOURNEY_ROCK_MATERIAL_RELIEF_M=.012;
// Material-scale simulation on the existing imagery, not new surveyed snow or
// displaced geometry. Reuse the existing grain lookup for both reflectance
// and a bounded height gradient: no extra texture, mesh or sampling pass.
export function journeyTerrainShader(shader,grain,rock=null){
 const vertexShader=shader.vertexShader
  .replace('#include <common>','#include <common>\nvarying vec3 journeyWorld; varying vec3 journeyLandNormal;')
  .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\njourneyWorld=(modelMatrix*vec4(transformed,1.)).xyz;journeyLandNormal=normalize(mat3(modelMatrix)*normal);');
 const fragmentShader=shader.fragmentShader
  .replace('#include <common>',`#include <common>
varying vec3 journeyWorld;varying vec3 journeyLandNormal;
uniform sampler2D journeyGrain;
uniform sampler2D journeyRock;
uniform float journeyRockAvailable;
vec3 journeyMicroNormal(vec3 baseNormal,float height,float faceSign){
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 rx=cross(dy,baseNormal),ry=cross(baseNormal,dx);
 float determinant=dot(dx,rx)*faceSign;
 if(abs(determinant)<.00000001)return baseNormal;
 vec3 gradient=sign(determinant)*(dFdx(height)*rx+dFdy(height)*ry);
 return normalize(abs(determinant)*baseNormal-gradient);
}`)
  .replace('#include <map_fragment>',`#include <map_fragment>
// Recover some reflectance from the archive's baked shadows, preserving
// chroma and rock/snow contrast instead of lighting baked darkness twice.
float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
// Interpolated terrain normals prevent the reflectance recovery from painting a different flat colour into each DEM triangle.
vec3 terrainFace=normalize(journeyLandNormal);
float upwardFacing=smoothstep(.55,.9,abs(terrainFace.y));
vec3 chroma=clamp(diffuseColor.rgb/max(luma,.002),vec3(.65),vec3(1.35));
vec3 recovered=chroma*max(luma,.11+upwardFacing*.11);
diffuseColor.rgb=mix(diffuseColor.rgb,recovered,(1.-smoothstep(.10,.38,luma))*.68);
float micro=texture2D(journeyGrain,journeyWorld.xz*2.4).r;
float nearDetail=1.-smoothstep(8.,25.,distance(cameraPosition,journeyWorld));
diffuseColor.rgb*=mix(1.,.87+micro*.26,nearDetail*.85);
// Only the archive's dark/warm exposed terrain receives the generic CC0
// rock surface. Blue snow shadows and bright snow retain the source albedo.
float rockMask=(1.-smoothstep(.22,.48,luma))*(1.-smoothstep(1.02,1.16,diffuseColor.b/max(diffuseColor.r,.01)))*nearDetail*journeyRockAvailable;
vec3 rockSample=texture2D(journeyRock,journeyWorld.xz*.66).rgb;
diffuseColor.rgb=mix(diffuseColor.rgb,rockSample*vec3(.85,.90,.93),rockMask*.70);
float materialRelief=micro*${JOURNEY_TERRAIN_MICRO_RELIEF_M}*nearDetail+dot(rockSample,vec3(.2126,.7152,.0722))*${JOURNEY_ROCK_MATERIAL_RELIEF_M}*rockMask;`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
normal=journeyMicroNormal(normal,materialRelief,faceDirection);`);
 return {vertexShader,fragmentShader,uniforms:{...shader.uniforms,journeyGrain:{value:grain},journeyRock:{value:rock||grain},journeyRockAvailable:{value:rock?1:0}}};
}

// Same simulated ice geometry/collider and source photo textures. Reduce the
// blue saturation that made all low-poly faces read as painted plastic blocks.
export function createJourneyIceMaterial(T,{snow,ice}){
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.88,metalness:0,side:T.DoubleSide,envMapIntensity:.3});
 material.customProgramCacheKey=()=> 'journey-weathered-ice';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{journeySnow:{value:snow},journeyIce:{value:ice}});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 journeyIceWorld;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\njourneyIceWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 journeyIceWorld;uniform sampler2D journeySnow,journeyIce;
vec3 journeyIceTri(sampler2D tex,vec3 p,vec3 weights){return texture2D(tex,p.yz).rgb*weights.x+texture2D(tex,p.xz).rgb*weights.y+texture2D(tex,p.xy).rgb*weights.z;}
vec3 journeyIceNormal(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),rx=cross(dy,n),ry=cross(n,dx);float determinant=dot(dx,rx);if(abs(determinant)<.00000001)return n;return normalize(abs(determinant)*n-sign(determinant)*(dFdx(h)*rx+dFdy(h)*ry));}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
vec3 iceFace=normalize(cross(dFdx(journeyIceWorld),dFdy(journeyIceWorld))),iceWeights=pow(abs(iceFace),vec3(4.));iceWeights/=max(dot(iceWeights,vec3(1.)),.0001);
vec3 icePhoto=journeyIceTri(journeyIce,journeyIceWorld/2.7,iceWeights),snowPhoto=journeyIceTri(journeySnow,journeyIceWorld/.95,iceWeights);
float iceLuma=dot(icePhoto,vec3(.2126,.7152,.0722)),iceCap=smoothstep(.56,.84,abs(iceFace.y));
vec3 weatheredIce=mix(vec3(iceLuma),icePhoto,.25)*vec3(.94,.98,1.);
diffuseColor.rgb*=mix(weatheredIce,clamp(snowPhoto*1.08,vec3(.05),vec3(.91)),iceCap);
float iceDetail=mix(iceLuma*.018,dot(snowPhoto,vec3(.333))*.008,iceCap)*(1.-smoothstep(15.,70.,distance(cameraPosition,journeyIceWorld)));`)
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=journeyIceNormal(normal,iceDetail);');
 };
 return material;
}

export function journeyLighting(environment={}){
 const daylight=clamp(Number(environment.daylight)||0,0,1),scatter=Math.sqrt(daylight),twilight=environment.light==='dawn'||environment.light==='dusk',night=environment.light==='night'||daylight===0&&!twilight;
 const headlampStrength=clamp((.25-daylight)/.25,0,1);
 return {daylight,scatter,twilight,night,
  skyTop:night?'#10213b':twilight?'#4b7195':'#427da8',
  skyHorizon:night?'#26394d':twilight?'#bdc0b8':'#bfd5df',
  // High-altitude dawn still has diffuse sky illumination. Separate it from
  // the low sun's direct energy, preserving the original noon and night ends.
  skyIntensity:night?.12:.72+scatter*.35,
  snowBounceIntensity:night?.08:.34+scatter*.16,
  sunIntensity:daylight*2.35,sunColor:twilight?'#f1c294':'#fff4df',
  sunAltitude:night?-8*Math.PI/180:(twilight?7+daylight*12:25+daylight*35)*Math.PI/180,
  sunAzimuth:environment.light==='dawn'?Math.PI/2:environment.light==='dusk'?-Math.PI/2:.25,
  fillIntensity:night?.04:.22+scatter*.16,environmentIntensity:night?.1:.4+scatter*.2,
  exposure:night?.65:1.06-scatter*.02,
  headlampStrength,headlampIntensityCd:60*headlampStrength,
  fogDensity:.0012+clamp(journeyWeatherFlow(environment.weatherFlow).speedMps/45,0,1)*.0007,
  snowfall:0,
 };
}

// Base safety-kit lamp. Its only source is the actual Head bone/body facing;
// camera rotation never steers the beam. No shadow map, battery or new assets.
export function createJourneyHeadlamp(T,scene,height){
 const group=new T.Group(),caseMaterial=new T.MeshStandardMaterial({color:0x30383b,roughness:.65}),lensMaterial=new T.MeshStandardMaterial({color:0xd4dee0,emissive:0xdcecf2,emissiveIntensity:0,roughness:.18});
 const body=new T.Mesh(new T.CylinderGeometry(.027,.027,.034,8),caseMaterial),lens=new T.Mesh(new T.CircleGeometry(.021,8),lensMaterial);body.rotation.x=Math.PI/2;lens.position.z=.018;group.add(body,lens);scene.add(group);
 const light=new T.SpotLight(0xe8f0f2,0,16,.68,.65,2);light.castShadow=false;scene.add(light,light.target);
 let report={active:false,kind:'base-safety-headlamp',castShadow:false,maxDistanceM:16};
 return {group,light,update(anchors,lighting){
  if(!anchors?.head){group.visible=false;light.intensity=0;report={...report,active:false,anchorAvailable:false};return;}
  const head=anchors.head,forward=new T.Vector3(...head.forward),up=new T.Vector3(...head.up),position=new T.Vector3(...head.position);if(!head.mountedLamp)position.addScaledVector(forward,.10).addScaledVector(up,.10);
  const target=position.clone().addScaledVector(forward,2.3),support=height(target.x,target.z);target.y=support===null?position.y-1.65:support+.06;
  group.visible=!head.mountedLamp;group.position.copy(position);group.lookAt(position.clone().add(forward));light.position.copy(position);light.target.position.copy(target);light.target.updateMatrixWorld();light.intensity=lighting.headlampIntensityCd;lensMaterial.emissiveIntensity=lighting.headlampStrength*.55;
  report={kind:'base-safety-headlamp',active:light.intensity>0,anchorAvailable:true,anchorReference:head.reference,position:position.toArray(),target:target.toArray(),intensityCd:light.intensity,maxDistanceM:16,castShadow:false};
 },stats:()=>({...report})};
}

// The model supplies wind, not precipitation. Only sparse windblown grains
// within 24cm of the actual support surface are rendered; no foreground flakes.
export function createGroundSpindrift(T,scene,height,{lowPower=false}={}){
 const count=lowPower?72:120,positions=new Float32Array(count*3),seeds=new Float32Array(count),origins=[];
 let seed=71;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){origins.push([(random()-.5)*24,(random()-.5)*24]);seeds[i]=random();}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('seed',new T.BufferAttribute(seeds,1));
 const uniforms={strength:{value:0},pixel:{value:Math.min(globalThis.devicePixelRatio||1,1.5)}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:'attribute float seed;uniform float strength,pixel;varying float alpha;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp((.7+seed*.7)*pixel,.6,2.1);alpha=step(seed,strength)*(.07+strength*.15)*(1.-smoothstep(6.,12.,length(p.xyz)));}',
  fragmentShader:'varying float alpha;void main(){float a=(1.-smoothstep(.15,.5,length(gl_PointCoord-.5)))*alpha;if(a<.006)discard;gl_FragColor=vec4(.77,.84,.86,a);}',
 });
 const grains=new T.Points(geometry,material);grains.frustumCulled=false;scene.add(grains);let strength=0;
 const wrap=v=>((v+12)%24+24)%24-12;
 let flow=journeyWeatherFlow();
 return {update(dt,player,weatherFlow,elapsed,visible){
  flow=journeyWeatherFlow(weatherFlow);strength=clamp((flow.speedMps-5)/25,0,.65);grains.visible=visible&&strength>0;uniforms.strength.value=strength;if(!grains.visible)return;
  const anchorX=Math.floor(player.position.x/8)*8,anchorZ=Math.floor(player.position.z/8)*8;
  for(let i=0;i<count;i++){const x=anchorX+wrap(origins[i][0]+elapsed*flow.x*.21),z=anchorZ+wrap(origins[i][1]+elapsed*flow.z*.21),h=height(x,z);positions[i*3]=x;positions[i*3+1]=h===null?-200:h+.035+seeds[i]*.20;positions[i*3+2]=z;}geometry.attributes.position.needsUpdate=true;
 },stats:()=>({kind:'ground-spindrift',precipitation:false,snowfall:0,maxHeightM:.235,maxParticles:count,strength,worldFlowMps:{x:flow.x,z:flow.z},flowAvailable:flow.available})};
}

// Cloth follows the same world flow as spindrift and model side-force. The
// fixed pole/route anchor stays untouched; only its visual cloth is deformed.
export function createJourneyFlag(T,{width,height,color,parent,poleX=0,phase=0}){
 const pivot=new T.Group(),geometry=new T.PlaneGeometry(width,height,5,2),rest=geometry.attributes.position.array.slice();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.95}));
 pivot.position.set(poleX,1.45,0);mesh.position.x=width/2;parent.add(pivot);pivot.add(mesh);
 let flow=journeyWeatherFlow();
 return {update(weatherFlow,elapsed){
  flow=journeyWeatherFlow(weatherFlow);pivot.rotation.y=flow.speedMps>.01?Math.atan2(-flow.z,flow.x)-parent.rotation.y:0;
  const position=geometry.attributes.position;
  for(let i=0;i<position.count;i++){const u=(rest[i*3]+width/2)/width;position.setZ(i,flow.speedMps>.01?Math.sin(u*5-elapsed*2.2+phase)*u*u*Math.min(.045,flow.speedMps*.002):0);}
  position.needsUpdate=true;geometry.computeVertexNormals();
 },stats:()=>({worldFlowMps:{x:flow.x,z:flow.z},flowAvailable:flow.available})};
}

// A visual protection strand, not a rope physics solver. Domain queries own
// whether it is attached/recovering and every world endpoint; no motor writes.
export function createJourneySafetyLine(T,scene){
 const group=new T.Group(),positions=new Float32Array(17*3),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setDrawRange(0,17);
 const line=new T.Line(geometry,new T.LineBasicMaterial({color:0xb1a184}));line.frustumCulled=false;
 const anchor=new T.Mesh(new T.TorusGeometry(.065,.012,5,9),new T.MeshStandardMaterial({color:0x8a979c,metalness:.65,roughness:.5}));
 group.add(line,anchor);group.visible=false;scene.add(group);let report={active:false,simulated:true};
 return {group,update(query,waist){
  if(!query){group.visible=false;report={active:false,simulated:true};return;}
  const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
  if(query.kind!=='simulated-protection-line'||!valid(query.anchor)||!valid(query.attachment)||!['attached','gripping','recovering'].includes(query.phase))throw Error('保护绳显示须读取有效领域端点和阶段');
  const a=new T.Vector3(...query.anchor),b=waist?.isVector3?waist:new T.Vector3(...query.attachment),length=a.distanceTo(b),load=clamp(query.loadRatio??(query.taut?1:0),0,1),sag=Math.min(.28,length*.06)*(1-load);
  for(let i=0;i<17;i++){const t=i/16;positions[i*3]=a.x+(b.x-a.x)*t;positions[i*3+1]=a.y+(b.y-a.y)*t-Math.sin(t*Math.PI)*sag;positions[i*3+2]=a.z+(b.z-a.z)*t;}
  geometry.attributes.position.needsUpdate=true;anchor.position.copy(a);anchor.lookAt(b);group.visible=true;
  report={active:true,simulated:true,phase:query.phase,challengeId:query.challengeId,taut:query.taut===true,loadRatio:load,anchor:a.toArray(),attachment:b.toArray(),attachmentReference:waist?'PR7-Hips-world':'domain-foot-plus-harness',sagM:sag,kind:'single-visual-strand-no-rope-solver'};
 },stats:()=>({...report})};
}

// Structural detail/material language from original JourneyNearDetail.swift
// (tent poles, closed vestibule, fabric), fitted to the unchanged collider shell.
export function createTentAppearance(T,scene,tentData){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const context=canvas.getContext('2d');
 context.fillStyle='#b9b6ac';context.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=2){context.fillStyle=i%4?'#b2b0a7':'#c4c0b3';context.fillRect(i,0,1,128);context.fillRect(0,i,128,1);}
 const weave=new T.CanvasTexture(canvas);weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(8,8);weave.colorSpace=T.SRGBColorSpace;
 const cloth=new T.MeshStandardMaterial({color:0xb5a582,map:weave,bumpMap:weave,bumpScale:.0018,roughness:.92,side:T.DoubleSide,envMapIntensity:.65});
 const pole=new T.MeshStandardMaterial({color:0x69777b,roughness:.43,metalness:.55}),door=new T.MeshStandardMaterial({color:0x435052,map:weave,roughness:.96,side:T.DoubleSide}),seam=new T.LineBasicMaterial({color:0x8d887a,transparent:true,opacity:.65});
 const group=new T.Group();scene.add(group);
 function beam(a,b){const delta=b.clone().sub(a),mesh=new T.Mesh(new T.CylinderGeometry(.009,.009,delta.length(),5),pole);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());group.add(mesh);}
 for(let index=0;index<tentData.vertices.length;index+=18){
  const p=Array.from({length:6},(_,i)=>new T.Vector3().fromArray(tentData.vertices,index+i*3));
  for(const [a,b]of [[0,2],[1,2],[3,5],[4,5],[2,5]])beam(p[a],p[b]);
  const middle=p[0].clone().add(p[1]).multiplyScalar(.5),frontNormal=new T.Vector3().crossVectors(p[1].clone().sub(p[0]),p[2].clone().sub(p[0])).normalize().multiplyScalar(.007),points=[middle.clone().lerp(p[0],.64),middle.clone().lerp(p[1],.64),middle.clone().lerp(p[2],.83)].map(v=>v.add(frontNormal));
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(v=>v.toArray()),3));geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));geometry.computeVertexNormals();group.add(new T.Mesh(geometry,door));
  const zipper=new T.BufferGeometry().setFromPoints([middle.clone().add(frontNormal),points[2]]);group.add(new T.Line(zipper,seam));
 }
 return {cloth,group};
}
