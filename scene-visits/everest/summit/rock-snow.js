import * as T from "three";
import { sampleMountain } from "./photo-sample.js";
import { massifDetail } from "./massif-detail.js";
export { shapeSummitCrown } from "./crown-shape.js";

// A seamless height field of wind-packed snow aggregates. Precompute the
// slopes before mipmapping, so unresolved particles average towards flat snow.
function makeSnowGrains() {
  const size=256, tileMeters=.64, height=new Float32Array(size*size);
  let seed=48197;
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function index(x,y) { return (y & 255)*size+(x & 255); }
  for(const [cells,radius,relief] of [[28,4.5,.0037],[67,2.0,.0014]]) {
    const spacing=size/cells;
    for(let j=0;j<cells;j++)for(let i=0;i<cells;i++) {
      const cx=(i+random())*spacing, cy=(j+random())*spacing;
      const rx=radius*(.64+.87*random()), ry=rx*(.52+.69*random());
      const angle=random()*Math.PI, cs=Math.cos(angle),sn=Math.sin(angle);
      const peak=relief*(.52+.72*random()),reach=Math.ceil(Math.max(rx,ry));
      for(let y=Math.floor(cy)-reach;y<=Math.ceil(cy)+reach;y++) {
        for(let x=Math.floor(cx)-reach;x<=Math.ceil(cx)+reach;x++) {
          const dx=x-cx,dy=y-cy,u=(cs*dx+sn*dy)/rx,v=(cs*dy-sn*dx)/ry;
          const cap=Math.max(0,1-u*u-v*v);
          height[index(x,y)]+=peak*cap*cap;
        }
      }
    }
  }
  const mean=height.reduce((sum,value)=>sum+value,0)/height.length;
  const pixels=new Uint8Array(height.length*4), slopeUnit=size/(2*tileMeters);
  const pack=value=>Math.round(255*Math.min(1,Math.max(0,value)));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=index(x,y), dx=(height[index(x+1,y)]-height[index(x-1,y)])*slopeUnit;
    const dy=(height[index(x,y+1)]-height[index(x,y-1)])*slopeUnit;
    pixels[i*4]=pack(.5+dx*.5);
    pixels[i*4+1]=pack(.5+dy*.5);
    pixels[i*4+2]=pack(.5+(height[i]-mean)*105);
    pixels[i*4+3]=255;
  }
  const map=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return map;
}

export function surfaceFinish(redraw, photos) {
  const loader = new T.TextureLoader();
  function load(url, color = false) {
    const tex = loader.load(url, redraw);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 8;
    if (color) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  const snow = load("../trail/assets/snow-color.jpg", true),
    stone = load("../camp/assets/rock.webp", true),
    snowNormal = load("../trail/assets/snow-normal.jpg"),
    stoneNormal = load("../camp/assets/rock-normal.webp");
  const windSnowReady = { value: 0 };
  const massifBandsReady = { value: 0 };
  const massifBands = loader.load(new URL("./massif-detail.webp", import.meta.url).href, () => {
    massifBandsReady.value = 1;
    redraw();
  });
  massifBands.wrapS = massifBands.wrapT = T.MirroredRepeatWrapping;
  massifBands.anisotropy = 8;
  const massifOrthoReady = { value: 0 };
  const massifOrtho = loader.load(new URL("./massif-ortho.webp", import.meta.url).href, () => {
    massifOrthoReady.value = 1;
    redraw();
  });
  massifOrtho.colorSpace = T.SRGBColorSpace;
  massifOrtho.anisotropy = 8;
  const grains=makeSnowGrains();
  const windSnow = loader.load(new URL("./summit-wind-snow.webp", import.meta.url).href, () => {
    windSnowReady.value = 1;
    redraw();
  }, undefined, () => {});
  windSnow.colorSpace = T.SRGBColorSpace;
  windSnow.wrapS = windSnow.wrapT = T.MirroredRepeatWrapping;
  windSnow.anisotropy = 8;
  return (mat, nextMap, radius, nextRadius, imprints) => {
    const summitCrown = mat.name === "Summit_Crown_Intrinsic";
    mat.userData.massifBandsReady = massifBandsReady;
    mat.userData.massifOrthoReady = massifOrthoReady;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, photos.uniforms, {
        outerAlbedo: { value: nextMap ?? mat.map },
        joinRadius: { value: radius },
        outerRadius: { value: nextRadius },
        photoActive: photos.active,
        massifBands: { value: massifBands },
        massifBandsReady,
        massifOrtho: { value: massifOrtho },
        massifOrthoReady,
      });
      if (summitCrown) {
        shader.defines = { ...shader.defines, SUMMIT_WIND_SNOW: 1 };
        Object.assign(shader.uniforms, { windSnow: { value: windSnow }, windSnowReady, firnGrains:{value:grains} });
      }
      if (imprints) {
        shader.defines = { ...shader.defines, SUMMIT_BOOT_MARKS: 1 };
        Object.assign(shader.uniforms, imprints.uniforms);
      }
      for (const [key, value] of Object.entries({
        snow,
        stone,
        snowNormal,
        stoneNormal,
      }))
        shader.uniforms[key] = { value };
      shader.vertexShader =
        `varying vec3 summitP, summitBaseNormal;
        #ifdef SUMMIT_WIND_SNOW
          varying float summitUp;
        #endif
        ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          summitP=position;
          summitBaseNormal=objectNormal;
          #ifdef SUMMIT_WIND_SNOW
            summitUp=normalize(objectNormal).y;
          #endif`,
        );
      shader.fragmentShader =
        sampleMountain + massifDetail +
        `
        varying vec3 summitP, summitBaseNormal;
        uniform sampler2D snow,stone,snowNormal,stoneNormal,outerAlbedo;
        uniform float joinRadius,outerRadius,photoActive;
        #ifdef SUMMIT_WIND_SNOW
          varying float summitUp;
          uniform sampler2D windSnow,firnGrains;
          uniform float windSnowReady;
        #endif
        #ifdef SUMMIT_BOOT_MARKS
          uniform sampler2D snowStepMap;
          uniform vec4 snowStepBounds;
          vec2 snowPrint(vec2 uv) {
            vec2 x=vec2(.00165,0.), z=vec2(0.,.00165);
            return (
              texture2D(snowStepMap,uv).rg*4.+
              2.*(texture2D(snowStepMap,uv-x).rg+texture2D(snowStepMap,uv+x).rg+
                  texture2D(snowStepMap,uv-z).rg+texture2D(snowStepMap,uv+z).rg)+
              texture2D(snowStepMap,uv-x-z).rg+texture2D(snowStepMap,uv-x+z).rg+
              texture2D(snowStepMap,uv+x-z).rg+texture2D(snowStepMap,uv+x+z).rg
            )/16.;
          }
          // The base mesh carries the deeply trodden route. Fresh prints only
          // compress the surface crust; geometry, shadow and contact agree.
          float bootDepth(vec2 stamp) { return stamp.g*.0035-stamp.r*.010; }
        #endif
        ` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
      float shoulder=smoothstep(joinRadius*.80,joinRadius,length(summitP.xz));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(outerAlbedo,summitP.xz/(2.*outerRadius)+.5).rgb,shoulder);
      vec3 faceNormal=normalize(summitBaseNormal);
      diffuseColor.rgb=massifGroundColor(summitP,faceNormal,diffuseColor.rgb);
      float cover=smoothstep(.17,.62,dot(diffuseColor.rgb,vec3(.23,.60,.17)));
      vec2 mountain=massifSurface(summitP,faceNormal,cover);
      diffuseColor.rgb *= 1.+mountain.x;
      vec2 bedUV=vec2(.72*summitP.x+.46*summitP.z, summitP.y+.19*summitP.z);
      vec2 snowUV=mat2(.88,.47,-.47,.88)*summitP.xz;
      vec2 windUV=(snowUV+vec2(.48,.35)*sin(snowUV.yx*.62))*vec2(.26,.78);
      vec2 crustUV=mat2(.71,-.71,.71,.71)*snowUV*2.8;
      vec3 grit=texture2D(stone,bedUV*.19).rgb;
      float ice=dot(texture2D(snow,snowUV*.32).rgb,vec3(.28,.54,.18));
      float microVisibility=1.-smoothstep(5.,55.,length(cameraPosition-summitP));
      float crownDetail=1.-smoothstep(18.,55.,length(summitP.xz));
      #ifdef SUMMIT_WIND_SNOW
        float snowAlbedo=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        // Retain exposed rock and steep outcrops from the surveyed terrain material.
        float windBlend=windSnowReady*crownDetail*smoothstep(.14,.45,snowAlbedo)
          *mix(.58,.96,smoothstep(.16,.74,summitUp));
        vec2 drift=snowUV+vec2(.17,.22)*sin(snowUV.yx*.57+vec2(1.1,2.8));
        vec2 driftUV=drift/4.8+vec2(.37,.21);
        vec3 snowCrust=texture2D(windSnow,driftUV).rgb;
        vec2 secondUV=mat2(.88,-.47,.47,.88)*driftUV+vec2(.39,.24);
        float driftVar=smoothstep(-.35,.7,sin(drift.x*.73+cos(drift.y*.78)));
        snowCrust=mix(snowCrust,texture2D(windSnow,secondUV).rgb,driftVar*.32);
        float crustAlbedo=dot(snowCrust,vec3(.2126,.7152,.0722));
        float reliefAlbedo=dot(texture2D(windSnow,driftUV,1.4).rgb,vec3(.2126,.7152,.0722));
        float footprint=max(length(dFdx(summitP.xz)),length(dFdy(summitP.xz)));
        float crustReliefStrength=.005*windBlend*(1.-smoothstep(.012,.085,footprint));
        float grainWeight=crownDetail*cover*(1.-smoothstep(.006,.028,footprint));
        grainWeight*=mix(.45,1.,smoothstep(.36,.82,crustAlbedo));
        // Two world-fixed orientations prevent rows of identical clumps. Mip
        // levels and the pixel footprint filter both slopes and cavity colour.
        mat2 grainTurn=mat2(.8,.6,-.6,.8);
        vec2 grainP=snowUV+vec2(.047,.033)*sin(snowUV.yx*2.1);
        vec2 grainQ=grainTurn*grainP;
        // A wind-scoured crust breaks up the powder: dense clusters alternate
        // with smoother patches at a hand-span scale rather than a uniform stipple.
        float loosePatch=texture2D(firnGrains,grainQ/7.6+vec2(.16,.42)).b;
        grainWeight*=mix(.35,.94,smoothstep(.29,.71,loosePatch));
        vec3 clumps=texture2D(firnGrains,grainP/.64).rgb;
        vec3 fines=texture2D(firnGrains,grainQ/.37+vec2(.23,.71)).rgb;
        float fineFilter=1.-smoothstep(.0025,.011,footprint);
        vec2 coarseSlope=(clumps.rg*2.-1.)*.70;
        vec2 fineSlope=(fines.rg*2.-1.)*.34*fineFilter;
        float grainDx=dot(coarseSlope,dFdx(grainP))+dot(fineSlope,dFdx(grainQ));
        float grainDy=dot(coarseSlope,dFdy(grainP))+dot(fineSlope,dFdy(grainQ));
      #endif
      float wind=texture2D(snow,windUV).r;
      float crust=texture2D(snow,crustUV).r;
      float snowTone=clamp(.78+.32*ice+crownDetail*((wind-.54)*.27+(crust-.53)*.07),.77,1.15);
      diffuseColor.rgb*=mix(vec3(1.),mix(clamp(vec3(.64)+2.3*grit,.64,1.55),vec3(snowTone),cover),microVisibility);
      #ifdef SUMMIT_WIND_SNOW
        // Keep the new snow almost white and let the real sky and sun supply its tint.
        float texturedWhite=clamp(.80+(crustAlbedo-.75)*1.47,.37,.96);
        vec3 windColor=vec3(texturedWhite)+(snowCrust-vec3(crustAlbedo))*.46;
        diffuseColor.rgb=mix(diffuseColor.rgb,windColor,windBlend);
        float reliefTone=(clumps.b-.5)*.34+(fines.b-.5)*.14*fineFilter;
        diffuseColor.rgb*=1.+grainWeight*reliefTone;
      #endif
      #ifdef SUMMIT_BOOT_MARKS
        vec2 stampUV=(summitP.xz-snowStepBounds.xy)*snowStepBounds.zw;
        float stepVisibility=cover*(1.-smoothstep(6.,22.,length(cameraPosition-summitP)));
        vec2 packedSnow=vec2(0.);
        if(stepVisibility>.001) packedSnow=snowPrint(stampUV);
        diffuseColor.rgb*=vec3(1.)-stepVisibility*packedSnow.r*vec3(.14,.13,.12);
        diffuseColor.rgb*=1.+packedSnow.g*stepVisibility*.065;
      #endif`,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
      vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition);
      vec2 du1=mix(dFdx(bedUV)*.36,dFdx(snowUV)*.57,cover),du2=mix(dFdy(bedUV)*.36,dFdy(snowUV)*.57,cover);
      vec3 r1=cross(dp2,normal),r2=cross(normal,dp1);
      vec3 tx=-(r1*du1.x+r2*du2.x),ty=-(r1*du1.y+r2*du2.y);
      vec2 micro=mix(texture2D(stoneNormal,bedUV*.36).xy,texture2D(snowNormal,snowUV*.57).xy,cover)*2.-1.;
      vec2 windRelief=texture2D(snowNormal,windUV).xy*2.-1.;
      vec2 crustRelief=texture2D(snowNormal,crustUV).xy*2.-1.;
      micro=micro*.36+(windRelief*vec2(.43,.68)+crustRelief*.16)*cover*crownDetail;
      #ifdef SUMMIT_WIND_SNOW
        micro*=1.-windBlend*.78;
      #endif
      normal=normalize(mix(normal,nonPerturbedNormal,1.-microVisibility)+(tx*micro.x+ty*micro.y)*inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1.e-12))*microVisibility);
      vec3 faceX=cross(-dp2,nonPerturbedNormal), faceY=cross(nonPerturbedNormal,-dp1);
      float faceDet=dot(-dp1,faceX);
      vec3 faceSlope=sign(faceDet)*(dFdx(mountain.y)*faceX+dFdy(mountain.y)*faceY);
      normal=normalize(max(abs(faceDet),1.e-9)*normal-faceSlope);
      #ifdef SUMMIT_WIND_SNOW
        vec3 crustX=cross(-dp2,normal),crustZ=cross(normal,-dp1);
        float crustDet=dot(-dp1,crustX);
        vec3 crustSlope=sign(crustDet)*(
          (crustReliefStrength*dFdx(reliefAlbedo)+grainWeight*grainDx)*crustX+
          (crustReliefStrength*dFdy(reliefAlbedo)+grainWeight*grainDy)*crustZ);
        normal=normalize(max(abs(crustDet),1.e-9)*normal-crustSlope);
      #endif
      #ifdef SUMMIT_BOOT_MARKS
        float signedDepth=bootDepth(packedSnow)*stepVisibility;
        vec3 basisX=cross(-dp2,nonPerturbedNormal),basisY=cross(nonPerturbedNormal,-dp1);
        float det=dot(-dp1,basisX);
        vec3 depthSlope=sign(det)*(dFdx(signedDepth)*basisX+dFdy(signedDepth)*basisY);
        normal=normalize(max(abs(det),1.e-9)*normal-depthSlope);
      #endif`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,clamp(.76+crust*.23,.72,.98),cover*crownDetail*microVisibility);
            #ifdef SUMMIT_WIND_SNOW
              roughnessFactor=mix(roughnessFactor,mix(.76,.98,smoothstep(.45,.83,crustAlbedo)),windBlend);
              roughnessFactor=max(roughnessFactor,.86*grainWeight);
            #endif
            #ifdef SUMMIT_BOOT_MARKS
              roughnessFactor=mix(roughnessFactor,.68,packedSnow.r*stepVisibility*.68);
            #endif`,
          )
          .replace(
            "#include <fog_fragment>",
            `#include <fog_fragment>
      vec3 ray=summitP-cameraPosition;vec3 dir=normalize(ray);
      float r=length(summitP.xz);
      if(photoActive>.5 && r>1750. && span>0.){
        vec4 farColor=mountainPhoto(dir);
        // Give the nearer slopes their own geometry and orthophoto. Keep the
        // original falloff while the orthophoto is still loading.
        float photoStart=mix(1750.,2700.,massifOrthoReady);
        float photoEnd=mix(4900.,6750.,massifOrthoReady);
        float blend=smoothstep(photoStart,photoEnd,r)*farColor.a;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(farColor.rgb,1.)).rgb,blend);
      }`,
          );
    };
    mat.customProgramCacheKey = () => `summit-massif-detail:${summitCrown}:${Boolean(imprints)}`;
  };
}
