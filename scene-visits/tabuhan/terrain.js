import * as T from 'three';
import {CAUSTIC_GLSL,getCausticAtlas} from './water-optics.js';
import {OCEAN_COLUMN_GLSL} from './water-column.js';

export async function getTerrain(){
  async function read(url,kind){
    const r=await fetch(new URL('./data/'+url,import.meta.url));
    if(!r.ok)throw Error(url+' '+r.status);
    return r[kind]();
  }
  const [s,crestBuffer,floorBuffer]=await Promise.all([read('terrain.json','json'),read('crest.bin','arrayBuffer'),read('floor.bin','arrayBuffer')]);
  const crest=new Int16Array(crestBuffer),floor=new Int16Array(floorBuffer);
  function height(x,y){
    x=T.MathUtils.clamp((x-s.origin[0])/s.step,0,s.side-1.0001);
    y=T.MathUtils.clamp((y-s.origin[1])/s.step,0,s.side-1.0001);
    const ix=Math.floor(x),iy=Math.floor(y),p=iy*s.side+ix,a=x-ix,b=y-iy;
    return .001*((1-b)*((1-a)*crest[p]+a*crest[p+1])+b*((1-a)*crest[p+s.side]+a*crest[p+s.side+1]));
  }
  return {...s,height,floor};
}

export function makeTerrainMesh(s,{streamMode=false}={}){
  const w=(s.side-1)*s.step;
  const geo=new T.PlaneGeometry(w,w,s.side-1,s.side-1),pos=geo.attributes.position;
  for(let j=0;j<s.side;j++)for(let i=0;i<s.side;i++){
    const n=j*s.side+i;
    pos.setXYZ(n,s.origin[0]+i*s.step,s.origin[1]+(s.side-1-j)*s.step,s.floor[(s.side-1-j)*s.side+i]*.001-.09);
  }
  geo.computeBoundingSphere();
  const loader=new T.TextureLoader();
  const atlas=getCausticAtlas(T);
  const photo=loader.load(new URL(streamMode?'./data/seabed.jpg':'./data/seabed-clean.webp',import.meta.url).href);
  photo.anisotropy=streamMode?4:8;
  const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{
    photo:{value:photo},reefCausticAtlas:{value:atlas},t:{value:0},waterZ:{value:s.waterZ},lightOn:{value:true},
    reefAbsorptionEnabled:{value:true},reefFogEnabled:{value:true},reefCaptureRangeM:{value:3.2}},
    vertexShader:`out vec2 coord;out vec3 p;void main(){coord=uv;p=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp float;in vec2 coord;in vec3 p;uniform sampler2D photo;
      uniform float t,waterZ;uniform bool lightOn;out vec4 frag;
      ${CAUSTIC_GLSL}
      ${OCEAN_COLUMN_GLSL}
      float sandHash(vec2 q){vec3 a=fract(vec3(q.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float sandNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(sandHash(i),sandHash(i+vec2(1.,0.)),f.x),mix(sandHash(i+vec2(0.,1.)),sandHash(i+1.),f.x),f.y);}
      void main(){vec3 c=texture(photo,coord).rgb;
        float dist=distance(p,cameraPosition);
        float nearSand=1.-smoothstep(2.8,20.,dist);
        if(nearSand>.005){
          vec2 sp=p.xy*4.2;
          float fw=max(max(fwidth(sp.x),fwidth(sp.y)),.001);
          float bw=clamp(1.5/fw,0.,1.);
          float bwFine=clamp(.55/fw,0.,1.);
          float ripple=sin(dot(p.xy,vec2(7.6,3.2))+2.1*sandNoise(p.xy*.85))*(1.-smoothstep(.65,2.6,fw*2.));
          float rubble=(sandNoise(sp)-.5)*bw*.34+(sandNoise(p.xy*16.5)-.5)*bwFine*.32+(abs(sandNoise(p.xy*34.)-.5)*2.-.5)*clamp(.26/fw,0.,1.)*.24;
          c=clamp(c*(1.+nearSand*(ripple*.11+rubble)),0.,1.);
        }
        if(lightOn)c=reefWaterLight(c,p,dist,t,waterZ);
        float rim=min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y));
        vec3 ray=normalize(p-cameraPosition);
        c=throughWater(c,dist,ray);
        if(reefFogEnabled)c=mix(openWater(ray),c,smoothstep(0.,.085,rim));
        frag=vec4(c,1.);}`});
  const mesh=new T.Mesh(geo,mat);
  const occluder=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}));
  occluder.renderOrder=-20;
  return {
    mesh,occluder,photo,atlas,
    update(t,enabled){mat.uniforms.t.value=t;mat.uniforms.lightOn.value=enabled&&!!atlas.image?.width;},
    setProbe09({absorption,fog,caustics,photoLayer}={}){
      if(absorption!==undefined)mat.uniforms.reefAbsorptionEnabled.value=!!absorption;
      if(fog!==undefined)mat.uniforms.reefFogEnabled.value=!!fog;
      if(caustics!==undefined)mat.uniforms.lightOn.value=!!caustics&&!!atlas.image?.width;
      if(photoLayer!==undefined)mesh.visible=!!photoLayer;
    },
  };
}

