// Render-only regional land in the saved journey coordinate system. The registered contact mesh
// keeps sole ownership of feet, rigs, camera collisions, and the navigable route.
const CHUNK_CELLS=40;
const INNER_START=13, NEAR_END=14, BLEND_END=33;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function initialGround(source, groundVertices) {
  const n=source.size;
  return (x,z)=>{
    const u=clamp((x-source.minX)*(n-1)/source.width,0,n-1), v=clamp((z-source.minZ)*(n-1)/source.depth,0,n-1);
    const i=Math.min(n-2,Math.floor(u)), j=Math.min(n-2,Math.floor(v)), a=i+n*j;
    const fx=u-i, fz=v-j, h=k=>groundVertices[k*3+1];
    return fx+fz<=1?h(a)+(h(a+1)-h(a))*fx+(h(a+n)-h(a))*fz:
      h(a+n+1)+(h(a+n)-h(a+n+1))*(1-fx)+(h(a+1)-h(a+n+1))*(1-fz);
  };
}


const reliefLight=`
  uniform sampler2D kSurface,kAngles,kDetail,kIce,kRock; uniform vec2 kAnchor; uniform float kReach;
  uniform vec3 kSun,kSky,kLight;
  uniform float kDirect,kDay,kAir;
  vec3 khumbuLight(vec2 uv,vec3 p,vec3 surfaceNormal,float localNormal){
    vec3 data=texture2D(kSurface,uv).rgb, printData=texture2D(kDetail,uv).rgb;
    vec2 slope=(data.rg-.5)*2.;
    vec3 n=normalize(vec3(slope.x,sqrt(max(.012,1.-dot(slope,slope))),slope.y));
    vec3 hor=texture2D(kAngles,uv).rgb*1.5707963;
    float occ=(max(kSun.x,0.)*hor.r+max(-kSun.x,0.)*hor.b+abs(kSun.z)*hor.g)/max(.001,abs(kSun.x)+abs(kSun.z));
    float lit=smoothstep(occ-.032,occ+.065,asin(kSun.y))*max(0.,dot(n,kSun))*kDirect;
    float snow=smoothstep(.20,.70,data.b);
    // Keep the tonal evidence in the archived image: exposed ledges, sastrugi and
    // avalanche runnels should survive both blue shade and direct sun.
    vec3 reflectance=vec3(.044,.053,.067)+pow(max(printData,vec3(.001)),vec3(1.48))*.88;
    reflectance*=mix(vec3(.98,.92,.88),vec3(.93,1.01,1.07),snow);
    float within=1.-smoothstep(68.,235.,length(p-cameraPosition));
    if(within>.001){
      vec3 weights=pow(abs(n),vec3(3.));weights/=max(.001,dot(weights,vec3(1.)));
      // Sample on the face of the rock. A top-down mosaic has no pixels for a vertical cliff.
      vec3 q=vec3(p.x*1.12+.23*p.z,p.y*.78,p.z*.98-.18*p.x);
      vec3 rockFace=texture2D(kRock,q.yz/9.6).rgb*weights.x+texture2D(kRock,q.xz/9.6).rgb*weights.y+texture2D(kRock,q.xy/9.6).rgb*weights.z;
      vec3 iceFace=texture2D(kIce,q.yz/7.2).rgb*weights.x+texture2D(kIce,q.xz/7.2).rgb*weights.y+texture2D(kIce,q.xy/7.2).rgb*weights.z;
      float strata=clamp(1.+(dot(rockFace,vec3(.26,.53,.21))-.32)*1.70,.44,1.55);
      float frost=clamp(1.+(dot(iceFace,vec3(.26,.53,.21))-.33)*1.48,.56,1.43);
      reflectance*=mix(1.,mix(strata,frost,snow),within*.90);
    }
    vec2 skySide=kSun.xz/max(.01,length(kSun.xz));
    vec3 openingDir=normalize(vec3(skySide.x*.84,.63,skySide.y*.84));
    float sideMask=clamp(1.-.58*(max(0.,n.x)*hor.r+max(0.,-n.x)*hor.b+max(0.,n.z)*hor.g),.35,1.);
    float opening=clamp(.5+.5*dot(n,openingDir),0.,1.);
    float skyOpen=clamp(.97-dot(hor,vec3(.20,.17,.20)),.46,1.);
    vec3 ambient=vec3(.31,.42,.58)*skyOpen*(.43+.57*n.y)*kDay;
    // Skylight enters a shaded couloir from the open aspect across the valley.
    // The calibrated print carries surveyed small-scale relief, including when the sun is occluded.
    ambient*=mix(.74,1.24,opening)*sideMask;
    ambient+=vec3(.20,.23,.28)*kDay*opening*opening*sideMask;
    vec3 radiance=reflectance*(ambient+kLight*lit*2.65);
    // A steep cut cannot use the overhead satellite picture for its vertical face.
    // Project the expedition's existing photographed Khumbu ice in the face plane.
    vec3 geom=normalize(mix(n,surfaceNormal,localNormal));
    float localFace=localNormal*(1.-smoothstep(kReach+1.,kReach+10.,distance(p.xz,kAnchor)))*(1.-smoothstep(.18,.82,abs(geom.y)));
    if(localFace>.001){
      vec3 w=pow(abs(geom),vec3(3.));w/=max(.001,w.x+w.y+w.z);
      vec3 photo=texture2D(kIce,p.yz*.32).rgb*w.x+texture2D(kIce,p.xz*.32).rgb*w.y+texture2D(kIce,p.xy*.32).rgb*w.z;
      float Y=dot(photo,vec3(.26,.53,.21));
      vec3 wall=mix(vec3(Y),photo,.30)*vec3(.88,.99,1.08);
      vec3 reflected=wall*(vec3(.39,.47,.56)*kDay+max(0.,dot(geom,kSun))*kLight*kDirect*.70);
      radiance=mix(radiance,reflected,localFace*.93);
    }
    float air=clamp(1.-exp(-length(p-cameraPosition)*kAir),0.,.87);
    return mix(radiance,kSky*mix(.14,.84,kDay),air);
  }`;
function lightBindings(atm){
  const a=atm.uniforms;
  return {kSun:a.sunDir,kSky:a.horizon,kLight:a.sunlight,kDirect:a.direct,kDay:a.daylightLevel,kAir:a.airDensity};
}
export function contactBindings(T,atm){
  return {...lightBindings(atm),kSurface:{value:null},kRock:{value:null},kIce:{value:null},kAnchor:{value:new T.Vector2()},kReach:{value:13},kAngles:{value:null},kDetail:{value:null},
    kBounds:{value:new T.Vector4(0,0,1,1)},khumbuReady:{value:0},khumbuWalker:{value:new T.Vector2()}};
}
function makeLayerMaterial(T,maps,atmosphere,player,localBounds,shift,shared){
  const uniforms={...lightBindings(atmosphere),kIce:shared.kIce,kRock:shared.kRock,kReach:shared.kReach,kAnchor:player,kSurface:{value:maps.surface},kDetail:{value:maps.detail},
    kAngles:{value:maps.horizon},walkerXZ:player,localBounds:{value:localBounds},heightOffset:shift};
  return new T.ShaderMaterial({uniforms,
    vertexShader:`
      attribute float originalY; varying vec2 surfaceUV; varying vec3 point;
      uniform vec2 walkerXZ; uniform vec4 localBounds; uniform float heightOffset,kReach;
      void main(){
        vec3 p=position;p.y+=heightOffset;
        float r=distance(p.xz,walkerXZ);
        vec2 edge=min(p.xz-localBounds.xy,localBounds.zw-p.xz);
        float w=(1.-smoothstep(kReach+3.,kReach+max(7.,kReach*1.5),r))*smoothstep(0.,2.,min(edge.x,edge.y));
        p.y=mix(p.y,originalY-.035-2.4*(1.-smoothstep(kReach-1.,kReach,r)),w);
        point=p; surfaceUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 surfaceUV; varying vec3 point;
      uniform vec2 walkerXZ; uniform vec4 localBounds;
      ${reliefLight}
      void main(){
        // The survey underlay is buried below the collision surface inside the walking radius.
        // Keep it continuous across vertical faces and overhangs, even when the eye sees through a gap between contact triangles.
        gl_FragColor=vec4(khumbuLight(surfaceUV,point,vec3(0.,1.,0.),0.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
async function addLevel(T, group, level, inner, frame, heights, original, material, yieldWork) {
  const {cols,rows,minX,minZ,stepM}=level;
  if(heights.length!==rows*cols)throw Error('山脉网格尺寸不符');
  const origin=frame.sourceOrigin, scale=frame.scale;
  const containsInner=(x,z)=>inner&&x>=inner.minX&&z>=inner.minZ&&
    x+stepM<=inner.minX+(inner.cols-1)*inner.stepM&&z+stepM<=inner.minZ+(inner.rows-1)*inner.stepM;
  let triangleCount=0;
  for(let j0=0;j0<rows-1;j0+=CHUNK_CELLS)for(let i0=0;i0<cols-1;i0+=CHUNK_CELLS) {
    const w=Math.min(CHUNK_CELLS,cols-i0-1)+1,h=Math.min(CHUNK_CELLS,rows-j0-1)+1;
    const tris=[];
    for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
      if(containsInner(minX+(i0+i)*stepM,minZ+(j0+j)*stepM))continue;
      const a=j*w+i;tris.push(a,a+w,a+1,a+1,a+w,a+w+1);
    }
    if(!tris.length)continue;
    const pos=new Float32Array(w*h*3),uv=new Float32Array(w*h*2),base=new Float32Array(w*h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const c=i0+i,r=j0+j,k=j*w+i,x=minX+c*stepM,z=minZ+r*stepM;
      pos[3*k]=(x-origin.x)*scale;
      pos[3*k+1]=(heights[r*cols+c]-origin.elevationM)*scale;
      pos[3*k+2]=(z-origin.z)*scale;
      const local=original(x,z);
      base[k]=Number.isFinite(local)?local:pos[3*k+1];
      uv[k*2]=c/(cols-1);uv[k*2+1]=1-r/(rows-1);
    }
    // Each real LOD tile has a short downward side along its exposed edges. Rounding
    // two aligned height grids independently must never expose bright sky between them.
    const vPos=Array.from(pos),vUv=Array.from(uv),vBase=Array.from(base),lower=new Map();
    const skirt=k=>{
      if(lower.has(k))return lower.get(k);
      const q=vBase.length,drop=Math.max(1.15,stepM*scale*1.65);
      vPos.push(pos[3*k],pos[3*k+1]-drop,pos[3*k+2]);vUv.push(uv[k*2],uv[k*2+1]);vBase.push(base[k]-drop);
      lower.set(k,q);return q;
    };
    function edged(indices,stride=1){
      function edge(a,b){indices.push(b,a,skirt(a),b,skirt(a),skirt(b),a,b,skirt(b),a,skirt(b),skirt(a));}
      // Most tiles are ordinary rectangles; their perimeter is O(width+height),
      // not a main-thread edge hash over every triangle.
      const cut=(i,j)=>containsInner(minX+(i0+i)*stepM,minZ+(j0+j)*stepM);
      for(let i=0;i<w-1;i+=stride){const end=Math.min(i+stride,w-1);
        if(!cut(i,0))edge(end,i);if(!cut(i,h-2))edge((h-1)*w+i,(h-1)*w+end);}
      for(let j=0;j<h-1;j+=stride){const end=Math.min(j+stride,h-1);
        if(!cut(0,j))edge(j*w,end*w);if(!cut(w-2,j))edge(end*w+w-1,j*w+w-1);}
      if(inner){
        for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
          if(cut(i,j))continue;const a=j*w+i;
          if(i>0&&cut(i-1,j))edge(a,a+w);
          if(i<w-2&&cut(i+1,j))edge(a+w+1,a+1);
          if(j>0&&cut(i,j-1))edge(a+1,a);
          if(j<h-2&&cut(i,j+1))edge(a+w,a+w+1);
        }
      }
      return new T.BufferAttribute(new Uint16Array(indices),1);
    }
    const dense=edged(tris);
    let sparse=null;
    if(level.id==='fine'){
      const ix=[];for(let j=0;j<h-1;j+=2)for(let i=0;i<w-1;i+=2){
        const a=j*w+i,b=j*w+Math.min(i+2,w-1),c=Math.min(j+2,h-1)*w+i,d=c+(b-a);
        ix.push(a,c,b,b,c,d);
      }sparse=edged(ix,2);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vPos,3));g.setAttribute('uv',new T.Float32BufferAttribute(vUv,2));g.setAttribute('originalY',new T.Float32BufferAttribute(vBase,1));g.setIndex(dense);
    g.computeBoundingSphere();g.boundingSphere.radius+=15;
    const mesh=new T.Mesh(g,material);mesh.name='Khumbu '+level.id;group.add(mesh);
    if(sparse)mesh.userData.lod={dense,sparse,x:(pos[0]+pos[pos.length-3])*.5,z:(pos[2]+pos[pos.length-1])*.5};
    triangleCount+=dense.count/3;
    if(yieldWork.due())await yieldWork.turn();
  }
  return triangleCount;
}

export async function makeKhumbuMassif(T,{manifest,source,positions,contactHeight,atmosphere,shared,json,bytes,texture,alive}) {
  const config=await json('massif/massif.json?v=k6');
  const results=await Promise.all(config.levels.map(async level=>{
    const [heightBytes,surface,horizon,detail]=await Promise.all([bytes('massif/'+level.heights+'?v=k6'),
      texture('massif/'+level.surface+'?v=k6',true),texture('massif/'+level.horizon+'?v=k6',true),texture('massif/'+level.detail+'?v=k6',true)]);
    return {heights:new Uint16Array(heightBytes),surface,horizon,detail};
  }));
  if(!alive())return null;
  const group=new T.Group(),player={value:new T.Vector2()},bb=manifest.terrain.bounds;
  const bounds=new T.Vector4(bb.minX,bb.minZ,bb.maxX,bb.maxZ);
  const {sourceOrigin:o,scale}=manifest.frame,shift={value:0};
  const legacy=initialGround(source,positions);
  const original=(x,z)=>contactHeight?.((x-o.x)*scale,(z-o.z)*scale)??legacy(x,z);
  let lastTurn=performance.now();
  const yieldWork={due:()=>performance.now()-lastTurn>7,async turn(){
    // Yield to pointer/scroll input and animation; the loaded walking surface remains playable.
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    if(!alive())throw new DOMException('已离开场景','AbortError');lastTurn=performance.now();
  }};
  const registrations=[],pendingMaterials=[];
  try{
    for(const [index,level] of config.levels.entries()){
      const maps=results[index],material=makeLayerMaterial(T,maps,atmosphere,player,bounds,shift,shared);
      pendingMaterials.push(material);
      const triangles=await addLevel(T,group,level,config.levels[index-1],manifest.frame,maps.heights,original,material,yieldWork);
      registrations.push({id:level.id,stepM:level.stepM,triangles});
    }
  }catch(error){
    for(const child of group.children)child.geometry.dispose();
    for(const material of pendingMaterials)material.dispose();
    if(!alive())return null;throw error;
  }
  group.name='Khumbu registered massif';
  const top=manifest.camps.find(c=>c.kind==="summit")?.position;
  const scarps=manifest.challenges.filter(c=>c.kind==='wall'||c.kind==='ridge').map(c=>c.position);
  function update(x,z,bindings){
    bindings.kAnchor.value.set(x,z);
    if(top){const t=clamp(Math.hypot(x-top[0],z-top[2])/15,0,1);bindings.kReach.value=4.5+8.5*t*t*(3-2*t);}
    // The artist-cut ice wall and razor ridge are parts of the original triangulation.
    // Keep their *whole* escarpment in that mesh; handing off half a vertical face tears it.
    for(const c of scarps){
      const d=Math.hypot(x-c[0],z-c[2]),t=clamp((31-d)/12,0,1);
      bindings.kReach.value=Math.max(bindings.kReach.value,13.+27.*t*t*(3.-2.*t));
    }
    player.value.set(x,z);
    for(const mesh of group.children){const lod=mesh.userData.lod;if(lod){
      const d=(x-lod.x)**2+(z-lod.z)**2;
      const threshold=mesh.geometry.index===lod.dense?49:46;
      const want=d<threshold*threshold?lod.dense:lod.sparse;
      if(mesh.geometry.index!==want)mesh.geometry.setIndex(want);
    }}
    const east=o.x+x/scale,south=o.z+z/scale;
    const idx=config.levels.findIndex(l=>east>=l.minX&&south>=l.minZ&&east<=l.minX+(l.cols-1)*l.stepM&&south<=l.minZ+(l.rows-1)*l.stepM);
    if(idx<0)return;
    const l=config.levels[idx],maps=results[idx],u=(east-l.minX)/l.stepM,v=(south-l.minZ)/l.stepM;
    const i=clamp(Math.floor(u),0,l.cols-2),j=clamp(Math.floor(v),0,l.rows-2),k=i+l.cols*j,fu=u-i,fv=v-j,h=maps.heights;
    const hDEM=(1-fv)*((1-fu)*h[k]+fu*h[k+1])+fv*((1-fu)*h[k+l.cols]+fu*h[k+l.cols+1]);
    shift.value=clamp(original(east,south)-(hDEM-o.elevationM)*scale,-9,9);
    bindings.kSurface.value=maps.surface;bindings.kAngles.value=maps.horizon;bindings.kDetail.value=maps.detail;
    bindings.kBounds.value.set((l.minX-o.x)*scale,(l.minZ-o.z)*scale,(l.cols-1)*l.stepM*scale,(l.rows-1)*l.stepM*scale);
  }
  return {group,update,registrations};
}


// Keep the surveyed substrate under the feet. Over a few steps its surface light converges
// on the surrounding slopes before a narrow overlap, rather than stippling two silhouettes.
export function blendContactIntoMassif(shader,bindings){
  Object.assign(shader.uniforms,bindings);
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\nuniform float khumbuReady; uniform vec2 khumbuWalker; uniform vec4 kBounds;\n'+reliefLight)
    .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
      if(khumbuReady>.5&&distance(journeyWorld.xz,khumbuWalker)>kReach+1.)discard;`)
    .replace('#include <opaque_fragment>',`
       if(khumbuReady>.5){
         vec2 st=(journeyWorld.xz-kBounds.xy)/kBounds.zw;st.y=1.-st.y;
         vec3 face=normalize(journeyLandNormal);
         float faceBlend=(1.-smoothstep(.16,.79,abs(face.y)))*.92;
         float edgeBlend=smoothstep(kReach*.39,kReach,distance(journeyWorld.xz,khumbuWalker));
         outgoingLight=mix(outgoingLight,khumbuLight(st,journeyWorld,face,1.),max(faceBlend,edgeBlend));
       }
       #include <opaque_fragment>`);
}

// All triangles continue to exist in the original collision mesh. Only the visible
// neighbourhood submits contact triangles to the GPU. No extra position buffer is copied.
export function splitContact(T,surface){
  const group=new T.Group(),g=surface.geometry,idx=g.index.array,p=g.attributes.position.array,size=22;
  const bins=new Map();
  for(let k=0;k<idx.length;k+=3){
    const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
    const i=Math.floor((p[a]+p[b]+p[c])/(3*size)),j=Math.floor((p[a+2]+p[b+2]+p[c+2])/(3*size)),key=i+','+j;
    let bin=bins.get(key);if(!bin)bins.set(key,bin={items:[],i,j});
    bin.items.push(idx[k],idx[k+1],idx[k+2]);
  }
  for(const {items,i,j} of bins.values()){
    const geo=new T.BufferGeometry();for(const [key,a] of Object.entries(g.attributes))geo.setAttribute(key,a);
    geo.setIndex(new T.BufferAttribute(new Uint32Array(items),1));
    const box=new T.Box3(),v=new T.Vector3();
    for(const k of items)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,k));
    geo.boundingBox=box;geo.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(geo,surface.material);m.receiveShadow=true;m.userData.bin=box;group.add(m);
  }
  function update(x,z,on,reach){
    group.visible=on;surface.visible=!on;
    if(on)for(const m of group.children){
      const b=m.userData.bin,dx=Math.max(0,b.min.x-x,x-b.max.x),dz=Math.max(0,b.min.z-z,z-b.max.z);
      m.visible=dx*dx+dz*dz<(reach+1.7)*(reach+1.7);
    }
  }
  group.name='Foot contact tiles';group.visible=false;return {group,update};
}
