import * as THREE from 'three';

const noise = /* glsl */`
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 454.33));
  p += dot(p, p + 42.913);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
             mix(hash21(i+vec2(0,1)),hash21(i+1.0),f.x),f.y);
}
float fbm(vec2 p) {
  mat2 m=mat2(0.80,0.60,-0.60,0.80);
  float n=noise2(p)*0.57;
  p=m*p*2.06+17.18;
  n+=noise2(p)*0.29;
  n+=noise2(m*p*2.02+3.71)*0.14;
  return n;
}`;

const skyColor = /* glsl */`
vec3 airColor(vec3 d, vec3 sunDir) {
  float h=max(d.y,0.0);
  vec3 blue=mix(vec3(.225,.535,.88),vec3(.12,.35,.73),smoothstep(.12,1.,h));
  vec3 c=mix(blue,vec3(.72,.86,.94),exp(-h*10.));
  float sun=max(dot(d,sunDir),0.);
  return c+vec3(.065,.052,.035)*pow(sun,12.)+vec3(.33,.27,.16)*pow(sun,210.);
}

vec2 shoreUv(vec3 d) {
  float elevation=asin(clamp(d.y,-1.,1.))*57.29578;
  return vec2(.5+atan(d.x,-d.z)*.15915494,(elevation+.5)/5.);
}

`;

export const SUBMERGED_LAYER = 2;
export const POOL_LINER_LAYER = 3;
export const waterTime = { value:0 };

async function loadProbe(loader, probe, enabled) {
  const texture=probe ? await loader.loadAsync(`./runtime/${probe.file}`) : null;
  if (texture) {
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=THREE.RepeatWrapping;
    texture.wrapT=THREE.ClampToEdgeWrapping;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    texture.magFilter=THREE.LinearFilter;
  }
  return {
    reflectionProbe:{value:texture},
    probeOrigin:{value:new THREE.Vector3().fromArray(probe?.position ?? [0,0,0])},
    probeRadius:{value:probe?.radius ?? 38},
    probeGain:{value:probe?.gain ?? 1},
    probeAvailable:{value:texture ? 1 : 0},
    bakeEnabled:enabled,
  };
}

const probeSampling = /* glsl */`
uniform sampler2D reflectionProbe;
uniform vec3 probeOrigin;
uniform float probeRadius,probeGain,probeAvailable,bakeEnabled;

vec3 sampleProbe(vec3 origin,vec3 ray) {
  vec3 offset=origin-probeOrigin;
  float b=dot(offset,ray);
  float distance=-b+sqrt(max(b*b-dot(offset,offset)+probeRadius*probeRadius,0.));
  vec3 direction=normalize(offset+ray*max(.1,distance));
  vec2 uv=vec2(.5+atan(direction.x,-direction.z)*.15915494,.5+asin(clamp(direction.y,-1.,1.))*.31830989);
  return texture2D(reflectionProbe,uv).rgb*probeGain;
}`;

function poolSurfaceMaterial(sunDir,probeUniforms,transmission) {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{t:waterTime,sunDir:{value:sunDir},...probeUniforms,...transmission},
    vertexShader:`varying vec3 vWorld;
      void main(){vec4 world=modelMatrix*vec4(position,1.0);vWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:/* glsl */`
      varying vec3 vWorld;
      uniform float t;
      uniform vec3 sunDir;
      uniform sampler2D linerColor,linerDepth;
      uniform sampler2D poolStairReflection,poolBedroomReflection,shorePlate;
      uniform vec3 poolStairOrigin,poolBedroomOrigin;
      uniform vec2 poolProbeGains;
      uniform float poolProbePair,shoreAvailable;
      uniform vec3 poolOrigin,poolU,poolV;
      uniform float poolDepth,linerNear,linerFar,linerHeight;
      ${skyColor}
      ${probeSampling}
      vec2 poolCoordinates(vec3 point){
        vec3 offset=point-poolOrigin;
        return vec2(dot(offset,poolU),dot(offset,poolV));
      }
      vec2 reflectionUv(vec3 direction){
        return vec2(.5+atan(direction.x,-direction.z)*.15915494,
                    .5+asin(clamp(direction.y,-1.,1.))*.31830989);
      }
      float waterFresnel(float cosine){
        const float ior=1.333;
        float internalCosine=sqrt(1.-(1.-cosine*cosine)/(ior*ior));
        float parallel=(ior*cosine-internalCosine)/(ior*cosine+internalCosine);
        float across=(cosine-ior*internalCosine)/(cosine+ior*internalCosine);
        return .5*(parallel*parallel+across*across);
      }
      vec3 terraceRadiance(vec3 ray,vec3 sky){
        vec2 size=1./vec2(length(poolU),length(poolV));
        vec2 horizontal=poolCoordinates(vWorld)*size;
        vec3 direction=vec3(dot(ray,poolU)*size.x,ray.y,dot(ray,poolV)*size.y);
        vec3 lower=vec3(-4.4,-.1,-.87),upper=vec3(size.x+2.0,3.43,size.y+2.55);
        vec3 bounds=mix(lower,upper,step(vec3(0.),direction));
        vec3 exits=abs(bounds-vec3(horizontal.x,0.,horizontal.y))/max(abs(direction),vec3(.0001));
        float travel=min(exits.x,min(exits.y,exits.z));
        // The curved stair sits beyond the short pool edge, with openings between its posts.
        vec2 stairOffset=horizontal-vec2(-4.4,.30);
        vec2 outgoing=direction.xz;
        float along=dot(stairOffset,outgoing);
        float speedSquared=max(dot(outgoing,outgoing),.0001);
        float discriminant=along*along-speedSquared*(dot(stairOffset,stairOffset)-1.88*1.88);
        if (discriminant>0.) {
          float stairDistance=(-along-sqrt(discriminant))/speedSquared;
          float stairHeight=stairDistance*direction.y;
          if (stairDistance>.1 && stairHeight>0. && stairHeight<4.31) {
            travel=mix(travel,min(travel,stairDistance),smoothstep(0.,.18,discriminant));
          }
        }
        vec3 hit=vWorld+ray*max(.15,travel);
        vec3 stairRay=normalize(hit-poolStairOrigin);
        vec3 bedroomRay=normalize(hit-poolBedroomOrigin);
        vec4 stair=texture2D(poolStairReflection,reflectionUv(stairRay),.35);
        vec4 bedroom=texture2D(poolBedroomReflection,reflectionUv(bedroomRay),.35);
        vec3 stairColor=mix(sky,stair.rgb*poolProbeGains.x,stair.a);
        vec3 bedroomColor=mix(sky,bedroom.rgb*poolProbeGains.y,bedroom.a);
        float position=poolCoordinates(hit).x;
        return mix(stairColor,bedroomColor,smoothstep(.33,.67,position));
      }
      vec2 linerUV(vec2 coordinate){return vec2(coordinate.x,1.-coordinate.y);}
      float depthBelowWater(vec2 coordinate){
        if (any(lessThan(coordinate,vec2(0.))) || any(greaterThan(coordinate,vec2(1.)))) return -1.;
        float depth=texture2D(linerDepth,linerUV(coordinate)).r;
        if (depth>=.999995) return -1.;
        return max(0.,mix(linerNear,linerFar,depth)-linerHeight);
      }
      void main(){
        vec2 p=vWorld.xz;
        float a=dot(p,vec2(10.6,2.1))+t*1.13+sin(p.y*3.5+t*.82);
        float b=dot(p,vec2(-3.2,14.2))-t*.79+sin(p.x*2.6-t*.64);
        float c=dot(p,vec2(17.5,-8.7))+t*1.31+sin(p.y*4.8-t*.53);
        float detail=1.-smoothstep(.034,.21,max(length(dFdx(p)),length(dFdy(p))));
        vec3 n=normalize(vec3(detail*(.013*cos(a)+.006*cos(c)),1.,detail*(.016*cos(b)-.006*cos(c))));
        vec3 dir=normalize(cameraPosition-vWorld);
        vec3 reflected=reflect(-dir,normalize(mix(vec3(0.,1.,0.),n,.81)));
        float cosView=clamp(dot(dir,n),0.,1.);
        float f=waterFresnel(cosView);
        vec3 radiance=airColor(reflected,sunDir);
        if (shoreAvailable>.5 && reflected.y>-.009 && reflected.y<.079) {
          vec4 coast=texture2D(shorePlate,shoreUv(reflected),1.35);
          radiance=mix(radiance,coast.rgb,coast.a*.22);
        }
        if (poolProbePair*bakeEnabled>.0) radiance=terraceRadiance(reflected,radiance);
        else if (probeAvailable*bakeEnabled>.0) radiance=sampleProbe(vWorld,reflected);
        float glint=pow(max(dot(reflected,sunDir),0.0),165.0);
        radiance+=vec3(1.0,.90,.72)*glint*.48;
        vec3 refracted=refract(-dir,n,.7502);
        float rayY=max(-refracted.y,.35);
        vec2 coordinate=poolCoordinates(vWorld);
        vec2 sampleCoordinate=coordinate;
        float travel=0.;
        bool found=false;
        if (poolDepth>0.) {
          vec2 rate=vec2(dot(refracted,poolU),dot(refracted,poolV));
          float floorTravel=poolDepth/rayY;
          vec2 floorCoordinate=coordinate+rate*floorTravel;
          if (depthBelowWater(floorCoordinate)>=poolDepth-.001) {
            travel=floorTravel;
            sampleCoordinate=floorCoordinate;
            found=true;
          } else if (depthBelowWater(coordinate)>=0.) {
            // Bracket the first wall hit within the convex pool shell.
            float outside=floorTravel;
            for(int i=0;i<8;i++) {
              float stepTravel=(travel+outside)*.5;
              vec2 stepCoordinate=coordinate+rate*stepTravel;
              if (depthBelowWater(stepCoordinate)<stepTravel*rayY) outside=stepTravel;
              else travel=stepTravel;
            }
            sampleCoordinate=coordinate+rate*travel;
            found=true;
          }
        }
        if (found) {
          vec3 transmit=exp(-vec3(1.45,.15,.22)*travel);
          vec3 basin=texture2D(linerColor,linerUV(sampleCoordinate)).rgb;
          vec3 inScatter=vec3(.025,.34,.28);
          vec3 color=basin*transmit+inScatter*(1.-transmit);
          gl_FragColor=vec4(mix(color,radiance,f),1.);
        } else {
          float tintWeight=(1.-f)*.24;
          float alpha=f+tintWeight;
          gl_FragColor=vec4((radiance*f+vec3(.027,.37,.32)*tintWeight)/alpha,alpha);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function poolLiningMaterial(source,caustics,origin) {
  if (!caustics) return source;
  const material=source.clone();
  material.customProgramCacheKey=()=> 'r03-pool-caustics';
  material.onBeforeCompile=shader=>{
    shader.uniforms.poolCaustics={value:caustics};
    shader.uniforms.poolLinerOrigin={value:origin};
    shader.uniforms.poolTime=waterTime;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 linerWorld;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nlinerWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 linerWorld;
      uniform sampler2D poolCaustics;
      uniform vec3 poolLinerOrigin;
      uniform float poolTime;`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        vec2 flow=(linerWorld.xz-poolLinerOrigin.xz)/1.32;
        float angle=.035*sin(poolTime*.61);
        flow=mat2(1.,angle,-angle,1.)*flow;
        float causticA=texture2D(poolCaustics,flow+poolTime*vec2(.037,.029)).r;
        float causticB=texture2D(poolCaustics,mat2(.81,.59,-.59,.81)*flow+poolTime*vec2(-.031,.039)).r;
        float focus=pow(.72*causticA+.28*causticB,1.66);
        float underwater=smoothstep(0.,.085,poolLinerOrigin.y-linerWorld.y);
        reflectedLight.directDiffuse*=mix(1.,.92+.87*focus,underwater);`);
  };
  return material;
}

export async function createLagoon(scene,surface,bakeEnabled,maxTransmissionWidth=1280) {
  const {bake,poolOptics:pool,deckSkylight,daylight}=surface ?? {};
  const sunDir = new THREE.Vector3().fromArray(daylight?.direction ?? [-.50,.82,.28]).normalize();
  const shoreUniforms={shorePlate:{value:null},shoreAvailable:{value:0}};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1,42,24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite:false, toneMapped:false,
    uniforms:{ sunDir:{value:sunDir},...shoreUniforms },
    vertexShader:`varying vec3 vDirection;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vDirection=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 vDirection;
      uniform vec3 sunDir;
      uniform sampler2D shorePlate;
      uniform float shoreAvailable;
      ${noise}
      ${skyColor}
      void main() {
        vec3 d=normalize(vDirection);
        vec3 color=airColor(d,sunDir);
        // Project a thin layer of scattered cumulus onto the viewing ray.
        float h=max(d.y,0.);
        vec2 p=d.xz/(h+.15)*1.85+vec2(2.7,7.4);
        float cover=fbm(p*.59);
        float billow=fbm(p+vec2(fbm(p*1.70),fbm(p*1.75+14.))*.40);
        float edgeDetail=(noise2(p*6.0)-.5)*.075+(noise2(p*14.0)-.5)*.038;
        float density=billow*.78+cover*.22+edgeDetail;
        float cloud=smoothstep(.59,.70,density)*smoothstep(.025,.13,h);
        float lit=smoothstep(-.08,.08,density-fbm(p+sunDir.xz*.31));
        vec3 white=mix(vec3(.79,.845,.90),vec3(1.02,1.02,.99),lit);
        color=mix(color,white,cloud*.86);
        if (shoreAvailable>.5 && d.y>-.009 && d.y<.079) {
          vec4 shore=texture2D(shorePlate,shoreUv(d));
          vec3 coastalHaze=mix(shore.rgb*vec3(1.17,1.25,1.12),airColor(d,sunDir),.15);
          color=mix(color,coastalHaze,shore.a);
        }
        color+=vec3(2.0,1.8,1.45)*smoothstep(.99980,.99994,dot(d,sunDir));
        gl_FragColor=vec4(color,1);
        #include <colorspace_fragment>
      }`
  }));
  sky.scale.setScalar(15000);
  sky.frustumCulled=false;
  sky.renderOrder=-2;
  scene.add(sky);

  const imageLoader=new THREE.TextureLoader();
  const [reefMask,seabed,waveField,waterProbe,poolProbe,poolStair,poolBedroom,poolCaustics,photoShore,skylightMask]=await Promise.all([
    imageLoader.loadAsync('./runtime/reef-mask.jpg'),
    imageLoader.loadAsync('./runtime/seabed.jpg'),
    imageLoader.loadAsync('./runtime/lagoon-wave-field.png'),
    loadProbe(imageLoader,bake?.waterProbe,bakeEnabled),
    loadProbe(imageLoader,bake?.poolProbe,bakeEnabled),
    loadProbe(imageLoader,bake?.poolStairProbe,bakeEnabled),
    loadProbe(imageLoader,bake?.poolBedroomProbe,bakeEnabled),
    pool?imageLoader.loadAsync('./runtime/pool-caustics.png'):Promise.resolve(null),
    imageLoader.loadAsync(new URL('./shoreline.webp',import.meta.url).href).catch(() => null),
    deckSkylight?imageLoader.loadAsync(`./runtime/${deckSkylight.file}`):Promise.resolve(null),
  ]);
  if (photoShore) {
    photoShore.colorSpace=THREE.SRGBColorSpace;
    photoShore.wrapS=THREE.RepeatWrapping;
    photoShore.wrapT=THREE.ClampToEdgeWrapping;
    photoShore.generateMipmaps=false;
    photoShore.minFilter=THREE.LinearFilter;
    photoShore.magFilter=THREE.LinearFilter;
    shoreUniforms.shorePlate.value=photoShore;
    shoreUniforms.shoreAvailable.value=1;
  }
  reefMask.colorSpace=THREE.NoColorSpace;
  seabed.colorSpace=THREE.NoColorSpace;
  seabed.wrapS=seabed.wrapT=THREE.RepeatWrapping;
  seabed.anisotropy=4;
  waveField.colorSpace=THREE.NoColorSpace;
  waveField.wrapS=waveField.wrapT=THREE.RepeatWrapping;
  waveField.anisotropy=4;
  if (skylightMask) skylightMask.colorSpace=THREE.NoColorSpace;
  if (poolCaustics) poolCaustics.wrapS=poolCaustics.wrapT=THREE.RepeatWrapping;
  const depth=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  const transmission=new THREE.WebGLRenderTarget(1,1,{depthTexture:depth,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const viewport=new THREE.Vector2();
  const clipToWorld=new THREE.Matrix4();
  const poolOrigin=new THREE.Vector3().fromArray(pool?.corners[0] ?? [0,0,0]);
  const poolU=new THREE.Vector3();
  const poolV=new THREE.Vector3();
  let linerTarget,linerCamera;
  const linerHeight=.055;
  if (pool) {
    const length=poolU.fromArray(pool.corners[1]).sub(poolOrigin).length();
    const width=poolV.fromArray(pool.corners[2]).sub(poolOrigin).length();
    const center=poolOrigin.clone().addScaledVector(poolU,.5).addScaledVector(poolV,.5);
    linerCamera=new THREE.OrthographicCamera(-length/2,length/2,width/2,-width/2,.013,pool.depth+.18);
    linerCamera.position.copy(center).add(new THREE.Vector3(0,linerHeight,0));
    linerCamera.up.copy(poolV).normalize().negate();
    linerCamera.lookAt(center);
    linerCamera.layers.set(POOL_LINER_LAYER);
    poolU.divideScalar(length*length);
    poolV.divideScalar(width*width);
    const pixels=Math.round(maxTransmissionWidth*.80);
    const rows=Math.max(1,Math.round(pixels*width/length));
    linerTarget=new THREE.WebGLRenderTarget(pixels,rows,{
      depthTexture:new THREE.DepthTexture(pixels,rows,THREE.UnsignedIntType),
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
    });
  }
  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    t:waterTime, sunDir:{value:sunDir}, reefMask:{value:reefMask}, seabed:{value:seabed}, waveField:{value:waveField},
    submergedColor:{value:transmission.texture}, submergedDepth:{value:depth},
    viewport:{value:viewport}, clipToWorld:{value:clipToWorld},
    deckSkylightMask:{value:skylightMask},
    deckSkylightOrigin:{value:new THREE.Vector2().fromArray(deckSkylight?.origin ?? [0,0])},
    deckSkylightSize:{value:new THREE.Vector2().fromArray(deckSkylight?.size ?? [1,1])},
    ...waterProbe,
    ...shoreUniforms,
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(24000,24000),new THREE.ShaderMaterial({
    uniforms, lights:true, toneMapped:false,
    defines:skylightMask?{DECK_SKYLIGHT:1}:{},
    vertexShader:`varying vec3 vWorld;
      #include <common>
      #include <shadowmap_pars_vertex>
      void main(){
        vec4 worldPosition=modelMatrix*vec4(position,1.0);
        vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);
        vWorld=worldPosition.xyz;
        gl_Position=projectionMatrix*viewMatrix*worldPosition;
        #include <shadowmap_vertex>
      }`,
    fragmentShader:/* glsl */`
      uniform float t;
      uniform vec3 sunDir;
      uniform sampler2D reefMask;
      uniform sampler2D shorePlate;
      uniform float shoreAvailable;
      uniform sampler2D seabed;
      uniform sampler2D waveField;
      uniform sampler2D submergedColor;
      uniform sampler2D submergedDepth;
      uniform sampler2D deckSkylightMask;
      uniform vec2 deckSkylightOrigin,deckSkylightSize;
      uniform mat4 clipToWorld;
      uniform vec2 viewport;
      varying vec3 vWorld;
      uniform bool receiveShadow;
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      ${noise}
      ${skyColor}
      ${probeSampling}
      float shelfAt(vec2 p) {
        float radius=length((p-vec2(-120,-418))/vec2(695,1110));
        return smoothstep(.62,1.36,radius+.24*fbm(p*.008));
      }
      float reefAt(vec2 p) {
        vec2 uv=(p-vec2(-1100,-1940))/vec2(1880,2330);
        float within=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.);
        float mapped=texture2D(reefMask,vec2(uv.x,1.-uv.y)).r*within;
        float outcrops=smoothstep(.60,.82,fbm(p*.028+vec2(23.1,4.4)))*smoothstep(195.,530.,abs(p.x+82.));
        return max(smoothstep(.08,.80,mapped),outcrops*.69);
      }
      vec3 fromDepth(vec2 uv,float d) {
        vec4 position=clipToWorld*vec4(uv*2.-1.,d*2.-1.,1.);
        return position.xyz/position.w;
      }
      vec2 waveUv(vec2 p) {
        return p*.0625+vec2(.024,-.011)*t;
      }
      vec2 crossedWaveUv(vec2 p) {
        return mat2(.61,.7924,-.7924,.61)*p*.084+vec2(-.016,.027)*t+vec2(.17,.61);
      }
      vec2 deckOcclusion(vec2 p) {
        #ifdef DECK_SKYLIGHT
          vec2 uv=(p-deckSkylightOrigin)/deckSkylightSize;
          vec2 margin=min(uv,1.-uv);
          float edge=min(margin.x,margin.y);
          if (edge>0.) return texture2D(deckSkylightMask,uv).rg*smoothstep(0.,.07,edge)*bakeEnabled;
        #endif
        return vec2(0.);
      }
      void main(){
        vec2 p=vWorld.xz;
        vec3 direction=cameraPosition-vWorld;
        float range=length(direction);
        vec3 view=direction/range;
        float footprint=max(length(dFdx(p)),length(dFdy(p)));
        float sunVisibility=getShadowMask();
        // Red and green store slopes. Sample a second, rotated wave train to break repetition.
        vec2 broad=(texture2D(waveField,waveUv(p)).rg-.5)*.64;
        vec2 crossSlope=(texture2D(waveField,crossedWaveUv(p)).rg-.5)*.64;
        vec2 slopes=(broad+.58*mat2(.61,-.7924,.7924,.61)*crossSlope)*0.91;
        // Grazing views integrate more waves per pixel and resolve less individual slope detail.
        slopes*=mix(.32,1.,smoothstep(.045,.54,view.y));
        vec3 normal=normalize(vec3(-slopes.x,1.,-slopes.y));
        vec3 refractionNormal=normalize(vec3(-slopes.x*0.46,1.,-slopes.y*0.46));
        float shelf=shelfAt(p);
        float reef=reefAt(p);
        float floorDepth=1.33+1.27*fbm(p*.018)+.90*reef+31.*shelf;
        vec3 underwaterRay=refract(-view,refractionNormal,.7502);
        float opticalLength=floorDepth/max(-underwaterRay.y,.35);
        vec2 bottom=p+underwaterRay.xz*opticalLength;
        float surfaceOcclusion=deckOcclusion(p).r;
        float bottomOcclusion=deckOcclusion(bottom).g;
        float sediment=fbm(bottom*.115)+.40*fbm(bottom*.79);
        float bottomReef=reefAt(bottom);
        vec2 sandUv=bottom*.31;
        float grain=texture2D(seabed,sandUv).r;
        grain=.70*grain+.30*texture2D(seabed,mat2(.71,.71,-.71,.71)*sandUv*.64+vec2(.14,.69)).r;
        vec3 sand=mix(vec3(.51,.73,.58),vec3(.78,.83,.63),clamp(sediment,0.,1.));
        float visibleGrain=mix(.5,grain,1.-smoothstep(.11,.60,footprint));
        sand*=.70+visibleGrain*.51;
        vec3 coral=mix(vec3(.046,.155,.123),vec3(.13,.29,.22),fbm(bottom*.74));
        vec3 bottomColor=mix(sand,coral,bottomReef*.85);
        // Blue stores the focused refracted ray density on a shallow bottom.
        vec2 focusPoint=bottom+sunDir.xz*floorDepth*.82;
        float crossedEnergy=texture2D(waveField,crossedWaveUv(focusPoint)).b;
        float focus=(mix(texture2D(waveField,waveUv(focusPoint)).b,crossedEnergy,.36)-.50)*2.;
        float focusPatch=smoothstep(.26,.71,fbm(focusPoint*.36+vec2(7.1,13.4)));
        float visibilityAtDepth=exp(-.198*opticalLength)*mix(.48,1.,smoothstep(.035,.48,view.y));
        float focusVisibility=(1.-smoothstep(.13,1.03,footprint))*(1.-smoothstep(3.0,8.,floorDepth))*
                              (1.-bottomReef*.66)*sunVisibility*visibilityAtDepth*mix(.37,1.19,focusPatch);
        float caustic=max(focus,0.)*focusVisibility;
        bottomColor*=1.+focus*focusVisibility*0.47;
        bottomColor+=vec3(.95,1.,.88)*caustic*caustic*0.28;
        // Recover the position of props and sub-surface piling from the depth pass.
        vec2 uv=gl_FragCoord.xy/viewport;
        vec2 sampleUv=clamp(uv+refractionNormal.xz*vec2(.022,.028)*smoothstep(.1,.65,view.y),.001,.999);
        float d=texture2D(submergedDepth,sampleUv).r;
        vec3 objectPoint=fromDepth(sampleUv,d);
        bool throughWater=d<.999995 && objectPoint.y<-.015 && objectPoint.y>-floorDepth-.16;
        if (!throughWater) {
          sampleUv=uv;
          d=texture2D(submergedDepth,uv).r;
          objectPoint=fromDepth(uv,d);
          throughWater=d<.999995 && objectPoint.y<-.015 && objectPoint.y>-floorDepth-.16;
        }
        vec3 attenuation=exp(-vec3(.83,.19,.21)*opticalLength);
        vec3 scatter=mix(vec3(.018,.275,.246),vec3(.006,.101,.154),shelf);
        // Shade the diffuse seabed and volume independently of the direct sun and surface reflection.
        scatter*=mix(1.,.54,surfaceOcclusion);
        vec3 water=bottomColor*mix(1.,.43,bottomOcclusion)*attenuation+scatter*(1.-attenuation);
        if (throughWater) {
          float subDepth=-objectPoint.y;
          float travel=subDepth/max(-underwaterRay.y,.35);
          vec3 beam=texture2D(submergedColor,sampleUv).rgb*(1.0+caustic*.27)*mix(1.,.66,surfaceOcclusion);
          vec3 transmittance=exp(-vec3(.96,.32,.34)*travel);
          vec3 transmitted=beam*transmittance+scatter*(1.-transmittance);
          float waterlineFade=1.-smoothstep(.42,floorDepth+.12,subDepth)*.62;
          vec2 texel=1./viewport;
          float similar=0.;
          similar+=float(abs(texture2D(submergedDepth,sampleUv+vec2(texel.x,0.)).r-d)<.00009);
          similar+=float(abs(texture2D(submergedDepth,sampleUv-vec2(texel.x,0.)).r-d)<.00009);
          similar+=float(abs(texture2D(submergedDepth,sampleUv+vec2(0.,texel.y)).r-d)<.00009);
          similar+=float(abs(texture2D(submergedDepth,sampleUv-vec2(0.,texel.y)).r-d)<.00009);
          water=mix(water,transmitted,waterlineFade*(.42+similar*.145));
        }
        float f=.0204+.87*pow(1.0-max(dot(view,normal),0.0),5.0);
        vec3 reflected=reflect(-view,normal);
        vec3 reflectedSky=airColor(reflected,sunDir)*vec3(.78,.92,1.02);
        if (shoreAvailable>.5 && reflected.y>-.009 && reflected.y<.079) {
          vec4 coast=texture2D(shorePlate,shoreUv(reflected),1.35);
          reflectedSky=mix(reflectedSky,coast.rgb,coast.a*.22);
        }
        if (probeAvailable*bakeEnabled>.0) {
          vec3 offset=vWorld-probeOrigin;
          float coverage=(1.-smoothstep(17.,36.,length(offset.xz)))*(1.-smoothstep(9.,31.,cameraPosition.y));
          if (coverage>.0) reflectedSky=mix(reflectedSky,sampleProbe(vWorld,reflected),coverage*.83);
        }
        vec3 daylight=mix(vec3(1.48,1.43,1.43),vec3(1.04,1.07,1.09),shelf);
        vec3 color=mix(water*daylight,reflectedSky,f*.77);
        vec3 halfVector=normalize(view+sunDir);
        float nDotH=max(dot(normal,halfVector),0.);
        float roughness=mix(0.109,.19,smoothstep(.16,1.0,footprint));
        float alphaSquared=roughness*roughness;
        float denominator=1.+(alphaSquared-1.)*nDotH*nDotH;
        float glint=alphaSquared/(PI*denominator*denominator)*.044;
        float resolved=1.-smoothstep(.37,1.45,footprint);
        color+=vec3(1.,.96,.84)*min(glint,.32)*sunVisibility*resolved*smoothstep(.03,.24,dot(normal,view));
        float horizontalRange=length(direction.xz);
        float elevated=smoothstep(8.,65.,cameraPosition.y);
        float distanceFade=1.-exp(-max(horizontalRange-mix(115.,490.,elevated),0.)*.0016);
        float distantWater=smoothstep(530.,4300.,horizontalRange);
        vec3 offshore=mix(vec3(.138,.517,.493),vec3(.078,.247,.318),distantWater);
        color=mix(color,offshore,distanceFade*.82);
        // Long sightlines approach the same atmospheric radiance as the sky.
        vec3 horizon=airColor(normalize(vec3(-direction.x,0.,-direction.z)),sunDir);
        float aerialPerspective=1.-exp(-max(horizontalRange-180.,0.)*.0012);
        color=mix(color,horizon*vec3(.87,.94,.97),aerialPerspective*.97);
        color=mix(color,color*vec3(0.48,0.66,0.69),1.-sunVisibility);
        gl_FragColor=vec4(color,1.0);
        #include <colorspace_fragment>
      }`
  }));
  water.name='Animated lagoon';
  water.receiveShadow=true;
  water.rotation.x=-Math.PI/2;
  scene.add(water);
  return {
    sunDir,
    photoShoreReady:!!photoShore,
    poolMaterial:()=>poolSurfaceMaterial(sunDir,poolProbe,{
      poolStairReflection:poolStair.reflectionProbe,poolBedroomReflection:poolBedroom.reflectionProbe,
      poolStairOrigin:poolStair.probeOrigin,poolBedroomOrigin:poolBedroom.probeOrigin,
      poolProbeGains:{value:new THREE.Vector2(poolStair.probeGain.value,poolBedroom.probeGain.value)},
      poolProbePair:{value:poolStair.probeAvailable.value*poolBedroom.probeAvailable.value},
      linerColor:{value:linerTarget?.texture ?? null},linerDepth:{value:linerTarget?.depthTexture ?? null},
      linerNear:{value:linerCamera?.near ?? .013},linerFar:{value:linerCamera?.far ?? 1},linerHeight:{value:linerHeight},
      poolOrigin:{value:poolOrigin}, poolU:{value:poolU}, poolV:{value:poolV}, poolDepth:{value:pool?.depth ?? 0},
      ...shoreUniforms,
    }),
    poolLining:material=>poolLiningMaterial(material,poolCaustics,poolOrigin),
    update(renderer,camera,elapsed){
      sky.position.copy(camera.position);
      uniforms.t.value=elapsed;
      renderer.getDrawingBufferSize(viewport);
      const width=Math.max(1,Math.min(maxTransmissionWidth,Math.round(viewport.x*(camera.position.y<15?1:.72))));
      const height=Math.max(1,Math.round(width*viewport.y/viewport.x));
      if (transmission.width!==width || transmission.height!==height) transmission.setSize(width,height);
      camera.updateMatrixWorld();
      clipToWorld.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
      const previousTarget=renderer.getRenderTarget();
      const previousLayers=camera.layers.mask;
      const previousShadow=renderer.shadowMap.autoUpdate;
      try {
        camera.layers.set(SUBMERGED_LAYER);
        renderer.shadowMap.autoUpdate=false;
        renderer.setRenderTarget(transmission);
        renderer.render(scene,camera);
        if (linerCamera) {
          renderer.setRenderTarget(linerTarget);
          renderer.render(scene,linerCamera);
        }
      } finally {
        renderer.setRenderTarget(previousTarget);
        renderer.shadowMap.autoUpdate=previousShadow;
        camera.layers.mask=previousLayers;
      }
    }
  };
}
