// The visible terrain trades ownership at one geographic contour. Inside its
// shoulder the incoming geometry regains the source relief and the adjacent
// materials share the same illumination and topographic colour at the join.
export function setSummitSeam(field, weight) {
  const smooth=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
  // The party meets a stationary 115 m survey join on foot. Farther rings
  // change once the player is already inside; no moving line washes over the boots.
  const radius=115*smooth(weight/.075)+110*Math.expm1(7.25*smooth((weight-.49)/.51));
  field.summitSeam.value.set(radius,Math.max(5,Math.min(2700,radius*.32)),weight);
}

export function summitReliefWeight(field,x,z) {
  const {x:radius,y:width,z:weight}=field.summitSeam.value;
  if(weight<=0)return 0;
  if(weight>=1)return 1;
  const origin=field.summitOrigin.value;
  const t=Math.min(1,Math.max(0,(radius-Math.hypot(x-origin.x,z-origin.y))/width));
  return t*t*(3-2*t);
}

// Broad survey elevation uses the same fixed world grid on each ring so both
// source rings meet even while the geographic seam passes their shared edge.
export function addSummitShoulders(T,rings,base,ground) {
  if(!ground)return;
  const caches=new Map();
  function sample(x,z,r) {
    const step=r<260?4:r<1700?16:r<7600?64:256;
    let cache=caches.get(step);
    if(!cache){cache=new Map();caches.set(step,cache);}
    const ix=Math.floor(x/step),iz=Math.floor(z/step),fx=x/step-ix,fz=z/step-iz;
    function at(cx,cz){
      const key=(cx+40000)*80000+cz+40000;
      if(!cache.has(key))cache.set(key,ground(base.x+cx*step,base.z+cz*step)-base.y);
      return cache.get(key);
    }
    return ((1-fx)*at(ix,iz)+fx*at(ix+1,iz))*(1-fz)
      +((1-fx)*at(ix,iz+1)+fx*at(ix+1,iz+1))*fz;
  }
  for(const mesh of rings){
    const p=mesh.geometry.attributes.position,delta=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);
      // The crown is already seated up to the walking/contact join.
      if(r<=140)continue;
      const target=sample(x,z,r);
      if(Number.isFinite(target))delta[i]=target-p.getY(i);
    }
    mesh.geometry.setAttribute('summitSurveyOffset',new T.BufferAttribute(delta,1));
  }
}

const seamUniforms=`
uniform vec2 summitOrigin;
uniform vec3 summitSeam;
varying vec3 summitSeamPos;
`;

const jointSnow=`
float summitGrainHash(vec2 p){
  vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
float summitGrain(vec2 p){
  vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(summitGrainHash(a),summitGrainHash(a+vec2(1.,0.)),f.x),
             mix(summitGrainHash(a+vec2(0.,1.)),summitGrainHash(a+1.),f.x),f.y);
}`;

// Cropping props at a depth-independent spatial boundary keeps an entire pixel
// on one surface. No screen-space threshold, secondary render or alpha sorting.
export function maskTerrainMaterial(material,field,host,relief=false) {
  const original=material.onBeforeCompile,key=material.customProgramCacheKey;
  const previousKey=key.call(material);
  const marker='/* summit spatial coverage */';
  function patched(shader,renderer) {
    original.call(this,shader,renderer);
    Object.assign(shader.uniforms,{summitOrigin:field.summitOrigin,summitSeam:field.summitSeam,
      summitJoinMap:field.summitJoinMap,summitJoinDay:field.summitGain,summitJoinSun:field.summitSun});
    // Survey clones can delegate back to a previously patched source material.
    if(shader.fragmentShader.includes(marker))return;
    const position=`vec4 summitVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        summitVertex=instanceMatrix*summitVertex;
      #endif
      summitSeamPos=(modelMatrix*summitVertex).xyz;`;
    const morph=relief?`
      float edge=1.-smoothstep(0.,summitSeam.y,summitSeam.x-length(summitSeamPos.xz-summitOrigin));
      transformed.y+=summitSurveyOffset*edge;
      summitSeamPos.y+=summitSurveyOffset*edge;`:'';
    const terrain=host||relief;
    const colour=terrain?`summitSeamTint=vec3(0.);
      if(summitSeam.z>0. && summitSeam.z<1.){
      vec2 radial=summitSeamPos.xz-summitOrigin;
      float rangeM=length(radial);
      vec3 snowColour=textureLod(summitJoinMap,clamp(radial/480.+.5,0.,1.),2.).rgb;
      // Sampling the first ring in the vertex stage leaves the host's sixteen
      // mobile fragment samplers free. The common tint is smooth across facets.
      summitSeamTint=mix(snowColour,vec3(.71,.77,.82),smoothstep(160.,235.,rangeM));}`:'';
    shader.vertexShader=seamUniforms+(relief?'attribute float summitSurveyOffset;\n':'')+
      (terrain?'varying vec3 summitSeamTint;uniform sampler2D summitJoinMap;\n':'')+
      shader.vertexShader.replace('#include <project_vertex>',position+morph+colour+'\n#include <project_vertex>');
    const test=host?'if(summitSeam.z>=1. || (summitSeam.z>0. && summitRange<summitSeam.x-min(.7,summitSeam.y*.06))) discard;':
      'if(summitSeam.z<=0. || (summitSeam.z<1. && summitRange>=summitSeam.x)) discard;';
    const paint=terrain?`
      // Transfer albedo before lighting. Normal-map grain, boot shadows, terrain
      // shadows and fog stay on the snow as both materials meet.
      if(summitSeam.z>0. && summitSeam.z<1.){
        diffuseColor.rgb=mix(diffuseColor.rgb,summitSeamTint,summitApron);
      }`:'';
    const hasShadow=terrain&&shader.fragmentShader.includes('#include <shadowmap_pars_fragment>');
    if(hasShadow&&!shader.fragmentShader.includes('#include <shadowmask_pars_fragment>'))
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',
        '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
    // Host normals come from a 62.5 cm moving patch; the original crown normals
    // come from a much denser snow mesh. Match their lighting only at the actual
    // joint. Sample the existing shadow map so the boot still casts across it.
    const balance=terrain?`if(summitApron>0.){
      vec2 p=summitSeamPos.xz-summitOrigin;
      float lightSlope=dot(p/max(1.,summitRange),summitJoinSun.xz);
      float texel=max(length(dFdx(p)),length(dFdy(p)));
      float grain=(summitGrain(p*19.7)-.5)*(1.-smoothstep(.023,.078,texel))+.34*(summitGrain(p*5.5)-.5);
      float snowLight=(.66+.18*lightSlope)*summitJoinDay*(1.+.15*grain);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,summitSeamTint*snowLight*
        mix(.54,1.,${hasShadow?'getShadowMask()':'1.'}),summitApron);
    }`:'';
    shader.fragmentShader=marker+'\n'+seamUniforms+
      (terrain?'varying vec3 summitSeamTint;\n':'')+shader.fragmentShader
      .replace('#include <common>','#include <common>\n'+(terrain?'uniform float summitJoinDay;uniform vec3 summitJoinSun;\n'+jointSnow:''))
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfloat summitRange=0.,summitApron=0.;\nif(summitSeam.z>0. && summitSeam.z<1.){summitRange=length(summitSeamPos.xz-summitOrigin);summitApron=1.-smoothstep(.75,max(2.,summitSeam.y*.24),abs(summitRange-summitSeam.x));}\n'+test)
      .replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n'+paint)
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+balance);
  }
  material.onBeforeCompile=patched;
  material.customProgramCacheKey=()=>previousKey+':summitSpatial'+Number(host)+Number(relief);
  material.needsUpdate=true;
  return ()=>{
    if(material.onBeforeCompile===patched){
      material.onBeforeCompile=original;material.customProgramCacheKey=key;material.needsUpdate=true;
    }
  };
}
