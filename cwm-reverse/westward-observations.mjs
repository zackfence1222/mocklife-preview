import {publishSaddleRecord,shadeSaddleMaterial} from '../south-saddle.mjs?build=khumbu-field-30';
/* Photograph-derived surface reflectance on georeferenced parts of the Pumori and Nuptse slopes. */
async function loadTexture(T,name,signal) {
  const url=new URL(name,import.meta.url);
  const response=await fetch(url,{signal,cache:'force-cache'});
  if(!response.ok) throw Error('回望方向的山体资料尚未就绪');
  const blob=await response.blob();let image;
  if(typeof createImageBitmap==='function'){
    try {image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});}
    catch(error){if(signal?.aborted)throw error;}
  }
  if(!image){
    const src=URL.createObjectURL(blob);image=new Image();
    try{image.src=src;await image.decode();}finally{URL.revokeObjectURL(src);}
  }
  if(signal?.aborted){image.close?.();throw new DOMException('离开现场','AbortError');}
  const texture=new T.Texture(image);texture.flipY=false;texture.colorSpace=T.NoColorSpace;
  texture.anisotropy=2;texture.needsUpdate=true;
  return texture;
}
export async function openCwmWestward(T,signal) {
  const loads=await Promise.allSettled(['./westward-surface.webp?build=khumbu-field-30','./westward-measured-normal.webp'].map(name=>loadTexture(T,name,signal)));
  if(loads.some(o=>o.status==='rejected')){
    for(const o of loads)if(o.status==='fulfilled'){o.value.dispose();o.value.image?.close?.();}
    throw loads.find(o=>o.status==='rejected').reason;
  }
  const texture=loads[0].value,relief=loads[1].value,uniform={value:texture},terrainNormal={value:relief},fade={value:0};
  const arrivedAt=performance.now();
  publishSaddleRecord(signal,texture,0);
  function updateFade(now=performance.now()){
    const t=Math.max(0,Math.min(1,(now-arrivedAt)/1100));
    const w=t*t*(3-2*t);
    fade.value=w;
    publishSaddleRecord(signal,texture,w);
    return w<1;
  }
  return {
    updateFade,
    install(material){
      const prev=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.onBeforeCompile=function(shader,renderer){
        prev.call(this,shader,renderer);shader.uniforms.cwmWestObs=uniform; shader.uniforms.cwmWestNormal=terrainNormal; shader.uniforms.cwmWestFade=fade;
        shader.fragmentShader='#define KHUMBU_WEST_CAMERA_COVERAGE\nfloat khWestGroundWeight;\nuniform sampler2D cwmWestObs; uniform sampler2D cwmWestNormal; uniform float cwmWestFade;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
          khWestGroundWeight=0.;vec2 westUV=(cwmWorld.xz-vec2(-9216.,-5504.))/vec2(11136.,10368.);
          vec3 westSurveyN=vec3(0.,1.,0.); float westNormalWeight=0.;
          if(cwmWestFade>.001&&all(greaterThanEqual(westUV,vec2(0.)))&&all(lessThanEqual(westUV,vec2(1.)))){
            vec3 capture=texture2D(cwmWestObs,westUV).rgb;
            vec4 m=texture2D(cwmWestNormal,westUV);
            vec2 horizontal=m.rg*2.-1.;
            westSurveyN=normalize(vec3(horizontal.x,sqrt(max(.0005,1.-dot(horizontal,horizontal))),horizontal.y));
            float sourceCoverage=clamp((m.a-.25)/.74,0.,1.);
            westNormalWeight=cwmWestFade*sourceCoverage*smoothstep(350.,900.,distance(cwmWorld,cameraPosition))*.84;
            diffuseColor.rgb*=mix(1.,m.b,westNormalWeight*.43);
            vec2 bankUV=westUV*vec2(1671.,1556.);
            bool reserved=all(greaterThan(bankUV,vec2(1123.,15.)))&&all(lessThan(bankUV,vec2(1641.,1209.)));
            bool southField=all(greaterThan(bankUV,vec2(32.,1028.)))&&all(lessThan(bankUV,vec2(554.,1468.)));
            float coverage=(reserved||southField)?0.:capture.g*cwmWestFade;khWestGroundWeight=coverage;
            if(coverage>.004){
              float snowRatio=smoothstep(.065,.90,capture.b);
              vec3 specimen=mix(vec3(.118,.128,.135),vec3(.884,.904,.935),snowRatio);
              specimen*=clamp(1.+(capture.r-.5)*1.62,.43,1.62);
              diffuseColor.rgb=mix(diffuseColor.rgb,specimen,.91*coverage);
            }
          }

         vec3 campRay=cwmWorld-vec3(3940.00000000,7893.72509766,2952.00000000);
         float southDepth=dot(campRay,vec3(-0.17803211,0.15586304,-0.97160243));
         if(cwmWestFade>.001&&southDepth>60.&&southDepth<4300.&&cwmWorld.y>7915.&&cwmWorld.y<8849.){
           vec2 photo=vec2(320.,240.)+512.5773557*vec2(dot(campRay,vec3(0.98332531,-0.00904038,-0.18163040)),-dot(campRay,vec3(0.03709313,0.98773730,0.15165460)))/southDepth;
           vec2 roi=(photo-vec2(4.,8.))/vec2(633.,271.);
           float imageEdge=min(min(roi.x,1.-roi.x),min(roi.y,1.-roi.y));
           float physicalFront=dot(normalize(cwmSmoothWorldNormal),-normalize(campRay));
           if(imageEdge>.002&&physicalFront>.08){
             vec2 pixels=vec2(1128.+roi.y*508.,20.+(1.-roi.x)*1184.);
             vec4 observation=texture2D(cwmWestObs,pixels/vec2(1671.,1556.));
             float firstSurface=(observation.r*65280.+observation.g*255.)*.25;
             float tolerance=max(5.,southDepth*.006);
             float supported=cwmWestFade*observation.a*smoothstep(0.,.022,imageEdge)*smoothstep(.08,.33,physicalFront);
             supported*=smoothstep(7917.,7950.,cwmWorld.y)*(1.-smoothstep(tolerance,tolerance+max(14.,southDepth*.013),abs(firstSurface-southDepth)));
             supported*=smoothstep(22.,70.,distance(cwmWorld,cameraPosition))*(1.-smoothstep(14000.,29000.,distance(cwmWorld,cameraPosition)));
             vec3 coloration=mix(vec3(1.044,.985,.944),vec3(.984,1.,1.021),smoothstep(.31,.78,observation.b));
             khWestGroundWeight=max(khWestGroundWeight,supported);diffuseColor.rgb=mix(diffuseColor.rgb,pow(clamp(observation.b*coloration,vec3(.035),vec3(.985)),vec3(2.2)),.91*supported);
           }
         }`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          if(westNormalWeight>.001)normal=normalize(mix(normal,normalize(mat3(viewMatrix)*westSurveyN),westNormalWeight));`);
        shadeSaddleMaterial(shader,{world:'cwmWorld',normal:'cwmSmoothWorldNormal',atlas:'cwmWestObs',ready:'cwmWestFade',prior:'khWestGroundWeight'});
      };material.customProgramCacheKey=()=>key+':cwm-west-south-observed-v2';material.needsUpdate=true;
      return material;
    },
    dispose(){publishSaddleRecord(signal,null,0);for(const t of [texture,relief]){t.dispose();t.image?.close?.();}}
  };
}
