import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {routeFrame} from './trail-route.mjs';
import {trailSun} from './trail-sky.mjs';

const figureUrl = new URL('./assets/national-trails/anacapa-crossing/point-visitor.glb', import.meta.url).href;
const clastUrl = new URL('./assets/national-trails/anacapa-crossing/clast-grain.webp', import.meta.url).href;
const TAU = Math.PI * 2;

// NPS documents restoration with island-collected seed, and easily eroded soils.
// The work party, tools, and individual soil exposures are seasonal scene reconstructions.
export function anacapaTrailLife(T, root, route, sample) {
  const field = new T.Group(), banks = new T.Group();
  root.add(field, banks);
  const geometries = new Set(), materials = new Set(), textures = new Set();
  let disposed = false, pending = false, retryAt = 0;
  function mesh(group, geometry, material) {
    geometries.add(geometry); materials.add(material);
    const object = new T.Mesh(geometry, material);
    group.add(object);
    return object;
  }
  function lambert(color, options = {}) {
    return new T.MeshLambertMaterial({color, ...options});
  }
  const box = new T.BoxGeometry(), tube = new T.CylinderGeometry(1, 1, 1, 7);
  const up = new T.Vector3(0, 1, 0);
  function part(group, geometry, material, x, y, z, w, h, d) {
    const object = mesh(group, geometry, material);
    object.position.set(x, y, z); object.scale.set(w, h, d);
    return object;
  }
  function rod(group, material, from, to, radius) {
    const direction = new T.Vector3().subVectors(to, from);
    const object = mesh(group, tube, material);
    object.position.copy(from).lerp(to, .5);
    object.scale.set(radius, direction.length(), radius);
    object.quaternion.setFromUnitVectors(up, direction.normalize());
    return object;
  }
  function ground(station, side) {
    const p = routeFrame(route, station, side);
    return new T.Vector3(p.x, sample(p.x,p.z), p.z);
  }
  const kraft = lambert(0xb6895a), canvas = lambert(0x5c7165), ink = lambert(0x453e32);
  const timber = lambert(0x947246), sheet = lambert(0xd9c8a1), stem = lambert(0x7a653a);
  const fieldLocations = [
    {station:430, side:-1.48, bearing:.94, bend:.30},
    {station:484, side:1.57, bearing:-1.06, bend:.97}
  ];
  function fieldPress(parent) {
    // Two slatted boards, drying papers and crossing webbing. The open upper board
    // is propped beside the bundle; its raking shadow and gap read from the trail.
    for (const open of [false, true]) {
      const lid = new T.Group(); parent.add(lid);
      if (open) {lid.position.set(.29,.15,.065);lid.rotation.z=-.68;}
      for (let i=0; i<5; i++) part(lid,box,timber,(i-2)*.073,.048,0,.052,.026,.56);
      for (const z of [-.19,.19]) part(lid,box,timber,0,.071,z,.39,.027,.032);
    }
    for(let i=0;i<3;i++) part(parent,box,sheet,.012,.087+i*.012,-.01,.344,.009,.475);
    for(const z of [-.15,.15])part(parent,box,canvas,0,.121,z,.36,.011,.021);
    const stalk=new T.Vector3(-.07,.14,-.19);
    for(let i=0;i<5;i++){
      const tip=new T.Vector3(.03+i*.019,.142,.06+i*.021);
      rod(parent,stem,stalk,tip,.0028);
      part(parent,box,kraft,tip.x,.146,tip.z,.018,.007,.026).rotation.y=i*.42;
    }
  }
  const people = fieldLocations.map(({station,side,bearing,bend}, index) => {
    const pos=ground(station,side), frame=routeFrame(route,station);
    const group=new T.Group();group.position.copy(pos);group.rotation.y=frame.yaw+bearing;field.add(group);
    const equipment=new T.Group();
    equipment.position.copy(ground(station+(index?-1.35:1.1),side*1.12));
    equipment.rotation.y=frame.yaw+.25;field.add(equipment);
    if(index===0) fieldPress(equipment);
    else {
      // A low open collecting satchel, with folded paper packets protruding.
      part(equipment,box,canvas,0,.12,0,.32,.24,.23);
      for(let i=0;i<3;i++)part(equipment,box,kraft,(i-1)*.075,.245+i*.009,-.009,.067,.083,.033).rotation.z=.13*(i-1);
      const strap=new T.CatmullRomCurve3([new T.Vector3(-.14,.22,0),new T.Vector3(-.085,.39,.016),new T.Vector3(.1,.42,.045),new T.Vector3(.15,.215,.022)]);
      mesh(equipment,new T.TubeGeometry(strap,12,.012,5,false),canvas);
    }
    const packet=new T.Group();group.add(packet);
    part(packet,box,kraft,0,0,0,.152,.172,.045);
    part(packet,box,sheet,-.012,.005,.025,.092,.047,.003);
    part(packet,box,ink,-.010,.011,.028,.054,.004,.002);
    const brim=mesh(group,new T.LatheGeometry([[.01,.04],[.069,.046],[.096,.014],[.111,-.004],[.149,-.018],[.147,-.022]].map(([x,y])=>new T.Vector2(x,y)),24),lambert(index?0x68706a:0xa68b59,{side:T.DoubleSide}));
    group.visible=false;
    return {group,equipment,pos,bend,index,packet,brim,body:null};
  });
  const sun=trailSun(T,'anacapa-crossing');
  function shadow(person) {
    const g=new T.BufferGeometry(), a=[],colors=[],ix=[];
    const dx=-sun.x/sun.y,dz=-sun.z/sun.y;
    const long=Math.hypot(dx,dz),nx=dz/long,nz=-dx/long;
    const centres=[[0,.1,.20],[.42,.25,.24],[1.0,.24,.20],[1.40,.13,.19]];
    for(const [height,width,alpha] of centres){
      const start=a.length/3;
      for(let i=0;i<12;i++){
        const angle=i*TAU/12;
        const x=person.pos.x+dx*height+Math.cos(angle)*nx*width+Math.sin(angle)*dx*.28;
        const z=person.pos.z+dz*height+Math.cos(angle)*nz*width+Math.sin(angle)*dz*.28;
        a.push(x,sample(x,z)+.025,z);colors.push(.07,.055,.031,0);
      }
      const x=person.pos.x+dx*height,z=person.pos.z+dz*height;
      a.push(x,sample(x,z)+.027,z);colors.push(.07,.055,.03,alpha);
      for(let i=0;i<12;i++)ix.push(start+12,start+i,start+(i+1)%12);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(ix);
    person.shade=mesh(field,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    person.shade.visible=false;
  }
  people.forEach(shadow);

  function bodyPose(point, bend) {
    const upper=T.MathUtils.smoothstep(point.y,.62,1.02),angle=bend*upper;
    const y=point.y-.77,z=point.z;
    point.y=.77+y*Math.cos(angle)-z*Math.sin(angle);
    point.z=z*Math.cos(angle)+y*Math.sin(angle);
    return point;
  }
  async function loadCrew() {
    pending=true;
    try {
      const gltf=await new GLTFLoader().loadAsync(figureUrl);
      const source=gltf.scene.getObjectByName('Photographer');
      if(!disposed) for(const person of people){
        const geo=source.geometry.clone(),p=geo.attributes.position, color=geo.attributes.color;
        const v=new T.Vector3(),base=new T.Vector3(),tint=new T.Color();
        // Bake a field notebook stance and a forward reach into the same light
        // geometry. Transform the sparse arm poses through the same bend as the base.
        for(let i=0;i<p.count;i++){
          base.fromBufferAttribute(p,i);
          for(const m of geo.morphAttributes.position ?? []){
            v.fromBufferAttribute(m,i).add(base);bodyPose(v,person.bend);
            v.sub(bodyPose(new T.Vector3().copy(base),person.bend));m.setXYZ(i,v.x,v.y,v.z);
          }
          bodyPose(v.copy(base),person.bend);p.setXYZ(i,v.x,v.y,v.z);
          tint.fromBufferAttribute(color,i);
          if(base.y>.75&&base.y<1.48&&tint.r>tint.b*1.28){
            const brightness=.45+.67*Math.max(tint.r,tint.g);
            const target=person.index?0x7c8e7d:0x967b44;tint.setHex(target).multiplyScalar(brightness);
            color.setXYZ(i,tint.r,tint.g,tint.b);
          }
        }
        geo.computeVertexNormals();geo.computeBoundingSphere();
        person.body=mesh(person.group,geo,source.material.clone());person.body.updateMorphTargets();
        person.brim.position.copy(bodyPose(new T.Vector3(-.005,1.677,-.045),person.bend));
        person.brim.rotation.x=person.bend;
      }
      source.geometry.dispose();source.material.dispose();
    } catch {retryAt=performance.now()+15000;} finally {pending=false;}
  }

  // Registered DEM cross-slope changes sign here. Expose the uphill bank on
  // each side of that saddle. Soil, roots and runoff fans are below DEM resolution.
  const bankGroups=[];
  const faceMaterial=lambert(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const grain=new T.TextureLoader().load(clastUrl);textures.add(grain);
  grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;faceMaterial.map=grain;
  const rootMat=lambert(0x977b56),chipMat=lambert(0xffffff);
  const chipsGeometry=new T.IcosahedronGeometry(1,0); geometries.add(chipsGeometry);materials.add(chipMat);
  function cutMouth(patch, station, sign, scale, random, chips) {
    const pos=[],rgb=[],uv=[],tri=[],tone=new T.Color();
    function vertex(p, tint, shade, u, v){
      pos.push(p.x,p.y,p.z);
      tone.setHex(tint).multiplyScalar(shade);rgb.push(tone.r,tone.g,tone.b);uv.push(u,v);
      return pos.length/3-1;
    }
    // Interlocking, weathered shoulders flank the mouth of a rill. Their lower
    // margins are buried. A player on the tread can inspect the broken faces.
    function ledge(s0, side, long, wide, high, rotation) {
      const count=9, facet=0.65+.3*random(), cracks=[];
      for(let i=0;i<=count;i++)cracks.push(.12+.18*random());
      const base=pos.length/3, across=[-.16,.00,.085,.18,.31,.63,1.23];
      const tones=[0x81776a,0x938370,0xaa9681,0x8e7d6a,0x9c8971,0x98856d,0x96816a];
      for(let i=0;i<=count;i++){
        const t=i/count, ds=(t-.5)*long*2;
        const silhouette=Math.sin(Math.PI*t)**.65;
        const jagged=wide*(Math.sin(t*8.8+rotation)*.22+.10*Math.sin(t*18))+ds*Math.sin(rotation)*.36;
        for(let j=0;j<across.length;j++){
          const cross=across[j], lateral=side+jagged+cross*wide;
          const p=ground(s0+ds,sign*lateral);
          // Expose a broken downhill face. The upslope half and both ends
          // die into the measured surface, so there is no freestanding table top.
          const rim=(.45+.55*silhouette)*(i===3||i===7?facet:1);
          const cuts=[-.08,.025,cracks[i],.49,.58,.23,-.10];
          p.y+=high*silhouette*rim*cuts[j]-.017;
          vertex(p,tones[j],.88+.13*random(),p.x*.73+p.z*.23,p.z*.66+p.y*.49);
          if(i&&j){const n=base+i*across.length+j,a=n-across.length;
            tri.push(n,n-1,a-1,n,a-1,a);}
        }
      }
    }
    // The blocks sit in two unequal lobes, with an actual open, lower chute
    // between them. The uphill side and the delta turn with the surveyed slope.
    for(const [s,side,l,w,h,angle] of [
      [-4.2,3.65,2.7,1.18,.44,.27],[-2.0,2.94,1.83,.94,.52,-.38],
      [1.8,3.95,2.22,1.48,.68,.42],[3.9,2.74,1.43,.91,.41,.72],
      [6.0,4.23,2.18,1.14,.47,-.25],[.32,6.05,1.85,1.0,.39,-.45]
    ])ledge(station+s*scale,side*scale,l*scale,w*scale,h*scale,angle);
    // Fine and coarse material separate downhill. A shallow tongue of pebbles
    // spreads across the tread flush to the ground; the opposite bank has the fan.
    for(let k=0;k<175;k++){
      const along=random(),fan=.26+along*along*3.6,spread=(random()+random()-1)*fan;
      const side=(4.5-10*along)*scale, s=station+(1.0+2.0*along+spread+.37*Math.sin(5*along))*scale;
      const p=ground(s,side*sign),inRoad=Math.abs(side)<1.3;
      const size=(inRoad?.016+random()*.044:.038+random()**2*.22)*(1.06-.27*along);
      chips.push({p,size,scale:inRoad?.27:.40+random()*.30,yaw:random()*TAU,tint:[0x827c70,0xbda789,0x9f9079,0xb5a089][k%4]});
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(tri);g.computeVertexNormals();g.computeBoundingSphere();mesh(patch,g,rockFace);
  }
  const rockFace=lambert(0xffffff,{vertexColors:true,side:T.DoubleSide,map:grain,flatShading:true});
  const banksAt=[
    [849,46,-1,.64,883,1.0], [902,31,-1,.61,922,1.15], [947,24,1,.47,957,.91], [977,34,1,.59,995,1.07]
  ];
  for(const [start,length,sign,peak,mouth,scale] of banksAt) {
    const patch=new T.Group();banks.add(patch);
    bankGroups.push({patch,position:ground(start+length/2,sign*2)});
    const positions=[],colors=[],uv=[],indices=[],chips=[];
    let seed=start*7429;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const stone=new T.Color(),hues=[0xbdaa8f,0x7e7366,0x9e8167,0x806a53,0x9f805c,0xab916e,0xaf9674];
    const edge=s=>1.65+.20*Math.cos(s*.62)+.17*Math.sin(s*.31);
    const height=s=>peak*Math.sin(Math.PI*s/length)**.72*(.13+.78*(.5+.5*Math.sin(s*.44+start))+.07*Math.sin(s*1.7));
    const rows=Math.ceil(length/.45);
    for(let i=0;i<=rows;i++){
      const s=i*length/rows, lip=edge(s), h=height(s),width=Math.sin(Math.PI*s/length)**.6;
      const profile=[[-.53,.008],[-.12,.015],[.05,.22],[.17,.46],[.21,.78],[.31,1.0],[1.45,.00]];
      for(let j=0;j<profile.length;j++){
        const [side,level]=profile[j],p=ground(start+s,sign*(lip+side*width));
        p.y+=level*h+.016;positions.push(p.x,p.y,p.z);uv.push(s*.78,level*h*2.4+side*.68);
        stone.setHex(hues[j]).multiplyScalar(.87+.14*random());colors.push(stone.r,stone.g,stone.b);
        if(i>0&&j>0){const n=i*profile.length+j,prev=n-profile.length;indices.push(n,n-1,prev-1,n,prev-1,prev);}
      }
      if(i%3===1&&h>.13){
        for(let j=0;j<3;j++){
          const side=lip-.28-random()*.46,p=ground(start+s+random()*.6,sign*side),size=.035+random()*.067;
          chips.push({p,size,scale:.45+random()*.38,yaw:random()*TAU,tint:random()>.45?0x897f72:0xb49b7c});
        }
      }
      if(i%13===5&&h>.25){
        // A root exposed in the cross-section runs out from under an intact lip,
        // forks down the face, then disappears into the talus.
        const knots=[[0,.45,.93],[.18,.23,.79],[.36,.18,.48],[.58,.03,.26],[.76,-.13,.12]];
        const v=knots.map(([d,side,y])=>{const p=ground(start+s+d,sign*(edge(s+d)+side));p.y+=h*y+.034;return p;});
        mesh(patch,new T.TubeGeometry(new T.CatmullRomCurve3(v),9,.015,5,false),rootMat);
        const tip=ground(start+s+.05,sign*(edge(s)-.03));tip.y+=h*.14;
        rod(patch,rootMat,v[2],tip,.008);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();mesh(patch,g,faceMaterial);
    cutMouth(patch,mouth,sign,scale,random,chips);
    const scatter=new T.InstancedMesh(chipsGeometry,chipMat,chips.length), dummy=new T.Object3D();
    chips.forEach(({p,size,scale,yaw,tint},i)=>{
      dummy.position.copy(p);dummy.position.y+=size*.22;
      dummy.scale.set(size*1.5,size*scale,size*.88);dummy.rotation.set(.19,yaw,.25);dummy.updateMatrix();
      scatter.setMatrixAt(i,dummy.matrix);scatter.setColorAt(i,stone.setHex(tint));
    });
    scatter.computeBoundingSphere();patch.add(scatter);patch.userData.scatter=scatter;
  }
  function update({foot,zoom,elapsed}) {
    for(const {patch,position} of bankGroups)patch.visible=zoom<155&&Math.hypot(foot[0]-position.x,foot[2]-position.z)<86;
    let fieldVisible=false;
    for(const person of people) {
      const distance=Math.hypot(foot[0]-person.pos.x,foot[2]-person.pos.z);
      const visible=zoom<155&&distance<90;
      fieldVisible||=visible;person.equipment.visible=visible&&distance<48;
      person.group.visible=person.shade.visible=Boolean(visible&&person.body);
      if(!person.group.visible)continue;
      // Reading the packet and tipping seed heads use the walking world's clock.
      const t=elapsed/((person.index?17:23))+person.index*.37,gesture=.5-.5*Math.cos(t*TAU);
      const arm=person.index?.06+.32*gesture:.24+.50*gesture;
      person.body.morphTargetInfluences[0]=1-Math.abs(arm*2-1);
      person.body.morphTargetInfluences[1]=Math.max(0,arm*2-1);
      const y=.94+.54*arm,z=.225+.105*(1-Math.abs(arm*2-1))-.017*arm;
      person.packet.position.copy(bodyPose(new T.Vector3(-.017,y-.035,z+.027),person.bend));
      person.packet.rotation.set(person.bend+.22*(1-gesture),0,.12);
    }
    field.visible=fieldVisible;
    if(fieldVisible&&!pending&&!people[0].body&&performance.now()>retryAt)loadCrew();
  }
  function dispose() {
    disposed=true;field.removeFromParent();banks.removeFromParent();
    for(const {patch} of bankGroups)patch.userData.scatter.dispose();
    for(const set of [geometries,materials,textures])for(const resource of set)resource.dispose();
  }
  function blocked(x,z,padding){
    return people.some(person=>person.body && Math.hypot(x-person.pos.x,z-person.pos.z)<.22+padding);
  }
  return {update,blocked,dispose};
}
