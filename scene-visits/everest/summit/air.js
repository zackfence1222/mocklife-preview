import * as T from "three";
import { sampleMountain } from "./photo-sample.js";

// All atmospheric positions are in the same local metre system as the GLB.
export function atmosphere(scene) {
  const uniforms = {
    sunDir: { value: new T.Vector3() },
    warm: { value: 0 },
    solarRadius: { value: 0.0244 },
    solarVisibility: { value: 1 },
    solarColor: { value: new T.Color() },
    cloudCover: { value: 0 },
    skyGain: { value: 1 },
    field: { value: null },
    haze: { value: new T.Color() },
  };
  const noise = new T.TextureLoader().load(
    new URL("./cloud-field.png", import.meta.url).href,
    () => window.dispatchEvent(new Event("summit-redraw")),
  );
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  uniforms.field.value = noise;
  const vertexShader = `varying vec3 point; void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const output = `#include <tonemapping_fragment>\n#include <colorspace_fragment>`;
  const sky = new T.Mesh(
    new T.SphereGeometry(65000, 48, 24),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: `
    varying vec3 point; uniform vec3 sunDir,haze,solarColor;uniform float warm,cloudCover,skyGain,solarRadius,solarVisibility;
    void main(){vec3 dir=normalize(point-cameraPosition);float up=max(dir.y,0.);float cosine=dot(dir,sunDir);
    vec3 high=mix(vec3(.033,.19,.49),vec3(.09,.18,.44),warm);
    vec3 horizon=haze+warm*vec3(.21,.04,.015);vec3 color=mix(horizon,high,pow(1.-exp(-3.9*up),.7));
    color+=warm*exp(-pow((dir.y-.035)*12.,2.))*vec3(.27,.076,.051);
    color=mix(color,mix(haze,vec3(.47,.53,.61),up),cloudCover)*skyGain;
    float angle=length(dir-sunDir);
    float edge=max(fwidth(angle),solarRadius*.025);
    float disk=1.-smoothstep(solarRadius-edge,solarRadius+edge,angle);
    float halo=exp(-max(0.,angle-solarRadius)/(solarRadius*1.75));
    color+=solarVisibility*((4.8*disk)*mix(solarColor,vec3(1.),.45)+.62*halo*solarColor);
    gl_FragColor=vec4(color,1.);\n${output}\n}`,
    }),
  );
  sky.renderOrder = -5;
  scene.add(sky);
  const clouds = new T.Mesh(
    new T.PlaneGeometry(94000, 94000),
    new T.ShaderMaterial({
      uniforms: { ...uniforms },
      vertexShader,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      fragmentShader: `
    varying vec3 point;uniform sampler2D field;uniform vec3 sunDir,haze;uniform float warm,photoActive;
    float cloudHeight(vec2 pos){vec3 n=texture2D(field,pos/21100.).rgb;return -4100.+2050.*n.r+450.*n.g+145.*texture2D(field,pos/2200.).g;}
    void main(){vec3 ray=normalize(point-cameraPosition); if(ray.y>-.009)discard;
    float stepLen=min(1100.,1510./max(.03,-ray.y)/22.);vec3 pos=point;vec3 accum=vec3(0.);float trans=1.;
    for(int i=0;i<22;i++){pos+=ray*stepLen;float surface=cloudHeight(pos.xz);float density=clamp((surface-pos.y)/105.,0.,1.)*smoothstep(-2790.,-2400.,pos.y);
    if(density>.006){float occ=clamp((cloudHeight(pos.xz+sunDir.xz*175.)-surface-sunDir.y*175.)/155.,0.,1.);
    float lit=(1.-occ*.8)*(.34+.66*exp(-max(0.,surface-pos.y)/135.));vec3 col=mix(vec3(.19,.26,.42),mix(vec3(.92,.99,1.09),vec3(1.18,.72,.55),warm),lit);
    float alpha=1.-exp(-density*stepLen*.008);accum+=trans*alpha*col;trans*=1.-alpha;if(trans<.025)break;}}
    float alpha=(1.-trans)*(1.-photoActive*mountainPhoto(ray).a);if(alpha<.004)discard;vec3 col=mix(accum/max(.001,1.-trans),haze,1.-exp(-length(point.xz-cameraPosition.xz)*.000048));
    gl_FragColor=vec4(col,alpha);\n${output}\n}`,
    }),
  );
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = -1290;
  clouds.renderOrder = 2;
  scene.add(clouds);
  function occludeClouds(photos) {
    const mat = clouds.material;
    Object.assign(mat.uniforms, photos.uniforms, {
      photoActive: photos.active,
    });
    mat.fragmentShader = sampleMountain + mat.fragmentShader;
    mat.needsUpdate = true;
  }
  return { uniforms, clouds, sky, occludeClouds };
}
