const CAMP_MORAINE=`float sampledMoraineRecord(vec2 grid,float bandH,vec2 offset){
 float row=floor(clamp(grid.y,0.,bandH*4.-.001)/bandH);
 vec2 coord=offset+vec2(grid.x,grid.y-row*bandH);
 vec2 uv=coord/vec2(1536.,1240.);uv.y=1.-uv.y;
 vec2 dx=dFdx(grid)*vec2(1./1536.,-1./1240.),dy=dFdy(grid)*vec2(1./1536.,-1./1240.);
 vec4 texel=textureGrad(khGroundView,uv,dx,dy);
 float q=row<.5?texel.r:(row<1.5?texel.g:(row<2.5?texel.b:texel.a));
 return (q*255.-2.)*(3./248.)-1.5;
}
float campMoraineDetail(vec3 world,float d){
 if(khGroundPhotoAmount<=.001||d>3200.||world.y>6150.)return 0.;
 vec2 inBroad=(world.xz-vec2(-5640.,-1180.))*.25;
 float edge=4.*min(min(inBroad.x,846.-inBroad.x),min(inBroad.y,616.-inBroad.y));
 if(edge<0.)return 0.;
 float broad=sampledMoraineRecord(inBroad,154.,vec2(654.,1080.));
 float gain=smoothstep(12.,145.,edge)*(1.-smoothstep(5680.,6150.,world.y))*(1.-smoothstep(2100.,3200.,d));
 vec2 u=(world.xz-vec2(-4336.,-342.))/vec2(1.5,832./556.);
 float fineEdge=1.5*min(min(u.x,576.-u.x),min(u.y,556.-u.y));
 float rough=broad*1.08;
 if(fineEdge>0.) {
   float local=sampledMoraineRecord(u,139.,vec2(654.,929.));
   float detail=smoothstep(4.,100.,fineEdge)*(1.-smoothstep(550.,950.,d));
   rough=mix(rough,local*1.05+broad*.15,detail);
 }
 return rough*gain*smoothstep(8.,53.,d)*khGroundPhotoAmount;
}
`;
const KHUMBU_SURVEY=`
#define KHUMBU_CAMERA_COVERAGE
float khRegisteredGroundWeight;
uniform sampler2D khGroundView;uniform float khGroundPhotoAmount;
${CAMP_MORAINE}
vec3 khMoraineNormal;float khMoraineWeight;
vec3 readKhumbuValleyFloor(vec3 world,vec3 base){
 khMoraineWeight=0.;khMoraineNormal=vec3(0.,1.,0.);
 if(khGroundPhotoAmount<=.001)return base;
 vec2 area=(world.xz-vec2(-4320.,-600.))/vec2(1280.,960.);
 float edge=min(min(area.x,1.-area.x)*1280.,min(area.y,1.-area.y)*960.);
 float d=distance(cameraPosition,world);
 if(edge<=0.||d<42.||d>2400.)return base;
 vec2 px=vec2(area.x*640.,756.+area.y*480.);
 vec4 signalGround=texture2D(khGroundView,vec2(px.x/1536.,1.-px.y/1240.));
 float strength=khGroundPhotoAmount*smoothstep(6.,125.,edge)*smoothstep(42.,118.,d)*(1.-smoothstep(1450.,2400.,d));
 float dirtyIce=clamp((255.*signalGround.a-128.)/127.,0.,1.);
 vec2 grad=tan(clamp((signalGround.rg*255.-128.)/125.,-1.,1.)*1.31);
 khMoraineNormal=normalize(vec3(-grad.x,1.,-grad.y));khMoraineWeight=strength;
 vec3 chroma=mix(vec3(1.024,1.,.960),vec3(.97,1.,1.034),dirtyIce);
 vec3 visibleMaterial=pow(clamp(signalGround.b*chroma,vec3(.035),vec3(.98)),vec3(2.2));
 return mix(base,visibleMaterial,strength*.93);
}
// A separately depth-registered lower wall and debris band from the original ground camera.
vec4 readKhumbuToe(vec3 world,vec3 terrainNormal){
 if(khGroundPhotoAmount<.001||world.y>5970.||world.y<5290.)return vec4(0.);
 vec3 delta=world-vec3(-6481.79349572,5151.48574775,3184.51590271);
 float depth=dot(delta,vec3(.84037336,.13868536,-.52396469));
 if(depth<1250.||depth>13000.)return vec4(0.);
 vec2 px=vec2(420.,315.)+863.38461640*vec2(dot(delta,vec3(.53018189,-.00949901,.84783072)),-dot(delta,vec3(-.11260456,.99029094,.08151119)))/depth;
 vec2 b=(px-vec2(104.,350.))/vec2(366.,80.);
 float edge=min(min(b.x,1.-b.x),min(b.y,1.-b.y));
 if(edge<=0.)return vec4(0.);
 vec2 uv=(vec2(654.,756.)+b*vec2(616.,157.))/vec2(1536.,1240.);uv.y=1.-uv.y;
 vec4 record=texture2D(khGroundView,uv);
 float seen=record.r*65280.+record.g*255.,gap=abs(seen-depth);
 float incidence=dot(normalize(terrainNormal),-normalize(delta));
 float depthMargin=max(14.,depth*.0045);
 float strength=khGroundPhotoAmount*(1.-smoothstep(depthMargin,depthMargin+max(25.,depth*.008),gap))*record.a;
 strength*=smoothstep(.001,.04,edge)*smoothstep(.05,.25,incidence)*smoothstep(5290.,5390.,world.y)*smoothstep(420.,880.,distance(world,cameraPosition))*(1.-smoothstep(5540.,5790.,world.y));
 vec3 dry=mix(vec3(1.049,.993,.937),vec3(.966,1.,1.032),smoothstep(.36,.70,record.b));
 return vec4(pow(clamp(dry*record.b,vec3(.05),vec3(.98)),vec3(2.2)),strength);
}
vec4 readKhumbuWall(vec3 world,vec3 terrainNormal){
 vec3 delta=world-vec3(-6481.79349572,5151.48574775,3184.51590271);float depth=dot(delta,vec3(0.84037336,0.13868536,-0.52396469));
 if(depth<350. ||depth>18500.)return vec4(0.);
 vec2 photoPos=vec2(420.,315.)+863.38461640*vec2(dot(delta,vec3(0.53018189,-0.00949901,0.84783072)),-dot(delta,vec3(-0.11260456,0.99029094,0.08151119)))/depth;
 vec2 roi=(photoPos-vec2(102.,178.))/vec2(520.,255.);
 float edge=min(min(roi.x,1.-roi.x),min(roi.y,1.-roi.y));
 if(edge<=.001)return vec4(0.);
 vec4 field=texture2D(khGroundView,vec2(roi.x,1.-roi.y*(752./1240.)));
 float archived=field.r*65280.+field.g*255.;
 float deltaM=abs(archived-depth);
 float given=max(12.,depth*.0026);
 float within=(1.-smoothstep(given,given+max(19.,depth*.0056),deltaM))*smoothstep(4.,40.,archived);
 float facing=dot(normalize(terrainNormal),-normalize(delta));
 float strength=khGroundPhotoAmount*within*smoothstep(.08,.38,facing)*smoothstep(.0,.040,edge);
 strength*=smoothstep(5520.,5700.,world.y)*field.a;
 // The earlier registered Cwm ground and the independently observed south/summit faces retain their own observations.
 float cwmWeight=length(max(max(vec2(-120.,1400.)-world.xz,world.xz-vec2(4850.,4750.)),vec2(0.)));
 float crownWeight=length(max(max(vec2(2200.,650.)-world.xz,world.xz-vec2(4790.,3240.)),vec2(0.)));
 strength*=smoothstep(70.,510.,min(cwmWeight,crownWeight));
 // Albedo from the measured lines of rock and snow. Original sunlight is removed at broad scales during baking.
 float snow=smoothstep(.30,.77,field.b);
 vec3 intrinsic=field.b*mix(vec3(1.046,.991,.953),vec3(.982,1.,1.022),snow);
 return vec4(pow(clamp(intrinsic,vec3(.036),vec3(.987)),vec3(2.2)),strength);
}`;
/** A geotagged ground view contributes reflectance only to the terrain that the archived camera could see. */
export function createKhumbuFaces({T,terrain,signal,loadTexture,invalidate=()=>{}}){
 const c=new AbortController(),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const flat=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);flat.needsUpdate=true;
 const records={value:flat},amount={value:0};
 const unique=new Set();let ready=false,started=false,disposed=false,arrivedAt=0,issue=null,atlas=null;
 const candidates=new Set();
 terrain.mesh.parent.traverse(o=>{const materials=Array.isArray(o.material)?o.material:[o.material];for(const material of materials)if(material)candidates.add(material);});
 for(const m of candidates){
   if(['South Col 4m mantle','South Col walking surface'].includes(m?.name)&&!unique.has(m)){
     unique.add(m);const orig=m.onBeforeCompile,oldKey=m.customProgramCacheKey();
     m.customProgramCacheKey=()=>oldKey+':lower-moraine';
     m.onBeforeCompile=function(sh,renderer){
       orig.call(this,sh,renderer);Object.assign(sh.uniforms,{khGroundView:records,khGroundPhotoAmount:amount});
       sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D khGroundView;uniform float khGroundPhotoAmount;\n'+CAMP_MORAINE)
        .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.rgb*=exp2(campMoraineDetail(zoneWorld,distance(zoneWorld,cameraPosition)));');
     };m.needsUpdate=true;continue;
   }
   if(!['fine','middle','west'].includes(m?.userData?.khumbuSurveyLevel)||unique.has(m))continue;unique.add(m);
   const earlier=m.onBeforeCompile,before=m.customProgramCacheKey.bind(m),cache=before();
   m.customProgramCacheKey=()=>cache+':registered-khumbu-rock-1';
   m.onBeforeCompile=function(shader,renderer){
      earlier.call(this,shader,renderer);
      shader.uniforms.khGroundView=records;shader.uniforms.khGroundPhotoAmount=amount;
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+KHUMBU_SURVEY)
       .replace('float L=dot(cwmPhoto.rgb',`khRegisteredGroundWeight=0.;if(khGroundPhotoAmount>.001){
          vec4 archived=readKhumbuWall(cwmWorld,cwmSmoothWorldNormal);khRegisteredGroundWeight=archived.a;
          cwmPhoto.rgb=mix(cwmPhoto.rgb,archived.rgb,archived.a*.94);
        }
        float L=dot(cwmPhoto.rgb`)
       .replace('diffuseColor.rgb*=cwmSubstrate;', 'cwmSubstrate=readKhumbuValleyFloor(cwmWorld,cwmSubstrate);vec4 khToe=readKhumbuToe(cwmWorld,cwmSmoothWorldNormal);khRegisteredGroundWeight=max(khRegisteredGroundWeight,khToe.a);cwmSubstrate=mix(cwmSubstrate,khToe.rgb,khToe.a*.84)*exp2(campMoraineDetail(cwmWorld,distance(cwmWorld,cameraPosition)));diffuseColor.rgb*=cwmSubstrate;')
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          if(khMoraineWeight>.001)normal=normalize(mix(normal,normalize(mat3(viewMatrix)*khMoraineNormal),khMoraineWeight*.92));`);
   };m.needsUpdate=true;
 }
 async function start(){
  started=true;
  try{const t=await loadTexture(T,new URL('./khumbu-historical-faces.webp?build=khumbu-field-30',import.meta.url),c.signal);
   if(disposed){t.image?.close?.();t.dispose();return;}
   t.colorSpace=T.NoColorSpace;t.needsUpdate=true;atlas=t;records.value=t;ready=true;arrivedAt=performance.now();invalidate();
  }catch(e){if(!disposed)issue=String(e.message||e);}
 }
 function update({position,zoom,eligible,still,now=performance.now()}){
   if(disposed)return;
   if(!started&&eligible&&Math.hypot(position[0]+3920,position[2]-45)<9200&&zoom<15000)start();
   if(ready){if(still)arrivedAt=Math.min(arrivedAt,now-1250);const t=still?1:Math.max(0,Math.min(1,(now-arrivedAt)/1200)),far=Math.max(0,Math.min(1,(25000-zoom)/13000));amount.value=t*t*(3-2*t)*far;}
 }
 return {update,stats(){return {ready,started,issue,blend:amount.value,materials:unique.size};},
  dispose(){disposed=true;abort();signal?.removeEventListener('abort',abort);if(atlas){atlas.image?.close?.();atlas.dispose();}flat.dispose();unique.clear();}};
}
