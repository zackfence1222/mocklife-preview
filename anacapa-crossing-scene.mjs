import {terraceGulls} from './anacapa-terrace-gulls.mjs';
import {anacapaPelicans} from './anacapa-pelicans.mjs';
import {plateauCover} from './anacapa-plateau-cover.mjs';
import {islandRockLife} from './anacapa-rock-life.mjs';
import {anacapaTrailLife} from './anacapa-trail-life.mjs';
import {pointVisitor} from './anacapa-point-visitor.mjs';
import {lastSection,routeFrame} from './trail-route.mjs';
import {makeTrailLandmarks,dryIslandShrub} from './trail-landmarks.mjs';
import {westGullFlights,westViewingArea} from './anacapa-west-point.mjs';
import {westShoulderPlants} from './anacapa-terrace-plants.mjs';

const asset=name=>new URL('./assets/national-trails/'+name,import.meta.url).href;

export async function buildAnacapaCrossing(T,scene,opts){
  const {route,sample,signal}=opts;
  const response=await fetch(asset('anacapa-crossing/shore-scene.json'),{signal});
  if(!response.ok)throw new Error('岛上地物暂未载入');
  const data=await response.json();
  signal?.throwIfAborted();
  // Only the last 160 m were furnished by the original hand-dressed site.
  // Preserve those assets in place without generating 1.57 km of startup geometry.
  const gullFlights=westGullFlights(T,sample);
  const surveyEnd=opts.manifest.surveyedLengthM??route.at(-1)[3];
  const surveyedRoute=route.filter(row=>row[3]<=surveyEnd);
  const west=makeTrailLandmarks(T,scene,{...opts,id:'anacapa',route:lastSection(surveyedRoute,160),flightOverride:gullFlights.pose});
  // The island tread is baked into the registered surface. The inherited west
  // dressing still supplies its stones, fine grass and moving colony.
  const inheritedTread=scene.getObjectByName('Natural compacted tread');
  if(inheritedTread)inheritedTread.material.visible=false;
  const root=new T.Group();root.name='East Anacapa upper landing, station and plateau';scene.add(root);
  const coastClock=opts.terrainMaterials?.find(material=>material.uniforms?.coastTime)?.uniforms.coastTime;
  const overlook=westViewingArea(T,sample,route);
  const geos=new Set(),mats=new Set(),textures=new Set(),drawBatches=[],solids=[];
  let dead=false;
  function ownGeo(g){ geos.add(g);return g; }
  function material(c){const m=new T.MeshStandardMaterial({color:c,roughness:.92});mats.add(m);return m;}
  function add(g,mat,p,x,y,z,sx=1,sy=1,sz=1){
    const mesh=new T.Mesh(g,mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);p.add(mesh);return mesh;
  }
  const loader=new T.TextureLoader();
  function bind(mat,name,repeat=true){
    loader.load(asset(name),tex=>{
      if(dead){tex.dispose();return;}
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;if(repeat) tex.wrapS=tex.wrapT=T.RepeatWrapping;
      textures.add(tex);mat.map=tex;mat.needsUpdate=true;
    },undefined,()=>{});
  }
  const box=ownGeo(new T.BoxGeometry()),stick=ownGeo(new T.CylinderGeometry(1,1,1,9)),rockG=ownGeo(new T.SphereGeometry(1,7,4));
  // A chipped weathered upper face and a rounded buried base. The same 42-face
  // master and field-derived stone grain are instanced for every clast.
  const clastMaterial=material(0xffffff);
  bind(clastMaterial,'anacapa-crossing/clast-grain.webp');
  const rockVertices=rockG.attributes.position;
  for(let i=0;i<rockVertices.count;i++){
    const x=rockVertices.getX(i),y=rockVertices.getY(i),z=rockVertices.getZ(i);
    const wear=1.+.105*Math.sin(3.4*x+1.7*z)*Math.cos(2.3*y-.8*x);
    rockVertices.setXYZ(i,x*wear+.21*y,Math.min(y*wear,.64+.18*x-.14*z),z*wear-.16*y+.07*x);
  }
  rockG.computeVertexNormals();rockG.computeBoundingSphere();
  const footing=material(0x858074), tile=material(0xc3ab93), wall=material(0xd5d1b7);
  const recess=material(0x454c49),trim=material(0xc6bead),pane=material(0x657878),metal=material(0x455356);
  const galvanised=material(0x8a9594);
  const plantM=material(0xffffff),clump=ownGeo(new T.IcosahedronGeometry(1,0));
  function beamBetween(p,a,b,r,mat=metal){
    const v=new T.Vector3(...a),w=new T.Vector3(...b),direction=w.clone().sub(v);
    const m=add(stick,mat,p,0,0,0,r,direction.length(),r);
    m.position.copy(v.add(w).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
  }
  function building(h){
    const g=new T.Group();root.add(g);const R=h.angle,L=h.length,W=h.width,H=Math.max(2.7,Math.min(4.3,W*.39));
    g.rotation.y=-R;g.position.set(h.x,sample(h.x,h.z),h.z);
    const slant=.23,roofW=(W*.5+.43)/Math.cos(slant);
    add(box,footing,g,0,-.35,0,L+.5,.92,W+.5);
    add(box,wall,g,0,H*.5,0,L,H,W);
    // Close the end gables and mark a recessed, shaded entrance on each facade.
    const rise=Math.tan(slant)*W*.5;
    for(const sign of [-1,1]){
      const attic=ownGeo(new T.BufferGeometry());
      const vertices=[sign*L*.5,H,-W*.5, sign*L*.5,H,W*.5, sign*L*.5,H+rise,0];
      attic.setAttribute('position',new T.Float32BufferAttribute(vertices,3));attic.setIndex(sign<0?[0,1,2]:[2,1,0]);attic.computeVertexNormals();
      add(attic,wall,g,0,0,0);
      const ox=sign*(L*.5+.045);
      add(box,recess,g,ox,1.08,0,.10,2.14,.99);
      add(box,trim,g,ox+sign*.07,2.19,0,.23,.12,1.25);
      for(const wz of [-W*.29,W*.29]){
        add(box,recess,g,ox,H*.55,wz,.10,1.34,1.05);add(box,pane,g,ox+sign*.075,H*.55,wz,.05,1.12,.84);
        add(box,trim,g,ox+sign*.115,H*.55,wz,.05,.07,.9);
      }
    }
    for(const sign of [-1,1]){
      const roof=add(box,tile,g,0,H+Math.tan(slant)*W*.25,sign*(W*.25+.10),L+.88,.18,roofW);
      roof.rotation.x=slant*sign;
      add(box,trim,g,0,H-.10,sign*(W*.5+.06),L+.45,.21,.14);
      for(let i=0, n=Math.max(2,Math.floor(L/3.6));i<n;i++){
        const x=L*((i+.5)/n-.5),door=i===1&&sign===1;
        add(box,recess,g,x,door?1.11:H*.56,sign*(W*.5+.012),door?1:1.12,door?2.22:1.34,.05);
        if(!door){
          add(box,pane,g,x,H*.56,sign*(W*.5+.05),.92,1.16,.035);
          add(box,trim,g,x,H*.56,sign*(W*.5+.08),.042,1.18,.04);
          add(box,trim,g,x,H*.56,sign*(W*.5+.08),.94,.05,.04);
          add(box,trim,g,x,H*.56-.69,sign*(W*.5+.07),1.3,.11,.23);
        }
      }
    }
    const ridge=add(stick,tile,g,0,H+Math.tan(slant)*W*.5+.08,0,.14,L+.83,.14);ridge.rotation.z=Math.PI/2;
    solids.push({x:h.x,z:h.z,angle:R,a:L/2,b:W/2});
  }
  data.buildings.forEach(building);
  // NPS places the light on the eastern headland. Aerial roof footprint supplies
  // the plan position. Exterior proportions are a visual reconstruction.
  const [lx,lz]=data.lighthouse,ly=sample(lx,lz);
  const tower=new T.Group();tower.position.set(lx,ly,lz);root.add(tower);
  add(ownGeo(new T.CylinderGeometry(1.64,2.26,8.4,18)),wall,tower,0,4,0);
  add(stick,wall,tower,0,8.35,0,2.2,.38,2.2);add(stick,metal,tower,0,8.57,0,2.1,.13,2.1);
  add(ownGeo(new T.CylinderGeometry(1.15,1.15,1.85,10)),pane,tower,0,9.57,0);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;add(stick,metal,tower,1.16*Math.cos(a),9.57,1.16*Math.sin(a),.057,1.89,.057);}
  add(ownGeo(new T.ConeGeometry(1.52,1.19,12)),metal,tower,0,11.07,0);add(stick,metal,tower,0,11.87,0,.045,.65,.045);
  const [cx,cz]=data.crane,cy=sample(cx,cz);const crane=new T.Group();root.add(crane);crane.position.set(cx,cy,cz);
  add(box,footing,crane,0,.27,0,2.1,.6,2.1);add(stick,metal,crane,0,2.7,0,.34,4.9,.34);
  beamBetween(crane,[0,4.5,0],[3,6,-3.8],.12);beamBetween(crane,[0,2,0],[3,6,-3.8],.12);beamBetween(crane,[3,6,-3.8],[3,2.7,-3.8],.027);
  // The last stair flight meets the upper terrace here on the NPS trace.
  // Only its upper landing is walkable. Its railing and concrete treads show
  // where the visitor came from when looking back over Landing Cove.
  const stair=data.upperStair;
  for(let i=1;i<stair.length;i++){
    const [x0,h0,z0]=stair[i-1],[x1,h1,z1]=stair[i];
    const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),sideX=dz/len,sideZ=-dx/len;
    const count=Math.ceil(Math.max(len/.42,Math.abs(h1-h0)/.19));
    for(let j=0;j<count;j++){
      const u=(j+.5)/count,x=x0+dx*u,z=z0+dz*u,he=h0+(h1-h0)*u;
      const gMin=Math.min(
        sample(x,z),
        sample(x+sideX*.64,z+sideZ*.64),
        sample(x-sideX*.64,z-sideZ*.64),
      )-.36;
      const stepTop=he+.08,stepBot=Math.min(he-.22,gMin),stepH=Math.max(.26,stepTop-stepBot);
      const step=add(box,footing,root,x,(stepTop+stepBot)*.5,z,1.34,stepH,len/count+.06);
      step.rotation.y=Math.atan2(dx,dz);
    }
    for(const side of [-1,1]){
      const sx=sideX*side*.63,sz=sideZ*side*.63;
      beamBetween(root,[x0+sx,h0-.06,z0+sz],[x1+sx,h1-.06,z1+sz],.14,footing);
      beamBetween(root,[x0+sx,h0+1.03,z0+sz],[x1+sx,h1+1.03,z1+sz],.038,galvanised);
      beamBetween(root,[x0+sx,h0+.53,z0+sz],[x1+sx,h1+.53,z1+sz],.022,galvanised);
      const posts=Math.ceil(len/1.7);
      for(let j=0;j<=posts;j++){
        const u=j/posts,px=x0+dx*u+sx,pz=z0+dz*u+sz,py=h0+(h1-h0)*u;
        const groundY=sample(px,pz);
        const postTop=py+1.04,postBot=Math.min(py-.20,groundY-.38),postH=Math.max(1.12,postTop-postBot);
        add(stick,galvanised,root,px,(postTop+postBot)*.5,pz,.036,postH,.036);
        const pierTop=groundY>py+.02?groundY+.01:Math.max(groundY+.08,py-.04);
        const pierBot=groundY-.38,pierH=Math.max(.36,pierTop-pierBot);
        add(box,footing,root,px,(pierTop+pierBot)*.5,pz,.14,pierH,.14);
      }
    }
  }
  // The six genuine footprints can contain hundreds of windows. Upload one
  // static buffer per surface material, keeping the solid meshes in sight tests.
  root.updateMatrixWorld(true);
  const batches=new Map(),structural=[];
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    const bucket=batches.get(obj.material)||{pos:[],normal:[],idx:[]};
    batches.set(obj.material,bucket);structural.push(obj);
    const pos=obj.geometry.attributes.position,norm=obj.geometry.attributes.normal;
    const n=pos.count,base=bucket.pos.length/3,normalMat=new T.Matrix3().getNormalMatrix(obj.matrixWorld),v=new T.Vector3();
    for(let i=0;i<n;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);bucket.pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(norm,i).applyMatrix3(normalMat).normalize();bucket.normal.push(v.x,v.y,v.z);
    }
    const ix=obj.geometry.index;
    for(let j=0;j<(ix?ix.count:n);j++)bucket.idx.push(base+(ix?ix.getX(j):j));
  });
  structural.forEach(mesh=>mesh.removeFromParent());
  for(const [mat,b] of batches){
    const geo=ownGeo(new T.BufferGeometry());
    geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3));
    geo.setIndex(b.idx);geo.computeBoundingSphere();add(geo,mat,root,0,0,0);
  }
  const bushColors=[0x82794c,0x707b55,0x9f9769,0x888867,0x706b51],rockColors=[0x918175,0xac9c8c,0x897b70];
  const grass=new T.MeshLambertMaterial({side:T.DoubleSide,color:0xffffff,alphaTest:.39,transparent:false});
  mats.add(grass);bind(grass,'details/terrace-grass.webp',false);grass.visible=false;
  const blade=ownGeo(new T.PlaneGeometry(1,1,1,1));
  root.add(overlook.mesh,gullFlights.perched);
  const trailLife=anacapaTrailLife(T,root,route,sample);
  const visitor=pointVisitor(T,root,sample);
  const rockLife=islandRockLife(T,sample);root.add(rockLife.group);
  const shoulderPlants=westShoulderPlants(T,route,sample,data.vegetation);
  root.add(...shoulderPlants.meshes);
  const bareShrub=ownGeo(dryIslandShrub(T));
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});mats.add(bark);
  const chunks=new Map();
  const terrace=plateauCover(T,sample);root.add(...terrace.meshes);
  for(const [index,[x,z,size,type]] of data.vegetation.entries()){
    if(terrace.replaces(index))continue;
    if(Math.hypot(x-route.at(-1)[0],z-route.at(-1)[2])<100)continue;
    const cell=Math.floor(x/62)+':'+Math.floor(z/62);
    if(!chunks.has(cell))chunks.set(cell,{plants:[],grasses:[],stones:[],stems:[],x:Math.floor(x/62)*62+31,z:Math.floor(z/62)*62+31});
    const ch=chunks.get(cell),y=sample(x,z);if(!Number.isFinite(y))continue;
    const r=Math.abs(Math.sin(x*.43+z*3.71)), a=r*6.28;
    if(x<147 && type!==2){
      // Mapped canopy patches regain space between stems. The drier open
      // grass between the saddle and north wall keeps its low horizon.
      const sheltered=Math.exp(-((x-69)**2/1150+(z+10)**2/420))+
        Math.exp(-((x-12)**2/180+(z-8)**2/150))+Math.exp(-((x+96)**2/310+(z+18)**2/230));
      if(type===1 && r<sheltered*.72){
        const h=.48+size*1.38;
        ch.stems.push([x,y,z,h*(1.05+.29*r),h,h,a,0xffffff]);
      } else if(r<.85){
        for(let i=0;i<3;i++)ch.grasses.push([x,y+.42*size,z,size*(1.05+.6*r),size*.92,1,a+i*1.05,0xcdbd90]);
      }
      continue;
    }
    if(type===2){
      const shape=.5+.5*Math.sin(x*1.71-z*.87),tone=rockColors[Math.min(2,Math.floor(r*3))];
      ch.stones.push([x,y+.075*size,z,size*(.66+.14*shape),size*(.22+.18*shape),size*(.67-.18*shape),a,tone]);
      if(shape>.68){
        const bx=x+Math.cos(a)*size*.78,bz=z+Math.sin(a)*size*.78,k=size*(.22+.19*r);
        ch.stones.push([bx,sample(bx,bz)+k*.07,bz,k,k*.46,k*.75,a+1.8,tone]);
      }
      continue;
    }
    const tint=bushColors[Math.min(bushColors.length-1,Math.floor(r*bushColors.length))];
    for(let i=0;i<4;i++){
      const b=a+i*2.39,local=size*(1-i*.1),bx=x+Math.cos(b)*size*.43,bz=z+Math.sin(b)*size*.43;
      ch.plants.push([bx,y+local*.23,bz,local*.65,local*.57,local*.56,b,tint]);
    }
    for(let i=0;i<3;i++)ch.grasses.push([x+Math.cos(a)*.31,y+size*.63,z+Math.sin(a)*.31,size*1.6,size*1.43,1,a+i*1.04,0xd8c69b]);
  }
  // Gravel lies in the disturbed shoulders of the path. Clasts thinner than
  // the terrain DEM are material-scale simulation and never alter footing.
  const seed={n:165305};
  const random=()=>{seed.n=(Math.imul(seed.n,1664525)+1013904223)>>>0;return seed.n/4294967296;};
  for(let i=0;i<7500;i++){
    const s=random()*(route.at(-1)[3]-150),side=(random()<.5?-1:1)*(.5+random()**1.7*5),p=routeFrame(route,s,side);
    const key=Math.floor(p.x/62)+':'+Math.floor(p.z/62);
    if(!chunks.has(key))chunks.set(key,{plants:[],grasses:[],stones:[],stems:[],x:Math.floor(p.x/62)*62+31,z:Math.floor(p.z/62)*62+31});
    const size=.014+random()**3*.125,c=rockColors[Math.floor(random()*rockColors.length)];
    chunks.get(key).stones.push([p.x,sample(p.x,p.z)+size*.08,p.z,size,size*.48,size*(.55+random()*.38),random()*6.28,c]);
  }
  const instance=new T.Object3D(),color=new T.Color();
  for(const ch of chunks.values()){
    const meshes=[];
    for(const [instances,geo,mat] of [[ch.plants,clump,plantM],[ch.stones,rockG,clastMaterial],[ch.grasses,blade,grass],[ch.stems,bareShrub,bark]]){
      if(!instances.length)continue;
      const mesh=new T.InstancedMesh(geo,mat,instances.length);
      instances.forEach(([x,y,z,sx,sy,sz,r,c],i)=>{
        instance.position.set(x,y,z);instance.scale.set(sx,sy,sz);instance.rotation.set(0,r,0);instance.updateMatrix();
        mesh.setMatrixAt(i,instance.matrix);mesh.setColorAt(i,color.setHex(c));
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);meshes.push(mesh);
    }
    drawBatches.push({...ch,meshes});
  }
  const pelicans=anacapaPelicans(T,root,sample);
  const loafingGulls=terraceGulls(T,root,route,sample);
  return {
    hideContact:true,perchedGull:gullFlights.voice,
    update(state){west.update(state);if(dead)return;grass.visible=!!grass.map;
      if(coastClock)coastClock.value=state.elapsed;
      pelicans.update(state.elapsed,state.foot,state.zoom);
      loafingGulls.update(state);
      trailLife.update(state);terrace.update(state.foot,state.zoom);
      rockLife.update(state.foot,state.zoom,state.elapsed);
      shoulderPlants.update(state.foot,state.zoom);visitor.update(state);
      gullFlights.perched.visible&&=state.zoom<180 && Math.hypot(state.foot[0]+205,state.foot[2]-87)<145;
      overlook.mesh.visible=state.zoom<250 && Math.hypot(state.foot[0]+204,state.foot[2]-84)<145;
      for(const ch of drawBatches){const dx=ch.x-state.foot[0],dz=ch.z-state.foot[2],near=state.zoom<350&&dx*dx+dz*dz<205*205;for(const mesh of ch.meshes)mesh.visible=near;}
    },watchTargets:k=>west.watchTargets(k),
    atOverlookEdge:overlook.atEdge,
    allows(x,z,padding=.28){if(!west.allows(x,z,padding)||!overlook.allows(x,z,padding)||visitor.blocked(x,z,padding)||trailLife.blocked(x,z,padding))return false;
      return !solids.some(b=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.angle),s=Math.sin(b.angle);return Math.abs(dx*c+dz*s)<b.a+padding&&Math.abs(-dx*s+dz*c)<b.b+padding;});
    },dispose(){if(dead)return;dead=true;loafingGulls.dispose();trailLife.dispose();west.dispose();pelicans.dispose();terrace.dispose();rockLife.dispose();overlook.dispose();shoulderPlants.dispose();gullFlights.dispose();visitor.dispose();root.removeFromParent();for(const ch of drawBatches)for(const m of ch.meshes)m.dispose();geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());root.clear();}
  };
}

