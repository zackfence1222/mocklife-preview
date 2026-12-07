// Authored game appearance, not measured clothing or certified outdoor hardware.
// The renderer passes its Three instance: this module never loads another vendor.
import {ITEMS, PRESETS, SLOTS} from './equipment.mjs?build=everest-interaction-20261109-f4';

import {fitAlpineSafetyKit,readKitAnchors,setKitLamp} from './alpine-safety-kit.mjs?build=khumbu-field-30';
import {fitBootSections,wearFittedBoots} from './equipment-footwear.mjs?build=khumbu-field-30';

export const APPEARANCE_VERSION = 'expedition-appearance-2';
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
export const APPEARANCE_ITEMS = freeze({
  'light-shell': {slot:'shell', color:'#627a73', padding:-.004, quilting:0, collar:.032},
  'storm-shell': {slot:'shell', color:'#a34232', padding:.009, quilting:0, collar:.052},
  'expedition-shell': {slot:'shell', color:'#314d62', padding:.034, quilting:.006, collar:.084},
  'snow-soles': {slot:'footwear', color:'#b59c54', padding:0, teeth:0, sole:.012},
  'light-traction': {slot:'footwear', color:'#747a67', padding:0, teeth:6, sole:.009},
  'technical-crampons': {slot:'footwear', color:'#b68a36', padding:0, teeth:12, sole:.018},
  'dexterity-gloves': {slot:'gloves', color:'#353e3d', padding:-.002, cuff:.016},
  'insulated-gloves': {slot:'gloves', color:'#59636a', padding:.008, cuff:.029},
  'expedition-mitts': {slot:'gloves', color:'#8d6542', padding:.019, cuff:.045},
  'compact-axe': {slot:'iceTool', color:'#899a8a', length:.43, bend:.025, pick:.13},
  'basic-axe': {slot:'iceTool', color:'#9b6551', length:.57, bend:.014, pick:.16},
  'technical-axe': {slot:'iceTool', color:'#b79b58', length:.49, bend:.095, pick:.21},
  'compact-oxygen': {slot:'oxygen', color:'#a6b5ac', count:1, radius:.037, length:.27},
  'standard-oxygen': {slot:'oxygen', color:'#8799a5', count:1, radius:.047, length:.36},
  'reserve-oxygen': {slot:'oxygen', color:'#a79e77', count:2, radius:.041, length:.34},
});

export function resolveAppearance(loadout) {
  if (loadout == null) return null;
  const source = typeof loadout === 'string' ? PRESETS[loadout]?.slots : loadout.slots;
  if (!source || typeof source !== 'object') throw new TypeError('试穿需要完整的装备槽位。');
  const slots = {};
  for (const {id} of SLOTS) {
    const itemId = source[id], entry = APPEARANCE_ITEMS[itemId];
    if (!entry || entry.slot !== id || ITEMS[itemId]?.slotId !== id) throw new TypeError(`尚无${id}所选装备的外观。`);
    slots[id] = itemId;
  }
  return freeze({version:APPEARANCE_VERSION, slots, key:SLOTS.map(s=>slots[s.id]).join('|')});
}

const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function objectSvg(id) {
  const d=APPEARANCE_ITEMS[id], c=d.color;
  if (d.slot==='shell') {
    const thick=Math.round(d.padding*130), hem=66+thick;
    return `<path d="M29 21 17 26 8 55 21 60 29 42 29 ${hem} 67 ${hem} 67 42 75 60 88 55 79 26 67 21 60 14 36 14Z" fill="${c}" stroke="#b7c0b6" stroke-width="1.4"/><path d="M36 15 48 27 60 15M48 27V${hem}" fill="none" stroke="#d7d9c8" stroke-width="1.4"/>${d.quilting?[33,42,51,60].map(y=>`<path d="M30 ${y}H66" stroke="#192e3d" stroke-width="1.5"/>`).join(''):''}`;
  }
  if (d.slot==='footwear') return `<path d="M29 19H54V48L76 56Q82 59 80 69H20V48H29Z" fill="${c}" stroke="#b7c0b6" stroke-width="1.4"/><path d="M20 65H80V73H20Z" fill="#313937"/>${Array.from({length:d.teeth?Math.min(6,d.teeth):0},(_,i)=>`<path d="M${23+i*10} 72v${d.teeth===12?9:5}l4-5" fill="none" stroke="#b2bbbc" stroke-width="2"/>`).join('')}<path d="M31 30H50M31 36H50M31 42H50" stroke="#283533" stroke-width="2"/>`;
  if (d.slot==='gloves') {
    const mitt=id==='expedition-mitts',width=1+d.padding*4,cuffTop=80-Math.round(9+d.cuff*180);
    return `<g transform="translate(48 0) scale(${width} 1) translate(-48 0)"><path d="${mitt?'M30 62V32Q30 17 45 17H55Q68 17 68 34V43L75 36Q83 36 81 45L72 66 65 73H36Z':'M29 63V31Q29 24 35 26V17Q41 11 45 19V14Q52 9 56 17V20Q64 15 68 24V42L75 36Q83 36 80 46L71 65 64 72H36Z'}" fill="${c}" stroke="#b7c0b6" stroke-width="1.4"/><path d="M31 ${cuffTop}H68V80H31Z" fill="#303c3d"/><path d="M35 ${cuffTop+5}H64" stroke="${c}" stroke-width="3"/></g>`;
  }
  if (d.slot==='iceTool') {const bottom=Math.round(26+d.length*90);return `<path d="M${d.bend>.05?`48 25Q60 44 37 ${bottom}`:`49 25 35 ${bottom}`}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M24 21Q47 8 76 21L62 ${d.pick>.18?'32':'27'} 49 24 29 29Z" fill="#a9b4b5" stroke="#526261" stroke-width="1.3"/><path d="M35 ${bottom-12} 31 ${bottom+2}" stroke="#293c3c" stroke-width="8"/>`;}
  return Array.from({length:d.count},(_,i)=>{const x=d.count===2?24+i*28:36,w=Math.round(d.radius*450),h=Math.round(d.length*150);return `<rect x="${x}" y="${76-h}" width="${w}" height="${h}" rx="${w/2}" fill="${c}" stroke="#c5cdc7" stroke-width="1.4"/><path d="M${x+3} ${83-h}h${w-6}M${x+3} 66h${w-6}" stroke="#364b48" stroke-width="4"/><path d="M${x+w/2} ${76-h}v-8h7" stroke="#a6a994" stroke-width="3" fill="none"/>`;}).join('');
}

export function renderEquipmentSvg(itemId,{className=''}={}) {
  if (!APPEARANCE_ITEMS[itemId]) throw new TypeError('未知装备图。');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="${esc(ITEMS[itemId].name)}" class="${esc(className)}" data-appearance-item="${esc(itemId)}"><title>${esc(ITEMS[itemId].name)}</title>${objectSvg(itemId)}</svg>`;
}

export function renderLoadoutSvg(loadout,{className=''}={}) {
  const appearance=resolveAppearance(loadout);
  if (!appearance) throw new TypeError('方案图需要完整配装。');
  const positions={shell:[35,5,.85],footwear:[38,71,.60],gloves:[6,39,.55],iceTool:[106,5,.62],oxygen:[98,68,.58]};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 166 132" role="img" aria-label="当前装备组合示意" class="${esc(className)}" data-appearance-version="${APPEARANCE_VERSION}"><title>当前装备组合示意</title>${SLOTS.map(({id})=>{const [x,y,s]=positions[id];return `<g transform="translate(${x} ${y}) scale(${s})" data-appearance-item="${esc(appearance.slots[id])}">${objectSvg(appearance.slots[id])}</g>`;}).join('')}</svg>`;
}

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const list=value=>Array.isArray(value)?value:[value];
const SKIN_PARTITION_CACHE=new Map();

function cloneCachedBootGeometry(T,sourceGeometry,cached){
  if(!cached.fitAttributes)return {geometry:sourceGeometry.clone(),fit:null};
  const geometry=sourceGeometry.clone();
  for(const [name,spec] of Object.entries(cached.fitAttributes)){
    geometry.setAttribute(name,new T.BufferAttribute(spec.array.slice(),spec.itemSize,spec.normalized));
  }
  if(cached.fitIndex){
    geometry.setIndex(new T.BufferAttribute(cached.fitIndex.slice(),1));
  }
  geometry.clearGroups();
  return {geometry,fit:{geometry,outlines:cached.outlines}};
}

// Regions are derived once from source skin weights and posed metre coordinates.
// The source GLB is never overwritten and no repeated triangle deletion occurs.
export function createEquipmentAppearance(T,{root,model,bones:providedBones,skins:providedSkins,shelteredPortrait=false,preserveSoleReferences=false}={}) {
  if (!root || !model) throw new TypeError('外观装配需要已归一的人物。');
  const bones={},parts=[],originals=[],ownedGeometry=new Set(),ownedMaterial=new Set(),bootFits=[],retainedSoleRefs=[];
  let current=null,destroyed=false,attachmentRoot=null,revision=0,activeFocusSlot=null;
  if(providedBones)Object.assign(bones,providedBones);
  else model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  for (const name of ['Spine2','LeftHand','RightHand','LeftFoot','RightFoot']) if(!bones[name])throw new Error(`人物缺少${name}挂点。`);
  root.updateMatrixWorld(true);
  const capturePose=[];
  model.traverse(o=>{if(o.isBone)capturePose.push({bone:o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()});});
  const inverseRoot=root.matrixWorld.clone().invert(),tmp=new T.Vector3(),normal=new T.Vector3();
  const regions={shell:0,gloves:0,footwear:0},bounds={};
  for(const side of ['Left','Right'])for(const slot of ['Hand','Foot'])bounds[side+slot]=new T.Box3();

  const sourceSkins=providedSkins||[];
  if(!providedSkins)model.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.portraitSurface)sourceSkins.push(o);});
  sourceSkins.forEach(mesh=>{
    if(!mesh.isSkinnedMesh||mesh.userData.portraitSurface)return;
    mesh.skeleton.update();
    const originalGeometry=mesh.geometry,originalMaterial=mesh.material;
    const posAttr=originalGeometry.attributes.position,boneMats=mesh.skeleton.boneMatrices;
    const meshToRoot=inverseRoot.clone().multiply(mesh.matrixWorld);
    const cacheKey=[
      mesh.name||'skin',
      posAttr.count,
      originalGeometry.index?.count||0,
      posAttr.array[0]?.toFixed(5)||'0',
      boneMats?.[12]?.toFixed(4)||'0',
      boneMats?.[boneMats.length-4]?.toFixed(4)||'0',
      meshToRoot.elements[0].toFixed(5),
      meshToRoot.elements[13].toFixed(5)
    ].join('|');

    let geometry,fit,base,normals,mask,restMetres,metresPerVertexUnit;
    const cached=SKIN_PARTITION_CACHE.get(cacheKey);
    if(cached){
      const restored=cloneCachedBootGeometry(T,originalGeometry,cached);
      geometry=restored.geometry;fit=restored.fit;
      geometry.userData.sourceTopology={vertices:posAttr.count,indices:originalGeometry.index?.count};
      if(fit)bootFits.push({mesh,fit});
      base=cached.base.slice();
      normals=geometry.attributes.normal.array;
      mask=cached.mask.slice();
      restMetres=cached.restMetres.slice();
      metresPerVertexUnit=cached.metresPerVertexUnit.slice();
      regions.shell+=cached.regions.shell;regions.gloves+=cached.regions.gloves;regions.footwear+=cached.regions.footwear;
      for(const key of ['LeftHand','RightHand','LeftFoot','RightFoot']){
        const b=cached.bounds[key];
        if(b){bounds[key].expandByPoint(tmp.fromArray(b.min));bounds[key].expandByPoint(tmp.fromArray(b.max));}
      }
    }else{
      fit=fitBootSections(T,mesh);
      geometry=fit?.geometry||originalGeometry.clone();
      // The boot cut appends vertices at the sole. Faces farther up the original
      // skin still have their bind-space indices, including the portrait aperture.
      geometry.userData.sourceTopology={
        vertices:originalGeometry.attributes.position.count,
        indices:originalGeometry.index?.count
      };
      if(fit)bootFits.push({mesh,fit});
      mesh.geometry=geometry;
      const vCount=geometry.attributes.position.count;
      base=new Float32Array(geometry.attributes.position.array);
      normals=geometry.attributes.normal.array;
      mask=new Float32Array(vCount*3);
      restMetres=new Float32Array(base.length);
      metresPerVertexUnit=new Float32Array(vCount);
      const ids=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
      const skelBones=mesh.skeleton.bones,boneCount=skelBones.length;
      const boneRole=new Uint8Array(boneCount);
      const boneAffine=new Float32Array(boneCount*16);
      const preBind=meshToRoot.clone().multiply(mesh.bindMatrixInverse);
      const bm=new T.Matrix4(),combined=new T.Matrix4();
      for(let b=0;b<boneCount;b++){
        const name=skelBones[b].name||'';
        let role=0;
        if(/^(Left|Right)(Arm|ForeArm)$/.test(name))role|=1;
        if(/^Spine/.test(name))role|=2;
        if(/^(Left|Right)Hand$/.test(name))role|=4;
        if(/^(Left|Right)(Foot|Toe)/.test(name))role|=8;
        if(name.startsWith('LeftHand'))role|=16;
        if(name.startsWith('RightHand'))role|=32;
        if(name.startsWith('LeftFoot'))role|=64;
        if(name.startsWith('RightFoot'))role|=128;
        boneRole[b]=role;
        bm.fromArray(boneMats,b*16);
        combined.copy(preBind).multiply(bm).multiply(mesh.bindMatrix);
        combined.toArray(boneAffine,b*16);
      }
      const fallbackMat=meshToRoot.elements;
      const localRegions={shell:0,gloves:0,footwear:0};
      const localBounds={LeftHand:new T.Box3(),RightHand:new T.Box3(),LeftFoot:new T.Box3(),RightFoot:new T.Box3()};
      for(let i=0;i<vCount;i++){
        const i3=i*3,vx=base[i3],vy=base[i3+1],vz=base[i3+2];
        const nx=normals[i3],ny=normals[i3+1],nz=normals[i3+2];
        let rx=0,ry=0,rz=0,dx=0,dy=0,dz=0,wSum=0;
        let arm=0,spine=0,hand=0,foot=0;
        const b0=ids.getComponent(i,0),b1=ids.getComponent(i,1),b2=ids.getComponent(i,2),b3=ids.getComponent(i,3);
        const w0=weights.getComponent(i,0),w1=weights.getComponent(i,1),w2=weights.getComponent(i,2),w3=weights.getComponent(i,3);
        const idxArr=[b0,b1,b2,b3],wArr=[w0,w1,w2,w3];
        for(let k=0;k<4;k++){
          const w=wArr[k];
          if(w===0)continue;
          wSum+=w;
          const bi=idxArr[k],o=bi*16;
          const m0=boneAffine[o],m1=boneAffine[o+1],m2=boneAffine[o+2],
                m4=boneAffine[o+4],m5=boneAffine[o+5],m6=boneAffine[o+6],
                m8=boneAffine[o+8],m9=boneAffine[o+9],m10=boneAffine[o+10],
                m12=boneAffine[o+12],m13=boneAffine[o+13],m14=boneAffine[o+14];
          const px=m0*vx+m4*vy+m8*vz+m12;
          const py=m1*vx+m5*vy+m9*vz+m13;
          const pz=m2*vx+m6*vy+m10*vz+m14;
          rx+=px*w;ry+=py*w;rz+=pz*w;
          dx+=(px+m0*nx+m4*ny+m8*nz)*w;
          dy+=(py+m1*nx+m5*ny+m9*nz)*w;
          dz+=(pz+m2*nx+m6*ny+m10*nz)*w;
          const role=boneRole[bi];
          if(role&1)arm+=w;
          if(role&2)spine+=w;
          if(role&4)hand+=w;
          if(role&8)foot+=w;
        }
        if(wSum===0){
          rx=fallbackMat[0]*vx+fallbackMat[4]*vy+fallbackMat[8]*vz+fallbackMat[12];
          ry=fallbackMat[1]*vx+fallbackMat[5]*vy+fallbackMat[9]*vz+fallbackMat[13];
          rz=fallbackMat[2]*vx+fallbackMat[6]*vy+fallbackMat[10]*vz+fallbackMat[14];
          dx=rx+fallbackMat[0]*nx+fallbackMat[4]*ny+fallbackMat[8]*nz;
          dy=ry+fallbackMat[1]*nx+fallbackMat[5]*ny+fallbackMat[9]*nz;
          dz=rz+fallbackMat[2]*nx+fallbackMat[6]*ny+fallbackMat[10]*nz;
        }
        restMetres[i3]=rx;restMetres[i3+1]=ry;restMetres[i3+2]=rz;
        const unitDist=Math.hypot(dx-rx,dy-ry,dz-rz);
        metresPerVertexUnit[i]=unitDist;
        if(!Number.isFinite(unitDist)||unitDist<1e-6)throw new Error('人物蒙皮尺度无效，不能可靠试穿。');
        tmp.set(rx,ry,rz);
        for(let k=0;k<4;k++){
          const w=wArr[k];
          if(w<=.4)continue;
          const role=boneRole[idxArr[k]];
          if(role&16){bounds.LeftHand.expandByPoint(tmp);localBounds.LeftHand.expandByPoint(tmp);}
          if(role&32){bounds.RightHand.expandByPoint(tmp);localBounds.RightHand.expandByPoint(tmp);}
          if(role&64){bounds.LeftFoot.expandByPoint(tmp);localBounds.LeftFoot.expandByPoint(tmp);}
          if(role&128){bounds.RightFoot.expandByPoint(tmp);localBounds.RightFoot.expandByPoint(tmp);}
        }
        const rearPack=rz<-.22&&Math.abs(rx)<.23&&ry>.92&&ry<1.52;
        const shell=(rearPack?0:Math.max(smooth(.25,.8,spine),smooth(.2,.7,arm)))*(1-smooth(.12,.6,hand))*smooth(.84,1.03,ry)*(1-smooth(1.54,1.68,ry));
        const glove=smooth(.3,.85,hand),boot=smooth(.3,.85,foot);
        mask[i3]=shell;mask[i3+1]=glove;mask[i3+2]=boot;
        if(shell>.3){regions.shell++;localRegions.shell++;}
        if(glove>.3){regions.gloves++;localRegions.gloves++;}
        if(boot>.3){regions.footwear++;localRegions.footwear++;}
      }
      if(SKIN_PARTITION_CACHE.size>=4)SKIN_PARTITION_CACHE.delete(SKIN_PARTITION_CACHE.keys().next().value);
      const fitAttributes=fit?Object.fromEntries(Object.entries(geometry.attributes).map(([n,a])=>[n,{array:a.array.slice(),itemSize:a.itemSize,normalized:a.normalized}])):null;
      SKIN_PARTITION_CACHE.set(cacheKey,{
        fitAttributes,
        fitIndex:fit&&geometry.index?geometry.index.array.slice():null,
        outlines:fit?.outlines||null,
        base:base.slice(),
        mask:mask.slice(),
        restMetres:restMetres.slice(),
        metresPerVertexUnit:metresPerVertexUnit.slice(),
        regions:localRegions,
        bounds:Object.fromEntries(Object.entries(localBounds).map(([k,b])=>[k,b.isEmpty()?null:{min:b.min.toArray(),max:b.max.toArray()}]))
      });
    }
    geometry.setAttribute('equipmentRegion',new T.BufferAttribute(mask,3));
    const uniforms={enabled:{value:0},shell:{value:new T.Color()},gloves:{value:new T.Color()},boots:{value:new T.Color()},quilt:{value:0},focus:{value:0}};
    const materials=list(originalMaterial).map(old=>{
      const material=old.clone();ownedMaterial.add(material);
      material.onBeforeCompile=(shader,renderer)=>{
        old.onBeforeCompile?.call(material,shader,renderer);
        shader.uniforms.equipmentEnabled=uniforms.enabled;shader.uniforms.equipmentShell=uniforms.shell;shader.uniforms.equipmentGloves=uniforms.gloves;shader.uniforms.equipmentBoots=uniforms.boots;shader.uniforms.equipmentQuilt=uniforms.quilt;shader.uniforms.equipmentFocus=uniforms.focus;
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 equipmentRegion; varying vec3 vEquipmentRegion; varying vec3 vEquipmentPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEquipmentRegion=equipmentRegion;vEquipmentPosition=position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEquipmentRegion;varying vec3 vEquipmentPosition;uniform float equipmentEnabled;uniform vec3 equipmentShell;uniform vec3 equipmentGloves;uniform vec3 equipmentBoots;uniform float equipmentQuilt;uniform float equipmentFocus;').replace('#include <map_fragment>',`#include <map_fragment>
          // The scan includes a folded outer collar bound partly to the neck.
          // Detect its cloth dye in the actual albedo, not by bone ownership.
          // Neutral zips, helmet, straps and the replacement face keep their finish.
          vec3 sourceCloth=diffuseColor.rgb;
          float redShare=sourceCloth.r/(sourceCloth.r+sourceCloth.g+sourceCloth.b+.001);
          float clothDye=smoothstep(.51,.68,redShare)*smoothstep(.87,.99,vEquipmentPosition.y)*(1.-smoothstep(1.78,1.84,vEquipmentPosition.y));
          float shellMask=max(clothDye,vEquipmentRegion.x);
          float textileLight=clamp(dot(sourceCloth,vec3(.2126,.7152,.0722))*2.3,.24,1.2);
          float panelLight=clamp(max(sourceCloth.r,.25*textileLight)*1.15+.08,.1,1.22);
          diffuseColor.rgb=mix(sourceCloth,equipmentShell*mix(textileLight,panelLight,clothDye),shellMask*equipmentEnabled);
          diffuseColor.rgb=mix(diffuseColor.rgb,equipmentGloves*(.62+textileLight*.45),vEquipmentRegion.y*equipmentEnabled);
          diffuseColor.rgb=mix(diffuseColor.rgb,equipmentBoots*(.42+textileLight*.55),vEquipmentRegion.z*.20*equipmentEnabled);
          float seam=pow(abs(sin(vEquipmentPosition.y*58.)),18.);
          diffuseColor.rgb*=1.-seam*.12*shellMask*equipmentQuilt*equipmentEnabled;
          float regionFocus=equipmentFocus==1.?vEquipmentRegion.x:equipmentFocus==2.?vEquipmentRegion.y:equipmentFocus==3.?vEquipmentRegion.z:0.;
          diffuseColor.rgb+=vec3(.068,.052,.024)*regionFocus*equipmentEnabled;
        `);
      };
      material.customProgramCacheKey=()=>`${old.customProgramCacheKey?.()||''}|${APPEARANCE_VERSION}`;
      return material;
    });
    mesh.geometry=geometry;mesh.material=Array.isArray(originalMaterial)?materials:materials[0];
    originals.push({mesh,geometry:originalGeometry,material:originalMaterial});ownedGeometry.add(geometry);
    parts.push({mesh,geometry,material:mesh.material,originalGeometry,originalMaterial,base,normals,mask,restMetres,uniforms,metresPerVertexUnit});
    mesh.geometry=originalGeometry;mesh.material=originalMaterial;
  });
  if(!parts.length||!regions.shell||!regions.gloves||!regions.footwear||!bootFits.length) {
    originals.forEach(({mesh,geometry,material})=>{mesh.geometry=geometry;mesh.material=material;});
    ownedGeometry.forEach(g=>g.dispose());ownedMaterial.forEach(m=>m.dispose());
    throw new Error('人物蒙皮分区不完整，不能显示真实试穿。');
  }
  // Find the outward shell of this particular scanned backpack in the posed
  // metre frame. Hardware rests on the fabric rather than on a guessed plane.
  const packDepthCache=new Map();
  function packZ(x,y){
    const id=x.toFixed(3)+'/'+y.toFixed(3);if(packDepthCache.has(id))return packDepthCache.get(id);
    const zs=[];for(const p of parts)for(let i=0;i<p.restMetres.length;i+=3){
      const v=p.restMetres;if(Math.abs(v[i]-x)<.060&&Math.abs(v[i+1]-y)<.080&&v[i+2]<-.08)zs.push(v[i+2]);
    }
    zs.sort((a,b)=>a-b);const z=zs.length?zs[Math.floor(zs.length*.07)]:-.28;packDepthCache.set(id,z);return z;
  }

  function clearAttachments(disposing=false,skipRetain=false) {
    const geometries=new Set(),materials=new Set(),collect=o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)list(o.material).forEach(m=>materials.add(m));};
    if(attachmentRoot) {
      attachmentRoot.traverse(collect);
      const keepSoleRefs=!disposing&&!skipRetain&&preserveSoleReferences&&retainedSoleRefs.length===0;
      // Some groups are reparented to bones, so they are tracked explicitly.
      for(const child of attachmentRoot.userData.attached||[]) {
        if(keepSoleRefs&&child.isSkinnedMesh&&child.userData?.soleSupportIndices?.length) {
          child.visible=false;child.castShadow=false;child.receiveShadow=false;
          retainedSoleRefs.push(child);
          continue;
        }
        child.traverse(collect);
        child.removeFromParent();
      }
      attachmentRoot.removeFromParent();attachmentRoot=null;
    }
    if(disposing&&retainedSoleRefs.length) {
      for(const child of retainedSoleRefs){child.traverse(collect);child.removeFromParent();}
      retainedSoleRefs.length=0;
    }
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  }
  function mergeRigid(group) {
    group.updateWorldMatrix(true,true);
    const inverse=group.matrixWorld.clone().invert(),batches=new Map(),sources=[];
    group.traverse(o=>{if(!o.isMesh)return;const material=o.material,key=o.userData.appearanceSlot+'|'+material.roughness+'|'+material.metalness;
      if(!batches.has(key))batches.set(key,{material,position:[],normal:[],uv:[],tint:[],slot:o.userData.appearanceSlot});
      const batch=batches.get(key),geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
      const tint=new Float32Array(geometry.attributes.position.count*3),c=material.color;
      for(let j=0;j<tint.length;j+=3){tint[j]=c.r;tint[j+1]=c.g;tint[j+2]=c.b;}batch.tint.push(tint);
      batch.position.push(geometry.attributes.position.array);batch.normal.push(geometry.attributes.normal.array);batch.uv.push(geometry.attributes.uv.array);sources.push({mesh:o,temporary:geometry});
    });
    const join=arrays=>{const result=new Float32Array(arrays.reduce((sum,a)=>sum+a.length,0));let offset=0;for(const a of arrays){result.set(a,offset);offset+=a.length;}return result;};
    for(const {mesh,temporary}of sources){mesh.geometry.dispose();temporary.dispose();mesh.removeFromParent();}
    for(const batch of batches.values()) {
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(join(batch.position),3));geometry.setAttribute('normal',new T.BufferAttribute(join(batch.normal),3));geometry.setAttribute('uv',new T.BufferAttribute(join(batch.uv),2));
      geometry.setAttribute('color',new T.BufferAttribute(join(batch.tint),3));
      const surface=batch.material.clone();surface.color.setHex(0xffffff);surface.vertexColors=true;
      const mesh=new T.Mesh(geometry,surface);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.appearanceSlot=batch.slot;group.add(mesh);
    }
  }
  function assemble(appearance) {
    const savedPose=capturePose.map(({bone})=>({bone,p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()}));
    for(const {bone,p,q,s} of capturePose){bone.position.copy(p);bone.quaternion.copy(q);bone.scale.copy(s);}
    root.updateMatrixWorld(true);sourceSkins.forEach(s=>s.skeleton.update());
    try {
      const container=new T.Group();container.name='equipment-appearance';container.userData.attached=[];root.add(container);
      const materials=new Map();
      const material=(color,metal=false,slot)=>{const key=color+metal+slot;if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:metal?.4:.88,metalness:metal?.65:0}));return materials.get(key);};
      function add(parent,geometry,color,pos,metal=false) {
        let owner=parent;while(owner&&!owner.userData.appearanceSlot)owner=owner.parent;
        const slot=owner?.userData.appearanceSlot;
        const mesh=new T.Mesh(geometry,material(color,metal,slot));mesh.userData.appearanceSlot=slot;mesh.position.set(...pos);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
      }
      function attach(group,bone) {root.updateMatrixWorld(true);mergeRigid(group);bone.attach(group);container.userData.attached.push(group);}
      const shell=APPEARANCE_ITEMS[appearance.slots.shell],glove=APPEARANCE_ITEMS[appearance.slots.gloves];
      // A collar is fitted to the existing jacket; all sleeve volume stays skinned.
      const collar=new T.Group();collar.userData.appearanceSlot='shell';container.add(collar);collar.position.set(0,1.505,-.015);
      const ring=add(collar,new T.TorusGeometry(.096,.012+shell.collar*.16,6,28),shell.color,[0,0,0]);ring.rotation.x=Math.PI/2;ring.scale.y=.75;collar.scale.y=1+shell.collar*4;attach(collar,bones.Spine2);
      for(const side of ['Left','Right']) {
        const handBox=bounds[side+'Hand'],footBox=bounds[side+'Foot'];
        if(handBox.isEmpty()||footBox.isEmpty())throw new Error(`${side}手脚区域未就绪。`);
        const center=handBox.getCenter(new T.Vector3()),size=handBox.getSize(new T.Vector3()),cuff=new T.Group();cuff.userData.appearanceSlot='gloves';container.add(cuff);
        // A padded wrist seam is based on the actual hand region, not a guessed hand model.
        cuff.position.copy(center);cuff.position.y=handBox.max.y-.025;
        const band=add(cuff,new T.TorusGeometry(Math.max(.025,size.x*.34),glove.cuff*.16+.004,5,18),glove.color,[0,0,0]);band.rotation.x=Math.PI/2;band.scale.z=.68;attach(cuff,bones[side+'Hand']);
      }
      for(const {mesh,fit} of bootFits)wearFittedBoots(T,mesh,fit,appearance.slots.footwear,container);
      const back=new T.Group();back.userData.appearanceSlot='oxygen';container.add(back);back.position.set(0,1.205,0);
      const oxygen=APPEARANCE_ITEMS[appearance.slots.oxygen];
      for(let i=0;i<oxygen.count;i++) {
        const x=oxygen.count===2?(i-.5)*.092:.082;
        const r=oxygen.radius,l=oxygen.length*.5;
        const bottle=new T.Group();bottle.userData.appearanceSlot='oxygen';back.add(bottle);bottle.position.z=packZ(x,1.205)-r+.094;
        const section=[[.12,-l-r*.32],[.75,-l-r*.23],[.95,-l],[1,-l+r*.37],[1,l-r*.58],[.94,l-r*.14],[.74,l+r*.19],[.39,l+r*.36],[.24,l+r*.43]];
        add(bottle,new T.LatheGeometry(section.map(([a,b])=>new T.Vector2(a*r,b)),20),oxygen.color,[x,0,-.025]);
        add(bottle,new T.CylinderGeometry(.012,.012,.020,10),'#ac9263',[x,l+r*.43+.009,-.025],true);
        add(bottle,new T.CylinderGeometry(.01,.01,.026,8),'#697471',[x+.012,l+r*.43+.014,-.025],true).rotation.z=Math.PI/2;
        add(bottle,new T.CylinderGeometry(.012,.012,.007,9),'#344445',[x+.025,l+r*.43+.014,-.025]).rotation.z=Math.PI/2;
        // Painted shoulder line, woven retaining straps and two dark stays on the pack side.
        add(bottle,new T.CylinderGeometry(r*.985,r,.006,20),'#d2d4c3',[x,l-r*.39,-.025]);
        add(bottle,new T.BoxGeometry(.034,oxygen.length*.76,.036),'#373d39',[x,0,.008]);
        for(const y of [-oxygen.length*.28,oxygen.length*.28]) {
          add(bottle,new T.CylinderGeometry(r+.0015,r+.0015,.016,20),'#384140',[x,y,-.025]);
          add(bottle,new T.BoxGeometry(.023,.016,.006),'#77817a',[x-r*.43,y,-.025-r*.92],true);
        }
      }
      const axe=APPEARANCE_ITEMS[appearance.slots.iceTool],axeGroup=new T.Group();axeGroup.userData.appearanceSlot='iceTool';back.add(axeGroup);axeGroup.position.set(-.161,-.02,packZ(-.161,1.18)-.033);axeGroup.rotation.z=-.19;
      const curve=new T.CatmullRomCurve3([new T.Vector3(0,-axe.length/2,0),new T.Vector3(axe.bend,-.02,0),new T.Vector3(0,axe.length/2,0)]);
      add(axeGroup,new T.TubeGeometry(curve,12,.012,7,false),axe.color,[0,0,0]);
      // Forged head: adze at one end; a downward, tapered serrated pick at the other.
      const h=new T.Shape(),cut=[[-.56,.11],[-.35,.17],[-.22,.13],[-.12,.09],[.02,.11],[.31,.065],[.52,-.035],[.70,-.17],[.77,-.30],[.57,-.18],[.55,-.201],[.49,-.143],[.46,-.165],[.39,-.107],[.36,-.129],[.28,-.07],[.23,-.084],[.13,-.035],[-.12,-.05],[-.28,-.015],[-.42,-.085],[-.56,-.06]];
      cut.forEach(([x,y],i)=>i?h.lineTo(x*axe.pick,y*axe.pick):h.moveTo(x*axe.pick,y*axe.pick));h.closePath();
      add(axeGroup,new T.ExtrudeGeometry(h,{depth:.012,bevelEnabled:true,bevelSegments:1,bevelSize:.0015,bevelThickness:.002,curveSegments:5}),'#8a959c',[0,axe.length/2,-.007],true);
      const rivet=add(axeGroup,new T.CylinderGeometry(.007,.007,.020,10),'#b4bbb4',[0,axe.length/2+.002,0],true);rivet.rotation.x=Math.PI/2;
      add(axeGroup,new T.CylinderGeometry(.017,.015,.12,8),'#2e3c3b',[0,-axe.length/2+.06,0]);
      for(let j=1;j<5;j++)add(axeGroup,new T.CylinderGeometry(.0175,.017,.0033,10),'#536057',[0,-axe.length/2+j*.021,0]);
      const slotBin=new T.CatmullRomCurve3([new T.Vector3(-.035,-.11,.047),new T.Vector3(-.036,-.109,-.001),new T.Vector3(.003,-.121,-.023),new T.Vector3(.040,-.105,.001),new T.Vector3(.042,-.102,.046)]);
      add(axeGroup,new T.TubeGeometry(slotBin,12,.0065,6,false),'#746e5d',[0,0,0]);
      // The sewn webbing loops are on the occupied pack faces, not two floating crossbars.
      attach(back,bones.Spine2);
      // Rigid pieces are now batched by finish and attachment, with their original linear pigment per vertex.
      materials.forEach(m=>m.dispose());
      fitAlpineSafetyKit(T,{skins:sourceSkins,bones,appearance,owner:container,shelteredPortrait});
      return container;
    } finally {
      for(const {bone,p,q,s} of savedPose){bone.position.copy(p);bone.quaternion.copy(q);bone.scale.copy(s);}
      root.updateMatrixWorld(true);sourceSkins.forEach(s=>s.skeleton.update());
    }
  }

  function setLoadout(loadout) {
    if(destroyed)return {status:'destroyed'};
    const next=resolveAppearance(loadout);
    if(next?.key===current?.key&&Boolean(next)===Boolean(current))return {status:'applied',revision,slots:current?.slots||null,changed:false};
    // Build first; a malformed attachment must not erase the previous reliable view.
    let replacement=null;
    if(next) {try {replacement=assemble(next);}catch(error){
      // assemble only uses validated, synchronous source data. Its temporary tree
      // is released by the same tracked ownership path on an exceptional failure.
      const stray=root.children.find(o=>o.name==='equipment-appearance'&&o!==attachmentRoot);
      if(stray){const previous=attachmentRoot;attachmentRoot=stray;clearAttachments(false,true);attachmentRoot=previous;}throw error;
    }}
    clearAttachments(false,false);attachmentRoot=replacement;
    for(const part of parts) {
      const {geometry,base,normals,mask,restMetres,uniforms,metresPerVertexUnit}=part,pos=geometry.attributes.position.array;
      part.mesh.geometry=next?geometry:part.originalGeometry;part.mesh.material=next?part.material:part.originalMaterial;
      const shell=next&&APPEARANCE_ITEMS[next.slots.shell],gloves=next&&APPEARANCE_ITEMS[next.slots.gloves],boots=next&&APPEARANCE_ITEMS[next.slots.footwear];
      uniforms.enabled.value=next?1:0;
      if(next){uniforms.shell.value.set(shell.color);uniforms.gloves.value.set(gloves.color);uniforms.boots.value.set(boots.color);uniforms.quilt.value=shell.quilting?1:0;}
      for(let i=0;i<base.length;i+=3) {
        const quilt=next?shell.quilting*Math.pow(.5+.5*Math.sin(restMetres[i+1]*58),3):0;
        const unit=metresPerVertexUnit[i/3];
        const offset=next?(gloves.padding*mask[i+1]+boots.padding*mask[i+2])/unit:0;
        // Inflating each triangle along a photographed crease splits UV seams
        // and pulls folded underlayers through the collar. Pad the continuous
        // garment envelope instead; co-located vertices travel together.
        const shellOffset=next?(shell.padding+quilt)*mask[i]*(1-smooth(1.40,1.60,restMetres[i+1])*.92)/unit:0;
        let x=base[i],z=base[i+2]+.055;const r=Math.max(.055,Math.hypot(x,z));
        normal.fromArray(normals,i);pos[i]=base[i]+normal.x*offset+x/r*shellOffset;pos[i+1]=base[i+1]+normal.y*offset;pos[i+2]=base[i+2]+normal.z*offset+z/r*shellOffset;
      }
      geometry.attributes.position.needsUpdate=true;geometry.computeBoundingSphere();geometry.computeBoundingBox();
    }
    current=next;revision++;
    applyFocusSlot(activeFocusSlot);
    return {status:'applied',revision,slots:current?.slots||null,changed:true};
  }
  function applyFocusSlot(slotId){
    activeFocusSlot=slotId||null;
    const index={shell:1,gloves:2,footwear:3,iceTool:4,oxygen:5}[activeFocusSlot]||0;
    parts.forEach(p=>{p.uniforms.focus.value=index;});
    for(const group of attachmentRoot?.userData.attached||[])group.traverse(o=>{
      if(!o.isMesh||!o.material?.emissive)return;
      const focused=o.userData.appearanceSlot===activeFocusSlot;
      o.material.emissive.set(focused?'#5a421a':'#000000');
      o.material.emissiveIntensity=focused?.72:0;
    });
  }
  return {
    setLoadout,
    getInspectionBounds(slotId){
      if(destroyed||!current||!SLOTS.some(slot=>slot.id===slotId))return null;
      root.updateMatrixWorld(true);
      const inverse=root.matrixWorld.clone().invert(),box=new T.Box3(),point=new T.Vector3(),region={shell:0,gloves:1,footwear:2}[slotId];
      if(region!==undefined)for(const {mesh,geometry,mask}of parts){mesh.skeleton.update();for(let i=0;i<geometry.attributes.position.count;i++)if(mask[i*3+region]>.4)box.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse));}
      for(const group of attachmentRoot?.userData.attached||[])group.traverse(mesh=>{
        if(!mesh.isMesh||mesh.userData.appearanceSlot!==slotId)return;
        const position=mesh.geometry.attributes.position;
        for(let i=0;i<position.count;i++){
          if(mesh.isSkinnedMesh)mesh.getVertexPosition(i,point);else point.fromBufferAttribute(position,i);
          box.expandByPoint(point.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse));
        }
      });
      if(box.isEmpty())return null;
      // Inspect one actual mitt/boot instead of framing the entire gap between a pair.
      if(slotId==='gloves'||slotId==='footwear'){
        const joint=slotId==='gloves'?'Hand':'Foot',limb=[bounds['Left'+joint],bounds['Right'+joint]].filter(b=>!b.isEmpty()).sort((a,b)=>a.min.x-b.min.x)[0];
        if(limb){box.copy(limb);const pad=slotId==='gloves'?.066:.058;box.expandByScalar(pad);if(slotId==='footwear')box.min.y-=.025;}
      }else if(slotId==='iceTool'||slotId==='oxygen'){
        box.expandByScalar(slotId==='iceTool'?.055:.042);
      }
      const size=box.getSize(new T.Vector3());
      if(![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)||size.length()<.01)return null;
      return {slotId,min:box.min.toArray(),max:box.max.toArray(),center:box.getCenter(new T.Vector3()).toArray(),size:size.toArray()};
    },
    focusSlot(slotId){applyFocusSlot(slotId);},
    getKitAnchors(){return readKitAnchors(T,attachmentRoot);},
    setLampStrength(strength){setKitLamp(attachmentRoot,strength);},
    get current(){return current;},
    stats(){let meshes=0,triangles=0;for(const group of attachmentRoot?.userData.attached||[])group.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {version:APPEARANCE_VERSION,revision,slots:current?.slots||null,goggles:attachmentRoot?.userData.goggles,faceCover:attachmentRoot?.userData.faceCover,regions:{...regions},attachmentMeshes:meshes,attachmentTriangles:triangles};},
    destroy(){if(destroyed)return;destroyed=true;clearAttachments(true,true);originals.forEach(({mesh,geometry,material})=>{mesh.geometry=geometry;mesh.material=material;});ownedGeometry.forEach(g=>g.dispose());ownedMaterial.forEach(m=>m.dispose());ownedGeometry.clear();ownedMaterial.clear();},
  };
}
