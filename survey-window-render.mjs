// A survey window inherits the same geographic material as every underlying triangle.
// Real near-surface observations are a second, gently fading pass; no extra samplers
// are combined into the native 16-unit Cwm program.
function detailPass(T,material,focus){
  const previous=material.onBeforeCompile,oldKey=material.customProgramCacheKey();
  material.transparent=true;
  material.depthWrite=false;
  material.polygonOffset=true;
  material.polygonOffsetFactor=-1.5;material.polygonOffsetUnits=-2;
  material.customProgramCacheKey=()=>oldKey+':survey-observation-blend-1';
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.nearObservationFocus=focus;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 nearObservationFocus;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
      vec2 toPlayer=zoneWorld.xz-nearObservationFocus.xy;
      float detailRadius=1.-smoothstep(43.,131.,length(toPlayer));
      vec2 cwmLine=vec2(1506.239,1119.549),offset=zoneWorld.xz-vec2(891.729,2069.663);
      float t=clamp(dot(offset,cwmLine)/dot(cwmLine,cwmLine),0.,1.);
      float beyondCwm=smoothstep(105.,215.,length(offset-t*cwmLine));
      gl_FragColor.a*=detailRadius*beyondCwm*nearObservationFocus.z;`);
  };
  material.needsUpdate=true;
}
function referenceCopy(T,scene,source,terrain,materialFor,cut,offsetUnits){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',source.geometry.attributes.position);
  if(source.geometry.attributes.normal)geometry.setAttribute('normal',source.geometry.attributes.normal);
  const shell=new T.Mesh(geometry,[]);shell.name=source.name+' · surveyed appearance';
  shell.receiveShadow=true;shell.frustumCulled=false;scene.add(shell);
  let mats=new Map(),mixedIndex=null;
  function material(id){
    if(!mats.has(id))mats.set(id,materialFor(id,cut,offsetUnits));
    return mats.get(id);
  }
  function refresh(bounds){
    if(geometry.attributes.normal!==source.geometry.attributes.normal)geometry.setAttribute('normal',source.geometry.attributes.normal);
    const index=source.geometry.index.array,pt=source.geometry.attributes.position.array;
    geometry.clearGroups();
    const nx=bounds.minX,nz=bounds.minZ,mx=bounds.maxX,mz=bounds.maxZ;
    const id=terrain.levelAt((nx+mx)*.5,(nz+mz)*.5);
    if([[nx,nz],[nx,mz],[mx,nz],[mx,mz]].every(q=>terrain.levelAt(q[0],q[1])===id)){
      geometry.setIndex(source.geometry.index);shell.material=material(id);return;
    }
    // A window can cross the old measured Cwm boundary; each cell then uses its map.
    const groups=new Map();
    for(let k=0;k<index.length;k+=3){
      const a=index[k]*3,b=index[k+1]*3,c=index[k+2]*3;
      const which=terrain.levelAt((pt[a]+pt[b]+pt[c])/3,(pt[a+2]+pt[b+2]+pt[c+2])/3);
      if(!groups.has(which))groups.set(which,[]);
      groups.get(which).push(index[k],index[k+1],index[k+2]);
    }
    if(!mixedIndex||mixedIndex.count<index.length)mixedIndex=new T.BufferAttribute(new Uint32Array(index.length),1).setUsage(T.DynamicDrawUsage);
    const sorted=mixedIndex.array;let start=0,sub=0;
    shell.material=[];
    for(const [which,list] of groups){
      shell.material.push(material(which));sorted.set(list,start);geometry.addGroup(start,list.length,sub++);
      start+=list.length;
    }
    mixedIndex.needsUpdate=true;geometry.setIndex(mixedIndex);
  }
  return {shell,refresh,dispose(){scene.remove(shell);geometry.dispose();mats.clear();}};
}
export function makeSurveyWindowRender(T,scene,terrain,mats,ring,outerSeal){
  const focus={value:new T.Vector4()},footCut={value:new T.Vector4()},noCut={value:new T.Vector4()};
  detailPass(T,mats.ring,focus);detailPass(T,mats.foot,focus);
  const styleCache=new WeakMap();
  const factory=(id,cut,units)=>{
    let byLevel=styleCache.get(cut);if(!byLevel){byLevel=new Map();styleCache.set(cut,byLevel);}
    const k=id+':'+units;if(!byLevel.has(k))byLevel.set(k,terrain.referenceMaterial(id,cut,units));
    return byLevel.get(k);
  };
  const medium=referenceCopy(T,scene,ring,terrain,factory,footCut,-1);
  const perimeter=referenceCopy(T,scene,outerSeal,terrain,factory,footCut,-1);
  outerSeal.visible=false;
  ring.renderOrder=-1;
  let boots=null,hem=null,contact=null,lastX=NaN,lastZ=NaN,lastBootIndex=null,fieldX=NaN,fieldZ=NaN;
  function bind(c){
    contact=c;
    boots=referenceCopy(T,scene,c.mesh,terrain,factory,noCut,-2);
    hem=referenceCopy(T,scene,c.seal,terrain,factory,noCut,-2);
    c.setGroundAppearance(area=>factory(terrain.levelAt((area.minX+area.maxX)*.5,(area.minZ+area.maxZ)*.5),noCut,-2));
    c.mesh.renderOrder=-1;c.seal.renderOrder=-1;
  }
  function update(patch,x,z,zoom,active,bounds,useBootCut=true){
    const view=Math.max(0,Math.min(1,(zoom-60)/270));
    const blend=1-view*view*(3-2*view);
    focus.value.set(x,z,blend,0);
    if(useBootCut){
      footCut.value.set(patch.minX+1.6,patch.minZ+1.6,patch.maxX-1.6,patch.maxZ-1.6);
    }else{
      footCut.value.set(0,0,0,0);
    }
    const dx=1506.239,dz=1119.549,px=x-891.729,pz=z-2069.663,t=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz)));
    const away=Math.hypot(px-t*dx,pz-t*dz);
    medium.shell.visible=perimeter.shell.visible=active;
    if(active&&(fieldX!==bounds.minX||fieldZ!==bounds.minZ)){
      medium.refresh(bounds);perimeter.refresh(bounds);fieldX=bounds.minX;fieldZ=bounds.minZ;
    }
    // Detail pass alpha smoothly reaches zero via beyondCwm=smoothstep(105,215,away); only cull strictly below 95m where alpha is already 0.
    ring.visible=active&&blend>.0001&&away>95;outerSeal.visible=false;
    if(!boots)return;
    if(useBootCut&&(lastX!==patch.minX||lastZ!==patch.minZ||lastBootIndex!==contact.mesh.geometry.index)){
      boots.refresh(patch);hem.refresh(patch);lastX=patch.minX;lastZ=patch.minZ;lastBootIndex=contact.mesh.geometry.index;
    }
    const detailed=useBootCut&&blend>.0001&&away>95;
    contact.mesh.visible=contact.seal.visible=detailed;
    boots.shell.visible=hem.shell.visible=useBootCut;
  }
  function setSuspended(flag){
    if(flag){
      medium.shell.visible=perimeter.shell.visible=false;
      ring.visible=outerSeal.visible=false;
      if(boots)boots.shell.visible=hem.shell.visible=false;
      if(contact)contact.mesh.visible=contact.seal.visible=false;
    }
  }
  return {bind,update,setSuspended,dispose(){medium.dispose();perimeter.dispose();boots?.dispose();hem?.dispose();}};
}
