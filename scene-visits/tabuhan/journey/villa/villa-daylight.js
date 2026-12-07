import * as THREE from 'three';
import {SUBMERGED_LAYER,POOL_LINER_LAYER} from './environment.js';
export async function applyVillaDaylight(scene,renderer,lagoon,data,building,bakeEnabled){
const captureMode=false,roomShadowSources=[],bakedReflectionMaterials=[];
let roomBakeReady=false,envelopeBakeReady=false,frontageReflectionReady=false;
function setEnvironmentMesh(object) {
  if (!object.isMesh) return;
  object.updateWorldMatrix(true,false);
  if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
  const bounds=object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld);
  if (bounds.min.y<-.015) object.layers.enable(SUBMERGED_LAYER);
  if (object.material?.name==='hero pool water') {
    object.material=lagoon.poolMaterial();
    return;
  }
  if (object.material?.name==='pool plaster') {
    object.layers.enable(POOL_LINER_LAYER);
    object.material=lagoon.poolLining(object.material);
  }
  const materials=Array.isArray(object.material)?object.material:[object.material];
  object.castShadow=materials.every(material=>!material.transparent && material.name!=='lounge table glass');
  object.receiveShadow=true;
  for (const material of materials) {
    if (material.transparent) material.depthWrite=false;
    if (material.map) material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
}

function setBake(enabled) {
  bakeEnabled.value=enabled?1:0;
  for (const {material,gain} of bakedReflectionMaterials) material.envMapIntensity=gain*bakeEnabled.value;
}

const loungeZoneGLSL=`
  float loungeShare(vec3 point,vec3 origin,vec3 axis){
    return 1.-smoothstep(.464,.524,dot(point-origin,axis));
  }`;

function maskBakedAreaLights(shader) {
  const lights=THREE.ShaderChunk.lights_fragment_begin.replace('rectAreaLight = rectAreaLights[ i ];',
    'rectAreaLight = rectAreaLights[ i ];\nrectAreaLight.color *= 1.-roomBakeEnabled;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
}

function envelopeMaterial(source,texture,scale,roomOrigin,roomAxis,{pocket=false,furniture=false,areaBaked=false,exteriorOnly=false}={}) {
  const material=source.clone();
  material.customProgramCacheKey=()=> `r03-envelope-irradiance-ao-${pocket}-${furniture}-${areaBaked}-${exteriorOnly}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.envelopeBake={value:texture};
    shader.uniforms.envelopeScale={value:scale};
    shader.uniforms.roomBakeEnabled=bakeEnabled;
    shader.uniforms.roomOrigin={value:roomOrigin};
    shader.uniforms.roomAxis={value:roomAxis};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      #ifndef USE_UV1
        attribute vec2 uv1;
      #endif
      varying vec2 envelopeUv;
      varying vec3 envelopeWorld;`)
      .replace('#include <uv_vertex>','#include <uv_vertex>\nenvelopeUv=uv1;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nenvelopeWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 envelopeUv;
      varying vec3 envelopeWorld;
      uniform sampler2D envelopeBake;
      uniform vec3 roomOrigin,roomAxis;
      uniform float envelopeScale,roomBakeEnabled;
      ${loungeZoneGLSL}`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        vec4 localBake=texture2D(envelopeBake,envelopeUv);
        vec3 originalIndirect=reflectedLight.indirectDiffuse;
        vec3 materialColor=max(diffuseColor.rgb,vec3(.005));
        vec3 environmentFill=originalIndirect/materialColor;
        float fillLuminance=dot(environmentFill,vec3(.2126,.7152,.0722));
        float lounge=loungeShare(envelopeWorld,roomOrigin,roomAxis);
        float wallFacing=1.-smoothstep(.35,.72,abs(inverseTransformDirection(normal,viewMatrix).y));
        float upperWall=smoothstep(2.25,3.32,envelopeWorld.y-roomOrigin.y)*mix(.43,1.,wallFacing);
        vec3 bedroomFill=fillLuminance*vec3(1.055,1.,1.19);
        vec3 loungeFill=mix(environmentFill,vec3(fillLuminance),.22);
        float openAmbient=mix(.88,1.045,upperWall);
        float ambientWeight=${pocket?'mix(.055,.19,localBake.a)':furniture?'mix(.19,.70,localBake.a)':
          'mix(mix(.43,openAmbient,localBake.a),mix(.36,.60,localBake.a),lounge)'};
        float bounceWeight=${pocket?'1.20':furniture?'1.65':'mix(mix(1.72,2.38,upperWall),.82,lounge)'};
        vec3 shading=${exteriorOnly
          ? `localBake.rgb*envelopeScale*${furniture?'1.65':'1.9'}*mix(.84,1.,localBake.a)+environmentFill*${furniture?'.14':'.07'}*localBake.a`:
          'mix(bedroomFill,loungeFill,lounge)*ambientWeight+localBake.rgb*envelopeScale*bounceWeight'};
        reflectedLight.indirectDiffuse=mix(originalIndirect,materialColor*shading,roomBakeEnabled);`);
    if (areaBaked) maskBakedAreaLights(shader);
  };
  return material;
}

function interiorNeutralFill(source,neutrality,gain=1,{upFacingNeutrality=neutrality,upFacingGain=gain,fabricContact=false}={}) {
  const material=source.clone();
  material.customProgramCacheKey=()=> fabricContact?'r03-upholstery-contact-daylight':'r03-upholstery-daylight';
  material.onBeforeCompile=shader=>{
    shader.uniforms.upholsteryNeutrality={value:neutrality};
    shader.uniforms.upFacingNeutrality={value:upFacingNeutrality};
    shader.uniforms.upFacingGain={value:upFacingGain};
    shader.uniforms.indirectGain={value:gain};
    if (fabricContact) {
      shader.uniforms.fabricBakeEnabled=bakeEnabled;
      shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
        attribute float _fabric_ao;
        varying float fabricVisibility;`)
        .replace('#include <begin_vertex>','#include <begin_vertex>\nfabricVisibility=_fabric_ao;');
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform float upholsteryNeutrality,upFacingNeutrality,indirectGain,upFacingGain;
      ${fabricContact?'varying float fabricVisibility;\nuniform float fabricBakeEnabled;':''}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float textileTone=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=mix(diffuseColor.rgb,textileTone*vec3(1.035,1.,.953),upholsteryNeutrality*.50);`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        vec3 ambient=reflectedLight.indirectDiffuse;
        vec3 albedo=max(diffuseColor.rgb,vec3(.005));
        vec3 fill=ambient/albedo;
        float luminance=dot(fill,vec3(.2126,.7152,.0722));
        float topFacing=smoothstep(.28,.93,inverseTransformDirection(normal,viewMatrix).y);
        float neutralFill=mix(upholsteryNeutrality,upFacingNeutrality,topFacing);
        float fillGain=mix(indirectGain,upFacingGain,topFacing)${fabricContact?'*mix(1.,mix(.38,1.,fabricVisibility),fabricBakeEnabled)':''};
        reflectedLight.indirectDiffuse=albedo*mix(fill,luminance*vec3(1.04,1.,.96),neutralFill)*fillGain;`);
  };
  return material;
}

function roomMirrorMaterial(base,texture,probe) {
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;
  texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  texture.magFilter=THREE.LinearFilter;
  return new THREE.ShaderMaterial({
    uniforms:{mirrorImage:{value:texture},probeOrigin:{value:new THREE.Vector3().fromArray(probe.position)},
              probeRadius:{value:probe.radius},gain:{value:probe.gain},bakeEnabled},
    vertexShader:`varying vec3 mirrorPoint,mirrorNormal;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        mirrorPoint=world.xyz;
        mirrorNormal=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`varying vec3 mirrorPoint,mirrorNormal;
      uniform sampler2D mirrorImage;
      uniform vec3 probeOrigin;
      uniform float probeRadius,gain,bakeEnabled;
      void main(){
        vec3 ray=reflect(normalize(mirrorPoint-cameraPosition),normalize(mirrorNormal));
        vec3 offset=mirrorPoint-probeOrigin;
        float projected=dot(offset,ray);
        float depth=-projected+sqrt(max(projected*projected-dot(offset,offset)+probeRadius*probeRadius,0.));
        vec3 direction=normalize(offset+ray*max(.1,depth));
        vec2 uv=vec2(.5+atan(direction.x,-direction.z)*.15915494,.5+asin(clamp(direction.y,-1.,1.))*.31830989);
        vec3 reflected=texture2D(mirrorImage,uv).rgb*gain*.83;
        gl_FragColor=vec4(vec3(.017,.019,.020)+reflected*bakeEnabled,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    name:base.name,
  });
}

async function installRoomBake(surface,root) {
  if (!surface?.bake) return;
  const img=new THREE.TextureLoader();
  const envelope=surface.bake.envelope;
  const furniture=surface.bake.furniture;
  const furnitureOwners=new Set(['realism recessed lounge seating','realism pair of vintage trunks',
    'realism whitewashed timber bed','realism loose window-seat upholstery']);
  const terrace=surface.bake.terraceGlassProbe;
  const glazingRoom=surface.bake.glazingRoomProbe;
  const table=surface.bake.loungeTableProbe;
  const roomGlazing=glazingRoom ?? surface.bake.roomProbe;
  const mirrors=[surface.bake.vanityMirrorProbe,surface.bake.dressingMirrorProbe];
  const [texture,roomProbe,envelopeTexture,furnitureTexture,terraceProbe,glazingRoomTexture,tableProbe,...mirrorTextures]=await Promise.all([
    img.loadAsync('./runtime/r03-lighting.png'),
    surface.bake.roomProbe?img.loadAsync(`./runtime/${surface.bake.roomProbe.file}`):Promise.resolve(null),
    envelope?img.loadAsync(`./runtime/${envelope.file}`):Promise.resolve(null),
    furniture?img.loadAsync(`./runtime/${furniture.file}`):Promise.resolve(null),
    terrace?img.loadAsync(`./runtime/${terrace.file}`):Promise.resolve(null),
    glazingRoom?img.loadAsync(`./runtime/${glazingRoom.file}`):Promise.resolve(null),
    table?img.loadAsync(`./runtime/${table.file}`):Promise.resolve(null),
    ...mirrors.map(probe=>probe?img.loadAsync(`./runtime/${probe.file}`):Promise.resolve(null)),
  ]);
  texture.colorSpace=THREE.NoColorSpace;
  texture.premultiplyAlpha=false;
  for (const atlas of [envelopeTexture,furnitureTexture]) {
    if (!atlas) continue;
    atlas.colorSpace=THREE.NoColorSpace;
    atlas.flipY=false;
    atlas.generateMipmaps=false;
    atlas.minFilter=THREE.LinearFilter;
  }
  let glassReflection=null;
  let tableReflection=null;
  if (roomProbe || tableProbe) {
    const filter=new THREE.PMREMGenerator(renderer);
    for (const probe of [roomProbe,tableProbe]) {
      if (!probe) continue;
      probe.colorSpace=THREE.SRGBColorSpace;
      probe.mapping=THREE.EquirectangularReflectionMapping;
    }
    if (roomProbe) glassReflection=filter.fromEquirectangular(roomProbe).texture;
    if (tableProbe) tableReflection=filter.fromEquirectangular(tableProbe).texture;
    filter.dispose();
  }
  const a=new THREE.Vector3().fromArray(surface.corners[0]);
  const x=new THREE.Vector3().fromArray(surface.corners[1]).sub(a);
  const z=new THREE.Vector3().fromArray(surface.corners[3]).sub(a);
  let frontageGlass;
  if (roomProbe && terraceProbe && surface.terraceGlazing) {
    const interior=glazingRoomTexture ?? roomProbe;
    interior.wrapS=THREE.RepeatWrapping;
    interior.wrapT=THREE.ClampToEdgeWrapping;
    interior.generateMipmaps=false;
    interior.minFilter=THREE.LinearFilter;
    interior.magFilter=THREE.LinearFilter;
    interior.colorSpace=THREE.SRGBColorSpace;
    terraceProbe.wrapS=THREE.RepeatWrapping;
    terraceProbe.wrapT=THREE.ClampToEdgeWrapping;
    terraceProbe.generateMipmaps=false;
    terraceProbe.minFilter=THREE.LinearFilter;
    terraceProbe.magFilter=THREE.LinearFilter;
    terraceProbe.colorSpace=THREE.SRGBColorSpace;
    const anchor=new THREE.Vector3().fromArray(surface.terraceGlazing.position);
    const outward=new THREE.Vector3().fromArray(surface.terraceGlazing.outward).sub(anchor).normalize();
    anchor.addScaledVector(outward,-.28);
    frontageGlass=new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, side:THREE.DoubleSide, fog:true,
      uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        roomReflection:{value:interior}, terraceReflection:{value:terraceProbe},
        reflectionGain:{value:new THREE.Vector2(roomGlazing.gain ?? 1,terrace.gain ?? 1)},
        indoorProbeOrigin:{value:new THREE.Vector3().fromArray(roomGlazing.position)},
        outdoorProbeOrigin:{value:new THREE.Vector3().fromArray(terrace.position)},
        localOrigin:{value:a}, rightAxis:{value:x.clone().normalize()},
        roomBounds:{value:new THREE.Vector2(x.length(),z.length())},
        facadeOrigin:{value:anchor}, facadeOutward:{value:outward}, glassBakeEnabled:bakeEnabled,
        sunDir:{value:lagoon.sunDir},
      },
      vertexShader:`
        #include <common>
        #include <fog_pars_vertex>
        varying vec3 paneWorld;
        varying vec3 paneNormal;
        void main(){
          vec4 world=modelMatrix*vec4(position,1.);
          paneWorld=world.xyz;
          paneNormal=inverseTransformDirection(normalMatrix*normal,viewMatrix);
          vec4 mvPosition=viewMatrix*world;
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <fog_pars_fragment>
        varying vec3 paneWorld;
        varying vec3 paneNormal;
        uniform sampler2D roomReflection,terraceReflection;
        uniform vec2 reflectionGain;
        uniform vec2 roomBounds;
        uniform vec3 indoorProbeOrigin,outdoorProbeOrigin,localOrigin,rightAxis;
        uniform vec3 facadeOrigin,facadeOutward,sunDir;
        uniform float glassBakeEnabled;
        vec3 roomDirection(vec3 ray){
          return vec3(dot(ray,rightAxis),ray.y,dot(ray,facadeOutward));
        }
        vec3 correctedRay(vec3 ray,vec3 probe,vec3 lower,vec3 upper,float amount){
          vec3 position=clamp(roomDirection(paneWorld-localOrigin),lower+.004,upper-.004);
          vec3 direction=roomDirection(ray);
          vec3 hitSide=mix(lower,upper,step(vec3(0.),direction));
          vec3 exits=abs(hitSide-position)/max(abs(direction),vec3(.0001));
          float lengthToHit=min(exits.x,min(exits.y,exits.z));
          vec3 reprojected=normalize(paneWorld+ray*max(.09,lengthToHit)-probe);
          return normalize(mix(ray,reprojected,amount));
        }
        vec2 panoramaUV(vec3 ray){
          return vec2(.5+atan(ray.x,-ray.z)*.15915494,.5+asin(clamp(ray.y,-1.,1.))*.31830989);
        }
        float singleSurfaceReflectance(float incidentCosine,float transmittedCosine){
          const float ior=1.515;
          float rs=(incidentCosine-ior*transmittedCosine)/(incidentCosine+ior*transmittedCosine);
          float rp=(ior*incidentCosine-transmittedCosine)/(ior*incidentCosine+transmittedCosine);
          return .5*(rs*rs+rp*rp);
        }
        void main(){
          vec3 normal=normalize(paneNormal);
          vec3 view=normalize(cameraPosition-paneWorld);
          vec3 ray=reflect(-view,normal);
          float reflectedOutward=dot(ray,facadeOutward);
          vec3 indoorRay=correctedRay(ray,indoorProbeOrigin,vec3(-.24,-.035,-.16),
                                     vec3(roomBounds.x+.19,3.24,roomBounds.y+.27),.85);
          vec3 outdoorRay=correctedRay(ray,outdoorProbeOrigin,vec3(-3.3,-1.52,roomBounds.y-.44),
                                      vec3(roomBounds.x+3.1,3.35,roomBounds.y+7.15),
                                      .60*smoothstep(.045,.34,abs(ray.y)));
          vec3 indoor=texture2D(roomReflection,panoramaUV(indoorRay),.18).rgb*reflectionGain.x;
          vec3 outdoor=texture2D(terraceReflection,panoramaUV(outdoorRay),.18).rgb*reflectionGain.y;
          float viewerSide=smoothstep(-.56,.52,dot(cameraPosition-facadeOrigin,facadeOutward));
          float atFacade=smoothstep(-1.07,.48,dot(paneWorld-facadeOrigin,facadeOutward));
          float outside=mix(viewerSide,smoothstep(-.20,.46,reflectedOutward),.72*atFacade);
          float angle=clamp(abs(dot(view,normal)),0.,1.);
          float internalCosine=sqrt(1.-(1.-angle*angle)/(1.515*1.515));
          float surfaceFresnel=singleSurfaceReflectance(angle,internalCosine);
          float fresnel=2.*surfaceFresnel/(1.+surfaceFresnel);
          float absorption=1.-exp(-.031/internalCosine);
          float reflectedWeight=glassBakeEnabled*fresnel;
          float absorbedWeight=absorption*(1.-reflectedWeight);
          float opacity=reflectedWeight+absorbedWeight;
          vec3 reflection=mix(indoor,outdoor,outside);
          reflection+=.14*vec3(1.,.95,.83)*pow(max(dot(ray,sunDir),0.),138.);
          vec3 tint=vec3(.25,.34,.31)*absorbedWeight;
          gl_FragColor=vec4((reflectedWeight*reflection+tint)/opacity,opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
  }
  x.multiplyScalar(1/x.lengthSq());
  z.multiplyScalar(1/z.lengthSq());
  root.traverse(object=>{
    if (!object.isMesh) return;
    const name=object.name.toLowerCase().replaceAll('_',' ');
    const bedroomJoinery=['r03 bedroom vanity','r03 window alcove','r03 dressing joinery'].some(prefix=>name.startsWith(prefix));
    if (['bay blind','bay blind binding'].includes(object.material.name)) {
      object.material=interiorNeutralFill(object.material,.76,1.86);
    } else if (bedroomJoinery && ['cabin trim','cabin shade','window bay trim','window bay whitewash','bedroom window linen'].includes(object.material.name)) {
      object.material=interiorNeutralFill(object.material,.90,1.12);
    } else if (object.material.name==='window bay frame') {
      object.material=interiorNeutralFill(object.material,.67);
    } else if (object.material.name.startsWith('R03 restored trunk canvas and leather') || object.material.name==='trunk canvas') {
      object.material=interiorNeutralFill(object.material,.10,1.32,{upFacingNeutrality:.79,upFacingGain:1.025});
    } else if (['bed pillow cotton','bed pillow hem'].includes(object.material.name)) {
      object.material=interiorNeutralFill(object.material,.73,1.,{fabricContact:object.geometry.hasAttribute('_fabric_ao')});
    } else if (['bedroom rafter','oiled fan timber','skylight fan wood','window bay trim','vanity mirror timber','dressing louver',
         'bedside ceramic','bedside lamp shade','bedside basket','bed frame timber'].includes(object.material.name)) {
      object.material=interiorNeutralFill(object.material,.63);
    } else if (object.material.name==='R03 corrected window seat fabric') {
      object.material=interiorNeutralFill(object.material,.52);
    }
    if (tableReflection && (object.material.name==='lounge table glass' || object.material.name==='lounge bowl glaze')) {
      const material=object.material.clone();
      const gain=(object.material.name==='lounge table glass'?.75:.38)*(table.gain ?? 1);
      material.envMap=tableReflection;
      material.envMapRotation.y=Math.PI/2;
      material.envMapIntensity=gain*bakeEnabled.value;
      bakedReflectionMaterials.push({material,gain});
      object.material=material;
    }
    if (glassReflection && name.startsWith('r03 bedside fixtures') && object.material.name==='reading nickel') {
      const metal=object.material.clone();
      metal.color.multiplyScalar(1.26);
      metal.metalness=.54;
      metal.roughness=.34;
      const gain=.52*(surface.bake.roomProbe.gain ?? 1);
      metal.envMap=glassReflection;
      metal.envMapRotation.y=Math.PI/2;
      metal.envMapIntensity=gain*bakeEnabled.value;
      bakedReflectionMaterials.push({material:metal,gain});
      object.material=metal;
    }
    const mirrorIndex=name.startsWith('r03 dressing joinery')?1:0;
    if (object.material.name==='vanity mirror' && mirrorTextures[mirrorIndex]) {
      object.material=roomMirrorMaterial(object.material,mirrorTextures[mirrorIndex],mirrors[mirrorIndex]);
    } else if (glassReflection && object.material.name==='vanity mirror') {
      const mirror=object.material.clone();
      mirror.envMap=glassReflection;
      mirror.envMapRotation.y=Math.PI/2;
      mirror.envMapIntensity=1.15*bakeEnabled.value;
      bakedReflectionMaterials.push({material:mirror,gain:1.15});
      object.material=mirror;
    }
    for (let owner=object;owner && owner!==root;owner=owner.parent) {
      const label=owner.name.toLowerCase().replaceAll('_',' ');
      if (furnitureTexture && object.geometry.hasAttribute('uv1') && furnitureOwners.has(label)) {
        object.material=envelopeMaterial(object.material,furnitureTexture,furniture.irradianceScale,a,x,
          {furniture:true,areaBaked:furniture.areaBaked,exteriorOnly:surface.exteriorOnly});
        return;
      }
      if (label.startsWith('realism whitewashed timber bed') || label.startsWith('realism recessed lounge seating')) {
        object.material=interiorNeutralFill(object.material,label.includes('bed') ? .73 : .35);
        break;
      }
    }
    if (envelopeTexture && name.startsWith('r03 indoor envelope') && object.geometry.hasAttribute('uv1')) {
      const pocket=name.startsWith('r03 indoor envelope dressing pocket');
      object.material=envelopeMaterial(object.material,envelopeTexture,envelope.irradianceScale,a,x,
        {pocket,areaBaked:envelope.areaBaked || (pocket && envelope.dressingAreaBaked),exteriorOnly:surface.exteriorOnly});
      envelopeBakeReady=true;
      return;
    }
    if (frontageGlass && name.startsWith('r03 waterside frontage') && /glass/.test(name)) {
      object.material=frontageGlass;
      frontageReflectionReady=true;
      return;
    }
    const roomPane=name.startsWith('r03 water retreat') && /glass/.test(name);
    const vanityPane=name.startsWith('r03 bedroom vanity back') && object.material.name==='glass';
    if (glassReflection && (roomPane || vanityPane)) {
      const glass=object.material.clone();
      glass.color.setHex(0xc4d7d5);
      glass.envMap=glassReflection;
      glass.envMapRotation.y=Math.PI/2;
      const gain=.61*(surface.bake.roomProbe.gain ?? 1);
      bakedReflectionMaterials.push({material:glass,gain});
      glass.envMapIntensity=gain*bakeEnabled.value;
      glass.customProgramCacheKey=()=> 'r03-thin-glazing';
      glass.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
          float viewCosine=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
          float paneReflection=.04+.96*pow(1.-viewCosine,5.);
          diffuseColor.a=.055+.69*paneReflection;`);
      };
      object.material=glass;
      return;
    }
    if (!/^r03 indoor (floor|rug)/.test(name)) return;
    const material=object.material.clone();
    material.customProgramCacheKey=()=> `r03-room-irradiance-ao-${surface.exteriorOnly}`;
    material.onBeforeCompile=shader=>{
      shader.uniforms.roomBake={value:texture};
      shader.uniforms.roomOrigin={value:a};
      shader.uniforms.roomX={value:x};
      shader.uniforms.roomZ={value:z};
      shader.uniforms.roomGain={value:surface.bake.irradianceScale};
      shader.uniforms.roomBakeEnabled=bakeEnabled;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 roomWorld;')
        .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nroomWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 roomWorld;
        uniform sampler2D roomBake;
        uniform vec3 roomOrigin,roomX,roomZ;
        uniform float roomGain,roomBakeEnabled;
        ${loungeZoneGLSL}`)
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
          vec3 roomLocal=roomWorld-roomOrigin;
          vec2 roomUv=clamp(vec2(dot(roomLocal,roomX),dot(roomLocal,roomZ)),.001,.999);
          vec4 baked=texture2D(roomBake,roomUv);
          vec3 originalIndirect=reflectedLight.indirectDiffuse;
          vec3 sceneBounce=baked.rgb*roomGain;
          float lounge=loungeShare(roomWorld,roomOrigin,roomX);
          vec3 materialColor=max(diffuseColor.rgb,vec3(.005));
          vec3 environmentFill=originalIndirect/materialColor;
          float fillLuminance=dot(environmentFill,vec3(.2126,.7152,.0722));
          vec3 bedroomFill=mix(environmentFill,fillLuminance*vec3(.90,1.,1.18),.84);
          float ambientWeight=mix(mix(.26,.46,baked.a),mix(.29,.59,baked.a),lounge);
          vec3 fill=mix(materialColor*bedroomFill,originalIndirect,lounge);
          vec3 shaded=${surface.exteriorOnly?'diffuseColor.rgb*sceneBounce*1.9*mix(.76,1.,baked.a)':
            'fill*ambientWeight+diffuseColor.rgb*sceneBounce*mix(.73,.58,lounge)'};
          reflectedLight.indirectDiffuse=mix(originalIndirect,shaded,roomBakeEnabled);`);
      if (surface.bake.floorAreaBaked) maskBakedAreaLights(shader);
    };
    object.material=material;
    roomBakeReady=true;
  });
}

function addRoomShadowSource(source,rangeSquared,settings) {
  source.castShadow=true;
  source.shadow.mapSize.set(settings.size,settings.size);
  source.shadow.camera.near=settings.near;
  source.shadow.bias=settings.bias;
  source.shadow.normalBias=settings.normalBias;
  source.shadow.radius=settings.radius;
  source.shadow.autoUpdate=false;
  source.shadow.needsUpdate=true;
  scene.add(source,source.target);
  roomShadowSources.push({source,rangeSquared,hadAvatar:false});
}

async function installRoomLights(surface) {
  if (surface?.exteriorOnly) return;
  if (surface?.roomSources?.length) {
    const {RectAreaLightUniformsLib}=await import('./runtime/vendor/utils/RectAreaLightUniformsLib.js');
    RectAreaLightUniformsLib.init();
    for (const fixture of surface.roomSources) {
      const color=new THREE.Color().setRGB(...fixture.color);
      if (fixture.kind==='spot') {
        const light=new THREE.SpotLight(color,fixture.intensity,fixture.distance,fixture.angle,fixture.penumbra,2);
        light.name=`R03 ${fixture.label}`;
        light.position.fromArray(fixture.position);
        light.target.position.fromArray(fixture.target);
        addRoomShadowSource(light,fixture.distance**2,{size:512,near:.035,bias:-.00010,normalBias:.002,radius:7.2});
        continue;
      }
      const light=new THREE.RectAreaLight(color,fixture.intensity,fixture.width,fixture.height);
      light.name=`R03 ${fixture.label}`;
      light.position.fromArray(fixture.position);
      if (fixture.up) light.up.fromArray(fixture.up).normalize();
      light.lookAt(new THREE.Vector3().fromArray(fixture.target));
      scene.add(light);
    }
  } else {
    const lounge=new THREE.PointLight(0xf3f3e7,5.2,8.5,2);
    lounge.position.fromArray(data.hero.living);
    lounge.position.y+=2.7;
    scene.add(lounge);
    const bounce=new THREE.PointLight(0xffefe0,surface?.bedroomFill?17:8.9,8,2);
    bounce.position.fromArray(surface?.bedroomFill ?? data.hero.bedroom);
    if (!surface?.bedroomFill) bounce.position.y+=1.58;
    scene.add(bounce);
  }
  // The calibrated sun already reaches the bedroom through its physical roof opening.
  if (!surface?.daylight) installSkylightBeam(surface);
}

function installSkylightBeam(surface) {
  if (!surface?.skylight) return;
  const {aperture,ray,illuminance}=surface.skylight;
  const corners=aperture.map(p=>new THREE.Vector3().fromArray(p));
  const center=corners.reduce((sum,corner)=>sum.add(corner),new THREE.Vector3()).multiplyScalar(.25);
  const direction=new THREE.Vector3().fromArray(ray).normalize();
  // A narrow cone viewed from a distant source approximates parallel sunlight.
  const distance=45;
  const source=new THREE.SpotLight(0xfff0d1,illuminance,0,.077,0,0);
  source.name='R03 skylight direct';
  source.position.copy(center).addScaledVector(direction,-distance);
  source.target.position.copy(center).addScaledVector(direction,(center.y-data.height-.8)/-direction.y);
  source.updateMatrixWorld();
  source.target.updateMatrixWorld();
  source.shadow.camera.far=distance+12;
  source.shadow.camera.near=distance-3;
  source.shadow.updateMatrices(source);
  const polygon=corners.map(corner=>corner.clone().applyMatrix4(source.shadow.matrix));
  const orientation=Math.sign(polygon.reduce((sum,p,i)=>{
    const next=polygon[(i+1)%polygon.length];
    return sum+p.x*next.y-next.x*p.y;
  },0));
  const edges=polygon.map((p,i)=>{
    const next=polygon[(i+1)%polygon.length];
    const normal=new THREE.Vector2(p.y-next.y,next.x-p.x).normalize().multiplyScalar(orientation);
    return [normal.x,normal.y,-p.x*normal.x-p.y*normal.y];
  });
  const size=256;
  const pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const u=(x+.5)/size,v=(y+.5)/size;
      let edge=Infinity;
      for (const [nx,ny,offset] of edges) edge=Math.min(edge,u*nx+v*ny+offset);
      const transmission=THREE.MathUtils.smoothstep(edge,-.012,.012);
      const index=(y*size+x)*4;
      pixels.fill(Math.round(255*transmission),index,index+3);
      pixels[index+3]=255;
    }
  }
  source.map=new THREE.DataTexture(pixels,size,size);
  source.map.minFilter=source.map.magFilter=THREE.LinearFilter;
  source.map.needsUpdate=true;
  const shadowSize=captureMode?1024:512;
  addRoomShadowSource(source,64,{size:shadowSize,near:distance-3,bias:-.00013,normalBias:.006,radius:2.7});
}


building.traverse(setEnvironmentMesh);
await installRoomLights(data.lightingSurface);
await installRoomBake(data.lightingSurface,building);
return {roomBakeReady,envelopeBakeReady,frontageReflectionReady};
}
