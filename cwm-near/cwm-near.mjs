/* Photographic micro-material and source-supported Khumbu relief in the survey X-east/Z-south frame. */
const smooth = (lower, upper, v) => {
  const t = Math.max(0, Math.min(1, (v - lower) / (upper - lower)));
  return t * t * (3 - 2 * t);
};

export const cwmNearFragment = `
  uniform sampler2D cwmSnowPhoto;
  uniform sampler2D cwmSnowRelief;
  uniform sampler2D cwmFacetObservations;
  uniform sampler2D cwmSurveyNormals;
  uniform sampler2D cwmIceGrain;
  uniform float cwmHasFacets;
  vec2 cwmSurveyUV(vec3 p) { return (p.xz-vec2(0.,1536.))/vec2(4608.,3072.); }
  struct CwmGeography { vec3 reflectance; vec3 normal; float iceCover; };
  CwmGeography cwmObservedGeography(vec3 p,vec3 geometricNormal,vec3 albedo,float distanceM) {
    CwmGeography result; result.reflectance=albedo; result.normal=geometricNormal; result.iceCover=0.;
    vec2 uv=cwmSurveyUV(p);
    float facetFade=clamp(cwmHasFacets,0.,1.);
    if(facetFade<=.001 || any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return result;
    float atGround=smoothstep(22.,64.,distanceM)*facetFade;
    vec3 observed=texture2D(cwmFacetObservations,uv).rgb;
    vec4 scan=texture2D(cwmSurveyNormals,uv);
    result.iceCover=clamp((scan.a-.25)/.74,0.,1.)*facetFade;
    vec2 nxz=scan.rg*2.-1.;
    vec3 measured=normalize(vec3(nxz.x,sqrt(max(.001,1.-dot(nxz,nxz))),nxz.y));
    // Satellite stereoscopy contains metre-scale folds that would disappear in a distant terrain mesh.
    float normalDetail=atGround*(1.-smoothstep(5200.,11000.,distanceM));
    result.normal=normalize(mix(geometricNormal,measured,.84*normalDetail));
    // The green channel is the calibrated observation mask. Source camera occlusion
    // and disagreements leave gaps in which we retain the orbit image and DEM normals.
    float confidence=observed.g*atGround*(1.-smoothstep(12000.,22000.,distanceM));
    float snow=smoothstep(.07,.89,observed.b);
    vec3 rock=vec3(.157,.15,.144),firn=vec3(.86,.894,.91);
    vec3 surface=mix(rock,firn,snow)*clamp(1.+(observed.r-.5)*1.54,.44,1.52);
    surface*=mix(vec3(1.),vec3(.88,.968,1.055),snow*(1.-smoothstep(.28,.52,observed.r))*.72);
    result.reflectance=mix(albedo,surface,.76*confidence)*mix(1.,scan.b,.44*normalDetail);
    return result;
  }
  struct CwmSnowSample { vec3 color; vec3 normal; float roughness; };
  CwmSnowSample cwmSampleSnow(vec3 p, vec3 n, float distanceM, float amount, float iceCover) {
    CwmSnowSample result; result.color=vec3(1.); result.normal=n; result.roughness=0.91;
    float influence=amount*(1.0-smoothstep(50.,145.,distanceM));
    if(influence<0.008) return result;
    mat2 rotateUV=mat2(.92388,.38268,-.38268,.92388);
    vec2 substrate=vec2(p.x,-p.z);
    // Slowly varying, continuous texture phase prevents the same snow dents lining up across the valley.
    vec2 displacement=vec2(.43*sin(.31*substrate.y+.83*cos(.18*substrate.x)),
                           .39*sin(.27*substrate.x+1.07*sin(.21*substrate.y)));
    vec2 groundUV=substrate+displacement;
    // A 2 m repeat is the capture width listed for the reference normal map.
    vec2 fineUV=rotateUV*groundUV/2.;
    vec3 detail=texture2D(cwmSnowRelief,fineUV).rgb;
    vec3 firn=texture2D(cwmSnowPhoto,rotateUV*(groundUV+.09*p.y)/4.7).rgb;
    vec3 snow=texture2D(cwmSnowPhoto,mat2(.78,-.625,.625,.78)*groundUV/2.75).rgb;
    float hard=smoothstep(.055,.45,1.-n.y);
    float facet=(mix(snow.r,firn.g,hard)-.5)*.66+(snow.b-.5)*.25;
    result.color+=vec3(facet*influence);
    vec2 xy=(detail.rg*2.-1.)*mat2(.92388,.38268,-.38268,.92388);
    vec3 t=vec3(1.,0.,0.)-n*n.x;
    t=normalize(t+vec3(0.,0.,.00001));
    vec3 b=normalize(cross(n,t));
    result.normal=normalize(n+(t*xy.x+b*xy.y)*mix(.65,.44,hard)*influence);
    result.roughness=mix(0.91,clamp(detail.b*.85+.09-hard*.13,.52,.96),influence);
    float glaze=iceCover*smoothstep(.025,.20,1.-n.y)*influence;
    if(glaze>.006){
      // This sample comes from the 2011 Western Cwm ice lip's photographed texture and inferred point normals.
      // World placement is a material choice conditioned on actual visible green/blue ice in the historical views.
      vec2 iceUV=(mat2(.85,.527,-.527,.85)*groundUV+vec2(.36*p.y,.24*p.y))/vec2(8.58,3.25);
      vec3 grain=texture2D(cwmIceGrain,iceUV).rgb;
      vec3 tint=vec3(.84,.956,1.035)*(.84+.34*grain.b);
      result.color*=mix(vec3(1.),tint,glaze*.82);
      vec2 skew=(grain.rg*2.-1.)*.6;
      result.normal=normalize(result.normal+(t*skew.x+b*skew.y)*glaze);
      result.roughness=mix(result.roughness,.64,glaze*.68);
    }
    return result;
  }`;

async function loadImage(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('无法打开冰雪材质 ' + url.pathname);
  const blob = await response.blob();
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
    catch (error) { if(signal?.aborted) throw error; }
  }
  const objectUrl = URL.createObjectURL(blob), image = new Image();
  try {
    await new Promise((resolve, reject) => { image.onload=resolve; image.onerror=reject; image.src=objectUrl; });
    return image;
  } finally { URL.revokeObjectURL(objectUrl); }
}

function cpuPixels(image) {
  const canvas = document.createElement('canvas');
  canvas.width=image.width; canvas.height=image.height;
  const ctx=canvas.getContext('2d', {willReadFrequently:true}); ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const grid={data,width:canvas.width,height:canvas.height};
  canvas.width=1; canvas.height=1; image.close?.();
  return grid;
}

export function createReliefSampler(meta, pixels) {
  if(meta.cols!==pixels.width || meta.rows!==pixels.height) throw Error('西冰斗激光采样尺寸不匹配');
  const {data,width,height}=pixels;
  function value(i) {return ((data[i*4]*256 + data[i*4+1])-32768)*.01*(data[i*4+2]/255);}
  function sample(x,z) {
    const u=(x-meta.minX)/meta.stepM,v=(z-meta.minZ)/meta.stepM;
    if(u<0||v<0||u>=width-1||v>=height-1) return 0;
    const col=Math.floor(u),row=Math.floor(v), a=row*width+col;
    const fx=u-col,fy=v-row;
    return ((1-fx)*value(a)+fx*value(a+1))*(1-fy)+((1-fx)*value(a+width)+fx*value(a+width+1))*fy;
  }
  sample.confidence=(x,z)=>{
    const a=Math.round((x-meta.minX)/meta.stepM),b=Math.round((z-meta.minZ)/meta.stepM);
    return a>=0&&b>=0&&a<width&&b<height ? data[(b*width+a)*4+2]/255 : 0;
  };
  return sample;
}

function createMicroSampler(grid) {
  function pixel(x,y){return grid.data[((y%grid.height)*grid.width+(x%grid.width))*4]/255-.5;}
  return (east,south) => {
    const ax=east+.43*Math.sin(-.31*south+.83*Math.cos(.18*east));
    const ay=-south+.39*Math.sin(.27*east+1.07*Math.sin(-.21*south));
    const u=(.92388*ax-.38268*ay)/2.,v=(.38268*ax+.92388*ay)/2.;
    const x=(u-Math.floor(u))*grid.width, y=(v-Math.floor(v))*grid.height;
    const col=Math.floor(x),row=Math.floor(y),fx=x-col,fy=y-row;
    const d=(pixel(col,row)*(1-fx)+pixel(col+1,row)*fx)*(1-fy)+(pixel(col,row+1)*(1-fx)+pixel(col+1,row+1)*fx)*fy;
    return .045*d;
  };
}

export async function createCwmNearSurface({ THREE,renderer,baseUrl=new URL('./',import.meta.url),signal,deferDetail=false }={}) {
  const url=name=>new URL(name,new URL(baseUrl,document.baseURI));
  const optionalErrors=[];
  const makeTex=(img,wrapRepeat)=>{
    const texture=new THREE.Texture(img);
    texture.wrapS=texture.wrapT=wrapRepeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;
    texture.flipY=false;
    texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.anisotropy=Math.min(4,renderer?.capabilities?.getMaxAnisotropy?.()||2);
    texture.colorSpace=THREE.NoColorSpace;texture.needsUpdate=true;
    return texture;
  };
  const dummyTex=()=>{
    const t=new THREE.DataTexture(new Uint8Array([128,128,128,0]),1,1,THREE.RGBAFormat);
    t.colorSpace=THREE.NoColorSpace;t.needsUpdate=true;return t;
  };
  const loadScan=()=>(async()=>{
    const response=await fetch(url('cwm-lidar.json'),{signal}); if(!response.ok) throw Error('西冰斗激光索引暂不能读取');
    const meta=await response.json(); const pixels=cpuPixels(await loadImage(url(meta.url),signal));
    return createReliefSampler(meta,pixels);
  })().catch(error=>{if(signal?.aborted)throw error;optionalErrors.push(error.message);const f=()=>0;f.confidence=()=>0;return f;});

  // Always load metric cwm-lidar relief in parallel with the 4MB climber GLB so cwmTerrain,
  // tents, NPCs, bridges, and physics share 100% identical heights from frame 0 (no C2 floating!).
  // Keep only the 2.2 MB purely visual photographic facet/normal maps deferred until post-boot.
  const essentialJobs=[
    loadScan(),
    loadImage(url('snow-micro-height.png'),signal).then(image=>createMicroSampler(cpuPixels(image))),
    Promise.allSettled([loadImage(url('snow-observations.webp'),signal),loadImage(url('snow-relief.webp'),signal)]),
  ];
  if(!deferDetail){
    essentialJobs.push(Promise.allSettled([loadImage(url('observed-west-facets.webp'),signal),loadImage(url('observed-ground-normals.webp'),signal),loadImage(url('observed-ice-grain.webp'),signal)]));
  }
  const loaded=await Promise.allSettled(essentialJobs);
  const [scanResult,microResult,baseTexResult,facetTexResult]=loaded;
  const baseDetail=baseTexResult?.status==='fulfilled'?baseTexResult.value:[];
  const facetDetail=facetTexResult?.status==='fulfilled'?facetTexResult.value:[];
  if(signal?.aborted || scanResult.status==='rejected' || microResult.status==='rejected'){
    for(const entry of [...baseDetail,...facetDetail]){ if(entry.status==='fulfilled') entry.value.close?.(); }
    if(signal?.aborted) throw new DOMException('离开西冰斗','AbortError');
    throw (scanResult.reason || microResult.reason || new Error('冰雪地面材质没有就绪'));
  }
  let scan=scanResult.value||Object.assign(()=>0,{confidence:()=>0});
  const micro=microResult.value;
  const ownedTextures=[];
  const t0=baseDetail[0]?.status==='fulfilled'?makeTex(baseDetail[0].value,true):null;
  const t1=baseDetail[1]?.status==='fulfilled'?makeTex(baseDetail[1].value,true):null;
  let t2=facetDetail[0]?.status==='fulfilled'?makeTex(facetDetail[0].value,false):dummyTex();
  let t3=facetDetail[1]?.status==='fulfilled'?makeTex(facetDetail[1].value,false):dummyTex();
  let t4=facetDetail[2]?.status==='fulfilled'?makeTex(facetDetail[2].value,true):dummyTex();
  for(const t of [t0,t1,t2,t3,t4])if(t)ownedTextures.push(t);
  const hasMaterial=!!t0&&!!t1;
  let hasFacets=!deferDetail&&facetDetail[0]?.status==='fulfilled'&&facetDetail[1]?.status==='fulfilled'&&facetDetail[2]?.status==='fulfilled';
  const uniforms={cwmSnowPhoto:{value:t0},cwmSnowRelief:{value:t1},
    cwmFacetObservations:{value:t2},cwmSurveyNormals:{value:t3},cwmIceGrain:{value:t4},cwmHasFacets:{value:hasFacets?1:0}};
  let disposed=false,detailStarted=!deferDetail,facetsReadyAt=hasFacets?-10000:0;
  function updateFade(now=performance.now()){
    if(!hasFacets||uniforms.cwmHasFacets.value>=1)return false;
    uniforms.cwmHasFacets.value=smooth(facetsReadyAt,facetsReadyAt+1100,now);
    return uniforms.cwmHasFacets.value<1;
  }
  function loadDetail(onReady){
    if(detailStarted||disposed||signal?.aborted)return;
    detailStarted=true;
    Promise.allSettled([
      loadImage(url('observed-west-facets.webp'),signal),
      loadImage(url('observed-ground-normals.webp'),signal),
      loadImage(url('observed-ice-grain.webp'),signal),
    ]).then(res=>{
      if(disposed||signal?.aborted){for(const r of res)if(r.status==='fulfilled')r.value.close?.();return;}
      if(res.every(r=>r.status==='fulfilled')){
        const nt2=makeTex(res[0].value,false),nt3=makeTex(res[1].value,false),nt4=makeTex(res[2].value,true);
        ownedTextures.push(nt2,nt3,nt4);
        uniforms.cwmFacetObservations.value=nt2;
        uniforms.cwmSurveyNormals.value=nt3;
        uniforms.cwmIceGrain.value=nt4;
        facetsReadyAt=performance.now();
        hasFacets=true;
        onReady?.();
      }else{
        for(const r of res)if(r.status==='fulfilled')r.value.close?.();
      }
    }).catch(()=>{});
  }
  const installed=new Set();
  function install(material,{worldOffset=null}={}) {
    if(!material||installed.has(material)||!hasMaterial) return material;
    if(!material.isMeshStandardMaterial && !material.isMeshLambertMaterial && !material.isMeshPhysicalMaterial) {
      throw Error('自定义着色器请通过 cwmNearFragment 和 uniforms 使用西冰斗表面');
    }
    const previous=material.onBeforeCompile, key=material.customProgramCacheKey.bind(material),cache=key();
    const offset=worldOffset||new THREE.Vector3();
    material.onBeforeCompile=function(shader,render){
      previous.call(this,shader,render);
      Object.assign(shader.uniforms,uniforms,{cwmWorldOffset:{value:offset}});
      shader.vertexShader='varying vec3 cwmWorldPos; varying vec3 cwmInterpolatedNormal; uniform vec3 cwmWorldOffset;\n'+shader.vertexShader
        .replace('#include <project_vertex>','#include <project_vertex>\n cwmWorldPos=(modelMatrix*vec4(transformed,1.)).xyz+cwmWorldOffset; cwmInterpolatedNormal=normalize(mat3(modelMatrix)*normal);');
      shader.fragmentShader='varying vec3 cwmWorldPos; varying vec3 cwmInterpolatedNormal; uniform vec3 cwmWorldOffset;\n'+cwmNearFragment+'\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 cwmN=normalize(cwmInterpolatedNormal);
        if(cwmN.y<0.) cwmN=-cwmN;
        float cwmRange=length(cwmWorldPos-cameraPosition-cwmWorldOffset);
        CwmGeography cwmGeo=cwmObservedGeography(cwmWorldPos,cwmN,diffuseColor.rgb,cwmRange);
        diffuseColor.rgb=cwmGeo.reflectance;
        float cwmAmount=smoothstep(.22,.64,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b))*(.3+.7*smoothstep(.18,.7,cwmN.y));
        CwmSnowSample cwmDetail=cwmSampleSnow(cwmWorldPos,cwmGeo.normal,cwmRange,cwmAmount,cwmGeo.iceCover);
        diffuseColor.rgb*=cwmDetail.color;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+(mat3(viewMatrix)*(cwmDetail.normal-cwmN)));`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=cwmDetail.roughness/.91;');
    };
    material.customProgramCacheKey=()=>cache+'-cwm-ground-photos-v4';material.needsUpdate=true;installed.add(material);
    return material;
  }
  return {
    install,uniforms,optionalErrors,hasMaterial,get hasFacets(){return hasFacets;},loadDetail,updateFade,
    describe(x,z){return {lidarConfidence:scan.confidence?.(x,z)??0,surfaceReliefM:scan(x,z),snowMicroM:micro(x,z),photographicWallReady:hasFacets};},
    heightOffset:micro,
    measuredRelief:(x,z)=>scan(x,z),
    // Render mesh, collision, navigation and boots can all call this same function. Do not add heightOffset twice.
    sampleAbsoluteHeight(x,z,baseY){return baseY+scan(x,z)+micro(x,z);},
    dispose(){ disposed=true; for(const texture of ownedTextures) if(texture){texture.dispose();texture.image?.close?.();} installed.clear(); }
  };
}
