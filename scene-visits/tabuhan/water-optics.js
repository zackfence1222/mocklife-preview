// One metric irradiance field covers the complete dive. Each colour channel
// represents a receiving depth. The alpha-free WebP stores linear data.
const streamMode = typeof location !== 'undefined' && new URLSearchParams(location.search).get('stream') === '1';
const small = streamMode || (matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints>0);
export const CAUSTIC_ATLAS_URL=new URL(small?'./data/ocean-caustics-small.webp':'./data/ocean-caustics.webp',import.meta.url).href;
let atlas;
export function getCausticAtlas(T){
  if(!atlas){
    atlas=new T.TextureLoader().load(CAUSTIC_ATLAS_URL);
    atlas.colorSpace=T.NoColorSpace;atlas.flipY=false;
    atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;
  }
  return atlas;
}
export const CAUSTIC_GLSL = `
uniform sampler2D reefCausticAtlas;
vec3 reefCausticSlice(vec2 local,float frame){
  vec2 tile=vec2(mod(frame,10.),floor(frame/10.));
  return texture(reefCausticAtlas,(tile+clamp(local,.003,.997))*.1).rgb;
}
float reefIrradiance(vec3 p,float t,float waterZ){
  vec2 local=(p.xy-vec2(-19.5,-11.5))/32.;
  float phase=mod(t,10.)*10.;
  float f0=floor(phase),f1=mod(f0+1.,100.),fr=fract(phase);
  vec3 bands=mix(reefCausticSlice(local,f0),reefCausticSlice(local,f1),fr)*3.;
  vec2 fineUV=fract(mat2(.84,.54,-.54,.84)*local*2.75+vec2(.31,.67));
  vec3 fineBands=mix(reefCausticSlice(fineUV,mod(f0+37.,100.)),reefCausticSlice(fineUV,mod(f1+37.,100.)),fr)*3.;
  float d=clamp((waterZ-p.z-6.)*.25,0.,2.);
  float broadLight=mix(mix(bands.r,bands.g,min(d,1.)),bands.b,max(d-1.,0.));
  float fineLight=mix(fineBands.r,fineBands.g,clamp(d*.65,0.,1.));
  float light=broadLight*.68+fineLight*.46-.14;
  float border=min(min(local.x,1.-local.x),min(local.y,1.-local.y));
  return mix(1.,light,smoothstep(.003,.065,border));
}
vec3 reefWaterLight(vec3 rgb,vec3 worldPos,float distanceToEye,float t,float waterZ){
  float contrast=.52*exp(-.045*distanceToEye);
  float gain=(reefIrradiance(worldPos,t,waterZ)-1.)*contrast;
  vec3 lit=rgb*(1.+gain*vec3(.96,1.03,.98))+max(0.,gain)*vec3(.026,.040,.042)*(1.-rgb);
  return clamp(lit,0.,1.);
}`;

