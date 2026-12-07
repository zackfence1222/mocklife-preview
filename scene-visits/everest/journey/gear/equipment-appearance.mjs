// Authored game appearance, not measured clothing or certified outdoor hardware.
// The renderer passes its Three instance: this module never loads another vendor.
import {ITEMS, PRESETS, SLOTS} from './equipment.mjs';

export const APPEARANCE_VERSION = 'expedition-appearance-1';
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
  'technical-crampons': {slot:'footwear', color:'#b68a36', padding:.004, teeth:12, sole:.018},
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

// Regions are derived once from source skin weights and posed metre coordinates.
// The source GLB is never overwritten and no repeated triangle deletion occurs.
export function createEquipmentAppearance(T,{root,model,bones:providedBones,skins:providedSkins}={}) {
  if (!root || !model) throw new TypeError('外观装配需要已归一的人物。');
  const bones={},parts=[],originals=[],ownedGeometry=new Set(),ownedMaterial=new Set();
  let current=null,destroyed=false,attachmentRoot=null,revision=0;
  if(providedBones)Object.assign(bones,providedBones);
  else model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  for (const name of ['Spine2','LeftHand','RightHand','LeftFoot','RightFoot']) if(!bones[name])throw new Error(`人物缺少${name}挂点。`);
  root.updateMatrixWorld(true);
  const inverseRoot=root.matrixWorld.clone().invert(),tmp=new T.Vector3(),normal=new T.Vector3();
  const regions={shell:0,gloves:0,footwear:0},bounds={};
  for(const side of ['Left','Right'])for(const slot of ['Hand','Foot'])bounds[side+slot]=new T.Box3();

  const sourceSkins=providedSkins||[];
  if(!providedSkins)model.traverse(o=>{if(o.isSkinnedMesh)sourceSkins.push(o);});
  sourceSkins.forEach(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    mesh.skeleton.update();
    const originalGeometry=mesh.geometry,originalMaterial=mesh.material,geometry=originalGeometry.clone();
    const base=new Float32Array(geometry.attributes.position.array),normals=geometry.attributes.normal.array;
    const mask=new Float32Array(geometry.attributes.position.count*3),restMetres=new Float32Array(base.length),metresPerVertexUnit=new Float32Array(geometry.attributes.position.count);
    const ids=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);
    for(let i=0;i<geometry.attributes.position.count;i++) {
      mesh.getVertexPosition(i,tmp).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverseRoot);
      tmp.toArray(restMetres,i*3);
      // This GLB has a 100x internal skin binding transform. Mesh worldScale
      // alone is therefore not the scale of a displaced source vertex. Measure
      // a unit normal through the actual weighted skin transform once per vertex.
      const displaced=new T.Vector3().fromArray(base,i*3).add(new T.Vector3().fromArray(normals,i*3));
      mesh.applyBoneTransform(i,displaced).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverseRoot);
      metresPerVertexUnit[i]=displaced.distanceTo(tmp);
      if(!Number.isFinite(metresPerVertexUnit[i])||metresPerVertexUnit[i]<1e-6)throw new Error('人物蒙皮尺度无效，不能可靠试穿。');
      let arm=0,spine=0,hand=0,foot=0;
      for(let k=0;k<4;k++) {
        const name=names[ids.getComponent(i,k)]||'',w=weights.getComponent(i,k);
        if(/^(Left|Right)(Arm|ForeArm)$/.test(name))arm+=w;
        if(/^Spine/.test(name))spine+=w;
        if(/^(Left|Right)Hand/.test(name))hand+=w;
        if(/^(Left|Right)(Foot|Toe)/.test(name))foot+=w;
        for(const side of ['Left','Right'])for(const slot of ['Hand','Foot']) {
          if(w>.4&&name.startsWith(side+slot))bounds[side+slot].expandByPoint(tmp);
        }
      }
      const rearPack=tmp.z<-.22&&Math.abs(tmp.x)<.23&&tmp.y>.92&&tmp.y<1.52;
      const shell=(rearPack?0:Math.max(smooth(.25,.8,spine),smooth(.2,.7,arm)))*(1-smooth(.12,.6,hand))*smooth(.84,1.03,tmp.y)*(1-smooth(1.54,1.68,tmp.y));
      const glove=smooth(.3,.85,hand),boot=smooth(.3,.85,foot);
      mask.set([shell,glove,boot],i*3);
      if(shell>.3)regions.shell++;if(glove>.3)regions.gloves++;if(boot>.3)regions.footwear++;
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
          float textileLight=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*2.3,.24,1.2);
          diffuseColor.rgb=mix(diffuseColor.rgb,equipmentShell*textileLight,vEquipmentRegion.x*equipmentEnabled);
          diffuseColor.rgb=mix(diffuseColor.rgb,equipmentGloves*(.62+textileLight*.45),vEquipmentRegion.y*equipmentEnabled);
          diffuseColor.rgb=mix(diffuseColor.rgb,equipmentBoots*(.42+textileLight*.55),vEquipmentRegion.z*.62*equipmentEnabled);
          float seam=pow(abs(sin(vEquipmentPosition.y*58.)),18.);
          diffuseColor.rgb*=1.-seam*.17*vEquipmentRegion.x*equipmentQuilt*equipmentEnabled;
          float regionFocus=equipmentFocus==1.?vEquipmentRegion.x:equipmentFocus==2.?vEquipmentRegion.y:equipmentFocus==3.?vEquipmentRegion.z:0.;
          diffuseColor.rgb+=vec3(.025,.020,.010)*regionFocus*equipmentEnabled;
        `);
      };
      material.customProgramCacheKey=()=>`${old.customProgramCacheKey?.()||''}|${APPEARANCE_VERSION}`;
      return material;
    });
    mesh.geometry=geometry;mesh.material=Array.isArray(originalMaterial)?materials:materials[0];
    originals.push({mesh,geometry:originalGeometry,material:originalMaterial});ownedGeometry.add(geometry);
    parts.push({mesh,geometry,base,normals,mask,restMetres,uniforms,metresPerVertexUnit});
  });
  if(!parts.length||!regions.shell||!regions.gloves||!regions.footwear) {
    originals.forEach(({mesh,geometry,material})=>{mesh.geometry=geometry;mesh.material=material;});
    ownedGeometry.forEach(g=>g.dispose());ownedMaterial.forEach(m=>m.dispose());
    throw new Error('人物蒙皮分区不完整，不能显示真实试穿。');
  }

  function clearAttachments() {
    if(!attachmentRoot)return;
    const geometries=new Set(),materials=new Set(),collect=o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)list(o.material).forEach(m=>materials.add(m));};
    attachmentRoot.traverse(collect);
    // Some groups are reparented to bones, so they are tracked explicitly.
    for(const child of attachmentRoot.userData.attached||[]) {
      child.traverse(collect);
      child.removeFromParent();
    }
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());attachmentRoot.removeFromParent();attachmentRoot=null;
  }
  function mergeRigid(group) {
    group.updateWorldMatrix(true,true);
    const inverse=group.matrixWorld.clone().invert(),batches=new Map(),sources=[];
    group.traverse(o=>{if(!o.isMesh)return;const material=o.material,key=material.uuid;
      if(!batches.has(key))batches.set(key,{material,position:[],normal:[],uv:[],slot:o.userData.appearanceSlot});
      const batch=batches.get(key),geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
      batch.position.push(geometry.attributes.position.array);batch.normal.push(geometry.attributes.normal.array);batch.uv.push(geometry.attributes.uv.array);sources.push({mesh:o,temporary:geometry});
    });
    const join=arrays=>{const result=new Float32Array(arrays.reduce((sum,a)=>sum+a.length,0));let offset=0;for(const a of arrays){result.set(a,offset);offset+=a.length;}return result;};
    for(const {mesh,temporary}of sources){mesh.geometry.dispose();temporary.dispose();mesh.removeFromParent();}
    for(const batch of batches.values()) {
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(join(batch.position),3));geometry.setAttribute('normal',new T.BufferAttribute(join(batch.normal),3));geometry.setAttribute('uv',new T.BufferAttribute(join(batch.uv),2));
      const mesh=new T.Mesh(geometry,batch.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.appearanceSlot=batch.slot;group.add(mesh);
    }
  }
  function assemble(appearance) {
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
      const boot=APPEARANCE_ITEMS[appearance.slots.footwear],sole=new T.Group();sole.userData.appearanceSlot='footwear';container.add(sole);
      const footCenter=footBox.getCenter(new T.Vector3()),footSize=footBox.getSize(new T.Vector3());sole.position.set(footCenter.x,footBox.min.y+.009,footCenter.z);
      const width=Math.max(.085,Math.min(.148,footSize.x*.75)),length=Math.max(.17,Math.min(.276,footSize.z*.82));
      const w=width*.5,l=length*.5,thickness=Math.min(boot.sole,.011);
      const rubber=new T.Shape();
      rubber.moveTo(-w*.58,l);
      rubber.quadraticCurveTo(-w*.88,l,-w*.83,l*.58);
      rubber.quadraticCurveTo(-w*.55,l*.04,-w*.94,-l*.43);
      rubber.quadraticCurveTo(-w,-l,-w*.53,-l);
      rubber.quadraticCurveTo(.03,-l*1.08,w*.62,-l*.92);
      rubber.quadraticCurveTo(w,-l*.78,w*.91,-l*.37);
      rubber.quadraticCurveTo(w*.63,l*.18,w*.81,l*.65);
      rubber.quadraticCurveTo(w*.78,l,w*.46,l);
      rubber.lineTo(-w*.58,l);
      const outsole=new T.ExtrudeGeometry(rubber,{depth:thickness,curveSegments:6,bevelEnabled:false});
      outsole.rotateX(-Math.PI/2);
      outsole.translate(0,-thickness*.5,0);
      add(sole,outsole,'#303331',[0,0,0]);
      if(boot.teeth) {
        const rail=.007;
        for(const side of [-1,1]) {
          const supports=[[side*w*.75,-l*.70],[side*w*.93,-l*.29],[side*w*.62,l*.30],[side*w*.73,l*.77]];
          const path=supports.map(([x,z])=>new T.Vector3(x,-thickness*.5,z));
          add(sole,new T.TubeGeometry(new T.CatmullRomCurve3(path),12,rail,5,false),'#707e80',[0,0,0],true);
        }
        add(sole,new T.BoxGeometry(.023,.007,length*.77),'#707e80',[0,-thickness*.58,0],true);
        const count=boot.teeth/2;
        for(const sign of [-1,1])for(let i=0;i<count;i++) {
          const z=-length*.39+i*length*.78/(count-1);
          const tooth=add(sole,new T.ConeGeometry(boot.teeth===12?.008:.006,boot.teeth===12?.032:.016,3), '#aab4b6',[sign*width*(z>0?.36:.42),-thickness*.5-(boot.teeth===12?.013:.005),z],true);tooth.rotation.z=Math.PI;
        }
        if(boot.teeth===12)for(const sign of [-1,1]) {const front=add(sole,new T.BoxGeometry(.012,.008,.05),'#b5bec0',[sign*.035,0,length*.5+.018],true);front.rotation.x=-.18;}
        const strap=add(sole,new T.TorusGeometry(width*.52,.006,4,18),'#484d43',[0,.05,-length*.12]);strap.rotation.y=Math.PI/2;strap.scale.x=1.4;
      }
      attach(sole,bones[side+'Foot']);
    }
    const back=new T.Group();back.userData.appearanceSlot='oxygen';container.add(back);back.position.set(0,1.205,-.365);
    const oxygen=APPEARANCE_ITEMS[appearance.slots.oxygen];
    for(let i=0;i<oxygen.count;i++) {
      const x=oxygen.count===2?(i-.5)*.103:.105;
      add(back,new T.CylinderGeometry(oxygen.radius,oxygen.radius,oxygen.length,14),oxygen.color,[x,0,-.025],true);
      add(back,new T.SphereGeometry(oxygen.radius,12,8),oxygen.color,[x,oxygen.length/2,-.025],true).scale.y=.55;
      add(back,new T.SphereGeometry(oxygen.radius,12,8),oxygen.color,[x,-oxygen.length/2,-.025],true).scale.y=.55;
      add(back,new T.CylinderGeometry(.012,.012,.034,8),'#aa9e6d',[x,oxygen.length/2+.024,-.025],true);
      for(const y of [-oxygen.length*.28,oxygen.length*.28]) {
        const band=add(back,new T.TorusGeometry(oxygen.radius+.003,.006,4,16),'#303e3d',[x,y,-.025]);band.rotation.x=Math.PI/2;
      }
    }
    const axe=APPEARANCE_ITEMS[appearance.slots.iceTool],axeGroup=new T.Group();axeGroup.userData.appearanceSlot='iceTool';back.add(axeGroup);axeGroup.position.set(-.17,-.02,-.015);axeGroup.rotation.z=-.19;
    const curve=new T.CatmullRomCurve3([new T.Vector3(0,-axe.length/2,0),new T.Vector3(axe.bend,-.02,0),new T.Vector3(0,axe.length/2,0)]);
    add(axeGroup,new T.TubeGeometry(curve,12,.012,7,false),axe.color,[0,0,0]);
    const head=add(axeGroup,new T.BoxGeometry(axe.pick,.025,.026),'#aeb9bb',[axe.pick*.15,axe.length/2,0],true);head.rotation.z=-.16;
    const pick=add(axeGroup,new T.ConeGeometry(.016,.085,3),'#9aa8a9',[axe.pick*.57,axe.length/2-.025,0],true);pick.rotation.z=Math.PI*.85;
    add(axeGroup,new T.CylinderGeometry(.017,.015,.12,8),'#2e3c3b',[0,-axe.length/2+.06,0]);
    for(const y of [-.10,.15])add(back,new T.BoxGeometry(.34,.018,.014),'#374440',[0,y,.015]);
    attach(back,bones.Spine2);
    return container;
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
      if(stray){const previous=attachmentRoot;attachmentRoot=stray;clearAttachments();attachmentRoot=previous;}throw error;
    }}
    clearAttachments();attachmentRoot=replacement;
    for(const part of parts) {
      const {geometry,base,normals,mask,restMetres,uniforms,metresPerVertexUnit}=part,pos=geometry.attributes.position.array;
      const shell=next&&APPEARANCE_ITEMS[next.slots.shell],gloves=next&&APPEARANCE_ITEMS[next.slots.gloves],boots=next&&APPEARANCE_ITEMS[next.slots.footwear];
      uniforms.enabled.value=next?1:0;
      if(next){uniforms.shell.value.set(shell.color);uniforms.gloves.value.set(gloves.color);uniforms.boots.value.set(boots.color);uniforms.quilt.value=shell.quilting?1:0;}
      for(let i=0;i<base.length;i+=3) {
        const quilt=next?shell.quilting*Math.pow(.5+.5*Math.sin(restMetres[i+1]*58),3):0;
        const offset=next?((shell.padding+quilt)*mask[i]+gloves.padding*mask[i+1]+boots.padding*mask[i+2])/metresPerVertexUnit[i/3]:0;
        normal.fromArray(normals,i);pos[i]=base[i]+normal.x*offset;pos[i+1]=base[i+1]+normal.y*offset;pos[i+2]=base[i+2]+normal.z*offset;
      }
      geometry.attributes.position.needsUpdate=true;geometry.computeBoundingSphere();geometry.computeBoundingBox();
    }
    current=next;revision++;
    return {status:'applied',revision,slots:current?.slots||null,changed:true};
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
        for(let i=0;i<position.count;i++)box.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse));
      });
      if(box.isEmpty())return null;
      const size=box.getSize(new T.Vector3());
      if(![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)||size.length()<.01)return null;
      return {slotId,min:box.min.toArray(),max:box.max.toArray(),center:box.getCenter(new T.Vector3()).toArray(),size:size.toArray()};
    },
    focusSlot(slotId){const index={shell:1,gloves:2,footwear:3,iceTool:4,oxygen:5}[slotId]||0;parts.forEach(p=>{p.uniforms.focus.value=index;});for(const group of attachmentRoot?.userData.attached||[])group.traverse(o=>{if(o.isMesh)o.material.emissive.set(o.userData.appearanceSlot===slotId?'#0c0904':'#000000');});},
    get current(){return current;},
    stats(){let meshes=0,triangles=0;for(const group of attachmentRoot?.userData.attached||[])group.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {version:APPEARANCE_VERSION,revision,slots:current?.slots||null,regions:{...regions},attachmentMeshes:meshes,attachmentTriangles:triangles};},
    destroy(){if(destroyed)return;destroyed=true;clearAttachments();originals.forEach(({mesh,geometry,material})=>{mesh.geometry=geometry;mesh.material=material;});ownedGeometry.forEach(g=>g.dispose());ownedMaterial.forEach(m=>m.dispose());ownedGeometry.clear();ownedMaterial.clear();},
  };
}
