// Weathered ice, snow and exposed rock share the terrain material, scene lights
// and shadow pass. The projected photo samples use physical scene coordinates.
const library = `
uniform sampler2D crossingIcePhoto;
float crossingHash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float crossingNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(crossingHash(cell),crossingHash(cell+vec2(1,0)),f.x),
             mix(crossingHash(cell+vec2(0,1)),crossingHash(cell+vec2(1)),f.x),f.y);
}
vec2 crossingUV(vec4 frame,vec2 world){
  vec2 d=world-frame.xy;
  return vec2(dot(d,vec2(frame.w,-frame.z)),dot(d,frame.zw));
}
float crossingMask(vec2 uv,float len){
  return (1.-smoothstep(15.,34.,abs(uv.x)))*(1.-smoothstep(2.,11.,max(-uv.y,uv.y-len)));
}
vec3 iceAt(vec3 p,vec3 weights){
  return texture2D(crossingIcePhoto,p.yz).rgb*weights.x+
         texture2D(crossingIcePhoto,p.xz).rgb*weights.y+
         texture2D(crossingIcePhoto,p.xy).rgb*weights.z;
}
`;

export function applyCrossingSurface(shader,sites,iceMap){
  const frames=sites.map(site=>[...site.localFrame.origin.filter((_,i)=>i!==1),
    ...site.localFrame.forward.filter((_,i)=>i!==1)].map(x=>x.toFixed(5)).join(','));
  const masks=sites.map((s,i)=>`crossingMask(crossingUV(vec4(${frames[i]}),journeyWorld.xz),${s.lengthM.toFixed(4)})`);
  const bridge=sites[0];
  const coating=`
float bridgeZone=${masks[0]},wallZone=${masks[1]},ridgeZone=${masks[2]};
float zone=max(bridgeZone,max(wallZone,ridgeZone));
if(zone>.001){
  vec3 pos=journeyWorld, normalAbs=abs(normalize(journeyLandNormal));
  vec3 weights=pow(normalAbs+vec3(.001),vec3(3.5));weights/=dot(weights,vec3(1));
  float face=1.-smoothstep(.31,.90,normalAbs.y);
  float noise=crossingNoise(pos.xz*.22+pos.y*.13);
  float grain=texture2D(journeyGrain,pos.xz*.55+vec2(noise*.12)).r;
  vec3 ice=iceAt(pos*.38+vec3(.13*noise),weights);
  float detail=clamp((dot(ice,vec3(.22,.66,.12))-.095)*3.4,0.,1.);
  vec3 frost=mix(vec3(.51,.59,.64),vec3(.95,.975,.98),clamp(grain*1.45+noise*.28,0.,1.));
  vec3 hardIce=mix(vec3(.095,.155,.19),vec3(.68,.79,.84),detail);
  // Wind-drifted snow accumulates in pockets, allowing broken grey ice to remain visible.
  float frostOnFace=smoothstep(.44,.83,noise*.54+detail*.28+normalAbs.y*.30);
  hardIce=mix(hardIce,frost,frostOnFace*.68);
  vec3 rock=texture2D(journeyRock,(pos.xz+pos.yy*vec2(.52,.86))*.37).rgb;
  float stone=ridgeZone*smoothstep(.19,.71,face)*smoothstep(.24,.68,noise);
  vec3 surface=mix(frost,mix(hardIce,mix(rock,hardIce,.17),stone),face);
  float lip=mix(${bridge.entryHeightM.toFixed(5)},${bridge.exitHeightM.toFixed(5)},
       clamp(crossingUV(vec4(${frames[0]}),pos.xz).y/${bridge.lengthM.toFixed(4)},0.,1.));
  float depth=smoothstep(.3,9.,lip-pos.y);
  surface*=1.-.55*bridgeZone*depth;
  diffuseColor.rgb=mix(diffuseColor.rgb,surface,zone*.93);
  materialRelief+=zone*nearDetail*(face*detail*.026+grain*.012);
}`;
  shader.uniforms.crossingIcePhoto={value:iceMap};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+library);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',coating+'\n#include <roughnessmap_fragment>');
}
