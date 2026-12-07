import {globePhotometry} from './globe-photometry.mjs';

export const orbitalLightShader = `${globePhotometry}
void orbitPhotometry(inout czm_material m,vec3 pointEC,vec3 normalWC,float weight,float signalsReady){
 vec3 eye=normalize(czm_inverseViewRotation*normalize(-pointEC));
 float k=dot(normalWC,vec3(.49,.62,.61));
 float day=smoothstep(-.22,.55,k), rim=1.-max(dot(normalWC,eye),0.);
 vec4 light=vec4(day,1.-smoothstep(-.52,.12,k),rim*rim*rim*mix(.38,.72,day),pow(rim,16.));
 vec2 uv=vec2(fract(.5+atan(normalWC.y,normalWC.x)/6.283185307),.5+asin(clamp(normalWC.z,-1.,1.))/3.141592654);
 vec4 overlay=orbitalOverlay(light,texture(orbitSignals,uv).rg,signalsReady,weight);
 m.diffuse=overlay.rgb/max(.0001,overlay.a);m.alpha=overlay.a;
}`;

// Let the complete Earth appear and accept input before decoding the optional atlas.
export function loadOrbitalLight(scene, material, assetBase, hasEarth) {
  let stopped=false, afterFrame, fade;
  const atlas=new Image();
  const dispose=()=>{
    stopped=true;
    if(afterFrame) afterFrame();
    if(fade) fade();
    atlas.onload=null;
    atlas.onerror=null;
  };
  afterFrame=scene.postRender.addEventListener(()=>{
    if(!hasEarth()) return;
    afterFrame();
    afterFrame=null;
    atlas.onload=()=>{
      if(stopped) return;
      material.uniforms.orbitSignals=atlas;
      const start=performance.now();
      const seconds=window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .38;
      fade=scene.preUpdate.addEventListener(()=>{
        const t=seconds ? Math.min(1,(performance.now()-start)/(seconds*1000)) : 1;
        material.uniforms.orbitContent=t*t*(3-2*t);
        scene.requestRender();
        if(t===1){fade();fade=null;}
      });
      scene.requestRender();
    };
    atlas.decoding='async';
    atlas.src=new URL('world/orbit-signals.webp',assetBase).href;
  });
  return dispose;
}
