import {makeCampWorker} from './cwm-near/cwm-wall-party.mjs?build=everest-ascent-116';
import {atOffset,sampleSkyline,sketchDirections} from './traverse-field-notes.mjs?build=khumbu-field-30';
import {capAt,drawMoraine} from './traverse-moraine.mjs?build=everest-ascent-116';
import {createSnowFootprints} from './alpine-session-footprints.mjs?build=everest-interaction-20261109-f4';
import {buildDiscovery,createDiscoveryMaterials,discoveryModes} from './traverse-discovery-landforms.mjs?build=khumbu-field-30';
import {makeLadderLashings} from './traverse-ladder-lashing.mjs';
import {crosswindAtWalker} from './traverse-crosswind.mjs';

// Props are at human scale. Each one owns its GPU references and its single optional fetch.
function toolsFor(T,parent,site,sample){
  const group=new T.Group(),resources=new Set();
  const sx=Math.sin(site.yaw),cz=Math.cos(site.yaw);
  group.name=site.id;parent.add(group);
  const world=(u,v)=>({x:site.x+u*cz+v*sx,z:site.z-u*sx+v*cz});
  const point=(u,v,height=0)=>{const p=world(u,v);return new T.Vector3(p.x,sample(p.x,p.z)+height,p.z);};
  const own=o=>(resources.add(o),o);
  const batches=new Map(),geoms=new Map();
  function stock(key,color,metalness=0){
    if(!batches.has(key))batches.set(key,{material:own(new T.MeshStandardMaterial({color,metalness,roughness:metalness?.57:.91})),entries:new Map()});
    return batches.get(key);
  }
  function piece(stock,kind,center,scale,rot){
    if(!geoms.has(kind))geoms.set(kind,own(kind==='round'?new T.CylinderGeometry(1,1,1,8):new T.BoxGeometry(1,1,1)));
    const entries=stock.entries;
    if(!entries.has(kind))entries.set(kind,[]);
    entries.get(kind).push(new T.Matrix4().compose(center,rot||new T.Quaternion(),scale));
  }
  function stick(stock,from,to,radius,width,depth){
    const axis=to.clone().sub(from),len=axis.length();
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.multiplyScalar(1/len));
    piece(stock,width?'box':'round',from.clone().lerp(to,.5),new T.Vector3(width||radius,len,depth||radius),rot);
  }
  function flush(){
    for(const batch of batches.values())for(const [key,mats] of batch.entries){
      const mesh=own(new T.InstancedMesh(geoms.get(key),batch.material,mats.length));
      for(let i=0;i<mats.length;i++)mesh.setMatrixAt(i,mats[i]);
      mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    }
  }
  let disposed=false;
  return {world,point,stock,stick,flush,own,group,active:()=>!disposed,dispose(){
    if(disposed)return;disposed=true;parent.remove(group);group.clear();for(const r of resources)r.dispose?.();
  }};
}

function buildYard({T,parent,site,sample,signal}){
  const kit=toolsFor(T,parent,site,sample),{world,point,stock,stick,own,group}=kit;
  const aluminum=stock('铝梯',0xa9b4b4,.48),wood=stock('垫木',0x716452),sling=stock('编织绑绳',0x94683c);
  const riggerAt=world(.05,.4),q={...riggerAt,y:sample(riggerAt.x,riggerAt.z),yaw:site.yaw-1.38};
  q.tx=Math.sin(q.yaw);q.tz=Math.cos(q.yaw);
  const touch=new T.Vector3(q.x+q.tz*-.0702+q.tx*.4141,q.y+1.3963,q.z-q.tx*-.0702+q.tz*.4141);
  const bounds=[];
  // A split 0.62 m aluminium ladder. Rails, 0.28 m tread pitch and sleeve dimensions match the route ladder.
  function ladder(from,to,mat,animate=false){
    const axis=to.clone().sub(from).normalize(),side=new T.Vector3(axis.z,0,-axis.x).normalize();
    const flat=new T.Vector3(-side.z,0,side.x),cross=new T.Vector3().crossVectors(axis,side).normalize();
    const frame=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side,cross,axis));
    const L=from.distanceTo(to),pieces=[];
    for(const d of [-.31,.31])pieces.push([new T.Vector3(d,0,0),new T.Vector3(.034,.082,L)]);
    const n=Math.max(4,Math.round(L/.28));
    for(let i=1;i<n;i++)pieces.push([new T.Vector3(0,.007,L*(i/n-.5)),new T.Vector3(.62,.041,.057)]);
    const geo=own(new T.BoxGeometry(1,1,1)),mesh=own(new T.InstancedMesh(geo,mat.material,pieces.length));
    for(let i=0;i<pieces.length;i++)mesh.setMatrixAt(i,new T.Matrix4().compose(pieces[i][0],new T.Quaternion(),pieces[i][1]));
    mesh.position.copy(from).lerp(to,.5);mesh.quaternion.copy(frame);mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    const lashings=makeLadderLashings(T,{railX:.31,railY:0,railWidth:.034,railHeight:.082,joints:[animate?L/2-.29:0]});
    mesh.add(lashings);own(lashings.geometry);own(lashings.material);
    bounds.push({from,to,side,flat});
    return animate?mesh:null;
  }
  for(const v of [-1.3,.95]){
    const a=point(-.81,v,.072),b=point(.14,v,.072);stick(wood,a,b,.062,.14,.13);
  }
  const from=point(-.46,-1.58,.18),to=point(-.46,1.3,.18);
  ladder(from,to,aluminum);
  const pivot=point(-1.01,-1.15,.095),top=touch.clone().addScaledVector(new T.Vector3(q.tx,0,q.tz),.24);
  const lifted=ladder(pivot,top,aluminum,true),rest=lifted.position.clone();
  // Coiled line beside the spare section. Its lower turns rest directly on the sampled stones.
  for(let k=0;k<4;k++)for(let i=0;i<20;i++){
    const p=t=>point(.52+(.24+.013*k)*Math.cos(t),-1.43+(.31+.009*k)*Math.sin(t),.016+k*.016);
    stick(sling,p(i*Math.PI/10),p((i+1)*Math.PI/10),.009);
  }
  kit.flush();
  const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  let worker=null,modelError=null,lastWorkerTime=0;
  if(!signal?.aborted&&kit.active()){
    try{
      worker=makeCampWorker(T,null,q,sample,{signal:controller.signal});
      group.add(worker);
      own({dispose:()=>worker?.userData?.dispose?.()});
      worker.userData?.ready?.catch?.(e=>{if(!controller.signal.aborted)modelError=String(e?.message||e);});
    }catch(e){if(!controller.signal.aborted)modelError=String(e?.message||e);}
  }
  const hit=t=>Math.sin(Math.PI*t)**2;
  return {focus:{x:touch.x,y:touch.y,z:touch.z},stats:()=>({worker:!!worker,modelError}),solid(x,z){
    if(Math.hypot(x-q.x,z-q.z)<.32)return true;
    return bounds.some(({from,to})=>{const dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz;
      const t=Math.max(0,Math.min(1,((x-from.x)*dx+(z-from.z)*dz)/len));
      return Math.hypot(x-from.x-dx*t,z-from.z-dz*t)<.38;});
  },update(time,phase){
    if(!worker){lifted.position.copy(rest);return false;}
    const dt=lastWorkerTime>0?Math.min(0.1,Math.max(0,time-lastWorkerTime)):0.016;
    lastWorkerTime=time;
    const beat=phase>=0&&phase<2.3?phase:time%7.2;
    const lift=beat<.6?hit(beat/.6):beat>.85&&beat<1.3?.65*hit((beat-.85)/.45):0;
    lifted.position.copy(rest);lifted.position.y+=lift*.052;
    worker.rotation.z=lift*.012;
    worker.userData?.update?.(dt,time);
    return true;
  },dispose(){signal?.removeEventListener('abort',abort);controller.abort();kit.dispose();}};
}

export function drawPencilProfiles(canvas,directions,mark=null){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle='#c8bda0';ctx.fillRect(0,0,w,h);ctx.lineWidth=2;
  for(let k=0;k<2;k++){const p=directions[k].profile;
    const mid=h*(k===0?.39:.81);ctx.beginPath();
    p.forEach((v,i)=>{const x=w*(.05+.90*i/(p.length-1)),y=mid-h*.30*v;
      if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
    ctx.strokeStyle='#474b43';ctx.stroke();
    ctx.fillStyle='#565647';ctx.font='13px serif';ctx.fillText(k===0?'谷口':'壁脚',w*.05,mid+h*.075);
  }
  if(mark){ctx.fillStyle='#5f5144';ctx.font='italic 15px serif';ctx.fillText(mark.time,w*.68,h*(mark.key==='mouth'?.49:.91));}
}

function buildBoard({T,parent,site,g,sample}){
  const kit=toolsFor(T,parent,site,sample),{point,stock,stick,own,group}=kit;
  const pole=stock('测架',0x847665,.20),tie=stock('背带',0x80583e);
  const joint=point(0,0,.99);
  for(const [u,v] of [[0,.51],[-.43,-.30],[.43,-.30]])stick(pole,point(u,v,.015),joint,.023);
  stick(tie,point(-.27,-.29,.21),point(.27,-.29,.235),.011);
  kit.flush();
  const profiles=sketchDirections(site,g).map(d=>({...d,profile:sampleSkyline(site,d.yaw,g.sample)}));
  const canvas=document.createElement('canvas');canvas.width=360;canvas.height=200;drawPencilProfiles(canvas,profiles);
  const texture=own(new T.CanvasTexture(canvas));texture.colorSpace=T.SRGBColorSpace;
  const m=own(new T.MeshStandardMaterial({map:texture,roughness:1,side:T.DoubleSide}));
  const board=new T.Mesh(own(new T.BoxGeometry(.68,.039,.45)),own(new T.MeshStandardMaterial({color:0x836b49,roughness:.93})));
  board.position.copy(joint);board.quaternion.setFromEuler(new T.Euler(-.36,site.yaw,0,'YXZ'));
  const paper=new T.Mesh(own(new T.PlaneGeometry(.645,.425)),m);paper.rotation.x=-Math.PI/2;paper.position.y=.022;board.add(paper);board.castShadow=board.receiveShadow=true;group.add(board);
  let previous='';
  return {profiles,focus:{x:joint.x,y:joint.y,z:joint.z},solid:(x,z)=>Math.hypot(x-site.x,z-site.z)<.46,
    update(time,phase,mark){const key=mark?mark.key+mark.time:'';if(key!==previous){drawPencilProfiles(canvas,profiles,mark);texture.needsUpdate=true;previous=key;}},
    dispose:kit.dispose};
}

function buildWind({T,parent,site,sample,g}){
  const kit=toolsFor(T,parent,site,sample),{point,stock,stick,own,group}=kit;
  const foot=point(0,0,-.03),top=point(.06,.012,2.48),pole=stock('风标竿',0x908472),tape=stock('绑带',0x695e4f);
  stick(pole,foot,top,.024);
  const joint=point(.044,.01,1.65);
  for(const [u,v] of [[.67,.48],[-.75,.41],[.11,-.86]])stick(tape,joint,point(u,v,.018),.006);
  for(const y of [2.16,2.21,2.30])stick(tape,point(.055,.01,y),point(.055,.01,y+.039),.031);
  kit.flush();
  const n=14,ps=new Float32Array((n+1)*2*3),ix=[];
  for(let i=0;i<n;i++){const k=2*i;ix.push(k,k+1,k+2,k+2,k+1,k+3);}
  const geo=own(new T.BufferGeometry()),pos=new T.BufferAttribute(ps,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);geo.setIndex(ix);
  const colors=[];
  for(let i=0;i<=n;i++){const c=new T.Color(i>=9&&i<=11?0xb7b2a0:0xc69556);colors.push(c.r,c.g,c.b,c.r*.80,c.g*.80,c.b*.80);}
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide}));
  const flag=new T.Mesh(geo,mat);flag.position.copy(top);flag.castShadow=true;flag.frustumCulled=false;group.add(flag);
  return {focus:{x:top.x,y:top.y-.16,z:top.z},update(time,phase,mark,wind,position){
    const flow=crosswindAtWalker(g,time,position,wind),speed=Math.abs(flow.signedMps);
    const taut=Math.min(1,speed/12),beat=time*(3+taut*3.3);
    if(speed>.02)flag.rotation.y=Math.atan2(-flow.z,flow.x);
    for(let i=0;i<=n;i++){const u=i/n,flap=u*u*.075*Math.sin(beat-u*6),v=.31-.12*u;
      const x=u*(.055+.91*taut),z=taut*(u*.09+.05*u*Math.sin(beat*.6-u*4));
      const y=flap*taut-u*.87*(1-taut)-.055*u;
      pos.setXYZ(i*2,x,y,z);pos.setXYZ(i*2+1,x,y-v,z+.03*u*Math.sin(beat-u*3));}
    pos.needsUpdate=true;geo.computeVertexNormals();
  },solid:()=>false,dispose:kit.dispose};
}

export function createFieldProps({T,scene,g,surface,sample,signal,footSurface}){
  const root=new T.Group();root.name='南坡沿路作业与观察';scene.add(root);
  const builders={listen:buildYard,sketch:buildBoard,wind:buildWind};
  const appearance=createDiscoveryMaterials(T,surface,signal),loaded=new Map();
  let lastX=Infinity,lastZ=Infinity;
  function sync(sites,pos,zoom){
    if(zoom>220){for(const d of loaded.values())d.dispose();loaded.clear();lastX=Infinity;return;}
    if(Math.hypot(pos[0]-lastX,pos[2]-lastZ)<4)return;
    lastX=pos[0];lastZ=pos[2];
    for(const site of sites){
      const distance=Math.hypot(site.x-lastX,site.z-lastZ),old=loaded.get(site);
      if(old){if(distance>82){old.dispose();loaded.delete(site);}continue;}
      const builder=builders[site.mode]||(discoveryModes.has(site.mode)?buildDiscovery:null);
      if(builder&&distance<70){
        if(discoveryModes.has(site.mode))appearance.ensure();
        loaded.set(site,builder({T,parent:root,site,g,surface,sample,signal,material:appearance.material,footSurface}));
      }
    }
  }
  const traces=createTerrainTraces({T,parent:root,g,surface,sample});
  return {sync,prepare:site=>loaded.get(site)??null,traces,
    step(session,pos,paused,wind){for(const d of loaded.values())d.step?.(session,pos,paused,wind);},
    solidAt(x,z){for(const d of loaded.values())if(d.solid?.(x,z))return true;return traces.solidAt(x,z);},
    dispose(){for(const d of loaded.values())d.dispose();loaded.clear();appearance.dispose();traces.dispose();scene.remove(root);root.clear();}};
}

export function traceLocations(g,surface,sample){
  if(!surface.facies)return [];
  const sites=[],st=id=>g.stations.find(p=>p.id===id);
  // Find actual convex changes in the debris-covered lower glacier. These are landform windows, not spawn intervals.
  function shoulder(lo,hi,key){
    let best=null;
    for(let s=lo;s<=hi;s+=9){
      const q=g.at(s),p=g.at(s-13),r=g.at(s+13);
      for(const side of [-5.4,5.4]){
        const a=atOffset(g,s,side),y=sample(a.x,a.z);
        if(!Number.isFinite(y)||surface.materialAt(a.x,a.z,y,0).id!=='moraine')continue;
        const z=atOffset(g,s,side*.58),lateral=y-sample(z.x,z.z);
        const convex=q.y-.5*(p.y+r.y);
        const score=Math.max(-1,Math.min(2,lateral))+.8*convex;
        if(!best||score>best.score)best={...a,y,score,kind:'moraine',id:key,side};
      }
    }
    if(best)sites.push(best);
  }
  shoulder(68,155,'camp-debris-shoulder');shoulder(187,327,'moraine-tongue');
  shoulder(655,1420,'below-icefall-rock');shoulder(1580,2270,'upper-debris-margin');
  // Snow carries traffic prints in the aprons of real staged camps. Keep other parts of the valley open.
  for(const id of ['c1','c2','c3']){
    const p=st(id);if(!p)continue;
    for(const toward of [-1,1]){
      let chosen=null;
      for(let d=27;d<=105;d+=7){
        const s=p.stationM+d*toward,a=g.at(s),kind=surface.materialAt(a.x,a.z,sample(a.x,a.z),0).id;
        if(kind!=='snow')continue;
        const v=g.at(s+4),u=g.at(s-4),slope=Math.abs((v.y-u.y)/8);
        if(slope>.34||g.gates.some(t=>s>t.startM-22&&s<t.endM+20))continue;
        // Look for a change in terrain along an accessible snow apron.
        const score=Math.abs(slope-.09)+d*.0014;
        if(!chosen||score<chosen.score)chosen={...a,score,kind:'approach',id:id+(toward<0?'-lower':'-upper'),toward};
      }
      if(chosen)sites.push(chosen);
    }
  }
  // Short traces of staging sit next to infrastructure that is really present in this simulation.
  for(const t of g.supports||[]){
    const s=t.startM-5.5,q=atOffset(g,s,1.24),kind=surface.materialAt(q.x,q.z,sample(q.x,q.z),0).id;
    if(kind==='snow'||kind==='ice')sites.push({...q,id:t.id+'-work',kind:'rope-scuff'});
  }
  return sites;
}

function createTerrainTraces({T,parent,g,surface,sample}){
  const locations=traceLocations(g,surface,sample);
  let lastX=Infinity,lastZ=Infinity;const chunks=new Map();
  function build(loc){
    const group=new T.Group();group.name=loc.id;parent.add(group);
    let owner=null,stones=null;
    if(loc.kind==='moraine'){
      const shapes=loc.id==='camp-debris-shoulder'?[[0,0,1.25,.78,.56],[-1.5,.46,.78,.48,.31],[.64,.91,.64,.47,.27],[-.85,-1.20,.38,.31,.14],[1.25,-.37,.43,.26,.18]]:
        [[0,0,1.07,.87,.60],[1.06,.65,.71,.51,.37],[-1.44,.41,.80,.50,.26],[-.73,-.95,.48,.40,.21],[2,.05,.30,.25,.13]];
      const c=Math.cos(loc.yaw),s=Math.sin(loc.yaw);
      stones=shapes.map(([dx,dz,rx,rz,h],i)=>({x:loc.x+dx*c+dz*s,z:loc.z-dx*s+dz*c,rx,rz,h,c:Math.cos(loc.yaw+i*.69),s:Math.sin(loc.yaw+i*.69),tone:(i*.317+.15)%1}));
      drawMoraine(T,group,stones,(x,z)=>sample(x,z)+Math.max(...stones.map(rock=>capAt(rock,x,z))));
    }else if(loc.kind==='approach'){
      if(sample(loc.x,loc.z)<6500){
        const print=createSnowFootprints(group,sample,{capacity:24,snowAt:(x,z)=>surface.materialAt(x,z,sample(x,z),0).id==='snow'});
        for(let i=0;i<21;i++){
          const t=(i-10)*.61,side=.35+Math.sin(i*.32)*.24+(i%2?.14:-.13);
          const p=atOffset(g,loc.stationM+t,side);
          print.stamp({x:p.x,z:p.z,side:i%2?'Left':'Right',forward:{x:Math.sin(p.yaw)*loc.toward,z:Math.cos(p.yaw)*loc.toward}});
        }
        print.update(.2);owner=print;
      }
    }else{
      // A few parallel indentations end at a rope-working spot. Their ends do not lead off the walking route.
      const pts=[],ix=[];
      for(let k=0;k<3;k++){
        const off=.79+.07*k;
        for(let i=0;i<=18;i++){
          const p=atOffset(g,loc.stationM-1.1+i*.17,off+.12*Math.sin(i*.26+k*.19));
          const width=.010+.007*Math.sin(i/18*Math.PI),nx=Math.cos(p.yaw)*width,nz=-Math.sin(p.yaw)*width;
          const j=pts.length/3;
          for(const d of [-1,1]){const x=p.x+nx*d,z=p.z+nz*d;pts.push(x,sample(x,z)+.007,z);}
          if(i)ix.push(j-2,j-1,j,j,j-1,j+1);
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(ix);
      group.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:0x77868b,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})));
    }
    function dispose(){owner?.dispose();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});parent.remove(group);group.clear();}
    return {stones,dispose};
  }
  return {locations,update(p){
    if(Math.hypot(p[0]-lastX,p[2]-lastZ)<8)return;
    lastX=p[0];lastZ=p[2];
    for(const a of locations){
      const d=Math.hypot(a.x-p[0],a.z-p[2]),old=chunks.get(a.id);
      if(!old&&d<64)chunks.set(a.id,build(a));
      else if(old&&d>85){old.dispose();chunks.delete(a.id);}
    }
  },solidAt(x,z){for(const c of chunks.values())if(c.stones?.some(s=>capAt(s,x,z)>.12))return true;return false;},
    loaded:()=>[...chunks.keys()],dispose(){for(const c of chunks.values())c.dispose();chunks.clear();}};
}
