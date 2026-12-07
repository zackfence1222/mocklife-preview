import {OCEAN_WAVES, OCEAN_WAVES_GLSL} from './ocean-waves.js';
import {OCEAN_COLUMN_GLSL} from './water-column.js';

// The two derivatives of screen position low-pass each sinusoid independently
// when its wavelength is smaller than one pixel at grazing viewing angles.
const filteredSlopes = OCEAN_WAVES.map(({kx,ky,amplitude,omega,phase}) =>
  `slope+=filteredWave(vec2(${kx},${ky}),${amplitude},${omega},${phase},xy,t,dx,dy);`).join('\n');

const optics = `
float simplexHash(vec2 p){return fract(43758.5453*sin(dot(p,vec2(127.1,311.7))));}
vec2 gradient(vec2 p){float phi=6.2831853*simplexHash(p);return vec2(cos(phi),sin(phi));}
float skyNoise(vec2 p){
  const float F=.3660254,G=.21132487;
  vec2 i=floor(p+(p.x+p.y)*F);vec2 a=p-i+(i.x+i.y)*G;
  vec2 j=a.x>a.y?vec2(1.,0.):vec2(0.,1.);
  vec2 b=a-j+G,c=a-1.+2.*G;
  vec3 f=max(vec3(0.),.5-vec3(dot(a,a),dot(b,b),dot(c,c)));
  f*=f;f*=f;
  return 66.*dot(f,vec3(dot(a,gradient(i)),dot(b,gradient(i+j)),dot(c,gradient(i+1.))));
}
vec2 filteredWave(vec2 k,float amp,float omega,float phi,vec2 p,float t,vec2 dx,vec2 dy){
  vec2 frequency=vec2(dot(k,dx),dot(k,dy));
  float attenuation=exp(-.065*dot(frequency,frequency));
  return k*amp*cos(dot(k,p)-omega*t+phi)*attenuation;
}
vec2 waterSlope(vec2 xy,float t,vec2 dx,vec2 dy){
  vec2 slope=vec2(0.);
  ${filteredSlopes}
  // Wind ripples give the solar highlight its fine movement. They have no
  // common tile and vanish at subpixel scales rather than producing moiré.
  vec2 warped=xy+vec2(.054*sin(dot(xy,vec2(.79,1.67))-.62*t),
                       .045*sin(dot(xy,vec2(-1.28,.53))+.48*t));
  mat2 turn=mat2(.92388,.38268,-.38268,.92388);
  vec2 a=textureGrad(microSlope,(warped-vec2(.29,.22)*t)/13.7,dx/13.7,dy/13.7).rg;
  vec2 b=textureGrad(microSlope,(turn*warped-vec2(.18,.035)*t)/15.9+.47,turn*dx/15.9,turn*dy/15.9).ba;
  // The maps store independent, isotropically filtered FFT draws from broad
  // directional wind spectra. The two rotated periods do not share a repeat.
  slope+=ripplesReady*((a-128./255.)*(255./38.)*.024
       +transpose(turn)*(b-128./255.)*(255./38.)*.013);
  return slope;
}
vec3 skyRadiance(vec3 dir,float t) {
  float up=clamp(dir.z,0.,1.);
  vec2 uv=dir.xy/(.34+up);
  vec2 cloud=uv*2.55+vec2(.002*t,0.);
  mat2 turn=mat2(.74,.67,-.67,.74);
  float noise=.65*skyNoise(cloud)+.24*skyNoise(turn*cloud*2.1+4.81)
             +.11*skyNoise(turn*turn*cloud*4.31-7.1);
  float cream=smoothstep(.08,.49,noise)*smoothstep(-.08,.31,up);
  vec3 sky=mix(vec3(.80,.90,.92),vec3(.44,.71,.89),pow(up,.53));
  sky=mix(sky,vec3(.95,.96,.95),cream*.24);
  vec3 sun=normalize(vec3(-.24,-.17,1.));
  float radial=length(dir-sun);
  // The solar radius is 0.267 degrees. Filter a disc with the angular
  // pixel footprint to avoid single-pixel flashes. Haze adds a broader aureole.
  float footprint=clamp(.55*(length(dFdx(dir))+length(dFdy(dir))),.001,.060);
  float sigma=sqrt(.00466*.00466+footprint*footprint);
  float disk=exp(-.85*radial*radial/(sigma*sigma))*(.00466*.00466)/(sigma*sigma);
  float halo=.24*exp(-radial*radial/.013)+.36*exp(-radial*radial/.00095);
  return min(sky+vec3(1.,.90,.71)*(halo+1.35*disk),vec3(1.13));
}
float dielectricFresnel(float cosWater,float cosAir) {
  const float eta=1.333;
  float rs=(eta*cosWater-cosAir)/max(.001,eta*cosWater+cosAir);
  float rp=(eta*cosAir-cosWater)/max(.001,eta*cosAir+cosWater);
  return .5*(rs*rs+rp*rp);
}
`;

function bedHeightTexture(T,terrain){
  let lowest=Infinity,highest=-Infinity;
  for(const z of terrain.floor){lowest=Math.min(lowest,z);highest=Math.max(highest,z);}
  const span=Math.max(1,highest-lowest);
  const heights=Uint8Array.from(terrain.floor,z=>Math.round(255*(z-lowest)/span));
  const texture=new T.DataTexture(heights,terrain.side,terrain.side,T.RedFormat,T.UnsignedByteType);
  texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return {texture,range:new T.Vector2(lowest*.001,span*.001)};
}

export function makeSurface(T,terrain,seabedPhoto){
  const bed=bedHeightTexture(T,terrain);
  const micro=new T.TextureLoader().load(new URL('./data/surface-ripples.png',import.meta.url).href);
  micro.wrapS=micro.wrapT=T.RepeatWrapping;micro.minFilter=T.LinearMipmapLinearFilter;
  micro.anisotropy=4;micro.flipY=false;
  const material=new T.ShaderMaterial({
    glslVersion:T.GLSL3,side:T.DoubleSide,
    uniforms:{
      t:{value:0},bedPhoto:{value:seabedPhoto},bedHeight:{value:bed.texture},bedRange:{value:bed.range},microSlope:{value:micro},ripplesReady:{value:0},
      bedOrigin:{value:new T.Vector2(...terrain.origin)},bedWidth:{value:(terrain.side-1)*terrain.step},
      reefAbsorptionEnabled:{value:true},reefFogEnabled:{value:true},reefCaptureRangeM:{value:3.2},
    },
    vertexShader:`uniform float t;out vec3 vSurface;
      ${OCEAN_WAVES_GLSL}
      void main(){vec4 p=modelMatrix*vec4(position,1.);float h;vec2 slope;
        oceanWaves(p.xy,t,h,slope); p.z+=h; vSurface=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`precision highp float;
      uniform float t,bedWidth,ripplesReady;uniform vec2 bedOrigin,bedRange;
      uniform sampler2D bedPhoto,bedHeight,microSlope;
      in vec3 vSurface;out vec4 frag;
      ${OCEAN_COLUMN_GLSL}
      ${optics}
      vec2 bedUV(vec2 xy){return (xy-bedOrigin)/bedWidth;}
      float heightAt(vec2 xy){return bedRange.x+bedRange.y*texture(bedHeight,clamp(bedUV(xy),0.,1.)).r;}
      vec3 reflectedBed(vec3 p,vec3 ray){
        float nz=max(.09,-ray.z);
        float d=(p.z-heightAt(p.xy))/nz;
        d=max(.02,(p.z-heightAt(p.xy+ray.xy*d))/nz);
        vec2 uv=bedUV(p.xy+ray.xy*d);
        float margin=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        float covered=smoothstep(.005,.105,margin)*smoothstep(.06,.32,-ray.z);
        float lod=clamp(log2(1.+.33*d),1.2,5.);
        vec3 photographed=textureLod(bedPhoto,clamp(uv,.002,.998),lod).rgb;
        vec3 measured=throughWater(photographed,d,ray);
        return reefFogEnabled?mix(openWater(ray),measured,covered):measured;
      }
      void main(){
        vec3 delta=vSurface-cameraPosition;float distanceToSurface=length(delta);
        vec3 ray=delta/distanceToSurface;
        vec2 dx=dFdx(vSurface.xy),dy=dFdy(vSurface.xy);
        vec2 slope=waterSlope(vSurface.xy,t,dx,dy);
        vec3 normal=normalize(vec3(-slope,1.));
        float cosWater=clamp(dot(ray,normal),0.,1.);
        const float eta=1.333;
        float discriminant=1.-eta*eta*(1.-cosWater*cosWater);
        float cosAir=sqrt(max(discriminant,0.));
        vec3 intoAir=normalize(eta*(ray-cosWater*normal)+cosAir*normal);
        vec3 sky=skyRadiance(intoAir,t);
        vec3 reflection=reflectedBed(vSurface,reflect(ray,normal));
        float edge=clamp(.033+fwidth(discriminant),.033,.105);
        float transmission=smoothstep(-edge,edge,discriminant)
          *(1.-dielectricFresnel(cosWater,sqrt(max(.15*edge,discriminant))));
        // Mix in linear light. Keep photo-baked bed reflections within capture range un-attenuated twice.
        vec3 radiance=mix(pow(max(reflection,vec3(0.)),vec3(2.2)),
                          pow(max(sky,vec3(0.)),vec3(2.2)),transmission);
        vec3 transported=throughWater(pow(radiance,vec3(1./2.2)),distanceToSurface,ray);
        frag=vec4(reefFogEnabled?mix(transported,openWater(ray),smoothstep(39.,75.,distanceToSurface)):transported,1.);
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(206,206,256,256),material);
  mesh.position.set(terrain.center[0],terrain.center[1],terrain.waterZ);
  mesh.frustumCulled=false;
  return {
    mesh,
    update(time){material.uniforms.t.value=time;material.uniforms.ripplesReady.value=micro.image?.width?1:0;},
    setProbe09({absorption,fog}={}){
      if(absorption!==undefined)material.uniforms.reefAbsorptionEnabled.value=!!absorption;
      if(fog!==undefined)material.uniforms.reefFogEnabled.value=!!fog;
    },
  };
}
