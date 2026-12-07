import * as T from 'three';
import {createHorizon,horizonColor} from './horizon.js?v=icefall-horizon-blend';
import {sampleMountain} from '../../summit/photo-sample.js';
import {registerOpeningTexture} from './opening-projection.js?v=bridge-valley';

const folder = 'photo-patch/extension/';
async function bin(name, Type) {
 const response = await fetch(folder + name + '.bin');
 if (!response.ok) throw new Error('环视地形加载失败：' + name);
 return new Type(await response.arrayBuffer());
}

export async function buildSurroundings(scene, renderer, center, { follow = false, projection } = {}) {
 const textures = new T.TextureLoader();
 const [positions,triangles,relief,snow,ice,face,horizon] = await Promise.all([
  bin('positions', Float32Array), bin('indices',Uint32Array), bin('relief',Uint8Array),
  textures.loadAsync(folder + 'snow.webp'), textures.loadAsync(folder + 'ice.webp'),
  textures.loadAsync(folder + 'ice-face.webp'), follow ? createHorizon() : null
 ]);
 for(const map of [snow,ice,face]){
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 }
 const bankMaps=follow?await Promise.all(['bank-strata','bank-breaks'].map(name=>textures.loadAsync(folder+name+'.webp'))):[snow,ice];
 for(const map of follow?bankMaps:[]){
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));
 if (relief.length !== positions.length / 3 * 2) throw new Error('冰缝背面地形数据不完整');
 geometry.setAttribute('reliefMask',new T.BufferAttribute(relief,2,true));
 geometry.setIndex(new T.BufferAttribute(triangles,1));
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 const uniforms={
  bankStrata:{value:bankMaps[0]},bankBreaks:{value:bankMaps[1]},snowMap:{value:snow},iceMap:{value:ice},faceMap:{value:face},focus:{value:new T.Vector3(...center)},
  white:{value:false},alpha:{value:0},closeView:{value:follow}
 };
 const material=new T.ShaderMaterial({
  uniforms:{...uniforms,...horizon?.material.uniforms,...projection},side:follow?T.DoubleSide:T.FrontSide,toneMapped:false,transparent:!follow,
  vertexShader:`
   attribute vec2 reliefMask;
   varying vec2 relief;
   varying vec3 iceP;
   varying vec3 iceN;
   void main(){
    iceP=position;
    iceN=normal;
    relief=reliefMask;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   ${horizon ? sampleMountain+horizonColor : ''}
   ${projection ? registerOpeningTexture : ''}
   varying vec2 relief;
   varying vec3 iceP;
   varying vec3 iceN;
   uniform vec3 focus;
   uniform sampler2D snowMap, iceMap, faceMap, bankStrata, bankBreaks;
   uniform bool white, closeView;
   uniform float alpha;
   vec2 noiseCell(vec2 p){
    return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.54);
   }
   vec3 granular(sampler2D tex,vec2 uv){
    vec2 i=floor(uv*.5),f=smoothstep(0.,1.,fract(uv*.5));
    vec3 a=texture2D(tex,uv+noiseCell(i)).rgb;
    vec3 b=texture2D(tex,uv+noiseCell(i+vec2(1.,0.))).rgb;
    vec3 c=texture2D(tex,uv+noiseCell(i+vec2(0.,1.))).rgb;
    vec3 d=texture2D(tex,uv+noiseCell(i+1.)).rgb;
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
   }
   vec3 displacedNormal(vec3 p,vec3 n,float h){
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 rx=cross(dy,n),ry=cross(n,dx);
    float det=dot(dx,rx);
    return normalize(max(abs(det),.000001)*n-sign(det)*(dFdx(h)*rx+dFdy(h)*ry));
   }
   void main(){
    vec3 p=iceP-focus;
    vec3 normal=normalize(iceN)*(gl_FrontFacing?1.:-1.);
    vec3 t=pow(abs(normal),vec3(4.));t/=max(dot(t,vec3(1.)),.002);
    vec3 warped=p+.48*sin(p.zxy*.59+1.1)+.17*sin(p.yzx*1.33-2.4);
    vec3 snow=mix(granular(snowMap,warped.xz*.76),granular(snowMap,vec2(warped.x-warped.z,warped.z+warped.x)*.24),.43);
    vec3 crust=granular(iceMap,warped.zy*.82)*t.x+granular(iceMap,warped.xz*.72)*t.y+granular(iceMap,warped.xy*.85)*t.z;
    vec3 layer=vec3(warped.x+warped.y*.31,warped.y*.82,warped.z-warped.y*.16)*.42;
    vec3 photo=texture2D(faceMap,layer.zy).rgb*t.x+texture2D(faceMap,layer.xz).rgb*t.y+texture2D(faceMap,layer.xy).rgb*t.z;
    float stone=smoothstep(.09,.78,relief.x);
    float lip=smoothstep(.40,.83,normal.y)*(1.-stone*.83);
    float reliefNoise=mix(dot(crust,vec3(.22,.72,.06)),snow.r,lip);
    float detailFade=1.-smoothstep(24.,125.,distance(cameraPosition,iceP));
    float reliefStrength=closeView?mix(.030,.009,lip)*detailFade:mix(.046,.012,lip);
    vec3 n=displacedNormal(p,normal,reliefNoise*reliefStrength);
    float sunlight=max(dot(n,normalize(vec3(-.322,.877,-.358))),0.);
    vec3 bright=vec3(.485,.60,.666)*(1.+(snow.r-.44)*.89);
    vec3 compact=mix(vec3(.221,.335,.414),photo*.81,stone*.66)*(1.+(crust.r-.44)*.87);
    vec3 color=mix(compact,bright,lip);
    color*= (.71+.33*sunlight)*(1.-relief.y*.66);
    if(closeView) {
     vec3 light=normalize(vec3(-.322,.877,-.358));
     vec3 halfAngle=normalize(normalize(cameraPosition-iceP)+light);
     float sheen=pow(max(dot(n,halfAngle),0.),23.)*(1.-lip)*detailFade;
     color+=vec3(.045,.062,.070)*sheen*(1.-relief.y);
     // Unseen bank surfaces carry local, world-fixed strata. Match their colour
     // to the scene photograph while retaining the actual mesh normals and sun.
     vec3 sc=warped;
     vec3 scarp=texture2D(bankStrata,vec2(sc.z+sc.x*.22,-sc.y+sc.z*.15)/vec2(7.8,-4.3)).rgb*t.x
               +texture2D(bankStrata,vec2(sc.x+sc.z*.15,-sc.y+sc.x*.22)/vec2(7.8,-4.3)).rgb*t.z;
     vec2 snowUv=mat2(.90,-.44,.44,.90)*sc.xz/vec2(9.4,7.3);
     vec3 broken=texture2D(bankBreaks,snowUv+vec2(.37,.17)).rgb;
     vec3 surface=scarp+broken*t.y;
     float nearBank=(1.-smoothstep(28.,50.,length(p.xz)))*smoothstep(1.1,3.9,length(p.xz));
     float baseShade=.70+.37*sunlight;
     vec3 photoLit=surface*baseShade*(1.-.35*relief.y);
     // Preserve natural expanses of clean snow between exposed strata.
     float iceExposure=mix(.33,.63,1.-smoothstep(.39,.84,normal.y));
     color=mix(color,photoLit,iceExposure*nearBank);
     ${projection ? 'color=registeredIce(color,iceP,normal,.80);' : ''}
     float distanceHaze=1.-exp(-length(cameraPosition-iceP)*.007);
     color=mix(color,vec3(.42,.53,.61),distanceHaze*.28);
     ${horizon ? `
     vec3 viewRay=normalize(iceP-cameraPosition);
     float aerialFade=smoothstep(46.,123.,distance(cameraPosition,iceP));
     float grazing=smoothstep(-.17,-.055,viewRay.y)*smoothstep(21.,68.,distance(cameraPosition,iceP));
     color=mix(color,horizonColor(viewRay),max(aerialFade,grazing));
     ` : ''}
     ${projection ? 'color=registeredMargins(color,iceP);' : ''}
    } else color=mix(color,vec3(.47,.61,.70),smoothstep(38.,146.,length(p.xz))*.37);
    if(white) color=vec3(.57,.66,.71)*(.61+.39*sunlight)*(1.-relief.y*.36);
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`
 });
 const ground=new T.Mesh(geometry,material);
 ground.visible=false;
 scene.add(ground);
 const sky=new T.Mesh(new T.SphereGeometry(2200,56,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,toneMapped:false,transparent:!follow,
  uniforms:{alpha:uniforms.alpha,white:uniforms.white},
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec3 dir;
   uniform float alpha;
   uniform bool white;
   void main(){
    vec3 d=normalize(dir);
    float h=pow(max(d.y,0.),.56);
    vec3 color=mix(vec3(.473,.627,.728),vec3(.052,.222,.395),h);
    if(white)color=vec3(.24,.34,.41);
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`
 }));
 sky.renderOrder=-2;
 sky.visible=false;
 scene.add(sky);
 if(horizon)scene.add(horizon);
 return {
  ground,
  update(angle,camera,white) {
   const opacity=follow?1:T.MathUtils.smoothstep(Math.abs(angle),T.MathUtils.degToRad(36),T.MathUtils.degToRad(52));
   uniforms.alpha.value=opacity;
   uniforms.white.value=white;
   ground.visible=opacity>.001;
   sky.visible=!horizon&&ground.visible;
   sky.position.copy(camera.position);
   if(horizon)horizon.position.copy(camera.position);
  }
 };
}
